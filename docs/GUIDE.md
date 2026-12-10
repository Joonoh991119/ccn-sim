# ccn-sim — the full guide

The detail behind the [README](../README.md): every shipped example, the model contract, the modelbook, validation and the repository layout.

## How it works

Give it a paper and the autonomous flow takes over: it reads the reference, **interviews** you
briefly (purpose, scope, which angles, what to compare), **replicates** the model as an interactive
simulator, and chooses the angles that fit the model's class so you can **compare** what changes as
you vary parameters or switch models.

The model is replicated faithfully and shown from the **angles that fit its class** — and a model
with structure (a network's wiring, a CNN's architecture) shows that structure first. Move a slider
or switch the model and read off the qualitative and quantitative difference. (See the per-class
angle catalogue in [`references/levels.md`](../skills/ccn-sim/references/levels.md).)

---

## At a glance

- **Hand it a paper, get a simulator.** `/ccn-sim:from-paper <paper>` reads the reference,
  **interviews** you about the visualisation purpose and what you want (purpose, scope, which
  angles, what to compare), then builds the GUI and **starts a verified local URL**. When you want a
  link to share and the Artifact tool is available, it also publishes the app as one self-contained
  page; a tunnel or a permanent deploy only if you ask. You only supply the reference material.
- **Replicate, illuminate, compare — don't reproduce the figure.** Replicate the model, show it from
  the angles that fit its class (structure first where there is structure), and compare what changes
  across parameter sweeps and model choices.
- **Bring your own equations.** Adding a model is *one* declarative entry —
  `params`, a `simulate()` that returns data, and `views[]`. The sliders, the animation transport, and
  the redraw loop are generated for you; you never wire up a control by hand.
- **The model picks the picture.** Each view sets its own axes and draws whatever is
  intuitive: distributions, tuning / psychometric curves, rasters, phase portraits,
  energy landscapes, belief simplices, learning curves.
- **Switch angle, not just play.** A lens switch shows one model from the angles that fit it: a
  decision model gets one trial and the many-trial statistics; a network gets its structure, then
  activity, representation, and landscape; an image/CNN model gets its architecture first, then the
  layer-by-layer transforms — each driven by a continuous playhead or a step-by-step stepper.
- **No build step, no `npm install`, runs from `file://`.** Plain `<script>` tags and **zero
  external resources** — open `index.html` directly (offline too; fonts fall back to the system
  UI / monospace stack). The *same* scripts the page loads are re-checked by a Node validation gate,
  so the math you read is the math that runs.
- **Readable by default.** The plotting helper carries the conventions that make a figure
  self-interpretable — axis labels with units, a colorbar on every heatmap, categorical ticks,
  legends that don't occlude data, and a **Text size** control that scales every label (handy for
  talks). It never mixes two units on one axis.
- **Grounded, not invented.** A *modelbook* of canonical families distilled from real
  open-source computational-neuroscience ecosystems, plus a small reusable code library
  (`ccnlib.js`) to compose from.

---

## What you can build — the examples that ship

The bundled template runs **twenty-one** worked models that **span the model scales and classes** —
behavioural / process, single-neuron, sensory / image, network (with plasticity), oscillation, macro,
partial-observability inference, causal graphs, and attention — across every idiom (a continuous playhead, a
process-mode stepper, and the **lens switch**):

