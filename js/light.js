// Light, texture and weather for everything on the canvas. Each heavy picture here is painted once into a small
// canvas and then only stamped, so a frame costs a handful of drawImage calls.
import Glass from './glass.js';
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
const kept = new Map();
export function once(key, w, h, paint) { let c = kept.get(key); if (!c) { c = mk(w, h); paint(c.getContext('2d'), c.width, c.height); kept.set(key, c); } return c; }
export const rgb = c => c[0] === '#' && c.length === 4 ? [1, 2, 3].map(i => parseInt(c[i] + c[i], 16)) : c[0] === '#' ? [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)] : (c.match(/\d+/g) || [255, 255, 255]).slice(0, 3).map(Number);
export const mix = (a, b, k) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
export const rgba = (c, a) => { const [r, g, b] = rgb(c); return `rgba(${r},${g},${b},${a})`; };
export const rnd = seed => { let r = seed >>> 0 || 1; return () => (r = (r * 16807) % 2147483647) / 2147483647; };

// ---- the light map: a small dark picture where every glow also leaves its light. The glass sheet reads it to work out
// which way each painted pixel should shine, and to light the fog from inside.
const lamp = { c: null, g: null, src: null, dpr: 1 };
export function lampOpen(canvas, W, H, dpr) {
  lamp.src = null; Glass.view = null; if (!Glass.on || Glass.gear > 1) return; const w = Math.ceil(W / 8), h = Math.ceil(H / 8);
  if (!lamp.c || lamp.c.width !== w || lamp.c.height !== h) { lamp.c = mk(w, h); lamp.g = lamp.c.getContext('2d'); }
  const g = lamp.g; g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'lighter'; lamp.src = canvas; lamp.dpr = dpr * 8; lamp.k = [W / 8 / w, H / 8 / h];
}
const lampView = v => { Glass.view = lamp.src ? { lamp: lamp.c, lampK: lamp.k, ...v } : v; };
// ---- a round glow, one sprite per colour ----
export function glow(g, x, y, r, c, a = 1, add = true) {
  if (a <= .01 || r <= .5) return;
  const s = once('glow' + c, 64, 64, q => { const k = q.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, rgba(c, 1)); k.addColorStop(.25, rgba(c, .6)); k.addColorStop(.6, rgba(c, .16)); k.addColorStop(1, rgba(c, 0)); q.fillStyle = k; q.fillRect(0, 0, 64, 64); });
  const o = g.globalAlpha, m = g.globalCompositeOperation; g.globalAlpha = Math.min(1, a); if (add) g.globalCompositeOperation = 'lighter';
  g.drawImage(s, x - r, y - r, r * 2, r * 2); g.globalAlpha = o; g.globalCompositeOperation = m;
  if (add && lamp.src && g.canvas === lamp.src && r > 7) { const q = g.getTransform(), k = lamp.dpr, R = Math.max(2, r * 1.7 * Math.abs(q.a || q.b) / k), X = (q.a * x + q.c * y + q.e) / k, Y = (q.b * x + q.d * y + q.f) / k; lamp.g.globalAlpha = Math.min(.8, a * .8); lamp.g.drawImage(s, X - R, Y - R, R * 2, R * 2); }
}
// A soft ball of smoke or mist, lit from the upper left.
export function puff(g, x, y, r, c, a) {
  if (a <= .01) return;
  const s = once('puff' + c, 96, 96, q => {
    const R = rnd(11), lit = mix(c, '#ffffff', .45), low = mix(c, '#20140c', .3);
    for (let i = 0; i < 26; i++) { const t = R() * 6.28, d = Math.sqrt(R()) * 24, px = 48 + Math.cos(t) * d, py = 48 + Math.sin(t) * d, w = 12 + R() * 12, k = q.createRadialGradient(px, py, 0, px, py, w), m = (px + py - 96) / 70; k.addColorStop(0, rgba(m < 0 ? mix(c, lit, Math.min(1, -m * 1.6)) : mix(c, low, Math.min(1, m)), .42)); k.addColorStop(1, rgba(c, 0)); q.fillStyle = k; q.fillRect(px - w, py - w, w * 2, w * 2); }
  });
  const o = g.globalAlpha; g.globalAlpha = Math.min(1, a); g.drawImage(s, x - r, y - r, r * 2, r * 2); g.globalAlpha = o;
}

