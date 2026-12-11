// Test harness for engine3d/neutron.js
import { run } from '/engine3d/core3d.js';
import { kitchenSet, neutronStarSet, strataSet, earthCutSet, ringSet, blastGlobeSet } from '/engine3d/neutron.js';
import { hudReady } from '/engine3d/hud.js';
await hudReady;
const K = kitchenSet(), N = neutronStarSet(), ST = strataSet(), E = earthCutSet(), RG = ringSet(), BG = blastGlobeSet();
const capy = { pos: [2.6, 0, -0.4], rotY: 2.6 };
const shots = [
  { id: 'kitchen', start: 0, set: K, state: { capy }, cam: { from: [-1.6, 1.55, 2.6], look: [0.4, 1.0, -2.4], fov: 44, handheld: 0 } },
  { id: 'pull', start: 0.2, set: K, state: { pull: 0.55, zone: 1, capy }, cam: { from: [-2.2, 2.2, 3.2], look: [0.3, 0.7, -2.2], fov: 46, handheld: 0 } },
  { id: 'cube-close', start: 0.4, set: K, state: { pull: 0.2 }, cam: { from: [0.05, 1.02, -2.25], look: [0.2, 0.93, -2.62], fov: 34, handheld: 0 }, fx: { dof: { at: [0.2, 0.93, -2.62], aperture: 0.02, maxblur: 0.01 } } },
  { id: 'sink', start: 0.6, set: K, state: { pull: 1, sink: 0.6 }, cam: { from: [-0.6, 1.6, -1.2], look: [0.2, 0.9, -2.62], fov: 40, handheld: 0 } },
  { id: 'star', start: 0.8, set: N, state: { spin: 0.3 }, cam: { from: [0, 10, 150], look: [0, 0, 0], fov: 40, handheld: 0 } },
  { id: 'merge', start: 1.0, set: N, state: { merge: { k: 0.7, phase: 0.6 } }, cam: { from: [0, 70, 220], look: [0, 0, 0], fov: 40, handheld: 0 } },
  { id: 'kilonova', start: 1.2, set: N, state: { merge: { k: 1, t0: 1.0 }, kilo: 1, gold: 1 }, cam: { from: [0, 60, 320], look: [0, 0, 0], fov: 40, handheld: 0 } },
  { id: 'strata', start: 1.4, set: ST, state: { y: 9 }, cam: { from: [1.5, -4, 16], look: [0.2, -5, 0], fov: 40, handheld: 0 } },
  { id: 'earthcut', start: 1.55, set: E, state: { pos: 0.2 }, cam: { from: [-36, 12, 36], look: [0, 0, 0], fov: 40, handheld: 0 } },
  { id: 'ring', start: 1.7, set: RG, state: { dust: 1 }, cam: { from: [0, 2.6, 5.2], look: [0, 0.55, 0], fov: 40, handheld: 0 } },
  { id: 'blast', start: 1.85, set: BG, state: { face: [-30, 40], spin: 0, blast: { lon: -30, lat: 45, k: 0.4 } }, cam: { from: [0, 4, 52], look: [0, 0, 0], fov: 40, handheld: 0 } },
];
run({ shots, cues: () => [], captionsOff: () => true, fx: { ao: true, bloom: true } });
