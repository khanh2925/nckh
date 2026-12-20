// Định vị bằng bước chân + bộ lọc hạt cho app khách, chuyển từ packages/core (pdr.ts, positioning.ts)
// sang toạ độ bản vẽ của Mobile-App: mỗi tầng có floor.walk (nút, cạnh lối đi) và floor.mpp (mét / đơn vị).
// Bản vẽ quay hướng bắc lên trên (xem geo trong Plan.js): hướng h độ từ Bắc đi được dx = sin h, dy = -cos h.

const DEG = Math.PI / 180;
export const G = 9.80665;

// Đếm bước có ngưỡng tự thích nghi (AdaptiveStepDetector của core).
class AdaptiveStepDetector {
  constructor() {
    this.o = { minSwing: 0.45, ratio: 0.4, smoothing: 0.35, baselineSeconds: 1.5, envelopeSeconds: 1.2, minIntervalMs: 300 };
    this.baseline = null;
    this.signal = 0;
    this.top = 0;
    this.bottom = 0;
    this.armed = false;
    this.lastStep = -Infinity;
    this.lastTime = null;
  }
  push(x, y, z, t) {
    const o = this.o;
    const m = Math.hypot(x, y, z);
    const dt = this.lastTime == null ? 1 / 60 : Math.min(0.2, Math.max(0.001, (t - this.lastTime) / 1000));
    this.lastTime = t;
    if (this.baseline == null) this.baseline = m;
    this.baseline += (m - this.baseline) * Math.min(1, dt / o.baselineSeconds);
    this.signal += (m - this.baseline - this.signal) * o.smoothing;
    const decay = Math.exp(-dt / o.envelopeSeconds);
    this.top = Math.max(this.signal, this.top * decay);
    this.bottom = Math.min(this.signal, this.bottom * decay);
    if (this.top - this.bottom < o.minSwing) return false;
    if (this.signal < this.bottom * o.ratio) this.armed = true;
    if (this.armed && this.signal > this.top * o.ratio && t - this.lastStep > o.minIntervalMs) {
      this.armed = false;
      this.lastStep = t;
      return true;
    }
    return false;
  }
}

const angleBetween = (a, b) => {
  const na = Math.hypot(...a),
    nb = Math.hypot(...b);
  if (!na || !nb) return 0;
  const c = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (na * nb);
  return Math.acos(Math.max(-1, Math.min(1, c))) / DEG;
};

// Mỗi bước kèm biên độ gia tốc (cho công thức Weinberg) và độ nghiêng máy trong bước.
export class StepCounter {
  constructor() {
    this.detector = new AdaptiveStepDetector();
    this.max = -Infinity;
    this.min = Infinity;
    this.smooth = null;
    this.gravity = null;
    this.atStep = null;
    // Chỉ nhận bước khi đã đều nhịp 4 bước (StepGate của core): lắc máy, đặt xuống bàn không thành bước.
    this.pending = [];
    this.open = false;
    this.last = null;
  }
  // Gia tốc gồm trọng lực, m/s². Trả về các bước được nhận (có thể bù cả chuỗi đầu).
  push(x, y, z, t) {
    const g = this.gravity;
    this.gravity = g ? [g[0] + (x - g[0]) * 0.1, g[1] + (y - g[1]) * 0.1, g[2] + (z - g[2]) * 0.1] : [x, y, z];
    const m = Math.hypot(x, y, z);
    this.smooth = this.smooth == null ? m : this.smooth + (m - this.smooth) * 0.5;
    this.max = Math.max(this.max, this.smooth);
    this.min = Math.min(this.min, this.smooth);
    if (!this.detector.push(x, y, z, t)) return [];
    const step = {
      t,
      amplitude: Number.isFinite(this.max - this.min) ? this.max - this.min : 0,
      tilt: this.atStep ? angleBetween(this.atStep, this.gravity) : 0,
    };
    this.atStep = [...this.gravity];
    this.max = -Infinity;
    this.min = Infinity;
    return this.gate(step);
  }
  gate(step) {
    // Xoay máy trong tay: nghiêng nhiều mà rung nhẹ thì bỏ, bắt nhịp lại.
    if (step.tilt > 12 && step.amplitude < 2) {
      this.open = false;
      this.pending = [];
      this.last = step.t;
      return [];
    }
    if (this.last != null && step.t - this.last > 2000) {
      this.open = false;
      this.pending = [];
    }
    this.last = step.t;
    if (this.open) return [step];
    this.pending.push(step);
    if (this.pending.length < 4) return [];
    const recent = this.pending.slice(-4);
    const gaps = recent.slice(1).map((s, i) => s.t - recent[i].t);
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    if (gaps.every((gp) => Math.abs(gp - mean) <= 0.35 * mean)) {
      this.open = true;
      this.pending = [];
      return recent;
    }
    this.pending = this.pending.slice(-3);
    return [];
  }
}

