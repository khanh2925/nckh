import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Animated } from 'react-native';
import * as Haptics from 'expo-haptics';
import { BUILDINGS } from './data/venue';
import { planRoute, floorOf } from './route';

// Trạng thái dùng chung của app thử giao diện (mock, không gọi backend).
const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);
export const tick = () => Haptics.selectionAsync().catch(() => {});
export const thud = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

// Các màn phủ lên bản đồ (bản đồ vẫn chạy bên dưới, ẩn thanh công cụ của màn bản đồ).
export const ON_MAP = new Set(['venue', 'locate', 'detail', 'route', 'go', 'pick', 'swap']);

const poiBy = (building, test) => {
  for (const f of BUILDINGS.find((b) => b.code === building).floors) {
    const p = f.pois.find(test);
    if (p) return { ...p, building, level: f.level };
  }
  return null;
};

// Hai quy trình có sẵn của sân bay, nơi làm là điểm thật trong dữ liệu.
export const JOURNEYS = [
  {
    id: 'domestic', name: 'Đi chuyến bay nội địa',
    questions: [
      { key: 'online', text: 'Bạn đã check-in trực tuyến chưa?', options: ['Rồi', 'Chưa'] },
      { key: 'bag', text: 'Bạn có hành lý ký gửi không?', options: ['Có', 'Không'] },
    ],
    steps: (a) => [
      ...(a.online === 'Rồi' && a.bag === 'Không' ? [] : [{ key: 'checkin', name: a.online === 'Rồi' ? 'Ký gửi hành lý' : 'Làm thủ tục, ký gửi hành lý', mins: 15, type: 'checkin', note: 'Mang CCCD hoặc hộ chiếu. Hành lý ký gửi tối đa theo hạng vé của bạn.' }]),
      { key: 'security', name: 'Kiểm tra an ninh', mins: 10, type: 'security', note: 'Chuẩn bị CCCD và thẻ lên máy bay. Bỏ chất lỏng trên 100 ml; laptop, điện thoại để ra khay riêng.' },
      { key: 'gate', name: 'Ra cửa máy bay', mins: 5, type: 'gate', note: 'Có mặt ở cửa trước giờ lên tàu 30 phút. Cửa có thể đổi, xem lại trên màn hình thông tin.' },
    ],
  },
  {
    id: 'arrival', name: 'Đến nơi, lấy hành lý',
    questions: [],
    steps: () => [
      { key: 'baggage', name: 'Lấy hành lý ở băng chuyền', mins: 15, type: 'baggage', note: 'Số băng chuyền hiện trên màn hình theo chuyến bay của bạn.' },
      { key: 'exit', name: 'Ra sảnh đón, bắt xe', mins: 5, type: 'information', note: 'Taxi và xe công nghệ đón ở làn riêng ngoài sảnh đến.' },
    ],
  },
];

export function AppProvider({ children }) {
  // Bản đồ
  const [code, setCode] = useState('T1');
  const [level, setLevel] = useState(1);
  const [sel, setSel] = useState(null);
  const [filter, setFilter] = useState(null);
  const [you, setYou] = useState(null); // { building, level, x, y, how, name }
  const [route, setRoute] = useState(null); // { from, to, plan, liftOnly }
  const [stepAt, setStepAt] = useState(0); // bước đang đi (màn Đang đi)
  const mapRef = useRef(null);

  // Điều hướng: tab + chồng màn phủ lên trên.
  const [tab, setTab] = useState('map');
  const [stack, setStack] = useState([{ name: 'venue' }]);
  const push = useCallback((name, params = {}) => { tick(); setStack((s) => [...s, { name, params }]); }, []);
  const pop = useCallback(() => setStack((s) => s.slice(0, -1)), []);
  const replace = useCallback((name, params = {}) => setStack((s) => [...s.slice(0, -1), { name, params }]), []);
  const popTo = useCallback((name) => setStack((s) => { const i = s.map((x) => x.name).lastIndexOf(name); return i < 0 ? [] : s.slice(0, i + 1); }), []);
  const reset = useCallback(() => setStack([]), []);

  // Quy trình
  const [journey, setJourney] = useState({ id: 'domestic', answers: { online: 'Chưa', bag: 'Có' }, started: false, done: [], places: {} });

  // Cài đặt
  const [settings, setSettings] = useState({ noEscalator: true, noStairs: true, vibrate: true, voice: false, bigText: false, stride: 'Vừa', gps: 'Tự động' });

  // Báo nhanh
  const [toast, setToast] = useState('');
  const fade = useRef(new Animated.Value(0)).current;
  const timer = useRef(null);
  const say = useCallback((t) => {
    setToast(t);
    clearTimeout(timer.current);
    Animated.timing(fade, { toValue: 1, duration: 120, useNativeDriver: true }).start();
    timer.current = setTimeout(() => Animated.timing(fade, { toValue: 0, duration: 220, useNativeDriver: true }).start(), 1800);
  }, [fade]);

  // Chuyển bản đồ tới một điểm (đổi ga, tầng nếu cần) và chọn sẵn.
  const showPlace = useCallback((p, { select = true, zoom = 3 } = {}) => {
    const f = floorOf(p.building, p.level);
    const poi = f?.pois.find((x) => x.id === p.id) || p;
    setCode(p.building); setLevel(p.level); setFilter(null);
    if (select) setSel({ ...poi, building: p.building, level: p.level });
    requestAnimationFrame(() => requestAnimationFrame(() => mapRef.current?.focus(poi, zoom)));
  }, []);

  // Lập tuyến từ vị trí của bạn tới điểm p.
  const startRoute = useCallback((to, liftOnly = false) => {
    if (!you) return null;
    const target = { ...to, building: to.building || code, level: to.level ?? level };
    const plan = planRoute(you, target, { liftOnly });
    if (!plan) return null;
    const r = { from: you, to: target, plan, liftOnly };
    setRoute(r); setStepAt(0);
    return r;
  }, [you, code, level]);

  // Nơi làm của một bước quy trình: nơi người dùng đã đổi, hoặc nơi gần nhất cùng loại ở ga đang xem.
  const placeFor = useCallback((step) => {
    if (journey.places[step.key]) return journey.places[step.key];
    const b = code === 'T2' && journey.id === 'domestic' ? 'T1' : code;
    if (step.type === 'gate') return poiBy(b, (p) => p.type === 'gate' && /^Cửa 0?8$/.test(p.name)) || poiBy(b, (p) => p.type === 'gate' && /^Cửa \d/.test(p.name));
    return poiBy(b, (p) => p.type === step.type) || poiBy('T1', (p) => p.type === step.type);
  }, [journey, code]);

  const value = useMemo(() => ({
    code, setCode, level, setLevel, sel, setSel, filter, setFilter, you, setYou, route, setRoute, stepAt, setStepAt, mapRef,
    tab, setTab, stack, push, pop, replace, popTo, reset,
    journey, setJourney, settings, setSettings, toast, fade, say, showPlace, startRoute, placeFor,
  }), [code, level, sel, filter, you, route, stepAt, tab, stack, journey, settings, toast, push, pop, replace, popTo, reset, say, showPlace, startRoute, placeFor, fade]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
