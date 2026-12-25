// An opt-in, isolated developer playtest. Never reads or alters a real game save.
import { B, U, HERO_ORDER, WORLD_R, VOID_R } from './data.js';
import { makeWorld, landBonus } from './world.js';
import { hash } from './rng.js';

export function demoMode(search = globalThis.location?.search || '') {
  const p = new URLSearchParams(search), mode = p.get('voiddemo');
  return p.has('debug') && ['entry', 'late', 'echo', 'td'].includes(mode) ? mode : null;
}
export function demoSaveKey(mode) { return mode ? 'dr2-void-demo-' + mode + '-v1' : 'dr2-save-v1'; }
export function fillDemo(s, mode) {
  const now = Date.now(), date = new Date(now), seed = 12688891, vSeed = hash(seed, 7777);
  const home = makeWorld(seed, WORLD_R), voidMap = makeWorld(vSeed, VOID_R);
  const claim = (ts, pct) => Object.fromEntries([...ts.values()].filter(t => t.land !== 'lake')
    .sort((a, b) => a.d - b.d || a.q - b.q || a.r - b.r).slice(0, Math.max(1, Math.ceil([...ts.values()].filter(t => t.land !== 'lake').length * pct))).map(t => [t.q+','+t.r, now]));
  const h = mode === 'entry' ? 10 : mode === 'echo' ? 15 : 13;
  const pct = mode === 'entry' ? .008 : mode === 'echo' ? 1 : .78;
  s.yardSize = mode === 'entry' ? 32 : 40; s.voidTier = mode === 'entry' ? 11 : mode === 'echo' ? 15 : 14;
  s.name = 'Void Playtest'; s.tut = 99; s.intro = true; s.sound = false;
  s.nextRaid = now + 3600000; s.nextRetake = now + 600000; s.last = now;
  s.daily = {n: 7, last: date.getFullYear()+'-'+(date.getMonth()+1)+'-'+date.getDate(), shield: 1, best: 7};
  s.hole = now; s.mapOn = 'void'; s.voidChamp = 'dacius'; s.rift = {open: now, dive: now};
  const homeWorld = {seed, R: WORLD_R, owned: claim(home, 1)};
  s.maps.home = {world: homeWorld, garrison: {}, marches: [], posts: {}, barr: {}, forts: {}, npc: null, pb:{}, campaign:null, postRoles:{}};
  s.world = {seed: vSeed, R: VOID_R, owned: claim(voidMap, pct)};
  s.parked = landBonus(home, homeWorld.owned, h, {}, {});
  s.story = {ch: mode === 'entry' ? 9 : mode === 'echo' ? 99 : 13, seen: {}};
  s.heroes = [...HERO_ORDER]; s.hlv = Object.fromEntries(HERO_ORDER.map(id=>[id,{lv:15,xp:0}]));
  s.levels = Object.fromEntries(Object.keys(U).map(u=>[u,h])); s.lvWins = {15:4};
  s.crew = {hooper:36,sniper:20,bruiser:18,medic:10,gearbot:10,tank:8,kite:5};
  s.gold = 600; s.builders = 4; s.stats.lairs = 4; s.stats.wins = Object.keys(homeWorld.owned).length-1;
  s.yard = s.yard.filter(e => B[e.t].kind !== 'deco'); for(const e of s.yard) e.lv=h;
  const add = (t, x, y) => {const size=B[t].size;if(s.yard.some(e=>x<e.x+B[e.t].size&&x+size>e.x&&y<e.y+B[e.t].size&&y+size>e.y))return; s.yard.push({t,lv:h,x,y,id:s.nextId++,buf:0,last:now});};
  // Real upgrade-era buildings, spaced so the player can inspect and rearrange them.
  for (const [t,x,y] of [['shed',2,2],['shed',5,2],['shed',8,2],['shed',11,2],['shed',14,2],
    ['garage',2,10],['lodge',2,15],['bunk',2,19],['bunk',15,20],['bunk',19,17],['lawn',20,4],['fountain',19,10],
    ['amp',20,13],['data',23,8],['laser',11,6],['clap',13,6],['paint',8,14],['flak',18,2],['gerald',24,17],['bbq',20,22],['lumber',24,22],['scrap',24,25]]) add(t,x,y);
  const cap=800+700*h+s.yard.filter(e=>e.t==='shed').reduce((n,e)=>n+B.shed.cap(e.lv),0);
  s.res={planks:cap,bolts:cap,snacks:cap};
  const owned=[...voidMap.values()].filter(t=>t.type!=='home'&&t.type!=='lair'&&s.world.owned[t.q+','+t.r]);
  for(const t of owned.slice(0,4)){const k=t.q+','+t.r;s.posts[k]=3;s.garrison[k]={hooper:15};}
  if (mode === 'td') {
    const k = demoDefenseTile(s, voidMap);
    if (k) { s.posts[k] = 11; s.garrison[k] = {hooper: 20, sniper: 10, bruiser: 4}; }
  }
  return s;
}
export function demoDefenseTile(s, world = makeWorld(s.world.seed, s.world.R)) {
  const candidates = [...world.values()].filter(t => t.type !== 'home' && t.type !== 'lair' && t.land !== 'lake' && s.world.owned[t.q+','+t.r]);
  const t = candidates.sort((a,b) => b.d-a.d || a.q-b.q || a.r-b.r)[0];
  return t ? t.q+','+t.r : null;
}

