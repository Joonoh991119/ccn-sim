---
name: ccn-sim
description: >-
  Build a self-contained, no-build web simulator for a cognitive or computational
  neuroscience model: a slider per parameter (or a condition toggle) re-runs the simulation
  live, in views the MODEL defines, with no fixed graphic or axis. Covers Bayesian and
  ideal observers, neurons, drift-diffusion and other decision models, reinforcement
  learning, POMDPs, networks and attractors, oscillators, vision stacks and attention, and
  the same harness serves any other parameterised dynamical or Monte-Carlo model. Use it
  whenever the user wants a simulator or parameter explorer for a model of perception,
  decision, learning, memory or neural dynamics, "see how the result changes as I tune X",
  "turn these equations into something I can play with", a teaching demo, and when adding a model, a view or an animation to an existing ccn-sim
  app, even if they never say "GUI". When a paper or reference is handed over to be turned into a simulator,
  the paper-to-sim skill is the front door and drives this one.
---

# ccn-sim — interactive simulators for cognitive computational neuroscience models

## What you build, and the one idea

A single-page app for researchers: a **control rail** (a slider per parameter, generated from a
schema) and a **grid of views**. Moving any control re-runs the model and redraws the views, so the
researcher *sees how the result changes* and builds intuition by play.

**The toolbox imposes no visualisation.** Each model declares its own `views`, and each view draws
whatever is intuitive for that model (distributions, tuning curves, rasters, phase portraits, belief
simplices, eye traces) with a small plotting helper. The drift-diffusion "trajectory plus RT
histogram" is one recipe among many.

Implement the model's math **exactly** as given; never re-derive it from memory, because a
plausible-looking wrong equation is the failure nobody catches by eye. Surface any ambiguity instead
of guessing. Aim for a clean instrument, not a dashboard.

## The philosophy: replicate, illuminate from many angles, compare

The goal is not to pixel-match a paper's figures and not to force every model through one pipeline.
**Replicate the model faithfully, illuminate it from the angles natural to its class, and let the
user compare**, by moving sliders and switching models, the qualitative and quantitative differences
the choices produce.

- **Replicate** the equations as given; disclose any reduction honestly.
- **Show structure first** where there is structure (a network's connectivity, E/I and plasticity
  rule; a CNN's architecture), then how an input drives it.
- **Illuminate from the angles that fit the class.** An observer: measurement, likelihood, posterior,
  the per-trial input-to-output map, many-trial metrics. A decision model: one trial to a bound, and
  RT/accuracy histograms by condition. A neuron: short-window traces and the spike pattern. A network:
  single-cell and population activity, the representation, attractor dynamics. The per-class
  catalogue is `references/levels.md`.
- **Compare.** A parameter sweep drawn as coloured curves or a heatmap, and a model toggle, are the
  payoff. The `sweep` button on every control gives each model a one-parameter sweep for free, and a
  model that declares `metrics` gets each of them plotted against the swept parameter.
- **Teach.** A number the reader should take away is a declared `metric`, shown as text above the
  views. A thing the reader should work out is a declared `question`: they answer first, then the
  page shows the result before and after the change.
- **Check against the source.** The paper's figures and numbers are not the layout to copy; they
  are the evidence. A model built from a paper declares its `source`, says where each parameter
  comes from, and its check compares numbers from the paper with the simulator (`t.target`).

## Angles as first-class UI: `lenses`

A model declares its angles as **lenses**; the toolbox renders a lens switch and swaps the active
views and playhead per lens over the **same `simulate()` data** (no recompute on switch). Lens keys
and labels are free: name them for the model's own angles (`step`, `trial`, `simulation` for a
decision model; `architecture`, `input`, `transform`, `readout` for a vision model; `structure`,
`dynamics`, `landscape` for a network).

```js
lenses: {
  trial: { label:'Trial', about:'one trial over time',
           anim:{length:(p,d)=>d.nSteps}, views:[ /* the trajectory / readout */ ] },
  sim:   { label:'Simulation', about:'many trials → the statistics; sweep a parameter to compare',
           anim:{length:(p)=>p.nTrials}, views:[ /* histogram / coloured curves */ ] },
}
```

