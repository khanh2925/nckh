import { BUILDINGS, categoryOf, isGatePlate, floorName, TYPE_NAME } from './venue';
import { IUH_BUILDINGS, IUH_GROUND } from '../data/iuh';

export const venues = [
  {
    key: 'airport',
    title: 'Tân Sơn Nhất',
    kind: 'Sân bay',
    icon: 'plane',
    buildings: ['T1', 'T2', 'T3'],
    unit: 'nhà ga',
    // Toạ độ tâm từng toà nhà (WGS84), tính từ geo của mặt bằng.
    spots: { T1: [10.81383, 106.66215], T2: [10.81667, 106.66352], T3: [10.81142, 106.65385] },
    primary: 'gate',
    quick: ['procedure', 'restroom', 'food', 'transport', 'service'],
    hint: 'Tìm cửa, quầy, tiện ích',
  },
  {
    key: 'school',
    title: 'Đại học IUH',
    kind: 'Trường học',
    icon: 'school',
    // Đường bao toà lấy từ OpenStreetMap; tầng và phòng là dữ liệu mẫu.
    buildings: IUH_BUILDINGS.map((b) => b.code),
    unit: 'toà nhà',
    // Nền khuôn viên vẽ riêng (ranh giới trường, đường quanh trường) thay nền phố OSM.
    ground: IUH_GROUND,
    spots: Object.fromEntries(IUH_BUILDINGS.map((b) => [b.code, b.spot])),
    primary: 'classroom',
    quick: ['library', 'lab', 'office', 'restroom'],
    hint: 'Tìm phòng, thư viện',
  },
  {
    key: 'hospital',
    title: 'Bệnh viện mẫu',
    kind: 'Bệnh viện',
    icon: 'hospital',
    buildings: ['A'],
    unit: 'khu',
    // Bệnh viện mẫu, toạ độ chỉ để thử.
    spots: { A: [10.79085, 106.67725] },
    primary: 'clinic',
    quick: ['reception', 'testing', 'payment', 'pharmacy'],
    hint: 'Tìm khoa, dịch vụ',
  },
];
export const blocks = {
  T1: 'Ga T1',
  T2: 'Ga T2',
  T3: 'Ga T3',
  A: 'Khu A',
  ...Object.fromEntries(IUH_BUILDINGS.map((b) => [b.code, b.name])),
};
export const areas = {
  T1: 'Nội địa',
  T2: 'Quốc tế',
  T3: 'Nội địa',
  A: 'Khám ngoại trú',
  ...Object.fromEntries(IUH_BUILDINGS.map((b) => [b.code, b.area])),
};
export const groups = {
  gate: ['Cửa ra máy bay', 'plane-takeoff', 'Cửa ra'],
  procedure: ['Thủ tục', 'ticket'],
  food: ['Ăn uống', 'food'],
  restroom: ['Nhà vệ sinh', 'wc', 'Vệ sinh'],
  transport: ['Thang và lối đi', 'elevator', 'Thang'],
  service: ['Dịch vụ', 'store'],
  classroom: ['Phòng học', 'classroom'],
  library: ['Thư viện', 'book'],
  lab: ['Phòng thí nghiệm', 'lab', 'Thí nghiệm'],
  office: ['Văn phòng khoa', 'building', 'Văn phòng'],
  hall: ['Hội trường', 'building'],
  entrance: ['Lối vào', 'entry'],
  clinic: ['Chuyên khoa', 'hospital'],
  reception: ['Tiếp nhận', 'list-checks'],
  payment: ['Thu phí', 'payment'],
  testing: ['Xét nghiệm', 'lab'],
  pharmacy: ['Nhà thuốc', 'pill'],
};
export const locationOf = (p) => blocks[p.building] + ', ' + floorName(p.level);
export const fold = (text) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\b0+(\d)/g, '$1');
export const buildingOf = (code) => BUILDINGS.find((b) => b.code === code);
export const points = BUILDINGS.flatMap((b) =>
  b.floors.flatMap((f) =>
    f.pois.map((p) => {
      const cat = isGatePlate(p)
        ? 'gate'
        : p.group === 'gate'
          ? 'service'
          : groups[p.group]
            ? p.group
            : categoryOf(p);
      const name =
        p.name === 'Hải Quan Và An Ninh Soi Chiếu'
          ? 'Soi chiếu an ninh'
          : p.type === 'restroom'
            ? p.name.toLowerCase().replace(/^n/, 'N')
            : p.name;
      const item = {
        ...p,
        name,
        cat,
        building: b.code,
        level: f.level,
        uid: b.code + '-' + f.level + '-' + p.id,
      };
      return {
        ...item,
        keywords: fold([name, groups[cat][0], TYPE_NAME[p.type], locationOf(item), p.area].join(' ')),
      };
    }),
  ),
);
export function search(items, query) {
  const q = fold(query.trim())
    .replace(/\bgate\b/g, 'cua')
    .replace(/\bwc\b/g, 've sinh');
  if (!q) return items;
  const words = q.split(/\s+/);
  const rank = (p) =>
    fold(p.name) === q ? 0 : p.cat === 'gate' && /^\d+$/.test(q) ? 1 : fold(p.name).startsWith(q) ? 2 : 3;
  return items
    .filter((p) =>
      words.every((w) => (/^\d+$/.test(w) ? p.keywords.split(/\D+/).includes(w) : p.keywords.includes(w))),
    )
    .sort((a, b) => rank(a) - rank(b));
}
export function highlights(items) {
  const unique = new Map();
  for (const p of items) if (!unique.has(p.name)) unique.set(p.name, p);
  return [...unique.values()].sort(
    (a, b) =>
      Number(a.name.includes('-')) - Number(b.name.includes('-')) ||
      a.name.localeCompare(b.name, 'vi', { numeric: true }),
  );
}
