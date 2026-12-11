# ccn-sim template

A self-contained, **no-build** interactive model explorer. Open `index.html` (double-click,
or `python3 -m http.server` if your browser blocks `file://` scripts). Move a slider and the
simulation re-runs; the result is shown in **views the model defines** — there is no fixed
graphic or axis.

Ships with twenty-one examples spanning the model SCALES (behavioural, single-neuron, sensory, network,
macro) and every idiom, so you can see the range. Each model is replicated and shown from the angles
that fit its class; the payoff is comparing what changes across parameters and model choices.
- **Drift-diffusion decision** *(lens switch)* — the angles: one update (drift plus noise), one trial
  walking to a bound, and the RT histogram over many trials.
- **Decision: integrate vs one sample** *(toggle + heatmap)* — compare two models via a toggle: a
  speed-accuracy overlay, a metric heatmap over a (drift, noise) grid, and metric bars.
- **Attractor network — decision** *(lens switch)* — structure first: the circuit wiring and E/I,
  then one pool's input, winner-take-all dynamics, and the (S1, S2) flow-speed map
  (dark = slow, near a fixed point: the two attractors and the saddle between them).
- **Epidemic (spatial SIR)** *(lens switch)* — a macro model: a space-time kymograph, the S/I/R
  curves, and peak prevalence vs R0 (the epidemic threshold).
- **Early vision — orientation** *(lens switch)* — an image-input model: the grating image, oriented
  Gabor energy channels re-representing it, and the orientation tuning with the decoded angle.
- **Spiking neuron (LIF)** *(lens switch)* — a V(t) trace to threshold, a spike raster over repeats,
  and the f-I transfer curve, with a refractory-period **toggle**.
- **Reinforcement learning (RW)** *(lens switch)* — one Rescorla-Wagner update (δ = r − V), the value
  learning curve, and curves across learning rates α.
- **Bayesian observer** *(continuous)* — prior, likelihood, posterior on a stimulus axis, an
  estimate-vs-true central-tendency curve (with an SD ribbon), and a trial-to-trial prior update.
- **Efficient-coding observer** *(process mode)* — step through prior, warped encoding F(θ),
  measurement, skewed likelihood, posterior, estimate, and bias vs discriminability (Wei & Stocker).
- **Causal inference** *(process mode)* — cues, hypothesis likelihoods, p(C=1), branch estimates,
  and combine, with the ventriloquism bias (Körding et al.).
- **Working-memory recall** *(process mode)* — allocate, encode on a feature wheel, probe, recall,
  accumulate the error histogram, and decompose into target / swap / guess (Bays & Husain).
- **Hopfield memory (Hebbian)** *(lens switch)* — structure first: the weight matrix, the stored
  patterns, a corrupted cue settling into an attractor, and recall accuracy vs load (the capacity cliff).
- **Kuramoto oscillators** *(lens switch)* — the frequency spread and coupling, phases synchronising on
  a circle, and the order parameter r vs coupling K (the synchronization transition).
- **Belief tracking (Bayes filter)** *(lens switch)* — the transition and observation model, the belief
  distribution tracking a hidden state over time, and tracking error vs observation noise.
- **Ring attractor** *(lens switch)* — the Mexican-hat connectivity, a bump that persists after the cue
  (working memory), the decoded heading holding the cue, and bump width vs the E/I balance.
- **Retina → V1 (layered vision)** *(lens switch)* — architecture first: the layer stack and receptive
  fields, the image transformed stage by stage, the RF profiles, and output vs the horizontal-cell surround.
- **Causal graph — intervention** *(lens switch)* — a Pearl-style DAG: the graph (a confounder behind
  X and Y), the observed (confounded) association, do(X) vs what you see, and the gap vs confounding.
- **Self-attention (transformer)** *(lens switch)* — the attention matrix (who attends to whom), how a
  token’s output mixes the values, and attention sharpness (entropy) vs softmax temperature.
- **POMDP — the tiger (value iteration)** *(lens switch)* — the reward and observation structure, the
  value function over belief with the listen / open policy regions, a belief-updating episode, and
  caution vs the penalty.
