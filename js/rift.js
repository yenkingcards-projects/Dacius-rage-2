// The black hole's two big moments, played full screen on a canvas. "open": the sky over a Sprawl that is all yours
// cracks and tears into a black hole. "dive": your champion falls through it and the Void opens up, 3x the size, with
// rival champions and a giant goose waiting. Tap to jump to the end; each scene ends on cards that say what changed.
import { HEROES, HERO_ORDER, PERKS } from './data.js';
import { heroCard, icon } from './art.js';
import { sfx } from './audio.js';

let el = null, g = null, W = 0, H = 0, raf = 0, t0 = 0, sc = null, fired = 0, end = null, pics = {};
const ease = x => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
const ramp = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const pic = src => pics[src] || (pics[src] = Object.assign(new Image(), { src }));
// a fixed star field and crack pattern, so every frame draws the same sky
const R0 = (n => () => (n = (n * 16807) % 2147483647) / 2147483647)(7);
const STARS = Array.from({ length: 90 }, () => [R0(), R0(), R0() * 1.6 + .4, R0() * 6]);
const CRACKS = Array.from({ length: 7 }, (_, i) => { let a = i / 7 * Math.PI * 2 + R0() * .5, x = 0, y = 0; const pts = [[0, 0]]; for (let k = 0; k < 7; k++) { a += (R0() - .5) * .9; x += Math.cos(a) * (.05 + R0() * .05); y += Math.sin(a) * (.05 + R0() * .05); pts.push([x, y]); } return pts; });

function sky(t, purple) {
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, mix('#0b1030', '#2a0a4a', purple)); gr.addColorStop(1, mix('#1d2a5a', '#5a1a7a', purple));
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (const [x, y, r, p] of STARS) { g.globalAlpha = .4 + .6 * Math.abs(Math.sin(t * 2 + p)); g.fillStyle = '#fff'; g.fillRect(x * W, y * H, r, r); }
  g.globalAlpha = 1;
}
function mix(a, b, k) { const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join()})`; }
function hex(x, y, s, fill, line) {
  g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i; g.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s * .62); }
  g.closePath(); g.fillStyle = fill; g.fill(); if (line) { g.strokeStyle = line; g.lineWidth = 1; g.stroke(); }
}
// a ring-shaped hex map. pull: 0 to 1, how far the hexes have been sucked into (hx, hy).
function field(cx, cy, s, rings, col, pull = 0, hx = 0, hy = 0, t = 0) {
  const list = [];
  for (let q = -rings; q <= rings; q++) for (let r = Math.max(-rings, -q - rings); r <= Math.min(rings, -q + rings); r++) list.push([q, r]);
  list.sort((a, b) => (a[1] + a[0] / 2) - (b[1] + b[0] / 2));
  for (const [q, r] of list) {
    let x = cx + s * 1.5 * q, y = cy + s * .62 * Math.sqrt(3) * (r + q / 2), k = 1;
    if (pull) {
      const d = Math.hypot(x - hx, y - hy), p = ease(pull * 1.6 - d / (W * .9));
      if (p > 0) { const a = Math.atan2(y - hy, x - hx) + p * 2.2, dd = d * (1 - p); x = hx + Math.cos(a) * dd; y = hy + Math.sin(a) * dd; k = 1 - p; }
      if (k < .05) continue;
    }
    const c = col(q, r);
    hex(x, y, s * .92 * k, c[0], c[1]);
    if (c[2] && k > .5) { g.fillStyle = '#20140c'; g.fillRect(x - 1, y - s * .5 * k, 2, s * .45 * k); g.fillStyle = c[2]; g.fillRect(x + 1, y - s * .5 * k + Math.sin(t * 4 + q + r) , s * .3 * k, s * .18 * k); }
  }
}
function hole(x, y, R, t) {
  if (R <= 1) return;
  const gr = g.createRadialGradient(x, y, R * .1, x, y, R);
  gr.addColorStop(0, '#000'); gr.addColorStop(.42, '#08020f'); gr.addColorStop(.7, 'rgba(122,58,224,.85)'); gr.addColorStop(1, 'rgba(122,58,224,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
  g.lineWidth = Math.max(2, R * .06); g.lineCap = 'round';
  for (let i = 0; i < 5; i++) { const a = t * (1.6 + i * .35) + i * 1.3; g.strokeStyle = i % 2 ? 'rgba(90,216,255,.8)' : 'rgba(224,176,255,.9)'; g.beginPath(); g.arc(x, y, R * (.34 + .1 * i), a, a + 2.2); g.stroke(); }
  g.lineCap = 'butt'; g.fillStyle = '#000'; g.beginPath(); g.arc(x, y, R * .3, 0, 7); g.fill();
}
function words(txt, y, size, a = 1, color = '#fff') {
  if (a <= 0) return;
  g.globalAlpha = a; g.font = `700 ${size}px system-ui, -apple-system, 'Segoe UI', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = Math.max(2, size / 9); g.lineJoin = 'round'; g.strokeStyle = 'rgba(20,12,6,.7)'; g.strokeText(txt, W / 2, y); g.fillStyle = color; g.fillText(txt, W / 2, y); g.globalAlpha = 1;
}
function face(src, x, y, s, a = 1, ring = '#ffd04a') {
  const i = pic(src); if (!i.complete || a <= 0) return;
  g.globalAlpha = a; g.fillStyle = '#20140c'; g.beginPath(); g.arc(x, y, s * .6, 0, 7); g.fill();
  g.strokeStyle = ring; g.lineWidth = 3; g.stroke(); g.drawImage(i, x - s / 2, y - s / 2, s, s); g.globalAlpha = 1;
}
// a giant goose shape with glowing eyes, rising out of the dark
function goose(x, y, s, a, t) {
  if (a <= 0) return;
  g.globalAlpha = a; g.fillStyle = '#05010a';
  g.beginPath(); g.ellipse(x, y + s * .55, s * .9, s * .45, 0, Math.PI, 0); g.fill();
  g.beginPath(); g.moveTo(x - s * .12, y + s * .2); g.quadraticCurveTo(x - s * .2, y - s * .5, x + s * .05, y - s * .62); g.lineTo(x + s * .14, y - s * .5); g.quadraticCurveTo(x + s * .02, y - s * .3, x + s * .12, y + s * .2); g.fill();
  g.beginPath(); g.moveTo(x + s * .1, y - s * .6); g.lineTo(x + s * .42, y - s * .52); g.lineTo(x + s * .12, y - s * .46); g.fill();
  const blink = Math.sin(t * 3) > .96 ? .2 : 1; g.fillStyle = '#ff2a2a'; g.shadowColor = '#ff2a2a'; g.shadowBlur = 14;
  g.fillRect(x + s * .04, y - s * .58, s * .07, s * .04 * blink); g.shadowBlur = 0; g.globalAlpha = 1;
}