| Model | Domain / scale | Idiom | What you watch |
|---|---|---|---|
| **Drift-diffusion decision** | decision-making | lens switch | one update (drift plus noise to new evidence); one trial walking to a bound; the RT histogram building up |
| **Decision: integrate vs one sample** | comparison | sliders + toggle | toggle two models; a speed-accuracy overlay; a metric heatmap over a (drift, noise) grid; accuracy / speed / reward bars; the mechanism |
| **Early vision (orientation)** | sensory / image | lens switch | the filter-bank architecture (oriented Gabor receptive fields), structure first; the input grating; the channels re-representing it; the orientation tuning and decoded angle |
| **Attractor network** | network | lens switch | one pool's recurrent input; the pools racing (winner-take-all); the (S1, S2) flow-speed map (dark = slow, near a fixed point: the two attractors and the saddle between them) and the trajectory |
| **Epidemic (spatial SIR)** | macro / population | lens switch | a space-time kymograph of a travelling infection wave; the S/I/R curves; peak prevalence vs R0 (the epidemic threshold) |
| **Spiking neuron (LIF)** | single-neuron biophysics | lens switch | a V(t) trace integrating to threshold; a spike raster over repeats; the f-I transfer curve (with a refractory toggle) |
| **Reinforcement learning (RW)** | learning | lens switch | one Rescorla-Wagner update; the value learning curve; curves across learning rates |
| **Bayesian observer** | perception / inference | continuous | prior, likelihood, posterior on a stimulus axis; an estimate-vs-true central-tendency curve (with an SD ribbon); trial-to-trial prior updating |
| **Efficient-coding observer** (Wei & Stocker) | perception | process mode | prior, warped encoding, measurement, skewed likelihood, posterior, estimate; bias and discriminability |
| **Causal inference** (Körding et al.) | multisensory | process mode | cues, per-hypothesis likelihoods, p(common cause), branch estimates, combine; the ventriloquism bias |
| **Working-memory recall** (Bays & Husain) | memory | process mode | allocate, encode on a feature wheel, probe, recall; the error histogram; target / swap / guess decomposition |
| **Hopfield memory (Hebbian)** | network / plasticity | lens switch | the weight matrix W (the memories are the wiring), structure first; the stored patterns; a corrupted cue settling into an attractor; recall accuracy vs load (the capacity cliff) |
| **Kuramoto oscillators** | network / oscillation | lens switch | the natural-frequency spread and coupling, structure first; phases racing around a circle; the order parameter r vs coupling K (the synchronization transition) |
| **Belief tracking (Bayes filter)** | inference / partial observability | lens switch | the transition and observation model, structure first; the belief distribution tracking a hidden state over time; tracking error vs observation noise |
| **Ring attractor** | network / working memory | lens switch | the Mexican-hat connectivity, structure first; a localized bump that persists after the cue (working memory); the decoded heading holding the cue; bump width vs the E/I balance |
| **Retina → V1 (layered vision)** | sensory / image (deep stack) | lens switch | the layer-stack architecture and its receptive fields, structure first; the image transformed stage by stage (center-surround, V1 simple, V1 complex); the RF profiles and tuning; output vs the horizontal-cell surround |
| **Causal graph — intervention** | causal inference (Pearl / DAG) | lens switch | the causal DAG (a confounder behind X and Y), structure first; the observed (confounded) association; do(X) vs what you see; the observed-minus-causal gap vs confounding |
| **Self-attention (transformer)** | attention / sequence | lens switch | the attention matrix (who attends to whom), structure first; how one token's output mixes the values; attention sharpness (entropy) vs temperature |
| **POMDP — the tiger** | control under uncertainty | lens switch | the reward/observation structure; the value function over belief + the listen/open policy regions (value iteration); a belief-updating episode; caution vs the penalty |
| **Wilson–Cowan E/I** | oscillation (rate / Hopf) | lens switch | the excitatory–inhibitory circuit, structure first; the E and I rates oscillating + the phase-plane limit cycle; oscillation amplitude vs drive (the bifurcation) |
| **Multi-head attention** | attention (heads + layers) | lens switch | each head's attention matrix (content / previous-token / local), structure first; how stacking layers mixes the sequence; sharpness vs temperature |

Copy one, swap in your equations, and it is yours.

---

## A tour of the GUI

One harness, many control + view types — every plot is live, so you build intuition by tuning.

**Trial-level animation** — play it and watch evidence accumulate to a bound (drift-diffusion, Trial lens):

![drift-diffusion trial animation](ddm-trial.gif)

