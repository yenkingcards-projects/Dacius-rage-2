// Holiday pictures: 96px icons, the suits champions wear, lair bosses, the merchant and his cart, the portal, snow.
// Drawing only. art.js asks HOL for the looks, so it never has to know about events.
import { hp, hc, hl, HI_DRAW, HOL, iconCanvas, star } from './art.js';
import { EV } from './events.js';
import { vendor } from './eventart.js';

const ink = '#1b0d06', INK = '#20140c';
const ov = (g, x, y, rx, ry, c, w = 5, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, 7); if (c) { g.fillStyle = c; g.fill(); } if (w) { g.lineWidth = w; g.strokeStyle = ink; g.stroke(); } };
const R = (g, x, y, w, h, c, lw = 5, r = 6) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); if (c) { g.fillStyle = c; g.fill(); } if (lw) { g.lineWidth = lw; g.strokeStyle = ink; g.stroke(); } };
const ln = (g, pts, c, w = 4) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.lineCap = g.lineJoin = 'round'; g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
const path = (g, d, c, w = 5) => { const p = new Path2D(d); if (c) { g.fillStyle = c; g.fill(p); } if (w) { g.lineWidth = w; g.lineJoin = 'round'; g.strokeStyle = ink; g.stroke(p); } return p; };
const shine = (g, x, y, rx = 6, ry = 4, rot = -.5) => ov(g, x, y, rx, ry, 'rgba(255,255,255,.7)', 0, rot);
const RED = '#e03c32', GRN = '#2c9a4a', GLD = '#ffd04a', SNOW = '#f4f8ff';
// A hook-shaped cane with stripes, drawn along any curve.
const cane = (g, d, w) => { const p = new Path2D(d); g.lineCap = 'round'; g.lineWidth = w + 9; g.strokeStyle = ink; g.stroke(p); g.lineWidth = w; g.strokeStyle = '#fff'; g.stroke(p); g.lineCap = 'butt'; g.setLineDash([w * .8, w * .8]); g.strokeStyle = RED; g.stroke(p); g.setLineDash([]); };
const list = (g, col, mark) => { R(g, 20, 14, 56, 70, '#fff4d8'); R(g, 14, 8, 68, 13, '#d8b888', 5, 6); R(g, 14, 78, 68, 12, '#d8b888', 5, 6); for (const y of [34, 48, 62]) { ln(g, [[46, y], [66, y]], '#8a6a4a', 4); mark(g, 33, y, col); } };
const note = (g, x, y, c) => { hl(g, [[x + 8, y], [x + 8, y - 34]], c, 4); ov(g, x, y, 11, 8, c, 5, -.3); };
const bow = (g, x, y, c, s = 1) => { for (const d of [-1, 1]) { g.save(); g.translate(x, y); g.scale(d * s, s); path(g, 'M0 0C8 -16 24 -16 22 -4C21 4 8 4 0 0Z', c, 5); g.restore(); } hc(g, x, y, 5 * s, c, 4); };
const hat = (g, c, brim, pom) => { path(g, 'M16 66C18 34 44 12 66 20C82 26 90 44 86 58C78 46 72 44 68 48C72 54 76 60 78 66Z', c); R(g, 10, 62, 74, 19, brim, 5, 9); hc(g, 84, 60, 10, pom, 5); shine(g, 40, 38, 8, 5); };

