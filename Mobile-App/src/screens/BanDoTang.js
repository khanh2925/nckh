import { useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, Modal } from 'react-native';
import { Button, CloseButton, ListGroup, Separator } from 'heroui-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '../Icon';
import FloorMap from '../map/FloorMap';
import Sheet from '../Sheet';
import { C } from '../theme';
import { P, CAT } from '../palette';
import { float } from '../ui';
import { useApp, tick, thud, JOURNEYS, ON_MAP } from '../store';
import { BUILDINGS, VENUE_NAME, chipsFor, floorLabel, floorName, TYPE_ICON, isGatePlate, categoryOf } from '../data/venue';

export const iconOf = (p) => (isGatePlate(p) ? 'plane' : p.type === 'gate' ? 'store' : TYPE_ICON[p.type] || 'map-pin');

// Màn 29 (m02): bản đồ tầng. Luôn nằm dưới cùng; các màn phủ lên bản đồ thì ẩn thanh công cụ ở đây.
export default function BanDoTang({ tabBarHeight }) {
  const ins = useSafeAreaInsets();
  const app = useApp();
  const { code, setCode, level, setLevel, sel, setSel, filter, setFilter, you, route, stepAt, mapRef, stack, push, journey } = app;
  const sheet = useRef(null);
  const top = stack[stack.length - 1];
  const bare = !!top && ON_MAP.has(top.name);
  const hide = bare;
  const overview = top?.name === 'venue';
  const b = BUILDINGS.find((x) => x.code === code);
  const floor = b.floors.find((f) => f.level === level) || b.floors[0];
  const chips = useMemo(() => chipsFor(floor), [floor]);
  const [picker, setPicker] = useState(false);

  const barTop = ins.top + 5;
  const chipsTop = barTop + 48 + 8;
  const sideTop = chipsTop + 44 + 16;
  const collapsedH = sel ? 178 : 150;

  const goFloor = (lv) => { tick(); setLevel(lv); setFilter(null); setSel(null); sheet.current?.collapse(); };
  const goBuilding = (c) => {
    tick();
    const nb = BUILDINGS.find((x) => x.code === c);
    setCode(c); setLevel(nb.defaultLevel); setFilter(null); setSel(null); setPicker(false);
    sheet.current?.collapse();
  };
  const toggleChip = (k) => { tick(); setSel(null); setFilter(filter === k ? null : k); };
  const select = (p) => {
    // Màn phủ: chỉ màn Chi tiết cho chạm sang điểm khác; chạm chỗ trống không bỏ chọn.
    if (bare) { if (top.name === 'detail' && p) { thud(); setSel({ ...p, building: code, level: floor.level }); } return; }
    if (p) thud();
    setSel(p ? { ...p, building: code, level: floor.level } : null);
    sheet.current?.collapse();
  };
  const locate = () => {
    if (!you) return push('locate');
    tick();
    if (code !== you.building || level !== you.level) { setCode(you.building); setLevel(you.level); setFilter(null); }
    setSel(null);
    requestAnimationFrame(() => mapRef.current?.focus(you, 3));
  };
  const goRoute = () => (you ? push('route') : push('locate', { then: 'route' }));
  const youHere = you && code === you.building && level === you.level ? you : null;

  // Tuyến đang lập: chỉ vẽ chặng nằm ở tầng đang xem.
  const showRoute = bare && (top.name === 'route' || top.name === 'go') && route;
  const leg = showRoute && route.plan.legs.find((l) => l.floor.building === code && l.floor.level === level);
  // Màn Đang đi: chấm "bạn" chạy theo bước hiện tại.
  const cur = top?.name === 'go' && route ? route.plan.steps[Math.min(stepAt, route.plan.steps.length - 1)] : null;
  const dot = cur ? (cur.level === level ? cur.at : null) : youHere;

  const mapTop = bare ? (top.name === 'route' ? ins.top + 130 : ins.top + 80) : sideTop - 16;
  const mapBottom = bare ? (top.name === 'detail' ? 360 : 300) : tabBarHeight + collapsedH;


  const jr = JOURNEYS.find((j) => j.id === journey.id);
  const openJourney = () => (journey.started ? app.setTab('journey') : push('journeyStart'));
  const header = sel ? (
    <View className="gap-3.5 pb-4">
      <View className="flex-row items-center gap-3">
        <View className="size-10 rounded-full items-center justify-center" style={{ backgroundColor: CAT[categoryOf(sel)].color }}>
          <Icon name={iconOf(sel)} size={19} color="#fff" stroke={2} />
        </View>
        <Text className="flex-1 text-xl font-semibold text-foreground" numberOfLines={1}>{sel.name}</Text>
        <CloseButton onPress={() => setSel(null)} accessibilityLabel="Đóng" />
      </View>
      <View className="flex-row items-center gap-2 -mt-1">
        <Icon name="layers" size={16} color={C.muted} />
        <Text className="flex-1 text-[15px] text-muted" numberOfLines={1}>{b.name}, {floorName(floor.level).toLowerCase()}{sel.area ? `, ${sel.area.toLowerCase()}` : ''}</Text>
      </View>
      <View className="flex-row gap-2.5">
        <Button className="flex-1" size="lg" onPress={goRoute}>
          <Icon name="navigation" size={18} color="#fff" stroke={2} />
          <Button.Label>Chỉ đường tới đây</Button.Label>
        </Button>
        <Button size="lg" variant="tertiary" onPress={() => push('detail')}>Chi tiết</Button>
      </View>
    </View>
  ) : (
    <View className="gap-3.5 pb-4">
      <Pressable className="flex-row items-center gap-1.5 self-start" onPress={() => { tick(); setPicker(true); }} accessibilityLabel={`${b.name}, ${floorName(floor.level)}. Đổi nhà ga`}>
        <Text className="text-xl font-semibold text-foreground">{b.name}</Text>
        <Icon name="chevron-down" size={18} color={C.muted} stroke={2} />
      </Pressable>
      <ListGroup variant="secondary">
        <ListGroup.Item className="py-2.5 pr-2.5" onPress={openJourney}>
          <ListGroup.ItemPrefix>
            <View className="size-9 rounded-xl items-center justify-center" style={{ backgroundColor: '#E4ECFD' }}><Icon name="list-checks" color={C.accent} stroke={2} /></View>
          </ListGroup.ItemPrefix>
          <ListGroup.ItemContent><ListGroup.ItemTitle numberOfLines={1}>{jr.name}</ListGroup.ItemTitle></ListGroup.ItemContent>
          <Button size="sm" onPress={openJourney}>{journey.started ? 'Tiếp tục' : 'Bắt đầu'}</Button>
        </ListGroup.Item>
      </ListGroup>
    </View>
  );

  const targetHere = showRoute && route.to.building === code && route.to.level === level ? route.to : null;

  return (
    <View className="flex-1" style={{ backgroundColor: P().bg }}>
      <FloorMap
        ref={mapRef}
        floor={floor}
        top={mapTop}
        bottom={mapBottom}
        filter={hide ? null : filter}
        selected={top?.name === 'pick' ? null : targetHere || (sel && sel.building === code && sel.level === level ? sel : null)}
        onSelect={select}
        onBuilding={hide ? undefined : goBuilding}
        you={dot}
        route={leg?.pts}
        overview={overview}
        venueLabel="Tân Sơn Nhất"
      />

      {!hide && (
        <>
          <View className="absolute left-4 right-4 flex-row gap-2" style={{ top: barTop }} pointerEvents="box-none">
            <Button isIconOnly variant="tertiary" className="bg-surface" style={float} onPress={() => push('venue')} accessibilityLabel="Chọn địa điểm khác">
              <Icon name="arrow-left" />
            </Button>
            <Pressable className="flex-1 h-12 rounded-full bg-surface flex-row items-center gap-2 px-4" style={float} onPress={() => push('search')} accessibilityRole="search">
              <Icon name="search" color={C.muted} />
              <Text className="flex-1 text-[15px] text-muted" numberOfLines={1}>Tìm trong {VENUE_NAME}</Text>
            </Pressable>
            <Button isIconOnly variant="tertiary" className="bg-surface" style={float} onPress={() => push('qr')} accessibilityLabel="Quét mã QR định vị">
              <Icon name="scan-line" />
            </Button>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="absolute left-0 right-0 grow-0" style={{ top: chipsTop }} contentContainerClassName="px-4 pb-2 gap-2">
            {chips.map((c) => {
              const on = filter === c.key;
              return (
                <Button key={c.key} size="sm" variant={on ? 'primary' : 'tertiary'} className={on ? '' : 'bg-surface'} style={float} onPress={() => toggleChip(c.key)}>
                  <Icon name={c.icon} size={17} color={on ? '#fff' : CAT[c.key].color} stroke={2} />
                  <Button.Label>{c.label}</Button.Label>
                  <Text className={on ? 'text-[15px] text-white/80' : 'text-[15px] text-muted'}>{c.n}</Text>
                </Button>
              );
            })}
          </ScrollView>
        </>
      )}

      {(!bare || top.name === 'route') && !overview && (
        <View className="absolute right-4 gap-2 items-end" style={{ top: bare ? (top.name === 'route' ? ins.top + 150 : ins.top + 70) : sideTop }} pointerEvents="box-none">
          <View className="rounded-3xl bg-surface p-1 gap-1" style={float}>
            {b.floors.map((f) => {
              const on = f.level === floor.level;
              return (
                <Button key={f.id} isIconOnly size="sm" variant={on ? 'primary' : 'ghost'} feedbackVariant="scale" onPress={() => (hide ? (tick(), setLevel(f.level)) : goFloor(f.level))} accessibilityLabel={floorName(f.level)}>
                  <Button.Label className={on ? 'font-semibold' : 'font-semibold text-foreground'}>{floorLabel(f.level)}</Button.Label>
                </Button>
              );
            })}
          </View>
          {!hide && (
            <Button isIconOnly variant="tertiary" className="bg-surface" style={float} onPress={locate} accessibilityLabel="Bạn đang ở đâu?">
              <Icon name="locate" color={youHere ? C.accent : C.ink} />
            </Button>
          )}
        </View>
      )}

      {!hide && (
        <Sheet ref={sheet} bottom={tabBarHeight} header={header} onSnap={tick}>
          <Text className="text-[15px] font-semibold text-muted mt-1 mb-2.5">Ở {floorName(floor.level).toLowerCase()}</Text>
          {/* Lưới ô nhóm điểm: icon tròn màu theo nhóm, số điểm thật ở tầng này. */}
          <View className="flex-row flex-wrap gap-2.5">
            {chips.map((c) => (
              <Pressable
                key={c.key}
                className="rounded-2xl bg-surface-secondary px-3 py-3 gap-2.5 active:opacity-70"
                style={{ width: '31.5%' }}
                onPress={() => { toggleChip(c.key); sheet.current?.collapse(); }}
                accessibilityLabel={`${c.label}, ${c.n} điểm`}
              >
                <View className="flex-row items-center justify-between">
                  <View className="size-9 rounded-full items-center justify-center" style={{ backgroundColor: CAT[c.key].color }}>
                    <Icon name={c.icon} size={18} color="#fff" stroke={2} />
                  </View>
                  <Text className="text-[17px] font-semibold text-foreground">{c.n}</Text>
                </View>
                <Text className="text-[14px] font-medium text-foreground" numberOfLines={1}>{c.key === 'transport' ? 'Thang' : c.label}</Text>
              </Pressable>
            ))}
          </View>
        </Sheet>
      )}

      <Modal visible={picker} transparent animationType="fade" onRequestClose={() => setPicker(false)}>
        <Pressable className="flex-1 bg-black/25" onPress={() => setPicker(false)} />
        <View className="bg-background rounded-t-3xl px-4 pt-2 gap-3" style={{ paddingBottom: ins.bottom + 16 }}>
          <View className="self-center w-9 h-[5px] rounded-full bg-[#d1d1d6]" />
          <Text className="text-xl font-semibold text-foreground">Chọn nhà ga</Text>
          <ListGroup>
            {BUILDINGS.map((x, i) => (
              <View key={x.code}>
                {i > 0 && <Separator className="ml-4" />}
                <ListGroup.Item onPress={() => goBuilding(x.code)}>
                  <ListGroup.ItemContent><ListGroup.ItemTitle>{x.name}</ListGroup.ItemTitle></ListGroup.ItemContent>
                  {x.code === code && <Icon name="check" color={C.accent} stroke={2.25} />}
                </ListGroup.Item>
              </View>
            ))}
          </ListGroup>
        </View>
      </Modal>
    </View>
  );
}
