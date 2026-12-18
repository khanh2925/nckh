import { forwardRef, useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { G, Path, Circle } from 'react-native-svg';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle, withDecay, cancelAnimation, runOnJS } from 'react-native-reanimated';
import Icon from '../Icon';
import { C } from '../theme';
import { ALWAYS, BUILDINGS, TYPE_ICON, categoryOf, gateNumber, isGatePlate } from '../data/venue';

// Bản đồ tầng vẽ bằng vector từ mặt bằng thật. Kéo, chụm hai ngón, chạm đúp để phóng to.
// Trong lúc kéo/chụm chỉ biến đổi khung nhìn (mượt); thả tay ra thì vẽ lại SVG ở tỉ lệ mới cho nét sắc.
import { P, CAT } from '../palette';
import TileLayer from './TileLayer';
const ROOMS = new Set(['#EEEEF0', '#E7EEFB', '#E2E2E6', '#D6D6DB']);
const STROKE = { 1: [() => P().stroke[0], 0.75], 2: [() => P().stroke[1], 1.4] };

function fitView(floor, W, H, top, bottom, pts = floor.pois, pad = 600) {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  let minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const padX = (maxX - minX) * 0.1 + pad, padY = (maxY - minY) * 0.06 + pad;
  minX -= padX; maxX += padX; minY -= padY; maxY += padY;
  const availH = H - top - bottom;
  const S = Math.min((W - 32) / (maxX - minX), availH / (maxY - minY));
  return {
    S,
    tx: (W - (maxX - minX) * S) / 2 - minX * S,
    ty: top + (availH - (maxY - minY) * S) / 2 - minY * S,
  };
}

// Lùi khung ra k lần quanh tâm vùng nhìn (để thấy cả khuôn viên quanh nhà ga).
function zoomOut(v, k, W, H, top, bottom) {
  const cx = W / 2, cy = top + (H - top - bottom) / 2;
  const S = v.S * k;
  return { S, tx: cx - ((cx - v.tx) / v.S) * S, ty: cy - ((cy - v.ty) / v.S) * S };
}
const OPEN_ZOOM = 0.55;