Object.assign(HI_DRAW, {
  xtree: g => { R(g, 41, 76, 14, 15, '#8a5a32', 5, 2); for (const [y, w] of [[78, 36], [56, 29], [36, 21]]) hp(g, [[48 - w, y], [48, y - 34], [48 + w, y]], GRN); ln(g, [[24, 70], [44, 76], [66, 68]], GLD, 4); ln(g, [[32, 48], [48, 53], [62, 46]], GLD, 4); for (const [x, y, c] of [[34, 68, RED], [58, 64, '#5ab4ff'], [42, 44, '#5ab4ff'], [55, 38, RED], [48, 24, GLD]]) hc(g, x, y, 4.5, c, 2.5); hp(g, starPts(48, 9, 11), GLD, 4); },
  cheer: g => { hp(g, starPts(48, 50, 40), RED, 6); hp(g, starPts(48, 50, 27), GLD, 0); hc(g, 39, 47, 4, ink, 0); hc(g, 57, 47, 4, ink, 0); g.beginPath(); g.arc(48, 52, 10, .3, 2.84); g.lineWidth = 5; g.lineCap = 'round'; g.strokeStyle = ink; g.stroke(); shine(g, 30, 40, 5, 3); },
  candy: g => cane(g, 'M56 84L46 36C42 12 72 6 76 30', 15),
  gift: g => { R(g, 18, 42, 60, 46, RED); R(g, 12, 30, 72, 18, '#f0564a'); R(g, 41, 30, 14, 58, GLD, 4, 0); bow(g, 48, 27, GLD); shine(g, 26, 58, 4, 7, 0); },
  stocking: g => { path(g, 'M30 26L64 26L64 52C82 58 90 70 84 82C78 92 52 90 40 80C30 72 30 60 30 26Z', RED); R(g, 24, 10, 46, 20, SNOW, 5, 8); path(g, 'M70 60C86 66 90 76 84 83C80 88 74 88 70 88C64 78 66 68 70 60Z', GRN, 4); shine(g, 40, 46, 4, 8, 0); },
  cocoa: g => { g.beginPath(); g.arc(70, 58, 14, -1.4, 1.4); g.lineWidth = 15; g.strokeStyle = ink; g.stroke(); g.lineWidth = 6; g.strokeStyle = RED; g.stroke(); R(g, 16, 36, 54, 52, RED); ov(g, 43, 38, 24, 9, '#6a3a1e', 4); for (const [x, y] of [[34, 34], [47, 32], [55, 39]]) R(g, x - 7, y - 7, 14, 12, '#fff', 4, 4); hp(g, [[43, 52], [49, 64], [61, 66], [52, 74], [54, 84], [43, 78], [32, 84], [34, 74], [25, 66], [37, 64]], SNOW, 0); ln(g, [[36, 20], [32, 12], [37, 5]], '#fff', 4); ln(g, [[52, 18], [56, 10], [51, 4]], '#fff', 4); },
  nice: g => list(g, GRN, (g, x, y, c) => ln(g, [[x - 6, y], [x - 1, y + 5], [x + 7, y - 6]], c, 5)),
  naughty: g => list(g, RED, (g, x, y, c) => { ln(g, [[x - 5, y - 5], [x + 5, y + 5]], c, 5); ln(g, [[x + 5, y - 5], [x - 5, y + 5]], c, 5); }),
  coal: g => { path(g, 'M48 6C56 20 74 24 72 44C84 40 80 28 80 28C92 44 88 60 78 64L18 64C8 52 14 36 26 30C26 40 32 42 34 42C32 24 44 20 48 6Z', '#ff8a3a'); path(g, 'M48 28C54 38 62 42 60 56L36 56C32 44 44 40 48 28Z', '#ffe27a', 0); hp(g, [[12, 76], [22, 56], [42, 50], [62, 52], [82, 62], [86, 80], [70, 90], [26, 90]], '#34343e'); hp(g, [[24, 72], [32, 60], [46, 58], [40, 72]], '#5a5a68', 0); hp(g, [[56, 74], [62, 62], [74, 68], [70, 78]], '#4a4a58', 0); },
  eggnog: g => { path(g, 'M26 22L70 22L66 84C64 90 32 90 30 84Z', '#dff0f8'); path(g, 'M28 38L68 38L65 82C63 86 33 86 31 82Z', '#fff0b0', 0); ov(g, 48, 36, 21, 8, '#fff8dc', 0); ov(g, 40, 32, 12, 9, '#fff', 4); ov(g, 56, 32, 11, 8, '#fff', 4); hl(g, [[62, 34], [74, 6]], '#a0582a', 6); for (const [x, y] of [[40, 30], [46, 35], [55, 30]]) hc(g, x, y, 2, '#a0582a', 0); shine(g, 37, 60, 3, 10, 0); },
  bell: g => { path(g, 'M48 14C66 14 70 34 72 54C74 64 82 66 82 74L14 74C14 66 22 64 24 54C26 34 30 14 48 14Z', '#f2c03a'); hc(g, 48, 80, 9, '#c88a20'); R(g, 12, 66, 72, 11, '#ffe27a', 5, 5); bow(g, 48, 15, RED, .8); shine(g, 36, 40, 4, 10, .2); },
  mistletoe: g => { hl(g, [[48, 8], [48, 40]], '#6a8a3a', 4); for (const [x, y, r] of [[30, 48, .6], [66, 48, -.6], [48, 62, 1.57]]) { ov(g, x, y, 11, 24, '#4aa84a', 5, r); } for (const [x, y] of [[40, 38], [56, 38], [48, 49]]) { hc(g, x, y, 8, '#fff8f0', 4); } bow(g, 48, 18, RED, .85); },
  lights: g => { g.beginPath(); g.moveTo(6, 26); g.bezierCurveTo(24, 58, 40, 8, 58, 34); g.bezierCurveTo(68, 50, 80, 40, 92, 20); g.lineWidth = 6; g.strokeStyle = '#1f5a34'; g.stroke(); for (const [x, y, c, r] of [[20, 40, RED, .2], [42, 28, GLD, -.1], [62, 42, '#5ab4ff', .1], [82, 36, '#6ad86a', -.3]]) { g.save(); g.translate(x, y); g.rotate(r); g.globalAlpha = .35; hc(g, 0, 26, 18, c, 0); g.globalAlpha = 1; path(g, 'M-8 8C-14 20 -8 36 0 42C8 36 14 20 8 8Z', c, 4); R(g, -7, 0, 14, 11, '#2a7a44', 4, 2); shine(g, -4, 20, 2.5, 5, 0); g.restore(); } },
  carol: g => { note(g, 24, 72, RED); note(g, 60, 62, GRN); hl(g, [[32, 38], [68, 28]], GLD, 8); shine(g, 21, 69, 3, 2); },
  icicle: g => { hp(g, [[10, 12], [86, 12], [80, 30], [72, 58], [64, 30], [56, 34], [47, 90], [36, 34], [30, 30], [23, 62], [15, 30]], '#9adfff'); hp(g, [[20, 18], [76, 18], [70, 24], [26, 24]], '#fff', 0); ln(g, [[44, 34], [47, 66]], '#e8f8ff', 5); ln(g, [[22, 32], [23, 46]], '#e8f8ff', 4); },
  nose: g => { const r = g.createRadialGradient(48, 50, 10, 48, 50, 46); r.addColorStop(0, 'rgba(255,90,70,.9)'); r.addColorStop(1, 'rgba(255,90,70,0)'); g.fillStyle = r; g.fillRect(0, 0, 96, 96); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ln(g, [[48 + Math.cos(a) * 34, 50 + Math.sin(a) * 34], [48 + Math.cos(a) * 42, 50 + Math.sin(a) * 42]], '#ffb0a0', 5); } hc(g, 48, 50, 25, '#f03a2a', 6); shine(g, 39, 41, 8, 5); },
  fruitcake: g => { R(g, 12, 38, 72, 44, '#8a5226', 5, 10); path(g, 'M12 44C12 28 84 28 84 44C84 54 76 50 74 58C70 64 64 52 58 54C52 56 52 68 46 64C40 60 42 52 34 54C28 56 28 62 22 58C16 54 12 54 12 44Z', '#fff8f0'); for (const [x, y, c] of [[26, 70, RED], [42, 76, GLD], [58, 70, '#4ab04a'], [72, 74, RED]]) hc(g, x, y, 4.5, c, 0); hc(g, 48, 28, 9, RED, 5); ov(g, 34, 29, 10, 5, GRN, 4, .4); ov(g, 62, 29, 10, 5, GRN, 4, -.4); shine(g, 45, 25, 3, 2); },
  toy: g => { R(g, 30, 46, 36, 30, RED); R(g, 32, 74, 13, 16, '#3a6ae0', 5, 2); R(g, 51, 74, 13, 16, '#3a6ae0', 5, 2); ln(g, [[33, 50], [63, 72]], '#fff', 5); ln(g, [[63, 50], [33, 72]], '#fff', 5); R(g, 34, 26, 28, 22, '#eba57c', 5, 6); R(g, 31, 4, 34, 25, '#24242c', 5, 5); R(g, 31, 20, 34, 6, GLD, 0, 0); hc(g, 42, 35, 2.8, ink, 0); hc(g, 54, 35, 2.8, ink, 0); ln(g, [[43, 42], [53, 42]], ink, 4); hl(g, [[24, 50], [20, 68]], RED, 7); hl(g, [[72, 50], [76, 68]], RED, 7); },
  wind: g => { for (const [d, w] of [['M8 34L58 34C76 34 76 10 60 12C52 13 50 20 54 24', 8], ['M8 52L74 52C92 52 92 78 74 76C66 75 65 68 69 64', 8], ['M16 70L44 70C58 70 57 88 45 87', 7]]) { const p = new Path2D(d); g.lineCap = 'round'; g.lineWidth = w + 9; g.strokeStyle = ink; g.stroke(p); g.lineWidth = w; g.strokeStyle = '#c8f0ff'; g.stroke(p); } },
  ginger: g => { R(g, 20, 44, 56, 44, '#b86a32', 5, 3); hp(g, [[8, 48], [48, 10], [88, 48]], '#a0582a'); ln(g, [[13, 46], [22, 52], [31, 46], [40, 52], [48, 46], [56, 52], [65, 46], [74, 52], [83, 46]], '#fff', 6); R(g, 40, 62, 17, 26, RED, 4, 8); R(g, 25, 58, 11, 12, '#ffe27a', 3, 2); R(g, 61, 58, 11, 12, '#ffe27a', 3, 2); for (const [x, y, c] of [[48, 24, RED], [36, 36, GRN], [60, 36, GLD]]) hc(g, x, y, 5, c, 3); },
  bauble: g => { ln(g, [[48, 12], [48, 4]], ink, 5); R(g, 39, 10, 18, 13, GLD, 5, 3); hc(g, 48, 54, 33, RED); g.save(); g.beginPath(); g.arc(48, 54, 30, 0, 7); g.clip(); ln(g, [[14, 60], [26, 48], [38, 60], [50, 48], [62, 60], [74, 48], [86, 60]], GLD, 7); ln(g, [[14, 72], [82, 72]], '#fff', 4); g.restore(); shine(g, 35, 40, 8, 5); },
  sleigh: g => { hp(g, [[48, 34], [72, 34], [70, 54], [46, 54]], '#7ac04a'); hc(g, 44, 34, 11, '#5ab4ff', 5); path(g, 'M10 22C10 50 18 66 40 66L72 66C84 66 88 50 84 30C78 34 74 48 62 48L38 48C26 48 24 34 10 22Z', RED); ln(g, [[20, 44], [30, 56], [66, 57]], GLD, 4); g.lineCap = 'round'; const p = new Path2D('M14 84L76 84C90 84 92 70 82 68M30 66L28 84M64 66L66 84'); g.lineWidth = 11; g.strokeStyle = ink; g.stroke(p); g.lineWidth = 4.5; g.strokeStyle = GLD; g.stroke(p); },
  miracle: g => { for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, r = i % 2 ? 36 : 45; ln(g, [[48, 48], [48 + Math.cos(a) * r, 48 + Math.sin(a) * r]], 'rgba(255,226,122,.75)', 6); } hp(g, starPts(48, 49, 33), '#fff0a0', 6); hp(g, starPts(48, 49, 18), '#fff', 0); },
  santa: g => hat(g, RED, SNOW, '#fff'),
  elf: g => { for (const d of [0, 1]) { g.save(); if (d) { g.translate(96, 0); g.scale(-1, 1); } path(g, 'M24 70C12 60 4 62 2 56C6 80 18 86 28 82Z', '#eba57c', 5); g.restore(); } hat(g, GRN, RED, GLD); },
  candle: g => { path(g, 'M48 4C58 18 60 26 56 33C52 40 44 40 40 33C36 26 40 18 48 4Z', '#ff9a3a'); path(g, 'M48 18C52 25 53 30 48 35C43 30 44 25 48 18Z', '#fff0a0', 0); ln(g, [[48, 38], [48, 46]], ink, 4); R(g, 33, 44, 30, 44, '#fff8ec', 5, 5); path(g, 'M33 48C33 44 63 44 63 48L63 58C60 64 57 56 53 62C49 70 45 60 42 60C38 60 36 66 33 60Z', RED, 0); },
  candleout: g => { ln(g, [[48, 32], [44, 22], [50, 14], [46, 6]], '#b8b0a8', 4); ln(g, [[48, 34], [48, 46]], ink, 4); R(g, 33, 44, 30, 44, '#b8b0a4', 5, 5); },
  portal: g => { R(g, 8, 78, 80, 12, SNOW, 5, 6); path(g, 'M14 80L14 46C14 4 82 4 82 46L82 80Z', GRN); path(g, 'M28 80L28 48C28 24 68 24 68 48L68 80Z', '#1c3a7a'); g.beginPath(); for (let i = 0; i < 40; i++) { const a = i * .35, r = i * .42; g.lineTo(48 + Math.cos(a) * r, 54 + Math.sin(a) * r * 1.2); } g.lineWidth = 4; g.strokeStyle = '#9adfff'; g.stroke(); for (const [x, y, c] of [[21, 60, RED], [24, 36, GLD], [40, 21, '#5ab4ff'], [58, 22, RED], [73, 38, GLD], [75, 62, '#5ab4ff']]) hc(g, x, y, 4.5, c, 2.5); bow(g, 48, 15, RED, .8); },
  zhur: g => zhur(g, 48, 92, 2.05, .6),
});
function starPts(x, y, r) { return Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .48 : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }); }