export const weinberg = (k, amplitude) => k * Math.pow(Math.max(amplitude, 0.05), 0.25);

// Bộ sinh số ngẫu nhiên có seed (mulberry32), cùng dữ liệu cho cùng kết quả.
function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Khoảng cách điểm tới đoạn thẳng, đơn vị bản vẽ.
function toSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax,
    dy = by - ay,
    len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

// Chiếu điểm lên đường gấp khúc: khoảng cách dọc đường (đơn vị bản vẽ) và khoảng cách ngang.
export function project(pts, p) {
  let best = { u: 0, off: Infinity, i: 1 },
    run = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1],
      b = pts[i],
      dx = b.x - a.x,
      dy = b.y - a.y,
      len = Math.hypot(dx, dy);
    const t = len ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (len * len))) : 0;
    const off = Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
    if (off < best.off) best = { u: run + t * len, off, i };
    run += len;
  }
  return best;
}

const OPTIONS = {
  count: 400,
  corridorSigma: 2, // m: người đi thường cách nét lối đi đã vẽ bao xa
  maxOffPath: 7, // m: xa hơn coi như xuyên tường
  stepNoise: 0.08,
  headingNoise: 6, // độ mỗi bước
  offsetDrift: 0.1,
  kDrift: 0.01,
  stepLength: { mean: 0.7, spread: 0.2 },
  inject: 0.06,
  routeSigma: 6, // m: đang chỉ đường thì khách thường đi theo tuyến
  routeFloor: 0.15,
};
const OFF_PATH = 0.005;

