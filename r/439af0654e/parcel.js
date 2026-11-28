// 包裹：贺卡和小礼物一起装进一只扎着丝带的盒子里。收到的人先拆包裹（解丝带、掀盖子），再拿出里面的东西。
// 小礼物有两种：券卡（可以做成刮刮乐，刮开才看得见写了什么）、拍立得（自己传一张照片，配上相框和一句话）。
import { el, tween, wait, ease, clamp, TAU } from './core.js';
import { linerURL } from './envelope.js';
import { audio } from './audio.js';

// 包装纸、丝带、券卡的样式
export const WRAPS = { stripe: ['条纹', 'stripe', '#b3312a', '#f6efe0'], dots: ['圆点', 'dots', '#1f4a37', '#f3e3b6'], plaid: ['格子', 'plaid', '#a4262b', '#f7f2e7'], stars: ['星星', 'stars', '#1c3a2c', '#e2c273'], kraft: ['牛皮纸', null, '#b89a74', ''], script: ['花体字', 'type', '#a4262b', '#f7f2e7'] };
export const RIBBONS = { red: '#b3261f', gold: '#c9a14a', green: '#1f5a41', cream: '#f4ead2', twine: '#9c7a4e' };
export const COUPON_STYLES = { cream: '奶油', green: '松绿', kraft: '牛皮', red: '圣诞红' };
export const COUPON_IDEAS = ['吵架赦免卡', '抱抱券', '奶茶券', '听你的券', '不洗碗券', '愿望券'];
export const MAX_GIFTS = 4;
export const BOX_DEFAULTS = { p: 'stripe', r: 'gold', s: 1, k: [] };
// 包裹上最多贴四枚贴纸，位置是定好的（避开丝带、吊牌和邮票）
export const BOX_STICKERS = ['holly', 'cane', 'ginger', 'bell', 'star', 'mitten', 'snowman', 'wreath', 'gift', 'cone'];
const SPOTS = [[352, 356, 96, 9], [112, 118, 88, -11], [366, 190, 70, 14], [150, 300, 66, -6]];
const wrapBg = (id) => { const w = WRAPS[id] || WRAPS.stripe; return w[1] ? `url(${linerURL(w[1], w[2], w[3])})` : `linear-gradient(${w[2]}, ${w[2]}), url(assets/paper/neutral.webp)`; };
export const wrapSample = (sm, id) => { const w = WRAPS[id] || WRAPS.stripe; sm.style.backgroundColor = w[2]; sm.style.backgroundImage = wrapBg(id); sm.style.backgroundRepeat = 'repeat'; sm.style.backgroundSize = w[1] ? ({ stripe: 20, dots: 16, plaid: 28, type: 104 }[w[1]] || 24) + 'px auto' : '160px'; if (!w[1]) sm.style.backgroundBlendMode = 'multiply'; };

