// 初雪 · 雪花堆成的树：牛皮纸上用白墨水画的几十片雪花，每一片的形状都是算出来的，没有两片一样。
import { rng, clamp, ease, TAU } from '../core.js';


function makeFlake(r, R) {
  // 一条臂上的线段（单位长度），画的时候转 6 次
  const segs = [];
  const nb = r.int(2, 4);
  const ang = (r.pick([45, 60, 60, 60, 72]) * Math.PI) / 180;
  for (let i = 0; i < nb; i++) {
    const p = 0.26 + (0.62 * (i + r.range(0.2, 0.8))) / nb;
    const L = r.range(0.16, 0.4) * (1 - p * 0.45);
    for (const s of [-1, 1]) segs.push([0, -p, Math.sin(ang) * L * s, -p - Math.cos(ang) * L]);
  }
  return { R, segs, tip: r.pick(['none', 'dot', 'diamond', 'v', 'dot']), core: r.pick(['hex', 'dot', 'ring', 'star', 'none']), w: r.range(1.05, 1.75) * (R > 22 ? 1.1 : 0.9), rot: r.range(0, TAU / 6), ph: r.range(0, TAU), dbl: R > 20 && r() < 0.35 };
}

function drawFlake(g, f, p, wob) {
  const R = f.R;
  g.save(); g.rotate(f.rot + (1 - p) * 0.9 + wob); g.scale(R * p, R * p);
  g.lineWidth = f.w / (R * Math.max(p, 0.2)); g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath();
  for (let k = 0; k < 6; k++) {
    g.rotate(TAU / 6);
    g.moveTo(0, f.core === 'ring' ? -0.16 : 0); g.lineTo(0, -1);
    if (f.dbl) { g.moveTo(0.05, -0.2); g.lineTo(0.05, -0.8); }
    for (const s of f.segs) { g.moveTo(s[0], s[1]); g.lineTo(s[2], s[3]); }
    if (f.tip === 'v') { g.moveTo(-0.09, -0.9); g.lineTo(0, -1); g.lineTo(0.09, -0.9); }
    if (f.tip === 'diamond') { g.moveTo(0, -1); g.lineTo(0.06, -1.08); g.lineTo(0, -1.16); g.lineTo(-0.06, -1.08); g.closePath(); }
    if (f.core === 'hex') { g.moveTo(0, -0.2); g.lineTo(0.173, -0.1); }
    if (f.core === 'star') { g.moveTo(0, 0); g.lineTo(0.09, -0.16); g.lineTo(0, -0.3); }
  }
  g.stroke();
  if (f.core === 'ring') { g.beginPath(); g.arc(0, 0, 0.16, 0, TAU); g.stroke(); }
  if (f.tip === 'dot') { for (let k = 0; k < 6; k++) { g.rotate(TAU / 6); g.beginPath(); g.arc(0, -1.07, 0.045 + f.w * 0.012, 0, TAU); g.fill(); } }
  if (f.core === 'dot') { g.beginPath(); g.arc(0, 0, 0.075, 0, TAU); g.fill(); }
  g.restore();
}

