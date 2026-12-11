import { createRequire } from 'node:module';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { args, DEFAULT_TEMPLATE, launch } from './lib/harness.mjs';

const A = args();
if (!A.opt('--pw')) { console.error('usage: node tests/smoke.mjs --pw <dir with node_modules/playwright> [--template <dir>] [--a11y] [--phone] [--sliders] [--quick]'); process.exit(2); }
const PW = path.resolve(A.opt('--pw'));
const require = createRequire(PW + '/');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.error(`playwright not found under ${PW} (npm i --prefix ${A.opt('--pw')} playwright@1.56.1 axe-core@4.14.1)`); process.exit(2); }
let axeSrc = null; try { axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch (e) {  }
const T = path.resolve(A.opt('--template') || DEFAULT_TEMPLATE);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const pageUrl = (dir, q = '') => pathToFileURL(path.join(dir, 'index.html')).href + q;

const KNOWN_DEFECTS = new Set([]);

const results = [];
function check(id, ok, detail, { enforce = true } = {}) {
  const known = !ok && KNOWN_DEFECTS.has(id), soft = !ok && !enforce;
  results.push({ id, ok, fatal: !ok && !known && !soft });
  console.log(`${ok ? 'PASS ' : known ? 'KNOWN' : soft ? 'INFO ' : 'FAIL '} ${id.padEnd(26)} ${detail}`);
}

const skipped = [];
function skip(ids, why) { for (const id of ids) { skipped.push(id); console.log(`SKIP  ${id.padEnd(26)} ${why}`); } }

const browser = await launch(chromium, A);
const VIEWPORT = { width: 1320, height: 760 };
const errs = [], warns = [], reqs = []; let tag = '';
async function newPage(opts = {}) {
  const ctx = await browser.newContext({ viewport: VIEWPORT, ...opts });
  const p = await ctx.newPage();
  p.on('console', m => { if (m.type() === 'error') errs.push(`[${tag}] ${m.text().slice(0, 200)}`); else if (m.type() === 'warning') warns.push(`[${tag}] ${m.text().slice(0, 200)}`); });
  p.on('pageerror', e => errs.push(`[${tag}] PAGEERROR ${String(e.message).slice(0, 200)}`));
  p.on('request', r => { if (!r.url().startsWith('file:')) reqs.push(r.url().slice(0, 140)); });
  return p;
}
const painted = p => p.evaluate(() => [...document.querySelectorAll('#views canvas')].map(c => { if (!c.width || !c.height) return -1;
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; const r0 = d[0], g0 = d[1], b0 = d[2], a0 = d[3];
  for (let i = 0; i < d.length; i += 4 * 31) if (d[i] !== r0 || d[i + 1] !== g0 || d[i + 2] !== b0 || d[i + 3] !== a0) n++; return n; }));
const blank = a => !a.length || a.some(n => n < 20);
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const tabOf = async (p, m) => { const byId = p.locator(`#modelTabs [data-id="${m.id}"]`); return (await byId.count()) ? byId.first() : p.locator('#modelTabs button').filter({ hasText: new RegExp('^' + reEsc(m.name) + '$') }).first(); };
const lensOf = async (p, key, label) => { const byId = p.locator(`#lensSwitch [data-id="${key}"]`); return (await byId.count()) ? byId.first() : p.locator('#lensSwitch button').filter({ hasText: new RegExp('^' + reEsc(label) + '$') }).first(); };

const tmpDirs = [];
function withFixture(name) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-fix-')); tmpDirs.push(dir); fs.cpSync(T, dir, { recursive: true });
  fs.copyFileSync(path.join(HERE, 'fixtures', name), path.join(dir, name));
  let html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8'); const tags = [...html.matchAll(/<script\s+src="[^"]+"><\/script>/g)], last = tags[tags.length - 1], at = last.index + last[0].length;
  fs.writeFileSync(path.join(dir, 'index.html'), html.slice(0, at) + `\n<script src="${name}"></script>` + html.slice(at)); return dir; }
const state = pg => pg.evaluate(() => ({ model: (document.querySelector('#modelTabs [aria-pressed="true"]') || {}).dataset?.id || null, lens: (document.querySelector('#lensSwitch [aria-pressed="true"]') || {}).dataset?.id || null,
  read: document.getElementById('tread').textContent, seed: document.getElementById('seedInput').value, hash: location.hash, search: location.search, live: document.getElementById('live')?.textContent || '' }));

const p = await newPage();
tag = 'load'; await p.goto(pageUrl(T)); await p.waitForTimeout(400);
const order = await p.evaluate(() => (window.SIM ? SIM.MODEL_ORDER : []).map(id => ({ id, name: SIM.MODELS[id].name,
  lenses: Object.entries(SIM.MODELS[id].lenses || {}).map(([k, L]) => [k, L.label || k]),
  nums: (SIM.MODELS[id].params || []).filter(s => !s.type).map(s => ({ name: s.name, min: s.min, max: s.max, def: s.default })) })));

if (A.flag('--quick')) {
  const pt = order.length ? await painted(p) : [];
  check('page-loads', order.length > 0 && !blank(pt) && errs.length === 0, `${order.length} models, canvases ${JSON.stringify(pt)}, errors ${JSON.stringify(errs.slice(0, 2))}`);
  await browser.close(); process.exit(results.some(r => r.fatal) ? 1 : 0);
}

let screens = 0; const blanks = [];
for (const m of order) {
  tag = 'click:' + m.id; await (await tabOf(p, m)).click(); await p.waitForTimeout(120);
  for (const [k, label] of (m.lenses.length ? m.lenses : [['', '']])) {
    tag = `click:${m.id}:${k}`; if (k) await (await lensOf(p, k, label)).click();
    await p.waitForTimeout(180); const mid = await painted(p);
    if (await p.locator('#transport').isVisible()) { await p.locator('#toEndBtn').click(); await p.waitForTimeout(80); }
    const end = await painted(p); screens++;
    if (blank(end)) blanks.push(`${m.id}:${k} mid=${JSON.stringify(mid)} end=${JSON.stringify(end)}`);
  }
}
check('click-navigation', blanks.length === 0, `${screens} screens by click; blank or sparse canvases: ${blanks.length}${blanks.length ? ' ' + blanks.slice(0, 3).join(' | ') : ''}`);

const axe = {}; let axeScreens = 0, deep = 0; const deepBlank = [], tabOut = [];
for (const m of order) for (const [k] of (m.lenses.length ? m.lenses : [['']])) {
  tag = `deep:${m.id}:${k}`; await p.goto(pageUrl(T, `?model=${m.id}${k ? '&lens=' + k : ''}&still=1&text=1.8`)); await p.waitForTimeout(140); deep++;
  const pt = await painted(p); if (blank(pt)) deepBlank.push(`${m.id}:${k} ${JSON.stringify(pt)}`);
  const vis = await p.evaluate(() => { const nav = document.getElementById('modelTabs'), a = nav && nav.querySelector('[aria-pressed="true"],[aria-selected="true"],[aria-current]'); if (!a) return false; const r = a.getBoundingClientRect(), n = nav.getBoundingClientRect(); return r.left >= n.left - 1 && r.right <= n.right + 1 && r.top >= n.top - 1 && r.bottom <= n.bottom + 1; });
  if (!vis && !tabOut.includes(m.id)) tabOut.push(m.id);
  if (axeSrc) { await p.evaluate(axeSrc); axeScreens++;
    const v = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] })).violations.map(v => [v.id, v.impact, v.nodes.length, v.nodes[0].html.slice(0, 100)]));
    for (const [id, impact, n, ex] of v) { const a = axe[id] || (axe[id] = { impact, screens: 0, nodes: 0, ex }); a.screens++; a.nodes += n; } }
}
check('deep-link-screens', deepBlank.length === 0, `${deep} screens by ?model=&lens=&still=1&text=1.8; blank or sparse: ${deepBlank.length}${deepBlank.length ? ' ' + deepBlank.slice(0, 3).join(' | ') : ''}`);
check('active-tab-in-strip', tabOut.length === 0, `${order.length - tabOut.length} of ${order.length} models show their own tab inside the tab strip${tabOut.length ? ' (outside: ' + tabOut.join(',') + ')' : ''}`);
if (axeSrc) {
  const sev = Object.entries(axe).filter(([, a]) => a.impact === 'critical' || a.impact === 'serious');
  const struct = ['landmark-one-main', 'page-has-heading-one'].filter(id => axe[id]);
  const line = Object.entries(axe).map(([id, a]) => `${id} (${a.impact}) ${a.screens} screens / ${a.nodes} nodes`).join('; ') || 'no violations';
  check('axe', sev.length === 0 && struct.length === 0, `${axeScreens} screens, rules wcag2a wcag2aa wcag21aa best-practice: ${line}`, { enforce: A.flag('--a11y') });
} else check('axe', false, 'axe-core not installed next to playwright — pass skipped', { enforce: A.flag('--a11y') });

