import React from 'react';
import { Image, View, Text, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Path, Circle, Rect, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from './Icon';
import { ui, Tap, Square, brand, ink, muted } from './Kit';
import { groups, blocks, areas, highlights } from './catalog';
import { venuePhotos, terminalPhotos, mapPhotos, journeyPhotos } from './scenes';
import BannerPhoto from './JourneyArt';
import { border, surface, signColor, mapColor } from './palette';
import { journeysOf, minutesOf, doneCount, stepsFor } from './journeys';

function Mark() {
  return (
    <Svg width={34} height={34} viewBox="0 0 64 64">
      <Rect x={1} y={1} width={62} height={62} rx={15} fill="#fff" />
      <Path d="M15 15V46H31M38 15V49M39 34L52 15M44 28L54 49" stroke="#17344F" fill="none" strokeWidth={6} />
      <Circle cx={25} cy={37} r={4} fill={brand} />
    </Svg>
  );
}
// Only darken the text side of the photograph. The landmark stays in full colour.
function VenueCover({ site, code }) {
  const source = terminalPhotos[code] || venuePhotos[site];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image style={styles.cover} source={source} resizeMode="cover" accessible={false} />
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="coverShade" x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0" stopColor="#071929" stopOpacity={0.76} />
            <Stop offset="0.39" stopColor="#071929" stopOpacity={0.57} />
            <Stop offset="0.82" stopColor="#071929" stopOpacity={0.02} />
          </LinearGradient>
          <LinearGradient id="statusShade" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor="#061420" stopOpacity={0.48} />
            <Stop offset="0.46" stopColor="#061420" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#coverShade)" />
        <Rect width="100%" height="100%" fill="url(#statusShade)" />
      </Svg>
    </View>
  );
}

export function SearchBar({ site, openSearch, qr }) {
  return (
    <View style={ui.row}>
      <Tap style={[ui.field, ui.flex]} onPress={openSearch} label="Tìm kiếm">
        <Icon name="search" size={22} color={muted} />
        <Text style={[ui.text, ui.flex, { color: muted }]} numberOfLines={1}>
          {site.hint}
        </Text>
      </Tap>
      <Square
        style={{ backgroundColor: brand, width: 52, height: 52, borderRadius: 14 }}
        name="qr"
        color="#fff"
        label="Quét mã QR"
        onPress={qr}
      />
    </View>
  );
}
export function Shortcuts({ items, choose, legend = false }) {
  const compact = useWindowDimensions().width < 365;
  return (
    <View style={{ flexDirection: 'row', marginHorizontal: -6 }}>
      {items.map((key) => (
        <Tap
          key={key}
          style={{ flex: 1, alignItems: 'center', gap: 5, minHeight: 58 }}
          onPress={() => choose(key)}
        >
          <Icon
            name={groups[key][1]}
            size={32}
            weight="duotone"
            color={legend ? mapColor(key) : signColor(groups[key][1])}
          />
          <Text
            style={{
              fontSize: compact ? 13 : 14,
              lineHeight: 19,
              fontWeight: '600',
              color: ink,
              textAlign: 'center',
            }}
          >
            {groups[key][2] || groups[key][0]}
          </Text>
        </Tap>
      ))}
    </View>
  );
}

