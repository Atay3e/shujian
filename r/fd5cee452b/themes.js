// 五种贺卡：纸、配色、字体、信封、火漆，和各自那棵树的生成器。
import { inkTree } from './trees/ink.js';
import { foilTree, foilGradient } from './trees/foil.js';
import { cutTree } from './trees/cut.js';
import { typeTree } from './trees/type.js';
import { snowTree } from './trees/snow.js';
import { brushTree } from './trees/brush.js';
import { toonTree } from './trees/toon.js';
import { pixelTree } from './trees/pixel.js';
import { asciiTree, MONO } from './trees/ascii.js';
import { TAU } from './core.js';

const LAT_SCRIPT = '"Pinyon Script"';
const LAT_SERIF = '"Cormorant Garamond"';
const LAT_DISPLAY = '"Playfair Display"';
const KAI = '"LXGW WenKai", "Kaiti SC", STKaiti, KaiTi, serif';
const SONG = '"Noto Serif SC", "Songti SC", SimSun, serif';

export const MSG_FONTS = {
  kai: { label: '文楷', css: `${LAT_SERIF}, ${KAI}`, size: 1 },
  song: { label: '宋体', css: `${LAT_SERIF}, ${SONG}`, size: 0.94 },
  cang: { label: '手写', css: `${LAT_SCRIPT}, "Long Cang", ${KAI}`, size: 1.18 },
  brush: { label: '毛笔', css: `${LAT_SCRIPT}, "Ma Shan Zheng", ${KAI}`, size: 1.12 },
};

