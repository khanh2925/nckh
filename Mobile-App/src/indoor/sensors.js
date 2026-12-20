// Cảm biến cho chỉ đường thật: la bàn (hướng máy) và gia tốc (đếm bước).
// Expo Go / bản cài: expo-location (la bàn) và expo-sensors (gia tốc). Bản web: sự kiện của trình duyệt.
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as Location from 'expo-location';
import { Accelerometer } from 'expo-sensors';
import { StepCounter, G } from './pdr';

// iPhone (Safari) chỉ cho đọc cảm biến sau khi người dùng bấm nút và đồng ý.
export async function askMotion() {
  if (Platform.OS !== 'web') return true;
  try {
    const M = globalThis.DeviceMotionEvent,
      O = globalThis.DeviceOrientationEvent;
    if (typeof M?.requestPermission === 'function' && (await M.requestPermission()) !== 'granted') return false;
    if (typeof O?.requestPermission === 'function') await O.requestPermission();
    return true;
  } catch {
    return false;
  }
}

// Hướng máy đang chĩa, độ từ Bắc theo chiều kim đồng hồ; null khi chưa đọc được.
export function useHeading(active) {
  const [heading, setHeading] = useState(null);
  useEffect(() => {
    if (!active) return undefined;
    let alive = true,
      stop = () => {};
    const put = (h) => alive && setHeading(((Math.round(h) % 360) + 360) % 360);
    if (Platform.OS === 'web') {
      const w = globalThis.window;
      if (!w) return undefined;
      const on = (e) => {
        if (typeof e.webkitCompassHeading === 'number') put(e.webkitCompassHeading);
        else if (e.absolute && typeof e.alpha === 'number') put(360 - e.alpha);
      };
      const type = 'ondeviceorientationabsolute' in w ? 'deviceorientationabsolute' : 'deviceorientation';
      w.addEventListener(type, on);
      stop = () => w.removeEventListener(type, on);
    } else {
      Location.requestForegroundPermissionsAsync()
        .then(({ granted }) =>
          granted
            ? Location.watchHeadingAsync((h) => {
                const v = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
                if (v >= 0) put(v);
              })
            : null,
        )
        .then((sub) => {
          if (!sub) return;
          if (alive) stop = () => sub.remove();
          else sub.remove();
        })
        .catch(() => {});
    }
    return () => {
      alive = false;
      stop();
    };
  }, [active]);
  return heading;
}

// Đếm bước khi active. Trả về trạng thái cảm biến: 'idle', 'waiting' (chưa có số liệu), 'ok', 'none' (máy không có).
export function useSteps(active, onStep) {
  const callback = useRef(onStep);
  callback.current = onStep;
  const [status, setStatus] = useState('idle');
  useEffect(() => {
    if (!active) {
      setStatus('idle');
      return undefined;
    }
    setStatus('waiting');
    const counter = new StepCounter();
    let got = false,
      alive = true,
      stop = () => {};
    const push = (x, y, z, t) => {
      if (x == null || y == null || z == null) return;
      if (!got) {
        got = true;
        setStatus('ok');
      }
      for (const step of counter.push(x, y, z, t)) callback.current(step);
    };
    const timer = setTimeout(() => !got && setStatus('none'), 2500);
    if (Platform.OS === 'web') {
      const w = globalThis.window;
      const on = (e) => {
        const a = e.accelerationIncludingGravity;
        if (a) push(a.x, a.y, a.z, Date.now());
      };
      w?.addEventListener('devicemotion', on);
      stop = () => w?.removeEventListener('devicemotion', on);
    } else {
      Accelerometer.isAvailableAsync()
        .then((ok) => {
          if (!alive) return;
          if (!ok) return setStatus('none');
          Accelerometer.setUpdateInterval(20);
          // expo-sensors trả gia tốc theo đơn vị g.
          const sub = Accelerometer.addListener(({ x, y, z }) => push(x * G, y * G, z * G, Date.now()));
          stop = () => sub.remove();
        })
        .catch(() => setStatus('none'));
    }
    return () => {
      alive = false;
      clearTimeout(timer);
      stop();
    };
  }, [active]);
  return status;
}
