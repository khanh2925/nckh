// Tìm đường trong một tầng bằng Dijkstra trên đồ thị lối đi (giống KI-03), rồi chia thành các bước.
// Khác tầng: đi tới thang gần nhất ở tầng hiện tại, lên/xuống, rồi đi tiếp ở tầng đích.
import { BUILDINGS, categoryOf } from './venue';

const WALK = 1.2; // m/giây
const d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

export const floorOf = (building, level) =>
  BUILDINGS.find((b) => b.code === building)?.floors.find((f) => f.level === level);

function nearestNode(floor, p) {
  let best = -1,
    bd = Infinity;
  floor.walk.n.forEach(([x, y], i) => {
    const d = (x - p.x) ** 2 + (y - p.y) ** 2;
    if (d < bd) {
      bd = d;
      best = i;
    }
  });
  return best;
}

// Đường ngắn nhất giữa hai điểm trong cùng tầng (toạ độ pixel bản vẽ).
function pathOnFloor(floor, a, b) {
  const { n, e } = floor.walk;
  if (!n.length) return null;
  const s = nearestNode(floor, a),
    t = nearestNode(floor, b);
  const adj = n.map(() => []);
  for (const [i, j] of e) {
    const w = Math.hypot(n[i][0] - n[j][0], n[i][1] - n[j][1]);
    adj[i].push([j, w]);
    adj[j].push([i, w]);
  }
  const dist = n.map(() => Infinity),
    prev = n.map(() => -1),
    done = n.map(() => false);
  dist[s] = 0;
  for (;;) {
    let u = -1,
      bd = Infinity;
    for (let i = 0; i < n.length; i++)
      if (!done[i] && dist[i] < bd) {
        bd = dist[i];
        u = i;
      }
    if (u < 0 || u === t) break;
    done[u] = true;
    for (const [v, w] of adj[u])
      if (dist[u] + w < dist[v]) {
        dist[v] = dist[u] + w;
        prev[v] = u;
      }
  }
  if (dist[t] === Infinity) return null;
  const ids = [];
  for (let u = t; u >= 0; u = prev[u]) ids.unshift(u);
  return [a, ...ids.map((i) => ({ x: n[i][0], y: n[i][1] })), b];
}

// Gộp các đoạn gần thẳng hàng thành một bước; ghi hướng rẽ và mốc gần chỗ rẽ.
function stepsOf(floor, pts, target) {
  const segs = [];
  for (let i = 1; i < pts.length; i++) {
    const len = Math.sqrt(d2(pts[i - 1], pts[i]));
    if (len < 1) continue;
    const ang = Math.atan2(pts[i].y - pts[i - 1].y, pts[i].x - pts[i - 1].x);
    const last = segs[segs.length - 1];
    if (last && Math.abs(norm(ang - last.ang)) < 0.5) {
      last.len += len;
      last.end = pts[i];
    } else segs.push({ ang, len, start: pts[i - 1], end: pts[i] });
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
    if (i === 0) return { icon: 'arrow-up', text: `Đi thẳng ${m} m`, m, at: sg.start };
    const turn = norm(sg.ang - segs[i - 1].ang);
    const dir =
      Math.abs(turn) < 1.1 ? (turn > 0 ? 'Chếch phải' : 'Chếch trái') : turn > 0 ? 'Rẽ phải' : 'Rẽ trái';
    const lm = landmark(sg.start);
    const soft = Math.abs(turn) < 1.1;
    const icon =
      turn > 0 ? (soft ? 'arrow-up-right' : 'corner-up-right') : soft ? 'arrow-up-left' : 'corner-up-left';
    return { icon, text: lm ? `${dir} tại ${lm}` : dir, m, at: sg.start };
  });
}
const norm = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// from, to: { building, level, x, y, name? }
export function planRoute(from, to, { liftOnly = false } = {}) {
  if (from.building !== to.building) return null;
  const legs = [];
  if (from.level === to.level) {
    const f = floorOf(to.building, to.level);
    legs.push({ floor: f, pts: pathOnFloor(f, from, to) });
  } else {
    // Khác tầng: chọn thang gần nhất có ở cả hai tầng (thang máy nếu chỉ đi thang máy).
    const f0 = floorOf(from.building, from.level),
      f1 = floorOf(to.building, to.level);
    const ok = (p) => categoryOf(p) === 'transport' && (!liftOnly || p.type === 'elevator');
    let lift = f0.pois.filter(ok).sort((a, b) => d2(a, from) - d2(b, from))[0];
    if (!lift) return null;
    let lift1 = f1.pois.filter(ok).sort((a, b) => d2(a, lift) - d2(b, lift))[0];
    if (!lift1) return null;
    legs.push({ floor: f0, pts: pathOnFloor(f0, from, lift), lift });
    legs.push({ floor: f1, pts: pathOnFloor(f1, lift1, to) });
  }
  if (legs.some((leg) => !leg.pts)) return null;
  const steps = [];
  let meters = 0;
  legs.forEach((leg, i) => {
    const st = stepsOf(leg.floor, leg.pts, to).map((s) => ({ ...s, level: leg.floor.level }));
    steps.push(...st);
    meters += st.reduce((a, s) => a + s.m, 0);
    if (leg.lift && i < legs.length - 1) {
      const up = to.level > from.level;
      steps.push({
        icon: 'arrow-up-down',
        text: `${leg.lift.type === 'elevator' ? 'Đi thang máy' : 'Đi thang'} ${up ? 'lên' : 'xuống'} tầng ${to.level === 0 ? 'trệt' : to.level}`,
        m: 0,
        at: leg.lift,
        level: leg.floor.level,
      });
    }
  });
  steps.push({ icon: 'flag', text: `Tới ${to.name || 'nơi cần đến'}`, m: 0, at: to, level: to.level });
  return { legs, steps, meters, minutes: Math.max(1, Math.round(meters / WALK / 60)) };
}