Each lens is a `{label, about, views, anim?|stages?}` bundle. `simulate()` computes what every lens
needs once. A model may keep a single top-level `views`/`anim` when one angle suffices. Use lenses
for one model seen from several angles; use separate **screens** (models as tabs) for different
conditions or parts of a paper. The template's drift-diffusion model is the worked exemplar.

## The template: no build step

Copy `${CLAUDE_SKILL_DIR}/assets/template` into the user's folder. It opens by double-clicking
`index.html` (or `python3 -m http.server`): plain classic `<script>` tags, no bundler, no
`npm install`, no external resource at run time. Keep it that way; a generated app must never need
dev tooling to run or be edited.

```
index.html          the toolbox: sliders from each schema, simulate() on change, the playhead,
                    lens switch, links, Pin, Copy link. You do not edit it.
engine.js           yours. RNG + the MODELS registry (window.SIM), pure math, no DOM, runs in Node.
                    Your models go here and come first in the tab order.
engine.checks.mjs   yours. Analytic checks for your models, keyed by model id.
examples.js         the gallery: 21 worked examples, registered after yours. Read one as a recipe
                    for a model of the same class. Optional: delete it, examples.checks.mjs and
                    its <script> line (marked in index.html) to ship only your own models.
examples.checks.mjs the examples' analytic checks.
plot.js             the canvas helper (window.Plot): frame + primitives, nearestY, colour ramps.
modules/ccnlib.js    optional library (window.CCNLIB) of canonical building blocks to compose inside
                    simulate(); see the modelbook below.
validate.mjs        the gate: node validate.mjs.
bundle.mjs          optional: writes the whole app as one self-contained page (see "Deliver").
README.md           quick start for the copied app.
```

**Model ids.** An id of yours that equals an example's id (`lif`, `ddm`, `bayes`, `rl`, ... see
`MODEL_ORDER` in `examples.js`) hides that example: its tab and its analytic check are dropped and
the gate warns. Pick a distinct id unless replacing the example is the point.

**An older app.** Look before you extend one.
- `modules/mslib.js` in the folder means it was made by model-scope, before 2.0: its library is
  `MSLIB`, not `CCNLIB`. Use `MSLIB.*` in that app, and do not expect `source`, `presets`, Sweep or
  `--report` there.
- No `examples.js` and no `engine.checks.mjs` (every model sits in `engine.js`) means the layout
  before 1.22: its `validate.mjs` never reads `engine.checks.mjs`. Add the model to `engine.js`
  (`MODELS` and `MODEL_ORDER`) and write its check inside that app's `validate.mjs`. Pin, Copy link
  and `bundle.mjs` do not exist there; do not promise them.

Moving an old app to the current template is a separate job: ask the user first.

## The model contract: the one place you edit

Adding or altering a model is one declarative entry in `MODELS` in `engine.js` (plus its id in
`MODEL_ORDER`; the template README has a minimal entry to paste). A model is pure (no DOM, no globals), so the
same code runs in the browser and in the gate:

```js
mymodel: {
  id:'mymodel', name:'My model',
  blurb:'one plain-language sentence', note:'a key qualitative effect to point out',
  params: [ {name:'sigma', label:'Noise σ', min:0.1, max:3, step:0.01, default:1, unit:'a.u.'},
            {name:'refr', label:'Refractory', type:'bool', default:true},
            {name:'rule', label:'Rule', type:'enum', options:['MAP','mean'], default:0} ],
  // run the whole simulation; return ANY data the views need. env = { rng, seed, params }.
  simulate: (p, env) => { /* curves, samples, fields, sequences… */ return data; },
  views: [
    { title:'…', draw:(g, data, ui) => {
        g.frame({ x:[lo,hi], y:[lo,hi], xlabel, ylabel, title });   // this view's own axes
        g.line(pts); g.band(pts); g.bars(hist); g.vline(x); g.heat(...); g.raster(...);
    }},
  ],
  anim:   { length:(p,data)=> N },              // OPTIONAL continuous playhead: ui.head ∈ [0,N]
  stages: (p,data)=> [ {key,name,about}, … ],   // OPTIONAL instead of anim: process-mode stepper
  lenses: { a:{label,about,views,anim?|stages?}, … },  // OPTIONAL instead of top-level views
  // OPTIONAL, all of them:
  metrics:   [ {key:'err', label:'error rate', unit:'%', digits:1, about:'how it is computed',
                value:(data, p)=> number | null, theory:(p)=> number | null} ],
  questions: [ {ask:'z doubles. What happens to the error rate?',
                options:[ {text:'falls', expect:{metric:'err', change:'down'}},
                          {text:'rises', expect:{metric:'err', change:'up'}}, 'the walk never ends' ],
                answer:0, set:{z:2}, from:{}, lens:'sim', why:'because …'} ],
  presets:   [ {name:'Fig. 2', params:{sigma:0.5}, note:'where the values come from'} ],
  source:    { cite, doi, equations:[{text, ref}], deviations:['…'] },   // with from: on every param
}
```

