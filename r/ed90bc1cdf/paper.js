// 纸：每种贺卡一种纸。底色 + 云絮 + 颗粒 + 纤维，再按一个斜上方的光打出一点凹凸。
import { rng } from './core.js';

const cache = new Map();

function hex(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }

// 有真实纸张图就用图（ChatGPT 出的纸张质感，调成了我们的底色）；图没到之前先用底色
const imgs = new Map();
export function paperImage(src) {
  if (!imgs.has(src)) { const im = new Image(); im.decoding = 'async'; im.src = src; imgs.set(src, im); }
  return imgs.get(src);
}
export function papersReady(list) {
  return Promise.all(list.map((src) => { const im = paperImage(src); return im.complete ? Promise.resolve() : new Promise((r) => { im.addEventListener('load', r, { once: true }); im.addEventListener('error', r, { once: true }); }); }));
}

export function paperCanvas(opt) {
  if (opt.img) {
    const im = paperImage(opt.img);
    if (im.complete && im.naturalWidth) return im;
    const c = document.createElement('canvas'); c.width = 60; c.height = 84; const g = c.getContext('2d'); g.fillStyle = opt.base; g.fillRect(0, 0, 60, 84); return c;
  }
  const o = { w: 600, h: 840, scale: 1.5, base: '#f4eee1', grain: 7, mottle: 9, relief: 26, fibers: 260, fiberLight: 'rgba(255,255,255,.22)', fiberDark: 'rgba(80,60,30,.10)', specks: 0, speckColor: 'rgba(60,40,20,.35)', laid: 0, seed: 7, ...opt };
  const key = JSON.stringify(o);
  if (cache.has(key)) return cache.get(key);
  const W = Math.round(o.w * o.scale), H = Math.round(o.h * o.scale);
  const r = rng(o.seed);
  // 高度图：几档尺度的随机灰度叠起来
  const hc = document.createElement('canvas'); hc.width = W; hc.height = H;
  const hg = hc.getContext('2d'); hg.fillStyle = '#808080'; hg.fillRect(0, 0, W, H);
  for (const [div, alpha] of [[36, 0.14], [11, 0.22], [4, 0.36], [2, 0.4], [1, 0.36]]) {
    const w = Math.max(2, Math.round(W / div)), h = Math.max(2, Math.round(H / div));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); const id = g.createImageData(w, h);
    for (let i = 0; i < w * h; i++) { const v = (r() * 255) | 0; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; }
    g.putImageData(id, 0, 0);
    hg.globalAlpha = alpha; hg.imageSmoothingEnabled = true; hg.imageSmoothingQuality = 'high'; hg.drawImage(c, 0, 0, W, H);
  }
  hg.globalAlpha = 1;
  const hd = hg.getImageData(0, 0, W, H).data;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const g = out.getContext('2d'); const id = g.createImageData(W, H); const d = id.data;
  const [br, bg, bb] = hex(o.base);
  // 大尺度的云絮单独取一份低频
  const lc = document.createElement('canvas'); lc.width = 60; lc.height = 84; const lg = lc.getContext('2d'); const lid = lg.createImageData(60, 84);
  for (let i = 0; i < 60 * 84; i++) { const v = (r() * 255) | 0; lid.data[i * 4] = lid.data[i * 4 + 1] = lid.data[i * 4 + 2] = v; lid.data[i * 4 + 3] = 255; }
  lg.putImageData(lid, 0, 0);
  const mc = document.createElement('canvas'); mc.width = W; mc.height = H; const mg = mc.getContext('2d'); mg.imageSmoothingQuality = 'high'; mg.drawImage(lc, 0, 0, W, H);
  const md = mg.getImageData(0, 0, W, H).data;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const xa = x > 0 ? x - 1 : x, ya = y > 0 ? y - 1 : y, xb = x < W - 1 ? x + 1 : x, yb = y < H - 1 ? y + 1 : y;
      const slope = (hd[(ya * W + xa) * 4] - hd[(yb * W + xb) * 4]) / 255;   // 左上来光
      let v = slope * o.relief + ((md[i] - 128) / 128) * o.mottle + (r() - 0.5) * o.grain;
      if (o.laid) v += Math.sin((y / o.scale) * 2.1) * o.laid;
      d[i] = br + v; d[i + 1] = bg + v; d[i + 2] = bb + v * 0.94; d[i + 3] = 255;
    }
  }
  g.putImageData(id, 0, 0);
  // 纤维
  g.lineCap = 'round';
  for (let i = 0; i < o.fibers; i++) {
    const x = r() * W, y = r() * H, a = r() * Math.PI, L = (4 + r() * 16) * o.scale, bend = (r() - 0.5) * 8;
    g.strokeStyle = r() < 0.55 ? o.fiberLight : o.fiberDark; g.lineWidth = (0.4 + r() * 0.6) * o.scale * 0.7;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * L * 0.5 + bend, y + Math.sin(a) * L * 0.5 - bend, x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke();
  }
  for (let i = 0; i < o.specks; i++) {
    g.fillStyle = o.speckColor; g.globalAlpha = 0.3 + r() * 0.7;
    g.beginPath(); g.ellipse(r() * W, r() * H, (0.4 + r() * 1.3) * o.scale * 0.6, (0.3 + r() * 0.7) * o.scale * 0.6, r() * 3, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
  cache.set(key, out);
  return out;
}

const urlCache = new Map();
export function paperURL(opt) {
  if (opt.img) { paperImage(opt.img); return opt.img; }
  const key = JSON.stringify(opt);
  if (!urlCache.has(key)) urlCache.set(key, paperCanvas(opt).toDataURL('image/jpeg', 0.9));
  return urlCache.get(key);
}
