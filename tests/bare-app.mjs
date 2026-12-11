import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { args, DEFAULT_TEMPLATE, launch } from './lib/harness.mjs';

const A = args();
const SRC = path.resolve(A.opt('--template') || DEFAULT_TEMPLATE);
const PW = A.opt('--pw') ? path.resolve(A.opt('--pw')) : null;
const strip = s => s.replace(/\x1b\[[0-9;]*m/g, '');
let bad = 0;
const check = (ok, text) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${text}`); };
const must = (cond, msg) => { if (!cond) { console.error('bare-app: the template no longer matches this test — ' + msg); process.exit(2); } };

const tmp = [];
function copy() { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-bare-')); tmp.push(dir); fs.cpSync(SRC, dir, { recursive: true }); return dir; }
const edit = (dir, file, fn) => { const fp = path.join(dir, file); fs.writeFileSync(fp, fn(fs.readFileSync(fp, 'utf8'))); };
const LOAD = `globalThis.window=globalThis;globalThis.document={createElement:()=>({getContext:()=>({})})};for(const f of ['plot.js','modules/ccnlib.js','engine.js','examples.js'])(0,eval)(require('fs').readFileSync(f,'utf8'));`;
const registry = dir => JSON.parse(spawnSync('node', ['-e', LOAD + 'console.log(JSON.stringify(SIM.MODEL_ORDER))'], { cwd: dir, encoding: 'utf8' }).stdout);
const ORDER = registry(SRC), N = ORDER.length, LAST = ORDER[N - 1];
const gate = dir => { const r = spawnSync('node', ['validate.mjs'], { cwd: dir, encoding: 'utf8' }); return { status: r.status, out: strip((r.stdout || '') + (r.stderr || '')) }; };
const warningsOf = out => [...new Set(out.split('\n').filter(l => l.includes('⚠')).map(l => l.trim()))];
const SHIPPED_WARNINGS = warningsOf(gate(SRC).out);

function makeBare(dir) {
  fs.rmSync(path.join(dir, 'examples.js')); fs.rmSync(path.join(dir, 'examples.checks.mjs'));
  edit(dir, 'index.html', h => { const re = /^<script src="examples\.js"><\/script>.*\n/m; must(re.test(h), 'no <script src="examples.js"> line in index.html'); return h.replace(re, ''); });
}
function readmeBlock(dir, heading) {
  const md = fs.readFileSync(path.join(dir, 'README.md'), 'utf8'), at = md.indexOf(heading);
  must(at >= 0, `the template README has no "${heading}" section`);
  const m = /```js\n([\s\S]*?)\n```/.exec(md.slice(at)); must(m, `no js block under "${heading}" in the template README`);
  return m[1];
}
function addSkeleton(dir, { withCheck }) {
  const entry = readmeBlock(dir, '## Add your model'), EMPTY = '  const MODELS = {\n  };\n  const MODEL_ORDER = [];';
  edit(dir, 'engine.js', s => { must(s.includes(EMPTY), 'engine.js no longer has an empty MODELS / MODEL_ORDER');
    return s.replace(EMPTY, () => `  const MODELS = {\n${entry}\n  };\n  const MODEL_ORDER = ['mymodel'];`); });
  if (!withCheck) return;
  const body = readmeBlock(dir, '## Write its check');
  edit(dir, 'engine.checks.mjs', s => { must(s.includes('export default {\n};'), 'engine.checks.mjs no longer ends in an empty table'); return s.replace('export default {\n};', () => `export default {\n${body}\n};`); });
}

const d1 = copy(); makeBare(d1);
{ const g = gate(d1); check(g.status === 1 && /no model is registered/.test(g.out) && /engine\.js/.test(g.out), `bare app with no model: the gate exits ${g.status} and says where to add one`); }

const d2 = copy(); makeBare(d2); addSkeleton(d2, { withCheck: true });
{ const g = gate(d2); check(g.status === 0 && /ALL CHECKS PASSED/.test(g.out) && !/warning/.test(g.out) && /the curve equals/.test(g.out), `bare app + the skeleton model and its check, uncommented as written: gate exit ${g.status}, no warning`);
  if (g.status !== 0) console.log(g.out.split('\n').filter(l => /FAIL|threw|Error/.test(l)).slice(0, 6).join('\n')); }

const d3 = copy(); makeBare(d3); addSkeleton(d3, { withCheck: false });
{ const g = gate(d3); check(g.status === 0 && /\(1 warning\)/.test(g.out) && /no analytic check for 1 model: mymodel/.test(g.out), `a model without an analytic check: gate exit ${g.status} with one counted warning`); }

const d4 = copy();
edit(d4, 'examples.js', s => { const a = s.indexOf(`\n    ${LAST}: {\n`), b = s.indexOf('\n    },\n', a); must(a > 0 && b > a, `cannot find the ${LAST} entry in examples.js`);
  const t = s.slice(0, a) + s.slice(b + '\n    },'.length); must(t.includes(`,'${LAST}']`), `MODEL_ORDER no longer ends in '${LAST}'`); return t.replace(`,'${LAST}']`, ']'); });
{ const g = gate(d4); check(g.status === 0 && new RegExp(`models: ${N - 1} registered`).test(g.out) && warningsOf(g.out).every(w => SHIPPED_WARNINGS.includes(w)), `examples.js with the ${LAST} example deleted (its check still in examples.checks.mjs): gate exit ${g.status}, ${N - 1} models, no warning the full template does not give (${SHIPPED_WARNINGS.length})`);
  if (g.status !== 0) console.log(g.out.split('\n').filter(l => /FAIL|threw|Error/.test(l)).slice(0, 6).join('\n')); }

const d5 = copy(); addSkeleton(d5, { withCheck: true });
edit(d5, 'engine.js', s => s.replace(/mymodel/g, 'ddm')); edit(d5, 'engine.checks.mjs', s => s.replace(/mymodel/g, 'ddm'));
{ const r = spawnSync('node', ['-e', LOAD + 'console.log(SIM.MODEL_ORDER[0],SIM.MODELS.ddm.name,SIM.MODEL_ORDER.length)'], { cwd: d5, encoding: 'utf8' });
  check((r.stdout || '').trim() === `ddm My model ${N}`, `a model of yours with an example's id keeps the id and comes first (${(r.stdout || r.stderr || '').trim().slice(0, 80)})`); }
{ const g = gate(d5); check(g.status === 0 && /model 'ddm' from engine\.js hides the examples\.js model/.test(g.out) && !/already defined/.test(g.out), `the gate names the hidden example and skips its check: exit ${g.status}`); }

