// 素笺 · 墨线松枝：一棵钢笔淡彩的冷杉。主干往上长，枝一层层抽出来，松针最后冒出来。
import { rng, clamp, lerp, ease, TAU } from '../core.js';

export function inkTree(seed, o = {}) {
  const INK = o.ink || '#1f3327';
  const r = rng(seed);
  const cx = 300, baseY = 672, topY = 176, H = baseY - topY;
  const P = {
    tiers: r.int(10, 20),
    wide: r.range(128, 230),
    droop: r.range(-0.14, 0.54),
    lift: r.range(0, 0.62),
    needle: r.range(9.5, 13.5),
    dens: r.range(1.25, 1.6),
    lean: r.range(-0.035, 0.035),
    profile: r.range(0.82, 1.25),
    wob: r.range(1.5, 4.5), ph: r.range(0, TAU),
    hue: r.pick([[58, 104, 74], [70, 110, 66], [46, 96, 80], [84, 112, 62]]),
    orn: r.pick([['#b3312a', '#c8963a', '#7f2622'], ['#c8963a', '#e3c27a', '#b3312a'], ['#b3312a', '#b3312a', '#f3ead8']]),
  };
  const trunkAt = (s) => [cx + P.lean * H * s + Math.sin(s * 3.1 + P.ph) * P.wob * s, baseY - H * s];

  // 所有笔画：{pts:[[x,y]...], w0,w1, a, t0, dur}
  const strokes = [];   // 主干、枝、细枝
  const needles = [];   // 两点短线 [x0,y0,x1,y1,t0,bucket]
  const hang = [];
  const TR = 0.34;      // 主干用掉的生长时间
  // 主干
  { const pts = []; for (let i = 0; i <= 40; i++) pts.push(trunkAt(i / 40)); strokes.push({ pts, w0: 5.2, w1: 1.1, a: 1, t0: 0, dur: TR }); }
  // 根部几笔
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (0.5 + r.range(-0.42, 0.42)), L = r.range(8, 18);
    strokes.push({ pts: [[cx + r.range(-3, 3), baseY - 2], [cx + Math.cos(a) * L * 1.6, baseY + Math.abs(Math.sin(a)) * 3 + 1]], w0: 1.6, w1: 0.5, a: 0.8, t0: 0, dur: 0.05 });
  }

  const addNeedles = (pts, t0, dur, len, sideBias, fromU = 0.12) => {
    let acc = 0; const step = 3.3 / P.dens;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      const seg = Math.hypot(x1 - x0, y1 - y0); const ang = Math.atan2(y1 - y0, x1 - x0);
      let d = step - acc;
      while (d < seg) {
        const u = (i - 1 + d / seg) / (pts.length - 1);
        if (u > fromU) {
          const x = x0 + (x1 - x0) * (d / seg), y = y0 + (y1 - y0) * (d / seg);
          for (const sd of [-1, 1]) {
            if (r() < 0.06) continue;
            const a = ang + sd * r.range(0.55, 1.05) * sideBias;
            const L = len * r.range(0.55, 1.1) * (1 - u * 0.35);
            needles.push([x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, t0 + dur * u + r.range(0.01, 0.07), r() < 0.3 ? 0 : r() < 0.6 ? 1 : 2]);
          }
        }
        d += step;
      }
      acc = seg - (d - step);
    }
  };

  const N = P.tiers;
  for (let i = 0; i < N; i++) {
    const s0 = 0.07 + 0.87 * Math.pow(i / (N - 1), 0.92);
    for (const side of [-1, 1]) {
      const s = clamp(s0 + r.range(-0.016, 0.016), 0.04, 0.95);
      const [bx, by] = trunkAt(s);
      const reach = (P.wide * Math.pow(1 - s, P.profile) + 16) * r.range(0.88, 1.08);
      const dr = P.droop * r.range(0.8, 1.2), lf = P.lift * r.range(0.7, 1.3);
      const p0 = [bx, by], p1 = [bx + side * reach * 0.38, by + reach * dr * 0.95],
        p2 = [bx + side * reach * 0.78, by + reach * dr * 1.05], p3 = [bx + side * reach, by + reach * dr * (1 - lf * 1.7)];
      const pts = [];
      for (let k = 0; k <= 18; k++) {
        const u = k / 18, m = 1 - u;
        pts.push([m * m * m * p0[0] + 3 * m * m * u * p1[0] + 3 * m * u * u * p2[0] + u * u * u * p3[0],
          m * m * m * p0[1] + 3 * m * m * u * p1[1] + 3 * m * u * u * p2[1] + u * u * u * p3[1]]);
      }
      const t0 = TR * s + r.range(0, 0.02), dur = 0.2 + reach / 1400;
      const wk = 1 - s * 0.55;
      strokes.push({ pts, w0: 2.3 * wk, w1: 0.55, a: 1, t0, dur });
      addNeedles(pts, t0, dur, P.needle * (0.75 + 0.25 * wk), 1);
      hang.push({ x: p3[0], y: p3[1] });
      if (reach > 60) { const m = pts[11]; hang.push({ x: m[0], y: m[1] }); }
      // 细枝
      const nt = Math.max(1, Math.round(reach / 19));
      for (let j = 0; j < nt; j++) {
        const u = 0.28 + 0.62 * (j + r.range(0.2, 0.8)) / nt;
        const k = Math.min(17, Math.floor(u * 18));
        const [x, y] = pts[k], [xn, yn] = pts[k + 1];
        const ang = Math.atan2(yn - y, xn - x) + (j % 2 ? 1 : -1) * r.range(0.45, 0.85) * (side);
        const L = reach * r.range(0.22, 0.42) * (1 - u * 0.45);
        const tp = [];
        for (let q = 0; q <= 6; q++) { const v = q / 6; tp.push([x + Math.cos(ang) * L * v, y + Math.sin(ang) * L * v + v * v * L * 0.12]); }
        const tt0 = t0 + dur * u;
        strokes.push({ pts: tp, w0: 1.0 * wk, w1: 0.4, a: 0.9, t0: tt0, dur: 0.09 });
        addNeedles(tp, tt0, 0.09, P.needle * 0.8, 1, 0.05);
      }
    }
  }
  // 顶梢
  { const [tx, ty] = trunkAt(1); addNeedles([[tx, ty + 46], [tx, ty + 4]], TR * 0.96, 0.05, P.needle * 0.8, 0.8, 0); }

  // 淡彩：很多小团叠出一片不规则的绿，中间深、边上淡
  const washes = [];
  const nw = r.int(34, 46);
  for (let i = 0; i < nw; i++) {
    const s = 0.04 + 0.86 * Math.pow(r(), 0.8);
    const [x, y] = trunkAt(s);
    const half = P.wide * Math.pow(1 - s, P.profile) + 14;
    const off = r.gauss() * 0.55;
    const rad = r.range(26, 58) * (0.6 + 0.6 * (1 - s));
    washes.push({ x: x + off * half, y: y + Math.abs(off) * half * P.droop * 0.9 + r.range(-8, 18), rx: rad * r.range(0.9, 1.5), ry: rad * r.range(0.6, 1), rot: r.range(-0.5, 0.5), a: r.range(0.035, 0.075), t0: 0.12 + 0.5 * s + r.range(0, 0.1) });
  }
  for (let i = 0; i < 5; i++) { // 几处颜色积起来的地方
    const s = r.range(0.1, 0.75); const [x, y] = trunkAt(s); const half = P.wide * Math.pow(1 - s, P.profile);
    washes.push({ x: x + r.range(-0.5, 0.5) * half, y: y + r.range(0, 24), rx: r.range(16, 30), ry: r.range(12, 22), rot: r.range(-1, 1), a: r.range(0.07, 0.12), t0: 0.3 + 0.5 * s });
  }
  // 挂件：几颗小果子
  const orns = [];
  const pool = hang.filter((h) => h.y < baseY - 24 && h.y > topY + 50);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  for (const h of pool) {
    if (orns.length >= r.int(6, 9)) break;
    if (orns.every((o) => Math.hypot(o.x - h.x, o.y - h.y) > 62)) orns.push({ x: h.x, y: h.y, rad: r.range(4.5, 7.5), c: r.pick(P.orn), s: r.range(5, 11), t0: 0.8 + 0.15 * r() });
  }
  let tmax = 0;
  for (const s of strokes) tmax = Math.max(tmax, s.t0 + s.dur);
  for (const n of needles) tmax = Math.max(tmax, n[4] + 0.05);
  const K = 0.8 / tmax; // 笔画在 0–0.8 画完，剩下给挂件和星星
  for (const s of strokes) { s.t0 *= K; s.dur *= K; }
  for (const n of needles) n[4] *= K;
  
  const ND = 0.045 * K + 0.02;
  const [sx, sy] = trunkAt(1);

  function taper(g, s, p) {
    const pts = s.pts, n = pts.length - 1, upto = p * n;
    g.strokeStyle = INK; g.lineCap = 'round'; g.globalAlpha = s.a;
    for (let i = 0; i < n && i < upto; i++) {
      const f = Math.min(1, upto - i);
      const a = pts[i], b = pts[i + 1];
      g.lineWidth = lerp(s.w0, s.w1, (i + 0.5) / n);
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f); g.stroke();
    }
  }
  function star(g, x, y, R, rot) {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = rot - Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * 0.42 : R; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath();
  }

  function draw(g, t) {
    g.clearRect(0, 0, 600, 840);
    // 淡彩
    g.save(); g.globalCompositeOperation = 'multiply';
    for (const w of washes) {
      const p = clamp((t - w.t0) / 0.3); if (p <= 0) continue;
      const e = ease.outCubic(p), [cr, cg, cb] = P.hue;
      g.save(); g.translate(w.x, w.y); g.rotate(w.rot); g.scale(w.rx * (0.55 + 0.45 * e), w.ry * (0.55 + 0.45 * e));
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      const a = w.a * e;
      gr.addColorStop(0, `rgba(${cr},${cg},${cb},${a})`); gr.addColorStop(0.5, `rgba(${cr},${cg},${cb},${a * 0.8})`);
      gr.addColorStop(0.82, `rgba(${cr - 10},${cg - 6},${cb - 8},${a * 0.5})`); gr.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore();
    }
    // 地上一抹
    { const p = clamp(t / 0.25); const gr = g.createRadialGradient(cx, baseY + 6, 0, cx, baseY + 6, 150);
      gr.addColorStop(0, `rgba(96,88,70,${0.16 * p})`); gr.addColorStop(1, 'rgba(96,88,70,0)');
      g.save(); g.translate(0, baseY + 6); g.scale(1, 0.09); g.translate(0, -(baseY + 6)); g.fillStyle = gr; g.fillRect(cx - 160, baseY - 150, 320, 310); g.restore(); }
    g.restore();
    // 松针，分三档粗细一起画
    g.strokeStyle = INK; g.lineCap = 'round';
    const W = [0.55, 0.78, 1.0], A = [0.55, 0.78, 0.95];
    for (let b = 0; b < 3; b++) {
      g.beginPath(); g.lineWidth = W[b]; g.globalAlpha = A[b];
      for (const n of needles) {
        if (n[5] !== b) continue;
        const p = (t - n[4]) / ND; if (p <= 0) continue;
        const f = p >= 1 ? 1 : ease.outQuad(p);
        g.moveTo(n[0], n[1]); g.lineTo(n[0] + (n[2] - n[0]) * f, n[1] + (n[3] - n[1]) * f);
      }
      g.stroke();
    }
    for (const s of strokes) { const p = (t - s.t0) / s.dur; if (p > 0) taper(g, s, p >= 1 ? 1 : ease.outCubic(p)); }
    g.globalAlpha = 1;
    // 小果子
    for (const o of orns) {
      const p = clamp((t - o.t0) / 0.08); if (p <= 0) continue;
      const e = ease.outBack(p);
      g.strokeStyle = INK; g.globalAlpha = 0.7; g.lineWidth = 0.6; g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(o.x, o.y + o.s * e); g.stroke();
      g.globalAlpha = 1; const y = o.y + o.s + o.rad * 0.9, R = o.rad * e;
      g.fillStyle = o.c; g.beginPath(); g.arc(o.x, y, R, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,.42)'; g.beginPath(); g.arc(o.x - R * 0.32, y - R * 0.34, R * 0.3, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(31,51,39,.55)'; g.lineWidth = 0.6; g.beginPath(); g.arc(o.x, y, R, 0.4, TAU - 0.9); g.stroke();
    }
    // 树顶的星
    const ps = clamp((t - 0.88) / 0.12);
    if (ps > 0) {
      const e = ease.outBack(ps);
      g.save(); g.translate(sx, sy - 13); g.rotate((1 - e) * -0.6); g.scale(e, e);
      g.fillStyle = '#d2a548'; star(g, 0, 0, 15, 0.06); g.fill();
      g.fillStyle = 'rgba(255,246,214,.5)'; star(g, -1.5, -1.5, 7.5, 0.06); g.fill();
      g.strokeStyle = INK; g.lineWidth = 0.9; g.lineJoin = 'round'; star(g, 0.6, 0.4, 15.4, 0.03); g.stroke();
      g.restore();
    }
  }
  return { draw, hang, shape: { top: topY, base: baseY, wide: P.wide, pow: P.profile, star: { x: sx, y: sy - 13 } }, idle: false, tilt: false, grow: 3.6 };
}
