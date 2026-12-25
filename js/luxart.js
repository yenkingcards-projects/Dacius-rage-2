// The Treasury: ornate, expensive Duck shop pieces. Yard art for the five decorations and the two royal suits.
// Drawing only. art.js calls DRAW[t] for each decoration, and HOL.suits for what champions wear.
import { DRAW, HOL } from './art.js';

const INK = '#20140c', LINE = 'rgba(32,20,12,.6)';
const GOLD = '#f2c040', GOLD_L = '#fff0a0', GOLD_D = '#b07a1e', MARBLE = '#ece6d8', MARBLE_D = '#c8beac';
const RUBY = '#e8304a', SAPPHIRE = '#3a7ae8', EMERALD = '#26c070', AMETHYST = '#a050e8', WATER = '#5ab8e8';

const dot = (g, x, y, r, c, line = INK, lw = 1) => { g.beginPath(); g.arc(x, y, Math.max(.1, r), 0, 7); if (c) { g.fillStyle = c; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } };
const oval = (g, x, y, rx, ry, c, line = INK, lw = 1) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); if (c) { g.fillStyle = c; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } };
const shape = (g, pts, c, line = INK, lw = 1.1) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); if (c) { g.fillStyle = c; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke(); } };
// A cut gem: a diamond with a lit facet.
function gem(g, x, y, r, c) {
  shape(g, [[x, y - r], [x + r * .8, y], [x, y + r], [x - r * .8, y]], c, INK, .9);
  shape(g, [[x, y - r], [x + r * .8, y], [x, y]], 'rgba(255,255,255,.45)', null);
}
// A four-point sparkle.
function spark(g, x, y, r) {
  g.fillStyle = '#fff';
  g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * .22, y - r * .22); g.lineTo(x + r, y); g.lineTo(x + r * .22, y + r * .22); g.lineTo(x, y + r); g.lineTo(x - r * .22, y + r * .22); g.lineTo(x - r, y); g.lineTo(x - r * .22, y - r * .22); g.closePath(); g.fill();
}
const goldFill = (g, x, y, r) => { const gr = g.createRadialGradient(x - r * .35, y - r * .45, r * .1, x, y, r * 1.1); gr.addColorStop(0, GOLD_L); gr.addColorStop(.55, GOLD); gr.addColorStop(1, GOLD_D); return gr; };
// A gold rim drawn round the top of a cyl.
function rim(p, u, v, r, h, w = 2.2) { const [x, y] = p.P(u, v, h), rx = r * 32 * 1.41; p.g.strokeStyle = GOLD_D; p.g.lineWidth = w + 1.4; p.g.beginPath(); p.g.ellipse(x, y, rx, rx / 2, 0, 0, 7); p.g.stroke(); p.g.strokeStyle = GOLD; p.g.lineWidth = w; p.g.stroke(); }
// A crown of points with a gem on each, centred at (x, y) = the band's middle.
function crown(g, x, y, w, h, gems) {
  const n = gems.length, pts = [[x - w, y + h * .4], [x - w, y - h * .75]];
  for (let i = 1; i < n * 2; i++) { const px = x - w + w * i / n; pts.push([px, i % 2 ? y - h * .1 : y - h * .75]); }
  pts.push([x + w, y - h * .75], [x + w, y + h * .4]);
  shape(g, pts, GOLD, INK, 1.1);
  g.fillStyle = GOLD_L; g.fillRect(x - w + 1, y - h * .05, w * 2 - 2, h * .2);
  for (let i = 0; i <= n; i++) dot(g, x - w + 2 * w * i / n, y - h * .8, h * .13, GOLD_L, INK, .7);
  gems.forEach((c, i) => gem(g, x - w + 2 * w * (i + .5) / n, y + h * .12, h * .2, c));
}
// A round clock face drawn flat on a wall: sx is the wall's slope (+.5 front-left, -.5 front-right).
function clockFace(g, x, y, r, sx) {
  g.save(); g.translate(x, y); g.transform(1, sx, 0, 1, 0, 0);
  dot(g, 0, 0, r + 2, GOLD, INK, 1.2); dot(g, 0, 0, r, '#fbf7ec', INK, .8);
  g.fillStyle = INK; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.fillRect(Math.cos(a) * r * .78 - .6, Math.sin(a) * r * .78 - .6, 1.2, 1.2); }
  g.strokeStyle = INK; g.lineCap = 'round'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r * .62); g.moveTo(0, 0); g.lineTo(r * .45, r * .1); g.stroke(); g.lineCap = 'butt';
  dot(g, 0, 0, 1.3, GOLD_D, null);
  g.restore();
}

