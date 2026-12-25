// The Sprawl's land, painted: every hex is a thick slab of ground with grass, trees, rock or water on it, and what you
// have not seen yet lies under a sea of clouds. Tiles are painted once per look and stamped.
import { once, mix, rgba, rnd, grain, treePic, lightSprite, noise, glow } from './light.js';
import { buildingSprite, unitSprite, shade } from './art.js';
import { VOID_TERRAIN } from './gardens.js';
const S = 88, W = 200, H = 210, CX = 100, CY = 92; // hex radius in the picture, picture size, middle of the top face
const path = (g, s, dy = 0) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.lineTo(Math.cos(a) * s, Math.sin(a) * s + dy); } g.closePath(); };

export function hexTile(land, own, v, snow, dim) { // own: '' or the colour of whoever holds it
  return once(`hex${land}${own}${v}${snow}${dim}`, W, H, g => {
    const R = rnd(v * 7919 + land.length * 131 + land.charCodeAt(1) * 17 + 3), lake = land === 'lake', s = S * .965;
    const base = { meadow: '#6fae42', forest: '#3f8a3c', rocky: '#8d877a', orchard: '#86ac36', hill: '#a8944f', lake: '#2c86c8' }[land] || (VOID_TERRAIN[land] && VOID_TERRAIN[land].col) || '#6fae42';
    const top = own ? mix(base, own, .42) : base; /* light enough that meadow, forest and rock still tell apart */ g.save(); g.translate(CX, CY);
    // the slab's sides: earth, darker away from the sun, with a lit lip
    const deep = 26; for (const [i, k] of [[0, .62], [1, .4], [2, .2]]) { const a = i * Math.PI / 3, b = a + Math.PI / 3, x0 = Math.cos(a) * s, y0 = Math.sin(a) * s, x1 = Math.cos(b) * s, y1 = Math.sin(b) * s; g.fillStyle = mix(mix('#8a6440', top, .25), '#140c24', k); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineTo(x1, y1 + deep); g.lineTo(x0, y0 + deep); g.fill(); g.fillStyle = 'rgba(0,0,0,.16)'; g.beginPath(); g.moveTo(x0, y0 + deep * .5); g.lineTo(x1, y1 + deep * .55); g.lineTo(x1, y1 + deep); g.lineTo(x0, y0 + deep); g.fill(); }
    path(g, s); const f = g.createLinearGradient(-s * .7, -s * .8, s * .6, s * .8); f.addColorStop(0, mix(top, own ? '#ffffff' : '#fff6a8', .32)); f.addColorStop(.5, top); f.addColorStop(1, mix(top, '#1a1450', .3)); g.fillStyle = f; g.fill();
    g.save(); path(g, s); g.clip();
    if (lake) {
      const b = g.createRadialGradient(0, 0, s * .3, 0, 0, s); b.addColorStop(0, 'rgba(8,40,110,.55)'); b.addColorStop(.7, 'rgba(20,110,180,0)'); b.addColorStop(.86, 'rgba(150,235,240,.6)'); b.addColorStop(1, '#e6d49a'); g.fillStyle = b; g.fillRect(-s, -s, s * 2, s * 2);
      if (snow) { g.fillStyle = 'rgba(235,248,255,.8)'; for (let i = 0; i < 6; i++) { const a = R() * 7, r = s * (.6 + R() * .3); g.beginPath(); g.ellipse(Math.cos(a) * r, Math.sin(a) * r * .86, 14 + R() * 14, 7 + R() * 5, R(), 0, 7); g.fill(); } }
    } else {
      for (let i = 0; i < 14; i++) { const x = (R() - .5) * s * 2, y = (R() - .5) * s * 1.8, r = 12 + R() * 26, k = g.createRadialGradient(x, y, 0, x, y, r), c = i % 2 ? '255,255,190' : '10,30,40'; k.addColorStop(0, `rgba(${c},.2)`); k.addColorStop(1, `rgba(${c},0)`); g.fillStyle = k; g.fillRect(x - r, y - r, r * 2, r * 2); }
      if (land === 'rocky') for (let i = 0; i < 12; i++) { const x = (R() - .5) * s * 1.6, y = (R() - .5) * s * 1.5; g.strokeStyle = 'rgba(20,16,40,.3)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 12, y + 5); g.lineTo(x + 20, y + 2); g.stroke(); }
      else for (let i = 0; i < 120; i++) { const x = (R() - .5) * s * 2, y = (R() - .5) * s * 1.8; g.strokeStyle = rgba(mix(top, i % 2 ? '#ffffff' : '#0a1a30', .35), .55); g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 1 + R() * 3, y - 4 - R() * 4); g.stroke(); }
      if (snow) for (let i = 0; i < (own ? 5 : 8); i++) { const a = R() * 7, r = s * (.5 + R() * .45), x = Math.cos(a) * r, y = Math.sin(a) * r * .87, w = 12 + R() * 18; g.fillStyle = 'rgba(120,160,215,.5)'; g.beginPath(); g.ellipse(x + 1, y + 2.5, w, w * .42, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(248,252,255,.86)'; g.beginPath(); g.ellipse(x, y, w, w * .4, 0, 0, 7); g.fill(); }
      if (land === 'hill') for (const [x, y, w, h] of [[-34, -8, 34, 30], [30, -20, 30, 24], [36, 26, 28, 18]]) { g.fillStyle = 'rgba(10,10,50,.24)'; g.beginPath(); g.ellipse(x + 12, y + 3, w, 9, 0, 0, 7); g.fill(); const k = g.createLinearGradient(x - w, y - h, x + w, y); k.addColorStop(0, mix(top, '#fff4c0', .45)); k.addColorStop(1, mix(top, '#1a1440', .35)); g.fillStyle = k; g.beginPath(); g.moveTo(x - w, y); g.bezierCurveTo(x - w * .6, y - h * 1.3, x + w * .6, y - h * 1.3, x + w, y); g.quadraticCurveTo(x, y + 9, x - w, y); g.fill(); if (snow) { g.fillStyle = '#fbfdff'; g.beginPath(); g.moveTo(x - w * .5, y - h * .74); g.quadraticCurveTo(x, y - h * 1.24, x + w * .5, y - h * .74); g.quadraticCurveTo(x + w * .2, y - h * .5, x, y - h * .72); g.quadraticCurveTo(x - w * .25, y - h * .48, x - w * .5, y - h * .74); g.fill(); } }
    }
    grain(g, W, H, .28, .9, .8, 3, 'soft-light');
    g.restore();
    // bevel: bright where the sun hits the rim, dark opposite
    g.lineWidth = 3.4; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, b = a + Math.PI / 3, r = s - 2; g.strokeStyle = i === 2 || i === 3 || i === 4 ? `rgba(255,255,235,${i === 3 ? .6 : .42})` : 'rgba(10,8,40,.32)'; g.beginPath(); g.moveTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(b) * r, Math.sin(b) * r); g.stroke(); }
    // things that stand on it, kept to the edges so the marker in the middle stays clear
    const put = (kind, x, y, h) => { g.fillStyle = 'rgba(8,10,50,.32)'; g.beginPath(); g.ellipse(x + h * .24, y + h * .03, h * .42, h * .14, .15, 0, 7); g.fill(); g.drawImage(treePic(kind, (R() * 4) | 0, snow), x - h * .4, y - h * .925, h * .8, h); };
    const rock = (x, y, r) => { g.fillStyle = 'rgba(8,10,50,.35)'; g.beginPath(); g.ellipse(x + r * .5, y + 1, r * 1.2, r * .5, 0, 0, 7); g.fill(); for (const [pts, c] of [[[[-1, 0], [-.7, -.9], [.1, -1.3], [.9, -.6], [1, 0], [.2, .4]], '#6c6878'], [[[-1, 0], [-.7, -.9], [.1, -1.3], [0, -.4], [-.2, .3]], '#b9b3aa'], [[[-.7, -.9], [.1, -1.3], [.9, -.6], [0, -.4]], snow ? '#ffffff' : '#dcd6c8']]) { g.fillStyle = c; g.beginPath(); pts.forEach(([a, b], i) => i ? g.lineTo(x + a * r, y + b * r) : g.moveTo(x + a * r, y + b * r)); g.fill(); } };
    const spots = [[-30, -52], [30, -50], [-62, -14], [62, -10], [-52, 28], [54, 32], [-4, -62], [-70, 8], [70, 14]];
    if (land === 'forest') for (const [x, y] of spots.slice().sort((a, b) => a[1] - b[1])) put('pine', x + R() * 8 - 4, y + R() * 6, 44 + R() * 14);
    else if (land === 'orchard') for (const [x, y] of [[-28, -46], [30, -46], [-60, -6], [60, -2], [-54, 32], [54, 34]]) { put('leaf', x, y, 42); if (!snow || 1) for (let i = 0; i < 5; i++) { g.fillStyle = '#e8322a'; g.beginPath(); g.arc(x - 9 + R() * 18, y - 28 + R() * 14, 2.4, 0, 7); g.fill(); g.fillStyle = '#ffb0a0'; g.fillRect(x - 1, y - 1, 0, 0); } }
    else if (land === 'rocky') { rock(-52, 24, 15); rock(54, -18, 17); rock(-34, -46, 13); rock(50, 34, 10); rock(24, -54, 9); }
    else if (land === 'meadow') { put('leaf', -54, -6, 40); if (v % 2) put('leaf', 56, 30, 38); else put('pine', 50, -28, 42); if (v === 2) rock(46, 30, 8); }
    // Constellations, floating shards and spirals identify Void terrain even under blue ownership tint.
    if (VOID_TERRAIN[land]) {
      const pts = [[-46,-16],[38,-28],[-32,35],[50,32]];
      if (land === 'gravity' || land === 'gate') {
        for (const [x,y] of [[-39,-18],[43,25]]) {
          g.strokeStyle = land === 'gravity' ? '#e0a9ff' : '#ffd4ff';
          g.lineWidth = 3; g.beginPath();
          for (let j=0;j<45;j++) { const a = j*.25, r = 1+j*.44; const xx=x+Math.cos(a)*r, yy=y+Math.sin(a)*r*.64; j ? g.lineTo(xx,yy) : g.moveTo(xx,yy); }
          g.stroke();
        }
      } else for (const [x,y] of pts) {
        const col = land === 'crystal' ? '#b9e0fd' : land === 'moonfruit' ? '#ffd0ec' : land === 'starwood' ? '#b0ffe9' : '#e0efff';
        g.fillStyle = col; g.strokeStyle = '#384b69'; g.lineWidth = 1.2;
        if (land === 'crystal') {
          g.beginPath(); g.moveTo(x-7,y+3); g.lineTo(x-4,y-13); g.lineTo(x+3,y-19); g.lineTo(x+9,y-3); g.lineTo(x+3,y+6); g.closePath(); g.fill(); g.stroke();
        } else if (land === 'starwood') {
          g.fillStyle='#214c68'; g.fillRect(x-2,y-12,4,15);
          g.fillStyle=col; g.beginPath(); g.moveTo(x,y-26);g.lineTo(x+10,y-5);g.lineTo(x-10,y-5);g.closePath();g.fill();g.stroke();
        } else if (land === 'moonfruit') {
          g.fillStyle='#566fa1';g.beginPath();g.ellipse(x,y,7,13,.4,0,7);g.fill();
          g.fillStyle=col;g.beginPath();g.arc(x+2,y-5,5,0,7);g.fill();
        } else {
          g.globalAlpha=.75; g.beginPath(); g.ellipse(x,y,12,3,-.2,0,7);g.fill();g.globalAlpha=1;
        }
      }
    }
    if (dim) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(16,18,52,${dim})`; g.fillRect(-CX, -CY, W, H); }
    g.restore();
  });
}
export function drawHex(g, x, y, s, land, own, v, snow, dim) { const k = s / S; g.drawImage(hexTile(land, own, v, snow, dim), x - CX * k, y - CY * k, W * k, H * k); }

// Clouds over land you have not seen: fat, lit from above, each one wider than its hex so they run together.
export function drawFog(g, x, y, s, v, t, dark) {
  const c = once('fog' + v + dark, 220, 170, q => {
    const R = rnd(v * 331 + 9), lo = dark ? '#2a1848' : '#33507e', hi = dark ? '#8a5ac8' : '#a9c6e8';
    const b = []; for (let i = 0; i < 30; i++) { const a = R() * 6.28, d = Math.sqrt(R()); b.push([110 + Math.cos(a) * d * 62, 88 + Math.sin(a) * d * 34, 26 + R() * 22]); } b.sort((m, n) => m[1] - n[1]);
    for (const [px, py, r] of b) { const k = q.createRadialGradient(px - r * .3, py - r * .5, r * .1, px, py, r); k.addColorStop(0, rgba(mix(lo, hi, .72), .62)); k.addColorStop(.5, rgba(mix(lo, hi, .42), .4)); k.addColorStop(1, rgba(lo, 0)); q.fillStyle = k; q.beginPath(); q.arc(px, py, r, 0, 7); q.fill(); }
  });
  const w = s * (2.9 + v * .22), b = Math.sin(t * .5 + v * 1.7 + x * .01) * s * .05; g.drawImage(c, x - w / 2 + [-.3, .22, .05, -.1][v] * s, y - w * .4 + b + [.18, -.2, .3, -.05][v] * s, w, w * .77);
}
// The deep under the clouds: dusk blue, brighter to the upper left.
export function drawDeep(g, w, h, dark) { g.drawImage(once('deep' + dark, 128, 256, q => { const k = q.createLinearGradient(0, 0, 80, 256); k.addColorStop(0, dark ? '#4a2a80' : '#5b80b4'); k.addColorStop(1, dark ? '#0e0620' : '#1c2f55'); q.fillStyle = k; q.fillRect(0, 0, 128, 256); }), 0, 0, w, h); }

// ---- markers: small lit models in place of flat signs ----
const poly = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); g.strokeStyle = '#20140c'; g.lineWidth = 1.6; g.lineJoin = 'round'; g.stroke(); };
const box = (g, x, y, w, h, c) => { const d = w * .5; poly(g, [[x - w, y - d * 0], [x, y + d], [x, y + d - h], [x - w, y - h]], c); poly(g, [[x + w, y], [x, y + d], [x, y + d - h], [x + w, y - h]], shade(c, -.35)); poly(g, [[x - w, y - h], [x, y + d - h], [x + w, y - h], [x, y - d - h]], shade(c, .25)); };
function model(key, snow, paint) { return once('mark' + key + snow, 128, 144, (g, w, h) => { g.scale(2, 2); g.translate(32, 54); paint(g); lightSprite(g.canvas, { snow, res: 2, tex: .18, cap: 2.4 }); }); }
const MARKED = { home: 1, lair: 1, stronghold: 1, outpost: 1 };
export function drawMark(g, t, x, y, s, mine, res, snow, time) {
  if (mine && !MARKED[t.type]) return; // plain land you hold gets no flag: the border and the tint already say it's yours
  const k = s / 30; let c = null, up = 0;
  g.fillStyle = 'rgba(8,10,50,.36)'; g.beginPath(); g.ellipse(x + 6 * k, y + 4 * k, 17 * k, 6 * k, .12, 0, 7); g.fill();
  if (t.type === 'home') { const b = buildingSprite('hall', 6), q = s * 1.75 / b.w; g.drawImage(b, x - b.ax * q, y - b.ay * q - s * .42, b.w * q, b.h * q); return; }
  if (t.type === 'lair') { glow(g, x, y - 12 * k, 34 * k, '#ffc83a', .4 + .12 * Math.sin(time * 2)); c = model('lair', snow, g => { box(g, 0, 0, 17, 14, '#d8a02a'); for (const [a, b] of [[-13, -3], [13, -3], [0, 5]]) box(g, a, b, 5, 24, '#f0bc3c'); poly(g, [[0, -34], [0, -20], [14, -27]], '#e8402a'); g.fillStyle = '#3a1608'; g.beginPath(); g.arc(-8, -4, 3.4, 0, 7); g.fill(); }); }
  else if (t.type === 'stronghold') c = model('keep', snow, g => { box(g, 0, 0, 15, 24, '#aeb6c6'); for (const [a, b] of [[0, -7], [-11, -1.5], [11, -1.5], [0, 4]]) box(g, a, b - 23, 3.6, 5, '#ccd4e2'); g.fillStyle = '#2a2438'; g.beginPath(); g.moveTo(-11, 1); g.lineTo(-11, -8); g.quadraticCurveTo(-8, -11, -5, -6); g.lineTo(-5, 4); g.fill(); poly(g, [[0, -46], [0, -36], [11, -41]], '#e8402a'); });
  else if (t.type === 'outpost') c = model('post' + res, snow, g => { box(g, -8, 0, 9, 11, '#a8713c'); box(g, 9, 1, 8, 9, '#b98048'); box(g, 0, -8, 8, 11, res); box(g, 1, 8, 6, 7, '#8c5a2e'); });
  else if (!mine) { for (const [a, b, q, f] of [[-.3, -.1, .8, 1], [.26, .02, 1, -1]]) { const u = unitSprite({ side: 'duck', type: 'waddler' }, null, 0, 1), z = s / 34 * q, hop = Math.abs(Math.sin(time * 3 + a * 9 + x * .05)) * 2 * z; g.save(); g.translate(x + a * s, y + b * s); g.scale(f, 1); g.drawImage(u, -u.ax * z, -u.ay * z - hop + 3 * z, u.w * z, u.h * z); g.restore(); } return; }
  else { // your flag, waving
    const h = 25 * k, px = x - 6 * k, py = y + 3 * k; g.fillStyle = '#14203a'; g.fillRect(px - 1.9 * k, py - h - k, 3.8 * k, h + k); g.fillStyle = '#e8eef8'; g.fillRect(px - k, py - h, 2 * k, h); g.fillStyle = '#ffd04a'; g.beginPath(); g.arc(px, py - h - 1.4 * k, 2.4 * k, 0, 7); g.fill();
    const wv = i => Math.sin(time * 4 - i * .9 + x * .03) * i * .42 * k, L = 17 * k, T = py - h + 1.5 * k, D = 11 * k, band = (a, b, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i <= 5; i++) g.lineTo(px + k + L * i / 5, T + D * a + wv(i)); for (let i = 5; i >= 0; i--) g.lineTo(px + k + L * i / 5, T + D * b + wv(i)); g.closePath(); g.fill(); };
    band(-.09, 1.09, '#14203a'); band(0, 1, '#f6f8fc'); band(.34, .68, '#e8402a'); g.fillStyle = 'rgba(20,20,70,.18)'; g.beginPath(); for (let i = 2; i <= 3; i++) g.lineTo(px + k + L * i / 5, T + wv(i)); for (let i = 3; i >= 2; i--) g.lineTo(px + k + L * i / 5, T + D + wv(i)); g.fill(); return;
  }
  { const q = k * .84; g.drawImage(c, x - 32 * q, y - 54 * q, 64 * q, 72 * q); }
}
