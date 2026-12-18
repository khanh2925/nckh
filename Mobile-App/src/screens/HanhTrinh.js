import { useState } from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp, tick, JOURNEYS } from '../store';
import { TopBar, Segmented, MainButton } from '../ui';

// Màn m09: chọn quy trình và trả lời vài câu để bỏ bớt bước không cần.
export default function HanhTrinh({ onBack, inTab }) {
  const ins = useSafeAreaInsets();
  const { journey, setJourney, pop, setTab, stack } = useApp();
  const [id, setId] = useState(journey.id);
  const [answers, setAnswers] = useState(journey.answers);

  const start = () => {
    setJourney({ id, answers, started: true, done: [], places: id === journey.id ? journey.places : {} });
    if (!inTab) { pop(); setTab('journey'); }
  };

  return (
    <View className="absolute inset-0 bg-white">
      <TopBar title="Quy trình" onBack={onBack || pop} />
      <ScrollView contentContainerClassName="px-4 pt-2 gap-3">
        {JOURNEYS.map((j) => {
          const on = j.id === id;
          const n = j.steps(on ? answers : {}).length;
          return (
            <Pressable key={j.id} onPress={() => { tick(); setId(j.id); }} className={`rounded-2xl border px-4 py-3.5 ${on ? 'border-accent' : 'border-[#e5e5ea]'}`} accessibilityRole="radio" accessibilityState={{ selected: on }}>
              <View className="flex-row items-center gap-3 h-7">
                <View className={`size-[22px] rounded-full items-center justify-center ${on ? 'bg-accent' : 'border-[1.5px] border-[#c7c7cc]'}`}>
                  {on && <View className="size-2 rounded-full bg-white" />}
                </View>
                <Text className="flex-1 text-[17px] font-semibold text-foreground" numberOfLines={1}>{j.name}</Text>
                <Text className="text-[15px] text-muted">{n} bước</Text>
              </View>
              {on && j.questions.map((q) => (
                <View key={q.key} className="mt-3 gap-2">
                  <Text className="text-[15px] text-foreground">{q.text}</Text>
                  <Segmented options={q.options} value={answers[q.key] || q.options[1]} onChange={(v) => setAnswers({ ...answers, [q.key]: v })} />
                </View>
              ))}
            </Pressable>
          );
        })}
      </ScrollView>
      <View className="px-4 pt-2" style={{ paddingBottom: inTab ? 49 + ins.bottom + 12 : ins.bottom + 12 }}>
        <MainButton onPress={start}>Bắt đầu</MainButton>
      </View>
    </View>
  );
}
