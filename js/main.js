// Boot, scene switching and the main loop.
import { S, persist, tick, reset, roomOf, crewUsed, capOf, hallLv, busy, bonus } from './save.js';
import { V, initView, stepShake } from './view.js';
import { initSheet, onPick, openSheet, closeSheet, toast, hud, $, sheetOpen } from './ui.js';
import { yard, onBar, onPlace, onSel, yardPick, corner, selbar } from './yard.js';
import { sprawl } from './map.js';
import { raid, onBattleBar, raidPick } from './raid.js';
import { unlock, sfx, setSound } from './audio.js';
import { intro, tutFrame, skipTut } from './tut.js';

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
    <div class="stat"><span>Raids</span><b>${st.raids}</b></div><div class="stat"><span>Land claimed</span><b>${st.wins}</b></div>
    <div class="stat"><span>Stars earned</span><b>${st.stars}</b></div><div class="stat"><span>Duck raids held off</span><b>${st.defends}</b></div>
    <div class="stat"><span>Ducks bonked</span><b>${st.ducks}</b></div><div class="stat"><span>Rocks and trees cleared</span><b>${st.cleared || 0}</b></div>
    <p><b>How to play</b><br>Collect from your Lumber Yard, Scrap Shop and BBQ Pit. Spend it on buildings and upgrades in the Shop. Train crew, then tap Raid to open the Sprawl and attack duck camps next to your land. Two stars claims the hex. In a fight, press and hold on the grass to drop crew, and tap a building to send them at it.</p>`, [
    { label: S.sound ? 'Sound: on' : 'Sound: off', fn: () => { S.sound = !S.sound; setSound(S.sound); persist(); menu(); } },
    ...(S.tut < 99 ? [{ label: 'Skip Queen L\'s tips', fn: () => { skipTut(); closeSheet(); corner(); } }] : [{ label: 'Story', fn: () => intro(true) }]),
    { label: 'Start over', cls: 'danger', fn: () => openSheet('Start over?', '<p>This wipes your Yard, crew and land on this device.</p>', [{ label: 'Yes, start over', cls: 'danger', fn: () => { reset(); go('yard'); intro(); } }]) },
  ]);
}

function boot() {
  initView($('#cv'));
  setSound(S.sound);
  initSheet(() => { unlock(); sfx('tap'); });
  onPick(v => (curName === 'raid' ? raidPick : yardPick)(v));
  $('#bar').addEventListener('click', e => { const b = e.target.closest('[data-y]'); if (!b) return; unlock(); sfx('tap'); if (b.dataset.y === 'yard') go('yard'); else onBar(b.dataset.y); });
  $('#selbar').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) { unlock(); onSel(b.dataset.s); } });
  $('#placebar').addEventListener('click', e => { const b = e.target.closest('[data-pl]'); if (b) { unlock(); onPlace(b.dataset.pl); } });
  $('#bbar').addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (b) { unlock(); onBattleBar(b.dataset.b); } });
  addEventListener('pointerdown', unlock, { once: true });
  for (const n of tick()) toast(n);
  go('yard');
  refreshHud();
  if (S.tut === 0) intro();
  let last = performance.now(), slow = 0, fast = 0;
  let wasDue = S.nextRaid <= Date.now();
  const loop = now => {
    const dt = Math.min(.1, (now - last) / 1000); last = now; V.t += dt;
    stepShake(dt);
    if (cur.update) cur.update(dt);
    const g = V.g; g.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
    cur.draw();
    if ((fast += dt) > .1) { fast = 0; tutFrame(curName); }
    if ((slow += dt) > .5) {
      slow = 0;
      if (S.tut < 99) S.nextRaid = Math.max(S.nextRaid, Date.now() + 5 * 60e3);
      const due = S.nextRaid <= Date.now();
      for (const n of tick()) { toast(n); sfx('build'); }
      if (curName !== 'raid') refreshHud();
      if (curName === 'yard' && !sheetOpen() && $('#placebar').classList.contains('hidden')) { corner(); selbar(); }
      if (due && !wasDue && curName === 'yard') { sfx('alarm'); toast('Ducks are coming! Tap the duck button when you are ready.', 'warn'); }
      wasDue = due;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  setInterval(persist, 5000);
  addEventListener('visibilitychange', () => { if (document.hidden) persist(); });
  if (location.search.includes('debug')) window.__dr2 = { S, go, hallLv };
}
function refreshHud() { hud(capOf(), crewUsed(false), roomOf(), busy(), hallLv(), bonus().land); }
boot();
