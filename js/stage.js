// 舞台：桌面、卡片、信封摆在哪、多大、怎么倾斜；装进信封和拆开的两段动画。
import { clock, tween, wait, ease, clamp, lerp, el, Spring } from './core.js';
import { Card, CARD_W, CARD_H } from './card.js';
import { themeById } from './themes.js';
import { Envelope, EW, EH, FLAP_H } from './envelope.js';
import { Stickers } from './stickers.js';
import { audio } from './audio.js';

const IN_ENV = 0.95;   // 卡片在信封里的大小

export class Stage {
  constructor(root, data, opt = {}) {
    this.root = root; this.opt = opt;
    this.table = el('div', 'table', root);
    this.rig = el('div', 'rig', root);
    this.card = new Card(data, { growth: opt.growth ?? 1 });
    this.rig.appendChild(this.card.el);
    this.env = new Envelope(this.card.theme);
    this.env.mount(this.rig, this.card.el);
    this.stk = new Stickers(this.card, { editable: !!opt.editable, onChange: opt.onChange, onSnap: (it, quiet) => audio.sfx(quiet ? 'tick' : 'pluck') });
    this.stk.load(this.card.data.stickers);
    this.card.onTree = () => this.stk.retree();
    this.inset = { l: 0, t: 0, r: 0, b: 0 };
    // 画面上的几个量，动画就是改它们
    this.v = { scale: 1, shift: 0, cardY: 0, cardS: 1, envY: 0, envS: 1, envA: 0, cx: 0, cy: 0, lift: 0 };
    this.pose = 'closed';
    this.tiltAmt = opt.tilt ?? 1;
    this.sx = new Spring(0, 60, 12); this.sy = new Spring(0, 60, 12);
    this._lastMove = -10; this._ptr = [0, 0];
    this.env.setPose(0, 1, 0);
    this.applyTheme();
    root.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; this._ptr = [e.clientX, e.clientY]; this._lastMove = clock.now; });
    window.addEventListener('resize', () => this.fit(false));
    this._off = clock.onFrame((dt, t) => this._frame(dt, t));
    this.fit(false);
    this._bindFlip();
  }

  // 按住卡片左右拖：封面跟着手翻
  setOpenProgress(o) {
    this.card.setOpen(o);
    const a = this.target('closed'), b = this.target('open'), v = this.v;
    v.scale = lerp(a.scale, b.scale, o); v.shift = lerp(a.shift, b.shift, o); v.cx = lerp(a.cx, b.cx, o); v.cy = lerp(a.cy, b.cy, o); this._apply();
  }
  _bindFlip() {
    let d = null;
    this.card.el.addEventListener('pointerdown', (e) => { if (this.inEnv || this.noFlip || this._busy || this.card.growth < 1) return; d = { x: e.clientX, o: this.card.open, moved: false, id: e.pointerId }; });
    window.addEventListener('pointermove', (e) => {
      if (!d || e.pointerId !== d.id) return;
      const dx = e.clientX - d.x;
      if (!d.moved) { if (Math.abs(dx) < 10) return; d.moved = true; this._fitTw && this._fitTw.cancel(); this.card._openTw && this.card._openTw.cancel(); this.stk.select(null); audio.sfx('paper', { gain: 0.07 }); }
      this.setOpenProgress(clamp(d.o - dx / (CARD_W * this.v.scale * 1.15)));
    });
    const up = (e) => {
      if (!d || e.pointerId !== d.id) return; const dd = d; d = null; if (!dd.moved) return;
      this.swallowClick = true; setTimeout(() => { this.swallowClick = false; }, 60);
      const from = this.card.open, to = from > (dd.o < 0.5 ? 0.22 : 0.78) ? 1 : 0;
      this._busy = true;
      tween(0.25 + 0.5 * Math.abs(to - from), (t) => this.setOpenProgress(lerp(from, to, t)), { ease: ease.outCubic }).then(() => { this.pose = to ? 'open' : 'closed'; this._busy = false; this.onFlip && this.onFlip(to); });
    };
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }

  applyTheme() {
    const th = this.card.theme;
    this.root.style.setProperty('--table-a', th.table[0]); this.root.style.setProperty('--table-b', th.table[1]);
    this.root.dataset.theme = th.id;
    const d = this.card.data;
    this.env.setTheme(th, themeById(d.ev || th.id), themeById(d.ln || th.id));
    this.env.setName(d.to);
  }
  setInset(inset) { this.inset = { ...this.inset, ...inset }; this.fit(true); }

  // 按当前姿态算出该多大、放哪
  target(pose = this.pose) {
    const W = this.root.clientWidth, H = this.root.clientHeight, i = this.inset;
    const aw = Math.max(120, W - i.l - i.r), ah = Math.max(160, H - i.t - i.b);
    const narrow = aw / ah < 1.12;
    const fitBox = (w, h, mx = 1.12, my = 1.1) => Math.min(aw / (w * mx), ah / (h * my));
    let scale, shift = 0, dy = 0;
    if (pose === 'open') { if (narrow) scale = fitBox(CARD_W, CARD_H, 1.1, 1.08); else { scale = fitBox(CARD_W * 2, CARD_H, 1.12, 1.14); shift = 1; } }
    else if (pose === 'env') scale = fitBox(EW, EH, 1.14, 1.1);
    else if (pose === 'envopen') { scale = fitBox(EW, EH + FLAP_H, 1.14, 1.07); dy = FLAP_H * 0.5; }
    else scale = fitBox(CARD_W, CARD_H, 1.16, 1.12);
    return { scale: Math.min(scale, 1.6), shift, cx: i.l + aw / 2, cy: i.t + ah / 2, dy, narrow };
  }
  fit(animate = true, pose = this.pose, dur = 0.7) {
    this.pose = pose;
    const t = this.target(pose), v = this.v, from = { ...v };
    this._fitTw && this._fitTw.cancel();
    if (!animate) { v.scale = t.scale; v.shift = t.shift; v.cx = t.cx; v.cy = t.cy; v.lift = t.dy; this._apply(); return Promise.resolve(); }
    this._fitTw = tween(dur, (k) => { v.scale = lerp(from.scale, t.scale, k); v.shift = lerp(from.shift, t.shift, k); v.cx = lerp(from.cx, t.cx, k); v.cy = lerp(from.cy, t.cy, k); v.lift = lerp(from.lift, t.dy, k); this._apply(); }, { ease: ease.inOutCubic });
    return this._fitTw;
  }
  _apply() {
    const v = this.v;
    this.rig.style.transform = `translate(${v.cx}px, ${v.cy + v.lift * v.scale}px) scale(${v.scale})`;
    this.card.el.style.setProperty('--vs', (v.scale * v.cardS).toFixed(3));
    this.card.el.style.transform = `translate(${-CARD_W / 2 + v.shift * CARD_W / 2}px, ${-CARD_H / 2 + v.cardY}px) scale(${v.cardS})`;
    this.env.setPose(v.envY, v.envS, v.envA);
  }
  set(patch) { Object.assign(this.v, patch); this._apply(); }
  anim(patch, dur, e = ease.inOutCubic, delay = 0) {
    const from = {}; for (const k in patch) from[k] = this.v[k];
    return tween(dur, (t) => { for (const k in patch) this.v[k] = lerp(from[k], patch[k], t); this._apply(); }, { ease: e, delay });
  }

  _frame(dt, t) {
    // 倾斜：鼠标在动就跟鼠标；没人动就自己慢慢晃，让烫金一直有光在走
    let tx, ty;
    const idle = t - this._lastMove > 2.2;
    if (idle) { tx = 0; ty = 0; }
    else { const r = this.root.getBoundingClientRect(); tx = clamp(((this._ptr[0] - r.left - this.v.cx) / (r.width * 0.5)), -1, 1); ty = clamp(((this._ptr[1] - r.top - this.v.cy) / (r.height * 0.5)), -1, 1); }
    // 选中或拖着贴纸时把卡片放平：带着三维倾斜时，浏览器点不准贴纸外沿的把手
    const flat = this.inEnv || !!this.stk.sel || !!this.stk._drag;
    const k = flat ? 0 : this.tiltAmt;
    const stiff = this.stk.sel || this.stk._drag;
    this.sx.k = this.sy.k = stiff ? 420 : 60; this.sx.d = this.sy.d = stiff ? 40 : 12;
    this.sx.target = tx * k; this.sy.target = ty * k;
    this.card.setTilt(this.sx.step(dt), this.sy.step(dt));
  }

  // —— 翻开、合上 ——
  async openCard(dur = 1.25) {
    if (this.card.open > 0.5) return;
    audio.sfx('paper');
    await Promise.all([this.card.openTo(1, dur), this.fit(true, 'open', dur)]);
  }
  async closeCard(dur = 1.0) {
    if (this.card.open < 0.5) return;
    audio.sfx('paper', { gain: 0.09 });
    await Promise.all([this.card.openTo(0, dur), this.fit(true, 'closed', dur)]);
  }

  // —— 卡片装进信封 ——
  async enclose({ fast = false, sealed = false } = {}) {
    const k = fast ? 0 : 1;
    if (this.card.open > 0.01) await this.closeCard(0.8 * k);
    this.stk.select(null);
    this.env.setFlap(1); this.env.setSeal({ grow: sealed ? 1 : 0, press: sealed ? 1 : 0 });
    this.set({ envY: 160, envA: 0, envS: 1 });
    await Promise.all([this.fit(true, 'envopen', 0.7 * k), this.anim({ cardS: IN_ENV, cardY: -440 }, 0.6 * k), this.anim({ envY: 0, envA: 1 }, 0.6 * k, ease.outCubic, 0.15 * k)]);
    audio.sfx('slide');
    await this.anim({ cardY: 0 }, 0.75 * k, ease.inOutCubic);
    audio.sfx('paper');
    await Promise.all([tween(0.7 * k, (t) => this.env.setFlap(1 - t), { ease: ease.inOutCubic }), this.fit(true, 'env', 0.7 * k)]);
    this.inEnv = true;
  }
  // —— 直接摆成「在信封里」的样子（收信页一打开就是这样）——
  placeInEnvelope(sealed = true) {
    this.card.setOpen(0); this.env.setFlap(0); this.env.setSeal({ grow: sealed ? 1 : 0, press: sealed ? 1 : 0 });
    this.set({ cardS: IN_ENV, cardY: 0, envY: 0, envS: 1, envA: 1 }); this.fit(false, 'env'); this.inEnv = true;
  }
  // —— 拆开：封盖翻起，卡片抽出来，信封落下去 ——
  async release({ fast = false } = {}) {
    const k = fast ? 0 : 1;
    audio.sfx('pop');
    await Promise.all([tween(0.85 * k, (t) => this.env.setFlap(t), { ease: ease.inOutCubic }), this.fit(true, 'envopen', 0.85 * k)]);
    audio.sfx('slide');
    await this.anim({ cardY: -440 }, 0.95 * k, ease.inOutCubic);
    await Promise.all([this.anim({ envY: 520, envA: 0, envS: 0.94 }, 0.9 * k, ease.inCubic), this.anim({ cardY: 0, cardS: 1 }, 1.0 * k, ease.inOutCubic), this.fit(true, 'closed', 1.0 * k)]);
    this.inEnv = false;
  }
  // —— 火漆：按住时蜡摊开，按满了印章压下去 ——
  stampSeal() {
    audio.sfx('thunk');
    const p = tween(0.28, (t) => this.env.setSeal({ press: t }), { ease: ease.outCubic });
    tween(0.34, (t) => { this.v.envS = 1 - 0.012 * Math.sin(t * Math.PI); this.v.cardS = IN_ENV * this.v.envS; this._apply(); }, { ease: ease.linear });
    return p;
  }
}
