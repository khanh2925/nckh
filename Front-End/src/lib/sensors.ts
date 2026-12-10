import { useCallback, useEffect, useRef, useState } from "react";
import { HeadingFilter, PostureMonitor, StepGate, WeinbergStepDetector, headingFromOrientation, type StepSample } from "@indoor-map/core";
import { isRecording, logEvent, recordIssue } from "./positioningLog";

// Cảm biến trên trình duyệt điện thoại. Thuật toán (đếm bước, làm mượt la bàn) nằm ở @indoor-map/core;
// tệp này chỉ đọc sự kiện của trình duyệt. App React Native sau này đọc expo-sensors rồi dùng cùng thuật toán.
// - La bàn: Android "deviceorientationabsolute", iOS webkitCompassHeading. Cần HTTPS.
// - iOS 13+ bắt buộc xin quyền bằng một cú bấm: gọi requestSensorPermission() trong onClick.
// - GPS: chỉ chính xác ngoài trời (khuôn viên); trong nhà sai số vài chục mét, phía gọi tự bỏ qua.

type PermissionFn = () => Promise<"granted" | "denied">;
const orientationPermission = (window.DeviceOrientationEvent as unknown as { requestPermission?: PermissionFn } | undefined)?.requestPermission;
const motionPermission = (window.DeviceMotionEvent as unknown as { requestPermission?: PermissionFn } | undefined)?.requestPermission;

export const needsSensorPermission = typeof orientationPermission === "function";
export const hasMotionSensors = "DeviceMotionEvent" in window && ("ontouchstart" in window || navigator.maxTouchPoints > 0);

type PermissionState = "unknown" | "granted" | "denied";
let permission: PermissionState = needsSensorPermission ? "unknown" : "granted";
const permissionListeners = new Set<(p: PermissionState) => void>();

export async function requestSensorPermission(): Promise<PermissionState> {
    if (!needsSensorPermission) return "granted";
    try {
        const a = await orientationPermission!.call(window.DeviceOrientationEvent);
        const b = typeof motionPermission === "function" ? await motionPermission.call(window.DeviceMotionEvent) : "granted";
        permission = a === "granted" && b === "granted" ? "granted" : "denied";
    } catch {
        permission = "denied";
    }
    permissionListeners.forEach(fn => fn(permission));
    return permission;
}

export function useSensorPermission(): PermissionState {
    const [value, setValue] = useState(permission);
    useEffect(() => {
        permissionListeners.add(setValue);
        return () => {
            permissionListeners.delete(setValue);
        };
    }, []);
    return value;
}

const screenAngle = () => window.screen?.orientation?.angle ?? 0;

/** Hướng điện thoại (0 = Bắc, theo chiều kim đồng hồ); null khi chưa có số liệu */
export function useCompass(enabled = true): { heading: number | null; accuracy: number | null } {
    const granted = useSensorPermission() === "granted";
    const [heading, setHeading] = useState<number | null>(null);
    const [accuracy, setAccuracy] = useState<number | null>(null);

    useEffect(() => {
        if (!enabled || !granted) return undefined;
        const filter = new HeadingFilter();
        let gotAbsolute = false;
        let frame = 0;
        const apply = (value: number, acc: number | null) => {
            const smoothed = filter.push(value + screenAngle());
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                setHeading(Math.round(smoothed));
                if (acc != null) setAccuracy(acc);
            });
        };
        const onAbsolute = (e: DeviceOrientationEvent) => {
            if (e.alpha == null) return;
            gotAbsolute = true;
            apply(360 - e.alpha, null);
        };
        const onOrientation = (e: DeviceOrientationEvent) => {
            if (typeof e.webkitCompassHeading === "number") apply(e.webkitCompassHeading, e.webkitCompassAccuracy ?? null);
            else if (!gotAbsolute && e.absolute && e.alpha != null) apply(360 - e.alpha, null);
        };
        window.addEventListener("deviceorientationabsolute", onAbsolute as EventListener);
        window.addEventListener("deviceorientation", onOrientation);
        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener("deviceorientationabsolute", onAbsolute as EventListener);
            window.removeEventListener("deviceorientation", onOrientation);
        };
    }, [enabled, granted]);

    return { heading, accuracy };
}

