// 字符 · 用键盘上的符号敲出来的树：等宽的字符网格，黑白灰，斜杠是树边，星号和圆点是叶子，名字的字母混在里面。
// 像打字机一样从上往下、一个字一个字敲出来。
import { rng, clamp, isCJK } from '../core.js';

export const CW = 12, CH = 20;                                 // 一格的宽和高
export const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, "Courier New", monospace';
const LEAF = ['*', '.', '+', "'", 'o', ':', '^', '~', '*', '.'];

export function asciiTree(seed, name, o = {}) {
  const r = rng(seed);
  const light = o.dark === false;
  const TONE = light ? ['#b9b4a8', '#8a857a', '#55514a', '#1d1c1a'] : ['#565656', '#868686', '#c2c2c2', '#f4f4f4'];
  const mid = 25, baseRow = 31, nT = r.int(3, 5), rowsPer = nT === 3 ? r.int(6, 7) : nT === 4 ? r.int(4, 5) : 4;
  const total = nT * rowsPer, topRow = baseRow - total + 1, cut = r.int(2, 4);
  const lean = { l: -1, r: 1 }[o.lean] || 0, shift = (row) => lean * Math.round((baseRow - row) / 7);
  const letters = [...String(name || '').replace(/\s+/g, '')].map((c) => (isCJK(c) ? c : c.toUpperCase()));
  const cells = [], hang = [];
  let hw = 0, order = 0, li = 0, maxHW = 1;
  const put = (x, y, ch, tone, wide2) => cells.push({ x, y, ch, tone, wide2, n: order++ });
  for (let i = 0; i < nT; i++) {
    hw = i === 0 ? 0 : Math.max(2, hw - cut);
    for (let k = 0; k < rowsPer; k++) {
      const row = topRow + i * rowsPer + k, s = shift(row); if (!(i === 0 && k === 0)) hw++; maxHW = Math.max(maxHW, hw);
      const last = k === rowsPer - 1;
      if (hw === 0) { put(mid + s, row, 'A', 3); continue; }
      put(mid - hw + s, row, '/', 3);
      for (let dx = -hw + 1; dx <= hw - 1; dx++) {
        const d = 1 - Math.abs(dx) / hw;
        if (last) { put(mid + dx + s, row, dx % 2 ? '_' : '.', 2); continue; }
        // 名字的字母：隔几格放一个，最亮；中文占两格
        if (letters.length && r() < 0.12 && dx < hw - 2) { const L = letters[li++ % letters.length]; if (isCJK(L)) { put(mid + dx + s, row, L, 3, true); dx++; } else put(mid + dx + s, row, L, 3); continue; }
        const ch = r.pick(LEAF), tone = ch === 'o' ? 3 : clamp(Math.round(d * 1.6 + r.range(-0.6, 1.1) + (dx < 0 ? 0.4 : 0)), 0, 2);
        put(mid + dx + s, row, ch, tone);
      }
      put(mid + hw + s, row, '\\', 3);
      if (last) for (const u of [-0.8, -0.4, 0, 0.4, 0.8]) hang.push({ x: (mid + Math.round(u * hw) + s + 0.5) * CW, y: (row + 1) * CH });
    }
  }
  // 树顶：三行拼一颗星
  const sx0 = mid + shift(topRow), star = [[-1, -3, '\\'], [0, -3, '|'], [1, -3, '/'], [-2, -2, '-'], [-1, -2, '='], [0, -2, '*'], [1, -2, '='], [2, -2, '-'], [-1, -1, '/'], [0, -1, '|'], [1, -1, '\\']];
  const nAll = order;

  function draw(g, t, env = {}) {
    g.clearRect(0, 0, 600, 840);
    g.font = `600 ${CH - 2}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const ch = (x, y, c, col, a = 1, w2) => { g.globalAlpha = a; g.fillStyle = col; if (w2) { g.save(); g.font = `600 ${CH - 3}px "Noto Serif SC", "Songti SC", serif`; g.fillText(c, (x + 1) * CW, (y + 0.5) * CH + 1); g.restore(); } else g.fillText(c, (x + 0.5) * CW, (y + 0.5) * CH + 1); };
    const groundRow = Math.max(baseRow + 3, env.ground != null ? Math.round(env.ground / CH) : baseRow + 4), bs = shift(baseRow);
    // 树身：按顺序一个一个敲出来，刚敲出来的那个最亮
    const head = clamp((t - 0.1) / 0.66) * nAll;
    for (const c of cells) { if (c.n > head) break; const fresh = clamp(1 - (head - c.n) / 26); ch(c.x, c.y, c.ch, fresh > 0.01 && head < nAll ? TONE[3] : TONE[c.tone], 1, c.wide2); }
    // 树干和盆
    const pt = clamp((t - 0.76) / 0.1);
    if (pt > 0) { for (let y = baseRow + 1; y < groundRow; y++) { ch(mid - 1 + bs, y, '|', TONE[2], pt); ch(mid + bs, y, '#', TONE[1], pt); ch(mid + 1 + bs, y, '|', TONE[2], pt); }
      if (env.ground == null) { const row = "._.~'~._.~^~._.~'~._."; for (let i = 0; i < row.length; i++) ch(mid - 10 + i, groundRow, row[i], TONE[i % 3 ? 1 : 2], pt); } }
    const ps = clamp((t - 0.88) / 0.1);
    if (ps > 0) for (const [dx, dy, c] of star) ch(sx0 + dx, topRow + dy, c, c === '*' ? TONE[3] : TONE[2], ps);
    g.globalAlpha = 1; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  }
  return { draw, hang, shape: { top: (topRow - 2) * CH, base: (baseRow + 1) * CH, wide: maxHW * CW, pow: 1, rigid: true, star: { x: (sx0 + 0.5) * CW, y: (topRow - 1.5) * CH } }, idle: false, tilt: false, grow: 3.4 };
}