A param may also carry `from:'paper: Table 1'` (or `assumed:`, `inferred:`; required once the model
has a `source`) and `when:{rule:1}`, which shows the control only while another control has that
value (a list of values is allowed).

`ui` has eight fields: `head`, `playing`, `params`, `frac` (the fractional part of `head`),
`stage`, `stageKey`, `stages` and `nStages`. Views decide what `head` means (a trial, a time, an
iteration). Read `references/architecture.md` for the full contract and runtime.

- **`simulate` returns whatever you want.** The views interpret it; that is what removes the fixed
  graphic.
- **`views` own their axes.** One view is a density on a stimulus axis, the next a heatmap.
- **`anim` is optional.** Static models just redraw on slider change. Sequential ones get play,
  pause, fast-forward, scrub and speed.
- **`stages` is process mode**: a ◀ ▶ stepper with a stage-named readout, for seeing each
  computation in sequence (stimulus → encoding → measurement → likelihood → posterior → estimate).
  Views read `ui.stage`/`ui.stageKey`; `g.flow(ui.stages, ui.stage)` draws the pipeline strip.
- **`metrics` are the numbers the reader takes away.** Each is one scalar of the whole run
  (`value(data, params)`, or `null` where it does not apply). The page prints them above the views,
  as `pinned → now` beside a pinned result, and as one chart per metric against the swept parameter
  during a sweep; **Save data** writes them. `theory` is the closed form, printed beside the
  simulated value and drawn as a dashed curve in the sweep chart. A check reads the same definition
  with `t.metric(id, key, overrides, seed)`. Put a number in a metric, not only in a plot title.
