// Plays the real game from index.html in the pretend browser: a new game, a reload with that save, saves in
// trouble, and a big late save through every screen and fight. Fails on any error, NaN in the save, a load
// that never ends, a stuck screen or a blank one.   node test/smoke.mjs   (NO_PIXELS=1 also works)
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const KEY = 'dr2-save-v1', DAY = 864e5, NOW = Date.UTC(2027, 0, 12, 18);
const [, , part, dir] = process.argv;
if (!part) await main(); else await play();

// ---------- run the parts, two at a time, each in its own clean page
async function main() {
  const dir = mkdtempSync(path.join(tmpdir(), 'dr2-smoke-')), t0 = Date.now(); let bad = 0;
  const one = name => new Promise(done => {
    const t = Date.now(), p = spawn(process.execPath, ['--expose-gc', fileURLToPath(import.meta.url), name, dir], { stdio: ['ignore', 'pipe', 'pipe'] }); let out = '';
    const timer = setTimeout(() => { out += '\n  took too long and was stopped'; p.kill('SIGKILL'); }, 120e3);
    p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
    // the part must say it got to its end: a page that dies early is a failure too
    p.on('close', (code, sig) => { if (sig) out += '\n  stopped by ' + sig; clearTimeout(timer); const ok = code === 0 && out.includes('reached the end'); if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} (${((Date.now() - t) / 1000).toFixed(1)}s)${ok ? '' : '\n' + out.trimEnd()}`); if (ok && process.env.LOUD) console.log(out.trimEnd()); done(); });
  });
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8'); // a file that is not listed loads one round trip late
  for (const f of readdirSync(new URL('../js/', import.meta.url))) if (!page.includes(`modulepreload" href="js/${f}"`)) { bad++; console.log(`FAIL js/${f} has no modulepreload line in index.html`); }
  await Promise.all([one('new').then(() => one('reload')).then(() => one('trouble')).then(() => one('event')), one('void')]);
  rmSync(dir, { recursive: true, force: true });
  console.log(bad ? `${bad} part${bad > 1 ? 's' : ''} failed` : `smoke: all good in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  process.exit(bad ? 1 : 0);
}

// ---------- one part
async function play() {
  const { boot, draw, pixels } = await import('./minidom.mjs'), file = path.join(dir, 'save.json');
  const fails = [], fail = m => { fails.push(m); }, saved = () => readFileSync(file, 'utf8');
  const setup = {
    new: { search: '?debug', time: NOW },
    reload: { search: '?debug', time: NOW + 2 * DAY, save: () => ({ [KEY]: saved() }) },
    trouble: { search: '?debug&skipload', time: NOW + DAY, save: () => ({ [KEY]: saved().slice(0, 900), [KEY + '-spare']: saved() }) }, // cut off half way through
    void: { search: '?debug&skipload&voiddemo=late&holiday=off', time: NOW },
    event: { search: '?debug&skipload&voiddemo=entry&holiday=christmas', time: NOW },
  }[part];
  const page = await boot({ width: 390, height: 844, dpr: 1, ...setup, save: setup.save ? setup.save() : {} });
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], run = async s => { await page.run(s, { fps: pixels ? 10 : 20 }); if (pixels) gc?.(); };
  const open = () => !$('#sheet').classList.contains('hidden'), title = () => open() ? $('#sheet .head b').textContent : '';
  let V, S, go;

  const nan = (o, at = 'save', deep = 0) => { if (typeof o === 'number' && !Number.isFinite(o)) fail(`${o} at ${at}`); else if (o && typeof o === 'object' && deep < 12) for (const k in o) nan(o[k], at + '.' + k, deep + 1); };
  // After each screen: nothing threw, the save holds real numbers, and the picture is not empty.
  const check = async name => {
    const n = fails.length, d = draw.calls, f = page.frames; await run(.25);
    if ((draw.calls - d) / (page.frames - f) < 40) fail(`blank: only ${((draw.calls - d) / (page.frames - f)).toFixed(0)} draws a frame`);
    if (pixels) { const c = $('#cv').shown(), g = $('#glass').shown(); if (Math.max(c, g) < .5) fail(`blank: ${(c * 100).toFixed(0)}% of the picture drawn`); }
    for (const e of page.errors.splice(0)) fail(`${e.where}: ${e.stack || e.message}`);
    for (const l of page.logs.splice(0)) fail('console: ' + l);
    if (S) nan(S);
    if (process.env.LOUD) page.say(`${part} / ${name}: ${((draw.calls - d) / (page.frames - f)).toFixed(0)} draws a frame${open() ? ', sheet "' + title() + '"' : ''}`);
    for (let i = n; i < fails.length; i++) fails[i] = `${part} / ${name}: ${fails[i]}`;
  };
  const press = (re, sel = '#sheet .acts button') => { const b = $$(sel).find(x => re.test(x.textContent) && !x.disabled); if (b) page.tap(b); return !!b; };
  const must = (ok, what) => { if (!ok) fail(what); return ok; };
  const shut = async () => { for (let i = 0; i < 6 && open(); i++) { if ($('#sheet').classList.contains('results')) press(/./); else page.tap($('#sheet .x')); await run(.2); } };
  const scene = async (name, o, re) => { await shut(); go(name, o); await run(.4); if (re) must(press(re), `no ${re} button on "${title()}"`); await run(.4); };
  const home = async () => { await shut(); go('yard'); await run(.4); await shut(); };
  const scenes = async () => { for (let i = 0; i < 6 && $('#vn')?.innerHTML; i++) { page.tap('#vn .vskip'); await run(.5); } }; // story scenes: skip them
  // Every button in a sheet's row of tabs, one after the other.
  const tabs = async hub => {
    page.tap($(hub)) || fail('no ' + hub); await run(.2);
    const ids = $$('#sheet .hub button').map(b => b.dataset.a); must(ids.length > 1, `${hub} opened "${title()}" with no tabs`);
    for (const id of ids) { const b = $(`#sheet .hub [data-a="${id}"]`); if (!b) break; page.tap(b); await run(.15); await scenes(); must(open() && $('#sheet .body').textContent.length > 20, id + ' opened nothing'); await check(id); }
    await shut();
  };

  try {
    await page.open(); await page.settle(300);
    if (!setup.search.includes('skipload')) {
      for (let i = 0; i < 60 && ($('#loadgo')?.hidden ?? false); i++) await run(.25);
      if (must($('#loadgo') && !$('#loadgo').hidden, 'the title card never finished loading')) { page.tap('#loadgo'); await run(1); }
    }
    must(!$('#load'), 'the title card never went away');
    if (!window.__dr2) throw new Error('the game did not start');
    ({ S, go } = window.__dr2); ({ V } = await import('../js/view.js'));
    await run(1); await check('start');
    await ({ new: fresh, reload, trouble, void: late, event }[part])();
  } catch (e) { fail(`${part}: ${e.stack}`); for (const e of page.errors) fail(`${part}: ${e.stack}`); }
  for (const f of fails.slice(0, 12)) page.say('  ' + f.split('\n').slice(0, 5).join('\n  '));
  page.say(fails.length ? `  ${fails.length} problems` : 'reached the end'); process.exit(fails.length ? 1 : 0);

  async function fresh() {
    for (let i = 0; i < 40 && $('#vn')?.innerHTML; i++) { page.tap('#vn'); await run(.1); }
    must(S.tut === 1, 'the opening scene did not lead into the first tip'); await check('opening');
    const l = S.yard.find(e => e.t === 'lumber'), { tileScreen } = await import('../js/view.js'), p = S.res.planks;
    page.tap(V.cv, ...tileScreen(l.x + 1, l.y + 1, 10)); await run(.5); must(S.res.planks > p, 'collecting planks gave nothing');
    page.tap('.rb.shop'); await run(.3); page.tap('[data-a="p:gerald"]'); await run(.3); page.tap('#placebar .ok'); await run(.5);
    must(S.yard.some(e => e.t === 'gerald'), 'the first turret was not placed');
    page.tap('.rb.crew'); await run(.3); for (let i = 0; i < 3; i++) { page.tap('[data-a="p:hooper"]'); await run(.1); } await shut(); await run(8);
    must(S.crew.hooper >= 3, 'the first crew never finished training'); await check('first steps');
    go('menu'); await run(.2); must(press(/Skip/), 'no way to skip the tips'); await run(4);
    await scenes();
    must(S.tut === 99, 'the tips did not end'); await home(); await check('yard');
    await scene('map'); await check('map'); await raid(); await home(); page.hide();
    const raw = localStorage.getItem(KEY); must(raw && JSON.parse(raw).tut === 99, 'closing the page did not save');
    must(!localStorage.getItem('dr2-errors'), 'errors kept on the device: ' + localStorage.getItem('dr2-errors')); writeFileSync(file, raw);
  }
  async function reload() {
    const was = JSON.parse(saved()); must(S.seed === was.seed && S.yard.length >= was.yard.length && S.gold >= was.gold && S.stats.raids === was.stats.raids, 'the save did not come back');
    await shut(); await check('back after two days');
    for (const b of ['.rb.shop', '.rb.crew', '.rb.quest', '.rb.menu']) if ($(b)) await tabs(b);
    await scene('defend', {}); await run(4); await check('defend'); must(press(/Skip/, '#bbar button'), 'no Skip button'); await run(1.5); must(open(), 'the duck raid never ended'); await home();
    await scene('bow', { mode: 'range' }, /Start/); await shoot(5); await check('archery');
  }
  async function trouble() {
    must(S.tut === 99 && S.seed === JSON.parse(saved()).seed, 'the spare save was not used');
    await shut(); const n = S.gold; S.gold += 5; localStorage.full = true; await run(6); await check('storage full'); must(S.gold >= n + 5, 'gold went missing');
    localStorage.full = false; await run(6); must(JSON.parse(localStorage.getItem(KEY)).gold === S.gold, 'saving did not start again'); await check('storage back');
    page.size(844, 390); await run(.6); await check('sideways'); page.size(390, 844); await run(.6);
    page.hide(); await run(1); page.hide(false); await run(.5); must(!page.reloads, 'coming back reloaded the page for no reason'); await check('back from the background');
  }
  async function late() {
    await shut(); await check('yard'); for (const b of ['.rb.shop', '.rb.crew', '.rb.quest', '.rb.menu']) if ($(b)) await tabs(b);
    await scene('map'); const z = V.cam.z; V.cv.dispatchEvent(page.event('wheel', { clientX: 195, clientY: 400, deltaY: 400 })); await run(.5); must(V.cam.z < z, 'the map did not zoom'); await check('map');
    let seen = 0; for (const [x, y] of [[195, 420], [120, 300], [280, 520], [195, 600]]) { page.tap(V.cv, x, y); await run(.2); if (open()) seen++; await shut(); } must(seen, 'no hex opened a sheet');
    const k = Object.keys(S.world.owned).find(k => k !== '0,0' && !S.posts[k]);
    await scene('td', { k }, /Defend/); await holdLine(); await home();
    await raid(); await home();
    await scene('tac', { skirm: 3 }, /Start/); const { showdown } = await import('../js/showdown.js');
    for (let i = 0; i < 4 && showdown.tk && !open(); i++) { for (let j = 0; j < 8; j++) { press(/Next crew/, '#bbar button'); await run(.1); const t = $('#bbar .foe'); if (t) page.tap(t); await run(.3); press(/Brace/, '#bbar button'); await run(.2); } press(/End turn/, '#bbar button'); await run(3); }
    must(showdown.tk && showdown.tk.turn !== 1 || open(), 'the Showdown never moved on'); await check('showdown'); await home();
    await scene('bow', { mode: 'cart' }, /Start/); await shoot(4); await check('supply cart'); await home();
    await scene('defend', {}); await run(4); await check('defend'); press(/Skip/, '#bbar button'); await run(1.5); await home(); await check('yard again');
    const { myCode, friendsMenu, friendsPick } = await import('../js/friends.js'); S.friends.push({ name: 'Pal', hall: 13, best: 0, clan: null, code: myCode() }); friendsMenu(go); friendsPick('raid:0'); await run(.3); press(/Raid/); await run(1);
    must(V.boardSize === 40, `a friend's 40 tile Yard was raided on a ${V.boardSize} tile board`); await check("a friend's Yard"); await home();
    // one of every building in the shop, so no list trips over a kind it does not know
    const { B } = await import('../js/data.js'), old = S.yard.find(e => e.t === 'bunk'); let id = Math.max(...S.yard.map(e => e.id)) + 1;
    for (const t in B) if (B[t].kind && !S.yard.some(e => e.t === t)) S.yard.push({ ...old, id: id++, t, lv: 1, up: undefined, buf: 20 });
    go('yard'); await run(1); await check('yard with every building'); await tabs('.rb.shop'); await home();
  }
  async function event() {
    await shut(); const { merchantMenu } = await import('../js/merchant.js'); merchantMenu(go); await run(.3); await scenes(); await check('event cart');
    const n = $$('#sheet .tabs button').length; must(n > 1, 'the event cart has no tabs'); for (let i = 0; i < n; i++) { page.tap($$('#sheet .tabs button')[i]); await run(.2); must(open(), 'an event tab closed the sheet'); await check('event tab ' + i); }
    await shut(); await run(1); await check('snowy yard'); await scene('map'); await check('snowy map');
    await scene('td', { k: Object.keys(S.world.owned).find(k => k !== '0,0') }, /Defend/); await holdLine(14); await home();
    await scene('bow', { mode: 'range' }, /Start/); await shoot(3); await check('snowy archery');
  }

  // Hold the Line: build beside the road, send waves, take a card, and see the fight go on after it.
  async function holdLine(sec = 24) {
    const { siege } = await import('../js/siege.js'), { tileScreen } = await import('../js/view.js'), sg = () => siege.sg; if (!must(sg(), 'Hold the Line did not start')) return;
    const put = async () => { for (const p of sg().pads) if (!p.b && !sg().offer && !open()) { page.tap(V.cv, ...tileScreen(p.x + 1, p.y + 1)); await run(.05); const b = $$('#bbar [data-b^="b:"]').find(b => !/poor|lock/.test(b.className)); if (!b) { press(/✕|Close|Back/, '#bbar button'); $('#bbar [data-b="x"]') && page.tap('#bbar [data-b="x"]'); break; } page.tap(b); await run(.05); } };
    await put(); must(sg().pads.some(p => p.b), 'no turret could be built'); await check('hold the line');
    page.tap('#bbar [data-b="call"]'); let cards = 0, t = 0, wave = 0;
    for (; t < sec && sg() && !sg().over; t += 1) { if (sg().offer && open()) { page.tap($('#sheet .boon')); cards++; wave = sg().wave; await run(.3); must(!sg().offer, 'a card was picked but the fight stayed stopped'); } await run(1); if (t % 4 === 0) { await put(); $('#bbar [data-b="call"]') && page.tap('#bbar [data-b="call"]'); } }
    if (!sg().over) { must(sg().wave > 1, 'the waves never came'); const a = sg().t; if (!sg().offer) { await run(1); must(sg().over || sg().offer || sg().t > a, 'the fight froze'); } }
    await check(`hold the line, wave ${wave || sg().wave}, ${cards} cards`);
  }
  // A raid played by hand until it ends or a while goes by, then the End button and the results.
  async function raid() {
    const { getWorld } = await import('../js/save.js'), tile = [...getWorld().values()].filter(t => t.type === 'camp' && !S.world.owned[t.q + ',' + t.r]).sort((a, b) => a.d - b.d)[0];
    await scene('raid', { tile }, /Raid/); const { raid: R } = await import('../js/raid.js'); if (!must(R.bt, 'the raid did not start')) return;
    const { tileScreen } = await import('../js/view.js'), spots = []; // grass that is on the screen and free to drop on
    for (let x = 1; x < R.bt.N; x++) for (let y = 1; y < R.bt.N; y++) { const [sx, sy] = tileScreen(x + .5, y + .5); if (R.bt.canDeploy(x + .5, y + .5) && sx > 10 && sx < 380 && sy > 120 && sy < 700) spots.push([sx, sy]); }
    for (let i = 0; i < 14 && !R.bt.over; i++) { const u = $$('#bbar button').filter(b => !/^(skip|speed|end|power)$/.test(b.dataset.b)); if (u.length) page.tap(u[i % u.length]); page.tap(V.cv, ...spots[i * 37 % spots.length]); await run(.5); if (i > 6) page.tap('#b-power'); }
    must(Object.keys(R.bt.used).length || R.bt.over, 'nobody landed in the raid'); await check('raid');
    if (!R.bt.over) { page.tap('#b-end'); await run(.2); press(/End battle/); } await run(2); must(open(), 'the raid never showed its results'); await check('raid results');
  }
  async function shoot(n) {
    for (let i = 0; i < n; i++) { const at = (t, y) => V.cv.dispatchEvent(page.event(t, { pointerId: 1, clientX: 190 + i * 9, clientY: y, buttons: 1 })); at('pointerdown', 500); await run(1.2); at('pointermove', 470); at('pointerup', 470); await run(.6); }
    const { bow } = await import('../js/bow.js'); must(bow.sim && bow.sim.t > 0 || open(), 'the archery round never ran');
  }
}