const d6 = copy(); addSkeleton(d6, { withCheck: false }); edit(d6, 'engine.js', s => s.replace(/mymodel/g, 'lif'));
{ const g = gate(d6); check(g.status === 0 && /model 'lif' from engine\.js hides the examples\.js model/.test(g.out) && /no analytic check for 1 model: lif/.test(g.out), `a model of yours named 'lif' without a check: gate exit ${g.status}, warned, the example's check not run against it`);
  if (g.status !== 0) console.log(g.out.split('\n').filter(l => /FAIL|threw|Error/.test(l)).slice(0, 6).join('\n')); }

const d7 = copy(); makeBare(d7); addSkeleton(d7, { withCheck: true });
edit(d7, 'engine.js', s => { must(s.includes('1-Math.exp(-p.gain*x)'), 'the skeleton no longer computes 1-Math.exp(-p.gain*x)'); return s.split('1-Math.exp(-p.gain*x)').join('1-Math.exp(-env.params.gain*x)'); });
{ const g = gate(d7); check(g.status === 0 && /ALL CHECKS PASSED/.test(g.out), `a model that reads env.params: gate exit ${g.status}`);
  if (g.status !== 0) console.log(g.out.split('\n').filter(l => /FAIL|threw|Error/.test(l)).slice(0, 6).join('\n')); }