- **`questions` are predict-then-check.** The reader picks an option; the page pins the starting
  state (`from` over the defaults), applies `set`, opens `lens`, and shows `why`. An option is a
  text, or `{text, expect}` where `expect` is the change that option claims: a metric goes `up`,
  `down`, stays the `same` (`within`), or ends `near` a value (`within`); a list means all of them.
  `expect` is what makes the answer checked rather than asserted. The gate runs both states on
  eight seeds (the page's default seed first) and requires that the simulation does what the
  answer's option claims and does not do what any other option claims, so an `answer` that points
  at the wrong option fails. It also fails an `expect` on the question itself (no option is tied to
  it), a `set` that leaves a control at the value the question starts from or names a control
  `when` hides in the end state, and a `near` or `same` band so wide that no state the gate runs
  falls outside it. An answer without `expect` is a warning, and so is an answer none of whose
  wrong options has one. Give `expect` to every wrong option whose claim a metric can express. The
  reader answers on their own seed, so base `expect` on a metric that does not hang on one sample:
  a share over many trials or cues, or an average over the late part of a run, not one final value.
  Eight seeds do not catch an `expect` that fails one time in twenty: before shipping a question run
  `node validate.mjs --seeds 300`, which tries every question on that many seeds and names the
  seeds on which a claim goes the wrong way. When the reader's sample
  misses the answer's `expect`, the page says so beside the
  answer. Write the wrong options as the misconceptions a reader really has.
- **`presets` are whole states.** A preset is the defaults with its `params` on top, so the same
  preset always gives the same screen; two presets that give the same state fail the gate.

**Reproducible and instant.** Use the seedable RNG; for trial-based models seed trial *k* as
`trialRng(seed, k)` so the player can jump to it and the batch recomputes deterministically.
`makeRNG`, `gaussian`, `trialRng`, `npdf` are in scope in `engine.js`. Keep `simulate` fast enough
for every slider move. Seed from `env.seed` alone, never from a parameter: with the same noise in
every condition, a sweep or a pinned comparison shows the effect of the parameter and not of a
different sample. `env.batch` is `false` when the page or the gate wants the whole result in one
call (a sweep pane, a pinned state from a link, every gate run); a model that fills its data in
chunks must then compute it all before returning.

## The plotting helper `g`

Read `references/plotting.md` for the API and the view recipes (distributions and inference, tuning
curves, trajectory plus accumulating histogram, raster plus trace, heatmaps and phase fields,
learning sequences, process pipelines). In one line: `g.frame({x,y,xlabel,ylabel,title})` sets this
view's axes, then `g.line / band / points / marker / bars / heat / raster / vline / hline / arrow /
text` draw in data coordinates (`graph` takes 0..1 canvas fractions; `image`, `legend`, `colorbar` and
`flow` place themselves in pixels; `note` centres a message); `g.X(v)`/`g.Y(v)`
map to pixels for raw `g.ctx`. Global helpers: `Plot.histify(values, bins, lo, hi, quant?)`,
`Plot.nearestY(points, x)` (the y of the sample nearest x, for a marker on a sweep curve),
`Plot.ramp(from, to)` and `Plot.RAMPS` (shared colour maps), `Plot.TH` (the theme colours).
Extend the helper freely rather than fighting it.

**Legibility.** Light, muted colours; the helper is DPR-correct and the toolbox's **Text size**
control scales every plot font, so do not hard-code offsets that assume one size. Make every plot
self-interpretable: axis labels with units, a colorbar on every heatmap, categorical tick labels for
category bars, redundant encoding (never colour alone), and never two units on one y-axis (stack two
panels with `margin`). Keep captions short; the figure should read without the text.

## Model families: the modelbook

Do not invent a model from scratch when a canonical family fits. Read
`references/modelbook/INDEX.md`: it lists every family, what it is for, and its `CCNLIB` module. Then
open that family's file for the canonical equations, parameters with their meaning, recommended
views and source pointers. Treat these as starting skeletons; adapt them to the user's exact
equations and compose the small `CCNLIB` functions rather than copying a whole repository. Adding a
family is an `CCNLIB` sub-object, a `modelbook/<family>.md` and an INDEX row.

## Variations: changing a model in a session

Most requests after the first build are variations: "add a starting bias", "what if the bound
collapses", "show those three side by side", "what is the mean RT here". Each is a small edit to one
entry; none needs a new page.

- **Where to edit.** Your own model: its entry in `engine.js`. A shipped example: edit its entry in
  `examples.js` in place and its check in `examples.checks.mjs`. Copy an example into `engine.js`
  under a new id only when the original must stay as it is; the copy needs the example's private
  helper functions too and starts with no check.
- **A number the user asks for** ("what is the mean RT?"): add a `metric`. It then appears in the
  strip, beside a pinned result, against any swept parameter and in the saved data. Do not answer
  with a number you computed outside the page.
- **A model option** (a bias, a leak, another rule): add it as a parameter of the same entry, an
  `enum` (or `bool`) whose default is the original model, so nothing changes until the user picks
  it. Parameters that only one option uses take `when:{option:1}`. Every preset that stands for a
  paper's figure must name the option's original value, or it silently stops being that figure.
  Write a check that the original option still gives the original numbers (compare with
  `--snapshot` / `--against` taken before the edit), one check per new option (a limit that
  recovers the original, a closed form), and one `deviations` line per option the source does not
  have. Give the option `from:'assumed: …'`.
- **Options side by side.** Press `sweep` on the option's control: one pane per option on shared
  axes, and each metric as a point per option. Do not build a lens that computes every option on
  every slider move; that multiplies the cost of each move.
- **A new plane** (a phase plane, a map over two parameters): compute the grid in `simulate()` and
  draw it with `g.heat`, `g.contour` and `g.field`. For a two-variable system,
  `CCNLIB.plane.scan` and `CCNLIB.plane.fixedPoints` give the flow, the nullcline data and the
  fixed points with their stability (`references/plotting.md`, "Phase plane").
- **A thing to teach**: add a `question` whose options carry `expect`.
- **The user's current screen.** You cannot see the page. Ask for **Copy link**: the link carries the
  model, lens, parameters, seed, playhead, a pinned result and a sweep with its values.

After each variation run the gate once and look at a screenshot: a text collision or a truncated
title passes the gate.

## What fits, and what does not

Fits as it is: a model whose whole run takes well under a second and is a function of a handful of
parameters and a seed: observers, accumulators, single neurons, small rate or spiking networks,
learning rules over a few hundred trials, mean-field reductions.

Fits with a reduction that you state: a large spiking network (use its mean-field or a small
instance), a deep network (a toy layer stack that shows the computation, not the trained model), a
long learning run (`SIM.runChunks`).

Does not fit; say so instead of building a look-alike: fitting a model to the user's data, loading
a data file, a trained network's real weights, an fMRI or imaging pipeline, anything that needs a
server, a GPU or a file the page cannot carry.

## Scaling to a whole paper: screens, conditions and the claim map

Each entry in `MODEL_ORDER` is a top tab, a **screen**. Organise a paper as a few screens:

1. **Structure / mechanism**: what the model is (wiring, architecture, or generative plus inference
   rule) and how one input is processed. Model parameters are sliders here.
2. **Condition comparisons**: one screen per experimental condition the paper manipulates, holding
   the model parameters at the paper's defaults and sweeping the condition across fixed levels.
3. **Predictions / signatures**: the paper's key testable prediction.

**Keep conditions and parameters separate and say which is which.** Experimental conditions
(stimulus strength, set size, contrast) are what the experimenter sets; on comparison screens they
are swept, not free sliders. Model parameters (gains, time constants, noise) are the mechanism.

**Map the claims, do not just re-plot figures.** For each key observation, find the mechanism the
paper attributes it to and build a panel that makes that link visible; state the mapping in `note`.
If the thesis is "X is held fixed; the effect comes from Y", make X visibly fixed and Y visibly
varying.

**Be honest about a reduction.** A reduced or mean-field version reproduces qualitative mechanism,
not exact numbers: disclose it (README and in-plot), measure robustly (a peak slope, not a
fixed-window slope an easy condition saturates past), and never tune a panel to fake a trend.

**Heavy screens.** Return data at once with `loading:true`, run the batch with
`SIM.runChunks(total, doItem, label)` (it shows the loading overlay with a progress bar, binds the
lens again after the last chunk, so `anim.length` and `stages` may read the finished data, shows a
throw from any chunk where the views would be, and stops when a newer run supersedes it); clear `loading` in the last
`doItem`, and have views draw a placeholder while it is set.
Keep the mechanism screen instant.

## What the toolbox already gives the user

You get these without writing code; mention them in the report rather than rebuilding them.

- **Links.** `index.html#<model>` or `#<model>-<lens>` opens a screen (the only form a hosted page
  passes through). A query adds state: `?p.<name>=<value>&seed=<seed>`, plus `head=`, `still=1`,
  `text=`, `pin=1` with `pin.<name>=`, `sweep=<name>` with `sv=<values>`, and `q=<n>`. **Copy link**
  writes all of it: the model, lens, seed, changed parameters, the playhead (`head=`, or `still=1`
  at its end), the text size, a pinned result, a sweep and its values, and the open question.
  Parameters are remembered per model while the page is open. Optional
  `SIM.APP = {title, tagline}` names the page.