const SCENES = {
  open: o => ({ len: 10, beats: [[.2, 'whoosh'], [2.8, 'alarm'], [3.5, 'crack'], [4.1, 'crack'], [4.6, 'crack'], [5, 'boom'], [5.1, 'thud'], [7, 'star'], [8.6, 'honk']],
    draw(t) {
      const purple = ease(ramp(t, 2.6, 5)), shake = t > 2.6 && t < 6.5 ? ramp(t, 2.6, 5) * (1 - ramp(t, 5.6, 6.5)) * 9 : 0;
      g.save(); g.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
      sky(t, purple);
      const cx = W / 2, cy = H * .56, s = Math.min(W, H) / 15 * (1 + t * .015), hy = H * .42;
      field(cx, cy, s, 5, (q, r) => (q + r) % 3 ? ['#4cb04a', 'rgba(0,0,0,.25)', '#e8402a'] : ['#3a9a3c', 'rgba(0,0,0,.25)', '#ffd04a'], ramp(t, 5.2, 9), cx, hy, t);
      if (t > 3 && t < 5.4) { const k = ease(ramp(t, 3, 5)); g.strokeStyle = '#e0b0ff'; g.lineWidth = 3; g.shadowColor = '#c080ff'; g.shadowBlur = 12; for (const c of CRACKS) { g.beginPath(); c.slice(0, Math.max(2, Math.round(c.length * k))).forEach(([x, y], i) => (i ? g.lineTo : g.moveTo).call(g, cx + x * W, hy + y * H)); g.stroke(); } g.shadowBlur = 0; }
      hole(cx, hy, ease(ramp(t, 5, 6.6)) * Math.min(W, H) * .3, t);
      goose(cx, hy + Math.min(W, H) * .05, Math.min(W, H) * .22 * ease(ramp(t, 8.4, 9.6)), ramp(t, 8.4, 9.4) * .95, t);
      g.restore();
      if (t > 5 && t < 5.7) { g.fillStyle = `rgba(255,255,255,${1 - ramp(t, 5, 5.7)})`; g.fillRect(0, 0, W, H); }
      words('Every hex of the Sprawl is yours.', H * .14, Math.min(30, W / 15), ramp(t, .4, 1.2) * (1 - ramp(t, 2.6, 3)));
      words('...but the sky is humming.', H * .14, Math.min(30, W / 15), ramp(t, 3, 3.4) * (1 - ramp(t, 4.8, 5)), '#e0b0ff');
      words('A BLACK HOLE!', H * .13, Math.min(52, W / 8), ease(ramp(t, 6.4, 7)), '#ffd04a');
      words('The Sprawl was never the whole world.', H * .2, Math.min(22, W / 20), ramp(t, 7.2, 7.8));
      HERO_ORDER.filter(id => id !== o.lead).slice(0, 5).forEach((id, i, a) => { const ang = Math.PI * (1.15 + .7 * i / Math.max(1, a.length - 1)), R = Math.min(W, H) * .4; face(heroCard(id, 56), cx + Math.cos(ang) * R, hy + Math.sin(ang) * R * .55 + H * .02, 46, ramp(t, 7.6 + i * .15, 8 + i * .15) * .85, '#c080ff'); });
    },
    cards: [['star', 'The Sprawl is yours', `Everything you make is up ${o.prod}% for good.`], ['hole', 'A black hole', 'It swirls where the Duck Emperor\'s lair was. Tap it on the map to jump through.'], ['champ', 'Pick your champion', 'Whoever leads you in gives the whole Void their power.']],
    btn: 'Whoa. Let\'s go!' }),

  dive: o => ({ len: 11, beats: [[.1, 'whoosh'], [1.4, 'whoosh'], [2.8, 'whoosh'], [4, 'boom'], [6, 'star'], [6.6, 'pop'], [6.8, 'pop'], [7, 'pop'], [7.2, 'pop'], [7.4, 'pop'], [9, 'honk'], [10.2, 'coins']],
    draw(t) {
      const cx = W / 2, cy = H / 2, M = Math.max(W, H);
      if (t < 4.1) { // the tunnel
        g.fillStyle = '#05010a'; g.fillRect(0, 0, W, H);
        const sp = 1 + t * .6;
        for (let i = 14; i >= 0; i--) { const z = ((i + t * 2.4 * sp) % 15) / 15, r = z * z * z * M; g.strokeStyle = i % 2 ? `rgba(90,216,255,${z})` : `rgba(192,128,255,${z})`; g.lineWidth = 2 + z * 22; g.beginPath(); g.ellipse(cx + Math.sin(t * 2 + i) * 20 * z, cy, r, r * .8, 0, 0, 7); g.stroke(); }
        for (const [x, y, , p] of STARS) { const a = x * 7 + p, d = ((y + t * .9 * sp) % 1) * M * .7, l = d * .25; g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d); g.lineTo(cx + Math.cos(a) * (d + l), cy + Math.sin(a) * (d + l)); g.stroke(); }
        const s = Math.min(W, H) * (.25 + .12 * t / 4);
        face(heroCard(o.lead, 96), cx + Math.sin(t * 7) * 6, cy + Math.cos(t * 5) * 6, s, 1);
        words(`${HEROES[o.lead].name} leads the way!`, H * .16, Math.min(32, W / 13), ramp(t, .3, .9));
        words('Into the black hole...', H * .84, Math.min(22, W / 18), ramp(t, 1.5, 2) * (1 - ramp(t, 3.6, 4)), '#e0b0ff');
      } else { // the Void opens up
        sky(t, 1);
        const z = 1 + 2.4 * (1 - ease(ramp(t, 4.1, 6.4))), s = Math.min(W, H) / 34 * z;
        field(cx, cy, s, 12, (q, r) => Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) <= 4 ? ['#3a8a4a', 'rgba(255,255,255,.35)'] : (q * 7 + r * 3) % 5 ? ['#3a2a5a', 'rgba(0,0,0,.35)'] : ['#5a3a8a', 'rgba(0,0,0,.35)']);
        hole(cx, cy, s * 1.3, t);
        words('This was the whole Sprawl.', cy + s * 9, Math.min(18, W / 22), ramp(t, 5.4, 5.9) * (1 - ramp(t, 8.4, 8.8)), '#b0ffb0');
        words('THE VOID', H * .1, Math.min(54, W / 7), ease(ramp(t, 5.8, 6.4)), '#e0b0ff');
        words(`${o.size}x bigger. Every hex pays double.`, H * .17, Math.min(20, W / 20), ramp(t, 6.2, 6.8));
        HERO_ORDER.filter(id => id !== o.lead).slice(0, 5).forEach((id, i) => { const a = i / 5 * Math.PI * 2 + .6, R = s * 8.5, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R * .62, p = ease(ramp(t, 6.5 + i * .2, 6.9 + i * .2)); face(heroCard(id, 56), x, y, 40 * p, p, '#ff8a6a'); });
        words('Rival champions are already grabbing land.', H * .84, Math.min(18, W / 22), ramp(t, 7.6, 8.1) * (1 - ramp(t, 8.8, 9)));
        goose(cx, H * .9 - ease(ramp(t, 8.8, 10)) * H * .2, Math.min(W, H) * .32, ramp(t, 8.8, 9.6), t);
        words('Overgoose Nox is waiting at the edge.', H * .84, Math.min(18, W / 22), ramp(t, 9.2, 9.7), '#ffb0a0');
      }
      if (t > 4 && t < 4.8) { g.fillStyle = `rgba(255,255,255,${1 - ramp(t, 4, 4.8)})`; g.fillRect(0, 0, W, H); }
    },
    cards: [['world', `${o.size}x the land`, 'Room for armies far bigger than the Sprawl ever held.'], ['gold', 'Void land pays double', 'Every hex here makes twice what it would on the Sprawl.'], ['yard', 'Your Yard just got bigger', '32×32 tiles, then 36×36 at one-quarter of the Void and 40×40 at three-quarters. Keep everything you built.'], ['champ', `${HEROES[o.lead].name} leads`, PERKS[o.lead].desc], ['raid', 'Five rivals', 'The other champions are taking land too. Beat them to it.'], ...(o.chest ? [['chest', 'Rift chest', `+${o.chest} Golden Ducks, ${o.relic || 'a relic'} and full stores.`]] : [])],
    btn: 'Into the Void!' }),
};

