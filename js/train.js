// Training crew: one sheet for the Training Lawn and for barracks on your outposts.
// Tap a card to train as many as the x1 / x5 / x10 / Max switch says. Hold a card to keep adding.
import { U, UNIT_ORDER } from './data.js';
import { S, persist, lvOf, roomLeft, roomOf, crewUsed, garrisonCap, queueAt, canTrain, train, unitLv, armyAt, barrLv } from './save.js';
import { openSheet, toast, costHtml, time, fmt, $ } from './ui.js';
import { icon, unitCard } from './art.js';
import { sfx } from './audio.js';
import { tut, tutNote, tutOn } from './tut.js';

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
  openSheet(o.title || 'Crew', `${tabs}<div class="meter"><i id="tr-m" style="width:${Math.min(100, used / cap * 100)}%"></i></div>
    <p class="sub"><b id="tr-r">${used}/${cap}</b> room · ${icon('snacks')} <b id="tr-s">${fmt(S.res.snacks)}</b> · Tap to train, or hold to keep adding.${k && barrLv(k) > 1 ? ' These barracks train faster.' : ''}</p><div id="tr-q">${queueHtml(k)}</div><div class="list">${rows}</div>`, o.acts || [], {
    wide: true, key: 'train', hub: k ? '' : 'crew:crew', onClose: o.back,
    pick: v => {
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