if (A.flag('--sliders')) { let n = 0; const bad = [];
  for (const m of order) { tag = 'slider:' + m.id; await p.goto(pageUrl(T, `?model=${m.id}&still=1`)); await p.waitForTimeout(140);
    for (const s of m.nums) for (const v of [s.min, s.max, s.def]) { tag = `slider:${m.id}:${s.name}=${v}`;
      await p.evaluate(([name, v]) => { const el = document.getElementById('f_' + name); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }, [s.name, v]);
      await p.waitForTimeout(270); n++; const pt = await painted(p); if (blank(pt)) bad.push(`${m.id}.${s.name}=${v} ${JSON.stringify(pt)}`); } }
  check('slider-extremes', bad.length === 0, `${n} control states through the UI; blank or sparse: ${bad.length}${bad.length ? ' ' + bad.slice(0, 3).join(' | ') : ''}`); }

const zeroables = order.flatMap(m => m.nums.filter(s => s.min <= 0 && s.max >= 0 && s.def !== 0).map(s => ({ m, s })));
const zeroable = zeroables.find(z => z.m.id === 'ddm' && z.s.name === 'A') || zeroables[0];
if (!zeroable) skip(['zero-on-blur'], 'needs a numeric parameter whose range includes 0 and whose default is not 0');
if (zeroable) { tag = 'zero'; await p.goto(pageUrl(T, `?model=${zeroable.m.id}&still=1`)); await p.waitForTimeout(160);
  const f = p.locator('#f_' + zeroable.s.name); await f.fill('0'); await f.blur(); await p.waitForTimeout(320);
  const v = await f.inputValue(); await f.fill(''); await f.blur(); await p.waitForTimeout(120); const v2 = await f.inputValue();
  check('zero-on-blur', parseFloat(v) === 0 && parseFloat(v2) === 0, `${zeroable.m.id}.${zeroable.s.name}: typed 0, left the field, value is now ${v} (default ${zeroable.s.def}); emptied the field and left it: ${v2} (keeps the current value)`); }
const keep = order.find(m => m.nums.length), other = order.find(m => keep && m.id !== keep.id);
if (!(keep && other)) skip(['params-remembered'], 'needs two models, one with a numeric parameter');
if (!keep) skip(['rapid-input-and-tabs'], 'needs a model with a numeric parameter');
if (keep && other) { tag = 'remember'; const s = keep.nums[0], want = s.max; await p.goto(pageUrl(T, `?model=${keep.id}&still=1`)); await p.waitForTimeout(160);
  const f = p.locator('#f_' + s.name); await f.fill(String(want)); await p.waitForTimeout(320);
  await (await tabOf(p, other)).click(); await p.waitForTimeout(160); await (await tabOf(p, keep)).click(); await p.waitForTimeout(200);
  const v = await p.locator('#f_' + s.name).inputValue(); check('params-remembered', parseFloat(v) === want, `${keep.id}.${s.name} set to ${want}, left the tab and returned: ${v}`); }
