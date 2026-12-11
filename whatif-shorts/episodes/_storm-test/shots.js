// Test harness for engine3d/storm.js (stills at 0.1, 0.35, 0.6, 0.85, 1.1, 1.35, 1.6, 1.85)
import { run } from '/engine3d/core3d.js';
import { sunSet, stormGlobeSet, addAurora, telegraphSet, substationSet } from '/engine3d/storm.js';
import { heatCitySet } from '/engine3d/heat.js';
import { hudReady } from '/engine3d/hud.js';
await hudReady;
const SUN = sunSet(), G = stormGlobeSet(), TG = telegraphSet(), SS = substationSet(), CITY = heatCitySet();
addAurora(SS, { z: -420 }); addAurora(CITY, { z: -300, y: 40, rotY: -Math.PI / 2 });
const shots = [
  { id: 'sun', start: 0, set: SUN, state: { flare: { t0: 0.05 }, earth: 0 }, cam: { from: [20, 10, 110], look: [5, 4, 0], fov: 40, handheld: 0 } },
  { id: 'cme', start: 0.25, set: SUN, state: { cme: { k: 0.45 }, field: { k: 0.8, squash: 0.2 } }, cam: { from: [75, 5, 430], look: [65, 40, 0], fov: 40, handheld: 0 } },
  { id: 'globe-calm', start: 0.5, set: G, state: { face: [-60, 35], spin: 0, field: { k: 0.9 }, wind: { k: 0.6 }, aurora: { lat: 67, k: 0.8 }, sats: { k: 1 } }, cam: { from: [0, 5, 75], look: [0, 0, 0], fov: 40, handheld: 0 } },
  { id: 'globe-storm', start: 0.75, set: G, state: { face: [-60, 35], spin: 0, field: { k: 0.9, squash: 1 }, wind: { k: 1, speed: 2 }, aurora: { lat: 25, k: 1, red: 0.6 }, sats: { k: 1, fail: 0.4, drag: 1 }, cut: 50, kill: 0.3 }, cam: { from: [-10, 12, 48], look: [0, 0, 0], fov: 40, handheld: 0 } },
  { id: 'telegraph', start: 1.0, set: TG, state: { tap: 1, spark: 1, aurora: 1 }, cam: { from: [-10, 98, 52], look: [-8, 79, 4], fov: 40, handheld: 0 } },
  { id: 'paper-fire', start: 1.25, set: TG, state: { spark: 0.6, fire: 1, fireT: 0.6, smoke: 1, aurora: 1 }, cam: { from: [-30, 100, 70], look: [-20, 82, 0], fov: 40, handheld: 0 } },
  { id: 'substation', start: 1.5, set: SS, state: { heat: 0.8, arc: 1, burst: { t0: 1.55 }, smoke: 0.7, power: 0.6, aurora: { k: 1, red: 0.7 }, capy: { pos: [6, 0, 14], rotY: 2.4 } }, cam: { from: [14, 3, 24], look: [-2, 8, -10], fov: 44, handheld: 0 } },
  { id: 'city-aurora', start: 1.75, set: CITY, state: { night: 1, power: 0.2, aurora: { k: 1, red: 0.6 }, capy: { pos: [1.2, 0.16, -6.3], rotY: 0.35, lookUp: 0.3 } }, cam: { from: [-26, 1.7, 2.5], look: [6, 14, -8], fov: 50, handheld: 0 } },
];
run({ shots, cues: () => [], captionsOff: () => true, fx: { ao: true, bloom: true } });
