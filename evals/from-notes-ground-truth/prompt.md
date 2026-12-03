---
description: A build from pasted methods text whose numbers are known, graded by the fidelity report it leaves.
expected_outcome: A ccn-sim app in ./lif-notes-sim whose model declares its source and provenance, whose check compares the stated firing rates with the simulator, and a FIDELITY.md written by the gate.
tags: [build, fidelity]
max_turns: 80
timeout_seconds: 2400
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, AskUserQuestion]
---

Turn these methods notes into an interactive simulator in ./lif-notes-sim. Keep only this model. If you need to ask me something, assume I accept your recommended option.

"Methods (Kim & Lee, 2019, section 2.1, p. 3). The neuron is a leaky integrate-and-fire unit: tau_m dV/dt = -(V - E_L) + R I (Eq. 1), with tau_m = 10 ms, E_L = -65 mV and R = 10 MOhm (Table 1, p. 4). A spike is emitted when V reaches V_th = -50 mV, after which V is reset to E_L and held for a refractory period t_ref = 2 ms (Table 1). For a constant current the firing rate is f = 1 / (t_ref + tau_m ln(R I / (R I - (V_th - E_L)))) (Eq. 2). Results (p. 6): the rheobase is 1.5 nA; at I = 2 nA the neuron fires at 63.0 Hz and at I = 3 nA at 112.0 Hz (Fig. 2B). The integration time step is not reported."
