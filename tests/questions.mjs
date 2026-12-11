import path from 'node:path';
import { args, loadTemplate, DEFAULT_TEMPLATE } from './lib/harness.mjs';

const A = args();
const DEFAULT_SEEDS = 200;
const SEEDS = Math.max(1, +(A.opt('--seeds') || DEFAULT_SEEDS));
const ONLY = A.opt('--only') ? A.opt('--only').split(',') : null;
const { SIM } = loadTemplate(path.resolve(A.opt('--template') || DEFAULT_TEMPLATE));
const seeds = Array.from({ length: SEEDS }, (_, i) => 'robust-' + (i + 1));
const expectsOf = o => (o && typeof o === 'object' && o.expect !== undefined) ? [].concat(o.expect) : [];
const pct = n => (100 * n / SEEDS).toFixed(1) + '%';

let bad = 0, asked = 0;
for (const id of SIM.MODEL_ORDER) {
  const m = SIM.MODELS[id], qs = m.questions || []; if (!qs.length || (ONLY && !ONLY.includes(id))) continue;
  const base = Object.fromEntries(m.params.map(s => [s.name, s.default])), run = (p, seed) => m.simulate({ ...p }, { rng: SIM.makeRNG(seed), seed, params: { ...p }, batch: false });
  qs.forEach((Qn, i) => { const claims = Qn.options.map(expectsOf), start = { ...base, ...(Qn.from || {}) }, end = { ...start, ...Qn.set }, held = claims.map(() => 0), missed = []; asked++;
    for (const seed of seeds) { const a = run(start, seed), b = run(end, seed);
      claims.forEach((c, j) => { if (!c.length) return; const ok = c.every(e => { const M = m.metrics.find(q => q.key === e.metric); return SIM.expectHeld(e, M.value(a, start), M.value(b, end)); });
        if (ok) held[j]++; else if (j === Qn.answer && missed.length < 3) missed.push(seed); }); }
    const right = claims[Qn.answer].length ? SEEDS - held[Qn.answer] : null, wrong = claims.map((c, j) => (j !== Qn.answer && c.length) ? held[j] : null);
    const off = (right || 0) + wrong.reduce((s, n) => s + (n || 0), 0); if (off) bad++;
    console.log(`${off ? 'MISS' : 'ok  '} ${id} question ${i + 1}: the answer's claim ${right === null ? 'is not stated' : 'fails on ' + pct(right)}${missed.length ? ' (' + missed.join(', ') + ')' : ''}; `
      + wrong.map((n, j) => n === null ? null : `option ${j + 1} holds on ${pct(n)}`).filter(Boolean).join(', ')); });
}
console.log(`\n${asked} questions on ${SEEDS} seeds: ${bad} with a claim that goes the wrong way on some seed`);
process.exit(bad ? 1 : 0);
