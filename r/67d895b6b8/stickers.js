// 贴纸：目录、摆放、拖动、缩放旋转、层级、挂到树枝上（会晃）。
import { clock, tween, ease, el, clamp, Spring, TAU, rng } from './core.js';
import { foilGradient } from './trees/foil.js';

const RAW = [["bauble", "圣诞球", 326, 400, 1], ["bell", "铃铛", 400, 391, 1], ["ginger", "姜饼人", 357, 400, 1], ["cane", "拐杖糖", 246, 400, 1], ["sock", "圣诞袜", 285, 400, 1], ["star", "金星", 400, 375, 1], ["mitten", "手套", 327, 400, 1], ["cone", "松果", 379, 400, 1], ["wreath", "花环", 400, 387, 1], ["lantern", "提灯", 245, 400, 1], ["holly", "冬青", 387, 400, 0], ["bow", "蝴蝶结", 400, 359, 0], ["gift", "礼物", 391, 400, 0], ["mistletoe", "槲寄生", 400, 373, 0], ["snowman", "雪人", 299, 400, 0], ["deer", "小鹿", 301, 400, 0], ["robin", "知更鸟", 400, 337, 0], ["cocoa", "热可可", 339, 400, 0], ["candle", "蜡烛", 349, 400, 0], ["globe", "雪景球", 347, 400, 0], ["hat", "圣诞帽", 400, 307, 0], ["house", "小木屋", 400, 361, 0], ["pudding", "布丁", 400, 347, 0], ["pine", "小松树", 339, 400, 0], ["penguin", "小企鹅", 369, 400, 0], ["bear", "北极熊", 352, 400, 0], ["nutcracker", "胡桃夹子", 195, 400, 0], ["angel", "小天使", 400, 397, 0], ["sleigh", "雪橇", 400, 370, 0], ["skates", "溜冰鞋", 400, 356, 1], ["gbhouse", "姜饼屋", 400, 383, 0], ["beanie", "毛线帽", 371, 400, 1], ["tag", "吊牌", 333, 400, 1], ["lights", "彩灯", 400, 360, 0], ["mint", "薄荷糖", 400, 393, 1], ["wine", "热红酒", 379, 400, 0]];

// 拼贴风的纸质贴纸（素材/贴纸原图/做拼贴贴纸.py 画的）：撕纸片、邮票、票根、胶带、剪纸、拼字
RAW.push(["j-kraft", "牛皮纸片", 300, 220, 0], ["j-grid", "方格纸", 300, 239, 0], ["j-lined", "横线纸", 300, 186, 0], ["j-music", "旧乐谱", 300, 170, 0], ["j-news", "剪报", 276, 300, 0], ["j-check", "棋盘格", 300, 300, 0], ["j-stamp-moon", "月亮邮票", 195, 240, 0], ["j-stamp-sun", "太阳邮票", 195, 240, 0], ["j-stamp-bird", "小鸟邮票", 195, 240, 0], ["j-stamp-flower", "花邮票", 195, 240, 0], ["j-postmark", "邮戳", 260, 187, 0], ["j-ticket", "入场券", 300, 133, 0], ["j-tag", "吊牌", 300, 152, 0], ["j-care", "小心轻放", 300, 124, 0], ["j-burst", "爆炸贴", 250, 250, 0], ["j-tape-stripe", "条纹胶带", 280, 66, 0], ["j-tape-dot", "波点胶带", 280, 66, 0], ["j-tape-check", "格子胶带", 280, 66, 0], ["j-tape-plain", "牛皮胶带", 280, 66, 0], ["j-star", "剪纸星", 240, 227, 0], ["j-heart", "剪纸心", 240, 218, 0], ["j-leaf", "剪纸叶", 116, 280, 0], ["j-bloom", "剪纸花", 240, 235, 0], ["j-moon", "剪纸月亮", 204, 220, 0], ["j-squiggle", "波浪线", 260, 79, 0], ["j-aster", "星号", 200, 200, 0], ["j-arrow", "箭头", 240, 102, 0], ["j-smile", "笑脸", 230, 230, 0], ["j-bubble", "对话框", 250, 180, 0], ["j-film", "胶片", 290, 113, 0], ["j-record", "唱片", 230, 230, 0], ["j-w-love", "拼字 LOVE", 300, 110, 0], ["j-w-you", "拼字 YOU", 300, 179, 0], ["j-w-hello", "拼字 HELLO", 300, 102, 0], ["j-w-xoxo", "拼字 XOXO", 300, 117, 0], ["j-w-2026", "拼字 2026", 300, 121, 0]);

