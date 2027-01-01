// Boot, scene switching and the main loop.
import { B, UNIT_ORDER, HERO_ORDER } from './data.js';
import { buildingSprite, unitCard, heroCard, icon } from './art.js';
import { S, persist, tick, reset, roomOf, crewUsed, capOf, hallLv, busy, bonus } from './save.js';
import { V, initView, stepShake, startGlass, openLight, present, inkClear } from './view.js';
import { initSheet, onPick, openSheet, closeSheet, toast, hud, $, sheetOpen, banner, setActivityFocus, inActivity, backgroundNotice, flushBackgroundNotices } from './ui.js';
import { yard, onBar, onPlace, onSel, yardPick, corner, selbar } from './yard.js';
import { sprawl, mapBar } from './map.js';
import { raid } from './raid.js';
import { siege } from './siege.js';
import { showdown } from './showdown.js';
import { bow } from './bow.js';
import { unlock, sfx, setSound } from './audio.js';
import { intro, tutFrame, skipTut } from './tut.js';
import './npc.js';
import { snapshot, welcomeBack, dailyDue, applyCosmetics } from './ducks.js';
import { popNew, setReportNav } from './reports.js';
import { rankPts, rankOf, needPts, stepPts } from './rank.js';
import { wipe } from './ui.js';
import { snowfall } from './holidayart.js';
import { fall } from './eventart.js';
import { syncHoliday } from './merchant.js';
import { HOL } from './art.js';
import { demoMode, demoDefenseTile } from './voiddemo.js';
import { questMenu } from './quests.js';
import { storyMenu } from './story.js';
import { laughCheck, gildMenu } from './gild.js';

const scenes = { yard, map: sprawl, raid, td: siege, tac: showdown, bow };
let cur = null, curName = '';

function go(name, opts) {
  if (name === 'menu') return menu();
  if (name === 'defend') { name = 'raid'; opts = { ...opts, mode: 'defend' }; }
  if (cur && cur.exit) cur.exit();
  closeSheet(); if (cur) wipe();
  curName = name; cur = scenes[name]; V.scene = cur; V.gildLook = null; V.kingdom = 'classic'; setActivityFocus(name !== 'yard' && name !== 'map');
  cur.enter(go, opts || {});
}

function menu() {
  const st = S.stats;
  openSheet('Dacius Rage 2', `<p class="sub">The Rage Rages Back</p>
    <div class="stat"><span>Raids</span><b>${st.raids}</b></div><div class="stat"><span>Land claimed</span><b>${st.wins}</b></div>
    <div class="stat"><span>Raid ducks earned</span><b>${st.stars}</b></div><div class="stat"><span>Duck raids held off</span><b>${st.defends}</b></div>
    <div class="stat"><span>Ducks bonked</span><b>${st.ducks}</b></div><div class="stat"><span>Rocks and trees cleared</span><b>${st.cleared || 0}</b></div>
    <p><b>How to play</b><br>Collect from your Lumber Yard, Scrap Shop and BBQ Pit. Spend it on buildings and upgrades in the Shop. Train crew, then open the World map.<br><b>Raid</b> camps next to your land. Two ducks claims the hex. Press on the grass to drop crew, and tap a building to send them at it.<br><b>Hold the Line</b> on land you own: build turrets along the road and stop the waves.<br><b>Quests</b>: ambush carts with your plunger bow, send champions hunting, and display relics for bonuses.<br><b>Showdown</b> with duck bosses turn by turn. Win to level up your champions.</p>
    <p class="privacy-settings"><a class="privacy-link" href="docs/privacy.html" target="_blank" rel="noopener noreferrer">Privacy &amp; play terms<span class="privacy-new-tab"> (opens in a new tab)</span></a></p>`, [
    { label: S.sound ? 'Sound: on' : 'Sound: off', fn: () => { S.sound = !S.sound; setSound(S.sound); persist(); menu(); } },
    { label: S.haptics !== false ? 'Vibration: on' : 'Vibration: off', fn: () => { S.haptics = S.haptics === false; persist(); menu(); } },
    ...(S.tut < 99 ? [{ label: 'Skip Queen L\'s tips', fn: () => { skipTut(); closeSheet(); corner(); } }] : []),
    { label: 'Start over', cls: 'danger', fn: () => openSheet('Start over?', '<p>This wipes your Yard, crew and land on this device.</p>', [{ label: 'Yes, start over', cls: 'danger', fn: () => { reset(); go('yard'); intro(); } }]) },
  ], { hub: 'menu:menu' });
}