- **Wilson–Cowan E/I (oscillation)** *(lens switch)* — the excitatory–inhibitory circuit, the E and I
  rates oscillating with the phase-plane limit cycle, and oscillation amplitude vs drive (the
  bifurcation).
- **Multi-head attention (heads + layers)** *(lens switch)* — each head's attention matrix (content,
  previous-token, local), how stacking layers mixes the sequence, and sharpness vs temperature.

The process-mode models use `stages` instead of `anim`: the transport becomes a step-by-step stepper
and views read `ui.stage`/`ui.stageKey`. `g.flow(ui.stages, ui.stage)` draws the pipeline strip.

## Files
- `plot.js` — tiny canvas charting helper (`Plot`): `frame`, `line`, `band`, `bars`, `heat`,
  `raster`, `vline`, `flow` (process strip), … Each view defines its own axes. Global helpers:
  `Plot.histify`, `Plot.nearestY(points, x)`, `Plot.ramp(from, to)`, `Plot.RAMPS`, `Plot.TH`.
  Rarely edited.
- `engine.js` — pure math: RNG + the `MODELS` registry. **Your models go here; this is what you edit.**
- `engine.checks.mjs` — the analytic checks for your models (empty; see "Write its check").
- `examples.js` + `examples.checks.mjs` — the worked examples and their checks. Optional: delete both
  files and the `examples.js` script line in `index.html` to ship only your own models.
- `index.html` — the toolbox: sliders from the schema, the simulate-on-change loop, the
  play/scrub transport (or a step-by-step stage stepper for `stages` models), and the view grid. You
  do not edit it. Link a screen with `index.html#<model>-<lens>`; add `?p.<name>=<value>&seed=<seed>`
  to open with given parameters (the **Copy link** button writes that link for you). See "Using
  the page" below for Pin, Sweep, presets, the value readout and saving a view or the data.
- `modules/ccnlib.js` — optional reusable library (`CCNLIB`: `sde, bayes, neuron, decision, rl, psy,
  efficient, causal, wm, network, osc, belief, vision, attn, plane`) of canonical building blocks you compose inside `simulate()`.
- `page.mjs` — reads the script tags of `index.html` the way the browser does; shared by the gate and
  the bundler.
- `validate.mjs` — the gate. `node validate.mjs` loads what `index.html` loads and checks every model:
  schema, a deterministic `simulate()`, every view drawn through the real `plot.js` at defaults and at
  every control's min and max, an analytic check tied to the science, and the `ccnlib` blocks.
  `--snapshot f.json` / `--against f.json` lock your own model's numbers before a refactor.
- `bundle.mjs` — optional, and never needed to run or edit the app. `node bundle.mjs` writes the
  whole app as ONE self-contained page (`bundle.html`: the style and every script inlined, no file
  beside it, no external resource). See "Share it as one page" below.

## Add your model — one registry entry

In `engine.js`, add an entry to `MODELS` and its id to `MODEL_ORDER`. Your models come first in the
tab order; the examples follow. Give yours an id no example uses: one that matches an example's
(`lif`, `ddm`, ...) hides that example and its check, and the gate warns.

A minimal entry, ready to paste into `MODELS`:

```js
    mymodel: {
      id:'mymodel', name:'My model',
      blurb:'one line: what this model is',
      note:'the key effect to look for when a slider moves',
      params:[ {name:'gain', label:'Gain', min:0, max:5, step:0.01, default:1} ],
      simulate:(p, env)=>{
        const curve=[]; for(let i=0;i<=100;i++){ const x=i/10; curve.push([x, 1-Math.exp(-p.gain*x)]); }
        return { curve };
      },
      views:[ { title:'response', draw:(g, d, ui)=>{
        g.frame({ x:[0,10], y:[0,1], xlabel:'input', ylabel:'response', title:'saturating response' });
        g.line(d.curve, { color:g.TH.accent, width:2 });
      } } ],
    },
```

- `simulate(p, env)` runs the whole simulation and returns any data the views need;
  `env = { rng, seed, params }`, with `rng` seeded from the seed field, so runs are reproducible.
