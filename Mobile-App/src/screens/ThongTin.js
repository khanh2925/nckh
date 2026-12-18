import { View, Text, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../store';
import { TopBar, Group, Row, MainButton } from '../ui';
import { BUILDINGS, VENUE_NAME } from '../data/venue';
import { JOURNEYS } from '../store';

const TOTAL = BUILDINGS.reduce((a, b) => a + b.floors.reduce((x, f) => x + f.pois.length, 0), 0);

// Màn m08: thông tin địa điểm.
export default function ThongTin() {
  const ins = useSafeAreaInsets();
  const { pop, push, setCode, setLevel, setSel, mapRef, reset, setTab } = useApp();
  const openB = (b) => {
    setCode(b.code); setLevel(b.defaultLevel); setSel(null); reset(); setTab('map');
    requestAnimationFrame(() => requestAnimationFrame(() => mapRef.current?.open()));
  };
  return (
    <View className="absolute inset-0 bg-background">
      <TopBar title="Thông tin" onBack={pop} />
      <ScrollView contentContainerClassName="px-4 pb-6">
        <Text className="text-2xl font-semibold text-foreground mt-2 mb-4">{VENUE_NAME}</Text>
        <Group>
          {BUILDINGS.map((b) => <Row key={b.code} icon="layers" label={b.name} value={`${b.floors.length} tầng`} onPress={() => openB(b)} />)}
        </Group>
        <Group className="mt-4">
          <Row icon="map-pin" label="Điểm trên bản đồ" value={String(TOTAL)} />
          <Row icon="list-checks" label="Quy trình có sẵn" value={String(JOURNEYS.length)} onPress={() => push('journeyStart')} />
          <Row icon="scan-line" label="Quét tem QR để định vị" onPress={() => push('qr')} />
        </Group>
      </ScrollView>
      <View className="px-4" style={{ paddingBottom: ins.bottom + 12 }}>
        <MainButton onPress={() => openB(BUILDINGS[0])}>Mở bản đồ Ga T1</MainButton>
      </View>
    </View>
  );
}
