// Pictures of the relics, drawn at 96px, and the "you found a relic" row for result screens.
import { hp, hc, hl } from './art.js';
import { RELICS, FAMS, RAR, relicDesc } from './relics.js';

const ink = '#1b0d06';
const ov = (g, x, y, rx, ry, c, w = 5, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, 7); if (c) { g.fillStyle = c; g.fill(); } if (w) { g.lineWidth = w; g.strokeStyle = ink; g.stroke(); } };
const R = (g, x, y, w, h, c, lw = 5, r = 6) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); if (c) { g.fillStyle = c; g.fill(); } if (lw) { g.lineWidth = lw; g.strokeStyle = ink; g.stroke(); } };
const shine = (g, x, y, rx = 7, ry = 4, rot = -.5) => ov(g, x, y, rx, ry, 'rgba(255,255,255,.7)', 0, rot);
// A guitar pedal: box, knobs, switch. k: what is on its face.
const pedal = (g, c, k) => { R(g, 24, 14, 48, 70, c); for (const x of [36, 48, 60]) { hc(g, x, 27, 5, '#2a2a30', 3); } R(g, 30, 40, 36, 14, 'rgba(255,255,255,.85)', 0, 3); k(g); hc(g, 48, 70, 8, '#d8dee6', 4); hl(g, [[18, 34], [10, 34]], '#8a94a2', 5); hl(g, [[78, 34], [86, 34]], '#8a94a2', 5); };
const line = (g, pts, c, w = 4) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.lineCap = g.lineJoin = 'round'; g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
const bottle = (g, c, cap, label) => { hp(g, [[36, 34], [40, 24], [56, 24], [60, 34], [64, 44], [64, 86], [32, 86], [32, 44]], c); R(g, 40, 10, 16, 14, cap, 4, 3); R(g, 33, 50, 30, 24, label, 3, 2); };

