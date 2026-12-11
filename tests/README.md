# tests — developer checks for the plugin

Nothing here ships inside a generated app, and nobody needs it to run or edit one. The template's
own gate is `skills/ccn-sim/assets/template/validate.mjs`; this folder holds the checks that
guard the plugin itself while it is being changed.

```bash
node tests/run.mjs              # everything that needs only Node (plus `claude plugin validate` if the CLI is installed)
node tests/run.mjs --browser    # ... plus the headless-Chrome smoke test
```

| File | What it proves | Needs |
|---|---|---|
| `baseline.mjs` | The 21 shipped examples behave as they did at v2.3.0, 20 of them as at v2.2.1, and 19 as at v2.2.0 and at v1.21.1: same parameter ids, ranges and defaults; the same numbers out of `simulate()` at defaults and at every control's min and max; the same drawing through the real `plot.js` (draws are recorded at default parameters only, at the start and end of the playhead; a drawing error that only shows away from the defaults is not caught here). | Node |
| `mutations.mjs` | The gate bites: 80 deliberate wrong-math or broken-app edits, each of which some layer must catch. | Node |
| `questions.mjs` | How often each question's claims go the wrong way: every option's `expect` on `--seeds N` seeds (200 by default), with the share of seeds on which the answer's claim fails and on which a wrong option's claim holds. Slow (about 3 minutes for 300 seeds), so it is not part of `run.mjs`; run it before a release that touches a question. | Node |
| `bare-app.mjs` | The template works without its examples: with none it fails clearly (gate) and shows an empty state (page); the minimal model and check in the template README are real code; deleting one example leaves the gate green; a model of yours with an example's id hides that example and its check with a warning; `env.params` reaches `simulate()` in the gate as on the page; a throw for one seed only, and two `#model-lens` links that collide, fail the gate; an answer with `expect:null` and `questions` or `presets` that are not lists fail it with a line each, not a stack trace; around a metric that never moves a band of 1e-6 passes and a band of 1e12 fails; `bundle()` inlines an unquoted `<script src=…>` and `bundleProblems()` reports a relative CSS `url()`. | Node (+ Playwright with `--pw`) |
| `docs-check.mjs` | The docs say what the code is: model and family counts equal the registry and the modelbook INDEX; every CCNLIB block and function named exists; every path named in the skill, command and agent files exists; vendored files use `${CLAUDE_PLUGIN_ROOT}` and the literal `ccn-sim:` only in the two command names; description lengths; one plugin version field. | Node |
| `smoke.mjs` | The page works in a real browser from `file://`: every model and lens paints, no console or page error, no network request, plus accessibility (axe), phone width, and toolbox behaviour. | Playwright |
| `shots.mjs` | Regenerates the gallery (`docs/shots/*.png`, `docs/ddm-trial.gif`) and the README's paper-vs-GUI GIFs `docs/pair-*.gif` (via `pairs.py`; `--only pairs`) from the current template, and with `--all <dir>` a contact sheet of every screen. Three shots use the page before the capture (sweep, Pin, the source box). Run it in the same commit as a change that alters how a screen looks; a rerun can differ from a committed PNG by a few anti-aliased pixels, so commit only the files whose screen changed. | Playwright, ffmpeg for the GIF, python3 + Pillow for the paper-vs-GUI GIFs |
| `pairs.py` | Builds one `docs/pair-<name>.gif`: a paper figure from `docs/papers/` beside the frames `shots.mjs` captured, in the template's palette. Called by `shots.mjs`. | python3 + Pillow; a system font (`--font` overrides) |
| `run.mjs` | Runs the above in order and reports. | Node |
| `lib/harness.mjs` | Loads a template exactly as `index.html` does and digests what it computes and draws. | |
| `fixtures/heavy.js` | A model that fills in through `SIM.runChunks`, so the async path has a test; `?p.fail=1` makes a later chunk throw. | |
| `fixtures/slow.js` | A model whose `simulate()` takes a set number of milliseconds and counts its runs, so a sweep of a heavy model has a test; its `enum` has labels made of digits. | |
| `fixtures/broken.js` | A model whose `simulate()` throws or returns nothing on demand, so the error display has a test. | |
| `fixtures/counted.js` | A model with a metric that records the value of every run and every call of its `theory`, throws below a floor, has a control behind `when`, a playhead whose length follows a parameter and a set time per run, so the sweep has tests for what it runs. | |
| `baseline/v2.3.0.json` | The reference digests. | |
| `baseline/v2.2.1.json`, `baseline/v2.2.0.json`, `baseline/v1.21.1.json` | Earlier references. Every example not corrected since must still match them. | |