// —— 一件小礼物的样子 ——
export function giftEl(g, ctx = {}) {
  if (g.k === 'p') {
    const p = el('div', 'gift polaroid');
    el('i', 'pl-tape', p);
    const ph = el('div', 'pl-photo', p); if (g.img) ph.style.backgroundImage = `url(data:image/jpeg;base64,${g.img})`; else ph.classList.add('empty');
    el('div', 'pl-cap', p).textContent = g.c || '';
    return p;
  }
  const c = el('div', 'gift coupon c-' + (COUPON_STYLES[g.s] ? g.s : 'cream'));
  const stub = el('div', 'cp-stub', c); el('span', '', stub).textContent = 'GIFT'; el('b', '', stub).textContent = String((ctx.no || 1)).padStart(3, '0');
  const main = el('div', 'cp-main', c);
  main.insertAdjacentHTML('beforeend', '<svg class="cp-doodle" viewBox="0 0 60 60" aria-hidden="true"><path d="M30 6l5.5 15.5L52 23 39 33l4.5 16L30 39.5 16.5 49 21 33 8 23l16.5-1.5z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><path d="M6 8c3 1 5 3 6 6M52 46c2 2 3 4 3 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>');
  el('div', 'cp-title', main).textContent = g.t || '';
  const sec = el('div', 'cp-secret', main); el('span', '', sec).textContent = g.d || '';
  if (g.x && (g.d || '').trim() && !g._done) el('canvas', 'cp-foil', sec);
  const foot = el('div', 'cp-foot', main); el('span', '', foot).textContent = ctx.to ? `给 ${ctx.to}` : ''; el('span', '', foot).textContent = ctx.from ? `${ctx.from} 兑付` : '';
  return c;
}
// 刮刮乐那层银箔：画一层带小星星的箔，手指划过的地方擦掉；擦掉大半就整层揭开
function foil(cv, onDone) {
  const r = cv.getBoundingClientRect(), W = (cv.width = Math.round(cv.offsetWidth * 2)), H = (cv.height = Math.round(cv.offsetHeight * 2)), g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#d9c58a'); gr.addColorStop(0.35, '#f4e7b9'); gr.addColorStop(0.6, '#c9ae68'); gr.addColorStop(1, '#ead9a4');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(120,90,30,.28)'; for (let y = 14; y < H; y += 30) for (let x = (y / 30) % 2 ? 16 : 36; x < W; x += 40) { g.beginPath(); for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, q = k % 2 ? 2.4 : 7; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }
  if (!onDone) return;
  let down = false, last = null, moves = 0;
  const at = (e) => { const b = cv.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * W, ((e.clientY - b.top) / b.height) * H]; };
  const rub = (e) => { const [x, y] = at(e); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 46; g.lineCap = 'round'; g.beginPath(); g.moveTo(...(last || [x, y])); g.lineTo(x, y); g.stroke(); g.beginPath(); g.arc(x, y, 23, 0, TAU); g.fill(); last = [x, y];
    if (++moves % 7 === 0) { audio.sfx('tick', { gain: 0.03 }); const d = g.getImageData(0, 0, W, H).data; let clear = 0, n = 0; for (let i = 3; i < d.length; i += 64) { n++; if (d[i] < 40) clear++; } if (clear / n > 0.52) { cv.style.pointerEvents = 'none'; cv.classList.add('gone'); onDone(); } } };
  cv.addEventListener('pointerdown', (e) => { down = true; last = null; cv.setPointerCapture(e.pointerId); audio.unlock(); rub(e); e.preventDefault(); e.stopPropagation(); });
  cv.addEventListener('pointermove', (e) => { if (down) rub(e); });
  const up = () => { down = false; last = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  void r;
}
export function paintFoils(root, live, onDone) { root.querySelectorAll('.cp-foil').forEach((cv) => foil(cv, live ? onDone : null)); }

// 把一件礼物按比例放进一个固定大小的格子里（缩略图、预览都用它）
export function giftThumb(g, scale, ctx) {
  const w = g.k === 'p' ? 300 : 400, h = g.k === 'p' ? 356 : 236, box = el('div', 'gift-thumb');
  box.style.width = w * scale + 'px'; box.style.height = h * scale + 'px';
  const inner = giftEl(g, ctx); inner.style.transform = `scale(${scale})`; box.appendChild(inner);
  requestAnimationFrame(() => paintFoils(box, false));
  return box;
}
// 点开看一件礼物：放大到屏幕中间，券卡可以刮
export function openGift(root, g, ctx) {
  const m = el('div', 'gift-modal', root), w = g.k === 'p' ? 300 : 400, h = g.k === 'p' ? 356 : 236;
  const sc = Math.min(1.5, (root.clientWidth * 0.86) / w, (root.clientHeight * 0.7) / h);
  const holder = el('div', 'gm-holder', m); holder.style.width = w * sc + 'px'; holder.style.height = h * sc + 'px';
  const inner = giftEl(g, ctx); inner.style.transform = `scale(${sc})`; holder.appendChild(inner);
  const x = el('button', 'fab round gm-x', m); x.type = 'button'; x.setAttribute('aria-label', '收起'); x.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const close = () => { m.classList.add('out'); setTimeout(() => m.remove(), 260); };
  x.onclick = close; m.addEventListener('pointerdown', (e) => { if (e.target === m) close(); });
  audio.sfx('paper', { gain: 0.08 });
  requestAnimationFrame(() => paintFoils(holder, true, () => { g._done = true; audio.sfx('sparkle'); holder.classList.add('won'); if (ctx && ctx.onScratched) ctx.onScratched(g); }));
  if (g.k === 'p') { inner.classList.add('develop'); }
  return m;
}
// 拆完包裹以后，小礼物排在贺卡旁边
export function giftShelf(root, gifts, ctx) {
  const shelf = el('div', 'gift-shelf', root);
  const paint = () => { shelf.innerHTML = ''; gifts.forEach((g, i) => { const t = giftThumb(g, g.k === 'p' ? 0.36 : 0.34, { ...ctx, no: i + 1 }); t.style.setProperty('--r', [-5, 4, -3, 6][i % 4] + 'deg'); t.style.animationDelay = i * 0.09 + 's'; t.classList.add('pop'); t.onclick = () => openGift(root, g, { ...ctx, no: i + 1, onScratched: () => setTimeout(paint, 900) }); shelf.appendChild(t); }); };
  paint(); return shelf;
}

