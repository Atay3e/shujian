// 卡面上下两条装饰（垂花、雪地）。老的五款是图片；手绘、卡通、像素、字符这四款是代码现画的，和各自的树用同一套画法。
// 上面那条贴着卡片顶（图片从 y = -8 开始），下面那条的底边在 y = 722。
import { rng, TAU } from './core.js';
import { PX } from './trees/pixel.js';
import { CW, CH, MONO } from './trees/ascii.js';
import { stamp } from './trees/brush.js';

// 每款雪地在卡片正中间的地面高度：树干要落到这儿
export const GROUND = { ink: 678, foil: 663, cut: 647, type: 666, snow: 651, brush: 664, toon: 664, pixel: 660, ascii: 656 };
const DRAWN = { brush, toon, pixel, ascii };
const cache = new Map();
export const isDrawn = (k) => k in DRAWN;
// small：面板小样用的缩略图（400 宽），不去拉整张大图
export function decoURL(k, pos, small) {
  if (!DRAWN[k]) return small ? `assets/thumb/${k}-${pos}.webp` : `assets/deco/${k}-${pos}.webp`;
  const key = k + pos;
  if (!cache.has(key)) cache.set(key, DRAWN[k](pos));
  return cache.get(key);
}
function sheet(h, fn) { const c = document.createElement('canvas'); c.width = 1200; c.height = h * 2; const g = c.getContext('2d'); g.scale(2, 2); fn(g); return c.toDataURL('image/png'); }

// —— 手绘：笔刷扫的松枝、刷出来的雪地 ——
function brush(pos) {
  const r = rng(pos === 'top' ? 71 : 72);
  const dab = (g, x, y, ang, L, W, col, a) => { g.save(); g.translate(x, y); g.rotate(ang); g.globalAlpha = a; g.drawImage(stamp(col, r.int(0, 2)), -L * 0.12, -W / 2, L, W); g.restore(); };
  if (pos === 'top') return sheet(170, (g) => {
    for (const side of [-1, 1]) for (let i = 0; i < 46; i++) {
      const s = i / 45, x = 300 + side * (300 - s * 250), y = 8 + 34 * Math.sin(s * Math.PI * 0.5) + s * 26;
      for (const d of [-1, 1]) dab(g, x, y, (side < 0 ? 0 : Math.PI) + side * (0.5 + d * 0.75) + r.range(-0.2, 0.2), r.range(44, 70) * (1 - s * 0.45), r.range(13, 20), ['#1c4420', '#34701f', '#6fa826', '#b9d936'][r.int(0, 3)], r.range(0.5, 0.9));
    }
    for (let i = 0; i < 26; i++) { const side = r.sign(), s = r(), x = 300 + side * (300 - s * 250) + r.range(-18, 18), y = 20 + 34 * Math.sin(s * Math.PI * 0.5) + s * 26 + r.range(-4, 30); g.globalAlpha = r.range(0.6, 1); g.fillStyle = r() < 0.5 ? '#ffe566' : '#fffdf2'; g.beginPath(); g.arc(x, y, r.range(1.5, 4.2), 0, TAU); g.fill(); }
  });
  return sheet(194, (g) => {
    const top = (x) => 134 - 16 * Math.cos(((x - 300) / 300) * Math.PI * 1.3) + 12 * Math.sin(x * 0.021);     // 雪地的上沿，中间在 y≈134（卡片上 664）
    for (let row = 0; row < 7; row++) for (let i = 0; i < 44; i++) { const x = -40 + i * 16 + r.range(-8, 8), y = top(x) + 6 + row * 9 + r.range(-3, 3); dab(g, x, y, r.range(-0.12, 0.12), r.range(70, 110), r.range(14, 22), row < 2 ? '#ffffff' : row < 4 ? '#eef0ea' : '#c4c9c1', r.range(0.45, 0.85)); }
    for (const [bx, sc] of [[64, 1], [118, 0.7], [520, 0.9], [468, 0.62]]) for (let k = 0; k < 26; k++) { const u = r.range(-1, 1), d = r(), y = top(bx) - 72 * sc + d * 70 * sc, w = 34 * sc * (0.2 + 0.8 * d); dab(g, bx + u * w * 0.5, y, (u < 0 ? Math.PI : 0) + (u < 0 ? -1 : 1) * 0.5, r.range(22, 40) * sc, 11 * sc, ['#1c4420', '#34701f', '#6fa826'][r.int(0, 2)], 0.8); }
  });
}

