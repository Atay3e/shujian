// 基础件：随机数、时钟、补间。所有关键动画都走这里的时钟，录屏时可以一帧一帧推。

export function hashStr(s) {
  let h = 2166136261;
  for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function rng(seed) {
  let a = seed | 0;
  const r = () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (a2, b) => a2 + (b - a2) * r();
  r.int = (a2, b) => Math.floor(r.range(a2, b + 1));
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.sign = () => (r() < 0.5 ? -1 : 1);
  r.gauss = () => (r() + r() + r() + r() - 2) / 2;
  return r;
}

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
export const TAU = Math.PI * 2;

export const ease = {
  linear: (t) => t,
  inQuad: (t) => t * t,
  outQuad: (t) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inCubic: (t) => t * t * t,
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outQuart: (t) => 1 - Math.pow(1 - t, 4),
  outExpo: (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  outBack: (t, s = 1.70158) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2),
  outElastic: (t) => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1),
};

// ---------- 时钟 ----------
const subs = new Set();
const tweens = new Set();
let manual = false;
let tNow = 0;
let last = null;

export const clock = {
  get now() { return tNow; },
  get manual() { return manual; },
  // 录屏用：停掉自动循环，外面调 step(dt)
  setManual(on) { manual = on; last = null; },
  step(dt) { tick(dt); },
  onFrame(fn) { subs.add(fn); return () => subs.delete(fn); },
};

function tick(dt) {
  tNow += dt;
  for (const tw of [...tweens]) {
    if (tw.dead) { tweens.delete(tw); continue; }
    const p = tw.dur <= 0 ? 1 : clamp((tNow - tw.t0) / tw.dur);
    if (tNow >= tw.t0) {
      try { tw.fn(tw.ease(p), p); } catch (e) { console.error(e); }
      if (p >= 1) { tweens.delete(tw); tw.resolve(); }
    }
  }
  for (const fn of [...subs]) { try { fn(dt, tNow); } catch (e) { console.error(e); } }
}
function loop(ts) {
  if (!manual) {
    if (last == null) last = ts;
    const dt = Math.min(0.05, (ts - last) / 1000);
    last = ts;
    tick(dt);
  }
  requestAnimationFrame(loop);
}
if (typeof requestAnimationFrame !== 'undefined') requestAnimationFrame(loop);

// tween(时长秒, 回调(缓动后的值, 原始进度), {ease, delay}) → Promise，带 cancel()
export function tween(dur, fn, opt = {}) {
  let resolve;
  const p = new Promise((r) => (resolve = r));
  const tw = { t0: tNow + (opt.delay || 0), dur, fn, ease: opt.ease || ease.inOutCubic, resolve, dead: false };
  tweens.add(tw);
  p.cancel = () => { tw.dead = true; resolve(); };
  return p;
}
export const wait = (sec) => tween(sec, () => {}, { ease: ease.linear });

// 阻尼弹簧：值追着目标走，用在倾斜、摆动上
export class Spring {
  constructor(v = 0, k = 120, d = 14) { this.x = v; this.v = 0; this.target = v; this.k = k; this.d = d; }
  step(dt) {
    const n = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      const a = (this.target - this.x) * this.k - this.v * this.d;
      this.v += a * h; this.x += this.v * h;
    }
    return this.x;
  }
  get resting() { return Math.abs(this.v) < 0.001 && Math.abs(this.target - this.x) < 0.001; }
}

export function el(tag, cls, parent) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (parent) parent.appendChild(e);
  return e;
}
export function hiCanvas(w, h, scale = 2) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale); c.height = Math.round(h * scale);
  c.style.width = w + 'px'; c.style.height = h + 'px';
  const g = c.getContext('2d');
  g.setTransform(scale, 0, 0, scale, 0, 0);
  c._scale = scale;
  return [c, g];
}
export const isCJK = (s) => /[⺀-鿿豈-﫿＀-￯]/.test(s);
