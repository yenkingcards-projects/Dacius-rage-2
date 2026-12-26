// Training crew: one sheet for the Training Lawn and for barracks on your outposts.
// Tap a card to train as many as the x1 / x5 / x10 / Max switch says. Hold a card to keep adding.
import { U, UNIT_ORDER } from './data.js';
import { S, persist, lvOf, roomLeft, roomOf, crewUsed, garrisonCap, queueAt, canTrain, train, unitLv, armyAt, barrLv, eatRate, snackRate, trainStep, EAT } from './save.js';
import { openSheet, toast, costHtml, time, fmt, $ } from './ui.js';
import { icon, unitCard } from './art.js';
import { sfx } from './audio.js';
import { tut, tutNote, tutOn, tutSheetHint } from './tut.js';

const SIZES = [1, 5, 10, 'max'];
// The training line as runs of the same crew: [['hooper', 10], ['sniper', 3]]
const runs = q => q.reduce((a, o) => { const l = a[a.length - 1]; if (l && l[0] === o.u) l[1]++; else a.push([o.u, 1]); return a; }, []);
const room = k => { const cap = k ? garrisonCap(k) : roomOf(); return [cap - roomLeft(k), cap]; };
const queueHtml = k => {
  const q = queueAt(k); if (!q.length) return '<p class="sub">Nobody in training.</p>';
  const r = runs(q);
  return `<div class="queue">${r.slice(0, 9).map(([u, n]) => `<span><img src="${unitCard(u, 34)}" width="34" height="34" alt="${U[u].name}"><em>${n}</em></span>`).join('')}${r.length > 9 ? `<b>+${r.length - 9}</b>` : ''}</div><p class="sub">${q.length} in training, all done in ${time((q[q.length - 1].end - Date.now()) / 1000)}</p>`;
};
const why = (u, k) => lvOf('lawn') < U[u].lawn ? 'Upgrade the Training Lawn to unlock them.' : roomLeft(k) < U[u].house ? (k ? 'This outpost is full. Raise its level, or send some crew elsewhere.' : 'No room. Build or upgrade a Bunkhouse.') : 'Not enough Snacks.';

// k: the outpost, or null at home. o: { title, back, after }
export function trainMenu(k = null, o = {}) {
  const lawn = lvOf('lawn'), [used, cap] = room(k), have = armyAt(k || '0,0'), glow = tut().glow, size = tutOn() ? 1 : S.buyN;
  const rows = UNIT_ORDER.map(u => {
    const d = U[u], lock = lawn < d.lawn, n = canTrain(u, k), buy = size === 'max' ? Math.max(1, n) : size;
    return `<button class="ucard ${lock || !n ? 'off' : ''} ${glow === 'p:' + u ? 'tutglow' : ''}" data-a="p:${u}" data-hold="${u}"><img src="${unitCard(u, 48)}" width="48" height="48" alt="">
      <div><b>${d.name}</b> <span class="have" data-have="${u}">${have[u] || 0}</span> <span class="lvb">Lv ${unitLv(u)}</span><br><small>${lock ? 'Training Lawn level ' + d.lawn + ' unlocks' : d.desc}</small></div>
      <div class="r">${lock ? icon('lock', 22) : `<b class="buyn">+${size === 'max' ? n : size}</b><br>${costHtml({ snacks: d.cost * buy })}<br><small>${icon('crew', 12)} ${d.house * buy}</small>`}</div></button>`;
  }).join('');
  const tabs = tutOn() ? '' : `<div class="tabs">${SIZES.map(n => `<button data-a="p:n:${n}" class="${size === n ? 'on' : ''}">${n === 'max' ? 'Max' : 'x' + n}</button>`).join('')}</div>`;
  const maker = `<button class="ucard row2 maker" data-a="p:maker">${icon('crew', 36)}<div><b>Troop Maker</b><br><small>Set the mix with sliders. See the cost and Snacks per hour.</small></div></button>`;
  openSheet(o.title || 'Crew', `${maker}${tabs}<div class="meter"><i id="tr-m" style="width:${Math.min(100, used / cap * 100)}%"></i></div>
    <p class="sub"><b id="tr-r">${used}/${cap}</b> room · ${icon('snacks')} <b id="tr-s">${fmt(S.res.snacks)}</b> · Tap to train, or hold to keep adding.${k && barrLv(k) > 1 ? ' These barracks train faster.' : ''}</p><div id="tr-q">${queueHtml(k)}</div>${tutSheetHint('train')}<div class="list">${rows}</div>`, o.acts || [], {
    wide: true, key: 'train', hub: k ? '' : 'crew:crew', onClose: o.back,
    pick: v => {
      if (v === 'maker') return troopMaker(k, { back: () => trainMenu(k, o) });
      if (v.startsWith('n:')) { const n = v.slice(2); S.buyN = n === 'max' ? 'max' : +n; persist(); return trainMenu(k, o); }
      const n = train(v, size === 'max' ? 1e9 : size, k); if (!n) return toast(why(v, k));
      if (size !== 'max' && n < size) toast(`Only had room or Snacks for ${n}.`);
      sfx('pop'); persist(); for (let i = 0; i < n; i++) tutNote('train'); trainMenu(k, o); if (o.after) o.after();
    },
    // while holding, only the numbers change, so the card stays under your finger
    hold: (v, n) => {
      if (tutOn()) return false;
      if (!train(v, n > 14 ? 5 : n > 7 ? 2 : 1, k)) { toast(why(v, k)); return false; }
      sfx('pop'); const [a, b] = room(k); $('#tr-m').style.width = Math.min(100, a / b * 100) + '%'; $('#tr-r').textContent = a + '/' + b; $('#tr-s').textContent = fmt(S.res.snacks); $('#tr-q').innerHTML = queueHtml(k);
    },
    held: () => { persist(); trainMenu(k, o); if (o.after) o.after(); },
  });
}

