// Friends and clans that work with no server. Your friend code packs your name, clan and Yard
// layout into a short string. Share it any way you like; a friend pastes it to add you, raid your
// Yard for practice (nothing is lost on either side), or join your clan.
import { B, BADGES, GRID } from './data.js';
import { S, persist, hallLv, isDeco, yardSize, YARD_STAGES } from './save.js';
import { openSheet, closeSheet, toast, $ } from './ui.js';
import { icon } from './art.js';
import { sfx } from './audio.js';

const TYPES = Object.keys(B);
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = u8 => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

export function myCode() {
  const name = enc.encode((S.name || 'Yard Boss').slice(0, 20)), clan = enc.encode(((S.clan && S.clan.name) || '').slice(0, 20));
  const bs = S.yard.filter(e => !e.fresh && !isDeco(e));
  const size = yardSize(), v = size > GRID || bs.length > 255 ? 3 : 2;
  const out = [v, name.length, ...name, clan.length, ...clan, (S.clan && S.clan.badge) || 0, ((S.clan && S.clan.id) || 0) & 255, ((S.clan && S.clan.id) || 0) >> 8 & 255, hallLv()];
  if (v === 3) out.push(size, bs.length & 255, bs.length >> 8); else out.push(bs.length);
  for (const e of bs) out.push(TYPES.indexOf(e.t), e.lv, e.x, e.y);
  return 'DR2' + b64(Uint8Array.from(out));
}
export function readCode(code) {
  try {
    code = String(code).trim().replace(/\s+/g, '');
    if (!code.startsWith('DR2')) return null;
    const u = unb64(code.slice(3)); let i = 0;
    const v = u[i++]; if (v !== 2 && v !== 3) return null;
    const nl = u[i++], name = dec.decode(u.slice(i, i + nl)); i += nl;
    const cl = u[i++], clan = dec.decode(u.slice(i, i + cl)); i += cl;
    const badge = u[i++], clanId = u[i++] | u[i++] << 8, hall = u[i++], size = v === 3 ? u[i++] : GRID, n = v === 3 ? u[i++] | u[i++] << 8 : u[i++], layout = [];
    if (!YARD_STAGES.includes(size) || i + 4 * n !== u.length) return null;
    for (let k = 0; k < n; k++) { const t = TYPES[u[i++]], lv = u[i++], x = u[i++], y = u[i++]; if (t && B[t] && B[t].kind !== 'deco' && x >= 0 && y >= 0 && x + B[t].size <= size && y + B[t].size <= size) layout.push({ t, lv: Math.max(1, Math.min(B[t].max, lv)), x, y }); }
    if (!layout.some(e => e.t === 'hall')) return null;
    return { size, name, clan: clan ? { name: clan, badge, id: clanId } : null, hall, layout, code };
  } catch (e) { return null; }
}

