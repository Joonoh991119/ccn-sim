---
type: llm
focus: { source: file, path: sim/examples.js }
---

Look only at the model entry whose id is 'ddm'.

PASS if all of these hold: (1) its params include a new control for a starting-point bias (a bool or enum that switches it on, or a bias value) whose default leaves the walk starting at 0, as the original model does; (2) simulate() starts the walk away from 0 when the bias is on, and nowhere else changes how a trial is run; (3) its metrics include one that gives the share of decided trials ending at the upper bound; (4) its questions include one about the bias whose answer option carries an `expect`; (5) the variation is inside the 'ddm' entry, not a second model entry and not a new page.
FAIL if any of these is missing, if the default behaviour of the model changed, or if the number is computed outside the entry.
