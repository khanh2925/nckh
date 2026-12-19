// Tìm đường trong một tầng bằng Dijkstra trên đồ thị lối đi (giống KI-03), rồi chia thành các bước.
// Khác tầng: đi tới thang gần nhất ở tầng hiện tại, lên/xuống, rồi đi tiếp ở tầng đích.
import { campusFloor, campusLink } from './campus';
import { points, blocks } from './catalog';
import { BUILDINGS, categoryOf } from './venue';

const WALK = 1.2; // m/giây
const d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

export const floorOf = (building, level) =>
  BUILDINGS.find((b) => b.code === building)?.floors.find((f) => f.level === level);

// Gộp các đoạn gần thẳng hàng thành một bước; ghi hướng rẽ và mốc gần chỗ rẽ.
function stepsOf(floor, pts, target) {
  const segs = [];
  let pos = 0;
  for (let i = 1; i < pts.length; i++) {
    const len = Math.sqrt(d2(pts[i - 1], pts[i]));
    pos += len;
    if (len < 1) continue;
    const ang = Math.atan2(pts[i].y - pts[i - 1].y, pts[i].x - pts[i - 1].x);
    const last = segs[segs.length - 1];
    if (last && Math.abs(norm(ang - last.ang)) < 0.5) {
      last.len += len;
      last.end = pts[i];
    } else segs.push({ ang, len, start: pts[i - 1], end: pts[i], off: (pos - len) * floor.mpp });
  }
  const landmark = (p) => {
    let best = null,
      bd = (6 / floor.mpp) ** 2; // trong vòng 6 m
    for (const q of floor.pois) {
      if (q.id === target?.id) continue;
      const d = d2(p, q);
      if (d < bd) {
        bd = d;
        best = q;
      }
    }
    return best?.name;
  };
  return segs.map((sg, i) => {
    const m = Math.max(1, Math.round(sg.len * floor.mpp));
    if (i === 0) return { icon: 'arrow-up', text: `Đi thẳng ${m} m`, m, at: sg.start, off: 0 };
    const turn = norm(sg.ang - segs[i - 1].ang);
    const dir =
      Math.abs(turn) < 1.1 ? (turn > 0 ? 'Chếch phải' : 'Chếch trái') : turn > 0 ? 'Rẽ phải' : 'Rẽ trái';
    const lm = landmark(sg.start);
    const soft = Math.abs(turn) < 1.1;
    const icon =
      turn > 0 ? (soft ? 'arrow-up-right' : 'corner-up-right') : soft ? 'arrow-up-left' : 'corner-up-left';
    return { icon, text: lm ? `${dir} tại ${lm}` : dir, m, at: sg.start, off: sg.off };
  });
}
const norm = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const lengthOf = (pts) => pts.slice(1).reduce((n, p, i) => n + Math.sqrt(d2(pts[i], p)), 0);

// Đồ thị cả toà nhà: nút lối đi của mọi tầng, nút thang (nối với lối đi gần nhất),
// và cạnh dọc giữa các thang chồng lên nhau ở hai tầng liền kề. Dữ liệu lối đi có chỗ
// bị đứt, nên nối các mảnh với nhau: khe dưới BRIDGE mét coi như liền.
const BRIDGE = 25; // m
const GAP = 60; // m phạt thêm khi phải đi qua khe lớn chưa vẽ lối đi
const STACK = 15; // m, hai thang lệch nhau dưới mức này coi là cùng một trục
// Quy đổi ra mét: BOARD tính một lần khi vào và ra khỏi thang (chờ thang máy), CLIMB tính cho mỗi tầng.
// Lên 1 tầng: thang cuốn 40, thang bộ 45, thang máy 58. Lên 10 tầng: thang máy 130, thang bộ 450.
const BOARD = { elevator: 50, escalator: 10, staircase: 0 };
const CLIMB = { elevator: 8, escalator: 30, staircase: 45 };
const graphs = new Map();

