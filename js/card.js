// 贺卡本体：封面（纸、树、名字、贴纸层）、内页（留言）、翻开合上、倾斜反光。
import { clock, tween, ease, clamp, el, hiCanvas, hashStr, isCJK, rng } from './core.js';
import { themeById, MSG_FONTS, BULBS, TREES } from './themes.js';
import { paperURL } from './paper.js';

export const CARD_W = 600, CARD_H = 840;

export const DEFAULTS = {
  theme: 'ink', to: '小雨', title: 'Merry Christmas', msg: '今年也辛苦啦。\n愿你的冬天有热可可、有好觉、\n有人惦记。', from: '', v: 0, font: '', stickers: [], gt: '', gb: '', bulb: '', snowfall: '', nf: '', pc: '', dd: [], tr: '', by: [], duo: '',
};

export const PENS = ['#fdfaf1', '#b3312a', '#1f5a41', '#d2a548', '#23312a'];
export function seedOf(data) {
  const to = (data.to || '').trim() || '圣诞快乐', from = (data.from || '').trim();
  return (hashStr(data.duo && from ? to + '＆' + from : to) + (data.v | 0) * 7919) >>> 0;
}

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
    const full = (opt.growth ?? 1) > 0 ? 1 : 0; this.lit = full; this.snowA = full; this.decoP = full; this.garP = full;
    this._build();
    this.applyTheme();
    this.setOpen(this.open);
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
    this.decoB = el('img', 'deco bottom', front); this.decoB.alt = ''; this.decoB.draggable = false;
    const [tc, tg] = hiCanvas(CARD_W, CARD_H, 2); tc.className = 'tree'; front.appendChild(tc); this.treeG = tg; this.treeC = tc;
    const [fc, fg] = hiCanvas(CARD_W, CARD_H, 1.5); fc.className = 'fx'; front.appendChild(fc); this.fxG = fg; this.sparks = [];
    this.decoT = el('img', 'deco top', front); this.decoT.alt = ''; this.decoT.draggable = false;
    const [oc, og] = hiCanvas(CARD_W, CARD_H, 1.5); oc.className = 'doodle'; front.appendChild(oc); this.doodleG = og; this.doodleC = oc;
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
    this.layerLeft = el('div', 'stk-layer', back); this.layerLeft.dataset.layer = 'left';
    this.layers = { cover: this.layerCover, in: this.layerIn, left: this.layerLeft };
  }

  get theme() { return themeById(this.data.theme); }

  applyTheme() {
    const th = this.theme, d = this.data;
    this.el.dataset.theme = th.id;
    this.frontPaper.style.backgroundColor = th.paper.base; this.rightPaper.style.backgroundColor = this.backPaper.style.backgroundColor = th.inside.base;
    this.frontPaper.style.backgroundImage = d.pc ? 'url(assets/paper/neutral.jpg)' : `url(${paperURL(th.paper)})`;
    this.frontPaper.style.backgroundBlendMode = d.pc ? 'multiply' : ''; if (d.pc) this.frontPaper.style.backgroundColor = d.pc;
    if (!this._foilOn) { this._foilOn = 1; window.addEventListener('foil-ready', () => { this._drawDecor(); this._dirty = true; }); }
    this.drawDoodle();
    const insideURL = `url(${paperURL(th.inside)})`;
    this.rightPaper.style.backgroundImage = insideURL; this.backPaper.style.backgroundImage = insideURL;
    const s = this.el.style;
    s.setProperty('--ink', th.ink); s.setProperty('--sub', th.sub); s.setProperty('--accent', th.accent); s.setProperty('--msg-ink', th.msgInk);
    s.setProperty('--name-font', d.nf && MSG_FONTS[d.nf] ? MSG_FONTS[d.nf].css : th.nameFont); s.setProperty('--cap-font', th.capFont);
    this.capName.style.fontWeight = th.nameWeight;
    this.capName.classList.toggle('foil', !!th.foil); this.capTitle.classList.toggle('foil', !!th.foil);
    const gb = d.gb || th.deco.split('/').pop(), gt = d.gt || th.deco.split('/').pop();
    if (gb !== 'none') this.decoB.src = `assets/deco/${gb}-bottom.webp`; if (gt !== 'none') this.decoT.src = `assets/deco/${gt}-top.webp`;
    this.decoB.style.display = gb === 'none' ? 'none' : ''; this.decoT.style.display = gt === 'none' ? 'none' : '';
    this._sprites = null; this._applyDeco();
    this._drawDecor();
    this.setText();
    this.buildTree();
  }

  setText() {
    const th = this.theme, d = this.data;
    const name = (d.to || '').trim();
    const cjk = isCJK(name);
    this.capName.style.fontSize = (cjk ? th.nameSize : th.nameLatSize) * (name.length > 8 ? 0.7 : name.length > 5 ? 0.85 : 1) + 'px';
    this.capName.style.fontStyle = th.nameItalic && !cjk ? 'italic' : 'normal';
    this.capName.textContent = '';
    this._chars = [...name].map((ch) => { const sp = el('span', 'ch', this.capName); sp.textContent = ch === ' ' ? ' ' : ch; return sp; });
    this.capTitle.textContent = d.title || '';
    this._nameP(this.nameP);
    // 内页
    const f = MSG_FONTS[d.font || th.msgFont] || MSG_FONTS.kai;
    this.msgEl.style.fontFamily = f.css;
    this.mTitle.textContent = d.title || '';
    this.mTo.textContent = name ? name + (cjk ? '：' : ',') : '';
    const body = (d.msg || '').replace(/\n{3,}/g, '\n\n').replace(/\s+$/, '');
    const n = [...body].length;
    const base = n <= 36 ? 29 : n <= 80 ? 25.5 : n <= 140 ? 22.5 : n <= 220 ? 19.5 : 17;
    this.msgEl.style.setProperty('--fs', base * f.size + 'px');
    this.mBody.textContent = body;
    this.mFrom.textContent = d.from ? '— ' + d.from : '';
    this._fitMsg(base * f.size);
    const seedHex = seedOf(d).toString(16).toUpperCase().padStart(8, '0').slice(0, 6);
    this.colo.innerHTML = '';
    const from = (d.from || '').trim();
    const l1 = el('div', 'c1', this.colo); l1.textContent = !name ? '' : d.duo && from ? `这棵树由 ${name} 和 ${from} 的名字一起长成` : `这棵树只为 ${name} 生长`;
    const l2 = el('div', 'c2', this.colo); l2.textContent = `${this.traits || th.name} · No. ${seedHex}`;
    if ((d.by || []).length) { const l3 = el('div', 'c3', this.colo); l3.textContent = `和你一起装点这棵树的人：${d.by.join('、')}`; }
    this._fontJob();
  }

  async _fontJob() {
    const th = this.theme, d = this.data, token = (this._ft = (this._ft || 0) + 1);
    const name = d.to || '圣';
    const f = MSG_FONTS[d.font || th.msgFont] || MSG_FONTS.kai;
    const specs = [[`${th.nameWeight} 40px ${th.nameFont}`, name], [`${th.nameItalic ? 'italic ' : ''}${th.nameWeight} 40px ${th.nameFont}`, name], [`500 14px ${th.capFont}`, d.title || 'A'], [`24px ${f.css}`, (d.msg || '') + name + (d.from || '') + '：—,'], [`italic 500 30px ${th.capFont}`, d.title || 'A']];
    if (th.usesName || d.tr === 'type') for (const w of ['900', '700', '400', 'italic 700', 'italic 400', 'italic 900']) specs.push([`${w} 40px "Playfair Display", "Noto Serif SC"`, name.toUpperCase() + name + '·']);
    await ensureFonts(specs);
    if (token !== this._ft) return;
    if (this.tree && this.tree.relayout) this.tree.relayout();
    this._dirty = true; this.drawEmblem(); this._fitMsg();
  }

  buildTree() {
    const th = this.theme;
    this.seed = seedOf(this.data);
    const nm = (this.data.to || '').trim(), pick = TREES[this.data.tr];
    const raw = pick ? pick.make(this.seed, nm, th.glow === 'lighter') : th.tree(this.seed, nm);
    // 这棵树自己的基因：高矮、胖瘦、灯绕几圈。同一个种子永远是同一棵
    const gr = rng(this.seed ^ 0x51ed27), ge = (this.gene = { sx: gr.range(0.78, 1.16), sy: gr.range(0.86, 1.07), turns: 4 + gr.int(0, 4) });
    const sh = raw.shape, B = sh.base, fx = (x) => 300 + (x - 300) * ge.sx, fy = (y) => B + (y - B) * ge.sy;
    this.tree = { ...raw, hang: raw.hang.map((p) => ({ x: fx(p.x), y: fy(p.y) })), shape: { ...sh, top: fy(sh.top), wide: sh.wide * ge.sx },
      relayout: raw.relayout && (() => raw.relayout()),
      draw: (g, t, env) => { g.clearRect(0, 0, CARD_W, CARD_H); g.save(); g.translate(300, B); g.scale(ge.sx, ge.sy); g.translate(-300, -B); raw.draw(g, t, env); g.restore(); } };
    this.traits = [TREES[this.data.tr] ? TREES[this.data.tr].label : { ink: '松枝', pine: '松枝', foil: '金线', cut: '纸雕', type: '名字', snow: '雪花', berry: '雪花' }[th.id], ge.sy > 1.0 ? '高挑' : ge.sy < 0.92 ? '矮墩墩' : '匀称', ge.sx < 0.9 ? '清瘦' : ge.sx > 1.06 ? '敦实' : '', `灯绕 ${ge.turns} 圈`].filter(Boolean).join(' · ');
    if (this.colo && this.colo.children[1]) this.colo.children[1].textContent = `${this.traits} · No. ${this.seed.toString(16).toUpperCase().padStart(8, '0').slice(0, 6)}`;
    this._dirty = true; this.drawEmblem(); this._buildLights();
    if (this.onTree) this.onTree(this.tree);
  }

  // 手绘：一笔一笔画在封面上
  drawDoodle(extra) {
    const g = this.doodleG; g.clearRect(0, 0, CARD_W, CARD_H); g.lineCap = g.lineJoin = 'round';
    for (const s of (this.data.dd || []).concat(extra ? [extra] : [])) {
      const p = s.p; if (!p || p.length < 2) continue;
      g.strokeStyle = PENS[s.c] || PENS[0]; g.lineWidth = s.w || 4; g.beginPath(); g.moveTo(p[0], p[1]);
      if (p.length === 2) g.lineTo(p[0] + 0.1, p[1]);
      for (let i = 2; i < p.length - 2; i += 2) g.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
      if (p.length >= 4) g.lineTo(p[p.length - 2], p[p.length - 1]);
      g.stroke();
    }
  }

  // 留言放不下就缩字号，直到不压住落款
  _fitMsg(start) {
    if (start) this._fs0 = start;
    let fs = this._fs0 || 24;
    for (let i = 0; i < 14; i++) {
      this.msgEl.style.setProperty('--fs', fs + 'px');
      const room = 840 - this.mBody.offsetTop - (this.data.from ? 170 : 110);
      if (!this.mBody.offsetHeight || this.mBody.offsetHeight <= room || fs <= 12.5) break;
      fs -= 1.2;
    }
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
    this.cancelPlay(); const l0 = this.lit || 0, g0 = this.garP ?? 1, s0 = this.snowA || 0;
    this._growTw = tween(dur, (v) => { this.setGrowth(from * (1 - v)); this.lit = l0 * (1 - v); this.garP = g0 * (1 - v); this.snowA = s0 * (1 - v); this._applyDeco(); }, { ease: ease.inCubic });
    return this._growTw;
  }
  setOpen(o) {
    this.open = o;
    const ang = o * (this.opt.openAngle || 180);
    this.leaf.style.transform = `rotateY(${-ang}deg)`;
    // 翻过 90 度就直接换面：只靠 backface-visibility 的话，有些浏览器里正面的画布和图片会镜像透到背面
    this.front.style.visibility = ang > 90 ? 'hidden' : ''; this.back.style.visibility = ang < 90 ? 'hidden' : '';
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
    this._applyTilt(); this._applyDeco();
    this.sheen.style.setProperty('--sx', 50 - tx * 60 + '%'); this.sheen.style.setProperty('--sy', 40 - ty * 60 + '%');
    this.el.style.setProperty('--foil-x', 50 + tx * 90 + '%');
    this._tiltDirty = true;
  }

  // —— 灯串：沿着树的轮廓绕几圈，从下往上一颗颗点亮，之后慢慢闪 ——
  _buildLights() {
    const sh = this.tree.shape || { top: 180, base: 660, wide: 190, pow: 1 };
    const r = this.seed % 997 / 997, turns = (this.gene && this.gene.turns) || 6, pts = [];
    let px = null, py = null, acc = 0;
    for (let i = 0; i <= 900; i++) {
      const s = i / 900, y = sh.top + 34 + s * (sh.base - sh.top - 44);
      const half = 8 + sh.wide * Math.pow(s, sh.pow) * 0.9, a = s * turns * Math.PI * 2 + r * 6.28;
      const x = 300 + Math.sin(a) * half, z = Math.cos(a), yy = y + (1 - Math.abs(Math.sin(a))) * 7;
      if (px != null) acc += Math.hypot(x - px, yy - py);
      px = x; py = yy;
      if (acc > 26 && z > -0.15) { acc = 0; pts.push({ x, y: yy, z, c: pts.length % 3, ph: (pts.length * 2.399) % 6.28, r: 3.2 + (z + 0.15) * 1.6 }); }
    }
    pts.sort((a, b) => b.y - a.y);
    this.lights = pts; this.starY = sh.top - 12;
    if (!this.flakes) this.flakes = Array.from({ length: 54 }, (_, i) => ({ x: (i * 97.3) % 600, y: (i * 61.7) % 840, r: 1.2 + (i % 5) * 0.55, vy: 16 + (i % 7) * 5, ph: i * 1.7 }));
  }
  _sprite(c) {
    if (!this._sprites) this._sprites = {};
    if (!this._sprites[c]) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 96; const g = cv.getContext('2d');
      const gr = g.createRadialGradient(48, 48, 0, 48, 48, 48);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.12, c); gr.addColorStop(0.3, c + 'aa'); gr.addColorStop(0.62, c + '33'); gr.addColorStop(1, c + '00');
      g.fillStyle = gr; g.fillRect(0, 0, 96, 96); this._sprites[c] = cv;
    }
    return this._sprites[c];
  }
  _fx(dt, t) {
    const g = this.fxG, th = this.theme; g.clearRect(0, 0, CARD_W, CARD_H);
    const bsel = BULBS[this.data.bulb], bulbs = bsel ? bsel.c : th.bulbs;
    const lit = bulbs ? this.lit || 0 : 0;
    if (lit > 0 && this.lights) {
      // 电线
      g.strokeStyle = th.wire || 'rgba(0,0,0,.3)'; g.lineWidth = 0.7; g.globalAlpha = Math.min(1, lit * 2);
      // 灯
      const n = this.lights.length; g.globalCompositeOperation = th.glow || 'source-over';
      for (let i = 0; i < n; i++) {
        const b = this.lights[i], on = clamp(lit * (n + 6) - i, 0, 1); if (on <= 0) break;
        const tw = 0.62 + 0.38 * Math.sin(t * 2.1 + b.ph) * Math.sin(t * 0.7 + b.ph * 1.7);
        const R = b.r * (th.glow === 'lighter' ? 3.6 : 2.4) * (0.8 + 0.4 * on);
        g.globalAlpha = on * tw * (th.glow === 'lighter' ? 0.62 : 0.6);
        g.drawImage(this._sprite(bulbs[b.c]), b.x - R, b.y - R, R * 2, R * 2);
      }
      g.globalCompositeOperation = 'source-over';
      for (let i = 0; i < n; i++) { const b = this.lights[i], on = clamp(lit * (n + 6) - i, 0, 1); if (on <= 0) break; g.globalAlpha = on; g.fillStyle = th.glow === 'lighter' ? '#fffdf2' : bulbs[b.c]; g.beginPath(); g.arc(b.x, b.y, b.r * (th.glow === 'lighter' ? 0.42 : 0.62), 0, 6.3); g.fill(); if (th.glow !== 'lighter') { g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.arc(b.x - b.r * 0.2, b.y - b.r * 0.2, b.r * 0.2, 0, 6.3); g.fill(); } }
      // 树顶的光晕和四道光芒
      const top = clamp((lit - 0.85) / 0.15);
      if (top > 0) {
        const pulse = 0.85 + 0.15 * Math.sin(t * 1.6), R = 56 * (0.7 + 0.3 * top) * pulse;
        g.globalCompositeOperation = th.glow || 'source-over'; g.globalAlpha = top * (th.glow === 'lighter' ? 0.6 : 0.4);
        g.drawImage(this._sprite(bulbs[0]), 300 - R, this.starY - R, R * 2, R * 2);
        g.globalAlpha = top * 0.75; g.fillStyle = th.glow === 'lighter' ? '#fff6d8' : 'rgba(255,214,130,.9)';
        g.save(); g.translate(300, this.starY); g.rotate(Math.sin(t * 0.4) * 0.12);
        for (let k = 0; k < 4; k++) { g.rotate(Math.PI / 2); const L = (k % 2 ? 46 : 70) * pulse; g.beginPath(); g.moveTo(0, -1.6); g.lineTo(L, 0); g.lineTo(0, 1.6); g.closePath(); g.fill(); }
        g.restore(); g.globalCompositeOperation = 'source-over';
      }
      g.globalAlpha = 1;
    }
    // 卡里的雪
    const sn = this.data.snowfall === 'off' ? 0 : this.snowA || 0;
    if (sn > 0 && this.flakes) {
      const [fc, oc] = th.flake || ['rgba(255,255,255,.9)', null];
      for (const f of this.flakes) {
        f.y += f.vy * dt; if (f.y > 850) { f.y = -8; f.x = (f.x * 1.37 + 173) % 600; }
        const x = f.x + Math.sin(t * 0.6 + f.ph) * 14;
        g.globalAlpha = sn * (0.5 + 0.5 * Math.sin(f.ph + t * 0.3) ** 2);
        if (oc) { g.fillStyle = oc; g.beginPath(); g.arc(x + 0.6, f.y + 0.9, f.r + 0.5, 0, 6.3); g.fill(); }
        g.fillStyle = fc; g.beginPath(); g.arc(x, f.y, f.r, 0, 6.3); g.fill();
      }
      g.globalAlpha = 1;
    }
    this._sparks(dt);
  }
  // 上下两层装饰景：进场和视差
  _applyDeco() {
    const d = this.decoP ?? 1, gl = this.garP ?? 1, tx = this.tx || 0, ty = this.ty || 0;
    this.decoB.style.opacity = clamp(d * 1.4); this.decoB.style.transform = `translateY(${(1 - d) * 46}px)`;
    const e = gl <= 0 ? 0 : ease.outBack(clamp(gl), 1.1);
    this.decoT.style.opacity = clamp(gl * 3); this.doodleC.style.opacity = clamp(gl * 2); this.decoT.style.transform = `translateY(${(e - 1) * 170}px) rotate(${Math.sin(gl * 9) * (1 - clamp(gl)) * 2.2}deg)`;
  }
  // 一下子摆成长好的样子 / 清空
  setAll(v) { this.lit = v; this.snowA = v; this.decoP = v; this.garP = v; this._applyDeco(); this._nameP(v); this.setGrowth(v); }
  // 整套出场：雪地景浮上来 → 写名字 → 树长出来 → 灯从下往上点亮 → 垂花落下来 → 开始飘雪
  async play(o = {}) {
    const k = o.speed || 1, tok = (this._playTok = (this._playTok || 0) + 1), alive = () => tok === this._playTok;
    this.setAll(0);
    tween(0.9 * k, (v) => { if (alive()) { this.decoP = v; this._applyDeco(); } }, { ease: ease.outCubic });
    o.onName && o.onName(); await this.writeName(o.nameDur); if (!alive()) return;
    o.onGrow && o.onGrow(this.tree.grow * k); await this.grow(this.tree.grow * k); if (!alive()) return;
    o.onLight && o.onLight();
    tween(1.1 * k, (v) => { if (alive()) { this.garP = v; this._applyDeco(); } }, { ease: ease.linear, delay: 0.5 * k });
    tween(2.5, (v) => { if (alive()) this.snowA = v; }, { ease: ease.linear, delay: 0.6 * k });
    const litTo = o.litTo ?? 1;
    await tween(1.3 * k * Math.max(0.3, litTo), (v) => { if (alive()) this.lit = v * litTo; }, { ease: ease.inOutSine });
  }
  cancelPlay() { this._playTok = (this._playTok || 0) + 1; }

  // 星星落到树顶时，溅出一小把亮片
  burst(x = 300, y = 170, n = 46) {
    const col = { ink: ['#d2a548', '#e9cf8a', '#b3312a'], foil: ['#fff4c8', '#e0bd68', '#d4a94a'], cut: ['#fffaf0', '#f1d58a', '#ffffff'], type: ['#c2382a', '#1d5a40', '#d2a548'], snow: ['#fdfaf1', '#ffffff', '#d6a94e'] }[this.theme.id] || ['#e0bd68'];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 260;
      this.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80, life: 0, max: 0.7 + Math.random() * 0.9, r: 1 + Math.random() * 2.6, c: col[i % col.length], star: Math.random() < 0.35, rot: Math.random() * 6 });
    }
  }
  _sparks(dt) {
    const g = this.fxG;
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
    this.c3d.style.transform = flat ? 'none' : `rotateX(${-this.ty * 2.4}deg) rotateY(${this.tx * 3.4 + (this.flipY || 0)}deg)`;
  }

  _frame(dt, t) {
    if (!this.active || !this.tree) return;
    this._fxAcc = (this._fxAcc || 0) + dt;
    if (this.sparks.length || this._fxAcc >= 1 / 32 || clock.manual) { this._fx(this._fxAcc, t); this._fxAcc = 0; }
    let need = this._dirty;
    if (this._tiltDirty) { if (this.tree.tilt) need = true; if (this.theme.foil) this._drawDecor(); this._tiltDirty = false; }
    if (this.tree.idle && this.growth > 0) { this._acc += dt; if (this._acc >= 1 / 31 || clock.manual) { need = true; } }
    if (!need) return;
    this._acc = 0; this._dirty = false;
    this.tree.draw(this.treeG, this.growth, { time: t, tx: this.tx, ty: this.ty });
  }
  redraw() { this._dirty = true; }
}
