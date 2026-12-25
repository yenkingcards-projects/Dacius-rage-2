// Hold the Line data: what a champion does when posted on a turret, the two final upgrades of each turret,
// and the boons you pick from between waves. No DOM.
import { HEROES } from './data.js';
import { HOLIDAY_BOONS } from './holidayboons.js';

// Post a champion on a turret and it gets this. What each one means is in Siege.tower().
export const POSTS = {
  dacius:      'Fires 60% faster',
  twobeard:    'Every 4th shot stuns',
  wheresscuba: 'Far range, ignores armor',
  barnold:     '+80% damage',
  thrillhouse: 'Double coins',
  bbear:       'Turrets nearby fire 30% faster',
};
// The last upgrade of a turret is a choice of two.
export const PATHS = {
  gerald: [{ id: 'squad', name: 'Gerald Squad', desc: 'Fires twice as fast' }, { id: 'golden', name: 'Golden Honk', desc: '+50% damage, +6 coins a bonk' }],
  paint:  [{ id: 'puddle', name: 'Paint Puddle', desc: 'Splats a whole crowd' }, { id: 'glue', name: 'Super Glue', desc: 'Ducks barely crawl' }],
  clap:   [{ id: 'arena', name: 'Arena Speaker', desc: '+40% range and splash' }, { id: 'bass', name: 'Bass Drop', desc: 'Knocks ducks back' }],
  flak:   [{ id: 'finale', name: 'Grand Finale', desc: '+60% splash, +30% damage' }, { id: 'ground', name: 'Ground Show', desc: 'Hits walkers too' }],
  laser:  [{ id: 'prism', name: 'Prism', desc: 'Hits 3 ducks at once' }, { id: 'big', name: 'Duck Melter', desc: 'x2.2 damage to big ducks' }],
  arc: [{ id: 'storm', name: 'Thunderstorm', desc: 'Chains to 5 ducks, +15% range' }, { id: 'surge', name: 'Armor Surge', desc: 'Chains to 2, +50% damage, pierces armor' }],
  gravity: [{ id: 'eventhorizon', name: 'Event Horizon', desc: '+45% splash and stronger pull' }, { id: 'singularity', name: 'Singularity', desc: '+70% damage, longer slow' }],
};
// Two turrets within PAIR_R tiles of each other help out. Each pair counts once per turret. to: who gets better.
export const PAIR_R = 5.2;
export const PAIRS = [
  { a: 'paint', b: 'gerald', to: 'gerald', name: 'Wet Feathers', desc: 'Gerald hits 35% harder', dmg: 1.35 },
  { a: 'paint', b: 'laser', to: 'laser', name: 'Shiny Target', desc: 'Laser hits 40% harder', dmg: 1.4 },
  { a: 'paint', b: 'clap', to: 'clap', name: 'Splash Zone', desc: 'Clap reaches a bigger crowd', splash: 1.4 },
  { a: 'clap', b: 'gerald', to: 'gerald', name: 'Backbeat', desc: 'Gerald fires 30% faster', rate: 1.3 },
  { a: 'clap', b: 'laser', to: 'laser', name: 'Light Show', desc: 'Laser fires 25% faster', rate: 1.25 },
  { a: 'gerald', b: 'flak', to: 'flak', name: 'Lookout', desc: 'Rockets reach 25% farther', range: 1.25 },
  { a: 'laser', b: 'flak', to: 'flak', name: 'Laser Guided', desc: 'Rockets hit 40% harder', dmg: 1.4 },
  { a: 'paint', b: 'arc', to: 'arc', name: 'Conductive Paint', desc: 'Arc hits 30% harder', dmg: 1.3 },
  { a: 'gravity', b: 'clap', to: 'clap', name: 'Collapsed Chorus', desc: 'Clap reaches a 40% bigger crowd', splash: 1.4 },
  { a: 'arc', b: 'gravity', to: 'gravity', name: 'Charged Rift', desc: 'Gravity fires 25% faster', rate: 1.25 },
];
// Special spots beside the road: two or so of each on every board.
export const SPOTS = {
  hill: { name: 'Hilltop', desc: '+35% range', range: 1.35 },
  amp:  { name: 'Power outlet', desc: '+40% damage', dmg: 1.4 },
};
// Boons. rar 1 common, 2 rare, 3 epic. max: how often you can take it. hero: only with that champion here.
// tower: only once that turret is unlocked. team: needs this many champions. now(s): happens right away.
// Everything else is read with s.has(id) inside the sim.
export const BOONS = [
  { id: 'fast', rar: 1, max: 3, icon: 'speed', name: 'Quick Hands', desc: 'Turrets fire 15% faster' },
  { id: 'dmg', rar: 1, max: 3, icon: 'tower', name: 'Bigger Bits', desc: 'Turrets deal 20% more' },
  { id: 'range', rar: 1, max: 2, icon: 'world', name: 'Good Glasses', desc: 'Turrets reach 12% farther' },
  { id: 'coins', rar: 1, max: 9, icon: 'chest', name: 'Couch Coins', desc: 'A pile of coins right now', now: s => { s.coins += 90 + s.wave * 30; } },
  { id: 'bounty', rar: 1, max: 2, icon: 'duck', name: 'Duck Bounty', desc: '+30% coins for every bonk' },
  { id: 'cheap', rar: 2, max: 1, icon: 'hammer', name: 'Bulk Deal', desc: 'Building costs 20% less' },
  { id: 'help', rar: 2, max: 1, icon: 'squad', name: 'Helping Hands', desc: '3 Hoopers join every wave' },
  { id: 'patch', rar: 2, max: 3, icon: 'flag', name: 'Patch the Flag', desc: 'The flag gets 3 back', when: s => s.lives < s.maxLives - 1, now: s => { s.lives = Math.min(s.maxLives, s.lives + 3); } },
  { id: 'sticky', rar: 2, max: 1, icon: 'plan', name: 'Wet Paint', desc: 'Slowed ducks take 30% more' , tower: 'paint' },
  ...[['gerald', 'Team Gerald'], ['clap', 'Clap Back'], ['flak', 'Fireworks Show'], ['laser', 'Laser Focus'], ['arc', 'Storm Charge'], ['gravity', 'Heavy Space']].map(([t, name]) => ({ id: 't_' + t, rar: 1, max: 2, tower: t, name, desc: 'These deal 45% more' })),
  { id: 'buff', rar: 2, max: 2, icon: 'champ', name: 'Champion Snacks', desc: 'Champions get +50% health and damage', now: s => { for (const h of s.heroes) { h.max *= 1.5; h.hp *= 1.5; h.dmg *= 1.5; } } },
  { id: 'quick', rar: 2, max: 2, icon: 'clock', name: 'Second Wind', desc: 'Powers are back 30% sooner' },
  { id: 'tag', rar: 3, max: 1, team: 2, icon: 'pals', name: 'Tag Team', desc: 'Each power takes 6s off the others' },
  { id: 'coach', rar: 3, max: 1, icon: 'champ', name: 'Post Masters', desc: 'Turrets with a champion deal 60% more' },
  { id: 'x_dacius', rar: 3, max: 1, hero: 'dacius', name: 'Encore!', desc: 'RAGE lasts twice as long' },
  { id: 'x_twobeard', rar: 3, max: 1, hero: 'twobeard', name: 'Thunder Clap', desc: 'CLAP also hits hard and shoves ducks back' },
  { id: 'x_wheresscuba', rar: 3, max: 1, hero: 'wheresscuba', name: 'Root Access', desc: 'Hacked ducks take 50% more' },
  { id: 'x_barnold', rar: 3, max: 1, hero: 'barnold', name: 'Double Sweep', desc: 'LASER SWEEP reaches twice as far' },
  { id: 'x_thrillhouse', rar: 3, max: 1, hero: 'thrillhouse', name: 'Pal Party', desc: 'PALS brings 8 tougher pals' },
  { id: 'x_bbear', rar: 3, max: 1, hero: 'bbear', name: 'Butterfly Storm', desc: 'BUTTERFLIES wakes champions and mends the flag' },
  ...HOLIDAY_BOONS, // only dealt in a siege with that holiday
].map(b => b.hero && !HEROES[b.hero] ? null : b).filter(Boolean);
