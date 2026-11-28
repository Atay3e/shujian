// 入口：链接里带着卡片就是收信，否则就是做卡。
import { clock } from './core.js';
import { readHash, decode } from './share.js';
import { startViewer } from './viewer.js';
import { startStudio, loadDraft, STUDIO_DEFAULTS } from './studio.js';
import { audio } from './audio.js';

const root = document.getElementById('app');
const q = new URLSearchParams(location.search);

async function boot() {
  const code = readHash();
  if (code) {
    const st = await decode(code);
    if (st && st.theme) { window.app = startViewer(root, st, { autoplay: q.get('auto') ? +q.get('auto') : 0, preview: q.has('peek'), onReply: (s) => { history.replaceState(null, '', location.pathname); startStudio(root, { ...STUDIO_DEFAULTS, theme: s.theme, to: (s.from || '').trim(), from: (s.to || '').trim() }); } }); return; }
  }
  const draft = q.has('fresh') ? { ...STUDIO_DEFAULTS } : loadDraft();
  if (q.get('t')) draft.theme = q.get('t');
  if (q.get('n')) draft.to = q.get('n');
  if (q.get('tab')) draft._tab = q.get('tab');
  window.app = startStudio(root, draft);
}
window.addEventListener('hashchange', () => location.reload());
window.__clock = clock; window.__audio = audio;
boot();