// ---- texture: grey cloud noise, tiles by itself ----
export function noise(size = 256, seed = 3) {
  return once('noise' + size + seed, size, size, g => {
    const im = g.createImageData(size, size), d = im.data, R = rnd(seed * 7919 + 13), oct = [8, 16, 32, 64, 128].filter(n => n <= size).map(n => ({ n, v: Array.from({ length: n * n }, R) }));
    const at = (o, x, y) => { const fx = x / size * o.n, fy = y / size * o.n, i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), q = (a, b) => o.v[(b % o.n) * o.n + a % o.n]; return (q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t; };
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { let k = 0, w = 0, a = 1; for (const o of oct) { k += at(o, x, y) * a; w += a; a *= .62; } const v = Math.max(0, Math.min(255, 128 + (k / w - .5) * 420)) | 0, i = (y * size + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
    g.putImageData(im, 0, 0);
  });
}
// Lay the noise over what is painted already (only where something is painted).
export function grain(g, w, h, a, scale = 1, sy = 1, seed = 3, how = 'overlay') {
  const c = mk(w, h), q = c.getContext('2d'); q.drawImage(g.canvas, 0, 0); q.globalCompositeOperation = 'source-in';
  const p = q.createPattern(noise(256, seed), 'repeat'); q.save(); q.scale(scale, scale * sy); q.fillStyle = p; q.fillRect(0, 0, w / scale, h / scale / sy); q.restore();
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a; g.globalCompositeOperation = how; g.drawImage(c, 0, 0); g.restore();
}

// ---- sunlight on a finished sprite: warm from the upper left, cool shade to the lower right, a dark foot, snow on top ----
export function lightSprite(c, { snow = false, res = 2, warm = .3, cool = .34, tex = .26, foot = 0, cap = 4, rim = .34, flesh = 0 } = {}) {
  const g = c.getContext('2d'), w = c.width, h = c.height; g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  if (tex) grain(g, w, h, tex, .5 * res, 1, 5, 'soft-light');
  g.globalCompositeOperation = 'source-atop';
  let k = g.createLinearGradient(w * .12, h * .1, w * .62, h * .75); k.addColorStop(0, `rgba(255,238,190,${warm})`); k.addColorStop(.6, 'rgba(255,238,190,0)'); g.fillStyle = k; g.fillRect(0, 0, w, h);
  k = g.createLinearGradient(w * .45, h * .3, w, h * .85); k.addColorStop(0, 'rgba(30,24,80,0)'); k.addColorStop(1, `rgba(30,24,80,${cool})`); g.fillStyle = k; g.fillRect(0, 0, w, h);
  if (foot) { k = g.createLinearGradient(0, h - foot, 0, h); k.addColorStop(0, 'rgba(20,12,30,0)'); k.addColorStop(1, 'rgba(20,12,30,.35)'); g.fillStyle = k; g.fillRect(0, h - foot, w, foot); }
  // a thin bright line along every edge that faces the sun
  const edge = (dx, dy, col, a) => { const e = mk(w, h), q = e.getContext('2d'); q.drawImage(c, 0, 0); q.globalCompositeOperation = 'destination-out'; q.drawImage(c, dx * res, dy * res); q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(0, 0, w, h); g.globalAlpha = a; g.drawImage(e, 0, 0); g.globalAlpha = 1; };
  edge(-1.2, -.5, '#7fb0ff', rim); // sky light catching the far edge (fresnel rim), then the sun's own
  edge(1.1, 1.3, '#fff6d8', .66);
  if (flesh) { k = g.createLinearGradient(w * .3, h * .25, w * .72, h * .6); k.addColorStop(0, 'rgba(255,96,60,0)'); k.addColorStop(.5, `rgba(255,96,60,${flesh})`); k.addColorStop(1, 'rgba(255,96,60,0)'); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 1; g.fillStyle = k; g.fillRect(0, 0, w, h); } // light that soaks in and comes out warm where day turns to shade
  if (snow) { g.globalCompositeOperation = 'source-over'; edge(.3, cap + 1.4, '#9dbbe0', .95); edge(0, cap, '#ffffff', 1); }
  g.restore(); return c;
}
// The shadow a building throws: its footprint pulled away from the sun, narrower the higher it goes. s = footprint in tiles.
export function castOf(sp, s) {
  if (sp.cast) return sp.cast;
  const n = 24, m = mk(n, n), q = m.getContext('2d'); q.drawImage(sp, 0, 0, n, n); // how tall is it? find the first row with paint in the middle
  const d = q.getImageData(0, 0, n, n).data; let row = 0; look: for (; row < n; row++) for (let x = 6; x < 18; x++) if (d[(row * n + x) * 4 + 3] > 90) break look;
  const tall = Math.max(14, sp.ay + s * 16 - row / n * sp.h), k = .5, w = s * 32, L = tall * .95, W = (w * 2 + L + 24) * k, H = (s * 32 + L * .2 + 24) * k, c = mk(W, H), g = c.getContext('2d');
  g.scale(k, k); g.translate(12 + w, 12); g.fillStyle = '#0a1230';
  for (let i = 0; i <= 14; i++) { const p = i / 14, z = .94 - p * .5, x = p * L, y = p * L * .2, cy = s * 16; g.beginPath(); g.moveTo(x, y + cy - cy * z); g.lineTo(x + w * z, y + cy); g.lineTo(x, y + cy + cy * z); g.lineTo(x - w * z, y + cy); g.fill(); }
  // crisp where it touches the wall, softer the further it falls
  const ring = (R, n, a) => { const m = mk(W, H), o = m.getContext('2d'); o.globalAlpha = a; for (let i = 0; i < n; i++) { const t = i / n * 6.28, r = R * (i % 2 ? .5 : 1); o.drawImage(c, Math.cos(t) * r, Math.sin(t) * r * .7); } return m; };
  const fade = (m, a, b) => { const o = m.getContext('2d'), q = o.createLinearGradient((12 + w * .7) * k, 0, (12 + w + L) * k, 0); q.addColorStop(0, `rgba(0,0,0,${a})`); q.addColorStop(1, `rgba(0,0,0,${b})`); o.globalCompositeOperation = 'destination-in'; o.fillStyle = q; o.fillRect(0, 0, W, H); return m; };
  const soft = fade(ring(.9, 6, .4), 1, 0), o = soft.getContext('2d'); o.globalCompositeOperation = 'lighter'; o.drawImage(fade(ring(5.5, 18, .115), 0, .92), 0, 0);
  soft.k = k; soft.dx = 12 + w; soft.dy = 12; return sp.cast = soft;
}

// Where a wall meets the ground no light gets in: a dark soft seam hugging the footprint (ambient occlusion). s = tiles.
export const seamOf = s => once('seam' + s, (s * 64 + 28) / 2, (s * 32 + 28) / 2, (g, W, H) => { g.translate(W / 2, H / 2); for (let i = 0; i < 9; i++) { const d = 8 - i * 1.5, a = s * 16 + d, b = s * 8 + d * .6; g.fillStyle = `rgba(10,10,40,${.05 + i * .012})`; g.beginPath(); g.moveTo(0, -b); g.lineTo(a, 0); g.lineTo(0, b); g.lineTo(-a, 0); g.fill(); } });

// Rocks and trees are round and smaller than their tiles: a soft smudge that starts at the foot and leans away from the sun.
export const smudge = () => once('smudge', 96, 48, (g, W, H) => { for (const [x, y, r, a] of [[.36, .46, .3, .75], [.55, .54, .42, .55]]) { g.save(); g.translate(W * x, H * y); g.scale(1, H / W); const q = g.createRadialGradient(0, 0, 0, 0, 0, W * r); q.addColorStop(0, `rgba(10,18,48,${a})`); q.addColorStop(.45, `rgba(10,18,48,${a * .6})`); q.addColorStop(1, 'rgba(10,18,48,0)'); g.fillStyle = q; g.fillRect(-W, -W, W * 2, W * 2); g.restore(); } });

// ---- water: the net of light that ripples across a shallow bed (caustics). 16 small pictures that loop ----
const nets = [], TAU = Math.PI * 2;
function net(k) { // light bends into the lines between moving cells: bright where two meet, brightest where three do
  k &= 15; if (nets[k]) return nets[k]; const N = 5, C = 128 / N, pt = [], A = k / 16 * TAU, rn = n => { const v = Math.sin(n * 91.7) * 4371.3; return v - Math.floor(v); }; for (let i = 0; i < N * N; i++) { const w = rn(i + 80) < .5 ? 1 : -1; pt.push([.5 + (rn(i + 1) - .5) * .7 + Math.cos(A * w + rn(i + 1) * 9) * .24, .5 + (rn(i + 40) - .5) * .7 + Math.sin(A * w + rn(i + 40) * 9) * .24]); }
  const c = mk(128, 128), g = c.getContext('2d'), im = g.createImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const X = x + Math.sin(y / 128 * TAU * 3 + A) * 2.2, Y = y + Math.sin(x / 128 * TAU * 2 - A) * 2.6, cx = Math.floor(X / C), cy = Math.floor(Y / C); let a = 1e9, b = 1e9, d3 = 1e9;
    for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const p = pt[((cy + v + N) % N) * N + (cx + u + N) % N], d = Math.hypot((cx + u + p[0]) * C - X, (cy + v + p[1]) * C - Y); if (d < a) { d3 = b; b = a; a = d; } else if (d < b) { d3 = b; b = d; } else if (d < d3) d3 = d; }
    const e = Math.max(0, 1 - (b - a) / 5), f = Math.max(0, 1 - (d3 - a) / 12), o = (y * 128 + x) * 4; im.data[o] = 214; im.data[o + 1] = 250; im.data[o + 2] = 255; im.data[o + 3] = Math.min(1, e * e * .7 + f * f * .6) * 255; }
  g.putImageData(im, 0, 0); return (nets[k] = c);
}
// Lay the net over a box; s = size of one repeat, squash = how flat the water lies to the eye. x, y pin it to the ground.
export function caustics(g, x, y, w, h, t, a, s = 128, squash = .5) {
  if (calm) t = 0; const k = (t * 7) % 16, i = k | 0, H = s * squash; g.save(); g.globalCompositeOperation = 'lighter';
  for (const [j, f] of [[i, 1 - k + i], [i + 1, k - i]]) { g.globalAlpha = a * f; const n = net(j); for (let Y = y; Y < y + h; Y += H) for (let X = x; X < x + w; X += s) g.drawImage(n, X, Y, s, H); } g.restore();
}

