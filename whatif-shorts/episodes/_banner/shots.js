// Channel banner helper: full-body capybara on a green key background (keyed out in tools, composited into the banner).
import { run } from '/engine3d/core3d.js';
import { makeScene, capybara } from '/engine3d/kit.js';
import { hudReady } from '/engine3d/hud.js';

await hudReady;
const S = makeScene({ top: '#00ff00', bottom: '#00ff00', fog: null, hemi: ['#ffffff', '#6b5a4a', 1.35], sun: { color: '#fff4e0', intensity: 2.6, pos: [14, 18, 16], shadow: 0 } });
const capy = capybara({ scale: 1, seed: 3 });
capy.group.rotation.y = -0.35;
S.scene.add(capy.group);
const set = { scene: S.scene, sky: S.sky, update() { capy.update(1.0, { mood: 'happy', blink: false, lookUp: 0.05 }); } };
run({
  shots: [{ id: 'capy', start: 0, set, cam: { from: [6.0, 2.4, 12.5], look: [0.55, 1.05, 0], fov: 30, handheld: 0 }, punch: 0 }],
  cues: () => [], captionsOff: () => true, grain: 0,
});