<table>
<tr>
<td width="50%"><img src="shots/ddm-step.png" alt="step decomposition with sliders"><br/><b>Sliders and a step view.</b> One update split into signal and noise; every parameter is a live slider (Step lens).</td>
<td width="50%"><img src="shots/vision-transform.png" alt="oriented filter energy maps"><br/><b>Colormaps and the representation.</b> An input image re-represented as oriented-filter energy maps (early vision, Transform lens).</td>
</tr>
<tr>
<td width="50%"><img src="shots/lif-fI.png" alt="LIF f-I curve with a refractory toggle"><br/><b>Toggles and sliders.</b> A boolean toggle (refractory on/off) beside sliders; the f-I transfer curve (LIF, f-I lens).</td>
<td width="50%"><img src="shots/lif-raster.png" alt="LIF spike raster"><br/><b>Spike raster.</b> Repeats stack into a raster with the mean firing rate (LIF neuron, Raster lens).</td>
</tr>
<tr>
<td width="50%"><img src="shots/rl-rate.png" alt="learning curves across learning rates"><br/><b>Multi-condition overlay.</b> Learning curves across learning rates, drawn as coloured lines (reinforcement learning, Rate-sweep lens).</td>
<td width="50%"><img src="shots/ddm-sim.png" alt="response-time histogram building up"><br/><b>Statistics over many trials.</b> The response-time histogram building up, correct above and error below (drift-diffusion, Simulation lens).</td>
</tr>
<tr>
<td width="50%"><img src="shots/compare.png" alt="comparing two decision models via a toggle"><br/><b>Compare models via a toggle.</b> Switch DDM versus single-sample; an overlay, a metric <b>heatmap</b> over a (drift, noise) grid, and metric <b>bars</b>.</td>
<td width="50%"><img src="shots/sir-spread.png" alt="space-time kymograph of a spatial SIR epidemic"><br/><b>Heatmap, a travelling wave.</b> A spatial SIR epidemic as a space-time kymograph (macro scale, Spread lens).</td>
</tr>
<tr>
<td width="50%"><img src="shots/attractor-landscape.png" alt="phase plane of an attractor network"><br/><b>Phase plane.</b> A decision network's (S1, S2) plane: the direction of flow, the two nullclines, the fixed points marked by stability, and one trial's path (network scale, Landscape lens).</td>
<td width="50%"><b>Same harness, any scale.</b> A metric landscape and an epidemic kymograph come from <code>g.heat</code> and <code>g.colorbar</code>, a phase plane from <code>g.field</code> and <code>g.contour</code>; the twenty-one models span behavioural, single-neuron, sensory, network, and macro scales.</td>
</tr>
</table>

A screen can be **linked** for sharing or screenshots. `index.html#lif-raster` opens a model and a
lens (`#<model id>` or `#<model id>-<lens key>`), and the address follows as you move between tabs
and lenses. A query string adds the rest of the opening state:
`index.html?model=ddm&lens=sim&p.z=2&seed=abc&head=30` sets parameters (`p.<name>=`), the RNG seed,
the playhead (`head=`, or `still=1` for the last frame) and the plot text size (`text=`). A pinned
result (`pin=1`, with `pin.<name>=` and `pin.seed=` where it differs from the defaults), a sweep
(`sweep=<name>`, with `sv=<values>` when the values were edited) and the open question (`q=<n>`)
travel the same way. The **Copy link** button on the rail writes all of it, so a lesson screen or a
figure for a talk opens again exactly as it was. Parameter values are remembered per model while the
page is open. The **Text size** control on the rail scales every label, tag and readout for talks.

**Pin** keeps the current result as a reference: every view then shows the pinned run beside the live
one **on the same axes** (stacked on a phone), and one line names what changed since (a parameter,
the seed). **sweep** on any control (a slider, a choice, a switch) runs the model at several values
of it and shows the views side by side on the same axes, at most four panes. The values are yours to
edit: type a list (`0.6, 1, 1.6`) or a range (`0:0.25:2`), from two to twelve values; more than twelve
is refused in the bar, with a step that fits. While a sweep is on the model is not run at the swept
control's own value, and **sweep off** in the bar ends it. When one run
takes long the panes fill one at a time, and a pane that waits is dimmed and tagged "not updated yet".
Both work for every model with no extra code. Curves and histograms share axes and
bar scale; rasters, heatmaps, images and category bars keep each pane's own axes.

<table>
<tr>
<td width="50%"><img src="shots/bayes-sweep.png" alt="Bayesian observer swept over four values of sensory noise"><br/><b>sweep.</b> Sensory noise at 0.1, 0.9, 1.7 and 2.5: the posterior widens and the estimate curve flattens toward the prior, on shared axes (Bayesian observer).</td>
<td width="50%"><img src="shots/ddm-pin.png" alt="drift-diffusion model with a pinned run beside the live one"><br/><b>Pin.</b> Drift 1 was pinned, then drift was set to 2: both RT histograms on one axis and one bar scale, and the line above names the change (drift-diffusion, Simulation lens).</td>
</tr>
</table>

### Numbers to read, questions to answer

A model can declare **metrics**: the few numbers a reader should take from the screen (an error
rate, a mean decision time, a firing rate), each computed from the simulated data and, where a closed
form exists, shown beside its theoretical value. They appear in a strip above the views. With a
pinned result the strip reads `pinned → now`. With a sweep each metric is drawn against the swept
parameter, seven points by default, with the theory as a dashed curve: sweeping coherence in the
attractor network gives its psychometric and chronometric curves with no extra code.

