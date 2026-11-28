// 字符 · 用字符拼出来的树：先在一张很小的图上画一棵有明暗的树（每个像素对应一个字符格），
// 再按每格的亮度挑字符（暗的用点，亮的用 # 和 @）、按每格的颜色上色。远看是一棵彩色的树，凑近全是字符。
// 层数、灯带的配色、果子多少由种子决定。
import { rng, clamp, ease, TAU } from '../core.js';

export const CW = 8, CH = 8;                                   // 一格 8×8
export const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, "Courier New", monospace';
const RAMP = ['.', ':', '-', '=', '+', '*', 'x', '#', '%', '@'];
const GW = 75, GH = 105;                                        // 600×840 的卡面正好 75×105 格
// 灯带的几套颜色（沿着带子从左到右渐变）
const BANDS = [['彩虹灯带', ['#a23be0', '#4a63f0', '#2fc3d8', '#4fd36a', '#f2d23c']], ['暖金灯带', ['#f2d23c', '#f39a2e', '#e2483a', '#f2d23c']], ['雪白灯带', ['#ffffff', '#f6e6a8', '#ffffff', '#cfe8ff']], ['糖果灯带', ['#e2483a', '#ffffff', '#4fd36a', '#ffffff', '#e2483a']]];
const GREENS = [['#e6ffd6', '#6fd47a', '#2a8a4c'], ['#d9ffe8', '#52c692', '#1f7a5c'], ['#f0ffc6', '#9bd45a', '#44862e']];

