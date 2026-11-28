// 火漆：一坨不太圆的蜡，中间被印章压下去一圈，图案是凸起来的。全是画出来的。
import { rng, TAU, hiCanvas } from './core.js';

export const SEAL_COLORS = {
  wine: { label: '酒红', hi: '#d2535a', base: '#a02a34', mid: '#8c202a', lo: '#5c111a' },
  gold: { label: '金', hi: '#f6dc94', base: '#cba350', mid: '#b98f3d', lo: '#7b591d' },
  pine: { label: '松绿', hi: '#5f9c78', base: '#2e6046', mid: '#27523c', lo: '#133223' },
  pearl: { label: '珍珠白', hi: '#ffffff', base: '#ebe3d5', mid: '#ddd3c2', lo: '#a39682' },
};
export const SEAL_MOTIFS = { tree: '树', star: '星', flake: '雪', letter: '字' };

function blobPath(g, R, seed, grow = 1) {
  const r = rng(seed);
  const ph = [r.range(0, TAU), r.range(0, TAU), r.range(0, TAU), r.range(0, TAU)];
  const drip = r.range(0, TAU);
  g.beginPath();
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * TAU;
    let k = 1 + 0.03 * Math.sin(2 * a + ph[0]) + 0.028 * Math.sin(3 * a + ph[1]) + 0.018 * Math.sin(5 * a + ph[2]) + 0.01 * Math.sin(9 * a + ph[3]);
    const d = Math.cos(a - drip); if (d > 0.9) k += (d - 0.9) * 0.9;   // 流出去的一小滴
    const rr = R * k * grow;
    if (i === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
}

function motifPath(g, kind, R, letter) {
  // 返回 'fill' 或 'stroke'
  if (kind === 'star') {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? R * 0.2 : R * 0.46; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    g.closePath(); return 'fill';
  }
  if (kind === 'flake') {
    g.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k * TAU) / 6 - Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
      g.moveTo(0, 0); g.lineTo(c * R * 0.44, s * R * 0.44);
      for (const p of [0.22, 0.33]) for (const sd of [-1, 1]) {
        const b = a + sd * 1.0; g.moveTo(c * R * p, s * R * p); g.lineTo(c * R * p + Math.cos(b) * R * 0.11, s * R * p + Math.sin(b) * R * 0.11);
      }
    }
    return 'stroke';
  }
  if (kind === 'letter') return 'text';
  // 小树：三层加树干，顶上一颗小星
  g.beginPath();
  const tiers = [[-0.44, -0.2, 0.17], [-0.26, 0.04, 0.25], [-0.06, 0.3, 0.33]];
  for (const [y0, y1, w] of tiers) { g.moveTo(0, y0 * R); g.lineTo(w * R, y1 * R); g.lineTo(-w * R, y1 * R); g.closePath(); }
  g.rect(-0.045 * R, 0.3 * R, 0.09 * R, 0.13 * R);
  return 'fill';
}

