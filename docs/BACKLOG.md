# Backlog

Two lists: [interface work not done yet](#interface-work-not-done-yet), as of 2.2.0, and the
canonical models not built yet, which follow.

## Models not built yet

Canonical models that ccn-sim does not ship yet. Each entry names the original paper, the
[modelbook](../skills/ccn-sim/references/modelbook/INDEX.md) family it would join, and the views that would make it
intuitive. To build one, run `/ccn-sim:from-paper` on the paper, then add the finished entry to
`examples.js` with a check in `examples.checks.mjs`. Remove the row here in the same pull request.

### Learning & reinforcement

| Model | Family · library | Views to build | Original paper |
|---|---|---|---|
| **TD learning** | reinforcement-learning · `rl` | one TD update (δ = r + γV′ − V); value spreading back along a chain over trials; δ moving from reward to cue | Sutton (1988) |
| **Dopamine reward-prediction error** | reinforcement-learning · `rl` | δ(t) per trial before / after learning; reward omitted → negative dip at the expected time | Schultz, Dayan & Montague (1997) |
| **Q-learning** | reinforcement-learning · `rl` | Q table on a grid world; ε-greedy path per episode; return vs episode | Watkins & Dayan (1992) |
| **Actor-critic** | reinforcement-learning · `rl` | critic value and actor policy side by side; the TD error driving both; learning curve | Barto, Sutton & Anderson (1983) |
| **Successor representation** | reinforcement-learning · `rl` | M matrix as a heatmap; value = M·r; revaluation when the reward moves | Dayan (1993) |
| **Volatility & learning rate** | belief-tracking · `belief` | reward stream with stable / volatile blocks; learning rate tracking volatility | Behrens et al. (2007) |
| **Hierarchical Gaussian filter** | belief-tracking · `belief` | three-level beliefs over trials; precision-weighted prediction errors | Mathys et al. (2011) |

### Perception & inference

| Model | Family · library | Views to build | Original paper |
|---|---|---|---|
| **Predictive coding** | vision · `vision` | hierarchy structure first; prediction vs error units per layer; end-stopping as the stimulus lengthens | Rao & Ballard (1999) |
| **Sparse coding** | vision · `vision` | learned basis functions emerging from patches; sparsity vs reconstruction error | Olshausen & Field (1996) |
| **Divisive normalization** | psychophysics · `psy` | contrast response with and without the normalization pool; cross-orientation suppression | Carandini & Heeger (2012) |
| **Normalization model of attention** | psychophysics · `psy` | stimulus drive, attention field, suppressive drive, population response; contrast-gain vs response-gain | Reynolds & Heeger (2009) |

### Decision

| Model | Family · library | Views to build | Original paper |
|---|---|---|---|
| **Leaky competing accumulator** | decision-circuits · `decision` | accumulators racing with leak and inhibition; RT distributions; primacy vs recency | Usher & McClelland (2001) |

### Networks & plasticity

| Model | Family · library | Views to build | Original paper |
|---|---|---|---|
| **Boltzmann machine** | network · `network` | units and symmetric weights first; Gibbs sampling over states; energy and the learned distribution vs temperature | Ackley, Hinton & Sejnowski (1985) |
| **STDP** | network · `network` | the STDP window; weight distribution becoming bimodal; input correlations selected | Song, Miller & Abbott (2000) |
| **Oja's rule** | network · `network` | weight vector converging to the first principal component of the input cloud | Oja (1982) |
| **Grid-cell continuous attractor** | network · `network` | connectivity first; activity bump lattice; path integration error vs noise | Burak & Fiete (2009) |

### Neurons

| Model | Family · library | Views to build | Original paper |
|---|---|---|---|
| **Hodgkin–Huxley** | spiking-neurons · `neuron` | V(t) with m, h, n gates; ionic currents per spike; f–I curve and refractoriness | Hodgkin & Huxley (1952) |
| **Izhikevich neuron** | spiking-neurons · `neuron` (`izhStep` exists) | (a, b, c, d) presets: regular, bursting, chattering, fast-spiking; the (v, u) phase plane | Izhikevich (2003) |

## Interface work not done yet

Left open by 2.2.0. Each item says what a reader or a session cannot do today. Older open items are
under "Known and not done" in [CHANGELOG.md](../CHANGELOG.md) (2.1.2 and 2.1.0); they are not
repeated here.

### Teaching

| Item | Today | What it would take |
|---|---|---|
| **Metrics and questions for the other 13 examples** | 8 of 21 examples declare them (ddm, compare, attractor, wm, lif, sir, hopfield, kuramoto) | per example: two or three `metrics`, two or three `questions` with `expect`; the gate checks them |
| **Numeric answers** | a question is multiple choice | an answer typed as a number, right within a tolerance the question declares |
| **A lesson as a sequence** | each question is one change from a start state; a lesson is a list of copied links kept outside the page | a `lesson:[…]` of steps (state, text, question) with next and back, and a link to a step |
| **Controls hidden for a lesson** | every control is always shown | a link or a lesson step that names the controls to show |
| **Text size on the rail** | the Text size control scales the plots, tags, strips and readouts; the rail keeps its size | `--ts` on the rail's font sizes, and a check at 400 px |
| **Annotations over shared axes** | a view's own text in data coordinates can land on the bars once a pin or a sweep shares the bar scale (seen on the ddm histogram: "2,000 trials, error …") | place such text in frame coordinates, or let `g.text` take a corner |

### Varying a model in a session

| Item | Today | What it would take |
|---|---|---|
| **`variants` / `extends`** | a model option is an `enum` or `bool` parameter of the same entry, with `when` on its controls | decide whether a second entry that reuses another's `simulate` is worth a field; the variation trial found the parameter route enough |
| **Links by label** | a link writes an `enum` as its option index, so reordering options changes old links | write the label, read both |
| **`g.bars` in data units** | bars are drawn to 96% of the frame height; `plotting.md` says how to put a curve on them | an option that draws counts or densities on the frame's y axis |
| **`--against` per field** | the snapshot is one digest of everything `simulate()` returns, so a new field reads as a change | digest per top-level field and report which fields moved |
| **Click a point of a sweep chart** | hovering reads it | a click sets the swept control to that value and turns the sweep off |
| **The agent cannot see the page** | it works from **Copy link** and a screenshot | nothing in the template; a note in the skill is there |
| **The attractor phase plane has S1 on the horizontal axis** | Wong & Wang (2006) Fig. 4B has S2 there | swap the axes of the Landscape view and of `docs/pair-attractor.gif`, after checking the figure against the page image |

### Found by the review of 2.2.0 and not fixed

One independent reviewer read commit `86c4ff5` and reproduced each of these on a copy. Three of its
findings were fixed in 2.2.0 (see the changelog). The rest are below as the reviewer reported them;
they were not run again by the maintainer session.

| Item | Reported | What it would take |
|---|---|---|
| **A question can be wrong on the reader's seed** | the gate runs each `expect` on three fixed seeds, the page answers with the seed on screen. Hopfield question 1 (`overlap` near 0 within 0.5) failed on 29 of 400 seeds, and on 6 of them the page said "Right … ends far from the target" beside `1.00 → 1.00`. Kuramoto question 1 (`r` near 0.2 within 0.15) failed on 19 of 150 seeds, where r ended below 0.05: there the `expect` is set too tightly | run `expect` on more seeds including the page's default; make the two questions robust (more trials, or an expectation that does not depend on one sample); let the page say when the result on screen does not show the effect |
| **An `expect` that cannot fail** | `{near:0, within:1e12}`, a `set` equal to the start state, and an `answer` that contradicts the `expect` all pass | require `set` to change the start, bound `within`, and tie each option to the change it claims |
| **`when` that can never show** | a cycle of two `when`s, `when:{mode:[]}`, a value the slider's step cannot reach, and two presets that differ only in a hidden control all pass | reject an empty list and an unreachable value; compare preset twins over the visible parameters |
| **`plane.fixedPoints` and degenerate points** | a centre is labelled `unstable`; a line of fixed points comes back as several `stable` points; a double root as three; tolerances are absolute, so a flow scaled by 1e-8 loses its fixed points | a `centre` / `degenerate` kind when the trace or determinant is within tolerance, and tolerances scaled to the flow |
| **More than 12 sweep values** | `0:0.1:2` keeps the 12 lowest values and says only "Sweep ready." | thin evenly over the range, or refuse with a message |
| **A sweep with a hidden control** | a swept control that `when` then hides takes its sweep button with it; the only way out is Pin | an off button in the sweep bar |
| **The live run during a sweep** | one slider move with a 12-value sweep costs 13 runs: the live one is made at the swept control's own value and is not shown; if it throws, the whole sweep is replaced by the error | skip the live run while a sweep is on |
| **A parameter named `seed`** | `pin.seed` in a link then carries the parameter, not the pinned seed | reserve the name in the gate's lint |
| **The hash after a question changes lens** | the address bar keeps the old lens | write the hash in `answerTry` |
| **`theory` on a whole-number control** | the dashed curve is evaluated between the integers; a theory that throws there logs an error per point | evaluate at the control's steps |
| **Metrics away from the tested points** | a metric is checked at the defaults, both ends of each control and the presets; a NaN or a throw in between passes and the page shows a missing point | sample a few interior values per control |

### Hosting and scale

| Item | Today | What it would take |
|---|---|---|
| **A hosted single file keeps only `#model-lens`** | the query part of a link (parameters, pin, sweep, question) is lost where the host drops it | the same state written into the hash |
| **A long sweep on a heavy model** | up to 12 runs on the main thread, one per task | a worker, or a cap that depends on the time of one run |

### Evidence and evals

| Item | Today | What it would take |
|---|---|---|
| **Sources for 18 examples** | ddm, attractor and wm carry `source`, `from` and presets; wm has no `t.target` and reads `INCONCLUSIVE` | each example's paper pages |
| **`evals/vary-ddm-option`** | written, not run | `claude plugin eval` (see `tests/README.md`); it costs money |
| **Eval pass rates** | one run per case on 2.1.1 | three runs per case and an arm without the plugin |
| **The survey behind 2.2.0** | its strongest source for predict-then-reveal (Kim, Reinecke & Hullman 2017) was read as an abstract only | read the paper before citing an effect size |

## References

- Ackley, D. H., Hinton, G. E., & Sejnowski, T. J. (1985). A learning algorithm for Boltzmann machines. *Cognitive Science, 9*(1), 147–169. [doi:10.1207/s15516709cog0901_7](https://doi.org/10.1207/s15516709cog0901_7)
- Barto, A. G., Sutton, R. S., & Anderson, C. W. (1983). Neuronlike adaptive elements that can solve difficult learning control problems. *IEEE Transactions on Systems, Man, and Cybernetics, SMC-13*(5), 834–846. [doi:10.1109/TSMC.1983.6313077](https://doi.org/10.1109/TSMC.1983.6313077)
- Behrens, T. E. J., Woolrich, M. W., Walton, M. E., & Rushworth, M. F. S. (2007). Learning the value of information in an uncertain world. *Nature Neuroscience, 10*(9), 1214–1221. [doi:10.1038/nn1954](https://doi.org/10.1038/nn1954)
- Burak, Y., & Fiete, I. R. (2009). Accurate path integration in continuous attractor network models of grid cells. *PLoS Computational Biology, 5*(2), e1000291. [doi:10.1371/journal.pcbi.1000291](https://doi.org/10.1371/journal.pcbi.1000291)
- Carandini, M., & Heeger, D. J. (2012). Normalization as a canonical neural computation. *Nature Reviews Neuroscience, 13*(1), 51–62. [doi:10.1038/nrn3136](https://doi.org/10.1038/nrn3136)
- Dayan, P. (1993). Improving generalization for temporal difference learning: The successor representation. *Neural Computation, 5*(4), 613–624. [doi:10.1162/neco.1993.5.4.613](https://doi.org/10.1162/neco.1993.5.4.613)
- Hodgkin, A. L., & Huxley, A. F. (1952). A quantitative description of membrane current and its application to conduction and excitation in nerve. *Journal of Physiology, 117*(4), 500–544. [doi:10.1113/jphysiol.1952.sp004764](https://doi.org/10.1113/jphysiol.1952.sp004764)
- Izhikevich, E. M. (2003). Simple model of spiking neurons. *IEEE Transactions on Neural Networks, 14*(6), 1569–1572. [doi:10.1109/TNN.2003.820440](https://doi.org/10.1109/TNN.2003.820440)
- Mathys, C., Daunizeau, J., Friston, K. J., & Stephan, K. E. (2011). A Bayesian foundation for individual learning under uncertainty. *Frontiers in Human Neuroscience, 5*, 39. [doi:10.3389/fnhum.2011.00039](https://doi.org/10.3389/fnhum.2011.00039)
- Oja, E. (1982). Simplified neuron model as a principal component analyzer. *Journal of Mathematical Biology, 15*(3), 267–273. [doi:10.1007/BF00275687](https://doi.org/10.1007/BF00275687)
- Olshausen, B. A., & Field, D. J. (1996). Emergence of simple-cell receptive field properties by learning a sparse code for natural images. *Nature, 381*(6583), 607–609. [doi:10.1038/381607a0](https://doi.org/10.1038/381607a0)
- Rao, R. P. N., & Ballard, D. H. (1999). Predictive coding in the visual cortex: A functional interpretation of some extra-classical receptive-field effects. *Nature Neuroscience, 2*(1), 79–87. [doi:10.1038/4580](https://doi.org/10.1038/4580)
- Reynolds, J. H., & Heeger, D. J. (2009). The normalization model of attention. *Neuron, 61*(2), 168–185. [doi:10.1016/j.neuron.2009.01.002](https://doi.org/10.1016/j.neuron.2009.01.002)
- Schultz, W., Dayan, P., & Montague, P. R. (1997). A neural substrate of prediction and reward. *Science, 275*(5306), 1593–1599. [doi:10.1126/science.275.5306.1593](https://doi.org/10.1126/science.275.5306.1593)
- Song, S., Miller, K. D., & Abbott, L. F. (2000). Competitive Hebbian learning through spike-timing-dependent synaptic plasticity. *Nature Neuroscience, 3*(9), 919–926. [doi:10.1038/78829](https://doi.org/10.1038/78829)
- Sutton, R. S. (1988). Learning to predict by the methods of temporal differences. *Machine Learning, 3*(1), 9–44. [doi:10.1007/BF00115009](https://doi.org/10.1007/BF00115009)
- Usher, M., & McClelland, J. L. (2001). The time course of perceptual choice: The leaky, competing accumulator model. *Psychological Review, 108*(3), 550–592. [doi:10.1037/0033-295X.108.3.550](https://doi.org/10.1037/0033-295X.108.3.550)
- Watkins, C. J. C. H., & Dayan, P. (1992). Q-learning. *Machine Learning, 8*(3–4), 279–292. [doi:10.1007/BF00992698](https://doi.org/10.1007/BF00992698)
