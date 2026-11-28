// 收信：信封 → 按住火漆 → 封盖翻开、卡片抽出来 → 名字写出来、树长出来、贴纸贴上去 → 翻开看留言。
import { tween, wait, ease, el, clock, clamp } from './core.js';
import { Stage } from './stage.js';
import { audio } from './audio.js';
import { parseDate } from './share.js';
import { Parcel, giftShelf, openGift } from './parcel.js';
import { themeById } from './themes.js';
import { SEAL_COLORS } from './seal.js';

const ICON = {
  on: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18V6L7.5 9.5H4z"/><path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11"/></svg>',
  off: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18V6L7.5 9.5H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
};
// 喇叭：点开是音量面板，音乐、音效各一条，外加静音
export function soundButton(parent) {
  const wrap = el('div', 'snd', parent);
  const b = el('button', 'fab round', wrap); b.type = 'button'; b.setAttribute('aria-label', '声音');
  const pop = el('div', 'snd-pop', wrap);
  pop.innerHTML = [['music', '音乐'], ['sfx', '音效']].map(([k, n]) => `<label class="snd-row"><span>${n}</span><input type="range" min="0" max="100" step="1" data-k="${k}" aria-label="${n}"><output></output></label>`).join('') + '<button type="button" class="snd-mute">静音</button>';
  const mute = pop.querySelector('.snd-mute'), rows = [...pop.querySelectorAll('input')];
  const paint = () => {
    const v = audio.volume;
    rows.forEach((r) => { const n = Math.round(v[r.dataset.k] * 100); r.value = n; r.style.setProperty('--p', n + '%'); r.nextElementSibling.textContent = n; });
    mute.classList.toggle('on', audio.muted);
    b.innerHTML = audio.muted || (v.music === 0 && v.sfx === 0) ? ICON.off : ICON.on;
  };
  rows.forEach((r) => {
    r.addEventListener('input', () => { audio.unlock(); if (audio.muted) audio.setMuted(false); audio.setVolume(r.dataset.k, r.value / 100); paint(); });
    if (r.dataset.k === 'sfx') r.addEventListener('change', () => audio.sfx('chime', { m: 84, gain: 0.14 }));   // 松手时响一声，听得出现在多大
  });
  mute.onclick = () => { audio.unlock(); audio.setMuted(!audio.muted); paint(); };
  b.onclick = () => { audio.unlock(); wrap.classList.toggle('open'); paint(); };
  const away = (e) => { if (!wrap.isConnected) { window.removeEventListener('pointerdown', away, true); return; } if (!wrap.contains(e.target)) wrap.classList.remove('open'); };
  window.addEventListener('pointerdown', away, true);
  paint(); return b;
}

