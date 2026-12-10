(function (global) {
  'use strict';
  const SIM = global.SIM, FLOOR = 0.45;
  const note = (key, v) => { if (typeof window !== 'undefined') (window[key] = window[key] || []).push(v); };
  const counted = {
    id: 'counted', name: 'Counted (fixture)', blurb: 'records every run and every call of its theory', note: 'test fixture',
    params: [{ name: 'x', label: 'X', min: 0, max: 2, step: 0.1, default: 1 },
      { name: 'n', label: 'N', min: 1, max: 8, step: 1, default: 4, int: true },
      { name: 'mode', label: 'Mode', type: 'enum', options: ['a', 'b'], default: 0 },
      { name: 'extra', label: 'Extra', min: 0, max: 1, step: 0.1, default: 0.5, when: { mode: 1 } }],
    metrics: [{ key: 'v', label: 'value', value: d => d.v, theory: p => { note('__theoryN', p.n); return p.n; } }],
    simulate: p => { note('__runX', p.x); if (p.x < FLOOR) throw new Error('x is below the floor of the fixture'); return { v: p.x * p.n, pts: [[0, 0], [1, p.x]] }; },
    views: [{ title: 'a line', draw: (g, d) => { g.frame({ x: [0, 1], y: [0, 2], xlabel: 'x', ylabel: 'y' }); g.line(d.pts); } }],
  };
  if (typeof SIM.register === 'function') SIM.register({ counted }, ['counted']);
  else { SIM.MODELS.counted = counted; if (!SIM.MODEL_ORDER.includes('counted')) SIM.MODEL_ORDER.push('counted'); }
})(typeof window !== 'undefined' ? window : globalThis);
