// The Sprawl's gravity scar is purely a visual layer. Hexes, terrain yields, hit-testing and
// troop paths retain their real coordinates. Draw the field between terrain and map markers.
const TAU = Math.PI * 2;
const clamp = n => Math.max(0, Math.min(1, n));
export const RIFT_FIELD_RADIUS = 5.6; // in hex radii, so it stays attached to the map as you zoom
export function riftInfluence(x, y, cx, cy, s) {
  if (s <= 0) return 0;
  const d = Math.hypot(x - cx, y - cy) / s;
  return clamp(1 - d / RIFT_FIELD_RADIUS) ** 1.6;
}
const visible = (x, y, r, w, h) => x + r > 0 && y + r > 0 && x - r < w && y - r < h;
const rgba = (rgb, a) => `rgba(${rgb},${clamp(a)})`;
function hex(g, x, y, s) {
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6;
    i ? g.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s) : g.moveTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
  }
  g.closePath();
}
function circle(g, x, y, r) {
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
}
const palette = dark => dark ? { near: '124,238,255', far: '135,94,250', heat: '218,251,255' } : { near: '255,187,108', far: '171,88,255', heat: '255,230,194' };

// On discovered terrain the gravity scar splits into curved luminous cracks. Stays under
// the owning faction's border and map labels, including when the portal is your home base.
export function drawRiftTerrain(g, x, y, s, cx, cy, seed, dark, quality = 1) {
  const k = riftInfluence(x, y, cx, cy, s);
  if (k < .035 || s < 12 || Math.hypot(x - cx, y - cy) < s * .5) return;
  const p = palette(dark), a = Math.atan2(cy - y, cx - x), count = quality > 2 ? 1 : 2;
  g.save();
  hex(g, x, y, s * .955); g.clip();
  g.fillStyle = rgba('31,12,57', k * .68);
  g.fillRect(x - s, y - s, s * 2, s * 2);
  // A lit side of each fissure faces the portal; the black offset is the crack itself.
  for (let i = 0; i < count; i++) {
    const f = (Math.sin(seed * 3.17 + i * 17) + 1) * .5, a0 = a + (i ? .8 : -.7) + (f - .5) * .5;
    let px = x + Math.cos(a0 + Math.PI) * s * .85, py = y + Math.sin(a0 + Math.PI) * s * .85;
    g.beginPath(); g.moveTo(px, py);
    for (let j = 1; j <= 5; j++) {
      const theta = a0 + Math.sin(j * 4.7 + seed) * .44;
      px += Math.cos(theta) * s * .31; py += Math.sin(theta) * s * .31;
      g.lineTo(px, py);
    }
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.lineWidth = Math.max(1.4, s * .075); g.strokeStyle = rgba('12,4,32', k * .8); g.stroke();
    g.lineWidth = Math.max(.75, s * .026); g.strokeStyle = rgba(i ? p.far : p.near, k * .9); g.stroke();
  }
  g.restore();
}