// ---- trees: painted once per kind and stamped all over ----
export function treePic(kind, v, snow, lair = false, k = 1) { // k: how many times bigger to paint it, for close views
  return once(`tree${kind}${v}${snow}${lair}${k}`, 128 * k, 160 * k, g => {
    const R = rnd(v * 977 + kind.length * 31 + 5); g.scale(2 * k, 2 * k); g.translate(32, 74);
    g.fillStyle = '#4a2e1c'; g.fillRect(-3, -16, 6, 16); g.fillStyle = '#7a5030'; g.fillRect(-3, -16, 2.4, 16);
    const cold = lair ? '#5a86b8' : '#ffffff';
    if (kind === 'pine') {
      const cols = lair ? ['#16324a', '#1f4a62', '#2c6278'] : snow ? ['#17402f', '#22583c', '#33754a'] : ['#1b4a26', '#2a6a34', '#469048'];
      for (let t = 0; t < 4; t++) {
        const y = -12 - t * 12.5, w = 23 - t * 4.8, h = 22 - t * 1.5;
        for (let s = 0; s < 3; s++) { // three overlapping skirts: dark, middle, lit side
          g.fillStyle = cols[s]; g.beginPath(); const x0 = s === 2 ? -w * .92 : -w + s * 1.2, x1 = s === 2 ? w * .12 : w - s * 2.4; g.moveTo(0, y - h);
          const n = 5; for (let i = 0; i <= n; i++) { const x = x1 + (x0 - x1) * i / n, j = i % 2 ? 0 : 3.2; g.lineTo(x, y - s * 1.2 + j + R() * 1.4 - Math.abs(x) * .06); }
          g.closePath(); g.fill();
        }
        if (snow) { g.fillStyle = mix('#8fb0dc', cold, .2); for (const [dy, c] of [[1.6, lair ? '#7fa4cc' : '#a9c4e6'], [0, lair ? '#d4e6f6' : '#ffffff']]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, y - h); g.quadraticCurveTo(-w * .3, y - h * .62 + dy, -w * .74, y - h * .16 + dy); g.lineTo(-w * .46, y - h * .22 + dy); g.lineTo(-w * .3, y - h * .02 + dy); g.lineTo(-w * .1, y - h * .3 + dy); g.lineTo(w * .1, y - h * .12 + dy); g.lineTo(w * .26, y - h * .36 + dy); g.lineTo(w * .5, y - h * .22 + dy); g.quadraticCurveTo(w * .22, y - h * .7, 0, y - h); g.fill(); } }
      }
    } else {
      const cols = lair ? ['#1c3e56', '#2c5c74', '#4a8298', '#6aa4b4'] : ['#1d5226', '#317a30', '#4f9e3e', '#86c65a'];
      const lump = (n, sp, r, c, dx, dy) => { g.fillStyle = c; for (let i = 0; i < n; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * sp; g.beginPath(); g.arc(dx + Math.cos(a) * d, dy + Math.sin(a) * d * .8, r * (.7 + R() * .6), 0, 7); g.fill(); } };
      lump(16, 17, 10, cols[0], 1, -30); lump(18, 15, 8, cols[1], -1, -32); lump(16, 12, 6, cols[2], -4, -36); lump(12, 9, 3.4, cols[3], -7, -41);
      if (snow) { g.fillStyle = lair ? '#7fa4cc' : '#a9c4e6'; g.beginPath(); g.ellipse(-1, -46, 18, 9, 0, 0, 7); g.fill(); g.fillStyle = lair ? '#d4e6f6' : '#fff'; for (const [x, y, r] of [[-1, -50, 10], [-11, -46, 8], [9, -46, 8], [-17, -40, 4.5], [16, -40, 4.5], [2, -44, 5]]) { g.beginPath(); g.ellipse(x, y, r, r * .72, 0, 0, 7); g.fill(); } }
    }
  });
}