// Bộ lọc hạt trên một tầng, ràng buộc theo mạng lối đi của tầng đó.
export class ParticleFilter {
  constructor(floor, seed = 1) {
    this.floor = floor;
    this.mpp = floor.mpp;
    this.rand = random(seed);
    const n = OPTIONS.count;
    this.x = new Float64Array(n);
    this.y = new Float64Array(n);
    this.w = new Float64Array(n);
    this.k = new Float64Array(n);
    this.off = new Float64Array(n);
    this.steps = 0;
    this.recoveries = 0;
    this.buildIndex();
  }
  gauss() {
    let u = 0;
    while (u === 0) u = this.rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * this.rand());
  }
  // Lưới ô vuông 5 m: mỗi ô giữ các đoạn lối đi nằm trong vòng maxOffPath, tra nhanh khi tính trọng số.
  buildIndex() {
    const { n = [], e = [] } = this.floor.walk || {};
    this.segs = e.map(([i, j]) => [n[i][0], n[i][1], n[j][0], n[j][1]]);
    this.cell = 5 / this.mpp;
    const reach = OPTIONS.maxOffPath / this.mpp;
    this.grid = new Map();
    this.segs.forEach((s, id) => {
      const x0 = Math.floor((Math.min(s[0], s[2]) - reach) / this.cell),
        x1 = Math.floor((Math.max(s[0], s[2]) + reach) / this.cell),
        y0 = Math.floor((Math.min(s[1], s[3]) - reach) / this.cell),
        y1 = Math.floor((Math.max(s[1], s[3]) + reach) / this.cell);
      for (let gx = x0; gx <= x1; gx++)
        for (let gy = y0; gy <= y1; gy++) {
          const key = gx + ':' + gy;
          const list = this.grid.get(key);
          if (list) list.push(id);
          else this.grid.set(key, [id]);
        }
    });
  }
  // Khoảng cách (m) tới lối đi gần nhất, Infinity nếu xa hơn maxOffPath.
  offPath(px, py) {
    if (!this.segs.length) return 0;
    const list = this.grid.get(Math.floor(px / this.cell) + ':' + Math.floor(py / this.cell));
    if (!list) return Infinity;
    let best = Infinity;
    for (const id of list) {
      const s = this.segs[id];
      const d = toSegment(px, py, s[0], s[1], s[2], s[3]);
      if (d < best) best = d;
    }
    return best * this.mpp;
  }
  // Rải hạt quanh p (đơn vị bản vẽ) với độ lệch sigma mét. Mốc QR, chọn trên bản đồ hay đầu tuyến đều đi qua đây.
  reset(p, sigma = 3, keep = false) {
    const s = sigma / this.mpp,
      n = this.x.length;
    for (let i = 0; i < n; i++) {
      this.x[i] = p.x + this.gauss() * s;
      this.y[i] = p.y + this.gauss() * s;
      this.w[i] = 1 / n;
      if (!keep) {
        this.k[i] = NaN; // học ở bước đầu tiên
        this.off[i] = this.gauss() * 15;
      }
    }
    if (!keep) this.steps = 0;
  }
  // Một bước chân: heading là độ từ Bắc (la bàn), route là đường gấp khúc của chặng đang đi (có thể bỏ).
  step(sample, heading, route) {
    const o = OPTIONS,
      n = this.x.length,
      mpp = this.mpp;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      if (Number.isNaN(this.k[i]))
        this.k[i] =
          (o.stepLength.mean + (this.rand() * 2 - 1) * o.stepLength.spread) / Math.pow(Math.max(sample.amplitude, 0.05), 0.25);
      const len = weinberg(this.k[i], sample.amplitude) * (1 + this.gauss() * o.stepNoise);
      const h = (heading + this.off[i] + this.gauss() * o.headingNoise) * DEG;
      this.x[i] += (Math.sin(h) * len) / mpp;
      this.y[i] -= (Math.cos(h) * len) / mpp;
      this.off[i] += this.gauss() * o.offsetDrift;
      this.k[i] *= 1 + this.gauss() * o.kDrift;
      const d = this.offPath(this.x[i], this.y[i]);
      let like = d > o.maxOffPath ? OFF_PATH : Math.max(OFF_PATH, Math.exp(-(d * d) / (2 * o.corridorSigma ** 2)));
      if (route) {
        const r = project(route, { x: this.x[i], y: this.y[i] }).off * mpp;
        like *= Math.max(o.routeFloor, Math.exp(-(r * r) / (2 * o.routeSigma ** 2)));
      }
      this.w[i] *= like;
      sum += this.w[i];
    }
    this.steps++;
    if (!(sum > 1e-300)) {
      // Mất dấu: rải lại quanh ước lượng cũ.
      this.recoveries++;
      this.reset(this.mean(), 4, true);
      return this.estimate();
    }
    let ess = 0;
    for (let i = 0; i < n; i++) {
      this.w[i] /= sum;
      ess += this.w[i] * this.w[i];
    }
    if (1 / ess < n / 2) this.resample();
    return this.estimate();
  }
  // Nhân bản hệ thống, rung nhẹ K và độ lệch hướng, rải thêm một ít hạt mới quanh ước lượng.
  resample() {
    const n = this.x.length,
      at = this.mean();
    const x = new Float64Array(n),
      y = new Float64Array(n),
      k = new Float64Array(n),
      off = new Float64Array(n);
    let c = this.w[0],
      j = 0;
    const start = this.rand() / n;
    for (let i = 0; i < n; i++) {
      const u = start + i / n;
      while (u > c && j < n - 1) c += this.w[++j];
      x[i] = this.x[j];
      y[i] = this.y[j];
      k[i] = this.k[j] * (1 + this.gauss() * 0.01);
      off[i] = this.off[j] + this.gauss();
    }
    const fresh = Math.round(n * OPTIONS.inject);
    for (let i = 0; i < fresh; i++) {
      const r = Math.floor(this.rand() * n);
      x[r] = at.x + (this.gauss() * 3) / this.mpp;
      y[r] = at.y + (this.gauss() * 3) / this.mpp;
    }
    this.x = x;
    this.y = y;
    this.k = k;
    this.off = off;
    this.w.fill(1 / n);
  }
  mean() {
    let x = 0,
      y = 0;
    for (let i = 0; i < this.x.length; i++) {
      x += this.x[i] * this.w[i];
      y += this.y[i] * this.w[i];
    }
    return { x, y };
  }
  // Ước lượng: trung bình có trọng số, sai số (m) = độ phân tán của các hạt.
  estimate() {
    const { x, y } = this.mean();
    let v = 0;
    for (let i = 0; i < this.x.length; i++) v += this.w[i] * ((this.x[i] - x) ** 2 + (this.y[i] - y) ** 2);
    return { x, y, spread: Math.sqrt(v) * this.mpp, steps: this.steps, recoveries: this.recoveries };
  }
}