function frame(now) {
  if (!el || !sc) return;
  const t = (now - t0) / 1000;
  while (fired < sc.beats.length && sc.beats[fired][0] <= t) sfx(sc.beats[fired++][1]);
  try { sc.draw(Math.min(t, sc.len)); } catch (e) { console.error('[DR2] rift', e); return showCards(); }
  if (t >= sc.len) return showCards();
  raf = requestAnimationFrame(frame);
}
function showCards() {
  cancelAnimationFrame(raf); if (!el) return; fired = sc.beats.length;
  if (el.querySelector('.rcards')) return;
  const box = document.createElement('div'); box.className = 'rcards';
  box.innerHTML = sc.cards.map(([ic, b, s], i) => `<div class="rcard" style="animation-delay:${i * .18}s">${icon(ic, 40)}<div><b>${b}</b><br><small>${s}</small></div></div>`).join('') + `<button class="rgo t" style="animation-delay:${sc.cards.length * .18}s">${sc.btn}</button>`;
  el.appendChild(box); sfx('cheer');
}
function close() { cancelAnimationFrame(raf); window.removeEventListener('resize', size); if (!el) return; el.className = 'out'; const e = el; el = null; setTimeout(() => e.remove(), 350); const f = end; end = null; f && f(); }
function size() { if (!el) return; if (el.querySelector('.rcards')) return; const c = el.querySelector('canvas'), d = Math.min(2, window.devicePixelRatio || 1); W = window.innerWidth; H = window.innerHeight; c.width = W * d; c.height = H * d; g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); }

