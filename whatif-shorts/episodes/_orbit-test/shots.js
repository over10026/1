// Test harness for engine3d/orbit.js (stills at 0.1, 0.4, 0.7, 1.0, 1.3, 1.6, 1.9)
import { run } from '/engine3d/core3d.js';
import { orbitSet, collisionSet, addSkySats } from '/engine3d/orbit.js';
import { villageSet } from '/engine3d/winter.js';
import { hudReady } from '/engine3d/hud.js';
await hudReady;
const O = orbitSet(), K = collisionSet(), V = addSkySats(villageSet());
const shots = [
  { id: 'today', start: 0, set: O, state: t => ({ face: [10, 20], spin: 0.02, n: 13000, ff: 0.05, size: 0.42 }), cam: { from: [0, 4, 60], look: [0, 0, 0], fov: 40, handheld: 0 } },
  { id: 'million', start: 0.3, set: O, state: t => ({ face: [10, 20], spin: 0.02, n: 1e6, ff: 0.05 }), cam: { from: [0, 4, 60], look: [0, 0, 0], fov: 40, handheld: 0 } },
  { id: 'close', start: 0.6, set: O, state: t => ({ face: [10, 20], spin: 0.02, n: 1e6, ff: 0.05 }), cam: { from: [4, 9, 14], look: [0, 6, 0], fov: 45, handheld: 0 } },
  { id: 'kessler', start: 0.9, set: O, state: t => ({ face: [10, 20], spin: 0.02, n: 3e5, ff: 0.05, kessler: { gen: 2.5, k: 1 }, flash: { t0: 0.9, gen: 1 } }), cam: { from: [0, 6, 60], look: [0, 0, 0], fov: 42, handheld: 0 } },
  { id: 'crash-pre', start: 1.2, set: K, state: t => ({ tc: 1.5 }), cam: { from: [0, 2.5, 18], look: [0, 0, 0], fov: 40, handheld: 0 } },
  { id: 'crash-post', start: 1.5, set: K, state: t => ({ tc: 1.4 }), cam: { from: [0, 2.5, 18], look: [0, 0, 0], fov: 40, handheld: 0 } },
  { id: 'sky', start: 1.8, set: V, state: t => ({ team: null, lights: 1, satSky: { n: 4000, speed: 1.2, lit: 0.5 }, fireballs: { t0: 0.5, every: 0.12, az: [-40, 60] } }), cam: { from: [-20, 1.7, 3], look: [10, 40, -20], fov: 60, handheld: 0 } },
];
run({ shots, cues: () => [], captionsOff: () => true, fx: { ao: true, bloom: true } });
