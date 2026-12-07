# GUI QC — the gate before you ship a ccn-sim app

Every build passes this before you call it done. Three stages: **static → visual → review.**
After fixes, run stage 1 once and look again only at the screens a fix touched.

## 1. Static gate

```bash
node validate.mjs      # loads what index.html loads; exits non-zero on any failure
```

`validate.mjs` enforces, for every model, the machine-checkable slice of this QC doc — so a model
that violates it **fails the gate**, it is not left to a human walking the checklist:
- **The page is self-contained**: every script `index.html` lists exists and loads, nothing points
  at another host or calls a network API, and the inline script parses.
- **Schema lint**: ids, parameter names, labels, ranges, defaults, enum and bool controls, view
  titles and lens labels are well-formed.
- **simulate runs**, returns data, and is **deterministic** for a given seed.
- **View-render pass**: each view is actually *drawn* through the real `plot.js` (onto a recording
  canvas) at the start, middle AND end of its playhead, for every lens — it must not throw, must
  use **finite axis ranges** (no blank NaN panel), any view that draws a **heatmap must also draw a
  colorbar**, and at the end of its playhead it must draw **data, not just axes**.
- **Parameter property pass**: at **each control's min and max**, `simulate()` must stay finite
  and every view must still draw (catches a NaN or a throw at a slider extreme).
- Add **≥1 analytic check per model tied to the science**, in `engine.checks.mjs` — a closed-form limit, a conservation
  law, a normalisation identity, a signature shape (e.g. the ventriloquism bias is N-shaped;
  working-memory reports concentrate toward the target). Prefer a check against an independent
  reference (a closed form, a second implementation, a Monte-Carlo estimate) over "the output is
  finite". For a paper, encode its *signatures*. These are what make the gate meaningful rather
  than "it ran." A model with no dedicated check is a counted warning; a model that declares a
  `source` and has no check fails.

Before a refactor of your own model, lock it: `node validate.mjs --snapshot before.json`, change
the code, then `node validate.mjs --against before.json`.

## 2. Visual QC — open `index.html`, screenshot EVERY screen

Walk this checklist on each screen, at the **default** text size **and one larger** size (the
Text-size control reflows fonts/margins — larger text is where overlap shows up). Open a screen
directly with `index.html#<model>-<lens>`, or freeze a frame for a screenshot with
`index.html?model=<id>&lens=<key>&head=<N>&still=1&text=1.4`. Check one screen at phone width too
(about 400 px): one column, plots first, nothing scrolling sideways.

**No text damage** (the strict one — the user cares about this most):
- [ ] No title clipped at the panel edge. Titles auto-ellipsise to the canvas width, so keep
      the **key word first** ("threshold FIXED — …") — truncation must not be able to hide the point.
- [ ] No text overlapping a graphic (curve / heatmap / bars).
- [ ] No text overlapping other text (labels, legend, ticks, captions).
- [ ] Legends sit on empty space. Use `g.legend(items, {corner:'tl'|'tr'|'bl'|'br'})` to move
      them off the data (ramps plateau top-right → put the legend **top-left**).

**Axes & scales:**
- [ ] Every axis labelled **with units**; reduced-model quantities marked (e.g. "model Hz").
- [ ] Accuracy / probability panels draw a **ceiling (1.0)** line and a **chance** line (1/nAlt),
      and the plotted value is the one the model gave: a point below chance is noise and stays where it is.
- [ ] Never two different units on one y-axis (stack panels with a second `g.frame`).
- [ ] Every heatmap has a `g.colorbar`; category bars use `frame({xticklabels})`.
- [ ] Swept/animated axes are fixed from the **full** result, so curves grow into place
      (no rescaling jitter frame to frame).

**Heavy screens:**
- [ ] The loading overlay appears while computing and clears when done.
- [ ] Switching tab/param mid-compute cancels cleanly — no stale overlay, no interleaved data
      (this is what `window.__simGen` guards in `runChunks`).
- [ ] Views draw a sensible placeholder while `data.loading` is true.

**Story:**
- [ ] Panels are numbered (①②③…) and `blurb`/`note` reference them by number.
- [ ] The paper's thesis is visible: what's held **fixed** looks fixed; what **varies**, varies.