- Each view owns its axes: `draw(g, data, ui)` calls `g.frame` and the primitives.
  `ui = { head, playing, params, frac, stage, stageKey, stages, nStages }`.
- A sequential model adds ONE of `anim:{ length:(p, data)=>N }` (a continuous playhead, `ui.head`
  in `[0, N]`) or `stages:(p, data)=>[ {key, name, about}, … ]` (a step-by-step stepper,
  `ui.stage` / `ui.stageKey`).
- `makeRNG`, `gaussian`, `trialRng`, `npdf`, `runChunks` are on `SIM`; `Plot.*` (helpers, theme,
  `histify`) is global in views. A script loaded after `engine.js` can add models with
  `SIM.register(models, order)`; the first model registered under an id keeps it.

Reload `index.html`: the model appears as a tab with sliders generated from `params`.

## Say where the model comes from

A model built from a paper declares its source. The page then shows the citation, the equations
with their references and a tag on each parameter, and the gate holds the model to it.

```js
      params:[ {name:'gain', label:'Gain', min:0, max:5, step:0.01, default:1, from:'paper: Table 1, p. 4'} ],
      source:{ cite:'Author, A. (2020). Title. Journal, 1(2), 3–4.', doi:'10.0000/example',
        equations:[ {text:'y = 1 − exp(−g·x)', ref:'Eq. 1, p. 3'} ],
        deviations:['The time step (1 ms) is a choice of this app.'] },
      presets:[ {name:'Paper', params:{gain:1}, note:'Fig. 1'}, {name:'High gain', params:{gain:4}} ],
```

- `from` is `'paper: <where>'`, `'assumed: <why>'` or `'inferred: <how>'`. With a `source`, every
  parameter needs one, and `'paper'` must say where.
- `presets` are named states shown as buttons above the sliders; values must be in range. A preset
  is the defaults with its `params` on top, so it always gives the same screen, and its `note` is
  shown while it is lit. They work without a `source` too.
- `deviations` lists what differs from the source: a reduction, a chosen threshold, a time step.

## Give it numbers to read and questions to answer

```js
      metrics:[ {key:'err', label:'error rate', unit:'%', digits:1, about:'errors ÷ decided trials',
                 value:(d, p)=> d.decided ? 100*d.errors/d.decided : null,
                 theory:p=> 100/(1+Math.exp(2*p.A*p.z/(p.c*p.c)))} ],
      questions:[ {ask:'The bound z doubles. What happens to the error rate?',
                   options:[ {text:'It falls', expect:{metric:'err', change:'down'}},
                             {text:'It rises', expect:{metric:'err', change:'up'}},
                             {text:'It stays the same', expect:{metric:'err', change:'same', within:1}} ], answer:0,
                   set:{z:2}, lens:'sim', why:'A wider bound needs more evidence, so noise alone reaches the wrong one less often.'} ],
```

- A `metric` is one number of the whole run (`null` where it does not apply). The page prints the
  metrics above the views, as `pinned → now` beside a pinned result, and as a chart against the
  swept parameter. `theory` is the closed form, shown beside the simulated value.
- A `question` is answered before the result is shown: the page pins the starting state (the
  defaults, with `from` on top), applies `set` and shows `why`. An option is a text, or
  `{text, expect}` with the change it claims: the named metric goes `up` or `down`, stays the
  `same` (`within`) or ends `near` a value (`within`). The gate checks on eight seeds, the page's
  default seed first (`node validate.mjs --seeds 300` tries more), that the simulation does what
  the answer's option claims and not what another option claims, so a wrong answer key fails the
  gate. It also fails a `set` that leaves a control where the question starts or names a control
  that is hidden when the answer is shown, and a `near` or `same` band that no state of the model
  can miss. If the reader's own seed misses the answer's
  `expect`, the answer says so and names the seed.
- `when:{rule:1}` on a parameter shows its control only while the control `rule` has that value.
  The gate fails a `when` no reader can meet: an empty list, a value the other slider does not stop
  at (unless a default or a preset gives it), or two controls that wait for each other. A parameter cannot be named `seed`.

