// 音效是代码合成的：纸、火漆、贴纸、树长出来的叮咚声。背景音乐是两首 CC0 的曲子。
// 音乐和音效各有一条音量，听的人自己调；调过的音量记在这台设备上。
import { clock } from './core.js';

let ctx = null, out = null, master = null, bus = null, tap = null, wet = null, noiseBuf = null;
let muted = false;
const VKEY = 'shujian-vol', SFX_MAX = 0.63;
const vol = { music: 0.6, sfx: 0.6 };
const unit = (v, d) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : d);
try { const s = JSON.parse(localStorage.getItem(VKEY) || 'null'); if (s) { vol.music = unit(s.m, 0.6); vol.sfx = unit(s.s, 0.6); muted = !!s.x; } } catch (e) { /* 读不到就用默认 */ }
const saveVol = () => { try { localStorage.setItem(VKEY, JSON.stringify({ m: vol.music, s: vol.sfx, x: muted ? 1 : 0 })); } catch (e) { /* 存不了不要紧 */ } };
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
const N = { C4: 60, D4: 62, E4: 64, F4: 65, 'F#4': 66, G4: 67, A4: 69, Bb4: 70, B4: 71, C5: 72, D5: 74, E5: 76, F5: 77, G5: 79 };

// [音名, 拍数]，R 是休止
const T = (s) => s.trim().split(/\s+/).map((x) => { const [n, b] = x.split(':'); return [n === 'R' ? null : N[n], +b]; });
// 背景音乐：两首 CC0 的圣诞曲（来源见 素材/来源.md）。合成的八音盒不好听，撤掉了。
export const TUNES = {
  winter: { label: '冬日小调', file: 'assets/music/wintery-loop.mp3' },
  special: { label: '圣诞夜', file: 'assets/music/christmas-special-3.mp3' },
};

function init() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
  ctx = new AC();
  // 总出口（静音关这里）← 音效一路、音乐一路
  out = ctx.createGain(); out.gain.value = muted ? 0 : 1; out.connect(ctx.destination);
  tap = ctx.createAnalyser(); tap.fftSize = 2048; out.connect(tap);
  master = ctx.createGain(); master.gain.value = SFX_MAX * vol.sfx; master.connect(out);
  bus = ctx.createGain(); bus.connect(out);
  // 一点房间里的混响
  const len = Math.floor(ctx.sampleRate * 2.4), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const n = Math.random() * 2 - 1; lp += (n - lp) * 0.35; d[i] = lp * Math.pow(1 - i / len, 3.2); } }
  const conv = ctx.createConvolver(); conv.buffer = ir;
  wet = ctx.createGain(); wet.gain.value = 0.32; wet.connect(conv); conv.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  return true;
}
function noise(t, dur, { type = 'bandpass', f0 = 1500, f1 = null, q = 0.8, gain = 0.1, attack = 0.01, send = 0 } = {}) {
  const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const flt = ctx.createBiquadFilter(); flt.type = type; flt.Q.value = q; flt.frequency.setValueAtTime(f0, t); if (f1) flt.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(flt); flt.connect(g); g.connect(master); if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s); s.connect(wet); }
  src.start(t, Math.random()); src.stop(t + dur + 0.05);
  return g;
}
function tone(t, f0, f1, dur, gain, type = 'sine') {
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function bell(t, f, gain = 0.2, decay = 1.7) {
  for (const [mul, a, dk] of [[1, 1, 1], [2.76, 0.2, 0.45], [5.4, 0.07, 0.2], [2, 0.12, 0.7]]) {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * mul;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain * a, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + decay * dk);
    o.connect(g); g.connect(master); const s = ctx.createGain(); s.gain.value = 0.6; g.connect(s); s.connect(wet);
    o.start(t); o.stop(t + decay * dk + 0.1);
  }
}
const SFX = {
  paper: (t, o = {}) => noise(t, o.dur || 0.32, { f0: 2400, f1: 700, q: 0.6, gain: o.gain || 0.13, send: 0.2 }),
  slide: (t, o = {}) => noise(t, o.dur || 0.7, { type: 'lowpass', f0: 3200, f1: 1200, gain: o.gain || 0.07, attack: 0.08, send: 0.15 }),
  pop: (t) => { tone(t, 190, 62, 0.14, 0.5); noise(t, 0.03, { type: 'highpass', f0: 2500, gain: 0.25, attack: 0.001 }); noise(t + 0.02, 0.12, { f0: 900, f1: 300, gain: 0.1 }); },
  thunk: (t) => { tone(t, 120, 44, 0.22, 0.7); noise(t, 0.08, { type: 'lowpass', f0: 500, gain: 0.35, attack: 0.002 }); },
  tick: (t, o = {}) => { noise(t, 0.018, { type: 'highpass', f0: 2600, gain: (o.gain || 0.1), attack: 0.001 }); tone(t, 320, 160, 0.03, 0.12 * (o.gain ? o.gain * 10 : 1)); },
  stick: (t) => { noise(t, 0.045, { type: 'lowpass', f0: 1100, gain: 0.3, attack: 0.002 }); tone(t, 330, 190, 0.06, 0.16); },
  pluck: (t) => { tone(t, 620, 320, 0.09, 0.12, 'triangle'); },
  write: (t, o = {}) => { return; const d = o.dur || 0.8; const n = Math.max(2, Math.round(d / 0.13)); for (let i = 0; i < n; i++) noise(t + (i * d) / n, (d / n) * 0.9, { f0: 2600 + Math.random() * 1200, f1: 1800, q: 1.4, gain: 0.035 + Math.random() * 0.02, attack: 0.02 }); },
  sizzle: (t, o = {}) => 0 && noise(t, o.dur || 0.9, { type: 'highpass', f0: 3800, gain: 0.035, attack: 0.15 }),
  chime: (t, o = {}) => bell(t, midi(o.m || 84), o.gain || 0.14, o.decay || 1.5),
  sparkle: (t) => { [91, 96, 100, 103].forEach((m, i) => bell(t + i * 0.07, midi(m), 0.09, 1.9)); },
};

