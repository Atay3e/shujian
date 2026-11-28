// 制作：选卡、写名字（树跟着换）、贴贴纸、写留言、盖火漆、定打开的日子、生成链接。
import { tween, wait, ease, el, clamp, clock, rng, isCJK } from './core.js';
import { linerURL } from './envelope.js';
import { decoURL } from './deco.js';
import { Parcel, placeNew, canAdd, volOf, countOf, specOf, pickPhoto, paintWrap, fillerURL, objectSrc, LIMITS, KIND_NAME, OBJECTS, FILLERS, PATTERNS, WRAP_COLORS, RIBBON_COLORS, COUPON_STYLES, COUPON_IDEAS, BOX_DEFAULTS } from './parcel.js';
import { Stage } from './stage.js';
import { THEMES, MSG_FONTS, themeById, BULBS, DECOS, TREES } from './themes.js';
import { DEFAULTS, seedOf, PENS } from './card.js';
import { paperCanvas, papersReady, paperImage } from './paper.js';
import { CATALOG, defOf, MAX_STICKERS } from './stickers.js';
import { SEAL_COLORS, SEAL_MOTIFS, sealCanvas } from './seal.js';
import { audio, TUNES } from './audio.js';
import { makeLink, parseDate, fmtDate } from './share.js';
import { startViewer, soundButton } from './viewer.js';

const KEY = 'shujian-draft-v1';
// 三章八步：先做贺卡，再装进包裹，最后寄出
const TABS = [['card', '名字'], ['deco', '搭配'], ['stick', '贴画'], ['letter', '写信'], ['seal', '封缄'], ['pack', '装箱'], ['wrap', '包装'], ['send', '寄出']];
const CHAPS = [['贺卡', 4], ['包裹', 3], ['寄出', 1]];
// 面板上的小样只用缩略图，整张大图只在卡片真的用到时才加载
const thumbOf = (src) => src.replace('assets/paper/', 'assets/thumb/paper-');
export const STUDIO_DEFAULTS = { ...DEFAULTS, seal: '', motif: 'tree', date: '', music: 'winter', stamped: false, ev: '', ln: '', adv: false };

export function loadDraft() { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.theme) return { ...STUDIO_DEFAULTS, ...d }; } catch (e) { /* 没有草稿 */ } return { ...STUDIO_DEFAULTS }; }

