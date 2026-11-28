// 贺卡本体：封面（纸、树、名字、贴纸层）、内页（留言）、翻开合上、倾斜反光。
import { clock, tween, ease, clamp, el, hiCanvas, hashStr, isCJK } from './core.js';
import { themeById, MSG_FONTS } from './themes.js';
import { paperURL } from './paper.js';

export const CARD_W = 600, CARD_H = 840;

export const DEFAULTS = {
  theme: 'ink', to: '小雨', title: 'Merry Christmas', msg: '今年也辛苦啦。\n愿你的冬天有热可可、有好觉、\n有人惦记。', from: '', v: 0, font: '', stickers: [],
};

export function seedOf(data) { return (hashStr((data.to || '').trim() || '圣诞快乐') + (data.v | 0) * 7919) >>> 0; }

export async function ensureFonts(specs) {
  if (!document.fonts || !document.fonts.load) return;
  try { await Promise.all(specs.map(([font, text]) => document.fonts.load(font, text || 'A'))); } catch (e) { /* 字体没到就用后备字体 */ }
}

export class Card {
  constructor(data = {}, opt = {}) {
    this.data = { ...DEFAULTS, ...data, stickers: [...(data.stickers || [])] };
    this.opt = opt;
    this.growth = opt.growth ?? 1;
    this.nameP = opt.growth === 0 ? 0 : 1;
    this.open = 0;
    this.tx = 0; this.ty = 0;
    this.active = opt.active ?? true;
    this._dirty = true; this._acc = 0;
    this._build();
    this.applyTheme();
    this._off = clock.onFrame((dt, t) => this._frame(dt, t));
  }
  destroy() { this._off && this._off(); this.el.remove(); }

  _build() {
    const root = (this.el = el('div', 'card'));
    const c3 = (this.c3d = el('div', 'c3d', root));
    // 右内页
    const right = (this.right = el('div', 'page right', c3));
    this.rightPaper = el('div', 'paper', right);
    const msg = (this.msgEl = el('div', 'msg', right));
    this.mTitle = el('div', 'm-title', msg);
    this.mTo = el('div', 'm-to', msg);
    this.mBody = el('div', 'm-body', msg);
    this.mFrom = el('div', 'm-from', msg);
    this.layerIn = el('div', 'stk-layer', right); this.layerIn.dataset.layer = 'in';
    this.rightShade = el('div', 'shade', right);
    // 封面这一页（会翻）
    const leaf = (this.leaf = el('div', 'leaf', c3));
    const front = (this.front = el('div', 'face front', leaf));
    this.frontPaper = el('div', 'paper', front);
    const [dc, dg] = hiCanvas(CARD_W, CARD_H, 2); dc.className = 'decor'; front.appendChild(dc); this.decorG = dg;
    const [tc, tg] = hiCanvas(CARD_W, CARD_H, 2); tc.className = 'tree'; front.appendChild(tc); this.treeG = tg; this.treeC = tc;
    const [fc, fg] = hiCanvas(CARD_W, CARD_H, 1.5); fc.className = 'fx'; front.appendChild(fc); this.fxG = fg; this.sparks = [];
    const cap = (this.cap = el('div', 'caption', front));
    this.capName = el('div', 'cap-name', cap);
    this.capTitle = el('div', 'cap-title', cap);
    this.layerCover = el('div', 'stk-layer', front); this.layerCover.dataset.layer = 'cover';
    this.sheen = el('div', 'sheen', front);
    this.frontShade = el('div', 'shade', front);
    const back = (this.back = el('div', 'face back', leaf));
    this.backPaper = el('div', 'paper', back);
    const [ec, eg] = hiCanvas(150, 210, 2); ec.className = 'emblem'; back.appendChild(ec); this.emblemG = eg;
    this.colo = el('div', 'colophon', back);
    this.backShade = el('div', 'shade', back);
    this.layers = { cover: this.layerCover, in: this.layerIn };
  }

  get theme() { return themeById(this.data.theme); }

  applyTheme() {
    const th = this.theme, d = this.data;
    this.el.dataset.theme = th.id;
    this.frontPaper.style.backgroundColor = th.paper.base; this.rightPaper.style.backgroundColor = this.backPaper.style.backgroundColor = th.inside.base;
    this.frontPaper.style.backgroundImage = `url(${paperURL(th.paper)})`;
    const insideURL = `url(${paperURL(th.inside)})`;
    this.rightPaper.style.backgroundImage = insideURL; this.backPaper.style.backgroundImage = insideURL;
    const s = this.el.style;
    s.setProperty('--ink', th.ink); s.setProperty('--sub', th.sub); s.setProperty('--accent', th.accent); s.setProperty('--msg-ink', th.msgInk);
    s.setProperty('--name-font', th.nameFont); s.setProperty('--cap-font', th.capFont);
    this.capName.style.fontWeight = th.nameWeight; this.capName.style.fontStyle = th.nameItalic ? 'italic' : 'normal';
    this.capName.classList.toggle('foil', !!th.foil); this.capTitle.classList.toggle('foil', !!th.foil);
    this._drawDecor();
    this.setText();
    this.buildTree();
  }