let musicState = null, primed = null, want = null;
// 一首曲子：能接进 WebAudio 就用增益节点管音量（手机上 <audio> 的 volume 改不动），接不进就退回改 volume
function mkTrack(key) {
  const a = new Audio(TUNES[key].file); a.loop = true; a.preload = 'auto';
  const tr = { id: key, el: a, g: null, scale: 1, t: 0 };
  if (init()) { try { const src = ctx.createMediaElementSource(a); tr.g = ctx.createGain(); tr.g.gain.value = 0; src.connect(tr.g); tr.g.connect(bus); } catch (e) { tr.g = null; } }
  if (!tr.g) { a.volume = 0; a.muted = muted; }
  return tr;
}
function level(tr, v, dur = 0.05) {
  if (tr.g) { const t = ctx.currentTime; tr.g.gain.cancelScheduledValues(t); tr.g.gain.setValueAtTime(tr.g.gain.value, t); tr.g.gain.linearRampToValueAtTime(v, t + Math.max(dur, 0.02)); return; }
  clearInterval(tr.t); const a = tr.el, from = a.volume, n = Math.max(1, Math.round(dur / 0.04)); let i = 0;
  tr.t = setInterval(() => { i++; a.volume = Math.min(1, Math.max(0, from + ((v - from) * i) / n)); if (i >= n) clearInterval(tr.t); }, 40);
}
export const audio = {
  log: [], logging: false,
  get ready() { return !!ctx; },
  get muted() { return muted; },
  get volume() { return { music: vol.music, sfx: vol.sfx }; },
  unlock() { if (!init()) return false; if (ctx.state === 'suspended') ctx.resume(); return true; },
  setMuted(m) {
    muted = !!m; saveVol();
    if (out) out.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.05);
    for (const tr of [musicState, primed]) if (tr && !tr.g) tr.el.muted = muted;
  },
  // kind: 'music' | 'sfx'，v: 0–1
  setVolume(kind, v) {
    if (!(kind in vol)) return; vol[kind] = Math.min(1, Math.max(0, +v || 0)); saveVol();
    if (kind === 'sfx' && master) master.gain.setTargetAtTime(SFX_MAX * vol.sfx, ctx.currentTime, 0.03);
    if (kind === 'music' && musicState) level(musicState, musicState.scale * vol.music, 0.05);
  },
  // 现在出口上实际有多大声（自测用）
  meter() { if (!tap) return 0; const d = new Float32Array(tap.fftSize); tap.getFloatTimeDomainData(d); let s = 0; for (let i = 0; i < d.length; i++) s += d[i] * d[i]; return Math.sqrt(s / d.length); },
  sfx(name, o) {
    if (this.logging) this.log.push({ t: clock.now, name, o });
    if (!ctx || ctx.state !== 'running' || !SFX[name]) return;
    try { SFX[name](ctx.currentTime + 0.005, o); } catch (e) { /* 声音出错不影响画面 */ }
  },
  // 树长出来时一串往上走的叮咚
  growth(dur) {
    const scale = [72, 79, 84, 88];
    const n = scale.length;
    for (let i = 0; i < n; i++) { const at = dur * 0.86 * Math.pow(i / (n - 1), 0.85); setTimeoutClock(() => this.sfx('chime', { m: scale[i], gain: 0.035 + 0.025 * (i / n), decay: 1.1 }), at); }
    setTimeoutClock(() => this.sfx('sparkle'), dur * 0.9);
  },
  // 灯点亮：一声小铃
  lightUp() {
    setTimeoutClock(() => this.sfx('sparkle'), 0.9);
  },
  music: {
    // 有些浏览器只许在手指按下的那一刻开始放声音：先在手势里把音乐「预热」一下，之后再放就不会被拦
    prime(id) {
      if (id === 'none' || musicState || primed) return;
      const tr = (primed = mkTrack(TUNES[id] ? id : 'winter'));
      tr.el.play().then(() => { if (primed === tr) tr.el.pause(); }).catch(() => {});
    },
    // scale：这个场合的基准响度（做卡时轻一点，收信时正常），再乘上听的人自己调的音量
    play(id, scale = 1) {
      if (id === 'none') { this.stop(); return; }
      const key = TUNES[id] ? id : 'winter';
      want = { id: key, scale };
      if (ctx && ctx.state === 'suspended') ctx.resume();
      if (musicState && musicState.id === key) { musicState.scale = scale; level(musicState, scale * vol.music, 0.4); return; }
      this.stop(true);
      const tr = primed && primed.id === key ? primed : mkTrack(key); primed = null; tr.scale = scale;
      try { tr.el.currentTime = 0; } catch (e) { /* 还没加载好 */ }
      musicState = tr; level(tr, 0, 0);
      // 被浏览器拦下来的话 want 还留着，下一次点击或抬手时再放
      tr.el.play().then(() => { if (musicState === tr) level(tr, tr.scale * vol.music, 1.2); }).catch(() => { if (musicState === tr) musicState = null; });
    },
    stop(keepWant) {
      if (!keepWant) want = null;
      const tr = musicState; musicState = null; if (!tr) return;
      level(tr, 0, 0.5); setTimeout(() => tr.el.pause(), 580);
    },
    get playing() { return musicState ? musicState.id : null; },
  },
};
// 触屏上「按下」不算数，要到抬手才允许出声：每次手势都看一眼，该响没响的补上
function onGesture() {
  if (ctx && ctx.state === 'suspended') ctx.resume();
  if (want && !musicState) audio.music.play(want.id, want.scale);
}
if (typeof window !== 'undefined') for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, onGesture, true);
// 跟着动画时钟走的定时（录屏时也对得上）
function setTimeoutClock(fn, sec) {
  const at = clock.now + sec;
  const off = clock.onFrame(() => { if (clock.now >= at) { off(); fn(); } });
}
export { setTimeoutClock };
