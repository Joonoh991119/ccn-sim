import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { args, DEFAULT_TEMPLATE } from './lib/harness.mjs';

export const THRESHOLDS = {
  total: 80,
  gateMin: 77,
  gateBaselineMin: 79,
  allWithSmoke: 80,
};

export const MUTATIONS = [
  ['bayes-weight-swapped', 'examples.js', 'w=v0/(v0+vm);', 'w=vm/(v0+vm);', 'reliability weight inverted (trusts the noisier source)'],
  ['bayes-sigPost', 'examples.js', 'const sigPost=Math.sqrt(1/(1/vm+1/v0));', 'const sigPost=Math.sqrt(vm+v0);', 'posterior SD = sqrt(sum of variances)'],
  ['ddm-drift-10pct', 'examples.js', 'while(st<ms){ x+=p.A*p.dt+p.c*Math.sqrt(p.dt)*gaussian(rng); t+=p.dt; st++; if(x>=p.z){o=1;break;}', 'while(st<ms){ x+=0.9*p.A*p.dt+p.c*Math.sqrt(p.dt)*gaussian(rng); t+=p.dt; st++; if(x>=p.z){o=1;break;}', 'drift 10% too small'],
  ['ddm-rt-wrong', 'examples.js', 'out[k]=o; rt[k]=t; }', 'out[k]=o; rt[k]=2*t; }', 'every RT doubled'],
  ['lif-no-leak', 'modules/ccnlib.js', 's.v += dt/p.tau*(-(s.v-p.EL) + p.R*I);', 's.v += dt/p.tau*(p.R*I);', 'LIF without the leak term (perfect integrator)'],
  ['lif-R-half', 'modules/ccnlib.js', "LIF_DEFAULT = { tau:0.02, EL:-65, R:100,", "LIF_DEFAULT = { tau:0.02, EL:-65, R:50,", 'membrane resistance halved'],
  ['rw-half-rate', 'modules/ccnlib.js', 'const rescorlaWagner = (V, r, alpha) => V + alpha*(r - V);', 'const rescorlaWagner = (V, r, alpha) => V + 0.5*alpha*(r - V);', 'learning rate silently halved'],
  ['compare-dt-no-tanh', 'examples.js', '(z/A)*Math.tanh(A*z/cc2);', '(z/A);', 'DDM mean decision time without tanh'],
  ['compare-acc1s', 'examples.js', 'accS=Phi(p.A*Math.sqrt(p.T)/p.c)', 'accS=Phi(p.A*p.T/p.c)', 'single-sample accuracy uses T not sqrt(T)'],
  ['ww-no-saturation', 'modules/ccnlib.js', 's.S1 += dt*(-s.S1/p.tauS + (1-s.S1)*p.gamma*r1); s.S2 += dt*(-s.S2/p.tauS + (1-s.S2)*p.gamma*r2);', 's.S1 += dt*(-s.S1/p.tauS + 0.5*p.gamma*r1); s.S2 += dt*(-s.S2/p.tauS + 0.5*p.gamma*r2);', 'Wong-Wang gating without the (1-S) saturation'],
  ['kalman-variance', 'modules/ccnlib.js', 'sigma:sqrt((1-K)*s2)', 'sigma:sqrt(K*s2)', 'Kalman posterior variance uses K instead of 1-K (a block no example uses)'],
  ['izhikevich-140', 'modules/ccnlib.js', '5*s.v + 140 - s.u + I', '5*s.v + 150 - s.u + I', 'Izhikevich constant 150 instead of 140 (a block no example uses)'],
  ['central-tendency-sd', 'modules/ccnlib.js', "sd:w*sm }", "sd:sm }", 'central-tendency SD not shrunk by the weight (a block no example uses)'],
  ['softmax-no-beta', 'modules/ccnlib.js', 'e=vals.map(v=>exp(beta*(v-m)))', 'e=vals.map(v=>exp(v-m))', 'softmax ignores the inverse temperature'],
  ['popvector-unnormalised', 'modules/ccnlib.js', 'length: tot>1e-9 ? Math.hypot(cx,cy)/tot : 0', 'length: Math.hypot(cx,cy)', 'population-vector length not divided by the total rate'],
  ['besselI1-series', 'modules/ccnlib.js', 't*=(k*k)/(4*m*(m+1));', 't*=(k*k)/(4*m*m);', 'I1 series uses the I0 recurrence (a block no example uses)'],
  ['ww-noise-scale', 'modules/ccnlib.js', 'sN=p.sigma*sqrt(2/p.tauN)', 'sN=p.sigma*sqrt(1/p.tauN)', 'Wong-Wang noise SD off by sqrt(2) from the documented convention (stationary SD = sigma, as the paper text defines sigma^2)'],
  ['ww-gamma', 'modules/ccnlib.js', 'gamma:0.641,', 'gamma:0.5,', 'Wong-Wang gamma constant wrong'],
  ['sir-antidiffusion', 'examples.js', 'Itil=I[x]+p.D*(I[xl]+I[xr]-2*I[x])', 'Itil=I[x]-p.D*(I[xl]+I[xr]-2*I[x])', 'spatial coupling has the wrong sign'],
  ['sir-no-recovery-R', 'examples.js', 'nR[x]=R[x]+dt*rec;', 'nR[x]=R[x];', 'recovered compartment never fills (S+I+R not conserved)'],
  ['efficient-unwarped-like', 'modules/ccnlib.js', 'const z=(F[i]-mt)/sigma; L[i]=exp(-0.5*z*z);', 'const z=(xs[i]-mt)/sigma; L[i]=exp(-0.5*z*z);', 'likelihood ignores the efficient encoding'],
  ['efficient-disc-inverted', 'modules/ccnlib.js', 'd[i]= prior[i]>1e-9 ? 1/prior[i] : Infinity;', 'd[i]= prior[i]>1e-9 ? prior[i] : Infinity;', 'discrimination threshold proportional to p instead of 1/p'],
  ['causal-prior-swapped', 'modules/ccnlib.js', 'c=ciLikCommon(xv,xa,sv,sa,sp,mup)*pc, s=ciLikSeparate(xv,xa,sv,sa,sp,mup)*(1-pc);', 'c=ciLikCommon(xv,xa,sv,sa,sp,mup)*(1-pc), s=ciLikSeparate(xv,xa,sv,sa,sp,mup)*pc;', 'p_common and 1-p_common swapped'],
  ['causal-fused-no-prior', 'modules/ccnlib.js', 'return (xv*wv+xa*wa+mup*wp)/(wv+wa+wp); };', 'return (xv*wv+xa*wa)/(wv+wa); };', 'fused estimate ignores the spatial prior'],
  ['wm-mixpdf-guess', 'modules/ccnlib.js', 'let p=pT*vmPdf(err,0,kappa)+pGuess*(1/TWO_PI);', 'let p=pT*vmPdf(err,0,kappa)+pGuess*(1/PI);', 'guess floor doubled (mixture no longer integrates to 1)'],
  ['wm-kappaToSD', 'modules/ccnlib.js', 'return sqrt(-2*Math.log(R)); };', 'return sqrt(-Math.log(R)); };', 'circular SD off by sqrt(2)'],
  ['hopfield-energy-sign', 'modules/ccnlib.js', 'E -= 0.5*W[i*N+j]*s[i]*s[j]; return E; };', 'E += 0.5*W[i*N+j]*s[i]*s[j]; return E; };', 'Lyapunov energy has the wrong sign (rises during recall)'],
  ['hopfield-diag', 'modules/ccnlib.js', '{ if(i!==j) W[i*N+j] += p[i]*p[j]; }', '{ W[i*N+j] += p[i]*p[j]; }', 'self-connections not zeroed'],
  ['kuramoto-Kc', 'examples.js', 'const Kc=p.spread*Math.sqrt(8/Math.PI)', 'const Kc=p.spread*Math.sqrt(2/Math.PI)', 'critical coupling formula off by 2x'],
  ['kuramoto-no-r', 'modules/ccnlib.js', 'const d = omega[i] + K*r*Math.sin(psi - phases[i]);', 'const d = omega[i] + K*Math.sin(psi - phases[i]);', 'mean-field coupling drops the order parameter r'],
  ['belief-kernel', 'examples.js', 'const dd=ringD(i,j), w=Math.exp(-0.5*(dd/volK)*(dd/volK)); row[j]=w; z+=w;', 'const dd=ringD(i,j), w=Math.exp(-0.5*dd/volK); row[j]=w; z+=w;', 'transition kernel exponential instead of Gaussian'],
  ['belief-no-predict', 'examples.js', 'b=BF.predict(b, T); b=BF.update(b, Array.from(obsPmf(y,onS)));', 'b=BF.update(b, Array.from(obsPmf(y,onS)));', 'filter skips the predict step'],
  ['ring-kernel-width', 'modules/ccnlib.js', 'W[i*N+j] = Jpos*exp(-d*d/(2*sigma*sigma)) - Jneg;', 'W[i*N+j] = Jpos*exp(-d*d/(sigma*sigma)) - Jneg;', 'Mexican-hat width off by sqrt(2)'],
  ['retina-complex-even-only', 'examples.js', 'complex[t]=ev[t]*ev[t]+od[t]*od[t];', 'complex[t]=ev[t]*ev[t];', 'complex cell = even filter only (not phase invariant)'],
  ['vision-energy-even-only', 'examples.js', 'const e=ev[t]*ev[t]+od[t]*od[t]; en[t]=e;', 'const e=ev[t]*ev[t]; en[t]=e;', 'energy model drops the quadrature partner'],
  ['causalg-sweep', 'examples.js', 'sweep.push([c, (c*c)/(c*c + sig*sig)]);', 'sweep.push([c, c/(c + sig)]);', 'analytic confounding bias formula wrong'],
  ['causalg-do-keeps-backdoor', 'examples.js', 'const x=-3+6*rng(), U=g(), M=wXM*x+sig*g()', 'const U=g(), x=wUX*U+sig*g(), M=wXM*x+sig*g()', 'do(X) does not cut U->X (intervention = observation)'],
  ['attention-abs', 'examples.js', 'const score=(i,j,temp)=>(-contentW*(type[i]-type[j])*(type[i]-type[j]) - p.posBias*Math.abs(i-j))/temp;', 'const score=(i,j,temp)=>(-contentW*Math.abs(type[i]-type[j]) - p.posBias*(i-j)*(i-j))/temp;', 'score uses |type| and squared distance (not the stated equation)'],
  ['attention-out-unweighted', 'examples.js', 'let o=0; for(let j=0;j<N;j++) o+=row[j]*value[j]; out.push(o);', 'let o=0; for(let j=0;j<N;j++) o+=value[j]/N; out.push(o);', 'output ignores the attention weights'],
  ['pomdp-no-continuation', 'examples.js', 'QOL:(1-b)*rSafe+b*rTiger+gamma*Vat(V,0.5), QOR:b*rSafe+(1-b)*rTiger+gamma*Vat(V,0.5) }; };', 'QOL:(1-b)*rSafe+b*rTiger, QOR:b*rSafe+(1-b)*rTiger }; };', 'opening a door has no continuation value'],
  ['pomdp-bayes-wrong', 'examples.js', 'b = hearTL ? b*a/pHL : b*(1-a)/(1-pHL); traj.push(b); }', 'b = hearTL ? b+0.1*(1-b) : b-0.1*b; traj.push(b); }', 'episode belief update is not Bayes'],
  ['wilson-wII-sign', 'modules/ccnlib.js', 'dI=(-s.I + S(p.wIE*s.E - p.wII*s.I + p.Q))/p.tauI;', 'dI=(-s.I + S(p.wIE*s.E + p.wII*s.I + p.Q))/p.tauI;', 'I self-inhibition has the wrong sign'],
  ['wilson-tau', 'examples.js', 'theta:4, k:1, tauE:1, tauI:2}', 'theta:4, k:1, tauE:1, tauI:1.5}', 'inhibitory time constant changed'],
  ['mha-no-average', 'examples.js', 'nv[i]=s/H; }', 'nv[i]=s; }', 'heads summed, not averaged (values blow up with depth)'],
  ['npdf-norm', 'engine.js', 'const npdf = (x,mu,s)=>Math.exp(-0.5*((x-mu)/s)*((x-mu)/s))/(s*Math.sqrt(2*Math.PI));', 'const npdf = (x,mu,s)=>Math.exp(-0.5*((x-mu)/s)*((x-mu)/s))/(s*Math.sqrt(Math.PI));', 'normal pdf does not integrate to 1'],
  ['gaussian-var', 'engine.js', 'return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*rng()); }', 'return Math.sqrt(-1.6*Math.log(u))*Math.cos(2*Math.PI*rng()); }', 'gaussian() has variance 0.8 (every noise source 10% too quiet)'],
  ['rng-const-default', 'examples.js', "{name:'sigma_m', label:'Sensory noise σ_m', min:0.1, max:2.5, step:0.01, default:0.9},", "{name:'sigma_m', label:'Sensory noise σ_m', min:0.1, max:2.5, step:0.01, default:1.9},", 'a shipped default silently changed'],
  ['param-renamed', 'examples.js', "{name:'cueFlip', label:'Cue corruption (fraction flipped)', min:0, max:0.5, step:0.01, default:0.18},", "{name:'cueFlip', label:'Cue corruption (fraction flipped)', min:0, max:0.9, step:0.01, default:0.18},", 'a slider range silently changed'],
  ['plotjs-histify-offbyone', 'plot.js', 'const k=Math.floor((v-lo)/bw); if(k>=0&&k<n) counts[k]++; }', 'const k=Math.floor((v-lo)/bw)+1; if(k>=0&&k<n) counts[k]++; }', 'the real histogram helper bins one bin to the right'],
  ['plotjs-syntax-error', 'plot.js', "global.Plot = { make, setup, TH, FONT_SCALE, applyTheme, histify, nearestY, niceTicks, ramp, RAMPS };", "global.Plot = { make, setup, TH, FONT_SCALE, applyTheme, histify, nearestY, niceTicks, ramp, RAMPS ;", 'plot.js does not even parse'],
  ['indexhtml-broken', 'index.html', "buildModelTabs(); setModel(startModel, startLens); }", "buildModelTabs(); setModel(startModell.x, startLens); }", 'the toolbox throws on load'],
  ['bundle-no-escape', 'bundle.mjs', "js.replace(/<\\/(script)/gi, '<\\\\/$1')", "js", 'the bundler no longer escapes a closing script tag inside a script (the page would be cut short)'],
  ['bundle-keeps-src', 'bundle.mjs', "if (!src) return `<script>${escScript(inline)}</script>`;", "return all;", 'the bundler leaves the script references in place (the one page would need its sibling files)'],
  ['view-blank', 'examples.js', "g.line(d.fI,{color:T.accent,width:2}); g.points(d.fI,{color:T.accent,r:2.4}); g.vline(d.I,{color:T.pos,dash:[5,4],label:'current I'});", "", 'the f-I view draws axes but no data'],
  ['question-expect-false', 'examples.js', "{text:'Fewer errors, slower decisions', expect:[{metric:'err', change:'down'}, {metric:'rt', change:'up'}]}", "{text:'Fewer errors, slower decisions', expect:[{metric:'err', change:'up'}, {metric:'rt', change:'up'}]}", 'the answer of a question claims the error rate rises where the simulation makes it fall'],
  ['metric-not-a-number', 'examples.js', "about:'Spikes per second, averaged over the repeats.', value:d=>d.rate}", "about:'Spikes per second, averaged over the repeats.', value:d=>d.nosuch}", 'a metric reads a field simulate() does not return'],
  ['metric-share-inverted', 'examples.js', "value:d=>d.n1+d.n2 ? 100*d.n1/(d.n1+d.n2) : null}", "value:d=>d.n1+d.n2 ? 100*d.n2/(d.n1+d.n2) : null}", 'the share of trials pool 1 wins counts pool 2'],
  ['metric-theory-wrong', 'examples.js', "theory:p=>100/(1+Math.exp(2*ddmRatio(p)))}", "theory:p=>100/(1+Math.exp(ddmRatio(p)))}", 'the theory shown beside the error rate drops the factor 2'],
  ['preset-twin', 'examples.js', "{name:'Easy, c′ = 25%', params:{coh:25, Jc:0.0497, sigma:0.02}", "{name:'Easy, c′ = 25%', params:{coh:0, Jc:0.0497, sigma:0.02}", 'two presets with different names give the same state'],
  ['when-unknown-control', 'examples.js', "{name:'refrac', label:'Refractory period (toggle)', type:'bool', default:true},", "{name:'refrac', label:'Refractory period (toggle)', type:'bool', default:true, when:{nosuch:1}},", 'a control is shown only while a control that does not exist has a value'],
  ['plane-saddle-missed', 'modules/ccnlib.js', "'degenerate' : det<0 ? 'saddle' : abs(tr)", "'degenerate' : abs(tr)", 'the phase-plane fixed points are never classed as saddles'],
  ['attractor-one-trial', 'examples.js', "ATTRACTOR_TRIALS=100,", "ATTRACTOR_TRIALS=1,", 'the attractor example runs one trial, so its shares and mean times are of one trial'],
  ['expect-cannot-fail', 'examples.js', "expect:{metric:'total', near:0, within:3}}", "expect:{metric:'total', near:0, within:1e12}}", 'the answer of a question expects a metric to end within 1e12 of a value, which no result can miss'],
  ['question-changes-nothing', 'examples.js', "answer:0, set:{N:8},", "answer:0, set:{N:4},", 'a question sets a control to the value it starts from'],
  ['answer-moved', 'examples.js', "answer:0, lens:'sim', set:{z:2},", "answer:2, lens:'sim', set:{z:2},", 'the answer of a question points at an option the simulation contradicts'],
  ['wrong-option-holds', 'examples.js', "{text:'Fewer errors, faster decisions', expect:[{metric:'err', change:'down'}, {metric:'rt', change:'down'}]}, {text:'More errors, slower decisions'", "{text:'Fewer errors, faster decisions', expect:{metric:'err', change:'down'}}, {text:'More errors, slower decisions'", 'an option marked wrong claims only what the simulation does'],
  ['expect-on-the-question', 'examples.js', "answer:0, set:{pGuess:0.4},", "answer:0, set:{pGuess:0.4}, expect:{metric:'near', change:'down'},", 'an expect written on the question, where no option is tied to it'],
  ['when-cycle', 'examples.js', "{name:'tau', label:'Membrane τ', min:5, max:40, step:1, default:20, unit:'ms'},\n        {name:'reps', label:'Repeats (raster)', min:5, max:60, step:1, default:30, int:true},", "{name:'tau', label:'Membrane τ', min:5, max:40, step:1, default:20, unit:'ms', when:{reps:6}},\n        {name:'reps', label:'Repeats (raster)', min:5, max:60, step:1, default:30, int:true, when:{tau:21}},", 'two controls that each show only once the other has been moved'],
  ['when-empty-list', 'examples.js', "{name:'reps', label:'Repeats (raster)', min:5, max:60, step:1, default:30, int:true},", "{name:'reps', label:'Repeats (raster)', min:5, max:60, step:1, default:30, int:true, when:{refrac:[]}},", 'a control shown at none of the values of another'],
  ['when-off-step', 'examples.js', "{name:'refrac', label:'Refractory period (toggle)', type:'bool', default:true},", "{name:'refrac', label:'Refractory period (toggle)', type:'bool', default:true, when:{tau:20.5}},", 'a control shown at a value the slider of the other cannot stop at'],
  ['preset-twin-hidden', 'examples.js', "{name:'reps', label:'Repeats (raster)', min:5, max:60, step:1, default:30, int:true},\n        {name:'refrac', label:'Refractory period (toggle)', type:'bool', default:true},\n      ],", "{name:'reps', label:'Repeats (raster)', min:5, max:60, step:1, default:30, int:true, when:{refrac:false}},\n        {name:'refrac', label:'Refractory period (toggle)', type:'bool', default:true},\n      ],\n      presets:[{name:'One', params:{I:0.2, reps:10}}, {name:'Two', params:{I:0.2, reps:20}}],", 'two presets that differ only in a control hidden in both'],
  ['param-named-seed', 'examples.js', "{name:'tau', label:'Membrane τ', min:5, max:40, step:1, default:20, unit:'ms'},", "{name:'tau', label:'Membrane τ', min:5, max:40, step:1, default:20, unit:'ms'},\n        {name:'seed', label:'Seed', min:0, max:9, step:1, default:3},", 'a parameter named seed, which a link with a pinned result cannot tell from the pinned seed'],
  ['metric-nan-inside', 'examples.js', "about:'Spikes per second, averaged over the repeats.', value:d=>d.rate}", "about:'Spikes per second, averaged over the repeats.', value:(d,p)=>(p.tau>10 && p.tau<16) ? NaN : d.rate}", 'a metric that is not a number between the ends of a control'],
  ['plane-centre-unstable', 'modules/ccnlib.js', "abs(tr)<=PLANE.zero*rate ? 'centre' : ", "", 'a centre of the phase plane is called unstable'],
  ['plane-degenerate-missed', 'modules/ccnlib.js', "!(abs(det)>PLANE.zero*rate*rate) ? 'degenerate' : ", "", 'a line of fixed points is reported as stable points'],
  ['plane-absolute-tolerance', 'modules/ccnlib.js', "if(Math.hypot(da/wx, db/wy)<=PLANE.tol){", "if(r<=PLANE.tol){", 'the fixed-point search uses an absolute tolerance, so a slow flow loses its fixed points'],
  ['plane-degenerate-too-eager', 'modules/ccnlib.js', "edge:1e-6, zero:1e-8 };", "edge:1e-6, zero:1e-5 };", 'a node whose two rates differ two-million-fold is called degenerate'],
  ['plane-residual-against-fastest-rate', 'modules/ccnlib.js', "if(Math.hypot(da/wx, db/wy)<=PLANE.tol){", "if(r<=PLANE.tol*rate){", 'a point where a slow drift is small beside a fast rate is taken for a fixed point'],
  ['plane-global-tolerance', 'modules/ccnlib.js', "if(!(abs(det)>PLANE.flat*rate*rate)) break;", "if(!(abs(det)>PLANE.flat*1e12)) break;", 'the fixed-point search gives up wherever the flow is slow, so a slow flow loses fixed points'],
  ['question-sets-hidden-control', 'examples.js', "{name:'I', label:'Input current I (condition)', min:0, max:0.8, step:0.005, default:0.35, unit:'nA'},", "{name:'I', label:'Input current I (condition)', min:0, max:0.8, step:0.005, default:0.35, unit:'nA', when:{refrac:false}},", 'a question changes a control that is hidden when its answer is shown'],
];
const A = args();
const SRC = path.resolve(A.opt('--template') || DEFAULT_TEMPLATE);
const PW = A.opt('--pw') ? path.resolve(A.opt('--pw')) : null;
const ONLY = A.opt('--only') ? A.opt('--only').split(',') : null;
const JOBS = Math.max(1, +(A.opt('--jobs') || Math.min(8, os.availableParallelism ? os.availableParallelism() : 4)));
const HERE = path.dirname(fileURLToPath(import.meta.url));
const strip = s => s.replace(/\x1b\[[0-9;]*m/g, '');
const run = (cmd, argv, opts) => new Promise(res => { const c = spawn(cmd, argv, { ...opts, stdio: ['ignore', 'pipe', 'pipe'] }); let out = '', err = '';
  c.stdout.on('data', d => out += d); c.stderr.on('data', d => err += d);
  const t = setTimeout(() => c.kill('SIGKILL'), 300000); c.on('close', code => { clearTimeout(t); res({ status: code, out, err }); }); });

async function probe([id, file, find, repl, what]) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-mut-'));
  try {
    fs.cpSync(SRC, dir, { recursive: true });
    const fp = path.join(dir, file); const src = fs.existsSync(fp) ? fs.readFileSync(fp, 'utf8') : '';
    const n = src.split(find).length - 1;
    if (n !== 1) return { id, what, layer: 'SKIP', detail: `find matched ${n}x in ${file}` };
    fs.writeFileSync(fp, src.replace(find, () => repl));
    const g = await run('node', ['validate.mjs'], { cwd: dir });
    if (g.status !== 0) { const failed = strip(g.out).split('\n').filter(l => l.includes('FAIL')).map(l => l.trim().slice(0, 120)); const crash = strip(g.err).split('\n').find(l => /Error/.test(l));
      return { id, what, layer: 'gate', detail: failed[0] || (crash ? 'threw: ' + crash.trim().slice(0, 110) : `exit ${g.status}`) }; }
    const b = await run('node', [path.join(HERE, 'baseline.mjs'), '--check', '--template', dir], {});
    if (b.status !== 0) return { id, what, layer: 'baseline', detail: (strip(b.out).split('\n')[1] || strip(b.err).split('\n').find(l => /Error/.test(l)) || '').trim().slice(0, 120) };
    if (PW) { const s = await run('node', [path.join(HERE, 'smoke.mjs'), '--quick', '--pw', PW, '--template', dir], {});
      if (s.status !== 0) return { id, what, layer: 'smoke', detail: (strip(s.out).split('\n').find(l => /FAIL/.test(l)) || '').trim().slice(0, 120) }; }
    return { id, what, layer: 'SURVIVED', detail: '' };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

const list = MUTATIONS.filter(m => !ONLY || ONLY.includes(m[0]));
const rows = new Array(list.length); let next = 0;
await Promise.all(Array.from({ length: JOBS }, async () => { while (next < list.length) { const i = next++; rows[i] = await probe(list[i]); } }));

const count = l => rows.filter(r => r.layer === l).length;
const label = { gate: 'killed by the gate', baseline: 'killed by the baseline', smoke: 'killed by the smoke', SURVIVED: 'SURVIVED', SKIP: 'SKIPPED' };
for (const r of rows) console.log(`${label[r.layer].padEnd(23)} ${r.id.padEnd(28)} ${r.what}${r.detail ? '\n' + ' '.repeat(25) + '-> ' + r.detail : ''}`);
const gate = count('gate'), base = count('baseline'), smoke = count('smoke'), surv = count('SURVIVED'), skip = count('SKIP');
console.log(`\n${rows.length} mutations: ${gate} killed by validate.mjs, ${base} more by the baseline${PW ? `, ${smoke} more by the browser smoke` : ''}, ${surv} survived, ${skip} skipped`);

let bad = 0; const need = (ok, msg) => { if (!ok) { bad++; console.log('FAIL ' + msg); } };
need(skip === 0, `${skip} mutation(s) no longer match the source — update the table`);
if (!ONLY) {
  need(rows.length === THRESHOLDS.total, `expected ${THRESHOLDS.total} mutations, ran ${rows.length}`);
  need(gate >= THRESHOLDS.gateMin, `the gate alone must kill at least ${THRESHOLDS.gateMin} (killed ${gate})`);
  need(gate + base >= THRESHOLDS.gateBaselineMin, `gate + baseline must kill at least ${THRESHOLDS.gateBaselineMin} (killed ${gate + base})`);
  if (PW) need(gate + base + smoke >= THRESHOLDS.allWithSmoke, `gate + baseline + smoke must kill all ${THRESHOLDS.allWithSmoke} (killed ${gate + base + smoke})`);
}
process.exit(bad ? 1 : 0);