  setText() {
    const th = this.theme, d = this.data;
    const name = (d.to || '').trim();
    const cjk = isCJK(name);
    this.capName.style.fontSize = (cjk ? th.nameSize : th.nameLatSize) * (name.length > 8 ? 0.7 : name.length > 5 ? 0.85 : 1) + 'px';
    this.capName.textContent = '';
    this._chars = [...name].map((ch) => { const sp = el('span', 'ch', this.capName); sp.textContent = ch === ' ' ? ' ' : ch; return sp; });
    this.capTitle.textContent = d.title || '';
    this._nameP(this.nameP);
    // 内页
    const f = MSG_FONTS[d.font || th.msgFont] || MSG_FONTS.kai;
    this.msgEl.style.fontFamily = f.css;
    this.mTitle.textContent = d.title || '';
    this.mTo.textContent = name ? name + (cjk ? '：' : ',') : '';
    const body = d.msg || '';
    const n = [...body].length;
    const base = n <= 36 ? 29 : n <= 80 ? 25.5 : n <= 140 ? 22.5 : n <= 220 ? 19.5 : 17;
    this.msgEl.style.setProperty('--fs', base * f.size + 'px');
    this.mBody.textContent = body;
    this.mFrom.textContent = d.from ? '— ' + d.from : '';
    const seedHex = seedOf(d).toString(16).toUpperCase().padStart(8, '0').slice(0, 6);
    this.colo.innerHTML = '';
    const l1 = el('div', 'c1', this.colo); l1.textContent = name ? `这棵树只为 ${name} 生长` : '';
    const l2 = el('div', 'c2', this.colo); l2.textContent = `${th.name} · No. ${seedHex}`;
    this._fontJob();
  }

  async _fontJob() {
    const th = this.theme, d = this.data, token = (this._ft = (this._ft || 0) + 1);
    const name = d.to || '圣';
    const f = MSG_FONTS[d.font || th.msgFont] || MSG_FONTS.kai;
    const specs = [[`${th.nameWeight} 40px ${th.nameFont}`, name], [`${th.nameItalic ? 'italic ' : ''}${th.nameWeight} 40px ${th.nameFont}`, name], [`500 14px ${th.capFont}`, d.title || 'A'], [`24px ${f.css}`, (d.msg || '') + name + (d.from || '') + '：—,'], [`italic 500 30px ${th.capFont}`, d.title || 'A']];
    if (th.usesName) for (const w of ['900', '700', '400', 'italic 700', 'italic 400', 'italic 900']) specs.push([`${w} 40px "Playfair Display", "Noto Serif SC"`, name.toUpperCase() + name + '·']);
    await ensureFonts(specs);
    if (token !== this._ft) return;
    if (this.tree && this.tree.relayout) this.tree.relayout();
    this._dirty = true; this.drawEmblem();
  }

  buildTree() {
    const th = this.theme;
    this.seed = seedOf(this.data);
    this.tree = th.tree(this.seed, (this.data.to || '').trim());
    this._dirty = true; this.drawEmblem();
    if (this.onTree) this.onTree(this.tree);
  }

