import { useEffect, useState } from 'react';
import { View, Text, Share } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from 'heroui-native';
import Icon from '../Icon';
import { C } from '../theme';
import { useApp, tick } from '../store';
import { Panel, MainButton, FloatButton, Fact, IconDot } from '../ui';
import { CAT } from '../palette';
import { iconOf } from './BanDoTang';
import { BUILDINGS, floorName, TYPE_NAME, categoryOf } from '../data/venue';

export const hoursText = (h) => (!h ? null : /24\s*hours?/i.test(h) ? 'Mở 24 giờ' : h.replace(/hours?/i, 'giờ'));

// Màn m10: chi tiết một điểm.
export default function ChiTiet() {
  const ins = useSafeAreaInsets();
  const { sel, pop, push, you, mapRef, say } = useApp();
  const [saved, setSaved] = useState(false);
  useEffect(() => { if (sel) requestAnimationFrame(() => mapRef.current?.focus(sel, 4)); }, []);
  if (!sel) return null;
  const b = BUILDINGS.find((x) => x.code === sel.building);
  const note = sel.desc && sel.desc.replace(new RegExp(`^[^.]*${sel.name}[^.]*\\.\\s*`), '');

  return (
    <View className="absolute inset-0" pointerEvents="box-none">
      <View className="absolute left-4 right-4 flex-row justify-between" style={{ top: ins.top + 5 }} pointerEvents="box-none">
        <FloatButton icon="arrow-left" onPress={pop} label="Quay lại" />
        <FloatButton icon="share" onPress={() => { tick(); Share.share({ message: `${sel.name}, ${b.name}, ${floorName(sel.level).toLowerCase()}` }).catch(() => {}); }} label="Chia sẻ" />
      </View>
      <Panel>
        <View className="flex-row items-center gap-3 mb-3.5">
          <IconDot icon={iconOf(sel)} color={C.accent} size={44} />
          <Text className="flex-1 text-[22px] font-bold text-foreground" numberOfLines={1}>{sel.name}</Text>
          <Button isIconOnly size="sm" variant="tertiary" onPress={() => { tick(); setSaved(!saved); say(saved ? 'Đã bỏ lưu' : 'Đã lưu vào điểm hay đến'); }} accessibilityLabel="Lưu">
            <Icon name="bookmark" size={18} color={saved ? C.accent : C.ink} stroke={saved ? 2.25 : 1.75} />
          </Button>
        </View>
        {/* Thông tin chính thành thẻ ngắn, không xếp hàng như bảng. */}
        <View className="flex-row flex-wrap gap-2">
          <Fact icon="layers">{b.code}, {floorName(sel.level).toLowerCase()}</Fact>
          {hoursText(sel.hours) && <Fact icon="clock">{hoursText(sel.hours)}</Fact>}
          <Fact icon="map-pin">{sel.area || TYPE_NAME[sel.type] || 'Địa điểm'}</Fact>
        </View>
        {note ? <Text className="text-[15px] leading-[21px] mt-3.5" style={{ color: C.muted }} numberOfLines={3}>{note}</Text> : null}
        <View className="h-4" />
        <MainButton icon="navigation" onPress={() => push(you ? 'route' : 'locate', you ? {} : { then: 'route' })}>Chỉ đường tới đây</MainButton>
      </Panel>
    </View>
  );
}
