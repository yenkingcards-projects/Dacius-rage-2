// Pictures for the eleven monthly events in events.js: 88 icons, the eleven merchants, every hat and suit,
// the lair bosses and their helpers, and what drifts down the screen. Drawing only.
import { hp, hc, hl, HI_DRAW, HOL, iconCanvas } from './art.js';
import { EV } from './events.js';

const ink = '#1b0d06', INK = '#20140c';
const ov = (g, x, y, rx, ry, c, w = 5, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, 7); if (c) { g.fillStyle = c; g.fill(); } if (w) { g.lineWidth = w; g.strokeStyle = ink; g.stroke(); } };
const R = (g, x, y, w, h, c, lw = 5, r = 6) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); if (c) { g.fillStyle = c; g.fill(); } if (lw) { g.lineWidth = lw; g.strokeStyle = ink; g.stroke(); } };
const ln = (g, pts, c, w = 4) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.lineCap = g.lineJoin = 'round'; g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
const path = (g, d, c, w = 5) => { const p = new Path2D(d); if (c) { g.fillStyle = c; g.fill(p); } if (w) { g.lineWidth = w; g.lineJoin = 'round'; g.strokeStyle = ink; g.stroke(p); } return p; };
const shine = (g, x, y, rx = 6, ry = 4, rot = -.5) => ov(g, x, y, rx, ry, 'rgba(255,255,255,.7)', 0, rot);
const at = (g, x, y, s, f) => { g.save(); g.translate(x, y); g.scale(s, s); f(); g.restore(); };
export const starPts = (x, y, r, n = 5, q = .48) => Array.from({ length: n * 2 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / n, d = i % 2 ? r * q : r; return [x + Math.cos(a) * d, y + Math.sin(a) * d]; });
const RED = '#e03c32', GLD = '#ffd04a', PNK = '#ff7ab8', GRN = '#2c9a4a', SKY = '#5ab4ff', WHT = '#fff8f0', BRN = '#8a5226';

// ---- small shapes the icons share ----
const heart = (g, x, y, s, c, w = 5) => at(g, x, y, s, () => path(g, 'M0 14C-24 -2 -18 -22 -6 -20C-2 -19 0 -15 0 -12C0 -15 2 -19 6 -20C18 -22 24 -2 0 14Z', c, w / s));
const star = (g, x, y, r, c, w = 5) => hp(g, starPts(x, y, r), c, w);
const spark = (g, x, y, r, c, w = 4) => hp(g, [[x, y - r], [x + r * .28, y - r * .28], [x + r, y], [x + r * .28, y + r * .28], [x, y + r], [x - r * .28, y + r * .28], [x - r, y], [x - r * .28, y - r * .28]], c, w);
const coin = (g, x, y, r, c, mark) => { hc(g, x, y + 4, r, '#c88a20'); hc(g, x, y, r, c); hc(g, x, y, r * .72, null, 3); if (mark) mark(); shine(g, x - r * .45, y - r * .45, r * .2, r * .13); };
const flame = (g, x, y, s, c, c2) => at(g, x, y, s, () => { path(g, 'M0 -40C14 -24 26 -12 22 6C18 22 -18 22 -22 6C-26 -10 -10 -16 -6 -30C0 -20 4 -18 6 -16C8 -24 4 -32 0 -40Z', c, 5 / s); path(g, 'M0 -12C8 -4 12 2 10 10C8 16 -8 16 -10 10C-12 2 -4 -2 0 -12Z', c2, 0); });
const clover = (g, x, y, s, c) => at(g, x, y, s, () => { ln(g, [[0, 4], [6, 30]], ink, 10); ln(g, [[0, 4], [6, 30]], '#3a8a2a', 5); for (const a of [-1.57, -1.57 + 2.09, -1.57 + 4.19]) { g.save(); g.rotate(a + 1.57); heart(g, 0, -15, .82, c, 5); g.restore(); } hc(g, 0, 0, 4, '#4aa84a', 0); });
const bowk = (g, x, y, c, s = 1) => { for (const d of [-1, 1]) { g.save(); g.translate(x, y); g.scale(d * s, s); path(g, 'M0 0C8 -16 24 -16 22 -4C21 4 8 4 0 0Z', c, 5 / s); g.restore(); } hc(g, x, y, 5 * s, c, 4); };
const candle = (g, x, y, c) => { R(g, x - 5, y, 10, 22, c, 4, 3); path(g, `M${x} ${y - 16}C${x + 7} ${y - 8} ${x + 6} ${y - 3} ${x} ${y - 2}C${x - 6} ${y - 3} ${x - 7} ${y - 8} ${x} ${y - 16}Z`, '#ff9a3a', 3); hc(g, x, y - 6, 2.5, '#fff0a0', 0); };
const face = (g, x, y, s = 1, mood = 'happy') => { // eyes and a mouth for things that are alive
  hc(g, x - 9 * s, y, 3.6 * s, ink, 0); hc(g, x + 9 * s, y, 3.6 * s, ink, 0); hc(g, x - 10 * s, y - 1.3 * s, 1.2 * s, '#fff', 0); hc(g, x + 8 * s, y - 1.3 * s, 1.2 * s, '#fff', 0);
  g.beginPath(); if (mood === 'cross') { g.moveTo(x - 8 * s, y + 12 * s); g.quadraticCurveTo(x, y + 6 * s, x + 8 * s, y + 12 * s); ln(g, [[x - 15 * s, y - 9 * s], [x - 5 * s, y - 5 * s]], ink, 4 * s); ln(g, [[x + 15 * s, y - 9 * s], [x + 5 * s, y - 5 * s]], ink, 4 * s); } else g.arc(x, y + 4 * s, 7 * s, .3, 2.84);
  g.lineWidth = 4 * s; g.lineCap = 'round'; g.strokeStyle = ink; g.stroke();
};
const confetti = (g, cols, pts) => pts.forEach(([x, y, r], i) => { g.save(); g.translate(x, y); g.rotate(r); g.fillStyle = cols[i % cols.length]; g.fillRect(-4, -2, 8, 4); g.restore(); });
const book = (g, x, y, c) => { R(g, x - 30, y - 22, 60, 44, c, 5, 4); R(g, x - 26, y - 18, 52, 32, '#fff4d8', 3, 2); ln(g, [[x, y - 18], [x, y + 14]], ink, 3); for (const d of [-1, 1]) for (const k of [-10, -2, 6]) ln(g, [[x + d * 6, y + k], [x + d * 20, y + k]], '#a89070', 3); };

