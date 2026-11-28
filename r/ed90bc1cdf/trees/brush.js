// 手绘 · 笔刷扫出来的树：深色底上，一层一层用软毛笔刷从里往外扫，每一笔都看得见刷毛；绕一圈发亮的细线，撒几颗星。
import { rng, clamp, ease, TAU } from '../core.js';

// 三套颜色，由种子挑：从最暗的底色到最亮的笔尖
const PALS = [
  { c: ['#1c4420', '#34701f', '#6fa826', '#b9d936', '#f0f48c'], line: '#f7f07a', trunk: ['#4a2f1c', '#6b4526'] },
  { c: ['#6d5148', '#b8958a', '#ecd2c2', '#fbeee3', '#ffffff'], line: '#ffe8ae', trunk: ['#5b4130', '#80603f'] },
  { c: ['#5e3f10', '#a9781c', '#e2ae34', '#f7d96e', '#fff4c4'], line: '#fff2b6', trunk: ['#4c3420', '#725231'] },
];

// 一笔的「印章」：一把刷毛拖出来的痕迹（很多条粗细深浅不一的细线，头重尾轻）
const stamps = new Map();
export function stamp(color, k) {
  const key = color + k; let c = stamps.get(key); if (c) return c;
  c = document.createElement('canvas'); c.width = 160; c.height = 64; const g = c.getContext('2d'), r = rng(k * 977 + 13);
  g.lineCap = 'round'; g.strokeStyle = color;
  const body = g.createRadialGradient(52, 32, 2, 62, 32, 60); body.addColorStop(0, color); body.addColorStop(1, color + '00');
  g.globalAlpha = 0.34; g.fillStyle = body; g.beginPath(); g.ellipse(62, 32, 58, 21, 0, 0, TAU); g.fill();
  for (let i = 0; i < 64; i++) {
    const v = r.range(-1, 1), y = 32 + v * 23, len = (1 - v * v * 0.72) * r.range(72, 148), x0 = r.range(3, 20);
    g.globalAlpha = r.range(0.1, 0.5); g.lineWidth = r.range(0.7, 3);
    g.beginPath(); g.moveTo(x0, y); g.quadraticCurveTo(x0 + len * 0.5, y + r.range(-3.5, 3.5), x0 + len, y + v * r.range(1, 9)); g.stroke();
  }
  stamps.set(key, c); return c;
}

