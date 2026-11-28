// 包裹（第二版）：一只真的有深度的盒子。先是打开的，底下垫着拉菲草，自己把贺卡、拍立得、券卡、小物件摆进去；
// 摆好以后镜头斜过来，盖子落下、丝带缠上、蝴蝶结弹出来（3D），再回到正上方给盒面贴装饰。
// 收到的人反过来：解丝带、掀盖子，看见里面摆着的东西，一件一件拿出来。
import { el, tween, wait, ease, clamp, rng, TAU } from './core.js';
import { linerURL } from './envelope.js';
import { audio } from './audio.js';
import { CATALOG } from './stickers.js';
const STK = new Map(CATALOG.map((c) => [c.id, c]));

export const BOX = { S: 480, WALL: 16, IN: 448, D: 150 };
// 每种东西最多放几件；每件占多少「体积」（盒子算 100）。纸做的又薄又平，按面积折一半；小物件有厚度，按面积算足再加高度
export const LIMITS = { e: 1, p: 2, c: 3, o: 4, s: 8 };
export const KIND_NAME = { e: '贺卡', p: '拍立得', c: '券卡', o: '小物件', s: '贴纸' };
// 小物件：Polyfork 的低模（画风统一），口红和拍立得是照同样画法自己建的；本机 Blender 渲染（来源见 素材/来源.md）。[名字, 在盒子里的边长, 体积]
export const OBJECTS = { car: ['敞篷车', 128, 13], hatch: ['小汽车', 124, 13], lipstick: ['口红', 96, 8], instant: ['拍立得', 120, 12], headphones: ['耳机', 112, 11], boombox: ['收录机', 128, 13], guitar: ['吉他', 128, 11], skateboard: ['滑板', 128, 10], rollerskate: ['轮滑鞋', 108, 11], backpack: ['双肩包', 112, 12], coffee: ['咖啡', 96, 9], donut: ['甜甜圈', 100, 8], cupcake: ['纸杯蛋糕', 100, 9], duck: ['小黄鸭', 100, 10], cactus: ['仙人掌', 100, 10], gacha: ['扭蛋', 104, 10] };
export const FILLERS = { kraft: ['牛皮色', ['#c9a877', '#b8935f', '#dcc095']], cream: ['奶白', ['#efe4cd', '#e2d3b6', '#faf3e3']], red: ['圣诞红', ['#b3312a', '#96241f', '#cf5046']], green: ['松绿', ['#2f6a4a', '#23523a', '#4a8a66']], mix: ['红绿白', ['#b3312a', '#2f6a4a', '#efe4cd']] };
export const PATTERNS = { plain: '素色', stripe: '条纹', dots: '圆点', plaid: '格子', stars: '星星' };
export const WRAP_COLORS = ['#b3312a', '#1f4a37', '#c3a67f', '#f3ead6', '#7a1f2b', '#2b2521', '#d8a23a'];
export const RIBBON_COLORS = ['#c9a14a', '#b3261f', '#1f5a41', '#f4ead2', '#9c7a4e', '#2b2521'];
export const COUPON_STYLES = { cream: '奶油', green: '松绿', kraft: '牛皮', red: '圣诞红' };
export const COUPON_IDEAS = ['吵架赦免卡', '抱抱券', '奶茶券', '听你的券', '不洗碗券', '愿望券'];
export const BOX_DEFAULTS = { c: '#b3312a', p: 'stripe', r: '#c9a14a', f: 'kraft', s: 1, t: 1, k: [] };