// Play a scene. o: { lead: champion id, size, prod, chest, relic }. done runs once it closes.
export function playRift(kind, o, done) {
  if (el) close();
  el = document.createElement('div'); el.id = 'rift';
  el.innerHTML = '<canvas></canvas><button class="vskip t">Skip</button>';
  document.body.appendChild(el); size();
  sc = SCENES[kind]({ lead: 'dacius', size: 3, prod: 10, ...o }); end = done; fired = 0; t0 = performance.now();
  [heroCard(o.lead || 'dacius', 96), ...HERO_ORDER.map(id => heroCard(id, 56))].forEach(pic);
  el.onclick = e => {
    if (e.target.closest('.rgo') || e.target.closest('.vskip')) return close();
    if (!el.querySelector('.rcards')) { try { sc.draw(sc.len); } catch {} showCards(); }
  };
  window.addEventListener('resize', size);
  raf = requestAnimationFrame(frame);
}
export const riftPlaying = () => !!el;
// A cinematic is only available to replay after its real unlock/reward occurred.
// Reading this list cannot unlock or pay for anything.
export function riftReplayKinds(state) {
  return ['open', 'dive'].filter(kind => !!state.rift?.[kind]);
}
// for the tests: the scenes, without a screen
export const _scenes = SCENES;
