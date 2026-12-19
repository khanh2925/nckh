// Các màn phụ của khách: quét mã QR, cài đặt, báo sai đường.
import React, { useRef, useState } from 'react';
import { View, Text, TextInput, ScrollView, Linking, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import Constants from 'expo-constants';
import Icon from './Icon';
import { ui, brand, muted, border, Tap, Button, Heading, Entry } from './Kit';
import { surface, selected } from './palette';
import { points, locationOf } from './catalog';
import { load, save } from './store';

// Tem QR chứa mã mốc: cả đường dẫn có ?at=<mã> hoặc kết thúc bằng /<mã>, hay chỉ riêng mã.
export function pointOfCode(text) {
  const raw = String(text || '').trim();
  const at = raw.match(/[?&]at=([^&#]+)/);
  const code = decodeURIComponent(at ? at[1] : raw.split(/[/?#]/).filter(Boolean).pop() || '').toLowerCase();
  return code ? points.find((p) => p.uid.toLowerCase() === code) : undefined;
}

export function Scanner({ app }) {
  const [permission, ask] = useCameraPermissions();
  const [typing, setTyping] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState(null);
  const busy = useRef(false);
  const read = (text) => {
    const p = pointOfCode(text);
    if (p) return app.arrive(p);
    setError('Mã này không thuộc địa điểm nào');
    setTimeout(() => {
      busy.current = false;
      setError(null);
    }, 2200);
  };
  const blocked = permission && !permission.granted && !permission.canAskAgain;
  return (
    <KeyboardAvoidingView style={ui.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Heading back={app.back}>Quét mã QR</Heading>
      <View style={styles.stage}>
        {permission?.granted && !typing ? (
          <>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={({ data }) => {
                if (busy.current) return;
                busy.current = true;
                read(data);
              }}
            />
            <View style={styles.frame} pointerEvents="none">
              {[styles.tl, styles.tr, styles.bl, styles.br].map((corner, i) => (
                <View key={i} style={[styles.corner, corner]} />
              ))}
            </View>
            <Text style={[styles.hint, !!error && { backgroundColor: '#B3261E' }]}>
              {error || 'Đưa mã QR trên tem vào khung'}
            </Text>
          </>
        ) : typing ? (
          <View style={styles.center}>
            <Text style={[ui.head, { color: '#fff' }]}>Nhập mã in dưới tem</Text>
            <TextInput
              autoFocus
              autoCapitalize="characters"
              autoCorrect={false}
              value={code}
              onChangeText={(t) => {
                setCode(t);
                setError(null);
              }}
              onSubmitEditing={() => read(code)}
              placeholder="Ví dụ: T1-1-204"
              placeholderTextColor={muted}
              style={[ui.field, ui.text, styles.code, !!error && { borderColor: '#B3261E' }]}
            />
            {!!error && <Text style={[ui.meta, { color: '#FFB4AB' }]}>{error}</Text>}
            <Button style={{ alignSelf: 'stretch' }} disabled={!code.trim()} onPress={() => read(code)}>
              Xác nhận
            </Button>
          </View>
        ) : (
          <View style={styles.center}>
            <Icon name="camera" size={44} color="#fff" />
            <Text style={[ui.head, { color: '#fff', textAlign: 'center' }]}>
              {!permission ? 'Đang mở camera' : blocked ? 'Camera đang bị tắt cho ứng dụng' : 'Cần camera để quét mã'}
            </Text>
            {!!permission && (
              <Button style={{ alignSelf: 'stretch' }} onPress={blocked ? () => Linking.openSettings() : ask}>
                {blocked ? 'Mở Cài đặt máy' : 'Cho phép camera'}
              </Button>
            )}
          </View>
        )}
      </View>
      <View style={[ui.row, { padding: 16 }]}>
        <Button
          secondary
          style={ui.flex}
          onPress={() => {
            setError(null);
            busy.current = false;
            setTyping(!typing);
          }}
        >
          {typing ? 'Dùng camera' : 'Nhập mã'}
        </Button>
        <Button secondary style={ui.flex} onPress={() => app.go('pin')}>
          Chọn trên bản đồ
        </Button>
      </View>
    </KeyboardAvoidingView>
  );
}

// Công tắc tự vẽ: Switch gốc của iOS 26 to hơn khung React Native dành cho nó nên bị lệch lên trên hàng.
function Knob({ value }) {
  return (
    <View style={{ width: 50, height: 30, borderRadius: 15, padding: 2, justifyContent: 'center', backgroundColor: value ? brand : '#C9D0D8' }}>
      <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#fff', alignSelf: value ? 'flex-end' : 'flex-start' }} />
    </View>
  );
}

function Toggle({ icon, title, value, onChange }) {
  return (
    <Tap
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: !!value }}
      accessibilityLabel={title}
      style={[ui.row, ui.line, { minHeight: 60, gap: 13, alignItems: 'center' }]}
    >
      <View style={{ width: 32, alignItems: 'center' }}>
        <Icon name={icon} color={brand} weight="duotone" size={26} />
      </View>
      <Text style={[ui.label, ui.flex]}>{title}</Text>
      <Knob value={!!value} />
    </Tap>
  );
}

export function Settings({ app }) {
  const { settings, setSettings, saved } = app;
  const [wiping, setWiping] = useState(false);
  const set = (name) => (value) => setSettings({ ...settings, [name]: value });
  return (
    <>
      <Heading back={app.back}>Cài đặt</Heading>
      <ScrollView contentContainerStyle={ui.content}>
        <Text style={styles.section}>Chỉ đường</Text>
        <Toggle icon="elevator" title="Chỉ dùng thang máy" value={settings.liftOnly} onChange={set('liftOnly')} />
        <Toggle icon="vibrate" title="Rung khi tới chỗ rẽ" value={settings.haptics} onChange={set('haptics')} />
        <Toggle icon="speaker" title="Đọc chỉ dẫn thành tiếng" value={settings.voice} onChange={set('voice')} />
        <Text style={styles.section}>Dữ liệu trên máy</Text>
        {wiping ? (
          <View style={[ui.row, { paddingVertical: 10 }]}>
            <Button secondary style={ui.flex} onPress={() => setWiping(false)}>
              Giữ lại
            </Button>
            <Button
              style={ui.flex}
              onPress={() => {
                app.clearSaved();
                setWiping(false);
              }}
            >
              Xoá {saved.length} điểm
            </Button>
          </View>
        ) : (
          <Entry
            icon="trash"
            title={saved.length ? `Xoá ${saved.length} điểm đã lưu` : 'Chưa có điểm đã lưu'}
            onPress={() => saved.length && setWiping(true)}
          />
        )}
        <Text style={[ui.meta, { marginTop: 22 }]}>IndoorMap {Constants.expoConfig?.version || ''}</Text>
      </ScrollView>
    </>
  );
}

const KINDS = ['Lối đi bị chặn', 'Chỉ sai hướng', 'Sai vị trí địa điểm', 'Thiếu địa điểm', 'Khác'];

export function Report({ app }) {
  const { origin, dest } = app;
  const [kind, setKind] = useState(null);
  const [note, setNote] = useState('');
  const send = async () => {
    const list = await load('reports', []);
    save('reports', [
      { kind, note: note.trim(), from: origin?.uid, to: dest?.uid, at: Date.now() },
      ...list,
    ]);
    app.notify('Đã ghi nhận báo cáo');
    app.back();
  };
  return (
    <KeyboardAvoidingView style={ui.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Heading back={app.back}>Báo sai đường</Heading>
      <ScrollView contentContainerStyle={[ui.content, { gap: 14 }]} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {KINDS.map((k) => (
            <Tap
              key={k}
              selected={k === kind}
              onPress={() => setKind(k)}
              style={[styles.chip, k === kind && { backgroundColor: brand, borderColor: brand }]}
            >
              <Text style={[ui.label, k === kind && { color: '#fff' }]}>{k}</Text>
            </Tap>
          ))}
        </View>
        <TextInput
          multiline
          value={note}
          onChangeText={setNote}
          maxLength={400}
          placeholder="Mô tả thêm chỗ sai"
          placeholderTextColor={muted}
          style={[ui.field, ui.text, styles.note]}
        />
        {!!dest && (
          <View style={[ui.row, styles.attach]}>
            <Icon name="navigation" size={20} color={brand} />
            <Text style={[ui.text, ui.flex]} numberOfLines={1}>
              {origin ? origin.name + ' đến ' : ''}
              {dest.name}, {locationOf(dest)}
            </Text>
          </View>
        )}
        <Button disabled={!kind} onPress={send}>
          Gửi báo cáo
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, backgroundColor: '#10181F', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  center: { alignSelf: 'stretch', alignItems: 'center', gap: 16, padding: 24, backgroundColor: 'transparent' },
  frame: { width: 236, height: 236 },
  corner: { position: 'absolute', width: 42, height: 42, borderColor: '#fff' },
  tl: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 18 },
  tr: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 18 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 18 },
  br: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 18 },
  hint: {
    marginTop: 22,
    paddingHorizontal: 14,
    lineHeight: 34,
    borderRadius: 17,
    overflow: 'hidden',
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
    backgroundColor: '#00000080',
  },
  code: { alignSelf: 'stretch', borderWidth: 1.5, borderColor: 'transparent', backgroundColor: '#fff', letterSpacing: 1 },
  section: { fontSize: 14, lineHeight: 20, fontWeight: '700', color: muted, marginTop: 18, marginBottom: 2 },
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    justifyContent: 'center',
    backgroundColor: surface,
    borderWidth: 1,
    borderColor: border,
  },
  note: { minHeight: 110, paddingVertical: 12, alignItems: 'flex-start', textAlignVertical: 'top' },
  attach: { minHeight: 48, paddingHorizontal: 14, borderRadius: 13, backgroundColor: selected },
});
