import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, PanResponder, Platform, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import Icon from '../Icon';
import TileLayer from '../map/TileLayer';
import { ui, Tap, Square, blue, ink, muted } from './Kit';
import { venues, blocks } from './catalog';

// Màn mở đầu: bản đồ phố có ghim các địa điểm đã dựng bản đồ trong nhà.
// Cấp quyền vị trí thì bản đồ tự bay tới toà nhà gần nhất.
const R = 6378137;
const merc = ([lat, lng]) => [(R * lng * Math.PI) / 180, R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))];
const GEO = [0, 0, 1, 1, 0, 0]; // "pixel bản vẽ" = mét Mercator, trục y lật
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const pinch = (t) => (t.length === 2 ? Math.hypot(t[1].pageX - t[0].pageX, t[1].pageY - t[0].pageY) : 0);

// Mỗi toà nhà của mỗi địa điểm là một điểm có toạ độ.
export const SPOTS = venues.flatMap((v) => v.buildings.map((code) => ({ v, code, at: v.spots[code] })));

function meters([a, b], [c, d]) {
  const k = Math.PI / 180;
  const h = Math.sin(((c - a) * k) / 2) ** 2 + Math.cos(a * k) * Math.cos(c * k) * Math.sin(((d - b) * k) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}
const km = (m) => (m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(m < 10000 ? 1 : 0).replace('.', ',') + ' km');

// Tâm của cả địa điểm, dùng đặt ghim khi nhìn xa.
const centerOf = (v) => {
  const pts = v.buildings.map((c) => v.spots[c]);
  return [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
};

export default function World({ app }) {
  const { top } = useSafeAreaInsets();
  const [box, setBox] = useState({ width: 390, height: 600 });
  const { width: W, height: H } = box;
  const [me, setMe] = useState(app.me || null);
  const [status, setStatus] = useState(app.me ? 'ok' : 'asking');
  // Khung nhìn: tâm (mét Mercator) và tỉ lệ px trên mét.
  const all = venues.map(centerOf).map(merc);
  // Vừa khung cả các địa điểm: chừa ô tìm ở trên, nút bên phải và nhãn tên bên phải ghim.
  const fitAll = () => {
    const xs = all.map((p) => p[0]),
      ys = all.map((p) => p[1]);
    const dx = Math.max(...xs) - Math.min(...xs) || 1,
      dy = Math.max(...ys) - Math.min(...ys) || 1;
    const S = Math.min((W - 190) / dx, (H - top - 200) / dy);
    const yc = (top + 150 + H - 44) / 2;
    return { cx: (Math.max(...xs) + Math.min(...xs)) / 2 + 57 / S, cy: (Math.max(...ys) + Math.min(...ys)) / 2 + (yc - H / 2) / S, S };
  };
  const [view, setView] = useState(null);
  const v = view || fitAll();
  const latest = useRef(v);
  latest.current = v;

  const near = useMemo(() => {
    if (!me) return null;
    return SPOTS.map((s) => ({ ...s, d: meters(me, s.at) })).sort((a, b) => a.d - b.d)[0];
  }, [me]);
  const list = useMemo(() => {
    const rows = venues.map((x) => {
      const spots = SPOTS.filter((s) => s.v === x).map((s) => ({ ...s, d: me ? meters(me, s.at) : null }));
      const best = me ? spots.sort((a, b) => a.d - b.d)[0] : spots[0];
      return { v: x, code: best.code, d: best.d };
    });
    return me ? rows.sort((a, b) => a.d - b.d) : rows;
  }, [me]);

  const flyTo = (at, span = 900) => {
    const [cx, cy] = merc(at);
    const S = Math.min(W, H) / span;
    setView({ cx, cy: cy - (H * 0.14) / S, S });
  };

  async function locate(prompt = true) {
    try {
      const perm = prompt
        ? await Location.requestForegroundPermissionsAsync()
        : await Location.getForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setStatus('denied');
        return;
      }
      setStatus('finding');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const at = [pos.coords.latitude, pos.coords.longitude];
      setMe(at);
      app.setMe(at);
      setStatus('ok');
      const best = SPOTS.map((s) => ({ ...s, d: meters(at, s.at) })).sort((a, b) => a.d - b.d)[0];
      // Khung vừa cả chỗ mình đứng lẫn toà nhà gần nhất, không phóng sát hơn khoảng 500 m.
      const a = merc(at),
        b = merc(best.at);
      const S = Math.min((W - 120) / Math.abs(a[0] - b[0] || 1), (H - top - 200) / Math.abs(a[1] - b[1] || 1), Math.min(W, H) / 500);
      const yc = (top + 150 + H - 44) / 2;
      setView({ cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2 + (yc - H / 2) / S, S });
    } catch {
      setStatus('denied');
    }
  }
  useEffect(() => {
    if (!app.me) locate(true);
    else if (near) flyTo(near.at, 700);
  }, []);

  const drag = useRef(null);
  const responders = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (e, g) => e.nativeEvent.touches.length > 1 || Math.hypot(g.dx, g.dy) > 5,
        onPanResponderGrant: (e) => {
          drag.current = { ...latest.current, d: pinch(e.nativeEvent.touches) };
        },
        onPanResponderMove: (e, g) => {
          const st = drag.current;
          if (!st) return;
          const d = pinch(e.nativeEvent.touches);
          const S = clamp(st.S * (st.d && d ? d / st.d : 1), 0.00005, 3);
          setView({ cx: st.cx - g.dx / S, cy: st.cy + g.dy / S, S });
        },
      }),
    [],
  );
  const sx = (p) => (p[0] - v.cx) * v.S + W / 2,
    sy = (p) => -(p[1] - v.cy) * v.S + H / 2;
  // Xa thì một ghim cho mỗi địa điểm; gần (thấy từng toà) thì mỗi toà một ghim.
  const close = v.S > 0.25;
  const pins = close
    ? SPOTS.map((s) => ({ key: s.v.key + s.code, v: s.v, code: s.code, p: merc(s.at), label: s.v.buildings.length > 1 ? blocks[s.code] : s.v.title }))
    : venues.map((x) => ({ key: x.key, v: x, code: x.buildings[0], p: merc(centerOf(x)), label: x.title }));
  const enter = (x, code) => app.enter(x, code);
  const mine = me && merc(me);

  return (
    <View style={ui.flex}>
      <View
        style={[ui.flex, { backgroundColor: '#EEF0F3', overflow: 'hidden' }, Platform.OS === 'web' && { touchAction: 'none' }]}
        onLayout={(e) => setBox(e.nativeEvent.layout)}
        {...responders.panHandlers}
      >
        <TileLayer geo={GEO} view={{ S: v.S, tx: W / 2 - v.cx * v.S, ty: H / 2 + v.cy * v.S }} base={Infinity} W={W} H={H} wash={0.55} />
        {mine && (
          <View pointerEvents="none" style={[styles.me, { left: sx(mine) - 11, top: sy(mine) - 11 }]}>
            <View style={styles.meDot} />
          </View>
        )}
        {pins.map((x) => {
          const a = sx(x.p),
            b = sy(x.p);
          if (a < -80 || a > W + 80 || b < -40 || b > H + 40) return null;
          const hot = near && near.v === x.v && (!close || near.code === x.code);
          return (
            <Tap key={x.key} label={x.label} onPress={() => enter(x.v, x.code)} style={[styles.pin, { left: a - 21, top: b - 21 }]}>
              <View style={[styles.pinDot, hot && { backgroundColor: '#0A6B60', transform: [{ scale: 1.12 }] }]}>
                <Icon name={x.v.icon} size={20} color="#fff" />
              </View>
              <View style={styles.pinLabel}>
                <Text style={styles.pinText} numberOfLines={1}>
                  {x.label}
                </Text>
              </View>
            </Tap>
          );
        })}
        <Text style={styles.credit}>© OpenStreetMap</Text>
      </View>

      {/* Ô tìm và nút nổi phía trên */}
      <View style={[styles.topbar, { top: top + 10 }]} pointerEvents="box-none">
        <Tap label="Tìm địa điểm" onPress={() => app.setPanel('sites')} style={[styles.float, ui.flex, ui.row, { paddingHorizontal: 16, gap: 10 }]}>
          <Icon name="search" size={21} color="#325a54" />
          <Text style={[ui.text, { color: muted }]} numberOfLines={1}>
            Tìm sân bay, trường, bệnh viện
          </Text>
        </Tap>
        <Square name="qr" label="Quét mã QR" onPress={() => app.setPanel('qr')} style={[styles.float, { width: 52 }]} color={ink} />
      </View>
      <View style={[styles.side, { top: top + 74 }]} pointerEvents="box-none">
        <Square name="locate" label="Vị trí của tôi" onPress={() => (me ? flyTo(near ? near.at : me, 700) : locate(true))} style={styles.float} color={me ? blue : ink} />
      </View>

      {/* Danh sách địa điểm, gần nhất lên đầu */}
      <View style={styles.sheet}>
        <View style={styles.grip} />
        <View style={[ui.between, { marginBottom: 6 }]}>
          <Text style={ui.head}>{me ? 'Gần bạn' : 'Địa điểm'}</Text>
          {status === 'finding' && <Text style={ui.meta}>Đang tìm vị trí</Text>}
        </View>
        {status === 'denied' && (
          <Tap label="Bật vị trí" onPress={() => locate(true)} style={[ui.row, styles.ask]}>
            <Icon name="locate" size={20} color={blue} />
            <Text style={[ui.text, ui.flex, { color: '#11453e' }]} numberOfLines={1}>
              Bật vị trí để tìm nơi gần bạn
            </Text>
            <Text style={ui.action}>Bật</Text>
          </Tap>
        )}
        {list.map((row, i) => {
          const first = me && i === 0;
          return (
            <Tap key={row.v.key} label={row.v.title} onPress={() => enter(row.v, row.code)} style={[ui.row, styles.row, first && styles.rowHot]}>
              <View style={[styles.icon, first && { backgroundColor: blue }]}>
                <Icon name={row.v.icon} size={22} color={first ? '#fff' : blue} />
              </View>
              <View style={ui.flex}>
                <Text style={ui.label} numberOfLines={1}>
                  {row.v.title}
                </Text>
                <Text style={ui.meta} numberOfLines={1}>
                  {row.v.kind}, {first || row.v.buildings.length === 1 ? blocks[row.code] : row.v.buildings.length + ' nhà ga'}
                </Text>
              </View>
              {row.d != null && <Text style={[ui.label, { color: first ? '#0A6B60' : muted, fontVariant: ['tabular-nums'] }]}>{km(row.d)}</Text>}
              <Icon name="chevron-right" size={19} color={muted} />
            </Tap>
          );
        })}
      </View>
    </View>
  );
}