Object.assign(HI_DRAW, {
  // ---- January: Twobeard's Birthday Bash ----
  tb_cake: g => { R(g, 14, 58, 68, 30, '#ff9ad0', 5, 8); R(g, 24, 34, 48, 28, '#5affc8', 5, 8); path(g, 'M24 40C30 48 36 40 42 48C48 40 54 48 60 40C66 48 72 40 72 40L72 44L24 44Z', '#fff', 0); path(g, 'M14 64C22 72 30 64 38 72C46 64 54 72 62 64C70 72 82 64 82 64L82 68L14 68Z', '#fff', 0); candle(g, 38, 16, SKY); candle(g, 58, 16, '#ffd24c'); for (const [x, c] of [[24, RED], [48, '#8a4ae0'], [72, SKY]]) hc(g, x, 78, 3.5, c, 2); },
  tb_balloon: g => { ln(g, [[48, 64], [44, 78], [52, 90]], ink, 3); ov(g, 48, 36, 25, 30, '#8a4ae0'); hp(g, [[42, 68], [54, 68], [48, 62]], '#8a4ae0', 4); shine(g, 37, 24, 6, 9, .4); },
  tb_slice: g => { hp(g, [[12, 70], [80, 48], [80, 82], [12, 86]], '#ffd8a0'); hp(g, [[12, 70], [80, 48], [80, 56], [12, 76]], '#ff9ad0', 0); hp(g, [[12, 62], [76, 40], [80, 48], [12, 70]], '#fff'); hp(g, [[12, 62], [80, 48], [80, 82], [12, 86]], null); hc(g, 66, 38, 7, RED, 4); ln(g, [[66, 31], [70, 24]], '#3a8a2a', 4); },
  tb_helm: g => { path(g, 'M18 66C18 30 78 30 78 66Z', '#b8c0cc'); R(g, 14, 62, 68, 14, GLD, 5, 4); for (const d of [-1, 1]) { g.save(); g.translate(48 + d * 30, 52); g.scale(d, 1); path(g, 'M0 0C10 -12 22 -30 30 -32C28 -22 26 -16 20 -10C26 -12 30 -10 32 -6C24 -2 12 6 0 6Z', '#fff'); g.restore(); } shine(g, 34, 44, 7, 4); for (const x of [30, 48, 66]) hc(g, x, 69, 3, '#fff8d0', 0); },
  tb_horn: g => { path(g, 'M10 30C26 30 54 46 70 72L86 64C76 86 60 90 48 86C40 60 26 44 10 44Z', GLD); ln(g, [[30, 34], [24, 46]], '#c88a20', 4); ln(g, [[46, 44], [38, 58]], '#c88a20', 4); ov(g, 78, 78, 10, 14, '#fff4d8', 5, -1); for (const [x, y, c] of [[84, 22, RED], [64, 18, SKY], [88, 42, '#8a4ae0']]) spark(g, x, y, 7, c, 3); },
  tb_popper: g => { hp(g, [[16, 86], [42, 42], [60, 60]], '#ff5a7a'); ln(g, [[24, 72], [44, 54]], '#fff', 4); ln(g, [[30, 80], [52, 62]], '#fff', 4); confetti(g, [SKY, GLD, '#5affc8', '#8a4ae0'], [[58, 30, .4], [72, 22, -.6], [80, 40, 1], [66, 12, .2], [86, 24, -.2], [50, 18, .9], [84, 56, .5]]); for (const [x, y] of [[56, 40], [76, 52]]) spark(g, x, y, 6, '#fff', 3); },
  tb_hammer: g => { hl(g, [[48, 44], [48, 90]], '#a0582a', 8); R(g, 14, 18, 68, 30, '#9aa4b8', 5, 6); R(g, 14, 18, 14, 30, '#c8d0dc', 5, 4); R(g, 68, 18, 14, 30, '#c8d0dc', 5, 4); path(g, 'M44 24L54 24L48 33L56 33L42 46L46 35L40 35Z', GLD, 3); },
  // ---- February: Love in the Air ----
  lv_heart: g => { heart(g, 48, 46, 2.2, '#e84a7a'); shine(g, 30, 32, 7, 5); },
  lv_love: g => { heart(g, 48, 48, 2, PNK); heart(g, 48, 48, 1.2, '#ffd0e0', 0); for (const [x, y, r] of [[16, 20, 9], [82, 18, 7], [84, 66, 8]]) spark(g, x, y, r, GLD, 3); },
  lv_letter: g => { R(g, 10, 24, 76, 52, '#fff4f8', 5, 4); ln(g, [[12, 28], [48, 54], [84, 28]], ink, 5); ln(g, [[12, 74], [38, 50]], '#c8a0b0', 3); ln(g, [[84, 74], [58, 50]], '#c8a0b0', 3); heart(g, 48, 56, .85, '#e0305a', 4); },
  lv_rose: g => { hl(g, [[48, 48], [52, 90]], '#3a8a2a', 6); path(g, 'M50 70C62 58 76 62 80 66C72 76 60 76 50 70Z', '#4aa84a', 4); path(g, 'M48 12C66 12 76 28 70 42C64 54 32 54 26 42C20 28 30 12 48 12Z', '#e0305a'); path(g, 'M36 26C42 20 56 20 60 30C56 40 44 40 40 32', null, 4); path(g, 'M30 40C38 46 58 46 66 40', null, 4); shine(g, 38, 20, 4, 3); },
  lv_choco: g => { heart(g, 48, 50, 2.3, '#8a1438'); heart(g, 48, 48, 1.7, '#5a2814', 4); for (const [x, y] of [[36, 34], [60, 34], [48, 52]]) hc(g, x, y, 6, '#7a3a1e', 3); bowk(g, 26, 22, PNK, .6); },
  lv_arrow: g => { hl(g, [[14, 82], [70, 26]], '#c8905a', 5); hp(g, [[62, 22], [84, 12], [74, 34]], '#e0305a'); for (const o of [0, 10]) { hp(g, [[14 + o, 82 - o], [6 + o, 76 - o], [10 + o, 90 - o]], '#ff9ad0', 3); hp(g, [[14 + o, 82 - o], [20 + o, 90 - o], [6 + o, 86 - o]], '#ff9ad0', 3); } heart(g, 74, 62, .7, PNK, 4); },
  lv_crown: g => { hp(g, [[14, 72], [18, 30], [34, 48], [48, 22], [62, 48], [78, 30], [82, 72]], GLD); R(g, 14, 66, 68, 16, '#e8b830', 5, 3); heart(g, 48, 56, .7, '#e0305a', 4); for (const [x, y] of [[18, 28], [48, 20], [78, 28]]) hc(g, x, y, 5, PNK, 3); },
  // ---- March: The Luck of the Irish ----
  ir_clover: g => clover(g, 46, 46, 1.3, '#4ab04a'),
  ir_luck: g => { g.lineCap = 'round'; for (const [w, c] of [[24, ink], [15, '#c8d0dc']]) { g.beginPath(); g.arc(48, 48, 28, 2.2, Math.PI * 2 + .94); g.lineWidth = w; g.strokeStyle = c; g.stroke(); } for (let i = 0; i < 7; i++) { const a = 2.5 + i * .68; hc(g, 48 + Math.cos(a) * 28, 48 + Math.sin(a) * 28, 2.5, '#5a6070', 0); } clover(g, 48, 50, .55, '#4ab04a'); },
  ir_coin: g => coin(g, 48, 46, 34, GLD, () => clover(g, 46, 46, .55, '#3a9a3a')),
  ir_pot: g => { for (const [x, y] of [[30, 30], [44, 22], [58, 28], [70, 34], [38, 38], [56, 38]]) coin(g, x, y, 10, GLD); ov(g, 48, 42, 34, 8, '#2a2a30'); path(g, 'M14 44C10 82 30 90 48 90C66 90 86 82 82 44Z', '#34343c'); R(g, 16, 50, 64, 9, '#4a4a54', 4, 4); shine(g, 26, 66, 3, 8, 0); },
  ir_rainbow: g => { const C = ['#e0302a', '#ff8a1a', '#ffd24c', '#4ab04a', '#3a7ad8', '#8a4ae0']; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(48, 76, 40 - i * 5.5, Math.PI, 0); g.lineWidth = 6; g.strokeStyle = C[i]; g.stroke(); } g.beginPath(); g.arc(48, 76, 43, Math.PI, 0); g.arc(48, 76, 9, 0, Math.PI, true); g.closePath(); g.lineWidth = 4; g.strokeStyle = ink; g.stroke(); for (const x of [12, 84]) { ov(g, x, 78, 14, 9, '#fff'); ov(g, x + (x < 48 ? 8 : -8), 72, 9, 7, '#fff', 4); } },
  ir_hat: g => { ov(g, 48, 76, 40, 11, GRN); R(g, 24, 22, 48, 54, GRN, 5, 3); R(g, 24, 56, 48, 12, ink, 0, 0); R(g, 40, 54, 16, 16, GLD, 4, 2); R(g, 44, 58, 8, 8, ink, 0, 1); clover(g, 64, 34, .35, '#7ad86a'); shine(g, 32, 34, 3, 8, 0); },
  ir_harp: g => { path(g, 'M22 88L22 20C22 10 36 8 40 16C48 30 64 22 76 30C84 36 82 50 76 56L34 88Z', GLD); for (let i = 0; i < 5; i++) ln(g, [[30 + i * 8, 84 - i * 6], [30 + i * 8, 22 + (i > 1 ? (i - 1) * 6 : 0)]], '#fff', 2.5); path(g, 'M30 88L30 26', null, 0); clover(g, 32, 16, .3, '#4ab04a'); },
  // ---- April: The Queen's Birthday ----
  qn_crown: g => { hp(g, [[12, 74], [16, 30], [32, 50], [48, 18], [64, 50], [80, 30], [84, 74]], '#ffb0d8'); R(g, 12, 66, 72, 16, GLD, 5, 3); for (const [x, c] of [[26, SKY], [48, RED], [70, '#4ab04a']]) ov(g, x, 74, 5, 4, c, 3); for (const [x, y] of [[16, 28], [48, 16], [80, 28]]) hc(g, x, y, 5, GLD, 3); shine(g, 30, 48, 3, 6, .3); },
  qn_sparkle: g => { spark(g, 46, 48, 36, '#fff0a0', 5); spark(g, 46, 48, 16, '#fff', 0); spark(g, 80, 18, 10, PNK, 3); spark(g, 16, 80, 8, SKY, 3); },
  qn_cupcake: g => { path(g, 'M22 52L74 52L66 88L30 88Z', '#fff4d8'); for (const x of [34, 48, 62]) ln(g, [[x, 56], [x - (x - 48) * .2, 84]], '#e0c8a0', 3); path(g, 'M18 54C10 40 26 30 34 32C34 18 62 16 64 30C76 26 86 40 78 54Z', PNK); ov(g, 48, 22, 8, 7, '#ff9ad0', 4); hc(g, 48, 10, 6, RED, 4); for (const [x, y, c] of [[30, 44, SKY], [44, 38, GLD], [60, 42, '#fff'], [70, 48, SKY]]) R(g, x - 3, y - 1.5, 6, 3, c, 0, 1); },
  qn_teacup: g => { g.beginPath(); g.arc(76, 46, 11, -1.3, 1.3); g.lineWidth = 13; g.strokeStyle = ink; g.stroke(); g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke(); ov(g, 46, 82, 36, 7, '#ffd0e8'); path(g, 'M14 34L78 34C78 64 64 78 46 78C28 78 14 64 14 34Z', '#fff'); ov(g, 46, 34, 32, 7, '#a8602a', 4); heart(g, 46, 56, .55, PNK, 3); ln(g, [[34, 24], [30, 14], [36, 6]], '#fff', 4); ln(g, [[54, 22], [58, 12], [52, 4]], '#fff', 4); },
  qn_wand: g => { hl(g, [[22, 82], [56, 38]], '#fff4f8', 6); star(g, 62, 32, 22, GLD); star(g, 62, 32, 10, '#fff', 0); for (const [x, y, c] of [[24, 30, PNK], [86, 64, SKY], [40, 14, '#fff']]) spark(g, x, y, 7, c, 3); },
  qn_mush: g => { path(g, 'M36 52L60 52L64 86L32 86Z', '#fff4d8'); path(g, 'M10 56C10 18 86 18 86 56C70 62 26 62 10 56Z', '#e84a3a'); for (const [x, y, r] of [[30, 38, 6], [52, 30, 7], [70, 44, 5], [44, 48, 4]]) ov(g, x, y, r, r * .8, '#fff', 3); face(g, 48, 68, .5); },
  qn_book: g => { book(g, 48, 50, '#8a4ae0'); star(g, 48, 22, 9, GLD, 3); },
  // ---- May: Dacius Rage Birthday Extravaganza ----
  rf_cake: g => { R(g, 14, 56, 68, 32, '#7a3a1a', 5, 8); path(g, 'M14 62C22 72 30 62 38 74C46 62 54 74 62 62C70 72 78 62 82 62L82 58L14 58Z', '#e0302a', 4); flame(g, 32, 50, .55, '#ff8a1a', '#ffe27a'); flame(g, 50, 46, .7, '#ff5a1a', '#ffd24c'); flame(g, 66, 50, .55, '#ff8a1a', '#ffe27a'); for (const x of [26, 48, 70]) hc(g, x, 80, 3, GLD, 2); },
  rf_fury: g => { flame(g, 48, 70, 1.5, '#e04a1a', '#ffd24c'); face(g, 48, 66, .9, 'cross'); },
  rf_wing: g => { path(g, 'M18 30C34 14 64 18 74 34C84 50 78 70 62 74C48 78 40 66 30 62C14 56 8 40 18 30Z', '#c8201a'); path(g, 'M26 36C36 28 54 30 60 38', null, 4); for (const [x, y] of [[36, 50], [56, 56], [48, 40], [66, 46]]) hc(g, x, y, 2.5, '#ff8a6a', 0); hp(g, [[62, 74], [72, 72], [86, 88], [80, 92]], '#f4e8d0', 4); hc(g, 84, 90, 5, '#f4e8d0', 3); shine(g, 30, 34, 5, 3); },
  rf_pepper: g => { path(g, 'M30 22C46 22 60 30 64 48C68 66 76 80 84 86C60 90 30 76 24 50C20 36 22 24 30 22Z', '#e02a1a'); path(g, 'M28 24C24 14 32 8 40 12C46 14 44 22 38 24Z', '#3a8a2a', 4); hl(g, [[34, 12], [30, 4]], '#3a8a2a', 3); shine(g, 36, 38, 4, 9, -.4); },
  rf_umbrella: g => { hl(g, [[48, 30], [48, 78], [56, 86], [62, 78]], '#6a4a2a', 4); path(g, 'M8 46C10 14 86 14 88 46C80 40 74 40 68 46C62 40 54 40 48 46C42 40 34 40 28 46C22 40 14 40 8 46Z', '#c42a38'); for (const x of [28, 48, 68]) ln(g, [[48, 16], [x, 44]], '#8a1424', 3); hc(g, 48, 14, 4, GLD, 3); },
  rf_parcel: g => { R(g, 16, 36, 64, 50, '#fff4d8'); R(g, 10, 26, 76, 16, '#f0e0c0'); R(g, 42, 26, 12, 60, '#e04a1a', 4, 0); bowk(g, 48, 24, '#e04a1a', .8); face(g, 48, 62, .75, 'cross'); },
  rf_horns: g => { path(g, 'M16 62C20 80 76 80 80 62', null, 0); ln(g, [[14, 66], [48, 74], [82, 66]], ink, 14); ln(g, [[14, 66], [48, 74], [82, 66]], '#2a2436', 7); for (const d of [-1, 1]) { g.save(); g.translate(48 + d * 22, 62); g.scale(d, 1); path(g, 'M-8 6C-10 -14 -2 -32 14 -38C6 -26 6 -10 10 6Z', '#e0302a'); g.restore(); } spark(g, 48, 34, 9, GLD, 3); },
  // ---- June: The Great Grill-Off ----
  gr_grill: g => { for (const d of [-1, 1]) hl(g, [[48 + d * 10, 62], [48 + d * 26, 90]], '#4a4a54', 4); hl(g, [[48, 62], [48, 88]], '#4a4a54', 4); path(g, 'M12 44C12 72 30 80 48 80C66 80 84 72 84 44Z', '#e0302a'); ov(g, 48, 44, 36, 8, '#34343c'); for (const x of [26, 38, 50, 62]) ln(g, [[x, 38], [x + 8, 50]], '#9aa4b8', 3); flame(g, 34, 34, .3, '#ff8a1a', '#ffe27a'); flame(g, 58, 32, .35, '#ff8a1a', '#ffe27a'); shine(g, 24, 58, 3, 6, .3); },
  gr_sizzle: g => { flame(g, 48, 72, 1.4, '#ff5a1a', '#ffd24c'); for (const [x, y] of [[16, 26], [82, 32]]) { ln(g, [[x, y + 20], [x - 4, y + 10], [x + 4, y], [x, y - 10]], '#b8b0a8', 4); } },
  gr_burger: g => { path(g, 'M12 46C12 14 84 14 84 46Z', '#e0a050'); for (const [x, y] of [[30, 30], [48, 24], [64, 32], [40, 38]]) ov(g, x, y, 3, 1.8, '#fff4d8', 0); path(g, 'M10 46L86 46L80 54L70 50L60 56L48 50L36 56L26 50L16 54Z', '#5ac04a', 4); R(g, 12, 52, 72, 13, '#7a3a1a', 5, 6); hp(g, [[14, 62], [82, 62], [74, 72], [60, 66], [48, 74], [36, 66], [22, 72]], GLD, 4); path(g, 'M12 70L84 70C84 86 12 86 12 70Z', '#e0a050'); },
  gr_hotdog: g => { path(g, 'M8 50C8 36 88 36 88 50C88 66 8 66 8 50Z', '#c8201a'); path(g, 'M12 54C12 80 84 80 84 54C70 64 26 64 12 54Z', '#f0c070'); ln(g, [[16, 46], [26, 40], [36, 46], [46, 40], [56, 46], [66, 40], [78, 46]], GLD, 4); shine(g, 26, 66, 6, 2.5, 0); },
  gr_spatula: g => { hl(g, [[30, 88], [52, 50]], '#6a4a2a', 7); R(g, 42, 10, 40, 42, '#c8d0dc', 5, 4); for (const x of [52, 62, 72]) R(g, x - 2, 18, 4, 24, '#6a7080', 0, 2); shine(g, 50, 14, 4, 2, 0); },
  gr_sauce: g => { path(g, 'M32 40L64 40L70 86L26 86Z', '#e0302a'); R(g, 40, 22, 16, 20, '#e0302a', 5, 3); R(g, 42, 8, 12, 16, WHT, 5, 3); R(g, 30, 52, 36, 22, '#fff4d8', 4, 3); flame(g, 48, 70, .3, '#ff8a1a', '#ffe27a'); },
  gr_corn: g => { path(g, 'M30 84C16 64 24 30 46 12C66 30 72 66 58 84Z', '#ffd24c'); for (let y = 24; y < 80; y += 8) for (let x = 36; x < 62; x += 8) hc(g, x + (y % 16 ? 4 : 0), y, 2.5, '#f0a820', 0); path(g, 'M24 88C14 72 16 54 26 44C30 60 38 74 46 88Z', '#5ac04a', 4); path(g, 'M72 88C82 72 80 54 70 44C66 60 58 74 50 88Z', '#4aa83a', 4); },
  // ---- July: The Starfire Festival ----
  sf_rocket: g => { hl(g, [[48, 68], [48, 92]], '#c8905a', 4); path(g, 'M34 30L62 30L62 70L34 70Z', '#e0302a'); hp(g, [[34, 30], [48, 6], [62, 30]], '#fff'); R(g, 34, 44, 28, 8, '#3a5aff', 0, 0); hp(g, [[34, 58], [20, 74], [34, 70]], '#3a5aff', 4); hp(g, [[62, 58], [76, 74], [62, 70]], '#3a5aff', 4); star(g, 48, 58, 6, GLD, 2); },
  sf_star: g => { star(g, 48, 50, 40, '#ffe27a', 6); star(g, 48, 50, 18, '#fff', 0); shine(g, 36, 36, 5, 3); },
  sf_token: g => coin(g, 48, 46, 34, '#7ae0ff', () => star(g, 48, 46, 15, '#fff', 3)),
  sf_sparkler: g => { hl(g, [[18, 88], [52, 44]], '#9aa4b8', 4); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, r = i % 2 ? 22 : 34; ln(g, [[58 + Math.cos(a) * 8, 38 + Math.sin(a) * 8], [58 + Math.cos(a) * r, 38 + Math.sin(a) * r]], i % 3 ? '#ffe27a' : '#ff8a1a', 4); } spark(g, 58, 38, 12, '#fff', 3); },
  sf_burst: g => { for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, c = ['#ff4a4a', '#ffe27a', '#7ae0ff', '#ff9ad0'][i % 4]; ln(g, [[48 + Math.cos(a) * 12, 48 + Math.sin(a) * 12], [48 + Math.cos(a) * 38, 48 + Math.sin(a) * 38]], ink, 9); ln(g, [[48 + Math.cos(a) * 12, 48 + Math.sin(a) * 12], [48 + Math.cos(a) * 38, 48 + Math.sin(a) * 38]], c, 4); hc(g, 48 + Math.cos(a) * 42, 48 + Math.sin(a) * 42, 3.4, c, 2); } hc(g, 48, 48, 9, '#fff', 4); },
  sf_meteor: g => { for (const [o, c] of [[0, '#ff8a1a'], [10, '#ffe27a']]) hp(g, [[60 - o * .3, 26 + o * .3], [10, 86 - o * .6], [70 - o * .3, 44 - o * .3]], c, o ? 0 : 5); hc(g, 66, 32, 20, '#8a6a5a'); for (const [x, y, r] of [[60, 26, 5], [72, 38, 4], [70, 24, 3]]) hc(g, x, y, r, '#6a4a3a', 0); shine(g, 58, 22, 3, 2); },
  sf_goggles: g => { ln(g, [[8, 50], [88, 50]], ink, 14); ln(g, [[8, 50], [88, 50]], '#5a3420', 7); for (const x of [30, 66]) { hc(g, x, 48, 19, '#9aa4b8'); hc(g, x, 48, 13, '#7ae0ff', 4); shine(g, x - 5, 42, 4, 3); } R(g, 42, 44, 12, 8, '#9aa4b8', 4, 2); },
  // ---- August: The County Fair ----
  mw_ferris: g => { hl(g, [[48, 46], [26, 90]], '#c8d0dc', 4); hl(g, [[48, 46], [70, 90]], '#c8d0dc', 4); g.beginPath(); g.arc(48, 46, 34, 0, 7); g.lineWidth = 9; g.strokeStyle = ink; g.stroke(); g.lineWidth = 4; g.strokeStyle = '#c42030'; g.stroke(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ln(g, [[48, 46], [48 + Math.cos(a) * 34, 46 + Math.sin(a) * 34]], '#c8d0dc', 3); R(g, 48 + Math.cos(a) * 34 - 6, 46 + Math.sin(a) * 34 - 2, 12, 10, ['#ffd24c', SKY, PNK, '#4ab04a'][i % 4], 3, 3); } hc(g, 48, 46, 6, GLD, 3); },
  mw_fun: g => { hc(g, 48, 48, 38, '#ffd24c'); face(g, 48, 40, 1.4); for (const [x, y] of [[22, 54], [74, 54]]) ov(g, x, y, 7, 4, '#ff9ab0', 0); },
  mw_ticket: g => { path(g, 'M8 28L88 28L88 42C80 42 80 54 88 54L88 68L8 68L8 54C16 54 16 42 8 42Z', '#c42030'); g.setLineDash([4, 4]); ln(g, [[66, 32], [66, 64]], '#ffd24c', 3); g.setLineDash([]); star(g, 36, 48, 12, '#ffd24c', 3); },
  mw_cotton: g => { hl(g, [[48, 56], [48, 92]], '#f0e4c4', 4); for (const [x, y, r, c] of [[34, 40, 20, '#ff9ad0'], [60, 36, 22, '#ffb0d8'], [48, 22, 18, '#ff9ad0'], [48, 50, 16, '#ffb0d8']]) hc(g, x, y, r, c, 4); shine(g, 40, 16, 6, 4); },
  mw_popcorn: g => { for (const [x, y] of [[28, 30], [42, 22], [56, 24], [68, 32], [36, 38], [58, 36], [48, 32]]) hc(g, x, y, 9, '#fff8e0', 4); hp(g, [[18, 38], [78, 38], [70, 90], [26, 90]], '#fff'); for (const x of [28, 44, 60]) hp(g, [[x, 38], [x + 8, 38], [x + 5, 90], [x - 1, 90]], '#c42030', 0); hp(g, [[18, 38], [78, 38], [70, 90], [26, 90]], null); },
  mw_ribbon: g => { for (const d of [-1, 1]) hp(g, [[48 + d * 4, 54], [48 + d * 22, 90], [48 + d * 12, 84], [48 + d * 6, 92], [48 + d * -6, 56]], SKY, 4); hp(g, starPts(48, 40, 34, 12, .82), '#3a6ad8'); hc(g, 48, 40, 20, '#ffd24c'); star(g, 48, 40, 10, '#fff', 3); },
  mw_hammer: g => { hl(g, [[34, 46], [70, 88]], '#c8905a', 7); g.save(); g.translate(30, 32); g.rotate(-.7); R(g, -24, -14, 48, 28, '#c42030', 5, 7); R(g, -24, -14, 10, 28, '#fff', 4, 3); R(g, 14, -14, 10, 28, '#fff', 4, 3); g.restore(); },
  // ---- September: Recess Rumble ----
  rc_apple: g => { path(g, 'M48 28C58 20 84 20 84 50C84 76 64 90 48 82C32 90 12 76 12 50C12 20 38 20 48 28Z', '#e0302a'); hl(g, [[48, 28], [52, 10]], '#7a4a22', 4); path(g, 'M52 18C58 6 74 8 76 14C68 22 58 22 52 18Z', '#4ab04a', 4); shine(g, 30, 42, 6, 10, .3); },
  rc_star: g => { star(g, 48, 50, 40, '#ffd24c', 6); face(g, 48, 50, .8); },
  rc_pencil: g => { g.save(); g.translate(48, 48); g.rotate(-.8); R(g, -34, -10, 54, 20, '#ffd24c', 5, 2); ln(g, [[-34, -3], [20, -3]], '#f0a820', 3); R(g, -42, -10, 12, 20, '#ff9ab0', 5, 4); R(g, -34, -10, 6, 20, '#c8d0dc', 4, 0); hp(g, [[20, -10], [40, 0], [20, 10]], '#f0d8a8'); hp(g, [[33, -4], [40, 0], [33, 4]], ink, 0); g.restore(); },
  rc_ball: g => { hc(g, 48, 48, 38, '#e0302a', 6); path(g, 'M14 36C34 46 62 46 82 36', null, 4); path(g, 'M14 60C34 50 62 50 82 60', null, 4); shine(g, 34, 28, 9, 5); },
  rc_bag: g => { path(g, 'M30 26C30 8 66 8 66 26', null, 7); R(g, 18, 24, 60, 64, '#3a6ad8', 5, 14); R(g, 26, 54, 44, 26, '#2a4a9a', 4, 6); ln(g, [[30, 62], [66, 62]], '#ffd24c', 4); R(g, 44, 34, 8, 12, '#ffd24c', 3, 2); },
  rc_whistle: g => { hl(g, [[22, 22], [40, 46]], '#e0302a', 3); hc(g, 56, 58, 22, '#c8d0dc'); R(g, 54, 36, 34, 18, '#c8d0dc', 5, 3); hc(g, 56, 58, 7, '#4a4a54', 0); R(g, 18, 14, 10, 10, '#ffd24c', 3, 5); shine(g, 46, 50, 4, 3); },
  rc_bus: g => { R(g, 6, 26, 84, 46, '#ffb02e', 5, 10); for (const x of [14, 32, 50]) R(g, x, 34, 14, 14, '#9adfff', 4, 3); R(g, 68, 34, 16, 26, '#9adfff', 4, 3); ln(g, [[8, 56], [66, 56]], ink, 4); for (const x of [24, 70]) { hc(g, x, 74, 10, '#34343c'); hc(g, x, 74, 4, '#9aa4b8', 2); } hc(g, 86, 64, 3, '#fff8d0', 2); },
  // ---- October: Spooky Season ----
  hn_pumpkin: g => { R(g, 42, 8, 12, 16, '#4a8a3a', 4, 3); for (const [x, rx] of [[30, 20], [66, 20], [48, 22]]) ov(g, x, 56, rx, 32, '#ff8a1a'); hp(g, [[28, 46], [38, 38], [40, 50]], '#3a1e08', 0); hp(g, [[68, 46], [58, 38], [56, 50]], '#3a1e08', 0); hp(g, [[26, 62], [36, 70], [44, 64], [52, 70], [60, 64], [70, 62], [62, 78], [34, 78]], '#3a1e08', 0); hp(g, [[44, 52], [52, 52], [48, 58]], '#3a1e08', 0); },
  hn_ghost: g => { path(g, 'M18 86L18 44C18 10 78 10 78 44L78 86L68 78L58 88L48 78L38 88L28 78Z', '#f4f4ff'); ov(g, 38, 44, 5, 8, ink, 0); ov(g, 58, 44, 5, 8, ink, 0); ov(g, 48, 62, 6, 7, ink, 0); shine(g, 32, 26, 7, 4); },
  hn_candy: g => { for (const d of [-1, 1]) hp(g, [[48 + d * 18, 48], [48 + d * 40, 30], [48 + d * 36, 48], [48 + d * 40, 66]], '#8a4ae0', 4); ov(g, 48, 48, 22, 18, '#ff8a1a'); ln(g, [[36, 38], [58, 58]], '#fff', 4); ln(g, [[44, 34], [62, 50]], '#fff', 3); shine(g, 38, 40, 4, 3); },
  hn_bat: g => { for (const d of [-1, 1]) { g.save(); g.translate(48, 48); g.scale(d, 1); path(g, 'M6 -6C20 -24 34 -26 44 -16C38 -12 40 -4 42 2C34 -2 30 2 28 10C22 4 16 6 12 12C10 4 8 -2 6 -6Z', '#3a2a4a'); g.restore(); } ov(g, 48, 46, 13, 16, '#4a3a5a'); hp(g, [[38, 36], [36, 22], [44, 32]], '#4a3a5a', 4); hp(g, [[58, 36], [60, 22], [52, 32]], '#4a3a5a', 4); hc(g, 43, 44, 3, GLD, 0); hc(g, 53, 44, 3, GLD, 0); hp(g, [[44, 54], [46, 58], [48, 54]], '#fff', 0); hp(g, [[48, 54], [50, 58], [52, 54]], '#fff', 0); },
  hn_cauldron: g => { for (const [x, y, r] of [[36, 22, 7], [52, 14, 9], [62, 26, 6]]) hc(g, x, y, r, '#7ad86a', 4); ov(g, 48, 40, 34, 8, '#5aa04a'); path(g, 'M14 42C10 84 30 90 48 90C66 90 86 84 82 42Z', '#34343c'); for (const d of [-1, 1]) hl(g, [[48 + d * 30, 86], [48 + d * 34, 92]], '#34343c', 4); shine(g, 24, 60, 3, 8, 0); },
  hn_broom: g => { hl(g, [[82, 12], [36, 62]], '#a0703c', 6); path(g, 'M40 54L50 64C46 80 32 90 10 90C14 76 26 60 40 54Z', '#e0b850'); for (const [a, b] of [[[40, 62], [18, 86]], [[44, 66], [28, 88]]]) ln(g, [a, b], '#b88a30', 3); R(g, 38, 52, 14, 9, '#8a4ae0', 4, 2); },
  hn_moon: g => { path(g, 'M58 8C30 12 14 34 18 58C22 82 50 94 74 82C52 80 36 62 38 42C40 24 50 12 58 8Z', '#fff0a0'); for (const [x, y, r] of [[30, 46, 4], [40, 70, 3]]) hc(g, x, y, r, '#e8d070', 0); spark(g, 76, 32, 8, '#fff', 3); spark(g, 84, 60, 5, '#fff', 2); },
  // ---- November: The Great Gobble ----
  gb_leaf: g => { hl(g, [[48, 64], [52, 90]], '#7a4a22', 4); hp(g, [[48, 6], [56, 26], [74, 18], [70, 38], [90, 42], [72, 54], [80, 70], [56, 64], [48, 72], [40, 64], [16, 70], [24, 54], [6, 42], [26, 38], [22, 18], [40, 26]], '#e0602a'); for (const [x, y] of [[48, 18], [20, 46], [76, 46]]) ln(g, [[48, 62], [x, y]], '#b8401a', 3); },
  gb_thanks: g => { heart(g, 48, 50, 2.1, '#e0602a'); hp(g, [[62, 18], [72, 12], [80, 20], [76, 28], [84, 34], [72, 36], [66, 30]], '#e0b850', 4); ln(g, [[64, 32], [56, 40]], '#7a4a22', 3); shine(g, 30, 36, 6, 4); },
  gb_pie: g => { ov(g, 48, 60, 40, 22, '#c8783a'); ov(g, 48, 54, 38, 18, '#e8a050'); hp(g, [[48, 54], [86, 52], [80, 70]], '#a0402a', 4); for (let i = 0; i < 9; i++) { const a = Math.PI + i * .4; hc(g, 48 + Math.cos(a) * 34, 56 + Math.sin(a) * 16, 4, '#f0c070', 2); } ov(g, 30, 50, 8, 4, '#fff', 3); },
  gb_corn: g => { path(g, 'M36 84C22 64 28 30 48 12C68 30 74 64 60 84Z', '#e8a020'); const C = ['#c8402a', '#ffd24c', '#8a4ae0', '#e8a020', '#fff4d8']; for (let y = 24, i = 0; y < 80; y += 8) for (let x = 40; x < 60; x += 7) hc(g, x + (y % 16 ? 3 : 0), y, 3, C[i++ % 5], 0); for (const d of [-1, 1]) path(g, `M48 88C${48 + d * 30} 80 ${48 + d * 34} 60 ${48 + d * 24} 46C${48 + d * 22} 64 ${48 + d * 14} 78 48 88Z`, '#e8d080', 4); },
  gb_acorn: g => { path(g, 'M26 46C26 76 40 88 48 90C56 88 70 76 70 46Z', '#c8783a'); path(g, 'M18 48C16 26 80 26 78 48Z', '#7a4a22'); for (const x of [30, 42, 54, 66]) ln(g, [[x, 32], [x + 2, 46]], '#5a3414', 3); hl(g, [[48, 28], [52, 14]], '#5a3414', 4); shine(g, 36, 60, 4, 8, 0); },
  gb_cornucopia: g => { path(g, 'M8 82C20 82 36 86 52 70C64 58 66 40 66 30L26 36C30 56 22 72 8 82Z', '#c8905a'); for (const y of [44, 56]) ln(g, [[y - 18, y - 4], [y + 8, y - 8]], '#a0703c', 3); hc(g, 54, 26, 12, '#e0302a', 4); hc(g, 74, 30, 11, '#ff8a1a', 4); for (const [x, y] of [[68, 16], [76, 20], [72, 12]]) hc(g, x, y, 5, '#8a4ae0', 3); hp(g, [[80, 42], [90, 36], [88, 50]], '#e0b850', 4); },
  gb_mug: g => { g.beginPath(); g.arc(72, 56, 12, -1.3, 1.3); g.lineWidth = 14; g.strokeStyle = ink; g.stroke(); g.lineWidth = 6; g.strokeStyle = '#c8783a'; g.stroke(); R(g, 18, 32, 54, 56, '#c8783a', 5, 8); ov(g, 45, 34, 25, 6, '#a0502a', 4); for (const y of [50, 70]) ln(g, [[20, y], [70, y]], '#a0603a', 4); hl(g, [[52, 34], [64, 6]], '#a0582a', 4); ln(g, [[32, 24], [28, 14], [34, 6]], '#fff', 4); },
});