// ---- Zhür, Agent of the North: a big hood with fur trim, two cold eyes, and something wriggling under the hood ----
// (x, y) is the ground under him, k the scale (about 44 tall at 1).
function zhur(g, x, y, k, t) {
  const P = (d, c, w = 1.6) => { g.save(); g.translate(x, y); g.scale(k, k); const p = new Path2D(d); if (c) { g.fillStyle = c; g.fill(p); } if (w) { g.lineJoin = 'round'; g.lineWidth = w; g.strokeStyle = INK; g.stroke(p); } g.restore(); };
  P('M-13 0C-15 -14 -12 -24 -7 -27L8 -27C13 -24 15 -14 13 0Z', '#24605a'); P('M-4 0L-3 -22L4 -22L5 0Z', '#1a4844', 0);
  P('M-13 0L13 0L13 -4L-13 -4Z', SNOW, 1.2);
  P('M-12 -24C-15 -38 -6 -45 2 -45C10 -44 14 -35 12 -24C8 -19 -8 -19 -12 -24Z', '#2f7a70'); // hood
  P('M-9 -25C-11 -35 -5 -40 0 -40C6 -40 11 -35 9 -25C6 -21 -6 -21 -9 -25Z', SNOW, 1.2); P('M-6.5 -26C-8 -34 -4 -37 0 -37C4 -37 8 -34 6.5 -26C4 -23 -4 -23 -6.5 -26Z', '#14121e', 0);
  for (let i = 0; i < 5; i++) { // the tentacles are only cold
    const a = (i - 2) * 2.6, s = Math.sin(t * 2.4 + i * 1.3) * 1.6; g.save(); g.translate(x, y); g.scale(k, k); g.lineCap = 'round';
    for (const [w, c] of [[3.6, INK], [2.2, i % 2 ? '#5a6a8a' : '#6a7c9c']]) { g.beginPath(); g.moveTo(a * .8, -27); g.quadraticCurveTo(a + s, -22, a * 1.15 - s, -16 - (i % 2) * 2); g.lineWidth = w; g.strokeStyle = c; g.stroke(); } g.restore();
  }
  const bl = Math.sin(t * .9) > .985 ? .15 : 1; g.save(); g.translate(x, y); g.scale(k, k); for (const s of [-1, 1]) { g.fillStyle = 'rgba(154,223,255,.4)'; g.beginPath(); g.arc(s * 2.9, -31.5, 2.6, 0, 7); g.fill(); g.fillStyle = '#e8fbff'; g.beginPath(); g.ellipse(s * 2.9, -31.5, 1.3, 1.5 * bl, 0, 0, 7); g.fill(); } g.restore();
}

