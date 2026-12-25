import assert from 'node:assert/strict';
import { S } from '../js/save.js';
import { setActivityFocus, backgroundNotice, flushBackgroundNotices, inActivity, toast } from '../js/ui.js';
const classes=()=>({list:new Set(),add(x){this.list.add(x)},contains(x){return this.list.has(x)}});
const nodes={ '#toasts':{children:[],replaceChildren(){this.children=[]},appendChild(x){this.children.push(x)}}, '#sheet':{classList:classes()}, '#banner':{remove(){this.removed=true;}}, '#repop':{classList:classes()} };
nodes['#sheet'].classList.add('hidden');
const oldDoc=globalThis.document,oldTimeout=globalThis.setTimeout;
globalThis.document={querySelector:k=>nodes[k],createElement:()=>({classList:classes(),remove(){}})};
globalThis.setTimeout=()=>0;
try{
 S.activityNotes=[];
 toast('Before combat');assert.equal(nodes['#toasts'].children.length,1);
 setActivityFocus(true);assert(inActivity());assert.equal(nodes['#toasts'].children.length,0);assert(nodes['#banner'].removed);assert(nodes['#repop'].classList.contains('out'));
 backgroundNotice('Storage upgraded');backgroundNotice('Storage upgraded');backgroundNotice('Raid waiting','warn');
 assert.equal(nodes['#toasts'].children.length,0);assert.equal(S.activityNotes.length,2);assert.equal(S.activityNotes[0].n,2);assert.equal(flushBackgroundNotices(),false);
 // direct tactical input feedback is still allowed, but world updates never appear in combat.
 toast('Not enough Rage Coins');assert.equal(nodes['#toasts'].children.length,1);
 setActivityFocus(false);nodes['#sheet'].classList.list.delete('hidden');assert.equal(flushBackgroundNotices(),false);
 nodes['#sheet'].classList.add('hidden');assert(flushBackgroundNotices());assert.equal(S.activityNotes.length,0);
 assert.match(nodes['#toasts'].children.at(-1).innerHTML,/3 updates while you were busy/);assert.match(nodes['#toasts'].children.at(-1).innerHTML,/Raid waiting/);
 assert.equal(flushBackgroundNotices(),false);
}finally{globalThis.document=oldDoc;globalThis.setTimeout=oldTimeout;}
console.log('Activity focus hides existing overlays, holds world updates, and summarizes on return.');