// —— 卡通：粗描边的彩旗、圆滚滚的雪地 ——
function toon(pos) {
  const LINE = '#3b2a20';
  if (pos === 'top') return sheet(150, (g) => {
    g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = LINE;
    const rope = (x) => 26 + 46 * Math.sin((x / 600) * Math.PI);
    const cols = ['#e2483a', '#fff6e0', '#3f9b5b', '#f3bf45'];
    for (let i = 0; i < 12; i++) { const x = 25 + i * 50, y = rope(x) + 12; g.fillStyle = cols[i % 4]; g.lineWidth = 4.5;
      if (i % 3 === 1) { g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x, y + 6); g.stroke(); g.beginPath(); g.arc(x, y + 20, 13, 0, TAU); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(x - 4.5, y + 15, 3.4, 2.2, -0.6, 0, TAU); g.fill(); }
      else { g.beginPath(); g.moveTo(x - 17, y - 8); g.lineTo(x + 17, y - 8); g.lineTo(x, y + 30); g.closePath(); g.fill(); g.stroke(); } }
    g.lineWidth = 5; g.beginPath(); for (let x = -10; x <= 610; x += 10) g.lineTo(x, rope(x) + 4); g.stroke();
  });
  return sheet(194, (g) => {
    g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = LINE; g.lineWidth = 5;
    const pine = (x, y, s) => { g.fillStyle = '#9a6a43'; g.beginPath(); g.roundRect(x - 5 * s, y - 14 * s, 10 * s, 18 * s, 3); g.fill(); g.stroke(); for (let k = 0; k < 3; k++) { const yy = y - 12 * s - k * 20 * s, w = (30 - k * 7) * s; g.fillStyle = k % 2 ? '#3f9b5b' : '#4aa866'; g.beginPath(); g.moveTo(x, yy - 34 * s); g.quadraticCurveTo(x + w * 0.7, yy - 8 * s, x + w, yy); g.quadraticCurveTo(x, yy + 9 * s, x - w, yy); g.quadraticCurveTo(x - w * 0.7, yy - 8 * s, x, yy - 34 * s); g.closePath(); g.fill(); g.stroke(); } };
    const gift = (x, y, w, h, c1, c2) => { g.fillStyle = c1; g.beginPath(); g.roundRect(x, y - h, w, h, 4); g.fill(); g.stroke(); g.fillStyle = c2; g.fillRect(x + w / 2 - 5, y - h + 2.5, 10, h - 5); g.beginPath(); g.ellipse(x + w / 2 - 8, y - h - 6, 8, 5.5, 0.5, 0, TAU); g.fill(); g.stroke(); g.beginPath(); g.ellipse(x + w / 2 + 8, y - h - 6, 8, 5.5, -0.5, 0, TAU); g.fill(); g.stroke(); };
    g.fillStyle = '#f1ece0'; for (const [cx, cy, rx, ry] of [[70, 150, 150, 46], [540, 152, 160, 50]]) { g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); g.fill(); g.stroke(); }
    pine(58, 110, 1.15); pine(118, 122, 0.8); pine(548, 112, 1.05);
    g.fillStyle = '#fffdf6'; g.beginPath(); g.moveTo(-10, 200); g.lineTo(-10, 150); g.bezierCurveTo(120, 118, 220, 140, 300, 134); g.bezierCurveTo(390, 128, 480, 120, 610, 148); g.lineTo(610, 200); g.closePath(); g.fill(); g.stroke();
    gift(160, 146, 36, 28, '#e2483a', '#f3bf45'); gift(424, 142, 30, 24, '#3f9b5b', '#fff6e0'); gift(458, 148, 40, 32, '#f3bf45', '#e2483a');
    g.fillStyle = 'rgba(59,42,32,.1)'; for (const [x, y] of [[90, 172], [250, 164], [380, 170], [520, 176]]) { g.beginPath(); g.ellipse(x, y, 26, 4, 0, 0, TAU); g.fill(); }
  });
}