export interface GpsFix {
    lat: number;
    lng: number;
    /** Sai số (m) trình duyệt báo */
    accuracy: number;
    at: number;
}

/** Theo dõi GPS liên tục. Trả về lần đo gần nhất, null khi chưa có hoặc bị từ chối. */
export function useGps(enabled: boolean): GpsFix | null {
    const [fix, setFix] = useState<GpsFix | null>(null);
    useEffect(() => {
        if (!enabled || !navigator.geolocation) return undefined;
        const id = navigator.geolocation.watchPosition(
            pos => setFix({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy, at: pos.timestamp }),
            () => setFix(null),
            { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 }
        );
        return () => navigator.geolocation.clearWatch(id);
    }, [enabled]);
    return enabled ? fix : null;
}

/** Đo GPS một lần (nút "Dùng GPS") */
export function readGps(timeout = 15000): Promise<GpsFix> {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) return reject(new Error("Trình duyệt không cho lấy vị trí"));
        navigator.geolocation.getCurrentPosition(
            pos => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy, at: pos.timestamp }),
            () => reject(new Error("Chưa lấy được GPS. Hãy cho phép truy cập vị trí.")),
            { enableHighAccuracy: true, maximumAge: 0, timeout }
        );
    });
}

/** Gọi onStep() mỗi bước chân. Trả về true khi đã nhận được số liệu gia tốc. */
export function useStepDetector(enabled: boolean, onStep: () => void): boolean {
    const granted = useSensorPermission() === "granted";
    const callback = useRef(onStep);
    useEffect(() => {
        callback.current = onStep;
    }, [onStep]);
    const [active, setActive] = useState(false);

    useEffect(() => {
        if (!enabled || !granted || !("DeviceMotionEvent" in window)) return undefined;
        // Cùng bộ đếm với định vị nâng cao: phải đều nhịp vài bước mới tính, xoay máy trong tay không thành bước
        const detector = new WeinbergStepDetector();
        const gate = new StepGate();
        let seen = false;
        const onMotion = (e: DeviceMotionEvent) => {
            const g = e.accelerationIncludingGravity;
            if (!g || g.x == null || g.y == null || g.z == null) return;
            if (!seen) {
                seen = true;
                setActive(true);
            }
            const sample = detector.push(g.x, g.y, g.z, e.timeStamp || performance.now());
            if (sample) for (let i = gate.push(sample).length; i > 0; i--) callback.current();
        };
        window.addEventListener("devicemotion", onMotion);
        return () => {
            window.removeEventListener("devicemotion", onMotion);
            setActive(false);
        };
    }, [enabled, granted]);
    return active;
}

export interface PdrStep extends StepSample {
    /** Hướng đo bằng con quay (độ, gốc tuỳ ý); null khi máy không gửi DeviceOrientation */
    heading: number | null;
    /** Trình duyệt chỉ cho hướng la bàn tuyệt đối (một số máy Android): trong nhà nhiễu hơn con quay */
    absolute: boolean;
}

/**
 * Cảm biến cho định vị nâng cao: mỗi bước chân kèm biên độ gia tốc (Weinberg) và hướng từ con quay.
 * Hướng lấy từ sự kiện "deviceorientation" (Android: tương đối theo con quay; iOS: alpha tương đối),
 * không dùng la bàn tuyệt đối vì trong nhà bê tông cốt thép la bàn lệch nhiều. Bộ lọc tự học độ lệch.
 * Trả về active (đã nhận số liệu gia tốc) và hàm đọc hướng hiện tại.
 */