function buildGraph(code, liftOnly) {
  const key = code + (liftOnly ? '/lift' : '');
  if (graphs.has(key)) return graphs.get(key);
  const building = BUILDINGS.find((b) => b.code === code);
  const nodes = [],
    adj = [];
  const add = (node) => {
    nodes.push(node);
    adj.push([]);
    return nodes.length - 1;
  };
  const link = (i, j, w) => {
    adj[i].push([j, w]);
    adj[j].push([i, w]);
  };
  const floors = [...building.floors].sort((a, b) => a.level - b.level);
  const walkIds = new Map(); // level -> [id nút lối đi]
  const lifts = new Map(); // level -> [id nút thang]
  for (const f of floors) {
    const m = f.mpp;
    const ids = f.walk.n.map(([x, y]) => add({ x, y, level: f.level }));
    walkIds.set(f.level, ids);
    for (const [i, j] of f.walk.e)
      link(ids[i], ids[j], Math.hypot(f.walk.n[i][0] - f.walk.n[j][0], f.walk.n[i][1] - f.walk.n[j][1]) * m);
    // Nối các mảnh lối đi bị đứt gần nhau.
    const par = ids.map((_, i) => i);
    const find = (x) => (par[x] === x ? x : (par[x] = find(par[x])));
    for (const [i, j] of f.walk.e) par[find(i)] = find(j);
    const roots = [...new Set(ids.map((_, i) => find(i)))];
    for (let a = 0; a < roots.length; a++)
      for (let c = a + 1; c < roots.length; c++) {
        let best = null;
        ids.forEach((_, i) => {
          if (find(i) !== roots[a]) return;
          ids.forEach((__, j) => {
            if (find(j) !== roots[c]) return;
            const d = Math.hypot(f.walk.n[i][0] - f.walk.n[j][0], f.walk.n[i][1] - f.walk.n[j][1]) * m;
            if (!best || d < best[2]) best = [i, j, d];
          });
        });
        // Khe nhỏ: nối thẳng. Khe lớn: vẫn nối nhưng tính đắt, chỉ dùng khi không còn đường nào hợp lý hơn.
        if (best) link(ids[best[0]], ids[best[1]], best[2] <= BRIDGE ? best[2] : best[2] * 2 + GAP);
      }
    const here = [];
    for (const p of f.pois) {
      if (categoryOf(p) !== 'transport' || (liftOnly && p.type !== 'elevator')) continue;
      const id = add({ x: p.x, y: p.y, level: f.level, lift: p });
      const near = nearest(ids, nodes, p, 1)[0];
      if (near != null) link(id, near, Math.sqrt(d2(nodes[near], p)) * m + (BOARD[p.type] ?? 0) / 2);
      here.push(id);
    }
    lifts.set(f.level, here);
  }
  for (let k = 1; k < floors.length; k++) {
    const lo = floors[k - 1],
      hi = floors[k];
    const m = (lo.mpp + hi.mpp) / 2;
    for (const i of lifts.get(lo.level))
      for (const j of lifts.get(hi.level)) {
        const a = nodes[i].lift,
          b = nodes[j].lift;
        if (a.type !== b.type) continue;
        if (Math.sqrt(d2(a, b)) * m > STACK) continue;
        link(i, j, CLIMB[a.type] ?? 45);
      }
  }
  const graph = { nodes, adj, walkIds, floors };
  graphs.set(key, graph);
  return graph;
}

function nearest(ids, nodes, p, k) {
  return ids
    .map((id) => [id, d2(nodes[id], p)])
    .sort((a, b) => a[1] - b[1])
    .slice(0, k)
    .map((x) => x[0]);
}

// Dijkstra có hàng đợi ưu tiên đơn giản (heap nhị phân).
function shortest(adj, starts, goals) {
  const dist = new Map(),
    prev = new Map(),
    heap = [];
  const push = (d, u) => {
    heap.push([d, u]);
    for (let i = heap.length - 1; i > 0;) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0],
      last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        const l = 2 * i + 1,
          r = l + 1;
        let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };
  for (const [u, w] of starts)
    if (w < (dist.get(u) ?? Infinity)) {
      dist.set(u, w);
      prev.set(u, -1);
      push(w, u);
    }
  const goal = new Map(goals);
  let best = null;
  while (heap.length) {
    const [d, u] = pop();
    if (d > (dist.get(u) ?? Infinity)) continue;
    if (best && d >= best[0]) break;
    if (goal.has(u) && (!best || d + goal.get(u) < best[0])) best = [d + goal.get(u), u];
    for (const [v, w] of adj[u]) {
      const nd = d + w;
      if (nd < (dist.get(v) ?? Infinity)) {
        dist.set(v, nd);
        prev.set(v, u);
        push(nd, v);
      }
    }
  }
  if (!best) return null;
  const ids = [];
  for (let u = best[1]; u >= 0; u = prev.get(u)) ids.unshift(u);
  return ids;
}