if (keep) { tag = 'rapid'; const before = errs.length; await p.goto(pageUrl(T, `?model=${keep.id}`)); await p.waitForTimeout(200);
  await p.evaluate(async ([name, lo, hi]) => { const el = document.getElementById('f_' + name); for (let i = 0; i < 40; i++) { el.value = lo + (hi - lo) * ((i % 20) / 19); el.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 12)); } }, [keep.nums[0].name, keep.nums[0].min, keep.nums[0].max]);
  for (const m of order.slice(0, 8)) { await (await tabOf(p, m)).click(); await p.waitForTimeout(40); }
  await p.waitForTimeout(450); check('rapid-input-and-tabs', errs.length === before, `40 slider events in 0.5 s then ${Math.min(8, order.length)} tab switches: ${errs.length - before} errors`); }
{
  tag = 'reduced-motion'; const p2 = await newPage({ reducedMotion: 'reduce' });
  let playing = []; for (const m of order.slice(0, 6)) { await p2.goto(pageUrl(T, `?model=${m.id}`)); await p2.waitForTimeout(220);
    if (await p2.evaluate(() => { const i = document.getElementById('playIcon'); return !!i && i.innerHTML.includes('rect'); })) playing.push(m.id); }
  check('reduced-motion', playing.length === 0, `prefers-reduced-motion: ${playing.length ? 'still auto-playing: ' + playing.join(',') : 'nothing auto-plays (first ' + Math.min(6, order.length) + ' models)'}`); await p2.context().close(); }
{
  tag = 'heavy'; const dir = withFixture('heavy.js');
  const q = await newPage(); const st = () => q.evaluate(() => ({ done: window.__heavy && window.__heavy.done, loading: window.__heavy && window.__heavy.loading, overlay: document.getElementById('loading').classList.contains('on') }));
  await q.goto(pageUrl(dir, '?model=heavy')); await q.waitForTimeout(250); const before = await st();
  const lensB = q.locator('#lensSwitch button').filter({ hasText: /^B$/ }); await lensB.focus(); await q.keyboard.press('Enter');
  const t0 = Date.now(); let now = await st(); while (now.loading && Date.now() - t0 < 20000) { await q.waitForTimeout(250); now = await st(); }
  await q.waitForTimeout(150); const pt = await painted(q); now = await st();
  check('lens-switch-mid-compute', before.loading === true && now.loading === false && now.overlay === false && !blank(pt),
    `runChunks fixture: ${before.done}/240 when lens B was chosen by keyboard; ${Math.round((Date.now() - t0) / 100) / 10} s later done=${now.done}/240 loading=${now.loading} overlay=${now.overlay}`);
  await q.goto(pageUrl(dir, '?model=heavy')); await q.waitForTimeout(250);
  await q.evaluate(() => { window.__first = window.__heavy; const el = document.getElementById('f_n'); el.value = 1; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await q.waitForTimeout(400); const frozenAt = await q.evaluate(() => window.__first.done); await q.waitForTimeout(600);
  const sup = await q.evaluate(() => ({ first: window.__first.done, firstLoading: window.__first.loading, same: window.__first === window.__heavy }));
  check('slider-supersedes-compute', !sup.same && sup.first === frozenAt && sup.first < 240, `runChunks fixture: moving a slider mid-compute starts a new run; the old one stopped at ${sup.first}/240 and stayed there`);
  await q.context().close(); }
{
  tag = 'heavy-throw'; const dir = withFixture('heavy.js'); const q = await browser.newContext({ viewport: VIEWPORT }).then(c => c.newPage()); const perr = []; q.on('pageerror', e => perr.push(String(e.message)));
  await q.goto(pageUrl(dir, '?model=heavy&p.fail=1')); const t0 = Date.now(); let o;
  do { await q.waitForTimeout(250); o = await q.evaluate(() => ({ overlay: document.getElementById('loading').classList.contains('on'), msg: (document.querySelector('#views [role="alert"]') || {}).textContent || '', busy: document.getElementById('views').getAttribute('aria-busy') })); } while (o.overlay && Date.now() - t0 < 20000);
  check('chunk-error-shown', !o.overlay && /chunk boom from the fixture/.test(o.msg) && o.busy !== 'true' && perr.length === 0, `runChunks fixture throwing at item 100 of 240: overlay ${o.overlay ? 'still on' : 'cleared'}, view area says "${o.msg.slice(52, 100)}", ${perr.length} page errors`);
  await q.context().close(); }

const byId = Object.fromEntries(order.map(m => [m.id, m]));
const lensed = order.filter(m => m.lenses.length > 1), lastLensed = lensed[lensed.length - 1];
if (!lastLensed) skip(['hash-link', 'hash-change', 'hash-written', 'bad-link-falls-back'], 'needs a model with two or more lenses');
if (lastLensed) { tag = 'hash'; const m = lastLensed, [k] = m.lenses[m.lenses.length - 1];
  await p.goto(pageUrl(T, `?still=1#${m.id}-${k}`)); await p.waitForTimeout(220); const a = await state(p), pt = await painted(p);
  check('hash-link', a.model === m.id && a.lens === k && !blank(pt), `#${m.id}-${k} opens model ${a.model}, lens ${a.lens}`);
  const first = order[0]; await p.evaluate(h => { location.hash = h; }, '#' + first.id); await p.waitForTimeout(260); const b = await state(p);
  const other = lensed.find(x => x.id !== first.id) || m, [k2] = other.lenses[1]; await p.evaluate(h => { location.hash = h; }, `#${other.id}-${k2}`); await p.waitForTimeout(260); const c = await state(p);
  check('hash-change', b.model === first.id && c.model === other.id && c.lens === k2, `changing the hash to #${first.id} then #${other.id}-${k2} follows: ${b.model}, then ${c.model}/${c.lens}`);
  await (await tabOf(p, m)).click(); await p.waitForTimeout(200); const [k3] = m.lenses[1]; await (await lensOf(p, k3, m.lenses[1][1])).click(); await p.waitForTimeout(200); const d = await state(p);
  check('hash-written', d.hash === `#${m.id}-${k3}` && d.search === '', `clicking tab ${m.id} and lens ${k3} rewrites the address to ${d.hash}${d.search ? ' (query kept: ' + d.search + ')' : ''}`);
  await p.goto('about:blank'); await p.goto(pageUrl(T, '#no-such-model')); await p.waitForTimeout(200); const e = await state(p);
  await p.goto('about:blank'); await p.goto(pageUrl(T, '?model=constructor')); await p.waitForTimeout(200); const f = await state(p);
  check('bad-link-falls-back', e.model === order[0].id && f.model === order[0].id, `an unknown #name or ?model= opens the first model (${e.model}, ${f.model})`); }
if (!(byId.lif && byId.lif.lenses.some(([k]) => k === 'raster'))) skip(['query-link'], "needs the shipped 'lif' example (lens 'raster')");
if (!byId.ddm) skip(['query-params', 'query-params-remembered', 'copy-link-round-trip'], "needs the shipped 'ddm' example (parameter z)");
if (byId.lif && byId.lif.lenses.some(([k]) => k === 'raster')) { tag = 'query-legacy'; await p.goto(pageUrl(T, '?model=lif&lens=raster&head=30')); await p.waitForTimeout(260); const a = await state(p), pt = await painted(p);
  check('query-link', a.model === 'lif' && a.lens === 'raster' && /^30\b/.test(a.read.trim()) && !blank(pt), `?model=lif&lens=raster&head=30 opens ${a.model}/${a.lens} frozen at "${a.read.trim()}"`); }
if (byId.ddm) { tag = 'query-params'; await p.goto(pageUrl(T, '?model=ddm&p.z=2&seed=abc&still=1')); await p.waitForTimeout(260);
  const a = await state(p), z = await p.locator('#f_z').inputValue(), simZ = await p.evaluate(() => document.querySelector('#f_z').closest('.field').querySelector('input[type=range]').value);
  check('query-params', a.model === 'ddm' && parseFloat(z) === 2 && parseFloat(simZ) === 2 && a.seed === 'abc', `?model=ddm&p.z=2&seed=abc: z field ${z}, slider ${simZ}, seed "${a.seed}"`);
  const away = order.find(m => m.id !== 'ddm'); await (await tabOf(p, away)).click(); await p.waitForTimeout(160); await (await tabOf(p, byId.ddm)).click(); await p.waitForTimeout(220);
  const z2 = await p.locator('#f_z').inputValue(); check('query-params-remembered', parseFloat(z2) === 2, `z=2 from the link, after leaving for ${away.id} and returning: ${z2}`);
  await p.locator('#linkBtn').click(); await p.waitForTimeout(150); const link = await p.locator('#linkOut').inputValue();
  const q2 = await newPage(); await q2.goto(link); await q2.waitForTimeout(260); const b = await state(q2), zb = await q2.locator('#f_z').inputValue(); await q2.context().close();
  check('copy-link-round-trip', /[?&]p\.z=2\b/.test(link) && /seed=abc/.test(link) && /#ddm/.test(link) && b.model === 'ddm' && parseFloat(zb) === 2 && b.seed === 'abc', `"Copy link" gives ${link.replace(/^.*index\.html/, 'index.html')}; opening it restores z=${zb}, seed "${b.seed}"`);
  await p.locator('#seedInput').fill('changed'); await p.waitForTimeout(60); const stale = await p.locator('#linkOut').isVisible();
  check('copied-link-hidden-when-stale', !stale, `after Copy link, editing the seed ${stale ? 'leaves the old link visible' : 'hides the copied link'}`); }
{ tag = 'a11y-live'; const m = order.find(x => x.lenses.length === 0) || order[0]; await p.goto(pageUrl(T, `?model=${m.id}`)); await p.waitForTimeout(250);
  const seqVisible = await p.locator('#transport').isVisible();
  if (seqVisible) { await p.locator('#toStartBtn').click(); await p.waitForTimeout(120); const playing = await p.locator('#playBtn').getAttribute('aria-label');
    await p.locator('#playBtn').click(); await p.waitForTimeout(80); const paused = await p.locator('#playBtn').getAttribute('aria-label'), l1 = (await state(p)).live;
    await p.locator('#toEndBtn').click(); await p.waitForTimeout(80); const l2 = (await state(p)).live;
    check('play-label-and-live-region', playing === 'Pause' && paused === 'Play' && /^Paused\. /.test(l1) && /^End\. /.test(l2), `${m.id}: play button reads "${playing}" while playing and "${paused}" after; live region said "${l1}" then "${l2}"`); }
  const cv = await p.evaluate(() => [...document.querySelectorAll('#views canvas')].map(c => [c.getAttribute('role'), c.getAttribute('aria-label')]));
  check('canvas-names', cv.length > 0 && cv.every(([r, l]) => r === 'img' && l && l.length > 1), `${m.id}: ${cv.length} canvases, each role="img" with a name (${cv.map(c => c[1]).join(' | ').slice(0, 90)})`); }
{
  tag = 'reduced-motion-change'; const seqm = order.find(x => x.lenses.length === 0) || order[0]; await p.goto(pageUrl(T, `?model=${seqm.id}`)); await p.waitForTimeout(200);
  if (await p.locator('#transport').isVisible()) { await p.locator('#spd').evaluate(el => { el.value = el.min; el.dispatchEvent(new Event('input', { bubbles: true })); }); await p.locator('#toStartBtn').click(); await p.waitForTimeout(120);
    const before = await p.locator('#playBtn').getAttribute('aria-label'); await p.emulateMedia({ reducedMotion: 'reduce' }); await p.waitForTimeout(200); const after = await p.locator('#playBtn').getAttribute('aria-label'); await p.emulateMedia({ reducedMotion: 'no-preference' });
    check('reduced-motion-change', before === 'Pause' && after === 'Play', `${seqm.id}: playing ("${before}"), then the system setting switches to reduced motion: "${after}"`); } }
{
  tag = 'broken'; const dir = withFixture('broken.js'); const q = await browser.newContext({ viewport: VIEWPORT }).then(c => c.newPage()); const perr = []; q.on('pageerror', e => perr.push(String(e.message)));
  await q.goto(pageUrl(dir, '?model=broken')); await q.waitForTimeout(250); const ok0 = !blank(await painted(q));
  await q.locator('#f_boom').click(); await q.waitForTimeout(400); const msg = await q.evaluate(() => (document.querySelector('#views [role="alert"]') || {}).textContent || ''), n1 = await q.locator('#views canvas').count();
  await q.locator('#f_boom').click(); await q.waitForTimeout(400); const ok2 = !blank(await painted(q));
  await q.locator('#f_mode button').nth(1).click(); await q.waitForTimeout(400); const msg2 = await q.evaluate(() => (document.querySelector('#views [role="alert"]') || {}).textContent || '');
  check('simulate-error-shown', ok0 && /boom from the fixture/.test(msg) && n1 === 0 && ok2 && /returned no data/.test(msg2) && perr.length === 0, `broken fixture: simulate() throws -> "${msg.slice(52, 96)}" shown in the view area, views return when it runs again; no data -> "${msg2.slice(52, 87)}"; ${perr.length} page errors`);
  await q.goto('about:blank'); await q.goto(pageUrl(dir, '?model=brokenseq&head=40')); await q.waitForTimeout(300); const h0 = +(await q.locator('#scrub').inputValue());
  await q.locator('#f_boom').click(); await q.waitForTimeout(400); const shown = await q.evaluate(() => !!document.querySelector('#views [role="alert"]'));
  await q.locator('#f_boom').click(); await q.waitForTimeout(400); const h1 = +(await q.locator('#scrub').inputValue());
  check('playhead-after-error', h0 === 40 && shown && h1 === 40, `a playhead at ${h0} of 100 is at ${h1} after simulate() threw and then ran again`);
  await q.context().close(); }

{ tag = 'phone'; const ph = await newPage({ viewport: { width: 400, height: 800 } }); const over = [], low = [];
  for (const m of order) { await ph.goto(pageUrl(T, `?model=${m.id}&still=1`)); await ph.waitForTimeout(160);
    const o = await ph.evaluate(() => { const c = document.querySelector('#views canvas'); return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, top: c ? Math.round(c.getBoundingClientRect().top + window.scrollY) : -1 }; });
    if (o.sw > o.cw) over.push(`${m.id} ${o.sw}px`); if (!(o.top >= 0 && o.top < 800)) low.push(`${m.id} ${o.top}px`); }
  check('phone-400px', over.length === 0 && low.length === 0, `400x800: ${over.length} of ${order.length} models overflow horizontally${over.length ? ' (' + over.slice(0, 4).join(', ') + (over.length > 4 ? ', ...' : '') + ')' : ''}; first plot below the first screen on ${low.length}${low.length ? ' (' + low.slice(0, 3).join(', ') + ', ...)' : ''}`, { enforce: A.flag('--phone') });
  await ph.context().close(); }

{ tag = 'pin'; const pp = await newPage(); const bad = []; let n = 0;
  const nViews = (id, k) => pp.evaluate(([id, k]) => { const m = SIM.MODELS[id]; return ((k ? m.lenses[k] : m).views || []).length; }, [id, k]);
  const sig = sel => pp.evaluate(s => [...document.querySelectorAll(s)].map(c => { if (!c.width || !c.height) return 'empty';
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 4 * 7) h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) | 0; return c.width + 'x' + c.height + ':' + h; }), sel);
  for (const m of order) { tag = 'pin:' + m.id; await pp.goto(pageUrl(T, `?model=${m.id}&still=1`)); await pp.waitForTimeout(160);
    await pp.locator('#pinBtn').click(); await pp.waitForTimeout(80);
    for (const [k, label] of (m.lenses.length ? m.lenses : [['', '']])) {
      if (k && (await state(pp)).lens !== k) { await (await lensOf(pp, k, label)).click(); await pp.waitForTimeout(160); }
      if (await pp.locator('#transport').isVisible()) { await pp.locator('#toEndBtn').click(); await pp.waitForTimeout(60); }
      const nv = await nViews(m.id, k), cnt = await pp.locator('#views canvas').count(), ref = await pp.locator('#views .pane.ref canvas').count(), pt = await painted(pp); n++;
      if (cnt !== 2 * nv || ref !== nv || blank(pt)) bad.push(`${m.id}:${k} views ${nv}, canvases ${cnt}, references ${ref} ${JSON.stringify(pt)}`); }
    await pp.locator('#pinBtn').click(); await pp.waitForTimeout(80);
    const nv = await nViews(m.id, (await state(pp)).lens || ''), after = await pp.locator('#views canvas').count();
    if (after !== nv || await pp.locator('#pinLine').isVisible()) bad.push(`${m.id}: unpin leaves ${after} canvases for ${nv} views`); }
  check('pin-every-screen', bad.length === 0 && n === screens, `${n} screens pinned: canvases double (one reference per view), all painted; unpin restores the count; ${bad.length} wrong${bad.length ? ' — ' + bad.slice(0, 3).join(' | ') : ''}`);
  tag = 'pin-compare'; const m0 = order.find(m => m.id === 'ddm') || order[0], np = m0.nums[0];
  await pp.goto(pageUrl(T, `?model=${m0.id}&still=1`)); await pp.waitForTimeout(160); await pp.locator('#pinBtn').click(); await pp.waitForTimeout(100);
  let r0 = await sig('#views .pane.ref canvas'), settled = false;
  for (let k = 0; k < 6 && !settled; k++) { await pp.evaluate(() => dispatchEvent(new Event('resize'))); await pp.waitForTimeout(220); const again = await sig('#views .pane.ref canvas'); settled = JSON.stringify(again) === JSON.stringify(r0); r0 = again; }
  const l0 = await sig('#views .pane:not(.ref) canvas'), same = await pp.locator('#pinLine').textContent();
  let changed = 'no numeric parameter';
  if (np) { const v = np.def === np.max ? np.min : np.max; await pp.locator('#f_' + np.name).fill(String(v)); await pp.locator('#f_' + np.name).blur(); await pp.waitForTimeout(450);
    if (await pp.locator('#transport').isVisible()) { await pp.locator('#toEndBtn').click(); await pp.waitForTimeout(60); } changed = String(v); }
  const r1 = await sig('#views .pane.ref canvas'), l1 = await sig('#views .pane:not(.ref) canvas'), line = await pp.locator('#pinLine').textContent();
  await pp.setViewportSize({ width: 1000, height: 700 }); await pp.waitForTimeout(300); const r2 = await sig('#views .pane.ref canvas');
  await pp.locator('#fontScale').evaluate(el => { el.value = '1.6'; el.dispatchEvent(new Event('input', { bubbles: true })); }); await pp.waitForTimeout(150); const r3 = await sig('#views .pane.ref canvas');
  const keeps = JSON.stringify(r0) === JSON.stringify(r1), live = JSON.stringify(l0) !== JSON.stringify(l1), named = !np || line.includes(np.name) || line.includes('→ ' + changed);
  const resized = r2.every((s, i) => s.split(':')[0] !== r1[i].split(':')[0]), retext = r3.every((s, i) => s !== r2[i]);
  check('pin-compare', settled && keeps && live && named && resized && retext && /same parameters/.test(same),
    `${m0.id}: before a change "${same}"; ${np ? np.name : '-'} -> ${changed}: live ${live ? 'redrawn' : 'UNCHANGED'}, reference ${keeps ? 'kept' : 'CHANGED'}, line "${line}"; resize redraws ${r2.filter((s, i) => s.split(':')[0] !== r1[i].split(':')[0]).length}/${r1.length} references, text size ${r3.filter((s, i) => s !== r2[i]).length}/${r2.length}`);
  tag = 'pin-debounce'; if (np) { await pp.locator('#pinBtn').click(); await pp.waitForTimeout(100);
    await pp.evaluate(([name, v]) => { const el = document.getElementById('f_' + name); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); document.getElementById('pinBtn').click(); }, [np.name, np.def]);
    await pp.waitForTimeout(450); const ln = await pp.locator('#pinLine').textContent();
    check('pin-during-debounce', /→/.test(ln) && ln.includes('→ ' + String(+np.def)), `${m0.id}: ${np.name} typed back to ${np.def} and Pin pressed at once: "${ln}" (the pinned result was made with the earlier value)`); }
  await pp.context().close();
  tag = 'pin-phone'; const ph = await newPage({ viewport: { width: 400, height: 800 } }); const over = [];
  for (const m of order) { await ph.goto(pageUrl(T, `?model=${m.id}&still=1`)); await ph.waitForTimeout(140); await ph.locator('#pinBtn').click(); await ph.waitForTimeout(100);
    const o = await ph.evaluate(() => { const r = [...document.querySelectorAll('#views .plot.pinned')].map(d => { const [a, b] = d.querySelectorAll('canvas'); return b && b.getBoundingClientRect().top >= a.getBoundingClientRect().bottom - 1; });
      return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, stacked: r.length > 0 && r.every(Boolean) }; });
    if (o.sw > o.cw || !o.stacked) over.push(`${m.id} ${o.sw}px${o.stacked ? '' : ' not stacked'}`); }
  check('pin-phone-400px', over.length === 0, `400x800 pinned: ${order.length - over.length} of ${order.length} models stack the reference under the live view without horizontal overflow${over.length ? ' — ' + over.slice(0, 4).join(', ') : ''}`, { enforce: A.flag('--phone') });
  await ph.context().close(); }

