import { useEffect, useRef, useMemo } from 'react';
import { View, Text, Pressable, Animated, Easing } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Rect } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import Icon from '../Icon';
import { useApp, tick } from '../store';
import { floorOf } from '../route';

// Mã QR giả để minh hoạ tem dán ở cửa (bản thử chưa mở camera thật).
function FakeQR({ size = 132 }) {
  const cells = useMemo(() => {
    const n = 25, out = [];
    let seed = 7;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    const finder = (x, y) => [[0, 0], [n - 7, 0], [0, n - 7]].some(([a, b]) => x >= a && x < a + 7 && y >= b && y < b + 7);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (finder(x, y)) {
        const [a, b] = [[0, 0], [n - 7, 0], [0, n - 7]].find(([a, b]) => x >= a && x < a + 7 && y >= b && y < b + 7);
        const dx = x - a, dy = y - b;
        if (dx === 0 || dy === 0 || dx === 6 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4)) out.push([x, y]);
      } else if (rnd() > 0.52) out.push([x, y]);
    }
    return { n, out };
  }, []);
  const k = size / cells.n;
  return (
    <Svg width={size} height={size}>
      {cells.out.map(([x, y], i) => <Rect key={i} x={x * k} y={y * k} width={k + 0.3} height={k + 0.3} fill="#111" />)}
    </Svg>
  );
}

// Màn m05: quét mã QR dán ở cửa để biết bạn đang ở đâu (sai số khoảng 2 m).
export default function QuetQR({ params = {} }) {
  const ins = useSafeAreaInsets();
  const { pop, replace, setYou, showPlace, say, push } = useApp();
  const line = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(Animated.timing(line, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }));
    loop.start();
    // Bản thử: giả lập đọc được tem "Cửa 08" sau chốc lát.
    const t = setTimeout(scanned, 2600);
    return () => { loop.stop(); clearTimeout(t); };
  }, []);

  const scanned = () => {
    const f = floorOf('T1', 1);
    // Tem dán cạnh khu soi chiếu an ninh tầng 1 (điểm thật trong dữ liệu).
    const g = f.pois.find((p) => p.name === 'Hải Quan Và An Ninh Soi Chiếu') || f.pois[0];
    const me = { building: 'T1', level: 1, x: g.x, y: g.y, how: 'qr', name: g.name };
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setYou(me);
    say(`Đã định vị ở ${g.name}, sai số khoảng 2 m`);
    if (params.then) return replace(params.then);
    pop();
    showPlace(me, { select: false, zoom: 3 });
  };

  return (
    <View className="absolute inset-0 bg-[#1c1c1e]" style={{ paddingTop: ins.top + 6 }}>
      <View className="flex-row items-center px-4 h-12">
        <Pressable className="size-10 rounded-full bg-white/15 items-center justify-center" onPress={() => { tick(); pop(); }} accessibilityLabel="Đóng">
          <Icon name="x" size={20} color="#fff" stroke={2} />
        </Pressable>
        <Text className="flex-1 text-center text-[17px] font-semibold text-white mr-10">Quét mã QR</Text>
      </View>

      <View className="flex-1 items-center justify-center gap-8">
        <Pressable onPress={scanned} accessibilityLabel="Khung quét">
          <View className="size-[240px] items-center justify-center">
            {[['top-0 left-0', 'border-t-4 border-l-4 rounded-tl-3xl'], ['top-0 right-0', 'border-t-4 border-r-4 rounded-tr-3xl'], ['bottom-0 left-0', 'border-b-4 border-l-4 rounded-bl-3xl'], ['bottom-0 right-0', 'border-b-4 border-r-4 rounded-br-3xl']].map(([pos, b]) => (
              <View key={pos} className={`absolute size-12 border-white ${pos} ${b}`} />
            ))}
            <View className="bg-white rounded-2xl p-3 items-center gap-1 rotate-[-4deg]">
              <FakeQR />
              <Text className="text-[12px] font-semibold text-[#111]">T1 tầng 1, an ninh</Text>
            </View>
            <Animated.View className="absolute left-5 right-5 h-0.5 bg-accent" style={{ top: 20, transform: [{ translateY: line.interpolate({ inputRange: [0, 1], outputRange: [0, 196] }) }] }} />
          </View>
        </Pressable>
        <Text className="text-[15px] text-white/85">Đưa mã QR trên tem vào trong khung</Text>
      </View>

      <View className="items-center" style={{ paddingBottom: ins.bottom + 28 }}>
        <Pressable className="h-11 px-4 rounded-full bg-white/15 flex-row items-center gap-2" onPress={() => { tick(); replace('pick', params); }}>
          <Icon name="map-pin" size={16} color="#fff" stroke={2} />
          <Text className="text-[15px] font-medium text-white">Không có tem? Chọn điểm gần bạn</Text>
        </Pressable>
      </View>
    </View>
  );
}
