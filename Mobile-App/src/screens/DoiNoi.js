import { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { Separator } from "heroui-native";
import { useApp, tick } from '../store';
import { Panel, MainButton } from '../ui';
import { BUILDINGS, floorName } from '../data/venue';

// Màn m16: đổi nơi làm một bước (vd. quầy an ninh khác ít người hơn). Xếp theo khoảng cách tới bạn.
export default function DoiNoi({ params }) {
  const { step } = params;
  const { journey, setJourney, placeFor, you, pop, setCode, setLevel, setSel, mapRef } = useApp();
  const cur = placeFor(step);
  const opts = useMemo(() => {
    const b = BUILDINGS.find((x) => x.code === cur.building);
    const out = [];
    for (const f of b.floors) for (const p of f.pois) {
      if (step.type === 'gate' ? !(p.type === 'gate' && /^Cửa \d/.test(p.name)) : p.type !== step.type) continue;
      const me = you && you.building === b.code ? you : cur;
      const m = Math.round(Math.hypot(p.x - me.x, p.y - me.y) * f.mpp + Math.abs(f.level - (me.level ?? f.level)) * 40);
      out.push({ ...p, building: b.code, level: f.level, m });
    }
    const seen = new Set();
    return out.sort((a, b) => a.m - b.m).filter((p) => (seen.has(p.name + p.level) ? false : seen.add(p.name + p.level))).slice(0, 8);
  }, [step]);
  const [pick, setPick] = useState(cur.id);
  const chosen = opts.find((o) => o.id === pick) || cur;

  useEffect(() => {
    setCode(chosen.building); setLevel(chosen.level); setSel(chosen);
    requestAnimationFrame(() => requestAnimationFrame(() => mapRef.current?.focus(chosen, 3)));
  }, [pick]);

  const use = () => {
    setJourney({ ...journey, places: { ...journey.places, [step.key]: chosen } });
    setSel(null);
    pop();
  };

  return (
    <View className="absolute inset-0" pointerEvents="box-none">
      <Panel>
        <Text className="text-xl font-semibold text-foreground mb-2" numberOfLines={1}>Chọn nơi {step.name.toLowerCase()}</Text>
        <ScrollView style={{ maxHeight: 300 }}>
          {opts.map((o, i) => {
            const on = o.id === pick;
            return (
              <View key={o.id}>
                {i > 0 && <Separator className="ml-9" />}
                <Pressable className="h-14 flex-row items-center gap-3" onPress={() => { tick(); setPick(o.id); }} accessibilityRole="radio" accessibilityState={{ selected: on }}>
                  <View className={`size-[22px] rounded-full items-center justify-center ${on ? 'bg-accent' : 'border-[1.5px] border-[#c7c7cc]'}`}>
                    {on && <View className="size-2 rounded-full bg-white" />}
                  </View>
                  <Text className="flex-1 text-base text-foreground" numberOfLines={1}>{o.name}, {floorName(o.level).toLowerCase()}</Text>
                  {o.id === cur.id ? <Text className="text-[13px] font-semibold text-muted">Đang chọn</Text> : i === 0 && <Text className="text-[13px] font-semibold text-accent">Gần nhất</Text>}
                  {o.m > 0 && <Text className="text-[15px] text-muted w-14 text-right">{o.m} m</Text>}
                </Pressable>
              </View>
            );
          })}
        </ScrollView>
        <View className="h-3" />
        <MainButton onPress={use}>Dùng nơi này</MainButton>
        <Pressable className="h-11 items-center justify-center mt-1" onPress={() => { setSel(null); pop(); }}>
          <Text className="text-[15px] font-medium text-muted">Giữ nơi cũ</Text>
        </Pressable>
      </Panel>
    </View>
  );
}
