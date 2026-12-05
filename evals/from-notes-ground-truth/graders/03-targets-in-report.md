---
type: llm
focus: { source: file, path: lif-notes-sim/FIDELITY.md }
---

PASS if the report has a table that sets numbers from the source beside the simulator's, including the firing rate at 2 nA (63.0 Hz) and at 3 nA (112.0 Hz) with results marked pass, and the simulator's values are within 2 Hz of those numbers.
FAIL if either rate is absent, marked FAIL, or further than 2 Hz from the source value, or if the report says no model declares a source.