Object.assign(DRAW, {
  // Royal Treasure Hoard: an open chest spilling coins, a crown on the pile.
  lx_hoard(p) {
    const g = p.g;
    p.flat(.08, .08, .84, .84, 0, 'rgba(240,192,64,.35)', null);
    const coins = [[.18, .78], [.82, .22], [.85, .7], [.25, .3], [.6, .86], [.12, .55]];
    for (const [u, v] of coins) { const [x, y] = p.P(u, v, 1); oval(g, x, y, 4.2, 2.1, GOLD, INK, .8); oval(g, x, y - 1.6, 4.2, 2.1, GOLD_L, INK, .8); }
    // the lid, thrown back
    { const a = p.P(.22, .3, 14), b = p.P(.78, .3, 14), c = p.P(.78, .12, 28), d = p.P(.22, .12, 28); shape(g, [a, b, c, d], '#7a2a18', LINE); shape(g, [p.P(.22, .3, 14), p.P(.3, .3, 14), p.P(.3, .14, 26.5), p.P(.22, .12, 28)], GOLD, LINE, .8); shape(g, [p.P(.7, .3, 14), p.P(.78, .3, 14), p.P(.78, .12, 28), p.P(.7, .14, 26.5)], GOLD, LINE, .8); }
    p.box(.22, .3, .56, .44, 0, 14, '#8a3220', { top: '#3a1208' });
    for (const u of [.24, .48, .72]) p.qL(u, u + .06, .74, 0, 14, GOLD, LINE);
    p.qR(.32, .38, .78, 0, 14, GOLD, LINE); p.qR(.62, .68, .78, 0, 14, GOLD, LINE);
    { const [x, y] = p.P(.5, .74, 9); shape(g, [[x - 3, y - 3.5], [x + 3, y - 2], [x + 3, y + 3.5], [x - 3, y + 2]], GOLD_L, INK, .9); dot(g, x, y, 1, INK, null); }
    // a heap of coins over the brim
    const [cx, cy] = p.P(.5, .52, 14);
    g.beginPath(); g.ellipse(cx, cy, 17, 9, 0, Math.PI, 0); g.fillStyle = goldFill(g, cx, cy - 4, 17); g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke();
    for (const [dx, dy] of [[-10, -2], [-4, -6], [3, -7], [9, -3], [-1, -1], [6, -1], [-7, -5]]) { oval(g, cx + dx, cy + dy, 3.4, 1.7, GOLD_L, GOLD_D, .8); }
    gem(g, cx - 12, cy - 1, 3, EMERALD); gem(g, cx + 12, cy - 2, 3, SAPPHIRE); gem(g, cx + 5, cy - 6, 2.6, AMETHYST);
    // a little crown on top
    crown(g, cx - 2, cy - 12, 7, 8, [RUBY, SAPPHIRE, RUBY]);
    spark(g, cx + 9, cy - 16, 3.6); spark(g, cx - 14, cy - 8, 2.4);
  },

  // Grand Clock Tower: marble and gold, a clock on each face, a blue bell roof.
  lx_clock(p) {
    const g = p.g;
    p.box(.12, .12, .76, .76, 0, 7, MARBLE_D, { top: MARBLE });
    p.box(.16, .16, .68, .68, 7, 9, GOLD, { top: GOLD_L });
    p.box(.24, .24, .52, .52, 9, 66, MARBLE, { right: MARBLE_D, top: '#f6f2e8' });
    // fluted columns at the front corners
    for (const [u, v] of [[.24, .76], [.76, .76], [.76, .24]]) p.cyl(u, v, .06, 9, 66, '#f6f2e8');
    for (const h of [30, 64]) p.box(.22, .22, .56, .56, h, h + 3, GOLD, { top: GOLD_L });
    // tall arched windows below the clock
    for (const [side, a] of [['L', .36], ['R', .36]]) { const f = side === 'L' ? p.qL : p.qR; f(a, a + .28, .76, 12, 26, '#2a3a6a', LINE); f(a + .03, a + .25, .76, 13, 25, '#5a7ae0', null); }
    // clock faces
    { const [x, y] = p.P(.5, .76, 48); clockFace(g, x, y, 7.5, .5); }
    { const [x, y] = p.P(.76, .5, 48); clockFace(g, x, y, 7.5, -.5); }
    // belfry and roof
    p.box(.2, .2, .6, .6, 67, 70, GOLD, { top: GOLD_L });
    p.pyramid(.2, .2, .6, .6, 70, 22, '#3a5ac8');
    { const [x, y] = p.P(.5, .5, 70); g.strokeStyle = GOLD; g.lineWidth = 1.4; for (const [u, v] of [[.2, .8], [.8, .8], [.8, .2]]) { const [a, b] = p.P(u, v, 70); g.beginPath(); g.moveTo(a, b); g.lineTo(x, y - 22); g.stroke(); } }
    { const [x, y] = p.P(.5, .5, 92); g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 9); g.stroke(); dot(g, x, y - 1, 3.4, goldFill(g, x, y - 1, 3.4)); gem(g, x, y - 11, 3, RUBY); spark(g, x + 6, y - 12, 3); }
    for (const [u, v] of [[.2, .8], [.8, .8], [.8, .2]]) { const [x, y] = p.P(u, v, 70); gem(g, x, y - 1, 2.2, SAPPHIRE); }
  },

  // Crystal Gazebo: six white columns under a glass dome with gold ribs.
  lx_gazebo(p) {
    const g = p.g;
    p.cyl(1, 1, .9, 0, 4, MARBLE_D, MARBLE);
    p.cyl(1, 1, .78, 4, 8, MARBLE, '#f6f2e8');
    rim(p, 1, 1, .78, 8, 1.6);
    const cols = [0, 1, 2, 3, 4, 5].map(i => { const a = i * Math.PI / 3 + Math.PI / 6; return [1 + Math.cos(a) * .62, 1 + Math.sin(a) * .62]; });
    const depth = ([u, v]) => u + v, back = cols.filter(c => depth(c) <= 2), front = cols.filter(c => depth(c) > 2);
    const column = ([u, v]) => { p.cyl(u, v, .07, 8, 46, '#f8f4ec'); p.cyl(u, v, .1, 44, 48, GOLD, GOLD_L); p.cyl(u, v, .1, 8, 10, GOLD, GOLD_L); };
    back.sort((a, b) => depth(a) - depth(b)).forEach(column);
    // a velvet bench inside
    p.box(.8, .8, .4, .4, 8, 13, '#8a1438', { top: '#c42a5a' });
    front.sort((a, b) => depth(a) - depth(b)).forEach(column);
    // the dome
    const [x, y] = p.P(1, 1, 48), rx = .78 * 32 * 1.41;
    g.beginPath(); g.moveTo(x - rx, y); g.bezierCurveTo(x - rx, y - 30, x + rx, y - 30, x + rx, y); g.ellipse(x, y, rx, rx / 2, 0, 0, Math.PI); g.closePath();
    const gl = g.createLinearGradient(x - rx, y - 30, x + rx, y); gl.addColorStop(0, 'rgba(210,240,255,.65)'); gl.addColorStop(.5, 'rgba(150,215,255,.42)'); gl.addColorStop(1, 'rgba(110,170,230,.55)');
    g.fillStyle = gl; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke();
    g.strokeStyle = GOLD; g.lineWidth = 1.5;
    for (const t of [-.66, -.33, 0, .33, .66]) { g.beginPath(); g.moveTo(x + t * rx, y + Math.sqrt(1 - t * t) * rx / 2 * .9); g.quadraticCurveTo(x + t * rx * .9, y - 22, x, y - 22.5); g.stroke(); }
    rim(p, 1, 1, .78, 48, 2.6);
    g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(x - rx * .45, y - 12, 4, 9, -.6, 0, 7); g.fill();
    // finial
    g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y - 22); g.lineTo(x, y - 32); g.stroke();
    dot(g, x, y - 25, 3.4, goldFill(g, x, y - 25, 3.4)); gem(g, x, y - 35, 3.4, AMETHYST);
    spark(g, x + rx * .6, y - 14, 3.4); spark(g, x - 7, y - 38, 2.6);
  },

  // Gilded Duck Fountain: three marble basins, gold rims, a gold duck on top that spouts water.
  lx_fountain(p) {
    const g = p.g;
    p.cyl(1, 1, .88, 0, 11, MARBLE, WATER);
    rim(p, 1, 1, .88, 11, 2.6);
    { const [x, y] = p.P(1, 1, 11); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; for (const r of [.45, .7]) { g.beginPath(); g.ellipse(x, y, r * 38, r * 19, 0, .2, 2.6); g.stroke(); } }
    // gems set into the front of the big basin
    for (const [u, v, c] of [[1.62, 1.62, RUBY], [1.1, 1.85, SAPPHIRE], [1.85, 1.1, EMERALD]]) { const [x, y] = p.P(u, v, 5.5); gem(g, x, y, 2.8, c); }
    p.cyl(1, 1, .16, 11, 30, MARBLE, '#f6f2e8');
    p.cyl(1, 1, .2, 13, 16, GOLD, GOLD_L);
    p.cyl(1, 1, .52, 30, 36, MARBLE, WATER);
    rim(p, 1, 1, .52, 36, 2);
    p.cyl(1, 1, .09, 36, 48, MARBLE, '#f6f2e8');
    p.cyl(1, 1, .26, 48, 52, GOLD, WATER);
    rim(p, 1, 1, .26, 52, 1.6);
    // water falling from the middle basin into the big one
    { const [x, y] = p.P(1, 1, 36); g.lineCap = 'round'; for (const [dx, len] of [[-22, 22], [-8, 26], [8, 26], [22, 22]]) { g.strokeStyle = 'rgba(90,184,232,.85)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + dx, y + Math.abs(dx) * .12 + 4); g.quadraticCurveTo(x + dx * 1.2, y + 8, x + dx * 1.25, y + len); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1; g.stroke(); } g.lineCap = 'butt'; }
    // the gold duck
    const [x, y] = p.P(1, 1, 52);
    oval(g, x, y - 7, 9, 6.5, goldFill(g, x, y - 8, 9), INK, 1.2);
    shape(g, [[x - 8, y - 9], [x - 13, y - 13], [x - 8, y - 5]], GOLD, INK, 1);
    dot(g, x + 5, y - 17, 5.4, goldFill(g, x + 5, y - 18, 5.4), INK, 1.2);
    shape(g, [[x + 9.5, y - 18], [x + 15, y - 17], [x + 9.5, y - 15]], '#ff9a2a', INK, 1);
    dot(g, x + 6.2, y - 18.6, 1, INK, null);
    crown(g, x + 5, y - 23, 4.6, 5, [RUBY, SAPPHIRE]);
    // its spout arcs into the middle basin
    g.lineCap = 'round'; g.strokeStyle = 'rgba(90,184,232,.9)'; g.lineWidth = 2.6; g.beginPath(); g.setLineDash([5, 2.5]); g.moveTo(x + 15, y - 17); g.quadraticCurveTo(x + 34, y - 30, x + 30, y + 6); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1; g.stroke(); g.setLineDash([]); g.lineCap = 'butt';
    for (const [dx, dy] of [[32, 9], [27, 10], [30, 4], [34, 7]]) dot(g, x + dx, y + dy, 1.1, 'rgba(160,220,255,.9)', null);
    spark(g, x - 14, y - 22, 3.2); spark(g, x + 36, y - 14, 2.4);
  },

  // Sunspire Palace, the crown jewel: a marble palace on a gold-trimmed terrace, three towers with
  // pennants, a red carpet to its door and a golden onion dome under a radiant sun spire.
  lx_palace(p) {
    const g = p.g;
    // terrace with a gold band and a sapphire stud on each face
    p.box(.05, .05, 2.9, 2.9, 0, 7, MARBLE_D, { top: MARBLE });
    p.qL(.05, 2.95, 2.95, 4, 6, GOLD, LINE); p.qR(.05, 2.95, 2.95, 4, 6, GOLD, LINE);
    for (const u of [.5, 2.5]) { const [x, y] = p.P(u, 2.95, 5); gem(g, x, y, 2.2, SAPPHIRE); }
    for (const v of [.5, 2.5]) { const [x, y] = p.P(2.95, v, 5); gem(g, x, y, 2.2, SAPPHIRE); }
    // garden squares and a reflecting pool on the front corner
    for (const [u, v] of [[.15, 2.3], [2.3, .15]]) p.flat(u, v, .55, .55, 7.05, '#5ab04a', LINE);
    p.flat(2.35, 2.35, .52, .52, 7.05, WATER, LINE);
    { const [x, y] = p.P(2.61, 2.61, 7); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(x - 4, y - 1, 6, 1.6, 0, 0, 7); g.fill(); }
    // a tower: marble drum, gold bands, a ruby onion dome and a flying pennant
    const tower = (u, v, flag) => {
      p.cyl(u, v, .27, 7, 58, MARBLE, '#f6f2e8');
      rim(p, u, v, .27, 27, 2.6); p.cyl(u, v, .31, 55, 59, GOLD, GOLD_L);
      const [x, y] = p.P(u, v, 59), r = .27 * 32 * 1.41;
      for (const dy of [14, 30, 44]) { const [wx, wy] = p.P(u, v, 7 + dy); g.fillStyle = '#2a3e7a'; g.beginPath(); g.ellipse(wx, wy - 3, 2.2, 4, 0, 0, 7); g.fill(); g.strokeStyle = GOLD_D; g.lineWidth = .9; g.stroke(); }
      g.beginPath(); g.moveTo(x - r, y); g.bezierCurveTo(x - r * 1.35, y - 10, x - 3, y - 14, x, y - 22); g.bezierCurveTo(x + 3, y - 14, x + r * 1.35, y - 10, x + r, y); g.closePath();
      const gr = g.createLinearGradient(x - r, 0, x + r, 0); gr.addColorStop(0, '#ff6a7a'); gr.addColorStop(.45, RUBY); gr.addColorStop(1, '#8a1428'); g.fillStyle = gr; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.1; g.stroke();
      g.strokeStyle = GOLD; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y + 2); g.quadraticCurveTo(x, y - 12, x, y - 21); g.stroke();
      g.strokeStyle = INK; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x, y - 22); g.lineTo(x, y - 38); g.stroke();
      if (flag) shape(g, [[x, y - 38], [x + 15, y - 34], [x + 11, y - 32], [x + 15, y - 30], [x, y - 31]], flag, INK, .9);
      dot(g, x, y - 23, 2, GOLD_L, INK, .7);
    };
    tower(.4, .4, null);
    tower(2.6, .4, SAPPHIRE);
    tower(.4, 2.6, EMERALD);
    // the main hall
    p.box(.8, .8, 1.4, 1.4, 7, 37, MARBLE, { right: MARBLE_D, top: '#f6f2e8' });
    // gold pilasters and tall arched sapphire windows on both faces
    for (const u of [.82, 1.24, 1.76, 2.12]) p.qL(u, u + .06, 2.2, 7, 37, GOLD, LINE);
    for (const v of [.82, 1.24, 1.76, 2.12]) p.qR(v, v + .06, 2.2, 7, 37, GOLD, LINE);
    const arch = (a, b, c, d, col) => { shape(g, [a, b, [ (b[0] + c[0]) / 2, Math.min(b[1], c[1]) - 4 ], c, d], col, INK, .9); };
    for (const v of [.98, 1.92]) { const A = p.P(2.2, v, 12), B = p.P(2.2, v, 28), C = p.P(2.2, v + .16, 28), D = p.P(2.2, v + .16, 12); arch(A, B, C, D, '#3a6ac8'); }
    for (const v of [1.4]) { const A = p.P(2.2, v, 12), B = p.P(2.2, v, 28), C = p.P(2.2, v + .2, 28), D = p.P(2.2, v + .2, 12); arch(A, B, C, D, '#3a6ac8'); }
    for (const u of [.98, 1.92]) { const A = p.P(u, 2.2, 12), B = p.P(u, 2.2, 28), C = p.P(u + .16, 2.2, 28), D = p.P(u + .16, 2.2, 12); arch(A, B, C, D, '#4a7ad8'); }
    // the grand door, framed in gold, with banners either side
    { const A = p.P(1.36, 2.2, 7), B = p.P(1.36, 2.2, 26), C = p.P(1.64, 2.2, 26), D = p.P(1.64, 2.2, 7); shape(g, [A, B, [(B[0] + C[0]) / 2, B[1] - 2], C, D], GOLD, INK, 1.1);
      const a = p.P(1.4, 2.2, 7), b = p.P(1.4, 2.2, 23), c = p.P(1.6, 2.2, 23), d = p.P(1.6, 2.2, 7); shape(g, [a, b, [(b[0] + c[0]) / 2, b[1] - 2], c, d], '#7a1a20', INK, .9);
      const [kx, ky] = p.P(1.5, 2.2, 26); gem(g, kx, ky - 3, 2.6, RUBY); }
    for (const u of [1.14, 1.8]) { p.qL(u, u + .12, 2.2, 16, 34, '#c4202a', LINE); const [bx, by] = p.P(u + .06, 2.2, 28); crown(g, bx, by, 3.2, 3.6, [GOLD_L]); }
    // red carpet down to the terrace edge, lined with gold lamps
    p.flat(1.4, 2.2, .2, .75, 7.06, '#c4202a', LINE);
    p.flat(1.4, 2.2, .025, .75, 7.07, GOLD, null); p.flat(1.575, 2.2, .025, .75, 7.07, GOLD, null);
    for (const [u, v] of [[1.3, 2.5], [1.7, 2.5], [1.3, 2.85], [1.7, 2.85]]) { p.cyl(u, v, .035, 7, 17, '#4a3a2a'); const [lx, ly] = p.P(u, v, 19); dot(g, lx, ly, 2.6, GOLD_L, INK, .8); }
    // cornice, upper storey and its cornice
    p.box(.74, .74, 1.52, 1.52, 37, 40, GOLD, { top: GOLD_L });
    p.box(1, 1, 1, 1, 40, 54, MARBLE, { right: MARBLE_D, top: '#f6f2e8' });
    for (const u of [1.15, 1.45, 1.75]) { const A = p.P(u, 2, 43), B = p.P(u, 2, 51), C = p.P(u + .1, 2, 51), D = p.P(u + .1, 2, 43); arch(A, B, C, D, '#3a6ac8'); }
    for (const v of [1.15, 1.45, 1.75]) { const A = p.P(2, v, 43), B = p.P(2, v, 51), C = p.P(2, v + .1, 51), D = p.P(2, v + .1, 43); arch(A, B, C, D, '#2a5ab8'); }
    p.box(.95, .95, 1.1, 1.1, 54, 57, GOLD, { top: GOLD_L });
    for (const [u, v] of [[.95, 2.05], [2.05, 2.05], [2.05, .95]]) { const [x, y] = p.P(u, v, 57); dot(g, x, y - 2, 2.6, goldFill(g, x, y - 2, 2.6)); }
    // the golden onion dome
    const [x, y] = p.P(1.5, 1.5, 57), r = .5 * 32 * 1.41;
    g.beginPath(); g.moveTo(x - r, y); g.bezierCurveTo(x - r * 1.4, y - 22, x - 8, y - 30, x, y - 46); g.bezierCurveTo(x + 8, y - 30, x + r * 1.4, y - 22, x + r, y); g.ellipse(x, y, r, r / 2, 0, 0, Math.PI); g.closePath();
    { const gr = g.createLinearGradient(x - r, 0, x + r, 0); gr.addColorStop(0, GOLD_L); gr.addColorStop(.4, GOLD); gr.addColorStop(1, GOLD_D); g.fillStyle = gr; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke(); }
    g.strokeStyle = GOLD_D; g.lineWidth = 1.2;
    for (const t of [-.6, -.2, .2, .6]) { g.beginPath(); g.moveTo(x + t * r, y + Math.sqrt(1 - t * t) * r / 2 * .9); g.bezierCurveTo(x + t * r * 1.35, y - 18, x + t * 6, y - 30, x, y - 45); g.stroke(); }
    // a band of gems round the dome's waist
    [[-.62, RUBY], [-.21, EMERALD], [.21, SAPPHIRE], [.62, AMETHYST]].forEach(([t, c]) => gem(g, x + t * r * 1.12, y - 13 + Math.abs(t) * 4, 2.8, c));
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(x - r * .55, y - 16, 3.5, 9, -.35, 0, 7); g.fill();
    // the sun spire: a gold rod, a radiant sun and a great diamond on top
    g.strokeStyle = INK; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y - 46); g.lineTo(x, y - 70); g.stroke(); g.strokeStyle = GOLD; g.lineWidth = 1.4; g.stroke();
    { const sx = x, sy = y - 62; g.fillStyle = GOLD; g.strokeStyle = INK; g.lineWidth = .9;
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, r0 = 6.5, r1 = i % 2 ? 10 : 12.5; g.beginPath(); g.moveTo(sx + Math.cos(a - .18) * r0, sy + Math.sin(a - .18) * r0); g.lineTo(sx + Math.cos(a) * r1, sy + Math.sin(a) * r1); g.lineTo(sx + Math.cos(a + .18) * r0, sy + Math.sin(a + .18) * r0); g.closePath(); g.fill(); g.stroke(); }
      dot(g, sx, sy, 7, goldFill(g, sx, sy, 7), INK, 1.2); dot(g, sx, sy, 3.2, RUBY, INK, .8); dot(g, sx - 1, sy - 1, 1, '#fff', null); }
    gem(g, x, y - 78, 5, '#dff4ff');
    spark(g, x + 12, y - 84, 4.4); spark(g, x - 20, y - 52, 3.4); spark(g, x + 30, y - 24, 3); spark(g, x - 58, y - 8, 2.6); spark(g, x + 62, y - 14, 2.8);
  },

  // Golden Duck Colossus: a giant gold duck in a red cape and jeweled crown, on a stepped marble plinth.
  lx_colossus(p) {
    const g = p.g;
    p.box(.1, .1, 1.8, 1.8, 0, 7, MARBLE_D, { top: MARBLE });
    p.box(.3, .3, 1.4, 1.4, 7, 9, GOLD, { top: GOLD_L });
    p.box(.36, .36, 1.28, 1.28, 9, 22, MARBLE, { right: MARBLE_D, top: '#f6f2e8' });
    p.box(.32, .32, 1.36, 1.36, 22, 25, GOLD, { top: GOLD_L });
    // a gold plaque with a ruby on the front
    p.qL(.7, 1.3, 1.64, 12, 19, GOLD, LINE);
    { const [px, py] = p.P(1, 1.64, 15.5); gem(g, px, py, 2.8, RUBY); }
    for (const [u, v] of [[.36, 1.64], [1.64, 1.64], [1.64, .36]]) { const [px, py] = p.P(u, v, 16); gem(g, px, py, 2.4, SAPPHIRE); }
    const [x, y] = p.P(1, 1, 25);
    // the cape behind
    shape(g, [[x - 6, y - 52], [x + 10, y - 50], [x + 22, y - 6], [x + 4, y - 2], [x - 18, y - 6]], '#c4202a', INK, 1.3);
    shape(g, [[x - 6, y - 52], [x + 10, y - 50], [x + 12, y - 44], [x - 8, y - 46]], '#f8f4ec', INK, 1);
    for (const dx of [-4, 2, 8]) dot(g, x + dx, y - 47, .9, INK, null);
    // body, wings and feet
    shape(g, [[x - 10, y - 2], [x - 6, y - 6], [x - 2, y - 2]], '#ff9a2a', INK, 1); shape(g, [[x + 4, y - 2], [x + 8, y - 6], [x + 12, y - 2]], '#ff9a2a', INK, 1);
    oval(g, x, y - 20, 18, 16, goldFill(g, x - 3, y - 24, 18), INK, 1.5);
    shape(g, [[x - 14, y - 26], [x - 28, y - 40], [x - 24, y - 26], [x - 30, y - 30], [x - 20, y - 16]], goldFill(g, x - 22, y - 30, 12), INK, 1.2);
    shape(g, [[x + 13, y - 24], [x + 22, y - 14], [x + 10, y - 12]], goldFill(g, x + 15, y - 18, 8), INK, 1.1);
    oval(g, x + 2, y - 14, 9, 6, GOLD_L, null);
    // head and beak
    dot(g, x + 4, y - 46, 11, goldFill(g, x + 1, y - 50, 11), INK, 1.5);
    shape(g, [[x + 13, y - 48], [x + 24, y - 45], [x + 13, y - 41]], '#ff9a2a', INK, 1.1);
    dot(g, x + 7, y - 49, 1.8, INK, null); dot(g, x + 7.6, y - 49.6, .6, '#fff', null);
    shape(g, [[x + 2, y - 53], [x + 11, y - 51.5]], null, INK, 1.4);
    crown(g, x + 3, y - 58, 9, 10, [RUBY, EMERALD, SAPPHIRE]);
    // a gold sceptre held up high
    g.strokeStyle = INK; g.lineWidth = 3.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 26, y - 30); g.lineTo(x - 30, y - 62); g.stroke(); g.strokeStyle = GOLD; g.lineWidth = 2; g.stroke(); g.lineCap = 'butt';
    dot(g, x - 30, y - 64, 4, goldFill(g, x - 30, y - 64, 4)); gem(g, x - 30, y - 70, 3.4, AMETHYST);
    spark(g, x + 18, y - 66, 4); spark(g, x - 34, y - 46, 2.8); spark(g, x + 22, y - 28, 2.6);
  },
});

