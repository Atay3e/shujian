// 像素 · 一格一格拼的树：12 像素的大格子，三种绿分明暗，层边压一行雪，金色的彩带斜着绕，树下摆礼物。
// 整棵树都对在同一张网格上，不缩放、不斜切（歪的时候是整行错开一格）。
import { rng, clamp } from '../core.js';

export const PX = 12;
const GREEN = ['#2c7a4a', '#215f3a', '#48a060'], SNOW = '#fbf7ec', SNOW2 = '#d8d2c4', GOLD = '#f6c945', TRUNK = ['#7a4e2c', '#5e3b20'];
const ORN = ['#e5483b', '#f6c945', '#f08a3c', '#fbf7ec'];
const GIFT = [['#d8453a', '#f6c945'], ['#3f8f5a', '#fbf7ec'], ['#f6c945', '#d8453a'], ['#fbf7ec', '#d8453a']];

export function pixelTree(seed, o = {}) {
  const r = rng(seed);
  const cols = 50, mid = 25, baseRow = 53;                    // 树裙最下面一行的行号（y = 行号 × 12）
  const nT = r.int(4, 5), rowsPer = nT === 4 ? r.int(7, 8) : r.int(6, 7), Wm = r.int(10, 13), sag = r.range(0.66, 0.78);
  const total = nT * rowsPer, topRow = baseRow - total + 1;
  const lean = { l: -1, r: 1 }[o.lean] || 0;
  const shift = (row) => lean * Math.round((baseRow - row) / 7);
  const cells = [], rowsHW = [], hang = [];
  const put = (x, y, c, t0) => cells.push({ x, y, c, t0 });
  // 每层从窄到宽，下一层开头再收回去一点：宽度直接按格数算，不缩放
  for (let i = 0; i < nT; i++) for (let k = 0; k < rowsPer; k++) {
    const h = i === 0 && k === 0 ? 0 : Math.max(1, Math.round((Wm * (i * sag + (k + 1) / rowsPer)) / ((nT - 1) * sag + 1)));
    rowsHW.push({ row: topRow + i * rowsPer + k, h, last: k === rowsPer - 1, tier: i });
  }
  for (const q of rowsHW) {
    const h = q.h, s = shift(q.row), t0 = 0.08 + 0.62 * ((baseRow - q.row) / total);
    for (let dx = -h; dx <= h; dx++) {
      let c = GREEN[0];
      if (h > 1 && dx >= h - (h > 4 ? 1 : 0)) c = GREEN[1]; else if (h > 1 && dx <= -h + (h > 5 ? 1 : 0)) c = GREEN[2];
      if (q.last && h > 2) c = Math.abs(dx) >= h - 1 ? SNOW : Math.abs(dx) === h - 2 ? SNOW2 : GREEN[1];   // 层边两头压雪，中间是暗面
      put(mid + dx + s, q.row, c, t0 + r.range(0, 0.04));
    }
    if (q.last) for (const dx of [-h, -Math.round(h / 2), 0, Math.round(h / 2), h]) hang.push({ x: (mid + dx + s + 0.5) * PX, y: (q.row + 1) * PX });
    q.s = s;
  }
  const at = new Map(cells.map((c) => [c.x + ',' + c.y, c]));
  // 彩带：每层一条金色的斜线
  for (let i = 0; i < nT; i++) {
    const rows = rowsHW.filter((q) => q.tier === i && !q.last); if (rows.length < 2) continue;
    const dir = i % 2 ? 1 : -1; let x = null;
    rows.forEach((q, k) => { const dx = Math.round((-q.h + (2 * q.h * (k + 0.5)) / rows.length) * dir); for (const d of [dx, dx + dir]) { const c = at.get(mid + d + q.s + ',' + q.row); if (c && c.c !== SNOW) { c.c = GOLD; c.t0 = 0.72 + 0.03 * i; } } x = dx; });
  }
  // 挂件：单格的小灯球，互相隔开
  const orns = [];
  for (let tries = 0; tries < 300 && orns.length < r.int(6, 9); tries++) {
    const c = cells[r.int(0, cells.length - 1)]; if (c.c !== GREEN[0] && c.c !== GREEN[2]) continue; if (c.y < topRow + 2) continue;
    if (orns.some((q) => Math.abs(q.x - c.x) + Math.abs(q.y - c.y) < 6)) continue;
    orns.push(c); c.c = ORN[orns.length % ORN.length]; c.t0 = 0.8 + orns.length * 0.01;
  }
  // 树顶的星：十字加一个芯
  const sx0 = mid + shift(topRow), sy0 = topRow - 2;
  const star = [[0, -1], [-1, 0], [0, 0], [1, 0], [0, 1]].map(([dx, dy]) => ({ x: sx0 + dx, y: sy0 + dy, c: dx || dy ? GOLD : '#fff6c9', t0: 0.9 }));
  const gifts = [-1, 1, r.sign() * 2].slice(0, r.int(2, 3)).map((side, i) => ({ side, w: r.pick([3, 3, 4]), h: r.pick([2, 3]), c: GIFT[(r.int(0, 3) + i) % 4] }));
  const wide = Math.max(...rowsHW.map((q) => q.h)) * PX + PX / 2;

  function draw(g, t, env = {}) {
    g.clearRect(0, 0, 600, 840);
    // 地面在哪一行：配别的雪地时地面可能比树底还高，那也至少留两格树干（画在雪地上面），不能让树干没了
    const groundRow = Math.max(baseRow + 3, env.ground != null ? Math.round(env.ground / PX) : baseRow + 4);
    const cell = (x, y, c, a = 1) => { g.globalAlpha = a; g.fillStyle = c; g.fillRect(x * PX, y * PX, PX + 0.4, PX + 0.4); };
    // 树干：两格宽，一直到地面
    const pt = clamp(t / 0.08);
    if (pt > 0) for (let y = baseRow + 1; y < groundRow; y++) { cell(mid - 1, y, TRUNK[0], pt); cell(mid, y, TRUNK[1], pt); }
    // 没有雪地时，脚下自己铺两行雪
    if (env.ground == null && pt > 0) for (let x = mid - 9; x <= mid + 8; x++) { cell(x, groundRow, Math.abs(x - mid + 0.5) > 7 ? SNOW2 : SNOW, pt); if (Math.abs(x - mid + 0.5) < 7) cell(x, groundRow + 1, SNOW2, pt); }
    // 礼物：坐在地面上，贴着树干两边
    const pg = clamp((t - 0.84) / 0.1);
    if (pg > 0) { let lx = mid - 2, rx = mid + 2; for (const gf of gifts) { const x0 = gf.side < 0 ? (lx -= gf.w + (gf.side < -1 ? 1 : 0)) + 1 : rx; if (gf.side > 0) rx += gf.w + 1; else lx -= 0; const y0 = groundRow - gf.h;
      for (let x = 0; x < gf.w; x++) for (let y = 0; y < gf.h; y++) cell(x0 + x, y0 + y, x === Math.floor(gf.w / 2) || y === 0 ? gf.c[1] : gf.c[0], pg); if (gf.side < 0) lx -= 1; } }
    for (const c of cells) { const p = clamp((t - c.t0) / 0.03); if (p > 0) cell(c.x, c.y, c.c, p); }
    for (const c of star) { const p = clamp((t - c.t0) / 0.05); if (p > 0) cell(c.x, c.y, c.c, p); }
    g.globalAlpha = 1;
  }
  return { draw, hang, shape: { top: (topRow - 1) * PX, base: (baseRow + 1) * PX, wide, pow: 1, rigid: true, px: PX, star: { x: (sx0 + 0.5) * PX, y: (sy0 + 0.5) * PX } }, idle: false, tilt: false, grow: 2.8 };
}