const DRAW = {
  fuzz: g => pedal(g, '#e8402a', g => line(g, [[33, 47], [38, 42], [42, 52], [47, 42], [52, 52], [57, 42], [63, 47]], '#e8402a', 3)),
  delay: g => pedal(g, '#3a8ae0', g => { [0, 1, 2].forEach(i => { g.globalAlpha = 1 - i * .3; hc(g, 37 + i * 11, 47, 4.5 - i, '#24467a', 0); }); g.globalAlpha = 1; }),
  wah: g => { hp(g, [[8, 70], [88, 58], [88, 78], [8, 88]], '#2a2a30'); hp(g, [[14, 52], [84, 24], [88, 40], [18, 70]], '#8a5ab8'); for (let i = 0; i < 5; i++) line(g, [[24 + i * 13, 56 - i * 5], [28 + i * 13, 64 - i * 5]], '#4a2a78', 5); shine(g, 30, 50); },
  pick: g => { g.beginPath(); g.moveTo(48, 86); g.bezierCurveTo(30, 74, 12, 34, 22, 20); g.bezierCurveTo(32, 8, 64, 8, 74, 20); g.bezierCurveTo(84, 34, 66, 74, 48, 86); g.fillStyle = '#2aa07a'; g.fill(); g.lineWidth = 6; g.strokeStyle = ink; g.stroke(); for (const [a, b] of [[41, 32], [55, 32], [41, 46], [55, 46]]) hc(g, a, b, 8, '#8af0b8', 0); line(g, [[48, 48], [52, 62]], '#8af0b8', 4); shine(g, 30, 26); },
  vinyl: g => { hc(g, 48, 48, 39, '#24242c'); for (const r of [31, 25, 19]) hc(g, 48, 48, r, null, 1.5); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 5; g.beginPath(); g.arc(48, 48, 28, 3.6, 4.5); g.stroke(); hc(g, 48, 48, 13, '#5ad8ff', 4); hc(g, 48, 48, 3, ink, 0); for (let i = 0; i < 3; i++) { const a = i * 1.05; line(g, [[78 - Math.cos(a) * 11, 78 - Math.sin(a) * 11], [78 + Math.cos(a) * 11, 78 + Math.sin(a) * 11]], '#bfeeff', 4); } },
  tongs: g => { hl(g, [[48, 12], [30, 50], [36, 84]], '#f2c03a', 8); hl(g, [[48, 12], [66, 50], [60, 84]], '#f2c03a', 8); hc(g, 48, 13, 8, '#ffe27a'); },
  skewer: g => { hl(g, [[14, 84], [84, 12]], '#c4ccd6', 4); ov(g, 32, 66, 12, 10, '#c8582a', 5, -.8); ov(g, 45, 52, 10, 11, '#4cc040', 5, -.8); ov(g, 57, 40, 12, 10, '#e8a830', 5, -.8); ov(g, 70, 26, 10, 9, '#e8402a', 5, -.8); shine(g, 30, 60, 4, 3); shine(g, 55, 35, 4, 3); },
  chips: g => { hp(g, [[18, 40], [78, 40], [72, 88], [24, 88]], '#c88a50'); R(g, 32, 54, 32, 20, '#fff4d8', 3, 3); hp(g, [[16, 40], [26, 18], [40, 26], [52, 12], [62, 26], [76, 20], [80, 40]], '#8a5a32'); line(g, [[30, 34], [36, 28]], '#c88a50'); line(g, [[54, 32], [58, 24]], '#c88a50'); line(g, [[39, 68], [48, 58], [57, 68]], '#e8402a', 4); },
  pepper: g => { bottle(g, '#e8402a', '#2a2a30', '#fff4d8'); g.beginPath(); g.arc(48, 62, 8, Math.PI, 0); g.lineTo(56, 71); g.lineTo(52, 68); g.lineTo(48, 71); g.lineTo(44, 68); g.lineTo(40, 71); g.closePath(); g.fillStyle = '#c8302a'; g.fill(); hc(g, 45, 62, 1.8, '#fff', 0); hc(g, 51, 62, 1.8, '#fff', 0); line(g, [[38, 46], [38, 46]], 'rgba(255,255,255,.7)', 6); },
  cooler: g => { R(g, 12, 38, 72, 46, '#3a8ae0'); R(g, 8, 24, 80, 18, '#f4f4f4'); g.beginPath(); g.arc(48, 24, 16, Math.PI, 0); g.lineWidth = 6; g.strokeStyle = ink; g.stroke(); R(g, 40, 38, 16, 11, '#c4ccd6', 4, 2); for (const x of [26, 70]) line(g, [[x - 7, 66], [x + 7, 66]], '#bfe4ff', 5); },
  mug: g => { g.beginPath(); g.arc(70, 52, 14, -1.4, 1.4); g.lineWidth = 15; g.strokeStyle = ink; g.stroke(); g.lineWidth = 7; g.strokeStyle = '#fff4d8'; g.stroke(); R(g, 18, 28, 50, 58, '#fff4d8'); ov(g, 43, 30, 22, 7, '#6a3a1e', 4); hp(g, [[43, 44], [47, 54], [57, 55], [49, 62], [52, 72], [43, 66], [34, 72], [37, 62], [29, 55], [39, 54]], '#f2a83a', 3); line(g, [[34, 18], [38, 10]], '#d8d0c4'); line(g, [[50, 18], [54, 8]], '#d8d0c4'); },
  thermos: g => { R(g, 32, 26, 32, 62, '#24467a', 5, 8); R(g, 34, 8, 28, 22, '#c4ccd6', 5, 5); hc(g, 48, 56, 11, '#ffe27a', 3); hc(g, 53, 52, 9, '#24467a', 0); shine(g, 38, 40, 3, 8, 0); },
  beans: g => { for (const [x, y, r] of [[34, 60, -.6], [62, 64, .5], [48, 34, 0]]) { ov(g, x, y, 14, 20, '#7a4622', 5, r); g.save(); g.translate(x, y); g.rotate(r); line(g, [[0, -15], [-4, -4], [4, 5], [0, 15]], '#3a1e0c', 4); g.restore(); } hp(g, [[42, 14], [48, 2], [54, 14]], '#ff7a1a', 4); },
  grinder: g => { hp(g, [[28, 46], [68, 46], [74, 88], [22, 88]], '#8a5a32'); R(g, 34, 62, 28, 16, '#c88a50', 4, 3); hc(g, 48, 70, 3, '#f2c03a', 0); hp(g, [[30, 46], [36, 26], [60, 26], [66, 46]], '#c4ccd6'); hl(g, [[48, 24], [48, 14], [76, 14]], '#8a94a2', 5); hc(g, 78, 12, 6, '#e8402a', 4); },
  siphon: g => { hp(g, [[22, 10], [74, 10], [56, 42], [40, 42]], '#f4ece0'); hp(g, [[30, 18], [66, 18], [54, 36], [42, 36]], '#7a4622', 0); g.beginPath(); g.moveTo(40, 44); g.bezierCurveTo(10, 62, 22, 90, 48, 90); g.bezierCurveTo(74, 90, 86, 62, 56, 44); g.closePath(); g.fillStyle = '#d8f0ff'; g.fill(); g.lineWidth = 5; g.strokeStyle = ink; g.stroke(); g.beginPath(); g.ellipse(48, 74, 23, 13, 0, 0, Math.PI); g.lineTo(25, 72); g.fillStyle = '#6a3a1e'; g.fill(); R(g, 34, 39, 28, 8, '#c88a50', 4, 3); shine(g, 32, 64, 3, 8, .3); },
  keys: g => { hc(g, 32, 30, 17, null, 12); g.beginPath(); g.arc(32, 30, 17, 0, 7); g.lineWidth = 5; g.strokeStyle = '#f2c03a'; g.stroke(); hl(g, [[42, 42], [76, 78]], '#d8dee6', 8); hl(g, [[64, 66], [72, 58]], '#d8dee6', 5); hl(g, [[72, 74], [80, 66]], '#d8dee6', 5); R(g, 12, 50, 26, 34, '#4a525c', 5, 8); hc(g, 25, 60, 4, '#e8402a', 0); hc(g, 25, 73, 4, '#c4ccd6', 0); },
  dice: g => { line(g, [[30, 34], [48, 6], [66, 44]], ink, 5); for (const [x, y, c, r] of [[10, 34, '#e86aa8', -.1], [48, 44, '#5ad8ff', .12]]) { g.save(); g.translate(x + 19, y + 19); g.rotate(r); R(g, -19, -19, 38, 38, c, 5, 9); for (const [a, b] of [[-9, -9], [9, 9], [0, 0], [9, -9], [-9, 9]]) hc(g, a, b, 3.6, '#fff', 0); g.restore(); } },
  freshy: g => { line(g, [[48, 22], [48, 4]], ink, 5); hp(g, [[48, 14], [66, 38], [58, 38], [76, 60], [56, 60], [56, 64], [84, 78], [12, 78], [40, 64], [40, 60], [20, 60], [38, 38], [30, 38]], '#3aa04a'); R(g, 40, 78, 16, 12, '#8a5a32', 5, 2); line(g, [[40, 52], [56, 52]], '#8af09a', 4); line(g, [[32, 70], [64, 70]], '#8af09a', 4); },
  quiver: g => { for (const [x, c] of [[30, '#e8402a'], [46, '#3a8ae0'], [62, '#ffd04a']]) { hl(g, [[x + 4, 40], [x, 18]], '#c88a50', 5); hp(g, [[x - 10, 18], [x + 9, 16], [x + 5, 5], [x - 5, 6]], c, 4); } hp(g, [[24, 36], [72, 36], [64, 90], [32, 90]], '#8a5a32'); hp(g, [[25, 46], [71, 46], [69, 57], [27, 57]], '#f2c03a', 4); },
  hubcap: g => { hc(g, 48, 48, 39, '#f2c03a'); hc(g, 48, 48, 29, '#c88a20', 3); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 - .5; g.save(); g.translate(48, 48); g.rotate(a); hp(g, [[-5, -8], [5, -8], [8, -30], [-8, -30]], '#ffe27a', 3); g.restore(); } hc(g, 48, 48, 10, '#fff4b0', 4); shine(g, 28, 26, 9, 5); },
};
const cache = new Map();
export function relicImg(id, size = 52) {
  if (!cache.has(id)) { const c = document.createElement('canvas'); c.width = c.height = 96; DRAW[id](c.getContext('2d')); cache.set(id, c.toDataURL()); }
  return `<img class="ic hi" src="${cache.get(id)}" width="${size}" height="${size}" alt="">`;
}
export const relicFrame = id => `--rc:${RAR[RELICS[id].rar][1]}`;
export const pips = (n, max = 5) => `<span class="pips">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
// What addRelic() gave back, as a row for a result screen.
export function relicRow(f) {
  const r = RELICS[f.id];
  return `<div class="ucard found"><span class="rel" style="${relicFrame(f.id)}">${relicImg(f.id, 48)}</span><div><b>${f.gold ? `${r.name} again` : f.fresh ? 'New relic: ' + r.name : `${r.name} is now level ${f.lv}`}</b><br><small>${f.gold ? `It's maxed out, so it's worth ${f.gold} Golden Ducks.` : relicDesc(f.id, f.lv)}. <b style="color:${FAMS[r.fam].col}">${FAMS[r.fam].name}</b></small></div></div>`;
}