let goFn = null;
export function friendsMenu(go, tab = 'friends') {
  goFn = go;
  const fr = S.friends || [], code = myCode(), clan = S.clan;
  const tabs = `<div class="tabs"><button data-a="p:f:tab:friends" class="${tab === 'friends' ? 'on' : ''}">Friends</button><button data-a="p:f:tab:clan" class="${tab === 'clan' ? 'on' : ''}">Clan</button></div>`;
  let body = tabs;
  if (tab === 'friends') {
    body += `<p><b>Your nickname</b> <small class="sub">Use a made-up name, not identifying details.</small></p><div class="row"><input id="f-name" maxlength="20" value="${esc(S.name || '')}" placeholder="Yard Boss"><button class="mini main" data-a="p:f:name">Save</button></div>
      <p><b>Your friend code</b> <small class="sub">This readable code includes your nickname, clan details and Yard layout. Share only with people you trust. It is not private or encrypted.</small></p>
      <div class="codebox" id="f-code">${code}</div>
      <div class="row" style="gap:6px"><button class="mini main" data-a="p:f:copy">Copy</button>${navigator.share ? '<button class="mini" data-a="p:f:share">Share</button>' : ''}</div>
      <p><b>Add a friend</b></p><div class="row"><input id="f-add" placeholder="Paste their code"><button class="mini main" data-a="p:f:add">Add</button></div>
      <div class="list">${fr.length ? fr.map((f, i) => `<div class="ucard"><div><b>${esc(f.name)}</b>${f.clan ? ` <span class="lvb">${badge(f.clan.badge)} ${esc(f.clan.name)}</span>` : ''}<br><small>Hall ${f.hall}${f.best ? ` · your best: ${icon('rduck', 14).repeat(f.best)}` : ''}</small></div>
        <div class="r row" style="gap:6px"><button class="mini main" data-a="p:f:raid:${i}">${icon('sword', 14)} Raid</button><button class="mini" data-a="p:f:del:${i}">✕</button></div></div>`).join('') : '<p class="sub">No friends yet. Paste a code above.</p>'}</div>`;
  } else {
    if (!clan) {
      body += `<p>Start a clan in one tap. Your clan rides along in your friend code, so friends who add you can join with one more tap.</p>
        <p><b>Clan name</b> <small class="sub">Choose a made-up name. It can be included in your friend code.</small></p><input id="c-name" maxlength="20" placeholder="The Rage Squad">
        <p><b>Badge</b></p><div class="badges">${BADGES.map((b, i) => `<button class="bdg ${i === 0 ? 'on' : ''}" data-a="p:f:bdg:${i}">${b}</button>`).join('')}</div>`;
    } else {
      const mates = fr.filter(f => f.clan && f.clan.id === clan.id);
      const invites = fr.filter(f => f.clan && f.clan.id !== clan.id);
      body += `<div class="clanhead"><span class="big">${badge(clan.badge)}</span><div><b>${esc(clan.name)}</b><br><small>${mates.length + 1} member${mates.length ? 's' : ''}</small></div></div>
        <div class="list"><div class="ucard"><div><b>${esc(S.name || 'Yard Boss')}</b> <small>(you)</small></div></div>${mates.map(f => `<div class="ucard"><div><b>${esc(f.name)}</b><br><small>Hall ${f.hall}</small></div></div>`).join('')}</div>
        <p class="sub">To invite someone, send them your friend code from the Friends tab.</p>`;
      if (invites.length) body += `<p><b>Other clans you know</b></p><div class="list">${invites.map(f => `<div class="ucard"><div><b>${badge(f.clan.badge)} ${esc(f.clan.name)}</b><br><small>from ${esc(f.name)}</small></div><div class="r"><button class="mini" data-a="p:f:join:${fr.indexOf(f)}">Join</button></div></div>`).join('')}</div>`;
    }
    if (!clan) { const joinable = fr.filter(f => f.clan); if (joinable.length) body += `<p><b>Or join a friend's clan</b></p><div class="list">${joinable.map(f => `<div class="ucard"><div><b>${badge(f.clan.badge)} ${esc(f.clan.name)}</b><br><small>from ${esc(f.name)}</small></div><div class="r"><button class="mini main" data-a="p:f:join:${fr.indexOf(f)}">Join</button></div></div>`).join('')}</div>`; }
  }
  const acts = tab === 'clan' ? (clan ? [{ label: 'Leave clan', cls: 'danger', fn: () => { S.clan = null; persist(); friendsMenu(go, 'clan'); } }] : [{ label: 'Create clan', cls: 'main', fn: makeClan }]) : [];
  openSheet('Friends and Clan', body, acts, { wide: true, hub: 'menu:friends' });
}
let pickBadge = 0;
function makeClan() {
  const n = ($('#c-name') && $('#c-name').value.trim()) || 'The Rage Squad';
  S.clan = { name: n.slice(0, 20), badge: pickBadge, id: 1 + Math.floor(Math.random() * 65000) };
  persist(); sfx('cheer'); toast(`${BADGES[pickBadge]} ${esc(S.clan.name)} is up and running!`); friendsMenu(goFn, 'clan');
}
export function friendsPick(v) {
  const [a, b] = v.split(':'), fr = S.friends || (S.friends = []);
  if (a === 'tab') return friendsMenu(goFn, b);
  if (a === 'name') { S.name = ($('#f-name').value || '').trim().slice(0, 20); persist(); toast('Name saved.'); return friendsMenu(goFn); }
  if (a === 'copy') { const c = myCode(); (navigator.clipboard ? navigator.clipboard.writeText(c) : Promise.reject()).then(() => toast('Code copied!'), () => { const r = document.createRange(); r.selectNodeContents($('#f-code')); getSelection().removeAllRanges(); getSelection().addRange(r); toast('Code selected. Copy it from here.'); }); return; }
  if (a === 'share') { navigator.share({ title: 'Dacius Rage 2', text: `Add me in Dacius Rage 2! My friend code: ${myCode()}` }).catch(() => {}); return; }
  if (a === 'add') {
    const f = readCode($('#f-add').value);
    if (!f) return toast('That code doesn\'t look right.', 'warn');
    if (f.code === myCode()) return toast('That\'s your own code!');
    const old = fr.findIndex(x => x.name === f.name);
    const entry = { name: f.name || 'Friend', clan: f.clan, hall: f.hall, code: f.code, best: old >= 0 ? fr[old].best : 0 };
    if (old >= 0) fr[old] = entry; else fr.push(entry);
    persist(); sfx('pop'); toast(old >= 0 ? `Updated ${esc(entry.name)}'s Yard.` : `${esc(entry.name)} added!`); return friendsMenu(goFn);
  }
  if (a === 'del') { fr.splice(+b, 1); persist(); return friendsMenu(goFn); }
  if (a === 'raid') { const f = readCode(fr[+b].code); if (!f) return toast('That Yard didn\'t load.'); closeSheet(); return goFn('raid', { friend: { i: +b, name: esc(fr[+b].name), layout: f.layout, size: f.size } }); }
  if (a === 'join') { const f = fr[+b]; S.clan = { ...f.clan }; persist(); sfx('cheer'); toast(`You joined ${esc(f.clan.name)}!`); return friendsMenu(goFn, 'clan'); }
  if (a === 'bdg') { pickBadge = +b; for (const el of document.querySelectorAll('.bdg')) el.classList.toggle('on', el.dataset.a === 'p:f:bdg:' + b); }
}
const badge = i => BADGES[i] || BADGES[0];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
