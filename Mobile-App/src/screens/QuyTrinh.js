import { useRef, useState, useEffect } from 'react';
import { View, Text, Pressable, ScrollView, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from 'heroui-native';
import Icon from '../Icon';
import { C } from '../theme';
import { useApp, tick, JOURNEYS } from '../store';
import StepArt from '../StepArt';
import HanhTrinh from './HanhTrinh';
import { floorName } from '../data/venue';

const GAP = 12;

// Màn m15: quy trình. Mỗi bước là một thẻ lớn có hình minh hoạ nơi làm; vuốt ngang sang bước khác.
export default function QuyTrinh() {
  const ins = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const { journey, setJourney, setTab, placeFor, push, you, setSel, setCode, setLevel, say } = useApp();
  const j = JOURNEYS.find((x) => x.id === journey.id);
  const steps = journey.started ? j.steps(journey.answers) : [];
  const cur = steps.findIndex((s) => !journey.done.includes(s.key));
  const [at, setAt] = useState(Math.max(0, cur));
  const ref = useRef(null);
  const cardW = W - 40;

  const goTo = (i, animated = true) => {
    setAt(i);
    ref.current?.scrollTo({ x: i * (cardW + GAP), animated });
  };
  useEffect(() => { if (journey.started) requestAnimationFrame(() => goTo(Math.max(0, cur), false)); }, [journey.started]);

  if (!journey.started) return <HanhTrinh inTab onBack={() => setTab('map')} />;

  const st = steps[at] || steps[0];
  const isDone = journey.done.includes(st.key);
  const guide = () => {
    const p = placeFor(st);
    if (!p) return say('Chưa có nơi làm bước này trên bản đồ');
    setSel({ ...p, step: st.key });
    setCode(p.building); setLevel(p.level);
    setTab('map');
    push(you ? 'route' : 'locate', you ? {} : { then: 'route' });
  };
  const toggleDone = () => {
    tick();
    if (isDone) return setJourney({ ...journey, done: journey.done.filter((k) => k !== st.key) });
    setJourney({ ...journey, done: [...journey.done, st.key] });
    if (at < steps.length - 1) setTimeout(() => goTo(at + 1), 250);
  };

  return (
    <View className="absolute inset-0 bg-white" style={{ paddingTop: ins.top, paddingBottom: 49 + ins.bottom }}>
      <View className="flex-row items-center justify-between px-4 h-14">
        <Pressable className="size-11 rounded-full items-center justify-center bg-default" onPress={() => { tick(); setTab('map'); }} accessibilityLabel="Về bản đồ">
          <Icon name="arrow-left" />
        </Pressable>
        <Text className="text-[17px] font-semibold text-foreground">{cur < 0 ? 'Đã xong' : `Bước ${at + 1} trên ${steps.length}`}</Text>
        <Pressable className="size-11 rounded-full items-center justify-center bg-default" onPress={() => push('journeyStart')} accessibilityLabel="Sửa câu trả lời">
          <Icon name="pencil" size={18} stroke={2} />
        </Pressable>
      </View>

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
          if (i !== at && i >= 0 && i < steps.length) { setAt(i); }
        }}
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 20, gap: GAP, paddingTop: 8, paddingBottom: 12 }}
      >
        {steps.map((s, i) => {
          const done = journey.done.includes(s.key);
          const p = placeFor(s);
          return (
            <View key={s.key} style={{ width: cardW, borderRadius: 28, overflow: 'hidden', backgroundColor: '#fff', boxShadow: '0 0 0 1px rgba(0,0,0,0.06), 0 8px 24px rgba(16,24,40,0.08)' }}>
              <View className="flex-1" style={{ backgroundColor: '#EAF0FF' }}>
                <StepArt step={s.key} />
                <View className="absolute top-4 left-4 right-4 flex-row justify-between">
                  <View className="h-8 px-3 rounded-full bg-white flex-row items-center gap-1.5">
                    <Icon name="clock" size={14} stroke={2} />
                    <Text className="text-[14px] font-semibold text-foreground">{s.mins} phút</Text>
                  </View>
                  {done && (
                    <View className="h-8 px-3 rounded-full flex-row items-center gap-1" style={{ backgroundColor: C.accent }}>
                      <Icon name="check" size={14} color="#fff" stroke={2.75} />
                      <Text className="text-[14px] font-semibold text-white">Đã xong</Text>
                    </View>
                  )}
                </View>
              </View>
              <View className="px-5 pt-5 pb-6">
                <Text className="text-[24px] leading-[29px] font-bold text-foreground" numberOfLines={2}>{s.name}</Text>
                {p && (
                  <View className="flex-row items-center gap-1.5 mt-2">
                    <Icon name="map-pin" size={16} color={C.accent} stroke={2} />
                    <Text className="text-[16px] font-medium flex-1" style={{ color: C.accent }} numberOfLines={1}>{p.name}, {p.building} {floorName(p.level).toLowerCase()}</Text>
                  </View>
                )}
                <Text className="text-[15px] leading-[21px] mt-3" style={{ color: C.muted }} numberOfLines={3}>{s.note}</Text>
              </View>
            </View>
          );
        })}
      </ScrollView>

      <View className="flex-row justify-center gap-2 mb-4">
        {steps.map((s, i) => (
          <Pressable key={s.key} hitSlop={8} onPress={() => goTo(i)} accessibilityLabel={`Bước ${i + 1}`}>
            <View style={{ width: i === at ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: i === at ? C.accent : '#D4D4DA' }} />
          </Pressable>
        ))}
      </View>

      <View className="px-5 gap-2 pb-3">
        <Button size="lg" onPress={guide}>
          <Icon name="navigation" size={18} color="#fff" stroke={2} />
          <Button.Label>Chỉ đường tới đây</Button.Label>
        </Button>
        <View className="flex-row gap-2">
          <Button className="flex-1" variant="tertiary" onPress={() => push('swap', { step: st })}>Đổi nơi</Button>
          <Button className="flex-1" variant="tertiary" onPress={toggleDone}>{isDone ? 'Chưa xong' : 'Đã xong'}</Button>
        </View>
      </View>
    </View>
  );
}
