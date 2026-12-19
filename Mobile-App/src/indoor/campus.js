// Lớp minh hoạ IUH. Các lối nối và cây xanh chỉ phục vụ bản mẫu.
// Đơn vị bố cục = 6 px trên IUH_GROUND, gốc ở (3000,3000).
import { IUH_GROUND } from '../data/iuh';

const unit = (x) => 3000 + 6 * x;
const point = ([x, y]) => ({ x: unit(x), y: unit(y) });
export const campusFloor = {
  id: 'IUH-campus',
  outdoor: true,
  geo: IUH_GROUND.geo,
  frame: [3000, 3000, 4960, 4977],
  shapes: [],
  pois: [],
  mpp: 0.098222,
};

// Điểm đặt tên nằm trong từng khối, kể cả các khối chữ L.
const labels = {
  A: [53, 77],
  B: [168, 33],
  C: [132, 186],
  D: [220, 160],
  E: [187, 99],
  F: [189, 192],
  H: [114, 54],
  T: [264, 179],
  V: [240, 72],
  X: [270, 124],
  KTXG: [101, 240],
  KTXH: [154, 232],
};
export const labelFor = (code) => point(labels[code.slice(4)]);

// Dùng chung mạng đường cho phần vẽ nền và tuyến đi giữa các sảnh.
const nodes = {
  west: [53, 157],
  plaza: [93, 138],
  north: [141, 115],
  south: [107, 168],
  center: [160, 145],
  cross: [174, 139],
  bend: [224, 117],
  east: [210, 87],
  gate: [125, 83],
  turn: [151, 71],
  foot: [203, 242],
  lane: [231, 215],
  corner: [251, 164],
  back: [235, 132],
  court: [169, 204],
  hub: [114, 213],
  A: [68, 98],
  B: [169, 47],
  C: [128, 178],
  D: [211, 144],
  E: [177, 105],
  F: [175, 188],
  H: [128, 72],
  V: [223, 92],
  X: [238, 132],
  T: [262, 182],
  KTXG: [100, 214],
  KTXH: [146, 224],
};
const paths = [
  'west plaza north',
  'plaza south C',
  'plaza A',
  'north gate H',
  'north turn B',
  'north center cross bend east V',
  'cross E',
  'cross D',
  'center south',
  'turn gate',
  'bend back X',
  'back corner T',
  'west hub KTXG',
  'hub court F',
  'court KTXH',
  'court foot lane T',
];
export const walkways = paths.map((path) => path.split(' ').map((k) => nodes[k]));
const ids = Object.keys(nodes);
const edges = ids.map(() => []);
for (const path of paths) {
  const sequence = path.split(' ').map((k) => ids.indexOf(k));
  sequence.slice(1).forEach((b, i) => {
    const a = sequence[i];
    const [x, y] = nodes[ids[a]],
      [u, v] = nodes[ids[b]];
    const length = Math.hypot(x - u, y - v);
    edges[a].push([b, length]);
    edges[b].push([a, length]);
  });
}
export function campusLink(from, to, shortest) {
  const a = ids.indexOf(from.slice(4)),
    b = ids.indexOf(to.slice(4));
  if (a < 0 || b < 0) return null;
  return shortest(edges, [[a, 0]], [[b, 0]])?.map((i) => point(nodes[ids[i]]));
}
