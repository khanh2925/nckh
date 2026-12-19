import React, { useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import Icon from './Icon';
import StepArt from '../StepArt';
import { ui, Tap, Button, Heading, Sheet, PlaceRow, brand, ink, muted, border } from './Kit';
import { blocks } from './catalog';
import { journeysOf, placeOf, placesFor, stepsFor, stepId, minutesOf } from './journeys';
import { floorName } from './venue';

const GAP = 12;

// Màn quy trình: câu hỏi đầu (nếu có) → tổng quan các bước → từng bước là một thẻ lớn, vuốt ngang.
export default function Journey({ app }) {
  const { width, height } = useWindowDimensions();
  const compact = height < 690;
  const { items, all, site, journey: key, journeyDone: done, setJourneyDone, journeyAnswers, journeyPicks } = app;
  const list = journeysOf(site.key);
  const journey = list.find((j) => j.key === key) || list[0];
  const answer = journeyAnswers[journey.key];
  const steps = stepsFor(journey, answer);
  const id = (s) => stepId(journey, s);
  // Ưu tiên nơi trong toà đang xem, rồi tới các toà khác của địa điểm.
  const pool = [...items, ...all.filter((p) => !items.includes(p))];
  const spot = (s) => placeOf(s, pool, journey, journeyPicks);
  const cur = steps.findIndex((s) => !done.includes(id(s)));
  const count = steps.filter((s) => done.includes(id(s))).length;
  const [phase, setPhase] = useState(
    journey.ask && !answer ? 'ask' : count > 0 && cur >= 0 ? 'steps' : 'overview',
  );
  const [at, setAt] = useState(Math.max(0, cur));
  const [picking, setPicking] = useState(null);
  const ref = useRef(null);
  const cardW = Math.min(width, 580) - 40;

  const goTo = (i, animated = true) => {
    setAt(i);
    ref.current?.scrollTo({ x: i * (cardW + GAP), animated });
  };
  useEffect(() => {
    if (phase !== 'steps') return undefined;
    const t = setTimeout(() => goTo(at, false), 0);
    return () => clearTimeout(t);
  }, [cardW, phase]);

  const st = steps[Math.min(at, steps.length - 1)];
  const place = st && spot(st);
  const isDone = st && done.includes(id(st));
  const toggle = () => {
    if (isDone) return setJourneyDone(done.filter((k) => k !== id(st)));
    setJourneyDone([...done, id(st)]);
    if (at < steps.length - 1) setTimeout(() => goTo(at + 1), 250);
    else setPhase('overview');
  };
  const where = (p) => `${p.name}, ${blocks[p.building]} ${floorName(p.level).toLowerCase()}`;
  const picker = picking && (
    <Sheet title="Chọn nơi làm bước này" onClose={() => setPicking(null)}>
      {placesFor(picking, pool).map((p) => (
        <PlaceRow
          key={p.uid}
          point={p}
          onPress={() => {
            app.pickPlace(id(picking), p.uid);
            setPicking(null);
          }}
        />
      ))}
    </Sheet>
  );

  if (phase === 'ask')
    return (
      <View style={ui.flex}>
        <Heading back={answer ? () => setPhase('overview') : app.back}>{journey.title}</Heading>
        <View style={{ paddingHorizontal: 20, gap: 12, paddingTop: 8 }}>
          <Text style={styles.name}>{journey.ask.text}</Text>
          {journey.ask.options.map(([value, label]) => (
            <Tap
              key={value}
              selected={answer === value}
              onPress={() => {
                app.answerJourney(journey.key, value);
                setAt(0);
                setPhase('overview');
              }}
              style={[styles.option, answer === value && { borderColor: brand, backgroundColor: '#E4F5F1' }]}
            >
              <Text style={[ui.label, ui.flex]}>{label}</Text>
              <Icon name={answer === value ? 'check' : 'chevron-right'} color={answer === value ? brand : '#8993A0'} size={19} />
            </Tap>
          ))}
        </View>
      </View>
    );

  if (phase === 'overview')
    return (
      <View style={ui.flex}>
        <Heading back={app.back}>{journey.title}</Heading>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16 }}>
          <View style={ui.between}>
            <Text style={ui.head}>
              {cur < 0 ? `Đã xong cả ${steps.length} bước` : `${steps.length} bước, khoảng ${minutesOf(journey, answer)} phút`}
            </Text>
            {!!journey.ask && (
              <Tap onPress={() => setPhase('ask')} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text style={ui.action}>Đổi câu trả lời</Text>
              </Tap>
            )}
          </View>
          {steps.map((s, i) => {
            const p = spot(s);
            const ok = done.includes(id(s));
            return (
              <Tap
                key={s.key}
                onPress={() => {
                  setAt(i);
                  setPhase('steps');
                }}
                style={[ui.row, ui.line, { paddingVertical: 12, gap: 13, minHeight: 66 }]}
              >
                <View style={[styles.num, ok && { backgroundColor: brand, borderColor: brand }, i === cur && { borderColor: brand }]}>
                  {ok ? (
                    <Icon name="check" size={17} color="#fff" weight="bold" />
                  ) : (
                    <Text style={[ui.label, i === cur && { color: brand }]}>{i + 1}</Text>
                  )}
                </View>
                <View style={ui.flex}>
                  <Text style={ui.label}>{s.name}</Text>
                  <Text style={[ui.meta, { marginTop: 2 }]} numberOfLines={1}>
                    {p ? where(p) : 'Chưa có nơi phù hợp ở địa điểm này'}
                  </Text>
                </View>
                <Text style={ui.meta}>{s.mins} phút</Text>
              </Tap>
            );
          })}
        </ScrollView>
        <View style={{ paddingHorizontal: 20, paddingBottom: 12 }}>
          {cur < 0 ? (
            <Button
              secondary
              onPress={() => {
                setJourneyDone(done.filter((k) => !steps.some((s) => id(s) === k)));
                setAt(0);
              }}
            >
              Làm lại từ đầu
            </Button>
          ) : (
            <Button
              icon="navigation"
              onPress={() => {
                setAt(cur);
                setPhase('steps');
              }}
            >
              {count ? `Đi tiếp bước ${cur + 1}` : 'Bắt đầu'}
            </Button>
          )}
        </View>
      </View>
    );

  return (
    <View style={ui.flex}>
      <Heading
        back={() => setPhase('overview')}
        right={
          <Text style={[ui.label, { color: muted, marginRight: 10 }]}>
            {`Bước ${at + 1} trên ${steps.length}`}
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
          const p = spot(s);
          const ok = done.includes(id(s));
          const many = placesFor(s, pool).length > 1;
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
                    <Tap
                      disabled={!many}
                      label={many ? 'Đổi nơi làm bước này' : undefined}
                      onPress={() => setPicking(s)}
                      style={[ui.row, { gap: 6, marginTop: 8, opacity: 1 }]}
                    >
                      <Icon name="map-pin" size={17} color={brand} />
                      <Text style={[ui.label, { color: brand, flex: 1 }]}>{where(p)}</Text>
                      {many && <Text style={ui.action}>Đổi nơi</Text>}
                    </Tap>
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
        <Button icon="navigation" disabled={!place} onPress={() => place && app.guide(place, id(st))}>
          Chỉ đường tới đây
        </Button>
        <Button secondary icon={isDone ? undefined : 'check'} onPress={toggle}>
          {isDone ? 'Chưa xong' : 'Đã xong bước này'}
        </Button>
      </View>
      {picker}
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
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 60,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: border,
  },
  num: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: 23, lineHeight: 29, fontWeight: '700', letterSpacing: -0.5, color: ink },
});