function boot() {
  initView($('#cv'), $('#ink')); try { startGlass($('#glass')); } catch (e) { oops(e, 'glass'); }
  setSound(S.sound);
  initSheet(() => { unlock(); sfx('tap'); });
  onPick(v => (cur.pick || yardPick)(v));
  $('#bar').addEventListener('click', e => { const b = e.target.closest('[data-y]'); if (!b) return; unlock(); sfx('tap'); if (b.dataset.y === 'yard') go('yard'); else if (curName === 'map') mapBar(b.dataset.y); else onBar(b.dataset.y); });
  $('#selbar').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) { unlock(); onSel(b.dataset.s); } });
  $('#placebar').addEventListener('click', e => { const b = e.target.closest('[data-pl]'); if (b) { unlock(); onPlace(b.dataset.pl); } });
  $('#bbar').addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (b && !b.disabled) { unlock(); if (cur.onBar) cur.onBar(b.dataset.b); } });
  addEventListener('pointerdown', unlock, { once: true });
  // Every start step runs on its own: if one breaks on an odd save, the game still opens (it used to stop on the title).
  const step = (f, what, d) => { try { return f(); } catch (e) { oops(e, 'start: ' + what); return d; } };
  step(applyCosmetics, 'looks'); step(syncHoliday, 'events'); setReportNav(go);
  const before = step(snapshot, 'summary', null), notes = step(() => tick(), 'catch up', []);
  step(() => go('yard'), 'yard');
  step(refreshHud, 'top bar');
  $('#hud').addEventListener('click', e => { if (curName !== 'yard' || sheetOpen() || S.tut < 99) return; if (e.target.closest('#res-gold')) { unlock(); sfx('tap'); onBar(dailyDue() ? 'ducks' : 'dshop'); } else if (e.target.closest('#res-glimmer')) { unlock(); sfx('tap'); gildMenu(); } else if (e.target.closest('.lvl')) { unlock(); sfx('tap'); onBar('rank'); } });
  loadScreen(() => {
    const demo = demoMode(), start = new URLSearchParams(location.search).get('start');
    if (demo === 'td' && S.mapOn === 'void') { const k = demoDefenseTile(S); if (k) return go('td', {k}); }
    if (demo === 'echo' && start === 'echo') return questMenu('echo', go);
    if (demo && start === 'map') return go('map');
    if (demo && start === 'story') { S.story.seen[S.story.ch] = 1; return storyMenu(); }
    if (S.tut === 0) return intro();
    if (!before) return;
    if (before.away < 10 * 60e3) for (const n of notes) toast(n);
    welcomeBack(before, notes, () => { if (dailyDue() && curName === 'yard' && !sheetOpen()) onBar('ducks'); });
  });
  let last = performance.now(), slow = 0, fast = 0, fps = 60, fpsN = 0, fpsT = 0;
  const DEBUG = location.search.includes('debug');
  let wasDue = S.nextRaid <= Date.now();
  // Each frame asks for the next one first, and every part runs in its own try, so one bad frame can never
  // stop the game (a stopped loop looks like a frozen screen that ignores taps).
  const safe = (f, what) => { try { f(); } catch (e) { oops(e, what); } };
  const loop = now => {
    requestAnimationFrame(loop);
    const dt = Math.min(.1, (now - last) / 1000); last = now; V.t += dt;
    safe(() => stepShake(dt), 'shake');
    if (cur.update) safe(() => cur.update(dt), curName + ' update');
    const g = V.g; g.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); safe(inkClear, 'words'); safe(openLight, 'light');
    safe(() => { cur.draw(); if (HOL.snow || cur.snow) snowfall(g, V.W, V.H, V.t); else if (HOL.on) fall(g, V.W, V.H, V.t, HOL.fall); }, curName + ' draw');
    if (DEBUG) { fpsN++; if ((fpsT += dt) >= .5) { fps = Math.round(fpsN / fpsT); fpsN = 0; fpsT = 0; } g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(V.W - 70, 4, 66, 20); g.fillStyle = fps >= 55 ? '#7aff8a' : fps >= 40 ? '#ffd04a' : '#ff6a4a'; g.font = 'bold 12px system-ui'; g.fillText(fps + ' fps', V.W - 62, 18); }
    safe(() => present(now), 'glass');
    if ((fast += dt) > .1) { fast = 0; safe(() => tutFrame(curName), 'tutorial'); }
    if ((slow += dt) > .5) safe(() => {
      slow = 0; unstick(); syncHoliday();
      if (S.tut < 99) S.nextRaid = Math.max(S.nextRaid, Date.now() + 5 * 60e3);
      const due = S.nextRaid <= Date.now();
      for (const n of tick()) { backgroundNotice(n); if (!inActivity() && !sheetOpen()) sfx('build'); }
      if (!inActivity() && !sheetOpen()) flushBackgroundNotices();
      if ((curName === 'yard' || curName === 'map') && !sheetOpen() && !inActivity() && S.tut >= 99 && !$('#load')) laughCheck();
      if ((curName === 'yard' || curName === 'map') && !sheetOpen() && S.tut >= 99 && !$('#rift')) popNew();
      if (curName === 'yard' || curName === 'map' || (curName === 'td' && siege.building)) refreshHud();
      if (curName === 'yard' && !sheetOpen() && $('#placebar').classList.contains('hidden')) { corner(); selbar(); }
      if (due && !wasDue) { if (inActivity()) backgroundNotice('Duck raid waiting outside your Yard.', 'warn');
        else if (curName === 'yard' && !sheetOpen()) { sfx('alarm'); banner(`${icon('duck',44)}<br>Duck raid!`); toast('They are gathering outside your Yard. Tap them when you are ready.','warn'); } }
      wasDue = due;
    }, 'half-second tick');
  };
  requestAnimationFrame(loop);
  setInterval(persist, 5000);
  addEventListener('visibilitychange', () => { if (document.hidden) persist(); });
  if (location.search.includes('debug')) window.__dr2 = { S, go, hallLv };
}
// The title card. Sprites get drawn into their caches while it shows, so the first frames are smooth.
function loadScreen(done) {
  const el = $('#load'); if (!el) return done();
  const bar = $('#loadbar'), tip = $('#loadtip'), btn = $('#loadgo');
  const TIPS = ['Warming up the Rage Hall…', 'Counting ducks…', 'Inflating water balloons…', 'Polishing trash cans…', 'Waking up Queen L…'];
  const jobs = [...Object.keys(B).map(t => () => buildingSprite(t, 1)), ...[...new Set(S.yard.map(e => e.t + ':' + e.lv))].map(k => () => buildingSprite(k.split(':')[0], +k.split(':')[1])), ...UNIT_ORDER.map(k => () => unitCard(k, 48)), ...HERO_ORDER.map(h => () => heroCard(h, 48))];
  let i = 0;
  const step = () => {
    const end = performance.now() + 8;
    while (i < jobs.length && performance.now() < end) { try { jobs[i](); } catch (e) {} i++; }
    bar.style.width = (12 + 88 * i / jobs.length) + '%';
    tip.textContent = TIPS[Math.min(TIPS.length - 1, Math.floor(i / jobs.length * TIPS.length))];
    if (i < jobs.length) return requestAnimationFrame(step);
    tip.textContent = S.name ? `Welcome back, ${S.name}!` : 'Ready!';
    if (S.tut === 0 || !location.search.includes('skipload')) { btn.hidden = false; btn.onclick = () => { el.classList.add('out'); setTimeout(() => el.remove(), 500); try { unlock(); sfx('cheer'); done(); } catch (e) { oops(e, 'start: play'); } }; }
  };
  if (location.search.includes('skipload') || navigator.webdriver) { el.remove(); try { done(); } catch (e) { oops(e, 'start: play'); } return; }
  requestAnimationFrame(step);
}
// Something broke in a frame: note it (the last few stay on this device for fixing later) and carry on.
let oopsN = 0;
function oops(e, what) {
  if (oopsN++ > 50) return; console.error('[DR2]', what, e);
  try { const k = 'dr2-errors', l = JSON.parse(localStorage.getItem(k) || '[]'); l.push([new Date().toISOString(), what, String(e && e.message || e), String(e && e.stack || '').split('\n').slice(0, 3).join(' | ')]); localStorage.setItem(k, JSON.stringify(l.slice(-8))); } catch {}
}
addEventListener('error', e => oops(e.error || e.message, 'page'));
addEventListener('unhandledrejection', e => oops(e.reason, 'promise'));
// Safety net, twice a second: clear any dimmed layer that has nothing on it, so it can never swallow taps.
function unstick() {
  const sh = $('#shade'), sheet = $('#sheet');
  if (sh && !sh.classList.contains('hidden') && sheet && sheet.classList.contains('hidden')) sh.classList.add('hidden');
  const vn = $('#vn'); if (vn && vn.className === 'show' && !vn.querySelector('.vbox')) vn.className = '';
  document.querySelectorAll('.sheet.leaving').forEach(g => { if ((g.dataset.born = g.dataset.born || Date.now()) < Date.now() - 1500) g.remove(); });
}
function refreshHud() { const p = rankPts(), r = rankOf(p); hud(capOf(), crewUsed(false), roomOf(), busy(), hallLv(), bonus().land, [r, (p - needPts(r)) / stepPts(r)]); }
boot();
