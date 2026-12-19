// Dữ liệu mock cho app thử giao diện: mặt bằng và dữ liệu địa điểm mẫu của Tân Sơn Nhất,
// đọc từ file sinh sẵn (scripts/build-map-data.py). Chưa gọi backend.
import airport from '../data/plans';
import campus from '../data/campus';
import iuh, { IUH_BUILDINGS } from '../data/iuh';
// Nhà E cũ trong campus.js đã thay bằng 12 toà IUH (scripts/build-iuh-data.py).
const PLANS = [...airport, ...campus.filter((f) => f.building !== 'E'), ...iuh];

export const VENUE_NAME = 'Sân bay Quốc tế Tân Sơn Nhất';
export const JOURNEY = 'Đi chuyến bay nội địa';

const BUILDING_NAMES = {
  T1: 'Ga Nội địa T1',
  T2: 'Ga Quốc tế T2',
  T3: 'Ga Nội địa T3',
  A: 'Khu A',
  ...Object.fromEntries(IUH_BUILDINGS.map((b) => [b.code, b.name])),
};
const DEFAULT_LEVEL = { T1: 1, T2: 2, T3: 3, A: 1 };

export const floorLabel = (level) => (level === 0 ? 'T' : String(level));
export const floorName = (level) => (level === 0 ? 'Tầng trệt' : `Tầng ${level}`);

// Tầng cao ở trên cùng của nút chọn tầng.
export const BUILDINGS = Object.keys(BUILDING_NAMES).map((code) => ({
  code,
  name: BUILDING_NAMES[code],
  defaultLevel: DEFAULT_LEVEL[code] ?? 1,
  floors: PLANS.filter((f) => f.building === code).sort((a, b) => b.level - a.level),
}));

const isGatePlate = (p) => p.type === 'gate' && /^Cửa \d/.test(p.name);
export const gateNumber = (p) => p.name.replace(/^Cửa\s*/, '');

// Nhóm điểm cho chip lọc. Mỗi chip đếm số điểm thật ở tầng đang xem.
export const CATEGORIES = [
  { key: 'gate', icon: 'plane', label: 'Cửa ra', test: isGatePlate },
  { key: 'procedure', icon: 'ticket', label: 'Thủ tục', test: (p) => p.group === 'procedure' },
  { key: 'food', icon: 'utensils', label: 'Ăn uống', test: (p) => p.group === 'food' },
  { key: 'restroom', icon: 'toilet', label: 'Nhà vệ sinh', test: (p) => p.group === 'restroom' },
  { key: 'service', icon: 'store', label: 'Dịch vụ', test: (p) => p.group === 'service' && !isGatePlate(p) },
  {
    key: 'transport',
    icon: 'arrow-up-down',
    label: 'Thang, lối lên xuống',
    test: (p) => p.group === 'transport',
  },
];

export const chipsFor = (floor) =>
  CATEGORIES.map((c) => ({ ...c, n: floor.pois.filter(c.test).length })).filter((c) => c.n > 0);

export const categoryOf = (p) => CATEGORIES.find((c) => c.test(p))?.key || 'service';

// Icon cho từng loại điểm.
export const TYPE_ICON = {
  restroom: 'toilet',
  restaurant: 'utensils',
  coffee: 'coffee',
  shop: 'store',
  lounge: 'armchair',
  security: 'shield',
  checkin: 'ticket',
  ticket: 'ticket',
  baggage: 'luggage',
  atm: 'banknote',
  information: 'info',
  medical: 'plus',
  smoking: 'info',
  elevator: 'arrow-up-down',
  escalator: 'arrow-up-down',
  staircase: 'arrow-up-down',
  gate: 'plane',
  other: 'info',
};

export const TYPE_NAME = {
  gate: 'Cửa ra máy bay',
  checkin: 'Quầy làm thủ tục',
  security: 'Kiểm tra an ninh',
  baggage: 'Băng chuyền hành lý',
  ticket: 'Quầy vé',
  restaurant: 'Nhà hàng',
  coffee: 'Cà phê',
  shop: 'Cửa hàng',
  lounge: 'Phòng chờ',
  atm: 'ATM',
  information: 'Thông tin',
  medical: 'Phòng y tế',
  smoking: 'Phòng hút thuốc',
  restroom: 'Nhà vệ sinh',
  elevator: 'Thang máy',
  escalator: 'Thang cuốn',
  staircase: 'Cầu thang bộ',
  other: 'Địa điểm',
};

// Loại điểm luôn hiện; các loại khác chỉ hiện khi phóng to hoặc khi bấm chip.
export const ALWAYS = new Set([
  'restroom',
  'elevator',
  'escalator',
  'staircase',
  'security',
  'checkin',
  'information',
]);
export { isGatePlate };