// ---- the cart: a market wagon under a striped roof, piled with presents. The still part is drawn once. ----
const carts = {}; // one cart picture per event
const CW = 190, CH = 170, box = (g, x, y, w, h, c, b) => { R(g, x, y, w, h, c, 3, 3); g.fillStyle = b; g.fillRect(x + w / 2 - 2, y + 1, 4, h - 2); g.fillRect(x + 1, y + h * .4, w - 2, 4); bow(g, x + w / 2, y, b, .34); };
function cartSprite(ev) {
  const T = EV[ev] && EV[ev].theme, [ra, rb] = T ? T.roof : [RED, '#fff'], [g1, g2, g3] = T ? T.gifts : ['#5ab4ff', GRN, RED];
  const c = document.createElement('canvas'); c.width = CW * 2; c.height = CH * 2; const g = c.getContext('2d'); g.scale(2, 2);
  g.fillStyle = 'rgba(30,40,70,.25)'; g.beginPath(); g.ellipse(95, 150, 84, 15, 0, 0, 7); g.fill();
  for (const x of [40, 150]) { R(g, x - 3, 50, 6, 70, '#6a3a1e', 3, 2); }
  R(g, 34, 60, 122, 52, '#3a2216', 3, 3); // the dark inside
  box(g, 44, 92, 20, 20, g1, '#fff'); box(g, 128, 88, 22, 24, g2, GLD);
  R(g, 24, 108, 142, 30, '#a0582a', 3, 5); g.fillStyle = '#c8783a'; g.fillRect(27, 111, 136, 8); for (const x of [58, 95, 132]) { g.fillStyle = '#7a3e1a'; g.fillRect(x, 111, 2.5, 25); }
  for (const x of [52, 138]) { hc(g, x, 140, 17, '#7a4622', 3.5); hc(g, x, 140, 11, '#c88a50', 2); for (let i = 0; i < 3; i++) { const a = i * 1.047; ln(g, [[x - Math.cos(a) * 15, 140 - Math.sin(a) * 15], [x + Math.cos(a) * 15, 140 + Math.sin(a) * 15]], '#7a4622', 3.5); } hc(g, x, 140, 4, GLD, 2.5); }
  // striped roof with snow on it
  const top = [[40, 22], [150, 22], [176, 58], [14, 58]]; hp(g, top, rb, 3); g.save(); g.beginPath(); top.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.clip(); for (let i = 0; i < 9; i += 2) { const a = 14 + i * 18, b = 40 + i * 12.2; g.fillStyle = ra; g.beginPath(); g.moveTo(b, 22); g.lineTo(b + 12.2, 22); g.lineTo(a + 18, 58); g.lineTo(a, 58); g.closePath(); g.fill(); } g.restore(); hp(g, top, null, 3);
  for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(23 + i * 18, 58, 9, 0, Math.PI); g.closePath(); g.fillStyle = i % 2 ? rb : ra; g.fill(); g.lineWidth = 2.5; g.strokeStyle = ink; g.stroke(); }
  if (!T) path(g, 'M36 24C40 8 60 14 70 10C84 4 100 12 112 9C130 5 150 10 154 24C146 34 138 24 128 30C116 36 108 26 96 30C84 34 78 26 66 30C54 34 44 34 36 24Z', SNOW, 3);
  else g.drawImage(iconCanvas(EV[ev].icon), 71, -6, 48, 48); // the event's sign on the roof
  box(g, 4, 128, 26, 24, g3, GLD); box(g, 14, 112, 16, 16, T ? g1 : '#b06ad8', '#fff');
  return c;
}
const BULB = ['#ff5a4a', '#ffd24c', '#6ad86a', '#5ab4ff'];
// Bulbs on a string between two points, sagging. They blink in turn.
export function bulbs(g, x1, y1, x2, y2, n, sag, z, t) {
  g.strokeStyle = '#1f5a34'; g.lineWidth = 1.5 * z; g.beginPath(); for (let i = 0; i <= 12; i++) { const p = i / 12, y = y1 + (y2 - y1) * p + Math.sin(p * Math.PI) * sag; i ? g.lineTo(x1 + (x2 - x1) * p, y) : g.moveTo(x1, y); } g.stroke();
  for (let i = 0; i < n; i++) { const p = (i + .5) / n, x = x1 + (x2 - x1) * p, y = y1 + (y2 - y1) * p + Math.sin(p * Math.PI) * sag + 2 * z, on = Math.floor(t * 1.6 + i) % 2, c = BULB[i % 4]; if (on) { g.globalAlpha = .35; g.fillStyle = c; g.beginPath(); g.arc(x, y, 6 * z, 0, 7); g.fill(); g.globalAlpha = 1; } g.fillStyle = INK; g.beginPath(); g.arc(x, y, 3.4 * z, 0, 7); g.fill(); g.fillStyle = on ? c : '#fff4d8'; g.beginPath(); g.arc(x, y, 2.4 * z, 0, 7); g.fill(); }
}
export function drawCart(g, x, y, z, t) {
  const ev = EV[HOL.ev] ? HOL.ev : 'christmas', pic = carts[ev] = carts[ev] || cartSprite(ev), X = x - 95 * z, Y = y - 142 * z;
  g.drawImage(pic, X, Y, CW * z, CH * z);
  g.save(); g.beginPath(); g.rect(X + 36 * z, Y + 58 * z, 118 * z, 50 * z); g.clip(); if (EV[ev]) vendor(g, X + 96 * z, Y + 120 * z, 1.25 * z, t, ev); else zhur(g, X + 96 * z, Y + 122 * z + Math.sin(t * 1.5) * 1.2 * z, 1.25 * z, t); g.restore();
  bulbs(g, X + 16 * z, Y + 64 * z, X + 174 * z, Y + 64 * z, 9, 9 * z, z, t);
}
export function drawPortal(g, x, y, z, t) {
  const P = (d, c, w = 3) => { const p = new Path2D(d); if (c) { g.fillStyle = c; g.fill(p); } if (w) { g.lineWidth = w; g.lineJoin = 'round'; g.strokeStyle = ink; g.stroke(p); } };
  g.save(); g.translate(x, y); g.scale(z, z);
  g.fillStyle = 'rgba(30,40,70,.25)'; g.beginPath(); g.ellipse(0, 2, 50, 13, 0, 0, 7); g.fill();
  const T = EV[HOL.ev] && EV[HOL.ev].theme, sw = T ? T.swirl : ['#5ab4ff', '#c8f0ff', '#8a7aff'];
  P('M-46 0L-46 -56C-46 -118 46 -118 46 -56L46 0Z', T ? T.arch : GRN); P('M-30 0L-30 -54C-30 -92 30 -92 30 -54L30 0Z', T ? T.inner : '#16306a');
  g.save(); g.beginPath(); g.rect(-29, -84, 58, 83); g.clip();
  for (let k = 0; k < 3; k++) { g.beginPath(); for (let i = 0; i < 34; i++) { const a = i * .26 + k * 2.09 - t * 1.6, r = i * 1.25; g.lineTo(Math.cos(a) * r, -42 + Math.sin(a) * r * 1.25); } g.lineWidth = 4; g.strokeStyle = sw[k]; g.globalAlpha = .75; g.stroke(); } g.restore(); g.globalAlpha = 1;
  for (let i = 0; i < 11; i++) { const p = i / 10, a = Math.PI * (1 - p), X = i < 2 ? -38 : i > 8 ? 38 : Math.cos(Math.PI * (1 - (i - 2) / 6)) * 38, Y = i < 2 ? -10 - i * 24 : i > 8 ? -10 - (10 - i) * 24 : -56 - Math.sin(Math.PI * (i - 2) / 6) * 43, on = Math.floor(t * 1.6 + i) % 2; if (on) { g.globalAlpha = .35; hc(g, X, Y, 8, BULB[i % 4], 0); g.globalAlpha = 1; } hc(g, X, Y, 4.2, on ? BULB[i % 4] : RED, 2); }
  if (T) { g.drawImage(iconCanvas(EV[HOL.ev].icon), -17, -122, 34, 34); P('M-54 6L-50 -4L50 -4L54 6C30 10 -30 10 -54 6Z', '#9a9488', 2.5); } // its sign, on stone steps
  else { bow(g, 0, -100, RED, .75); P('M-56 6C-54 -8 -30 -4 -26 2C-10 -2 12 -2 26 2C32 -6 54 -8 56 6C40 12 -40 12 -56 6Z', SNOW, 2.5); }
  g.restore();
}

