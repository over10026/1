// Channel profile picture: capybara mascot portrait. Render stills at t=0.5 (yellow) and t=1.5 (night), crop the centre square.
import * as THREE from 'three';
import { run, ctx, W, H, rnd, TAU } from '/engine3d/core3d.js';
import { makeScene, mat, mesh, capybara } from '/engine3d/kit.js';
import { hudReady, ACCENT, SERIF } from '/engine3d/hud.js';

await hudReady;

function portraitSet(top, bottom, stars) {
  const S = makeScene({ top, bottom, fog: null, hemi: ['#ffffff', '#6b5a4a', 1.35], sun: { color: '#fff4e0', intensity: 2.6, pos: [14, 18, 16], shadow: 0 } });
  if (stars) {
    const sp = new Float32Array(500 * 3);
    for (let i = 0; i < 500; i++) { const u = rnd(i, 1) * 2 - 1, a = rnd(i, 2) * TAU, r = 600, s = Math.sqrt(1 - u * u); sp.set([Math.cos(a) * s * r, u * r, Math.sin(a) * s * r], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    S.scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 3, color: '#ffffff', sizeAttenuation: false })));
  }
  const capy = capybara({ scale: 1, seed: 3 });
  capy.group.rotation.y = 0.05;
  S.scene.add(capy.group);
  return { scene: S.scene, sky: S.sky, update(t, st) { capy.update(1.0, { mood: 'happy', blink: false, lookUp: 0.08 }); } };
}
const YELLOW = portraitSet('#ffd34d', '#ffb81c', false);
const NIGHT = portraitSet('#0b1233', '#24346e', true);
const cam = { from: [6.3, 2.9, 7.4], look: [1.15, 1.25, 0], fov: 30, handheld: 0 };

function mark(color, x = 830, y = 790) {
  ctx.save(); ctx.font = `italic 250px "${SERIF}"`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(0,0,0,0.25)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  ctx.fillStyle = color; ctx.fillText('?', x, y); ctx.restore();
}
run({
  shots: [
    { id: 'yellow', start: 0, set: YELLOW, cam, draw() { mark('#16181d'); } },
    { id: 'night', start: 1, set: NIGHT, cam, draw() { mark(ACCENT); } },
  ],
  cues: () => [], captionsOff: () => true,
});