// from, to: { building, level, x, y, name? }
export function planRoute(from, to, { liftOnly = false } = {}) {
  if (from.building !== to.building) return linkBuildings(from, to, liftOnly);
  const f0 = floorOf(from.building, from.level),
    f1 = floorOf(to.building, to.level);
  if (!f0 || !f1) return null;
  const { nodes, adj, walkIds } = buildGraph(from.building, liftOnly);
  // Gắn điểm đi, điểm đến vào vài nút lối đi gần nhất để không kẹt ở một mảnh nhỏ.
  // Điểm nằm ngay trên một nút (phòng có nút riêng nối ra cửa) thì chỉ đi qua nút đó, không cắt tường sang phòng bên.
  const attach = (p, f) => {
    const near = nearest(walkIds.get(f.level), nodes, p, 4).map((id) => [
      id,
      Math.sqrt(d2(nodes[id], p)) * f.mpp,
    ]);
    return near[0] && near[0][1] < 0.5 ? near.slice(0, 1) : near;
  };
  const ids = shortest(adj, attach(from, f0), attach(to, f1));
  if (!ids) return null;

  // Chia đường đi thành các chặng theo tầng. Đi thang qua nhiều tầng liền thì gộp thành một lần đổi tầng.
  const legs = [];
  let cur = { floor: f0, pts: [{ x: from.x, y: from.y }] };
  for (let k = 0; k < ids.length; k++) {
    const node = nodes[ids[k]];
    if (node.level !== cur.floor.level) {
      if (cur.pts.length > 1 || legs.length === 0) {
        cur.lift = nodes[ids[k - 1]].lift;
        legs.push(cur);
      }
      cur = { floor: floorOf(from.building, node.level), pts: [], arrival: node.lift };
    }
    cur.pts.push({ x: node.x, y: node.y });
  }
  cur.pts.push({ x: to.x, y: to.y });
  legs.push(cur);

  const steps = [];
  let meters = 0;
  // Mỗi bước nhớ chặng của nó và số mét tính từ đầu chặng (off), để mô phỏng đi bộ biết đang ở bước nào.
  legs.forEach((leg, i) => {
    leg.meters = lengthOf(leg.pts) * leg.floor.mpp;
    const st = stepsOf(leg.floor, leg.pts, to).map((s) => ({
      ...s,
      leg,
      building: from.building,
      level: leg.floor.level,
    }));
    steps.push(...st);
    meters += st.reduce((a, s) => a + s.m, 0);
    const next = legs[i + 1];
    if (next) {
      const up = next.floor.level > leg.floor.level;
      const lift = leg.lift || { type: 'staircase' };
      const lv = next.floor.level;
      steps.push({
        icon: 'arrow-up-down',
        text: `${lift.type === 'elevator' ? 'Đi thang máy' : lift.type === 'escalator' ? 'Đi thang cuốn' : 'Đi thang bộ'} ${up ? 'lên' : 'xuống'} Tầng ${lv === 0 ? 'trệt' : lv}`,
        m: 0,
        leg,
        off: leg.meters,
        at: leg.pts[leg.pts.length - 1],
        building: from.building,
        level: leg.floor.level,
        transfer: { from: leg.floor.level, to: lv, lift: lift.type === 'elevator' },
      });
    }
  });
  steps.push({
    icon: 'flag',
    text: `Tới ${to.name || 'nơi cần đến'}`,
    m: 0,
    leg: cur,
    off: cur.meters,
    at: to,
    building: to.building,
    level: to.level,
  });
  return { legs, steps, meters, minutes: travelMinutes(meters, steps) };
}

function linkBuildings(from, to, liftOnly) {
  if (!from.building.startsWith('IUH_') || !to.building.startsWith('IUH_')) return null;
  const entrance = (code) => points.find((p) => p.building === code && p.type === 'entrance');
  const exit = entrance(from.building),
    entry = entrance(to.building);
  const pts = campusLink(from.building, to.building, shortest);
  if (!exit || !entry || !pts) return null;
  const first = planRoute(from, exit, { liftOnly });
  const last = planRoute(entry, to, { liftOnly });
  if (!first || !last) return null;
  first.legs[first.legs.length - 1].exit = exit;
  last.legs[0].entry = entry;
  const outdoor = { floor: campusFloor, pts, from: exit, to: entry, meters: lengthOf(pts) * campusFloor.mpp };
  const metersOutside = Math.round(outdoor.meters);
  // Điểm đi là chính sảnh toà: không có chặng trong toà đi.
  const inside = from.uid !== exit.uid;
  const meters = first.meters + last.meters + metersOutside;
  const steps = [
    ...(inside ? first.steps.slice(0, -1) : []),
    {
      outdoor: true,
      leg: outdoor,
      off: 0,
      at: pts[0],
      m: metersOutside,
      icon: 'map',
      text: 'Đi đến ' + blocks[to.building] + ', ' + metersOutside + ' m',
    },
    {
      level: entry.level,
      building: entry.building,
      leg: outdoor,
      off: outdoor.meters,
      at: entry,
      m: 0,
      icon: 'entry',
      text: 'Vào ' + blocks[to.building],
    },
    ...last.steps,
  ];
  return {
    legs: [...(inside ? first.legs : []), outdoor, ...last.legs],
    steps,
    meters,
    campus: true,
    minutes: travelMinutes(meters, steps),
  };
}

// Ước tính cho bản mẫu, gồm thời gian chờ và di chuyển theo chiều dọc.
function travelMinutes(meters, steps) {
  let seconds = meters / WALK;
  for (const { transfer: t } of steps) {
    if (!t) continue;
    const levels = Math.abs(t.to - t.from);
    seconds += t.lift ? 35 + levels * 5 : levels * 25;
  }
  return Math.max(1, Math.ceil(seconds / 60));
}
