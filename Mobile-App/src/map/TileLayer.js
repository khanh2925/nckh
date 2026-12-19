import { memo, useMemo } from 'react';
import { Image, StyleSheet, View } from 'react-native';

// Nền đường phố OpenStreetMap, giống web Viewer (Front-End/src/viewer/components/FloorMap.tsx).
// OSM yêu cầu ứng dụng gửi User-Agent riêng; không gửi thông tin cá nhân.
const URL = (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
const HEADERS = { 'User-Agent': 'IndoorMapVer2-prototype/0.1 (research prototype)' };
const WORLD = 2 * Math.PI * 6378137;
const HALF = WORLD / 2;
const MAX_Z = 19;
const MAX_TILES = 64;

// Xếp các ô bản đồ OSM đang nằm trong màn hình, đặt theo toạ độ pixel bản vẽ của tầng.
// view: { S, tx, ty } là phép biến đổi pixel bản vẽ -> màn hình đang dùng cho mặt bằng.
// Nền mờ dần khi phóng vào trong ga: z = độ phóng so với khung vừa ga (base).
// z <= 1.2: thấy rõ phố; z >= 3: nền gần như xám trơn, thôi tải ô.
const fade = (z) => Math.min(1, Math.max(0, (z - 1.2) / 1.8));

function TileLayer({ geo, view, base, W, H, wash = 0.28 }) {
  const f = fade(view.S / base);
  const tiles = useMemo(() => {
    if (f >= 0.97) return [];
    const [sx, sy, ux, ds, a0, a1] = geo;
    // Mercator -> màn hình (trục không xoay)
    const kx = view.S / ux, ky = view.S / (ux * ds);
    const toSx = (mx) => (a0 + (mx - sx) / ux) * view.S + view.tx;
    const toSy = (my) => (a1 - (my - sy) / (ux * ds)) * view.S + view.ty;
    const fromSx = (X) => ((X - view.tx) / view.S - a0) * ux + sx;
    const fromSy = (Y) => sy - ((Y - view.ty) / view.S - a1) * ux * ds;

    // Mức zoom để mỗi ô hiện khoảng 256 px trên màn hình.
    const z = Math.max(3, Math.min(MAX_Z, Math.round(Math.log2((kx * WORLD) / 256))));
    const n = 2 ** z, span = WORLD / n;
    const pad = 0.5 * Math.max(W, H); // phủ dư ra ngoài để kéo nhẹ không lộ nền trống
    const x0 = Math.floor((fromSx(-pad) + HALF) / span), x1 = Math.floor((fromSx(W + pad) + HALF) / span);
    const y0 = Math.floor((HALF - fromSy(-pad)) / span), y1 = Math.floor((HALF - fromSy(H + pad)) / span);
    const out = [];
    for (let ty = Math.max(0, y0); ty <= Math.min(n - 1, y1); ty++) {
      for (let tx = Math.max(0, x0); tx <= Math.min(n - 1, x1); tx++) {
        const left = toSx(tx * span - HALF), right = toSx((tx + 1) * span - HALF);
        const top = toSy(HALF - ty * span), bottom = toSy(HALF - (ty + 1) * span);
        out.push({ key: `${z}/${tx}/${ty}`, uri: URL(z, tx, ty), left, top, w: right - left, h: bottom - top });
      }
    }
    // Quá nhiều ô (thu nhỏ rất xa): bỏ bớt ô ở xa tâm.
    if (out.length > MAX_TILES) {
      const c = (o) => (o.left + o.w / 2 - W / 2) ** 2 + (o.top + o.h / 2 - H / 2) ** 2;
      out.sort((a, b) => c(a) - c(b)).length = MAX_TILES;
    }
    return out;
  }, [geo, view, W, H, f >= 0.97]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {tiles.map((t) => (
        <Image
          key={t.key}
          source={{ uri: t.uri, headers: HEADERS }}
          fadeDuration={150}
          style={{ position: 'absolute', left: t.left, top: t.top, width: t.w + 0.5, height: t.h + 0.5 }}
        />
      ))}
      {/* Làm dịu màu nền phố để mặt bằng nổi lên (giống .wf-tiles-base trên web). */}
      <View style={[StyleSheet.absoluteFill, s.wash, { opacity: wash + (1 - wash) * f }]} />
    </View>
  );
}

const s = StyleSheet.create({
  wash: { backgroundColor: '#F2F2F4', left: -2000, right: -2000, top: -2000, bottom: -2000 },
});

export default memo(TileLayer);
