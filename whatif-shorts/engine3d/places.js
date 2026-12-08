// Indoor and travel sets: an operating room with a nursery corner (hospitalSet) and an airport with an airliner (airportSet).
import * as THREE from 'three';
import { TAU, clamp, lerp, rnd } from './core3d.js';
import { C, mat, mesh, canvasTex, makeScene, makeForest, makeClouds } from './kit.js';

const PI = Math.PI;
const Box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const Cyl = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, n);

// ================================================================ HOSPITAL (1 unit = 1 m)
// Operating table at the origin (patient's head toward +x), lamp above, monitor at back right, wall clock on the back wall,
// nursery corner at CRIB. st: { lamp 0..1, bpm, clock (seconds shown on the wall clock) }
export function hospitalSet() {
  const S = makeScene({ top: '#cfe7e3', bottom: '#eef6f4', fog: null, hemi: ['#ffffff', '#8aa39d', 1.25],
    sun: { color: '#fff6e8', intensity: 1.5, pos: [4, 9, 7], shadow: 9 } });
  const add = m => (S.scene.add(m), m);
  add(mesh(new THREE.PlaneGeometry(30, 24), mat('#d3dedb'), { rot: [-PI / 2, 0, 0], cast: false }));
  for (let x = -14; x <= 14; x += 1.2) add(mesh(Box(0.03, 0.005, 24), mat('#c3cfcc'), { pos: [x, 0.003, 0], cast: false }));
  const wall = mat('#8fd0c4'), wall2 = mat('#9ad5ca');
  add(mesh(Box(30, 4.2, 0.2), wall, { pos: [0, 2.1, -5], cast: false }));
  add(mesh(Box(0.2, 4.2, 24), wall2, { pos: [-7, 2.1, 0], cast: false }));
  add(mesh(Box(30, 0.25, 0.25), mat('#6fb5a8'), { pos: [0, 0.12, -4.85], cast: false }));
  add(mesh(Box(1.6, 2.4, 0.08), mat('#e9eef0'), { pos: [-4.2, 1.2, -4.88] }));                         // door
  add(mesh(Box(0.4, 0.4, 0.06), mat('#7fd1ff', { emissive: C('#7fd1ff'), emissiveIntensity: 0.4 }), { pos: [-4.2, 1.8, -4.82] }));
  // wall clock
  const clockFace = add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 32), mat('#ffffff'), { pos: [2.6, 3.0, -4.86], rot: [PI / 2, 0, 0] }));
  add(mesh(new THREE.TorusGeometry(0.42, 0.04, 8, 32), mat('#2b2f33'), { pos: [2.6, 3.0, -4.84] }));
  const hand = (len, w, color) => { const g = new THREE.Group(); g.position.set(2.6, 3.0, -4.8); g.add(mesh(Box(w, len, 0.02), mat(color), { pos: [0, len / 2 - 0.04, 0], cast: false })); add(g); return g; };
  const hrHand = hand(0.22, 0.05, '#2b2f33'), minHand = hand(0.33, 0.035, '#2b2f33'), secHand = hand(0.36, 0.015, '#e0453a');
  hrHand.rotation.z = -2.1; minHand.rotation.z = -0.9;
  void clockFace;
  // operating table + patient under a sheet
  add(mesh(Cyl(0.22, 0.32, 0.8), mat('#9aa6ad'), { pos: [0, 0.4, 0] }));
  add(mesh(Box(2.1, 0.12, 0.75), mat('#5d6b74'), { pos: [0, 0.86, 0] }));
  add(mesh(Box(1.55, 0.32, 0.72), mat('#58b8a8', { flatShading: true }), { pos: [-0.2, 1.07, 0] }));
  add(mesh(new THREE.SphereGeometry(0.17, 16, 12), mat('#e8b48a'), { pos: [0.83, 1.07, 0] }));
  add(mesh(new THREE.SphereGeometry(0.175, 16, 12, 0, TAU, 0, PI / 2), mat('#7ec8e3'), { pos: [0.86, 1.09, 0], rot: [0, 0, -1.2] }));
  // surgical lamp
  add(mesh(Cyl(0.04, 0.04, 1.4), mat('#c9ccd1'), { pos: [0.2, 3.3, 0] }));
  add(mesh(Cyl(0.55, 0.65, 0.18, 28), mat('#e9edf0'), { pos: [0.2, 2.55, 0] }));
  const lampMat = new THREE.MeshBasicMaterial({ color: '#fffbea' });
  add(mesh(new THREE.CircleGeometry(0.5, 28), lampMat, { pos: [0.2, 2.45, 0], rot: [PI / 2, 0, 0], cast: false }));
  const spot = add(new THREE.SpotLight('#fff8e8', 30, 8, 0.55, 0.5, 1.2)); spot.position.set(0.2, 2.4, 0); spot.target.position.set(0, 1, 0); add(spot.target);
  // monitor with a live heart trace
  add(mesh(Cyl(0.04, 0.04, 1.2), mat('#9aa6ad'), { pos: [1.7, 0.6, -1.3] }));
  add(mesh(Box(0.85, 0.6, 0.08), mat('#2b2f33'), { pos: [1.7, 1.55, -1.3], rot: [0, -0.45, 0] }));
  const ecgCanvas = document.createElement('canvas'); ecgCanvas.width = 256; ecgCanvas.height = 160;
  const ecgTex = new THREE.CanvasTexture(ecgCanvas); ecgTex.colorSpace = THREE.SRGBColorSpace;
  add(mesh(new THREE.PlaneGeometry(0.76, 0.5), new THREE.MeshBasicMaterial({ map: ecgTex }), { pos: [1.72, 1.55, -1.255], rot: [0, -0.45, 0], cast: false }));
  const ecg = (t, bpm) => {
    const g = ecgCanvas.getContext('2d'), w = 256, h = 160;
    g.fillStyle = '#0b1a14'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(80,200,120,0.18)'; g.lineWidth = 1; for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    g.strokeStyle = '#5dff8f'; g.lineWidth = 3; g.beginPath();
    const per = 60 / bpm;
    for (let x = 0; x <= w; x += 2) {
      const tt = t - (w - x) / w * 2.4, ph = ((tt % per) + per) % per / per;
      const y = h * 0.55 - (ph > 0.42 && ph < 0.46 ? 70 : ph > 0.46 && ph < 0.5 ? -30 : ph > 0.6 && ph < 0.72 ? 12 * Math.sin((ph - 0.6) / 0.12 * PI) : 0);
      x ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke(); g.fillStyle = '#5dff8f'; g.font = 'bold 26px Inter'; g.fillText(`${Math.round(bpm)}`, 196, 34);
    ecgTex.needsUpdate = true;
  };
  // instrument tray, IV pole
  add(mesh(Cyl(0.03, 0.03, 1.0), mat('#9aa6ad'), { pos: [0.2, 0.5, 0.95] }));
  add(mesh(Box(0.7, 0.04, 0.42), mat('#c9ccd1', { metalness: 0.4, roughness: 0.4 }), { pos: [0.2, 1.0, 0.95] }));
  for (let k = 0; k < 5; k++) add(mesh(Box(0.32, 0.015, 0.03), mat('#e6e9ec', { metalness: 0.6, roughness: 0.3 }), { pos: [0.08 + 0.05 * k, 1.03, 0.82 + 0.06 * k], rot: [0, 0.2, 0] }));
  add(mesh(Cyl(0.02, 0.02, 2.0), mat('#c9ccd1'), { pos: [-1.2, 1.0, -0.9] }));
  add(mesh(Box(0.18, 0.28, 0.06), mat('#e6f4ff', { transparent: true, opacity: 0.8 }), { pos: [-1.2, 1.85, -0.9] }));
  // nursery corner: a crib under a window
  const CRIB = [4.8, 0, -3.2];
  const crib = new THREE.Group(); crib.position.set(...CRIB); add(crib);
  crib.add(mesh(Box(1.1, 0.08, 0.65), mat('#f2e6d0'), { pos: [0, 0.6, 0] }));
  crib.add(mesh(Box(1.0, 0.1, 0.58), mat('#ffd7e2'), { pos: [0, 0.68, 0] }));
  for (let k = 0; k <= 10; k++) for (const z of [-0.3, 0.3]) crib.add(mesh(Cyl(0.015, 0.015, 0.5, 6), mat('#f2e6d0'), { pos: [-0.5 + k * 0.1, 0.85, z] }));
  for (const z of [-0.3, 0.3]) crib.add(mesh(Box(1.1, 0.04, 0.04), mat('#f2e6d0'), { pos: [0, 1.1, z] }));
  for (const [x, z] of [[-0.52, -0.3], [0.52, -0.3], [-0.52, 0.3], [0.52, 0.3]]) crib.add(mesh(Cyl(0.03, 0.03, 1.1, 6), mat('#e8d8bc'), { pos: [x, 0.55, z] }));
  add(mesh(Box(1.8, 1.2, 0.06), mat('#bfe6ff', { emissive: C('#cfeeff'), emissiveIntensity: 0.5 }), { pos: [4.8, 2.3, -4.88], cast: false }));
  return {
    scene: S.scene, sky: S.sky, S, CRIB,
    update(t, st) {
      const l = st.lamp ?? 1; spot.intensity = 30 * l; lampMat.color.set('#fffbea').multiplyScalar(0.4 + 0.6 * l);
      ecg(t, st.bpm ?? 72);
      const sec = st.clock ?? t; secHand.rotation.z = -sec / 60 * TAU;
    },
  };
}

