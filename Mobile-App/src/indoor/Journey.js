import React, { useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import Icon from './Icon';
import StepArt from '../StepArt';
import { ui, Tap, Button, Heading, brand, ink, muted } from './Kit';
import { blocks } from './catalog';
import { journeysOf, placeOf, stepId } from './journeys';
import { floorName } from './venue';

const GAP = 12;

// Màn quy trình: mỗi bước là một thẻ lớn có hình minh hoạ, vuốt ngang sang bước khác.
export default function Journey({ app }) {
  const { width, height } = useWindowDimensions();
  const compact = height < 690;
  const { items, site, journey: key, journeyDone: done, setJourneyDone, visit, home } = app;
  const list = journeysOf(site.key);
  const journey = list.find((j) => j.key === key) || list[0];
  const steps = journey.steps;
  const id = (s) => stepId(journey, s);
  const cur = steps.findIndex((s) => !done.includes(id(s)));
  const [at, setAt] = useState(Math.max(0, cur));
  const ref = useRef(null);
  const cardW = Math.min(width, 580) - 40;

  const goTo = (i, animated = true) => {
    setAt(i);
    ref.current?.scrollTo({ x: i * (cardW + GAP), animated });
  };
  useEffect(() => {
    const t = setTimeout(() => goTo(at, false), 0);
    return () => clearTimeout(t);
  }, [cardW]);

  const st = steps[at];
  const place = placeOf(st, items);
  const isDone = done.includes(id(st));
  const toggle = () => {
    if (isDone) return setJourneyDone(done.filter((k) => k !== id(st)));
    setJourneyDone([...done, id(st)]);
    if (at < steps.length - 1) setTimeout(() => goTo(at + 1), 250);
  };

  return (
    <View style={ui.flex}>
      <Heading
        back={home}
        right={
          <Text style={[ui.label, { color: muted, marginRight: 10 }]}>
            {cur < 0 ? 'Đã xong' : `Bước ${at + 1} trên ${steps.length}`}
          </Text>
        }
      >
        {journey.title}
      </Heading>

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
          if (i !== at && i >= 0 && i < steps.length) setAt(i);
        }}
        style={ui.flex}
        contentContainerStyle={{ paddingHorizontal: 20, gap: GAP, paddingTop: 4, paddingBottom: 14 }}
      >
        {steps.map((s) => {
          const p = placeOf(s, items);
          const ok = done.includes(id(s));
          return (
            <View key={s.key} style={[styles.card, { width: cardW }]}>
              <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
                <View style={{ flex: 1, minHeight: compact ? 116 : 186, backgroundColor: '#E9F3FA' }}>
                  <View style={StyleSheet.absoluteFill}>
                    <StepArt step={s.key} />
                  </View>
                  <View style={[ui.between, { position: 'absolute', top: 14, left: 14, right: 14 }]}>
                    <View style={[styles.pill, { backgroundColor: '#fff' }]}>
                      <Icon name="clock" size={15} color={ink} />
                      <Text style={styles.pillText}>{s.mins} phút</Text>
                    </View>
                    {ok && (
                      <View style={[styles.pill, { backgroundColor: brand }]}>
                        <Icon name="check" size={15} color="#fff" />
                        <Text style={[styles.pillText, { color: '#fff' }]}>Đã xong</Text>
                      </View>
                    )}
                  </View>
                </View>
                <View style={{ paddingHorizontal: compact ? 14 : 18, paddingVertical: compact ? 12 : 18 }}>
                  <Text style={[styles.name, compact && ui.head]}>{s.name}</Text>
                  {p && (
                    <View style={[ui.row, { gap: 6, marginTop: 8 }]}>
                      <Icon name="map-pin" size={17} color={brand} />
                      <Text style={[ui.label, { color: brand, flex: 1 }]}>
                        {p.name}, {blocks[p.building]} {floorName(p.level).toLowerCase()}
                      </Text>
                    </View>
                  )}
                  <Text style={[ui.text, { color: muted, marginTop: 9 }]}>{s.note}</Text>
                </View>
              </ScrollView>
            </View>
          );
        })}
      </ScrollView>

      <View style={[ui.row, { justifyContent: 'center', gap: 8, marginBottom: 16 }]}>
        {steps.map((s, i) => (
          <Tap key={s.key} label={`Bước ${i + 1}`} hitSlop={8} onPress={() => goTo(i)}>
            <View
              style={{
                width: i === at ? 22 : 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: i === at ? brand : '#D4DAE1',
              }}
            />
          </Tap>
        ))}
      </View>

      <View style={{ paddingHorizontal: 20, gap: 10, paddingBottom: 12 }}>
        <Button icon="navigation" disabled={!place} onPress={() => place && visit(place)}>
          Chỉ đường tới đây
        </Button>
        <Button secondary icon={isDone ? undefined : 'check'} onPress={toggle}>
          {isDone ? 'Chưa xong' : 'Đã xong bước này'}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E3E8EF',
    shadowColor: ink,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 3,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  pillText: { fontSize: 14, fontWeight: '700', color: ink },
  name: { fontSize: 23, lineHeight: 29, fontWeight: '700', letterSpacing: -0.5, color: ink },
});
