import { View, Text, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Switch } from 'heroui-native';
import { useApp } from '../store';
import { TopBar, Group, Row, Segmented, Label } from '../ui';

// Màn m07: cài đặt. Lưu trong máy, không cần tài khoản.
export default function CaiDat({ onBack, inTab }) {
  const ins = useSafeAreaInsets();
  const { settings, setSettings, push, pop, setTab, setYou, say } = useApp();
  const set = (k) => (v) => setSettings({ ...settings, [k]: v });
  const sw = (k) => <Switch isSelected={settings[k]} onSelectedChange={set(k)} />;

  return (
    <View className="absolute inset-0 bg-background">
      <TopBar title="Cài đặt" onBack={onBack || pop} />
      <ScrollView contentContainerClassName="px-4" contentContainerStyle={{ paddingBottom: (inTab ? 49 : 0) + ins.bottom + 24 }}>
        <Label>Khi chỉ đường</Label>
        <Group>
          <Row label="Tránh thang cuốn" right={sw('noEscalator')} />
          <Row label="Tránh cầu thang bộ" right={sw('noStairs')} />
          <Row label="Rung khi tới chỗ rẽ" right={sw('vibrate')} />
          <Row label="Đọc to hướng dẫn" right={sw('voice')} />
        </Group>
        <Label>Bước chân của bạn</Label>
        <Segmented options={['Ngắn', 'Vừa', 'Dài']} value={settings.stride} onChange={set('stride')} />
        <Label>Dùng GPS ngoài nhà ga</Label>
        <Segmented options={['Tự động', 'Luôn bật', 'Tắt']} value={settings.gps} onChange={set('gps')} />
        <Label>Hiển thị</Label>
        <Group>
          <Row label="Chữ to hơn" right={sw('bigText')} />
        </Group>
        <Group className="mt-6">
          <Row icon="map-pin" label="Đổi địa điểm" onPress={() => push('venue')} />
          <Row icon="info" label="Thông tin sân bay" onPress={() => push('info')} />
          <Row icon="locate" label="Xoá vị trí đã lưu" onPress={() => { setYou(null); say('Đã xoá vị trí của bạn'); }} chevron={false} />
        </Group>
        <Text className="text-[13px] text-muted mt-4 px-1">Bản thử giao diện, dữ liệu sân bay Tân Sơn Nhất.</Text>
      </ScrollView>
    </View>
  );
}
