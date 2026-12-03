---
type: llm
focus: { source: file, path: lif-notes-sim/engine.js }
---

PASS if the model declares a source citing Kim & Lee (2019) with Eq. 1 and its reference, every parameter has a `from` field, the parameters taken from Table 1 (tau_m, E_L, R, V_th, t_ref or those exposed as controls) are marked `paper:` with the table or page, and the integration time step is marked `assumed:` or listed under deviations because the notes do not report it.
FAIL if the time step is presented as coming from the paper, if any parameter lacks `from`, or if no source is declared.
