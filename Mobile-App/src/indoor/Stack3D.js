import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { G, Path, Circle, Polyline, Line } from 'react-native-svg';
import { ui, brand, Tap } from './Kit';
import { floorName, categoryOf } from './venue';
import { mapColors } from './palette';
import { fillOf } from './Plan';

// Xem các tầng của một toà nhà xếp chồng, nghiêng như tấm bản đồ đặt nằm.
// Mọi tầng của một toà dùng chung hệ toạ độ, nên chỉ cần dời theo chiều dọc.
const TILT = 0.55; // ép chiều sâu để thành mặt nghiêng
const MAX_OPEN = 5; // toà có từ chừng này tầng trở xuống thì trải hết
const THIN = 34; // chiều cao một lát tầng gộp (px)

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

export default function Stack3D({ building, level, route, onPick, onLevels }) {
  const [box, setBox] = useState({ width: 360, height: 520 });
  const { width, height } = box;
  // Tầng thấp ở dưới cùng.
  const floors = useMemo(() => [...building.floors].sort((a, b) => a.level - b.level), [building]);
  const b = useMemo(() => bounds(floors), [floors]);
  // Nhà dài thì xoay ít để tận dụng bề ngang màn hình, nhà vuông thì xoay nhiều cho rõ khối.
  const TURN = b.w > 1.4 * b.h ? -14 : 5;
  const COS = Math.cos((TURN * Math.PI) / 180),
    SIN = Math.sin((TURN * Math.PI) / 180);

  // Nhà nhiều tầng: chỉ trải rộng các tầng cần xem (tầng đang xem và hai tầng kề, tầng tuyến đường
  // đi qua, tầng người dùng vừa mở), các tầng còn lại ép thành lát mỏng có nhãn gộp.

  const legs = useMemo(() => route?.legs || [], [route]);
  const rows = useMemo(() => {
    if (legs.length) return floors.filter((f) => legs.some((l) => l.floor === f)).map((floor) => ({ floor }));
    if (floors.length <= MAX_OPEN) return floors.map((f) => ({ floor: f }));
    const key = new Set([level - 1, level, level + 1]);
    const out = [];
    for (const f of floors) {
      if (key.has(f.level)) out.push({ floor: f });
      else if (out.length && out[out.length - 1].group) out[out.length - 1].group.push(f);
      else out.push({ group: [f] });
    }
    return out;
  }, [floors, level, legs]);

  const left = 64; // nhãn tầng nằm đè lên mép trái của tấm
  const slabW = b.w * Math.abs(COS) + b.h * Math.abs(SIN),
    slabH = (b.w * Math.abs(SIN) + b.h * Math.abs(COS)) * TILT;
  const k = rows.filter((r) => r.floor).length,
    g = rows.length - k;
  const room = Math.max(40, height - 40 - THIN * g);
  const s = Math.min((width - left - 8) / slabW, room / (slabH * (1 + 0.55 * (k - 1))));
  const h = slabH * s;
  const gap = k > 1 ? Math.min(h * 1.05, (room - h) / (k - 1)) : 0;
  const x0 = left + (width - left - 8) / 2;
  // Tâm từng hàng, tính từ dưới lên.
  const half = (r) => (r.floor ? gap / 2 : THIN / 2);
  const centers = [];
  rows.forEach((r, i) => centers.push(i === 0 ? 0 : centers[i - 1] - half(rows[i - 1]) - half(r)));
  const ext = (r) => (r.floor ? h / 2 : THIN / 2);
  const top = centers[centers.length - 1] - ext(rows[rows.length - 1]),
    bottom = ext(rows[0]);
  const shift = (height - (bottom - top)) / 2 - top;
  const yRow = rows.map((_, i) => centers[i] + shift);
  const yLevel = new Map();
  rows.forEach((r, i) => r.floor && yLevel.set(r.floor.level, yRow[i]));

  const project = (p, y) => {
    const dx = p.x - b.cx,
      dy = p.y - b.cy;
    return { X: x0 + s * (COS * dx - SIN * dy), Y: y + s * TILT * (SIN * dx + COS * dy) };
  };
  const transform = (y, squash = 1) =>
    `translate(${x0} ${y}) scale(${s} ${s * TILT * squash}) rotate(${TURN}) translate(${-b.cx} ${-b.cy})`;

  const slabs = useMemo(
    () =>
      new Map(
        floors.map((f) => [
          f.level,
          {
            shapes: f.shapes
              .filter(([fill]) => fill !== 'none')
              .map(([fill, line, d, group], j) => (
                <Path
                  key={j}
                  d={d}
                  fill={fillOf(fill, group)}
                  stroke={line ? '#97A0AC' : 'none'}
                  strokeWidth={0.6}
                  vectorEffect="non-scaling-stroke"
                />
              )),
            // Mép dưới của sàn để tấm có độ dày.
            edge: f.shapes
              .filter(([, line]) => line === 2)
              .map(([, , d], j) => <Path key={j} d={d} fill="#91a8b4" />),
            plate: f.shapes
              .filter(([, line]) => line === 2)
              .map(([, , d], j) => (
                <Path
                  key={j}
                  d={d}
                  fill="#DDE1E7"
                  stroke="#A9B1BC"
                  strokeWidth={0.8}
                  vectorEffect="non-scaling-stroke"
                />
              )),
            dots: f.pois.filter((p) => mapColors[categoryOf(p)]),
          },
        ]),
      ),
    [floors],
  );
  const range = (group) => {
    const a = group[0].level,
      z = group[group.length - 1].level;
    const name = (lv) => (lv === 0 ? 'Trệt' : String(lv));
    return group.length === 1 ? floorName(a) : a === 0 ? `Trệt–${z}` : `Tầng ${name(a)}–${z}`;
  };

  return (
    <View style={[ui.flex, { backgroundColor: '#EEF0F3' }]} onLayout={(e) => setBox(e.nativeEvent.layout)}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        {rows.map((r, i) => {
          const y = yRow[i];
          if (r.group) {
            // Lát mỏng: vài tấm viền ép dẹt chồng sát nhau.
            // Mỗi tấm dẹt còn chừng 8 px, xếp trong khoảng THIN.
            const n = Math.min(r.group.length, 4);
            const flat = 8 / Math.max(1, h);
            const span = THIN - 12;
            return (
              <G key={'g' + r.group[0].level} opacity={0.9}>
                {Array.from({ length: n }, (_, j) => (
                  <G key={j} transform={transform(y + span / 2 - (j * span) / Math.max(1, n - 1), flat)}>
                    {slabs.get(r.group[0].level).plate}
                  </G>
                ))}
              </G>
            );
          }
          const sl = slabs.get(r.floor.level);
          const on = r.floor.level === level;
          return (
            <G key={r.floor.level} opacity={on || legs.length ? 1 : 0.68}>
              <G transform={`translate(0 ${Math.max(3, h * 0.055)})`}>
                <G transform={transform(y)}>{sl.edge}</G>
              </G>
              <G transform={transform(y)}>{sl.shapes}</G>
              {sl.dots.map((p) => {
                const q = project(p, y);
                return (
                  <Circle key={p.id} cx={q.X} cy={q.Y} r={on ? 2.6 : 1.8} fill={mapColors[categoryOf(p)]} />
                );
              })}
            </G>
          );
        })}
        {legs.map((leg, k) => {
          const pts = leg.pts.map((p) => project(p, yLevel.get(leg.floor.level)));
          return [10, 5].map((w) => (
            <Polyline
              key={k + '-' + w}
              points={pts.map((q) => q.X + ',' + q.Y).join(' ')}
              stroke={w === 10 ? '#fff' : brand}
              strokeWidth={w * 0.6}
              strokeLinejoin="round"
              strokeLinecap="round"
              fill="none"
            />
          ));
        })}
        {legs.length > 1 &&
          legs.slice(1).map((leg, k) => {
            const a = project(legs[k].pts[legs[k].pts.length - 1], yLevel.get(legs[k].floor.level));
            const c = project(leg.pts[0], yLevel.get(leg.floor.level));
            return (
              <G key={'lift' + k}>
                <Line
                  x1={a.X}
                  y1={a.Y}
                  x2={c.X}
                  y2={c.Y}
                  stroke={brand}
                  strokeWidth={3}
                  strokeDasharray="5 4"
                />
                <Path
                  d="M-6 4 L0 -3 L6 4"
                  fill="none"
                  strokeWidth={3.5}
                  stroke={brand}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  transform={`translate(${(a.X + c.X) / 2} ${(a.Y + c.Y) / 2}) rotate(${(Math.atan2(c.Y - a.Y, c.X - a.X) * 180) / Math.PI + 90})`}
                />
              </G>
            );
          })}
        {legs.length > 0 &&
          (() => {
            const first = legs[0],
              last = legs[legs.length - 1];
            const a = project(first.pts[0], yLevel.get(first.floor.level));
            const z = project(last.pts[last.pts.length - 1], yLevel.get(last.floor.level));
            return (
              <>
                <Circle cx={a.X} cy={a.Y} r={6} fill="#fff" stroke={brand} strokeWidth={3} />
                <Circle cx={z.X} cy={z.Y} r={7} fill={brand} stroke="#fff" strokeWidth={2} />
              </>
            );
          })()}
      </Svg>
      {rows.map((r, i) => {
        const y = yRow[i];
        if (r.group)
          return (
            <Tap
              key={'g' + r.group[0].level}
              label={'Mở ' + range(r.group)}
              onPress={onLevels}
              style={[styles.band, { top: y - THIN / 2, height: THIN }]}
            >
              <View style={[styles.tag, styles.tagGroup]}>
                <Text style={[ui.meta, { fontWeight: '700' }]} numberOfLines={1}>
                  {range(r.group)}
                </Text>
              </View>
            </Tap>
          );
        const f = r.floor;
        const on = f.level === level;
        return (
          <Tap
            key={f.level}
            label={'Xem ' + floorName(f.level)}
            onPress={() => onPick(f.level)}
            style={[styles.band, { top: y - Math.max(gap, 40) / 2, height: Math.max(gap, 40) }]}
          >
            <View style={[styles.tag, on && { backgroundColor: brand }]}>
              <Text style={[ui.action, on && { color: 'white' }]} numberOfLines={1}>
                {f.level === 0 ? 'Trệt' : floorName(f.level)}
              </Text>
            </View>
          </Tap>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  band: { position: 'absolute', left: 0, right: 0, justifyContent: 'center', paddingLeft: 12 },
  tag: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    minHeight: 34,
    justifyContent: 'center',
    borderRadius: 17,
    backgroundColor: 'white',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  tagGroup: {
    minHeight: 28,
    backgroundColor: '#F7F8FA',
    shadowOpacity: 0,
    elevation: 0,
    borderWidth: 1,
    borderColor: '#D9DEE4',
  },
});