export function snowTree(seed, o = {}) {
  const WHITE = o.dark === false ? '#1f5a41' : '#fdfaf1';
  const r = rng(seed);
  const cx = 300, baseY = 648, topY = 204, H = baseY - topY;
  const wide = r.range(165, 215);
  const big = r.range(22, 31), small = r.range(8, 11);
  const flakes = [];
  const fits = (x, y, R) => flakes.every((f) => Math.hypot(f.x - x, f.y - y) > (f.R + R) * 0.93);
  for (let pass = 0; pass < 3; pass++) {
    const tries = [220, 500, 900][pass];
    for (let i = 0; i < tries; i++) {
      const s = Math.pow(r(), 0.62);
      const R = pass === 0 ? r.range(big * 0.75, big) * (0.7 + 0.4 * s) : pass === 1 ? r.range(small * 1.3, big * 0.6) : r.range(small * 0.55, small);
      const half = 6 + wide * s - R * 0.75;
      if (half < 0) continue;
      const x = cx + r.range(-1, 1) * half, y = topY + 14 + s * (H - 14);
      if (y + R > baseY + 6) continue;
      if (fits(x, y, R)) flakes.push({ x, y, ...makeFlake(r, R) });
    }
  }
  flakes.sort((a, b) => a.y - b.y);
  flakes.forEach((f, i) => { f.t0 = 0.06 + 0.68 * (i / flakes.length) + r.range(0, 0.04); });
  const top = { x: cx, y: topY - 14, ...makeFlake(rng(seed ^ 77), 26), w: 2, tip: 'dot', core: 'star', dbl: true };
  const hang = flakes.filter((f) => f.R > 14).map((f) => ({ x: f.x, y: f.y + f.R * 0.9 }));
  // 红果子、金点
  const berries = [];
  for (let i = 0; i < r.int(7, 12); i++) {
    const s = r.range(0.2, 0.98), half = wide * s * 0.9;
    berries.push({ x: cx + r.range(-1, 1) * half, y: topY + s * H, r: r.range(3, 4.8), c: r() < 0.7 ? '#b9322b' : '#d6a94e', t0: 0.78 + r() * 0.16 });
  }
  // 周围飘的雪
  const dots = [];
  for (let i = 0; i < r.int(46, 70); i++) {
    const y = r.range(96, 716), half = 16 + wide * clamp((y - topY) / H, 0, 1.05);
    const x = cx + r.sign() * (half + r.range(16, 170));
    if (x < 44 || x > 556) continue;
    dots.push({ x, y, r: r.range(0.9, 2.4), a: r.range(0.45, 0.95), ph: r.range(0, TAU), t0: r.range(0.1, 0.9) });
  }

  function draw(g, t, env = {}) {
    const time = env.time || 0;
    g.clearRect(0, 0, 600, 840);
    g.strokeStyle = WHITE; g.fillStyle = WHITE;
    // 树干和树脚下的雪堆：实心的，和雪花一个颜色；树干上刻三道木纹
    const pt = clamp(t / 0.1);
    if (pt > 0) {
      const e = ease.outCubic ? ease.outCubic(pt) : pt, ty = baseY + 2, th = 46 * e;
      g.globalAlpha = 1;
      g.beginPath(); g.moveTo(cx - 9, ty); g.lineTo(cx + 9, ty); g.quadraticCurveTo(cx + 10, ty + th * 0.6, cx + 15, ty + th); g.lineTo(cx - 15, ty + th); g.quadraticCurveTo(cx - 10, ty + th * 0.6, cx - 9, ty); g.closePath(); g.fill();
      g.save(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 1.5; g.lineCap = 'round'; g.globalAlpha = 0.75;
      for (const [x0, y0, len] of [[-3.5, 8, 15], [2.5, 4, 11], [5.5, 20, 13]]) { if (y0 + len > th) continue; g.beginPath(); g.moveTo(cx + x0, ty + y0); g.quadraticCurveTo(cx + x0 + 1.2, ty + y0 + len / 2, cx + x0 - 0.4, ty + y0 + len); g.stroke(); }
      g.restore();
      // 雪堆：三个圆弧叠成一小堆，盖住树干的脚
      const my = baseY + 46, w = 118 * e;
      g.globalAlpha = e; g.beginPath(); g.moveTo(cx - w, my + 9);
      g.bezierCurveTo(cx - w * 0.78, my - 9, cx - w * 0.36, my - 13, cx - w * 0.16, my - 5);
      g.bezierCurveTo(cx - w * 0.04, my - 14, cx + w * 0.3, my - 17, cx + w * 0.46, my - 6);
      g.bezierCurveTo(cx + w * 0.66, my - 11, cx + w * 0.9, my - 3, cx + w, my + 9);
      g.closePath(); g.fill();
    }
    for (const d of dots) {
      const p = clamp((t - d.t0) / 0.08); if (p <= 0) continue;
      g.globalAlpha = d.a * p * (0.75 + 0.25 * Math.sin(time * 1.1 + d.ph));
      g.beginPath(); g.arc(d.x, d.y + Math.sin(time * 0.5 + d.ph) * 1.5, d.r, 0, TAU); g.fill();
    }
    for (const f of flakes) {
      const p = clamp((t - f.t0) / 0.13); if (p <= 0) continue;
      g.globalAlpha = clamp(p * 2.5) * (f.R < 11 ? 0.85 : 1);
      g.save(); g.translate(f.x, f.y); drawFlake(g, f, ease.outBack(p, 1.3), Math.sin(time * 0.35 + f.ph) * 0.07); g.restore();
    }
    for (const b of berries) {
      const p = clamp((t - b.t0) / 0.07); if (p <= 0) continue;
      const R = b.r * ease.outBack(p);
      g.globalAlpha = 1; g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, R, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.arc(b.x - R * 0.3, b.y - R * 0.3, R * 0.3, 0, TAU); g.fill();
      g.fillStyle = WHITE;
    }
    const ps = clamp((t - 0.86) / 0.14);
    if (ps > 0) { g.globalAlpha = 1; g.save(); g.translate(top.x, top.y); drawFlake(g, top, ease.outBack(ps), time * 0.12); g.restore(); }
    g.globalAlpha = 1;
  }
  return { draw, hang, shape: { top: topY, base: baseY, wide, pow: 1 }, idle: true, tilt: false, grow: 3.4 };
}