// ---- the far country behind and below the ground: rows of misty woods, painted small so it stays out of focus ----
export function farLand(haze, snow, key) {
  return once('far' + key, 1100, 1000, (g, W, H) => {
    const R = rnd(77), dark = snow ? '#3c5a78' : mix(haze, '#0c1a10', .35), sky = mix(haze, snow ? '#ffe9d8' : '#fff0c0', .55);
    let k = g.createLinearGradient(0, 0, 0, H); k.addColorStop(0, rgba(sky, 0)); k.addColorStop(.12, sky); k.addColorStop(.5, haze); k.addColorStop(.86, mix(haze, dark, .25)); k.addColorStop(1, rgba(haze, 0)); g.fillStyle = k; g.fillRect(0, 0, W, H);
    for (let r = 0; r < 13; r++) {
      const p = r / 12, y0 = H * (.13 + p * .76), h = 22 + p * 22, c = mix(sky, dark, .1 + Math.min(p, .75) * .5); g.fillStyle = c; g.beginPath(); g.moveTo(0, H); g.lineTo(0, y0);
      let x = 0; while (x < W) { const w = (7 + R() * 9) * (.7 + p * .7), t = h * (.4 + R() * .6), y = y0 + Math.sin(x * .011 + r * 2) * 16 * (.5 + p); g.lineTo(x, y); g.lineTo(x + w * .3, y - t * .45); g.lineTo(x + w * .26, y - t * .45); g.lineTo(x + w / 2, y - t); g.lineTo(x + w * .74, y - t * .45); g.lineTo(x + w * .7, y - t * .45); g.lineTo(x + w, y); x += w * .74; }
      g.lineTo(W, H); g.fill();
      const m = g.createLinearGradient(0, y0 - h * .4, 0, y0 + H * .07); m.addColorStop(0, rgba(haze, 0)); m.addColorStop(1, rgba(mix(haze, '#ffffff', snow ? .35 : .18), .85)); g.fillStyle = m; g.fillRect(0, y0 - h * .4, W, H * .07 + h * .4);
    }
    g.globalCompositeOperation = 'destination-in'; k = g.createLinearGradient(0, 0, 0, H); k.addColorStop(0, 'rgba(0,0,0,0)'); k.addColorStop(.1, '#000'); k.addColorStop(.88, '#000'); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = k; g.fillRect(0, 0, W, H);
    k = g.createLinearGradient(0, 0, W, 0); k.addColorStop(0, 'rgba(0,0,0,0)'); k.addColorStop(.12, '#000'); k.addColorStop(.88, '#000'); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = k; g.fillRect(0, 0, W, H);
  });
}