export function startViewer(root, st, opt = {}) {
  root.innerHTML = ''; root.className = 'viewer';
  const stageEl = el('div', 'stage', root);
  const stage = new Stage(stageEl, st, { growth: 0, tilt: 1 });
  const { card, env, stk } = stage;
  stage.setInset({ b: 64, t: 10 });
  card.setAll(0); stk.hideAll();
  env.setSeal({ color: st.seal || card.theme.seal, motif: st.motif || 'tree', letter: (st.from || st.to || '').trim().slice(0, 1) });
  const openDate = parseDate(st.date);
  env.setDate(openDate);
  stage.placeInEnvelope(true);
  const locked = () => !!openDate && Date.now() < openDate.getTime() && !opt.preview;

  const tr = el('div', 'float tr', root); soundButton(tr);
  if (opt.onExit) { const tl = el('div', 'float tl', root); const b = el('button', 'fab', tl); b.textContent = '返回'; b.onclick = () => { audio.music.stop(); opt.onExit(); }; }
  const status = el('div', 'status fade off', root);
  const end = el('div', 'float bc fade off', root);
  const again = el('button', 'fab', end); again.textContent = '再看一次';
  if (opt.onReply && (st.from || '').trim()) { const rep = el('button', 'fab', end); rep.textContent = `回 ${st.from.trim()} 一棵`; rep.onclick = () => { audio.music.stop(); opt.onReply(st); }; }
  const make = el('button', 'fab', end); make.textContent = '我也做一张';
  again.onclick = () => { audio.music.stop(); startViewer(root, st, opt); };
  make.onclick = () => { audio.music.stop(); if (opt.onMake) opt.onMake(); else { history.replaceState(null, '', location.pathname); location.reload(); } };

  // 进场：有包裹就先拆包裹（解丝带、掀盖子），再轮到信封从下面浮上来
  const showLock = () => {
    const days = Math.ceil((openDate.getTime() - Date.now()) / 864e5);
    status.innerHTML = ''; const b = el('b', '', status); b.textContent = `${openDate.getMonth() + 1} 月 ${openDate.getDate()} 日打开`;
    const s = el('span', '', status); s.textContent = `还有 ${days} 天`;
    setTimeout(() => status.classList.remove('off'), 900);
  };
  const enter = () => {
    stage.set({ envY: 70, envA: 0, cardY: 70 }); card.el.style.opacity = 0;
    stage.anim({ envY: 0, envA: 1, cardY: 0 }, 1.1, ease.outCubic, 0.15).then(() => { card.el.style.opacity = 1; });
    if (locked()) showLock(); else env.sealBox.classList.add('pulse');
  };
  // 包裹：先是封好的盒子。点一下，镜头斜过来，丝带解开、盖子掀走，回到正上方看见盒子里摆着的东西；
  // 点贺卡把它拿出来（接下去就是信封那一段），别的小礼物点开看，之后排在贺卡旁边
  const items = Array.isArray(st.items) ? st.items : [], names = { to: (st.to || '').trim(), from: (st.from || '').trim() };
  if (st.box && st.box.c && items.some((i) => i.k === 'e')) {
    stage.set({ envY: 70, envA: 0, cardY: 70 }); card.el.style.opacity = 0;
    const e = themeById(st.ev || card.theme.id).env, ctx = { ...names, env: { base: e.base, img: e.img ? e.img.replace('assets/paper/', 'assets/thumb/paper-') : '' }, seal: (SEAL_COLORS[st.seal || card.theme.seal] || SEAL_COLORS.wine).base };
    const layer = el('div', 'parcel-layer on', root); let taken = false;
    const pc = new Parcel({ box: st.box, items, ctx, tree: card.tree, paper: st.pc || card.theme.paper.base, editable: false,
      onPick: async (it) => {
        if (pc.busy || taken) return;
        if (it.k === 'e') { taken = true; audio.sfx('paper'); await pc.leave(); layer.remove(); enter(); const rest = items.filter((i) => i.k === 'p' || i.k === 'c' || i.k === 'o'); if (rest.length) giftShelf(root, rest, names); }
        else if (it.k !== 's') openGift(root, it, names);
      } });
    pc.setClosed(true); layer.appendChild(pc.el); pc.el.classList.add('in');
    const refit = () => { if (layer.isConnected) pc.fit(layer, window.innerWidth <= 820 ? 0.6 : 0.72); else window.removeEventListener('resize', refit); }; refit(); window.addEventListener('resize', refit);
    if (locked()) showLock(); else pc.el.classList.add('pulse');
    pc.lid.addEventListener('click', () => {
      if (pc.busy || !pc.closed) return; audio.unlock(); audio.music.prime(st.music || 'winter');
      if (locked()) { audio.sfx('tick'); tween(0.5, (t) => { pc.el.style.marginLeft = Math.sin(t * Math.PI * 5) * (1 - t) * 9 + 'px'; }, { ease: ease.linear }); return; }
      pc.el.classList.remove('pulse'); pc.unseal();
    });
  } else enter();

  // 按住火漆
  let hold = null, opened = false;
  const startHold = (e) => {
    if (opened) return; e.preventDefault(); audio.unlock(); audio.music.prime(st.music || 'winter');
    if (locked()) { // 还没到日子：信封摇摇头
      audio.sfx('tick');
      tween(0.5, (t) => { stage.rig.style.marginLeft = Math.sin(t * Math.PI * 5) * (1 - t) * 9 + 'px'; }, { ease: ease.linear }); return;
    }
    env.sealBox.classList.remove('pulse');
    audio.sfx('sizzle', { dur: 0.8 });
    hold = tween(0.8, (t) => env.setRing(t), { ease: ease.linear });
    hold.then(() => { if (hold && !hold.dead) { hold = null; env.setRing(1); play(); } });
  };
  const stopHold = () => { if (hold) { hold.dead = true; hold.cancel(); hold = null; env.setRing(0); if (!opened) env.sealBox.classList.add('pulse'); } };
  env.sealBox.addEventListener('pointerdown', startHold);
  env.sealBox.addEventListener('pointerup', stopHold); env.sealBox.addEventListener('pointerleave', stopHold); env.sealBox.addEventListener('pointercancel', stopHold);
  env.sealBox.addEventListener('contextmenu', (e) => e.preventDefault());

  async function play() {
    if (opened) return; opened = true;
    await stage.release();
    await wait(0.25);
    // 每天亮一盏：12 月 1 日亮第一盏，25 日全亮
    const now = new Date(), dec = now.getMonth() === 11, nth = dec ? Math.min(25, now.getDate()) : now.getMonth() === 0 ? 25 : 1;
    await card.play({
      litTo: st.adv && nth < 25 ? Math.max(0.06, (nth / 25) * 0.84) : 1,
      onName: () => audio.sfx('write', { dur: 0.9 }),
      onGrow: (d) => audio.growth(d),
      onLight: () => { audio.lightUp(); if (st.music !== 'none') tween(0.01, () => {}, { delay: 1.2 }).then(() => audio.music.play(st.music || 'winter')); },
    });
    await stk.reveal(0.11);
    if (st.adv && nth < 25) { status.innerHTML = ''; el('b', '', status).textContent = `今天，为你亮起第 ${nth} 盏灯`; el('span', '', status).textContent = `圣诞那天，整棵树都会亮 · 还有 ${25 - nth} 天`; status.style.bottom = '96px'; status.classList.remove('off'); }
    await wait(0.5);
    peek();
    end.classList.remove('off');
  }
  // 封面的边轻轻掀一下，告诉人可以翻开
  let peeking = null;
  function peek() {
    if (card.open > 0.02) return;
    peeking = tween(1.5, (t) => { if (peeking) card.setOpen(Math.sin(t * Math.PI) * 0.075); }, { ease: ease.inOutSine });
    peeking.then(() => { if (peeking && card.open < 0.02) setTimeoutPeek(); });
  }
  function setTimeoutPeek() { const at = clock.now + 2.6; const off = clock.onFrame(() => { if (clock.now >= at) { off(); if (card.open < 0.02 && opened && root.contains(stageEl)) peek(); } }); }
  card.el.addEventListener('click', async (e) => {
    if (!opened || stage.inEnv || stage._busy || stage.swallowClick) return;
    const it0 = stk.at(e.clientX, e.clientY), hit = it0 && it0.el;
    if (hit && it0.el.parentNode.offsetParent !== null) { const it = it0; if (it) { if (it.hung) it.spring.v += (Math.random() < 0.5 ? -1 : 1) * 5; else tween(0.35, (v) => { it.pop = 1 + 0.18 * Math.sin(v * Math.PI); stk._apply(it); }, { ease: ease.linear }); audio.sfx('chime', { m: 84 + ((Math.random() * 5) | 0) * 2, gain: 0.12 });
      } return; }
    if (card.open < 0.05) { const [px, py] = stk.toCard(card.layers.cover, e.clientX, e.clientY); if (Math.hypot(px - card.starX, py - card.starY) < 48) { card.burst(card.starX, card.starY, 60); audio.sfx('sparkle'); return; } }
    stage._busy = true; if (peeking) { peeking.cancel(); peeking = null; }
    if (card.open < 0.5) { await stage.openCard(); } else { await stage.closeCard(); setTimeoutPeek(); }
    stage._busy = false;
  });
  if (opt.autoplay) setTimeout(() => { audio.unlock(); env.sealBox.classList.remove('pulse'); play(); }, opt.autoplay);
  return { stage, play };
}