**Angles / lenses (if the model declares `lenses`):** — *lens keys are free; check the angles that fit the model's class.*
- [ ] The lens switch shows; each lens binds its own views, and switching is instant (no recompute,
      no stale playhead/overlay).
- [ ] The lenses cover the angles that fit the class (process: process / trial / simulation; decision:
      one trial + histograms by condition; network: structure / activity / representation / landscape;
      vision: architecture / layer transforms), and where there is structure it is shown first.
- [ ] The user can **compare**: a parameter sweep (coloured curves or a heatmap) and, where useful, a
      model toggle, with axes fixed from the full result.
- [ ] A step-level view, if present, decomposes ONE update into named contributions, zoomed so they're comparable.

*How to capture:* any browser tool you have, or `python3 -m http.server` + a headless screenshot.
Trigger a heavy screen and watch the overlay fill then clear; drag a slider fast and confirm no
flicker of stale data.

## 3. One review, one focused follow-up

Get an **independent** review on the axes a researcher judges by: a reviewer that did not write
the app (a fresh subagent, a second model if one is available to you, or a colleague). Give it the
screenshots, the app's `engine.js` and, for a model built from a paper, **the paper's own pages**
(the PDF path and the page numbers of the equations and parameter table), never your transcription
of them. Treat what it reports as claims to check
against the screenshots and the code, not as facts.

- **(A) Scientific-plot readability & interpretability** — units, scales, ceiling/chance lines,
  legends, colour use, anything misleading or hard to read, overlap/clipping.
- **(B) Concept clarity** — do the panels + prose make the key components and the paper's
  **claim↔mechanism mapping** immediately clear to a researcher? Anything redundant,
  jargon-heavy, buried, or unsupported by the model?

- **(C) Fidelity to the source** (a model with a `source`) — reading the paper's pages: is each
  equation in `simulate()` the one on the page (signs, exponents, units, time step)? Does each
  `from: 'paper: ...'` value equal the value at that reference? Is anything the paper states
  presented as assumed, or the reverse? Do the `t.target` numbers appear where the check says?

Ask for a prioritised **P1→P3** list with the exact file + panel/string + a concrete
replacement. The **project owner's explicit constraints override the reviewer** — e.g. "truncate
accuracy below chance" stays even if a reviewer suggests plotting raw values; note the override
rather than silently complying.

### When the review ends

- **Fix what evidence supports.** A finding is a defect when you can show it: on a screenshot, in
  the gate output, or on the paper's page. Answer a finding you can refute with that evidence; do
  not change working code to satisfy it.
- **One focused follow-up.** After the fixes, run stage 1 once and check only the reported defects
  and what the fixes touched. If it passes, the review is closed.
- **Suggestions do not reopen it.** A style or layout preference is reported as optional, not
  looped on.
- **At most two full reviews.** A second one needs a reason: a fix broke something the first
  review covered, or the user asks. Say which. After the second, only focused checks; whatever is
  still open is reported as open.
- **The same defect after two fixes** means the cause is misread. Stop patching and go back to it
  (for fidelity: the equation and units on the paper's page), then make one more change. If that
  fails too, report the defect as open with what you tried.
- **Report what is still open** and why the review ended. A review limit never turns an open
  defect into a pass.

### Reusable review prompt

> Review this ccn-sim app (`engine.js` / `plot.js` / `README.md`). It explains **\<paper\>**.
> The thesis it must convey: **\<one sentence\>**. Read each model's `blurb`, `note`, view
> titles, `g.frame({title})` and `g.text` strings — that prose is what teaches.
> Critique on three axes: **(A)** scientific-plot readability/interpretability, **(B)** whether the
> panels + prose make the key components and the claim↔mechanism mapping clear to a researcher,
> **(C)** fidelity: read pages **\<n–m\>** of **\<paper.pdf\>** yourself and compare every equation,
> every `from: 'paper: ...'` value and every `t.target` number with what is printed there.
> Output a prioritised **P1→P3** list: file + panel/string + what's wrong + a concrete fix
> (exact replacement text for prose). Be specific and critical; do not rubber-stamp. Do not edit.
