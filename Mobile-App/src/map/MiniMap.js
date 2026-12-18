import { memo, useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path, G, Circle } from 'react-native-svg';
import { floorOf } from '../route';
import { C } from '../theme';

const ROOMS = new Set(['#EEEEF0', '#E7EEFB', '#E2E2E6', '#D6D6DB']);

// Bản đồ nhỏ tĩnh quanh một điểm (khoảng ±span mét), không màu nhóm: sàn xám, phòng trắng, ghim xanh.
function MiniMap({ place, height = 140, span = 90 }) {
  const f = floorOf(place.building, place.level);
  const shapes = useMemo(() => f.shapes.map(([fill, , d, cat], i) => {
    if (fill === 'none') return null;
    const room = cat || ROOMS.has(fill);
    return <Path key={i} d={d} fill={room ? '#FFFFFF' : '#E4E5EA'} stroke={room ? '#C4C6CE' : '#D2D4DB'} strokeWidth={1} vectorEffect="non-scaling-stroke" />;
  }), [f]);
  const w = span / f.mpp, h = w * 0.42;
  return (
    <View style={{ height, borderRadius: 16, overflow: 'hidden', backgroundColor: '#EDEEF1' }} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox={`${place.x - w / 2} ${place.y - h / 2} ${w} ${h}`} preserveAspectRatio="xMidYMid slice">
        <G>{shapes}</G>
        <Circle cx={place.x} cy={place.y} r={w * 0.045} fill={C.accent} fillOpacity={0.16} />
        <Circle cx={place.x} cy={place.y} r={w * 0.017} fill={C.accent} stroke="#fff" strokeWidth={w * 0.007} />
      </Svg>
    </View>
  );
}

export default memo(MiniMap);
