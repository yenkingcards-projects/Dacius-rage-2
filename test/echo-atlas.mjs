// Echo Atlas: route choice, rewards, migrations, biome navigation, and special objectives.
import assert from 'node:assert/strict';
import { expedition, expeditionRewards, finishExpedition, echoProgress, equipEcho, ECHO_REALMS, ECHO_ATTUNEMENTS } from '../js/endgame.js';
import { Tactics, heroUnit, crewUnit, makeEchoBoard, flood, GROUND, BW, BH, dist } from '../js/tactics.js';
const makeSave = () => ({world:{seed:913,R:18},mapOn:'void',voidChamp:'dacius',echo:{stage:1,stars:0,best:0},gold:0,rxp:0});
const s = makeSave(), trail = expedition(s), fracture = expedition(s,'fracture');
assert.notEqual(trail.seed, fracture.seed); assert.equal(trail.stage, fracture.stage); assert.equal(trail.objective.id,'rout'); assert.ok(fracture.extra && fracture.extra.id!==fracture.rule.id);
assert.deepEqual(fracture,expedition(s,'fracture'));
assert.ok(expeditionRewards(1,1,'fracture').gold>expeditionRewards(1).gold);
assert.equal(equipEcho(s,'stride'),false,'no shards yet');
let pay = finishExpedition(s,1,3,'fracture');
assert.equal(s.echo.stage,2); assert.equal(s.echo.shards,pay.shards); assert.equal(s.echo.fractures,1);
assert.equal(finishExpedition(s,1,3),null); assert.equal(s.gold,pay.gold);
assert.equal(equipEcho(s,'stride'),true); assert.equal(s.echo.shards,pay.shards-ECHO_ATTUNEMENTS.stride.cost);
assert.equal(equipEcho(s,null),true); const held = s.echo.shards; assert.equal(equipEcho(s,'stride'),true); assert.equal(s.echo.shards,held);
assert.equal(expedition(s).attune,'stride');
const old = makeSave(); old.echo={stage:14,stars:24,best:13}; assert.equal(echoProgress(old).stage,14); assert.equal(echoProgress(old).seals,2); assert.equal(echoProgress(old).shards,6); assert.equal(old.echo.shards,undefined);
assert.equal(expedition(old).realm.id,'mirror'); assert.equal(expedition(old).realmN,3);

const arenaSet = new Set();
for(const realm of ECHO_REALMS) for(let seed=0;seed<12;seed++) {
  const b = makeEchoBoard(seed,realm.id); assert.deepEqual(b,makeEchoBoard(seed,realm.id));
  assert.equal(b.length,BH); assert.ok(b.every(r=>r.length===BW));
  assert.equal(b[0][4],'T'); assert.equal(b[6][4],'T');
  const visit=flood(b,4,BH-1,98,false,()=>false);
  for(let y=0;y<BH;y++)for(let x=0;x<BW;x++)if(GROUND[b[y][x]].cost<9) assert.ok(visit.has(y*BW+x),realm.id+' '+x+','+y);
  if(seed===0)arenaSet.add(b.flat().join(''));
}
assert.equal(arenaSet.size,ECHO_REALMS.length);
const make = (stage,route='trail',attune=null) => {
  let x=makeSave(); x.echo={stage,stars:0,best:stage-1,owned:attune?[attune]:[],attune};
  const e=expedition(x,route); return new Tactics({seed:e.seed,level:e.level,boss:e.boss,team:[heroUnit('dacius'),crewUnit('tank',15,15)],expedition:e});
};
const anchor=make(2); assert.ok(anchor.anchor); assert.equal(anchor.echoObjective.hold,2);
const crew=anchor.side('crew')[0]; crew.x=4; crew.y=6;
assert.ok(anchor.side('duck').every(u=>dist(u,crew)>1)); anchor.begin('crew'); assert.equal(anchor.anchor.progress,1);
const foe=anchor.side('duck')[0]; foe.x=4;foe.y=5;anchor.begin('crew'); assert.equal(anchor.anchor.progress,0,'contesting duck breaks the streak');
foe.y=1;anchor.begin('crew');anchor.begin('crew');assert.ok(anchor.win&&anchor.over);
assert.equal(make(2,'fracture').echoObjective.hold,3);
const storm=make(3,'fracture','stride');const n=storm.units.length, stride=storm.side('crew')[0].mov;
storm.begin('crew');assert.equal(storm.units.length,n); storm.begin('crew');assert.equal(storm.turn,3);assert.ok(storm.reinforcements>0);
assert.equal(storm.side('crew')[0].mov,stride-1);
const reinforcements=storm.units.slice(n); assert.ok(reinforcements.every(u=>!u.hold&&u.id>=n&&u.px===u.x&&u.py===u.y));
storm.begin('crew');storm.begin('crew');assert.ok(storm.reinforcements>reinforcements.length);
while(!storm.over)storm.begin('crew');assert.ok(storm.win);assert.equal(storm.echoRounds,7);
const lantern=make(1,'trail','lantern');const wounded=lantern.side('crew')[0];wounded.hp=1;lantern.begin('crew');assert.equal(wounded.hp,1);lantern.begin('crew');assert.equal(wounded.hp,1+Math.ceil(wounded.max*.15));
const ward=make(1,'trail','ward'), unwarded=make(1);
for(const tk of [ward,unwarded]) {const a=tk.side('duck')[0],b=tk.side('crew')[0];a.x=3;a.y=7;b.x=4;b.y=7;a.rng=[1,1];a.pow=99;b.brace=true;}
assert.equal(ward.odds(ward.side('duck')[0],ward.side('crew')[0]).dmg,unwarded.odds(unwarded.side('duck')[0],unwarded.side('crew')[0]).dmg-2);
for(let stage=5;stage<=20;stage+=5) {
  const t=make(stage); assert.ok(t.bossRule); assert.equal(t.bossStage,1);
  const b=t.side('duck').find(u=>u.boss),c=t.side('crew')[0]; c.x=4;c.y=1;c.pow=999;c.skl=99;c.spd=99;c.rng=[1,3];
  for(let n=0;n<30&&!t.over;n++)t.fight(c,b);
  assert.ok(t.win);assert.equal(t.bossStage,2);assert.ok(t.side('duck').length>0,'warden defeats the realm without rout');
  const x=makeSave();x.echo.stage=stage;const w=finishExpedition(x,stage,3);assert.equal(w.seal,1);assert.ok(w.relic);assert.equal(x.echo.stage,stage+1);
  assert.equal(finishExpedition(x,stage,3),null);
}
console.log('Echo Atlas: deterministic routes, migration, rewards, realms, capture, survival, attunements and wardens passed');