## The baseline

`baseline/v2.3.0.json` was captured **once**, from a pristine `git archive 3216d10` (v2.3.0), never
from a working tree. For each model it stores the parameter schema, a digest of every number
`simulate()` returns (FNV-1a over `toPrecision(10)`, seed `seed-1`, `batch:false`) at defaults and at
each control's two extremes (183 cases), and a digest of the canvas op stream of every view at the
start and end of its playhead (176 draws).

It replaces `baseline/v2.2.1.json` (`git archive 71b09e2`), which replaced `baseline/v2.2.0.json`
(`git archive 86c4ff5`), which replaced `baseline/v1.21.1.json` (`git archive 4517c70`); all three
stay in the tree. 2.2.0 corrected how the attractor example decides a trial, 2.2.1 added a recall
rate to the Hopfield example, and 2.3.0 refined the roots `CCNLIB.plane.fixedPoints` returns, which
moves the attractor's fixed points in the eleventh digit at two of its extremes (see `CHANGELOG.md`),
so those examples' `simulate()` digests differ. `baseline.mjs` names them in `EARLIER` and fails if the `schema` or
`simulate` section of any other example differs between the files: a new reference cannot quietly
move a model that was not corrected.

```bash
node tests/baseline.mjs --check              # schema + simulate + draw
node tests/baseline.mjs --check --no-draw    # schema + simulate only
node tests/baseline.mjs --write-draw         # re-record the draw section (refuses if schema or simulate differ)
node tests/baseline.mjs --list               # the stored default-case digests
```

Rules:

- The `schema` and `simulate` sections never change. A difference there is a behaviour change of a
  shipped model; if it is a correction of a real error, say so in the commit and the release notes
  with the evidence, capture a new reference file under a new name, and add the old file with the
  corrected model ids to `EARLIER` in `baseline.mjs`.
- The `draw` section changes only in a commit that deliberately changes how something is drawn.
  Re-record it with `--write-draw` in that same commit and say so in the message.
- Digests use ten significant digits, not bit-equality: the last digits of `Math.exp`, `Math.sin`
  and friends differ between JavaScript engines.

## The mutation probe

`node tests/mutations.mjs` copies the template 80 times, applies one wrong edit to each copy
(a reliability weight inverted, a drift 10% low, a leak term removed, a default changed, a question
whose answer claims a change that is false, an answer moved to another option, a band no result can
miss, two controls that wait for each other, a metric that reads a missing field, two presets with one state, a script
that no longer parses, a bundler that stops escaping a closing script tag, ...) and runs the layers in order: the gate, then the baseline, then (with
`--pw <dir>`) the browser smoke. Thresholds live at the top of the file. Raise them when the gate
gets stronger; do not lower them to make a run pass. A mutation whose find-string no longer matches
the source fails the run, so the table cannot rot silently.

## The evals

`evals/` holds six cases for `claude plugin eval`: two builds graded by the files they leave
(`build-lif-explorer`, `from-notes-ground-truth`), one variation of a shipped example
(`vary-ddm-option`: an option that is off by default, a metric and a question, all in the one entry),
two trigger cases and one near miss that must not load a skill. They run real Claude sessions, so they cost money and are not part of
`tests/run.mjs`. Against an installed copy:

```bash
claude plugin eval ccn-sim@joonoh-modeling --runs 1 --ablation none -j 2 \
  --allow-tools Bash Write Edit --no-publish --max-cost-usd 12 --report eval-report.html
```

On 2.1.1 this took 341 s and $3.38, and all five cases of that time passed. `vary-ddm-option` was
added in 2.2.0 and has not been run. Leave out `--runs 1` for the
default three runs per case, and `--ablation none` to add a run without the plugin for comparison.

## The browser smoke

Playwright is a dev tool and is deliberately not a dependency of the plugin. Install it anywhere
outside the tracked tree, for example:

