# ccn-sim: maintainer handoff

## Upgrading an installed copy

From model-scope (before 2.0): `/plugin uninstall model-scope@joonoh-modeling`, then
`/plugin marketplace update joonoh-modeling` and `/plugin install ccn-sim@joonoh-modeling`. The
commands are now `/ccn-sim:from-paper` and `/ccn-sim:scaffold`. Apps you already generated keep
working as they are; they hold their own copy of the template (see "An older app" in the skill
before extending one).

From 2.0 to 2.1: `/plugin marketplace update joonoh-modeling`. Nothing to change in existing apps.
To get the new page (sweep, shared-axis Pin, presets, the fidelity report) in an app made earlier,
copy `index.html`, `plot.js`, `validate.mjs` and `page.mjs` from the new template over the app's own;
`engine.js` and `engine.checks.mjs` are yours and stay.

From 2.1 to 2.2: `/plugin marketplace update joonoh-modeling`, then `/plugin update ccn-sim@joonoh-modeling`
and restart. Existing apps keep working. To get the new page (metrics, the question box, typed sweep
values, links that carry a pin or a sweep, the phase-plane helpers) in an app made earlier, copy
`index.html`, `plot.js`, `validate.mjs`, `page.mjs` and `modules/ccnlib.js` from the new template over
the app's own; `engine.js` and `engine.checks.mjs` stay. Two things then behave differently in that
app. A preset is a whole state: it sets every parameter it does not name back to its default, so a
preset that relied on the values already on screen must now name them. And the gate fails two
presets that give the same state, and reads whole arrays for non-finite values.

From 2.2 to 2.3: `/plugin marketplace update joonoh-modeling`, then `/plugin update ccn-sim@joonoh-modeling`
and restart. Existing apps keep working. To get the new page and gate in an app made earlier, copy
`index.html`, `validate.mjs` and `modules/ccnlib.js` from the new template over the app's own. Three
things then need an edit in that app. A question's `expect` moves from the question into the option
it supports, `options:[{text:'…', expect:{…}}, '…']`, and the gate says so until it has moved; give
the wrong options an `expect` too where a metric can express what they claim. A parameter named
`seed` needs another name. And `CCNLIB.plane.fixedPoints` can now return the kinds `centre` and
`degenerate`, so a view that treats every kind other than `stable` and `saddle` as unstable should
say what it draws for those two.

A self-contained handoff so a new session (any agent or person) can pick up work on the plugin
without re-deriving its state. Paste the **Resume prompt** into a fresh session, or just read this
file. What changed in each release is in [CHANGELOG.md](CHANGELOG.md).

---

## Resume prompt (copy-paste)

> You are continuing work on **ccn-sim**, a Claude Code marketplace plugin (GitHub
> `Joonoh991119/ccn-sim`). It builds a self-contained, no-build web GUI that turns any
> parameterised model into an interactive explorer. **Philosophy:** replicate a model faithfully,
> illuminate it from the angles that fit its *class* (structure first where there is structure), and
> let the user compare what changes across parameter and model choices; not a pixel-match of a
> figure, not one universal pipeline. The template ships **21 worked models**. A model can also
> declare `metrics` (numbers shown above the views and against a swept control) and `questions`
> (predict, then check), and a request to vary a model is an edit to its one entry (`SKILL.md`,
> "Variations"). Before editing, read
> `skills/ccn-sim/references/architecture.md` (the contract and the gate). Run
> `node validate.mjs` in the template and `node tests/run.mjs` at the root, and keep both green
> before committing. A researcher's models go in `engine.js`; the worked examples are in
> `examples.js`; never hand-wire UI. Keep README prose free of emojis. Open work is in
> `docs/BACKLOG.md`. Continue with: <the next task>.

---

## Where things are

```
ccn-sim/
  .claude-plugin/plugin.json        # the plugin manifest; its "version" is the only plugin version
  .claude-plugin/marketplace.json   # the marketplace (repo root = plugin root); no plugin version here
  README.md, CHANGELOG.md, MIGRATION.md
  docs/                             GUIDE.md, BACKLOG.md; pair-*.gif (paper figure beside the GUI, tests/pairs.py) from papers/*.png; flow.drawio.png (editable in draw.io); shots/ + ddm-trial.gif = the GUIDE gallery
  commands/{scaffold,from-paper}.md # user-typed only (disable-model-invocation)
  agents/ccn-sim-builder.md       # model: inherit; returns open questions to the caller
  skills/paper-to-sim/SKILL.md      # reference -> interview -> build -> deliver
  skills/ccn-sim/
    SKILL.md                        # the build playbook
    references/{architecture,plotting,levels,gui-qc}.md
    references/modelbook/           # 14 families + INDEX.md
    assets/template/                # THE app a user copies
      index.html        toolbox (sliders, lenses, transport, links, Pin). No external resources.
      engine.js         window.SIM: RNG, runChunks, the MODELS registry. A researcher's models go here.
      engine.checks.mjs analytic checks for those models (ships empty)
      examples.js       the 21 worked examples, registered after engine.js's models (optional)
      examples.checks.mjs their analytic checks
      plot.js           window.Plot: frame + primitives, histify, nearestY, ramp, RAMPS, TH
      modules/ccnlib.js  window.CCNLIB: reusable building blocks
      page.mjs          reads index.html's script tags (the gate and the bundler)
      validate.mjs      the gate
      bundle.mjs        optional: the app as one self-contained page
  tests/                            # developer checks; never shipped inside a generated app
  evals/                            # six eval cases for `claude plugin eval` (five ran on 2.1.1; see tests/README.md)
```