// ---- suits: what a champion wears. `tint` recolours the body (the cape stays in their own colour), `wear` goes on top ----
const capK = (g, k, c, brim, pom) => { // a floppy hat on a champion's head
  g.beginPath(); g.moveTo(-7.5 * k, -28.5 * k); g.quadraticCurveTo(-5 * k, -41 * k, 2 * k, -40 * k); g.quadraticCurveTo(-5 * k, -40 * k, -10 * k, -35.5 * k); g.quadraticCurveTo(-4 * k, -42 * k, 3 * k, -39 * k); g.quadraticCurveTo(8 * k, -35 * k, 7 * k, -28.5 * k); g.closePath(); g.fillStyle = c; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.3 * k; g.stroke();
  g.beginPath(); g.arc(-10 * k, -35 * k, 2.7 * k, 0, 7); g.fillStyle = pom; g.fill(); g.lineWidth = 1.1 * k; g.stroke();
  g.beginPath(); g.ellipse(0, -28.6 * k, 8.6 * k, 2.5 * k, 0, 0, 7); g.fillStyle = brim; g.fill(); g.stroke();
};
Object.assign(HOL.suits, {
  santa: { tint: ['#d8342a', '#ffffff'], wear(g, k) { g.fillStyle = INK; g.fillRect(-6.5 * k, -10 * k, 13 * k, 2.4 * k); g.fillStyle = GLD; g.fillRect(-1.6 * k, -10.4 * k, 3.4 * k, 3.2 * k); capK(g, k, '#e03c32', '#fff', '#fff'); } },
  elf: { tint: ['#3aa04a', '#e03c32'], wear(g, k) { g.fillStyle = '#fff4d8'; for (const x of [-5, -1.6, 1.8]) { g.beginPath(); g.moveTo(x * k, -18 * k); g.lineTo((x + 3.4) * k, -18 * k); g.lineTo((x + 1.7) * k, -14.5 * k); g.fill(); } capK(g, k, '#2c9a4a', '#e03c32', GLD); } },
  captain: { tint: ['#2a5ac8', GLD], wear(g, k) { g.fillStyle = GLD; for (const y of [-14, -9]) { g.beginPath(); g.arc(0, y * k, 1.3 * k, 0, 7); g.fill(); } sp(g, k, [[-7, -28], [7, -28], [8, -33], [-8, -33]], '#1e3a8a'); sp(g, k, [[-8, -28], [9, -28], [11, -26], [-6, -26]], INK); g.fillStyle = GLD; g.fillRect(-1.5 * k, -32 * k, 3 * k, 2.4 * k); } },
  knight: { tint: ['#b8c0cc', '#e03c32'], wear(g, k) { sp(g, k, [[-7.5, -25], [7.5, -25], [7, -34], [-7, -34]], '#c8d0dc'); g.fillStyle = INK; g.fillRect(-5 * k, -29.5 * k, 10 * k, 1.6 * k); sp(g, k, [[-1, -34], [1, -34], [5, -41], [0, -39], [-3, -42]], '#e03c32'); } },
  royal: { tint: ['#7a3ac8', GLD], wear(g, k) { sp(g, k, [[-9, -14], [9, -14], [8, -11], [-8, -11]], '#fff4d8'); sp(g, k, [[-6, -29], [6, -29], [7, -35], [3.5, -32], [0, -36], [-3.5, -32], [-7, -35]], GLD); g.fillStyle = '#e03c32'; g.beginPath(); g.arc(0, -31 * k, 1.2 * k, 0, 7); g.fill(); } },
  pirate: { tint: ['#f4ece0', '#e03c32'], wear(g, k) { g.fillStyle = '#2a4ac0'; for (const y of [-15, -11, -7]) g.fillRect(-6 * k, y * k, 12 * k, 1.5 * k); sp(g, k, [[-10, -28], [10, -28], [6, -35], [0, -32], [-6, -35]], '#24242c'); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, -31 * k, 1.4 * k, 0, 7); g.fill(); } },
  astro: { tint: ['#f2f4f8', '#ff7a2a'], wear(g, k) { sp(g, k, [[-4, -14], [4, -14], [4, -9], [-4, -9]], '#5ab4ff'); g.beginPath(); g.arc(0, -24 * k, 9 * k, 0, 7); g.fillStyle = 'rgba(170,220,255,.35)'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.6 * k; g.stroke(); g.beginPath(); g.arc(-3.5 * k, -27.5 * k, 2 * k, 0, 7); g.fillStyle = 'rgba(255,255,255,.7)'; g.fill(); } },
  chef: { tint: ['#fafafa', '#e03c32'], wear(g, k) { sp(g, k, [[-5, -16], [5, -16], [6, -4], [-6, -4]], '#fff'); sp(g, k, [[-5.5, -29], [5.5, -29], [5.5, -32], [-5.5, -32]], '#fff'); for (const x of [-4, 0, 4]) { g.beginPath(); g.arc(x * k, -35 * k, 3.6 * k, 0, 7); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.1 * k; g.stroke(); } } },
});
// a filled outline in champion units, for the suits above
function sp(g, k, pts, c) { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k)); g.closePath(); g.fillStyle = c; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2 * k; g.lineJoin = 'round'; g.stroke(); }