export const THEMES = [
  {
    id: 'ink', name: '素笺', tree: (seed) => inkTree(seed),
    deco: 'assets/deco/ink', bulbs: ['#ffc45e', '#ff7a4d', '#ffe2a6'], glow: 'source-over', flake: ['rgba(255,255,255,.95)', 'rgba(110,120,125,.35)'], wire: 'rgba(31,51,39,.45)',
    paper: { img: 'assets/paper/ink.webp',  base: '#f3ecdd', grain: 6, mottle: 4, relief: 24, fibers: 320, seed: 11 },
    inside: { img: 'assets/paper/inside.webp',  base: '#f6f0e3', grain: 5, mottle: 3, relief: 20, fibers: 240, seed: 12 },
    ink: '#1f3327', sub: '#8b8674', accent: '#b3312a', msgInk: '#2a3a30',
    nameFont: `${LAT_SCRIPT}, ${KAI}`, nameSize: 58, nameLatSize: 76, nameWeight: 400, capFont: `${LAT_SERIF}, ${SONG}`,
    msgFont: 'kai',
    env: { img: 'assets/paper/env-ink.webp',  base: '#e6dcc7', grain: 6, mottle: 4, relief: 26, fibers: 380, seed: 13 }, liner: { kind: 'stripe', a: '#1f4a37', b: '#f3ecdd' },
    seal: 'wine', table: ['#ece7df', '#d9d2c7'],
    decor(g) { // 一圈压印的版痕
      g.strokeStyle = 'rgba(90,70,40,.16)'; g.lineWidth = 1; g.strokeRect(26.5, 26.5, 547, 787);
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.strokeRect(27.5, 27.5, 547, 787);
    },
  },
  {
    id: 'foil', name: '烫金', tree: (seed) => foilTree(seed), foil: true,
    deco: 'assets/deco/foil', bulbs: ['#fff2c4', '#ffd98a', '#fff7e0'], glow: 'lighter', flake: ['rgba(255,244,210,.85)', null], wire: 'rgba(226,194,115,.5)',
    paper: { img: 'assets/paper/foil.webp',  base: '#1c3a2c', grain: 7, mottle: 3, relief: 30, fibers: 200, fiberLight: 'rgba(255,255,255,.06)', fiberDark: 'rgba(0,0,0,.16)', seed: 21 },
    inside: { img: 'assets/paper/inside.webp',  base: '#f4eee2', grain: 5, mottle: 3, relief: 20, fibers: 240, seed: 22 },
    ink: '#e2c273', sub: '#b99d58', accent: '#e2c273', msgInk: '#23382c',
    nameFont: `${LAT_SERIF}, ${SONG}`, nameSize: 50, nameLatSize: 60, nameWeight: 600, nameItalic: true, capFont: `${LAT_SERIF}, ${SONG}`,
    msgFont: 'song',
    env: { img: 'assets/paper/env-foil.webp',  base: '#21402f', dark: true, grain: 5, mottle: 3, relief: 22, fibers: 300, seed: 23 }, liner: { kind: 'dots', a: '#1c3a2c', b: '#d6b25e' },
    seal: 'gold', table: ['#e9e6de', '#d5d0c4'],
    decor(g, env = {}) {
      for (const dark of [1, 0]) {
      g.save(); if (dark) { g.translate(0.8, 1); g.globalAlpha = 0.5; }
      g.strokeStyle = dark ? '#06140d' : foilGradient(g, env.tx, env.ty); g.fillStyle = g.strokeStyle;
      g.lineWidth = 1.6; g.strokeRect(24, 24, 552, 792); g.lineWidth = 0.7; g.strokeRect(31, 31, 538, 778);
      for (const [x, y] of [[24, 24], [576, 24], [24, 816], [576, 816]]) {
        g.save(); g.translate(x, y); g.beginPath();
        for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8, rr = i % 2 ? 2.2 : 8; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        g.closePath(); g.fill(); g.restore();
      }
      g.restore(); }
    },
  },
  {
    id: 'cut', name: '层叠', tree: (seed) => cutTree(seed),
    deco: 'assets/deco/cut', bulbs: ['#ffe9a8', '#fff6dc', '#ffd27a'], glow: 'lighter', flake: ['rgba(255,255,255,.92)', null], wire: 'rgba(255,250,240,.5)',
    paper: { img: 'assets/paper/cut.webp',  base: '#a4262b', grain: 7, mottle: 4, relief: 28, fibers: 220, fiberLight: 'rgba(255,255,255,.08)', fiberDark: 'rgba(40,0,0,.14)', seed: 31 },
    inside: { img: 'assets/paper/inside.webp',  base: '#f7f1e6', grain: 5, mottle: 3, relief: 20, fibers: 240, seed: 32 },
    ink: '#fbf6ec', sub: '#f0cfc4', accent: '#f1d58a', msgInk: '#5a1c1e',
    nameFont: `${LAT_DISPLAY}, ${SONG}`, nameSize: 48, nameLatSize: 56, nameWeight: 700, nameItalic: true, capFont: `${LAT_SERIF}, ${SONG}`,
    msgFont: 'kai',
    env: { img: 'assets/paper/env-cut.webp',  base: '#f3ece0', grain: 5, mottle: 3, relief: 22, fibers: 300, seed: 33 }, liner: { kind: 'plaid', a: '#a4262b', b: '#f3ece0' },
    seal: 'pine', table: ['#ebe6dd', '#d8d1c5'],
    decor(g) { g.strokeStyle = 'rgba(251,246,236,.5)'; g.lineWidth = 1; g.strokeRect(25.5, 25.5, 549, 789); },
  },
  {
    id: 'type', name: '活字', tree: (seed, name) => typeTree(seed, name), usesName: true,
    deco: 'assets/deco/type', bulbs: ['#e2483a', '#2a7a58', '#f0b84a'], glow: 'source-over', flake: ['rgba(194,56,42,.5)', null], wire: 'rgba(29,90,64,.45)',
    paper: { img: 'assets/paper/type.webp',  base: '#f2eee6', grain: 5, mottle: 3, relief: 18, fibers: 180, seed: 41 },
    inside: { img: 'assets/paper/inside.webp',  base: '#f4f0e8', grain: 5, mottle: 3, relief: 18, fibers: 180, seed: 42 },
    ink: '#1d5a40', sub: '#c2382a', accent: '#c2382a', msgInk: '#1d3a2e',
    nameFont: `${LAT_DISPLAY}, ${SONG}`, nameSize: 44, nameLatSize: 52, nameWeight: 900, capFont: `${LAT_SERIF}, ${SONG}`,
    msgFont: 'song',
    env: { img: 'assets/paper/env-type.webp',  base: '#d9d3c6', grain: 6, mottle: 3, relief: 24, fibers: 320, seed: 43 }, liner: { kind: 'type', a: '#c2382a', b: '#f2eee6' },
    seal: 'wine', table: ['#eceae5', '#d8d5cd'],
    decor(g) { // 印刷的裁切线和套准标
      g.strokeStyle = 'rgba(29,90,64,.55)'; g.lineWidth = 0.8;
      for (const [x, y, dx, dy] of [[30, 30, 1, 1], [570, 30, -1, 1], [30, 810, 1, -1], [570, 810, -1, -1]]) {
        g.beginPath(); g.moveTo(x, y + dy * 16); g.lineTo(x, y); g.lineTo(x + dx * 16, y); g.stroke();
      }
      g.beginPath(); g.arc(300, 36, 5, 0, TAU); g.moveTo(291, 36); g.lineTo(309, 36); g.moveTo(300, 27); g.lineTo(300, 45); g.stroke();
      g.fillStyle = '#1d5a40'; g.fillRect(538, 800, 8, 8); g.fillStyle = '#c2382a'; g.fillRect(548, 800, 8, 8); g.globalAlpha = 0.5; g.fillRect(558, 800, 8, 8); g.globalAlpha = 1;
    },
  },
  {
    id: 'snow', name: '初雪', tree: (seed) => snowTree(seed),
    deco: 'assets/deco/snow', bulbs: ['#fff3d0', '#ffd98a', '#ff8f6b'], glow: 'lighter', flake: ['rgba(255,255,255,.95)', null], wire: 'rgba(253,250,241,.6)',
    paper: { img: 'assets/paper/snow.webp',  base: '#b89a74', grain: 12, mottle: 5, relief: 34, fibers: 520, fiberLight: 'rgba(255,240,210,.2)', fiberDark: 'rgba(70,45,20,.2)', specks: 160, speckColor: 'rgba(70,45,20,.5)', seed: 51 },
    inside: { img: 'assets/paper/inside.webp',  base: '#f3ede0', grain: 5, mottle: 3, relief: 20, fibers: 260, seed: 52 },
    ink: '#fdfaf1', sub: '#fdfaf1', accent: '#b9322b', msgInk: '#4a3a28',
    nameFont: `${LAT_SCRIPT}, "Long Cang", ${KAI}`, nameSize: 62, nameLatSize: 74, nameWeight: 400, capFont: `${LAT_SERIF}, ${SONG}`,
    msgFont: 'cang',
    env: { img: 'assets/paper/env-snow.webp',  base: '#b99b76', dark: true, grain: 5, mottle: 3, relief: 22, fibers: 300, seed: 53 }, liner: { kind: 'stars', a: '#b89a74', b: '#fdfaf1' },
    seal: 'wine', table: ['#ebe7df', '#d7d1c6'],
    decor(g) { // 一圈白线缝的针脚
      g.strokeStyle = 'rgba(253,250,241,.85)'; g.lineWidth = 1.5; g.setLineDash([9, 7]); g.lineCap = 'round';
      g.strokeRect(24, 24, 552, 792); g.setLineDash([]);
    },
  },
];
// 两款新卡：把已有的树换一种纸和墨
{
  const by = (id) => THEMES.find((t) => t.id === id);
  THEMES.push({ ...by('ink'), id: 'pine', name: '松夜', tree: (seed) => inkTree(seed, { ink: '#f4ecd8' }),
    paper: by('foil').paper, ink: '#f4ecd8', sub: '#cdbf9c', accent: '#e2c273', nameFont: by('snow').nameFont, nameSize: 62, nameLatSize: 74,
    deco: 'assets/deco/snow', bulbs: ['#fff2c4', '#ffd98a', '#ff9d7a'], glow: 'lighter', flake: ['rgba(255,255,255,.9)', null], wire: 'rgba(244,236,216,.5)',
    env: by('ink').env, liner: { kind: 'stars', a: '#1c3a2c', b: '#e2c273' }, seal: 'gold', decor: by('snow').decor });
  THEMES.push({ ...by('snow'), id: 'berry', name: '绯雪', paper: by('cut').paper, ink: '#fffaf0', sub: '#f6d9d0', accent: '#f1d58a',
    deco: 'assets/deco/cut', bulbs: by('cut').bulbs, flake: by('cut').flake, wire: by('cut').wire, env: by('cut').env, liner: { kind: 'dots', a: '#a4262b', b: '#fffaf0' }, seal: 'pearl', decor: by('cut').decor });
}
// 四款新画风：手绘（笔刷）、卡通、像素、字符。树和上下两条装饰都是代码现画的
{
  const by = (id) => THEMES.find((t) => t.id === id);
  THEMES.push({ ...by('snow'), id: 'brush', name: '手绘', tree: (seed) => brushTree(seed),
    deco: 'assets/deco/brush', bulbs: ['#fff6c8', '#ffe58a', '#ffffff'], glow: 'lighter', flake: ['rgba(255,255,255,.9)', null], wire: 'rgba(255,240,170,0)',
    paper: { img: 'assets/paper/brush.webp', base: '#161b18', grain: 5, mottle: 4, relief: 18, fibers: 120, seed: 61 },
    ink: '#f6f1e4', sub: '#bfc4b4', accent: '#f3e37a', msgFont: 'cang', env: by('foil').env, liner: { kind: 'stars', a: '#161b18', b: '#f3e37a' }, seal: 'gold', decor() {} });
  THEMES.push({ ...by('type'), id: 'toon', name: '卡通', tree: (seed) => toonTree(seed),
    deco: 'assets/deco/toon', bulbs: ['#e2483a', '#f3bf45', '#fff6e0'], glow: 'source-over', flake: ['rgba(255,255,255,.95)', 'rgba(59,42,32,.25)'], wire: 'rgba(59,42,32,.55)',
    paper: { img: 'assets/paper/toon.webp', base: '#f6e6bf', grain: 5, mottle: 3, relief: 16, fibers: 160, seed: 62 },
    ink: '#3b2a20', sub: '#8a7460', accent: '#d8453a', msgInk: '#3b2a20', nameFont: `${LAT_DISPLAY}, "Ma Shan Zheng", ${KAI}`, nameSize: 64, nameLatSize: 62, nameWeight: 900, nameItalic: false, msgFont: 'brush',
    liner: { kind: 'dots', a: '#d8453a', b: '#fff6e0' }, seal: 'wine',
    decor(g) { g.strokeStyle = '#3b2a20'; g.lineWidth = 4; g.lineJoin = 'round'; g.setLineDash([16, 12]); g.lineCap = 'round'; g.beginPath(); g.roundRect(22, 22, 556, 796, 18); g.stroke(); g.setLineDash([]); } });
  THEMES.push({ ...by('snow'), id: 'pixel', name: '像素', tree: (seed) => pixelTree(seed),
    deco: 'assets/deco/pixel', bulbs: ['#ffd84a', '#ff6b5a', '#7fe09a'], glow: 'lighter', flake: ['rgba(251,247,236,.95)', null], wire: 'rgba(0,0,0,0)',
    paper: { img: 'assets/paper/pixel.webp', base: '#2b2521', grain: 4, mottle: 3, relief: 12, fibers: 80, seed: 63 },
    ink: '#f4ecd8', sub: '#b9ae98', accent: '#f6c945', nameFont: `${MONO}, ${SONG}`, capFont: `${MONO}, ${SONG}`, nameSize: 50, nameLatSize: 48, nameWeight: 700, nameItalic: false, msgFont: 'song',
    env: by('ink').env, liner: { kind: 'plaid', a: '#d8453a', b: '#fbf7ec' }, seal: 'wine',
    decor(g) { g.fillStyle = 'rgba(251,247,236,.16)'; for (let x = 24; x <= 564; x += 24) { g.fillRect(x, 798, 12, 12); } } });
  THEMES.push({ ...by('snow'), id: 'ascii', name: '字符', tree: (seed, name) => asciiTree(seed, name),
    deco: 'assets/deco/ascii', bulbs: ['#ffffff', '#ffe9b0', '#d8d8d8'], glow: 'lighter', flake: ['rgba(230,230,230,.8)', null], wire: 'rgba(0,0,0,0)',
    paper: { img: 'assets/paper/ascii.webp', base: '#161616', grain: 4, mottle: 2, relief: 10, fibers: 60, seed: 64 },
    ink: '#ededed', sub: '#8c8c8c', accent: '#ffffff', nameFont: `${MONO}, ${SONG}`, capFont: `${MONO}, ${SONG}`, nameSize: 48, nameLatSize: 46, nameWeight: 700, nameItalic: false, msgFont: 'song',
    env: by('type').env, liner: { kind: 'type', a: '#161616', b: '#e9e9e9' }, seal: 'pearl',
    decor(g) { g.font = `600 18px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,255,255,.2)'; for (const [x, y] of [[18, 18], [582, 18], [18, 822], [582, 822]]) g.fillText('+', x, y); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; } });
}
// 树可以脱开模板单独选；墨色跟着纸的深浅走
export const TREES = {
  ink: { label: '松枝', make: (s, n, dark, ink) => inkTree(s, dark ? { ink: '#f4ecd8' } : { ink }) },
  foil: { label: '金线', make: (s) => foilTree(s) },
  cut: { label: '纸雕', make: (s) => cutTree(s) },
  type: { label: '名字', make: (s, n, dark) => typeTree(s, n, { dark }) },
  snow: { label: '雪花', make: (s, n, dark) => snowTree(s, { dark }) },
  brush: { label: '手绘', make: (s, n, dark, ink, ge) => brushTree(s, { lean: ge && ge.lean }) },
  toon: { label: '卡通', make: (s, n, dark, ink, ge) => toonTree(s, { lean: ge && ge.lean }) },
  pixel: { label: '像素', make: (s, n, dark, ink, ge) => pixelTree(s, { lean: ge && ge.lean }) },
  ascii: { label: '字符', make: (s, n, dark, ink, ge) => asciiTree(s, n, { dark, lean: ge && ge.lean }) },
};
export const BULBS = { warm: { label: '暖白', c: ['#fff0c8', '#ffe0a0', '#fff7e2'] }, multi: { label: '彩色', c: ['#ff6b5a', '#4fc38a', '#ffd15c'] }, gold: { label: '金红', c: ['#f6c95e', '#e2483a', '#ffe9a8'] }, none: { label: '不要', c: null } };
export const DECOS = [['ink', '水彩'], ['foil', '烫金'], ['cut', '纸雕'], ['type', '套印'], ['snow', '白描'], ['brush', '手绘'], ['toon', '卡通'], ['pixel', '像素'], ['ascii', '字符'], ['none', '不要']];
export const themeById = (id) => THEMES.find((t) => t.id === id) || THEMES[0];
