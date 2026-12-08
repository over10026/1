// Test harness for engine3d/winter.js (stills at 0.1, 0.4, 0.7, 1.0, 1.3, 1.6, 1.9)
import { run } from '/engine3d/core3d.js';
import { villageSet, nightGlobeSet } from '/engine3d/winter.js';
import { hudReady } from '/engine3d/hud.js';
await hudReady;
const V = villageSet(), G = nightGlobeSet();
const shots = [
  { id: 'wide', start: 0, set: V, state: t => ({ team: { pos: [-10, 24, -6], yaw: -0.1, pitch: 0.05 } }), cam: { from: [-30, 1.7, 3], look: [0, 9, 0], fov: 50, handheld: 0 } },
  { id: 'team', start: 0.3, set: V, state: t => ({ team: { pos: [0, 20, 0], gallop: 1 } }), cam: { from: [16, 23, 11], look: [5, 21.2, 0], fov: 38, handheld: 0 }, fx: { dof: { at: [5, 21, 0], aperture: 0.004, maxblur: 0.01 } } },
  { id: 'heat', start: 0.6, set: V, state: t => ({ team: { pos: [0, 40, 0], heat: 1, shock: 1, streak: 1 } }), cam: { from: [30, 34, 40], look: [3, 40, 0], fov: 40, handheld: 0 } },
  { id: 'boom', start: 0.9, set: V, state: t => ({ shatter: (t - 0.9) * 1.5, team: null }), cam: { from: [-24, 2.2, -1], look: [10, 3.5, 6], fov: 46, handheld: 0 } },
  { id: 'globe', start: 1.2, set: G, state: t => ({ face: [-150, 15], spin: 0.6, midnight: 1, route: { t0: 1.0, k: 0.6 } }), cam: { from: [0, 4, 34], look: [0, 1, 0], fov: 40, handheld: 0 } },
  { id: 'sack', start: 1.5, set: V, state: t => ({ team: { pos: [-6, 0.1, 0], gallop: 0, sack: 14 } }), cam: { from: [26, 4, 34], look: [-6, 9, 0], fov: 46, handheld: 0 } },
  { id: 'freeze', start: 1.8, set: V, state: t => ({ freeze: 3.3, team: { pos: [-3, 11.2, 13], yaw: 0, gallop: 0.0 } }), cam: { from: [9, 9, 26], look: [0, 9.5, 12], fov: 40, handheld: 0 } },
];
run({ shots, cues: () => [], captionsOff: () => true, fx: { ao: true, bloom: true } });