// 画在以 (0,0) 为圆心的坐标里。grow：蜡摊开的程度；press：图案压出来的程度
export function drawSeal(g, R, o = {}) {
  const c = SEAL_COLORS[o.color] || SEAL_COLORS.wine;
  const seed = o.seed || 7, grow = o.grow ?? 1, press = o.press ?? 1, tx = o.tx || 0, ty = o.ty || 0;
  if (grow <= 0) return;
  g.save();
  // 落在纸上的影子
  g.save(); g.shadowColor = 'rgba(50,20,10,.5)'; g.shadowBlur = R * 0.22; g.shadowOffsetX = R * 0.03; g.shadowOffsetY = R * 0.1;
  blobPath(g, R, seed, grow); g.fillStyle = c.lo; g.fill(); g.restore();
  // 蜡的本体
  const lg = g.createLinearGradient(-R, -R, R, R);
  lg.addColorStop(0, c.hi); lg.addColorStop(0.42, c.base); lg.addColorStop(1, c.lo);
  blobPath(g, R, seed, grow); g.fillStyle = lg; g.fill();
  g.save(); blobPath(g, R, seed, grow); g.clip();
  const dome = g.createRadialGradient(-R * 0.28 - tx * R * 0.2, -R * 0.34 - ty * R * 0.2, 0, 0, 0, R * 1.2);
  dome.addColorStop(0, 'rgba(255,255,255,.3)'); dome.addColorStop(0.55, 'rgba(255,255,255,0)'); dome.addColorStop(1, 'rgba(0,0,0,.34)');
  g.fillStyle = dome; g.fillRect(-R * 1.4, -R * 1.4, R * 2.8, R * 2.8);
  g.restore();
  if (press > 0) {
    const r1 = R * 0.7;
    g.globalAlpha = press;
    // 压下去的圆面
    g.save(); g.beginPath(); g.arc(0, 0, r1, 0, TAU); g.clip();
    const fl = g.createLinearGradient(-r1, -r1, r1, r1); fl.addColorStop(0, c.mid); fl.addColorStop(1, c.base);
    g.fillStyle = fl; g.fillRect(-r1, -r1, r1 * 2, r1 * 2);
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = R * 0.1; g.shadowOffsetX = R * 0.04; g.shadowOffsetY = R * 0.06;
    g.strokeStyle = 'rgba(0,0,0,.9)'; g.lineWidth = R * 0.16; g.beginPath(); g.arc(0, 0, r1 + R * 0.08, 0, TAU); g.stroke();
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = R * 0.018; g.beginPath(); g.arc(0, 0, r1 - R * 0.006, 0.05 * Math.PI, 0.62 * Math.PI); g.stroke();
    // 里面一圈细棱
    const r2 = R * 0.585;
    g.lineWidth = R * 0.02;
    g.strokeStyle = 'rgba(0,0,0,.34)'; g.beginPath(); g.arc(R * 0.009, R * 0.011, r2, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.arc(-R * 0.008, -R * 0.01, r2, 0, TAU); g.stroke();
    g.strokeStyle = c.base; g.beginPath(); g.arc(0, 0, r2, 0, TAU); g.stroke();
    // 凸起的图案
    const kind = o.motif || 'tree';
    const paint = (dx, dy, style, alpha) => {
      g.save(); g.translate(dx, dy); g.globalAlpha = press * alpha;
      const mode = motifPath(g, kind, R, o.letter);
      if (mode === 'fill') { g.fillStyle = style; g.fill(); }
      else if (mode === 'stroke') { g.strokeStyle = style; g.lineWidth = R * 0.05; g.lineCap = 'round'; g.stroke(); }
      else { g.fillStyle = style; g.font = `700 ${R * 0.62}px "Playfair Display", "Noto Serif SC", serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((o.letter || '福').slice(0, 2), 0, R * 0.03); }
      g.restore();
    };
    paint(R * 0.02, R * 0.026, 'rgba(0,0,0,.5)', 1);
    paint(-R * 0.015, -R * 0.02, 'rgba(255,255,255,.55)', 1);
    const mg = g.createLinearGradient(-R * 0.4, -R * 0.4, R * 0.4, R * 0.4); mg.addColorStop(0, c.hi); mg.addColorStop(0.5, c.base); mg.addColorStop(1, c.mid);
    paint(0, 0, mg, 1);
    g.globalAlpha = 1;
  }
  // 高光
  g.save(); blobPath(g, R, seed, grow); g.clip();
  const h1 = g.createRadialGradient(-R * 0.6 - tx * R * 0.3, -R * 0.62 - ty * R * 0.3, 0, -R * 0.6 - tx * R * 0.3, -R * 0.62 - ty * R * 0.3, R * 0.36);
  h1.addColorStop(0, 'rgba(255,255,255,.62)'); h1.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = h1; g.fillRect(-R * 1.4, -R * 1.4, R * 2.8, R * 2.8);
  const h2 = g.createRadialGradient(R * 0.56, R * 0.66, 0, R * 0.56, R * 0.66, R * 0.3);
  h2.addColorStop(0, 'rgba(255,255,255,.2)'); h2.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = h2; g.fillRect(-R * 1.4, -R * 1.4, R * 2.8, R * 2.8);
  g.restore();
  g.restore();
}

// 一枚现成的火漆画布（边长 size，蜡半径约 size*0.36）
export function sealCanvas(size, o) {
  const [c, g] = hiCanvas(size, size, 2);
  g.translate(size / 2, size / 2);
  drawSeal(g, size * 0.36, o);
  return c;
}