// ---- the merchants: (x, y) is the ground under them, k the scale (about 44 tall at 1), t the clock ----
// head: face, duck, frog or turkey. hair: [style, colour]. hat: [shape, colour, colour]. bits: extra drawing in their units.
const VEND = {
  twobeard: { head: 'face', skin: '#f2c8a4', coat: '#3a7ad8', trim: '#ffd24c', hair: ['braids', '#ffe27a'], hat: ['viking', '#9aa4b8', '#f0e4c4'] },
  love: { head: 'frog', skin: '#6ac04a', coat: '#8a1438', trim: '#ffd24c', hat: ['top', '#3c1830', '#e0305a'], bits: 'monocle' },
  irish: { head: 'duck', skin: '#ffe14a', coat: '#2c9a4a', trim: '#ffd24c', beard: '#ff7a2a', hat: ['top', '#2c9a4a', '#ffd24c'] },
  queen: { head: 'face', skin: '#f2c8a4', coat: '#ff9ad0', trim: '#fff', hair: ['bun', '#c8c8d0'], bits: 'teacup' },
  ragefest: { head: 'face', skin: '#e8b08a', coat: '#4a6a4a', trim: '#c42a38', hair: ['curl', '#6a3a1e'], hat: ['horns', '#e8d8b0', '#e8d8b0'], bits: 'scarf' },
  grill: { head: 'face', skin: '#e8a47a', coat: '#fff', trim: '#e0302a', hair: ['short', '#3a2a1e'], beard: 'stache', hat: ['chef', '#fff', '#fff'], bits: 'spatula' },
  starfire: { head: 'face', skin: '#f2c8a4', coat: '#f4f8ff', trim: '#3a5aff', hair: ['wild', '#f4f4ff'], hat: ['goggles', '#5a3420', '#7ae0ff'] },
  midway: { head: 'face', skin: '#e8b08a', coat: '#c42030', trim: '#ffd24c', hair: ['long', '#d8502a'], hat: ['top', '#1d1420', '#c42030'] },
  recess: { head: 'duck', skin: '#ffd84a', coat: '#3a6ad8', trim: '#fff', hat: ['cap', '#e0302a', '#e0302a'], bits: 'whistle' },
  haunt: { head: 'duck', skin: '#e8e8f4', coat: '#2a2436', trim: '#c42030', hair: ['slick', '#24202c'], bits: 'cape' },
  gobble: { head: 'turkey', skin: '#a8603a', coat: '#e0b850', trim: '#c8402a', hair: ['bun', '#e8e8ee'], bits: 'glasses' },
};
export function vendor(g, x, y, k, t, ev) {
  const V = VEND[ev]; if (!V) return;
  g.save(); g.translate(x, y + Math.sin(t * 1.5) * .4 * k); g.scale(k, k); g.lineJoin = g.lineCap = 'round';
  const P = (d, c, w = 1.6) => { const p = new Path2D(d); if (c) { g.fillStyle = c; g.fill(p); } if (w) { g.lineWidth = w; g.strokeStyle = INK; g.stroke(p); } };
  const C = (cx, cy, r, c, w = 1.4) => { g.beginPath(); g.arc(cx, cy, r, 0, 7); if (c) { g.fillStyle = c; g.fill(); } if (w) { g.lineWidth = w; g.strokeStyle = INK; g.stroke(); } };
  const E = (cx, cy, rx, ry, c, w = 1.4, r = 0) => { g.beginPath(); g.ellipse(cx, cy, rx, ry, r, 0, 7); if (c) { g.fillStyle = c; g.fill(); } if (w) { g.lineWidth = w; g.strokeStyle = INK; g.stroke(); } };
  const L = (pts, c, w) => { g.beginPath(); pts.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
  if (V.bits === 'cape') P('M-14 0C-16 -14 -14 -24 -8 -27L8 -27C14 -24 16 -14 14 0Z', '#c42030');
  if (V.head === 'turkey') for (let i = 0; i < 7; i++) { const a = -Math.PI + .25 + i * .45; E(Math.cos(a) * 12, -18 + Math.sin(a) * 12, 3.4, 9, ['#c8402a', '#e0b850', '#8a5226'][i % 3], 1.2, a + Math.PI / 2); }
  P('M-11 0C-12 -14 -10 -24 -6 -26L6 -26C10 -24 12 -14 11 0Z', V.coat); // coat
  P('M-1.6 -26L1.6 -26L1.6 0L-1.6 0Z', V.trim, 0); for (const b of [-20, -14, -8]) C(0, b, 1, V.trim === '#fff' ? '#e0302a' : '#fff', .5);
  const hy = -33, wob = Math.sin(t * 1.2) * .6;
  if (V.head === 'frog') { E(0, hy + 1, 10, 7.5, V.skin); for (const s of [-1, 1]) { C(s * 5, hy - 5, 3.6, V.skin); C(s * 5, hy - 5, 2.4, '#fff', .8); C(s * 5 + .6, hy - 5, 1.2, INK, 0); } L([[-5, hy + 3], [0, hy + 5], [5, hy + 3]], INK, 1.2); }
  else if (V.head === 'duck') { C(0, hy, 8, V.skin); E(7.5, hy + 2, 5, 2.4, '#ff8a1a', 1.2); C(2.6, hy - 2, 1.3, INK, 0); C(-3, hy - 2, 1.3, INK, 0); }
  else if (V.head === 'turkey') { C(0, hy, 7, V.skin); hpU(g, [[5, hy], [10, hy + 2], [5, hy + 3]], '#ffb02e'); P(`M4 ${hy + 3}C7 ${hy + 6} 6 ${hy + 10} 3 ${hy + 9}C2 ${hy + 7} 3 ${hy + 5} 4 ${hy + 3}Z`, '#e0302a', 1); C(2.5, hy - 1.5, 1.1, INK, 0); C(-2.5, hy - 1.5, 1.1, INK, 0); }
  else { C(0, hy, 8, V.skin); C(-2.8, hy, 1.1, INK, 0); C(2.8, hy, 1.1, INK, 0); g.beginPath(); g.arc(0, hy + 2.4, 2.6, .3, 2.84); g.lineWidth = 1; g.strokeStyle = INK; g.stroke(); E(-5, hy + 2.6, 1.6, 1, 'rgba(255,120,120,.45)', 0); E(5, hy + 2.6, 1.6, 1, 'rgba(255,120,120,.45)', 0); }
  const [hs, hc2] = V.hair || [];
  if (hs === 'braids') { for (const s of [-1, 1]) { L([[s * 7, hy - 2], [s * 9, hy + 8], [s * 8, hy + 16]], INK, 4.4); L([[s * 7, hy - 2], [s * 9, hy + 8], [s * 8, hy + 16]], hc2, 2.6); } P(`M-8 ${hy - 1}C-8 ${hy - 9} 8 ${hy - 9} 8 ${hy - 1}C4 ${hy - 4} -4 ${hy - 4} -8 ${hy - 1}Z`, hc2, 1.2); }
  if (hs === 'bun') { C(0, hy - 9, 4, hc2, 1.2); P(`M-8 ${hy - 1}C-8 ${hy - 9} 8 ${hy - 9} 8 ${hy - 1}C4 ${hy - 5} -4 ${hy - 5} -8 ${hy - 1}Z`, hc2, 1.2); }
  if (hs === 'curl' || hs === 'short' || hs === 'slick') P(`M-8 ${hy - 1}C-9 ${hy - 10} 9 ${hy - 10} 8 ${hy - 1}C${hs === 'slick' ? '2 ' + (hy - 6) + ' 0 ' + (hy - 3) : '4 ' + (hy - 5) + ' -4 ' + (hy - 5)} -8 ${hy - 1}Z`, hc2, 1.2);
  if (hs === 'long') P(`M-8 ${hy}C-10 ${hy - 12} 10 ${hy - 12} 8 ${hy}L9 ${hy + 9}C6 ${hy + 9} 7 ${hy + 2} 6 ${hy - 3}C2 ${hy - 6} -2 ${hy - 6} -6 ${hy - 3}C-7 ${hy + 2} -6 ${hy + 9} -9 ${hy + 9}Z`, hc2, 1.2);
  if (hs === 'wild') for (let i = 0; i < 7; i++) { const a = Math.PI + .2 + i * .46; C(Math.cos(a) * 8, hy + Math.sin(a) * 8, 3.4, hc2, 1); }
  if (V.beard === 'stache') P(`M-5 ${hy + 2.2}C-3 ${hy + .6} -1 ${hy + 1} 0 ${hy + 2}C1 ${hy + 1} 3 ${hy + .6} 5 ${hy + 2.2}C3 ${hy + 4} 1 ${hy + 3} 0 ${hy + 2.6}C-1 ${hy + 3} -3 ${hy + 4} -5 ${hy + 2.2}Z`, '#3a2a1e', .8);
  else if (V.beard) P(`M-7 ${hy + 1}C-6 ${hy + 12} 6 ${hy + 12} 7 ${hy + 1}C3 ${hy + 5} -3 ${hy + 5} -7 ${hy + 1}Z`, V.beard, 1.2);
  if (V.bits === 'monocle') { C(5, hy - 5, 3, null, 1.2); L([[8, hy - 4], [9, hy + 4]], GLD, .8); }
  if (V.bits === 'glasses') { for (const s of [-1, 1]) C(s * 2.6, hy - 1.5, 2.2, null, .9); }
  if (V.bits === 'scarf') { P(`M-6 ${hy + 6}L6 ${hy + 6}L6 ${hy + 9}L-6 ${hy + 9}Z`, V.trim, 1); P(`M3 ${hy + 8}L6 ${hy + 18}L2 ${hy + 18}Z`, V.trim, 1); }
  if (V.bits === 'cape') { P(`M-9 ${hy + 7}L-7 ${hy - 4}L-3 ${hy + 5}Z`, '#c42030', 1); P(`M9 ${hy + 7}L7 ${hy - 4}L3 ${hy + 5}Z`, '#c42030', 1); }
  if (V.bits === 'whistle') { L([[-4, hy + 6], [0, -16], [4, hy + 6]], '#e0302a', .8); E(0, -15, 2.4, 1.6, '#c8d0dc', .8); }
  // arms, one waving, and what they hold
  for (const s of [-1, 1]) { const ex = s * 15, ey = s > 0 ? -28 + wob * 4 : -12; L([[s * 9, -22], [ex, ey]], INK, 4.6); L([[s * 9, -22], [ex, ey]], V.coat, 2.8); C(ex, ey, 2, V.head === 'face' ? V.skin : V.head === 'frog' ? V.skin : '#ff8a1a', 1); }
  if (V.bits === 'teacup') { E(-15, -15.5, 3.4, 1, '#fff', .8); P('M-18.5 -16L-11.5 -16C-11.5 -12 -13 -11 -15 -11C-17 -11 -18.5 -12 -18.5 -16Z', '#fff', 1); }
  if (V.bits === 'spatula') { L([[-15, -12], [-17, -22]], '#6a4a2a', 1.6); P('M-20 -22L-14 -22L-14 -28L-20 -28Z', '#c8d0dc', 1); }
  if (V.hat) { g.save(); g.translate(0, hy - (V.head === 'turkey' ? 5 : 6)); g.scale(.95, .95); hatK(g, 1, ...V.hat); g.restore(); }
  g.restore();
}
function hpU(g, pts, c) { g.beginPath(); pts.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = 1; g.strokeStyle = INK; g.stroke(); }

// ---- hats: drawn with the brim's middle at (0, 0), half as wide as a champion's head (8.6 units) ----
export function hatK(g, k, shape, c, c2) {
  const S = (pts, col, w = 1.2) => { g.beginPath(); pts.forEach(([a, b], i) => i ? g.lineTo(a * k, b * k) : g.moveTo(a * k, b * k)); g.closePath(); if (col) { g.fillStyle = col; g.fill(); } if (w) { g.strokeStyle = INK; g.lineWidth = w * k; g.lineJoin = 'round'; g.stroke(); } };
  const O = (x, y, rx, ry, col, w = 1.1, a0 = 0, a1 = 7) => { g.beginPath(); g.ellipse(x * k, y * k, rx * k, ry * k, 0, a0, a1); if (a1 < 7) g.closePath(); if (col) { g.fillStyle = col; g.fill(); } if (w) { g.strokeStyle = INK; g.lineWidth = w * k; g.stroke(); } };
  const Ln = (pts, col, w) => { g.beginPath(); pts.forEach(([a, b], i) => i ? g.lineTo(a * k, b * k) : g.moveTo(a * k, b * k)); g.lineCap = g.lineJoin = 'round'; g.lineWidth = (w + 1.2) * k; g.strokeStyle = INK; g.stroke(); g.lineWidth = w * k; g.strokeStyle = col; g.stroke(); };
  const pts5 = (x, y, r) => starPts(x, y, r);
  switch (shape) {
    case 'cone': S([[-6.5, 0], [6.5, 0], [1, -15]], c); Ln([[-3.6, -5], [4.2, -6]], c2, .9); Ln([[-1.4, -10], [2.6, -10.6]], c2, .9); O(1, -15.5, 2.2, 2.2, c2); break;
    case 'viking': for (const s of [-1, 1]) S([[s * 6, -3], [s * 12, -7], [s * 13, -13], [s * 10, -9], [s * 6.5, -6]], c2); O(0, 0, 8, 7, c, 1.2, Math.PI, 0); S([[-8.4, -1.4], [8.4, -1.4], [8.4, 1], [-8.4, 1]], c, 1); break;
    case 'crown': S([[-6.5, 0], [6.5, 0], [7.5, -7], [3.5, -3.6], [0, -8.5], [-3.5, -3.6], [-7.5, -7]], c); O(0, -2, 1.3, 1.3, c2, .7); break;
    case 'wings': O(0, 0, 7.4, 6, c, 1.2, Math.PI, 0); for (const s of [-1, 1]) S([[s * 6, -3], [s * 13, -11], [s * 12, -5], [s * 14, -4], [s * 7.5, 0]], c2); break;
    case 'horns': for (const s of [-1, 1]) S([[s * 3, 0], [s * 7, 0], [s * 8, -9], [s * 5, -5]], c); break;
    case 'headband': Ln([[-7.6, 0], [0, -1.6], [7.6, 0]], c, 1.4); for (const s of [-1, 1]) { Ln([[s * 4, -1], [s * 6, -7]], INK, .3); g.save(); g.translate(s * 6.2 * k, -8.4 * k); g.scale(k * .15, k * .15); g.beginPath(); g.moveTo(0, 14); g.bezierCurveTo(-24, -2, -18, -22, -6, -20); g.bezierCurveTo(-2, -19, 0, -15, 0, -12); g.bezierCurveTo(0, -15, 2, -19, 6, -20); g.bezierCurveTo(18, -22, 24, -2, 0, 14); g.fillStyle = c2; g.fill(); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); g.restore(); } break;
    case 'halo': O(0, -6, 7, 2, null, 0); g.save(); g.globalAlpha = .35; O(0, -6, 9, 3.4, c, 0); g.restore(); g.beginPath(); g.ellipse(0, -6 * k, 7 * k, 2 * k, 0, 0, 7); g.lineWidth = 2.6 * k; g.strokeStyle = INK; g.stroke(); g.lineWidth = 1.4 * k; g.strokeStyle = c; g.stroke(); break;
    case 'bow': for (const s of [-1, 1]) S([[s * 1, -2], [s * 8, -7], [s * 8, 1]], c); O(0, -2.4, 2, 2, c2); break;
    case 'flower': Ln([[-7.6, 0], [7.6, 0]], '#4aa84a', 1.2); for (const x of [-5.5, 0, 5.5]) { for (let i = 0; i < 5; i++) { const a = i * 1.257; O(x + Math.cos(a) * 1.8, -1.6 + Math.sin(a) * 1.8, 1.5, 1.5, c, .6); } O(x, -1.6, 1, 1, c2, .5); } break;
    case 'tiara': S([[-6, 0], [6, 0], [5, -3], [2.5, -2.5], [0, -6], [-2.5, -2.5], [-5, -3]], c); O(0, -3, 1.2, 1.2, c2, .6); break;
    case 'top': O(0, 0, 9.6, 2.4, c); S([[-5.6, 0], [5.6, 0], [5.6, -12], [-5.6, -12]], c); S([[-5.6, -1.4], [5.6, -1.4], [5.6, -4], [-5.6, -4]], c2, .8); O(0, -12, 5.6, 1.4, c, 1); break;
    case 'beanie': O(0, 0, 7.6, 7.6, c, 1.2, Math.PI, 0); S([[-8, 0], [8, 0], [8, -2.6], [-8, -2.6]], c2); O(0, -8.4, 2.4, 2.4, c2); break;
    case 'cap': O(0, 0, 7.4, 6.4, c, 1.2, Math.PI, 0); S([[3, -1], [14, -1], [14, 1], [3, 1]], c2 || c); O(-1, -6.4, 1, 1, c2 || c, .6); break;
    case 'chef': S([[-5.6, 0], [5.6, 0], [5.6, -4], [-5.6, -4]], c); for (const x of [-4, 0, 4]) O(x, -7, 3.6, 3.6, c); break;
    case 'bandana': O(0, 0, 7.6, 6, c, 1.2, Math.PI, 0); S([[-7, -.5], [-13, 2], [-12, -3]], c2); for (const [x, y] of [[-2, -3], [3, -4]]) O(x, y, .8, .8, c2, 0); break;
    case 'goggles': Ln([[-7.6, -1], [7.6, -1]], c, 1.4); for (const x of [-3.4, 3.4]) { O(x, -1.6, 2.8, 2.8, '#9aa4b8', .9); O(x, -1.6, 1.8, 1.8, c2, .6); } break;
    case 'boater': O(0, 0, 11, 2.4, c); S([[-6, 0], [6, 0], [6, -5], [-6, -5]], c); S([[-6, -1], [6, -1], [6, -2.8], [-6, -2.8]], c2, .7); O(0, -5, 6, 1.4, c, .9); break;
    case 'witch': O(0, 0, 11, 2.6, c); S([[-6.4, 0], [6.4, 0], [3, -10], [9, -17], [-1, -12]], c); S([[-6, -1], [6, -1], [5.2, -3.4], [-5.2, -3.4]], c2, .7); break;
    case 'pilgrim': O(0, 0, 10, 2.4, c); S([[-6, 0], [6, 0], [5, -11], [-5, -11]], c); S([[-5.8, -1.2], [5.8, -1.2], [5.6, -3.8], [-5.6, -3.8]], INK, 0); S([[-1.8, -1], [1.8, -1], [1.8, -4], [-1.8, -4]], c2, .7); break;
    case 'cowboy': S([[-12, -1], [-8, 1], [8, 1], [12, -1], [9, -3], [-9, -3]], c); S([[-6, -2], [6, -2], [5, -9], [0, -7.5], [-5, -9]], c); S([[-6, -2.4], [6, -2.4], [5.8, -4.2], [-5.8, -4.2]], c2, .7); break;
    default: S(pts5(0, -5, 5), c);
  }
}
// what sits on a champion's chest, in champion units (chest is about -18 to -4)
function chestK(g, k, kind, c) {
  const S = (pts, col, w = 1) => { g.beginPath(); pts.forEach(([a, b], i) => i ? g.lineTo(a * k, b * k) : g.moveTo(a * k, b * k)); g.closePath(); g.fillStyle = col; g.fill(); if (w) { g.strokeStyle = INK; g.lineWidth = w * k; g.lineJoin = 'round'; g.stroke(); } };
  const D = (x, y, r, col, w = .7) => { g.beginPath(); g.arc(x * k, y * k, r * k, 0, 7); g.fillStyle = col; g.fill(); if (w) { g.strokeStyle = INK; g.lineWidth = w * k; g.stroke(); } };
  g.fillStyle = c;
  if (kind === 'stripes') for (const y of [-15, -10.5, -6]) g.fillRect(-6.2 * k, y * k, 12.4 * k, 1.6 * k);
  else if (kind === 'bowtie') { S([[0, -16], [-4.5, -18.5], [-4.5, -13.5]], c); S([[0, -16], [4.5, -18.5], [4.5, -13.5]], c); D(0, -16, 1.2, c); }
  else if (kind === 'heart') { g.save(); g.translate(0, -11 * k); g.scale(k * .22, k * .22); g.beginPath(); g.moveTo(0, 14); g.bezierCurveTo(-24, -2, -18, -22, -6, -20); g.bezierCurveTo(-2, -19, 0, -15, 0, -12); g.bezierCurveTo(0, -15, 2, -19, 6, -20); g.bezierCurveTo(18, -22, 24, -2, 0, 14); g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); g.restore(); }
  else if (kind === 'buttons') for (const y of [-15, -11, -7]) D(0, y, 1.2, c);
  else if (kind === 'star') S(starPts(0, -11, 4.2), c);
  else if (kind === 'sash') S([[-6, -17], [-3, -17], [6, -6], [3, -6]], c);
  else if (kind === 'scarf') { S([[-6, -18.5], [6, -18.5], [6, -15.5], [-6, -15.5]], c); S([[2, -16], [5, -16], [6, -8], [3, -8]], c); }
  else if (kind === 'badge') { D(-3, -13, 2.4, c); S(starPts(-3, -13, 1.6), '#fff', 0); }
  else if (kind === 'collar') { S([[-7, -18], [-9, -30], [-3, -19]], c); S([[7, -18], [9, -30], [3, -19]], c); }
}

