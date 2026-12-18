import { useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from 'heroui-native';
import Icon from '../Icon';
import { C } from '../theme';
import { useApp, tick } from '../store';
import { Panel, Segmented, MainButton, float } from '../ui';
import { BUILDINGS, VENUE_NAME } from '../data/venue';

const SEG = { 'T1 Nội địa': 'T1', 'T2 Quốc tế': 'T2', 'T3 Nội địa': 'T3' };

// Màn 28 (m01): chọn địa điểm. Bản đồ phố thu nhỏ, một ghim cho cả sân bay.
export default function ChonDiaDiem() {
  const ins = useSafeAreaInsets();
  const { code, setCode, setLevel, setSel, mapRef, reset, push, say, setTab } = useApp();
  const [pick, setPick] = useState(Object.keys(SEG).find((k) => SEG[k] === code));
  const b = BUILDINGS.find((x) => x.code === SEG[pick]);

  // Lùi bản đồ ra mức thành phố quanh sân bay.
  useEffect(() => {
    const f = BUILDINGS.find((x) => x.code === code).floors[0];
    const xs = f.pois.map((p) => p.x), ys = f.pois.map((p) => p.y);
    const c = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
    requestAnimationFrame(() => mapRef.current?.focus(c, 0.05));
  }, []);

  const open = () => {
    setCode(b.code); setLevel(b.defaultLevel); setSel(null);
    reset(); setTab('map');
    requestAnimationFrame(() => requestAnimationFrame(() => mapRef.current?.open()));
  };

  return (
    <View className="absolute inset-0" pointerEvents="box-none">
      <View className="absolute left-4 right-4 flex-row gap-2" style={{ top: ins.top + 5 }}>
        <Pressable className="flex-1 h-12 rounded-full bg-surface flex-row items-center gap-2 px-4" style={float} onPress={() => push('venueSearch')} accessibilityRole="search">
          <Icon name="search" color={C.muted} />
          <Text className="flex-1 text-[15px] text-muted">Tìm địa điểm</Text>
        </Pressable>
        <Button isIconOnly variant="tertiary" className="bg-surface" style={float} onPress={() => push('qr')} accessibilityLabel="Quét mã QR">
          <Icon name="scan-line" />
        </Button>
      </View>
      <View className="absolute right-4 gap-2" style={{ top: ins.top + 70 }}>
        <Button isIconOnly variant="tertiary" className="bg-surface" style={float} onPress={() => { tick(); say('Bạn đang ở gần Sân bay Tân Sơn Nhất'); }} accessibilityLabel="Vị trí của tôi">
          <Icon name="locate" />
        </Button>
        <Button isIconOnly variant="tertiary" className="bg-surface" style={float} onPress={() => push('settingsPage')} accessibilityLabel="Cài đặt">
          <Icon name="settings" />
        </Button>
      </View>

      <Panel>
        <View className="flex-row items-center gap-2 mb-3">
          <Text className="flex-1 text-xl font-semibold text-foreground" numberOfLines={1}>{VENUE_NAME}</Text>
          <Button isIconOnly size="sm" variant="ghost" onPress={() => push('info')} accessibilityLabel="Thông tin sân bay">
            <Icon name="info" color={C.muted} />
          </Button>
        </View>
        <Segmented options={Object.keys(SEG)} value={pick} onChange={setPick} />
        <View className="h-3" />
        <MainButton onPress={open}>Mở bản đồ {b.name.replace('Ga Nội địa ', 'Ga ').replace('Ga Quốc tế ', 'Ga ')}</MainButton>
      </Panel>
    </View>
  );
}
