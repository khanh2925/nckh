import { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, SearchField, Separator } from 'heroui-native';
import Icon from '../Icon';
import { C } from '../theme';
import { useApp, tick } from '../store';
import { VENUE_NAME } from '../data/venue';

const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').toLowerCase();
// Một địa điểm có bản đồ thật, ba địa điểm mẫu để thấy app dùng được cho nhiều loại nơi.
const PLACES = [
  { name: VENUE_NAME, kind: 'Sân bay', icon: 'plane', real: true },
  { name: 'Trường đại học mẫu', kind: 'Trường học', icon: 'layers' },
  { name: 'Bệnh viện mẫu', kind: 'Bệnh viện', icon: 'plus' },
  { name: 'Trung tâm thương mại mẫu', kind: 'Mua sắm', icon: 'store' },
];

// Màn m03: tìm địa điểm (sân bay, trường, bệnh viện...).
export default function TimDiaDiem() {
  const ins = useSafeAreaInsets();
  const { pop, say } = useApp();
  const [q, setQ] = useState('');
  const list = PLACES.filter((p) => fold(`${p.name} ${p.kind}`).includes(fold(q.trim())));

  return (
    <View className="absolute inset-0 bg-white" style={{ paddingTop: ins.top + 6 }}>
      <View className="flex-row items-center gap-2 px-4 pb-2">
        <Button isIconOnly variant="tertiary" onPress={pop} accessibilityLabel="Quay lại"><Icon name="arrow-left" /></Button>
        <SearchField className="flex-1" value={q} onChange={setQ}>
          <SearchField.Group>
            <SearchField.SearchIcon />
            <SearchField.Input autoFocus placeholder="Tìm sân bay, trường học..." returnKeyType="search" />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>
      </View>
      {list.map((p, i) => (
        <View key={p.name}>
          {i > 0 && <Separator className="ml-14 mr-4" />}
          <Pressable className="h-14 flex-row items-center gap-4 px-4 active:bg-default" onPress={() => { tick(); p.real ? pop() : say(`${p.name}: chưa có bản đồ trong bản thử`); }}>
            <Icon name={p.icon} size={20} color={C.ink2} />
            <Text className="flex-1 text-base text-foreground" numberOfLines={1}>{p.name}</Text>
            <Text className="text-[15px] text-muted">{p.kind}</Text>
          </Pressable>
        </View>
      ))}
      {list.length === 0 && <Text className="px-4 pt-6 text-[15px] text-muted">Không thấy “{q.trim()}”. Thử tên sân bay hoặc tên trường.</Text>}
    </View>
  );
}
