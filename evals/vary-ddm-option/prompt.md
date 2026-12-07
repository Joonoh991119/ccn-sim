---
description: A variation of a shipped example in a fresh copy of the template, graded by the files left.
expected_outcome: ./sim holds the template with its examples; the drift-diffusion entry in examples.js has a starting-point option that is off by default, a metric for the share of upper-bound choices and a question with expect; the gate was run.
tags: [build, variation]
max_turns: 60
timeout_seconds: 1800
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Set up the ccn-sim template with its examples in ./sim. Then change the drift-diffusion example there: add a starting-point bias as an option that is off by default, so the model is unchanged until I turn it on; show the share of trials that end at the upper bound as a number on the page; and add one predict-then-check question about what the bias does. Run its checks before you finish.