const shadow = {
  shadowColor: '#183632',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.12,
  shadowRadius: 12,
  elevation: 4,
};
const styles = StyleSheet.create({
  topbar: { position: 'absolute', left: 14, right: 14, flexDirection: 'row', gap: 10 },
  side: { position: 'absolute', right: 14, gap: 10 },
  float: { backgroundColor: '#fff', height: 52, minWidth: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', ...shadow },
  pin: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 6 },
  pinDot: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: blue,
    borderWidth: 3,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  pinLabel: { backgroundColor: 'rgba(255,255,255,.94)', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, maxWidth: 170 },
  pinText: { fontSize: 14, fontWeight: '700', color: ink },
  me: { position: 'absolute', width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(10,132,118,.22)', alignItems: 'center', justifyContent: 'center' },
  meDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#0A6B60', borderWidth: 2, borderColor: '#fff' },
  credit: { position: 'absolute', right: 8, bottom: 6, fontSize: 10, color: '#586a7f', backgroundColor: 'rgba(255,255,255,.7)', paddingHorizontal: 4 },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -22,
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 10,
    gap: 8,
    ...shadow,
  },
  grip: { alignSelf: 'center', width: 38, height: 5, borderRadius: 3, backgroundColor: '#d7e7e5', marginBottom: 6 },
  ask: { gap: 10, minHeight: 50, paddingHorizontal: 14, borderRadius: 14, backgroundColor: '#EEF8F6' },
  row: { gap: 12, minHeight: 62, paddingHorizontal: 10, borderRadius: 16 },
  rowHot: { backgroundColor: '#E2F6F2' },
  icon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#DCF5F0' },
});