## Write its check

`engine.checks.mjs` exports a table keyed by model id; each entry runs when that model is
registered. A model without a check is a counted warning, not a failure: a vacuous check written to
silence the gate is worse than none. Tie the check to the science: a closed form, a conservation
law, a limit, or an independent re-computation. The check for the entry above:

```js
  mymodel(t) {
    const p = t.def('mymodel'), d = t.sim('mymodel', {}, 'check');
    const worst = Math.max(...d.curve.map(([x, y]) => Math.abs(y - (1 - Math.exp(-p.gain * x)))));
    t.ok(worst < 1e-12, 'the curve equals 1 − exp(−gain·x)');
    const flat = t.sim('mymodel', { gain: 0 }, 'check');
    t.ok(flat.curve.every(q => q[1] === 0), 'gain 0 gives no response');
  },
```

| Toolkit `t` | |
|---|---|
| `t.sim(id, overrides, seed)` | run `simulate()` at defaults + overrides, synchronously |
| `t.def(id)` | the default parameters |
| `t.ok(condition, text)` | record one PASS / FAIL line |
| `t.target(label, paperValue, measured, tolerance, where)` | compare a number from the source with the simulator; one row in the fidelity report |
| `t.rel(a, b)` | relative difference `|a−b| / |b|` |
| `t.env(seed)` | a fresh `{ rng, seed, params, batch:false }` |
| `t.has(id)` | whether a model with that id is registered |
| `t.info(text)` | an informational line |
| `t.SIM`, `t.Plot`, `t.L` | the engine, the plot helper, `CCNLIB` |

Then run `node validate.mjs`. `examples.checks.mjs` holds the checks for the worked examples.

A model with a `source` must have a check, or the gate fails; if the check has no `t.target`, the
gate warns that no number from the source is checked. `node validate.mjs --report` also writes
`FIDELITY.md`: per sourced model the equations and where they are, the parameter table with
provenance, each number from the source beside the simulator's, the deviations, and a status:

| Status | Meaning |
|---|---|
| `VERIFIED` | the whole gate passes for the model and every number checked against the source is within tolerance |
| `NOT VERIFIED` | anything in the gate fails for the model: schema, simulate, drawing, a parameter extreme, a check or a target |
| `INCONCLUSIVE` | nothing fails, and no number from the source was measured on this model's `simulate()`: a check that does not exist is not a passing check |

Assumed or inferred values and declared deviations are listed under "Open (needs a person)". They
do not change the status; someone has to decide whether they are acceptable.

Run the gate after the last edit: output from before an edit is not evidence for the files as they
are now. The gate is deterministic, so running it again without a change shows nothing new.

Do not loosen or delete a check to make the gate pass. A failing target means the model, the
transcription or the target is wrong.

## Using the page