export const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
// ---- the air over a scene: sun shafts, cloud shadows, drifting motes, soft dark corners ----
export function air(g, W, H, t, { sun = 1, night = 0, snow = false, cam = null, corner = .42, fog = .3, relief = .42 } = {}) {
  const n = night, cold = snow ? 1 : 0; lampView({ sun: n > .5 ? [.4, .6] : [-.55, .6], fog, relief, bloom: .42 + n * .4, rough: snow ? .6 : .74, base: [.5 * sun + .12, .47 * sun + .14, .38 * sun + .24], fogCol: [(.62 + cold * .1) * (1 - n) + .1, (.66 + cold * .08) * (1 - n) + .14, .74 * (1 - n) + .3] });
  g.save();
  if (sun > .02) {
    const s = once('shafts', 256, 256, q => { q.globalCompositeOperation = 'lighter'; for (const [a, w, o] of [[.2, .1, .5], [.42, .06, .3], [.62, .13, .55], [.9, .05, .3], [1.1, .1, .4]]) { const k = q.createRadialGradient(0, 0, 0, 0, 0, 256); k.addColorStop(0, `rgba(255,232,170,${o})`); k.addColorStop(1, 'rgba(255,232,170,0)'); q.fillStyle = k; q.beginPath(); q.moveTo(0, 0); q.lineTo(Math.cos(a - w) * 400, Math.sin(a - w) * 400); q.lineTo(Math.cos(a + w) * 400, Math.sin(a + w) * 400); q.fill(); } });
    g.globalCompositeOperation = 'lighter'; const L = Math.max(W, H) * 1.05;
    g.globalAlpha = sun * (.2 + (calm ? 0 : .05 * Math.sin(t * .5))); g.drawImage(s, -20, -30, L, L);
    glow(g, 0, 0, L * .62, '#ffdf9a', sun * .3); g.globalCompositeOperation = 'source-over';
  }
  if (!calm) for (let i = 0; i < 14; i++) { // motes near the camera: gold by day, fireflies at night
    const p = i * 1.7, x = ((i * 83.7 + t * (5 + i % 4 * 2) + Math.sin(t * .5 + p) * 24) % (W + 40)) - 20, y = ((i * 131.3 - t * (4 + i % 3 * 3)) % (H + 40) + H + 40) % (H + 40) - 20, f = .5 + .5 * Math.sin(t * (1 + i % 3 * .5) + p);
    glow(g, x, y, (night > .4 ? 9 : 5) + i % 3 * 2, night > .4 ? (snow ? '#a8d8ff' : '#d8ff7a') : snow ? '#ffffff' : '#fff0b0', f * (night > .4 ? .7 : .45));
  }
  const v = once('corners', 128, 128, q => { const k = q.createRadialGradient(64, 58, 34, 64, 64, 92); k.addColorStop(0, 'rgba(14,10,40,0)'); k.addColorStop(.6, 'rgba(14,10,40,.35)'); k.addColorStop(1, 'rgba(14,10,40,1)'); q.fillStyle = k; q.fillRect(0, 0, 128, 128); });
  g.globalAlpha = corner; g.drawImage(v, 0, 0, W, H); g.restore();
}
// Shadows of clouds passing over the ground, in world space so they stay put when you drag the view.
export function cloudShade(g, x0, y0, w, h, t, z) {
  if (calm) return; const s = once('cshade', 128, 64, q => { const R = rnd(9); for (let i = 0; i < 18; i++) { const x = 24 + R() * 80, y = 20 + R() * 24, r = 12 + R() * 10, k = q.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, 'rgba(12,20,60,.3)'); k.addColorStop(1, 'rgba(12,20,60,0)'); q.fillStyle = k; q.fillRect(x - r, y - r, r * 2, r * 2); } });
  g.save(); g.globalAlpha = .36; for (let i = 0; i < 3; i++) { const L = w * 1.6, x = x0 - w * .4 + ((t * 16 * z + i * L / 3) % L), y = y0 + h * [.12, .46, .7][i], q = w * [.5, .62, .42][i]; g.drawImage(s, x - q / 2, y - q / 4, q, q / 2); } g.restore();
}
