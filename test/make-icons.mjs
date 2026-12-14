// Draws the game's icons into icons/. Needs @napi-rs/canvas (dev only): node test/make-icons.mjs
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import fs from 'fs';
GlobalFonts.registerFromPath('/usr/share/fonts/opentype/inter/InterDisplay-Black.otf', 'IDB');
const INK = '#1b0905';
// draw on a 512 design grid. opts: full (square bleed), rays, banner, small (thicker strokes)
function draw(size, o) {
  const c = createCanvas(size, size), g = c.getContext('2d'), k = size / 512;
  g.scale(k, k);
  // background shape
  g.save();
  if (!o.full) { g.beginPath(); g.roundRect(0, 0, 512, 512, o.small ? 110 : 96); g.clip(); }
  const bg = g.createRadialGradient(256, 300, 20, 256, 290, 380);
  if (o.small) { bg.addColorStop(0, '#e8361a'); bg.addColorStop(1, '#6a0810'); } else { bg.addColorStop(0, '#ff9a2a'); bg.addColorStop(.35, '#e8361a'); bg.addColorStop(.75, '#8e0d12'); bg.addColorStop(1, '#3a0408'); }
  g.fillStyle = bg; g.fillRect(0, 0, 512, 512);
  if (o.rays) {
    g.save(); g.translate(256, 300);
    for (let i = 0; i < 18; i++) { g.rotate(Math.PI * 2 / 18); g.beginPath(); g.moveTo(0, 0); g.lineTo(-38, -420); g.lineTo(38, -420); g.closePath(); g.fillStyle = i % 2 ? 'rgba(255,220,120,.16)' : 'rgba(255,240,180,.07)'; g.fill(); }
    g.restore();
    // embers
    const r = s => { let x = Math.sin(s * 99.1) * 43758.5; return x - Math.floor(x); };
    for (let i = 0; i < 26; i++) { const x = 40 + r(i) * 432, y = 30 + r(i + 50) * 300, rr = 3 + r(i + 9) * 6; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fillStyle = `rgba(255,${180 + r(i + 3) * 70 | 0},90,${.35 + r(i + 7) * .5})`; g.fill(); }
  }
  // flame behind the 2
  const flame = (sc, col, oy) => {
    g.save(); g.translate(256, 470 + oy); g.scale(sc, sc);
    g.beginPath();
    g.moveTo(-190, 0);
    g.bezierCurveTo(-250, -120, -190, -200, -150, -250);
    g.bezierCurveTo(-140, -190, -110, -170, -95, -160);
    g.bezierCurveTo(-120, -260, -60, -360, 0, -420);
    g.bezierCurveTo(10, -330, 50, -290, 80, -255);
    g.bezierCurveTo(95, -300, 120, -320, 150, -345);
    g.bezierCurveTo(150, -270, 260, -170, 190, 0);
    g.closePath(); g.fillStyle = col; g.fill();
    if (o.outline !== false) { g.lineWidth = (o.small ? 16 : 12) / sc; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); }
    g.restore();
  };
  if (!o.small) {
  flame(1, '#ff4a1a', 0);
  g.save(); const o2 = o.outline; o.outline = false; flame(.78, '#ff9a1e', -20); flame(.52, '#ffe066', -40); o.outline = o2; g.restore();
  }
  // the big 2
  const fs_ = o.small ? 470 : 360, cy = o.small ? 432 : (o.banner ? 380 : 410);
  g.font = `${fs_}px IDB`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.save(); g.translate(256, cy); g.rotate(o.small ? 0 : -.06);
  g.lineJoin = 'round'; g.strokeStyle = INK;
  if (!o.small) { g.lineWidth = 44; g.strokeText('2', 8, 10); g.fillStyle = INK; g.fillText('2', 8, 10); }
  g.lineWidth = o.small ? 60 : 34; g.strokeText('2', 0, 0);
  const gold = g.createLinearGradient(0, -fs_ * .72, 0, 0);
  gold.addColorStop(0, '#fffbd0'); gold.addColorStop(.35, '#ffd23a'); gold.addColorStop(.7, '#ffa21a'); gold.addColorStop(1, '#e0560e');
  g.fillStyle = gold; g.fillText('2', 0, 0);
  if (!o.small) { // shine
    g.save(); g.beginPath(); g.rect(-200, -fs_, 400, fs_ * .42); g.clip(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillText('2', -4, -6); g.restore();
  }
  g.restore();
  if (o.banner) {
    g.save(); g.translate(256, 452); g.rotate(-.04);
    g.beginPath(); g.moveTo(-200, -34); g.lineTo(200, -34); g.lineTo(184, 0); g.lineTo(200, 34); g.lineTo(-200, 34); g.lineTo(-184, 0); g.closePath();
    g.fillStyle = '#2a0a06'; g.fill(); g.lineWidth = 8; g.strokeStyle = '#ffcf3a'; g.lineJoin = 'round'; g.stroke();
    g.font = '52px IDB'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd23a'; g.fillText('RAGE', 0, 3);
    g.restore();
  }
  if (!o.full) { g.restore(); g.save(); g.beginPath(); g.roundRect(3, 3, 506, 506, o.small ? 108 : 94); g.lineWidth = o.small ? 18 : 8; g.strokeStyle = INK; g.stroke(); g.restore(); }
  else g.restore();
  return c;
}
const out = new URL('../icons', import.meta.url).pathname; fs.mkdirSync(out, { recursive: true });
const save = (n, c) => fs.writeFileSync(`${out}/${n}`, c.toBuffer('image/png'));
save('favicon-16.png', draw(16, { small: true, outline: true }));
save('favicon-32.png', draw(32, { small: true, outline: true }));
save('favicon-48.png', draw(48, { small: true, outline: true }));
save('apple-touch-icon.png', draw(180, { full: true, rays: true, banner: true, outline: true }));
save('icon-192.png', draw(192, { rays: true, banner: true, outline: true }));
save('icon-512.png', draw(512, { rays: true, banner: true, outline: true }));
save('maskable-512.png', (() => { const c = createCanvas(512, 512), g = c.getContext('2d'); const inner = draw(512, { full: true, rays: true, banner: true, outline: true }); g.drawImage(inner, 0, 0); return c; })());
// preview sheet
const p = createCanvas(900, 560), pg = p.getContext('2d'); pg.fillStyle = '#ddd'; pg.fillRect(0, 0, 900, 560);
pg.drawImage(draw(512, { rays: true, banner: true, outline: true }), 10, 10);
pg.drawImage(draw(180, { full: true, rays: true, banner: true, outline: true }), 540, 10);
const s32 = draw(32, { small: true, outline: true }), s16 = draw(16, { small: true, outline: true });
pg.drawImage(s32, 540, 220); pg.drawImage(s16, 590, 228);
pg.imageSmoothingEnabled = false; pg.drawImage(s32, 540, 280, 128, 128); pg.drawImage(s16, 690, 280, 128, 128);
fs.writeFileSync('/tmp/icon-preview.png', p.toBuffer('image/png'));