const FloorMap = forwardRef(function FloorMap({ floor, top, bottom, filter, selected, onSelect, onBuilding, you, route, overview, venueLabel, stops }, ref) {
  const MIN = overview ? 0.003 : 0.08;
  const { width: W, height: H } = useWindowDimensions();
  const cx = W / 2, cy = H / 2;
  const [view, setView] = useState(() => fitView(floor, W, H, top, bottom));
  const [base, setBase] = useState(() => view.S);

  // Đổi tầng: vẽ lại vừa khung. (Sheet cao lên khi chọn điểm thì không căn lại.)
  const pad = useRef({ top, bottom });
  pad.current = { top, bottom };
  useLayoutEffect(() => {
    const v = fitView(floor, W, H, pad.current.top, pad.current.bottom);
    setView(zoomOut(v, OPEN_ZOOM, W, H, pad.current.top, pad.current.bottom));
    setBase(v.S);
  }, [floor, W, H]);

  // Bấm chip: lùi/tiến khung cho thấy hết các điểm thuộc nhóm đó (không phóng quá 4 lần).
  useLayoutEffect(() => {
    if (!filter) return;
    const pts = floor.pois.filter((p) => categoryOf(p) === filter);
    if (!pts.length) return;
    const v = fitView(floor, W, H, pad.current.top, pad.current.bottom, pts);
    if (v.S > base * 4) {
      const k = (base * 4) / v.S;
      const mx = (W / 2 - v.tx) / v.S, my = (pad.current.top + (H - pad.current.top - pad.current.bottom) / 2 - v.ty) / v.S;
      v.S *= k; v.tx = W / 2 - mx * v.S; v.ty = pad.current.top + (H - pad.current.top - pad.current.bottom) / 2 - my * v.S;
    }
    setView(v);
  }, [filter]);

  // Biến đổi tạm thời trong lúc tay đang chạm.
  const ls = useSharedValue(1);
  const fx = useSharedValue(cx), fy = useSharedValue(cy);
  const px = useSharedValue(0), py = useSharedValue(0);
  const bx = useSharedValue(0), by = useSharedValue(0);
  const vx = useSharedValue(0), vy = useSharedValue(0);
  const touching = useSharedValue(0);
  const decays = useSharedValue(0);

  useLayoutEffect(() => {
    ls.value = 1; px.value = 0; py.value = 0; fx.value = cx; fy.value = cy;
  }, [view]);

  const commit = useCallback((scale, dx, dy) => {
    setView((v) => {
      const S = Math.max(base * MIN, Math.min(base * 14, v.S * scale));
      const k = S / v.S;
      return { S, tx: (v.tx - cx) * k + cx + dx, ty: (v.ty - cy) * k + cy + dy };
    });
  }, [base, cx, cy, MIN]);

  const zoomAt = useCallback((x, y, k) => {
    setView((v) => {
      const S = Math.max(base * MIN, Math.min(base * 14, v.S * k));
      const r = S / v.S;
      return { S, tx: x - (x - v.tx) * r, ty: y - (y - v.ty) * r };
    });
  }, [base, MIN]);

  // Điểm đang hiện trên bản đồ (theo mức phóng và chip lọc).
  const z = view.S / base;
  const markers = useMemo(() => {
    const out = [];
    if (overview || stops) return out;
    for (const p of floor.pois) {
      const cat = categoryOf(p);
      const gate = isGatePlate(p);
      const isSel = selected && selected.id === p.id;
      let show;
      if (isSel) show = true;
      else if (filter) show = cat === filter;
      else show = gate || ALWAYS.has(p.type) || z >= 2;
      if (!show) continue;
      const x = p.x * view.S + view.tx, y = p.y * view.S + view.ty;
      if (x < -40 || x > W + 40 || y < -40 || y > H + 40) continue;
      out.push({ p, x, y, gate, isSel, hit: !!filter });
    }
    // Điểm chồng lên nhau (vd. WC nam và nữ sát nhau) thì chỉ giữ một: biển số cửa và điểm đang chọn ưu tiên.
    out.sort((a, b) => (b.isSel - a.isSel) || (b.gate - a.gate));
    const kept = [];
    for (const m of out) {
      const gap = m.gate ? 26 : 22;
      if (!m.isSel && kept.some((k) => Math.abs(k.x - m.x) < gap && Math.abs(k.y - m.y) < gap)) continue;
      kept.push(m);
    }
    // Tên điểm (khi phóng to): bỏ tên nào đè lên ô hoặc tên khác.
    if (z >= 3.2) {
      const boxes = kept.map((m) => [m.x - 13, m.y - 13, m.x + 13, m.y + 13]);
      for (const m of kept) {
        if (m.gate || m.isSel) continue;
        const w = Math.min(124, m.p.name.length * 6.4 + 4);
        const r = [m.x + 14, m.y - 8, m.x + 14 + w, m.y + 8];
        const hit = boxes.some((b) => b !== null && !(r[2] < b[0] || r[0] > b[2] || r[3] < b[1] || r[1] > b[3]) && !(b[0] === m.x - 13 && b[1] === m.y - 13));
        if (!hit) { m.label = true; boxes.push(r); }
      }
    }
    return kept;
  }, [floor, view, filter, selected, z, W, H, overview, !!stops]);

  // Nhãn các nhà ga khác trên khuôn viên: chạm để chuyển ga.
  const halls = useMemo(() => (overview || !onBuilding ? [] : floor.others).map((o) => {
    const name = BUILDINGS.find((b) => b.code === o.code)?.name || o.code;
    return { code: o.code, name, x: o.x * view.S + view.tx, y: o.y * view.S + view.ty, w: name.length * 7.4 + 40 };
  }).filter((o) => o.x > o.w / 2 + 8 && o.x < W - o.w / 2 - 8 && o.y > top + 24 && o.y < H - bottom - 24), [floor, view, W, H, top, bottom, overview, onBuilding, stops]);

  const pick = useCallback((x, y) => {
    const hall = halls.find((o) => Math.abs(o.x - x) < o.w / 2 && Math.abs(o.y - y) < 18);
    if (hall) return onBuilding?.(hall.code);
    let best = null, bd = 26 * 26;
    for (const m of markers) {
      const d = (m.x - x) ** 2 + (m.y - y) ** 2;
      if (d < bd) { bd = d; best = m.p; }
    }
    onSelect(best);
  }, [markers, onSelect, halls, onBuilding]);

  useImperativeHandle(ref, () => ({
    focus(point, zoom = 3) {
      const S = base * zoom;
      setView({ S, tx: cx - point.x * S, ty: top + (H - top - bottom) * 0.42 - point.y * S });
    },
    fit() {
      const v = fitView(floor, W, H, top, bottom);
      setView(v);
    },
    // Khung mở đầu của tầng (thấy cả phố quanh ga).
    open() {
      const v = fitView(floor, W, H, top, bottom);
      setView(zoomOut(v, OPEN_ZOOM, W, H, top, bottom));
    },
    // Cho thấy hết một tuyến hoặc nhóm điểm (không phóng quá 5 lần).
    fitPts(pts, t = top, b = bottom, pad) {
      const v = fitView(floor, W, H, t, b, pts, pad);
      setView(v.S > base * 5 ? zoomOut(v, (base * 5) / v.S, W, H, t, b) : v);
    },
    // Toạ độ bản vẽ của điểm giữa vùng nhìn (chỗ ghim của màn Chọn trên bản đồ).
    center() {
      const v = viewRef.current;
      return { x: (cx - v.tx) / v.S, y: (top + (H - top - bottom) * 0.42 - v.ty) / v.S };
    },
  }), [base, cx, top, bottom, H, W, floor]);
  const viewRef = useRef(view);
  viewRef.current = view;

  const end = () => {
    'worklet';
    touching.value -= 1;
    if (touching.value > 0) return;
    const sp = Math.hypot(vx.value, vy.value);
    if (Math.abs(ls.value - 1) < 0.02 && sp > 250) {
      decays.value = 2;
      const done = (fin) => {
        'worklet';
        if (!fin) return;
        decays.value -= 1;
        if (decays.value === 0) runOnJS(commit)(1, px.value, py.value);
      };
      px.value = withDecay({ velocity: vx.value, deceleration: 0.996 }, done);
      py.value = withDecay({ velocity: vy.value, deceleration: 0.996 }, done);
    } else {
      runOnJS(commit)(ls.value, (fx.value - cx) * (1 - ls.value) + px.value, (fy.value - cy) * (1 - ls.value) + py.value);
    }
  };

  const pan = Gesture.Pan()
    .averageTouches(true)
    .onStart(() => {
      cancelAnimation(px); cancelAnimation(py);
      touching.value += 1;
      bx.value = px.value; by.value = py.value; vx.value = 0; vy.value = 0;
    })
    .onUpdate((e) => { px.value = bx.value + e.translationX; py.value = by.value + e.translationY; })
    .onEnd((e) => { vx.value = e.velocityX; vy.value = e.velocityY; end(); });

  const pinch = Gesture.Pinch()
    .onStart((e) => {
      cancelAnimation(px); cancelAnimation(py);
      touching.value += 1;
      fx.value = e.focalX; fy.value = e.focalY;
    })
    .onUpdate((e) => { ls.value = e.scale; })
    .onEnd(() => { end(); });

  const doubleTap = Gesture.Tap().numberOfTaps(2).maxDuration(250).onEnd((e, ok) => { if (ok) runOnJS(zoomAt)(e.x, e.y, 2); });
  const tap = Gesture.Tap().maxDuration(250).onEnd((e, ok) => { if (ok) runOnJS(pick)(e.x, e.y); });
  const gesture = Gesture.Simultaneous(pan, pinch, Gesture.Exclusive(doubleTap, tap));

  const live = useAnimatedStyle(() => ({
    transform: [
      { translateX: (fx.value - cx) * (1 - ls.value) + px.value },
      { translateY: (fy.value - cy) * (1 - ls.value) + py.value },
      { scale: ls.value },
    ],
  }));

  // Hình khối chỉ tạo lại khi đổi tầng; nét giữ độ dày theo màn hình.
  // Bản đồ nổi khối (kiểu Mappedin/Apple Maps): sàn xám nhạt, phòng trắng nhô lên có cạnh tường,
  // phòng có điểm bên trong được tô nhạt theo nhóm (ăn uống, vệ sinh, thủ tục...).
  const layers = useMemo(() => {
    const floorL = [], sides = [], tops = [], lines = [];
    floor.shapes.forEach(([fill, sk, d, cat], i) => {
      const c = cat && CAT[cat];
      const room = c || ROOMS.has(fill);
      if (fill === 'none') {
        lines.push(<Path key={i} d={d} fill="none" stroke={STROKE[sk][0]()} strokeWidth={STROKE[sk][1]} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />);
      } else if (room) {
        const top = c ? c.room : fill === '#E7EEFB' ? '#E8EFFC' : '#FFFFFF';
        const side = c ? c.edge : fill === '#E7EEFB' ? '#C9D7F2' : '#D5D7DE';
        sides.push(<Path key={i} d={d} fill={side} />);
        tops.push(<Path key={i} d={d} fill={top} stroke={side} strokeWidth={0.75} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />);
      } else {
        floorL.push(<Path key={i} d={d} fill={fill === '#FFFFFF' ? '#F3F3F6' : P().fill[fill] || fill} stroke={sk ? STROKE[sk][0]() : 'none'} strokeWidth={sk ? STROKE[sk][1] : 0} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />);
      }
    });
    return { floorL, sides, tops, lines };
  }, [floor]);
  const footprint = useMemo(() => floor.shapes.filter(([fill, sk]) => sk === 2 && fill !== 'none').map(([, , d], i) => <Path key={i} d={d} />), [floor]);

  const yourPos = you && { x: you.x * view.S + view.tx, y: you.y * view.S + view.ty };

  // Tuyến đường (toạ độ bản vẽ): viền trắng + nét xanh, giữ độ dày theo màn hình.
  const routeD = route && route.length > 1 ? 'M' + route.map((p) => `${Math.round(p.x)} ${Math.round(p.y)}`).join(' L') : null;
  const r0 = route && route[0] && { x: route[0].x * view.S + view.tx, y: route[0].y * view.S + view.ty };

  // Màn chọn địa điểm: một ghim cho cả sân bay.
  const vp = overview && (() => {
    const xs = floor.pois.map((p) => p.x), ys = floor.pois.map((p) => p.y);
    const mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
    return { x: mx * view.S + view.tx, y: my * view.S + view.ty };
  })();

  return (
    <GestureDetector gesture={gesture}>
      <View style={s.fill} collapsable={false}>
        <Animated.View style={[s.fill, live]}>
          <TileLayer geo={floor.geo} view={view} base={base} W={W} H={H} />
          <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
            {!overview && (
              <>
                <G transform={`translate(${view.tx} ${view.ty + 6}) scale(${view.S})`} fill="rgba(30,35,50,0.05)">{footprint}</G>
                <G transform={`translate(${view.tx} ${view.ty + 2}) scale(${view.S})`} fill="rgba(30,35,50,0.07)">{footprint}</G>
              </>
            )}
            {!overview && <G transform={`translate(${view.tx} ${view.ty}) scale(${view.S})`}>{layers.floorL}</G>}
            {!overview && <G transform={`translate(${view.tx} ${view.ty + Math.min(4, 1 + z)}) scale(${view.S})`}>{layers.sides}</G>}
            <G transform={`translate(${view.tx} ${view.ty}) scale(${view.S})`}>
              {!overview && layers.tops}
              {!overview && layers.lines}
              {routeD && <Path d={routeD} fill="none" stroke="#fff" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
              {routeD && <Path d={routeD} fill="none" stroke={C.accent} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
            </G>
            {r0 && !yourPos && <Circle cx={r0.x} cy={r0.y} r={6} fill="#fff" stroke={C.accent} strokeWidth={3} />}
          </Svg>
          {vp && (
            <View pointerEvents="none" style={[s.venue, { left: vp.x - 18, top: vp.y - 18 }]}>
              <View style={s.venueDot}><Icon name="plane" size={16} color="#fff" stroke={2} /></View>
              {venueLabel ? <Text style={s.venueText} numberOfLines={1}>{venueLabel}</Text> : null}
            </View>
          )}
          {halls.map((o) => (
            <View key={o.code} pointerEvents="none" style={[s.hall, { left: o.x - o.w / 2, top: o.y - 16, width: o.w }]}>
              <Icon name="plane" size={14} color={C.ink2} stroke={2} />
              <Text style={s.hallText} numberOfLines={1}>{o.name}</Text>
              <Icon name="chevron-right" size={14} color={C.muted} stroke={2} />
            </View>
          ))}
          {markers.map(({ p, x, y, gate, isSel, hit, label }) =>
            isSel ? (
              <View key={p.id} pointerEvents="none" style={[s.pinWrap, { left: x - 18, top: y - 44 }]}>
                <View style={s.pin}><Icon name={gate ? 'plane' : p.type === 'gate' ? 'store' : TYPE_ICON[p.type] || 'map-pin'} size={18} color="#fff" stroke={2} /></View>
                <View style={s.pinTail} />
              </View>
            ) : gate ? (
              <View key={p.id} pointerEvents="none" style={[s.plate, hit && s.plateHit, { left: x - 17, top: y - 12 }]}>
                <Text style={[s.plateText, hit && { color: '#fff' }]} numberOfLines={1}>{gateNumber(p)}</Text>
              </View>
            ) : (
              <View key={p.id} pointerEvents="none" style={[s.poiWrap, { left: x - 12, top: y - 12 }]}>
                <View style={[s.tile, { backgroundColor: CAT[categoryOf(p)].color }, hit && s.tileHit]}>
                  <Icon name={p.type === 'gate' ? 'store' : TYPE_ICON[p.type] || 'info'} size={13} color="#fff" stroke={2.25} />
                </View>
                {label && <Text style={s.name} numberOfLines={1}>{p.name}</Text>}
              </View>
            )
          )}
          {stops && stops.filter((p) => p.building === floor.building && p.level === floor.level).map((p) => {
            const x = p.x * view.S + view.tx, y = p.y * view.S + view.ty;
            const on = p.state === 'cur';
            return (
              <View key={p.n} pointerEvents="none" style={[s.stop, on && s.stopOn, p.state === 'done' && s.stopDone, { left: x - (on ? 17 : 14), top: y - (on ? 17 : 14) }]}>
                {p.state === 'done' ? <Icon name="check" size={14} color="#fff" stroke={2.75} /> : <Text style={[s.stopText, on && { color: '#fff', fontSize: 15 }]}>{p.n}</Text>}
              </View>
            );
          })}
          {yourPos && (
            <View pointerEvents="none" style={[s.youWrap, { left: yourPos.x - 20, top: yourPos.y - 20 }]}>
              <View style={s.youHalo} />
              <View style={s.youDot} />
            </View>
          )}
        </Animated.View>
      </View>
    </GestureDetector>
  );
});

export default FloorMap;

const s = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFillObject, backgroundColor: 'transparent' },
  youWrap: { position: 'absolute', width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  youHalo: { position: 'absolute', width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(21,93,252,0.14)' },
  hall: { position: 'absolute', height: 32, borderRadius: 16, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, boxShadow: '0 0 0 0.5px rgba(0,0,0,0.12), 0 1px 4px rgba(0,0,0,0.1)' },
  hallText: { fontSize: 13, fontWeight: '600', color: C.ink },
  youDot: { width: 16, height: 16, borderRadius: 8, backgroundColor: C.accent, borderWidth: 3, borderColor: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,0.25)' },
  plate: { position: 'absolute', minWidth: 34, height: 24, paddingHorizontal: 5, borderRadius: 7, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 0 0.5px rgba(0,0,0,0.18), 0 1px 3px rgba(0,0,0,0.08)' },
  plateHit: { backgroundColor: C.accent },
  plateText: { fontSize: 12, fontWeight: '600', color: C.ink, fontVariant: ['tabular-nums'] },
  poiWrap: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 4 },
  tile: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,0.22)' },
  tileHit: { transform: [{ scale: 1.15 }] },
  name: { fontSize: 11, fontWeight: '600', color: C.ink, maxWidth: 120, textShadowColor: '#fff', textShadowRadius: 3, textShadowOffset: { width: 0, height: 0 } },
  venue: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 6 },
  venueDot: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.accent, borderWidth: 3, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px rgba(0,0,0,0.25)' },
  venueText: { fontSize: 14, fontWeight: '700', color: C.ink, textShadowColor: '#fff', textShadowRadius: 4, textShadowOffset: { width: 0, height: 0 } },
  stop: { position: 'absolute', width: 28, height: 28, borderRadius: 14, backgroundColor: '#fff', borderWidth: 2.5, borderColor: C.accent, alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 4px rgba(0,0,0,0.18)' },
  stopOn: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.accent, borderColor: '#fff', borderWidth: 3, boxShadow: '0 0 0 6px rgba(21,93,252,0.16), 0 2px 6px rgba(0,0,0,0.2)' },
  stopDone: { backgroundColor: C.accent, borderColor: '#fff' },
  stopText: { fontSize: 13, fontWeight: '700', color: C.accent },
  pinWrap: { position: 'absolute', width: 36, alignItems: 'center' },
  pin: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.accent, borderWidth: 2.5, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px rgba(0,0,0,0.2)' },
  pinTail: { width: 3, height: 8, backgroundColor: C.accent, borderRadius: 2, marginTop: -1 },
});
