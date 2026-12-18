import { useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Separator } from 'heroui-native';
import * as Haptics from 'expo-haptics';
import Icon from '../Icon';
import { C } from '../theme';
import { useApp, tick } from '../store';
import { Panel, MainButton } from '../ui';

// Màn m12: đang đi. Bản thử: mỗi 4 giây tự sang bước sau (giả lập bước chân), chạm biển xanh để sang ngay.
export default function DangDi() {
  const ins = useSafeAreaInsets();
  const { route, stepAt, setStepAt, setLevel, level, mapRef, push, reset, setRoute, setYou, settings, journey, setJourney, setTab, say } = useApp();
  const [list, setList] = useState(false);
  const steps = route?.plan.steps || [];
  const i = Math.min(stepAt, steps.length - 1);
  const st = steps[i];
  const arrived = i === steps.length - 1;

  useEffect(() => {
    if (!st) return;
    if (st.level !== level) setLevel(st.level);
    requestAnimationFrame(() => requestAnimationFrame(() => mapRef.current?.focus(st.at, 4)));
    if (settings.vibrate) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (arrived) return;
    const t = setTimeout(() => setStepAt((k) => k + 1), 4000);
    return () => clearTimeout(t);
  }, [i]);

  if (!st) return null;
  const left = steps.slice(i).reduce((a, s) => a + s.m, 0);
  const mins = Math.max(1, Math.round(left / 1.2 / 60));

  const exit = () => { tick(); setRoute(null); reset(); };
  const finish = () => {
    setYou({ ...route.to, how: 'route' });
    // Đi tới nơi của một bước quy trình thì đánh dấu bước đó xong.
    if (route.step) {
      setJourney({ ...journey, done: [...new Set([...journey.done, route.step])] });
      setRoute(null); reset(); setTab('journey');
      return;
    }
    setRoute(null); reset();
    say(`Đã tới ${route.to.name}`);
  };

  return (
    <View className="absolute inset-0" pointerEvents="box-none">
      <Pressable
        className="absolute left-4 right-4 min-h-16 rounded-2xl bg-accent flex-row items-center gap-3 px-4"
        style={{ top: ins.top + 5, boxShadow: '0 4px 14px rgba(21,93,252,0.35)' }}
        onPress={() => { if (!arrived) { tick(); setStepAt(i + 1); } }}
        accessibilityLabel={`${st.text}. Bước ${i + 1} trên ${steps.length}`}
      >
        <Icon name={st.icon} size={26} color="#fff" stroke={2.25} />
        <Text className="flex-1 text-[20px] font-semibold text-white" numberOfLines={2}>{st.text}</Text>
        <Text className="text-[15px] text-white/80">{i + 1}/{steps.length}</Text>
      </Pressable>

      <Panel>
        {arrived ? (
          <>
            <Text className="text-xl font-semibold text-foreground mb-1" numberOfLines={1}>Đã tới {route.to.name}</Text>
            <Text className="text-[15px] text-muted mb-3">{route.step ? 'Bấm xong để sang bước tiếp theo của quy trình.' : 'Bạn đang đứng ở nơi cần đến.'}</Text>
            <MainButton icon="check" onPress={finish}>Xong</MainButton>
          </>
        ) : (
          <>
            <View className="flex-row items-center gap-2">
              <View className="flex-1 flex-row items-baseline gap-2">
                <Text className="text-[26px] font-bold text-foreground">{mins} phút</Text>
                <Text className="text-[15px] text-muted">{left} m</Text>
              </View>
              <Button isIconOnly variant={list ? 'primary' : 'tertiary'} onPress={() => { tick(); setList(!list); }} accessibilityLabel="Danh sách bước">
                <Icon name="list" color={list ? '#fff' : C.ink} />
              </Button>
              <Button isIconOnly variant="tertiary" onPress={() => push('camera')} accessibilityLabel="Chỉ đường bằng camera">
                <Icon name="camera" />
              </Button>
              <Button variant="tertiary" onPress={exit}>Thoát</Button>
            </View>
            {list && (
              <ScrollView style={{ maxHeight: 220 }} className="mt-2">
                {steps.map((s, k) => (
                  <View key={k}>
                    {k > 0 && <Separator className="ml-9" />}
                    <Pressable className="h-12 flex-row items-center gap-3" onPress={() => { tick(); setStepAt(k); }}>
                      <Icon name={s.icon} size={20} color={k === i ? C.accent : k < i ? '#c7c7cc' : C.ink} />
                      <Text className={`flex-1 text-base ${k === i ? 'font-semibold text-accent' : k < i ? 'text-muted' : 'text-foreground'}`} numberOfLines={1}>{s.text}</Text>
                      {s.m > 0 && <Text className="text-[15px] text-muted">{s.m} m</Text>}
                    </Pressable>
                  </View>
                ))}
              </ScrollView>
            )}
            <Pressable className="mt-3 h-12 rounded-xl bg-surface-secondary flex-row items-center gap-3 px-4" onPress={() => push('qr')}>
              <Icon name="scan-line" size={18} color={C.ink2} />
              <Text className="flex-1 text-[15px] text-foreground" numberOfLines={1}>Vị trí lệch? Quét mã QR gần nhất</Text>
              <Text className="text-[15px] font-semibold text-accent">Quét</Text>
            </Pressable>
          </>
        )}
      </Panel>
    </View>
  );
}
