import React, { useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, PanResponder, Platform, Pressable } from 'react-native';
import Svg, { G, Path, Circle, Polyline, Text as SvgText } from 'react-native-svg';
import { ui, brand, Tap, Square } from './Kit';
import CampusLayer from './CampusLayer';
import { labelFor } from './campus';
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
// IUH dùng đường bao M/L/Z tuyệt đối. Kiểm tra điểm chạm trong hệ tọa độ của từng tòa.

function contains(points, x, y) {
  let inside = false;
  for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
    const ax = points[i],
      ay = points[i + 1],
      bx = points[j],
      by = points[j + 1];
    if (ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay)) inside = !inside;
  }
  return inside;
}
function distance(touches) {
  return touches.length !== 2
    ? 0
    : Math.hypot(touches[1].pageX - touches[0].pageX, touches[1].pageY - touches[0].pageY);
}
function Direction({ track, scale, x, y }) {
  let longest = 0,
    arrow = null;
  for (let i = 1; i < track.length; i++) {
    const a = track[i - 1],
      b = track[i],
      dx = b.x - a.x,
      dy = b.y - a.y;
    const length = Math.hypot(dx, dy) * scale;
    if (length <= longest) continue;
    longest = length;
    arrow = {
      x: x + ((a.x + b.x) * scale) / 2,
      y: y + ((a.y + b.y) * scale) / 2,
      angle: (Math.atan2(dy, dx) * 180) / Math.PI,
    };
  }
  if (!arrow || longest < 38) return null;
  return (
    <Path
      transform={`translate(${arrow.x} ${arrow.y}) rotate(${arrow.angle})`}
      d="M-5 -6 L2 0 L-5 6"
      stroke={brand}
      strokeWidth={4}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  );
}