- **Sweep.** `sweep` on a control shows every view at several of its values on shared axes: four
  panes, and for a model with `metrics` seven values, each metric plotted against them. The reader
  can type the values (`0.6, 1, 1.6` or `0:0.25:2`) or take them from the presets. On an `enum` or
  `bool` control it compares the options.
- **Reading numbers.** The metric strip; hover on a plot gives the cursor's x and y, the cell value
  on a heatmap, the bar height on a histogram and the exact point on a sweep chart.
- **Pin.** Pin keeps the current parameters, seed and data as a reference; every view then shows the
  reference beside the live canvas (stacked on a phone), with one line naming what differs. Unpin
  restores the normal layout.
- **Accessibility and phones.** Named controls and canvases, a live region, a 400 px layout. Keep
  view titles meaningful, since they name the canvases.

## Validation and GUI QC

`node validate.mjs` loads exactly what `index.html` loads, with the real `plot.js`. For every model
it lints the schema, runs `simulate()` and requires the same result for the same seed, draws every
view at defaults and at each control's min and max, and runs the analytic checks in each
`X.checks.mjs` beside an `X.js` the page loads. Write a check for each of your models in
`engine.checks.mjs`: a closed form, a conservation law, a known limit, and for a model from a paper
`t.target(label, paperValue, measured, tolerance, where)` for numbers the paper reports. The check
must be able to fail: "the output is finite" and `t.ok(true)` are not checks.
- A model **with a `source`** and no check **fails** the gate; with a check and no `t.target` it
  warns that no number from the source is checked.