  // 内页左边的小树徽记：把这棵树缩小、压成一个颜色
  drawEmblem() {
    if (!this.tree) return;
    if (!Card._tmp) { Card._tmp = document.createElement('canvas'); Card._tmp.width = 600; Card._tmp.height = 840; }
    const tg = Card._tmp.getContext('2d'); tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, 600, 840);
    this.tree.draw(tg, 1, { time: 0, tx: 0, ty: 0 });
    tg.globalCompositeOperation = 'source-in'; tg.fillStyle = this.theme.msgInk; tg.fillRect(0, 0, 600, 840); tg.globalCompositeOperation = 'source-over';
    const g = this.emblemG; g.clearRect(0, 0, 150, 210); g.drawImage(Card._tmp, 0, 0, 150, 210);
  }

  _drawDecor() {
    const g = this.decorG; g.clearRect(0, 0, CARD_W, CARD_H);
    this.theme.decor && this.theme.decor(g, { tx: this.tx, ty: this.ty });
  }

  _nameP(p) {
    this.nameP = p;
    const n = this._chars.length; if (!n) return;
    this._chars.forEach((sp, i) => {
      const q = clamp(p * n - i);
      sp.style.opacity = q <= 0 ? 0 : 1;
      sp.style.clipPath = q >= 1 ? '' : `inset(-20% ${(1 - q) * 100}% -20% -10%)`;
    });
    this.capTitle.style.opacity = clamp((p - 0.7) / 0.3);
  }

  // —— 动画 ——
  setGrowth(t) { this.growth = t; this._dirty = true; }
  writeName(dur) {
    const n = Math.max(1, this._chars.length);
    return tween(dur ?? clamp(0.28 * n, 0.5, 1.4), (v) => this._nameP(v), { ease: ease.linear });
  }
  grow(dur) {
    this._growTw && this._growTw.cancel();
    let fired = false;
    this._growTw = tween(dur ?? this.tree.grow, (v) => { this.setGrowth(v); if (!fired && v > 0.93) { fired = true; this.burst(); } }, { ease: ease.linear });
    return this._growTw;
  }
  ungrow(dur = 0.4) {
    this._growTw && this._growTw.cancel();
    const from = this.growth;
    this._growTw = tween(dur, (v) => this.setGrowth(from * (1 - v)), { ease: ease.inCubic });
    return this._growTw;
  }
  setOpen(o) {
    this.open = o;
    const ang = o * (this.opt.openAngle || 174);
    this.leaf.style.transform = `rotateY(${-ang}deg)`;
    const s = Math.sin((ang * Math.PI) / 180);
    this.frontShade.style.opacity = 0.42 * s;
    this.backShade.style.opacity = 0.3 * (1 - o) + 0.05;
    this.rightShade.style.opacity = clamp(1 - o * 1.4) * 0.5;
    this.el.classList.toggle('opened', o > 0.5);
    this.el.classList.toggle('opening', o > 0.001);
  }
  openTo(o, dur = 1.25) {
    this._openTw && this._openTw.cancel();
    const from = this.open;
    this._openTw = tween(dur, (v) => this.setOpen(from + (o - from) * v), { ease: ease.inOutCubic });
    return this._openTw;
  }
  setTilt(tx, ty) {
    if (Math.abs(tx - this.tx) < 0.0005 && Math.abs(ty - this.ty) < 0.0005) return;
    this.tx = tx; this.ty = ty;
    this._applyTilt();
    this.sheen.style.setProperty('--sx', 50 - tx * 60 + '%'); this.sheen.style.setProperty('--sy', 40 - ty * 60 + '%');
    this.el.style.setProperty('--foil-x', 50 + tx * 90 + '%');
    this._tiltDirty = true;
  }

  // 星星落到树顶时，溅出一小把亮片
  burst(x = 300, y = 170, n = 46) {
    const col = { ink: ['#d2a548', '#e9cf8a', '#b3312a'], foil: ['#fff4c8', '#e0bd68', '#d4a94a'], cut: ['#fffaf0', '#f1d58a', '#ffffff'], type: ['#c2382a', '#1d5a40', '#d2a548'], snow: ['#fdfaf1', '#ffffff', '#d6a94e'] }[this.theme.id] || ['#e0bd68'];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 260;
      this.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80, life: 0, max: 0.7 + Math.random() * 0.9, r: 1 + Math.random() * 2.6, c: col[i % col.length], star: Math.random() < 0.35, rot: Math.random() * 6 });
    }
  }
  _sparks(dt) {
    const g = this.fxG; g.clearRect(0, 0, CARD_W, CARD_H);
    if (!this.sparks.length) return;
    for (const p of this.sparks) {
      p.life += dt; p.vy += 260 * dt; p.vx *= 1 - 1.6 * dt; p.vy *= 1 - 1.2 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 4;
      const k = 1 - p.life / p.max; if (k <= 0) continue;
      g.globalAlpha = Math.min(1, k * 1.6); g.fillStyle = p.c;
      if (p.star) { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, rr = i % 2 ? p.r * 0.5 : p.r * 2.4; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); g.restore(); }
      else { g.beginPath(); g.arc(p.x, p.y, p.r * (0.5 + 0.5 * k), 0, 6.3); g.fill(); }
    }
    g.globalAlpha = 1;
    this.sparks = this.sparks.filter((p) => p.life < p.max);
  }

  _applyTilt() {
    const flat = Math.abs(this.tx) < 0.004 && Math.abs(this.ty) < 0.004 && !this.flipY;
    this.c3d.style.transform = flat ? 'none' : `rotateX(${-this.ty * 5}deg) rotateY(${this.tx * 7 + (this.flipY || 0)}deg)`;
  }

  _frame(dt, t) {
    if (!this.active || !this.tree) return;
    if (this.sparks.length || this._fxDirty) { this._fxDirty = this.sparks.length > 0; this._sparks(dt); }
    let need = this._dirty;
    if (this._tiltDirty) { if (this.tree.tilt) need = true; if (this.theme.foil) this._drawDecor(); this._tiltDirty = false; }
    if (this.tree.idle && this.growth > 0) { this._acc += dt; if (this._acc >= 1 / 31 || clock.manual) { need = true; } }
    if (!need) return;
    this._acc = 0; this._dirty = false;
    this.tree.draw(this.treeG, this.growth, { time: t, tx: this.tx, ty: this.ty });
  }
  redraw() { this._dirty = true; }
}
