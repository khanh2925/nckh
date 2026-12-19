import React from 'react';
import { View, Text, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Path, Circle, SvgXml, Rect, G } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '../Icon';
import { ui, Tap, Square, blue, muted, tones } from './Kit';
import { groups, blocks, areas, highlights } from './catalog';
import { scenes } from './scenes';
import StepArt from '../StepArt';
import { journeysOf, minutesOf, doneCount } from './journeys';

function Mark() {
  return (
    <Svg width={34} height={34} viewBox="0 0 64 64">
      <Rect x={1} y={1} width={62} height={62} rx={15} fill="#fff" />
      <Path d="M15 15V46H31M38 15V49M39 34L52 15M44 28L54 49" stroke="#1c3c38" fill="none" strokeWidth={6} />
      <Circle cx={25} cy={37} r={4} fill={blue} />
    </Svg>
  );
}
function MapArt() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 170 100" preserveAspectRatio="xMaxYMid slice">
      <G transform="rotate(-22 85 50)">
        <Path d="M4-60H225V170H4Z" fill="#ccf2ed" />
        <Path d="M89-19h50v45H89zM7 62h52v42H7zM136 82h55v53h-55z" fill="#97dbc8" />
        <Path
          d="M-20 19H214M-20 64h240M41-60v245M87-70v220M139-65v240M177-50v214"
          fill="none"
          stroke="#fff"
          strokeWidth={7}
        />
        <Path
          d="M5 41h83m-25-21v21m25 4h100M111 64v65M25 90h120"
          stroke="#f9fefd"
          strokeWidth={3}
          fill="none"
        />
        <Path
          d="M30 64h46q11 0 11-10v-9h48"
          stroke={blue}
          strokeWidth={4}
          fill="none"
          strokeLinecap="round"
        />
        <Circle cx={30} cy={64} r={5} fill={blue} stroke="#fff" strokeWidth={2} />
      </G>
      <Path
        d="M116 33c-10 0-17 7-17 17 0 12 17 28 17 28s17-16 17-28c0-10-7-17-17-17Z"
        fill={blue}
        stroke="#fff"
        strokeWidth={2}
      />
      <Circle cx={116} cy={50} r={6} fill="white" />
    </Svg>
  );
}
export function SearchBar({ site, openSearch, qr }) {
  return (
    <View style={ui.row}>
      <Tap
        style={[ui.field, ui.flex, { backgroundColor: '#f1f8f7', minHeight: 54 }]}
        onPress={openSearch}
        label="Tìm kiếm"
      >
        <Icon name="search" size={22} color="#325a54" />
        <Text style={[ui.text, ui.flex, { color: muted }]} numberOfLines={1}>
          {site.hint}
        </Text>
      </Tap>
      <Square
        style={{ backgroundColor: blue, width: 54, height: 54, borderRadius: 17 }}
        name="qr"
        color="#fff"
        label="Quét mã QR"
        onPress={qr}
      />
    </View>
  );
}
export function Shortcuts({ items, choose }) {
  return (
    <View style={{ flexDirection: 'row', marginHorizontal: -6 }}>
      {items.map((key, i) => (
        <Tap key={key} style={{ flex: 1, alignItems: 'center', gap: 8 }} onPress={() => choose(key)}>
          <View
            style={{
              height: 54,
              width: 54,
              borderRadius: 19,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: tones[i % 4][0],
            }}
          >
            <Icon name={groups[key][1]} size={26} color={tones[i % 4][1]} />
          </View>
          <Text
            style={{ fontSize: 14, lineHeight: 19, fontWeight: '500', color: '#1e3d39', textAlign: 'center' }}
          >
            {groups[key][2] || groups[key][0]}
          </Text>
        </Tap>
      ))}
    </View>
  );
}
// Thẻ mở từng quy trình của địa điểm: chữ bên trái, hình bước đầu tiên bên phải.
function Journeys({ site, done, open }) {
  return (
    <View style={{ gap: 10 }}>
      {journeysOf(site.key).map((j) => {
        const n = doneCount(j, done),
          total = j.steps.length;
        return (
          <Tap key={j.key} onPress={() => open(j.key)} label={j.title} style={styles.banner}>
            <View style={{ flex: 1.15, paddingLeft: 17, gap: 4 }}>
              <View style={[ui.row, { gap: 6 }]}>
                <Text style={[ui.label, { color: '#0d685c', flexShrink: 1 }]} numberOfLines={1}>
                  {j.title}
                </Text>
                <Icon name="arrow" color="#0A6B60" size={17} />
              </View>
              <Text style={[ui.meta, { color: '#366d66' }]} numberOfLines={1}>
                {n >= total
                  ? `Đã xong cả ${total} bước`
                  : n
                    ? `Đã xong ${n} trên ${total} bước`
                    : `${total} bước, khoảng ${minutesOf(j)} phút`}
              </Text>
            </View>
            <View style={{ flex: 1, height: '100%' }}>
              <StepArt step={j.steps[0].key} />
            </View>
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
    clinic = site.key === 'hospital';
  const list = highlights(items.filter((p) => p.cat === site.primary));
  const gap = small ? 16 : height - top < 810 ? 19 : 23;
  const artH = Math.round(
    Math.min(width * 0.65, small ? 208 : 260, Math.max(192, (height - top - 530) * 0.9)),
  );
  return (
    <ScrollView
      style={ui.flex}
      contentContainerStyle={{ paddingBottom: 20 }}
      showsVerticalScrollIndicator={false}
    >
      <View
        style={{
          backgroundColor: clinic ? '#94e9dd' : '#c5f0eb',
          paddingTop: top,
          height: top + artH,
          overflow: 'hidden',
        }}
      >
        <View
          pointerEvents="none"
          style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: artH }}
        >
          <SvgXml xml={scenes[site.key]} width="100%" height="100%" preserveAspectRatio="none" />
        </View>
        <View style={[ui.between, { paddingHorizontal: 18, paddingTop: 6 }]}>
          <View style={[ui.row, { gap: 7 }]}>
            <Mark />
            <Text style={{ fontSize: 18, fontWeight: '700', letterSpacing: -0.65, color: '#19433d' }}>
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
                  backgroundColor: 'rgba(255,255,255,.84)',
                  borderRadius: 19,
                  paddingHorizontal: 12,
                  minHeight: 36,
                },
              ]}
            >
              <Text style={{ fontSize: 14, fontWeight: '600', color: '#11453e' }}>Đổi địa điểm</Text>
              <Icon name="down" color="#11453e" size={16} />
            </View>
          </Tap>
        </View>
        <View style={{ position: 'absolute', left: 20, top: top + artH * 0.34, width: '56%' }}>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{
              fontSize: compact ? 22 : width > 410 ? 31 : 27,
              fontWeight: '800',
              color: '#155149',
              letterSpacing: -1.1,
            }}
          >
            {site.title}
          </Text>
          <Tap
            label={airport ? 'Đổi nhà ga' : 'Chọn địa điểm'}
            onPress={() => setPanel(airport ? 'blocks' : 'sites')}
            style={[ui.row, { gap: 4, minHeight: 42, alignSelf: 'flex-start' }]}
          >
            <Text style={{ color: '#1a5b53', fontSize: compact ? 14 : 15, fontWeight: '600' }}>
              {blocks[code]}, {areas[code]}
            </Text>
            {airport && <Icon name="down" size={16} color="#1a5b53" />}
          </Tap>
        </View>
      </View>
      <View
        style={{
          backgroundColor: '#fff',
          marginTop: -22,
          borderTopLeftRadius: 26,
          borderTopRightRadius: 26,
          paddingTop: 20,
          paddingHorizontal: compact ? 16 : 20,
        }}
      >
        <SearchBar site={site} openSearch={() => choose()} qr={() => setPanel('qr')} />
        <Text style={[ui.head, { marginTop: gap - 3, marginBottom: 12 }]}>Quy trình</Text>
        <Journeys site={site} done={journeyDone} open={openJourney} />
        <View style={[ui.between, { marginTop: gap + 2, minHeight: 34, marginBottom: 10 }]}>
          <Text style={ui.head}>{groups[site.primary][0]}</Text>
          {list.length > 8 && (
            <Tap onPress={() => choose(site.primary)} style={[ui.row, { gap: 2, minHeight: 36 }]} hitSlop={5}>
              <Text style={ui.action}>Tất cả</Text>
              <Icon name="chevron-right" color={blue} size={17} />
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
                        color: '#0A6B60',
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
        <Text style={[ui.head, { marginTop: gap + 2, marginBottom: 14 }]}>Tiện ích</Text>
        <Shortcuts items={quick} choose={choose} />
        <Tap onPress={viewMap} style={[styles.banner, { marginTop: gap + 2 }]}>
          <View style={{ flex: 1.15, paddingLeft: 17, gap: 4 }}>
            <View style={[ui.row, { gap: 6 }]}>
              <Text style={[ui.label, { color: '#0d685c', flexShrink: 1 }]}>
                Bản đồ {blocks[code].toLowerCase().replace(code.toLowerCase(), code)}
              </Text>
              <Icon name="arrow" color="#0A6B60" size={17} />
            </View>
            <Text style={[ui.meta, { color: '#366d66' }]}>{building.floors.length} tầng</Text>
          </View>
          <View style={{ flex: 1, height: '100%' }}>
            <MapArt />
          </View>
        </Tap>
      </View>
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  destination: {
    flex: 1,
    minHeight: 50,
    borderWidth: 1,
    borderColor: '#CDEBE5',
    backgroundColor: '#EEF8F6',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 5,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    borderRadius: 18,
    height: 86,
    backgroundColor: '#E2F6F2',
  },
});