// ---- royal suits: a filled outline in champion units (head near y -24, hats from y -28.6) ----
function sp(g, k, pts, c, w = 1.2) { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k)); g.closePath(); g.fillStyle = c; g.fill(); g.strokeStyle = INK; g.lineWidth = w * k; g.lineJoin = 'round'; g.stroke(); }
const kgem = (g, k, x, y, r, c) => gem(g, x * k, y * k, r * k, c);
Object.assign(HOL.suits, {
  // Gilded Regalia: cloth of gold, an ermine collar, a ruby brooch and a tall jeweled crown.
  gilded: { tint: ['#e8b432', '#c4202a'], wear(g, k) {
    sp(g, k, [[-8, -18], [8, -18], [7, -14], [-7, -14]], '#fbf8f0');
    g.fillStyle = INK; for (const x of [-5, -1.5, 2, 5.5]) g.fillRect((x - .5) * k, -16.5 * k, k, 1.2 * k);
    kgem(g, k, 0, -11, 2.2, RUBY);
    g.fillStyle = '#fff0a0'; for (const y of [-7, -4]) { g.beginPath(); g.arc(0, y * k, .9 * k, 0, 7); g.fill(); }
    sp(g, k, [[-6.5, -29], [6.5, -29], [7.5, -37], [4, -33.5], [2, -39], [0, -35], [-2, -39], [-4, -33.5], [-7.5, -37]], '#f2c040');
    g.fillStyle = '#b07a1e'; g.fillRect(-6.5 * k, -30.5 * k, 13 * k, 1.6 * k);
    kgem(g, k, 0, -31.5, 1.6, SAPPHIRE); kgem(g, k, -4, -31.5, 1.2, EMERALD); kgem(g, k, 4, -31.5, 1.2, EMERALD);
    for (const x of [-7.5, -2, 2, 7.5]) { g.beginPath(); g.arc(x * k, (x === -2 || x === 2 ? -39.6 : -37.6) * k, .9 * k, 0, 7); g.fillStyle = '#fff0a0'; g.fill(); }
  } },
  // Starlit Sovereign: midnight velvet with silver stars, a silver sash and a circlet with a moonstone.
  starlit: { tint: ['#22307a', '#c8d4ff'], wear(g, k) {
    sp(g, k, [[-7, -18], [-4.5, -18], [6.5, -5], [4, -5]], '#d8e0f4');
    for (const [x, y, r] of [[-4, -9, 1.6], [4, -15, 1.3], [-1, -5, 1]]) { g.save(); g.translate(x * k, y * k); g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = (i % 2 ? r * .45 : r) * k; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); g.restore(); }
    sp(g, k, [[-7, -28.5], [7, -28.5], [6.5, -31], [2, -31.5], [0, -35], [-2, -31.5], [-6.5, -31]], '#dfe6f6');
    kgem(g, k, 0, -31.6, 2.1, '#bfe8ff');
    for (const x of [-4.5, 4.5]) kgem(g, k, x, -29.9, 1, '#8a5aff');
  } },
});