// ---- ducks: lair bosses, toy and snow ducks, and a little hat on everyone else. Head is at (5, -20) ----
const dk = (g, k, pts, c, w = 1.2) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k)); g.closePath(); g.fillStyle = c; g.fill(); if (w) { g.strokeStyle = INK; g.lineWidth = w * k; g.lineJoin = 'round'; g.stroke(); } };
const dot = (g, k, x, y, r, c, w = 1) => { g.beginPath(); g.arc(x * k, y * k, r * k, 0, 7); g.fillStyle = c; g.fill(); if (w) { g.strokeStyle = INK; g.lineWidth = w * k; g.stroke(); } };
const dl = (g, k, pts, c, w) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k)); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = c; g.lineWidth = w * k; g.stroke(); };
Object.assign(HOL.ducks, {
  ginger: { c: '#b8703a', wear(g, k) { dl(g, k, [[-8, -12], [-6, -9.5], [-4, -12], [-2, -9.5], [0, -12], [2, -9.5], [4, -12], [6, -9.5]], '#fff', 1.3); for (const x of [-4, 0, 4]) dot(g, k, x, -6.5, 1.1, [RED, GRN, GLD][(x + 4) / 4], .6); dl(g, k, [[1, -16], [5, -15], [9, -16.5]], '#fff', 1.2); dk(g, k, [[-2, -25], [12, -25], [13, -28], [5, -32], [-3, -28]], '#c8302a'); dot(g, k, 5, -28, 1.7, GLD, .8); dk(g, k, [[-2, -25], [13, -25], [14, -23.6], [-3, -23.6]], INK, 0); } },
  nut: { c: '#f4ece0', wear(g, k) { dk(g, k, [[-8, -15], [8, -15], [8, -5], [-8, -5]], '#2a4ac0'); dl(g, k, [[-4, -14], [4, -6]], '#fff', 1.4); dl(g, k, [[4, -14], [-4, -6]], '#fff', 1.4); dl(g, k, [[-7.6, -9.6], [7.6, -9.6]], GLD, 1.4); dk(g, k, [[2, -17], [12, -17.4], [11, -12.5], [3, -13]], '#fff'); dk(g, k, [[-1, -25], [11, -25], [11, -34], [8, -31], [5, -36], [2, -31], [-1, -34]], GLD); dot(g, k, 5, -27.5, 1.3, RED, .7); dl(g, k, [[6, -18.2], [13, -18.2]], INK, 1); } },
  frost: { c: '#f2f9ff', wear(g, k) { for (const x of [-4, 0, 4]) dot(g, k, x, -9, 1.2, '#24242c', 0); dk(g, k, [[10, -20.5], [18, -18.6], [10, -17.2]], '#ff8a1a'); dl(g, k, [[-1, -15], [9, -14.4]], RED, 2.6); dl(g, k, [[-1, -15], [-5, -9]], RED, 2.4); dk(g, k, [[-2, -25], [12, -25], [12, -26.6], [9.5, -26.6], [9.5, -35], [.5, -35], [.5, -26.6], [-2, -26.6]], '#24242c'); dl(g, k, [[1, -28], [9, -28]], '#5ab4ff', 1.8); dl(g, k, [[-8, -12], [-14, -18], [-17, -17]], '#7a4622', 1.6); dl(g, k, [[-14, -18], [-14, -22]], '#7a4622', 1.4); } },
  tree: { c: '#2c8a44', wear(g, k) { for (const [y, w] of [[-13, 11], [-20, 9], [-27, 7]]) { dk(g, k, [[2 - w, y + 5], [2, y - 8], [2 + w, y + 5]], '#2c8a44'); } for (const [x, y, c] of [[-4, -10, RED], [5, -11, GLD], [0, -17, '#5ab4ff'], [6, -18, RED], [1, -24, GLD], [-2, -30, RED]]) dot(g, k, x, y, 1.6, c, .7); dot(g, k, 3, -20.5, 1.9, '#fff', .8); dot(g, k, 7.2, -20.5, 1.9, '#fff', .8); dot(g, k, 3.6, -20.4, .9, INK, 0); dot(g, k, 7.8, -20.4, .9, INK, 0); dl(g, k, [[.6, -23.6], [4.6, -22.2]], INK, 1.1); star(g, 2 * k, -37 * k, 3.6 * k, GLD); } },
  krumpus: { c: '#54404e', wear(g, k) { for (const d of [0, 1]) { const x = d ? 8 : 1; dl(g, k, [[x, -25], [x - 2 + d * 3, -31], [x + (d ? 5 : -5), -35]], INK, 4.4); dl(g, k, [[x, -25], [x - 2 + d * 3, -31], [x + (d ? 5 : -5), -35]], '#e8d8b0', 2.4); } dot(g, k, 6.6, -21.4, 1.9, '#ffd04a', .6); dot(g, k, 7, -21.3, .8, '#c8201a', 0); dl(g, k, [[3, -25], [9, -23.4]], INK, 1.8); dk(g, k, [[2, -16], [10, -15.6], [7, -9]], '#8a7a74'); dk(g, k, [[-14, -6], [-13, -17], [-5, -18], [-3, -7]], '#a8302a'); dl(g, k, [[-12, -16], [-6, -16.6]], GLD, 1.4); dl(g, k, [[8, -8], [13, -22]], '#6a4a2a', 1.8); for (const a of [-1, 0, 1]) dl(g, k, [[13, -22], [13.5 + a * 3, -28]], '#6a4a2a', 1.1); } },
  snow: { c: '#eef7ff', wear(g, k) { dl(g, k, [[0, -15], [9, -14.6]], '#5ab4ff', 2.2); } },
  toy: { c: '#e8c48a', wear(g, k) { dk(g, k, [[-7, -14], [6, -14], [6, -6], [-7, -6]], RED); dl(g, k, [[-6, -10], [5, -10]], '#fff', 1.2); dk(g, k, [[0, -25], [10, -25], [10, -33], [0, -33]], '#24242c'); dl(g, k, [[1, -26.5], [9, -26.5]], GLD, 1.6); } },
  hat: { c: null, wear(g, k) { dk(g, k, [[-.5, -24.5], [2, -32], [-3, -30], [5, -34], [10, -25]], RED, 1); dot(g, k, -3.4, -29.6, 1.8, '#fff', .8); dl(g, k, [[0, -25], [9.6, -25]], INK, 3.6); dl(g, k, [[0, -25], [9.6, -25]], '#fff', 2.2); } },
});