{ tag = 'slow'; const dir = withFixture('slow.js'), q = await newPage(), SIM_MS = 120;
  await q.goto(pageUrl(dir, `?model=slow&p.ms=${SIM_MS}`)); await q.waitForTimeout(400);
  const a = await q.evaluate(async () => { const st = () => [...document.querySelectorAll('#views .plot .pane.ref')].map(e => e.classList.contains('stale') ? 'wait' : (e.querySelector('canvas').__frames || []).length ? 'drawn' : 'empty');
    const marked = () => [...document.querySelectorAll('#views .plot .pane.ref .reftag')].filter(t => /not updated yet/.test(t.textContent)).length;
    const runs0 = window.__slowRuns, t0 = performance.now(); document.querySelector('#w_k .fbtn.sweep').click(); const block = performance.now() - t0, first = st(), markedFirst = marked();
    let last = performance.now(), gap = 0; const iv = setInterval(() => { const n = performance.now(); gap = Math.max(gap, n - last); last = n; }, 5);
    while (st().includes('wait') && performance.now() - t0 < 8000) await new Promise(r => setTimeout(r, 10));
    clearInterval(iv); return { block: Math.round(block), first, markedFirst, markedDone: marked(), done: st(), runs: window.__slowRuns - runs0, gap: Math.round(gap), said: document.getElementById('live').textContent }; });
  check('sweep-heavy-model', a.first.length === 4 && a.first.every(x => x === 'wait') && a.markedFirst === 4 && a.markedDone === 0 && a.done.every(x => x === 'drawn') && a.runs === 4 && a.block < SIM_MS / 2 && a.gap < 2.5 * SIM_MS && /Sweep ready/.test(a.said),
    `a model whose simulate() takes ${SIM_MS} ms: turning sweep on holds the page for ${a.block} ms (no run in that task), the 4 panes wait (${a.first.join(',')}), each tagged "not updated yet" (${a.markedFirst}, then ${a.markedDone}), and are filled one per task, longest pause ${a.gap} ms, ${a.runs} runs and none at the swept control's own value`);
  const b = await q.evaluate(async () => { const st = () => [...document.querySelectorAll('#views .plot .pane.ref')].map(e => e.classList.contains('stale') ? 'wait' : 'drawn'), move = v => { const j = document.getElementById('f_j'); j.value = v; j.dispatchEvent(new Event('input', { bubbles: true })); };
    const runs0 = window.__slowRuns, t0 = performance.now(); move(0.5);
    while (!st().includes('wait') && performance.now() - t0 < 4000) await new Promise(r => setTimeout(r, 5));
    const waiting = st().filter(x => x === 'wait').length, atMove = window.__slowRuns; move(0.7); await new Promise(r => setTimeout(r, 150)); const idle = window.__slowRuns;
    while ((st().includes('wait') || window.__slowRuns === idle) && performance.now() - t0 < 8000) await new Promise(r => setTimeout(r, 10));
    return { waiting, during: idle - atMove, runs: window.__slowRuns - atMove, done: st() }; });
  check('sweep-superseded', b.waiting > 0 && b.during === 0 && b.runs === 4 && b.done.every(x => x === 'drawn'),
    `a second slider move while ${b.waiting} sweep panes wait: ${b.during} runs start before the new values are simulated, then ${b.runs} runs fill the panes (${b.done.join(',')})`);
  const HALF_MS = 30; await q.goto(pageUrl(dir, `?model=slow&p.ms=${HALF_MS}`)); await q.waitForTimeout(300);
  const c = await q.evaluate(() => { const runs0 = window.__slowRuns; document.querySelector('#w_k .fbtn.sweep').click(); return window.__slowRuns - runs0; });
  check('sweep-budget', c === 1, `a model whose simulate() takes ${HALF_MS} ms: the task that turns sweep on makes ${c} run (the first pane), because a second would pass 50 ms`);
  const pressed = async query => { await q.goto(pageUrl(dir, query)); await q.waitForTimeout(250); return q.evaluate(() => [...document.querySelectorAll('#f_count button')].findIndex(x => x.getAttribute('aria-pressed') === 'true')); };
  const byIndex = await pressed('?model=slow&p.count=2'), byLabel = await pressed('?model=slow&p.count=8'), second = await pressed('?model=slow&p.count=1');
  await q.locator('#linkBtn').click(); await q.waitForTimeout(120); const back = await pressed((await q.locator('#linkOut').inputValue()).replace(/^[^?]*/, '').replace(/#.*$/, ''));
  check('enum-digit-labels', byIndex === 2 && byLabel === 2 && second === 1 && back === 1, `an enum whose labels are 2, 4, 8: p.count=2 is option index ${byIndex} (what Copy link writes), p.count=8 is the label at index ${byLabel}, and the copied link for index 1 opens index ${back}`);
  await q.context().close(); }

{ tag = 'counted'; const dir = withFixture('counted.js'), q = await browser.newContext({ viewport: VIEWPORT, acceptDownloads: true }).then(c => c.newPage()), perr = []; q.on('pageerror', e => perr.push(String(e.message)));
  const wait = ms => q.waitForTimeout(ms), open = async query => { await q.goto('about:blank'); await q.goto(pageUrl(dir, query)); await wait(400); };
  const typed = async text => { await q.locator('#sweepVals').fill(text); await q.locator('#sweepVals').press('Enter'); await wait(500); };
  const bar = () => q.evaluate(() => ({ shown: !document.getElementById('sweepBar').hidden, vals: document.getElementById('sweepVals').value, hint: document.getElementById('sweepHint').textContent, said: document.getElementById('live').textContent,
    panes: document.querySelectorAll('#views .pane.ref').length, drawn: [...document.querySelectorAll('#views .pane.ref canvas')].filter(c => (c.__frames || []).length).length, alert: !!document.querySelector('#views [role="alert"]'), strip: !document.getElementById('metrics').hidden }));
  const TWELVE = '0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6';
  await open('?model=counted&still=1'); await q.locator('#w_x .fbtn.sweep').click(); await wait(300); await typed(TWELVE);
  const one = await q.evaluate(async () => { const from = window.__runX.length, n = document.getElementById('f_n'); n.value = 5; n.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 1200)); return window.__runX.slice(from); });
  check('sweep-no-live-run', one.length === 12 && new Set(one).size === 12, `one slider move with a sweep of 12 values makes ${one.length} runs, one per value (${[...one].sort((a, b) => a - b).join(' ')})`);
  await typed('0:0.1:2'); const many = await bar(); await typed('0:0.5:100'); const past = await bar(); await typed('0:0.2:2'); const fits = await bar();
  check('sweep-too-many-values', many.vals === TWELVE && /0:0\.1:2 is 21 values inside the range of the control and a sweep takes at most 12\. A step of 0\.2 fits\./.test(many.hint) && many.hint === many.said + ' The sweep keeps the values it had.' && past.vals === '0, 0.5, 1, 1.5, 2' && fits.vals.split(',').length === 11,
    `a typed range of 21 values is refused in the sweep bar ("${many.hint}") and the 12 values stay; the step it names gives ${fits.vals.split(',').length} values; a range that runs past the control (0:0.5:100) keeps the values inside it (${past.vals})`);
  const [dl] = await Promise.all([q.waitForEvent('download'), q.locator('#dataBtn').click()]); const saved = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  check('save-data-in-a-sweep', saved.swept === 'x' && saved.data === null && saved.sweep.length === 11 && saved.sweep.filter(P => P.metrics[0].value != null).length === 8 && saved.panes.length === 4 && saved.panes.filter(P => P.data).length === 3,
    `Save data during a sweep names the swept control (${saved.swept}), holds no result for its own value, ${saved.sweep.length} sweep points and ${saved.panes.length} panes, the one below the fixture's floor marked as failed`);
  await open('?model=counted&p.x=0.2&still=1'); const dead = await bar(); await open('?model=counted&p.x=0.2&sweep=x&sv=1,1.5,2&still=1'); const alive = await bar();
  check('sweep-past-a-failing-value', dead.alert && !alive.alert && alive.panes === 3 && alive.drawn === 3, `the control's own value makes simulate() throw (${dead.alert ? 'the page says so' : 'NO MESSAGE'}); swept over 1, 1.5, 2 the page shows ${alive.drawn} of ${alive.panes} panes${alive.alert ? ' AND THE ERROR' : ''}`);
  await q.locator('#pinBtn').click(); await wait(300); const pinFail = await bar();
  await open('?model=counted&sweep=x&sv=1,1.5,2&still=1'); await q.locator('#pinBtn').click(); await wait(300); const pinned = await bar(), pinText = await q.locator('#pinBtn').innerText();
  check('pin-from-a-sweep', !pinFail.shown && pinFail.alert && !pinned.shown && pinned.panes === 1 && pinned.drawn === 1 && pinText === 'Unpin' && pinned.strip, `Pin during a sweep turns the sweep off and pins the result at the control's own value (${pinned.panes} reference pane, button "${pinText}"); where that value cannot be simulated the page shows the error instead`);
  await open('?model=counted&p.mode=1&still=1'); await q.locator('#w_extra .fbtn.sweep').click(); await wait(300); await q.locator('#f_mode button').first().click(); await wait(500);
  const gone = await bar(), fieldHidden = await q.evaluate(() => document.getElementById('w_extra').hidden); await q.locator('#sweepOff').click(); await wait(400); const off = await bar();
  check('sweep-off-button', fieldHidden && gone.shown && gone.panes === 4 && /hidden at the current settings/.test(gone.hint) && !off.shown && off.panes === 0 && off.strip && /Sweep off/.test(off.said),
    `a swept control that when hides (${fieldHidden ? 'hidden' : 'STILL SHOWN'}) leaves the sweep bar with a note ("${gone.hint.slice(0, 48)}…") and a "sweep off" button, which ends the sweep (${off.panes} panes left)`);
  await open('?model=counted&still=1'); await q.evaluate(() => { window.__theoryN = []; }); await q.locator('#w_n .fbtn.sweep').click(); await wait(500);
  const at = await q.evaluate(() => [...new Set(window.__theoryN)].sort((a, b) => a - b));
  check('theory-at-whole-numbers', at.length === 8 && at.every(Number.isInteger), `the theory of a metric swept over a whole-number control is evaluated at ${at.join(', ')}`);
  await typed('2:0.25:6'); const whole = await bar();
  check('sweep-range-whole-numbers', whole.vals === '2, 3, 4, 5, 6', `a range with a step of 0.25 on a whole-number control gives its whole numbers (${whole.vals}), not a refusal ("${whole.hint.slice(0, 40)}")`);
  { await q.goto('about:blank'); await q.goto(pageUrl(dir, '?model=counted&p.ms=300&sweep=x&sv=1,1.5,2&head=40'), { waitUntil: 'commit' });
    const h = await q.evaluate(async () => { const panes = () => [...document.querySelectorAll('#views .pane.ref')], stale = () => panes().filter(e => e.classList.contains('stale')).length, read = () => document.getElementById('tread').textContent.replace(/\s/g, ''), t0 = performance.now(), tick = () => new Promise(r => setTimeout(r, 5));
      while (!(panes().length === 3 && stale() > 0 && stale() < 3) && performance.now() - t0 < 6000) await tick();
      const waiting = stale(), linked = read(), s = document.getElementById('scrub'); s.value = +s.max; s.dispatchEvent(new Event('input', { bubbles: true })); const moved = read();
      while (stale() > 0 && performance.now() - t0 < 12000) await tick();
      await new Promise(r => setTimeout(r, 200)); return { waiting, linked, moved, after: read() }; });
    check('link-head-yields-to-the-reader', h.waiting > 0 && /^40\//.test(h.linked) && h.moved !== h.linked && h.after === '200/200', `a link with head=40 opens at ${h.linked} with ${h.waiting} pane(s) still computing; the reader moves the playhead to the end (${h.moved}) and it is still at the end when the last pane arrives (${h.after}), not back at 40`); }
  { const heavy = withFixture('heavy.js'); await q.goto('about:blank'); await q.goto(pageUrl(heavy, '?model=heavy&sweep=fail'));
    await q.waitForFunction(() => document.querySelectorAll('#views .pane.ref').length === 2 && !document.querySelector('#views .pane.stale'), null, { timeout: 60000 }).catch(() => {});
    await q.locator('#pinBtn').click(); await wait(200); const text = await q.locator('#pinBtn').innerText(), chunked = await bar();
    check('pin-from-a-sweep-chunked', text === 'Unpin' && !chunked.shown && chunked.panes === 1, `Pin during a sweep of a model that fills in through runChunks pins at once (button "${text}", ${chunked.panes} reference pane) while the live result is still computing`); }
  check('counted-fixture-errors', perr.length === 0, `${perr.length} page errors on the counted fixture${perr.length ? ': ' + perr[0] : ''}`);
  await q.context().close(); }

if (A.flag('--bundle')) { tag = 'bundle';
  if (!fs.existsSync(path.join(T, 'bundle.mjs'))) check('bundle', false, 'bundle.mjs is not in the template');
  else { const { bundle, bundleProblems } = await import(pathToFileURL(path.join(T, 'bundle.mjs')).href), b = bundle(T, { title: 'Smoke Test Bundle' }), problems = bundleProblems(b.html);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-bundle-')); tmpDirs.push(dir);
    const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:";
    fs.writeFileSync(path.join(dir, 'page.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta http-equiv="Content-Security-Policy" content="${CSP}"><style>:root{color-scheme:light;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)}body{margin:0;font:14px system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style></head><body>\n${b.html}</body></html>`);
    const bp = await newPage(), base = pathToFileURL(path.join(dir, 'page.html')).href, csp = []; bp.on('console', m => { if (/Content Security Policy|Refused to/i.test(m.text())) csp.push(m.text().slice(0, 140)); });
    const sub = []; bp.on('request', r => { const u = r.url(); if (!u.startsWith('about:') && u.split('#')[0] !== base) sub.push(u.slice(0, 140)); });
    const before = errs.length, reqBefore = reqs.length; let n = 0; const bad = [], seen = new Set();
    for (const m of order) for (const [k] of (m.lenses.length ? m.lenses : [['']])) { await bp.goto('about:blank'); await bp.goto(base + '#' + m.id + (k ? '-' + k : '')); await bp.waitForTimeout(140); n++;
      const st = await state(bp); if (await bp.locator('#transport').isVisible()) { await bp.locator('#toEndBtn').click(); await bp.waitForTimeout(60); }
      const pt = await painted(bp); if (st.model !== m.id || (k && st.lens !== k) || blank(pt)) bad.push(`${m.id}:${k} -> ${st.model}/${st.lens} ${JSON.stringify(pt)}`); else seen.add(m.id); }
    const title = await bp.title(), extra = [...reqs.slice(reqBefore).filter(u => !u.startsWith('about:')), ...sub];
    check('bundle', problems.length === 0 && bad.length === 0 && seen.size === order.length && errs.length === before && csp.length === 0 && extra.length === 0 && title === 'Smoke Test Bundle',
      `one page of ${(b.bytes / 1024).toFixed(0)} KB (${b.scripts.length} scripts inlined) under CSP "${CSP}": ${seen.size} of ${order.length} models, ${n} screens by #link, ${bad.length} wrong or blank, ${errs.length - before} errors, ${csp.length} CSP refusals, ${extra.length} requests besides the page, title "${title}"${problems.length ? '; ' + problems.join('; ') : ''}${bad.length ? ' — ' + bad.slice(0, 3).join(' | ') : ''}${extra.length ? ' — ' + extra.slice(0, 3).join(' ') : ''}`);
    const last = order[order.length - 1], lk = last.lenses.length ? last.lenses[last.lenses.length - 1][0] : '';
    fs.writeFileSync(path.join(dir, 'host.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>host</title></head><body><iframe title="explorer" src="page.html#${last.id}${lk ? '-' + lk : ''}" style="width:1200px;height:700px;border:0"></iframe></body></html>`);
    tag = 'bundle-framed'; await bp.goto('about:blank'); await bp.goto(pathToFileURL(path.join(dir, 'host.html')).href); await bp.waitForTimeout(400);
    const fr = bp.frames().find(f => /page\.html/.test(f.url())), fst = fr ? await state(fr) : {}, linkShown = fr ? await fr.locator('#linkBtn').isVisible() : null, fpt = fr ? await painted(fr) : [];
    check('bundle-framed', !!fr && fst.model === last.id && (!lk || fst.lens === lk) && linkShown === false && !blank(fpt) && errs.length === before,
      `inside an iframe: opens ${fst.model}${fst.lens ? '/' + fst.lens : ''} from the frame's #link, Copy link ${linkShown === false ? 'hidden' : 'SHOWN'}, canvases ${JSON.stringify(fpt)}, ${errs.length - before} errors`);
    const sb = bundle(T, { title: 'Smoke Test Bundle', standalone: true }), sprob = bundleProblems(sb.html, { standalone: true });
    fs.writeFileSync(path.join(dir, 'standalone.html'), sb.html);
    tag = 'bundle-standalone'; await bp.goto('about:blank'); await bp.goto(pathToFileURL(path.join(dir, 'standalone.html')).href + '#' + order[0].id); await bp.waitForTimeout(300);
    const sst = await state(bp), mode = await bp.evaluate(() => document.compatMode), spt = await painted(bp);
    check('bundle-standalone', sprob.length === 0 && mode === 'CSS1Compat' && sst.model === order[0].id && !blank(spt) && errs.length === before && reqs.slice(reqBefore).filter(u => !u.startsWith('about:')).length === 0,
      `--standalone: a complete document in standards mode (${mode}), opens ${sst.model}, canvases ${JSON.stringify(spt)}, ${errs.length - before} errors${sprob.length ? '; ' + sprob.join('; ') : ''}`);
    await bp.context().close(); } }

{ tag = 'explore'; const q = await newPage();
  await q.goto(pageUrl(T, '?model=ddm&lens=sim&still=1')); await q.waitForTimeout(400);
  const total = +(await q.locator('#scrub').getAttribute('max')), mid = Math.floor(total / 2);
  await q.goto('about:blank'); await q.goto(pageUrl(T, `?model=ddm&lens=sim&head=${mid}`)); await q.waitForTimeout(400);
  const before = await q.locator('#tread').innerText(), atMid = +(await q.locator('#scrub').inputValue()) === mid && mid > 0 && mid < total;
  await q.locator('#f_A').fill('2'); await q.locator('#f_A').press('Enter'); await q.waitForTimeout(600);
  const after = await q.locator('#tread').innerText(), playing = await q.locator('#playBtn').getAttribute('aria-label');
  const mod = await q.locator('#w_A').evaluate(el => el.classList.contains('mod') && !el.querySelector('.fbtn.reset').hidden);
  await q.locator('#w_A .fbtn.reset').click(); await q.waitForTimeout(500);
  const back = await q.locator('#f_A').inputValue(), unmod = await q.locator('#w_A').evaluate(el => !el.classList.contains('mod'));
  check('playhead-kept', atMid && before === after && playing === 'Play' && mod && unmod && +back === 1, `a slider move keeps a playhead in the middle (${before} -> ${after}); the changed field is marked and its reset restores the default (${back})`);
  const kept = await q.evaluate(async () => { const first = () => document.querySelector('#views canvas'), c0 = first(), el = document.getElementById('f_A'); el.value = 1.5; el.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise(r => setTimeout(r, 500)); const same = first() === c0; document.querySelector('#lensSwitch button[aria-pressed="false"]').click(); await new Promise(r => setTimeout(r, 200)); const other = first() !== c0;
    document.querySelector('#lensSwitch [data-id="sim"]').click(); el.value = 1; el.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 500)); return { same, other }; });
  check('cards-kept', kept.same && kept.other, `a slider move redraws on the canvases already there (${kept.same ? 'kept' : 'REBUILT'}); a lens switch builds new ones (${kept.other ? 'new' : 'KEPT'})`);
  await q.locator('#w_A .fbtn.sweep').click(); await q.waitForTimeout(900);
  const sw = await q.evaluate(() => ({ panes: [...document.querySelectorAll('#views .plot')].map(c => [...c.querySelectorAll('.pane.ref')].length), tags: [...document.querySelectorAll('#views .plot')][0] ? [...document.querySelectorAll('#views .plot')[0].querySelectorAll('.reftag')].map(t => t.textContent) : [], ranges: [...document.querySelectorAll('#views .plot')].map(c => [...c.querySelectorAll('.pane.ref canvas')].map(v => JSON.stringify((v.__frames || []).map(f => [f.x, f.y, f.scale])))), own: [...document.querySelectorAll('#views .plot')].map(c => [...c.querySelectorAll('.pane.ref canvas')].map(v => JSON.stringify((v.__frames || []).map(f => f.bars)))) }));
  const sameAxes = sw.ranges.every(r => r.length > 1 && r.every(x => x === r[0] && x !== '[]')), barsDiffer = sw.own.some(r => new Set(r).size > 1);
  await q.locator('#pinBtn').click(); await q.waitForTimeout(300);
  const pinOnly = await q.evaluate(() => [...document.querySelectorAll('#views .plot')].every(c => c.querySelectorAll('.pane.ref').length === 1) && document.querySelector('#w_A .fbtn.sweep').getAttribute('aria-pressed') === 'false');
  check('sweep', sw.panes.length > 0 && sw.panes.every(n => n === 4) && new Set(sw.tags).size === 4 && sameAxes && barsDiffer && pinOnly, `Sweep shows each view at 4 values (${sw.tags.join(' | ')}) on the same axes, and histograms whose own maxima differ are drawn to one scale; Pin replaces the sweep`);
  await q.goto(pageUrl(T, '?model=attractor&lens=dynamics&still=1')); await q.waitForTimeout(400);
  const src = await q.evaluate(() => ({ shown: !document.getElementById('sourceBox').hidden, cite: document.getElementById('sourceCite').textContent, eqs: document.querySelectorAll('#sourceEqs li').length, tags: [...document.querySelectorAll('#paramFields .prov')].map(t => t.textContent), chips: [...document.querySelectorAll('#presets .chip')].map(c => c.textContent) }));
  await q.locator('#presets .chip').nth(1).click(); await q.waitForTimeout(500);
  const preset = await q.evaluate(() => ({ coh: document.getElementById('f_coh').value, on: document.querySelectorAll('#presets .chip')[1].getAttribute('aria-pressed') }));
  check('source-and-presets', src.shown && /Wong/.test(src.cite) && src.eqs >= 3 && src.tags.includes('paper') && src.tags.includes('assumed') && src.chips.length === 3 && +preset.coh === 25 && preset.on === 'true', `a sourced model shows its citation, ${src.eqs} equations and a provenance tag per parameter (${src.tags.join(', ')}); a preset sets its values (coh ${preset.coh})`);
  const cv = q.locator('#views canvas').first(), bb = await cv.boundingBox(); await q.mouse.move(bb.x + bb.width * 0.5, bb.y + bb.height * 0.5); await q.waitForTimeout(120);
  const hud = await q.evaluate(() => { const b = document.querySelector('#views .hud b'); return b ? b.textContent : ''; });
  await q.keyboard.press('Home'); await q.waitForTimeout(80); const home = await q.locator('#tread').innerText();
  await q.keyboard.press('ArrowRight'); await q.waitForTimeout(80); const step = await q.locator('#tread').innerText();
  const [dl] = await Promise.all([q.waitForEvent('download'), q.locator('#dataBtn').click()]);
  const saved = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  check('readout-keys-export', /^x [-\d.]+ · y [-\d.]+$/.test(hud) && /^0 /.test(home) && /^1 /.test(step) && saved.model === 'attractor' && saved.params.coh === 25 && saved.source && Array.isArray(saved.data.t), `hovering a plot reads values ("${hud}"); Home and arrow keys move the playhead (${home} -> ${step}); Save data writes model, params, source and data`);
  await q.goto(pageUrl(T, '#ddm-nosuchlens')); await q.waitForTimeout(300);
  const fb = await q.evaluate(() => document.querySelector('#modelTabs [aria-pressed="true"]').dataset.id);
  check('hash-fallback', fb === 'ddm', `#ddm-nosuchlens opens ${fb}`);
  await q.close(); }
if (!(byId.ddm && byId.lif && byId.attractor)) skip(['metric-strip', 'pin-link-round-trip', 'sweep-values', 'hover-a-chart-point', 'sweep-link-round-trip', 'sweep-a-switch', 'sweep-charts-filled', 'hover-a-histogram-bar', 'predict-then-check', 'when-shows-a-control', 'text-size-scales-readouts'], "needs the shipped 'ddm', 'lif' and 'attractor' examples (metrics, questions, a switch, a slow sweep)");
else { tag = 'teach'; const q = await newPage(), wait = ms => q.waitForTimeout(ms), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const chips = pg => pg.evaluate(() => [...document.querySelectorAll('#metrics .metric')].map(e => e.dataset.key + ': ' + e.textContent));
  const marksAre = (pg, n) => pg.waitForFunction(k => Math.max(0, ...[...document.querySelectorAll('#across canvas')].map(c => ((c.__frames || [])[0]?.marks || []).length)) === k && !document.querySelector('#views .pane.stale'), n, { timeout: 20000 }).then(() => true, () => false);
  const sweepState = pg => pg.evaluate(() => ({ bar: !document.getElementById('sweepBar').hidden, vals: document.getElementById('sweepVals').value, strip: !document.getElementById('metrics').hidden,
    panes: [...document.querySelectorAll('#views .plot')].map(c => c.querySelectorAll('.pane.ref').length), tags: [...(document.querySelector('#views .plot')?.querySelectorAll('.reftag') || [])].map(t => t.textContent),
    charts: [...document.querySelectorAll('#across canvas')].map(c => ((c.__frames || [])[0]?.marks || []).length) }));
  const typeValues = async (pg, text, n) => { await pg.locator('#sweepVals').fill(text); await pg.locator('#sweepVals').press('Enter'); return marksAre(pg, n); };
  const all = (a, n) => a.length > 0 && a.every(x => x === n);

  await q.goto(pageUrl(T, '?model=ddm&lens=sim&still=1')); await wait(500);
  const m0 = await chips(q), shown = await q.evaluate(() => !document.getElementById('metrics').hidden && document.getElementById('across').hidden);
  const [dl] = await Promise.all([q.waitForEvent('download'), q.locator('#dataBtn').click()]); const saved = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  await q.locator('#pinBtn').click(); await q.locator('#f_z').fill('2'); await q.locator('#f_z').press('Enter'); await wait(700);
  const m1 = await chips(q);
  check('metric-strip', shown && m0.length === 3 && /^err: error rate [\d.]+ %theory [\d.]+ %$/.test(m0[0]) && m0.every(t => !t.includes('→')) && m1.length === 3 && m1.every(t => t.includes(' → ')) && Array.isArray(saved.metrics) && saved.metrics.length === 3 && Number.isFinite(saved.metrics[0].value) && Number.isFinite(saved.metrics[0].theory),
    `a model with metrics shows them above the views (${m0[0]}); with a pinned result each reads pinned → now (${m1[0]}); Save data writes ${(saved.metrics || []).length} metrics`);
  await q.locator('#linkBtn').click(); const pinLink = await q.locator('#linkOut').inputValue();
  const r = await newPage(); await r.goto(pinLink); await r.waitForTimeout(800);
  const m2 = await chips(r), pinRefs = await r.evaluate(() => document.querySelectorAll('#views .pane.ref').length), pinZ = await r.locator('#f_z').inputValue();
  check('pin-link-round-trip', /[?&]pin=1\b/.test(pinLink) && /[?&]p\.z=2\b/.test(pinLink) && /[?&]still=1\b/.test(pinLink) && same(m2, m1) && pinRefs > 0 && +pinZ === 2, `"Copy link" with a pinned result gives ${pinLink.slice(pinLink.indexOf('?'))}; opened in a new page it shows the same pinned → now numbers (${m2[0]})`);

  await q.goto('about:blank'); await q.goto(pageUrl(T, '?model=ddm&lens=sim&still=1')); await wait(400);
  await q.locator('#w_z .fbtn.sweep').click(); const d7 = await marksAre(q, 7), s1 = await sweepState(q);
  const d3 = await typeValues(q, '0.6, 1, 1.6', 3), s2 = await sweepState(q);
  const cv = q.locator('#across canvas').first(), bb = await cv.boundingBox(), mk = await cv.evaluate(c => { const f = c.__frames[0], m = f.marks[1]; return { x: f.px + (m.x - f.x[0]) / (f.x[1] - f.x[0]) * f.pw, y: f.py + f.ph / 2, text: m.text }; });
  await q.mouse.move(bb.x + mk.x, bb.y + mk.y); await wait(120); const hudMark = await q.evaluate(() => document.querySelector('#across .hud b')?.textContent || '');
  await q.locator('#linkBtn').click(); const sweepLink = await q.locator('#linkOut').inputValue();
  const d4 = await typeValues(q, '0.5:0.5:2', 4), s3 = await sweepState(q);
  await q.locator('#sweepEven').click(); const dEven = await marksAre(q, 7), s4 = await sweepState(q);
  check('sweep-values', d7 && s1.bar && !s1.strip && s1.vals.split(',').length === 7 && all(s1.panes, 4) && s1.charts.length === 3 && d3 && all(s2.panes, 3) && s2.tags.length === 3 && s2.tags[0].startsWith('0.6 ') && d4 && s3.vals === '0.5, 1, 1.5, 2' && all(s3.panes, 4) && dEven && s4.vals === s1.vals,
    `sweep on a model with metrics: 7 values (${s1.vals}) drawn as ${s1.charts.length} charts and ${s1.panes[0]} panes; typed "0.6, 1, 1.6" gives ${s2.panes[0]} panes (${s2.tags.join(' | ')}); "0.5:0.5:2" gives ${s3.vals}; "even" restores the 7`);
  check('hover-a-chart-point', hudMark === mk.text && /error rate [\d.]+ %$/.test(hudMark), `hovering a point of a sweep chart reads it: "${hudMark}"`);
  await r.goto('about:blank'); await r.goto(sweepLink); const dLink = await marksAre(r, 3), s5 = await sweepState(r);
  check('sweep-link-round-trip', /[?&]sweep=z\b/.test(sweepLink) && /[?&]sv=0\.6%2C1%2C1\.6/.test(sweepLink) && dLink && s5.vals === s2.vals && same(s5.panes, s2.panes) && same(s5.tags, s2.tags), `"Copy link" with a sweep gives ${sweepLink.slice(sweepLink.indexOf('?'))}; opened in a new page it sweeps ${s5.vals}`);

  await r.goto('about:blank'); await r.goto(pageUrl(T, '?model=lif&sweep=refrac&still=1')); const dBool = await marksAre(r, 2), s6 = await sweepState(r), valsHidden = await r.evaluate(() => document.getElementById('sweepVals').hidden);
  check('sweep-a-switch', dBool && s6.bar && valsHidden && all(s6.panes, 2) && new Set(s6.tags).size === 2, `?sweep=refrac on a switch: one pane per state (${s6.tags.join(' | ')}) and one chart point per state`);

  await r.goto('about:blank'); await r.goto(pageUrl(T, '?model=attractor&sweep=coh&sv=0,8,25&still=1')); const dSlow = await marksAre(r, 3), s7 = await sweepState(r);
  await r.setViewportSize({ width: 900, height: VIEWPORT.height }); await r.waitForTimeout(500);
  const fit = await r.evaluate(() => [...document.querySelectorAll('#across canvas')].every(c => { const f = (c.__frames || [])[0]; return f && f.px + f.pw <= c.getBoundingClientRect().width + 1; }));
  await r.setViewportSize(VIEWPORT);
  check('sweep-charts-filled', dSlow && all(s7.panes, 3) && s7.charts.length > 0 && s7.charts.some(n => n === 3) && fit, `a sweep of three values whose runs take longer than one task: the charts fill as the panes do (${s7.charts.join(', ')} points), and after the window narrows they are redrawn to fit`);

  await r.goto('about:blank'); await r.goto(pageUrl(T, '?model=ddm&lens=sim&still=1')); await r.waitForTimeout(500);
  const hist = await r.evaluate(() => { for (const c of document.querySelectorAll('#views canvas')) { const f = (c.__frames || []).find(q => (q.hists || []).length); if (f) { const b = c.getBoundingClientRect(), H = f.hists[0], i = H.counts.indexOf(Math.max(...H.counts)), xv = H.edges[0] + (i + 0.5) * H.binW; return { x: b.left + f.px + (xv - f.x[0]) / (f.x[1] - f.x[0]) * f.pw, y: b.top + f.py + f.ph / 2, top: Math.max(...H.counts) }; } } return null; });
  if (hist) { await r.mouse.move(hist.x, hist.y); await r.waitForTimeout(120); }
  const hudBar = await r.evaluate(() => document.querySelector('#views .hud b')?.textContent || '');
  check('hover-a-histogram-bar', !!hist && / · bar [\d.]+/.test(hudBar), `hovering a histogram reads the bar under the pointer: "${hudBar}"`);

  await q.goto('about:blank'); await q.goto(pageUrl(T, '?model=ddm&lens=trial')); await wait(500);
  const Q0 = await q.evaluate(() => { const Qn = SIM.MODELS.ddm.questions[0]; return { n: SIM.MODELS.ddm.questions.length, answer: Qn.answer, options: Qn.options.length, set: Qn.set, lens: Qn.lens || null }; });
  const tryState = () => q.evaluate(() => ({ shown: !document.getElementById('tryBox').hidden, ask: document.getElementById('tryAsk').textContent, why: document.getElementById('tryWhy').hidden ? '' : document.getElementById('tryWhy').textContent, pos: document.getElementById('tryPos').textContent,
    opts: [...document.querySelectorAll('#tryOpts button')].map(b => ({ text: b.textContent, off: b.disabled })), refs: document.querySelectorAll('#views .pane.ref').length, hash: location.hash, lens: (document.querySelector('#lensSwitch [aria-pressed="true"]') || {}).dataset?.id || null }));
  const t0 = await tryState(), wrong = (Q0.answer + 1) % Q0.options;
  await q.locator('#tryOpts button').nth(wrong).click(); await wait(700);
  const t1 = await tryState(), m3 = await chips(q), [name, want] = Object.entries(Q0.set)[0], got = await q.locator('#f_' + name).inputValue();
  await q.locator('#tryNext').click(); await wait(200); const t2 = await tryState(), a2 = await q.evaluate(() => SIM.MODELS.ddm.questions[1].answer);
  await q.locator('#tryOpts button').nth(a2).click(); await wait(700); const t3 = await tryState();
  await q.locator('#linkBtn').click(); const qLink = await q.locator('#linkOut').inputValue();
  await r.goto('about:blank'); await r.goto(qLink); await r.waitForTimeout(600); const posLink = await r.locator('#tryPos').innerText();
  check('predict-then-check', t0.shown && t0.ask.length > 10 && t0.why === '' && t0.opts.length === Q0.options && t0.opts.every(o => !o.off && !o.text.startsWith('✓')) && t0.refs === 0
    && /^Not this time\. /.test(t1.why) && t1.opts.every(o => o.off) && t1.opts[Q0.answer].text.startsWith('✓ ') && t1.opts.filter(o => o.text.startsWith('✓')).length === 1 && t1.refs > 0 && (!Q0.lens || (t1.lens === Q0.lens && t0.hash !== t1.hash && t1.hash === '#ddm-' + Q0.lens)) && t0.opts.every(o => !/object/.test(o.text)) && +got === want && m3.some(t => t.includes(' → '))
    && t2.pos === `Question 2 of ${Q0.n}` && t2.why === '' && t2.opts.every(o => !o.off) && /^Right\. /.test(t3.why) && /[?&]q=2\b/.test(qLink) && posLink === t2.pos,
    `a question shows no answer before a choice; a wrong choice says so ("${t1.why.slice(0, 40)}…"), marks the right option, pins the start, opens ${t1.hash} and sets ${name} = ${got} (${m3[0]}); the next question, answered right, says "${t3.why.slice(0, 6)}"; the link reopens at "${posLink}"`);

  await q.goto('about:blank'); await q.goto(pageUrl(T, '?model=attractor&seed=seed-k4fo')); await wait(800);
  const a1 = await q.evaluate(() => SIM.MODELS.attractor.questions[0].answer); await q.locator('#tryOpts button').nth(a1).click(); await wait(1500); const tm = await tryState();
  check('question-missed-on-seed', /^Right\. /.test(tm.why) && /This sample \(seed seed-k4fo\) does not show it: pool 1 wins \d+ % → \d+ %/.test(tm.why) && ![t1.why, t3.why].some(w => w.includes('does not show it')),
    `on a seed where the result misses the expectation (attractor question 1 on seed-k4fo) the answer says so: "${(tm.why.match(/This sample.*$/) || [''])[0]}"; on the default seed it does not`);

  if (byId.sir && byId.bayes) { const before = errs.length; await q.goto('about:blank'); await q.goto(pageUrl(T, '?model=sir&still=1')); await wait(400); await q.locator('#w_R0 .fbtn.sweep').click(); await wait(600);
    const lensQ = await q.evaluate(() => SIM.MODELS.sir.questions[0].lens || null); await q.locator('#tryOpts button').first().click(); await wait(800); const ts = await tryState(), barGone = await q.evaluate(() => document.getElementById('sweepBar').hidden);
    check('question-during-a-sweep', errs.length === before && ts.why.length > 10 && ts.refs > 0 && barGone && (!lensQ || ts.lens === lensQ), `answering a question while a sweep is on ends the sweep, pins the start and opens lens ${ts.lens} with ${errs.length - before} errors`);
    await q.goto('about:blank'); await q.goto(pageUrl(T, '?model=bayes&sweep=nTrials&still=1')); await wait(900);
    const long = await q.evaluate(() => ({ read: document.getElementById('tread').textContent.replace(/,/g, ''), top: Math.max(...document.getElementById('sweepVals').value.split(',').map(Number)) }));
    check('sweep-playhead-longest', long.read.replace(/\s/g, '') === `${long.top}/${long.top}`, `a sweep over the number of trials reads "${long.read}" at the end of the playhead, the length of its longest pane (${long.top})`); }
  else skip(['question-during-a-sweep', 'sweep-playhead-longest'], "needs the shipped 'sir' and 'bayes' examples");
  const dir = withFixture('slow.js');
  await r.goto('about:blank'); await r.goto(pageUrl(dir, '?model=slow')); await r.waitForTimeout(300); const off = await r.evaluate(() => document.getElementById('w_gain').hidden);
  await r.locator('#f_count button').nth(2).click(); await r.waitForTimeout(300); const on = await r.evaluate(() => document.getElementById('w_gain').hidden);
  check('when-shows-a-control', off === true && on === false, `a control with when:{count:2} is ${off ? 'hidden' : 'SHOWN'} at the default and ${on ? 'HIDDEN' : 'shown'} once count is option 2`);

  const size = async t => { await r.goto('about:blank'); await r.goto(pageUrl(T, '?model=ddm&lens=sim&still=1&text=' + t)); await r.waitForTimeout(400); return r.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#metrics .metric')).fontSize)); };
  const f1 = await size(1), f18 = await size(1.8);
  check('text-size-scales-readouts', f18 > f1 * 1.5, `the metric strip is set in ${f1}px at text size 1 and ${f18}px at 1.8`);
  await r.close(); await q.close(); }
const realWarns = warns.filter(w => !/willReadFrequently/.test(w));
check('console-and-page-errors', errs.length === 0 && realWarns.length === 0, `${errs.length} console errors or page errors, ${realWarns.length} warnings${errs.length || realWarns.length ? ': ' + [...new Set([...errs, ...realWarns])].slice(0, 5).join(' | ') : ''}`);
check('no-external-requests', reqs.length === 0, `${reqs.length} requests that are not file://${reqs.length ? ': ' + [...new Set(reqs)].slice(0, 5).join(' ') : ''}`);

await browser.close();
for (const d of tmpDirs) fs.rmSync(d, { recursive: true, force: true });
const fatal = results.filter(r => r.fatal).length, known = results.filter(r => !r.ok && !r.fatal).length;
console.log(`\n${fatal ? `SMOKE FAILED: ${fatal} check(s)` : 'smoke OK'} — ${results.filter(r => r.ok).length} passed${known ? `, ${known} reported but not enforced` : ''}${skipped.length ? `, ${skipped.length} skipped (${skipped.join(', ')})` : ''}`);
process.exit(fatal ? 1 : 0);
