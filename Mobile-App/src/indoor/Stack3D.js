import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, Platform, ScrollView } from 'react-native';
import Svg, { G, Path, Circle, Ellipse, Polyline, Line, Text as SvgText } from 'react-native-svg';
import { ui, brand, Tap, Square } from './Kit';
import { floorName, floorLabel } from './venue';
import { fillOf } from './Plan';
import useOrbit from './useOrbit';

// Khung bao của các mảng vẽ (đường SVG chỉ có M/L/H/V/C/Z, hoa hoặc thường),
// để tấm tầng nằm gọn trong màn hình. Đường cong chỉ lấy điểm cuối, đủ cho khung bao.
export function pathPoints(d, out) {
  const tokens = d.match(/[MmLlHhVvCcSsQqZz]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) || [];
  let cmd = 'M',
    x = 0,
    y = 0,
    sx = 0,
    sy = 0,
    i = 0;
  const num = () => parseFloat(tokens[i++]);
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) cmd = tokens[i++];
    const rel = cmd === cmd.toLowerCase();
    switch (cmd.toUpperCase()) {
      case 'Z':
        x = sx;
        y = sy;
        continue;
      case 'H':
        x = (rel ? x : 0) + num();
        break;
      case 'V':
        y = (rel ? y : 0) + num();
        break;
      case 'C':
        i += 4;
        x = (rel ? x : 0) + num();
        y = (rel ? y : 0) + num();
        break;
      case 'S':
      case 'Q':
        i += 2;
        x = (rel ? x : 0) + num();
        y = (rel ? y : 0) + num();
        break;
      default: {
        const nx = num(),
          ny = num();
        x = (rel ? x : 0) + nx;
        y = (rel ? y : 0) + ny;
        if (cmd === 'M' || cmd === 'm') {
          sx = x;
          sy = y;
          cmd = rel ? 'l' : 'L';
        }
      }
    }
    if (Number.isFinite(x) && Number.isFinite(y)) out.push([x, y]);
  }
}

function bounds(floors) {
  const pts = [];
  for (const f of floors)
    for (const [fill, , d] of f.shapes) if (fill !== 'none' && d.length > 8) pathPoints(d, pts);
  if (pts.length < 2) for (const f of floors) pts.push(...f.pois.map((p) => [p.x, p.y]));
  const xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1]);
  const left = Math.min(...xs),
    right = Math.max(...xs),
    top = Math.min(...ys),
    bottom = Math.max(...ys);
  const padX = (right - left) * 0.02,
    padY = (bottom - top) * 0.02;
  return {
    cx: (left + right) / 2,
    cy: (top + bottom) / 2,
    w: right - left + 2 * padX,
    h: bottom - top + 2 * padY,
  };
}

const noLegs = [];
const clamp = (n, a, b) => Math.max(a, Math.min(n, b));
const webSurface = { touchAction: 'none', cursor: 'grab', userSelect: 'none' };

// Mô hình trong hệ tọa độ mặt bằng. Các đường bao ngoài được đùn theo trục z.
// Hình chiếu song song giữ thang tại cùng một vị trí x khi xoay cả tòa.
function geometry(f) {
  const outlines = [],
    rooms = [];
  for (const [fill, line, d, group] of f.shapes) {
    if (fill === 'none') continue;
    if (line === 2) {
      const pts = [];
      pathPoints(d, pts);
      if (pts.length > 2) outlines.push({ d, pts });
    } else rooms.push({ d, fill: fillOf(fill, group), group });
  }
  return {
    floor: f,
    outlines,
    rooms,
    faces: outlines.flatMap(({ pts }) => pts.map((p, i) => [p, pts[(i + 1) % pts.length]])),
    plan: f.shapes.map(([fill, line, d, group], i) =>
      fill === 'none' ? null : (
        <Path
          key={i}
          d={d}
          fill={line === 2 ? '#fbfdfd' : fillOf(fill, group)}
          stroke="#a4b5c1"
          strokeWidth={0.7}
          vectorEffect="non-scaling-stroke"
        />
      ),
    ),
  };
}
function usePosition(index) {
  const [position, setPosition] = useState(index);
  const value = useRef(index);
  useEffect(() => {
    if (value.current === index) return;
    const start = value.current,
      t0 = Date.now();
    let id;
    function frame() {
      const t = Math.min(1, (Date.now() - t0) / 260);
      value.current = start + (index - start) * (1 - (1 - t) ** 3);
      setPosition(value.current);
      if (t < 1) id = globalThis.requestAnimationFrame(frame);
    }
    id = globalThis.requestAnimationFrame(frame);
    return () => globalThis.cancelAnimationFrame(id);
  }, [index]);
  return position;
}

