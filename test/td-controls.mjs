import assert from 'node:assert/strict';
import { Siege, MAXT } from '../js/siegesim.js';
import { PATHS } from '../js/boons.js';
const s = new Siege({level:10,hall:10,seed:234,team:[{id:'dacius',lv:10},{id:'barnold',lv:10}]});
s.coins=100000;
assert(s.build(0,'gerald'));
const b=s.pads[0].b;
for(let n=1;n<MAXT;n++) assert(s.upgrade(0));
assert.equal(s.upgrade(0),false);
assert(s.upgrade(0,PATHS.gerald[0].id));
const coins=s.coins; for(let n=0;n<20;n++) assert.equal(s.upgrade(0),false);
assert.equal(s.pads[0].b,b);assert.equal(s.coins,coins);
const [a,c]=s.heroes;
assert(s.post(a,0));assert.equal(s.post(a,0),false);assert.equal(a.to,0);
for(let i=0;i<1000&&a.to!==null;i++)s.guard(a);
assert.equal(a.post,0);assert.equal(b.man,a);
assert(s.post(c,0));assert.equal(a.post,null);assert.equal(c.to,0);
for(let i=0;i<1000&&c.to!==null;i++)s.guard(c);
assert.equal(c.post,0);assert.equal(b.man,c);
assert(s.unpost(c));assert.equal(b.man,null);assert.equal(c.post,null);
a.dead=true;assert.equal(s.post(a,0),false);a.dead=false;
assert(s.post(a,0));assert(s.sell(0));assert.equal(a.to,null);assert.equal(a.post,null);
// Every enemy (including golden ducks and the final boss) spawns exactly once despite spam.
const r=new Siege({level:10,seed:345,hall:10});
const expected=Array.from({length:r.waves},(_,i)=>r.mk(i).length).reduce((a,b)=>a+b,0)+[3,6,9].filter(n=>n<=r.waves).length;
let spawned=0, boons=0, bosses=0;
const spawn=r.spawn.bind(r);r.spawn=(k,p)=>{spawned++;if(k==='boss')bosses++;spawn(k,p);};
r.duck=()=>{};r.guard=()=>{};r.tower=()=>{};
assert(r.rush());for(let i=0;i<40;i++)r.rush();
assert.equal(r.rushPending,r.waves-1);
for(let i=0;i<20000&&(r.wave<r.waves||r.queue.length||r.offer);i++){
 if(r.offer){boons++;assert(r.pick(r.offer[0]));}
 r.step();
}
assert.equal(r.wave,r.waves);assert.equal(r.queue.length,0);assert.equal(r.rushPending,0);assert.equal(spawned,expected);assert.equal(bosses,1);assert.equal(boons,Math.floor(r.waves/3));assert.equal(r.rush(),false);
const power=new Siege({level:10,hall:5});
assert(!power.allIn());power.rage=power.rageMax;power.heroes[0].dead=true;assert(power.allIn());assert.equal(power.rage,0);assert.equal(power.heroes[0].dead,false);assert(power.buff>=7);
console.log('TD spam-safe upgrades, assignments, wave rushing, boon/boss preservation and All In passed');
