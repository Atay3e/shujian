// 声音全部是代码合成的：纸、火漆、写字、树长出来的叮咚声，和一只八音盒。
// 八音盒的四首曲子都是公有领域的老歌（最晚的一首 1857 年），音符是自己按谱写的。
import { clock } from './core.js';

let ctx = null, master = null, wet = null, noiseBuf = null;
let muted = false;
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
const N = { C4: 60, D4: 62, E4: 64, F4: 65, 'F#4': 66, G4: 67, A4: 69, Bb4: 70, B4: 71, C5: 72, D5: 74, E5: 76, F5: 77, G5: 79 };

// [音名, 拍数]，R 是休止
const T = (s) => s.trim().split(/\s+/).map((x) => { const [n, b] = x.split(':'); return [n === 'R' ? null : N[n], +b]; });
export const TUNES = {
  tree: { label: '圣诞树', bpm: 108, notes: T('C4:1 F4:.75 F4:.25 F4:1.5 G4:.5 A4:.75 A4:.25 A4:1.5 A4:.5 G4:.5 A4:.5 Bb4:1 E4:1 G4:1 F4:1 R:.5 C5:.5 C5:.5 A4:.5 D5:1.5 C5:.5 C5:.5 Bb4:.5 Bb4:1.5 Bb4:.5 Bb4:.5 G4:.5 C5:1.5 Bb4:.5 Bb4:.5 A4:.5 A4:1 C4:1 F4:.75 F4:.25 F4:1.5 G4:.5 A4:.75 A4:.25 A4:1.5 A4:.5 G4:.5 A4:.5 Bb4:1 E4:1 G4:1 F4:2 R:2') },
  night: { label: '平安夜', bpm: 96, notes: T('G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 F5:1.5 D5:.5 B4:1 C5:3 E5:3 C5:1.5 G4:.5 E4:1 G4:1.5 F4:.5 D4:1 C4:3 R:3') },
  wish: { label: '祝你圣诞快乐', bpm: 132, notes: T('D4:1 G4:1 G4:.5 A4:.5 G4:.5 F#4:.5 E4:1 E4:1 E4:1 A4:1 A4:.5 B4:.5 A4:.5 G4:.5 F#4:1 D4:1 D4:1 B4:1 B4:.5 C5:.5 B4:.5 A4:.5 G4:1 E4:1 D4:.5 D4:.5 E4:1 A4:1 F#4:1 G4:2 R:2') },
  bells: { label: '铃儿响叮当', bpm: 152, notes: T('E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5 E4:1 D4:1 D4:1 E4:1 D4:2 G4:2 E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5 G4:1 G4:1 F4:1 D4:1 C4:4 R:2') },
};

function init() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(ctx.destination);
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
  write: (t, o = {}) => { const d = o.dur || 0.8; const n = Math.max(2, Math.round(d / 0.13)); for (let i = 0; i < n; i++) noise(t + (i * d) / n, (d / n) * 0.9, { f0: 2600 + Math.random() * 1200, f1: 1800, q: 1.4, gain: 0.035 + Math.random() * 0.02, attack: 0.02 }); },
  sizzle: (t, o = {}) => noise(t, o.dur || 0.9, { type: 'highpass', f0: 3800, gain: 0.035, attack: 0.15 }),
  chime: (t, o = {}) => bell(t, midi(o.m || 84), o.gain || 0.14, o.decay || 1.5),
  sparkle: (t) => { [91, 96, 100, 103].forEach((m, i) => bell(t + i * 0.07, midi(m), 0.09, 1.9)); },
};

let musicTimer = null, musicState = null;
export const audio = {
  log: [], logging: false,
  get ready() { return !!ctx; },
  get muted() { return muted; },
  unlock() { if (!init()) return false; if (ctx.state === 'suspended') ctx.resume(); return true; },
  setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.05); },
  sfx(name, o) {
    if (this.logging) this.log.push({ t: clock.now, name, o });
    if (!ctx || ctx.state !== 'running' || !SFX[name]) return;
    try { SFX[name](ctx.currentTime + 0.005, o); } catch (e) { /* 声音出错不影响画面 */ }
  },
  // 树长出来时一串往上走的叮咚
  growth(dur) {
    const scale = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96];
    const n = scale.length;
    for (let i = 0; i < n; i++) { const at = dur * 0.86 * Math.pow(i / (n - 1), 0.85); setTimeoutClock(() => this.sfx('chime', { m: scale[i], gain: 0.07 + 0.05 * (i / n), decay: 1.2 }), at); }
    setTimeoutClock(() => this.sfx('sparkle'), dur * 0.9);
  },
  // 灯从下往上点亮：一串越来越亮的小铃
  lightUp() {
    [79, 84, 88, 91, 96, 100, 103].forEach((m, i) => setTimeoutClock(() => this.sfx('chime', { m, gain: 0.05 + i * 0.012, decay: 1.6 }), i * 0.15));
    setTimeoutClock(() => this.sfx('sparkle'), 1.15);
  },
  music: {
    play(id) {
      this.stop(); const tune = TUNES[id]; if (!tune || !ctx) return;
      musicState = { id, tune, i: 0, next: ctx.currentTime + 0.25 };
      const beat = 60 / tune.bpm;
      const pump = () => {
        if (!musicState) return;
        while (musicState.next < ctx.currentTime + 0.35) {
          const [m, b] = tune.notes[musicState.i];
          if (m != null) { bell(musicState.next, midi(m + 12), 0.15, Math.min(2.2, 0.9 + b * beat * 1.1)); if (b >= 1.5) bell(musicState.next, midi(m), 0.045, 1.6); }
          musicState.next += b * beat; musicState.i = (musicState.i + 1) % tune.notes.length;
        }
      };
      pump(); musicTimer = setInterval(pump, 100);
    },
    stop() { if (musicTimer) clearInterval(musicTimer); musicTimer = null; musicState = null; },
    get playing() { return musicState ? musicState.id : null; },
  },
};
// 跟着动画时钟走的定时（录屏时也对得上）
function setTimeoutClock(fn, sec) {
  const at = clock.now + sec;
  const off = clock.onFrame(() => { if (clock.now >= at) { off(); fn(); } });
}
export { setTimeoutClock };
