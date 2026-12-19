import React, { useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, PanResponder, Platform } from 'react-native';
import Svg, { G, Path, Circle, Polyline } from 'react-native-svg';
import { ui, brand, Tap, Square } from './Kit';
import Icon from './Icon';
import { signColor } from './palette';
import { groups } from './catalog';
import TileLayer from '../map/TileLayer';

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
function distance(touches) {
  return touches.length !== 2
    ? 0
    : Math.hypot(touches[1].pageX - touches[0].pageX, touches[1].pageY - touches[0].pageY);
}
export default function Plan({ floor, items, selected, origin, track, transfer, step, onSelect }) {
  const [box, setBox] = useState({ width: 340, height: 420 });
  const { width, height } = box;
  const [pan, setPan] = useState({ x: 0, y: 0, z: 1 });
  const base = frame(items, width, height);
  const fit = track?.length ? frame(track, width - 72, height - 48) : base;
  const focus = step || (!track && selected) || fit;
  const unit = step ? base.s * 3.2 : track ? Math.min(fit.s, base.s * 4) : selected ? base.s * 2.2 : base.s;
  const scale = unit * pan.z;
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
          const z = clamp(start.z * (start.d && d ? d / start.d : 1), 0.65, 12);
          setPan({
            x: clamp(start.x + g.dx, -width * z * 3, width * z * 3),
            y: clamp(start.y + g.dy, -height * z * 3, height * z * 3),
            z,
          });
        },
      }),
    [width, height],
  );
  const zoom = (factor) =>
    setPan((old) => {
      const z = clamp(old.z * factor, 0.65, 12);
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
  if (!track)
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
          fill={
            fill === 'none'
              ? 'none'
              : colors[group] || (fill === '#FFFFFF' ? '#fff' : fill === '#E7EEFB' ? '#E9EBEF' : '#E3E5EA')
          }
          stroke={line ? '#B7BDC6' : 'none'}
          strokeWidth={line === 2 ? 1.5 : 0.7}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      )),
    [floor],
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
      {floor.geo && (
        <TileLayer geo={floor.geo} view={{ S: scale, tx: x, ty: y }} base={base.s} W={width} H={height} />
      )}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width={width} height={height}>
          <G transform={'translate(' + x + ' ' + y + ') scale(' + scale + ')'}>{shapes}</G>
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
      {positions.map(({ p, a, b }) => {
        const active = p === selected,
          here = p === origin;
        const bg = active
          ? brand
          : here
            ? '#235EBB'
            : ['gate', 'classroom', 'clinic', 'service'].includes(p.cat)
              ? '#46576A'
              : signColor(groups[p.cat][1]);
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
