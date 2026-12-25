// DOM helpers: HUD, sheets (pop-up panels), toasts, floating text, flying loot, banners.
import { RES_KEYS } from './data.js';
import { icon } from './art.js';
import { S, capOf } from './save.js';

export const $ = s => document.querySelector(s);
export const fmt = n => { n = Math.floor(n); return n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e5 ? Math.floor(n / 1e3) + 'k' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'k' : String(n); };
export const time = s => { s = Math.max(0, Math.ceil(s)); return s >= 3600 ? Math.floor(s / 3600) + 'h ' + Math.floor(s % 3600 / 60) + 'm' : s >= 60 ? Math.floor(s / 60) + 'm ' + (s % 60) + 's' : s + 's'; };

// The line under a "To level 10" button: what the whole jump costs and how long it takes. Before you can pay for all
// of it, it says how far you can go now and what level 10 costs in all. why: what stops it below level 10.
export function jumpLine(p, why = '') {
  if (!p) return '';
  const tt = s => s > 0 ? ` ${icon('clock', 12)} ${time(s)}` : '';
  const head = p.ok ? `<b>To level ${p.to}</b> ${costHtml(p.c)}${tt(p.t)}` : `<b>To level ${p.top}</b> ${costHtml(p.all)}${tt(p.allT)}`;
  const big = Object.values(p.all).some(v => v > capOf());
  const more = big && (!p.ok || p.to < p.top) ? 'That is more than your storage holds, so it takes a few steps.' : p.ok && p.to < p.top ? `Level ${p.top} needs ${costHtml(p.all)} in all.` : !p.ok ? 'Save up to jump straight there.' : '';
  return `<div class="jump"><small>${head}</small>${more || (p.top < 10 && why) ? `<br><small class="sub">${[more, p.top < 10 ? why : ''].filter(Boolean).join(' ')}</small>` : ''}</div>`;
}
export function costHtml(c, have = S.res) {
  return Object.entries(c).map(([k, v]) => `<span class="cost ${(have[k] || 0) < v ? 'short' : ''}">${icon(k)} ${fmt(v)}</span>`).join(' ') || '<span class="cost">free</span>';
}

// Menus live in four hubs. A sheet opened with opts.hub = 'shop:ups' gets that hub's row of buttons on top.
// [id, icon, name]; a tap runs hubGo(id), and hubDot(id) says what its badge shows.
export const HUBS = {
  shop:  [['build', 'build', 'Build'], ['ups', 'up', 'Upgrade'], ['layout', 'plan', 'Layout'], ['kingdom', 'flag', 'Kingdom'], ['dshop', 'gold', 'Duck shop']],
  crew:  [['crew', 'squad', 'Train'], ['champs', 'champ', 'Champions']],
  quest: [['missions', 'list', 'Missions'], ['ducks', 'chest', 'Daily'], ['rank', 'star', 'Rank'], ['story', 'book', 'Story'], ['quest', 'bow', 'Adventure'], ['events', 'flag', 'Events']],
  menu:  [['menu', 'cog', 'Settings'], ['friends', 'pals', 'Friends']],
};
let hubGo = null, hubDot = () => 0;
export const onHub = (f, dot) => { hubGo = f; hubDot = dot; };
const hubRow = v => { const [h, on] = v.split(':'); return `<div class="hub">${HUBS[h].map(([id, ic, n]) => `<button data-a="h:${id}" class="${id === on ? 'on' : ''}">${icon(ic, 26)}<small>${n}</small>${id !== on && hubDot(id) ? '<span class="tdot"></span>' : ''}</button>`).join('')}</div>`; };

let acts = [], onClose = null, sheetPick = null, holdFn = null, holdEnd = null, slideFn = null;
export function openSheet(title, body, actions = [], opts = {}) {
  // opts.pick handles this sheet's own p: taps. opts.hold(v, n) runs again and again while a [data-hold]
  // button is held (return false to stop), then opts.held() runs once on release.
  acts = actions; onClose = opts.onClose || null; sheetPick = opts.pick || null; slideFn = opts.slide || null; holdFn = opts.hold || null; holdEnd = opts.held || null;
  const el = $('#sheet'), was = el.querySelector('.body'), keep = was && !el.classList.contains('hidden') && el.dataset.k === (opts.key || title) ? was.scrollTop : 0;
  el.dataset.k = opts.key || title;
  el.className = 'sheet' + (opts.wide ? ' wide' : '') + (opts.cls ? ' ' + opts.cls : '');
  el.innerHTML = `<div class="card"><div class="head"><b>${title}</b><button class="x" data-a="x" aria-label="Close">✕</button></div>
    ${opts.hub && S.tut >= 99 ? hubRow(opts.hub) : ''}<div class="body">${body}</div>
    ${actions.length ? `<div class="acts">${actions.map((a, i) => `<button data-a="${i}" class="${a.cls || ''}" ${a.off ? 'disabled' : ''}><span>${a.label}</span></button>`).join('')}</div>` : ''}</div>`;
  if (keep) el.querySelector('.body').scrollTop = keep;
  $('#shade').classList.remove('hidden');
}