A model can also declare **questions**. The "Predict, then check" box on the rail asks one ("The
bound z doubles. What happens to the error rate?"); the reader commits to an answer, and only then
the page pins the starting state, makes the change, marks the answer right or wrong and explains
why. The gate runs each question's change itself and fails if the simulation does not do what the
answer says.

<table>
<tr>
<td width="50%"><img src="shots/ddm-metrics.png" alt="drift-diffusion model swept over the bound, with error rate and mean decision time against the bound"><br/><b>Metrics against a swept parameter.</b> The bound z swept over seven values: error rate and mean decision time as simulated points on the dashed closed form (drift-diffusion, Simulation lens).</td>
<td width="50%"><img src="shots/ddm-question.png" alt="a prediction question answered, with the pinned run beside the changed one"><br/><b>Predict, then check.</b> After the answer the page pins the start, doubles the bound and shows both runs with <code>pinned → now</code> metrics (drift-diffusion).</td>
</tr>
</table>

Moving a slider keeps the playhead where it is, so the end state stays in view while you tune.
Hover a plot to read values (a curve's nearest point, a histogram bar's count, a heatmap cell); **PNG** on a view and **Save data** on the rail get results out of the
browser; presets, a per-field reset and keyboard transport are listed in the template's
[`README.md`](../skills/ccn-sim/assets/template/README.md) under "Using the page".

### Evidence that a model is the paper's

A model built from a paper declares its `source` (citation, equations with page references,
deviations) and where each parameter comes from (`paper`, `assumed`, `inferred`). The page shows it
under "Source and provenance". The gate then requires a check, and `t.target` compares numbers the
paper reports with the simulator. `node validate.mjs --report` writes `FIDELITY.md` with a status
per model (`VERIFIED`, `NOT VERIFIED`, `INCONCLUSIVE`). The attractor example is the worked case:
its constants and equations are from the Appendix of Wong & Wang (2006), and its check reads the
attractor's position off Fig. 4B. The drift-diffusion example is the second one: Ratcliff & McKoon
(2008) print no update equation, so its source lists what the paper states, its defaults are tied
to the random walks of Fig. 2, and its check uses the numbers the paper gives for the model without
across-trial variability (75% correct and the halfway RT, manuscript p. 16). The working-memory
example is the third, and it shows the other outcome: Bays, Catalao & Husain (2009) give its
equation (Eq. 2) and the fitted values its presets load (Fig. 3d–f), but no number that this
example's `simulate()` can be measured against, so the fidelity report says `INCONCLUSIVE` for it.

<img src="shots/attractor-source.png" alt="attractor network with the Source and provenance box open" width="70%">

The rail of the attractor example: the citation and its doi, each equation with where it is in the
paper, the stated deviations, three presets, and a tag on each parameter (`paper`, or a dashed
`assumed`).

---

## Architecture

There are two layers: the **plugin** you install (two skills, an agent, two commands, a
template, and a modelbook) and the **explorer** it produces — a no-build app of four core
files (`index.html`, `engine.js`, `plot.js`, `validate.mjs`, with `page.mjs` for the gate) plus optional ones: the
worked examples (`examples.js`), the reusable-model library they use (`ccnlib.js`), and a
bundler (`bundle.mjs`) that writes the whole app as one self-contained page.

The colours and fonts live in one place, `Plot.TH` in `plot.js`: the canvas draws with it and the page
takes its CSS variables from it.

**The loop.** On any slider change the toolbox (debounced) calls `simulate(params, env)`
once, caches the returned `data`, then calls each view's `draw(g, data, ui)` to redraw. For
sequential models an animation loop advances a playhead and redraws the views; a generation
counter cancels any in-flight playback, so rapid changes never leave stale state on screen.
You normally touch only `engine.js`, where your models go. `validate.mjs` loads the same
scripts in Node, so the math you read is the math that runs.

---

## Why a harness — not just a prompt?

You *could* ask a chatbot "write me a simulator for model X" and paste the code back. That result
is a **one-off**: regenerated from scratch each time, unverified, and different on every run.
ccn-sim is a **harness** instead — it fixes the stable machinery and constrains each model to a
small, validated contract, so the unreliable part (an LLM writing code) is channelled into the one
place that *should* vary: the model's math and its views.

**What's fixed vs. what varies.** The toolbox (`index.html`), the plotting helper (`plot.js`), the
seedable RNG, the transport / lens UI, and the loading + QC machinery are all **fixed and reused**.
The only thing written per model is **one declarative `MODELS` entry** (`params` + `simulate()` +
`views`). There is far less surface to get wrong, and the plumbing can't regress because it is never
rewritten.

**How that structure buys reliability — versus asking a chatbot each time:**

| | ad-hoc "write me a simulator" | a ccn-sim harness |
|---|---|---|
| **Reproducibility** | non-deterministic; re-runs differ | a seedable per-trial RNG: same seed, same result; any trial is addressable by index |
| **Correctness** | rarely checked; errors ship silently | `node validate.mjs` re-runs the *same* scripts the browser runs, plus analytic checks tied to the science, before it's "done" |
| **Separation of concerns** | math, UI, controls tangled in one blob | pure math (`engine.js`, no DOM), rendering (`plot.js`), toolbox (`index.html`) — edit one, the rest is already proven |
| **Consistency** | every request reinvents controls, axes, layout | every model gets the same sliders, readability conventions, perspectives, and QC for free |
| **Stable change** | adding a feature regenerates the whole app, with fresh bugs | adding a model is one entry; the battle-tested toolbox is untouched |
| **Accumulation** | starts from zero each time | a *modelbook* of canonical families + a reusable `ccnlib.js` to compose from |
| **Bounded LLM** | free-form code, easy to hallucinate scaffolding | the skill/agent work *inside* the contract + the GUI-QC pipeline — freedom goes to the science, not the plumbing |

In short, a harness turns a stochastic code generator into a **dependable producer** by (1) fixing
the plumbing, (2) constraining output to a validated contract, (3) gating with deterministic checks,
and (4) accumulating reusable parts. It's the same reason engineers reach for a framework + tests
instead of hand-rolling every app: the variance is confined to one small, checked place.

---

## The model contract — add your own model in one entry

A model is a pure, DOM-free object you append to the `MODELS` registry in `engine.js`
(and its id to `MODEL_ORDER`):

```js
mymodel: {
  id:'mymodel', name:'My model',
  blurb:'one plain-language sentence', note:'a key qualitative effect to point out',
  params: [ {name:'sigma', label:'Noise σ', min:0.1, max:3, step:0.01, default:1, unit:'a.u.'}, … ],

  // Run the WHOLE simulation for these parameters and return ANY data the views need.
  // env = { rng, seed, params } — rng is seeded from the seed field, so runs are reproducible.
  simulate: (p, env) => { /* compute curves, samples, fields, sequences… */ return data; },

  // One or more panels; each draws its own axes & graphics via the helper g.
  views: [
    { title:'…', draw:(g, data, ui) => {
        g.frame({ x:[lo,hi], y:[lo,hi], xlabel, ylabel, title });   // YOUR axes
        g.line(pts); g.band(pts); g.bars(hist); g.vline(x); g.heat(…); g.raster(…);
        // ui = { head, playing, params, frac, stage, stageKey, stages, nStages } — read it to animate
    }},
  ],

  // OPTIONAL — choose ONE if the model is sequential:
  anim:   { length:(p,data)=> N },              // continuous playhead: ui.head ∈ [0,N]
  stages: (p,data)=> [ {key,name,about}, … ],   // process mode: a step-by-step stage stepper

  // OPTIONAL — numbers to read, questions to answer, named states, where the model comes from:
  metrics:   [ {key:'err', label:'error rate', unit:'%', digits:1,
                value:(data,p)=> number|null, theory:(p)=> number|null} ],
  questions: [ {ask:'The bound z doubles. What happens to the error rate?',
                options:[ {text:'falls', expect:{metric:'err', change:'down'}}, 'same', {text:'rises', expect:{metric:'err', change:'up'}} ],
                answer:0, set:{z:2}, why:'…'} ],   // each option can carry the change it claims; the gate checks them
  presets:   [ {name:'Fig. 2, hard', params:{coh:3.2}, note:'…'} ],   // a preset is a whole state: defaults + params
  source:    { cite, doi, equations:[{text, ref}], deviations:['…'] },
}
```

A parameter can also carry `from:'paper: Table 1'` (or `assumed:` / `inferred:`) to say where its
default comes from, and `when:{rule:'collapsing'}` to appear only while another control has that
value.

The control rail, the simulate-on-change loop, the transport, and the view grid are all
generated from this one entry — you never wire up a control or a redraw by hand; so are the metric
strip, the sweep charts and the question box when the entry declares them. (A
histogram, like any graphic, is drawn inside a view with `g.bars` + `Plot.histify`.) Why
this shape works:

- **`simulate` returns whatever you want** — distributions, a tuning curve, sampled
  trajectories, a 2-D field, a trial-by-trial sequence. The views interpret it; this is
  what removes the fixed-graphic constraint.
- **`views` own their axes.** One view can be a density on a stimulus axis, the next an
  estimate-vs-true curve, the next a heatmap.
- **`anim` / `stages` are optional.** A static curve that depends only on parameters needs
  neither — it just redraws on slider change.

### The two animation idioms

| | `anim` — continuous | `stages` — process mode |
|---|---|---|
| **Transport** | play, pause, fast-forward, scrub | step-by-step, with a stage-named readout |
| **Playhead** | `ui.head` in [0, length] — a trial, a time, an iteration | `ui.stage` — the current pipeline step |
| **Reach for it when** | trials accumulate, evidence drifts, a value updates | you want to *see each computation in sequence* |
| **Example** | drift-diffusion; the Bayesian observer's prior updating | the efficient-coding, causal-inference and working-memory pipelines |

### Angles (`lenses`)

A model can declare `lenses` and the toolbox shows a **lens switch** that views the same
simulation from several **angles** chosen for the model's class — the lens keys are free. A
decision model: one update, one trial, the statistics. A network: structure, activity,
representation, landscape. A vision model: architecture, layer transforms. Where there is
structure, show it first. The template's drift-diffusion, attractor, and early-vision models are
the worked exemplars; see [`references/levels.md`](../skills/ccn-sim/references/levels.md).

### Variations in a session

Most requests after the first build are variations, and each is a small edit to one entry. A number
the user asks for becomes a `metric`. A model option (a starting bias, a collapsing bound, another
learning rule) becomes an `enum` or `bool` parameter whose default is the original model, with
`when` on the controls only that option uses; pressing **sweep** on it puts the options side by
side. A new plane is a grid computed in `simulate()` and drawn with `g.heat`, `g.contour` and
`g.field`; for a two-variable system `CCNLIB.plane` gives the flow and the fixed points with their
stability. A thing to teach becomes a `question`. The skill's "Variations" section lists the checks
each one owes.

### Scaling to a whole paper — screens and conditions

A whole paper isn't one grid: each entry in `MODEL_ORDER` is a **top tab (a screen)**, so you
build the paper as a few screens — a mechanism screen, then condition comparisons (sweep one
experimental condition at fixed model parameters), then the key prediction. Keep **experimental
conditions** (swept across fixed levels) separate from **model parameters** (sliders), and make
the comparison the payoff: read off what changes across the sweep. Heavy comparison screens stream
their trials via `SIM.runChunks` behind a loading overlay. See
[`references/gui-qc.md`](../skills/ccn-sim/references/gui-qc.md).

See [`references/plotting.md`](../skills/ccn-sim/references/plotting.md) for the full `g`
API and worked view recipes,
[`references/architecture.md`](../skills/ccn-sim/references/architecture.md) for the model
contract and runtime, and [`references/gui-qc.md`](../skills/ccn-sim/references/gui-qc.md) for
the GUI QC pipeline (static gate + visual checklist + two-axis review) every build passes.

---

## Install

From inside Claude Code:

```
/plugin marketplace add Joonoh991119/ccn-sim
/plugin install ccn-sim@joonoh-modeling
```

Or from a local clone — point the marketplace at the cloned folder (a path relative to your
Claude Code working directory, or an absolute path):

```bash
git clone https://github.com/Joonoh991119/ccn-sim
```
```
/plugin marketplace add ./ccn-sim          # or an absolute path to the clone
/plugin install ccn-sim@joonoh-modeling
```

To update an installed copy, refresh the marketplace and then the plugin, and restart Claude Code:

```
/plugin marketplace update joonoh-modeling
/plugin update ccn-sim@joonoh-modeling
```

`/plugin install` answers "Marketplace not found" until the marketplace has been added once with
`/plugin marketplace add`. The same commands exist in a shell as `claude plugin …`.

## Use

**Hand it a paper (the autonomous flow).** Give it *only* the reference material — it interviews
you about what you want, then builds the GUI and starts a verified local URL, with an optional
link to share when you want one (see "Deliver" below):

```
/ccn-sim:from-paper ./wong-wang-2006.pdf
```

The `paper-to-sim` skill reads the reference, runs a short `AskUserQuestion` interview (purpose,
scope, which angles to show, what to compare, constraints) with defaults drawn from the paper,
then drives the build + QC and verifies the local URL before reporting it. It
also triggers on plain language — *“turn this paper into an interactive sim”*, *“interview me and
build a simulator from these equations.”*

**Or describe a model directly.** The `ccn-sim` skill triggers and the `ccn-sim-builder`
agent can take it end to end:

> *“Build me a GUI to explore a leaky integrate-and-fire neuron as I vary the input current
> and the noise.”*

To start from the template by hand:

```
/ccn-sim:scaffold ./my-sim "a leaky integrate-and-fire neuron"
```

Then `cd ./my-sim`, run `node validate.mjs` to check it, and open `index.html` to use it. Add
`--bare` to start without the 21 worked examples.

**Deliver.** The app folder is the deliverable: it opens from `file://` and can be copied as it is.
`node bundle.mjs --title "Drift Diffusion Lab"` (plain Node, no install) writes it as one page with
every script inlined, the form a host such as a Claude Artifact expects; `--standalone --out app.html`
writes a complete document to send as one file. A hosted page keeps only a plain `#model-lens` in
its link. See the template's [`README.md`](../skills/ccn-sim/assets/template/README.md).

---

## The modelbook — canonical model families

Don't invent a model from scratch when a canonical family fits.
[`references/modelbook/`](../skills/ccn-sim/references/modelbook/INDEX.md) is a curated,
extensible catalogue: for each family it gives the canonical equations, parameters with
their meaning and typical ranges, the views that make it intuitive, a ready-to-compose
`CCNLIB` code module, and source pointers.

| Family | Use it for | `CCNLIB` |
|---|---|---|
| **Bayesian / ideal observer** | perception, magnitude & time estimation, central tendency, prior learning | `bayes` |
| **Efficient coding & sequential observers** | prior-shaped encoding, repulsive/anti-Bayesian bias, bias vs discriminability | `efficient`, `bayes` |
| **Causal inference & Bayesian cognition** | multisensory fusion, ventriloquism, cue combination, concept learning | `causal` |
| **Working memory & mixture models** | continuous report, precision / capacity, swap errors, von Mises mixtures | `wm` |
| **Evidence accumulation & attractor decision** | 2AFC decisions, RT distributions, speed–accuracy, winner-take-all | `decision`, `sde` |
| **Single-neuron & small networks** | membrane dynamics, *f–I* curves, spike trains, gain | `neuron` |
| **Learning & belief update** | value learning, choice, volatility, prior updating | `rl` |
| **Psychometrics & detection** | psychometric curves, SDT, thresholds, scalar timing | `psy` |
| **Recurrent networks & plasticity** | associative memory, attractor dynamics, Hebbian learning, capacity | `network` |
| **Oscillations & synchronization** | coupled oscillators, phase-locking, neural-mass rhythms, sync transitions | `osc` |
| **Belief tracking & partial observability** | Bayes filters / HMMs, belief evolution, volatility | `belief` |
| **Vision & layered sensory** | image input, oriented-energy / DoG / CNN stacks, receptive fields | `vision` |
| **Causal graphs & interventions** | structural causal models / DAGs, the do-operator, confounding, treatment effects | inline |
| **Attention & transformers** | self-attention, content-based routing, the attention matrix, temperature / heads | `attn` |

These are **recipes, not prescriptions** — start from a family, then adapt it to your exact
equations and compose the small `CCNLIB` functions rather than copying a whole repo. The
families are distilled from named open-source ecosystems for grounding and deeper
reference: Acerbi lab (observer modelling + PyVBMC / PyBADS / PyIBS fitting), Wang lab
(the reduced Wong–Wang decision circuit), Gardner lab (psychophysics, the normalization
model of attention), Stocker & Wei Ji Ma labs (efficient-coding observers), Körding & Shams
labs (Bayesian causal inference, `bcitoolbox`), Bays lab / MemToolbox (working-memory
mixtures), and Brian2 / *Neuronal Dynamics* / Neuromatch (canonical neuron models).

---

## Validation & reproducibility

- **Math implemented as given.** The method's rule is to transcribe the equations exactly,
  never re-derive them from memory, and to *state* any discretisation bias (e.g. an Euler
  step's `O(√Δt)` boundary bias) rather than hide it.
- **Reproducible.** A seedable RNG makes every run deterministic; trial-based models seed
  each trial independently as `trialRng(seed, k)`, so the player can jump straight to trial *k*.
- **Validated.** `validate.mjs` loads exactly the scripts `index.html` loads, including the real
  `plot.js`, and checks every model: a well-formed schema, a `simulate()` that returns the same
  data for the same seed, every view drawn at defaults and at each control's min and max
  (finite axes, a colorbar on every heatmap, data and not just axes), and analytic checks tied
  to the science — for example the drift-diffusion error rate and mean decision time against the
  closed forms `1/(1 + e^{2Az/c²})` and `(z/A)·tanh(Az/c²)` with the discretisation correction,
  mass conservation in the SIR model, and the Bayes-filter trajectory against an independent
  recursion. It then checks every exported `ccnlib.js` building block against a closed form or a
  known value, including the ones no shipped example uses. It must pass before a model is "done".
  A deliberate-error probe in `tests/` measures how much the gate catches: 59 of 62 seeded
  errors on its own, two more by the golden baseline of the shipped examples, and the last (a
  toolbox that throws on load) by the browser smoke test.
- **GUI QC pipeline.** Beyond the static gate, every build walks
  [`references/gui-qc.md`](../skills/ccn-sim/references/gui-qc.md): a **visual checklist**
  (no clipped/overlapping text, ceiling/chance reference lines, titles that stay true at every slider position,
  units on every axis, legends off the data, a colorbar on every heatmap, a loading overlay on
  heavy screens) and **one independent review** (plot readability, concept clarity, fidelity to the
  paper's pages) with one focused follow-up on its fixes.

```bash
node skills/ccn-sim/assets/template/validate.mjs   # prints: ALL CHECKS PASSED
```

For work on the plugin itself, `tests/` holds developer checks that never ship inside a generated
app: a golden baseline that locks the numbers and drawing of the 21 examples, the mutation probe, a
check of the template without its examples, a docs consistency check, and a headless-Chrome smoke
test (accessibility, phone width, links, Pin, the one-page bundle). `node tests/run.mjs` runs the
Node ones; add `--browser` for the smoke test. See [`tests/README.md`](../tests/README.md).

---

## Repository layout

```
ccn-sim/
├── .claude-plugin/              plugin.json (holds the version) + marketplace.json (the repo root is both)
├── CHANGELOG.md, MIGRATION.md   release notes; a handoff for whoever maintains the plugin next
├── docs/                        this guide, BACKLOG.md; README figures (pair-*.gif from tests/pairs.py and papers/, flow.drawio.png editable in draw.io), shots/
├── evals/                       six eval cases for `claude plugin eval` (how to run them: tests/README.md)
├── scripts/scaffold.mjs         copies the template into a folder (refuses one that is not empty; --bare)
├── tests/                       developer checks (never shipped in a generated app)
├── agents/
│   └── ccn-sim-builder.md     the subagent that builds an explorer end-to-end
├── commands/
│   ├── scaffold.md              /ccn-sim:scaffold <dir> [--bare] [model idea]
│   └── from-paper.md            /ccn-sim:from-paper <paper> (interview, build, deliver)
├── skills/paper-to-sim/
│   └── SKILL.md                 the autonomous flow: ingest reference, interview, build, deliver
└── skills/ccn-sim/
    ├── SKILL.md                 the method (auto-loaded when you ask to build a model GUI)
    ├── references/
    │   ├── architecture.md      the model contract + runtime, in detail
    │   ├── plotting.md          the g API + view recipes + readability conventions
    │   ├── levels.md            the per-class angle catalogue (replicate, illuminate, compare)
    │   ├── gui-qc.md            the QC pipeline: static gate + visual checklist + review
    │   └── modelbook/           one file per canonical family + INDEX.md
    └── assets/template/         the app you copy & extend
        ├── README.md            quick-start for the copied app
        ├── index.html           the toolbox — sliders, the loop, the transport, links, Pin (untouched)
        ├── engine.js            seedable RNG + the MODELS registry   (your models go here)
        ├── engine.checks.mjs    the analytic checks for your models
        ├── examples.js          optional: the 21 worked examples (delete to ship only yours)
        ├── examples.checks.mjs  their analytic checks
        ├── plot.js              the canvas charting helper g
        ├── modules/ccnlib.js     optional reusable model library (CCNLIB)
        ├── page.mjs             reads index.html's script tags (shared by the gate and the bundler)
        ├── validate.mjs         the Node correctness gate
        └── bundle.mjs           optional: the app as one self-contained page
```

---

## Design lineage

The pattern was distilled from a full drift-diffusion decision simulator (after Bogacz,
Brown, Moehlis, Holmes & Cohen, 2006) — a seedable per-trial RNG, a trial-by-trial player, and
fixed-axis histograms — and generalised into a builder for any model.

---

MIT licensed, Joonoh Park ([github.com/Joonoh991119](https://github.com/Joonoh991119))
