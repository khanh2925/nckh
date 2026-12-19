import React from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  TextInput,
  ScrollView,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from './Icon';
import { groups, locationOf } from './catalog';

import { brand, ink, muted, border, surface, selected, signColor } from './palette';
export { brand, ink, muted, border } from './palette';

export const ui = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { fontSize: 22, lineHeight: 29, fontWeight: '700', letterSpacing: -0.55, color: ink },
  head: { fontSize: 19, lineHeight: 26, fontWeight: '700', letterSpacing: -0.35, color: ink },
  text: { fontSize: 16, lineHeight: 23, color: ink },
  label: { fontSize: 16, lineHeight: 22, color: ink, fontWeight: '600' },
  meta: { fontSize: 14, lineHeight: 20, color: muted },
  action: { fontSize: 15, lineHeight: 21, color: brand, fontWeight: '600' },
  square: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: border },
  field: {
    minHeight: 52,
    borderRadius: 13,
    backgroundColor: surface,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  input: { flex: 1, minWidth: 0, height: 50, fontSize: 16, padding: 0, color: ink },
  button: {
    minHeight: 52,
    paddingHorizontal: 18,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: brand,
    borderRadius: 13,
    flexDirection: 'row',
    gap: 9,
  },
  panel: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 18,
    gap: 14,
  },
  floating: {
    backgroundColor: '#fff',
    shadowColor: ink,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 9,
    elevation: 4,
  },
  content: { paddingHorizontal: 20, paddingBottom: 28 },
});
export function Tap({
  children,
  onPress,
  label = undefined,
  style = undefined,
  disabled = false,
  selected = undefined,
  ...props
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [style, disabled && { opacity: 0.44 }, pressed && { opacity: 0.63 }]}
      {...props}
    >
      {children}
    </Pressable>
  );
}
export function Square({ name, label, onPress, color = ink, style = undefined, filled = false }) {
  return (
    <Tap label={label} onPress={onPress} style={[ui.square, style]}>
      <Icon name={name} size={22} color={color} filled={filled} />
    </Tap>
  );
}
export function Button({
  children,
  onPress,
  icon = undefined,
  secondary = false,
  style = undefined,
  disabled = false,
}) {
  const color = secondary ? brand : '#fff';
  return (
    <Tap
      style={[ui.button, secondary && { backgroundColor: selected }, style]}
      onPress={onPress}
      disabled={disabled}
    >
      {!!icon && <Icon name={icon} color={color} filled={icon === 'navigation'} />}
      <Text style={[ui.label, { color, flexShrink: 1, textAlign: 'center' }]}>{children}</Text>
    </Tap>
  );
}
export function Heading({ children, back, right = null }) {
  return (
    <View style={[ui.row, { minHeight: 64, paddingHorizontal: 12, gap: 6 }]}>
      {back && <Square name="arrow-left" label="Quay lại" onPress={back} />}
      <Text style={[ui.title, ui.flex, !back && { marginLeft: 8 }]}>{children}</Text>
      {right}
    </View>
  );
}
export function Entry({ title, sub = undefined, icon = 'map-pin', onPress, active = false, extra = null }) {
  return (
    <Tap
      onPress={onPress}
      selected={active}
      style={[ui.row, ui.line, { paddingVertical: 13, gap: 13, minHeight: 64 }]}
    >
      <View style={{ width: 32, alignItems: 'center' }}>
        <Icon name={icon} color={signColor(icon)} weight="duotone" size={26} />
      </View>
      <View style={ui.flex}>
        <Text style={ui.label}>{title}</Text>
        {!!sub && <Text style={[ui.meta, { marginTop: 2 }]}>{sub}</Text>}
      </View>
      {extra || (
        <Icon name={active ? 'check' : 'chevron-right'} color={active ? brand : '#8993A0'} size={19} />
      )}
    </Tap>
  );
}
export function PlaceRow({ point, onPress }) {
  return (
    <Entry
      title={point.name}
      sub={locationOf(point) + (point.area ? ', ' + point.area : '')}
      icon={groups[point.cat][1]}
      onPress={onPress}
    />
  );
}
export function Field({ query, setQuery, hint }) {
  return (
    <View style={ui.field}>
      <Icon name="search" color={muted} size={21} />
      <TextInput
        autoFocus
        value={query}
        onChangeText={setQuery}
        placeholder={hint}
        placeholderTextColor={muted}
        accessibilityLabel={hint}
        autoCorrect={false}
        returnKeyType="search"
        style={ui.input}
      />
      {!!query && <Square name="x" label="Xóa tìm kiếm" onPress={() => setQuery('')} />}
    </View>
  );
}
export function Sheet({ title, onClose, children }) {
  const safe = useSafeAreaInsets();
  return (
    <Modal animationType="slide" transparent visible onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView
        style={{ flex: 1, justifyContent: 'flex-end' }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          accessibilityLabel="Đóng bảng"
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(17,30,45,.32)' }]}
          onPress={onClose}
        />
        <View
          style={[
            ui.panel,
            { maxHeight: '88%', paddingTop: 10, gap: 4, paddingBottom: Math.max(20, safe.bottom + 8) },
          ]}
        >
          <View
            style={{ height: 4, width: 38, borderRadius: 4, alignSelf: 'center', backgroundColor: '#D8DDE3' }}
          />
          <View style={[ui.between, { marginTop: 6 }]}>
            <Text style={[ui.title, ui.flex]}>{title}</Text>
            <Square name="x" label="Đóng" onPress={onClose} />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 6 }}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
