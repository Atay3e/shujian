// 一张卡的全部内容都写在链接里，不经过服务器，也不存任何人的数据。
const b64u = {
  enc(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  dec(str) { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; },
};
async function pipe(bytes, stream) {
  const w = stream.writable.getWriter(); w.write(bytes); w.close();
  return new Uint8Array(await new Response(stream.readable).arrayBuffer());
}

const HEX = /^#[0-9a-f]{6}$/i, ID = (v) => String(v || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 24);
// 卡片数据 ↔ 紧凑数组
export function pack(st) {
  return {
    t: st.theme, n: st.to, g: st.title, m: st.msg, f: st.from, v: st.v | 0, mf: st.font || '',
    w: st.seal || '', k: st.motif || '', d: st.date || '', mu: st.music ?? '',
    gt: st.gt || undefined, gb: st.gb || undefined, bl: st.bulb || undefined, sf: st.snowfall || undefined, nf: st.nf || undefined, ev: st.ev || undefined, ln: st.ln || undefined, pc: st.pc || undefined, tr: st.tr || undefined, sk: st.sk || undefined, duo: st.duo ? 1 : undefined, dd: (st.dd || []).length ? st.dd.map((s) => [s.c, s.w, ...s.p]) : undefined,
    bx: st.box ? [st.box.c || '', st.box.p || '', st.box.r || '', st.box.f || '', st.box.s ? 1 : 0, st.box.t ? 1 : 0, (st.box.k || []).map((d) => [d[0], d[1] | 0, d[2] | 0, d[3] | 0])] : undefined,
    it: (st.items || []).length ? st.items.map((i) => { const h = [i.k, Math.round(i.x), Math.round(i.y), Math.round(i.r || 0)]; return i.k === 'p' ? [...h, i.img || '', i.c || ''] : i.k === 'c' ? [...h, i.t || '', i.d || '', i.s || '', i.sc ? 1 : 0] : i.k === 'e' ? h : [...h, i.id || '']; }) : undefined,
    s: (st.stickers || []).map((s) => [s.i, s.l === 'in' ? 1 : s.l === 'left' ? 2 : 0, s.x, s.y, Math.round(s.s * 100), s.r, s.h, ...(s.t ? [s.t] : [])]),
  };
}
export function unpack(o) {
  return {
    theme: o.t, to: o.n || '', title: o.g || '', msg: o.m || '', from: o.f || '', v: o.v | 0, font: o.mf || '',
    seal: o.w || '', motif: o.k || '', date: o.d || '', music: o.mu ?? '',
    gt: o.gt || '', gb: o.gb || '', bulb: o.bl || '', snowfall: o.sf || '', nf: o.nf || '', ev: o.ev || '', ln: o.ln || '', tr: o.tr || '', sk: /^[lcr]$/.test(o.sk || '') ? o.sk : '', duo: o.duo ? '1' : '', pc: /^#[0-9a-f]{6}$/i.test(o.pc || '') ? o.pc : '', dd: (o.dd || []).slice(0, 80).map((a) => ({ c: a[0] | 0, w: +a[1] || 4, p: a.slice(2, 1200).map((n) => +n || 0) })),
    box: Array.isArray(o.bx) ? { c: HEX.test(o.bx[0] || '') ? o.bx[0] : '', p: ID(o.bx[1]), r: HEX.test(o.bx[2] || '') ? o.bx[2] : '', f: ID(o.bx[3]), s: o.bx[4] ? 1 : 0, t: o.bx[5] ? 1 : 0, k: (Array.isArray(o.bx[6]) ? o.bx[6] : []).slice(0, 6).map((d) => [ID(d[0]), +d[1] || 0, +d[2] || 0, +d[3] || 0]) } : null,
    items: (Array.isArray(o.it) ? o.it : []).slice(0, 16).filter((a) => 'epcos'.includes(a[0])).map((a) => { const h = { k: a[0], x: +a[1] || 0, y: +a[2] || 0, r: +a[3] || 0 }; return a[0] === 'p' ? { ...h, img: /^[A-Za-z0-9+/=]{0,60000}$/.test(a[4] || '') ? a[4] : '', c: String(a[5] || '').slice(0, 20) } : a[0] === 'c' ? { ...h, t: String(a[4] || '').slice(0, 12), d: String(a[5] || '').slice(0, 30), s: ID(a[6]), sc: a[7] ? 1 : 0 } : a[0] === 'e' ? h : { ...h, id: ID(a[4]) }; }),
    stickers: (o.s || []).slice(0, 40).map((a) => ({ i: String(a[0]), l: a[1] === 2 ? 'left' : a[1] ? 'in' : 'cover', x: +a[2] || 0, y: +a[3] || 0, s: (+a[4] || 100) / 100, r: +a[5] || 0, h: a[6] == null ? -1 : +a[6], t: a[7] ? String(a[7]).slice(0, 40) : '' })),
  };
}

export async function encode(state) {
  const bytes = new TextEncoder().encode(JSON.stringify(pack(state)));
  const plain = 'j' + b64u.enc(bytes);
  if (plain.length > 1400 && typeof CompressionStream !== 'undefined') {
    try { const z = 'z' + b64u.enc(await pipe(bytes, new CompressionStream('deflate-raw'))); if (z.length < plain.length) return z; } catch (e) { /* 压不了就用原样 */ }
  }
  return plain;
}
export async function decode(code) {
  try {
    let bytes = b64u.dec(code.slice(1));
    if (code[0] === 'z') { if (typeof DecompressionStream === 'undefined') return null; bytes = await pipe(bytes, new DecompressionStream('deflate-raw')); }
    return unpack(JSON.parse(new TextDecoder().decode(bytes)));
  } catch (e) { return null; }
}
export async function makeLink(state) {
  const u = new URL(location.href); u.hash = 'c=' + (await encode(state)); u.search = '';
  return u.toString();
}
export function readHash() { const m = /[#&]c=([A-Za-z0-9_-]+)/.exec(location.hash); return m ? m[1] : null; }

// 日期：'20261225' ↔ Date（当地时间零点）
export function parseDate(s) { if (!/^\d{8}$/.test(s || '')) return null; return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)); }
export function fmtDate(d) { return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; }