- A model without a `source` and without a check is a counted warning.
- Every `metric` must give a number at the defaults and a number or `null` at each extreme and
  preset, and at three inner values of each control; on eight seeds, the page's default seed first, the simulation must do
  what the answer of every `question` claims and not what another option claims. A control with `when` is run at
  its extremes with its condition met, and fails the gate if no state a reader can reach shows it: an empty list, a value
  the other control's slider does not stop at, or a cycle. Two presets that differ only in hidden controls fail, and so
  does a parameter named `seed`.
- `--report` writes `FIDELITY.md`: per sourced model its equations and references, the parameter
  table with provenance, paper value against simulator value, deviations, and a status
  (`VERIFIED`, `NOT VERIFIED`, `INCONCLUSIVE`), with assumed values and deviations listed as open
  items.
- `--snapshot f.json` / `--against f.json` lock your model's numbers before a refactor.

Never loosen, delete or special-case a check to make the gate pass. A failing target means the
model, the transcription or the target is wrong; find out which and say so.

Then run the QC pipeline in `references/gui-qc.md`: the visual checklist (no clipped or overlapping
text, ceiling and chance lines, units on every axis, legends off
the data, a colorbar on every heatmap, a loading overlay on heavy screens) and an independent
review (plot readability, concept clarity, and for a model from a paper fidelity to its pages),
followed by one focused check of the fixes. That file says when the review ends.

**Done** needs fresh evidence for all three: the gate passed in a run made after the last edit, the
visual checklist was walked on real screenshots, and the review's findings were answered. A stage
that did not run is reported as **not run** with the reason; leaving it out reads as a pass. The
gate is deterministic, so do not run it again hoping for a different result: read every failure,
fix the causes, then run it once.

## Deliver

The folder is the deliverable: it runs from `file://` and can be copied as it is. Report how to open
it. When one file is easier to hand over, `node bundle.mjs --title "Two To Four Words"` writes the
app as one self-contained page, a fragment for a host that wraps pages (for example an Artifact);
`--standalone --out app.html` writes a complete document. Delete the `examples.js` script line first
if the page should hold only the user's models. The gate checks the bundle too. Details are in the
template's `README.md`.

## How to start

1. **Scaffold**: `node "${CLAUDE_PLUGIN_ROOT}/scripts/scaffold.mjs" <dir> [--bare]` (or let the
   user type `/ccn-sim:scaffold <dir>`). It refuses a folder that is not empty; ask the user before
   `--force`. It runs with the 21 worked examples, which span behavioural,
   single-neuron, sensory, network and macro scales and every idiom (lens switch, continuous `anim`,
   process-mode `stages`, a model toggle with a metric heatmap). Keep them while you learn from them;
   remove them for a focused app.
2. **Add the model**: pin the equations and parameters, then write one `MODELS` entry in `engine.js`.
3. **Connect to the science**: in `blurb`, `note` and labels, relate each parameter to what it means
   for the researcher, so moving a slider tells a story.
4. **For a whole paper**, add several screens (mechanism → condition comparisons → predictions).
5. **Validate and QC**: `node validate.mjs`, open `index.html`, walk `references/gui-qc.md`.

The `ccn-sim-builder` agent can take a model description end to end.
