// 烫金 · 弦线：几层金线绷出来的圆锥，像弦线画，也像烫金工艺。树是立体的，卡片一斜它就转，金色跟着流动。
import { rng, clamp, lerp, ease, TAU } from '../core.js';

let foilImg = null;
export function foilSheen(g, tx = 0, time = 0) {   // 一道斜着扫过去的光，只落在已经印了金的地方
  g.save(); g.globalCompositeOperation = 'source-atop';
  const x = 300 + Math.sin(time * 0.45) * 420 + tx * 260, gr = g.createLinearGradient(x - 150, 0, x + 150, 320);
  gr.addColorStop(0, 'rgba(255,250,225,0)'); gr.addColorStop(0.5, 'rgba(255,250,225,.6)'); gr.addColorStop(1, 'rgba(255,250,225,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 600, 840); g.restore();
}
export function foilGradient(g, tx = 0, ty = 0, x0 = 0, y0 = 0, x1 = 600, y1 = 840) {
  if (!foilImg && typeof Image !== 'undefined') { foilImg = new Image(); foilImg.onload = () => window.dispatchEvent(new Event('foil-ready')); foilImg.src = 'assets/foil.webp'; }
  if (foilImg && foilImg.complete && foilImg.naturalWidth) {
    const p = g.createPattern(foilImg, 'repeat');
    if (p.setTransform) p.setTransform(new DOMMatrix().translate(tx * 80 + x0, ty * 50 + y0).scale(0.4));
    return p;
  }
  const sh = tx * 260 + ty * 120;
  const gr = g.createLinearGradient(x0 + sh - 200, y0, x1 + sh + 200, y1);
  const st = [[0, '#a67c30'], [0.1, '#e0bd68'], [0.2, '#fff4c8'], [0.3, '#d4a94a'], [0.42, '#a67c30'], [0.55, '#ecd083'], [0.63, '#fffbe0'], [0.72, '#d8b055'], [0.86, '#a67c30'], [1, '#e6c675']];
  for (const [o, c] of st) gr.addColorStop(o, c);
  return gr;
}

export function foilTree(seed) {
  const r = rng(seed);
  const cx = 300, baseY = 652, topY = 186, H = baseY - topY;
  const K = r.int(3, 5);
  const wide = r.range(150, 205);
  const ky = r.range(0.2, 0.3);            // 圆环压扁的程度（俯视角）
  const weave = r() < 0.55;                // 双向交叉
  const tiers = [];
  // 每层的上下沿：越往下越高、越宽，上下层咬一截
  const hs = []; let sum = 0;
  for (let k = 0; k < K; k++) { const h = 1 + k * r.range(0.25, 0.5); hs.push(h); sum += h; }
  let y = topY;
  for (let k = 0; k < K; k++) {
    const h = (hs[k] / sum) * H * 1.18;
    const y0 = y - (k ? h * 0.2 : 0), y1 = Math.min(baseY, y0 + h);
    const rb = wide * Math.pow((k + 1) / K, r.range(0.8, 1.05));
    const rt = k ? tiers[k - 1].rb * r.range(0.22, 0.4) : 0;
    tiers.push({ y0, y1, rt, rb, n: r.int(20, 30) + k * r.int(5, 8), twist: r.sign() * r.range(0.7, 1.9), ph: r.range(0, TAU) });
    y = y1 - (y1 - y0) * 0.02;
  }
  tiers[K - 1].y1 = baseY;
  const hang = [];
  for (const T of tiers) for (const a of [-0.9, -0.45, 0.45, 0.9]) hang.push({ x: cx + T.rb * a, y: T.y1 + T.rb * ky * Math.sqrt(1 - a * a) });
  // 周围撒的小金点
  const dots = [];
  for (let i = 0; i < r.int(26, 40); i++) {
    const yy = r.range(120, 700), half = 30 + wide * clamp((yy - topY) / H, 0, 1);
    const xx = cx + r.sign() * (half + r.range(22, 150));
    if (xx < 50 || xx > 550) continue;
    dots.push({ x: xx, y: yy, s: r.range(0.9, 2.6), star: r() < 0.28, ph: r.range(0, TAU) });
  }
  const order = []; let total = 0;
  for (let k = K - 1; k >= 0; k--) { order.push({ k, from: total }); total += tiers[k].n; }

  function draw(g, t, env = {}) {
    const tx = env.tx || 0, ty = env.ty || 0, time = env.time || 0;
    const rot = time * 0.16 + tx * 1.1;
    g.clearRect(0, 0, 600, 840);
    const gold = foilGradient(g, tx, ty);
    g.strokeStyle = gold; g.fillStyle = gold; g.lineCap = 'round';
    // 底座
    const pb = clamp(t / 0.08);
    if (pb > 0) {
      g.globalAlpha = 1; g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx, baseY); g.lineTo(cx, baseY + 34 * pb); g.stroke();
      g.lineWidth = 1.2; g.beginPath(); g.ellipse(cx, baseY + 36, 34 * pb, 34 * pb * ky, 0, 0, TAU); g.stroke();
      g.beginPath(); g.ellipse(cx, baseY + 36, 20 * pb, 20 * pb * ky, 0, 0, TAU); g.stroke();
    }
    const T0 = 0.06, T1 = 0.86;
    const prog = clamp((t - T0) / (T1 - T0)) * total;
    for (const pass of [0, 1]) {               // 先画背面的线，再画正面的
      for (const o of order) {
        const T = tiers[o.k];
        const done = clamp(prog - o.from, 0, T.n);
        if (done <= 0) continue;
        const hp = clamp(done / T.n);
        if (pass === 1) { // 圆环
          g.globalAlpha = 0.95; g.lineWidth = 1.25;
          g.beginPath(); g.ellipse(cx, T.y1, T.rb, T.rb * ky, 0, -Math.PI / 2, -Math.PI / 2 + TAU * hp); g.stroke();
          if (T.rt > 2) { g.lineWidth = 0.9; g.beginPath(); g.ellipse(cx, T.y0, T.rt, T.rt * ky, 0, -Math.PI / 2, -Math.PI / 2 + TAU * hp); g.stroke(); }
        }
        const fams = weave ? [1, -1] : [1];
        for (const f of fams) {
          const path = new Path2D();
          for (let i = 0; i < done; i++) {
            const lp = clamp(done - i);
            const a0 = (i / T.n) * TAU + T.ph + rot * f * (weave ? 1 : 1), a1 = a0 + T.twist * f;
            const front = Math.sin((a0 + a1) / 2) > 0;
            if ((pass === 1) !== front) continue;
            const x0 = cx + Math.cos(a0) * T.rt, y0 = T.y0 + Math.sin(a0) * T.rt * ky;
            const x1 = cx + Math.cos(a1) * T.rb, y1 = T.y1 + Math.sin(a1) * T.rb * ky;
            path.moveTo(x0, y0); path.lineTo(lerp(x0, x1, lp), lerp(y0, y1, lp));
          }
          g.lineWidth = pass ? 1.35 : 0.8;
          if (pass) { g.save(); g.translate(0.7, 0.9); g.globalAlpha = 0.5; g.strokeStyle = '#06140d'; g.stroke(path); g.restore(); }
          g.globalAlpha = pass ? 1 : 0.36; g.stroke(path);
        }
        if (pass === 1) { // 下沿一圈小珠
          g.globalAlpha = 1;
          for (let i = 0; i < done; i++) {
            const a1 = (i / T.n) * TAU + T.ph + rot + T.twist;
            if (Math.sin(a1) < -0.15) continue;
            const x1 = cx + Math.cos(a1) * T.rb, y1 = T.y1 + Math.sin(a1) * T.rb * ky;
            g.beginPath(); g.arc(x1, y1, 1.7, 0, TAU); g.fill();
          }
        }
      }
    }
    // 小金点和小星
    for (const d of dots) {
      const p = clamp((t - 0.3 - (d.y / 840) * 0.4) / 0.1); if (p <= 0) continue;
      const tw = 0.7 + 0.3 * Math.sin(time * 1.3 + d.ph);
      g.globalAlpha = p * tw;
      if (d.star) { burst(g, d.x, d.y, d.s * 3.2 * p, 4, 0.16, 0); g.fill(); } else { g.beginPath(); g.arc(d.x, d.y, d.s * p, 0, TAU); g.fill(); }
    }
    // 树顶的星芒
    const ps = clamp((t - 0.86) / 0.14);
    if (ps > 0) {
      const e = ease.outBack(ps);
      g.globalAlpha = 1; g.save(); g.translate(cx, topY - 8); g.rotate((1 - e) * 0.8 + Math.sin(time * 0.5) * 0.04);
      burst(g, 0, 0, 30 * e, 8, 0.13, 0); g.fill();
      g.rotate(Math.PI / 8); burst(g, 0, 0, 15 * e, 8, 0.2, 0); g.fill();
      g.restore();
    }
    g.globalAlpha = 1;
    foilSheen(g, tx, time);
  }
  function burst(g, x, y, R, n, thin, rot) {
    g.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = rot - Math.PI / 2 + (i * Math.PI) / n, rr = i % 2 ? R * thin : (i % 4 === 0 ? R : R * 0.62);
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath();
  }
  return { draw, hang, shape: { top: topY, base: baseY, wide, pow: 0.95 }, idle: true, tilt: true, grow: 3.8 };
}