export function Journeys({ site, done, open, answers = {} }) {
  return (
    <View style={{ gap: 10 }}>
      {journeysOf(site.key).map((j) => {
        const answer = answers[j.key];
        const n = doneCount(j, done, answer),
          total = stepsFor(j, answer).length;
        return (
          <Tap key={j.key} onPress={() => open(j.key, site)} label={j.title} style={styles.banner}>
            <View style={{ flex: 1, paddingLeft: 16, paddingRight: 6, paddingVertical: 12, gap: 4 }}>
              <View style={[ui.row, { gap: 6 }]}>
                <Text style={[ui.label, { color: ink, fontSize: 17, fontWeight: '700', flexShrink: 1 }]}>
                  {j.title}
                </Text>
                <Icon name="arrow" color={ink} size={17} />
              </View>
              <Text style={[ui.meta, { color: '#47586A' }]}>
                {n >= total
                  ? `Đã xong cả ${total} bước`
                  : n
                    ? `Đã xong ${n} trên ${total} bước`
                    : `${total} bước, khoảng ${minutesOf(j, answer)} phút`}
              </Text>
            </View>
            <BannerPhoto source={journeyPhotos[j.key]} />
          </Tap>
        );
      })}
    </View>
  );
}
export default function Home({ app }) {
  const { site, building, items, choose, visit, setPanel, quick, viewMap, openJourney, journeyDone } = app;
  const { width, height } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const compact = width < 360,
    small = height < 735;
  const code = building.code,
    airport = site.key === 'airport',
    many = site.buildings.length > 1,
    clinic = site.key === 'hospital';
  const list = highlights(items.filter((p) => p.cat === site.primary));
  const gap = height - top < 870 ? 16 : 22;
  const artH = Math.round(
    Math.min(
      width * 0.65,
      small ? 194 : height - top < 870 ? 206 : 232,
      Math.max(188, (height - top - 540) * 0.82),
    ),
  );
  return (
    <ScrollView
      style={ui.flex}
      contentContainerStyle={{ paddingBottom: 20 }}
      showsVerticalScrollIndicator={false}
    >
      <View
        style={{
          backgroundColor: '#223849',
          paddingTop: top,
          height: top + artH,
          overflow: 'hidden',
        }}
      >
        <VenueCover site={site.key} code={code} />
        <View style={[ui.between, { paddingHorizontal: 18, paddingTop: 6 }]}>
          <View style={[ui.row, { gap: 7 }]}>
            <Mark />
            <Text style={{ fontSize: 18, fontWeight: '700', letterSpacing: -0.65, color: '#FFF' }}>
              IndoorMap
            </Text>
          </View>
          <Tap
            style={[ui.row, { gap: 5, minHeight: 44 }]}
            label="Đổi địa điểm"
            onPress={() => setPanel('sites')}
          >
            <View
              style={[
                ui.row,
                {
                  gap: 5,
                  backgroundColor: 'rgba(255,255,255,.95)',
                  borderRadius: 19,
                  paddingHorizontal: 12,
                  minHeight: 36,
                },
              ]}
            >
              <Text style={{ fontSize: 14, fontWeight: '600', color: '#21384A' }}>Đổi địa điểm</Text>
              <Icon name="down" color="#21384A" size={16} />
            </View>
          </Tap>
        </View>
        <View style={{ position: 'absolute', left: 20, bottom: 30, width: '75%' }}>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{
              fontSize: compact ? 25 : width > 410 ? 32 : 29,
              fontWeight: '700',
              color: '#FFF',
              letterSpacing: -0.85,
            }}
          >
            {site.title}
          </Text>
          <Tap
            label={many ? 'Đổi ' + site.unit : 'Chọn địa điểm'}
            onPress={() => setPanel(many ? 'blocks' : 'sites')}
            style={[ui.row, { gap: 4, minHeight: 42, alignSelf: 'flex-start' }]}
          >
            <Text style={{ color: '#FFF', fontSize: compact ? 14 : 15, fontWeight: '600' }}>
              {blocks[code]}, {areas[code]}
            </Text>
            {many && <Icon name="down" size={16} color="#FFF" />}
          </Tap>
        </View>
      </View>
      <View
        style={{
          backgroundColor: '#fff',
          marginTop: -22,
          borderTopLeftRadius: 26,
          borderTopRightRadius: 26,
          paddingTop: 17,
          paddingHorizontal: compact ? 16 : 20,
        }}
      >
        <SearchBar site={site} openSearch={() => choose()} qr={() => app.go('scan')} />
        <Text style={[ui.head, { marginTop: gap, marginBottom: 10 }]}>Quy trình</Text>
        <Journeys site={site} done={journeyDone} open={openJourney} answers={app.journeyAnswers} />
        <View style={[ui.between, { marginTop: gap, minHeight: 32, marginBottom: 8 }]}>
          <Text style={ui.head}>{groups[site.primary][0]}</Text>
          {list.length > 8 && (
            <Tap onPress={() => choose(site.primary)} style={[ui.row, { gap: 2, minHeight: 36 }]} hitSlop={5}>
              <Text style={ui.action}>Tất cả</Text>
              <Icon name="chevron-right" color={brand} size={17} />
            </Tap>
          )}
        </View>
        <View style={{ gap: 10 }}>
          {[0, clinic ? 2 : 4].map((first) => {
            const row = list.slice(first, first + (clinic ? 2 : 4));
            return row.length > 0 ? (
              <View key={first} style={ui.row}>
                {row.map((p) => (
                  <Tap key={p.uid} label={p.name} style={styles.destination} onPress={() => visit(p)}>
                    <Text
                      style={{
                        color: ink,
                        fontSize: airport ? 19 : clinic ? 15 : 16,
                        lineHeight: 23,
                        fontWeight: '600',
                        textAlign: 'center',
                        fontVariant: ['tabular-nums'],
                      }}
                    >
                      {p.name.replace(/^Cửa /, '')}
                    </Text>
                  </Tap>
                ))}
                {Array.from({ length: (clinic ? 2 : 4) - row.length }, (_, i) => (
                  <View key={i} style={ui.flex} />
                ))}
              </View>
            ) : null;
          })}
        </View>
        <Text style={[ui.head, { marginTop: gap + 2, marginBottom: 11 }]}>Tiện ích</Text>
        <Shortcuts items={quick} choose={choose} />
        <Tap onPress={viewMap} style={[styles.banner, { marginTop: gap + 2 }]}>
          <View style={{ flex: 1, paddingLeft: 16, paddingRight: 6, paddingVertical: 12, gap: 4 }}>
            <View style={[ui.row, { gap: 6 }]}>
              <Text style={[ui.label, { color: ink, fontSize: 17, fontWeight: '700', flexShrink: 1 }]}>
                Bản đồ {blocks[code].toLowerCase().replace(code.toLowerCase(), code)}
              </Text>
              <Icon name="arrow" color={ink} size={17} />
            </View>
            <Text style={[ui.meta, { color: '#47586A' }]}>{building.floors.length} tầng</Text>
          </View>
          <BannerPhoto source={mapPhotos[site.key]} />
        </Tap>
      </View>
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  cover: { width: '100%', height: '100%' },
  destination: {
    flex: 1,
    minHeight: 50,
    borderWidth: 1,
    borderColor: border,
    backgroundColor: '#FFF',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 5,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    borderRadius: 15,
    minHeight: 76,
    backgroundColor: surface,
  },
});