export function asciiTree(seed, name, o = {}) {
  const r = rng(seed), band = BANDS[r.int(0, BANDS.length - 1)], G = GREENS[r.int(0, GREENS.length - 1)];
  const cx = 37, baseRow = 80, nT = r.int(4, 6), topRow = r.int(22, 27), H = baseRow - topRow, maxW = r.range(26, 31), sag = r.range(2.2, 3.4);
  const tiers = []; for (let i = 0; i < nT; i++) { const y0 = topRow + (H * i) / nT * 0.9, y1 = topRow + (H * (i + 1)) / nT + (i === nT - 1 ? 0 : 2.5); tiers.push({ y0, y1, w: maxW * (0.3 + (0.7 * (i + 1)) / nT) }); }
  // —— 小图：一个像素一格 ——
  const src = document.createElement('canvas'); src.width = GW; src.height = GH; const s = src.getContext('2d');
  const tierPath = (T) => { s.beginPath(); s.moveTo(cx, T.y0); s.quadraticCurveTo(cx + T.w * 0.45, T.y0 + (T.y1 - T.y0) * 0.55, cx + T.w, T.y1 - sag); s.quadraticCurveTo(cx, T.y1 + sag, cx - T.w, T.y1 - sag); s.quadraticCurveTo(cx - T.w * 0.45, T.y0 + (T.y1 - T.y0) * 0.55, cx, T.y0); s.closePath(); };
  s.fillStyle = '#6b4526'; s.fillRect(cx - 2, baseRow - 2, 5, 12);                       // 树干（够长，地面在哪都接得上）
  const hang = [];
  for (let i = nT - 1; i >= 0; i--) {
    const T = tiers[i];
    const lg = s.createLinearGradient(cx - T.w, 0, cx + T.w, 0); lg.addColorStop(0, G[0]); lg.addColorStop(0.42, G[1]); lg.addColorStop(1, G[2]);
    tierPath(T); s.fillStyle = lg; s.fill();
    s.save(); tierPath(T); s.clip();
    const sh = s.createLinearGradient(0, T.y0, 0, T.y0 + (T.y1 - T.y0) * 0.5); sh.addColorStop(0, 'rgba(0,20,10,.4)'); sh.addColorStop(1, 'rgba(0,20,10,0)'); s.fillStyle = sh; s.fillRect(0, T.y0, GW, T.y1 - T.y0);   // 上一层压下来的影子
    // 灯带：贴着这一层的下沿，两格粗，颜色沿着带子渐变
    const bg = s.createLinearGradient(cx - T.w, 0, cx + T.w, 0); band[1].forEach((c, k) => bg.addColorStop(k / (band[1].length - 1), c));
    s.strokeStyle = bg; s.lineWidth = 3; s.beginPath(); s.moveTo(cx - T.w, T.y1 - sag - 3.2); s.quadraticCurveTo(cx, T.y1 + sag - 3.2, cx + T.w, T.y1 - sag - 3.2); s.stroke();
    s.restore();
    for (const u of [-0.9, -0.45, 0, 0.45, 0.9]) hang.push({ x: (cx + u * T.w + 0.5) * CW, y: (T.y1 - sag * (u * u) + 1) * CH });
  }
  // 红果子
  const nB = r.int(7, 13); for (let i = 0; i < nB; i++) { const T = tiers[r.int(0, nT - 1)], u = r.range(-0.92, 0.92); s.fillStyle = r() < 0.8 ? '#ff3b30' : '#ffd84a'; s.fillRect(Math.round(cx + u * T.w), Math.round(T.y1 - sag * u * u - r.range(0.5, 2.5)), 1, 1); }
  // 星：亮芯，加横竖四道长光芒和四道短的斜光芒
  const sy = topRow - 3; s.fillStyle = '#fff6c0'; s.fillRect(cx - 1, sy - 1, 3, 3);
  for (let k = 2; k <= 9; k++) { s.fillStyle = `rgba(255,228,120,${(1 - k / 10) * 0.95})`; s.fillRect(cx - k, sy, 1, 1); s.fillRect(cx + k, sy, 1, 1); s.fillRect(cx, sy - k, 1, 1); if (k < 6) s.fillRect(cx, sy + k, 1, 1); if (k < 5) for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) s.fillRect(cx + a * k, sy + b * k, 1, 1); }
  const px = s.getImageData(0, 0, GW, GH).data;
  // —— 把小图换成字符，先画到一张大图上存着（三千多个字符，只画一次） ——
  const pre = document.createElement('canvas'); pre.width = 1200; pre.height = 1680; const pg = pre.getContext('2d'); pg.scale(2, 2);
  pg.font = `700 9px ${MONO}`; pg.textAlign = 'center'; pg.textBaseline = 'middle';
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const i = (y * GW + x) * 4, a = px[i + 3]; if (a < 50) continue;
    const R = px[i], Gc = px[i + 1], B = px[i + 2], lum = (R * 0.3 + Gc * 0.59 + B * 0.11) / 255, k = 1.25;
    pg.globalAlpha = Math.min(1, (a / 255) * (0.78 + lum * 0.4)); pg.fillStyle = `rgb(${Math.min(255, R * k) | 0},${Math.min(255, Gc * k) | 0},${Math.min(255, B * k) | 0})`;
    pg.fillText(RAMP[Math.min(RAMP.length - 1, Math.floor(lum * RAMP.length * 1.05))], (x + 0.5) * CW, (y + 0.5) * CH + 0.5);
  }
  const top = (sy - 9) * CH, base = baseRow * CH;

  function draw(g, t, env = {}) {
    g.clearRect(0, 0, 600, 840);
    // 一行一行从下往上打出来；树干只画到地面
    const groundY = Math.max(base + 2 * CH, env.ground != null ? Math.round((env.ground + 6) / CH) * CH : base + 5 * CH);
    const p = clamp((t - 0.06) / 0.78), yCut = groundY - (groundY - top) * p;
    const y0 = Math.max(top, Math.floor(yCut / CH) * CH);
    if (p > 0) g.drawImage(pre, 0, y0 * 2, 1200, (groundY - y0) * 2, 0, y0, 600, groundY - y0);
    if (p > 0 && p < 1) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.55; g.drawImage(pre, 0, y0 * 2, 1200, CH * 4, 0, y0, 600, CH * 2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }   // 刚打出来的两行亮一下
    // 没有雪地装饰时，脚下自己打两排土堆
    if (env.ground == null && p > 0) { g.font = `700 9px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let x = 12; x < 63; x++) for (let y = 0; y < 3; y++) { const h = Math.sin((x - 12) / 51 * Math.PI) * 2.6; if (y > h) continue; g.globalAlpha = 0.5 + 0.2 * ((x + y) % 2); g.fillStyle = (x * 7 + y) % 5 ? '#b8a44e' : '#8a7a3a'; g.fillText((x + y) % 3 ? '#' : '+', (x + 0.5) * CW, groundY + (2 - y) * CH - CH / 2); } g.globalAlpha = 1; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; }
  }
  return { draw, hang, traits: [band[0]], shape: { top: (topRow - 2) * CH, base, wide: maxW * CW, pow: 1, rigid: true, star: { x: (cx + 0.5) * CW, y: (sy + 0.5) * CH } }, idle: false, tilt: false, grow: 3.2 };
}
