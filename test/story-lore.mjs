// The saga revision never changes old save IDs, campaign chapter order/rewards or required deeds.
import assert from 'node:assert/strict';
const store={};globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=String(v),removeItem:k=>delete store[k]};
const {S}=await import('../js/save.js');
const {CHAPTERS,ENDING,chapter,claimChapterReward}=await import('../js/story.js');
const {BOOKS,PAGES}=await import('../js/lore.js');
const {GARDENS}=await import('../js/gardens.js');
const {scanLore,isOpen,storyPagesFound,pagesFound}=await import('../js/grimoire.js');
const oldIds='r_road r_yard r_nail r_gold r_gerald m_echo m_roll m_bucket m_bar m_count m_emperor m_home n_rac n_gno n_pos n_folk n_pond h_dac h_two h_whe h_bar h_thr h_bbe v_hole v_gardens v_five v_squall v_molt v_hollow v_nox v_joke g_relic g_nest g_cart g_line c_road c_twobeard c_love c_irish c_queen c_ragefest c_grill c_starfire c_midway c_recess c_haunt c_gobble c_christmas x_door x_count x_prac x_page'.split(' ');
assert.deepEqual(PAGES.filter(p=>!['restored','atlas'].includes(p.book)).map(p=>p.id),oldIds);
assert.equal(BOOKS.length,10);assert.equal(PAGES.length,73);assert.equal(new Set(PAGES.map(p=>p.id)).size,PAGES.length);
const titles=['The Rage Rages Back','Gadgets and Gear','Sir Quacksalot','Not the Only Ones','Baroness Featherfuss','Count Honkula','The Duck Emperor','Bigger Than Ducks','The Sky Cracks','Into the Void','Sergeant Squall','A Quarter of the Dark','Half the Void','Madame Molt','Three Quarters Dark','The Hollow Honker','Overgoose Nox','Too Quiet','Come Along Now, Supper','The Table With Six Chairs'];
assert.deepEqual(CHAPTERS.map(c=>c.title),titles);
assert.deepEqual(CHAPTERS.map(c=>c.reward),[{planks:400,bolts:400},{gold:3},{gold:5,snacks:800},{planks:1500,bolts:1500,snacks:1500},{gold:8},{gold:12},{gold:25},{gold:15,planks:2500,bolts:2500},{gold:20,snacks:3000},{gold:10,relic:.4},{gold:12,planks:3000,snacks:3000},{gold:15,bolts:4000},{gold:20,relic:.5},{gold:18,planks:5000,bolts:5000},{gold:25,snacks:6000},{gold:25,relic:.6},{gold:50,relic:.8},{gold:25,relic:.6},{gold:30,planks:8000,bolts:8000,snacks:8000},{gold:60,relic:.9}]);
for(const c of CHAPTERS)for(const line of [...c.scene,...(c.after||[])]){assert.equal(line.length,2);assert.equal(line[0].length,2);assert(line[1].length>0&&line[1].length<300);assert(!line[1].includes('—'));}
assert.equal(ENDING.filter(([who,line])=>who[1]==='???'&&line.includes('What... what is... so funny?')).length,1);
const pages = id=>PAGES.find(p=>p.id===id);
const newPages=PAGES.filter(p=>['restored','atlas'].includes(p.book));
const gardens=Object.fromEntries(GARDENS.map(g=>[g.id,1]));
const earned={ch:17,gardens,rivalCrowns:5,echoBest:20,fractures:1,attuned:1};
assert(newPages.every(q=>!q.open(earned)),'expansion lore cannot unlock before Too Quiet is claimed');
for(const g of GARDENS){const p=pages('window_'+g.id);assert(p);assert(!p.open({ch:18,gardens:{}}));assert(p.open({ch:18,gardens:{[g.id]:1}}));}
for(const i of [1,2,3,4]){const p=pages('e_ward'+i);assert(!p.open({ch:20,echoBest:i*5-1}));assert(p.open({ch:20,echoBest:i*5}));}
assert(!pages('e_latch').open({ch:19}));assert(pages('e_latch').open({ch:20}));
assert(!pages('crown_all').open({ch:18,rivalCrowns:4}));assert(pages('crown_all').open({ch:18,rivalCrowns:5}));
S.story={ch:17,seen:{}};S.lore={got:Object.fromEntries(oldIds.slice(0,19).map(id=>[id,1])),seen:{r_road:1}};
assert.equal(storyPagesFound(),19);assert(!chapter().done());
// New page IDs might exist in a save after an edition change; they never reduce the original campaign/loose-page thresholds.
for(const p of newPages)S.lore.got[p.id]=1;
assert.equal(storyPagesFound(),19);assert.equal(pagesFound(),40);assert(!chapter().done());
S.lore.got[oldIds[19]]=1;assert(chapter().done());assert.equal(storyPagesFound(),20);
const result=claimChapterReward();assert.equal(result,CHAPTERS[17]);assert.equal(S.story.ch,18);
S.lore={got:{r_road:1},seen:{r_road:1}};S.story.ch=20;S.gardens=gardens;S.mapOn='home';S.maps.void={npc:{crowns:{dacius:1,twobeard:1,wheresscuba:1,barnold:1,bbear:1}}};
S.echo={stage:21,stars:60,best:20,fractures:1,owned:['ward']};
const before=JSON.stringify({story:S.story,gardens:S.gardens,echo:S.echo,void:S.maps.void});
const opened=scanLore();assert(newPages.every(isOpen));assert(newPages.every(q=>opened.some(p=>p.id===q.id)));
assert.equal(JSON.stringify({story:S.story,gardens:S.gardens,echo:S.echo,void:S.maps.void}),before);
assert.equal(S.lore.seen.r_road,1);assert.equal(scanLore().length,0);assert.equal(chapter(),null);
console.log('Story and Grimoire: 20 chapter indices/rewards, 52 legacy IDs and count gates, 21 new retroactive pages, state preserved, no duplicate unlocks.');