// The Troop Maker: one slider per crew type. Shows what the batch costs, how long it takes, and how many
// Snacks an hour your whole army eats now and after it. k: barracks on an outpost, or null for the Yard.
export function troopMaker(k = null, o = {}) {
  const open = UNIT_ORDER.filter(u => lvOf('lawn') >= U[u].lawn), mix = {}, room = Math.max(0, roomLeft(k));
  for (const u of open) mix[u] = 0;
  // start from the last mix you made, trimmed to what fits now
  for (const u of open) { const want = (S.mix && S.mix[u]) || 0; mix[u] = Math.min(want, fits(u)); }
  function used(skip) { let r = 0, c = 0, t = 0; for (const u of open) if (u !== skip) { r += mix[u] * U[u].house; c += mix[u] * U[u].cost; t += mix[u] * trainStep(u, k); } return { r, c, t }; }
  function fits(u) { const x = used(u); return Math.max(0, Math.min(Math.floor((room - x.r) / U[u].house), Math.floor((S.res.snacks - x.c) / U[u].cost))); }
  const maxOf = u => Math.min(Math.floor(room / U[u].house), Math.floor(S.res.snacks / U[u].cost));
  const sum = () => {
    const x = used(), eat = eatRate(), inc = snackRate(), after = eat + (k ? x.r * EAT : 0);
    return `<div class="stat"><span>Training cost</span><b>${icon('snacks', 16)} ${fmt(x.c)}</b></div>
      <div class="stat"><span>Training time</span><b>${time(x.t)}</b></div>
      <div class="stat"><span>Room</span><b>${x.r} of ${room} used</b></div>
      <div class="stat"><span>Army eats</span><b>${fmt(eat)} → ${fmt(after)} Snacks/hr</b></div>
      <div class="stat"><span>Snacks coming in</span><b>${fmt(inc)}/hr</b></div>
      ${after > inc ? '<p class="hl">Your army out on the Sprawl would eat more Snacks than you make. Upgrade BBQ Pits or claim more land.</p>' : k ? '' : '<p class="sub">Crew in your Yard eat for free. They only eat once they head out to your land.</p>'}`;
  };
  const row = u => `<div class="ucard slide"><img src="${unitCard(u, 40)}" width="40" height="40" alt=""><div><b>${U[u].name}</b> <small id="mk-n-${u}">${mix[u]}</small> <small class="sub">${icon('snacks', 12)} ${U[u].cost} · ${icon('crew', 12)} ${U[u].house} · ${k ? `eats ${U[u].house * EAT}/hr` : 'eats free at home'}</small><input type="range" min="0" max="${Math.max(1, maxOf(u))}" step="1" value="${mix[u]}" data-sl="${u}" aria-label="${U[u].name}" ${maxOf(u) ? '' : 'disabled'}></div></div>`;
  const count = () => open.reduce((n, u) => n + mix[u], 0);
  openSheet(k ? 'Troop Maker · barracks' : 'Troop Maker', `<p class="sub">Slide to set how many of each to train. ${icon('snacks')} <b>${fmt(S.res.snacks)}</b> on hand.</p>${room ? '' : `<p class="hl">${k ? 'This land is full. Send some crew out first.' : 'Your bunks are full. Send crew out to your land, or build a Bunkhouse.'}</p>`}<div id="mk-sum">${sum()}</div><div class="list">${open.map(row).join('')}</div>`, [
    { label: 'Back', fn: () => (o.back ? o.back() : trainMenu(k)) },
    { label: 'Clear', fn: () => { S.mix = {}; persist(); troopMaker(k, o); } },
    { label: `${icon('crew', 22)} Train ${count()}`, cls: 'main', off: !count(), fn: () => {
      let n = 0; for (const u of open) if (mix[u]) n += train(u, mix[u], k);
      if (!n) return toast('No room or not enough Snacks.');
      S.mix = { ...mix }; persist(); sfx('pop'); toast(`${n} crew in training.`); troopMaker(k, o);
    } },
  ], { wide: true, key: 'maker' + k, slide: (u, v, el) => {
    mix[u] = Math.min(v, fits(u)); if (el.value != mix[u]) el.value = mix[u];
    const e = $('#mk-n-' + u); if (e) e.textContent = mix[u];
    $('#mk-sum').innerHTML = sum();
    const b = document.querySelector('#sheet .acts button.main'); if (b) { b.disabled = !count(); b.querySelector('span').innerHTML = `${icon('crew', 22)} Train ${count()}`; }
  } });
}