`skills/ccn-sim/`, `skills/paper-to-sim/`, `commands/scaffold.md`, `commands/from-paper.md` and
`agents/ccn-sim-builder.md` are vendored by another repository at exactly these paths, which
rewrites the literal `ccn-sim:` prefix. So: keep these paths; anything the template needs lives
inside `skills/ccn-sim/`; refer to plugin files as `${CLAUDE_PLUGIN_ROOT}/skills/ccn-sim/...`
(or `${CLAUDE_SKILL_DIR}/...` inside the ccn-sim skill); write the literal `ccn-sim:` only in
the two command names.

## The model contract (one place to edit)

One `MODELS` entry plus its id in `MODEL_ORDER`: `params` (sliders, `type:'bool'`, `type:'enum'`),
`simulate(p,env)→data` (pure, runs in Node) and `views[]`, or
`lenses:{angle:{label,about,views,anim?|stages?}}` for several angles on one `simulate()`.
`anim:{length}` is a continuous playhead; `stages` is the process-mode stepper. Optional:
`metrics`, `questions`, `presets` (whole states), `source`, and on a parameter `from` and `when`.
Full detail in `references/architecture.md`.

## The 21 shipped models

bayes, efficient, causal, wm, ddm, compare, vision, lif, rl, attractor, sir, hopfield, kuramoto,
belief, ring, retina, causalg, attention, pomdp, wilson, mha: behavioural/process, single-neuron,
network (plasticity, continuous attractor), oscillation (Kuramoto, Wilson–Cowan), macro, vision
(single and deep stack), RL, belief filtering and POMDP control, a causal DAG, and attention (single
and multi-head).

## Checks

```bash
cd skills/ccn-sim/assets/template && node validate.mjs   # the gate (shipped; ~10 s)
node tests/run.mjs                                         # gate, baseline, mutation probe, bare app, docs, plugin validate (~1 min)
node tests/run.mjs --browser                               # + headless-Chrome smoke (needs Playwright, see tests/README.md)
node tests/docs-check.mjs                                  # counts, names and paths in the docs match the code
claude plugin validate .
```

- The gate must pass at every commit and may only get stricter.
- `tests/baseline/v2.3.0.json` locks the numbers and drawing of the 21 examples (19 of them still as in `v1.21.1.json`). A difference in its
  schema or simulate sections is a behaviour change: allowed only as a verified correction, with the
  evidence in the commit and in CHANGELOG.md. The draw section is re-recorded only in a commit that
  deliberately changes drawing, together with `node tests/shots.mjs --pw <dir>` for the gallery and the README paper-vs-GUI GIFs.
- Nothing runs these for you: there is no plugin hook. Run them yourself.

## Working rules

1. **One writer.** Only one session edits the template at a time. Reviewers (other agents or
   models) read and report; their findings are claims to verify against the code, not facts.
2. **Version discipline.** Bump `version` in `.claude-plugin/plugin.json` only (it overrides any
   marketplace entry), and add a CHANGELOG.md entry. Work on a branch; the owner merges.
3. **Look at the page.** For a new or changed view, open it (a deep link such as
   `index.html#ddm-sim` or `index.html?model=ddm&lens=sim&still=1`) and read a screenshot; do not
   assume. `node tests/shots.mjs --pw <dir> --all <out>` writes a contact sheet of every screen
   (`--pw` names a folder whose `node_modules` holds Playwright; see tests/README.md).
4. **Conventions.** Structure-first lenses; no emojis in README prose; `ccnlib` breadth (blocks no
   example uses) is intentional, not cruft.

## Open directions

[docs/BACKLOG.md](docs/BACKLOG.md) holds the interface work left open by 2.2.0 and 2.3.0 and the models not
built yet. "Known and not done" under each release in [CHANGELOG.md](CHANGELOG.md) holds the rest,
and "Deferred" there the list carried over from 1.22.0.
