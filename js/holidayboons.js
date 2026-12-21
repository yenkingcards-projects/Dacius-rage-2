// Holiday boons for Hold the Line: offered while their event is on, and always in its lair. Data and what they do. No DOM.
// Each kind of boon is a template (T below) that an event dresses up with its own name, picture and words.
// Duckmas's twenty are listed here; the other months' eight each come from events.js.
// Same fields as boons.js, plus hooks the sim calls with (s = the siege, n = how many you took, ...):
//   tick(s, n)        eight times a second (every(s, key, seconds) makes a timer)
//   wave(s, n)        a wave starts           cast(s, n, h)     a champion used their power
//   kill(s, n, u)     a duck was bonked       leak(s, n, u)     a duck reached the flag
//   shot(s, n, b, f)  a turret fired at f     mul(s, n, b)      times this much turret damage
// Damage is hit(s, duck, amount): it grows with the level, so a boon is as good late as early.
const every = (s, k, t) => { const m = s.hb; if (m[k] === undefined) m[k] = s.t + t * .5; if (s.t < m[k]) return false; m[k] = s.t + t; return true; };
const live = s => s.ducks.filter(u => !u.dead), hit = (s, u, n) => s.hurt(u, n * s.mul);
const lead = l => l.filter(u => !u.gold).sort((a, b) => b.d - a.d)[0], tough = l => l.filter(u => !u.gold).sort((a, b) => b.hp - a.hp)[0];
const flag = s => s.road.pts[s.road.pts.length - 1], any = (s, l) => l[Math.floor(s.r() * l.length)];
const boom = (s, x, y, r, c) => s.fx.push({ k: 'splat', x, y, r, ttl: .45, max: .45, c });
const say = (s, x, y, txt, c) => s.ev.push({ k: 'say', x, y, txt, c });
const toss = (s, a, b, pic) => s.fx.push({ k: 'toss', x1: a.x, y1: a.y, x2: b.x, y2: b.y, ttl: .4, max: .4, pic });

import { EV } from './events.js';

