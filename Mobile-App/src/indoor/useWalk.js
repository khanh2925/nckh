// Đang đi theo tuyến, hai cách:
// - 'sim': mô phỏng, một chấm tự tiến dọc tuyến 1,3 m/giây (giống useTripEngine của bản web).
// - 'steps': theo bước chân thật, đếm bước + la bàn + bộ lọc hạt bám lối đi (pdr.js), chiếu lên tuyến để biết đã đi bao xa.
// Cả hai: tới thang thì dừng chờ khách bấm xác nhận đã đổi tầng, tới đích thì báo đã tới.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ParticleFilter, project } from './pdr';
import { useHeading, useSteps } from './sensors';

const SPEED = 1.3; // m/giây
const RATES = [1, 2, 4];
const ARRIVE = 3; // m: cách đích chừng này coi như đã tới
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

// Tiến tới quãng d trên chặng hiện tại: hết chặng thì sang chặng sau, chờ ở thang, hoặc tới đích.
function advance(route, old, d, seconds) {
  const leg = route.legs[old.leg];
  if (d < leg.meters) return { ...old, d, seconds };
  const next = route.legs[old.leg + 1];
  if (!next) return { ...old, d: leg.meters, seconds, done: true };
  if (changesFloor(leg, next)) return { ...old, d: leg.meters, seconds, waiting: true };
  return { ...old, leg: old.leg + 1, d: 0, seconds };
}

// compass: bật la bàn cả khi đang mô phỏng (màn camera chỉ hướng cần).
export default function useWalk(route, active, compass = false) {
  const [state, set] = useState(fresh);
  const [playing, setPlaying] = useState(true);
  const [rate, setRate] = useState(1);
  const [mode, setMode] = useState('sim');
  const [fix, setFix] = useState(null);
  const [anchor, setAnchor] = useState(0);
  const filter = useRef(null);
  const latest = useRef(state);
  latest.current = state;
  const started = useRef(0);
  useEffect(() => {
    set(fresh);
    setPlaying(true);
    setFix(null);
  }, [route]);

  const steps = mode === 'steps';
  const heading = useHeading(active && !!route && (steps || compass));
  const headingNow = useRef(heading);
  headingNow.current = heading;

  // Mô phỏng: chạy đồng hồ.
  const moving = active && !steps && playing && !!route && !state.waiting && !state.done;
  useEffect(() => {
    if (!moving) return undefined;
    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now(),
        dt = Math.min(0.5, (now - last) / 1000);
      last = now;
      set((old) => {
        if (!route.legs[old.leg] || old.waiting || old.done) return old;
        return advance(route, old, old.d + SPEED * rate * dt, old.seconds + rate * dt);
      });
    }, 80);
    return () => clearInterval(timer);
  }, [moving, route, rate]);

  // Bước chân: rải hạt ở chỗ đang đứng mỗi khi bắt đầu, sang chặng mới (đã đổi tầng) hoặc khách chỉnh lại vị trí.
  const tracking = active && steps && !!route && !state.waiting && !state.done;
  useEffect(() => {
    if (!tracking) return;
    const leg = route.legs[latest.current.leg];
    started.current = Date.now() - latest.current.seconds * 1000;
    if (!leg || leg.floor.outdoor) {
      filter.current = null;
      return;
    }
    const pf = new ParticleFilter(leg.floor, 1 + anchor);
    pf.reset(along(leg.pts, latest.current.d / leg.floor.mpp), latest.current.d === 0 ? 3 : 2);
    filter.current = pf;
    setFix(pf.estimate());
  }, [tracking, state.leg, anchor, route]);

  const sensors = useSteps(tracking, (sample) => {
    const pf = filter.current,
      old = latest.current,
      leg = route?.legs[old.leg];
    if (!leg || old.waiting || old.done) return;
    const seconds = (Date.now() - started.current) / 1000;
    const move = (next) => {
      latest.current = next; // vài bước có thể tới cùng lúc (bước bù khi vừa bắt nhịp)
      set(next);
    };
    // Ngoài trời giữa các toà chưa có lối đi để bám: cộng dồn độ dài bước dọc tuyến.
    if (!pf) return move(advance(route, old, old.d + 0.7, seconds));
    const here = along(leg.pts, old.d / leg.floor.mpp);
    // Chưa có la bàn thì coi như khách đi theo hướng tuyến (kém chính xác hơn).
    const h = headingNow.current ?? here.angle + 90;
    const est = pf.step(sample, h, leg.pts);
    setFix(est);
    const at = project(leg.pts, est);
    let d = at.u * leg.floor.mpp;
    if (leg.meters - d < ARRIVE) d = leg.meters;
    move(advance(route, old, d, seconds));
  });

  const view = useMemo(() => {
    if (!route) return null;
    const leg = route.legs[Math.min(state.leg, route.legs.length - 1)];
    const path = along(leg.pts, state.d / leg.floor.mpp);
    // Theo bước chân: chấm ở chỗ bộ lọc ước lượng, nón theo la bàn, kèm vòng sai số.
    const tracked = steps && fix && !state.waiting && !state.done;
    const here = tracked
      ? {
          x: fix.x,
          y: fix.y,
          angle: heading != null ? heading - 90 : path.angle,
          i: path.i,
          acc: Math.max(fix.spread, 1) / leg.floor.mpp,
        }
      : path;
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
      // Hướng của tuyến chỗ đang đứng (độ trên bản vẽ, 0 = sang phải), dùng cho camera chỉ hướng.
      pathAngle: path.angle,
      trail: [...leg.pts.slice(0, path.i), path],
      index,
      step: route.steps[index],
      next,
      toNext: Math.max(0, toNext),
      total,
      walked: Math.min(walked, total),
    };
  }, [route, state, steps, fix, heading]);

  return {
    ...state,
    ...view,
    legIndex: state.leg,
    playing,
    rate,
    mode,
    heading,
    sensors,
    fix,
    setMode: (m) => {
      setMode(m);
      setFix(null);
      setPlaying(true);
    },
    toggle: () => setPlaying((p) => !p),
    faster: () => setRate((r) => RATES[(RATES.indexOf(r) + 1) % RATES.length]),
    confirm: () => {
      set((old) => ({ ...old, leg: old.leg + 1, d: 0, waiting: false }));
      setFix(null);
    },
    restart: () => {
      set(fresh);
      setPlaying(true);
      setFix(null);
      setAnchor((a) => a + 1);
    },
    // Khách thấy chấm lệch: đặt lại vị trí về điểm trên tuyến đang hiện.
    recenter: () => setAnchor((a) => a + 1),
    // Nhảy tới một bước trong danh sách các bước.
    jump: (i) => {
      const s = route.steps[i];
      set((old) => ({ ...old, leg: route.legs.indexOf(s.leg), d: s.off, waiting: false, done: false }));
      setPlaying(true);
      setAnchor((a) => a + 1);
    },
  };
}
