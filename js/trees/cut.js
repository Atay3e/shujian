// 层叠 · 剪纸：红卡上一层层白纸剪出来的树，每层有自己的花边和镂空，层和层之间有真的投影。
import { rng, clamp, lerp, ease, TAU } from '../core.js';

const TONES = ['#fffaf0', '#eadfcb', '#f7efe0', '#e2d3bb'];

export function cutTree(seed) {
  const r = rng(seed);
  const cx = 300, baseY = 652, topY = 172, H = baseY - topY;
  const K = r.int(5, 8);
  const wide = r.range(160, 215);
  const fringe = r.pick(['scallop', 'zig', 'spike', 'leaf', 'wave']);
  const hole = r.pick(['dot', 'diamond', 'drop', 'none', 'dot']);
  const sag = r.range(0.05, 0.22);
  const curve = r.range(0.15, 0.5);
  const tiers = [];
  const hs = []; let sum = 0;
  for (let k = 0; k < K; k++) { const h = 1 + k * r.range(0.18, 0.4); hs.push(h); sum += h; }
  let y = topY; const ov = r.range(0.3, 0.42);
  const hang = [];
  for (let k = 0; k < K; k++) {
    const h = (hs[k] / sum) * H * (1 + ov * 0.85);
    const y0 = k ? y - h * ov : y, y1 = k === K - 1 ? baseY : y0 + h;
    const b = wide * Math.pow((k + 1) / K, r.range(0.78, 1.0)) * r.range(0.95, 1.05);
    const a = k ? tiers[k - 1].b * r.range(0.12, 0.3) : 0;
    const n = Math.max(5, Math.round((b * 2) / r.range(20, 34)));
    const T = { y0, y1, a, b, n, tone: TONES[(k + (seed & 3)) % TONES.length], rot: r.range(-0.022, 0.022), dx: r.range(-3, 3), depth: r.range(8, 16) * (fringe === 'spike' ? 1.6 : 1), jit: Array.from({ length: n + 1 }, () => r.range(0.75, 1.2)) };
    T.path = build(T);
    T.holes = holes(T);
    tiers.push(T); y = y1;
    hang.push({ x: cx - b * 0.82, y: y1 + sagAt(T, -0.82) + T.depth * 0.6 }, { x: cx + b * 0.82, y: y1 + sagAt(T, 0.82) + T.depth * 0.6 }, { x: cx - b * 0.35, y: y1 + T.depth }, { x: cx + b * 0.35, y: y1 + T.depth });
  }
  function sagAt(T, u) { return T.b * sag * u * u; }
  function build(T) {
    const p = new Path2D();
    const { y0, y1, a, b, n } = T;
    const hgt = y1 - y0;
    p.moveTo(cx - a, y0);
    // 左边：往外鼓的裙摆
    p.bezierCurveTo(cx - a - (b - a) * curve * 0.25, y0 + hgt * 0.45, cx - b + (b - a) * curve * 0.35, y0 + hgt * 0.72, cx - b, y1 + sagAt(T, -1));
    // 下沿花边，从左到右
    for (let i = 0; i < n; i++) {
      const u0 = -1 + (2 * i) / n, u1 = -1 + (2 * (i + 1)) / n, um = (u0 + u1) / 2;
      const x0 = cx + b * u0, x1 = cx + b * u1, xm = cx + b * um;
      const yA = y1 + sagAt(T, u0), yB = y1 + sagAt(T, u1), yM = y1 + sagAt(T, um);
      const d = T.depth * T.jit[i];
      if (fringe === 'scallop') p.bezierCurveTo(x0 + (x1 - x0) * 0.05, yA + d * 1.35, x1 - (x1 - x0) * 0.05, yB + d * 1.35, x1, yB);
      else if (fringe === 'zig') { p.lineTo(xm, yM + d * 1.25); p.lineTo(x1, yB); }
      else if (fringe === 'spike') { p.lineTo(xm + um * 5, yM + d * 1.5); p.lineTo(x1, yB - d * 0.12); }
      else if (fringe === 'leaf') { p.bezierCurveTo(x0 + (x1 - x0) * 0.1, yA + d * 0.7, xm - (x1 - x0) * 0.1, yM + d * 1.3, xm, yM + d * 1.55); p.bezierCurveTo(xm + (x1 - x0) * 0.1, yM + d * 1.3, x1 - (x1 - x0) * 0.1, yB + d * 0.7, x1, yB); }
      else p.quadraticCurveTo(xm, yM + d * (i % 2 ? 1.5 : 0.4), x1, yB);
    }
    p.bezierCurveTo(cx + b - (b - a) * curve * 0.35, y0 + hgt * 0.72, cx + a + (b - a) * curve * 0.25, y0 + hgt * 0.45, cx + a, y0);
    if (a > 0) p.quadraticCurveTo(cx, y0 - a * 0.5, cx - a, y0);
    p.closePath();
    return p;
  }
  function holes(T) {
    if (hole === 'none') return [];
    const out = [], n = T.n, rr = clamp(T.b / n * 0.2, 1.8, 4.2);
    for (let i = 0; i < n; i++) {
      const u = -1 + (2 * (i + 0.5)) / n; if (Math.abs(u) > 0.9) continue;
      out.push({ x: cx + T.b * u * 0.96, y: T.y1 + sagAt(T, u) - rr * 2.4, r: rr });
    }
    return out;
  }
  // 纸屑一样的雪点
  const snow = [];
  for (let i = 0; i < r.int(16, 26); i++) {
    const yy = r.range(110, 690), half = 26 + wide * clamp((yy - topY) / H, 0, 1);
    const xx = cx + r.sign() * (half + r.range(26, 140));
    if (xx < 54 || xx > 546) continue;
    snow.push({ x: xx, y: yy, r: r.range(2, 5.5), t0: r.range(0.35, 0.9) });
  }
  const trunkW = r.range(20, 30);

  function draw(g, t, env = {}) {
    const tx = env.tx || 0, ty = env.ty || 0;
    g.clearRect(0, 0, 600, 840);
    const shx = -tx * 11, shy = 9 + ty * 6;
    // 树干
    const pt = clamp(t / 0.1);
    if (pt > 0) {
      g.save(); g.shadowColor = 'rgba(40,6,8,.4)'; g.shadowBlur = 8; g.shadowOffsetX = shx * 0.6; g.shadowOffsetY = shy * 0.6;
      g.fillStyle = '#c9a25a'; g.globalAlpha = pt;
      g.fillRect(cx - trunkW / 2, baseY - 10, trunkW, 46); g.restore();
    }
    // 从最下面一层往上叠
    for (let k = K - 1; k >= 0; k--) {
      const T = tiers[k];
      const t0 = 0.08 + ((K - 1 - k) / K) * 0.66;
      const p = clamp((t - t0) / 0.2); if (p <= 0) continue;
      const e = ease.outBack(p, 1.2), a = clamp(p * 3);
      g.save();
      g.translate(cx + T.dx + tx * (K - k) * 1.6, T.y0); g.rotate(T.rot + (1 - e) * 0.05 * (k % 2 ? 1 : -1)); g.scale(0.9 + 0.1 * e, 0.25 + 0.75 * e); g.translate(-cx, -T.y0 - (1 - e) * 16);
      g.globalAlpha = a;
      g.shadowColor = 'rgba(40,4,8,.6)'; g.shadowBlur = 14 + (K - k) * 1.5; g.shadowOffsetX = shx; g.shadowOffsetY = shy;
      g.fillStyle = T.tone; g.fill(T.path);
      g.shadowColor = 'transparent';
      // 纸面上一点明暗：上亮下暗
      const gr = g.createLinearGradient(0, T.y0, 0, T.y1 + 20);
      gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(0.55, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(120,90,60,.13)');
      g.save(); g.clip(T.path); g.fillStyle = gr; g.fillRect(cx - T.b - 20, T.y0 - 10, T.b * 2 + 40, T.y1 - T.y0 + 60);
      // 中间一道折痕
      g.strokeStyle = 'rgba(120,90,60,.1)'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx, T.y0); g.lineTo(cx, T.y1 + 30); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.moveTo(cx + 1, T.y0); g.lineTo(cx + 1, T.y1 + 30); g.stroke();
      g.restore();
      // 镂空
      for (const h of T.holes) {
        g.fillStyle = 'rgba(70,18,22,.6)'; g.beginPath();
        if (hole === 'diamond') { g.moveTo(h.x, h.y - h.r * 1.5); g.lineTo(h.x + h.r, h.y); g.lineTo(h.x, h.y + h.r * 1.5); g.lineTo(h.x - h.r, h.y); }
        else if (hole === 'drop') { g.moveTo(h.x, h.y - h.r * 1.9); g.bezierCurveTo(h.x + h.r * 1.5, h.y, h.x + h.r, h.y + h.r * 1.3, h.x, h.y + h.r * 1.3); g.bezierCurveTo(h.x - h.r, h.y + h.r * 1.3, h.x - h.r * 1.5, h.y, h.x, h.y - h.r * 1.9); }
        else g.arc(h.x, h.y, h.r, 0, TAU);
        g.fill();
        g.strokeStyle = 'rgba(60,8,10,.45)'; g.lineWidth = 0.8; g.beginPath(); g.arc(h.x - shx * 0.05, h.y - 0.6, h.r, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
      }
      g.restore();
    }
    // 雪点
    for (const s of snow) {
      const p = clamp((t - s.t0) / 0.08); if (p <= 0) continue;
      g.save(); g.shadowColor = 'rgba(46,6,10,.38)'; g.shadowBlur = 5; g.shadowOffsetX = shx * 0.5; g.shadowOffsetY = shy * 0.5;
      g.fillStyle = '#fbf6ec'; g.beginPath(); g.arc(s.x + tx * 3, s.y, s.r * ease.outBack(p), 0, TAU); g.fill(); g.restore();
    }
    // 金纸星
    const ps = clamp((t - 0.86) / 0.14);
    if (ps > 0) {
      const e = ease.outBack(ps);
      g.save(); g.translate(cx + tx * (K + 1) * 1.6, topY - 6); g.rotate((1 - e) * 0.9 + 0.05); g.scale(e, e);
      g.shadowColor = 'rgba(46,6,10,.45)'; g.shadowBlur = 9; g.shadowOffsetX = shx; g.shadowOffsetY = shy;
      const gr = g.createLinearGradient(-20, -20, 20, 20);
      gr.addColorStop(0, '#f1d58a'); gr.addColorStop(0.5, '#d2a548'); gr.addColorStop(1, '#b98a32');
      g.fillStyle = gr; g.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? 9.5 : 23; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      g.closePath(); g.fill();
      g.shadowColor = 'transparent'; g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 0.8;
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * TAU) / 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 23, Math.sin(a) * 23); g.stroke(); }
      g.restore();
    }
  }
  return { draw, hang, shape: { top: topY, base: baseY, wide, pow: 0.9 }, idle: false, tilt: true, grow: 3.2 };
}
