// 活字 · 名字排成的树：用收信人名字的字，一行一行排成一棵树，红绿双色套印，像活版印刷的小海报。
import { rng, clamp, ease, TAU, isCJK } from '../core.js';

const F_CJK = '"Noto Serif SC", "Songti SC", serif';
const F_LAT = '"Playfair Display", "Noto Serif SC", serif';

export function typeTree(seed, name, o = {}) {
  const GREEN = o.dark ? '#f4ecd8' : '#1d5a40', RED = o.dark ? '#e9c46a' : '#c2382a';
  const r0 = rng(seed);
  const cx = 300, baseY = 626, topY = 188, H = baseY - topY;
  let chars = [...String(name || '').replace(/\s+/g, '')];
  if (!chars.length) chars = ['圣', '诞', '快', '乐'];
  const cjk = chars.some((c) => isCJK(c));
  if (!cjk) chars = chars.map((c) => c.toUpperCase());
  const wide = r0.range(140, 172);
  const seedA = r0.int(1, 1e9);
  let glyphs = null, rules = null, hang = [], specks = null;

  let trunkY = baseY;
  function layout(g) {
    const r = rng(seedA);
    glyphs = []; rules = []; hang.length = 0;
    let y = topY, idx = 0, row = 0;
    const sizes = cjk ? [15, 21, 29, 42, 58, 80] : [13, 19, 28, 42, 60, 84];
    const word = chars.join('');
    while (y < baseY - 10) {
      const s = (y - topY) / H;
      let fs = sizes[Math.min(5, Math.max(0, Math.round(s * 4.6 + r.range(-0.6, 0.6))))];
      if (row % 2 === 1 && fs > 30) fs = sizes[1];
      if (row === 0) fs = sizes[0];
      const lh = cjk ? 1.02 : 0.8;
      if (y + fs * lh > baseY + 12) fs = (baseY + 8 - y) / lh;
      if (fs < 11) break;
      const italic = !cjk && r() < 0.3;
      const weight = fs >= 38 ? 900 : fs >= 20 ? 700 : (cjk ? 700 : 400);
      const mk = (f) => `${italic ? 'italic ' : ''}${weight} ${f}px ${cjk ? F_CJK : F_LAT}`;
      const wAt = (f) => 2 * (9 + wide * clamp((y + f * lh * 0.55 - topY) / H));
      let w = wAt(fs);
      g.font = mk(fs);
      // 排这一行的字：中文一个字一个字接着排，英文按整个名字重复、中间加点
      let text;
      if (cjk) {
        const cw = g.measureText('国').width;
        let m = Math.max(1, Math.round(w / cw)); const L = chars.length;
        if (m >= L) { m = Math.max(L, Math.round(m / L) * L); idx = 0; }
        text = ''; for (let i = 0; i < m; i++) text += chars[(idx + i) % L];
        idx = m >= L ? 0 : idx + m;
      } else {
        const ww = g.measureText(word).width, sw = g.measureText(' · ').width;
        const m = Math.max(1, Math.round((w + sw) / (ww + sw)));
        text = Array(m).fill(word).join(' · ');
      }
      // 把字号微调到正好撑满这一行的宽度
      let nat = g.measureText(text).width;
      const k = clamp(w / nat, 0.62, 1.45);
      fs *= k; w = wAt(fs); g.font = mk(fs);
      nat = g.measureText(text).width;
      const k2 = clamp(w / nat, 0.9, 1.1); fs *= k2; g.font = mk(fs);
      const font = mk(fs);
      const rowH = fs * lh;
      const cs = [...text]; const widths = cs.map((c) => g.measureText(c).width);
      const total = widths.reduce((p, c) => p + c, 0);
      const color = (row % 3 === 1 || (fs >= 54 && r() < 0.5)) ? RED : GREEN;
      let x = cx - total / 2;
      const base = y + rowH * (cjk ? 0.87 : 0.96);
      cs.forEach((c, j) => { if (c !== ' ') glyphs.push({ c, x, y: base, font, color, scale: 1, row, j, w: widths[j] }); x += widths[j]; });
      if (fs >= 26) hang.push({ x: cx - total / 2 + 4, y: base + 4 }, { x: cx + total / 2 - 4, y: base + 4 });
      y += rowH + (cjk ? (fs < 26 ? 5 : 7) : (fs < 26 ? 7 : 9));
      if (fs < 24 && r() < 0.45 && y < baseY - 34) { rules.push({ y: y - 2, w: 2 * (9 + wide * clamp((y - topY) / H)), row, double: r() < 0.4 }); y += 6; }
      row++;
    }
    trunkY = y + 2;
    const rows = Math.max(1, row);
    for (const gl of glyphs) gl.t0 = 0.05 + (gl.row / rows) * 0.72 + gl.j * 0.008;
    for (const ru of rules) ru.t0 = 0.05 + ((ru.row + 0.8) / rows) * 0.72;
    const rs = rng(seedA ^ 0x9e3779b9);
    specks = Array.from({ length: 1500 }, () => [rs.range(60, 540), rs.range(150, 720), rs.range(0.3, 1.1), rs.range(0.25, 0.9)]);
  }

  function draw(g, t, env = {}) {
    if (!glyphs) layout(g);
    g.clearRect(0, 0, 600, 840);
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    // 顶上的星花
    const ps = clamp(t / 0.1);
    if (ps > 0) {
      g.save(); g.translate(cx, topY - 22); g.scale(ease.outBack(ps), ease.outBack(ps)); g.fillStyle = RED;
      for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); g.beginPath(); g.moveTo(0, 0); g.lineTo(2.6, -6); g.lineTo(0, -17); g.lineTo(-2.6, -6); g.closePath(); g.fill(); }
      g.restore();
    }
    for (const pass of [0, 1]) {
      for (const gl of glyphs) {
        const p = clamp((t - gl.t0) / 0.05); if (p <= 0) continue;
        const e = ease.outCubic(p);
        g.save(); g.font = gl.font;
        g.translate(gl.x + gl.w / 2, gl.y); g.scale(gl.scale * (1.22 - 0.22 * e), 1.22 - 0.22 * e);
        const w0 = gl.w / gl.scale;
        if (pass === 0) { if (o.dark) { g.restore(); continue; } g.globalAlpha = 0.55 * p; g.fillStyle = '#fff'; g.fillText(gl.c, -w0 / 2 + 0.3, 1.1); } // 压印的亮边
        else { g.globalAlpha = p; g.fillStyle = gl.color; const off = gl.color === RED ? 0.9 : 0; g.fillText(gl.c, -w0 / 2 + off, off * 0.6); }
        g.restore();
      }
    }
    g.globalAlpha = 1;
    for (const ru of rules) {
      const p = clamp((t - ru.t0) / 0.06); if (p <= 0) continue;
      g.fillStyle = GREEN; const w = ru.w * ease.outCubic(p) * 0.94;
      g.fillRect(cx - w / 2, ru.y, w, 1); if (ru.double) g.fillRect(cx - w / 2, ru.y + 2.6, w, 0.6);
    }
    // 树干：也是用名字排的，窄窄的一行一行摞下去，一直摞到地面；最下面一道线就是地
    const pt = clamp((t - 0.8) / 0.14);
    if (pt > 0) {
      const e = ease.outCubic(pt), top = trunkY - 3, gy = Math.max(top + 24, env.ground != null ? env.ground + 8 : top + 36);
      const fs = 12.5, n = Math.max(2, Math.round((gy - top) / fs)), lh = (gy - top) / n, word = chars.slice(0, cjk ? 2 : 4).join('');
      g.save(); g.font = `900 ${fs}px ${cjk ? F_CJK : F_LAT}`; g.textAlign = 'center'; g.fillStyle = GREEN;
      const k = Math.min(1.7, 34 / Math.max(1, g.measureText(word).width));
      for (let i = 0; i < n; i++) { const p = clamp(e * n - i); if (p <= 0) break; g.globalAlpha = p; g.save(); g.translate(cx, top + lh * (i + 1) - lh * 0.12); g.scale(k, (lh / fs) * 1.08); g.fillText(word, 0, 0); g.restore(); }
      g.globalAlpha = pt; g.fillStyle = RED; const w = 150 * e; g.fillRect(cx - w / 2, gy + 1, w, 1.6);
      g.restore(); g.textAlign = 'left'; g.globalAlpha = 1;
    }
    // 油墨没吃满的小白点
    g.save(); g.globalCompositeOperation = 'destination-out';
    for (const s of specks) { g.globalAlpha = s[3]; g.beginPath(); g.arc(s[0], s[1], s[2], 0, TAU); g.fill(); }
    g.restore();
  }
  return { draw, hang, shape: { top: topY, base: baseY, wide, pow: 1 }, idle: false, tilt: false, grow: 3.0, relayout() { glyphs = null; } };
}