// A small buzz. Android uses vibrate; iPhone (iOS 18+) has no vibrate, but flipping a hidden
// native switch gives a light tap of haptic feedback.
let hsw = null;
export function haptic(n = 1) {
  if (S.haptics === false) return;
  try {
    if (navigator.vibrate) { navigator.vibrate(n > 1 ? [14, 50, 22] : 10); return; }
    if (!hsw) { hsw = document.createElement('label'); hsw.setAttribute('aria-hidden', 'true'); hsw.style.cssText = 'position:fixed;left:-200px;top:0;opacity:0;pointer-events:none'; const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.tabIndex = -1; hsw.appendChild(i); document.body.appendChild(hsw); }
    hsw.click(); if (n > 1) setTimeout(() => hsw.click(), 110);
  } catch (e) { /* no haptics here */ }
}
export function burst(el) {
  const r = el.getBoundingClientRect(), box = document.createElement('div');
  box.className = 'burst'; box.style.left = (r.left + r.width / 2) + 'px'; box.style.top = (r.top + r.height / 2) + 'px';
  for (let i = 0; i < 10; i++) { const p = document.createElement('i'); p.style.setProperty('--a', (i * 36) + 'deg'); box.appendChild(p); }
  document.body.appendChild(box); setTimeout(() => box.remove(), 600);
}
// Iris wipe between scenes. The new scene is drawn underneath right away.
export function wipe() {
  const w = $('#wipe'); if (!w) return;
  w.classList.remove('go'); void w.offsetWidth; w.classList.add('go');
}
// Change a bar's buttons in place. Each child is matched by its data-y (or id, or class), so a button that
// stays is never rebuilt: its pop-in does not replay (no flashing) and a press that is under way still lands.
// Only what really changed is touched. setHtml is the same idea for a whole block.
const tplEl = typeof document !== 'undefined' ? document.createElement('template') : null;
const keyOf = e => e.dataset && (e.dataset.y || e.dataset.b) || e.id || e.className || e.tagName;
export function patchKids(box, html) {
  if (!box || (box._html === html && box._set === box.innerHTML)) return; box._html = html;
  tplEl.innerHTML = html; const nw = [...tplEl.content.children], pool = new Map();
  for (const o of [...box.children]) { const k = keyOf(o); if (!pool.has(k)) pool.set(k, []); pool.get(k).push(o); }
  let at = 0;
  for (const n of nw) {
    const list = pool.get(keyOf(n)), o = list && list.shift();
    if (o && o.tagName === n.tagName) {
      for (const a of [...o.attributes]) if (!n.hasAttribute(a.name)) o.removeAttribute(a.name);
      for (const a of [...n.attributes]) if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
      if (o.innerHTML !== n.innerHTML) o.innerHTML = n.innerHTML;
      if (box.children[at] !== o) box.insertBefore(o, box.children[at] || null);
    } else box.insertBefore(n, box.children[at] || null);
    at++;
  }
  while (box.children.length > nw.length) box.lastElementChild.remove();
  box._set = box.innerHTML;
}
export const setHtml = (el, html) => { if (el && (el._html !== html || el._set !== el.innerHTML)) { el._html = html; el.innerHTML = html; el._set = el.innerHTML; } };
export function closeSheet() {
  const el = $('#sheet');
  if (!el.classList.contains('hidden')) { const ghost = el.cloneNode(true); ghost.id = ''; ghost.classList.add('leaving'); document.body.appendChild(ghost); setTimeout(() => ghost.remove(), 200); }
  el.className = 'sheet hidden'; $('#shade').classList.add('hidden'); acts = [];
  const f = onClose; onClose = null; if (f) f();
}
export const sheetOpen = () => !$('#sheet').classList.contains('hidden');
// Keep a list's rows where they were while its sheet stays open, so a tap never reshuffles what is under your
// finger. A fresh open sorts again; rows that are new since go at the end.
const orders = new Map();
export function steady(k, list, id) {
  const was = sheetOpen() && $('#sheet').dataset.k === k && orders.get(k);
  if (was) { const pos = new Map(was.map((x, i) => [x, i])), at = (r, i) => pos.has(id(r)) ? pos.get(id(r)) : 1e6 + i; list = list.map((r, i) => [r, at(r, i)]).sort((a, b) => a[1] - b[1]).map(x => x[0]); }
  orders.set(k, list.map(id)); return list;
}
export function initSheet(onAny) {
  let held = false, timer = 0;
  $('#sheet').addEventListener('contextmenu', e => e.preventDefault());
  // sliders: opts.slide(name, value, el) runs live while one is dragged
  $('#sheet').addEventListener('input', e => { const b = e.target.closest('[data-sl]'); if (b && slideFn) slideFn(b.dataset.sl, +b.value, b); });
  $('#sheet').addEventListener('pointerdown', e => {
    held = false; const b = e.target.closest('[data-hold]'); if (!b || !holdFn) return;
    const v = b.dataset.hold; let n = 0;
    const off = () => { clearTimeout(timer); for (const t of ['pointerup', 'pointercancel']) removeEventListener(t, off, true); if (held && holdEnd) holdEnd(); };
    const again = () => { held = true; if (!holdFn || holdFn(v, ++n) === false) return; timer = setTimeout(again, Math.max(45, 170 - n * 8)); };
    clearTimeout(timer); timer = setTimeout(again, 380);
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, off, true);
  });
  $('#sheet').addEventListener('click', e => {
    if (held) { held = false; return; } // that was a hold, not a tap
    const b = e.target.closest('[data-a]'); if (!b) return;
    onAny && onAny();
    const a = b.dataset.a;
    if (a === 'x') return closeSheet();
    if (a.startsWith('h:')) { const f = onClose; onClose = null; if (f) f(); return hubGo && hubGo(a.slice(2)); }
    if (a.startsWith('p:')) { const f = sheetPick || pick; return f && f(a.slice(2)); }
    const act = acts[+a]; if (act && act.fn) act.fn();
  });

  $('#shade').addEventListener('click', () => { if (!$('#sheet').classList.contains('results')) closeSheet(); });
}
let pick = null;
export const onPick = f => { pick = f; };