export function startStudio(root, st) {
  root.innerHTML = ''; root.className = 'studio';
  const stageEl = el('div', 'stage', root);
  const panel = el('div', 'panel', root);
  let saveT = null;
  const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify({ ...st, stickers: stage.stk.serialize() })); } catch (e) { /* 存不了就算了 */ } }, 300); };
  const stage = new Stage(stageEl, st, { editable: true, tilt: 0.75, onChange: () => { st.stickers = stage.stk.serialize(); save(); refreshCount(); } });
  const { card, env, stk } = stage;
  const sealColor = () => st.seal || card.theme.seal;
  const applySeal = () => env.setSeal({ color: sealColor(), motif: st.motif, letter: (st.from || st.to || '').trim().slice(0, 1) });
  applySeal(); env.setDate(parseDate(st.date));

  // —— 外壳 ——
  panel.innerHTML = `<div class="brand"><svg viewBox="0 0 40 46" aria-hidden="true"><path d="M20 2l2.2 5.2 5.6.5-4.2 3.7 1.3 5.5L20 14l-4.9 2.9 1.3-5.5-4.2-3.7 5.6-.5z" fill="currentColor"/><path d="M20 15l8 10h-4.5l7 9h-5l7 9H7.5l7-9h-5l7-9H12z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg><div><b>树笺</b><i>A TREE FOR EVERY NAME</i></div></div><nav class="tabs"></nav><div class="panes"></div><div class="foot"><button class="btn back" type="button" aria-label="上一步"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 6l-6 6 6 6"/></svg></button><span class="step"><b></b><i>/ 08</i></span><button class="btn pri next" type="button"></button></div>`;
  const tabsEl = panel.querySelector('.tabs'), panes = panel.querySelector('.panes');
  const tabBtn = {}, pane = {};
  let chapEl = null, chapLeft = 0, chapI = 0;
  TABS.forEach(([id, label], i) => {
    if (!chapEl || chapLeft === 0) { const [name, n] = CHAPS[chapI++]; chapEl = el('div', 'chap', tabsEl); el('b', '', chapEl).textContent = name; chapEl = el('div', 'chap-steps', chapEl); chapLeft = n; } chapLeft--;
    const b = (tabBtn[id] = el('button', '', chapEl)); b.type = 'button'; b.innerHTML = `<span>${label}</span>`; b.onclick = () => go(id);
    pane[id] = el('section', 'pane', panes);
  });
  const tr = el('div', 'float tr', root);
  const flip = el('button', 'fab', tr); flip.type = 'button';
  soundButton(tr);
  const toast = el('div', 'toast', root);
  const say = (t) => { toast.textContent = t; toast.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => toast.classList.remove('on'), 1600); };
  const layout = () => {
    const mobile = window.innerWidth <= 820;
    stage.setInset(mobile ? { l: 0, b: panel.offsetHeight, t: 44, r: 0 } : { l: 0, b: 0, t: 0, r: 0 });
  };
  window.addEventListener('resize', layout);

  // —— 01 贺卡 ——
  pane.card.innerHTML = `
    <div class="field"><label>模板</label><div class="themes"></div></div>
    <div class="field"><label>收信人</label><div class="row"><input class="inp" id="f-to" maxlength="14" autocomplete="off" spellcheck="false"><button class="btn" id="f-roll" type="button">换一棵</button></div><div class="why" id="f-why"></div></div>
    <div class="field"><label>封面小字</label><input class="inp" id="f-title" maxlength="28" autocomplete="off" spellcheck="false"></div>`;
  const themesEl = pane.card.querySelector('.themes'), thumbs = {};
  for (const th of THEMES) {
    const b = el('button', '', themesEl); b.type = 'button';
    const c = el('canvas', '', b); c.width = 200; c.height = 280; thumbs[th.id] = { b, c };
    b.appendChild(document.createTextNode(th.name));
    b.onclick = () => setTheme(th.id);
  }
  const off = document.createElement('canvas'); off.width = 600; off.height = 840; const og = off.getContext('2d');
  function paintThumbs() {
    for (const th of THEMES) {
      const { b, c } = thumbs[th.id]; const g = c.getContext('2d');
      const pt = paperImage(thumbOf(th.paper.img)); if (pt.complete && pt.naturalWidth) g.drawImage(pt, 0, 0, 200, 280); else { g.fillStyle = th.paper.base; g.fillRect(0, 0, 200, 280); }
      const tree = th.tree(seedOf(st), (st.to || '').trim());
      og.setTransform(1, 0, 0, 1, 0, 0); og.clearRect(0, 0, 600, 840); tree.draw(og, 1, { time: 0, tx: 0.1, ty: 0 });
      const dk0 = th.deco.split('/').pop(), db = paperImage(decoURL(dk0, 'bottom', true)), dt = paperImage(decoURL(dk0, 'top', true));
      if (db.complete && db.naturalWidth) { const h = (213 * db.naturalHeight) / db.naturalWidth; g.drawImage(db, -6.5, 240.7 - h, 213, h); }
      g.drawImage(off, 0, 0, 200, 280);
      if (dt.complete && dt.naturalWidth) g.drawImage(dt, -6.5, -2.6, 213, (213 * dt.naturalHeight) / dt.naturalWidth);
      b.classList.toggle('on', th.id === st.theme);
    }
  }
  // 名字怎么变成树的：名字 → 一串数字 → 这棵树的长相。跟着现在这棵树实时写
  const whyEl = pane.card.querySelector('#f-why');
  function paintWhy() {
    const n = (st.to || '').trim(); whyEl.classList.toggle('off', !n); if (!n) return;
    const no = card.seed.toString(16).toUpperCase().padStart(8, '0').slice(0, 6);
    whyEl.innerHTML = '<div class="seq"><b></b><svg viewBox="0 0 16 8" aria-hidden="true"><path d="M0 4h13M10 1l3.5 3L10 7" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/></svg><em></em></div><div class="tags"></div><p>名字会换算成一串数字，树的高矮、胖瘦、挂件和灯的圈数都照这串数字来。同一个名字，长出来的永远是同一棵。</p>';
    whyEl.querySelector('b').textContent = st.duo && (st.from || '').trim() ? `${n}＆${st.from.trim()}` : n; whyEl.querySelector('em').textContent = 'No. ' + no;
    const tags = whyEl.querySelector('.tags'); for (const t of card.traits || []) el('span', '', tags).textContent = t;
  }
  const fTo = pane.card.querySelector('#f-to'), fTitle = pane.card.querySelector('#f-title');
  fTo.value = st.to; fTitle.value = st.title;
  let regrowTok = 0, typeT = null;
  async function regrow(change) {
    const tok = ++regrowTok;
    await card.ungrow(0.28);
    if (tok !== regrowTok) return;
    change && change();
    card.data.to = st.to; card.data.v = st.v;
    card.setText(); card.buildTree(); env.setName(st.to); applySeal();
    await card.play({ speed: 0.6, nameDur: 0.5, onName: () => audio.sfx('write', { dur: 0.5 }), onGrow: (d) => audio.growth(d), onLight: () => audio.lightUp() });
    if (tok === regrowTok) { paintThumbs(); rp.forEach((f) => f()); paintWhy(); }
  }
  fTo.addEventListener('input', () => { st.to = fTo.value; save(); clearTimeout(typeT); typeT = setTimeout(() => regrow(), 380); });
  fTitle.addEventListener('input', () => { st.title = fTitle.value; card.data.title = st.title; card.setText(); save(); });
  pane.card.querySelector('#f-roll').onclick = () => { st.v = (st.v + 1) % 1000; save(); audio.unlock(); regrow(); };
  async function setTheme(id) {
    if (id === st.theme || busy) return; busy = true; audio.unlock();
    st.theme = id; save();
    audio.sfx('paper');
    await tween(0.24, (t) => { card.flipY = t * 90; card._applyTilt(); card.el.style.filter = `brightness(${1 - t * 0.25})`; }, { ease: ease.inCubic });
    for (const k of ['pc', 'tr', 'gt', 'gb', 'bulb', 'nf']) { st[k] = ''; card.data[k] = ''; } rp.forEach((f) => f());
    card.data.theme = id; card.applyTheme(); stage.applyTheme(); applySeal(); paintSealChips(); rp.forEach((f) => f()); envRp.forEach((f) => f()); paintWhy();
    card.setAll(0); card._nameP(1);
    paintThumbs();
    await tween(0.3, (t) => { card.flipY = -90 + t * 90; card._applyTilt(); card.el.style.filter = `brightness(${0.75 + t * 0.25})`; }, { ease: ease.outCubic });
    card.el.style.filter = ''; card.flipY = 0; card._applyTilt();
    busy = false;
    card.play({ speed: 0.6, nameDur: 0.01, onGrow: (d) => audio.growth(d), onLight: () => audio.lightUp() }).then(() => card._nameP(1));
  }

  // —— 装点：垂花、雪地、灯串、飘雪、名字字体，都可以单独换 ——
  const chipRow = (box, opts, key, after) => {
    const paint = () => { box.innerHTML = ''; for (const [v, label] of opts) { const c = el('button', 'chip', box); c.type = 'button'; c.textContent = label; c.classList.toggle('on', (st[key] || '') === v); c.onclick = () => { st[key] = v; card.data[key] = v; after && after(); paint(); save(); audio.unlock(); audio.sfx('tick'); }; } };
    paint(); return paint;
  };
  pane.deco.innerHTML = `
    <div class="field"><button class="btn wide dice" id="d-rand" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9z" fill="currentColor"/><path d="M19 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" fill="currentColor"/></svg>随机搭配</button></div>
    <div class="field"><label>树</label><div id="d-tr"></div></div>
    <div class="field"><label>底色</label><div id="d-pc"></div></div>
    <div class="field"><label>垂花</label><div id="d-gt"></div></div>
    <div class="field"><label>雪地</label><div id="d-gb"></div></div>
    <div class="field"><label>灯串</label><div id="d-bulb"></div></div>
    <div class="field"><label>名字的字</label><div id="d-nf"></div></div>
    <div class="field inline"><label>飘雪</label><button class="switch" id="d-snow" type="button" role="switch" aria-label="飘雪"><i></i></button></div>`;
  const LIGHT = ['#f3ecdd', '#f7f3ea', '#ead9c8', '#f1dcd6', '#dfe5d6', '#e3ddd0'], DARK = ['#1c3a2c', '#2f5a45', '#a4262b', '#6e1a22', '#2a2522', '#b89a74', '#5a3d2b'];
  const isDark = () => card.theme.glow === 'lighter';
  const WHITE_DECO = ['snow', 'cut', 'brush', 'pixel', 'ascii'];   // 这几款是白的或浅灰的，只在深色纸上看得见
  // 小样选择器：每个选项是一块实物小样（树、垂花、纸、灯），点小样就换；跟模板一致的那一块叫「原配」
  const tileRow = (box, kind, opts, key, after, eff) => {
    const paint = () => {
      box.className = 'tiles ' + kind; box.innerHTML = '';
      const cur = eff ? eff() : st[key] || '', list = opts(); box.dataset.n = list.length;
      for (const o of list) {
        const b = el('button', 'tile', box); b.type = 'button'; if (o.label) b.setAttribute('aria-label', o.label); else if (o.v) b.setAttribute('aria-label', o.v);
        o.sample(el('span', 'sample', b));
        el('span', 'cap', b).textContent = o.label || '';
        b.classList.toggle('on', cur === o.v);
        b.onclick = () => { if ((eff ? eff() : st[key] || '') === o.v) return; st[key] = o.v; card.data[key] = o.v; after && after(); paint(); save(); audio.unlock(); audio.sfx('tick'); };
      }
    };
    paint(); return paint;
  };
  const none = (s) => s.classList.add('none');
  const paperVar = () => { pane.deco.style.setProperty('--paper', st.pc || card.theme.paper.base); pane.deco.classList.toggle('dk', isDark()); };
  const reDeco = () => { card.applyTheme(); };
  const rp = [paperVar]; paperVar();
  // 树：五种长法，各用现在这个名字长一棵小的
  const treeOf = () => st.tr || { pine: 'ink', berry: 'snow' }[st.theme] || st.theme;
  rp.push(tileRow(pane.deco.querySelector('#d-tr'), 'trees', () => Object.entries(TREES).map(([k, t]) => ({ v: k, label: t.label, sample: (sm) => {
    const c = el('canvas', '', sm); c.width = 150; c.height = 210;
    try { const tree = t.make(seedOf(st), (st.to || '').trim(), isDark(), '#1f3327'); og.setTransform(1, 0, 0, 1, 0, 0); og.clearRect(0, 0, 600, 840); tree.draw(og, 1, { time: 0, tx: 0.1, ty: 0 }); c.getContext('2d').drawImage(off, 55, 120, 490, 686, 0, 0, 150, 210); } catch (e) { /* 小样画不出来不影响选 */ }
  } })), 'tr', () => regrow(), treeOf));
  // 底色：纸样。第一块是模板自己的纸
  const paintPc = tileRow(pane.deco.querySelector('#d-pc'), 'papers', () => [''].concat(isDark() ? DARK : LIGHT).map((v) => ({ v, label: '', sample: (sm) => { sm.classList.add('paper'); if (v) sm.style.backgroundColor = v; else { sm.style.backgroundImage = `url(${thumbOf(card.theme.paper.img)})`; sm.style.backgroundSize = 'cover'; sm.style.backgroundBlendMode = 'normal'; } } })), 'pc', () => { card.applyTheme(); paperVar(); });
  // 垂花、雪地：直接看图选。白色的两款只在深色纸上有
  const decoOf = (k) => () => st[k] || card.theme.deco.split('/').pop();
  const decoOpts = (pos) => () => DECOS.filter(([k]) => isDark() || !WHITE_DECO.includes(k)).map(([k, label]) => ({ v: k, label, sample: (sm) => { if (k === 'none') return none(sm); sm.classList.add(pos); sm.style.backgroundImage = `url(${decoURL(k, pos, true)})`; } }));
  rp.push(tileRow(pane.deco.querySelector('#d-gt'), 'strips', decoOpts('top'), 'gt', reDeco, decoOf('gt')));
  rp.push(tileRow(pane.deco.querySelector('#d-gb'), 'strips', decoOpts('bottom'), 'gb', reDeco, decoOf('gb')));
  // 灯串：三颗小灯
  const bulbs = (cs) => (sm) => { sm.classList.add('night'); for (const c of cs) el('i', '', sm).style.setProperty('--c', c); };
  rp.push(tileRow(pane.deco.querySelector('#d-bulb'), 'dots', () => [{ v: '', label: '原配', sample: card.theme.bulbs ? bulbs(card.theme.bulbs) : (sm) => { sm.classList.add('night'); none(sm); } }].concat(Object.entries(BULBS).map(([k, bd]) => ({ v: k, label: bd.label, sample: bd.c ? bulbs(bd.c) : (sm) => { sm.classList.add('night'); none(sm); } }))), 'bulb'));
  // 名字的字：就用这个名字写给你看
  const word = (css) => (sm) => { const n = (st.to || '').trim() || 'Noel'; sm.classList.add('word'); sm.style.fontFamily = css; sm.textContent = isCJK(n) ? n.slice(0, 2) : n.slice(0, 3); };
  rp.push(tileRow(pane.deco.querySelector('#d-nf'), 'dots', () => [{ v: '', label: '原配', sample: word(card.theme.nameFont) }].concat(Object.entries(MSG_FONTS).map(([k, f]) => ({ v: k, label: f.label, sample: word(f.css) }))), 'nf', reDeco));
  { const sw = pane.deco.querySelector('#d-snow'); const paint = () => { const on = st.snowfall !== 'off'; sw.classList.toggle('on', on); sw.setAttribute('aria-checked', on); };
    sw.onclick = () => { st.snowfall = st.snowfall === 'off' ? '' : 'off'; card.data.snowfall = st.snowfall; paint(); save(); audio.unlock(); audio.sfx('tick'); }; rp.push(paint); paint(); }
  rp.push(paintPc);
  const rnd = (a) => a[Math.floor(Math.random() * a.length)];
  pane.deco.querySelector('#d-rand').onclick = () => {
    const dk = isDark();
    Object.assign(st, { tr: rnd(Object.keys(TREES)), pc: rnd([''].concat(dk ? DARK : LIGHT)), gt: rnd(DECOS.filter(([k]) => dk || !WHITE_DECO.includes(k)))[0], gb: rnd(DECOS.slice(0, 5).filter(([k]) => dk || !WHITE_DECO.includes(k)))[0], bulb: rnd(['', 'warm', 'multi', 'gold']), nf: rnd(['', 'kai', 'song', 'cang', 'brush'])});
    for (const k of ['tr', 'pc', 'gt', 'gb', 'bulb', 'nf']) card.data[k] = st[k];
    card.applyTheme(); rp.forEach((f) => f()); save(); audio.unlock(); audio.sfx('paper'); regrow();
  };

  // —— 02 贴纸 ——
  pane.stick.innerHTML = `<div class="field"><label>文字</label><div class="row"><input class="inp" id="s-text" maxlength="16" autocomplete="off" spellcheck="false"><button class="btn" id="s-add" type="button">贴上</button></div></div><div class="field"><label>画笔</label><div class="chips" id="s-pen"></div></div><div class="field"><label>贴纸 <span class="count" id="s-count"></span></label><div class="tray"></div></div>`;
  // 画笔：选一个颜色就能直接在封面上画
  let pen = -1; st.dd = st.dd || []; card.data.dd = st.dd;
  const penBox = pane.stick.querySelector('#s-pen');
  function paintPen() {
    penBox.innerHTML = '';
    PENS.forEach((col, i) => { const c = el('button', 'chip swatch', penBox); c.type = 'button'; c.style.background = col; c.classList.toggle('on', pen === i); c.onclick = () => { pen = pen === i ? -1 : i; setPen(); }; });
    const undo = el('button', 'chip', penBox); undo.type = 'button'; undo.textContent = '撤一笔'; undo.onclick = () => { st.dd.pop(); card.drawDoodle(); save(); };
    const clr = el('button', 'chip', penBox); clr.type = 'button'; clr.textContent = '擦掉'; clr.onclick = () => { st.dd.length = 0; card.drawDoodle(); save(); };
  }
  function setPen() { stage.noFlip = pen >= 0; card.el.classList.toggle('pen', pen >= 0); if (pen >= 0) stk.select(null); paintPen(); }
  paintPen();
  let stroke = null;
  card.el.addEventListener('pointerdown', async (e) => {
    if (pen < 0 || stage.inEnv || busy) return;
    if (card.open > 0.5) { busy = true; await stage.closeCard(); paintFlip(); busy = false; return; }
    if (st.dd.reduce((n, s) => n + s.p.length, 0) > 3600) { say('画满了'); return; }
    const [x, y] = stk.toCard(card.layers.cover, e.clientX, e.clientY);
    stroke = { c: pen, w: 4, p: [Math.round(x), Math.round(y)], id: e.pointerId }; card.drawDoodle(stroke);
  });
  window.addEventListener('pointermove', (e) => {
    if (!stroke || e.pointerId !== stroke.id) return;
    const [x, y] = stk.toCard(card.layers.cover, e.clientX, e.clientY), p = stroke.p, n = p.length;
    if (Math.hypot(x - p[n - 2], y - p[n - 1]) < 4) return;
    p.push(Math.round(Math.min(600, Math.max(0, x))), Math.round(Math.min(840, Math.max(0, y)))); card.drawDoodle(stroke);
  });
  const endStroke = (e) => { if (!stroke || e.pointerId !== stroke.id) return; st.dd.push({ c: stroke.c, w: stroke.w, p: stroke.p }); stroke = null; card.drawDoodle(); save(); };
  window.addEventListener('pointerup', endStroke); window.addEventListener('pointercancel', endStroke);
  const openLayerAt = (x) => { const r = card.layers.left.getBoundingClientRect(); return x >= r.left && x <= r.right ? 'left' : 'in'; };
  pane.stick.querySelector('#s-add').onclick = async () => {
    const inp = pane.stick.querySelector('#s-text'), text = inp.value.trim(); if (!text) return; audio.unlock();
    try { await document.fonts.load('64px "Pinyon Script", "Ma Shan Zheng", "LXGW WenKai"', text); } catch (e) { /* 用后备字体 */ }
    if (stage.inEnv) await go('stick');
    const layer = card.open > 0.5 ? 'in' : 'cover';
    place(defOf('x:' + text), layer, 300, layer === 'cover' ? 130 : 560); inp.value = '';
  };
  const tray = pane.stick.querySelector('.tray');
  function refreshCount() { const n = pane.stick.querySelector('#s-count'); if (n) n.textContent = `${stk.items.length} / ${MAX_STICKERS}`; }
  let sepDone = false;
  for (const def of CATALOG.filter((c) => !c.id.startsWith('j-')).concat(CATALOG.filter((c) => c.id.startsWith('j-')))) {
    if (def.id.startsWith('j-') && !sepDone) { sepDone = true; el('div', 'tray-sep', tray).textContent = '拼贴'; }
    const b = el('button', def.id.startsWith('w-') ? 'dark' : '', tray); b.type = 'button'; b.title = def.label;
    const img = el('img', '', b); img.loading = 'lazy'; img.decoding = 'async'; img.src = def.src; img.alt = def.label; img.draggable = false;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault(); audio.unlock();
      const sx = e.clientX, sy = e.clientY; let ghost = null;
      const move = (ev) => {
        if (!ghost && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8) {
          ghost = el('img', 'ghost', document.body); ghost.src = def.src;
          const k = (92 / Math.max(def.w, def.h)) * stage.v.scale; ghost.style.width = def.w * k + 'px';
        }
        if (ghost) { ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px'; }
      };
      const up = (ev) => {
        window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
        const layer = card.open > 0.5 ? (ghost ? openLayerAt(ev.clientX) : 'in') : 'cover';
        if (ghost) {
          ghost.remove();
          const r = card.layers[layer].getBoundingClientRect();
          if (ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom && !stage.inEnv) place(def, layer, ...stk.toCard(card.layers[layer], ev.clientX, ev.clientY));
        } else if (ev.type === 'pointerup') tapAdd(def, layer);
      };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    });
  }
  function place(def, layer, x, y) {
    const it = stk.add(def.id, layer, x, y);
    if (!it) { say('贴满了'); return; }
    if (!it.hung) audio.sfx('stick');
  }
  async function tapAdd(def, layer) { // 点一下：能挂的挂到树上空着的地方，别的放在卡片上
    if (stage.inEnv) await go('stick');
    const r = rng((Math.random() * 1e9) | 0);
    if (def.hang && layer === 'cover') {
      const used = new Set(stk.items.map((i) => i.d.h));
      const free = card.tree.hang.map((p, i) => ({ p, i })).filter((o) => !used.has(o.i) && o.p.y > 230 && o.p.y < 640 && o.p.x > 70 && o.p.x < 530);
      if (free.length) { const o = r.pick(free); place(def, layer, o.p.x, o.p.y + 15 + 40); return; }
    }
    place(def, layer, r.range(150, 450), layer === 'cover' ? r.range(90, 160) : r.range(480, 700));
  }

  // —— 03 写信 ——
  pane.letter.innerHTML = `
    <div class="field"><label>留言 <span class="count" id="m-count"></span></label><textarea class="inp" id="f-msg" maxlength="240" spellcheck="false"></textarea></div>
    <div class="field"><label>落款</label><input class="inp" id="f-from" maxlength="14" autocomplete="off" spellcheck="false"></div>
    <div class="field"><label>字体</label><div class="chips" id="f-font"></div></div>`;
  const fMsg = pane.letter.querySelector('#f-msg'), fFrom = pane.letter.querySelector('#f-from'), mCount = pane.letter.querySelector('#m-count');
  fMsg.value = st.msg; fFrom.value = st.from;
  const cnt = () => { mCount.textContent = `${[...fMsg.value].length} / 240`; }; cnt();
  fMsg.addEventListener('input', () => { st.msg = fMsg.value; card.data.msg = st.msg; card.setText(); cnt(); save(); });
  fFrom.addEventListener('input', () => { st.from = fFrom.value; card.data.from = st.from; card.setText(); applySeal(); save(); });
  const fontEl = pane.letter.querySelector('#f-font');
  const fontChips = Object.entries(MSG_FONTS).map(([id, f]) => { const c = el('button', 'chip', fontEl); c.type = 'button'; c.textContent = f.label; c.style.fontFamily = f.css; c.onclick = () => { st.font = id; card.data.font = id; card.setText(); paintFont(); save(); }; return [id, c]; });
  const paintFont = () => fontChips.forEach(([id, c]) => c.classList.toggle('on', id === (st.font || card.theme.msgFont)));

  // —— 04 封缄 ——
  pane.seal.innerHTML = `
    <div class="field"><label>火漆</label><div class="chips" id="k-color"></div></div>
    <div class="field"><label>印记</label><div class="chips" id="k-motif"></div></div>
    <div class="field"><button class="btn red wide" id="k-stamp" type="button">盖章</button></div>
    <div class="field"><label>信封</label><div id="k-env"></div></div>
    <div class="field"><label>内衬</label><div id="k-liner"></div></div>
    <div class="field"><label>哪天打开</label><div class="chips" id="k-date"></div></div>
    <div class="field"><label>音乐</label><div class="chips" id="k-music"></div></div>`;
  const colorEl = pane.seal.querySelector('#k-color'), motifEl = pane.seal.querySelector('#k-motif'), dateEl = pane.seal.querySelector('#k-date'), musicEl = pane.seal.querySelector('#k-music');
  let sealChips = [], motifChips = [];
  function paintSealChips() {
    colorEl.innerHTML = ''; motifEl.innerHTML = '';
    sealChips = Object.keys(SEAL_COLORS).map((id) => { const c = el('button', 'chip ico', colorEl); c.type = 'button'; c.title = SEAL_COLORS[id].label; const cv = sealCanvas(42, { color: id, motif: 'none', press: 0 }); c.appendChild(cv); c.classList.toggle('on', id === sealColor()); c.onclick = () => { st.seal = id; applySeal(); paintSealChips(); save(); }; return c; });
    motifChips = Object.keys(SEAL_MOTIFS).map((id) => { const c = el('button', 'chip ico', motifEl); c.type = 'button'; c.title = SEAL_MOTIFS[id]; const cv = sealCanvas(42, { color: sealColor(), motif: id, letter: (st.from || st.to || '福').trim().slice(0, 1) }); c.appendChild(cv); c.classList.toggle('on', id === st.motif); c.onclick = () => { st.motif = id; applySeal(); paintSealChips(); save(); }; return c; });
  }
  paintSealChips();
  const reEnv = () => { stage.applyTheme(); applySeal(); env.setDate(parseDate(st.date)); };
  const envRp = [];
  envRp.push(tileRow(pane.seal.querySelector('#k-env'), 'envs', () => [['', '原配'], ['ink', '米白'], ['foil', '墨绿'], ['cut', '象牙'], ['type', '浅灰'], ['snow', '牛皮']].map(([k, label]) => ({ v: k, label, sample: (sm) => { const e = (k ? themeById(k) : card.theme).env; sm.classList.add('s-env'); sm.style.backgroundColor = e.base; if (e.img) sm.style.backgroundImage = `url(${thumbOf(e.img)})`; } })), 'ev', reEnv));
  envRp.push(tileRow(pane.seal.querySelector('#k-liner'), 'envs', () => [['', '原配'], ['ink', '条纹'], ['foil', '圆点'], ['cut', '格子'], ['type', '花体字'], ['snow', '星星']].map(([k, label]) => ({ v: k, label, sample: (sm) => { const l = (k ? themeById(k) : card.theme).liner; sm.classList.add('s-liner'); sm.style.backgroundImage = `url(${linerURL(l.kind, l.a, l.b)})`; sm.style.backgroundSize = ({ stripe: 20, dots: 16, plaid: 28, type: 104 }[l.kind] || 24) + 'px auto'; } })), 'ln', reEnv));
  const stampBtn = pane.seal.querySelector('#k-stamp');
  const paintStamp = () => { stampBtn.textContent = st.stamped ? '重盖' : '盖章'; env.sealBox.classList.toggle('pulse', false); };
  async function stamp() {
    if (stage._stamping) return; stage._stamping = true; audio.unlock();
    env.setSeal({ grow: 0, press: 0 });
    audio.sfx('sizzle', { dur: 0.9 });
    await tween(0.9, (t) => env.setSeal({ grow: t }), { ease: ease.outCubic });
    await wait(0.12);
    await stage.stampSeal();
    st.stamped = true; save(); paintStamp(); stage._stamping = false;
  }
  stampBtn.onclick = stamp;
  // 也可以直接按住信封上的那个圈
  let holdTw = null;
  env.sealBox.addEventListener('pointerdown', (e) => {
    if (!stage.inEnv || stage._stamping || st.stamped) return; e.preventDefault(); audio.unlock();
    audio.sfx('sizzle', { dur: 0.9 });
    holdTw = tween(0.9, (t) => env.setSeal({ grow: t, press: 0 }), { ease: ease.outCubic });
    const tw = holdTw;
    tw.then(async () => { if (holdTw !== tw) return; holdTw = null; stage._stamping = true; await stage.stampSeal(); st.stamped = true; save(); paintStamp(); stage._stamping = false; });
  });
  const cancelHold = () => { if (holdTw) { const g0 = env.seal.grow; holdTw.cancel(); holdTw = null; tween(0.25, (t) => env.setSeal({ grow: g0 * (1 - t) }), { ease: ease.outCubic }); } };
  env.sealBox.addEventListener('pointerup', cancelHold); env.sealBox.addEventListener('pointerleave', cancelHold); env.sealBox.addEventListener('pointercancel', cancelHold);
  // 日期
  const year = (() => { const n = new Date(); return n.getMonth() === 11 && n.getDate() > 25 ? n.getFullYear() + 1 : n.getFullYear(); })();
  const DATES = [['', '随时'], [`${year}1224`, '平安夜'], [`${year}1225`, '圣诞节']];
  function paintDates() {
    dateEl.innerHTML = '';
    for (const [v, label] of DATES) { const c = el('button', 'chip', dateEl); c.type = 'button'; c.textContent = label; c.classList.toggle('on', st.date === v); c.onclick = () => setDate(v); }
    const custom = !DATES.some(([v]) => v === st.date);
    const inp = el('input', 'inp', dateEl); inp.type = 'date'; inp.setAttribute('aria-label', '自选日期');
    if (custom) { const d = parseDate(st.date); if (d) inp.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
    inp.onchange = () => { if (inp.value) setDate(inp.value.replace(/-/g, '')); };
  }
  function setDate(v) { st.date = v; env.setDate(parseDate(v)); paintDates(); save(); audio.sfx('tick'); }
  paintDates();
  const MUSIC = [...Object.entries(TUNES).map(([id, t]) => [id, t.label]), ['none', '不要']];
  const musicChips = MUSIC.map(([id, label]) => { const c = el('button', 'chip', musicEl); c.type = 'button'; c.textContent = label; c.onclick = () => { st.music = id; paintMusic(); save(); audio.unlock(); audio.music.play(id, 0.75); }; return [id, c]; });
  function paintMusic() { musicChips.forEach(([id, c]) => c.classList.toggle('on', id === st.music)); }
  paintMusic();

  // —— 05 寄出 ——
  pane.send.innerHTML = `
    <div class="field"><label>链接</label><div class="link" id="x-link"></div>
      <div class="row"><button class="btn pri" id="x-copy" type="button" style="flex:1">复制链接</button><button class="btn" id="x-share" type="button">分享</button></div></div>
    <div class="field"><button class="btn wide" id="x-preview" type="button">预览</button></div>
    <div class="field"><button class="btn wide" id="x-save" type="button">存封面图</button></div>
    <div class="field"><button class="btn wide" id="x-new" type="button">再做一张</button></div>`;
  const linkEl = pane.send.querySelector('#x-link'); let link = '';
  async function refreshLink() {
    link = await makeLink({ ...st, seal: sealColor(), stickers: stk.serialize() }); linkEl.textContent = link;
  }
  pane.send.querySelector('#x-copy').onclick = async () => {
    await refreshLink();
    try { await navigator.clipboard.writeText(link); } catch (e) { const r = document.createRange(); r.selectNodeContents(linkEl); const s = getSelection(); s.removeAllRanges(); s.addRange(r); try { document.execCommand('copy'); } catch (e2) { /* 让用户自己长按复制 */ } }
    say('已复制');
  };
  const shareBtn = pane.send.querySelector('#x-share');
  if (!navigator.share) shareBtn.style.display = 'none';
  shareBtn.onclick = async () => { await refreshLink(); try { await navigator.share({ title: `给${st.to || '你'}的圣诞贺卡`, url: link }); } catch (e) { /* 取消了 */ } };
  pane.send.querySelector('#x-preview').onclick = () => preview();
  // 把封面合成一张图存下来
  pane.send.querySelector('#x-save').onclick = async () => {
    const S = 2, c = document.createElement('canvas'); c.width = 600 * S; c.height = 840 * S; const g = c.getContext('2d'); g.scale(S, S);
    const load = (src) => new Promise((r) => { const im = new Image(); im.onload = () => r(im); im.onerror = () => r(null); im.src = src; });
    const th = card.theme, paper = await load(st.pc ? 'assets/paper/neutral.webp' : th.paper.img);
    if (st.pc) { g.fillStyle = st.pc; g.fillRect(0, 0, 600, 840); g.globalCompositeOperation = 'multiply'; } if (paper) g.drawImage(paper, 0, 0, 600, 840); g.globalCompositeOperation = 'source-over';
    g.drawImage(card.decorG.canvas, 0, 0, 600, 840);
    const vis = (im) => im.style.display !== 'none' && im.complete && im.naturalWidth;
    if (vis(card.decoB)) { const im = card.decoB, h = (600 * im.naturalHeight) / im.naturalWidth, t = document.createElement('canvas'); t.width = 1200; t.height = Math.ceil(h * 2); const tg = t.getContext('2d'); tg.drawImage(im, 0, 0, 1200, h * 2); tg.globalCompositeOperation = 'destination-in'; const m = tg.createLinearGradient(0, 0, 0, h * 2); m.addColorStop(0.76, '#000'); m.addColorStop(0.99, 'transparent'); tg.fillStyle = m; tg.fillRect(0, 0, 1200, h * 2); g.drawImage(t, 0, 722 - h, 600, h); }
    g.drawImage(card.treeC, 0, 0, 600, 840); g.drawImage(card.fxG.canvas, 0, 0, 600, 840);
    if (vis(card.decoT)) { const im = card.decoT; g.drawImage(im, 0, -8, 600, (600 * im.naturalHeight) / im.naturalWidth); }
    g.drawImage(card.doodleC, 0, 0, 600, 840);
    const cs = getComputedStyle(card.capName), size = parseFloat(cs.fontSize);
    g.textAlign = 'center'; g.fillStyle = th.foil ? '#e2c273' : th.ink; g.font = `${cs.fontStyle} ${cs.fontWeight} ${size}px ${cs.fontFamily}`; g.fillText(st.to || '', 300, card.cap.offsetTop + size * 0.86);
    const ts = getComputedStyle(card.capTitle); g.fillStyle = th.foil ? '#e2c273' : ts.color; g.font = `500 12.5px ${ts.fontFamily}`; if ('letterSpacing' in g) g.letterSpacing = '5px'; g.fillText((st.title || '').toUpperCase(), 300, card.cap.offsetTop + size * 1.05 + 28); if ('letterSpacing' in g) g.letterSpacing = '0px';
    for (const it of stk.items) { if (it.d.l !== 'cover') continue; const d = it.d, im = it.body.querySelector('img'); g.save(); g.translate(d.x, d.y); g.rotate((d.r * Math.PI) / 180); g.scale(d.s, d.s); g.shadowColor = 'rgba(40,25,10,.3)'; g.shadowBlur = 5; g.shadowOffsetY = 2; g.drawImage(im, -it.bw / 2, -it.bh / 2, it.bw, it.bh); g.restore(); }
    c.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `树笺-${st.to || '贺卡'}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); say('已存图'); }, 'image/png');
  };
  const newBtn = pane.send.querySelector('#x-new'); let armed = 0;
  newBtn.onclick = () => {
    if (Date.now() - armed > 3000) { armed = Date.now(); newBtn.textContent = '确认清空'; newBtn.classList.add('red'); setTimeout(() => { newBtn.textContent = '再做一张'; newBtn.classList.remove('red'); }, 3000); return; }
    localStorage.removeItem(KEY); audio.music.stop(); startStudio(root, { ...STUDIO_DEFAULTS, theme: st.theme });
  };
  function preview() {
    audio.music.stop(); clearTimeout(saveT);
    const snap = { ...st, seal: sealColor(), stickers: stk.serialize() };
    try { localStorage.setItem(KEY, JSON.stringify(snap)); } catch (e) { /* 存不了就算了 */ }
    startViewer(root, snap, { preview: true, onExit: () => startStudio(root, { ...snap, _tab: 'send' }), onMake: () => startStudio(root, { ...snap, _tab: 'send' }) });
  }

  // —— 换页签：舞台跟着摆 ——
  let cur = null, busy = false, pendingTab = null;
  const stepNo = panel.querySelector('.foot .step b'), nextBtn = panel.querySelector('.foot .next');
  const backBtn = panel.querySelector('.foot .back'); backBtn.onclick = () => { const i = TABS.findIndex(([k]) => k === cur); if (i > 0) go(TABS[i - 1][0]); };
  nextBtn.onclick = () => { const i = TABS.findIndex(([k]) => k === cur); if (i < TABS.length - 1) go(TABS[i + 1][0]); else pane.send.querySelector('#x-copy').click(); };
  flip.onclick = async () => { if (busy || stage.inEnv) return; busy = true; audio.unlock(); stk.select(null); if (card.open < 0.5) await stage.openCard(); else await stage.closeCard(); paintFlip(); busy = false; };
  const paintFlip = () => { flip.textContent = card.open > 0.5 ? '合上' : '翻开'; flip.style.display = stage.inEnv || ['seal', 'pack', 'wrap', 'send'].includes(cur) ? 'none' : ''; };
  async function go(id) {
    if (id === cur && !busy) return;
    if (busy) { pendingTab = id; return; }
    busy = true; pendingTab = null; audio.unlock();
    cur = id; st._tab = id;
    const idx = TABS.findIndex(([k]) => k === id);
    TABS.forEach(([k], i) => { tabBtn[k].classList.toggle('on', k === id); tabBtn[k].classList.toggle('done', i < idx); pane[k].classList.toggle('on', k === id); });
    stepNo.textContent = '0' + (idx + 1); backBtn.disabled = idx === 0; tabsEl.querySelectorAll('.chap').forEach((c) => c.classList.toggle('on', !!c.querySelector('button.on'))); nextBtn.textContent = idx < TABS.length - 1 ? `下一步 · ${TABS[idx + 1][1]}` : '复制链接';
    panes.scrollTop = 0; stk.select(null);
    stage.tiltAmt = id === 'stick' ? 0 : 0.75; if (id !== 'stick' && pen >= 0) { pen = -1; setPen(); }
    layout(); paintFlip();
    const boxed = id === 'pack' || id === 'wrap' || id === 'send', wantEnv = id === 'seal' || boxed;
    if (!boxed) { boxLayer.classList.remove('on'); stage.rig.style.opacity = ''; }
    if (wantEnv && !stage.inEnv) { await stage.enclose({ sealed: st.stamped }); if (!st.stamped) env.sealBox.classList.remove('pulse'); }
    else if (!wantEnv && stage.inEnv) { await stage.release(); }
    if (boxed) {
      if (!st.stamped) await stamp();                       // 信要先封好才能放进盒子
      const first = !boxLayer.classList.contains('on'); boxLayer.classList.add('on'); stage.rig.style.opacity = 0; syncBox();
      if (id === 'pack') { if (pc.closed) pc.setClosed(false); if (first) pc.el.classList.add('in'); }
      else if (!pc.closed) { if (id === 'wrap') await pc.seal(); else pc.setClosed(true); }
    }
    if (id === 'letter') await stage.openCard();
    else if (id === 'card' || id === 'deco') await stage.closeCard();
    if (id === 'send') await refreshLink();
    if (id === 'letter') paintFont();
    paintFlip(); refreshCount(); busy = false;
    if (pendingTab && pendingTab !== cur) go(pendingTab);
  }

  // —— 包裹 ——
  // 装箱：盒子是打开的，底下垫拉菲草，自己把东西摆进去（点一下就落进盒子，可以拖着挪，拖出盒子就拿走）
  // 包装：盖上盖子、缠丝带（3D 动画），再给盒面挑颜色、贴装饰
  st.box = st.box && st.box.c ? { ...BOX_DEFAULTS, ...st.box, k: Array.isArray(st.box.k) ? st.box.k : [] } : { ...BOX_DEFAULTS, k: [] };
  st.items = Array.isArray(st.items) && st.items.some((i) => i.k === 'e') ? st.items : [{ k: 'e', x: 224, y: 226, r: -4 }];
  // 盒子里放的贴纸：拼贴风的纸片（不要圣诞的）；盒面上贴的：拼贴的在前，圣诞的几枚在后
  const COLLAGE = CATALOG.filter((c) => c.id.startsWith('j-')).map((c) => c.id), XMAS = ['holly', 'cane', 'ginger', 'bell', 'star', 'mitten', 'snowman', 'wreath', 'gift', 'cone'];
  const IN_STK = COLLAGE, LID_STK = COLLAGE.concat(XMAS);
  pane.pack.innerHTML = `
    <div class="meter"><div class="mt-top"><span>盒子装了</span><b id="p-pct"></b></div><div class="mt-bar"><i id="p-bar"></i></div><div class="mt-list" id="p-list"></div></div>
    <div class="field"><label>垫在盒底</label><div id="p-fill"></div></div>
    <div class="field"><label>放进去</label><div class="row adders"><button class="btn" id="p-add-c" type="button">一张券卡</button><button class="btn" id="p-add-p" type="button">一张拍立得</button></div><div id="p-edit"></div></div>
    <div class="field"><label>小物件<span class="count" id="p-oc"></span></label><div class="tray objs" id="p-objs"></div></div>
    <div class="field"><label>贴纸<span class="count" id="p-sc"></span></label><div class="tray mini" id="p-stk"></div></div>`;
  pane.wrap.innerHTML = `
    <div class="field"><label>包装纸</label><div class="swatches" id="w-color"></div><div id="w-pat"></div></div>
    <div class="field"><label>丝带</label><div class="swatches" id="w-rib"></div></div>
    <div class="field inline"><label>吊牌</label><button class="switch" id="w-tag" type="button" role="switch" aria-label="吊牌"><i></i></button></div>
    <div class="field inline"><label>树邮票</label><button class="switch" id="w-stamp" type="button" role="switch" aria-label="树邮票"><i></i></button></div>
    <div class="field"><label>贴在盒面<span class="count" id="w-kc"></span></label><div class="tray mini" id="w-stk"></div></div>
    <div class="field"><button class="btn wide" id="w-reopen" type="button">重新打开盒子</button></div>`;
  const boxLayer = el('div', 'parcel-layer', stageEl);
  const pctx = () => { const e = themeById(st.ev || card.theme.id).env; return { to: (st.to || '').trim(), from: (st.from || '').trim(), env: { base: e.base, img: e.img ? thumbOf(e.img) : '' }, seal: (SEAL_COLORS[sealColor()] || SEAL_COLORS.wine).base }; };
  const editEl = pane.pack.querySelector('#p-edit');
  const pc = new Parcel({ box: st.box, items: st.items, ctx: pctx(), tree: card.tree, paper: st.pc || card.theme.paper.base, editable: true,
    onChange: () => save(), onSelect: (it) => paintEdit(it), onRemove: (it) => { st.items.splice(st.items.indexOf(it), 1); pc.setItems(st.items); paintMeter(); paintEdit(null); save(); } });
  boxLayer.appendChild(pc.el);
  // 手机上面板是从底下盖上来的：盒子只用面板上方那一块
  const fitBox = () => { if (!boxLayer.isConnected) return; const mobile = window.innerWidth <= 820; boxLayer.style.top = mobile ? '40px' : ''; boxLayer.style.bottom = mobile ? panel.offsetHeight + 'px' : ''; pc.fit(boxLayer, mobile ? 0.9 : 0.74); };
  window.addEventListener('resize', fitBox);
  const syncBox = () => { pc.update({ box: st.box, ctx: pctx(), tree: card.tree, paper: st.pc || card.theme.paper.base }); pc.setItems(st.items); fitBox(); };
  function paintMeter() {
    const v = volOf(st.items); pane.pack.querySelector('#p-pct').textContent = v + '%'; pane.pack.querySelector('#p-bar').style.width = v + '%';
    const list = pane.pack.querySelector('#p-list'); list.innerHTML = ''; for (const k of ['e', 'p', 'c', 'o']) { const sp = el('span', countOf(st.items, k) >= LIMITS[k] ? 'full' : '', list); sp.textContent = `${KIND_NAME[k]} ${countOf(st.items, k)} / ${LIMITS[k]}`; }
    pane.pack.querySelector('#p-oc').textContent = `${countOf(st.items, 'o')} / ${LIMITS.o}`; pane.pack.querySelector('#p-sc').textContent = `${countOf(st.items, 's')} / ${LIMITS.s}`;
    pane.pack.querySelector('#p-add-c').disabled = !canAdd(st.items, { k: 'c' }); pane.pack.querySelector('#p-add-p').disabled = !canAdd(st.items, { k: 'p' });
  }
  function addItem(it) {
    if (pc.closed || pc.busy) return false;
    if (!canAdd(st.items, it)) { say(countOf(st.items, it.k) >= LIMITS[it.k] ? `${KIND_NAME[it.k]}最多放 ${LIMITS[it.k]} 件` : '盒子放不下了'); return false; }
    placeNew(st.items, it, st.items.length + 3); st.items.push(it); pc.setItems(st.items); pc.dropIn(it); paintMeter(); audio.unlock();
    if (it.k === 'c' || it.k === 'p') pc.select(it); save(); return true;
  }
  // 选中一张券卡或拍立得，就在这里改它上面的字
  function paintEdit(g) {
    editEl.innerHTML = ''; if (!g || (g.k !== 'c' && g.k !== 'p')) return;
    const redraw = () => { pc.setItems(st.items); save(); };
    const input = (label, key, max) => { const inp = el('input', 'inp sm', editEl); inp.maxLength = max; inp.value = g[key] || ''; inp.setAttribute('aria-label', label); inp.autocomplete = 'off'; inp.spellcheck = false; inp.addEventListener('input', () => { g[key] = inp.value; redraw(); }); return inp; };
    if (g.k === 'c') {
      const ideas = el('div', 'chips mini', editEl); let tIn = null;
      COUPON_IDEAS.forEach((t) => { const c = el('button', 'chip', ideas); c.type = 'button'; c.textContent = t; c.onclick = () => { g.t = t; tIn.value = t; redraw(); }; });
      tIn = input('券名', 't', 10); input('卡面上的话', 'd', 16);
      const bar = el('div', 'g-bar', editEl), sws = el('div', 'tiles papers', bar);
      Object.keys(COUPON_STYLES).forEach((k) => { const b = el('button', 'tile', sws); b.type = 'button'; b.setAttribute('aria-label', COUPON_STYLES[k]); el('span', 'sample cs-' + k, b); b.classList.toggle('on', (g.s || 'cream') === k); b.onclick = () => { g.s = k; redraw(); paintEdit(g); }; });
      el('span', 'g-lab', bar).textContent = '刮刮乐'; const sw = el('button', 'switch' + (g.sc ? ' on' : ''), bar); sw.type = 'button'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-label', '刮刮乐'); el('i', '', sw); sw.onclick = () => { g.sc = g.sc ? 0 : 1; sw.classList.toggle('on', !!g.sc); redraw(); };
    } else {
      const pick = el('button', 'btn', editEl); pick.type = 'button'; pick.textContent = '换一张照片'; pick.onclick = async () => { const d = await pickPhoto(); if (d) { g.img = d; redraw(); } };
      input('写在照片下面的话', 'c', 14);
    }
    const del = el('button', 'g-del', editEl); del.type = 'button'; del.textContent = '拿出来'; del.onclick = () => { st.items.splice(st.items.indexOf(g), 1); pc.setItems(st.items); paintMeter(); paintEdit(null); save(); };
  }
  pane.pack.querySelector('#p-add-c').onclick = () => addItem({ k: 'c', t: COUPON_IDEAS[countOf(st.items, 'c') % COUPON_IDEAS.length], d: '', s: ['cream', 'green', 'kraft', 'red'][countOf(st.items, 'c') % 4], sc: 1 });
  pane.pack.querySelector('#p-add-p').onclick = async () => { if (!canAdd(st.items, { k: 'p' })) return addItem({ k: 'p' }); const d = await pickPhoto(); if (d) addItem({ k: 'p', img: d, c: '' }); };
  { const tray = pane.pack.querySelector('#p-objs'); for (const [id, o] of Object.entries(OBJECTS)) { const b = el('button', '', tray); b.type = 'button'; b.title = o[0]; b.setAttribute('aria-label', o[0]); const im = el('img', '', b); im.loading = 'lazy'; im.decoding = 'async'; im.src = objectSrc(id); im.alt = ''; b.onclick = () => addItem({ k: 'o', id }); }
    const st2 = pane.pack.querySelector('#p-stk'), have = new Set(CATALOG.filter((c) => !c.code).map((c) => c.id)); for (const id of IN_STK.filter((x) => have.has(x))) { const b = el('button', '', st2); b.type = 'button'; b.setAttribute('aria-label', id); const im = el('img', '', b); im.loading = 'lazy'; im.decoding = 'async'; im.src = `assets/stickers/${id}.webp`; im.alt = ''; b.onclick = () => addItem({ k: 's', id }); } }
  const optTiles = (box, kind, opts, get, set) => { const paint = () => { box.className = 'tiles ' + kind; box.innerHTML = ''; for (const [v, label, sample] of opts) { const b = el('button', 'tile', box); b.type = 'button'; b.setAttribute('aria-label', label); sample(el('span', 'sample', b)); el('span', 'cap', b).textContent = label; b.classList.toggle('on', get() === v); b.onclick = () => { set(v); paint(); syncBox(); save(); audio.unlock(); audio.sfx('paper', { gain: 0.06 }); }; } }; paint(); return paint; };
  optTiles(pane.pack.querySelector('#p-fill'), 'dots', Object.entries(FILLERS).map(([k, f]) => [k, f[0], (sm) => { sm.style.background = `url(${fillerURL(k)}) center / 220%`; }]), () => st.box.f, (v) => { st.box.f = v; });
  // 颜色：几个现成的，加一个自己调的
  const swatches = (box, list, key) => { const paint = () => { box.innerHTML = ''; for (const c of list) { const b = el('button', 'sw', box); b.type = 'button'; b.style.background = c; b.setAttribute('aria-label', c); b.classList.toggle('on', st.box[key].toLowerCase() === c); b.onclick = () => { st.box[key] = c; paint(); repaintPat(); syncBox(); save(); audio.sfx('tick'); }; }
      const lab = el('label', 'sw custom' + (list.includes(st.box[key].toLowerCase()) ? '' : ' on'), box); lab.style.setProperty('--c', st.box[key]); const inp = el('input', '', lab); inp.type = 'color'; inp.value = st.box[key]; inp.setAttribute('aria-label', '自己调颜色'); inp.addEventListener('input', () => { st.box[key] = inp.value; lab.style.setProperty('--c', inp.value); lab.classList.add('on'); box.querySelectorAll('button.sw').forEach((n) => n.classList.remove('on')); repaintPat(); syncBox(); save(); }); }; paint(); };
  let repaintPat = () => {};
  repaintPat = optTiles(pane.wrap.querySelector('#w-pat'), 'dots', Object.entries(PATTERNS).map(([k, label]) => [k, label, (sm) => paintWrap(sm, { ...st.box, p: k }, 0.42)]), () => st.box.p, (v) => { st.box.p = v; });
  swatches(pane.wrap.querySelector('#w-color'), WRAP_COLORS, 'c'); swatches(pane.wrap.querySelector('#w-rib'), RIBBON_COLORS, 'r');
  for (const [sel, key] of [['#w-tag', 't'], ['#w-stamp', 's']]) { const sw = pane.wrap.querySelector(sel); const paint = () => { sw.classList.toggle('on', !!st.box[key]); sw.setAttribute('aria-checked', !!st.box[key]); }; sw.onclick = () => { st.box[key] = st.box[key] ? 0 : 1; paint(); syncBox(); save(); audio.sfx('tick'); }; paint(); }
  { const tray = pane.wrap.querySelector('#w-stk'), cnt = pane.wrap.querySelector('#w-kc'), have = new Set(CATALOG.filter((c) => !c.code).map((c) => c.id)), SPOTS = [[398, 398, 9], [92, 316, -11], [404, 214, 14], [96, 420, -6], [300, 92, 6], [404, 318, -4]];
    const paint = () => { cnt.textContent = `${st.box.k.length} / 6`; }; pc.o.onChange = () => { paint(); save(); };
    for (const id of LID_STK.filter((x) => have.has(x))) { const b = el('button', '', tray); b.type = 'button'; b.setAttribute('aria-label', id); const im = el('img', '', b); im.loading = 'lazy'; im.decoding = 'async'; im.src = `assets/stickers/${id}.webp`; im.alt = ''; b.onclick = () => { if (st.box.k.length >= 6) { say('盒面最多贴 6 枚'); return; } const sp = SPOTS[st.box.k.length % 6]; st.box.k.push([id, sp[0], sp[1], sp[2]]); syncBox(); paint(); save(); audio.unlock(); audio.sfx('stick'); }; }
    paint(); }
  pane.wrap.querySelector('#w-reopen').onclick = () => go('pack');
  paintMeter();

  // —— 按做一张贺卡的顺序重排各步里的东西 ——
  const fieldOf = (sel) => panel.querySelector(sel).closest('.field');
  pane.card.prepend(fieldOf('#f-to'));                                   // ① 名字在最前，再挑模板
  pane.deco.append(fieldOf('#f-title'));                                 // ② 封面小字归到搭配
  pane.seal.prepend(fieldOf('#k-env'), fieldOf('#k-liner'));              // ⑤ 先信封和内衬，再火漆和印记
  pane.seal.append(fieldOf('#k-stamp'));                                 // ⑤ 选完信封和火漆，最后盖章
  pane.send.prepend(fieldOf('#k-date'), fieldOf('#k-music'));            // ⑥ 哪天打开、八音盒归到寄出
  // 名字这一步：你的名字放到收信人后面；可以选两个名字一起当种子
  { const ff = fieldOf('#f-from'); ff.querySelector('label').childNodes[0].textContent = '你的名字'; fieldOf('#f-to').after(ff);
    const f = el('div', 'field'); f.innerHTML = '<label>树的种子</label><div class="chips" id="f-duo"></div>'; ff.after(f);
    chipRow(f.querySelector('#f-duo'), [['', 'TA 的名字'], ['1', '两个名字一起']], 'duo', () => regrow());
    let ft = null; fFrom.addEventListener('input', () => { if (st.duo) { clearTimeout(ft); ft = setTimeout(() => regrow(), 420); } }); }
  // 贴画这一步：选中一枚贴纸，就能在里面藏一句悄悄话
  const startMusic = () => { window.removeEventListener('pointerdown', startMusic, true); audio.unlock(); audio.music.play(st.music || 'winter', 0.75); };
  window.addEventListener('pointerdown', startMusic, true);
  stage.onFlip = () => paintFlip();
  paintThumbs(); paintFont(); refreshCount(); paintStamp(); paintWhy();
  document.fonts && document.fonts.ready.then(() => setTimeout(paintThumbs, 400));
  papersReady(THEMES.flatMap((t) => { const k = t.deco.split('/').pop(); return [thumbOf(t.paper.img), decoURL(k, 'bottom', true), decoURL(k, 'top', true)]; })).then(paintThumbs);
  layout();
  go(st._tab && tabBtn[st._tab] ? st._tab : 'card');
  return { stage, go, st };
}
