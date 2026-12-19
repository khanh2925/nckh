import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  View,
  Text,
  PanResponder,
  Platform,
  StyleSheet,
  useWindowDimensions,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { G, Path } from 'react-native-svg';
import * as Location from 'expo-location';
import Icon from './Icon';
import { venuePhotos } from './scenes';
import { venueColors, surface, selected } from './palette';
import TileLayer from '../map/TileLayer';
import { ui, Tap, Square, brand, ink, muted } from './Kit';
import { venues, blocks, buildingOf } from './catalog';
import { pathPoints } from './Stack3D';

// Màn mở đầu: bản đồ phố có ghim các địa điểm đã dựng bản đồ trong nhà.
// Cấp quyền vị trí thì bản đồ tự bay tới toà nhà gần nhất.
const R = 6378137;
const webGestureStyle = { touchAction: 'none', flexShrink: 1 };
/** @param {number[]} coordinates */
const merc = ([lat, lng]) => [
  (R * lng * Math.PI) / 180,
  R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)),
];
const GEO = [0, 0, 1, 1, 0, 0]; // "pixel bản vẽ" = mét Mercator, trục y lật
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const pinch = (t) => (t.length === 2 ? Math.hypot(t[1].pageX - t[0].pageX, t[1].pageY - t[0].pageY) : 0);

// Mỗi toà nhà của mỗi địa điểm là một điểm có toạ độ.
export const SPOTS = venues.flatMap((v) => v.buildings.map((code) => ({ v, code, at: v.spots[code] })));

// Hình dáng thật của từng toà (đường bao ở tầng mặc định), để nhìn gần thấy toà là một khối màu như bản đồ của VietJet.
// Chọn tầng có đường bao gọn (ít mảnh) mà rộng nhất, vì vài tầng vẽ tường ngoài thành nhiều đoạn.
const area = (ds) => {
  const pts = [];
  ds.forEach((d) => pathPoints(d, pts));
  const xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1]);
  return pts.length ? (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)) : 0;
};
const FOOTPRINTS = SPOTS.map((s) => {
  const b = buildingOf(s.code);
  const best = (b?.floors || [])
    .filter((f) => f.geo)
    .map((f) => ({ f, d: f.shapes.filter((sh) => sh[1] === 2).map((sh) => sh[2]) }))
    .filter((x) => x.d.length > 0 && x.d.length <= 12)
    .sort((x, y) => area(y.d) - area(x.d))[0];
  return best ? { ...s, geo: best.f.geo, d: best.d } : null;
}).filter(Boolean);