| Control | What it does |
|---|---|
| Sliders | re-run the model; the playhead stays where it is |
| ● and ↺ on a field | the value differs from its default; ↺ puts it back |
| Preset buttons | set a named state (the defaults with the preset's values), for example the paper's values; its note shows underneath |
| The metric strip | the numbers of this run, each with its closed-form value where the model gives one; `pinned → now` while a result is pinned |
| **Predict, then check** | pick an answer first; the page then pins the state before the change, applies the change and explains it |
| **sweep** on a field | show every view at several values of that control, side by side on the same axes (four panes), and each metric against it. Type other values in the bar (`0.6, 1, 1.6` or `0:0.25:2`, at most twelve; a longer list is refused with a step that fits), or use the presets' values. The model is not run at the swept control's own value, and **sweep off** in the bar ends the sweep, also when the swept control has since been hidden. On a toggle or a choice it compares the options. A model that takes long fills the panes one at a time; a pane that waits is dimmed and tagged "not updated yet", and a new slider move drops the runs still waiting |
| **Pin** | keep the current result beside the live one, on the same axes, with a line naming what changed |
| | Curves and histograms share axes and bar scale. Rasters, heatmaps, images and category bars keep each pane's own axes |
| **New sample** | draw again with a new seed and the same parameters |
| Hover a plot | read the x and y values under the pointer, the value of a heatmap cell, the height of a histogram bar, or the exact point of a sweep chart |
| **Copy link** | a link to this screen: model, lens, parameters, seed, playhead, text size, a pinned result, a sweep and its values |
| **PNG** on a view | save that view (with its pinned or swept panes) as an image |
| **Save data** | a JSON file with the model, parameters, seed, source, metrics and the simulated data (and those of each pinned or swept pane). During a sweep it names the swept control and holds the panes and the sweep points, not a result at that control's own value |
| Space, ← →, Home, End | play or pause, step, jump (not while a field has focus; click a plot first) |
| **Text size** | scale every plot label, the metric strip, the pane tags and the readouts, for talks |

## Heavy screens — `runChunks`

When a screen needs many trials, run them in animation frames so the page never freezes:

```js
simulate:(p, env)=>{
  const d = { perCond:[…], loading:true };
  const doItem = k => { /* one item */ if(k===total-1) d.loading=false; };
  if(env.batch===false){ for(let k=0;k<total;k++) doItem(k); }
  else SIM.runChunks(total, doItem, 'sweeping conditions');
  return d;
}
```

`simulate()` returns at once; the loading overlay shows progress, a newer slider move cancels the
run, and after the last chunk the lens is bound again and drawn. A throw in a later chunk is shown
where the plots would be. In Node, and with `env.batch===false`, the items run synchronously.

## `CCNLIB` conventions

All times are in seconds. Every function is free-standing (no `this`), so destructuring works.
Randomness comes in as an argument `g`: `sde`, `bayes`, `efficient`, `neuron` and `decision` expect a
**Gaussian** `g = ()=>SIM.gaussian(rng)`; the `wm` samplers (`vmSample`, `mixtureRecall`) and
`causal`'s probability matching expect a **uniform** `g = ()=>rng()`. Passing the wrong one gives
wrong-shaped draws, not an error. The step functions (`lifStep`, `izhStep`, `wwStep`, `qUpdate`,
`hopfieldStep`) update the state object they are given.

## Links

| Link | Opens |
|---|---|
| `#<model>` or `#<model>-<lens>` | that model and lens; rewritten as you navigate |
| `?model=&lens=&head=&still=1&text=` | the opening model, lens, playhead, frozen last frame, text size |
| `?seed=&p.<name>=<value>` | the RNG seed and any parameter of that model. An `enum` takes its option index (what **Copy link** writes) or its label; a label made of digits is read as an index when it is one |

## Share it as one page

The folder already works as it is: open `index.html`, or copy the folder. When one file is easier
to hand over, run the bundler (plain Node, no install):

```bash
node bundle.mjs --title "Drift Diffusion Lab"                 # bundle.html, a fragment for a host that wraps pages
node bundle.mjs --standalone --out explorer.html              # a complete document: open it, or send it as one file
```

- The default output is a **fragment**: one `<title>`, the style, the markup and the scripts, with
  no doctype, `<html>`, `<head>` or `<body>`. That is the form a host that wraps pages expects, for
  example a Claude Artifact (private until you share it). `--standalone` adds the wrapper, so the
  file opens correctly on its own.
- `--title` is the page's name: two to four words, no explanation after a dash or colon. Without it
  the bundler uses `SIM.APP.title` if it fits, else a neutral default.
- It bundles what `index.html` loads. Delete the `examples.js` script line first if the page should
  hold only your own models (roughly 240 KB with the 21 examples and 90 KB without them, before your
  own models; `node bundle.mjs` prints the exact size).
- A hosted page passes only a plain `#name` through its link, so link a screen with `#<model>` or
  `#<model>-<lens>`. Inside a host frame the **Copy link** button is hidden, because the frame's own
  address is not the link to share; use the host's share link.
- `node validate.mjs` checks the bundle too (one page, no file or host reference, scripts parse).

See the `ccn-sim` skill (`references/plotting.md`, `references/architecture.md`) for the
full helper API and view recipes (distributions, tuning curves, trajectory+histogram,
spike rasters, heatmaps and flow fields, learning sequences, process pipelines).
