---
name: paper-to-sim
description: >-
  Use when the user provides or points to REFERENCE MATERIAL for a cognitive or computational
  neuroscience model (a paper PDF, an article, a methods section or supplement, equations or
  notes) and wants it turned into an interactive simulator: ingest the reference, interview the
  user about the purpose of the visualisation and the values the paper leaves out, then build,
  check against the paper and deliver the simulation GUI with a fidelity report.
  Trigger on "turn this paper into an interactive sim", "build a GUI from this paper", "interview
  me and build a simulator from these equations", "make a web simulator from this methods
  section", even when the user only drops a PDF and says "make this explorable". Do NOT use when
  the user already specifies the model and the controls or views they want: use the
  `ccn-sim` skill for those. Drives `ccn-sim` for the actual build.
---

# paper-to-sim — reference → interview → simulator → evidence

The front door to **ccn-sim**. The user provides *only* reference material. You extract the model,
**interview** them, build the GUI, and hand over **evidence that it is the paper's model**. Five
phases: **Ingest → Interview → Build → Verify → Deliver.** Read the `ccn-sim` skill (the build
mechanics) and `${CLAUDE_PLUGIN_ROOT}/skills/ccn-sim/references/levels.md`,
`${CLAUDE_PLUGIN_ROOT}/skills/ccn-sim/references/gui-qc.md` and
`${CLAUDE_PLUGIN_ROOT}/skills/ccn-sim/references/modelbook/INDEX.md` before phase 3.

## Rules that hold in every phase

- **No completion claim without fresh evidence.** "It reproduces the paper" is true only when the
  gate has compared a number from the paper with the simulator (`t.target`) in a run made after the
  last edit, and the fidelity report says `VERIFIED`. Until then say "built, not yet checked
  against the paper".
- **A check that does not exist is not a pass.** A model with no target is `INCONCLUSIVE`. A stage
  that did not run (no browser tool, no reviewer) is reported as not run.
- **Say where every value comes from.** Each equation carries a page or equation reference. Each
  parameter is `paper: <where>`, `assumed: <why>` or `inferred: <how>`. Never present an assumed or
  inferred value as the paper's.
- **The user decides.** You recommend; the user chooses the scope, any reduction and every value the
  paper does not give. A reduction or an assumed value the user has not seen is not approved.
- **A target must measure the model.** The measured value in `t.target` comes from `t.sim` of the
  model you built, at parameters inside its ranges. The gate cannot tell a typed-in number from a
  measured one; the reviewer checks this. If the paper's number is a property of a building block
  (a fixed point of the step function), also check that `simulate()` runs that building block.
- **Never weaken a check to pass it.** If a target fails, the model or the transcription is wrong,
  or the target was read off wrongly. Find out which. Widening a tolerance or deleting a target is
  the user's decision, stated in the report.
- **No loop without new information.** The gate is deterministic: do not run it again hoping for
  green. Read every failure, fix the causes together, then run it once. If the same failure
  survives two fixes, the premise is wrong: stop patching and re-read the paper's equation and
  units from the page. The review is one pass and one focused follow-up (see `gui-qc.md`).
- **The figures are evidence, not the goal.** Do not build the app as a copy of the paper's figure
  panels: show the model from the angles that fit its class and let the user compare across
  parameters. Do use the paper's figures and numbers to check the model.

---

## Phase 1 — Ingest the reference (no questions yet)

Read whatever was provided (a PDF via the Read tool's `pages`, a `.md`/`.txt`, pasted equations, a
methods section, a supplement). For a **PDF**, get the page count, then read in targeted ranges:
abstract, the model/methods/equation sections, parameter tables, the relevant figure captions and
any appendix or supplement. If the PDF is scanned or the equations and defaults cannot be recovered,
**stop and ask** for pasted equations or source text. Write the **model brief**:

- **Model(s)** and class (decision circuit, Bayesian observer, neuron, dynamical system, RL, ...);
  check `${CLAUDE_PLUGIN_ROOT}/skills/ccn-sim/references/modelbook/INDEX.md` for a canonical family.
- **Equations as written**, each with its reference ("Eq. 3, p. 5"). Transcribe; never re-derive.
- **Parameter table**: symbol, value, unit, reference. Mark **experimental conditions** (set by
  the experimenter) apart from **model parameters** (the mechanism).
- **Missing values**: every parameter, initial condition, time step, threshold or noise form the
  paper does not state. For each, a proposed value and the reason.
- **Targets**: two to five numbers the paper reports that the simulator can reproduce (a fixed
  point, a threshold, an accuracy at a named condition, a slope, a time constant), each with its
  figure, table or page. Prefer numbers stated in the text or a table over values read off a plot.
- **Claims** the paper makes and the mechanism it gives for each.
- **Feasibility**: can it run live in a browser as written, or does it need a reduction (for
  example spiking → mean-field)? State what the reduction keeps and what it loses.

If no reference was supplied, ask for one before continuing.

## Phase 2 — Interview

Use `AskUserQuestion`, in the main session, before any build work. Adapt every option to the brief,
put the recommended option first with `(Recommended)`, and say in one line what each choice costs.
Ask **at most four questions in the first round**; skip any the reference settles:

1. **Purpose and audience**: teaching demo · talk figure · personal exploration · lab tool.
2. **Scope**: one mechanism in depth, or the paper as several **screens** (mechanism → condition
   comparisons → key prediction). Name the recommended model when the paper has several.