/** @param {number[]} from @param {number[]} to */
function meters([a, b], [c, d]) {
  const k = Math.PI / 180;
  const h =
    Math.sin(((c - a) * k) / 2) ** 2 + Math.cos(a * k) * Math.cos(c * k) * Math.sin(((d - b) * k) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}
const km = (m) =>
  m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(m < 10000 ? 1 : 0).replace('.', ',') + ' km';

// Tâm của cả địa điểm, dùng đặt ghim khi nhìn xa.
const centerOf = (v) => {
  const pts = v.buildings.map((c) => v.spots[c]);
  return [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
};

export default function World({ app }) {
  const { top } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const compact = height - top < 705;
  const [box, setBox] = useState({ width: 390, height: 600 });
  const { width: W, height: H } = box;
  const pinOnly = H - top < 340;
  // Text labels need to clear the floating location control.
  const insetTop = top + (pinOnly ? 96 : 156);
  const mapHeight = Math.max(40, H - insetTop - 52);
  const mapCenterY = insetTop + mapHeight / 2;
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
    const S = Math.min((W - (pinOnly ? 100 : 184)) / dx, mapHeight / dy);

    return {
      cx: (Math.max(...xs) + Math.min(...xs)) / 2 + (pinOnly ? 18 : 57) / S,
      cy: (Math.max(...ys) + Math.min(...ys)) / 2 + (mapCenterY - H / 2) / S,
      S,
    };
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
      const S = Math.min(
        (W - 120) / Math.abs(a[0] - b[0] || 1),
        mapHeight / Math.abs(a[1] - b[1] || 1),
        Math.min(W, H) / 500,
      );

      setView({ cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2 + (mapCenterY - H / 2) / S, S });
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
        onMoveShouldSetPanResponderCapture: (e, g) =>
          e.nativeEvent.touches.length > 1 || Math.hypot(g.dx, g.dy) > 5,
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
  // Xa thì một ghim cho mỗi địa điểm. Gần thì toà vẽ thành khối màu; các toà còn đủ chỗ thì mỗi toà một ghim,
  // các toà sát nhau (như khuôn viên trường) thì một ghim cho cả địa điểm và tên toà ghi nhỏ trên khối.
  const close = v.S > 0.25;
  const tags = [];
  const pins = close
    ? venues.flatMap((x) => {
        const bs = x.buildings.map((code) => ({
          key: x.key + code,
          v: x,
          code,
          p: merc(x.spots[code]),
          label: x.buildings.length > 1 ? blocks[code] : x.title,
        }));
        const pts = bs.map((b) => [sx(b.p), sy(b.p)]);
        const crowded = pts.some((p, i) =>
          pts.some((q, j) => j > i && Math.abs(p[0] - q[0]) < 130 && Math.abs(p[1] - q[1]) < 48),
        );
        if (!crowded) return bs;
        const one = { key: x.key, v: x, code: x.buildings[0], p: merc(centerOf(x)), label: x.title };
        const taken = [{ a: sx(one.p) + 50, b: sy(one.p), w: 150 }];
        for (const b of bs) {
          const a = sx(b.p),
            y = sy(b.p),
            w = b.label.length * 7.4 + 20;
          if (taken.some((t) => Math.abs(t.a - a) < (t.w + w) / 2 + 2 && Math.abs(t.b - y) < 26)) continue;
          taken.push({ a, b: y, w });
          tags.push({ ...b, a, y });
        }
        return [one];
      })
    : venues.map((x) => ({ key: x.key, v: x, code: x.buildings[0], p: merc(centerOf(x)), label: x.title }));
  const enter = (x, code) => app.enter(x, code);
  const mine = me && merc(me);

  return (
    <View style={ui.flex}>
      <View
        style={[
          ui.flex,
          { backgroundColor: '#EEF0F3', overflow: 'hidden' },
          Platform.OS === 'web' && webGestureStyle,
        ]}
        onLayout={(e) => setBox(e.nativeEvent.layout)}
        {...responders.panHandlers}
      >
        <TileLayer
          geo={GEO}
          view={{ S: v.S, tx: W / 2 - v.cx * v.S, ty: H / 2 + v.cy * v.S }}
          base={Infinity}
          W={W}
          H={H}
          wash={v.S > 0.1 ? 0.72 : 0.38}
        />
        {v.S > 0.04 && (
          <Svg width={W} height={H} style={StyleSheet.absoluteFill} pointerEvents="none">
            {FOOTPRINTS.map((f) => {
              const [g0, g1, ux, ds, a0, a1] = f.geo;
              const tx = (g0 - a0 * ux - v.cx) * v.S + W / 2,
                ty = -(g1 + a1 * ux * ds - v.cy) * v.S + H / 2;
              return (
                <G key={f.v.key + f.code} transform={`translate(${tx} ${ty}) scale(${ux * v.S} ${ux * ds * v.S})`}>
                  {f.d.map((d, i) => (
                    <Path
                      key={i}
                      d={d}
                      fill={brand}
                      fillOpacity={0.78}
                      stroke="#fff"
                      strokeWidth={1.5}
                      vectorEffect="non-scaling-stroke"
                    />
                  ))}
                </G>
              );
            })}
          </Svg>
        )}
        {tags.map((t) =>
          t.a < 40 || t.a > W - 40 || t.y < 20 || t.y > H - 20 ? null : (
            <Tap
              key={'t' + t.key}
              label={t.label}
              onPress={() => enter(t.v, t.code)}
              style={[styles.tag, { left: t.a - 45, top: t.y - 15 }]}
            >
              <Text style={styles.tagText} numberOfLines={1}>
                {t.label}
              </Text>
            </Tap>
          ),
        )}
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
            <Tap
              key={x.key}
              label={x.label}
              onPress={() => enter(x.v, x.code)}
              style={[styles.pin, { left: a - 20, top: b - 20 }, hot && styles.nearestPin]}
            >
              <View style={[styles.pinDot, { backgroundColor: venueColors[x.v.key] }]}>
                <Icon name={x.v.icon} size={20} filled color="#fff" />
              </View>
              {(!pinOnly || close) && (
                <View style={styles.pinLabel}>
                  <Text style={styles.pinText} numberOfLines={1}>
                    {x.label}
                  </Text>
                </View>
              )}
            </Tap>
          );
        })}
        <Text style={styles.credit}>© OpenStreetMap</Text>
      </View>

      {/* Ô tìm và nút nổi phía trên */}
      <View style={[styles.topbar, { top: top + 10 }]} pointerEvents="box-none">
        <Tap
          label="Tìm địa điểm"
          onPress={() => app.setPanel('sites')}
          style={[styles.float, ui.flex, ui.row, { paddingHorizontal: 16, gap: 10 }]}
        >
          <Icon name="search" size={21} color={muted} />
          <Text style={[ui.text, ui.flex, { color: muted }]} numberOfLines={1}>
            Tìm địa điểm
          </Text>
        </Tap>
        <Square
          name="qr"
          label="Quét mã QR"
          onPress={() => app.setPanel('qr')}
          style={[styles.float, { width: 52 }]}
          color={ink}
        />
      </View>
      <View style={[styles.side, { top: top + 74 }]} pointerEvents="box-none">
        <Square
          name="locate"
          label="Vị trí của tôi"
          onPress={() => (me ? flyTo(near ? near.at : me, 700) : locate(true))}
          style={styles.float}
          color={me ? brand : ink}
        />
      </View>

      {/* Danh sách địa điểm, gần nhất lên đầu */}
      <View style={[styles.sheet, compact && { paddingTop: 11, paddingBottom: 4 }, { maxHeight: '55%' }]}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: compact ? 2 : 5 }}>
          <View style={[ui.between, { marginBottom: 2 }]}>
            <Text style={ui.head}>{me ? 'Gần bạn' : 'Địa điểm'}</Text>
            {status === 'finding' && <Text style={ui.meta}>Đang tìm vị trí</Text>}
          </View>
          {status === 'denied' && (
            <Tap label="Bật vị trí" onPress={() => locate(true)} style={[ui.row, styles.ask]}>
              <Icon name="locate" size={20} color={brand} />
              <Text style={[ui.text, ui.flex, { color: ink }]} numberOfLines={1}>
                Tìm địa điểm gần bạn
              </Text>
              <Text style={ui.action}>Bật</Text>
            </Tap>
          )}
          {list.map((row, i) => {
            const first = me && i === 0;
            return (
              <Tap
                key={row.v.key}
                label={row.v.title}
                onPress={() => enter(row.v, row.code)}
                style={[ui.row, styles.row, compact && { minHeight: 54 }, first && styles.rowHot]}
              >
                <View style={[styles.thumbnail, compact && { width: 52, height: 44 }]}>
                  <Image
                    source={venuePhotos[row.v.key]}
                    resizeMode="cover"
                    accessible={false}
                    style={{ width: '100%', height: '100%' }}
                  />
                </View>
                <View style={ui.flex}>
                  <Text style={[ui.label, { fontSize: 17, fontWeight: '700' }]} numberOfLines={1}>
                    {row.v.title}
                  </Text>
                  <Text style={ui.meta} numberOfLines={1}>
                    {row.v.kind},{' '}
                    {first || row.v.buildings.length === 1
                      ? blocks[row.code]
                      : row.v.buildings.length + ' ' + row.v.unit}
                  </Text>
                </View>
                {row.d != null && (
                  <Text style={[ui.label, { color: first ? brand : muted, fontVariant: ['tabular-nums'] }]}>
                    {km(row.d)}
                  </Text>
                )}
                <Icon name="chevron-right" size={19} color="#8793A0" />
              </Tap>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
}

const shadow = {
  shadowColor: ink,
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.12,
  shadowRadius: 12,
  elevation: 4,
};
const styles = StyleSheet.create({
  topbar: { position: 'absolute', left: 14, right: 14, flexDirection: 'row', gap: 10 },
  side: { position: 'absolute', right: 14, gap: 10 },
  float: {
    backgroundColor: '#fff',
    height: 52,
    minWidth: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  pin: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 40,
    paddingHorizontal: 3,
    backgroundColor: '#fff',
    borderRadius: 20,
    ...shadow,
  },
  nearestPin: { borderColor: brand, borderWidth: 2, height: 44, borderRadius: 22 },
  pinDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinLabel: { paddingRight: 9, maxWidth: 150 },
  tag: { position: 'absolute', width: 90, height: 30, alignItems: 'center', justifyContent: 'center' },
  tagText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fff',
    lineHeight: 22,
    paddingHorizontal: 8,
    borderRadius: 11,
    overflow: 'hidden',
    backgroundColor: '#00463FD9',
  },
  pinText: { fontSize: 14, fontWeight: '700', color: ink },
  me: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(10,132,118,.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  meDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: brand,
    borderWidth: 2,
    borderColor: '#fff',
  },
  credit: {
    position: 'absolute',
    right: 8,
    bottom: 26,
    fontSize: 10,
    color: '#586a7f',
    backgroundColor: 'rgba(255,255,255,.7)',
    paddingHorizontal: 4,
  },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -22,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 8,
    ...shadow,
  },
  ask: {
    gap: 10,
    minHeight: 46,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: surface,
    marginVertical: 5,
  },
  row: { gap: 14, minHeight: 66, paddingHorizontal: 2, borderRadius: 12 },
  rowHot: { backgroundColor: selected, paddingHorizontal: 8 },
  thumbnail: { width: 62, height: 52, borderRadius: 10, overflow: 'hidden', backgroundColor: surface },
});