// Các mặt bên có sắc độ riêng theo hướng chiếu, kèm dải cửa sổ.
function elevations(model, project, depth, active) {
  const sides = [[], []],
    windows = [[], []];
  for (const [a, b] of model.faces) {
    const p = project(a[0], a[1]),
      q = project(b[0], b[1]);
    const dx = q.x - p.x,
      dy = q.y - p.y;
    if (Math.hypot(dx, dy) < 1) continue;
    const side = dx * dy > 0 ? 0 : 1;
    sides[side].push(`M${p.x} ${p.y}l${dx} ${dy}v${depth}l${-dx} ${-dy}z`);
    if (Math.abs(dx) < 6 || depth < 4) continue;
    const n = Math.max(1, Math.round(Math.hypot(dx, dy) / 11));
    for (let i = 0; i < n; i++) {
      const k = (i + 0.13) / n;
      windows[side].push(
        `M${p.x + k * dx} ${p.y + k * dy + depth * 0.21}l${(0.72 * dx) / n} ${(0.72 * dy) / n}v${depth * 0.51}l${(-0.72 * dx) / n} ${(-0.72 * dy) / n}z`,
      );
    }
  }
  return [sides, windows].map((paths, j) =>
    paths.map((parts, k) =>
      parts.length ? (
        <Path
          key={j + '-' + k}
          d={parts.join(' ')}
          fill={
            (active
              ? [
                  ['#148c80', '#096c65'],
                  ['#7dcac0', '#5aaba4'],
                ]
              : [
                  ['#b8cad2', '#93abb8'],
                  ['#8aa7b5', '#7294a6'],
                ])[j][k]
          }
        />
      ) : null,
    ),
  );
}

function FloorStrip({ floors, index, onIndex }) {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  const size = Math.max(44, Math.min(55, width / Math.min(7, floors.length)));
  useEffect(() => {
    if (width) ref.current?.scrollTo({ x: Math.max(0, (index + 0.5) * size - width / 2), animated: true });
  }, [width, index, size]);
  return (
    <View style={styles.strip}>
      <Tap
        label="Tầng thấp hơn"
        disabled={index === 0}
        style={styles.arrow}
        onPress={() => onIndex(index - 1)}
      >
        <Text style={styles.chevron}>‹</Text>
      </Tap>
      <View style={ui.flex} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <ScrollView
          ref={ref}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
        >
          {floors.map((f, i) => (
            <Tap
              key={f.id}
              label={'Xem ' + floorName(f.level)}
              selected={i === index}
              onPress={() => onIndex(i)}
              style={[styles.choice, { width: size }]}
            >
              <View style={[styles.floorNumber, i === index && { backgroundColor: brand }]}>
                <Text style={[ui.label, { color: i === index ? 'white' : '#405867' }]}>
                  {floorLabel(f.level)}
                </Text>
              </View>
            </Tap>
          ))}
        </ScrollView>
      </View>
      <Tap
        label="Tầng cao hơn"
        disabled={index === floors.length - 1}
        style={styles.arrow}
        onPress={() => onIndex(index + 1)}
      >
        <Text style={styles.chevron}>›</Text>
      </Tap>
    </View>
  );
}

const grid = Array.from(
  { length: 39 },
  (_, i) => `M${(i - 19) * 34} -680v1360M-680 ${(i - 19) * 34}h1360`,
).join(' ');