for (const [ev, e] of Object.entries(EV)) {
  HI_DRAW[e.face] = g => vendor(g, 48, 93, 1.6, .6, ev);
  for (const [id, , , body, trim, hs, hc1, hc2, ck, cc] of e.suits) HOL.suits[id] = { tint: [body, trim], wear(g, k) { chestK(g, k, ck, cc); g.save(); g.translate(0, -28.6 * k); hatK(g, k, hs, hc1, hc2); g.restore(); } };
  const dhat = (sh, a, b) => (g, k) => { g.save(); g.translate(5 * k, -24.6 * k); g.scale(.72, .72); hatK(g, k, sh, a, b); g.restore(); };
  HOL.ducks['hat_' + ev] = { c: null, wear: dhat(...e.theme.hat) };
  const [tb, ...th] = e.theme.toy, [bb, ...bh] = e.theme.bits;
  HOL.ducks['toy_' + ev] = { c: tb, wear: dhat(...th) };
  HOL.ducks['snow_' + ev] = { c: bb, wear: dhat(...bh) };
  for (const [id, , , , body, hs, h1, h2, prop] of e.bosses) {
    const hat = dhat(hs, h1, h2);
    HOL.ducks[id] = { c: body, wear(g, k) {
      g.beginPath(); g.moveTo(3 * k, -24.4 * k); g.lineTo(9 * k, -22.6 * k); g.lineCap = 'round'; g.lineWidth = 1.8 * k; g.strokeStyle = INK; g.stroke(); // a cross brow
      hat(g, k); if (prop) g.drawImage(iconCanvas(prop), 6 * k, -17 * k, 12 * k, 12 * k);
    } };
  }
}

