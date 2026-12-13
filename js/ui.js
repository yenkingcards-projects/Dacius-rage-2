// DOM helpers: HUD, sheets (pop-up panels), toasts, floating text.
import { RES_KEYS } from './data.js';
import { icon } from './art.js';
import { S } from './save.js';

export const $ = s => document.querySelector(s);
export const fmt = n => { n = Math.floor(n); return n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'k' : String(n); };
export const time = s => { s = Math.max(0, Math.ceil(s)); return s >= 3600 ? Math.floor(s / 3600) + 'h ' + Math.floor(s % 3600 / 60) + 'm' : s >= 60 ? Math.floor(s / 60) + 'm ' + (s % 60) + 's' : s + 's'; };

export function costHtml(c, have = S.res) {
  return Object.entries(c).map(([k, v]) => `<span class="cost ${(have[k] || 0) < v ? 'short' : ''}">${icon(k)}${fmt(v)}</span>`).join(' ') || '<span class="cost">free</span>';
}

let acts = [];
export function openSheet(title, body, actions = [], opts = {}) {
  acts = actions;
  const el = $('#sheet');
  el.className = 'sheet' + (opts.wide ? ' wide' : '');
  el.innerHTML = `<div class="card"><div class="head"><b>${title}</b><button class="x" data-a="x">Close</button></div>
    <div class="body">${body}</div>
    ${actions.length ? `<div class="acts">${actions.map((a, i) => `<button data-a="${i}" class="${a.cls || ''}" ${a.off ? 'disabled' : ''}>${a.label}</button>`).join('')}</div>` : ''}</div>`;
  $('#shade').classList.remove('hidden');
}
export function closeSheet() { $('#sheet').className = 'sheet hidden'; $('#shade').classList.add('hidden'); acts = []; }
export const sheetOpen = () => !$('#sheet').classList.contains('hidden');
export function initSheet(onAny) {
  $('#sheet').addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    onAny && onAny();
    const a = b.dataset.a;
    if (a === 'x') return closeSheet();
    if (a.startsWith('p:')) return pick && pick(a.slice(2));
    const act = acts[+a]; if (act && act.fn) act.fn();
  });
  $('#shade').addEventListener('click', () => closeSheet());
}
let pick = null;
export const onPick = f => { pick = f; };

export function toast(msg, cls = '') {
  const t = document.createElement('div'); t.className = 'toast ' + cls; t.innerHTML = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => t.classList.add('out'), 2600); setTimeout(() => t.remove(), 3100);
}
export function floatText(x, y, html) {
  const t = document.createElement('div'); t.className = 'float'; t.innerHTML = html;
  t.style.left = x + 'px'; t.style.top = y + 'px';
  document.body.appendChild(t); setTimeout(() => t.remove(), 1100);
}

export function hud(cap, used, room) {
  const h = $('#hud');
  if (!h.dataset.ready) {
    h.innerHTML = RES_KEYS.map(k => `<div class="pill" id="r-${k}">${icon(k)}<span></span><i></i></div>`).join('') +
      `<div class="pill gold">${icon('gold')}<span id="r-gold"></span></div><div class="pill">${icon('crew')}<span id="r-crew"></span></div>`;
    h.dataset.ready = 1;
  }
  for (const k of RES_KEYS) {
    const p = $('#r-' + k);
    p.querySelector('span').textContent = fmt(S.res[k]);
    p.querySelector('i').style.width = Math.min(100, S.res[k] / cap * 100) + '%';
  }
  $('#r-gold').textContent = S.gold;
  $('#r-crew').textContent = used + '/' + room;
}
