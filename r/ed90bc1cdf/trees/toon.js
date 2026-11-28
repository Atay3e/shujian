// 卡通 · 圆滚滚的树：几层圆角的树裙叠起来，粗粗的深棕描边，平涂的颜色，中间一张小脸。
import { rng, clamp, ease, TAU } from '../core.js';

const LINE = '#3b2a20';
const GREENS = [['#4aa866', '#3b9459', '#66bf7d'], ['#3f9b5b', '#2f8650', '#5cb574'], ['#5aae58', '#479a4b', '#79c574']];
const ORN = ['#e2483a', '#f3bf45', '#fffaf0', '#f08a3c'];

export function toonTree(seed, o = {}) {
  const r = rng(seed);
  const G = GREENS[r.int(0, 2)];
  const cx = 300, baseY = 640, topY = r.range(196, 218), H = baseY - topY;
  const wide = r.range(160, 196), nT = r.int(3, 4), scal = r.int(4, 6), snowy = r() < 0.5;
  const lean = { l: -1, r: 1 }[o.lean] || 0, sx = (y) => cx + lean * (baseY - y) * 0.06;
  const tiers = [], hang = [];
  for (let i = 0; i < nT; i++) {
    const y0 = topY + (H * i) / nT * 0.9, y1 = topY + (H * (i + 1)) / nT + (i === nT - 1 ? 0 : 16), w = wide * (0.42 + (0.58 * (i + 1)) / nT), n = scal + i;
    const mx = sx((y0 + y1) / 2), T = { y0, y1, w, n, mx, col: G[i % 2], t0: 0.1 + 0.5 * (1 - (i + 1) / nT) + 0.02 };
    T.path = () => {
      const p = new Path2D(); p.moveTo(mx, y0);
      p.bezierCurveTo(mx + w * 0.3, y0 + (y1 - y0) * 0.3, mx + w * 0.78, y0 + (y1 - y0) * 0.66, mx + w, y1 - 12);
      for (let k = 0; k < n; k++) { const xa = mx + w - (2 * w * k) / n, xb = mx + w - (2 * w * (k + 1)) / n; p.quadraticCurveTo((xa + xb) / 2, y1 + 22, xb, y1 - 12 + (k === n - 1 ? 0 : 3)); }
      p.bezierCurveTo(mx - w * 0.78, y0 + (y1 - y0) * 0.66, mx - w * 0.3, y0 + (y1 - y0) * 0.3, mx, y0); p.closePath(); return p;
    };
    T.shape = T.path();
    for (let k = 0; k < n; k++) hang.push({ x: mx + w - (2 * w * (k + 0.5)) / n, y: y1 + 2 });
    tiers.push(T);
  }
  // 挂件：圆球，带描边和一点高光
  const orns = []; const pool = hang.slice(); for (let i = pool.length - 1; i > 0; i--) { const j = r.int(0, i); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  for (const p of pool) { if (orns.length >= r.int(5, 8)) break; if (orns.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > 50)) orns.push({ x: p.x, y: p.y, R: r.range(8, 11), c: ORN[orns.length % ORN.length], t0: 0.74 + orns.length * 0.02 }); }
  const face = { T: tiers[nT - 1], mouth: r.pick(['smile', 'smile', 'open', 'cat']), wink: r() < 0.25 };
  const topX = sx(topY);

  function draw(g, t, env = {}) {
    g.clearRect(0, 0, 600, 840); g.lineJoin = 'round'; g.lineCap = 'round';
    const gy = env.ground != null ? env.ground + 8 : baseY + 34;
    // 树干（没有雪地时坐在一只小红盆里）
    const pt = clamp(t / 0.1);
    if (pt > 0) {
      const bx = sx(baseY); g.globalAlpha = pt; g.lineWidth = 5; g.strokeStyle = LINE; g.fillStyle = '#9a6a43';
      g.beginPath(); g.roundRect(bx - 17, baseY - 10, 34, gy - baseY + 14, 6); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.roundRect(bx - 10, baseY + 2, 6, Math.max(4, gy - baseY - 6), 3); g.fill();
      if (env.ground == null) { g.fillStyle = '#e2483a'; g.beginPath(); g.moveTo(bx - 40, gy - 2); g.lineTo(bx + 40, gy - 2); g.lineTo(bx + 31, gy + 34); g.quadraticCurveTo(bx, gy + 40, bx - 31, gy + 34); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(bx - 45, gy - 10, 90, 14, 7); g.fill(); g.stroke(); }
    }
    // 树裙：从下往上一层一层弹出来
    for (let i = nT - 1; i >= 0; i--) {
      const T = tiers[i], p = clamp((t - T.t0) / 0.14); if (p <= 0) continue;
      const e = ease.outBack(p, 1.4), py = T.y1;
      g.save(); g.globalAlpha = clamp(p * 3); g.translate(T.mx, py); g.scale(0.5 + 0.5 * e, e); g.translate(-T.mx, -py);
      g.fillStyle = T.col; g.fill(T.shape);
      g.save(); g.clip(T.shape);
      g.fillStyle = G[2]; g.globalAlpha = 0.55; g.beginPath(); g.ellipse(T.mx - T.w * 0.42, T.y0 + (T.y1 - T.y0) * 0.6, T.w * 0.2, (T.y1 - T.y0) * 0.34, -0.5, 0, TAU); g.fill();
      g.fillStyle = 'rgba(30,60,35,.16)'; g.globalAlpha = 1; g.beginPath(); g.ellipse(T.mx + T.w * 0.5, T.y1 - 4, T.w * 0.7, 30, 0, 0, TAU); g.fill();
      if (snowy) { g.fillStyle = '#fffdf6'; g.beginPath(); g.moveTo(T.mx - T.w, T.y0 - 10); g.lineTo(T.mx + T.w, T.y0 - 10); g.lineTo(T.mx + T.w * 0.36, T.y0 + (T.y1 - T.y0) * 0.36); for (let k = 0; k < 4; k++) { const xa = T.mx + T.w * 0.36 - (T.w * 0.72 * k) / 4, xb = T.mx + T.w * 0.36 - (T.w * 0.72 * (k + 1)) / 4; g.quadraticCurveTo((xa + xb) / 2, T.y0 + (T.y1 - T.y0) * (0.36 + (k % 2 ? 0.2 : 0.11)), xb, T.y0 + (T.y1 - T.y0) * 0.34); } g.closePath(); g.fill(); }
      g.restore();
      g.lineWidth = 5; g.strokeStyle = LINE; g.stroke(T.shape);
      g.restore();
    }
    // 小脸
    const pf = clamp((t - 0.68) / 0.08);
    if (pf > 0) {
      const T = face.T, fy = T.y0 + (T.y1 - T.y0) * 0.6, fx = T.mx, s = ease.outBack(pf);
      g.globalAlpha = pf; g.fillStyle = 'rgba(240,120,110,.5)'; for (const d of [-1, 1]) { g.beginPath(); g.ellipse(fx + d * 37, fy + 11, 10 * s, 6.5 * s, 0, 0, TAU); g.fill(); }
      g.fillStyle = LINE; g.strokeStyle = LINE; g.lineWidth = 4;
      for (const d of [-1, 1]) { if (face.wink && d === 1) { g.beginPath(); g.arc(fx + 21, fy + 2, 6, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); } else { g.beginPath(); g.ellipse(fx + d * 21, fy, 5 * s, 6.5 * s, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(fx + d * 21 - 1.6, fy - 2.4, 1.8, 0, TAU); g.fill(); g.fillStyle = LINE; } }
      g.beginPath();
      if (face.mouth === 'open') { g.fillStyle = '#b63a34'; g.ellipse(fx, fy + 14, 7 * s, 8 * s, 0, 0, TAU); g.fill(); g.stroke(); }
      else if (face.mouth === 'cat') { g.moveTo(fx - 9, fy + 10); g.quadraticCurveTo(fx - 4.5, fy + 17, fx, fy + 10); g.quadraticCurveTo(fx + 4.5, fy + 17, fx + 9, fy + 10); g.stroke(); }
      else { g.arc(fx, fy + 7, 9, 0.2, Math.PI - 0.2); g.stroke(); }
    }
    for (const q of orns) {
      const p = clamp((t - q.t0) / 0.07); if (p <= 0) continue; const R = q.R * ease.outBack(p), y = q.y + 10 + R;
      g.globalAlpha = 1; g.strokeStyle = LINE; g.lineWidth = 2.5; g.beginPath(); g.moveTo(q.x, q.y - 4); g.lineTo(q.x, y - R); g.stroke();
      g.lineWidth = 4; g.fillStyle = q.c; g.beginPath(); g.arc(q.x, y, R, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(q.x - R * 0.34, y - R * 0.36, R * 0.24, R * 0.16, -0.6, 0, TAU); g.fill();
    }
    // 树顶的星：胖胖的五角星
    const ps = clamp((t - 0.86) / 0.14);
    if (ps > 0) {
      const e = ease.outBack(ps, 2); g.save(); g.translate(topX, topY - 14); g.rotate((1 - e) * -0.8 + 0.08); g.scale(e, e); g.globalAlpha = 1;
      g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? 14 : 28; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath();
      g.lineWidth = 12; g.strokeStyle = LINE; g.stroke(); g.lineWidth = 5; g.strokeStyle = '#f7cd4d'; g.stroke(); g.fillStyle = '#f7cd4d'; g.fill();
      g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(-7, -7, 5, 3, -0.7, 0, TAU); g.fill();
      g.restore();
    }
    g.globalAlpha = 1;
  }
  return { draw, hang, shape: { top: topY, base: baseY, wide, pow: 0.9, rigid: true, star: { x: topX, y: topY - 14 } }, idle: false, tilt: false, grow: 3.0 };
}