// Combat/activities keep running world simulation, but background updates wait until home.
let activityFocused = false;
export const inActivity = () => activityFocused;
export function setActivityFocus(on) {
  activityFocused = !!on;
  if (on) { $('#toasts')?.replaceChildren(); $('#banner')?.remove(); $('#repop')?.classList.add('out'); }
}
export function backgroundNotice(msg, cls = '') {
  if (!activityFocused && !sheetOpen()) { toast(msg,cls); return; }
  const pending = S.activityNotes || (S.activityNotes = []);
  const old = pending.find(x => x.msg === msg && x.cls === cls);
  if (old) old.n++; else pending.push({msg,cls,n:1});
  if (pending.length > 100) pending.shift();
}
export function flushBackgroundNotices() {
  if (activityFocused || sheetOpen() || !S.activityNotes?.length) return false;
  const notes = S.activityNotes.splice(0), count=notes.reduce((n,x)=>n+x.n,0);
  const detail = notes.slice(-3).map(x => x.msg + (x.n>1?' (×'+x.n+')':'')).join('<br>');
  toast('<b>'+count+' update'+(count===1?'':'s')+' while you were busy</b><br>'+detail+(notes.length>3?'<br>+'+(notes.length-3)+' more. Check your Yard and Reports.':''),notes.some(x=>x.cls==='warn')?'warn':'');
  return true;
}
export function toast(msg, cls = '') {
  const t = document.createElement('div'); t.className = 'toast ' + cls; t.innerHTML = msg;
  const box = $('#toasts');
  while (box.children.length > 2) box.firstChild.remove();
  box.appendChild(t);
  setTimeout(() => t.classList.add('out'), 2600); setTimeout(() => t.remove(), 3100);
}
export function floatText(x, y, html, col) {
  const t = document.createElement('div'); t.className = 'float'; t.innerHTML = html;
  t.style.left = x + 'px'; t.style.top = y + 'px'; if (col) t.style.color = col;
  document.body.appendChild(t); setTimeout(() => t.remove(), 1100);
}
// Little icons that fly from a screen point into a HUD element, then bump it.
export function flyTo(x, y, name, target, n = 5) {
  const el = typeof target === 'string' ? $(target) : target;
  if (!el) return;
  const r = el.getBoundingClientRect(), tx = r.left + r.width - 14, ty = r.top + r.height / 2;
  for (let i = 0; i < n; i++) {
    const d = document.createElement('div');
    d.innerHTML = icon(name, 22); d.style.cssText = `position:fixed;left:0;top:0;z-index:12;pointer-events:none;`;
    document.body.appendChild(d);
    if (!d.animate) { d.remove(); continue; }
    const sx = x + (Math.random() - .5) * 40, sy = y + (Math.random() - .5) * 24, mx = sx + (Math.random() - .5) * 60, my = sy - 40 - Math.random() * 40;
    const a = d.animate([
      { transform: `translate(${sx - 11}px,${sy - 11}px) scale(.4)`, opacity: .4 },
      { transform: `translate(${mx - 11}px,${my - 11}px) scale(1.2)`, opacity: 1, offset: .3 },
      { transform: `translate(${tx - 11}px,${ty - 11}px) scale(.8)`, opacity: 1 },
    ], { duration: 650 + i * 60, easing: 'cubic-bezier(.5,0,.6,1)' });
    a.onfinish = () => { d.remove(); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); };
  }
}
export function banner(html) {
  const old = $('#banner'); if (old) old.remove();
  const b = document.createElement('div'); b.id = 'banner'; b.className = 't'; b.innerHTML = html;
  document.body.appendChild(b); setTimeout(() => b.remove(), 1700);
}