const T = {
  stocking: o => ({ rar: 1, max: 3, wave: (s, n) => { s.coins += 35 * n; } }),
  cocoa: o => ({ rar: 1, max: 2, cast: (s, n) => { for (const c of s.crew) if (!c.dead) c.hp = Math.min(c.max, c.hp + c.max * .35 * n); } }),
  nice: o => ({ rar: 1, max: 2, wave: s => { s.hb.nice = Math.min(5, (s.hb.nice || 0) + 1); }, leak: s => { s.hb.nice = 0; }, mul: (s, n) => 1 + .08 * n * (s.hb.nice || 0) }),
  coal: o => ({ rar: 1, max: 2, cast: (s, n, h) => { boom(s, h.x, h.y, 5, '#ff8a3a'); for (const u of live(s)) if (Math.hypot(u.x - h.x, u.y - h.y) < 5) { u.burn = 4; u.burnD = Math.max(u.burnD, 22 * n * s.mul); } } }),
  eggnog: o => ({ rar: 1, max: 3, now: s => { for (const h of s.heroes) { h.max *= 1.4; if (h.dead) s.wake(h); h.hp = h.max; } } }),
  bells: o => ({ rar: 1, max: 2, wave: (s, n) => { for (const u of live(s)) u.stun = Math.max(u.stun, 2 * n); } }),
  mistletoe: o => ({ rar: 2, max: 2, tick: (s, n) => { if (!every(s, 'love', 7)) return; const u = lead(live(s)); if (u) { u.stun = Math.max(u.stun, (u.boss ? 1 : 2.5) * n); say(s, u.x, u.y, o.say || 'Ooh!', o.c || '#ff9ac8'); } } }),
  lights: o => ({ rar: 2, max: 2, tick: (s, n) => { if (!every(s, 'zap', 1)) return; for (const p of s.pads) if (p.b) for (const u of live(s)) if (!u.fly && Math.hypot(u.x - p.x - 1, u.y - p.y - 1) < 2.6) { hit(s, u, 9 * n); s.fx.push({ k: 'shot', x1: p.x + 1, y1: p.y + 1, x2: u.x, y2: u.y, ttl: .15, max: .15, c: any(s, ['#ff5a4a', '#ffd24c', '#6ad86a', '#5ab4ff']) }); } } }),
  naughty: o => ({ rar: 2, max: 2, tick: (s, n) => { if (!every(s, 'list', 7)) return; const u = tough(live(s)); if (u) { u.mark = 5 * n; say(s, u.x, u.y, o.say || 'Marked!', '#ff8a6a'); } } }),
  carol: o => ({ rar: 2, max: 2, kill: (s, n) => { if (s.kills % 18) return; for (const u of live(s)) u.stun = Math.max(u.stun, (u.boss ? .6 : 1.2) * n); const [x, y] = flag(s); say(s, x, y, o.say || 'Hooray!', '#ffe27a'); } }),
  elephant: o => ({ rar: 2, max: 2, kill: (s, n, u) => { if (!u.boss && !['honker', 'knight'].includes(u.type)) return; const k = Math.floor(s.r() * 3); if (k === 0) { s.coins += 30 * n; say(s, u.x, u.y, `${o.say || 'Prize'}: coins!`, '#ffe27a'); } else if (k === 1 && s.lives < s.maxLives) { s.lives = Math.min(s.maxLives, s.lives + n); say(s, u.x, u.y, `${o.say || 'Prize'}: flag!`, '#9adfff'); } else { s.rage = Math.min(s.rageMax, s.rage + s.rageMax * .12 * n); say(s, u.x, u.y, `${o.say || 'Prize'}: rage!`, '#ff9a6a'); } } }),
  icicle: o => ({ rar: 2, max: 2, shot: (s, n, b, f) => { if ((s.hb.ice = (s.hb.ice || 0) + 1) % 10) return; f.slow = Math.max(f.slow, 2.5); toss(s, { x: f.x - .01, y: f.y }, f, o.pic); hit(s, f, 60 * n); } }),
  nose: o => ({ rar: 2, max: 2, tick: (s, n) => { const l = live(s).filter(u => !u.gold).sort((a, b) => b.d - a.d).slice(0, 4); if (!l.length || !every(s, 'nose', 6)) return; const [x, y] = flag(s); for (const u of l) { s.fx.push({ k: 'shot', x1: x, y1: y, h1: 50, x2: u.x, y2: u.y, ttl: .35, max: .35, c: '#ff4a3a' }); hit(s, u, 50 * n); } s.sounds.push('beam'); } }),
  fruitcake: o => ({ rar: 3, max: 2, tick: (s, n) => { let l = live(s); if (!l.length || !every(s, 'cake', 8)) return; const [x, y] = flag(s); let a = { x, y }; for (let i = 0; i < 6 && l.length; i++) { const u = l.sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))[0]; l = l.filter(o => o !== u); toss(s, a, u, o.pic); hit(s, u, 75 * n); a = u; } s.sounds.push('thud'); } }),
  workshop: o => ({ rar: 3, max: 2, tick: (s, n) => { if (!s.started || s.crew.filter(c => c.toy && !c.dead).length >= 6 * n || !every(s, 'toy', 12)) return; const p = s.mkCrew('bruiser', s.road.total * .68 + s.r() * 3, s.r() - .5); p.pal = p.toy = 1; s.crew.push(p); say(s, p.x, p.y, o.say || 'A helper!', '#9aff9a'); } }),
  wind: o => ({ rar: 3, max: 1, leak: s => { if (s.t < (s.hb.wind || 0)) return; s.hb.wind = s.t + 8; for (const u of live(s)) { u.d = Math.max(0, u.d - (u.boss ? 2 : 6)); u.slow = Math.max(u.slow, 3); s.place(u); } const [x, y] = flag(s); say(s, x, y, o.say || 'Whoosh!', '#c8f0ff'); } }),
  house: o => ({ rar: 3, max: 1, now: s => { s.maxLives += 4; s.lives += 4; } }),
  twelve: o => ({ rar: 3, max: 1, kill: (s, n, u) => { if (s.kills % 12) return; const l = live(s); for (let i = 0; i < 12 && l.length; i++) { const q = any(s, l); toss(s, u, q, o.pic); s.hb.q.push([q, 28]); } } }),
  sleigh: o => ({ rar: 3, max: 1, tick: s => { const l = live(s); if (l.length < 2 || !every(s, 'sleigh', 20)) return; s.fx.push({ k: 'sleigh', ttl: 1.6, max: 1.6, pic: o.pic }); for (const u of l) { boom(s, u.x, u.y, 1.2, any(s, o.cols || ['#e03c32', '#5cc44c', '#ffd24c'])); hit(s, u, 60); } s.sounds.push('boom'); } }),
  miracle: o => ({ rar: 3, max: 1, leak: s => { if (s.lives > 0 || s.hb.miracle) return; s.hb.miracle = 1; s.lives = Math.min(5, s.maxLives); for (const u of live(s)) u.stun = 4; const [x, y] = flag(s); say(s, x, y, o.say || 'Saved!', '#ffe27a'); s.sounds.push('star'); } }),
};
// [kind, icon, name, words, what the ducks shout]
const XMAS = [
  ['stocking', 'stocking', 'Stocking Stuffer', 'Every wave starts with 35 more coins'],
  ['cocoa', 'cocoa', 'Hot Cocoa', 'Every champion power also heals your whole side by 35%'],
  ['nice', 'nice', 'Nice List', 'Turrets hit 8% harder for every wave without a flag hit, up to 5 waves'],
  ['coal', 'coal', 'Lump of Coal', 'Champion powers set every duck close by on fire'],
  ['eggnog', 'eggnog', 'Extra Thick Eggnog', 'Champions get 40% more health and are back on their feet'],
  ['bells', 'bell', 'Sleigh Bells', 'Each wave opens with a jingle that stops every duck on the road for 2 seconds'],
  ['mistletoe', 'mistletoe', 'Mistletoe', 'Every 7 seconds the duck in front falls in love and stops to stare', 'Aww!'],
  ['lights', 'lights', 'Tangled Lights', 'Turrets are wrapped in lights that zap ducks walking past'],
  ['naughty', 'naughty', 'Naughty List', 'Every 7 seconds the toughest duck is put on the list: it takes 50% more damage', 'Naughty!'],
  ['carol', 'carol', 'Carol Singers', 'Every 18 bonks your side bursts into song and stuns every duck', 'Fa la la!'],
  ['elephant', 'gift', 'White Elephant', 'Big ducks drop a present: coins, flag health or rage', 'Present'],
  ['icicle', 'icicle', 'Falling Icicles', 'Every 10th turret shot drops an icicle that hurts a lot and slows'],
  ['nose', 'nose', 'Red Nose', 'Every 6 seconds the flag fires a red beam at the 4 ducks closest to it'],
  ['fruitcake', 'fruitcake', 'Indestructible Fruitcake', 'Every 8 seconds a fruitcake bounces off 6 ducks. Nobody wants to keep it'],
  ['workshop', 'toy', 'Toy Workshop', 'Every 12 seconds the elves finish a toy fighter that joins you, up to 6', 'New toy!'],
  ['wind', 'wind', 'North Wind', 'When the flag is hit, the North Wind blows every duck back down the road'],
  ['house', 'ginger', 'Gingerbread House', 'A cosy house around the flag: 4 more flag health, right now'],
  ['twelve', 'bauble', 'Twelve Days', 'Every 12th bonk throws 12 ornaments at the ducks'],
  ['sleigh', 'sleigh', 'Special Delivery', 'Every 20 seconds a sleigh flies over and drops exploding presents on the whole road'],
  ['miracle', 'miracle', 'Christmas Miracle', 'Once a fight, when the flag would fall, it gets 5 back and every duck freezes', 'A miracle!'],
];
const make = (ev, pre, [kind, pic, name, desc, sayIt], cols) => ({ id: pre + '_' + kind, icon: pic, name, desc, holiday: ev, ...T[kind]({ pic, say: sayIt, cols }) });
export const BOON_KINDS = Object.keys(T);
export const HOLIDAY_BOONS = [
  ...XMAS.map(b => make('christmas', 'xm', b)),
  ...Object.entries(EV).flatMap(([ev, e]) => e.boons.map(b => make(ev, e.icon.split('_')[0], b, e.theme.gifts))),
];
