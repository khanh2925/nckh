import { View, Text, Pressable, StyleSheet, Platform } from 'react-native';
import { BlurView } from 'expo-blur';
import Icon from './Icon';
import { C } from './theme';

// Thanh tab 3 mục. Quét mã QR không phải tab: nó ở nút cạnh ô tìm.
export const TABS = [
  { key: 'map', icon: 'map', label: 'Bản đồ' },
  { key: 'journey', icon: 'list-checks', label: 'Quy trình' },
  { key: 'settings', icon: 'settings', label: 'Cài đặt' },
];

export default function TabBar({ value, onChange, bottomInset }) {
  return (
    <View style={[s.bar, { height: 49 + bottomInset, paddingBottom: bottomInset }]}>
      <BlurView intensity={Platform.OS === 'ios' ? 80 : 0} tint="systemChromeMaterialLight" style={StyleSheet.absoluteFill} />
      {TABS.map((t) => {
        const on = t.key === value;
        const color = on ? C.accent : C.muted;
        return (
          <Pressable key={t.key} style={s.item} onPress={() => onChange(t.key)} accessibilityRole="tab" accessibilityState={{ selected: on }}>
            <Icon name={t.icon} size={24} color={color} stroke={on ? 2 : 1.75} />
            <Text style={[s.label, { color, fontWeight: on ? '600' : '500' }]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', paddingTop: 6, paddingHorizontal: 8, backgroundColor: Platform.OS === 'ios' ? 'rgba(255,255,255,0.6)' : C.surface, overflow: 'hidden', boxShadow: '0 -0.5px 0 rgba(0,0,0,0.10)' },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, height: 43 },
  label: { fontSize: 11, letterSpacing: 0.1 },
});