export default function Stack3D({ building, level, route, onFocus }) {
  const [box, setBox] = useState({ width: 360, height: 490 });
  const { width, height } = box;
  const all = useMemo(() => [...building.floors].sort((a, b) => a.level - b.level), [building]);
  const legs = route?.legs || noLegs;
  const floors = legs.length ? all.filter((f) => legs.some((l) => l.floor === f)) : all;
  const index = Math.max(
    0,
    floors.findIndex((f) => f.level === level),
  );
  const position = usePosition(index);
  const b = useMemo(() => bounds(all), [all]);
  const meshes = useMemo(() => new Map(all.map((f) => [f, geometry(f)])), [all]);
  const count = floors.length;
  const onIndex = (i) => {
    if (floors[i]) onFocus(floors[i].level);
  };
  const onTap = (p) => {
    const nearest = rows.reduce((a, r) => (Math.abs(r.y - p.y) < Math.abs(a.y - p.y) ? r : a));
    if (Math.abs(p.x - x0) < spanX / 2 + 10 && Math.abs(nearest.y - p.y) < spanY / 2 + 8) onIndex(nearest.i);
  };
  const { camera, handlers, surface, adjust, reset, used } = useOrbit({
    index,
    count,
    onIndex,
    onTap,
    width,
    height,
  });
  const { angle, zoom, tilt } = camera;
  const radians = (angle * Math.PI) / 180,
    cos = Math.cos(radians),
    sin = Math.sin(radians);
  const short = height < 350;
  const extent = useMemo(() => {
    let radius = 0;
    for (const m of meshes.values())
      for (const { pts } of m.outlines)
        for (const [x, y] of pts) radius = Math.max(radius, Math.hypot(x - b.cx, y - b.cy));
    return radius * 2 || Math.hypot(b.w, b.h);
  }, [b, meshes]);
  const usable = Math.max(90, height - (short ? 45 : 86));
  const pitch = clamp((usable * 0.23) / Math.max(1, count - 1), 4, 13);
  const maxHeight = Math.max(52, (usable - pitch * (count - 1)) / (count === 2 ? 2.17 : 2.72));
  const unit = Math.min((width - (short ? 46 : 40)) / extent, maxHeight / (extent * 0.52));
  const s = unit * zoom;
  const spanX = extent * s,
    spanY = spanX * tilt;
  const x0 = width / 2 + camera.x;
  const gap = (count === 2 ? 1.17 : 0.87) * spanY;
  const z = (i) => (i - position) * pitch * zoom + clamp(i - position, -1, 1) * gap;
  const center = height / 2 + (short ? 4 : 0) + camera.y + (z(0) + z(count - 1)) / 2;
  const rows = floors.map((floor, i) => ({ floor, i, y: center - z(i), model: meshes.get(floor) }));
  const yLevel = new Map(rows.map((r) => [r.floor.level, r.y]));
  const project = (x, y) => ({
    x: s * ((x - b.cx) * cos - (y - b.cy) * sin),
    y: s * tilt * ((x - b.cx) * sin + (y - b.cy) * cos),
  });
  const locate = (p, level) => {
    const q = project(p.x, p.y);
    return { x: x0 + q.x, y: yLevel.get(level) + q.y };
  };
  const transform = `scale(${s} ${s * tilt}) rotate(${angle}) translate(${-b.cx} ${-b.cy})`;
  const depth = clamp(pitch * zoom * 0.94, 3, 15);
  const groundY = rows[0].y + depth + 4;
  const focus = rows[index];
  const rowPath = useMemo(
    () =>
      new Map(
        all.map((f) => [
          f,
          f.shapes
            .filter(([, line]) => line === 2)
            .map(([, , d]) => d)
            .join(' '),
        ]),
      ),
    [all],
  );
  const roomTags = [];
  if (!legs.length && focus.floor.building.startsWith('IUH_')) {
    for (const p of focus.floor.pois) {
      const lift = p.type === 'elevator';
      if (!lift && p.type !== 'classroom') continue;
      const a = locate(p, level);
      const label = lift ? '↕' : p.name;
      if (
        a.x < 28 ||
        a.x > width - 28 ||
        a.y < 22 ||
        a.y > height - 20 ||
        roomTags.some((t) => Math.abs(t.x - a.x) < 48 && Math.abs(t.y - a.y) < 18)
      )
        continue;
      roomTags.push({ ...a, label, lift });
    }
  }
  return (
    <View style={[ui.flex, { backgroundColor: '#edf2f4' }]}>
      <View style={[ui.flex, { overflow: 'hidden' }]} onLayout={(e) => setBox(e.nativeEvent.layout)}>
        <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
          <G transform={`translate(${x0} ${groundY}) scale(1 ${tilt}) rotate(${angle})`}>
            <Path d={grid} fill="none" stroke="#d7e1e6" strokeWidth={0.85} opacity={0.65} />
          </G>
          {[1, 0.88, 0.72].map((k) => (
            <Ellipse
              key={k}
              cx={x0}
              cy={groundY + 5}
              rx={spanX * 0.52 * k}
              ry={spanY * 0.47 * k}
              fill="#304c5b"
              opacity={0.052}
            />
          ))}
          {rows.map(({ model: m, floor: f, y, i }) => {
            const active = index === i;
            const distance = Math.abs(i - position);
            const exposed = distance < 0.6 || legs.length > 0 || i === count - 1 || i === index - 1;
            const outline = rowPath.get(f);
            const d = active ? Math.max(9, depth) : depth;
            const rooms = active && !legs.length && f.building.startsWith('IUH_');
            const inset = rooms ? Math.min(9, 6 * zoom) : 0;
            return (
              <G key={f.id} transform={`translate(${x0} ${y})`}>
                {!!outline && (
                  <G transform={`translate(0 ${d + 2})`}>
                    <G transform={transform}>
                      <Path d={outline} fill="#8198a6" opacity={0.24} />
                    </G>
                  </G>
                )}
                {elevations(m, project, d, active)}
                <G transform={transform}>
                  {!!outline && (
                    <Path
                      d={outline}
                      fill={active ? '#f8fffd' : '#dee8ec'}
                      stroke={active ? brand : '#b3c5ce'}
                      strokeWidth={1.2}
                      vectorEffect="non-scaling-stroke"
                    />
                  )}
                  {exposed && !rooms && <G opacity={active || legs.length ? 1 : 0.74}>{m.plan}</G>}
                </G>
                {rooms && (
                  <>
                    {m.rooms.map((r, j) => (
                      <G key={j} transform={`translate(0 ${-inset})`}>
                        <G transform={`translate(0 ${inset * 0.72})`}>
                          <G transform={transform}>
                            <Path
                              d={r.d}
                              fill="#a5b9c1"
                              stroke="#99b1b8"
                              strokeWidth={1}
                              vectorEffect="non-scaling-stroke"
                            />
                          </G>
                        </G>
                        <G transform={transform}>
                          <Path
                            d={r.d}
                            fill={
                              r.group === 'transport'
                                ? '#d2e5e2'
                                : r.group === 'classroom'
                                  ? '#f7fbfc'
                                  : r.fill
                            }
                            stroke="#98b2be"
                            strokeWidth={1}
                            strokeLinejoin="round"
                            vectorEffect="non-scaling-stroke"
                          />
                        </G>
                      </G>
                    ))}
                  </>
                )}
              </G>
            );
          })}
          {roomTags.map(({ x, y, label, lift }, i) => (
            <G key={i}>
              {lift && <Circle cx={x} cy={y - 6} r={10} fill={brand} stroke="#fff" strokeWidth={2} />}
              <SvgText
                x={x}
                y={y - 2}
                fontSize={lift ? 14 : 11.5}
                fontWeight="600"
                fill={lift ? '#fff' : '#344d5e'}
                textAnchor="middle"
              >
                {label}
              </SvgText>
            </G>
          ))}
          {legs.map((leg, i) => {
            const pts = leg.pts.map((p) => locate(p, leg.floor.level));
            return [8, 4].map((w) => (
              <Polyline
                key={i + '-' + w}
                points={pts.map((p) => p.x + ',' + p.y).join(' ')}
                fill="none"
                stroke={w === 8 ? 'white' : brand}
                strokeWidth={w}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ));
          })}
          {legs.slice(1).map((leg, i) => {
            const prev = legs[i],
              a = locate(prev.pts[prev.pts.length - 1], prev.floor.level),
              c = locate(leg.pts[0], leg.floor.level);
            return (
              <G key={i}>
                <Line x1={a.x} y1={a.y} x2={c.x} y2={c.y} stroke="white" strokeWidth={7} opacity={0.85} />
                <Line
                  x1={a.x}
                  y1={a.y}
                  x2={c.x}
                  y2={c.y}
                  stroke={brand}
                  strokeWidth={3.5}
                  strokeDasharray="6 4"
                />
                {[a, c].map((p, k) => (
                  <Circle key={k} cx={p.x} cy={p.y} r={4.5} fill="#fff" stroke={brand} strokeWidth={2.5} />
                ))}
                <Path
                  d="M-6 4 L0 -3 L6 4"
                  fill="none"
                  strokeWidth={4}
                  stroke={brand}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  transform={`translate(${(a.x + c.x) / 2} ${(a.y + c.y) / 2}) rotate(${(Math.atan2(c.y - a.y, c.x - a.x) * 180) / Math.PI + 90})`}
                />
              </G>
            );
          })}
          {legs.length > 0 &&
            [legs[0], legs[legs.length - 1]].map((leg, i) => {
              const p = locate(leg.pts[i ? leg.pts.length - 1 : 0], leg.floor.level);
              return (
                <Circle
                  key={i}
                  cx={p.x}
                  cy={p.y}
                  r={7}
                  fill={i ? brand : '#fff'}
                  stroke={i ? '#fff' : brand}
                  strokeWidth={3}
                />
              );
            })}
        </Svg>
        {rows
          .filter((r) => legs.length || r.i === index || r.i === count - 1 || r.i === 0)
          .map((r) => {
            const y = r.y;
            if (y < 27 || y > height - 20 || (r.i !== index && Math.abs(y - focus.y) < 38)) return null;
            return (
              <View
                pointerEvents="none"
                key={r.i}
                style={[styles.badge, { top: y - 15 }, r.i === index && styles.active]}
              >
                <Text style={[styles.badgeText, r.i === index && { color: '#fff' }]}>
                  {r.floor.level === 0 ? 'Trệt' : 'T' + r.floor.level}
                </Text>
              </View>
            );
          })}
        <View
          ref={surface}
          {...handlers}
          style={[StyleSheet.absoluteFill, Platform.OS === 'web' && webSurface]}
        />
        <Tap label="Đặt lại góc nhìn" onPress={reset} style={[ui.floating, styles.compass]}>
          <Svg width={32} height={32} viewBox="0 0 32 32">
            <G transform={`rotate(${angle} 16 16)`}>
              <Path d="M16 3L22 17 16 14 10 17Z" fill={brand} />
              <Path d="M16 29L22 17 16 14 10 17Z" fill="#b5c2ca" />
            </G>
          </Svg>
        </Tap>
        <View style={[ui.floating, styles.zoom]}>
          <Square name="plus" label="Phóng to 3D" onPress={() => adjust(1.24)} />
          <Square name="minus" label="Thu nhỏ 3D" onPress={() => adjust(1 / 1.24)} />
        </View>
        {!used && !short && (
          <View pointerEvents="none" style={styles.hint}>
            <Text style={styles.hintText}>Kéo để xoay · Vuốt dọc để đổi tầng</Text>
          </View>
        )}
      </View>
      {!legs.length && <FloorStrip floors={floors} index={index} onIndex={onIndex} />}
    </View>
  );
}
const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingTop: 8,
    backgroundColor: 'white',
  },
  arrow: { width: 42, height: 46, alignItems: 'center', justifyContent: 'center' },
  chevron: { fontSize: 26, color: brand, lineHeight: 31 },
  choice: { height: 46, alignItems: 'center', justifyContent: 'center' },
  floorNumber: { width: 39, height: 39, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    left: 11,
    minWidth: 39,
    height: 30,
    paddingHorizontal: 7,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#fff',
  },
  active: { backgroundColor: brand },
  badgeText: { fontSize: 14, fontWeight: '700', color: '#455d6c' },
  compass: {
    position: 'absolute',
    top: 12,
    left: 12,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoom: { position: 'absolute', bottom: 12, right: 12, borderRadius: 16 },
  hint: { position: 'absolute', bottom: 13, left: 12, right: 62, alignItems: 'center' },
  hintText: {
    fontSize: 13,
    color: '#526b78',
    backgroundColor: '#f6fafb',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    overflow: 'hidden',
  },
});