// 一枚邮票：齿孔边的小纸片，中间印着这张卡的那棵树
export function stampCanvas(tree, paper, size = 92) {
  const W = size, H = Math.round(size * 1.22), c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; const g = c.getContext('2d'); g.scale(2, 2);
  g.fillStyle = '#fffdf6'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'destination-out'; const n = 9, m = 11;
  for (let i = 0; i <= n; i++) for (const y of [0, H]) { g.beginPath(); g.arc((i * W) / n, y, 3.6, 0, TAU); g.fill(); }
  for (let i = 0; i <= m; i++) for (const x of [0, W]) { g.beginPath(); g.arc(x, (i * H) / m, 3.6, 0, TAU); g.fill(); }
  g.globalCompositeOperation = 'source-over'; g.fillStyle = paper || '#1c3a2c'; g.fillRect(9, 9, W - 18, H - 18);
  if (tree) { const off = document.createElement('canvas'); off.width = 600; off.height = 840; try { tree.draw(off.getContext('2d'), 1, { time: 0, tx: 0, ty: 0 }); g.drawImage(off, 60, 110, 480, 640, 11, 11, W - 22, ((W - 22) * 640) / 480); } catch (e) { /* 画不出来就留一块纯色 */ } }
  return c;
}

const BOW = '<svg viewBox="0 0 200 150" aria-hidden="true"><g fill="var(--rib)" stroke="var(--rib-d)" stroke-width="3" stroke-linejoin="round"><path d="M100 78C72 30 30 22 16 44c-12 20 6 46 34 50 20 3 38-4 50-16z"/><path d="M100 78c28-48 70-56 84-34 12 20-6 46-34 50-20 3-38-4-50-16z"/><path d="M92 84c-16 14-34 34-44 58l20-8 8 14c8-22 16-40 26-56z"/><path d="M108 84c16 14 34 34 44 58l-20-8-8 14c-8-22-16-40-26-56z"/></g><g fill="none" stroke="var(--rib-l)" stroke-width="4" stroke-linecap="round" opacity=".7"><path d="M34 46c10-8 26-4 40 8"/><path d="M166 46c-10-8-26-4-40 8"/></g><ellipse cx="100" cy="80" rx="17" ry="15" fill="var(--rib)" stroke="var(--rib-d)" stroke-width="3"/></svg>';

