// Boot, scene switching and the main loop.
import { S, persist, tick, reset, roomOf, crewUsed, capOf, hallLv } from './save.js';
import { V, initView } from './view.js';
import { initSheet, onPick, openSheet, closeSheet, toast, hud, $, sheetOpen } from './ui.js';
import { yard, onBar, onPlace, yardPick, bar } from './yard.js';
import { sprawl } from './map.js';
import { raid, onBattleBar, raidPick } from './raid.js';
import { unlock, sfx, setSound } from './audio.js';
import { heroCard } from './art.js';

const scenes = { yard, map: sprawl, raid };
let cur = null, curName = '';

function go(name, opts) {
  if (name === 'menu') return menu();
  if (name === 'defend') { name = 'raid'; opts = { mode: 'defend' }; }
  if (cur && cur.exit) cur.exit();
  closeSheet();
  curName = name; cur = scenes[name]; V.scene = cur;
  cur.enter(go, opts || {});
}

function menu() {
  const st = S.stats;
  openSheet('Dacius Rage 2', `<p class="sub">The Rage Rages Back</p>
    <p>Raids ${st.raids} · land claimed ${st.wins} · stars ${st.stars}<br>Duck raids held ${st.defends} · ducks bonked ${st.ducks}</p>
    <p><b>How to play</b><br>Tap buildings to collect and upgrade. Train crew on the Training Lawn. Open the Sprawl to raid duck camps next to your land: 2 stars claims the hex. Outposts pay resources, Strongholds keep nearby land safe, Boss Lairs pay Golden Ducks. During a raid, tap a building to send your crew at it.</p>`, [
    { label: S.sound ? 'Sound: on' : 'Sound: off', fn: () => { S.sound = !S.sound; setSound(S.sound); persist(); menu(); } },
    { label: 'Story', fn: () => intro(true) },
    { label: 'Start over', cls: 'danger', fn: () => openSheet('Start over?', '<p>This wipes your Yard, crew and land on this device.</p>', [{ label: 'Yes, start over', cls: 'danger', fn: () => { reset(); go('yard'); intro(); } }]) },
  ]);
}

const LINES = [
  'Dacius! The ducks are back, and this time they brought a whole empire.',
  'Build up your Yard, train a crew, and take the Sprawl back one hex at a time.',
  'Tap a building to collect or upgrade it. Then open the Sprawl and raid a duck camp. Two stars claims the land!',
];
function intro(again) {
  let i = 0;
  const show = () => openSheet('Queen L', `<div class="row"><img src="${heroCard('dacius', 64)}" width="64" height="64" alt=""><p>${LINES[i]}</p></div>`,
    [{ label: i < LINES.length - 1 ? 'Next' : 'Let\'s go', cls: 'main', fn: () => { i++; if (i < LINES.length) show(); else { closeSheet(); if (!again) { S.intro = true; persist(); } } } }]);
  show();
}

function boot() {
  initView($('#cv'));
  setSound(S.sound);
  initSheet(() => { unlock(); sfx('tap'); });
  onPick(v => (curName === 'raid' ? raidPick : yardPick)(v));
  $('#bar').addEventListener('click', e => { const b = e.target.closest('[data-y]'); if (!b) return; unlock(); sfx('tap'); if (b.dataset.y === 'yard') go('yard'); else onBar(b.dataset.y); });
  $('#placebar').addEventListener('click', e => { const b = e.target.closest('[data-pl]'); if (b) onPlace(b.dataset.pl); });
  $('#bbar').addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (b) { unlock(); onBattleBar(b.dataset.b); } });
  addEventListener('pointerdown', unlock, { once: true });
  for (const n of tick()) toast(n);
  go('yard');
  if (!S.intro) intro();
  let last = performance.now(), slow = 0;
  const loop = now => {
    const dt = Math.min(.1, (now - last) / 1000); last = now; V.t += dt;
    if (cur.update) cur.update(dt);
    const g = V.g; g.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
    cur.draw();
    if ((slow += dt) > .5) {
      slow = 0;
      const due = S.nextRaid <= Date.now();
      for (const n of tick()) toast(n);
      hud(capOf(), crewUsed(false), roomOf());
      if (curName === 'yard' && !sheetOpen() && $('#placebar').classList.contains('hidden')) bar();
      if (due && !wasDue && curName === 'yard') { sfx('alarm'); toast('Ducks are coming! Tap Ducks! when you are ready.', 'warn'); }
      wasDue = due;
    }
    requestAnimationFrame(loop);
  };
  let wasDue = S.nextRaid <= Date.now();
  requestAnimationFrame(loop);
  setInterval(persist, 5000);
  addEventListener('visibilitychange', () => { if (document.hidden) persist(); });
  if (location.search.includes('debug')) window.__dr2 = { S, go, hallLv };
}
boot();
