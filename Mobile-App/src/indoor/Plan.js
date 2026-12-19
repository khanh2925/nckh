import React, { useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, PanResponder, Platform } from 'react-native';
import Svg, { G, Path, Circle, Polyline, Text as SvgText } from 'react-native-svg';
import { ui, brand, Tap, Square } from './Kit';
import Icon from './Icon';
import { groups } from './catalog';
import TileLayer from '../map/TileLayer';
import { mapColor } from './palette';

const webGestureStyle = { touchAction: 'none', flexShrink: 1 };
const colors = {
  gate: '#ECEEF2',
  food: '#ffead1',
  restroom: '#c7efe6',
  transport: '#E5E7EB',
  procedure: '#fff0ca',
  clinic: '#d9f1ed',
  classroom: '#ECEEF2',
};
// Màu tô một mảng trên mặt bằng, dùng chung cho bản đồ 2D và xem 3D.
export const fillOf = (fill, group) =>
  fill === 'none'
    ? 'none'
    : colors[group] || (fill === '#FFFFFF' ? '#fff' : fill === '#E7EEFB' ? '#E9EBEF' : '#E3E5EA');
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
function frame(points, width, height) {
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y);
  const left = Math.min(...xs),
    top = Math.min(...ys),
    right = Math.max(...xs),
    bottom = Math.max(...ys);
  return {
    x: (left + right) / 2,
    y: (top + bottom) / 2,
    s: Math.min(
      (width - 74) / Math.max(1, right - left),
      Math.max(40, height - 78) / Math.max(1, bottom - top),
    ),
  };
}
// Đặt toà bên cạnh vào hệ toạ độ của tầng đang xem, qua toạ độ Mercator trong geo của hai mặt bằng.
// geo = [sx, sy, ux, ds, a0, a1]: x = a0 + (mx - sx) / ux, y = a1 - (my - sy) / (ux * ds).
function shift(geo, g) {
  const kx = g[2] / geo[2],
    ky = (g[2] * g[3]) / (geo[2] * geo[3]);
  return {
    kx,
    ky,
    dx: geo[4] + (g[0] - geo[0]) / geo[2] - g[4] * kx,
    dy: geo[5] + (geo[1] - g[1]) / (geo[2] * geo[3]) - g[5] * ky,
  };
}
function placeNear(geo, n) {
  const { dx, dy, kx, ky } = shift(geo, n.floor.geo);
  const f = n.floor.frame,
    cx = f ? (f[0] + f[2]) / 2 : n.floor.w / 2,
    cy = f ? (f[1] + f[3]) / 2 : n.floor.h / 2;
  return { ...n, dx, dy, kx, ky, x: dx + cx * kx, y: dy + cy * ky };
}
function distance(touches) {
  return touches.length !== 2
    ? 0
    : Math.hypot(touches[1].pageX - touches[0].pageX, touches[1].pageY - touches[0].pageY);
}
export default function Plan({ floor, items, selected, origin, track, transfer, step, onSelect, neighbors, onBuilding, title, ground }) {
  const [box, setBox] = useState({ width: 340, height: 420 });
  const { width, height } = box;
  const [pan, setPan] = useState({ x: 0, y: 0, z: 1 });
  const edge = floor.frame;
  const base = frame(
    edge ? [...items, { x: edge[0], y: edge[1] }, { x: edge[2], y: edge[3] }] : items,
    width,
    height,
  );
  const fit = track?.length ? frame(track, width - 72, height - 48) : base;
  const focus = step || (!track && selected) || fit;
  const unit = step ? base.s * 3.2 : track ? Math.min(fit.s, base.s * 4) : selected ? base.s * 2.2 : base.s;
  const scale = unit * pan.z;
  // Có toà bên cạnh thì cho thu nhỏ ra xem cả khu, bấm toà khác để sang toà đó.
  const near = useMemo(
    () => (floor.geo && neighbors ? neighbors.filter((n) => n.floor?.geo).map((n) => placeNear(floor.geo, n)) : []),
    [floor, neighbors],
  );
  const minZ = near.length ? 0.15 : 0.65;
  // Nền khuôn viên vẽ sẵn (ranh giới, đường) thay cho nền phố OSM.
  const land = useMemo(() => (ground && floor.geo ? shift(floor.geo, ground.geo) : null), [ground, floor]);
  // Thu nhỏ hẳn ra (thấy cả khu) thì thôi hiện điểm trong toà, chỉ hiện tên các toà.
  const far = near.length > 0 && pan.z < 0.5;
  const x = width / 2 - (track && !step ? 27 : 0) - focus.x * scale + pan.x,
    y = height / 2 - focus.y * scale + pan.y;
  const drag = useRef(null);
  const latest = useRef(pan);
  React.useEffect(() => {
    latest.current = pan;
  }, [pan]);
  const responders = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (e, g) =>
          e.nativeEvent.touches.length > 1 || Math.hypot(g.dx, g.dy) > 5,
        onPanResponderGrant: (e) => {
          drag.current = { ...latest.current, d: distance(e.nativeEvent.touches) };
        },
        onPanResponderMove: (e, g) => {
          const start = drag.current,
            d = distance(e.nativeEvent.touches);
          if (!start) return;
          const z = clamp(start.z * (start.d && d ? d / start.d : 1), minZ, 12);
          const room = Math.max(z, 1) * 3;
          setPan({
            x: clamp(start.x + g.dx, -width * room, width * room),
            y: clamp(start.y + g.dy, -height * room, height * room),
            z,
          });
        },
      }),
    [width, height, minZ],
  );
  const zoom = (factor) =>
    setPan((old) => {
      const z = clamp(old.z * factor, minZ, 12);
      return { x: (old.x * z) / old.z, y: (old.y * z) / old.z, z };
    });
  const positions = [];
  const reserve = (p, important = false) => {
    const a = x + p.x * scale,
      b = y + p.y * scale;
    if (
      !important &&
      (a < 17 ||
        a > width - 17 ||
        b < 17 ||
        b > height - 18 ||
        positions.some((t) => Math.hypot(t.a - a, t.b - b) < 39))
    )
      return;
    positions.push({ p, a, b });
  };
  if (origin && origin.uid !== selected?.uid) reserve(origin, true);
  if (transfer && transfer.id !== origin?.id && transfer.id !== selected?.id)
    reserve({ ...transfer, cat: 'transport', uid: 'transfer' }, true);
  if (selected) reserve(selected, true);
  if (!track && !far)
    [...items]
      .sort(
        (a, b) =>
          Number(['gate', 'clinic', 'classroom'].includes(b.cat)) -
          Number(['gate', 'clinic', 'classroom'].includes(a.cat)),
      )
      .forEach((p) => reserve(p));
  const shapes = useMemo(
    () =>
      floor.shapes.map(([fill, line, d, group], idx) => (
        <Path
          key={idx}
          d={d}
          fill={fillOf(fill, group)}
          stroke={line ? '#B7BDC6' : 'none'}
          strokeWidth={line === 2 ? 1.5 : 0.7}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      )),
    [floor],
  );
  const outlines = useMemo(
    () =>
      near.map((n) => (
        <G key={n.code} transform={'translate(' + n.dx + ' ' + n.dy + ') scale(' + n.kx + ' ' + n.ky + ')'}>
          {n.floor.shapes
            .filter((s) => s[1] === 2)
            .slice(0, 12)
            .map(([, , d], i) => (
              <Path key={i} d={d} fill="#E4E7EC" stroke="#B9BFC9" strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
            ))}
        </G>
      )),
    [near],
  );
  // Ở xa, toà đang xem vẽ gọn một khối màu nhấn như các toà khác, không lộ từng phòng.
  const block = useMemo(
    () =>
      floor.shapes
        .filter((sh) => sh[1] === 2)
        .map(([, , d], i) => (
          <Path key={i} d={d} fill="#CFE6E2" stroke={brand} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
        )),
    [floor],
  );
  const groundShapes = useMemo(
    () =>
      land && (
        <G transform={'translate(' + land.dx + ' ' + land.dy + ') scale(' + land.kx + ' ' + land.ky + ')'}>
          {ground.roads.map(([w, d], i) => (
            <Path key={i} d={d} fill="none" stroke="#FFFFFF" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
          ))}
          <Path
            d={ground.campus}
            fill="#FBFBFC"
            stroke="#AEB4BE"
            strokeWidth={1.2}
            strokeDasharray="6 4"
            vectorEffect="non-scaling-stroke"
          />
        </G>
      ),
    [land, ground],
  );
  return (
    <View
      style={[
        ui.flex,
        { backgroundColor: '#EEF0F3', overflow: 'hidden' },
        Platform.OS === 'web' && webGestureStyle,
      ]}
      onLayout={(e) => setBox(e.nativeEvent.layout)}
      {...responders.panHandlers}
    >
      {floor.geo && !land && (
        <TileLayer geo={floor.geo} view={{ S: scale, tx: x, ty: y }} base={base.s} W={width} H={height} />
      )}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width={width} height={height}>
          <G transform={'translate(' + x + ' ' + y + ') scale(' + scale + ')'}>
            {groundShapes}
            {outlines}
            {far ? block : shapes}
          </G>
          {land &&
            ground.names.map(([name, gx, gy, angle]) => {
              const a = x + (land.dx + gx * land.kx) * scale,
                b = y + (land.dy + gy * land.ky) * scale;
              if (a < 40 || a > width - 40 || b < 20 || b > height - 20) return null;
              return (
                <SvgText
                  key={name}
                  x={a}
                  y={b + 4}
                  fontSize={12}
                  fill="#8A929E"
                  textAnchor="middle"
                  transform={'rotate(' + angle + ' ' + a + ' ' + b + ')'}
                >
                  {name}
                </SvgText>
              );
            })}
          {track &&
            [10, 5].map((w) => (
              <Polyline
                key={w}
                points={track.map((p) => p.x * scale + x + ',' + (p.y * scale + y)).join(' ')}
                stroke={w === 10 ? '#fff' : brand}
                strokeLinejoin="round"
                strokeLinecap="round"
                fill="none"
                strokeWidth={w}
              />
            ))}
          {step && (
            <Circle cx={step.x * scale + x} cy={step.y * scale + y} r={15} fill={brand} opacity={0.2} />
          )}
        </Svg>
      </View>
      {(() => {
        // Nhãn tên toà: toà đang xem trước, bỏ nhãn đè lên nhãn đã đặt.
        const own = far && title ? [{ code: '', name: title, x: base.x, y: base.y, here: true }] : [];
        const placed = [];
        return [...own, ...near].map((n) => {
        const a = x + n.x * scale,
          b = y + n.y * scale;
        // Nhãn phải nằm trọn trong khung, không thì bản đồ trên web bị cuộn lệch.
        if (a < 52 || a > width - 52 || b < 19 || b > height - 19) return null;
        const w = n.name.length * 7.4 + 22;
        if (placed.some((q) => Math.abs(q.a - a) < (q.w + w) / 2 + 2 && Math.abs(q.b - b) < 28)) return null;
        placed.push({ a, b, w });
        if (n.here)
          return (
            <View
              key="here"
              pointerEvents="none"
              style={{ position: 'absolute', top: b - 17, left: a - 50, width: 100, height: 34, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text numberOfLines={1} style={[styles.neighbor, styles.here]}>
                {n.name}
              </Text>
            </View>
          );
        return (
          <Tap
            key={'b-' + n.code}
            label={'Sang ' + n.name}
            onPress={() => onBuilding?.(n.code)}
            style={{ position: 'absolute', top: b - 17, left: a - 50, width: 100, height: 34, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text numberOfLines={1} style={styles.neighbor}>
              {n.name}
            </Text>
          </Tap>
        );
        });
      })()}
      {positions.map(({ p, a, b }) => {
        const active = p === selected,
          here = p === origin;
        // Điểm đang chọn và chỗ mình đứng màu thương hiệu; điểm khác tô theo loại.
        const bg = active ? brand : here ? '#005A52' : mapColor(p.cat);
        const tag = p.cat === 'gate' || p.cat === 'classroom' || p.cat === 'clinic';
        return (
          <Tap
            key={p.uid}
            onPress={() => onSelect(p)}
            label={p.name}
            disabled={false}
            style={[
              {
                position: 'absolute',
                top: b - 20,
                left: a - 20,
                width: 40,
                height: 40,
                alignItems: 'center',
                justifyContent: 'center',
              },
              (active || here) && { zIndex: 1 },
            ]}
          >
            <View
              style={[
                ui.floating,
                {
                  borderRadius: active ? 20 : 11,
                  paddingHorizontal: 5,
                  minWidth: active ? 36 : 28,
                  height: active ? 36 : 28,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: bg,
                  borderWidth: 2,
                  borderColor: '#fff',
                },
              ]}
            >
              {p.cat === 'gate' && p.name.length <= 7 && !here && !active ? (
                <Text style={{ color: 'white', fontSize: 13, fontWeight: '700' }}>
                  {p.name.replace('Cửa ', '')}
                </Text>
              ) : (
                <Icon
                  name={here ? 'locate' : active ? 'map-pin' : groups[p.cat][1]}
                  size={active ? 22 : 16}
                  weight={active ? 'fill' : 'bold'}
                  color="#fff"
                />
              )}
            </View>
            {(active || here || p.uid === 'transfer' || (tag && p.cat !== 'gate' && !track)) && (
              <View
                style={{
                  position: 'absolute',
                  top: 39,
                  width: Math.min(174, width - 14),
                  alignItems: 'center',
                  transform: [{ translateX: clamp(a, 86, width - 86) - a }],
                }}
              >
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: 13,
                    lineHeight: 19,
                    paddingHorizontal: 6,
                    borderRadius: 6,
                    overflow: 'hidden',
                    color: bg,
                    fontWeight: '600',
                    backgroundColor: '#ffffffef',
                  }}
                >
                  {here ? 'Điểm đi' : p.name}
                </Text>
              </View>
            )}
          </Tap>
        );
      })}
      {step && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: y + step.y * scale - 9,
            left: x + step.x * scale - 9,
            width: 18,
            height: 18,
            borderRadius: 10,
            backgroundColor: brand,
            borderColor: 'white',
            borderWidth: 3,
            zIndex: 2,
          }}
        />
      )}
      <View style={{ position: 'absolute', right: 12, bottom: 12, gap: 8, zIndex: 3 }}>
        {height > 193 && (
          <View style={[ui.floating, { borderRadius: 16 }]}>
            <Square name="plus" label="Phóng to" onPress={() => zoom(1.55)} />
            <Square name="minus" label="Thu nhỏ" onPress={() => zoom(1 / 1.55)} />
          </View>
        )}
        <Square
          name="locate"
          color={brand}
          label="Căn giữa bản đồ"
          style={ui.floating}
          onPress={() => {
            setPan({ x: 0, y: 0, z: 1 });
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  neighbor: {
    fontSize: 13,
    lineHeight: 26,
    paddingHorizontal: 10,
    borderRadius: 13,
    overflow: 'hidden',
    color: '#3A4757',
    fontWeight: '600',
    backgroundColor: '#ffffffee',
    borderWidth: 1,
    borderColor: '#D5D9E0',
  },
  here: { color: '#fff', backgroundColor: brand, borderColor: brand },
});
