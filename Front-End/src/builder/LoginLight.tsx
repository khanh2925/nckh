import { useEffect, useRef, useState } from "react";

// Chỉ đổi kiểu ô nhập, không tạo thêm bản sao mật khẩu để vẽ hiệu ứng.
export function useLoginLight(enabled: boolean, onHide: () => void) {
    const torch = useRef<HTMLSpanElement>(null);
    const [away, setAway] = useState(false);

    useEffect(() => {
        const lamp = torch.current;
        if (!enabled || !lamp) return;
        const compass = lamp.closest("form")?.querySelector<HTMLElement>(".im-compass");
        const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
        let frame = 0;

        const reset = () => {
            cancelAnimationFrame(frame);
            setAway(false);
            lamp.removeAttribute("style");
            compass?.removeAttribute("style");
            compass?.classList.remove("im-lit");
        };
        const move = (event: PointerEvent) => {
            if (motion.matches || event.pointerType !== "mouse") return;
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                const rect = lamp.getBoundingClientRect();
                const x = rect.left + rect.width / 2;
                const y = rect.top + rect.height / 2;
                const dx = event.clientX - x;
                const dy = event.clientY - y;
                const distance = Math.hypot(dx, dy);
                if (distance < 24) return;
                const direction = Math.atan2(dy, dx);
                lamp.style.setProperty("--angle", direction + "rad");
                lamp.style.setProperty("--reach", Math.min(1650, Math.max(560, distance * 1.6)) + "px");
                setAway(dx >= 0 || Math.abs(dy) > Math.max(rect.height * .8, -dx * .19));
                if (compass) {
                    const box = compass.getBoundingClientRect();
                    const ox = box.left + box.width / 2 - x;
                    const oy = box.top + box.height / 2 - y;
                    const lit = (ox * dx + oy * dy) / (Math.hypot(ox, oy) * distance) > .976;
                    compass.classList.toggle("im-lit", lit);
                    compass.style.setProperty("--look", Math.atan2(dy - oy, dx - ox) + "rad");
                }
            });
        };
        const escape = (event: KeyboardEvent) => {
            if (event.key === "Escape" || event.key === "Tab") onHide();
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("keydown", escape);
        window.addEventListener("blur", onHide);
        window.addEventListener("resize", reset);
        motion.addEventListener("change", reset);
        return () => {
            cancelAnimationFrame(frame);
            compass?.classList.remove("im-lit");
            compass?.removeAttribute("style");
            window.removeEventListener("pointermove", move);
            window.removeEventListener("keydown", escape);
            window.removeEventListener("blur", onHide);
            window.removeEventListener("resize", reset);
            motion.removeEventListener("change", reset);
        };
    }, [enabled, onHide]);

    return { torch, away, resetAim: () => setAway(false) };
}
