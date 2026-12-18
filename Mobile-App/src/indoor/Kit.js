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
import Icon from '../Icon';
import { groups, locationOf } from './catalog';

export const blue = '#0965e8',
  ink = '#14263a',
  muted = '#586a7f',
  border = '#e1e7ef';
export const tones = [
  ['#e6f0ff', '#1264d9'],
  ['#dcf6ef', '#007a6d'],
  ['#fff0dc', '#af5911'],
  ['#f0eafe', '#6946bd'],
];
export const ui = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { fontSize: 22, lineHeight: 29, fontWeight: '700', letterSpacing: -0.55, color: ink },
  head: { fontSize: 19, lineHeight: 26, fontWeight: '700', letterSpacing: -0.35, color: ink },
  text: { fontSize: 16, lineHeight: 23, color: ink },
  label: { fontSize: 16, lineHeight: 22, color: ink, fontWeight: '600' },
  meta: { fontSize: 14, lineHeight: 20, color: muted },
  action: { fontSize: 15, lineHeight: 21, color: blue, fontWeight: '600' },
  square: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 15 },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: border },
  field: {
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: '#f1f4f8',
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
    backgroundColor: blue,
    borderRadius: 16,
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
    shadowColor: '#27405a',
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
  const color = secondary ? blue : '#fff';
  return (
    <Tap
      style={[ui.button, secondary && { backgroundColor: '#eaf2ff' }, style]}
      onPress={onPress}
      disabled={disabled}
    >
      {!!icon && <Icon name={icon} color={color} />}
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
export function Entry({
  title,
  sub = undefined,
  icon = 'map-pin',
  onPress,
  active = false,
  extra = null,
  tone = 0,
}) {
  return (
    <Tap
      onPress={onPress}
      selected={active}
      style={[ui.row, ui.line, { paddingVertical: 13, gap: 13, minHeight: 64 }]}
    >
      <View style={[ui.square, { backgroundColor: tones[tone][0] }]}>
        <Icon name={icon} color={tones[tone][1]} size={22} />
      </View>
      <View style={ui.flex}>
        <Text style={ui.label}>{title}</Text>
        {!!sub && <Text style={[ui.meta, { marginTop: 2 }]}>{sub}</Text>}
      </View>
      {extra || (
        <Icon name={active ? 'check' : 'chevron-right'} color={active ? blue : '#78889b'} size={19} />
      )}
    </Tap>
  );
}
export function PlaceRow({ point, onPress }) {
  return (
    <Entry
      title={point.name}
      sub={locationOf(point) + (point.area ? ' · ' + point.area : '')}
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
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(15,31,54,.32)' }]}
          onPress={onClose}
        />
        <View
          style={[
            ui.panel,
            { maxHeight: '88%', paddingTop: 10, gap: 4, paddingBottom: Math.max(20, safe.bottom + 8) },
          ]}
        >
          <View
            style={{ height: 4, width: 38, borderRadius: 4, alignSelf: 'center', backgroundColor: '#d7dee7' }}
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