const BASE = 92;       // s=1 时最长边的像素
const STRING = 15;     // 挂绳长度
const SNAP = 42;       // 离挂点多近算挂上

export const CATALOG = RAW.map(([id, label, w, h, hang]) => ({ id, label, w, h, hang: !!hang, src: `assets/stickers/${id}.webp` }));

// 代码画的几枚：烫金的星和月亮、白雪花、纸胶带
function codeSticker(id, label, w, h, hang, paint) {
  const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'); g.scale(2, 2);
  paint(g, w, h);
  CATALOG.push({ id, label, w, h, hang, src: c.toDataURL(), code: true });
}
function burst(g, x, y, R, n, thin) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + (i * Math.PI) / n, rr = i % 2 ? R * thin : (i % 4 === 0 ? R : R * 0.6); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); }
codeSticker('f-star', '星芒', 200, 200, true, (g) => { g.fillStyle = foilGradient(g, 0, 0, 0, 0, 200, 200); burst(g, 100, 100, 92, 8, 0.14); g.fill(); g.translate(100, 100); g.rotate(Math.PI / 8); burst(g, 0, 0, 44, 8, 0.2); g.fill(); });
codeSticker('f-moon', '月亮', 200, 200, true, (g) => { g.fillStyle = foilGradient(g, 0.1, 0, 0, 0, 200, 200); g.beginPath(); g.arc(100, 100, 86, 0, TAU); g.arc(132, 84, 70, 0, TAU, true); g.fill('evenodd'); });
codeSticker('f-dots', '金点', 200, 200, false, (g) => { g.fillStyle = foilGradient(g, -0.1, 0, 0, 0, 200, 200); const r = rng(5); for (let i = 0; i < 9; i++) { const x = r.range(24, 176), y = r.range(24, 176); if (i % 3 === 0) { burst(g, x, y, r.range(12, 22), 4, 0.18); g.fill(); } else { g.beginPath(); g.arc(x, y, r.range(3, 8), 0, TAU); g.fill(); } } });
for (const [id, label, seed] of [['w-flake1', '雪花', 3], ['w-flake2', '雪花', 9]]) {
  codeSticker(id, label, 200, 200, true, (g) => {
    const r = rng(seed); g.translate(100, 100); g.strokeStyle = '#fffdf7'; g.lineCap = 'round'; g.lineWidth = 7; g.shadowColor = 'rgba(60,40,20,.28)'; g.shadowBlur = 5; g.shadowOffsetY = 2;
    const br = [[r.range(0.3, 0.45), r.range(0.2, 0.3)], [r.range(0.55, 0.72), r.range(0.14, 0.24)]];
    g.beginPath();
    for (let k = 0; k < 6; k++) { g.rotate(TAU / 6); g.moveTo(0, 0); g.lineTo(0, -86); for (const [p, L] of br) for (const s of [-1, 1]) { g.moveTo(0, -86 * p); g.lineTo(s * 86 * L * 0.87, -86 * p - 86 * L * 0.5); } }
    g.stroke();
  });
}
for (const [id, label, a, b, kind] of [['t-red', '红条胶带', '#b3312a', '#f6efe2', 0], ['t-green', '绿格胶带', '#2e6046', '#eef0e4', 1], ['t-gold', '金点胶带', '#f3ecdc', '#c9a045', 2]]) {
  codeSticker(id, label, 260, 64, false, (g, w, h) => {
    g.save(); g.beginPath(); // 两头撕出来的锯齿
    g.moveTo(6, 2); for (let x = 6; x <= w - 6; x += 1) g.lineTo(x, 2); for (let y = 2; y <= h - 2; y += 6) { g.lineTo(w - 2 - (y / 6 % 2) * 4, y); } g.lineTo(w - 6, h - 2); g.lineTo(6, h - 2); for (let y = h - 2; y >= 2; y -= 6) { g.lineTo(2 + (y / 6 % 2) * 4, y); } g.closePath(); g.clip();
    g.globalAlpha = 0.93; g.fillStyle = kind === 2 ? a : b; g.fillRect(0, 0, w, h); g.fillStyle = kind === 2 ? b : a;
    if (kind === 0) { for (let x = -h; x < w + h; x += 22) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 10, h); g.lineTo(x + 10 + h, 0); g.lineTo(x + h, 0); g.fill(); } }
    else if (kind === 1) { g.globalAlpha = 0.5; for (let x = 0; x < w; x += 32) g.fillRect(x + 6, 0, 14, h); g.fillRect(0, 12, w, 14); g.fillRect(0, 44, w, 4); }
    else { for (let x = 14; x < w; x += 24) for (let y = 14; y < h; y += 22) { g.beginPath(); g.arc(x + ((y / 22) | 0) % 2 * 12, y, 3.2, 0, TAU); g.fill(); } }
    g.restore();
  });
}
// 文字贴纸：id 是 'x:' 加上字
const textDefs = new Map();
function textDef(id) {
  const text = [...id.slice(2)].slice(0, 16).join('') || '圣诞快乐';
  const font = '64px "Pinyon Script", "Ma Shan Zheng", "LXGW WenKai", "Kaiti SC", serif';
  const m = document.createElement('canvas').getContext('2d'); m.font = font;
  const w = Math.ceil(m.measureText(text).width) + 48, h = 112;
  const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'); g.scale(2, 2);
  g.font = font; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.strokeStyle = '#fdfbf6'; g.lineWidth = 14; g.strokeText(text, 24, h / 2 + 2);
  g.fillStyle = '#a4262b'; g.fillText(text, 24, h / 2 + 2);
  const d = textDefs.get(id) || { id, label: text, hang: false, code: true, text: true };
  d.w = w; d.h = h; d.src = c.toDataURL(); textDefs.set(id, d); return d;
}
export const defOf = (id) => CATALOG.find((c) => c.id === id) || (String(id).startsWith('x:') ? textDefs.get(id) || textDef(id) : undefined);
export const MAX_STICKERS = 30;