// ================================================================ AIRLINER (faces +x, 1 unit = 1 m, wheels at y = -3.9)
export function airliner({ body = '#f4f6f8', tail = '#2f6fd6', wing = '#c9cdd3' } = {}) {
  const g = new THREE.Group(), B = mat(body, { roughness: 0.6 }), T = mat(tail), Wg = mat(wing, { roughness: 0.6 }), dark = mat('#26303a', { roughness: 0.3 });
  g.add(mesh(Cyl(2, 2, 30, 24), B, { rot: [0, 0, PI / 2] }));
  g.add(mesh(new THREE.SphereGeometry(2, 24, 14), B, { pos: [15, 0, 0], scale: [2.0, 1, 1] }));
  g.add(mesh(Box(1.4, 0.55, 2.3), dark, { pos: [17.4, 0.95, 0], rot: [0, 0, -0.42] }));
  g.add(mesh(Cyl(0.5, 2, 9, 24), B, { rot: [0, 0, PI / 2], pos: [-19.5, 0.45, 0] }));
  for (const s of [-1, 1]) g.add(mesh(Box(24, 0.32, 0.06), dark, { pos: [0.5, 0.7, s * 1.97] }));
  g.add(mesh(Box(30, 0.5, 0.06), T, { pos: [0, -0.3, 2.0] })); g.add(mesh(Box(30, 0.5, 0.06), T, { pos: [0, -0.3, -2.0] }));
  for (const s of [-1, 1]) {
    g.add(mesh(Box(4.6, 0.4, 16.5), Wg, { pos: [-1.8, -1.0, s * 9.2], rot: [0, -s * 0.45, 0] }));
    g.add(mesh(Box(1.2, 1.6, 0.3), Wg, { pos: [-5.8, -0.3, s * 17.2], rot: [0, -s * 0.45, -0.2] }));      // winglet
    g.add(mesh(Cyl(1.15, 1.0, 4.2, 18), mat('#dfe3e8'), { pos: [2.2, -2.1, s * 6.0], rot: [0, 0, PI / 2] }));
    g.add(mesh(new THREE.CircleGeometry(0.95, 18), dark, { pos: [4.32, -2.1, s * 6.0], rot: [0, PI / 2, 0], cast: false }));
    g.add(mesh(Box(3, 0.25, 6.6), Wg, { pos: [-20.2, 0.7, s * 3.7], rot: [0, -s * 0.5, 0] }));
    g.add(mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: s > 0 ? '#33ff66' : '#ff3344' }), { pos: [-5.6, -0.6, s * 17.4], cast: false }));
  }
  g.add(mesh(Box(5.6, 7.2, 0.35), T, { pos: [-20.6, 4.3, 0], rot: [0, 0, -0.55] }));
  const gear = new THREE.Group(); g.add(gear);
  for (const [x, z] of [[12, 0], [-2, 2.6], [-2, -2.6]]) {
    gear.add(mesh(Cyl(0.12, 0.12, 2.2, 6), mat('#8a8f96'), { pos: [x, -2.6, z] }));
    gear.add(mesh(Cyl(0.62, 0.62, 0.55, 14), mat('#222'), { pos: [x, -3.3, z], rot: [PI / 2, 0, 0] }));
  }
  const beacon = mesh(new THREE.SphereGeometry(0.25, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3344' }), { pos: [0, 2.05, 0], cast: false }); g.add(beacon);
  return { group: g, gear, beacon };
}

// ================================================================ AIRPORT (runway along +x from the threshold at x = 0, 45 m wide)
// st: { plane: {pos, pitch, roll, yaw, gear 0/1}, cruise (cloud deck instead of ground), sky [top, bottom, sun, hemi] }
export function airportSet() {
  const S = makeScene({ top: '#3f8fd8', bottom: '#d8efff', fog: [500, 2800], sun: { color: '#fff1d6', intensity: 2.6, pos: [300, 420, 260], shadow: 0 } });
  const add = m => (S.scene.add(m), m);
  const ground = new THREE.Group(); add(ground);
  const gadd = m => (ground.add(m), m);
  gadd(mesh(new THREE.PlaneGeometry(12000, 12000), mat('#7cb552'), { rot: [-PI / 2, 0, 0], cast: false }));
  const asphalt = mat('#4a4d52', { roughness: 0.95 }), white = mat('#f2f2ee');
  gadd(mesh(Box(2600, 0.2, 45), asphalt, { pos: [1250, 0.1, 0], cast: false }));
  for (let k = 0; k < 8; k++) for (const s of [-1, 1]) gadd(mesh(Box(30, 0.05, 1.8), white, { pos: [22, 0.23, s * (3 + k * 2.5)], cast: false }));
  for (let x = 70; x < 2500; x += 50) gadd(mesh(Box(30, 0.05, 0.9), white, { pos: [x, 0.23, 0], cast: false }));
  for (const s of [-1, 1]) { gadd(mesh(Box(45, 0.05, 6), white, { pos: [320, 0.23, s * 10], cast: false })); gadd(mesh(Box(2600, 0.05, 0.8), white, { pos: [1250, 0.23, s * 21.5], cast: false })); }
  const lampMat = mat('#fff4c8', { emissive: C('#ffe9a0'), emissiveIntensity: 1.4 });
  for (let x = -40; x > -700; x -= 30) for (let k = -2; k <= 2; k++) gadd(mesh(Box(1.4, 1.4, 1.4), lampMat, { pos: [x, 1.6, k * 3.2], cast: false }));
  // taxiway, terminal, control tower
  gadd(mesh(Box(900, 0.15, 25), asphalt, { pos: [900, 0.08, -110], cast: false }));
  gadd(mesh(Box(420, 18, 60), mat('#d9dde3'), { pos: [900, 9, -210] }));
  gadd(mesh(Box(420.5, 5, 60.5), mat('#6fa8d6', { roughness: 0.2 }), { pos: [900, 11, -210] }));
  gadd(mesh(Cyl(5, 7, 60), mat('#e6e8eb'), { pos: [520, 30, -170] }));
  gadd(mesh(Cyl(11, 9, 8, 20), mat('#6fa8d6', { roughness: 0.2 }), { pos: [520, 64, -170] }));
  gadd(mesh(Cyl(12, 12, 1.5, 20), mat('#e6e8eb'), { pos: [520, 68.7, -170] }));
  const forest = makeForest({ n: 900, area: [-2400, 3200, -1800, 1600], seed: 21, h: [4.5, 8.5], scale: 3.2,
    keep: (x, z) => !(Math.abs(z) < 160 && x > -900 && x < 2700) && !(z < -60 && z > -320 && x > 300 && x < 1400) });
  gadd(forest.group);
  for (let i = 0; i < 8; i++) { const r = 300 + 200 * rnd(i, 1); gadd(mesh(new THREE.SphereGeometry(r, 12, 8, 0, TAU, 0, PI / 2), mat(i % 2 ? '#6aa847' : '#5f9e44', { flatShading: true }), { pos: [-1600 + i * 700, -r * 0.5, -2600 - rnd(i, 2) * 400], scale: [1.5, 0.7, 1], cast: false })); }
  // cloud deck for the cruise shot
  const deck = makeClouds(Array.from({ length: 70 }, (_, i) => ({ x: lerp(-1600, 1600, rnd(i, 31)), y: -80 + 20 * rnd(i, 32), z: lerp(-1400, 900, rnd(i, 33)), s: 28 + 30 * rnd(i, 34) })));
  add(deck.mesh);
  const AL = airliner(); add(AL.group);
  const sky0 = [S.top0.clone(), S.bot0.clone()], CRU = [C('#1d5cc0'), C('#cfe6ff')];
  return {
    scene: S.scene, sky: S.sky, S, plane: AL,
    update(t, st) {
      const cr = !!st.cruise;
      ground.visible = !cr; deck.update(t, { opacity: cr ? 1 : 0, drift: -45, scale: 1 });
      if (st.sky) { S.setSky(C(st.sky[0]), C(st.sky[1])); S.sun.intensity = st.sky[2]; S.hemi.intensity = st.sky[3]; }
      else S.setSky(cr ? CRU[0] : sky0[0], cr ? CRU[1] : sky0[1]);
      const p = st.plane;
      AL.group.visible = !!p;
      if (p) {
        AL.group.position.set(...p.pos);
        AL.group.rotation.set(p.roll || 0, p.yaw || 0, p.pitch || 0, 'YZX');
        AL.gear.visible = (p.gear ?? 1) > 0.5;
        AL.beacon.visible = (t * 1.2) % 1 < 0.15;
      }
    },
  };
}
