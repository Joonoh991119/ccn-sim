(function (global) {
  'use strict';
  const SIM = global.SIM;
  const broken = {
    id: 'broken', name: 'Broken (fixture)', blurb: 'throws on demand', note: 'test fixture',
    params: [{ name: 'boom', label: 'Throw in simulate', type: 'bool', default: false },
             { name: 'mode', label: 'Return', type: 'enum', options: ['data', 'nothing'], default: 0 }],
    simulate: p => { if (p.boom) throw new Error('boom from the fixture'); if (p.mode === 1) return undefined; return { pts: [[0, 0], [1, 1]] }; },
    views: [{ title: 'a line', draw: (g, d) => { g.frame({ x: [0, 1], y: [0, 1], xlabel: 'x', ylabel: 'y' }); g.line(d.pts); } }],
  };
  const brokenseq = { ...broken, id: 'brokenseq', name: 'Broken with a playhead (fixture)', anim: { length: () => 100 } };
  if (typeof SIM.register === 'function') SIM.register({ broken, brokenseq }, ['broken', 'brokenseq']);
  else for (const m of [broken, brokenseq]) { SIM.MODELS[m.id] = m; if (!SIM.MODEL_ORDER.includes(m.id)) SIM.MODEL_ORDER.push(m.id); }
})(typeof window !== 'undefined' ? window : globalThis);