// A broad gravity well over the tiles: dark shadow, purple nebular haze, long spiral
// streamlines and little ash/meteor streaks moving IN to the portal. The opaque disc
// itself is drawn later, on its one interactive hex. Everything else is translucent.
export function drawRiftField(g, x, y, s, t, dark, w, h, calm = false, quality = 1) {
  const R = RIFT_FIELD_RADIUS * s;
  if (!visible(x, y, R, w, h) || R <= 1) return;
  if (calm) t = 0;
  const p = palette(dark);
  g.save();
  const shade = g.createRadialGradient(x, y, 0, x, y, R);
  shade.addColorStop(0, 'rgba(10,4,25,.75)');
  shade.addColorStop(.24, 'rgba(22,7,57,.45)');
  shade.addColorStop(.54, rgba(p.far, .20));
  shade.addColorStop(.82, rgba(p.far, .085));
  shade.addColorStop(1, 'rgba(20,6,40,0)');
  g.fillStyle = shade; circle(g, x, y, R);
  g.lineCap = 'round';
  const strands = quality > 2 ? 3 : 5;
  for (let i = 0; i < strands; i++) {
    g.beginPath();
    const phase = i * TAU / strands + t * .10;
    for (let j = 0; j <= 24; j++) {
      const u = j / 24, r = s * (.8 + (RIFT_FIELD_RADIUS - .8) * u), a = phase + (1 - u) ** 2 * 4;
      const xx = x + Math.cos(a) * r, yy = y + Math.sin(a) * r;
      j ? g.lineTo(xx, yy) : g.moveTo(xx, yy);
    }
    const grad = g.createRadialGradient(x, y, s * .4, x, y, R);
    grad.addColorStop(0, rgba(p.heat, .68)); grad.addColorStop(.24, rgba(p.far, .52)); grad.addColorStop(.85, rgba(p.far, .14)); grad.addColorStop(1, rgba(p.far, 0));
    g.strokeStyle = grad; g.lineWidth = Math.max(1.1, s * .075); g.stroke();
  }
  // Deterministic particle positions, not Math.random; pause all motion for reduced motion.
  const particles = quality > 2 ? 14 : 42;
  for (let i = 0; i < particles; i++) {
    const phase = i * .6180339887;
    const u = 1 - ((phase + t * (.075 + (i % 5) * .009)) % 1);
    const r = s * (.78 + (RIFT_FIELD_RADIUS - .78) * u);
    const a = i * 2.399963 + t * .10 + (1 - u) ** 2 * 4;
    const dx = Math.cos(a), dy = Math.sin(a), len = s * (.09 + .21 * (1 - u));
    const alpha = Math.sin(u * Math.PI) * .82;
    g.strokeStyle = rgba(i % 3 ? p.near : p.far, alpha); g.lineWidth = Math.max(.8, s * .035);
    g.beginPath(); g.moveTo(x + dx * r, y + dy * r);
    g.lineTo(x + dx * r + dx * len - dy * len * .9, y + dy * r + dy * len + dx * len * .9); g.stroke();
  }
  g.restore();
}

// A dark event horizon with an asymmetric accretion disk and bright lensed arc. Its
// central silhouette is smaller than a tile even at full zoom, so taps remain honest.
export function drawRiftPortal(g, x, y, s, t, dark, w, h, calm = false, quality = 1) {
  const R = s * 1.1;
  if (!visible(x, y, R * 1.6, w, h) || R <= 0) return;
  if (calm) t = 0;
  const p = palette(dark), skew = -.28, core = s * .36;
  g.save();
  const halo = g.createRadialGradient(x, y, core * .55, x, y, R * 1.2);
  halo.addColorStop(0, rgba(p.near, .82)); halo.addColorStop(.26, rgba(p.near, .68));
  halo.addColorStop(.54, rgba(p.far, .76)); halo.addColorStop(1, rgba(p.far, 0));
  g.fillStyle = halo; circle(g, x, y, R * 1.2);
  // The rear of the disk sits behind the hole. Vary its arc orientation around a fixed tilt.
  for (let i = 0; i < 5; i++) {
    const r = R * (.53 + .115 * i), start = t * (.53 - i * .05) + i * .78;
    g.beginPath(); g.ellipse(x, y, r, r * .42, skew, start, start + TAU * .84);
    g.strokeStyle = rgba(i < 2 ? p.heat : p.far, .87 - i * .11); g.lineWidth = Math.max(1.15, s * (.10 - i * .012)); g.stroke();
  }
  // Dark disc and thin photon ring: true black, very readable even at world-map zoom.
  g.fillStyle = '#020108'; circle(g, x, y, core);
  g.strokeStyle = rgba(p.heat, .94); g.lineWidth = Math.max(1, s * .037);
  g.beginPath(); g.arc(x, y, core * 1.01, Math.PI * 1.05, Math.PI * 1.94); g.stroke();
  // Lensing pulls the front of the disc around the event horizon.
  g.strokeStyle = rgba(p.near, .92); g.lineWidth = Math.max(1.4, s * .065);
  g.beginPath(); g.ellipse(x, y + core * .09, R * .65, R * .40, skew, .05, Math.PI * .99); g.stroke();
  g.strokeStyle = rgba(p.heat, .9); g.lineWidth = Math.max(1, s * .025);
  g.beginPath(); g.ellipse(x, y + core * .055, R * .65, R * .40, skew, .25, Math.PI * .84); g.stroke();
  if (quality <= 2 && s >= 22) {
    g.fillStyle = rgba(p.heat, .85);
    for (let i = 0; i < 6; i++) {
      const a = t * .8 + i * TAU / 6, r = R * .83;
      circle(g, x + Math.cos(a) * r, y + Math.sin(a) * r * .56, Math.max(.8, s * .028));
    }
  }
  g.restore();
}