export function brushTree(seed, o = {}) {
  const r = rng(seed);
  const P = PALS[r.int(0, PALS.length - 1)];
  const cx = 300, baseY = 640, topY = r.range(176, 200), H = baseY - topY;
  const wide = r.range(168, 208), nT = r.int(4, 6), droop = r.range(0.5, 0.95), fluff = r.range(0.85, 1.2);
  const lean = { l: -1, r: 1 }[o.lean] || 0;
  const sx = (y) => cx + lean * (baseY - y) * 0.06;         // 歪：越往上偏得越多
  const dabs = [], hang = [];
  for (let i = nT - 1; i >= 0; i--) {                        // 先画最下面一层，上面的盖着下面的
    const f0 = i / nT, f1 = (i + 1) / nT, yTop = topY + H * f0 * 0.96, hgt = (H / nT) * 1.45;
    const w = wide * Math.pow(f1, 0.82), n = Math.round((34 + w * 0.5) * fluff);
    for (let k = 0; k < n; k++) {
      const u = r.range(-1, 1), au = Math.abs(u), d = r();
      const y = yTop + hgt * (0.12 + 0.78 * Math.pow(au, 1.25) * droop + 0.3 * d * (1 - au * 0.5));
      const x = sx(y) + u * w * (0.25 + 0.75 * d);
      const ang = (u < 0 ? Math.PI : 0) + (u < 0 ? -1 : 1) * (0.28 + 0.62 * au + r.range(-0.2, 0.2));
      const ci = clamp(Math.round(1.1 + d * 2.6 + r.range(-1.1, 1.2) - (u > 0.35 ? 0.7 : 0)), 0, 4);
      dabs.push({ x, y, ang, L: r.range(40, 74) * (0.7 + 0.5 * f1), W: r.range(15, 26) * (0.75 + 0.4 * f1), ci, k: r.int(0, 2), a: r.range(0.55, 0.95), t0: 0.06 + 0.6 * (1 - f0) * 0.9 + r.range(0, 0.07), ord: (nT - 1 - i) * 10 + ci });
    }
    // 再往中间补一些朝下的短笔，把两翼之间填满，树才蓬
    for (let k = 0; k < n * 0.6; k++) { const u = r.range(-0.6, 0.6), y = yTop + hgt * r.range(0.1, 0.72), x = sx(y) + u * w * 0.8; dabs.push({ x, y, ang: Math.PI / 2 + u * 1.1 + r.range(-0.25, 0.25), L: r.range(34, 58) * (0.7 + 0.5 * f1), W: r.range(18, 28) * (0.75 + 0.4 * f1), ci: r.int(0, 2), k: r.int(0, 2), a: r.range(0.5, 0.85), t0: 0.06 + 0.6 * (1 - f0) * 0.9 + r.range(0, 0.07), ord: (nT - 1 - i) * 10 - 1 }); }
    for (let k = 0; k < 5; k++) { const u = -0.86 + (1.72 * k) / 4; hang.push({ x: sx(yTop + hgt) + u * w * 0.86, y: yTop + hgt * (0.5 + 0.42 * Math.abs(u) * droop) }); }
  }
  dabs.sort((a, b) => a.ord - b.ord);
  // 绕在树上的那根亮线，和线上的小星
  const turns = r.range(2.6, 3.8), ph = r.range(0, TAU), line = [];
  for (let i = 0; i <= 260; i++) { const s = i / 260, y = topY + 26 + s * (H - 18), half = (10 + wide * Math.pow(s, 0.85)) * 1.1, a = s * turns * TAU + ph; line.push([sx(y) + Math.sin(a) * half, y + Math.cos(a) * 9 * (0.4 + s), Math.cos(a)]); }
  const stars = []; for (let i = 0; i < r.int(6, 10); i++) { const p = line[r.int(30, 250)]; if (p[2] > -0.1) stars.push({ x: p[0] + r.range(-6, 6), y: p[1] + r.range(-6, 6), R: r.range(6, 11), rot: r.range(0, TAU), t0: 0.78 + r() * 0.16 }); }
  const dots = []; for (let i = 0; i < r.int(70, 110); i++) { const y = r.range(topY - 30, baseY + 30), s = clamp((y - topY) / H, 0, 1), sd = r.sign(); dots.push({ x: sx(y) + sd * (wide * s + 12) * r.range(0.2, 1.3), y, R: r.range(0.7, 2.3), a: r.range(0.3, 0.95), t0: r.range(0.3, 0.95) }); }
  const starPts = []; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, q = (k % 2 ? 11 : 25) * r.range(0.9, 1.1); starPts.push([Math.cos(a) * q, Math.sin(a) * q]); }
  const topX = sx(topY);

  function star5(g, x, y, R, rot) { g.beginPath(); for (let k = 0; k < 10; k++) { const a = rot + (k * Math.PI) / 5, q = k % 2 ? R * 0.44 : R; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); }
  function dab(g, d, p, col) { g.save(); g.translate(d.x, d.y); g.rotate(d.ang); g.globalAlpha = d.a * clamp(p * 1.6); g.drawImage(stamp(col, d.k), -d.L * 0.12, -d.W / 2, d.L * (0.25 + 0.75 * ease.outCubic(p)), d.W); g.restore(); }

  function draw(g, t, env = {}) {
    g.clearRect(0, 0, 600, 840);
    const gy = env.ground != null ? env.ground + 8 : baseY + 46;
    // 树身后面一团柔光
    const gl = clamp(t / 0.5);
    if (gl > 0) { const rg = g.createRadialGradient(cx, topY + H * 0.56, 10, cx, topY + H * 0.56, wide * 1.7); rg.addColorStop(0, P.c[3] + '30'); rg.addColorStop(1, P.c[3] + '00'); g.globalAlpha = gl; g.fillStyle = rg; g.fillRect(0, 60, 600, 720); }
    // 树干：几笔竖着刷下来，一直刷到地面
    const pt = clamp(t / 0.1);
    if (pt > 0) for (let k = 0; k < 7; k++) { const x = sx(baseY) + (k - 3) * 4.4, y0 = baseY - 34; dab(g, { x, y: y0, ang: Math.PI / 2 + (k - 3) * 0.035, L: (gy - y0) * 1.1, W: 15, k: k % 3, a: 0.9 }, pt, P.trunk[k % 2]); }
    // 没有雪地装饰时，脚下自己刷一摊雪
    if (env.ground == null && pt > 0) for (let k = 0; k < 18; k++) { const u = (k / 17) * 2 - 1; dab(g, { x: cx + u * 96 - 30, y: gy + 4 + Math.abs(u) * 7 + (k % 3) * 2, ang: (k % 2 ? 0.05 : -0.05), L: 74, W: 17, k: k % 3, a: 0.6 }, pt, k % 4 ? '#f4f2ea' : '#c9cdc4'); }
    for (const d of dabs) { const p = clamp((t - d.t0) / 0.12); if (p > 0) dab(g, d, p, P.c[d.ci]); }
    g.globalAlpha = 1;
    // 亮线：只画绕到正面的那一段，画两遍（宽的发光、细的实线）
    const pl = clamp((t - 0.6) / 0.3);
    if (pl > 0) {
      const n = Math.floor(line.length * pl); g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = P.line;
      for (const [w, a] of [[7, 0.16], [1.5, 0.95]]) { g.lineWidth = w; g.globalAlpha = a; g.beginPath(); let on = false; for (let i = 0; i < n; i++) { const [x, y, z] = line[i]; if (z > -0.12) { if (on) g.lineTo(x, y); else { g.moveTo(x, y); on = true; } } else on = false; } g.stroke(); }
      g.restore();
    }
    for (const d of dots) { const p = clamp((t - d.t0) / 0.06); if (p <= 0) continue; g.globalAlpha = d.a * p; g.fillStyle = '#fffdf2'; g.beginPath(); g.arc(d.x, d.y, d.R, 0, TAU); g.fill(); }
    for (const s of stars) { const p = clamp((t - s.t0) / 0.06); if (p <= 0) continue; g.globalAlpha = p; g.fillStyle = '#ffe566'; star5(g, s.x, s.y, s.R * ease.outBack(p), s.rot); g.fill(); g.globalAlpha = p * 0.6; g.fillStyle = '#fffbd0'; star5(g, s.x - 0.8, s.y - 0.8, s.R * 0.45, s.rot); g.fill(); }
    // 树顶那颗星：手画的，边不齐
    const ps = clamp((t - 0.86) / 0.14);
    if (ps > 0) {
      const e = ease.outBack(ps); g.save(); g.translate(topX, topY - 8); g.rotate((1 - e) * 0.7 - 0.06); g.scale(e, e); g.globalAlpha = 1;
      g.shadowColor = '#ffe9a0'; g.shadowBlur = 16; g.fillStyle = '#ffe27a'; g.beginPath(); starPts.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fill();
      g.shadowBlur = 0; g.globalAlpha = 0.5; g.fillStyle = '#fff7cf'; g.beginPath(); starPts.forEach(([x, y]) => g.lineTo(x * 0.5 - 2, y * 0.5 - 2)); g.closePath(); g.fill();
      g.restore();
    }
    g.globalAlpha = 1;
  }
  return { draw, hang, shape: { top: topY, base: baseY, wide, pow: 0.85, rigid: true, star: { x: topX, y: topY - 8 } }, idle: false, tilt: false, grow: 3.6 };
}
