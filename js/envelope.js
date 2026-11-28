// 信封：后片（内衬）在卡片下面，前片（口袋、封盖、火漆、收信人、邮戳）在卡片上面。两片一起动。
import { el, hiCanvas, TAU, rng, isCJK } from './core.js';
import { paperURL } from './paper.js';
import { drawSeal } from './seal.js';

export const EW = 652, EH = 892, FLAP_H = 430;
const SEAL_SIZE = 190, SEAL_Y = FLAP_H - 62;

export function linerURL(kind, a, b) {
  const c = document.createElement('canvas'); let g;
  const mk = (w, h) => { c.width = w; c.height = h; g = c.getContext('2d'); };
  if (kind === 'stripe') {
    mk(48, 48); g.fillStyle = b; g.fillRect(0, 0, 48, 48); g.strokeStyle = a; g.lineWidth = 11;
    for (let i = -2; i < 4; i++) { g.beginPath(); g.moveTo(i * 24 - 6, 54); g.lineTo(i * 24 + 54, -6); g.stroke(); }
  } else if (kind === 'dots') {
    mk(36, 36); g.fillStyle = a; g.fillRect(0, 0, 36, 36); g.fillStyle = b;
    for (const [x, y] of [[9, 9], [27, 27]]) { g.beginPath(); g.arc(x, y, 2.6, 0, TAU); g.fill(); }
  } else if (kind === 'plaid') {
    mk(64, 64); g.fillStyle = b; g.fillRect(0, 0, 64, 64); g.globalAlpha = 0.55; g.fillStyle = a;
    g.fillRect(0, 8, 64, 20); g.fillRect(8, 0, 20, 64); g.globalAlpha = 0.8; g.fillRect(0, 44, 64, 3); g.fillRect(44, 0, 3, 64);
  } else if (kind === 'type') {
    mk(220, 56); g.fillStyle = b; g.fillRect(0, 0, 220, 56); g.fillStyle = a; g.font = 'italic 500 19px "Cormorant Garamond", serif';
    g.fillText('Merry Christmas', 6, 20); g.fillText('Merry Christmas', -104, 48); g.fillText('Merry Christmas', 116, 48);
  } else {
    mk(54, 54); g.fillStyle = a; g.fillRect(0, 0, 54, 54); g.fillStyle = b;
    for (const [x, y, R] of [[13, 14, 5], [40, 41, 3.4]]) { g.beginPath(); for (let i = 0; i < 8; i++) { const an = (i * TAU) / 8, rr = i % 2 ? R * 0.3 : R; g.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); } g.fill(); }
  }
  return c.toDataURL();
}

export class Envelope {
  constructor(theme) {
    this.back = el('div', 'env env-back');
    this.shadow = el('div', 'env-shadow', this.back);
    this.inner = el('div', 'env-inner', this.back);
    this.innerShade = el('div', 'env-inner-shade', this.back);
    this.front = el('div', 'env env-front');
    this.pocket = el('div', 'env-pocket', this.front);
    const [sc, sg] = hiCanvas(EW, EH, 1.5); sc.className = 'env-seams'; this.pocket.appendChild(sc); this._seams(sg);
    this.addr = el('div', 'env-addr', this.front);
    this.addrTo = el('div', 'a-to', this.addr); this.addrTo.textContent = 'To';
    this.addrName = el('div', 'a-name', this.addr);
    const [pc, pg] = hiCanvas(170, 170, 2); pc.className = 'env-postmark'; this.front.appendChild(pc); this.pmG = pg;
    this.flapShadow = el('div', 'env-flap-shadow', this.front);
    this.flap = el('div', 'env-flap', this.front);
    this.flapOut = el('div', 'flap-face flap-out', this.flap);
    this.flapIn = el('div', 'flap-face flap-in', this.flap);
    this.sealBox = el('div', 'env-seal', this.flap);
    const [c, g] = hiCanvas(SEAL_SIZE, SEAL_SIZE, 2); this.sealBox.appendChild(c); this.sealG = g;
    this.ring = el('div', 'seal-ring', this.sealBox);
    this.sealBox.style.top = SEAL_Y - SEAL_SIZE / 2 + 'px';
    this.seal = { color: 'wine', motif: 'tree', letter: '', grow: 1, press: 1, seed: 7 };
    this.flapA = 0;
    this.setTheme(theme);
    this.setPose(0, 1, 1);
  }
  mount(rig, cardEl) { rig.insertBefore(this.back, cardEl); rig.insertBefore(this.front, cardEl.nextSibling); }
  unmount() { this.back.remove(); this.front.remove(); }

