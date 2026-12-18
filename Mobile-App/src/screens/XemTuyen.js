import { useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, Pressable, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from 'heroui-native';
import Icon from '../Icon';
import { C } from '../theme';
import { useApp, tick } from '../store';
import { planRoute } from '../route';
import { Segmented } from '../ui';
import { floorName } from '../data/venue';

const fmt = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${m} m`);
const GAP = 12;
const CARD_H = 188;
const card = { borderRadius: 28, backgroundColor: '#fff', boxShadow: '0 0 0 1px rgba(0,0,0,0.06), 0 8px 24px rgba(16,24,40,0.10)' };

// Màn m11: xem tuyến. Cùng kiểu với Quy trình: thẻ lớn vuốt ngang.
// Thẻ đầu là tóm tắt (thời gian, quãng đường, chế độ); mỗi thẻ sau là một chỗ rẽ, bản đồ nhảy tới chỗ đó.
export default function XemTuyen() {
  const ins = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const { sel, you, route, setRoute, setStepAt, setLevel, setCode, mapRef, pop, replace, say } = useApp();
  const [mode, setMode] = useState('Ngắn nhất');
  const [flip, setFlip] = useState(false);
  const [at, setAt] = useState(0);
  const ref = useRef(null);
  const cardW = W - 40;
  const bottomH = CARD_H + 140 + ins.bottom;

  const fitAll = (plan) => {
    const leg = plan.legs[0];
    setLevel(leg.floor.level);
    requestAnimationFrame(() => requestAnimationFrame(() => mapRef.current?.fitPts(leg.pts, ins.top + 120, bottomH + 16)));
  };

  // Lập tuyến mỗi khi đổi chế độ hoặc đảo chiều.
  useEffect(() => {
    if (!you || !sel) return;
    const a = { ...you, name: you.name || 'Vị trí của bạn' };
    const [from, to] = flip ? [sel, a] : [a, sel];
    const plan = planRoute(from, to, { liftOnly: mode === 'Chỉ thang máy' });
    if (!plan) { say('Điểm này ở nhà ga khác, đi bộ theo biển chỉ dẫn sang ga'); pop(); return; }
    setRoute({ from, to, plan, step: sel.step });
    setStepAt(0);
    setCode(from.building);
    setAt(0);
    ref.current?.scrollTo({ x: 0, animated: false });
    fitAll(plan);
  }, [mode, flip]);

  if (!route) return null;
  const { plan, from, to } = route;
  const steps = plan.steps;
  const floors = [...new Set(plan.legs.map((l) => l.floor.level))];

  const show = (i) => {
    if (i === at) return;
    setAt(i);
    if (i === 0) return fitAll(plan);
    const st = steps[i - 1];
    setLevel(st.level);
    requestAnimationFrame(() => mapRef.current?.focus(st.at, 4));
  };
  const goTo = (i) => { tick(); show(i); ref.current?.scrollTo({ x: i * (cardW + GAP), animated: true }); };

  return (
    <View className="absolute inset-0" pointerEvents="box-none">
      {/* Đi từ, đến */}
      <View className="absolute left-4 right-4 flex-row items-center gap-2 pl-1.5 pr-1.5 py-1.5" style={[card, { borderRadius: 24, top: ins.top + 6 }]}>
        <Pressable className="size-11 rounded-full items-center justify-center" onPress={() => { tick(); pop(); }} accessibilityLabel="Quay lại">
          <Icon name="arrow-left" />
        </Pressable>
        <View className="flex-1 gap-0.5">
          <View className="h-9 flex-row items-center gap-2.5">
            <View className="size-2.5 rounded-full" style={{ backgroundColor: C.accent }} />
            <Text className="flex-1 text-[16px] text-foreground" numberOfLines={1}>{from.name}</Text>
          </View>
          <View className="h-9 flex-row items-center gap-2">
            <Icon name="map-pin" size={16} color={C.accent} stroke={2.25} />
            <Text className="flex-1 text-[16px] font-semibold text-foreground" numberOfLines={1}>{to.name}</Text>
          </View>
        </View>
        <Pressable className="size-11 rounded-full items-center justify-center bg-default" onPress={() => { tick(); setFlip(!flip); }} accessibilityLabel="Đảo chiều">
          <Icon name="arrow-up-down" size={18} />
        </Pressable>
      </View>

      <View className="absolute left-0 right-0 bottom-0" style={{ paddingBottom: ins.bottom + 12 }} pointerEvents="box-none">
        <ScrollView
          ref={ref}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={cardW + GAP}
          decelerationRate="fast"
          disableIntervalMomentum
          scrollEventThrottle={16}
          onScroll={(e) => {
            const i = Math.round(e.nativeEvent.contentOffset.x / (cardW + GAP));
            if (i >= 0 && i <= steps.length) show(i);
          }}
          contentContainerStyle={{ paddingHorizontal: 20, gap: GAP, paddingTop: 16, paddingBottom: 16 }}
        >
          {/* Thẻ tóm tắt */}
          <View style={[card, { width: cardW, height: CARD_H }]} className="px-5 pt-5 pb-4 justify-between">
            <View>
              <View className="flex-row items-baseline gap-2.5">
                <Text className="text-[34px] leading-[38px] font-bold text-foreground">{plan.minutes} phút</Text>
                <Text className="text-[17px] font-medium text-muted">{fmt(plan.meters)}</Text>
              </View>
              <Text className="text-[16px] font-medium mt-1.5" style={{ color: C.accent }} numberOfLines={1}>
                {floors.length > 1 ? `Qua ${floors.length} tầng, ${floors.map((l) => floorName(l).toLowerCase()).join(' rồi ')}` : `Cùng ${floorName(floors[0]).toLowerCase()}, không đổi tầng`}
              </Text>
            </View>
            <Segmented options={['Ngắn nhất', 'Chỉ thang máy']} value={mode} onChange={setMode} />
          </View>

          {/* Mỗi chỗ rẽ một thẻ */}
          {steps.map((st, i) => (
            <View key={i} style={[card, { width: cardW, height: CARD_H }]} className="px-5 pt-5 pb-5 justify-between">
              <View className="flex-row items-start justify-between">
                <View className="size-16 rounded-[20px] items-center justify-center" style={{ backgroundColor: i === steps.length - 1 ? C.accent : '#EAF0FF' }}>
                  <Icon name={st.icon} size={32} color={i === steps.length - 1 ? '#fff' : C.accent} stroke={2.25} />
                </View>
                {st.m > 0 && !st.text.includes(`${st.m} m`) && <Text className="text-[28px] font-bold text-foreground">{st.m} m</Text>}
              </View>
              <Text className="text-[22px] leading-[27px] font-bold text-foreground" numberOfLines={2}>{st.text}</Text>
            </View>
          ))}
        </ScrollView>

        {/* Ít thẻ: chấm trang; nhiều thẻ: thanh tiến độ ngắn */}
        <View className="flex-row justify-center items-center gap-1.5 mb-3" style={{ height: 8 }}>
          {steps.length + 1 <= 8 ? [0, ...steps.map((_, i) => i + 1)].map((i) => (
            <Pressable key={i} hitSlop={6} onPress={() => goTo(i)} accessibilityLabel={i === 0 ? 'Tóm tắt' : `Chỗ rẽ ${i}`}>
              <View style={{ width: i === at ? 22 : 7, height: 7, borderRadius: 4, backgroundColor: i === at ? C.accent : 'rgba(60,60,67,0.28)' }} />
            </Pressable>
          )) : (
            <View style={{ width: 72, height: 5, borderRadius: 3, backgroundColor: 'rgba(60,60,67,0.2)', overflow: 'hidden' }}>
              <View style={{ width: `${Math.max(12, (at / steps.length) * 100)}%`, height: 5, borderRadius: 3, backgroundColor: C.accent }} />
            </View>
          )}
        </View>

        <View className="px-5">
          <Button size="lg" onPress={() => replace('go')} style={{ boxShadow: '0 6px 16px rgba(21,93,252,0.28)' }}>
            <Icon name="navigation" size={18} color="#fff" stroke={2} />
            <Button.Label>Bắt đầu đi</Button.Label>
          </Button>
        </View>
      </View>
    </View>
  );
}