3. **Angles and comparison**: which angles fit this class and which parameter sweep or model toggle
   is the payoff, as concrete options from the brief (see
   `${CLAUDE_PLUGIN_ROOT}/skills/ccn-sim/references/levels.md`).
4. **Missing values and reduction** (ask whenever the brief lists any): show the values the paper
   does not give with your proposed defaults, and any reduction, and ask the user to accept them,
   change them, or supply the source. Skip only when nothing is missing and nothing is reduced.

Delivery (the folder, or also a link to share) and the target folder name take a default; ask only
if the user's request leaves them open and it matters. If an answer reveals a deeper ambiguity, ask
one targeted follow-up rather than guessing.

## Phase 3 — Confirm the spec, then build

1. **Restate the build spec and wait for a yes.** This is a hard stop: no file is written before
   the user approves it. The spec lists the model and reduction; the screens and lenses; conditions
   versus parameters; **every assumed or inferred value**; and the **targets** you will check. Keep
   it short enough to read in a minute.
2. **Scaffold with the script** (do not copy by hand, and do not invoke a slash command from inside
   this workflow):
   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/scaffold.mjs" "<target-dir>" --bare
   ```
   Default the folder to a slug of the paper title (`./<paper-slug>-sim`). The script refuses a
   folder that is not empty; if it does, ask the user for another folder or for permission to pass
   `--force`. Drop `--bare` only if the user wants the 21 worked examples kept beside their model.
3. **Build** following the `ccn-sim` skill. Each model built from the paper declares:
   - `source: { cite, doi, equations: [{ text, ref }], deviations: [...] }`
   - `from:` on every parameter (`'paper: Table 1, p. 4'`, `'assumed: ...'`, `'inferred: ...'`)
   - `presets:` with at least the paper's own values, named for the figure or condition they give.
     A preset is a whole state (the defaults with its `params` on top), so name every value that
     differs from the defaults
   - `metrics:` for the measures the paper reports (its dependent variables first), so the page
     shows the same quantities the paper plots, and `questions:` whose options carry `expect` for the effects
     the paper claims
   If you delegate to the `ccn-sim-builder` agent, **pass it the whole confirmed spec**: reference
   paths, the equations with their references, the parameter table with provenance, the targets,
   the reduction, the screens and the target folder, and say that the folder is already scaffolded.
   The agent cannot ask the user anything; it
   returns open questions to you, and you put them to the user.

## Phase 4 — Verify against the paper

1. **Write the check** in `engine.checks.mjs`: one `t.target(label, paperValue, measured, tolerance,
   'where in the paper')` per target from the spec, plus any closed form or limit the model must
   satisfy. A model that declares a `source` and has no check **fails** the gate. When the measure
   is one of the model's metrics, take the measured value from `t.metric(id, key, params, seed)`,
   so the number the gate compares with the paper is the number the page shows.
2. **Run the gate and write the report**:
   ```bash
   node validate.mjs --report      # writes FIDELITY.md beside the app
   ```
   Read the status it prints for each model:
   - `VERIFIED`: the gate passes and every target is within tolerance.
   - `NOT VERIFIED`: a check or a target fails, or the gate fails the model anywhere.
   - `INCONCLUSIVE`: nothing fails, and no number from the paper was measured on this model's
     `simulate()`.
   Assumed or inferred values and deviations are listed under "Open (needs a person)".
3. **GUI QC**: walk `${CLAUDE_PLUGIN_ROOT}/skills/ccn-sim/references/gui-qc.md`: the visual
   checklist, then one independent review and one focused follow-up on its fixes. Give the reviewer
   **the paper's pages**, not your transcription, so it can check the equations (axis C in that
   file).
4. **Side by side, when you have a browser tool**: screenshot the view that corresponds to one
   paper figure at the paper's preset and put the two images next to each other in the report to
   the user. Without a browser tool, say this step was not done.

## Phase 5 — Deliver

1. **A verified local URL.** Pick a free port from 8799, start the server in the background, open
   the page (or drive a browser tool) and confirm it renders before you report it.
   ```bash
   python3 -m http.server "$PORT" --directory "<app-dir>"
   ```
   The folder also opens from `file://`; say so. If you could not open it, say "not opened".
2. **A link to share, when the user wants one and the Artifact tool is available**: run
   `node bundle.mjs --title "<two to four words>"` and publish `bundle.html` as an Artifact (private
   until the user shares it). Without the tool, say a hosted link is not available here.
3. **A tunnel or a permanent deploy only on request**, and never report a local URL as public.

## Report

Write every row. A row left out reads as a pass.

| Check | Result | Evidence |
|---|---|---|
| Gate (`node validate.mjs --report`) | exit code, from a run after the last edit | its summary line |
| Each model built from the paper | `VERIFIED`, `NOT VERIFIED` or `INCONCLUSIVE` | each target: paper value, simulator value, where in the paper |
| Visual checklist | walked on screenshots, or **not run** and why | the screens |
| Independent review | findings answered, or **not run** and why | who reviewed, which pages they had |
| Local URL | opened and rendered, or **not opened** | the URL and how to re-serve it |

**Open (needs a person):** every assumed or inferred value, each deviation or reduction, a
tolerance the user chose to widen, any finding still unresolved, any question only the user can
answer.

Then the model in two lines and the path to `FIDELITY.md`. Do not write "reproduces the paper"
unless every model is `VERIFIED`, and name the open items in the same sentence.