// Top HUD in the Yard (and on the map): level and builders on the left, resource bars on the right.
export function hud(cap, used, room, busy, hallLv, land, rk = [1, 0]) {
  const h = $('#hud');
  if (!h.dataset.ready) {
    h.innerHTML = `<div class="col"><div class="lvl"><div class="badge t" id="h-lv"></div><div><b class="t">Rage Hall</b><small id="h-land"></small><span class="rkbar"><i id="h-rk"></i></span></div></div>
        <div class="chip">${icon('hammer', 18)}<b class="t" id="h-bld"></b></div></div>
      <div class="col r">${RES_KEYS.map(k => `<div class="res" id="res-${k}"><i></i><span class="t"></span><em></em>${icon(k, 32)}</div>`).join('')}
        <div class="res" id="res-gold"><i style="background:#f2c03a;width:100%;opacity:.25"></i><span class="t"></span>${icon('gold', 32)}</div>
        <div class="res hidden" id="res-glimmer"><i style="background:#ffe68a;width:100%;opacity:.3"></i><span class="t"></span></div>
        <div class="res" id="res-crew"><i style="background:#3a7ae0"></i><span class="t"></span>${icon('crew', 32)}</div></div>`;
    h.dataset.ready = 1;
  }
  const COL = { planks: '#c8783a', bolts: '#7a92b0', snacks: '#e0a020' };
  for (const k of RES_KEYS) {
    const p = $('#res-' + k), f = Math.min(1, S.res[k] / cap), over = S.res[k] > cap;
    p.querySelector('span').textContent = fmt(S.res[k]);
    p.querySelector('em').textContent = over ? 'OVER' : 'max ' + fmt(cap);
    p.title = over ? `${Math.floor(S.res[k]).toLocaleString()} / ${cap.toLocaleString()} storage; ${Math.ceil(S.res[k] - cap).toLocaleString()} over capacity. Spend the surplus before normal storage can refill.` : '';
    p.setAttribute('aria-label', k + ': ' + Math.floor(S.res[k]) + ' of ' + cap + (over ? ', over capacity' : ''));
    p.classList.toggle('overflow', over);
    const i = p.querySelector('i'); i.style.width = f * 100 + '%'; i.style.background = COL[k];
    p.classList.toggle('full', f >= .999);
  }
  $('#res-gold span').textContent = S.gold;
  const gl = $('#res-glimmer'), on = !!(S.glim && S.glim.at); gl.classList.toggle('hidden', !on);
  if (on) { if (!gl.querySelector('img')) gl.insertAdjacentHTML('beforeend', icon('glimmer', 32)); gl.querySelector('span').textContent = fmt(Math.floor(S.glim.n)); }
  $('#res-crew span').textContent = used + '/' + room;
  $('#res-crew i').style.width = Math.min(100, used / room * 100) + '%';
  $('#h-lv').textContent = hallLv;
  $('#h-land').textContent = 'Rank ' + rk[0] + ' · Land ' + land;
  $('#h-rk').style.width = Math.min(100, rk[1] * 100) + '%';
  const nb = S.builders || 2; $('#h-bld').textContent = (nb - busy) + '/' + nb + ' builders free';
}
export const showHud = on => $('#hud').classList.toggle('hidden', !on);
