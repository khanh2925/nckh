import { View, Text, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Icon from '../Icon';
import { C } from '../theme';
import { useApp, tick } from '../store';
import { Panel, MainButton, FloatButton, float } from '../ui';
import { BUILDINGS, floorName } from '../data/venue';

// Màn m14: kéo bản đồ cho ghim giữa màn trùng chỗ bạn đứng.
export default function ChonTrenBanDo({ params = {} }) {
  const ins = useSafeAreaInsets();
  const { height: H } = useWindowDimensions();
  const { code, level, setLevel, mapRef, setYou, pop, replace, say } = useApp();
  const b = BUILDINGS.find((x) => x.code === code);
  // Trùng với FloorMap.center(): top + (H - top - bottom) * 0.42 (top, bottom của màn này trong BanDoTang).
  const top = ins.top + 80, bottom = 300;
  const pinY = top + (H - top - bottom) * 0.42;

  const nextFloor = () => {
    tick();
    const i = b.floors.findIndex((f) => f.level === level);
    setLevel(b.floors[(i + 1) % b.floors.length].level);
  };
  const place = () => {
    const c = mapRef.current?.center();
    if (!c) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setYou({ building: code, level, x: c.x, y: c.y, how: 'map' });
    say('Đã đặt vị trí, sai số khoảng 10 m');
    if (params.then) return replace(params.then);
    pop();
  };

  return (
    <View className="absolute inset-0" pointerEvents="box-none">
      <View className="absolute left-4 right-4 flex-row items-center gap-2" style={{ top: ins.top + 5 }} pointerEvents="box-none">
        <FloatButton icon="arrow-left" onPress={pop} label="Quay lại" />
        <View className="flex-1 h-12 rounded-full bg-surface items-center justify-center px-4" style={float}>
          <Text className="text-[15px] font-medium text-foreground" numberOfLines={1}>Kéo bản đồ tới chỗ bạn đứng</Text>
        </View>
      </View>

      {/* Ghim cố định giữa vùng bản đồ; mũi ghim chạm đúng điểm sẽ lưu. */}
      <View pointerEvents="none" className="absolute left-0 right-0 items-center" style={{ top: pinY - 46 }}>
        <View className="size-10 rounded-full bg-accent items-center justify-center border-[3px] border-white" style={{ boxShadow: '0 2px 6px rgba(0,0,0,0.25)' }}>
          <View className="size-2.5 rounded-full bg-white" />
        </View>
        <View className="w-[3px] h-3 bg-accent rounded-full -mt-0.5" />
        <View className="w-3 h-1.5 rounded-full bg-black/20 mt-0.5" />
      </View>

      <Panel>
        <View className="flex-row items-center gap-2 mb-3 h-11">
          <Icon name="layers" size={18} color={C.muted} />
          <Text className="flex-1 text-base text-foreground" numberOfLines={1}>{b.name}, {floorName(level).toLowerCase()}</Text>
          <Text className="text-[15px] font-semibold text-accent" onPress={nextFloor} suppressHighlighting>Đổi tầng</Text>
        </View>
        <MainButton onPress={place}>Đặt vị trí ở đây</MainButton>
      </Panel>
    </View>
  );
}