// ---- what drifts down the screen while an event is on. No state: every bit's place comes from the clock ----
const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const FALL = {
  confetti: { n: 46, sp: 34, cols: ['#ff5a7a', '#ffd24c', '#5affc8', '#5ab4ff', '#8a4ae0'], draw: (g, i, r) => { g.rotate(r * 3); g.fillRect(-3, -1.6, 6, 3.2); } },
  hearts: { n: 26, sp: 22, cols: ['#ff7ab8', '#e84a7a', '#ffd0e0'], draw: g => { g.beginPath(); g.moveTo(0, 4); g.bezierCurveTo(-7, -1, -5, -6, -2, -6); g.bezierCurveTo(-1, -6, 0, -5, 0, -4); g.bezierCurveTo(0, -5, 1, -6, 2, -6); g.bezierCurveTo(5, -6, 7, -1, 0, 4); g.fill(); } },
  clovers: { n: 24, sp: 20, cols: ['#4ab04a', '#7ad86a', '#ffd24c'], draw: (g, i) => { if (i % 3 === 2) { g.beginPath(); g.arc(0, 0, 3, 0, 7); g.fill(); return; } for (let a = 0; a < 3; a++) { g.beginPath(); g.arc(Math.cos(a * 2.09) * 2.6, Math.sin(a * 2.09) * 2.6, 2.4, 0, 7); g.fill(); } } },
  sparkles: { n: 30, sp: 12, cols: ['#fff0a0', '#ffd0f0', '#ffffff'], draw: (g, i, r) => { const s = 2.5 + Math.sin(r * 5) * 1.5; g.beginPath(); g.moveTo(0, -s * 2); g.lineTo(s * .5, 0); g.lineTo(0, s * 2); g.lineTo(-s * .5, 0); g.closePath(); g.moveTo(-s * 2, 0); g.lineTo(0, s * .5); g.lineTo(s * 2, 0); g.lineTo(0, -s * .5); g.closePath(); g.fill(); } },
  embers: { n: 34, sp: -26, cols: ['#ff8a1a', '#ffd24c', '#ff4a1a'], draw: g => { g.beginPath(); g.arc(0, 0, 1.8, 0, 7); g.fill(); } },
  smoke: { n: 14, sp: -12, cols: ['rgba(220,220,230,.35)', 'rgba(200,200,210,.3)'], draw: (g, i) => { g.beginPath(); g.arc(0, 0, 8 + i % 4 * 3, 0, 7); g.fill(); } },
  stars: { n: 26, sp: 16, cols: ['#ffe27a', '#ff6a6a', '#7ae0ff', '#ffffff'], draw: (g, i, r) => { g.rotate(r); g.beginPath(); starPts(0, 0, 4).forEach(([a, b], j) => j ? g.lineTo(a, b) : g.moveTo(a, b)); g.closePath(); g.fill(); } },
  paper: { n: 18, sp: 18, cols: ['#ffffff', '#fff4c8', '#ffd24c'], draw: (g, i, r) => { g.rotate(r * 2); g.fillRect(-4, -5, 8, 10); g.fillStyle = 'rgba(90,140,220,.7)'; g.fillRect(-3, -2, 6, .8); g.fillRect(-3, 1, 6, .8); } },
  leaves: { n: 26, sp: 20, cols: ['#e0602a', '#e0a02a', '#c8402a', '#a8703c'], draw: (g, i, r) => { g.rotate(r * 2.4); g.beginPath(); g.ellipse(0, 0, 5, 2.6, 0, 0, 7); g.fill(); } },
};
export function fall(g, W, H, t, kind) {
  const F = FALL[kind]; if (calm || !F) return; const n = Math.min(F.n, W * H / 9000 | 0), up = F.sp < 0;
  for (let i = 0; i < n; i++) {
    const s = Math.abs(F.sp) * (.7 + (i * 37 % 23) / 30), y0 = (i * 61.7 + t * s) % (H + 30), y = up ? H + 10 - y0 : y0 - 15,
      x = ((i * 97.3 + Math.sin(t * .7 + i) * 24 + t * 6) % (W + 20) + W + 20) % (W + 20) - 10, r = t * .8 + i;
    g.save(); g.translate(x, y); g.globalAlpha = kind === 'embers' ? .5 + .4 * Math.sin(t * 3 + i) : .85; g.fillStyle = F.cols[i % F.cols.length]; F.draw(g, i, r); g.restore();
  }
  g.globalAlpha = 1;
}