// —— 像素：一格 12 像素，和树对在同一张网格上 ——
function pixel(pos) {
  const S = '#fbf7ec', S2 = '#d8d2c4', r = rng(pos === 'top' ? 81 : 82);
  const sprite = (g, rows, pal, x0, y0, oy) => rows.forEach((row, y) => [...row].forEach((c, x) => { if (pal[c]) { g.fillStyle = pal[c]; g.fillRect((x0 + x) * PX, oy + (y0 + y) * PX, PX, PX); } }));
  if (pos === 'top') return sheet(8 + 10 * PX, (g) => {
    const cell = (x, y, c) => { g.fillStyle = c; g.fillRect(x * PX, 8 + y * PX, PX, PX); };
    for (let x = 0; x < 50; x++) { cell(x, 0, S); cell(x, 1, (x * 7) % 5 === 0 ? S2 : S); const d = [1, 2, 1, 0, 0, 1, 2, 2, 1, 0][(x + (x >> 3)) % 10]; for (let k = 0; k < d; k++) cell(x, 2 + k, k === d - 1 && d > 1 ? S2 : S); }
    [3, 8, 13, 19, 30, 36, 41, 46].forEach((x, i) => { const len = [3, 1, 4, 2, 2, 4, 1, 3][i]; g.fillStyle = '#8f897c'; g.fillRect(x * PX + 4, 8 + 3 * PX, 4, len * PX);
      const y = 3 + len + 1, c = i % 3 === 1 ? '#f6c945' : S; cell(x, y - 1, c); cell(x - 1, y, c); cell(x, y, i % 3 === 1 ? '#fff6c9' : S2); cell(x + 1, y, c); cell(x, y + 1, c); });
  });
  return sheet(2 + 16 * PX, (g) => {                               // 第 11 行起是地面（卡片上 y = 660）
    const cell = (x, y, c) => { g.fillStyle = c; g.fillRect(x * PX, y * PX, PX, PX); };
    const topAt = (x) => (x < 5 || x > 44 ? 9 : x < 11 || x > 38 ? 10 : 11);
    for (let x = 0; x < 50; x++) for (let y = topAt(x); y < 16; y++) cell(x, y, y === 15 || (y > topAt(x) && r() < 0.13) ? S2 : S);
    sprite(g, ['..kkk..', '.kkkkk.', '..www..', '.wewew.', '.wwoww.', 'rrrrrrr', '.wwwwwr', 'wwwkwww', 'wwwwwww'], { k: '#2b2521', w: S, e: '#2b2521', o: '#f08a3c', r: '#d8453a' }, 4, 1, 0);
    sprite(g, ['...g...', '..ghg..', '.ggggd.', '..ghg..', '.ghggd.', 'gggggdd', '...t...', '...t...'], { g: '#2c7a4a', h: '#48a060', d: '#215f3a', t: '#7a4e2c' }, 39, 2, 0);
    sprite(g, ['..g..', '.ghd.', 'gggdd', '..t..'], { g: '#2c7a4a', h: '#48a060', d: '#215f3a', t: '#7a4e2c' }, 13, 7, 0);
  });
}

// —— 字符：和树同一种密密的字符。上面是零星的星点，下面是暗金色的字符土堆 ——
function ascii(pos) {
  const r = rng(pos === 'top' ? 91 : 92);
  return sheet(pos === 'top' ? 8 + 14 * CH : 2 + 20 * CH, (g) => {
    g.font = `700 9px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (pos === 'top') { for (let i = 0; i < 46; i++) { const x = r.int(1, 73), y = r.int(0, 13); g.globalAlpha = r.range(0.35, 0.95); g.fillStyle = r() < 0.2 ? '#ffe9a0' : '#e6e6e6'; g.fillText(r.pick(['.', '.', '+', '*', "'"]), (x + 0.5) * CW, 8 + (y + 0.5) * CH); } return; }
    // 地面在第 12 行附近（卡片上 y ≈ 656），左右各鼓起一个土堆，两边再各有一丛灌木
    for (let x = 0; x < 75; x++) { const top = 12 - 2.2 * Math.sin((x / 74) * Math.PI * 3 + 0.6) - (x < 14 || x > 60 ? 2.5 : 0);
      for (let y = Math.round(top); y < 20; y++) { const d = y - top; g.globalAlpha = Math.max(0.12, 0.85 - d * 0.085) * (0.7 + 0.3 * ((x * 3 + y * 5) % 4) / 3); g.fillStyle = d < 1.2 ? '#e2cf7a' : (x + y) % 3 ? '#b09a48' : '#7d6e34'; g.fillText(d < 1.2 ? '#' : (x + y * 2) % 4 ? '+' : ':', (x + 0.5) * CW, (y + 0.5) * CH); } }
    for (const [bx, by, w] of [[8, 8, 6], [66, 7, 7]]) for (let y = 0; y < 5; y++) for (let x = -w; x <= w; x++) { if (Math.abs(x) > w * Math.sin(((y + 1) / 6) * Math.PI) + 0.5) continue; g.globalAlpha = 0.85; g.fillStyle = (x + y) % 3 ? '#4fae5a' : '#a8d86a'; g.fillText((x * y) % 2 ? '%' : '#', (bx + x + 0.5) * CW, (by + y + 0.5) * CH); }
  });
}