const d8 = copy(); makeBare(d8); addSkeleton(d8, { withCheck: true });
edit(d8, 'engine.js', s => { const start = s.indexOf('const MODELS = {'); must(start >= 0 && s.includes('1-Math.exp(-p.gain*x)', start), 'skeleton'); return s.replace(/simulate: *\(p, *env\) *=> *\{/g, (m, at) => at > start ? m + " if(String(env.seed).startsWith('r-')) throw new Error('seed r');" : m); });
{ const g = gate(d8); check(g.status === 1 && /threw with seed 'r-mymodel'/.test(g.out), `a model that throws for one seed only: gate exit ${g.status} and names the seed`);
  if (!/threw with seed/.test(g.out)) console.log(g.out.split('\n').filter(l => /FAIL|threw|Error|simulate/.test(l)).slice(0, 6).join('\n')); }

const dq = copy();
edit(dq, 'examples.js', s => { const lif = "{text:'It rises: the neuron can start charging again right after each spike', expect:{metric:'rate', change:'up'}}", rl = "id:'rl',"; must(s.split(lif).length === 2 && s.split(rl).length === 2, 'the lif question or the rl entry is not where this test edits it');
  return s.replace(lif, () => lif.replace("expect:{metric:'rate', change:'up'}", 'expect:null')).replace(rl, () => rl + ' questions:{}, presets:{},'); });
{ const g = gate(dq); check(g.status === 1 && !/TypeError|at file:/.test(g.out) && /FAILED/.test(g.out) && /expect names 'null'/.test(g.out) && /presets must be a non-empty list/.test(g.out) && /questions must be a non-empty list/.test(g.out), `an answer with expect:null, and questions and presets that are not lists: gate exit ${g.status} with a line for each and its summary, not a stack trace`);
  if (/TypeError/.test(g.out)) console.log(g.out.split('\n').filter(l => /TypeError|at /.test(l)).slice(0, 4).join('\n')); }

const dc = copy();
edit(dc, 'examples.js', s => { const rate = "{key:'rate', label:'mean firing rate',", up = "expect:{metric:'rate', change:'up'}}, {text:'It falls: the neuron"; must(s.split(rate).length === 2 && s.split(up).length === 2, 'the lif metric or question is not where this test edits it');
  return s.replace(rate, () => "{key:'one', label:'a constant', value:()=>1},\n        " + rate).replace(up, () => "expect:[{metric:'rate', change:'up'}, {metric:'one', change:'same', within:1e-6}, {metric:'one', near:5, within:1e12}]}, {text:'It falls: the neuron"); });
{ const g = gate(dc), lines = g.out.split('\n').filter(l => /cannot fail/.test(l)).join(' '); check(g.status === 1 && /the expect on 'one' cannot fail/.test(lines) && /more than 1000000000000 from 5/.test(lines) && !/more than 0\.000001 from|more than 1e-6 from/.test(lines), `a metric that never moves: a band of 1e-6 around it passes and a band of 1e12 fails as one that cannot fail (gate exit ${g.status})`); }

const d9 = copy(); makeBare(d9); addSkeleton(d9, { withCheck: false });
edit(d9, 'engine.js', s => s.replace("const MODEL_ORDER = ['mymodel'];", () => `MODELS.my = { id:'my', name:'My', params:[], simulate:()=>({}), lenses:{ 'a-b':{ label:'AB', views:[{ title:'v', draw:g=>g.note('x') }] } } };
  MODELS['my-a'] = { id:'my-a', name:'My A', params:[], simulate:()=>({}), lenses:{ b:{ label:'B', views:[{ title:'v', draw:g=>g.note('x') }] } } };
  const MODEL_ORDER = ['mymodel','my','my-a'];`));
{ const g = gate(d9); check(g.status === 1 && /#my-a-b opens my lens a-b, not my-a lens b/.test(g.out), `two models whose links collide (#my-a-b): gate exit ${g.status} and names the link`); }

{ const du = copy(); makeBare(du); addSkeleton(du, { withCheck: true }); const ORDER_LINE = "const MODEL_ORDER = ['mymodel'];";
  const spare = body => `MODELS.spare = { id:'spare', name:'Spare', params:[], simulate:()=>{ ${body} }, views:[{ title:'v', draw:(g, d)=>{ g.frame({ x:[0,1], y:[0,1] }); g.line(d.pts); } }] };\n  ${ORDER_LINE}`;
  edit(du, 'engine.js', s => { must(s.includes(ORDER_LINE), 'the skeleton no longer writes ' + ORDER_LINE); return s.replace(ORDER_LINE, () => spare('return { pts:[[0,0],[1,1]] };')); });
  const g = gate(du); check(g.status === 0 && /models: 2 registered/.test(g.out) && /in MODELS but not in MODEL_ORDER, so the page has no tab for it \(checked like the others\): spare/.test(g.out), `a model in MODELS that MODEL_ORDER leaves out is warned about and checked: gate exit ${g.status}, 2 models`);
  edit(du, 'engine.js', s => s.replace('return { pts:[[0,0],[1,1]] };', "throw new Error('spare boom');"));
  const g2 = gate(du); check(g2.status === 1 && /spare boom/.test(g2.out), `the same model with a simulate() that throws fails the gate (exit ${g2.status}); before, it passed unchecked`);
  edit(du, 'engine.js', s => s.replace(/MODELS\.spare = .*\n/, () => "MODELS.odd = { id:'odd', name:'Odd', params:[null], simulate:()=>({}), lenses:{ a:null } };\n"));
  const g3 = gate(du); check(g3.status === 1 && /Odd\s+schema \[FAIL\]/.test(g3.out) && /\d+ FAILED/.test(g3.out) && !/TypeError/.test(g3.out), `an entry with a null parameter and a null lens fails with lines and a summary, not a stack trace (exit ${g3.status})`);
  edit(du, 'engine.js', s => s.replace(/MODELS\.odd = .*\n/, '').replace(ORDER_LINE, 'const MODEL_ORDER = [];'));
  const g4 = gate(du); check(g4.status === 1 && /MODEL_ORDER is empty, so the page shows no model; MODELS holds mymodel/.test(g4.out), `a model that is in MODELS while MODEL_ORDER is empty: the gate names it (exit ${g4.status})`); }

const d10 = copy(); edit(d10, 'index.html', h => { must(h.includes('<script src="engine.js">') && h.includes('</style>'), 'index.html script/style');
  return h.replace('<script src="engine.js">', '<script src=engine.js>').replace('</style>', '.x{background:url(img/bg.png)}\n</style>'); });
{ const B = await import(pathToFileURL(path.join(d10, 'bundle.mjs')).href), b = B.bundle(d10, { title: 'Bare App Bundle' }), pr = B.bundleProblems(b.html);
  check(b.scripts.includes('engine.js') && pr.some(x => /url\(\)/.test(x)), `bundle: unquoted <script src=engine.js> inlined (${b.scripts.join(', ')}); relative url() reported (${pr.length} problem(s))`); }

const withSource = (dir, { check }) => { makeBare(dir); addSkeleton(dir, { withCheck: check !== 'none' });
  edit(dir, 'engine.js', s => { const at = "params:[ {name:'gain', label:'Gain', min:0, max:5, step:0.01, default:1} ],"; must(s.includes(at), 'the skeleton params line changed');
    return s.replace(at, "params:[ {name:'gain', label:'Gain', min:0, max:5, step:0.01, default:1, from:'paper: Table 1, p. 4'} ],\n      source:{ cite:'A. Author (2020). A paper.', equations:[{ text:'y = 1 − exp(−g·x)', ref:'Eq. 1, p. 3' }] },\n      presets:[{ name:'Paper', params:{ gain:1 } }],"); });
  if (check === 'target') edit(dir, 'engine.checks.mjs', s => { const at = "t.ok(flat.curve.every(q => q[1] === 0), 'gain 0 gives no response');"; must(s.includes(at), 'the skeleton check changed');
    return s.replace(at, at + "\n    t.target('response at x = 1', 0.632, d.curve[10][1], 0.001, 'Fig. 1');"); }); };
const s1 = copy(); withSource(s1, { check: 'none' });
{ const g = gate(s1); check(g.status === 1 && /declares a source but has no analytic check/.test(g.out), `a model with a source and no check: gate exit ${g.status}, and it says why`); }
const s2 = copy(); withSource(s2, { check: 'plain' });
{ const g = gate(s2); check(g.status === 0 && /no number from the source is checked/.test(g.out) && /--- warnings \(repeated/.test(g.out), `a sourced model whose check has no t.target: gate exit ${g.status}, warned, and the warning is repeated at the end`); }
{ const r = spawnSync('node', ['validate.mjs', '--report'], { cwd: s2, encoding: 'utf8' }), out = strip((r.stdout || '') + (r.stderr || ''));
  check(r.status === 0 && /mymodel: INCONCLUSIVE/.test(out), `a sourced model with no number checked is INCONCLUSIVE in the report, not VERIFIED (exit ${r.status})`); }
const s3 = copy(); withSource(s3, { check: 'target' });
{ const r = spawnSync('node', ['validate.mjs', '--report'], { cwd: s3, encoding: 'utf8' }), out = strip((r.stdout || '') + (r.stderr || ''));
  const md = fs.existsSync(path.join(s3, 'FIDELITY.md')) ? fs.readFileSync(path.join(s3, 'FIDELITY.md'), 'utf8') : '';
  check(r.status === 0 && /mymodel: VERIFIED/.test(out) && /\| response at x = 1 \| 0\.632 \| 0\.6321 \|/.test(md) && /Eq\. 1, p\. 3/.test(md) && /paper: Table 1, p\. 4/.test(md), `a sourced model with a passing target: --report writes FIDELITY.md with the paper value beside the simulator's, status VERIFIED (exit ${r.status})`); }
const s4 = copy(); withSource(s4, { check: 'target' }); edit(s4, 'engine.js', s => s.split('1-Math.exp(-p.gain*x)').join('1-Math.exp(-0.8*p.gain*x)'));
{ const r = spawnSync('node', ['validate.mjs', '--report'], { cwd: s4, encoding: 'utf8' }), out = strip((r.stdout || '') + (r.stderr || ''));
  check(r.status === 1 && /mymodel: NOT VERIFIED/.test(out), `a sourced model whose equation is wrong by 20%: the target fails, exit ${r.status}, status NOT VERIFIED`); }
const s6 = copy(); withSource(s6, { check: 'target' }); edit(s6, 'engine.js', s => s.replace("min:0, max:5, step:0.01, default:1, from", "min:0, max:5, step:0.01, default:9, from"));
{ const r = spawnSync('node', ['validate.mjs', '--report'], { cwd: s6, encoding: 'utf8' }), out = strip((r.stdout || '') + (r.stderr || ''));
  check(r.status === 1 && /mymodel: NOT VERIFIED/.test(out), `a sourced model that fails the schema lint is NOT VERIFIED in the report even though its target passes (exit ${r.status})`); }
const s7 = copy(); withSource(s7, { check: 'target' }); edit(s7, 'engine.checks.mjs', s => s.replace("0.632, d.curve[10][1], 0.001, 'Fig. 1'", "0.632, d.curve[10][1], 5, 'Fig. 1'"));
{ const g = gate(s7); check(g.status === 1 && /is more than half of the value/.test(g.out), `a target whose tolerance is larger than the value fails (exit ${g.status})`); }
{ const sa = copy(); withSource(sa, { check: 'target' }); edit(sa, 'engine.checks.mjs', s => s.replace("0.001, 'Fig. 1');", "0.001, 'Fig. 1');\n    throw new Error('late');"));
  const r = spawnSync('node', ['validate.mjs', '--report'], { cwd: sa, encoding: 'utf8' }), out = strip((r.stdout || '') + (r.stderr || ''));
  check(r.status === 1 && /mymodel: NOT VERIFIED/.test(out), `a check that throws after a passing target is NOT VERIFIED in the report (exit ${r.status})`);
  edit(sa, 'engine.js', s => s + '\n)(;\n'); const r2 = spawnSync('node', ['validate.mjs', '--report'], { cwd: sa, encoding: 'utf8' }), md = fs.readFileSync(path.join(sa, 'FIDELITY.md'), 'utf8');
  check(r2.status === 1 && /nothing is verified/.test(md) && !/^## /m.test(md), `a run that stops early replaces the old FIDELITY.md instead of leaving it (exit ${r2.status})`); }
{ const sb = copy(); withSource(sb, { check: 'target' }); const before = fs.readFileSync(path.join(sb, 'engine.js'), 'utf8');
  const r = spawnSync('node', ['validate.mjs', '--report', 'engine.js'], { cwd: sb, encoding: 'utf8' }), r2 = spawnSync('node', ['validate.mjs', '--snapshot', '--report'], { cwd: sb, encoding: 'utf8' }), r3 = spawnSync('node', ['validate.mjs', '--reprot'], { cwd: sb, encoding: 'utf8' });
  check(r.status === 1 && fs.readFileSync(path.join(sb, 'engine.js'), 'utf8') === before && r2.status === 1 && !fs.existsSync(path.join(sb, '--report')) && r3.status === 1 && /unknown option/.test(r3.stdout), `--report engine.js, --snapshot with no file and a misspelt option are refused and write nothing (exits ${r.status}, ${r2.status}, ${r3.status})`); }
{ const sc = copy(); withSource(sc, { check: 'target' }); edit(sc, 'engine.checks.mjs', s => s.replace("0.001, 'Fig. 1');", "0.001, 'Fig. 1');\n    t.target('offset', 0, flat.curve[10][1], 1e9, 'Fig. 1');"));
  const r = spawnSync('node', ['validate.mjs', '--report'], { cwd: sc, encoding: 'utf8' }), out = strip((r.stdout || '') + (r.stderr || ''));
  check(/compares with 0/.test(out) && /mymodel: VERIFIED \(1 open\)/.test(out), `a target compared with 0 is warned about and listed as an open item, because its tolerance cannot be judged`); }
{ const sd = copy(); withSource(sd, { check: 'target' }); edit(sd, 'engine.js', s => s.replace("from:'paper: Table 1, p. 4'", "from:'assumed'").replace("step:0.01, default:1, from", "step:1, int:true, default:1, from").replace("params:{ gain:1 } }]", "params:{ gain:2.5 } }]"));
  const g = gate(sd); check(g.status === 1 && /each with its reason after the colon/.test(g.out) && /must be a whole number/.test(g.out), `'assumed' with no reason and a fractional preset for a whole-number parameter fail the schema lint (exit ${g.status})`); }
const s8 = copy(); withSource(s8, { check: 'target' }); edit(s8, 'engine.js', s => s.replace("equations:[{ text:'y = 1 − exp(−g·x)', ref:'Eq. 1, p. 3' }]", 'equations:[]'));
{ const g = gate(s8); check(g.status === 1 && /source\.equations is empty/.test(g.out), `a source without equations fails the schema lint (exit ${g.status})`); }
const s5 = copy(); withSource(s5, { check: 'target' }); edit(s5, 'engine.js', s => s.replace("from:'paper: Table 1, p. 4'", "from:'somewhere'").replace('presets:[{ name:\'Paper\', params:{ gain:1 } }]', "presets:[{ name:'Paper', params:{ gain:9 } }]"));
{ const g = gate(s5); check(g.status === 1 && /needs from: 'paper: <where>'/.test(g.out) && /'gain' = 9 is outside/.test(g.out), `a parameter without provenance and a preset out of range fail the schema lint (exit ${g.status})`); }

if (SRC === path.resolve(DEFAULT_TEMPLATE)) {
  const { scaffold } = await import(pathToFileURL(path.resolve(SRC, '../../../../scripts/scaffold.mjs')).href);
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'ccn-scaffold-')); tmp.push(base);
  const full = scaffold(path.join(base, 'full')), bare = scaffold(path.join(base, 'bare'), { bare: true });
  { const g = gate(full.dir); check(g.status === 0 && new RegExp(`models: ${N} registered`).test(g.out), `scaffold: a full app passes the gate with ${N} models (exit ${g.status})`); }
  { const g = gate(bare.dir), md = fs.readFileSync(path.join(bare.dir, 'README.md'), 'utf8');
    check(g.status === 1 && /no model is registered/.test(g.out) && !fs.existsSync(path.join(bare.dir, 'examples.js')) && !/<script src="examples\.js"/.test(fs.readFileSync(path.join(bare.dir, 'index.html'), 'utf8')) && /made without the worked examples/.test(md) && !/Ships with twenty-one/.test(md), 'scaffold --bare: no examples file, no script line, the README says so, and the gate asks for a model'); }
  fs.writeFileSync(path.join(bare.dir, 'engine.js'), 'MINE');
  let refused = ''; try { scaffold(bare.dir); } catch (e) { refused = e.message; }
  check(/is not empty/.test(refused) && /Nothing was copied/.test(refused) && fs.readFileSync(path.join(bare.dir, 'engine.js'), 'utf8') === 'MINE', 'scaffold refuses a folder that is not empty and leaves the engine.js there untouched');
  const forced = scaffold(bare.dir, { force: true });
  check(fs.readFileSync(path.join(bare.dir, 'engine.js'), 'utf8') !== 'MINE' && forced.backup && fs.readFileSync(path.join(forced.backup, 'engine.js'), 'utf8') === 'MINE', 'scaffold --force overwrites, and only then, and keeps a copy of what it replaced');
  const repo = path.join(base, 'repo'); fs.mkdirSync(path.join(repo, '.git'), { recursive: true });
  check(!!scaffold(repo).files.length, 'scaffold accepts a folder that holds only .git');
}

if (PW) {
  const require = createRequire(PW + '/'); const { chromium } = require('playwright');
  const browser = await launch(chromium, A);
  const open = async dir => { const p = await browser.newPage({ viewport: { width: 1200, height: 760 } }), errs = [], reqs = [];
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); }); p.on('pageerror', e => errs.push('PAGEERROR ' + String(e.message).slice(0, 160)));
    p.on('request', r => { if (!r.url().startsWith('file:')) reqs.push(r.url()); });
    await p.goto(pathToFileURL(path.join(dir, 'index.html')).href); await p.waitForTimeout(400); return { p, errs, reqs }; };
  { const { p, errs, reqs } = await open(d1); const text = await p.evaluate(() => document.body.innerText);
    const off = await p.evaluate(() => ['runBtn', 'resetBtn', 'pinBtn', 'linkBtn', 'diceBtn'].filter(id => !document.getElementById(id).disabled));
    check(errs.length === 0 && reqs.length === 0 && /No model is registered/i.test(text) && /engine\.js/.test(text) && off.length === 0, `bare app with no model in the browser: empty state shown, buttons disabled${off.length ? ' (still enabled: ' + off.join(',') + ')' : ''}, ${errs.length} errors${errs.length ? ' (' + errs[0] + ')' : ''}`); await p.close(); }
  { const { p, errs, reqs } = await open(d2);
    const o = await p.evaluate(() => { const c = document.querySelector('#views canvas'); if (!c || !c.width) return { tabs: 0, ink: 0 }; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4 * 31) if (d[i] !== d[0] || d[i + 1] !== d[1] || d[i + 2] !== d[2] || d[i + 3] !== d[3]) n++; return { tabs: document.querySelectorAll('#modelTabs button').length, ink: n }; });
    check(errs.length === 0 && reqs.length === 0 && o.tabs === 1 && o.ink > 20, `bare app + skeleton in the browser: ${o.tabs} tab, the view paints (${o.ink} sampled pixels), ${errs.length} errors${errs.length ? ' (' + errs[0] + ')' : ''}`); await p.close(); }
  await browser.close();
} else console.log('note: pass --pw <dir> to also open the bare app in a browser');

if (!process.env.KEEP) for (const d of tmp) fs.rmSync(d, { recursive: true, force: true });
console.log(bad ? `\nbare-app FAILED: ${bad} check(s)` : '\nbare-app OK');
process.exit(bad ? 1 : 0);