// ---- fight effects that only holiday boons use: raid.js fx() hands over the kinds it does not know ----
// toss: a thing flies in an arc. sleigh: a silhouette crosses the sky.
HOL.fx = (g, f, z, P, W) => {
  const p = 1 - f.ttl / f.max; g.globalAlpha = 1;
  if (f.k === 'toss') { const [x1, y1] = P(f.x1, f.y1, 20), [x2, y2] = P(f.x2, f.y2, 8), s = (f.pic === 'icicle' ? 24 : 18) * z, drop = f.pic === 'icicle', x = x1 + (x2 - x1) * p, y = drop ? y2 - 90 * z * (1 - p) : y1 + (y2 - y1) * p - Math.sin(p * Math.PI) * 44 * z; g.save(); g.translate(x, y); if (!drop) g.rotate(p * 9); g.drawImage(iconCanvas(f.pic), -s / 2, -s / 2, s, s); g.restore(); }
  else if (f.k === 'sleigh' && f.pic && f.pic !== 'sleigh') { const x = -90 + (W + 180) * p, y = 190 - Math.sin(p * Math.PI) * 60; g.save(); g.translate(x, y); g.rotate(Math.sin(p * 20) * .15); g.drawImage(iconCanvas(f.pic), -40, -40, 80, 80); g.restore(); } // another month's flyover: its own picture crosses the sky
  else if (f.k === 'sleigh') { const x = -90 + (W + 180) * p, y = 190 - Math.sin(p * Math.PI) * 60; g.drawImage(iconCanvas('sleigh'), x - 36, y - 36, 72, 72); for (let i = 0; i < 3; i++) { const a = x + 70 + i * 34, b = y + 8 + Math.sin(p * 30 + i) * 4; g.save(); g.translate(a, b); g.scale(1.5, 1.5); hc(g, 0, 0, 7, '#ffe27a', 2); hc(g, 8, -7, 5, '#ffe27a', 2); hp(g, [[12, -8], [18, -6], [12, -4]], '#ff8a1a', 1.5); hc(g, 9.5, -8, 1, ink, 0); if (i === 2) { g.globalAlpha = .4; hc(g, 18, -6, 6, '#ff4a3a', 0); g.globalAlpha = 1; hc(g, 18, -6, 2.6, '#ff4a3a', 1); } g.restore(); } g.strokeStyle = GLD; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 32, y + 6); g.lineTo(x + 140, y + 8); g.stroke(); }
};

// ---- snow in front of everything. No state: every flake's place comes from the clock ----
const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export function snowfall(g, W, H, t) {
  if (calm) return; const n = Math.min(70, W * H / 7000 | 0); g.fillStyle = '#fff';
  for (const big of [0, 1]) { g.globalAlpha = big ? .85 : .5; g.beginPath(); for (let i = big; i < n; i += 2) { const s = 18 + i * 37 % 23 + big * 22, r = big ? 2.4 : 1.5, x = ((i * 97.3 + Math.sin(t * .6 + i) * 22 + t * 7) % (W + 20) + W + 20) % (W + 20) - 10, y = (i * 61.7 + t * s) % (H + 20) - 10; g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } g.fill(); }
  g.globalAlpha = 1;
}
