---
description: Copy the ccn-sim template into a folder, ready for your own model.
argument-hint: "<target-dir> [--bare] [model idea]"
disable-model-invocation: true
---

## /ccn-sim:scaffold

Create a new **ccn-sim** app from the bundled template and orient the user to edit it.

Arguments: `$ARGUMENTS`. The first token is the target directory (default `./ccn-sim-app`). The
flag `--bare` anywhere in the arguments asks for an app without the 21 worked examples. Anything
else is an optional one-line description of the model to build.

### Steps

1. Run the scaffold script; it copies the template and, with `--bare`, removes the examples:
   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/scaffold.mjs" "<target>" [--bare]
   ```
   It refuses a folder that is not empty and copies nothing. If it refuses, tell the user what is in
   the folder and ask for another folder, or for permission to run it again with `--force`. Never
   pass `--force` unasked.
2. Unless bare, run `node validate.mjs` in the target to show the example models pass. A bare app
   shows an empty state and the gate exits 1 with "no model is registered" until a model is added.
3. **Then load the `ccn-sim` skill** and follow it to add the user's model. If a model description
   was given, start on it; the `ccn-sim-builder` agent can take it end to end.

Report the target path, how to open it (double-click `index.html`, or `python3 -m http.server`),
and the one-entry edit point for adding a model.