export function usePdrSensors(
    enabled: boolean, onStep: (step: PdrStep) => void, onPostureChange?: () => void
): { active: boolean; heading: () => number | null } {
    const granted = useSensorPermission() === "granted";
    const callback = useRef(onStep);
    const postureCallback = useRef(onPostureChange);
    useEffect(() => {
        callback.current = onStep;
        postureCallback.current = onPostureChange;
    }, [onStep, onPostureChange]);
    const headingRef = useRef<number | null>(null);
    const [active, setActive] = useState(false);

    useEffect(() => {
        if (!enabled || !granted || !("DeviceMotionEvent" in window)) return undefined;
        const detector = new WeinbergStepDetector();
        // chỉ tính bước khi đã có chuỗi bước đều nhịp (lắc máy, đặt máy xuống không thành bước)
        const gate = new StepGate();
        const posture = new PostureMonitor();
        const smooth = new HeadingFilter(0.5);
        let absolute = false;
        let seen = false;
        const onOrientation = (e: DeviceOrientationEvent) => {
            if (e.alpha == null || e.beta == null || e.gamma == null) return;
            absolute = e.absolute;
            // xoay màn hình ngang: trục của máy quay 90°, khách vẫn nhìn hướng cũ -> bù góc màn hình
            const screen = screenAngle();
            headingRef.current = smooth.push(headingFromOrientation(e.alpha, e.beta, e.gamma) + screen);
            if (isRecording()) logEvent({ t: e.timeStamp || performance.now(), type: "orientation", a: e.alpha, b: e.beta, g: e.gamma, abs: e.absolute, screen });
        };
        const onMotion = (e: DeviceMotionEvent) => {
            const g = e.accelerationIncludingGravity;
            if (!g || g.x == null || g.y == null || g.z == null) return;
            if (!seen) {
                seen = true;
                setActive(true);
            }
            const t = e.timeStamp || performance.now();
            if (isRecording()) logEvent({ t, type: "motion", x: g.x, y: g.y, z: g.z });
            if (posture.push(g.x, g.y, g.z, t)) {
                if (isRecording()) logEvent({ t, type: "posture" });
                postureCallback.current?.();
            }
            const sample = detector.push(g.x, g.y, g.z, t);
            if (!sample) return;
            const rejectedBefore = gate.rejected;
            const steps = gate.push(sample);
            if (gate.rejected > rejectedBefore) {
                // bước tới sớm hơn hẳn nhịp đang đi: không tính, ghi lại để biết cảm biến đếm nhầm ở đâu
                if (isRecording()) logEvent({ t, type: "stepReject" });
                recordIssue("stepReject");
            }
            for (const step of steps) callback.current({ ...step, heading: headingRef.current, absolute });
        };
        window.addEventListener("deviceorientation", onOrientation);
        window.addEventListener("devicemotion", onMotion);
        return () => {
            window.removeEventListener("deviceorientation", onOrientation);
            window.removeEventListener("devicemotion", onMotion);
            headingRef.current = null;
            setActive(false);
        };
    }, [enabled, granted]);

    const heading = useCallback(() => headingRef.current, []);
    return { active, heading };
}

type ScreenLock = { release(): Promise<void> };

/** Giữ màn hình sáng khi đang dẫn đường: tắt màn hình thì trình duyệt ngừng gửi số liệu cảm biến */
export function useWakeLock(active: boolean): void {
    useEffect(() => {
        const wakeLock = (navigator as Navigator & { wakeLock?: { request(type: "screen"): Promise<ScreenLock> } }).wakeLock;
        if (!active || !wakeLock) return undefined;
        let lock: ScreenLock | null = null;
        let alive = true;
        const request = () => {
            wakeLock.request("screen")
                .then(l => {
                    if (alive) lock = l;
                    else void l.release();
                })
                .catch(() => {
                    // trình duyệt từ chối (pin yếu, không phải HTTPS): bỏ qua
                });
        };
        // màn hình bật lại thì khoá cũ đã mất, xin lại
        const onVisible = () => {
            if (document.visibilityState === "visible") request();
        };
        request();
        document.addEventListener("visibilitychange", onVisible);
        return () => {
            alive = false;
            document.removeEventListener("visibilitychange", onVisible);
            lock?.release().catch(() => undefined);
        };
    }, [active]);
}

export function vibrate(pattern: number | number[]): void {
    try {
        navigator.vibrate?.(pattern);
    } catch {
        // không hỗ trợ
    }
}

export function speak(text: string): void {
    try {
        if (!("speechSynthesis" in window)) return;
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = "vi-VN";
        utterance.rate = 1.05;
        window.speechSynthesis.speak(utterance);
    } catch {
        // không hỗ trợ
    }
}
