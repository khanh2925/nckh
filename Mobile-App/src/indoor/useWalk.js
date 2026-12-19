// Mô phỏng đi bộ, giống màn Đang đi của bản web (useTripEngine): một chấm tự tiến dọc tuyến 1,3 m/giây,
// tới thang thì dừng chờ khách bấm xác nhận đã đổi tầng, tới đích thì báo đã tới.
import { useEffect, useMemo, useState } from 'react';

const SPEED = 1.3; // m/giây
const RATES = [1, 2, 4];
const fresh = { leg: 0, d: 0, waiting: false, done: false, seconds: 0 };

// Điểm cách đầu đường gấp khúc u đơn vị bản vẽ, kèm hướng đi (độ) và số đỉnh đã qua.
function along(pts, u) {
  let angle = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1],
      b = pts[i],
      len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len >= 1) angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    if (len > 0 && u <= len) {
      const t = u / len;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, angle, i };
    }
    u -= len;
  }
  const end = pts[pts.length - 1];
  return { x: end.x, y: end.y, angle, i: pts.length };
}

// Hai chặng liền nhau trong cùng một toà là một lần đổi tầng; ra vào toà thì cứ đi tiếp.
const changesFloor = (a, b) => !a.floor.outdoor && !b.floor.outdoor && a.floor.building === b.floor.building;

export default function useWalk(route, active) {
  const [state, set] = useState(fresh);
  const [playing, setPlaying] = useState(true);
  const [rate, setRate] = useState(1);
  useEffect(() => {
    set(fresh);
    setPlaying(true);
  }, [route]);

  const moving = active && playing && !!route && !state.waiting && !state.done;
  useEffect(() => {
    if (!moving) return undefined;
    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now(),
        dt = Math.min(0.5, (now - last) / 1000);
      last = now;
      set((old) => {
        const leg = route.legs[old.leg];
        if (!leg || old.waiting || old.done) return old;
        const d = old.d + SPEED * rate * dt,
          seconds = old.seconds + rate * dt;
        if (d < leg.meters) return { ...old, d, seconds };
        const next = route.legs[old.leg + 1];
        if (!next) return { ...old, d: leg.meters, seconds, done: true };
        if (changesFloor(leg, next)) return { ...old, d: leg.meters, seconds, waiting: true };
        return { ...old, leg: old.leg + 1, d: 0, seconds };
      });
    }, 80);
    return () => clearInterval(timer);
  }, [moving, route, rate]);

  const view = useMemo(() => {
    if (!route) return null;
    const leg = route.legs[Math.min(state.leg, route.legs.length - 1)];
    const here = along(leg.pts, state.d / leg.floor.mpp);
    const legIndex = (s) => route.legs.indexOf(s.leg);
    let index = 0;
    route.steps.forEach((s, i) => {
      const k = legIndex(s);
      if (k < state.leg || (k === state.leg && s.off <= state.d + 0.01)) index = i;
    });
    const next = state.waiting || state.done ? null : route.steps[index + 1];
    const toNext = next ? (next.leg === leg ? next.off : leg.meters) - state.d : 0;
    const total = route.legs.reduce((n, l) => n + l.meters, 0);
    const walked = route.legs.slice(0, state.leg).reduce((n, l) => n + l.meters, 0) + state.d;
    return {
      leg,
      here,
      trail: [...leg.pts.slice(0, here.i), here],
      index,
      step: route.steps[index],
      next,
      toNext: Math.max(0, toNext),
      total,
      walked: Math.min(walked, total),
    };
  }, [route, state]);

  return {
    ...state,
    ...view,
    legIndex: state.leg,
    playing,
    rate,
    toggle: () => setPlaying((p) => !p),
    faster: () => setRate((r) => RATES[(RATES.indexOf(r) + 1) % RATES.length]),
    confirm: () => set((old) => ({ ...old, leg: old.leg + 1, d: 0, waiting: false })),
    restart: () => {
      set(fresh);
      setPlaying(true);
    },
    // Nhảy tới một bước trong danh sách các bước.
    jump: (i) => {
      const s = route.steps[i];
      set((old) => ({ ...old, leg: route.legs.indexOf(s.leg), d: s.off, waiting: false, done: false }));
      setPlaying(true);
    },
  };
}
