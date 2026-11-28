// 手绘 · 笔刷扫出来的树：深色底上，一层一层用软毛笔刷从里往外扫，每一笔都看得见刷毛；绕一圈发亮的细线，撒几颗星。
import { rng, clamp, ease, TAU } from '../core.js';

// 三套颜色，由种子挑：从最暗的底色到最亮的笔尖
const PALS = [
  { name: '青柠', c: ['#1c4420', '#34701f', '#6fa826', '#b9d936', '#f0f48c'], line: '#f7f07a', trunk: ['#4a2f1c', '#6b4526'] },
  { name: '松绿', c: ['#12281b', '#1d4a30', '#2f6f45', '#5a9a62', '#a7cf93'], line: '#ffe9a0', trunk: ['#3d2616', '#5e3c22'] },
  { name: '雪白', c: ['#3d4d42', '#8ea393', '#d4dfd3', '#f1f5ee', '#ffffff'], line: '#ffe58a', trunk: ['#4a3626', '#6a4d36'] },
  { name: '奶白', c: ['#6d5148', '#b8958a', '#ecd2c2', '#fbeee3', '#ffffff'], line: '#ffe8ae', trunk: ['#5b4130', '#80603f'] },
  { name: '暖金', c: ['#5e3f10', '#a9781c', '#e2ae34', '#f7d96e', '#fff4c4'], line: '#fff2b6', trunk: ['#4c3420', '#725231'] },
  { name: '酒红', c: ['#3d0f14', '#6e1a22', '#a4262b', '#d15a4e', '#f2a892'], line: '#ffe0a0', trunk: ['#3a2418', '#5a3a26'] },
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
  const wrapKind = r.pick(['line', 'tinsel', 'tinsel', 'both']);
  const F = { line: wrapKind !== 'tinsel', tinsel: wrapKind !== 'line', bow: r() < 0.4, orn: r.pick(['none', 'balls', 'balls', 'glass', 'canes', 'mixed']), gifts: r() < 0.55 };
  const tins = []; if (F.tinsel) for (let i = 8; i < line.length; i += 2) { const [x, y, z] = line[i]; if (z < -0.1) continue; const turn = Math.floor((i / 260) * turns); for (let k = 0; k < 2; k++) tins.push({ x: x + r.range(-5, 5), y: y + r.range(-4, 6), ang: r.range(0, TAU), L: r.range(16, 28), W: r.range(7, 11), k: r.int(0, 2), a: r.range(0.6, 0.95), col: turn % 2 ? '#f3dc8c' : '#fffdf4', i }); }
  const orns = []; if (F.orn !== 'none') { const pool = hang.slice(), want = r.int(6, 11); for (let i = pool.length - 1; i > 0; i--) { const j = r.int(0, i); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    for (const p of pool) { if (orns.length >= want) break; if (orns.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > 46)) orns.push({ x: p.x, y: p.y - r.range(4, 24), R: r.range(6, 9.5), kind: F.orn === 'mixed' ? r.pick(['ball', 'glass', 'cane']) : { balls: 'ball', glass: 'glass', canes: 'cane' }[F.orn], c: r.pick(['#c8352e', '#e9c877', '#fffaf0']), rot: r.range(-0.5, 0.5), t0: 0.76 + orns.length * 0.015 }); } }
  const boxes = F.gifts ? [-1, 1, r.sign() * 1.9].slice(0, r.int(2, 3)).map((sd) => ({ dx: sd * r.range(46, 62), w: r.range(34, 46), h: r.range(26, 36), c: r.pick(['#b3312a', '#2f6a4a', '#f3ead6']), rot: r.range(-0.1, 0.1) })) : [];
  const traits = [P.name, F.tinsel ? '缠彩带' : '绕亮线', F.bow ? '顶上蝴蝶结' : '', { none: '', balls: '挂彩球', glass: '挂玻璃球', canes: '挂拐杖糖', mixed: '挂满小东西' }[F.orn], F.gifts ? '树下有礼物' : ''].filter(Boolean);
  const topX = sx(topY);

  function star5(g, x, y, R, rot) { g.beginPath(); for (let k = 0; k < 10; k++) { const a = rot + (k * Math.PI) / 5, q = k % 2 ? R * 0.44 : R; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); }
  function dab(g, d, p, col) { g.save(); g.translate(d.x, d.y); g.rotate(d.ang); g.globalAlpha = d.a * clamp(p * 1.6); g.drawImage(stamp(col, d.k), -d.L * 0.12, -d.W / 2, d.L * (0.25 + 0.75 * ease.outCubic(p)), d.W); g.restore(); }

  function ornDraw(g, o, sc) {
    g.save(); g.translate(o.x, o.y); g.rotate(o.rot); g.scale(sc, sc);
    if (o.kind === 'cane') { g.lineCap = 'round'; g.lineWidth = 4.6; const pth = () => { g.beginPath(); g.moveTo(0, 13); g.lineTo(0, -6); g.arc(5, -6, 5, Math.PI, 0); }; g.strokeStyle = '#fffaf0'; pth(); g.stroke(); g.strokeStyle = '#c8352e'; g.setLineDash([4, 4]); pth(); g.stroke(); g.setLineDash([]); }
    else if (o.kind === 'glass') { g.fillStyle = 'rgba(255,255,255,.16)'; g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, o.R * 1.25, 0, TAU); g.fill(); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, o.R * 0.85, Math.PI * 1.05, Math.PI * 1.5); g.stroke(); }
    else { g.fillStyle = o.c; g.beginPath(); g.arc(0, 0, o.R, 0, TAU); g.fill(); g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.arc(1.2, 1.6, o.R * 0.92, 0.1, Math.PI * 0.9); g.fill(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(-o.R * 0.35, -o.R * 0.4, o.R * 0.3, o.R * 0.2, -0.6, 0, TAU); g.fill(); }
    g.restore();
  }
  function bowDraw(g, e) {
    g.save(); g.translate(topX, topY + 18); g.scale(e, e); g.fillStyle = '#b3261f';
    for (const d of [-1, 1]) { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(d * 14, -22, d * 40, -20, d * 34, 2); g.bezierCurveTo(d * 30, 16, d * 10, 10, 0, 0); g.fill(); g.beginPath(); g.moveTo(0, 2); g.quadraticCurveTo(d * 12, 20, d * 20, 36); g.lineTo(d * 8, 30); g.closePath(); g.fill(); }
    g.fillStyle = '#7a1a16'; g.beginPath(); g.arc(0, 1, 5.5, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.25)'; for (const d of [-1, 1]) { g.beginPath(); g.ellipse(d * 22, -9, 9, 4, d * 0.4, 0, TAU); g.fill(); }
    g.restore();
  }
  function boxDraw(g, b, gy, p) {
    g.save(); g.translate(sx(baseY) + b.dx, gy - 2); g.rotate(b.rot); g.globalAlpha = clamp(p * 2); const h = b.h * ease.outBack(p);
    g.fillStyle = b.c; g.fillRect(-b.w / 2, -h, b.w, h); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(-b.w / 2, -h, b.w * 0.26, h);
    g.fillStyle = '#e2c273'; g.fillRect(-3, -h, 6, h); g.fillRect(-b.w / 2, -h * 0.62, b.w, 5); for (const d of [-1, 1]) { g.beginPath(); g.ellipse(d * 7, -h - 4, 7, 4.5, d * 0.5, 0, TAU); g.fill(); }
    g.restore();
  }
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
    if (pl > 0 && F.line) {
      const n = Math.floor(line.length * pl); g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = P.line;
      for (const [w, a] of [[7, 0.16], [1.5, 0.95]]) { g.lineWidth = w; g.globalAlpha = a; g.beginPath(); let on = false; for (let i = 0; i < n; i++) { const [x, y, z] = line[i]; if (z > -0.12) { if (on) g.lineTo(x, y); else { g.moveTo(x, y); on = true; } } else on = false; } g.stroke(); }
      g.restore();
    }
    if (F.tinsel && pl > 0) { const lim = line.length * pl; for (const q of tins) { if (q.i > lim) break; dab(g, q, 1, q.col); } g.globalAlpha = 1; }
    for (const o2 of orns) { const p = clamp((t - o2.t0) / 0.07); if (p > 0) { g.globalAlpha = 1; ornDraw(g, o2, ease.outBack(p)); } }
    if (boxes.length) { const pb = clamp((t - 0.82) / 0.14); if (pb > 0) for (const b of boxes) boxDraw(g, b, gy, pb); g.globalAlpha = 1; }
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
    if (F.bow && ps > 0) { g.globalAlpha = 1; bowDraw(g, ease.outBack(ps)); }
    g.globalAlpha = 1;
  }
  return { draw, hang, traits, shape: { top: topY, base: baseY, wide, pow: 0.85, rigid: true, star: { x: topX, y: topY - 8 } }, idle: false, tilt: false, grow: 3.6 };
}