export default function Plan({
  floor,
  items,
  selected,
  origin,
  track,
  transfer,
  step,
  user = undefined,
  trail = undefined,
  pin = undefined,
  onSelect,
  neighbors,
  onBuilding,
  title,
  ground,
  onCampus = undefined,
  rail = false,
}) {
  const [box, setBox] = useState({ width: 340, height: 420 });
  const { width, height } = box;
  const [pan, setPan] = useState({ x: 0, y: 0, z: 1 });
  const campus = !!floor.outdoor;
  const edge = floor.frame;
  const base = frame(
    edge ? [...items, { x: edge[0], y: edge[1] }, { x: edge[2], y: edge[3] }] : items,
    width,
    height,
  );
  const fit = track?.length && !campus ? frame(track, Math.max(100, width - 64), height - 32) : base;
  const follow = step && !campus && !ground && fit.s < base.s * 1.4;
  // Đang mô phỏng đi bộ: bản đồ bám theo chấm người đi, phóng cỡ 6 đến 12 px mỗi mét.
  const chase = user && !campus;
  const focus = campus ? base : chase ? user : follow ? step : (!track && selected) || fit;
  const unit = campus
    ? Math.min((width - 44) / 1960, Math.max(60, height - 62) / 1977)
    : chase
      ? clamp(base.s * 2.3, 6 * floor.mpp, 12 * floor.mpp)
      : follow
      ? base.s * 2.3
      : track
        ? Math.min(fit.s, base.s * (ground ? 1.32 : 2.4))
        : selected
          ? base.s * 1.45
          : base.s;
  const scale = unit * pan.z;
  // Có toà bên cạnh thì cho thu nhỏ ra xem cả khu, bấm toà khác để sang toà đó.
  const near = useMemo(
    () =>
      floor.geo && neighbors ? neighbors.filter((n) => n.floor?.geo).map((n) => placeNear(floor.geo, n)) : [],
    [floor, neighbors],
  );
  const minZ = campus ? 1 : onCampus ? 0.48 : near.length ? 0.15 : 0.65;
  // Nền khuôn viên vẽ sẵn (ranh giới, đường) thay cho nền phố OSM.
  const land = useMemo(() => (ground && floor.geo ? shift(floor.geo, ground.geo) : null), [ground, floor]);
  // Thu nhỏ hẳn ra (thấy cả khu) thì thôi hiện điểm trong toà, chỉ hiện tên các toà.
  const far = !campus && !onCampus && near.length > 0 && pan.z < 0.5;
  const x = width / 2 - (campus ? 0 : rail ? 16 : track ? 18 : 0) - focus.x * scale + pan.x,
    y = height / 2 - focus.y * scale + pan.y;
  // Đang đặt chỗ đứng: báo ra toạ độ bản vẽ nằm dưới dấu ngắm giữa khung.
  if (pin) pin.current = { x: (width / 2 - x) / scale, y: (height / 2 - y) / scale };
  const drag = useRef(null);
  const latest = useRef(pan);
  React.useEffect(() => {
    latest.current = pan;
  }, [pan]);
  const overview = useRef(onCampus);
  overview.current = onCampus;
  const responders = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (e, g) =>
          e.nativeEvent.touches.length > 1 || Math.hypot(g.dx, g.dy) > 5,
        onPanResponderGrant: (e) => {
          drag.current = { ...latest.current, d: distance(e.nativeEvent.touches) };
        },
        onPanResponderRelease: () => {
          if (latest.current.z < 0.56) overview.current?.();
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
  const zoom = (factor) => {
    if (onCampus && pan.z * factor < 0.56) return onCampus();
    setPan((old) => {
      const z = clamp(old.z * factor, minZ, 12);
      return { x: (old.x * z) / old.z, y: (old.y * z) / old.z, z };
    });
  };
  const positions = [];
  const reserve = (p, important = false) => {
    const a = x + p.x * scale,
      b = y + p.y * scale;
    if (
      !important &&
      (a < (ground && p.cat === 'classroom' ? 30 : 17) ||
        a > width - (ground && p.cat === 'classroom' ? 30 : 17) ||
        (rail && a > width - 83 && b < height * 0.5 + 82) ||
        b < 17 ||
        b > height - 18 ||
        positions.some(
          (t) =>
            Math.hypot(t.a - a, t.b - b) < (ground ? 33 : 39) ||
            (ground && Math.abs(t.a - a) < 52 && Math.abs(t.b - b) < 25) ||
            (ground &&
              (t.p === selected || t.p === origin || t.p.uid === 'transfer') &&
              Math.abs(t.a - a) < 54 &&
              b > t.b &&
              b - t.b < 57),
        ))
    )
      return;
    positions.push({ p, a, b });
  };
  if (!campus && origin && origin.uid !== selected?.uid) reserve(origin, true);
  if (transfer && transfer.id !== origin?.id && transfer.id !== selected?.id)
    reserve({ ...transfer, cat: 'transport', uid: 'transfer' }, true);
  if (!campus && selected) reserve(selected, true);
  if (!far && !campus && (!track || ground))
    items
      .filter((p) => !track || (p.cat === 'classroom' && p !== selected && p !== origin))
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
  const buildingShapes = useMemo(
    () =>
      near.map((n) => {
        const paths = n.floor.shapes.filter((sh) => sh[1] === 2).slice(0, 12);
        const polygons = campus ? paths.map((s) => s[2].match(/-?[0-9.]+/g).map(Number)) : [];
        return { ...n, paths, polygons, label: campus ? labelFor(n.code) : n };
      }),
    [near, campus],
  );
  const groundShapes = land && <CampusLayer ground={ground} land={land} />;
  const block = floor.shapes
    .filter((s) => s[1] === 2)
    .map((s, i) => (
      <Path
        key={i}
        d={s[2]}
        fill="#CFE6E2"
        stroke={brand}
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
      />
    ));
  const outlines = buildingShapes.map((n) => {
    const chosen = campus && (n.code === origin?.building || n.code === selected?.building);
    return (
      <G key={n.code} transform={`translate(${n.dx} ${n.dy}) scale(${n.kx} ${n.ky})`}>
        {n.paths.map(([, , d], i) => (
          <G key={i}>
            {campus && <Path d={d} transform="translate(0 16)" fill="#acbdbc" />}
            <Path
              d={d}
              fill={chosen ? brand : campus ? '#d5dfe9' : '#e2e8ec'}
              stroke={chosen ? '#00584d' : campus ? '#94a9b6' : '#c2cdd2'}
              strokeWidth={1.1}
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="round"
            />
          </G>
        ))}
      </G>
    );
  });
  return (
    <View
      style={[
        ui.flex,
        { backgroundColor: ground ? '#eef1f3' : '#EEF0F3', overflow: 'hidden' },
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
              if (
                (track && !campus) ||
                (rail && a > width - 86) ||
                a < 22 ||
                a > width - 22 ||
                b < 45 ||
                b > height - 45 ||
                (campus && !['Nguyễn Văn Bảo', 'Đường Lê Lợi', 'Nguyễn Văn Nghi'].includes(name))
              )
                return null;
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
          {trail && (
            <Polyline
              points={trail.map((p) => p.x * scale + x + ',' + (p.y * scale + y)).join(' ')}
              stroke="#B4BEC8"
              strokeLinejoin="round"
              strokeLinecap="round"
              fill="none"
              strokeWidth={5}
            />
          )}
          {track && !user && <Direction track={track} scale={scale} x={x} y={y} />}
          {user && (
            <G transform={`translate(${user.x * scale + x} ${user.y * scale + y})`}>
              {/* Theo bước chân: vòng sai số của bộ lọc hạt */}
              {!!user.acc && (
                <Circle
                  r={Math.max(16, user.acc * scale)}
                  fill={brand}
                  opacity={0.12}
                  stroke={brand}
                  strokeOpacity={0.35}
                  strokeWidth={1.5}
                />
              )}
              <Path d="M0 0 L30 -17 A34 34 0 0 1 30 17 Z" transform={`rotate(${user.angle})`} fill={brand} opacity={0.22} />
              <Circle r={12} fill="#fff" />
              <Circle r={8.5} fill={brand} />
            </G>
          )}
          {step && (
            <Circle cx={step.x * scale + x} cy={step.y * scale + y} r={15} fill={brand} opacity={0.2} />
          )}
        </Svg>
      </View>
      {campus && onBuilding && (
        <Pressable
          accessible={false}
          style={StyleSheet.absoluteFill}
          onPress={({ nativeEvent: e }) => {
            const px = (('offsetX' in e ? Number(e.offsetX) : e.locationX) - x) / scale,
              py = (('offsetY' in e ? Number(e.offsetY) : e.locationY) - y) / scale;
            const hit = buildingShapes.find((n) =>
              n.polygons.some((poly) => contains(poly, (px - n.dx) / n.kx, (py - n.dy) / n.ky)),
            );
            if (hit) onBuilding(hit.code);
          }}
        />
      )}
      {(() => {
        // Nhãn tên toà: toà đang xem trước, bỏ nhãn đè lên nhãn đã đặt.
        if (campus)
          return buildingShapes.map((n) => {
            const a = x + n.label.x * scale,
              b = y + n.label.y * scale;
            if (a < 10 || a > width - 10 || b < 10 || b > height - 10) return null;
            const short = n.code.slice(4);
            const active = n.code === origin?.building || n.code === selected?.building;
            const dorm = short.startsWith('KTX');
            const label = (
              <Text
                style={{
                  fontSize: dorm ? 11 : 16,
                  lineHeight: dorm ? 14 : 18,
                  fontWeight: '700',
                  textAlign: 'center',
                  color: active ? '#fff' : '#314658',
                }}
              >
                {dorm ? 'KTX' + String.fromCharCode(10) + short.slice(3) : short}
              </Text>
            );
            /** @type {import('react-native').ViewStyle} */
            const style = {
              position: 'absolute',
              top: b - 20,
              left: a - 20,
              width: 40,
              height: 40,
              alignItems: 'center',
              justifyContent: 'center',
            };
            return onBuilding ? (
              <Tap key={n.code} label={n.name} style={style} onPress={() => onBuilding(n.code)}>
                {label}
              </Tap>
            ) : (
              <View key={n.code} pointerEvents="none" style={style}>
                {label}
              </View>
            );
          });
        const own = far && title ? [{ code: '', name: title, x: base.x, y: base.y, here: true }] : [];
        if (ground && !campus) return null;
        const placed = [];
        return [...own, ...near].map((n) => {
          const a = x + n.x * scale,
            b = y + n.y * scale;
          // Nhãn phải nằm trọn trong khung, không thì bản đồ trên web bị cuộn lệch.
          if (a < 52 || a > width - 52 || b < 19 || b > height - 19) return null;
          const w = n.name.length * 7.4 + 22;
          if (placed.some((q) => Math.abs(q.a - a) < (q.w + w) / 2 + 2 && Math.abs(q.b - b) < 28))
            return null;
          placed.push({ a, b, w });
          if (n.here)
            return (
              <View
                key="here"
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: b - 17,
                  left: a - 50,
                  width: 100,
                  height: 34,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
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
              style={{
                position: 'absolute',
                top: b - 17,
                left: a - 50,
                width: 100,
                height: 34,
                alignItems: 'center',
                justifyContent: 'center',
              }}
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
        if (ground && !active && !here && p.cat === 'classroom') {
          return (
            <Tap
              key={p.uid}
              label={p.name}
              onPress={() => onSelect(p)}
              style={{
                position: 'absolute',
                left: a - 31,
                top: b - 20,
                width: 62,
                height: 40,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                style={{
                  color: track ? '#657686' : '#32485c',
                  fontWeight: track ? '500' : '600',
                  fontSize: 14,
                }}
              >
                {p.name}
              </Text>
            </Tap>
          );
        }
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
                  name={
                    here
                      ? 'locate'
                      : active
                        ? 'map-pin'
                        : p.type === 'staircase'
                          ? 'stairs'
                          : groups[p.cat][1]
                  }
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
                  {here ? (p.type === 'entrance' ? p.name : 'Điểm đi') : p.name}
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
      {pin && (
        <View pointerEvents="none" style={{ position: 'absolute', left: width / 2 - 22, top: height / 2 - 41, zIndex: 4 }}>
          <Icon name="map-pin" size={44} color={brand} filled />
        </View>
      )}
      {campus && (
        <Text style={{ position: 'absolute', left: 10, bottom: 6, fontSize: 10, color: '#5f7380' }}>
          © OpenStreetMap
        </Text>
      )}
      {rail && height <= 410 && height > 198 && (
        <View
          style={[
            ui.floating,
            { position: 'absolute', left: 10, bottom: 12, borderRadius: 15, flexDirection: 'row' },
          ]}
        >
          <Square name="minus" label="Thu nhỏ" onPress={() => zoom(1 / 1.55)} />
          <Square name="plus" label="Phóng to" onPress={() => zoom(1.55)} />
        </View>
      )}
      <View style={{ position: 'absolute', right: 12, bottom: 12, gap: 8, zIndex: 3 }}>
        {height > (rail ? 410 : campus ? 430 : 193) && (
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