export class Stickers {
  constructor(card, opt = {}) {
    this.card = card; this.opt = opt; this.items = []; this.sel = null; this.editable = !!opt.editable;
    this._off = clock.onFrame((dt) => this._frame(dt));
    if (this.editable) this._bind();
  }
  destroy() { this._off(); this.clear(); }
  clear() { for (const it of this.items) it.el.remove(); this.items = []; this.sel = null; }

  load(list) {
    this.clear(); for (const d of list || []) this._make({ ...d }, false);
    const texts = this.items.filter((it) => it.def.text);   // 字体到了以后把文字贴纸重画一遍
    if (texts.length && document.fonts) document.fonts.load('64px "Pinyon Script", "Ma Shan Zheng", "LXGW WenKai"', texts.map((t) => t.def.label).join('')).then(() => { for (const it of texts) { textDef(it.d.i); it.body.querySelector('img').src = it.def.src; } }).catch(() => {});
  }
  serialize() { return this.items.map((it) => ({ i: it.d.i, l: it.d.l, x: Math.round(it.d.x), y: Math.round(it.d.y), s: +it.d.s.toFixed(2), r: Math.round(it.d.r), h: it.d.h, t: it.d.t || '' })); }

  add(id, layer, x, y, o = {}) {
    if (this.items.length >= MAX_STICKERS) return null;
    const def = defOf(id); if (!def) return null;
    const it = this._make({ i: id, l: layer, x, y, s: o.s || (def.code && id[0] === 't' ? 1.5 : 1), r: o.r ?? 0, h: -1 }, true);
    if (o.snap !== false) this._trySnap(it);
    this._apply(it); this.select(it); this._changed();
    return it;
  }
  _make(d, pop) {
    const def = defOf(d.i); if (!def) return null;
    const k = (def.text ? 150 : BASE) / Math.max(def.w, def.h);
    const it = { d, def, bw: def.w * k, bh: def.h * k, spring: new Spring(0, 34, 2.4) };
    const root = (it.el = el('div', 'stk'));
    it.swing = el('div', 'stk-swing', root);
    it.string = el('div', 'stk-string', it.swing);
    it.body = el('div', 'stk-body', it.swing);
    const img = el('img', '', it.body); img.src = def.src; img.draggable = false; img.alt = def.label;
    it.body.style.width = it.bw + 'px'; it.body.style.height = it.bh + 'px';
    if (this.editable) {
      const mk = (cls, txt) => { const b = el('button', 'stk-h ' + cls, it.body); b.textContent = txt; b.type = 'button'; return b; };
      mk('del', '×'); mk('up', '↑'); mk('rs', '');
    }
    (this.card.layers[d.l] || this.card.layers.cover).appendChild(root);
    this.items.push(it);
    this._apply(it);
    if (pop) tween(0.32, (v) => { it.pop = 1.28 - 0.28 * v; this._apply(it); }, { ease: ease.outBack }).then(() => { it.pop = 1; });
    return it;
  }
  _hangPts() { return (this.card.tree && this.card.tree.hang) || []; }
  _apply(it) {
    const d = it.d, hung = d.h >= 0 && d.l === 'cover';
    const pts = this._hangPts();
    let ax = d.x, ay = d.y, off = 0;
    if (hung && pts[d.h]) { ax = pts[d.h].x; ay = pts[d.h].y; off = STRING + (it.bh * d.s) / 2; d.x = ax; d.y = ay + off; }
    it.hung = hung && !!pts[d.h];
    it.el.style.transform = `translate(${ax}px, ${ay}px)`;
    it.el.classList.toggle('hung', it.hung);
    it.string.style.height = (it.hung ? STRING + 4 : 0) + 'px';
    it.body.style.left = -it.bw / 2 + 'px'; it.body.style.top = off - it.bh / 2 + 'px';
    it.body.style.transform = `rotate(${d.r}deg) scale(${d.s * (it.pop || 1)})`;
    it.body.style.setProperty('--inv', 1 / d.s);
    if (this._note && this._note.it === it) this._placeNote();
  }
  // 悄悄话：一张小纸条从贴纸上方冒出来。hold 是停多久（毫秒），0 就一直留着
  showNote(it, hold = 6500) {
    this.hideNote();
    const layer = it && it.el.parentNode; if (!layer || !it.d.t) return;
    const n = el('div', 'note', layer); n.textContent = it.d.t;
    this._note = { n, it }; this._placeNote();
    if (hold) n._t = setTimeout(() => { if (this._note && this._note.n === n) this.hideNote(); }, hold);
  }
  _placeNote() { const { n, it } = this._note; n.style.left = clamp(it.d.x, 150, 450) + 'px'; n.style.top = Math.max(70, it.d.y - (it.bh * it.d.s) / 2 - 16) + 'px'; }
  hideNote() { if (!this._note) return; clearTimeout(this._note.n._t); this._note.n.remove(); this._note = null; }
  _frame(dt) {
    const tx = this.card.tx || 0;
    for (const it of this.items) {
      if (!it.hung) { if (it._th) { it.swing.style.transform = ''; it._th = 0; } continue; }
      it.spring.target = -tx * 0.16;
      if (it.spring.resting && Math.abs(it.spring.x - (it._th || 0)) < 0.0005) continue;
      const th = it.spring.step(dt); it._th = th;
      it.swing.style.transform = `rotate(${th}rad)`;
    }
  }
  kick(amount = 0.35) { for (const it of this.items) if (it.hung) it.spring.v += (Math.random() - 0.5) * 2 * amount * 6; }
  // 树换了（改名字、换卡）：挂着的贴纸找新树上最近的挂点
  retree() {
    const pts = this._hangPts();
    for (const it of this.items) {
      if (it.d.h >= 0 && it.d.l === 'cover') { const n = this._nearest(it.d.x, it.d.y - STRING - (it.bh * it.d.s) / 2, pts); it.d.h = n ? n.i : -1; it.spring.v += 2; }
      this._apply(it);
    }
  }
  _nearest(x, y, pts, max = Infinity) {
    let best = null, bd = max;
    const taken = new Set(this.items.filter((o) => o.d.h >= 0).map((o) => o.d.h));
    pts.forEach((p, i) => { const dd = Math.hypot(p.x - x, p.y - y); if (dd < bd && (!taken.has(i) || (this._drag && this._drag.it.d.h === i))) { bd = dd; best = { i, p, d: dd }; } });
    return best;
  }
  _trySnap(it) {
    const d = it.d;
    if (!it.def.hang || d.l !== 'cover') { d.h = -1; return false; }
    const topY = d.y - (it.bh * d.s) / 2;
    const n = this._nearest(d.x, topY - STRING * 0.5, this._hangPts(), SNAP);
    if (n) { d.h = n.i; d.r = 0; it.spring.x = (d.x - n.p.x) / 60; it.spring.v = 0; if (this.opt.onSnap) this.opt.onSnap(it); return true; }
    d.h = -1; return false;
  }
  reveal(delay = 0.12) { // 收信时一枚一枚贴上去
    const ps = [];
    this.items.forEach((it, i) => {
      it.el.style.opacity = 0;
      ps.push(tween(0.34, (v) => { it.el.style.opacity = 1; it.pop = 1.35 - 0.35 * v; this._apply(it); }, { ease: ease.outBack, delay: i * delay }).then(() => { it.pop = 1; if (it.hung) it.spring.v += (i % 2 ? 1 : -1) * 2.2; if (this.opt.onSnap) this.opt.onSnap(it, true); }));
    });
    return Promise.all(ps);
  }
  hideAll() { for (const it of this.items) it.el.style.opacity = 0; }
  showAll() { for (const it of this.items) it.el.style.opacity = 1; }

