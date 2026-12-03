---
description: Build an interactive simulator from a paper or equations, after a short interview.
argument-hint: "<paper-or-notes> [more paths...]"
disable-model-invocation: true
---

## /ccn-sim:from-paper

Arguments: `$ARGUMENTS`: paths to the reference material (a paper PDF, a methods or supplementary
document, an equations `.md`/`.txt`). Several paths are allowed. If empty, ask the user for a path
or the pasted reference before continuing.

**Load the `paper-to-sim` skill and follow it from Phase 1.** It owns the whole workflow: ingest,
interview, the spec the user must approve before any file is written, the scaffold script, the
build, the check against the paper with its fidelity report, and delivery. Do not shorten it here
and do not call another slash command from inside this one.
