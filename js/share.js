// 一张卡的全部内容都写在链接里，不经过服务器，也不存任何人的数据。
const b64u = {
  enc(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  dec(str) { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; },
};
async function pipe(bytes, stream) {
  const w = stream.writable.getWriter(); w.write(bytes); w.close();
  return new Uint8Array(await new Response(stream.readable).arrayBuffer());
}

// 卡片数据 ↔ 紧凑数组
export function pack(st) {
  return {
    t: st.theme, n: st.to, g: st.title, m: st.msg, f: st.from, v: st.v | 0, mf: st.font || '',
    w: st.seal || '', k: st.motif || '', d: st.date || '', mu: st.music ?? '',
    gt: st.gt || undefined, gb: st.gb || undefined, bl: st.bulb || undefined, sf: st.snowfall || undefined, nf: st.nf || undefined, ev: st.ev || undefined, ln: st.ln || undefined, pc: st.pc || undefined, tr: st.tr || undefined, sk: st.sk || undefined, duo: st.duo ? 1 : undefined, dd: (st.dd || []).length ? st.dd.map((s) => [s.c, s.w, ...s.p]) : undefined,
    bx: st.box && st.box.p ? [st.box.p, st.box.r || '', st.box.s ? 1 : 0, ...(st.box.k || [])] : undefined,
    gf: (st.gifts || []).length ? st.gifts.map((g) => (g.k === 'p' ? ['p', g.img || '', g.c || ''] : ['c', g.t || '', g.d || '', g.s || '', g.x ? 1 : 0])) : undefined,
    s: (st.stickers || []).map((s) => [s.i, s.l === 'in' ? 1 : s.l === 'left' ? 2 : 0, s.x, s.y, Math.round(s.s * 100), s.r, s.h, ...(s.t ? [s.t] : [])]),
  };
}
export function unpack(o) {
  return {
    theme: o.t, to: o.n || '', title: o.g || '', msg: o.m || '', from: o.f || '', v: o.v | 0, font: o.mf || '',
    seal: o.w || '', motif: o.k || '', date: o.d || '', music: o.mu ?? '',
    gt: o.gt || '', gb: o.gb || '', bulb: o.bl || '', snowfall: o.sf || '', nf: o.nf || '', ev: o.ev || '', ln: o.ln || '', tr: o.tr || '', sk: /^[lcr]$/.test(o.sk || '') ? o.sk : '', duo: o.duo ? '1' : '', pc: /^#[0-9a-f]{6}$/i.test(o.pc || '') ? o.pc : '', dd: (o.dd || []).slice(0, 80).map((a) => ({ c: a[0] | 0, w: +a[1] || 4, p: a.slice(2, 1200).map((n) => +n || 0) })),
    box: Array.isArray(o.bx) ? { p: String(o.bx[0] || '').slice(0, 12), r: String(o.bx[1] || '').slice(0, 12), s: o.bx[2] ? 1 : 0, k: o.bx.slice(3, 7).map((x) => String(x).replace(/[^a-z0-9_-]/gi, '').slice(0, 24)) } : null,
    gifts: (Array.isArray(o.gf) ? o.gf : []).slice(0, 4).map((a) => (a[0] === 'p' ? { k: 'p', img: /^[A-Za-z0-9+/=]{0,60000}$/.test(a[1] || '') ? a[1] : '', c: String(a[2] || '').slice(0, 20) } : { k: 'c', t: String(a[1] || '').slice(0, 12), d: String(a[2] || '').slice(0, 40), s: String(a[3] || '').slice(0, 8), x: a[4] ? 1 : 0 })),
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