  _seams(g) {
    // 口袋上的折痕：左右两片和下面一片搭在一起
    const cx = EW / 2, v = EH * 0.41, peak = EH * 0.5;
    const line = (x0, y0, x1, y1, a, w) => { g.strokeStyle = a; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
    line(0, EH, cx, peak, 'rgba(70,50,30,.16)', 1.2); line(EW, EH, cx, peak, 'rgba(70,50,30,.16)', 1.2);
    line(0, EH - 1.5, cx, peak - 1.5, 'rgba(255,255,255,.5)', 1); line(EW, EH - 1.5, cx, peak - 1.5, 'rgba(255,255,255,.5)', 1);
    const gr = g.createLinearGradient(0, peak, 0, EH); gr.addColorStop(0, 'rgba(70,50,30,.07)'); gr.addColorStop(1, 'rgba(70,50,30,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, EH); g.lineTo(cx, peak); g.lineTo(EW, EH); g.closePath(); g.fill();
    line(0, 0.5, cx, v + 0.5, 'rgba(255,255,255,.65)', 1.2); line(EW, 0.5, cx, v + 0.5, 'rgba(255,255,255,.65)', 1.2);
  }

  setTheme(theme, paperOf = theme, linerOf = theme) {
    this.theme = theme; theme = { id: paperOf.id, env: paperOf.env, liner: linerOf.liner }; this.look = theme;
    const url = `url(${paperURL({ ...theme.env, w: EW, h: EH })})`;
    this.pocket.style.backgroundColor = this.flapOut.style.backgroundColor = theme.env.base;
    this.pocket.style.backgroundImage = url; this.flapOut.style.backgroundImage = `linear-gradient(180deg, rgba(255,255,255,.1), rgba(60,40,20,.06)), ${url}`;
    const liner = `url(${linerURL(theme.liner.kind, theme.liner.a, theme.liner.b)})`;
    this.inner.style.backgroundImage = liner; this.flapIn.style.backgroundImage = `linear-gradient(0deg, rgba(0,0,0,.18), rgba(0,0,0,0) 60%), ${liner}`;
    this.front.style.setProperty('--env-ink', theme.env.dark ? (theme.id === 'foil' ? '#e2c273' : '#fdfaf1') : theme.id === 'type' ? '#1d5a40' : '#2c3a30');
    this.drawPostmark();
  }
  setName(name) {
    name = (name || '').trim();
    this.addrName.textContent = name; this.addr.style.display = name ? '' : 'none';
    this.addrName.style.fontSize = (isCJK(name) ? 50 : 62) * (name.length > 8 ? 0.7 : 1) + 'px';
  }
  setDate(d) { this.date = d; this.drawPostmark(); }   // d: Date 或 null（寄出当天）
  drawPostmark() {
    const g = this.pmG, d = this.date || new Date();
    g.clearRect(0, 0, 170, 170); g.save(); g.translate(85, 85);
    const L = this.look || this.theme; const col = L.env.dark ? (L.id === 'foil' ? '#e2c273' : '#fdfaf1') : L.id === 'type' || L.id === 'ink' ? '#1d5a40' : '#a02a34';
    g.strokeStyle = col; g.fillStyle = col; g.globalAlpha = 0.72;
    g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 62, 0, TAU); g.stroke();
    g.lineWidth = 1; g.beginPath(); g.arc(0, 0, 56, 0, TAU); g.stroke(); g.beginPath(); g.arc(0, 0, 37, 0, TAU); g.stroke();
    g.font = '600 10.5px "Cormorant Garamond", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const txt = 'MERRY · CHRISTMAS · ' + d.getFullYear() + ' · ';
    const n = txt.length;
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + ((i - (n - 1) / 2) / n) * TAU; g.save(); g.rotate(a + Math.PI / 2); g.fillText(txt[i], 0, -46.5); g.restore(); }
    g.font = '700 23px "Playfair Display", serif'; g.fillText(`${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}`, 0, 1);
    // 右边三道波浪
    g.lineWidth = 1.6;
    for (let k = -1; k <= 1; k++) { g.beginPath(); for (let x = 60; x <= 84; x += 2) { const y = k * 13 + Math.sin(x * 0.5) * 2.4; x === 60 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); }
    // 没印实的小缺口
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1; const r = rng(31);
    for (let i = 0; i < 260; i++) { g.beginPath(); g.arc(r.range(-85, 85), r.range(-85, 85), r.range(0.4, 1.6), 0, TAU); g.fill(); }
    g.restore();
  }
  setSeal(patch) {
    Object.assign(this.seal, patch);
    const g = this.sealG; g.clearRect(0, 0, SEAL_SIZE, SEAL_SIZE);
    g.save(); g.translate(SEAL_SIZE / 2, SEAL_SIZE / 2); drawSeal(g, SEAL_SIZE * 0.35, this.seal); g.restore();
    this.sealBox.classList.toggle('empty', !(this.seal.grow > 0));
  }
  setRing(p) { this.ring.style.setProperty('--p', p); this.ring.style.opacity = p > 0 && p < 1 ? 1 : 0; }
  // 位置（卡片坐标系里的偏移）、大小、透明度
  setPose(y, scale, alpha, x = 0) {
    const t = `translate(${x}px, ${y}px) scale(${scale})`;
    this.back.style.transform = t; this.front.style.transform = t;
    this.back.style.opacity = alpha; this.front.style.opacity = alpha;
    const vis = alpha > 0.001 ? '' : 'hidden'; this.back.style.visibility = vis; this.front.style.visibility = vis;
  }
  // a: 0 合上 → 1 完全翻开
  setFlap(a) {
    this.flapA = a;
    const deg = a * 180;
    this.flap.style.transform = `rotateX(${deg}deg)`;
    this.flapShadow.style.opacity = Math.max(0, 1 - a * 3);
    const wantBack = deg > 90;
    if (wantBack && this.flap.parentNode !== this.back) this.back.appendChild(this.flap);
    if (!wantBack && this.flap.parentNode !== this.front) this.front.appendChild(this.flap);
    this.flapOut.style.filter = `brightness(${1 - Math.sin((Math.min(deg, 90) * Math.PI) / 180) * 0.12})`;
  }
}
