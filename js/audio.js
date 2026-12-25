// Tiny synthesised sound effects (WebAudio, no files).
let ac = null, on = true;
export function setSound(v) { on = v; }
export function unlock() { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; } } if (ac && ac.state === 'suspended') ac.resume(); }
const last = {};
function tone(f, d, type = 'square', vol = .05, slide = 0) {
  if (!on || !ac) return;
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .02);
}
const SFX = {
  tap: () => tone(660, .05, 'square', .03),
  build: () => { tone(330, .08); setTimeout(() => tone(495, .1), 70); },
  coin: () => { tone(880, .06, 'square', .035); setTimeout(() => tone(1320, .08, 'square', .035), 50); },
  drop: () => tone(520, .06, 'triangle', .05, .6),
  bullet: () => tone(1600, .03, 'square', .015, .5),
  clap: () => tone(180, .15, 'sawtooth', .06, .4),
  beam: () => tone(900, .2, 'sawtooth', .025, 1.8),
  paint: () => tone(300, .12, 'triangle', .03, 1.4),
  honk: () => tone(240, .25, 'sawtooth', .05, .8),
  rocket: () => { tone(500, .16, 'sawtooth', .025, 3); setTimeout(() => tone(140, .18, 'sawtooth', .05, .4), 170); },
  boom: () => tone(110, .3, 'sawtooth', .08, .3),
  crack: () => tone(220, .08, 'square', .04, .5),
  quack: () => { tone(500, .07, 'sawtooth', .04, .7); setTimeout(() => tone(420, .09, 'sawtooth', .04, .7), 80); },
  oof: () => tone(260, .1, 'triangle', .04, .6),
  power: () => { tone(400, .1); setTimeout(() => tone(600, .1), 80); setTimeout(() => tone(900, .18), 160); },
  rally: () => tone(740, .08, 'triangle', .05),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, .15, 'square', .05), i * 120)),
  lose: () => [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, .2, 'triangle', .05), i * 160)),
  star: () => [784, 988, 1318].forEach((f, i) => setTimeout(() => tone(f, .12, 'square', .045), i * 70)),
  cheer: () => [523, 659, 784, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, .12, 'triangle', .05), i * 90)),
  thud: () => { tone(90, .18, 'sine', .12, .5); tone(160, .08, 'square', .03, .5); },
  whoosh: () => tone(300, .18, 'sawtooth', .02, 3),
  clear: () => { tone(200, .1, 'sawtooth', .04, .6); setTimeout(() => tone(700, .12, 'triangle', .04, 1.4), 90); },
  pop: () => tone(900, .05, 'sine', .06, .5),
  coins: () => [1046, 1318, 1568].forEach((f, i) => setTimeout(() => tone(f, .06, 'square', .03), i * 50)),
  alarm: () => { tone(600, .15, 'square', .04); setTimeout(() => tone(450, .15, 'square', .04), 170); },
  chime: () => { tone(1318, .5, 'sine', .05); setTimeout(() => tone(1976, .6, 'sine', .03), 60); },
  // one bright, happy quack with nothing after it
  gquack: () => { tone(740, .1, 'triangle', .09, 1.25); tone(370, .12, 'square', .03, 1.2); setTimeout(() => { tone(980, .16, 'triangle', .09, .8); tone(490, .16, 'square', .03, .8); }, 110); },
  hum: () => tone(110, 1.6, 'sine', .05, 1.02),
};
export function sfx(n) { const now = performance.now(); if (last[n] && now - last[n] < 45) return; last[n] = now; (SFX[n] || SFX.tap)(); }
