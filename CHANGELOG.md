# Changelog

The plugin version lives in `.claude-plugin/plugin.json` only. Releases before 1.22.0 are described
in the git history.

## 2.3.0

The gate holes that the review of 2.2.0 found and 2.2.0 left open (`docs/BACKLOG.md`, "Found by the
review of 2.2.0 and not fixed"). Each was first reproduced on 2.2.1, then fixed, then given a test
that fails without the fix. A question is written differently from 2.2: see "Upgrading" in
`MIGRATION.md`.

### A question's options carry what they claim (a change to how a question is written)

In 2.2 a question had one `expect`, and nothing tied it to an option: `answer` could point at an
option that says the opposite and the gate passed. Now an option is a text or `{text, expect}`:

```js
options:[ {text:'Fewer errors, slower decisions', expect:[{metric:'err', change:'down'}, {metric:'rt', change:'up'}]},
          {text:'Fewer errors, faster decisions', expect:[{metric:'err', change:'down'}, {metric:'rt', change:'down'}]},
          'The walk never ends' ], answer:0, set:{z:2},
```

On every seed it tries, the gate requires that the simulation does what the answer's `expect`
claims and does not do what the `expect` of any other option claims. It fails:

| Was accepted in 2.2.1 | Now |
|---|---|
| `answer` moved to an option the simulation contradicts | the old answer's claim still holds on a wrong option, and the new answer's does not |
| `expect:{near:0, within:1e12}` | "cannot fail": no state the gate ran (the start of the question, each control's ends and three inner values, the presets) is outside the band. The same for `change:'same'` |
| `set` equal to the state the question starts from | each control named in `set` must change, and must be shown in the state the question ends in |
| `expect` on the question | "expect belongs to an option" |

The 18 shipped questions are rewritten this way: the 18 answers and 47 of the 54 wrong options
carry an `expect`; the other seven claim something no metric of their model measures.
An answer whose wrong options carry no `expect` is a warning: the gate then checks the answer against
nothing the reader could have chosen instead. `node validate.mjs --seeds N` tries the questions on N
seeds instead of eight, and `node tests/questions.mjs --seeds N` reports how often each claim goes the
wrong way.

### `when` that no reader can meet

The gate fails a control whose `when` lists no value, names a value the other control's slider does
not stop at, or waits on a control that itself can never show (two controls waiting for each other,
or a longer cycle). Values that a default, a preset or a question sets count as reachable, off the
steps or not. Two presets that
differ only in controls hidden in both fail as twins: a reader would see the same controls under
two names.

### Sweeps

- **No run at the swept control's own value.** With a sweep on, one slider move made one run more
  than the sweep has values, at a value the page does not show, and if that run threw, the error
  replaced the whole sweep. The page no longer makes it. The playhead takes its length from the
  longest pane that has a result. **Pin** during a sweep runs the model once at the control's own
  value, pins that and turns the sweep off.
- **More than twelve values are refused**, in the sweep bar, with a step that fits ("0:0.1:2 is 21
  values inside the range of the control and a sweep takes at most 12. A step of 0.2 fits.").
  Before, the twelve lowest were kept. A range that runs past the control keeps its values inside it.
- **sweep off** in the sweep bar. A swept control that `when` hides took its sweep button with it;
  the bar now says the control is hidden and can end the sweep.
- **Save data during a sweep** names the swept control (`swept`) and holds the panes and the sweep
  points; `data` is `null` and `metrics` is empty, because there is no result at the control's own
  value.
- **`theory` on a whole-number control** is evaluated at the control's steps, not between them.

### Phase plane

`CCNLIB.plane.fixedPoints` has two more kinds. A point whose linearisation neither grows nor decays
is a `centre` (it was `unstable`), and one with a zero eigenvalue is `degenerate` (a double root, or
each point found on a line of fixed points; they were `stable` or `unstable`). A point is called
degenerate when its slower rate is under 1e-8 of its faster one. The search now accepts a point
when the next Newton step is under 1e-9 of the box, whatever the size of the flow, so a flow
multiplied by 1e-8 keeps its fixed points and a box with unequal axes is searched evenly; it refines
each root past the first iterate that meets the tolerance, and takes up to 100 steps (40 before).

### The attractor example gives different digits (a correction)

The refinement moves the fixed points of the attractor example in the eleventh significant digit
(at `coh = 40`: S₂ of the upper stable point 0.037117388244 → 0.037117388245, which is also the value
the mirrored case `coh = −40` already gave). Two of its 183 baseline digests change, so the baseline
is captured again as `tests/baseline/v2.3.0.json` with the attractor listed as corrected against
`v2.2.1.json`. No metric and no view of the example changes.

### Also

- A parameter cannot be named `seed`: a link wrote the seed of a pinned result and that parameter
  under the same key, `pin.seed`.
- Answering a question that opens another lens writes that lens to the address bar.
- The gate evaluates every metric and its `theory` at three inner values of each control, not only
  at the ends, so a metric that is not a number in between fails.

### Fixed after the review of this release

One independent reviewer read `e7e370e..41b19eb` and reproduced each of these on a copy; each was
checked in the code before it was fixed.

- **`plane.fixedPoints` invented fixed points.** The first version scaled its tolerances to the
  fastest of its 49 start points. Where the flow spans many orders of magnitude (an exponential
  spike current: AdEx on V from -80 to 0 mV) that accepted start points as roots: 10 points, none of
  them one of the true two. The tolerances are now local. It also called a node, a saddle and an
  unstable point `degenerate` when their rates differed a million-fold; the threshold is now 1e-8.
- **The gate stopped with a stack trace** on an answer with `expect: null`. It now prints the FAIL
  line. `questions:{}` and `presets:{}`, which stopped 2.2.1 the same way, do too.
- **A question answered during a sweep** drew its lens before the model had run: a console error
  per view, then the right picture. The lens is now opened after the run.
- **A `when` value off the steps that a default or a preset gives** was failed as unreachable.
- **Pin during a sweep of a model that fills in through `runChunks`** turned the sweep off and
  pinned nothing.
- **A typed range was counted before it was cut to the control**: `0:0.5:100` on a control from 0
  to 2 was refused as 201 values.
- **A question could `set` a control that `when` hides**, so the reader saw nothing move. The gate
  fails it, and a `from` on a control hidden at the start.
- **The playhead of a sweep had the length of its first pane**: a sweep over the number of trials
  read "20 / 20" beside panes of 1,500 trials. It now has the length of the longest pane.
- **A metric that is the same in every state** (a conserved quantity) failed "cannot fail" with any
  band. The rule now applies only to a metric that moves.
- **`theory` on a whole-number control with a step of 10** was evaluated at 13, 16, 23.

The same reviewer then checked those fixes (`41b19eb..19e1a90`): seven of its nine findings were
fixed outright, and it found four defects in the fixes, which are fixed too:

- **`plane.fixedPoints` took a slow drift for a fixed point.** The second version compared the
  residual with the fastest local rate, so `dx = -1000(x - 1), dy = 0.00001(y² + 0.1)`, which has no
  fixed point, returned six. It also lost a root where the whole Jacobian vanishes
  (`dx = -(x - 0.3)³, dy = -(y - 0.3)³`). Acceptance is now by the size of the Newton step.
- **A link's `head=` kept overriding the reader** while the panes of a slow sweep were still
  arriving. The link's playhead now applies only until the reader touches the page.
- **A metric that never moves passed any band**, `near: 5, within: 1e12` included. A band around
  such a metric must be within a thousandth of its value.
- **A range on a whole-number control was counted before rounding**: `10:0.25:14` was refused as 17
  values. It is five.

These last four fixes were not reviewed again; the tests named under Evidence cover them.

### Evidence

- Each item was reproduced on 2.2.1 first. The gate passed `{near:0, within:1e12}`, a `set` equal to
  the start, an `answer` moved to a contradicting option, a `when` cycle, `when:{…:[]}`, a `when`
  value off the slider's steps and two presets that differ in a hidden control. In Chrome, one slider
  move with a sweep of 12 values made 13 runs; `0:0.1:2` kept 0 to 1.1; a throw at the control's own
  value replaced the sweep; a hidden swept control left no way out but Pin; a parameter named `seed`
  overwrote `pin.seed`; `theory` was evaluated at n = 1.117, 1.233, …; the address stayed on the old
  lens after a question. `plane.fixedPoints` called the centre of dx = y, dy = −x `unstable`, returned
  seven `stable` points for dx = 0, dy = −y, and found one of three fixed points of a flow scaled by
  1e-8. The report of a double root coming back as three points was not reproduced: dx = x², dy = −y
  gave one point, labelled `stable`.
- `node tests/run.mjs --browser`, on the final state: 7 steps passed in 483 s. The gate takes
  12.7 s (11.6 s before).
- Mutations: 80 (62 before), 77 killed by the gate, 2 more by the baseline, 1 more by the browser
  smoke, none survived. The 18 new ones are all killed by the gate: a band that cannot fail, a `set`
  that changes nothing, an answer moved, a wrong option that holds, an `expect` on the question, a
  `when` cycle, an empty `when` list, a `when` value off the steps, presets that differ in a hidden
  control, a parameter named `seed`, a metric that is NaN between the ends, a question that sets a hidden
  control, and six in `plane.fixedPoints` (centre called unstable, degenerate missed, degenerate
  too eagerly, a residual compared with the fastest rate, an absolute tolerance on the residual and
  on the Jacobian).
- Browser smoke: 71 checks passed, thirteen of them new: `sweep-no-live-run`,
  `sweep-too-many-values`, `sweep-range-whole-numbers`, `save-data-in-a-sweep`,
  `sweep-past-a-failing-value`, `pin-from-a-sweep`, `pin-from-a-sweep-chunked`, `sweep-off-button`,
  `sweep-playhead-longest`, `link-head-yields-to-the-reader` (it fails on the page before that fix:
  `40/200`), `question-during-a-sweep`, `theory-at-whole-numbers` and `counted-fixture-errors`; `predict-then-check` also requires the address to follow the lens.
- `node tests/questions.mjs --seeds 300`: on 300 seeds, for all 18 questions, the answer's claim
  failed on none and no wrong option's claim held on any. The three attractor questions were run
  again after each change of the fixed-point search, with the same result.
- `tests/bare-app.mjs` has a case for an answer with `expect:null` and for `questions` and `presets`
  that are not lists (a FAIL line each and the summary, no stack trace), and one for a metric that
  never moves (a band of 1e-6 passes, a band of 1e12 fails).
- Baseline: `tests/baseline/v2.3.0.json` was captured from `git archive 3216d10`. Against
  `v2.2.1.json` the schema and draw sections are identical and two `simulate` digests of the
  attractor differ (`coh=40`, `Jc=0`). The fixed-point search was changed twice after that
  capture (see above); all 183 digests of the examples are the same with it.
- `docs/shots/bayes-sweep.png` and `docs/shots/ddm-metrics.png` were regenerated (the sweep bar has a
  new button). The other shots and the three pair GIFs were regenerated and differ by no pixel, or by
  anti-aliasing only, so they are not committed again.
- Not run: the evals (`claude plugin eval`), and any browser other than Chrome.

### Known and not done

- The reachability check of `when` treats each condition on its own. Two controls that each hide
  the other can make a third unreachable without the gate noticing.
- "Cannot fail" catches only a band that covers every value the metric takes in the states the gate
  runs. A band wider than the change it should rule out passes unless a wrong option's `expect`
  catches it, which is why an answer with no such option is a warning. A metric that is conserved
  but drifts numerically between states can only carry a band that the rule fails.
- A 2.2 link with `sweep=` and `head=` counted the playhead against the run at the swept control's own
  value; it is now counted against the longest pane.
- A link with `sv=` holding more than twelve values falls back to the default values without a
  message. **Copy link** never writes such a link.
- For a model whose runs take longer than one task, a sweep opened from a link starts with the
  playhead at the end until the first pane has a result.
- `plane.fixedPoints` finds a line of fixed points only where one of its 49 start points lies on it
  (as before), and labels a root whose whole Jacobian vanishes by the rates just beside it (`stable`
  for `dx = -x³, dy = -y³`), not `degenerate`.
- Everything else under "Known and not done" in 2.2.0 and 2.1.x.

## 2.2.1

Patch release: a question's answer no longer depends on the reader's luck with the seed.

The review of 2.2.0 reported that two shipped questions could be wrong on the seed the reader has.
Run on 204 seeds (the page's default, the three gate seeds and 200 others), before this change:

| Question | Failed on | Why |
|---|---|---|
| Hopfield 1 (`overlap` near 0 within 0.5 at corruption 0.5) | 10 of 204 | one cue at corruption 0.5 really does land on the target now and then (overlap 1.00 on 4 of the 10) |
| Kuramoto 1 (`r` near 0.2 within 0.15 at K = 0.5) | 21 of 204 | the final r at K = 0.5 has a median of 0.13 and a 5th percentile of 0.03; the band was centred too high |
| Attractor 1 (`p1` near 50 within 15 at coherence 0) | 1 of 204 | pool 1 won 35 of about 100 trials on `seed-k4fo`: a three-SD draw of a fair coin |

### For a reader

- **Hopfield: a recall rate.** A new metric, **cues recalled**, is the share of 50 fresh cues with
  the same corruption that settle on the target itself (its reverse does not count). It is about
  100% at the default corruption 0.18, 56% (38 to 76) at 0.4, and 0 to 8% at 0.5 over 100 seeds.
  Question 1 now asks about it: "Rarely: … most cues settle somewhere else", with
  `expect: recall goes down and ends within 20 of 0`.
- **Kuramoto: r over the last quarter.** The metric `r` is now the mean of r over the last quarter of
  the run instead of its last sample. At K = 0.5 it lies between 0.04 and 0.26 on 300 seeds; at the
  default K = 3, between 0.85 and 0.96. Question 1 expects it within 0.15 of 0.15.
- **The answer says when this sample misses.** After an answer the page checks the question's
  `expect` on the reader's own seed. If it does not hold, the answer adds "This sample (seed …) does
  not show it: pool 1 wins 81 % → 35 %. Change the seed to draw another sample." Attractor question 1
  is left as it is: about half is the right answer, and on a rare seed the page now says so.

### For an agent writing a model

- The gate runs each `expect` on eight seeds, the page's default seed first (read from
  `DEFAULT_SEED` in `index.html`), then `question-1` … `question-7`. It was three seeds without the
  page's default. The gate takes about 3 s longer (8.2 s → 11.4 s here).
- Eight seeds do not catch an `expect` that fails one time in twenty: the two old questions pass all
  eight. SKILL.md now says to base `expect` on a metric that does not hang on one sample, and to try
  a few hundred seeds before shipping a question.
- The rule for whether an `expect` held is `SIM.expectHeld(e, before, after)` in `engine.js`, used by
  both the gate and the page.

### Evidence

- After the change, all 18 questions hold on all 204 seeds except attractor question 1 (1 of 204,
  as above).
- `simulate()` of the Hopfield example returns one more number (`recall`), so the baseline was
  captured again as `tests/baseline/v2.2.1.json`; Hopfield is listed as corrected against
  `v2.2.0.json` and `v1.21.1.json`. No view draws differently.
- A new smoke check, `question-missed-on-seed`, answers attractor question 1 on `seed-k4fo` and
  requires the note, and requires no note on the default seed.

## 2.2.0

Minor release: the page gives numbers to read and questions to answer, a sweep takes the values you
choose, a link carries the whole screen, and a model can be varied in a session by editing its one
entry. The changes follow a survey of 27 existing tools and three trial uses by subagents (a
learner, a teaching assistant preparing a lesson, and an agent adding variations to a model). One
shipped example, the attractor network, changes its numbers; the reason is below.

### For a reader

- **Metrics.** A model declares the numbers it is read by: `metrics:[{key, label, unit, digits,
  about, value:(data, params), theory:(params)}]`. They stand in a strip above the views, with the
  closed-form value beside the simulated one where `theory` is given. With a pinned result each
  reads `pinned → now`. **Save data** writes them. Eight examples declare metrics (drift-diffusion,
  integrate vs one sample, attractor network, working memory, LIF, SIR, Hopfield, Kuramoto).
- **A metric against a swept parameter.** With a sweep on, each metric is drawn against the swept
  control, seven points by default, with the theory as a dashed curve. Sweeping coherence in the
  attractor network gives its psychometric and chronometric curves. Hovering a point reads it.
- **Sweep values are yours.** Type a list (`0.6, 1, 1.6`) or a range (`0:0.25:2`), two to twelve
  values; "even" goes back to evenly spaced values and "preset values" takes them from the presets.
  A choice or a switch can be swept too. The views show at most four of the values.
- **Predict, then check.** A model declares `questions:[{ask, options, answer, set, why, expect}]`.
  The page shows no answer until the reader picks one; it then pins the starting state, applies
  `set`, marks the right option and gives the reason. Eight examples carry 18 questions.
- **A link is the whole screen.** Copy link now also writes a pinned result (`pin=1`, `pin.<name>=`,
  `pin.seed=`), a sweep with its values (`sweep=`, `sv=`), a finished run (`still=1`) and the open
  question (`q=`). In the lesson a subagent prepared, 7 of 13 screens did not come back from their
  link before this.
- **Hover reads more**: the count of a histogram bar and the value of a heatmap cell.
- **Text size** now also scales the pane tags, the pin and sweep lines, the metric strip and the
  hover and playhead readouts. The rail keeps its size.
- **Presets are whole states.** A preset is the defaults with its `params` on top, so the same
  preset always gives the same screen, and it is lit only in exactly that state. Its note is shown
  under the chips. Before, a preset changed only the values it named, so its result depended on
  what was on screen before.
- **Autoplay** now takes about ten seconds for any playhead length, until the speed slider is used.
- **Titles that stay true.** The attractor and Hopfield views no longer state a fixed conclusion in
  the title: the title is computed from the state shown (for example "one stable state: there is no
  choice between two" at J_c = 0).

### For a session that changes a model

- **`when` on a parameter**: `when:{rule:1}` shows a control only while another control has that
  value, so a model option can be an `enum` or `bool` on the same entry with its own controls.
- **Phase plane.** `g.field` (arrows), `g.contour` (a level line of a grid, such as a nullcline)
  and `g.grid`, with `CCNLIB.plane.scan` and `CCNLIB.plane.fixedPoints` (Newton from a grid of
  starts, stability from the numerical Jacobian). Legends can show a line, a dashed line or a
  marker. `g.marker` takes `labelColor`.
- **The skill says how to vary a model**: `SKILL.md` has a "Variations" section (a number asked for
  is a metric, an option is an enum with `when`, options side by side are a sweep, a new plane is
  a grid drawn with the three helpers) and a "What fits, and what does not" section. The contract
  block now lists `metrics`, `questions`, `presets`, `source`, `from` and `when`.
- **`t.metric(id, key, params, seed)`** in a check returns the number the page shows.

### The gate

- Each metric must give a number (or `null`) at the defaults, at both ends of every control and at
  every preset; its `theory` likewise.
- Each question's `expect` (`up`, `down`, `same` within a tolerance, or `near` a value) is run on
  three seeds and must hold on all of them; a question without `expect` is a warning. All 18
  shipped questions are checked.
- Two presets that give the same state fail; a `when` that names a missing control or value fails.
- Extremes of a control with `when` are run with its condition met.
- `allFinite` now reads whole arrays; it used to stop after a fixed number of elements.
- The drift-diffusion check now also ties the two metrics and their `theory` to the closed forms it
  already used.

### The attractor example gives different numbers (a correction)

`simulate()` of the attractor network changed, so the baseline was captured again as
`tests/baseline/v2.2.0.json`; the other 20 examples give the numbers they gave at v1.21.1.

- **What was wrong.** A trial was called decided the first time either pool's *instantaneous* rate,
  which includes the noise, reached 15 Hz, and the pool that was higher at that instant was named
  the winner. Over 200 seeds at the defaults that rule named the pool that did not end high in 30
  trials and gave a mean time of 0.208 s; at σ = 0.05 the mean was 0.009 s, the first samples of
  the trial. The learner subagent saw "decided, pool 1" on a trial that pool 2 won.
- **What it does now.** The decision is read from the rate the gating variables imply without the
  noise term. A pool wins a trial when it ends at or above 15 Hz while the other ends below; the
  decision time is when the winner first reached 15 Hz. This rule is not the paper's and is listed
  under the example's deviations.
- **The seed no longer depends on coherence.** The trial's noise was seeded with the seed and the
  coherence together, so a sweep or a pin over coherence also changed the noise.
- **A hundred trials.** `simulate()` now runs 100 trials (`trialRng(seed, n)`; trial 0 is the one
  drawn), so the page can show how often each pool wins and when: at the defaults pool 1 wins 88%
  of the decided trials, the mean decision time is 0.484 s and 96% of trials have a winner. A new
  **Trials** lens shows the two counts and the decision-time histogram.
- **Landscape lens.** It was a heatmap of flow speed. It is now the state plane: unit arrows, the
  two nullclines, the fixed points marked stable or saddle, and the trial's path. The paper's Fig.
  4B has S2 on the horizontal axis; this view has S1 there.

### Fixed after the review of this release

One independent reviewer read the first commit of 2.2.0 (`86c4ff5`). Three of its findings were
confirmed and fixed; the others are listed in `docs/BACKLOG.md`.

- **Sweep charts stayed on "computing…"** when a sweep had four values or fewer and its runs did not
  fit one task (for example `?model=attractor&sweep=coh&sv=0,8,25`): the charts were redrawn only
  after a value that has no pane. They are now redrawn after every run.
- **Sweep charts were not redrawn** when the window, the text size or the fonts changed, so a hover
  read the wrong point afterwards.
- **`CCNLIB.plane.fixedPoints` dropped a fixed point on the edge of the box** (the origin of two
  competing populations on [0, 2]²), because Newton's method ends a rounding error outside it. The
  box test now has a tolerance and the point is clamped; the gate checks this case.

### Also changed

- Integrate vs one sample: the note said the reward rate is non-monotonic in z. At the defaults it
  falls over the whole slider (its peak is near z = 0.1, below the range); the note now says so.
- Working memory: the Set size → precision panel is titled "drawn, not simulated: P ∝ N^-0.74".
- Drift-diffusion: before any trial has reached a bound the histogram says so; it used to read
  "0 trials, error 0.0%".
- A missing metric value reads `n/a`.

### Tests

- `tests/smoke.mjs`: ten new checks (metric strip, pinned and swept links, typed sweep values, a
  swept switch, hover on a chart point and a histogram bar, the question box, `when`, readouts at
  a larger text size), and one more after the review (charts filled after slow runs and redrawn on
  resize). The full run (`tests/run.mjs --browser`) passes 57 smoke checks on 61 screens.
- `tests/mutations.mjs`: 62 deliberate errors (8 new: a false `expect`, a metric that reads a
  missing field, a share that counts the other pool, a wrong `theory`, two presets with one state,
  a `when` on a missing control, saddles never found, one trial instead of a hundred).
- `tests/baseline.mjs` reads `v2.2.0.json` and also fails if any example other than the corrected
  one differs from `v1.21.1.json` in its parameters or its `simulate()` numbers.
- `evals/vary-ddm-option` is new: a variation of a shipped example, graded by the entry it leaves.
  It has not been run.
- `docs/shots/` and the three pair GIFs were regenerated; `ddm-metrics.png` and `ddm-question.png`
  are new.

### Known and not done

- Metrics and questions are declared for 8 of the 21 examples.
- A question is multiple choice with one change. There are no numeric answers with a tolerance, no
  sequence of screens as one lesson, and no hidden controls.
- A hosted page (a single bundled file) keeps only the `#model-lens` part of a link.
- A model option is a parameter of the same entry; there is no `variants` or `extends` field.
- `g.bars` draws a histogram to 96% of the frame, not in data units; `plotting.md` says how to
  place a curve on it.
- `--against` compares a digest of everything `simulate()` returns, so a new field in the result
  reads as a change.
- A point of a sweep chart cannot be clicked to load its value.
- The agent cannot see the page; it works from a copied link and a screenshot.
- The survey's strongest source for predict-then-reveal (Kim, Reinecke & Hullman 2017) was read
  as an abstract only.

## 2.1.4

Patch release: the working-memory example now carries its source. Shipped `simulate()` results
and drawings are unchanged.

- **Working memory: source, provenance and presets.** The example cites Bays, Catalao & Husain
  (2009), read from the journal PDF (10 pages). `source.equations` lists Eq. 2 (the
  three-component mixture, which is what `simulate()` samples), its symbols, Eq. 1 (the
  two-component model it extends) and the power law of p. 2. Four presets load the paper's fitted
  values for 1, 2, 4 and 6 items: the proportion of random responses from the text (1%, 5%, 16%,
  14%, p. 7), and the SD and the proportion of non-target responses read off Fig. 3d–e (13.8°,
  17.9°, 21.7°, 24.7°; 0, 0.03, 0.12, 0.29). The read-off was made on the page image at 300 dpi;
  the same method gives 0.012, 0.050, 0.158 and 0.137 for Fig. 3f, against the 1%, 5%, 16% and 14%
  of the text. The defaults are not the paper's and are tagged `assumed`. A check ties each
  preset's κ to the SD read off Fig. 3d.
- **No target, and the report says so.** The fidelity report gives `wm: INCONCLUSIVE`. The numbers
  the paper states in its text are either the fitted proportions, which are this example's inputs,
  or statistics of the subjects' data that this example cannot be held to, because its array is the
  same on every trial while the paper draws new colours on every trial. The 49% fall in precision
  from one to two items (p. 4) is the case in point: at the presets the example gives about 52% for
  pooled trials without the paper's chance correction, and about 59% with it (runs of 200 trials).
- **Stated, not hidden.** The deviations say that the array is fixed, that κ does not change with
  N, and that the 0.74 of the Set size → precision panel is not from this paper, which prints no
  exponent.
- **README GIF.** `docs/pair-wm.gif` now steps through the four presets, read from the example by
  `tests/shots.mjs`. Before, it used κ = 30·N^−0.74 with the default β and γ at every set size,
  values that are not the paper's.

- **The gate now prints one warning for the shipped examples**: `wm: no number from the source is
  checked`. `tests/bare-app.mjs` used to require no warning at all after one example is deleted;
  it now requires no warning that the full template does not give. J chose this on 2026-12-07 over
  changing the example, a parameter-recovery target, or presets without a source.

### Known

- A number from the paper could be checked only if the example drew new colours on every trial.
  That changes `simulate()`, so it changes the baseline; it was not done.

## 2.1.3

Patch release: the drift-diffusion example now carries its source. Shipped `simulate()` results
and drawings are unchanged.

- **Drift-diffusion: source, provenance, presets and targets.** The example cites Ratcliff &
  McKoon (2008), read from the author manuscript (PMC2474742), whose page numbers the references
  use. The paper prints no update equation, so `source.equations` lists what it states: the
  process in words, the random walks of Fig. 2, and the two relations of p. 16 for the model with
  no across-trial variability. Each default is tied to Fig. 2 (its middle panel, p = .55 and
  a = 20, is A = 1, c = 1, z = 1 at 0.1 evidence unit and 0.01 s per step) and tagged `inferred`
  or `assumed`. Four presets: the three panels of Fig. 2 and the 75% correct point.
- **Three numbers from the paper are measured on `simulate()`.** Proportion correct where
  drift × bound ÷ noise² = 0.55: paper 0.75, simulator 0.7555. Mean error RT over mean correct RT
  with one drift rate and the start halfway: paper 1, simulator 1.016. Mean decision time where
  drift × bound ÷ noise² = 1.92 as a fraction of the zero-drift mean: paper 0.5, simulator 0.486.
  The fidelity report says `VERIFIED` for the model, with the five parameters and four deviations
  listed as open for a person.
- **Stated, not hidden.** The example is the simplified model: no η, sz, st, Ter or start bias, so
  the fits of Tables 1 and 2 are not offered as presets. The paper's "about 4:1" and "about 2:1"
  for the change of the .9 and .1 quantiles (p. 4) are not targets: they are given as typical, with
  no condition, and at Fig. 2's own values this model gives about 14:1 (drift) and 6:1 (boundary).

### Known

- The working-memory example still has no source. Bays, Catalao & Husain (2009) could be read only
  as web text, without the pages or Fig. 3d–f, which hold the fitted values per set size.

## 2.1.2

Patch release: the README and the guide show the 2.1 page, one drawing fix, and the evals were run.
Shipped `simulate()` results are unchanged; the draw baseline was re-recorded for the label change.

- **A vertical line's label no longer lands on the plot title.** `g.vline(x, {label})` writes its
  label above the frame, where a title already is. When the two would overlap, the label is now
  drawn just inside the top of the frame. The examples had the overlap at their defaults
  (attractor "decided, pool 1", Kuramoto "K_c", SIR "threshold R₀=1", the Bayesian observer's μ₀,
  and others): 26 of the 172 recorded draw streams changed. `docs/shots/compare.png` is the one
  gallery image that changed and was retaken.
- **README and guide.** Three screenshots of what 2.1 added: a sweep, a pinned run, and the Source
  and provenance box. `tests/shots.mjs` takes them by using the page before the capture. The
  README and the guide say how to update an installed copy, and why `/plugin install` answers
  "Marketplace not found" before the marketplace has been added.
- **The evals were run for the first time.** `claude plugin eval` against the installed 2.1.1, one
  run per case and no baseline arm: 5 of 5 cases passed (16 graders) in 341 s for $3.38. One run
  per case is a single sample, not a pass rate. `tests/README.md` has the command.

## 2.1.1

Patch release: four items from the open list of 2.1.0. Shipped `simulate()` results and drawings
are unchanged.

- **A sweep no longer holds the page for four runs.** Sweep runs are made in the same task only
  while that task, the live run included, stays within 50 ms. The rest are made one per task: a
  pane that waits is dimmed and tagged "not updated yet", also in a saved PNG (it says "computing…"
  if it has no picture yet), and a new slider move drops the runs still waiting. With
  the Kuramoto example, turning sweep on held the page for 257 ms (headless Chrome, three runs); it
  now holds it for 55 ms (the live run) and then for one run at a time, at most 55 ms. A model that
  fills in through `runChunks` still makes each sweep pane in one piece.
- **A slider move redraws on the canvases already there.** The view cards were rebuilt on every
  run. They are now rebuilt only when the model, lens, views or panes change, so a pane keeps its
  last picture until the new one is ready.
- **The swept view is drawn once fewer.** In a sweep the live pane is hidden; it was still drawn,
  twice. The second drawing that finds the shared axes remains for the panes on screen. Measured in
  headless Chrome over the 21 examples with every canvas read back each frame: at most 5 ms per
  frame pinned and 10 ms with four swept panes, so it is left as it is.
- **The gate checks a model that `MODEL_ORDER` leaves out.** A model in `MODELS` without a tab
  was warned about and then skipped, so a broken one, or one that claims a paper, passed. It is now
  linted, simulated, drawn and reported like the others; the warning stays. When `MODEL_ORDER` is
  empty the gate names the models it found in `MODELS`. An entry with a null parameter or a null
  lens fails with lines and a summary; it used to end the gate with a stack trace.
- **An `enum` whose labels are digits opens from its own link.** `?p.<name>=2` was matched
  against the labels first, so with the options 2, 4, 8 the link written for the third option
  opened the first. Digits that are a valid option index are now read as the index, which is what
  **Copy link** writes.
- The browser smoke counts console errors and outside requests after its last block; the toolbox
  block ran after that count. Its pinned-reference comparison first redraws the reference until two
  readings agree: Chrome draws a canvas differently once it has been read back, which the rebuilt
  canvases used to hide. The comparison itself is still pixel for pixel.

One independent review of this release found six defects (one medium: a PNG saved while panes
waited mixed old and new results with no mark). All six are fixed above and each has a check.

Known: a pane that waits keeps its old picture at its old size until its run ends, so it is
stretched if the window is resized meanwhile. Two parameters with the same label, unit and range
give the same pane tags, so switching the sweep between them keeps the dimmed pictures until the
runs end.

Still open from the 2.1.0 list: marking a control with no effect, half ticks on a whole-number axis,
annotations on shared axes, the phone layout, diagram text at 390 px, the plugin download, a typed
target value or a wrong page reference, and a view whose number of plots varies.

## 2.1.0

Minor release from an adversarial review of the whole system (the GUI in a real browser, and the
plugin as a workflow). Shipped `simulate()` results are unchanged; the draw baseline was re-recorded
for the tick change below.

### A model from a paper now carries evidence

The review's main finding: nothing checked a built model against its paper. A leaky integrate-and-
fire model with the wrong constants and the blurb "reproduces Fig. 2" passed the gate.

- A model can declare `source` (citation, equations with page references, deviations), `from` on
  every parameter (`paper:`, `assumed:`, `inferred:`) and `presets`. The page shows them under
  "Source and provenance" and tags each parameter.
- The gate fails a sourced model that has no check, and warns when its check compares no number
  from the source. `t.target(label, paperValue, measured, tolerance, where)` does that comparison.
- `node validate.mjs --report` writes `FIDELITY.md`: equations and references, the parameter table
  with provenance, paper value beside simulator value, deviations, and a status per model
  (`VERIFIED`, `NOT VERIFIED`, `INCONCLUSIVE`). A model the gate fails anywhere (schema, drawing, a
  parameter extreme) is `NOT VERIFIED` even if its targets pass; one with no number checked is
  `INCONCLUSIVE`. Assumed values and deviations are listed as open items for a person. Warnings are
  repeated at the end of the gate output.
- The skills end a review after one pass and one focused follow-up on its fixes, and do not run the
  deterministic gate again without a change. A stage that did not run is reported as not run. The
  final report is a table of checks with evidence and a list of open items for a person.
- A target must say where in the source its number is, and a tolerance as large as the value fails.
  A source needs at least one equation. The gate warns when a check never runs its own model.
- What the gate cannot catch: a target whose measured value is typed in by hand, or a page reference
  that is wrong. That is what the reviewer with the paper's pages is for.
- The attractor example is the worked case: constants and equations from the Appendix of Wong & Wang
  (2006), and targets read off Fig. 4B.
- `paper-to-sim` was rewritten around this: the interview asks about values the paper leaves out,
  no file is written before the user approves the spec (including every assumed value), the build
  ends with the fidelity report and one status word, and the reviewer is given the paper's pages
  instead of the builder's transcription. A check is never loosened to pass; after two failed fixes
  the equation is re-read from the page.

### The page

- Moving a slider keeps the playhead where it is. It used to restart playback from frame 0, so the
  result on screen vanished at every adjustment (up to 167 s to see a 2,000-trial histogram again).
- **Pin** now draws the pinned and the live result on the same axes. Each pane used to autoscale,
  which hid the difference being compared.
- **sweep** on any numeric parameter shows every view at four values, side by side on shared axes.
  Pinned and swept panes follow the playhead and carry a label, also in the saved PNG.
- Presets, a modified mark and a reset on each field, a value readout on hover, **PNG** per view,
  **Save data** (JSON with parameters, seed, source and data), keyboard transport (Space, arrows,
  Home, End), and **New sample** (the old Re-simulate replayed the same seed).
- Axis ticks fall on round numbers (0, 0.2, 0.4 instead of 0.667, 1.334).
- The long note is folded under "Equations and what to look for", so the sliders are on screen.
- Copy link includes a paused playhead and the text size; `#model-unknownlens` opens the model; a
  number typed out of range is corrected on Enter.

### Plugin

- `scripts/scaffold.mjs` copies the template, handles `--bare`, and refuses a folder that is not
  empty (`.git` alone does not count). With `--force` it first copies every file it will replace
  into a `.scaffold-backup-*` folder. The skills, the agent and `/ccn-sim:scaffold` call it; the copy used to be prose that an
  agent could run over an existing `engine.js`.
- Skill and agent descriptions lead with cognitive and computational neuroscience.
- "An older app" in the skill covers apps made by model-scope (`MSLIB`).
- `LICENSE` added (the reproduced paper figures are excluded from it), a GitHub Actions workflow
  runs `node tests/run.mjs`, a stale tracked `.pyc` is gone.
- A fifth eval case, `from-notes-ground-truth`, builds from methods text with known firing rates and
  grades the fidelity report. The evals are still authored, not run.

### Fixed after two independent reviews of this release

- The report said `VERIFIED` while the gate failed: a check that threw after a passing target, a
  failure elsewhere in the gate, or a run that stopped early and left the old `FIDELITY.md`. A
  status is now `NOT VERIFIED` whenever the run fails, and a run that stops early rewrites the
  report to say nothing is verified.
- `--report engine.js` overwrote `engine.js`. `--report` now takes only a `.md` file, `--snapshot`
  and `--against` only `.json`, and an unknown option stops the gate.
- A target compared with 0 accepted any tolerance: it is now warned about and listed as an open
  item. A tolerance above half of the paper's value fails. `from: 'assumed'` needs its reason.
- Presets are simulated and drawn by the gate, must set a parameter, and must be whole numbers for
  whole-number parameters. A sourced model with no preset is warned about.
- The attractor check now also proves that `simulate()` is the step function whose fixed point is
  compared with Fig. 4B, so changing the model's wiring fails the gate.
- `Plot.niceTicks` did not end on an axis one rounding step wide, which exhausted memory in the
  gate and would freeze the page. The loop is bounded.
- Sweep and Pin drew every pane's tallest histogram bar at full height, so panes with different
  counts looked the same. Histograms now share one bar scale; rasters, heatmaps and images keep
  each pane's own axes instead of a shared axis they do not follow.
- Sweep values are on the slider's own grid, and a lens switch reuses the sweep's runs.
- A simulate error no longer sends the playhead to the end when the model runs again.
- `?model=a&p.x=1#b` applied `p.x` to model `a` while opening `b`.
- The scaffold script stops on an unknown option and checks the folder before it copies anything.
- The `playhead-kept` browser test started at the end of the run, where it could not fail.

### Known and not done

- A control that has no effect in the current lens is not marked.
- An axis that holds integers can still get half ticks (0, 0.5, 1); the toolbox cannot tell.
- A view's own annotations, placed in data coordinates, can land on the data once axes are shared.
- On a phone the plots and the sliders cannot be seen together.
- Diagram views (`g.flow`, `g.graph`) clip text at the largest text size and at 390 px.
- Installing the plugin still downloads `docs/` and `tests/`.
- The gate cannot tell a measured value from a typed one in `t.target`, or whether a page reference
  is right. The reviewer, who gets the paper's pages, checks both.
- A sweep runs four simulations at once on the main thread, so a heavy model blocks the page while
  it sweeps.
- While a reference is shown, each view is drawn twice per frame to find the shared axes.
- A view that draws a different number of plots at different parameter values keeps its own axes.

## 2.0.1

- README: the third paper-vs-GUI GIF is now a parameter sweep. Bays, Catalao & Husain (2009) Fig. 2a
  beside the working-memory model as set size goes 1 → 2 → 4 → 6 with κ following the power law; the
  recall-error distribution widens and swap bumps appear. It replaces the Körding et al. (2007)
  structure diagram, which did not show what the GUI computes.
- `tests/shots.mjs`: a pair is either a playhead scrub or a list of `variants` (URL settings, each
  labelled in the GIF), and can capture chosen view cards (`cards`).

## 2.0.0

Major release: the plugin is renamed. Shipped models and their `simulate()` are unchanged (the
baseline passes in full).

### Renamed: model-scope → ccn-sim

- Plugin `ccn-sim`, skill `ccn-sim`, commands `/ccn-sim:from-paper` and `/ccn-sim:scaffold`, agent
  `ccn-sim-builder`, paths `skills/ccn-sim/`. The repository is `Joonoh991119/ccn-sim` (GitHub
  redirects the old URL). The marketplace name `joonoh-modeling` is unchanged.
- The model library is `CCNLIB` in `modules/ccnlib.js` (was `MSLIB` in `modules/mslib.js`). Apps
  generated before this release keep their own copy and are unaffected.
- To move an installed copy: `/plugin uninstall model-scope@joonoh-modeling`, then
  `/plugin marketplace update joonoh-modeling` and `/plugin install ccn-sim@joonoh-modeling`.

### README

- Three GIFs set an original paper figure beside the same model running in the template: Ratcliff &
  McKoon (2008) for drift-diffusion, Wong & Wang (2006) for the attractor network, Körding et al.
  (2007) for causal inference. `tests/shots.mjs --only pairs` rebuilds them with `tests/pairs.py`
  from the crops in `docs/papers/`.
- A References section lists the original paper behind every shipped example, each checked
  against Crossref, OpenAlex or Semantic Scholar.
- `docs/BACKLOG.md` lists canonical models not built yet (TD learning, Q-learning, actor-critic,
  predictive coding, Boltzmann machine, Hodgkin–Huxley and more), each with its paper and the views
  to build.

## 1.23.0

Refactor release. The public surface and every shipped model's `simulate()` are unchanged (the
baseline's schema and simulate sections pass); the draw section was re-recorded for the fixes below.

### No comments, no scattered constants

- Every code comment is gone from the template and the tests. What only a comment said now lives in
  the template `README.md`: the minimal model to paste, its check and the `t` toolkit, the
  `runChunks` pattern, the `MSLIB` randomness convention, and the link grammar. `tests/bare-app.mjs`
  takes the skeleton and its check from there.
- One palette: `Plot.TH` holds every colour and both fonts (`TH.rgb.<name>`, `TH.rgba(name, a)`), the
  canvas draws with it, and `plot.js` writes the page's CSS variables from it. The examples use theme
  tokens instead of colour literals. Text-size range (`Plot.FONT_SCALE`), playback speeds, timings
  and the default seed are each named once.
- `page.mjs` reads `index.html`'s script tags the way the browser does (HTML comments ignored, unquoted
  `src` accepted); the gate, the bundler and the test harness share it.
- The gate checks the `MSLIB` families that are present instead of requiring all fourteen.

### Fixes

- A colorbar's default tick labels show the value (they were rounded, so 0 to 0.384 read "0" and "0").
- Axis ticks no longer print floating-point residue such as `5.6e-17`.
- `frame({ margin })` merges with the defaults; a partial margin no longer blanks the panel.
- The process strip (`g.flow`) scales with the Text size control.
- `histify` no longer adds a bin when the range is an exact multiple of the bin width.
- Leaving a number field without changing it no longer re-runs the model; re-binding a lens keeps
  the chosen playback speed; views read the parameters the current data was computed with.
- An id such as `constructor` registers like any other.
- `vmWrap` and its check describe the range it returns, `[−π, π)`.

### Docs and tests

- README leads with example figures; the detail moved to `docs/GUIDE.md`. `docs-check` reads the
  tables there, guards its section markers, counts the README keyword table, and checks every
  relative link and image in the main docs.
- `tests/hero.py` builds the README hero from what `shots.mjs` measures, in the template palette,
  with any system font. The browser channel and viewport are named once in the test harness.

## 1.22.0

Minor release. The public surface is unchanged: the plugin, skill, command and agent names and roles,
and the paths `skills/model-scope/`, `skills/paper-to-sim/`, `commands/scaffold.md`,
`commands/from-paper.md`, `agents/model-gui-builder.md`. No shipped model changes behaviour: the
golden baseline (`tests/baseline/v1.21.1.json`, captured from v1.21.1) passes on the schema and
`simulate()` sections. Apps generated before this release are standalone copies and are unaffected.

### The gate bites (`validate.mjs`; it only got stricter)

- It loads exactly the scripts `index.html` loads, in order, with the real `plot.js` on a recording
  canvas (no hand copies), and uses a seeded RNG, so two runs print the same text.
- Schema lint for every model; same seed gives the same result; every view drawn at the start,
  middle and end of its playhead, at defaults and at every control's min and max; a view must draw
  data, not only axes.
- Analytic checks keyed by model id in `<script>.checks.mjs` files, skipped for absent models. A
  model of yours with an example's id hides that example: the gate warns and does not run the
  example's check against your model. `simulate(p, env)` gets `env.params` in the gate as on the page. The
  examples gained checks against independent references (drift-diffusion error rate and decision
  time against the closed forms with the continuity correction, the Bayes filter against an
  independent recursion, and others). A model with no check is still a counted warning.
- The page itself: missing scripts, external hosts or network APIs fail; the bundle is checked when
  `bundle.mjs` is present.
- A seed-dependent `simulate()` throw in the view-render pass fails (it used to skip that model in
  silence); every `#model-lens` link must open its own screen (ids and lens keys with `-` can shadow
  each other); the bundle check also reports SVG `href` and CSS `url()` / `image-set()` references to
  files.
- `--snapshot f.json` / `--against f.json`: an opt-in regression lock for a researcher's own models.
- Seeded-error probe: the gate alone now catches 51 of 54 (before: 7 of 46).
- Every exported `MSLIB` function is called directly by at least one closed-form check, including the ones no shipped
  example uses (Kalman update, Izhikevich step, `qUpdate`, `choose`, `besselI1`, `fisherInfo`,
  central tendency, the efficient-coding bias curve, the number-game helpers, `rl.softmax`,
  `popVector`, `ringStep`, `wilsonCowanStep`, `ciEstimate`, and others).

### Template

- `engine.js` is split: the core (RNG, `npdf`, `runChunks`, an empty registry with a commented
  skeleton) where your models go, and `examples.js` with the 21 worked examples, registered after
  yours. Deleting `examples.js`, `examples.checks.mjs` and its script line leaves a working app
  (empty state, clear gate message) instead of a crash. Pure code motion, proven by the baseline.
- Toolbox (`index.html`): a typed 0 no longer becomes the default; a keyboard lens switch no longer
  cancels a `runChunks` computation; the active tab scrolls into view; parameters are remembered per
  model; a `simulate()` error is shown and recovers, including a throw in a later `runChunks` chunk
  (it used to leave the loading overlay on); when the last chunk lands the lens is bound again, so
  `anim.length` and `stages` may depend on the finished data; a typed value in an integer field is
  rounded at once; a copied link is hidden as soon as the state it describes changes; `?text=` is
  clamped to the slider's range.
- Accessibility: landmarks, one `<h1>`, a name for every control and canvas, a polite live region,
  4.5:1 text contrast, a visible focus ring; the playhead, speed and text-size sliders announce their
  value in words (`aria-valuetext`), and the loading overlay is a named progress bar. axe: 0 violations on all 60 screens (before: 5 rules
  failed on every screen).
- Phone layout: at 400 px no model overflows (11 of 21 did) and the first plot is on the first
  screen.
- Links: `#model` / `#model-lens` (the form a hosted page passes through), `?p.<name>=` and `?seed=`,
  a **Copy link** button, optional `SIM.APP = {title, tagline}`.
- **Pin**: keep the current result and see it beside every view, with one line naming what differs.
  Pin keeps the parameters the result was made with, even when pressed while a slider change waits.
- `bundle.mjs` (optional, plain Node): the app as one self-contained page, a fragment for a host such
  as an Artifact, or `--standalone` for a complete document.
- `plot.js`: `Plot.nearestY`, `Plot.ramp`, `Plot.RAMPS`; `examples.js` uses them instead of 11 copies
  of the same search and inline colour ramps (draw output identical); one palette.

### Text corrections (no behaviour change)

- Wilson–Cowan: E and I do not oscillate "in antiphase"; I trails E by about a tenth of a cycle
  (measured: zero-lag correlation +0.78, lag 28 degrees at defaults).
- Hopfield: the weights are `W = (1/N) Σ`, as the code computes, not `(1/P) Σ`.
- Working memory: the note no longer says set size lowers precision in the simulation (kappa is the
  slider's value for every N).
- Attractor network: the Landscape lens is a flow-speed map, not an energy landscape.
- Modelbook: `centralTendency` takes four arguments; Wilson–Cowan uses `MSLIB.osc.wilsonCowanStep`;
  the Wong–Wang defaults are the paper's Appendix set, not its main-text set.
- Attractor network: the darkest point of the flow-speed map can be the saddle, so it reads
  "dark = slow, near a fixed point", not "dark = attractor".
- POMDP: Compare sweeps the tiger penalty, not listening accuracy; less accurate listening does not
  widen the listen region (at defaults it shrinks from 92% to 86% of beliefs between a = 0.85 and 0.55).
- Causal inference: the bias curve is labelled visual bias vs disparity; it is N-shaped only when the
  two senses are comparably reliable (at the defaults, sigma_V = 2 and sigma_A = 8, the expected visual
  bias is monotone and small).
- Integrate vs one sample: the single-sample frontier is not flat; it trades only by observing longer.
- Retina: the DoG kernel is zero-sum only near surround weight 1; a stronger surround removes coarse
  contrast most (band-pass), it does not sharpen edges in the RMS sweep.
- Kuramoto: the marked K_c is the noise-free value; phase noise raises the real threshold.
- Spatial SIR: the Curve lens shows totals over the line of sites, not a well-mixed population.
- LIF: the f-I curve is noise-free; the current noise is drawn per 0.5 ms step.
- Self-attention: the attention map put query 0 in the top row while the y ticks count up from the
  bottom; it now draws query i in row i (a drawing fix; `simulate()` is unchanged).
- These text and drawing fixes changed eight draw digests (causal, compare, retina, attention),
  re-recorded in the same commit; schema and `simulate()` digests are unchanged.
- Template README lists all 21 models (it listed 18); `ui` has eight fields (docs said three).

### Plugin conventions

- One version field (`plugin.json`); the marketplace entry no longer repeats it. Short descriptions.
  `repository` added; no email address in the repository.
- Commands are user-typed only (`disable-model-invocation: true`), with `argument-hint`. Paths use
  `${CLAUDE_PLUGIN_ROOT}` / `${CLAUDE_SKILL_DIR}` instead of plugin-root-relative paths and a `:-.`
  fallback. `scaffold --bare` starts without the examples.
- Agent: `name` set; `model: inherit` instead of forcing Opus; it returns open questions to the
  caller (a subagent cannot ask the user).
- paper-to-sim delivers a verified local URL always, an Artifact when the tool is available and the
  user wants a link, a tunnel or a deploy only on request.
- `MIGRATION.md` no longer claims hooks that do not ship.

### For maintainers

- `tests/` (never shipped in an app): golden baseline, mutation probe, bare-app check, docs
  consistency check, headless-Chrome smoke (axe, phone, links, Pin, bundle), gallery screenshots.
  `node tests/run.mjs [--browser]`.
- `evals/`: four cases for `claude plugin eval`, authored but not run.

### Deferred

Not done in this release, on purpose:

- **Plot readability (planned 6b)**: round 1-2-5 ticks, a left margin sized to the tick labels, a
  process strip that wraps instead of truncating names, one font helper for the custom views,
  captions that wrap. It changes how most screens look, so it needs the draw baseline re-recorded and
  every screenshot regenerated in one reviewed change. Until then, at large text sizes in the pinned
  layout (each pane is half a card wide) titles and process-strip names truncate and some labels
  overlap the graphics.
- Contrast of non-text control edges (`--edge-2` on white is about 1.5:1, below WCAG 1.4.11's 3:1)
  and of the faint canvas text (`#a39e91`, about 2.7:1): a palette change that alters every screen,
  so it goes with 6b.
- The remaining hand-written colour maps (the sqrt and grey maps, per-view colour lists) were not
  moved onto `Plot.ramp`.
- Dark theme with a second canvas palette; Worker offload; predict-then-reveal prompts; named
  presets; per-parameter help popovers; View Transitions; a shipped heavy example that exercises
  `runChunks`; one file per model; a skill-scoped hook that runs the gate; preloading the skill into
  the agent; a plugin icon.
- Running the evals (it spends model calls on the owner's account).
- Checking the Wong–Wang noise scaling and the other model constants against primary sources. The
  library drives the noise so its stationary SD equals σ, which matches the paper's text
  ("σ²_noise is the variance of the noise", jneurosci.org/content/26/4/1314); the equation itself
  is an image there, and a literal reading of the commonly reproduced form gives σ/√2.
- LIF current noise scaled per step rather than as a white-noise density (σ/√dt); POMDP value
  iteration truncated at 200 and 90 sweeps, which is not converged at γ = 0.99; draw digests only at
  default parameters. Each fix changes `simulate()` output or needs a new baseline.

Not verified for this release:

- Browsers other than headless Chrome (Firefox, WebKit, Safari, a real phone).
- Publishing the bundle as an Artifact (not done; the bundle was tested in a host-like frame under a
  strict Content-Security-Policy).
- Pinning inside the bundle, and the accessibility audit of the pinned layout.
- The pinned layout at text sizes above 100% (see Deferred); forced-colours mode; a real screen reader.
- The commands run end to end from an installed copy (path substitution was read in the docs).
