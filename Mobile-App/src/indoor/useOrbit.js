import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Platform } from 'react-native';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const initial = { angle: -10, zoom: 1, tilt: 0.52, x: 0, y: 0 };
const span = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const center = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

// Cùng một cách xử lý kéo chuột, bút và chạm. Không nhận thao tác từ thanh chọn tầng.
export default function useOrbit({ index, count, onIndex, onTap, width, height }) {
  const surface = useRef(null);
  const [camera, setCamera] = useState(initial);
  const [used, setUsed] = useState(false);
  const live = useRef(null);
  live.current = { index, count, onIndex, onTap, width, height };
  const input = useMemo(() => {
    let view = initial,
      gesture = null,
      tick = null;
    const stop = () => {
      if (tick != null) globalThis.cancelAnimationFrame(tick);
      tick = null;
    };
    const draw = (c) => {
      const zoom = clamp(c.zoom, 0.6, 3.4);
      const limit = Math.max(0, zoom - 1) * 0.45;
      const { width: w, height: h } = live.current;
      view = { ...c, zoom, x: clamp(c.x, -w * limit, w * limit), y: clamp(c.y, -h * limit, h * limit) };
      setCamera(view);
    };
    const adjust = (factor) => {
      stop();
      setUsed(true);
      draw({ ...view, zoom: view.zoom * factor });
    };
    const begin = (points, continued = false) => {
      stop();
      const [a, b] = points;
      if (!a) {
        gesture = null;
        return;
      }
      gesture = {
        a,
        origin: view,
        index: live.current.index,
        which: live.current.index,
        mode: b ? 'pinch' : continued ? 'pan' : '',
        time: Date.now(),
        prev: a,
        velocity: 0,
        mid: b ? center(a, b) : a,
        distance: b ? Math.max(1, span(a, b)) : 0,
      };
    };
    const move = (points) => {
      const [a, b] = points,
        g = gesture;
      if (!a || !g) return;
      if (!!b !== (g.mode === 'pinch')) return begin(points, true);
      const { width: w, height: h, count, onIndex } = live.current;
      const dx = a.x - g.a.x,
        dy = a.y - g.a.y;
      if (!g.mode) {
        if (Math.hypot(dx, dy) < 5) return;
        g.mode = Math.abs(dy) > Math.abs(dx) * 1.15 ? 'level' : 'orbit';
        setUsed(true);
      }
      const v = g.origin;
      if (b) {
        const mid = center(a, b);
        draw({
          ...v,
          zoom: (v.zoom * span(a, b)) / g.distance,
          x: v.x + mid.x - g.mid.x,
          y: v.y + mid.y - g.mid.y,
        });
        setUsed(true);
      } else if (g.mode === 'orbit') {
        const t = Date.now(),
          speed = (a.x - g.prev.x) / Math.max(8, t - g.time);
        g.velocity = clamp(0.55 * g.velocity + 0.45 * speed, -1.6, 1.6);
        g.prev = a;
        g.time = t;
        draw({ ...v, angle: v.angle + (dx * 215) / w, tilt: clamp(v.tilt - (dy * 0.6) / h, 0.26, 0.82) });
      } else if (g.mode === 'pan') {
        draw({ ...v, x: v.x + dx, y: v.y + dy });
      } else {
        const next = clamp(g.index - Math.round(dy / clamp(h * 0.16, 55, 94)), 0, count - 1);
        if (next !== g.which) {
          g.which = next;
          onIndex(next);
        }
      }
    };
    const end = (points, cancel = false) => {
      const g = gesture;
      if (!g) return;
      gesture = null;
      if (cancel) return;
      if (points.length) return begin(points, true);
      if (!g.mode) return live.current.onTap(g.a);
      if (g.mode !== 'orbit' || Date.now() - g.time > 80 || Math.abs(g.velocity) < 0.16) return;
      let time = Date.now(),
        speed = (g.velocity * 140) / live.current.width;
      const coast = () => {
        const t = Date.now(),
          dt = Math.min(t - time, 36);
        speed *= Math.exp(-dt / 130);
        time = t;
        draw({ ...view, angle: view.angle + speed * dt });
        tick = Math.abs(speed) > 0.012 ? globalThis.requestAnimationFrame(coast) : null;
      };
      tick = globalThis.requestAnimationFrame(coast);
    };
    return {
      begin,
      move,
      end,
      stop,
      adjust,
      reset: () => {
        stop();
        draw(initial);
      },
    };
  }, []);
  useEffect(() => input.stop, [input]);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const el = surface.current;
    if (!el) return;
    const mouse = new Map();
    const point = (e) => {
      const rect = el.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    const down = (e) => {
      if (e.button !== 0) return;
      el.setPointerCapture(e.pointerId);
      mouse.set(e.pointerId, point(e));
      input.begin([...mouse.values()]);
    };
    const drag = (e) => {
      if (!mouse.has(e.pointerId)) return;
      mouse.set(e.pointerId, point(e));
      input.move([...mouse.values()]);
    };
    const up = (e) => {
      if (!mouse.delete(e.pointerId)) return;
      input.end([...mouse.values()], e.type !== 'pointerup');
    };
    const wheel = (e) => {
      e.preventDefault();
      input.adjust(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 16 : 1), -125, 125) * 0.0025));
    };
    const actions = {
      pointerdown: down,
      pointermove: drag,
      pointerup: up,
      pointercancel: up,
      lostpointercapture: up,
      wheel,
    };
    Object.entries(actions).forEach(([name, fn]) => el.addEventListener(name, fn, { passive: false }));
    return () => Object.entries(actions).forEach(([name, fn]) => el.removeEventListener(name, fn));
  }, [input]);
  const handlers = useMemo(() => {
    if (Platform.OS === 'web') return {};
    const touches = (e) => e.nativeEvent.touches.map((t) => ({ x: t.locationX, y: t.locationY }));
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => input.begin(touches(e)),
      onPanResponderMove: (e) => input.move(touches(e)),
      onPanResponderRelease: () => input.end([]),
      onPanResponderTerminate: () => input.end([], true),
      onPanResponderTerminationRequest: () => false,
    }).panHandlers;
  }, [input]);
  return { camera, used, handlers, surface, adjust: input.adjust, reset: input.reset };
}