  select(it) {
    if (this.sel === it) return;
    if (this.sel) this.sel.el.classList.remove('sel');
    this.sel = it; if (it) it.el.classList.add('sel');
    this.opt.onSelect && this.opt.onSelect(it);
  }
  remove(it) { it.el.remove(); this.items = this.items.filter((o) => o !== it); if (this.sel === it) this.sel = null; this._changed(); }
  toFront(it) { this.items = this.items.filter((o) => o !== it).concat(it); it.el.parentNode.appendChild(it.el); this._changed(); }
  _changed() { this.card.data.stickers = this.serialize(); this.opt.onChange && this.opt.onChange(); }

  // 这个屏幕位置上是哪枚贴纸（自己按位置算：卡片带三维倾斜时浏览器的点击判定不准）
  at(cx, cy) {
    for (let i = this.items.length - 1; i >= 0; i--) { const it = this.items[i]; if (it.el.style.opacity === '0') continue; const r = it.body.getBoundingClientRect(); if (r.width && cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom) return it; }
    return null;
  }
  // 屏幕坐标 → 卡片坐标
  toCard(layerEl, cx, cy) { const r = layerEl.getBoundingClientRect(); return [((cx - r.left) / r.width) * 600, ((cy - r.top) / r.height) * 840]; }

  _bind() {
    const root = this.card.el;
    const find = (target, e) => { const n = target.closest && target.closest('.stk'); return n ? this.items.find((it) => it.el === n) : (e && !target.closest('button, input') ? this.at(e.clientX, e.clientY) : null); };
    root.addEventListener('pointerdown', (e) => {
      let it = find(e.target, e);
      if (!it && this._drag && e.pointerType === 'touch') it = this._drag.it;   // 第二根手指落在贴纸外面也算捏合
      if (!it) { this.select(null); return; }
      e.preventDefault(); e.stopPropagation();
      const h = e.target.closest('.stk-h');
      if (h && h.classList.contains('del')) { this.remove(it); return; }
      if (h && h.classList.contains('up')) { this.toFront(it); return; }
      this.select(it);
      const layer = it.el.parentNode;
      const [px, py] = this.toCard(layer, e.clientX, e.clientY);
      if (it.d.h >= 0) { it.d.h = -1; it.swing.style.transform = ''; it.spring.x = 0; it.spring.v = 0; this._apply(it); }
      if (h) { // 右下角：转和缩
        this._drag = { it, mode: 'rs', a0: Math.atan2(py - it.d.y, px - it.d.x), d0: Math.hypot(px - it.d.x, py - it.d.y) || 1, r0: it.d.r, s0: it.d.s, layer };
      } else {
        const others = this._ptrs || (this._ptrs = new Map());
        others.set(e.pointerId, [px, py]);
        if (this._drag && this._drag.it === it && others.size === 2) { // 第二根手指：捏合
          const [p1, p2] = [...others.values()];
          this._drag = { it, mode: 'pinch', a0: Math.atan2(p2[1] - p1[1], p2[0] - p1[0]), d0: Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) || 1, r0: it.d.r, s0: it.d.s, layer };
        } else this._drag = { it, mode: 'move', ox: px - it.d.x, oy: py - it.d.y, layer };
      }
      it.el.classList.add('drag');
      try { root.setPointerCapture(e.pointerId); } catch (err) { /* 合成事件没有真指针 */ }
    }, true);
    root.addEventListener('pointermove', (e) => {
      const dg = this._drag; if (!dg) return;
      const it = dg.it; const [px, py] = this.toCard(dg.layer, e.clientX, e.clientY);
      if (this._ptrs && this._ptrs.has(e.pointerId)) this._ptrs.set(e.pointerId, [px, py]);
      if (dg.mode === 'move') { it.d.x = clamp(px - dg.ox, 10, 590); it.d.y = clamp(py - dg.oy, 10, 830); this._hint(it); }
      else {
        let a, dd;
        if (dg.mode === 'pinch') { const [p1, p2] = [...this._ptrs.values()]; if (!p2) return; a = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]); dd = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]); }
        else { a = Math.atan2(py - it.d.y, px - it.d.x); dd = Math.hypot(px - it.d.x, py - it.d.y); }
        it.d.s = clamp(dg.s0 * (dd / dg.d0), 0.35, 3.2);
        let rot = dg.r0 + ((a - dg.a0) * 180) / Math.PI;
        for (const snap of [0, 90, -90, 180, -180]) if (Math.abs(rot - snap) < 4) rot = snap;
        it.d.r = rot;
      }
      this._apply(it);
    });
    const end = (e) => {
      if (this._ptrs) this._ptrs.delete(e.pointerId);
      const dg = this._drag; if (!dg) return;
      if (dg.mode === 'pinch' && this._ptrs.size) { const [p] = [...this._ptrs.values()]; this._drag = { it: dg.it, mode: 'move', ox: p[0] - dg.it.d.x, oy: p[1] - dg.it.d.y, layer: dg.layer }; return; }
      const it = dg.it; it.el.classList.remove('drag');
      if (dg.mode === 'move') this._trySnap(it);
      this._drag = null; this._hint(null);
      this._apply(it); this._changed();
    };
    root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);
  }
  // 拖着能挂的贴纸靠近树枝时，亮一个小点
  _hint(it) {
    if (!this.hintEl) { this.hintEl = el('div', 'stk-hint', this.card.layers.cover); }
    let n = null;
    if (it && it.def.hang && it.d.l === 'cover') n = this._nearest(it.d.x, it.d.y - (it.bh * it.d.s) / 2 - STRING * 0.5, this._hangPts(), SNAP);
    if (n) { this.hintEl.style.transform = `translate(${n.p.x}px, ${n.p.y}px)`; this.hintEl.style.opacity = 1; } else this.hintEl.style.opacity = 0;
  }
}
