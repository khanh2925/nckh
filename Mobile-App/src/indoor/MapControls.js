import React, { useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { ui, brand, muted, Tap } from './Kit';
import { selected } from './palette';
import { blocks } from './catalog';
import { floorName, floorLabel } from './venue';

export function LevelRail({ building, level, pick }) {
  const ref = useRef(null);
  const [height, setHeight] = useState(0);
  const index = building.floors.findIndex((f) => f.level === level);
  useEffect(() => {
    if (height) ref.current?.scrollTo({ y: Math.max(0, (index + 0.5) * 44 - height / 2), animated: false });
  }, [index, height]);
  return (
    <View style={[ui.floating, styles.rail, { height: Math.min(building.floors.length * 44, 220) }]}>
      <ScrollView
        ref={ref}
        onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ alignItems: 'center' }}
      >
        {building.floors.map(({ level: n }) => (
          <Tap
            key={n}
            label={'Chọn ' + floorName(n)}
            selected={n === level}
            onPress={() => pick(n)}
            style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
          >
            <View style={[styles.number, n === level && { backgroundColor: brand }]}>
              <Text style={[ui.label, { color: n === level ? '#fff' : muted }]}>{floorLabel(n)}</Text>
            </View>
          </Tap>
        ))}
      </ScrollView>
    </View>
  );
}

export function RouteSegments({ route, index, onPick }) {
  const [width, setWidth] = useState(0);
  const parts = [];
  route.legs.forEach((leg, i) => {
    const f = leg.floor,
      next = route.legs[i + 1]?.floor;
    parts.push({
      index: i,
      title: f.outdoor ? 'Khuôn viên' : floorName(f.level),
      sub: f.outdoor
        ? 'Đi bộ'
        : route.campus
          ? blocks[f.building]
          : i === 0
            ? 'Điểm đi'
            : next
              ? 'Đổi thang'
              : 'Điểm đến',
    });
    if (leg.lift && next && !next.outdoor)
      parts.push({
        index: i + 0.5,
        title:
          leg.lift.type === 'elevator'
            ? 'Thang máy'
            : leg.lift.type === 'escalator'
              ? 'Thang cuốn'
              : 'Thang bộ',
        sub: (next.level > f.level ? '↑ ' : '↓ ') + Math.abs(next.level - f.level) + ' tầng',
      });
  });
  const active = parts.findIndex((p) => p.index === index);
  const columns = parts.length <= 4 ? parts.length : Math.ceil(parts.length / 2);
  const size = Math.floor(width / Math.min(columns, 4));
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}
    >
      {parts.map((p, i) => (
        <Tap
          key={i}
          onPress={() => onPick(p.index)}
          selected={active === i}
          style={[
            styles.segment,
            { width: size, paddingVertical: parts.length > 4 ? 5 : 9 },
            active === i && { borderColor: brand, backgroundColor: selected },
          ]}
        >
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{
              fontSize: size < 95 ? 13 : 15,
              fontWeight: '700',
              color: active === i ? brand : '#344758',
            }}
          >
            {p.title}
          </Text>
          <Text numberOfLines={1} style={{ fontSize: 13, color: active === i ? brand : muted }}>
            {p.sub.replace('Ký túc xá', 'KTX')}
          </Text>
        </Tap>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {
    position: 'absolute',
    right: 12,
    top: 68,
    borderRadius: 16,
    maxHeight: '44%',
    width: 44,
    overflow: 'hidden',
  },
  number: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  segment: {
    alignItems: 'center',
    paddingVertical: 9,
    gap: 3,
    borderBottomWidth: 3,
    borderColor: 'transparent',
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
  },
});