const hex = (c) => { const n = parseInt(String(c).replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (c, to, k) => { const a = hex(c), b = hex(to); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
const lum = (c) => { const [r, g, b] = hex(c); return (r * 299 + g * 587 + b * 114) / 255000; };
const okHex = (c, d) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : d);
// 包装纸：底色 + 花纹。花纹的第二种颜色自动配（深底配奶白，浅底配深一号的同色）
export function wrapBg(box, size = 1) {
  const c = okHex(box.c, BOX_DEFAULTS.c), second = lum(c) > 0.62 ? mix(c, '#5a3d2b', 0.5) : '#f6efe0';
  const kind = { stripe: 'stripe', dots: 'dots', plaid: 'plaid', stars: 'stars' }[box.p];
  if (!kind) return { color: c, image: 'url(assets/paper/neutral.webp)', size: 200 * size + 'px', blend: 'multiply' };
  const [a, b] = kind === 'stripe' || kind === 'plaid' ? [second, c] : [c, second];
  return { color: c, image: `url(${linerURL(kind, a, b)})`, size: ({ stripe: 48, dots: 36, plaid: 64 }[kind] || 54) * size + 'px auto', blend: 'normal' };
}
export function paintWrap(node, box, size) { const w = wrapBg(box, size); node.style.backgroundColor = w.color; node.style.backgroundImage = w.image; node.style.backgroundSize = w.size; node.style.backgroundBlendMode = w.blend; node.style.backgroundRepeat = 'repeat'; }

// —— 每件东西在盒子里占多大（盒内 448×448）、多少体积、在第几层 ——
export function specOf(it) {
  if (it.k === 'e') return { w: 200, h: 274, vol: 18, layer: 0 };
  if (it.k === 'p') return { w: 120, h: 142, vol: 6, layer: 1 };
  if (it.k === 'c') return { w: 168, h: 99, vol: 5, layer: 1 };
  if (it.k === 'o') { const o = OBJECTS[it.id] || OBJECTS.car; return { w: o[1], h: o[1], vol: o[2], layer: 2 }; }
  const c = STK.get(it.id), L = String(it.id).startsWith('j-') ? 92 : 62, k = c ? L / Math.max(c.w, c.h) : 0;   // 贴纸按它自己的长宽比；拼贴的纸片大一号
  return { w: c ? Math.round(c.w * k) : L, h: c ? Math.round(c.h * k) : L, vol: 0, layer: 3 };
}
export const volOf = (items) => items.reduce((s, it) => s + specOf(it).vol, 0);
export const countOf = (items, k) => items.filter((it) => it.k === k).length;
export const canAdd = (items, it) => countOf(items, it.k) < LIMITS[it.k] && volOf(items) + specOf(it).vol <= 100;
const halfBox = (it) => { const s = specOf(it), a = ((it.r || 0) * Math.PI) / 180, c = Math.abs(Math.cos(a)), n = Math.abs(Math.sin(a)); return [(s.w * c + s.h * n) / 2, (s.w * n + s.h * c) / 2]; };
// 吸附：不管拖到哪，放手时都收回盒子里面（按它转过以后的外框算，一点都不出边）
export function snapIn(it) { const [hw, hh] = halfBox(it), m = 6; it.x = Math.round(clamp(it.x, hw + m, BOX.IN - hw - m)); it.y = Math.round(clamp(it.y, hh + m, BOX.IN - hh - m)); return it; }
// 新放进来的东西：在盒子里挑一个和别的东西叠得最少的位置
export function placeNew(items, it, seed = 1) {
  const r = rng(seed * 7919 + items.length * 131), s = specOf(it); it.r = s.layer === 2 ? 0 : Math.round(r.range(-11, 11));
  let best = null;
  for (let gy = 0; gy < 7; gy++) for (let gx = 0; gx < 7; gx++) {
    const c = snapIn({ ...it, x: 40 + gx * 61, y: 40 + gy * 61 }), [hw, hh] = halfBox(c); let over = 0;
    for (const o of items) { if (specOf(o).layer === 0 && s.layer !== 0) { over += 0.15 * Math.max(0, 1 - Math.hypot(o.x - c.x, o.y - c.y) / 200); continue; } const [ow, oh] = halfBox(o); const dx = Math.min(c.x + hw, o.x + ow) - Math.max(c.x - hw, o.x - ow), dy = Math.min(c.y + hh, o.y + oh) - Math.max(c.y - hh, o.y - oh); if (dx > 0 && dy > 0) over += (dx * dy) / (hw * hh * 4); }
    const score = over + r() * 0.05 + (Math.hypot(c.x - 224, c.y - 224) / 448) * 0.08;
    if (!best || score < best.score) best = { score, x: c.x, y: c.y };
  }
  it.x = best.x; it.y = best.y; return it;
}

// —— 一件小礼物的样子（券卡、拍立得）。券卡中间那一大块是刮刮乐：刮开看到的就是券名 ——
export function giftEl(g, ctx = {}) {
  if (g.k === 'p') {
    const p = el('div', 'gift polaroid'); el('i', 'pl-tape', p);
    const ph = el('div', 'pl-photo', p); if (g.img) ph.style.backgroundImage = `url(data:image/jpeg;base64,${g.img})`; else ph.classList.add('empty');
    el('div', 'pl-cap', p).textContent = g.c || ''; return p;
  }
  const c = el('div', 'gift coupon c-' + (COUPON_STYLES[g.s] ? g.s : 'cream'));
  const stub = el('div', 'cp-stub', c); el('span', '', stub).textContent = 'GIFT'; el('b', '', stub).textContent = String(ctx.no || 1).padStart(3, '0');
  const main = el('div', 'cp-main', c);
  el('div', 'cp-line', main).textContent = g.d || '';
  const sec = el('div', 'cp-secret', main), name = el('span', '', sec), t = (g.t || '').trim(); name.textContent = t; name.style.fontSize = (t.length <= 4 ? 50 : t.length <= 6 ? 42 : t.length <= 8 ? 34 : 28) + 'px';
  if (g.sc && t && !g._done) el('canvas', 'cp-foil', sec);
  const foot = el('div', 'cp-foot', main); el('span', '', foot).textContent = ctx.to ? `给 ${ctx.to}` : ''; el('span', '', foot).textContent = ctx.from ? `${ctx.from} 兑付` : '';
  return c;
}
function foil(cv, onDone) {
  const W = (cv.width = Math.round(cv.offsetWidth * 2) || 2), H = (cv.height = Math.round(cv.offsetHeight * 2) || 2), g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#d9c58a'); gr.addColorStop(0.35, '#f4e7b9'); gr.addColorStop(0.6, '#c9ae68'); gr.addColorStop(1, '#ead9a4');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(120,90,30,.28)'; for (let y = 16; y < H; y += 32) for (let x = (y / 32) % 2 ? 18 : 40; x < W; x += 44) { g.beginPath(); for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, q = k % 2 ? 2.6 : 7.5; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }
  if (!onDone) return;
  let down = false, last = null, moves = 0;
  const at = (e) => { const b = cv.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * W, ((e.clientY - b.top) / b.height) * H]; };
  const rub = (e) => { const [x, y] = at(e); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 52; g.lineCap = 'round'; g.beginPath(); g.moveTo(...(last || [x, y])); g.lineTo(x, y); g.stroke(); g.beginPath(); g.arc(x, y, 26, 0, TAU); g.fill(); last = [x, y];
    if (++moves % 7 === 0) { audio.sfx('tick', { gain: 0.03 }); const d = g.getImageData(0, 0, W, H).data; let clear = 0, n = 0; for (let i = 3; i < d.length; i += 64) { n++; if (d[i] < 40) clear++; } if (clear / n > 0.5) { cv.style.pointerEvents = 'none'; cv.classList.add('gone'); onDone(); } } };
  cv.addEventListener('pointerdown', (e) => { down = true; last = null; cv.setPointerCapture(e.pointerId); audio.unlock(); rub(e); e.preventDefault(); e.stopPropagation(); });
  cv.addEventListener('pointermove', (e) => { if (down) rub(e); });
  const up = () => { down = false; last = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}
export function paintFoils(root, live, onDone) { root.querySelectorAll('.cp-foil').forEach((cv) => foil(cv, live ? onDone : null)); }
export function giftThumb(g, scale, ctx) {
  const w = g.k === 'p' ? 300 : 400, h = g.k === 'p' ? 356 : 236, box = el('div', 'gift-thumb');
  box.style.width = w * scale + 'px'; box.style.height = h * scale + 'px';
  const inner = giftEl(g, ctx); inner.style.transform = `scale(${scale})`; box.appendChild(inner);
  requestAnimationFrame(() => paintFoils(box, false)); return box;
}
export const objectSrc = (id) => `assets/objects/${OBJECTS[id] ? id : 'car'}.webp`;
// 点开看一件：放大到屏幕中间。券卡可以刮，拍立得会慢慢显影，小物件轻轻晃
export function openGift(root, g, ctx = {}) {
  const m = el('div', 'gift-modal', root), obj = g.k === 'o', w = obj ? 300 : g.k === 'p' ? 300 : 400, h = obj ? 300 : g.k === 'p' ? 356 : 236;
  const sc = Math.min(1.5, (root.clientWidth * 0.86) / w, (root.clientHeight * 0.66) / h);
  const holder = el('div', 'gm-holder', m); holder.style.width = w * sc + 'px'; holder.style.height = h * sc + 'px';
  if (obj) { const im = el('img', 'gm-obj', holder); im.src = objectSrc(g.id); im.alt = ''; el('div', 'gm-name', m).textContent = (OBJECTS[g.id] || [''])[0]; }
  else { const inner = giftEl(g, ctx); inner.style.transform = `scale(${sc})`; holder.appendChild(inner); }
  const x = el('button', 'fab round gm-x', m); x.type = 'button'; x.setAttribute('aria-label', '收起'); x.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const close = () => { m.classList.add('out'); setTimeout(() => m.remove(), 260); ctx.onClose && ctx.onClose(); };
  x.onclick = close; m.addEventListener('pointerdown', (e) => { if (e.target === m) close(); });
  audio.sfx('paper', { gain: 0.08 });
  requestAnimationFrame(() => paintFoils(holder, true, () => { g._done = true; audio.sfx('sparkle'); holder.classList.add('won'); }));
  return m;
}
// 一枚邮票：齿孔边的小纸片，中间印着这张卡的那棵树
export function stampCanvas(tree, paper, size = 92) {
  const W = size, H = Math.round(size * 1.22), c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; const g = c.getContext('2d'); g.scale(2, 2);
  g.fillStyle = '#fffdf6'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i <= 9; i++) for (const y of [0, H]) { g.beginPath(); g.arc((i * W) / 9, y, 3.6, 0, TAU); g.fill(); }
  for (let i = 0; i <= 11; i++) for (const x of [0, W]) { g.beginPath(); g.arc(x, (i * H) / 11, 3.6, 0, TAU); g.fill(); }
  g.globalCompositeOperation = 'source-over'; g.fillStyle = paper || '#1c3a2c'; g.fillRect(9, 9, W - 18, H - 18);
  if (tree) { const off = document.createElement('canvas'); off.width = 600; off.height = 840; try { tree.draw(off.getContext('2d'), 1, { time: 0, tx: 0, ty: 0 }); g.drawImage(off, 60, 110, 480, 640, 11, 11, W - 22, ((W - 22) * 640) / 480); } catch (e) { /* 画不出来就留一块纯色 */ } }
  return c;
}
// 拉菲草：一堆折成锯齿的细纸条，乱乱地铺满盒底
const fillCache = new Map();
export function fillerURL(id) {
  if (fillCache.has(id)) return fillCache.get(id);
  const cols = (FILLERS[id] || FILLERS.kraft)[1], S = BOX.IN, c = document.createElement('canvas'); c.width = c.height = S * 1.5; const g = c.getContext('2d'), r = rng(id.length * 97 + 5); g.scale(1.5, 1.5);
  g.fillStyle = mix(cols[1], '#1a0d05', 0.5); g.fillRect(0, 0, S, S); g.lineJoin = 'miter'; g.lineCap = 'butt';
  for (let i = 0; i < 760; i++) {
    const col = cols[r.int(0, cols.length - 1)], shade = mix(col, r() < 0.5 ? '#000000' : '#ffffff', r.range(0, 0.22) * (i < 300 ? 1.6 : 1));
    let x = r.range(-20, S + 20), y = r.range(-20, S + 20); const a = r.range(0, TAU), n = r.int(4, 9), seg = r.range(8, 13), amp = r.range(5, 9), w = r.range(4, 6.5), pts = [[x, y]];
    for (let k = 1; k <= n; k++) { x += Math.cos(a) * seg; y += Math.sin(a) * seg; const s = k % 2 ? 1 : -1; pts.push([x + Math.cos(a + Math.PI / 2) * amp * s, y + Math.sin(a + Math.PI / 2) * amp * s]); }
    g.shadowColor = 'rgba(20,10,0,.45)'; g.shadowBlur = 3; g.shadowOffsetY = 1.6; g.strokeStyle = shade; g.lineWidth = w; g.beginPath(); pts.forEach((p, k) => (k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
    g.shadowColor = 'transparent'; g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 1; g.beginPath(); pts.forEach((p, k) => (k ? g.lineTo(p[0] - 1, p[1] - 1.4) : g.moveTo(p[0] - 1, p[1] - 1.4))); g.stroke();
  }
  const url = c.toDataURL('image/jpeg', 0.86); fillCache.set(id, url); return url;
}

// 蝴蝶结：Blender 建的 3D 缎带模型，渲染成一张灰度图（素材/物件原图/做蝴蝶结.py）。
// 网页里把它「强光」叠在丝带的颜色上：亮的地方更亮、暗的地方更暗，所以什么颜色的丝带都是同一个真模型
const BOW = '<i class="bow-ink"></i>';

export class Parcel {
  // o: { box, tree, paper, items, ctx:{to, from, env, seal}, editable, onChange, onSelect, onRemove, onPick }
  constructor(o = {}) {
    this.el = el('div', 'parcel'); this.rig = el('div', 'bx', this.el);
    el('div', 'bx-shadow', this.rig);
    this.floor = el('div', 'bx-floor', this.rig); this.fill = el('div', 'bx-fill', this.floor); this.layer = el('div', 'bx-items', this.floor);
    this.walls = ['n', 's', 'w', 'e'].map((d) => { const w = el('div', 'bx-wall ' + d, this.rig); el('i', 'in', w); const out = el('i', 'out', w); el('b', 'rb', out); return w; });
    this.lid = el('div', 'bx-lid', this.rig); this.top = el('div', 'lid-top', this.lid);
    ['n', 's', 'w', 'e'].forEach((d) => { const s = el('i', 'lid-skirt ' + d, this.lid); el('b', 'rb', s); });
    el('i', 'lid-rib v', this.top); el('i', 'lid-rib h', this.top);
    this.stamp = el('div', 'pc-stamp', this.top);
    this.tag = el('div', 'pc-tag', this.top); el('i', '', this.tag).textContent = 'To'; this.tagName = el('b', '', this.tag);
    this.deco = el('div', 'lid-deco', this.top);
    this.bow = el('div', 'pc-bow', this.top); this.bow.innerHTML = BOW;
    this.anchor = el('i', 'bow-anchor', this.top);
    this.o = {}; this.items = []; this.sel = null; this.closed = false; this.busy = false;
    this._view(0, 0); this._lid(0, 0); this._vars(0, 0); this.lid.style.visibility = 'hidden';
    this.update(o); this._bind();
  }
  _view(ax, az) { this.ax = ax; this.az = az; this.rig.style.setProperty('--ax', ax + 'deg'); this.rig.style.setProperty('--az', az + 'deg'); this._cull(); this._bowFly(); }
  // 盖子盖严、又是从正上方看的时候，盒壁和盒底反正看不见，干脆不画（有的屏幕缩放比例下，浏览器会把盒壁错排到盖子上面，露出一条暗边）
  _cull() { this.rig.classList.toggle('cull', this.lid.style.visibility !== 'hidden' && (this._lz || 0) < 1 && (this._lo ?? 1) > 0.99 && (this.ax || 0) < 0.5); }
  _lid(z, a) { this._lz = z; this._lo = a; this.lid.style.setProperty('--lz', z + 'px'); this.lid.style.setProperty('--lo', a); this._cull(); this._bowFly(); }   // 透明度设在每个面上：设在整个盖子上会把 3D 压扁
  _vars(rp, bp) { this._bp = bp; this.rig.style.setProperty('--rp', rp); this.rig.style.setProperty('--bp', bp); this._bowFly(); }
  // 蝴蝶结有两张图：正上方看的那张平贴在盒面上；镜头一斜，就换成斜着看的那张。
  // 斜的那张不放在 3D 盒子里（放进去飘带会被盒盖切掉），而是每帧量出「结」在屏幕上的位置，把图贴在那儿
  _bowFly() {
    if (!this.anchor) return;
    const f = clamp((this.ax || 0) / 56), layer = this.el.parentNode, lidOn = this.lid.style.visibility !== 'hidden';
    this.bow.style.opacity = 1 - clamp(f * 2.6);
    if (f <= 0.02 || !layer || !lidOn) { if (this.fly) this.fly.style.display = 'none'; return; }
    if (!this.fly || this.fly.parentNode !== layer) { if (this.fly) this.fly.remove(); this.fly = el('div', 'bow-fly', layer); el('i', 'bow-ink side', this.fly); }
    const a = this.anchor.getBoundingClientRect(), L = layer.getBoundingClientRect(), ps = parseFloat(this.el.style.getPropertyValue('--ps')) || 1;
    this.fly.style.setProperty('--rib', this.rig.style.getPropertyValue('--rib'));
    this.fly.style.display = ''; this.fly.style.opacity = clamp(f * 2.6 - 0.35) * (this._lo ?? 1);
    this.fly.style.transform = `translate(${a.left - L.left}px, ${a.top - L.top}px) scale(${ps * 1.1 * (this._bp ?? 1)})`;
  }
  update(o) {
    this.o = { ...this.o, ...o }; o = this.o; const b = (this.box = o.box || (o.box = { ...BOX_DEFAULTS }));
    const rib = okHex(b.r, BOX_DEFAULTS.r), wrap = wrapBg(b).color, s = this.rig.style;
    s.setProperty('--rib', rib); s.setProperty('--rib-l', mix(rib, '#ffffff', 0.42)); s.setProperty('--rib-d', mix(rib, '#1a0d05', 0.3)); s.setProperty('--rib-dd', mix(rib, '#1a0d05', 0.58));
    s.setProperty('--wrap', wrap); s.setProperty('--wrap-d', mix(wrap, '#1a0d05', 0.28)); s.setProperty('--wrap-dd', mix(wrap, '#1a0d05', 0.52));
    paintWrap(this.top, b); this.lid.querySelectorAll('.lid-skirt').forEach((n) => paintWrap(n, b)); this.rig.querySelectorAll('.bx-wall .out').forEach((n) => paintWrap(n, b));
    this.fill.style.backgroundImage = `url(${fillerURL(FILLERS[b.f] ? b.f : 'kraft')})`;
    const to = ((o.ctx && o.ctx.to) || '').trim(); this.tagName.textContent = to; this.tag.style.display = b.t && to ? '' : 'none';
    this.stamp.innerHTML = ''; this.stamp.style.display = b.s ? '' : 'none'; if (b.s && o.tree) this.stamp.appendChild(stampCanvas(o.tree, o.paper));
    this.deco.innerHTML = ''; (b.k || []).slice(0, 6).forEach((d, i) => { const im = el('img', 'lid-stk', this.deco); im.alt = ''; im.draggable = false; im.src = `assets/stickers/${d[0]}.webp`; im.style.left = d[1] + 'px'; im.style.top = d[2] + 'px'; im.style.setProperty('--r', (d[3] || 0) + 'deg'); im.dataset.i = i; });
    if (o.items) this.setItems(o.items);
  }
  // 把盒子里的东西画出来。位置是盒内坐标（0–448），按层叠：贺卡最下面，纸片在中间，小物件和贴纸在上面
  setItems(items) {
    this.items = items; this.layer.innerHTML = ''; const ctx = this.o.ctx || {}; let no = 0;
    [...items].sort((a, b) => specOf(a).layer - specOf(b).layer).forEach((it) => {
      const s = specOf(it), n = el('div', 'bx-it k-' + it.k, this.layer); n._it = it; Object.defineProperty(it, '_n', { value: n, writable: true, enumerable: false, configurable: true });   // 不参与存盘
      n.style.width = s.w + 'px'; n.style.height = s.h + 'px';
      if (it.k === 'e') { n.classList.add('it-env'); const e = ctx.env || {}; n.style.backgroundColor = e.base || '#e6dcc7'; if (e.img) n.style.backgroundImage = `url(${e.img})`; const sl = el('i', 'ie-seal', n); sl.style.background = ctx.seal || '#a4262b'; el('span', 'ie-to', n).textContent = (ctx.to || '').trim(); }
      else if (it.k === 'p' || it.k === 'c') n.appendChild(giftThumb(it, it.k === 'p' ? 0.4 : 0.42, { ...ctx, no: it.k === 'c' ? ++no : 0 }));
      else { const im = el('img', '', n); im.alt = ''; im.draggable = false; im.src = it.k === 'o' ? objectSrc(it.id) : `assets/stickers/${it.id}.webp`; }
      this._place(it);
    });
    if (this.sel && !items.includes(this.sel)) this.sel = null; this._paintSel();
  }
  _place(it) { const n = it._n; if (!n) return; n.style.left = it.x + 'px'; n.style.top = it.y + 'px'; n.style.setProperty('--r', (it.r || 0) + 'deg'); }
  _paintSel() { this.layer.querySelectorAll('.bx-it').forEach((n) => n.classList.toggle('sel', n._it === this.sel)); }
  select(it) { this.sel = it || null; this._paintSel(); this.o.onSelect && this.o.onSelect(this.sel); }
  fit(box, k = 0.7) { const s = Math.min(1, (box.clientWidth * 0.84) / 520, (box.clientHeight * k) / 520); this.el.style.setProperty('--ps', s); }
  // 把屏幕上的点换成盒内坐标（只在正上方看的时候用）
  _pt(e, node) { const b = node.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * node.offsetWidth, ((e.clientY - b.top) / b.height) * node.offsetHeight]; }
  _bind() {
    let drag = null;
    this.layer.addEventListener('pointerdown', (e) => {
      const n = e.target.closest('.bx-it'); if (!n || this.closed || this.busy) return;
      if (!this.o.editable) { this.o.onPick && this.o.onPick(n._it, n); return; }
      e.preventDefault(); audio.unlock(); this.select(n._it); const [x, y] = this._pt(e, this.layer);
      drag = { it: n._it, dx: n._it.x - x, dy: n._it.y - y, n }; n.classList.add('drag'); this.layer.setPointerCapture(e.pointerId);
    });
    this.layer.addEventListener('pointermove', (e) => { if (!drag) return; const [x, y] = this._pt(e, this.layer); drag.it.x = x + drag.dx; drag.it.y = y + drag.dy; drag.out = x < -70 || y < -70 || x > BOX.IN + 70 || y > BOX.IN + 70; drag.n.classList.toggle('leaving', drag.out && drag.it.k !== 'e'); this._place(drag.it); });
    const drop = () => { if (!drag) return; const d = drag; drag = null; d.n.classList.remove('drag', 'leaving');
      if (d.out && d.it.k !== 'e') { audio.sfx('pluck'); this.o.onRemove && this.o.onRemove(d.it); return; }
      snapIn(d.it); d.n.classList.add('snap'); this._place(d.it); setTimeout(() => d.n.classList.remove('snap'), 320); audio.sfx('tick'); this.o.onChange && this.o.onChange(); };
    this.layer.addEventListener('pointerup', drop); this.layer.addEventListener('pointercancel', drop);
    // 盒面上的贴纸：封好以后可以拖着挪，拖出盒子就拿掉
    let sd = null;
    this.deco.addEventListener('pointerdown', (e) => { const n = e.target.closest('.lid-stk'); if (!n || !this.o.editable || !this.closed || this.busy) return; e.preventDefault(); const [x, y] = this._pt(e, this.top), d = this.box.k[+n.dataset.i]; sd = { n, d, dx: d[1] - x, dy: d[2] - y }; this.deco.setPointerCapture(e.pointerId); });
    this.deco.addEventListener('pointermove', (e) => { if (!sd) return; const [x, y] = this._pt(e, this.top); sd.d[1] = Math.round(x + sd.dx); sd.d[2] = Math.round(y + sd.dy); sd.out = x < -40 || y < -40 || x > 536 || y > 536; sd.n.style.left = sd.d[1] + 'px'; sd.n.style.top = sd.d[2] + 'px'; sd.n.style.opacity = sd.out ? 0.4 : 1; });
    const sdrop = () => { if (!sd) return; const d = sd; sd = null; if (d.out) this.box.k.splice(this.box.k.indexOf(d.d), 1); else { d.d[1] = clamp(d.d[1], 34, 462); d.d[2] = clamp(d.d[2], 34, 462); } this.update({}); audio.sfx('stick'); this.o.onChange && this.o.onChange(); };
    this.deco.addEventListener('pointerup', sdrop); this.deco.addEventListener('pointercancel', sdrop);
  }
  // 新东西飞进盒子：从上面落下来，弹一下
  dropIn(it) { const n = it._n; if (!n) return; n.classList.add('drop'); setTimeout(() => n.classList.remove('drop'), 700); audio.sfx('stick'); }
  setClosed(c) { this.closed = !!c; this.lid.style.visibility = c ? '' : 'hidden'; this._cull(); this._lid(0, c ? 1 : 0); this._vars(c ? 1 : 0, c ? 1 : 0); this._view(0, 0); this.el.classList.toggle('closed', this.closed); }
  // 封箱：镜头斜过来 → 盖子落下 → 丝带缠上 → 蝴蝶结弹出来 → 镜头回到正上方
  async seal() {
    if (this.busy || this.closed) return; this.busy = true; this.select(null);
    this.lid.style.visibility = ''; this._lid(460, 0); this._vars(0, 0);
    await tween(0.9, (t) => this._view(56 * t, -30 * t), { ease: ease.inOutCubic });
    audio.sfx('slide', { dur: 0.5 });
    await tween(0.75, (t) => this._lid(460 * (1 - t), clamp(t * 3)), { ease: ease.inCubic });
    audio.sfx('thunk'); await tween(0.22, (t) => this._lid(-7 * Math.sin(t * Math.PI), 1), { ease: ease.linear });
    audio.sfx('slide', { dur: 0.6 }); await tween(0.7, (t) => this._vars(t, 0), { ease: ease.inOutCubic });
    audio.sfx('pop'); await tween(0.5, (t) => this._vars(1, t), { ease: (t) => ease.outBack(t, 2.2) });
    await wait(0.55);
    await tween(0.9, (t) => this._view(56 * (1 - t), -30 * (1 - t)), { ease: ease.inOutCubic });
    this.closed = true; this.el.classList.add('closed'); this.busy = false;
  }
  // 拆箱：镜头斜过来 → 蝴蝶结松开、丝带抽走 → 盖子掀起来飞走、撒纸屑 → 镜头回到正上方，看见里面的东西
  async unseal() {
    if (this.busy || !this.closed) return; this.busy = true;
    await tween(0.8, (t) => this._view(56 * t, -30 * t), { ease: ease.inOutCubic });
    audio.sfx('slide', { dur: 0.5 }); await tween(0.4, (t) => this._vars(1, 1 - t), { ease: ease.inCubic });
    await tween(0.55, (t) => this._vars(1 - t, 0), { ease: ease.inOutCubic });
    audio.sfx('paper'); this._confetti();
    await tween(0.8, (t) => this._lid(520 * t, 1 - clamp((t - 0.35) / 0.65)), { ease: ease.inCubic });
    this.lid.style.visibility = 'hidden'; this._cull(); audio.sfx('sparkle');
    this.layer.classList.add('reveal');
    await tween(0.9, (t) => this._view(56 * (1 - t), -30 * (1 - t)), { ease: ease.inOutCubic });
    this.closed = false; this.el.classList.remove('closed'); this.busy = false;
  }
  _confetti() { const cols = ['#b3312a', '#e2c273', '#1f5a41', '#fff6e0', this.rig.style.getPropertyValue('--rib')];
    for (let i = 0; i < 40; i++) { const c = el('i', 'pc-confetti', this.el), a = (i / 40) * TAU + Math.random() * 0.5, d = 190 + Math.random() * 220; c.style.cssText = `background:${cols[i % 5]};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d - 90}px;--rot:${(Math.random() - 0.5) * 900}deg;width:${6 + Math.random() * 7}px;height:${10 + Math.random() * 9}px;animation-delay:${0.25 + Math.random() * 0.15}s`; setTimeout(() => c.remove(), 2200); } }
  async leave() { await tween(0.5, (t) => { this.el.style.opacity = 1 - t; this.el.style.transform = `translateY(${t * 50}px) scale(${1 - 0.08 * t})`; }, { ease: ease.inCubic }); if (this.fly) this.fly.remove(); this.el.remove(); }
}

// 选一张照片 → 裁成正方形、压小（照片是写在链接里的，太大链接会长得发不出去）
export function pickPhoto() {
  return new Promise((resolve) => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => { const f = inp.files && inp.files[0]; if (!f) return resolve(null); const im = new Image(), url = URL.createObjectURL(f);
      im.onload = () => { const S = 220, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), m = Math.min(im.naturalWidth, im.naturalHeight); g.drawImage(im, (im.naturalWidth - m) / 2, (im.naturalHeight - m) / 2, m, m, 0, 0, S, S); URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', 0.6).split(',')[1]); };
      im.onerror = () => { URL.revokeObjectURL(url); resolve(null); }; im.src = url; };
    inp.click();
  });
}

// 贺卡拿出来以后，其余的小礼物排在旁边，点一下再看
export function giftShelf(root, gifts, ctx) {
  const shelf = el('div', 'gift-shelf', root); let no = 0;
  gifts.forEach((g, i) => {
    let t; if (g.k === 'o') { t = el('div', 'gift-thumb obj'); const im = el('img', '', t); im.src = objectSrc(g.id); im.alt = (OBJECTS[g.id] || [''])[0]; }
    else t = giftThumb(g, g.k === 'p' ? 0.34 : 0.32, { ...ctx, no: g.k === 'c' ? ++no : 0 });
    t.style.setProperty('--r', [-5, 4, -3, 6, -4, 5][i % 6] + 'deg'); t.style.animationDelay = i * 0.08 + 's'; t.classList.add('pop'); t.onclick = () => openGift(root, g, ctx); shelf.appendChild(t);
  });
  return shelf;
}