export class Parcel {
  // o: { box: {p, r, s}, to, tree, paper, peek: [小礼物…] }
  constructor(o = {}) {
    this.el = el('div', 'parcel');
    el('div', 'pc-shadow', this.el);
    this.base = el('div', 'pc-base', this.el); el('div', 'pc-tissue', this.base);
    this.peek = el('div', 'pc-peek', this.base);
    this.lid = el('div', 'pc-lid', this.el);
    this.ribV = el('i', 'pc-rib v', this.lid); this.ribH = el('i', 'pc-rib h', this.lid);
    this.stamp = el('div', 'pc-stamp', this.lid);
    this.tag = el('div', 'pc-tag', this.lid); el('i', '', this.tag).textContent = 'To'; this.tagName = el('b', '', this.tag);
    this.bow = el('button', 'pc-bow', this.lid); this.bow.type = 'button'; this.bow.setAttribute('aria-label', '拆开'); this.bow.innerHTML = BOW;
    this.update(o);
  }
  update(o) {
    Object.assign(this, { o: { ...(this.o || {}), ...o } }); o = this.o;
    const b = { ...BOX_DEFAULTS, ...(o.box || {}) }, w = WRAPS[b.p] || WRAPS.stripe, rc = RIBBONS[b.r] || RIBBONS.gold;
    wrapSample(this.lid, b.p); this.lid.style.backgroundSize = w[1] ? ({ stripe: 48, dots: 36, plaid: 64, type: 220 }[w[1]] || 54) + 'px auto' : '520px';
    this.el.style.setProperty('--rib', rc); this.el.style.setProperty('--wrap', w[2]);
    this.tagName.textContent = (o.to || '').trim(); this.tag.style.display = (o.to || '').trim() ? '' : 'none';
    this.stamp.innerHTML = ''; this.stamp.style.display = b.s ? '' : 'none'; if (b.s && o.tree) this.stamp.appendChild(stampCanvas(o.tree, o.paper));
    this.lid.querySelectorAll('.pc-stk').forEach((n) => n.remove());
    (b.k || []).slice(0, 4).forEach((id, i) => { const im = el('img', 'pc-stk'); im.alt = ''; im.draggable = false; im.src = `assets/stickers/${id}.webp`; const [x, y, w, r] = SPOTS[i]; im.style.cssText = `left:${x}px;top:${y}px;width:${w}px;transform:translate(-50%,-50%) rotate(${r}deg)`; this.lid.insertBefore(im, this.bow); });
    this.peek.innerHTML = ''; (o.peek || []).slice(0, 3).forEach((g, i) => { const t = giftThumb(g, 0.42, { to: o.to, no: i + 1 }); t.style.setProperty('--r', [-9, 7, -3][i] + 'deg'); this.peek.appendChild(t); });
  }
  fit(box) { const s = Math.min(1, (box.clientWidth * 0.82) / 480, (box.clientHeight * 0.66) / 480); this.el.style.setProperty('--ps', s); }
  // 拆：丝带抽走 → 盖子掀起来飞开 → 里面的东西露出来
  async open() {
    if (this.opened) return; this.opened = true; this.bow.classList.remove('pulse');
    audio.sfx('slide', { dur: 0.6 });
    await tween(0.55, (t) => { this.bow.style.transform = `translate(-50%, -50%) scale(${1 - t}) rotate(${t * 70}deg)`; this.bow.style.opacity = 1 - t * t; this.ribV.style.transform = `scaleY(${1 - t})`; this.ribH.style.transform = `scaleX(${1 - t})`; }, { ease: ease.inOutCubic });
    audio.sfx('paper');
    await tween(0.35, (t) => { this.lid.style.transform = `translateY(${-16 * t}px) scale(${1 + 0.05 * t})`; this.lid.style.boxShadow = `0 ${30 + 40 * t}px ${40 + 30 * t}px -18px rgba(30,15,5,${0.55 - 0.2 * t})`; }, { ease: ease.outCubic });
    await tween(0.6, (t) => { this.lid.style.transform = `translate(${t * 62}%, ${-16 - t * 340}px) scale(${1.05 + 0.1 * t}) rotate(${t * 16}deg)`; this.lid.style.opacity = 1 - clamp((t - 0.45) / 0.55); }, { ease: ease.inCubic });
    this.lid.style.visibility = 'hidden';
    const cols = ['#b3312a', '#e2c273', '#1f5a41', '#fff6e0', this.el.style.getPropertyValue('--rib')];
    for (let i = 0; i < 34; i++) { const c = el('i', 'pc-confetti', this.el), a = (i / 34) * TAU + Math.random() * 0.5, d = 170 + Math.random() * 190; c.style.cssText = `background:${cols[i % 5]};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d - 70}px;--rot:${(Math.random() - 0.5) * 900}deg;width:${6 + Math.random() * 7}px;height:${10 + Math.random() * 9}px;animation-delay:${Math.random() * 0.12}s`; setTimeout(() => c.remove(), 1700); }
    this.peek.classList.add('up'); audio.sfx('sparkle');
    await wait(1.05);
  }
  async leave() { await tween(0.5, (t) => { this.el.style.opacity = 1 - t; this.el.style.transform = `translate(-50%, -50%) scale(calc(var(--ps) * ${1 - 0.1 * t})) translateY(${t * 60}px)`; }, { ease: ease.inCubic }); this.el.remove(); }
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
