import { useMemo, useState } from 'react';
import { View, Text, Pressable, FlatList, Keyboard } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, SearchField, Separator } from 'heroui-native';
import * as Haptics from 'expo-haptics';
import Icon from '../Icon';
import { C } from '../theme';
import { BUILDINGS, CATEGORIES, TYPE_ICON, TYPE_NAME, categoryOf, floorName, isGatePlate } from '../data/venue';

// Bỏ dấu tiếng Việt để gõ "nha ve sinh" vẫn ra "Nhà vệ sinh".
const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

// Mọi điểm của sân bay, mỗi tên chỉ một dòng cho mỗi tầng (nhiều nhà vệ sinh trùng tên).
const ALL = (() => {
  const seen = new Set(), out = [];
  for (const b of BUILDINGS) {
    for (const f of [...b.floors].reverse()) {
      for (const p of f.pois) {
        const k = `${b.code}|${f.level}|${p.name}`;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push({ ...p, building: b.code, level: f.level, cat: categoryOf(p), key: fold(`${p.name} ${TYPE_NAME[p.type] || ''}`) });
      }
    }
  }
  return out;
})();

const COUNTS = Object.fromEntries(CATEGORIES.map((c) => [c.key, ALL.filter((p) => p.cat === c.key).length]));
const iconOf = (p) => (isGatePlate(p) ? 'plane' : p.type === 'gate' ? 'store' : TYPE_ICON[p.type] || 'map-pin');
const where = (p) => `${p.building}, ${floorName(p.level).toLowerCase()}`;
const tick = () => Haptics.selectionAsync().catch(() => {});

// Màn 30 (m04): tìm trong ga. Gõ để tìm, hoặc chọn nhóm để xem cả nhóm.
export default function TimTrongGa({ building, onClose, onPick }) {
  const ins = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState(null);
  const group = CATEGORIES.find((c) => c.key === cat);

  const results = useMemo(() => {
    const t = fold(q.trim());
    if (!t && !cat) return null;
    const words = t.split(/\s+/).filter(Boolean);
    // Điểm: tên bắt đầu bằng chữ gõ > tên chứa chữ gõ > chỉ khớp loại điểm.
    const score = (p) => { const n = fold(p.name); return n.startsWith(t) ? 0 : words.every((w) => n.includes(w)) ? 1 : 2; };
    return ALL.filter((p) => (!cat || p.cat === cat) && words.every((w) => p.key.includes(w)))
      .map((p) => ({ ...p, s: t ? score(p) : 0 }))
      // Khớp tốt lên trước, rồi ga đang xem, rồi theo tầng, rồi theo tên.
      .sort((a, b) => a.s - b.s || (a.building === building ? 0 : 1) - (b.building === building ? 0 : 1)
        || a.building.localeCompare(b.building) || a.level - b.level || a.name.localeCompare(b.name, 'vi', { numeric: true }))
      .slice(0, 80);
  }, [q, cat, building]);

  const pick = (p) => { Keyboard.dismiss(); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); onPick(p); };

  const row = ({ item: p }) => (
    <Pressable className="h-14 flex-row items-center gap-3 px-4 active:bg-default" onPress={() => pick(p)}>
      <View className="size-8 rounded-lg items-center justify-center" style={{ backgroundColor: '#3a3a3c' }}>
        <Icon name={iconOf(p)} size={16} color="#fff" stroke={2} />
      </View>
      <Text className="flex-1 text-base text-foreground" numberOfLines={1}>{p.name}</Text>
      <Text className="text-[15px] text-muted">{where(p)}</Text>
    </Pressable>
  );

  return (
    <View className="absolute inset-0 bg-white" style={{ paddingTop: ins.top + 6 }}>
      <View className="flex-row items-center gap-2 px-4 pb-2">
        <Button isIconOnly variant="tertiary" onPress={() => (cat && !q ? setCat(null) : onClose())} accessibilityLabel="Quay lại">
          <Icon name="arrow-left" />
        </Button>
        <SearchField className="flex-1" value={q} onChange={setQ}>
          <SearchField.Group>
            <SearchField.SearchIcon />
            <SearchField.Input
              autoFocus
              placeholder={group ? `Tìm trong ${group.label.toLowerCase()}` : 'Tìm cửa, quầy, nhà vệ sinh...'}
              returnKeyType="search"
              autoCorrect={false}
              onSubmitEditing={() => results?.[0] && pick(results[0])}
            />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>
      </View>

      {group && (
        <View className="flex-row px-4 pb-2">
          <Button size="sm" variant="primary" onPress={() => { tick(); setCat(null); }} accessibilityLabel={`Bỏ lọc ${group.label}`}>
            <Icon name={group.icon} size={16} color="#fff" />
            <Button.Label>{group.label}</Button.Label>
            <Icon name="x" size={14} color="#fff" stroke={2.25} />
          </Button>
        </View>
      )}

      {results === null ? (
        // Chưa gõ gì: các nhóm, đếm trên toàn sân bay.
        <View>
          {CATEGORIES.map((c, i) => (
            <View key={c.key}>
              {i > 0 && <Separator className="ml-14 mr-4" />}
              <Pressable className="h-[60px] flex-row items-center gap-4 px-4 active:bg-default" onPress={() => { tick(); setCat(c.key); }}>
                <Icon name={c.icon} size={22} />
                <Text className="flex-1 text-[17px] text-foreground">{c.label}</Text>
                <Text className="text-[15px] text-muted">{COUNTS[c.key]}</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : results.length === 0 ? (
        <View className="flex-row items-center gap-3 px-4 pt-6">
          <Icon name="search" size={20} color={C.muted} />
          <Text className="flex-1 text-[15px] text-muted">Không thấy “{q.trim()}”. Thử số cửa hoặc tên quầy.</Text>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(p) => `${p.building}-${p.id}`}
          renderItem={row}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ItemSeparatorComponent={() => <Separator className="ml-[60px] mr-4" />}
          contentContainerStyle={{ paddingBottom: ins.bottom + 24 }}
        />
      )}
    </View>
  );
}
