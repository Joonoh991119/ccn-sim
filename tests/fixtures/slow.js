(function (global) {
  'use strict';
  const SIM = global.SIM;
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const slow = {
    id: 'slow', name: 'Slow (fixture)', blurb: 'each simulate() takes a set time', note: 'test fixture',
    params: [{ name: 'ms', label: 'Time per run', unit: 'ms', min: 0, max: 300, step: 10, default: 0, int: true },
      { name: 'k', label: 'Slope', min: 1, max: 4, step: 1, default: 2, int: true },
      { name: 'j', label: 'Unused', min: 0, max: 1, step: 0.1, default: 0 },
      { name: 'count', label: 'Count', type: 'enum', options: ['2', '4', '8'], default: 0 },
      { name: 'gain', label: 'Gain', min: 0, max: 1, step: 0.1, default: 0.5, when: { count: 2 } }],
    simulate: p => { const t0 = now(); while (now() - t0 < p.ms) Math.sqrt(t0);
      if (typeof window !== 'undefined') window.__slowRuns = (window.__slowRuns || 0) + 1;
      return { pts: [[0, 0], [1, p.k]] }; },
    views: [{ title: 'a line', draw: (g, d, ui) => { g.frame({ x: [0, 1], y: [0, ui.params.k], xlabel: 'x', ylabel: 'y' }); g.line(d.pts); } }],
  };
  if (typeof SIM.register === 'function') SIM.register({ slow }, ['slow']);
  else { SIM.MODELS.slow = slow; if (!SIM.MODEL_ORDER.includes('slow')) SIM.MODEL_ORDER.push('slow'); }
})(typeof window !== 'undefined' ? window : globalThis);