```bash
npm i --prefix .scratch/pw playwright@1.56.1 axe-core@4.14.1     # .scratch/ is git-ignored
node tests/smoke.mjs --pw .scratch/pw                            # add --a11y --phone to enforce those passes
```

It drives the installed Chrome (`channel: 'chrome'`) from `file://`. Only Chrome is covered;
Firefox, WebKit and real phones are not.

With `--template <dir>` it tests another copy. Checks that need a shipped example (`ddm` for the
query and Copy link round trip, `lif` for the legacy query link) or a model of a given shape are
printed as `SKIP <check> (needs ...)` and counted in the final line, so a short run is visibly short.

What it checks, on every model and lens (61 screens for the shipped template):

- each screen paints, by click navigation and by link, at the largest text size; no console error,
  no page error, no request that is not `file://`;
- axe (wcag2a, wcag2aa, wcag21aa, best-practice): no critical or serious violation, one `<main>`,
  one `<h1>` (`--a11y` makes this fail the run);
- at 400 x 800: no horizontal overflow, and the first plot is on the first screen (`--phone`);
- the active tab is inside the tab strip; a typed 0 stays 0; parameters survive leaving a tab;
- links: `#model-lens` on load and on hash change, the address rewritten on navigation, the older
  `?model=&lens=&head=` form, `?p.<name>=&seed=`, and the **Copy link** round trip;
- the play button's label toggles, the live region speaks on pause and end, every canvas has a name;
- reduced motion: nothing auto-plays, and playback stops when the setting changes mid-session;
- `runChunks` (fixture): a keyboard lens switch mid-compute lets it finish; a slider move supersedes it;
- a `simulate()` that throws (fixture) is reported in the view area and recovers;
- **sweep** of a slow model (fixture): turning it on makes no run in that task, the panes wait,
  tagged "not updated yet", and are filled one per task; with a faster model that task runs one pane
  and no second when that would pass 50 ms; a second
  slider move starts no run until the new values are simulated; a slider move redraws on the
  canvases already there; an `enum` link by index and by label when the labels are digits;
- **what a sweep runs** (fixture): twelve values cost twelve runs and none at the swept control's
  own value; a typed range of 21 values is refused with a step that fits, and one that runs past the
  control keeps the values inside it; a sweep is shown where the
  control's own value makes `simulate()` throw; **Pin** during a sweep ends it and pins the result at
  the control's own value, also for a model that fills in through `runChunks`; the playhead of a sweep
  has the length of its longest pane, and a link's `head=` does not override the reader while panes
  are still arriving; a range with a fractional step on a whole-number control gives whole numbers; a question answered during a sweep draws without an error; a swept control that `when` hides leaves a bar with **sweep off**; **Save
  data** during a sweep names the swept control; `theory` on a whole-number control is evaluated at
  whole numbers;
- **metrics**: the strip above the views, `pinned → now` beside a pinned result, the metrics in the
  saved file, and the readouts growing with the text size;
- **sweep values**: seven values and at most four panes for a model with metrics, a typed list, a
  typed `from:step:to` range, "even", a switch swept by link, and a hover that reads a chart point
  or a histogram bar; the charts filled when every value is a pane and the runs are slow, and
  redrawn when the window narrows;
- **links**: a pinned result and a sweep with its values survive **Copy link** into a new page;
- **Predict, then check**: no answer before a choice, the right option marked after it, the start
  pinned, the change applied and the question's lens written to the address, the next question, and
  the question kept by the link;
- a control with `when` (fixture) appears only while its condition holds;
- **Pin**: on every screen the canvas count doubles (one reference per view), all painted, and unpin
  restores it; after a parameter change the reference is unchanged, pixel for pixel, and the line
  names the change (the reference is first redrawn until two readings agree, because Chrome draws a
  canvas differently once it has been read back, and the page now keeps its canvases);
  resize and text size redraw the references; at 400 x 800 the reference stacks under the live view
  without horizontal overflow (`--phone`);
- with `--bundle`: the page `bundle.mjs` writes, wrapped the way a host wraps a fragment and locked
  down with `Content-Security-Policy: default-src 'none'; script-src 'unsafe-inline'; style-src
  'unsafe-inline'; img-src data: blob:`, opens every screen by `#link` with no error, no CSP
  refusal and no request; inside an iframe it opens the linked screen and hides **Copy link**; the
  `--standalone` document renders in standards mode.
