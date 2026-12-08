// Winter sets for the Santa episode: a snowy night village (villageSet), the sleigh team (sleighTeam) and a
// night globe with city lights and the midnight line (nightGlobeSet). Village: 1 unit = 1 m, street along x at z = 0.
import * as THREE from 'three';
import { TAU, clamp, lerp, rnd, ease } from './core3d.js';
import { C, mat, mesh, canvasTex, softTex, makeScene, spritePool, capybara } from './kit.js';
import { globeSet } from './sets.js';
import { ALL_LAND } from './geo.js';

const PI = Math.PI;
const Box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const Cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n);
const Sph = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
const glow = (c, k = 2.2) => new THREE.MeshStandardMaterial({ color: c, emissive: C(c), emissiveIntensity: k, roughness: 0.5 });
const hdr = (c, k) => new THREE.MeshBasicMaterial({ color: C(c).multiplyScalar(k), toneMapped: true });
const SNOW = mat('#e9eff8', { roughness: 1 });

// gable roof: triangle (span w along z, height rh) extruded along x
function prism(w, rh, L) {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, rh)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false });
  g.translate(0, 0, -L / 2); g.rotateY(PI / 2); return g;
}
function pine(h, seed) {
  const g = new THREE.Group(), green = mat(seed % 2 ? '#1d4a37' : '#24543d', { flatShading: true });
  g.add(mesh(Cyl(0.12 * h / 6, 0.16 * h / 6, h * 0.2, 6), mat('#4a3426'), { pos: [0, h * 0.1, 0] }));
  for (let k = 0; k < 3; k++) {
    const r = h * (0.32 - k * 0.07), y = h * (0.22 + k * 0.22), ch = h * 0.42;
    g.add(mesh(new THREE.ConeGeometry(r, ch, 7), green, { pos: [0, y + ch / 2, 0], rot: [0, rnd(seed, k) * TAU, 0] }));
    g.add(mesh(new THREE.ConeGeometry(r * 0.62, ch * 0.42, 7), SNOW, { pos: [0, y + ch * 0.82, 0], rot: [0, rnd(seed, k + 5) * TAU, 0] }));
  }
  return g;
}

// ================================================================ SANTA (3D, faces +x, feet at y 0, ~1.75 m standing / sits in the sleigh)
export function makeSanta() {
  const g = new THREE.Group(), red = mat('#c3212e', { roughness: 0.7 }), white = mat('#f4f1ea', { roughness: 1 }), black = mat('#1d1b1b', { roughness: 0.4 });
  g.add(mesh(new THREE.CapsuleGeometry(0.42, 0.5, 6, 14), red, { pos: [0, 0.75, 0], scale: [1, 1, 1.05] }));
  g.add(mesh(Cyl(0.44, 0.44, 0.13, 18), black, { pos: [0, 0.62, 0] }));
  g.add(mesh(Box(0.06, 0.17, 0.2), mat('#e2b63f', { metalness: 0.6, roughness: 0.3 }), { pos: [0.43, 0.62, 0] }));
  g.add(mesh(new THREE.TorusGeometry(0.4, 0.07, 6, 18), white, { pos: [0, 0.3, 0], rot: [PI / 2, 0, 0] }));
  const head = mesh(Sph(0.27), mat('#f1c9a5'), { pos: [0.02, 1.5, 0] }); g.add(head);
  g.add(mesh(Sph(0.3, 12, 10), white, { pos: [0.13, 1.36, 0], scale: [0.75, 1.15, 1] }));                 // beard
  g.add(mesh(Sph(0.09), white, { pos: [0.25, 1.5, 0.07], scale: [0.6, 0.5, 1.2] }));                      // moustache
  g.add(mesh(Sph(0.09), white, { pos: [0.25, 1.5, -0.07], scale: [0.6, 0.5, 1.2] }));
  g.add(mesh(Sph(0.06), mat('#e58f86'), { pos: [0.28, 1.56, 0] }));                                       // nose
  for (const s of [-1, 1]) g.add(mesh(Sph(0.035, 8, 6), black, { pos: [0.25, 1.64, s * 0.1] }));         // eyes
  g.add(mesh(new THREE.TorusGeometry(0.26, 0.07, 6, 18), white, { pos: [0, 1.7, 0], rot: [PI / 2, 0, 0] }));
  const hat = mesh(new THREE.ConeGeometry(0.26, 0.6, 14), red, { pos: [-0.08, 1.98, 0], rot: [0, 0, 0.5] }); g.add(hat);
  g.add(mesh(Sph(0.09), white, { pos: [-0.24, 2.22, 0] }));
  for (const s of [-1, 1]) {                                                                               // arms reach forward to the reins
    g.add(mesh(Cyl(0.11, 0.12, 0.62, 10), red, { pos: [0.28, 1.0, s * 0.42], rot: [s * 0.25, 0, -1.15] }));
    g.add(mesh(Sph(0.1), black, { pos: [0.55, 0.88, s * 0.36] }));
  }
  return { group: g, head };
}

// ================================================================ REINDEER (faces +x, hooves at y 0, ~1.2 m at the shoulder)
function reindeer({ rudolph = false, seed = 1 } = {}) {
  const g = new THREE.Group(), fur = mat(seed % 2 ? '#8a5b3c' : '#7d5236', { roughness: 0.95 }), dark = mat('#3b291e'), antlerM = mat('#d8c6a2');
  const body = new THREE.Group(); g.add(body);
  body.add(mesh(new THREE.CapsuleGeometry(0.32, 0.85, 6, 12), fur, { pos: [0, 1.05, 0], rot: [0, 0, PI / 2] }));
  body.add(mesh(Box(0.5, 0.12, 0.68), mat('#b3202a'), { pos: [0.18, 1.1, 0] }));                           // harness strap
  for (const s of [-1, 1]) body.add(mesh(Sph(0.06, 8, 6), mat('#e2b63f', { metalness: 0.7, roughness: 0.3 }), { pos: [0.18, 0.98, s * 0.35] }));
  body.add(mesh(Cyl(0.13, 0.17, 0.65, 10), fur, { pos: [0.62, 1.38, 0], rot: [0, 0, -0.75] }));
  const head = new THREE.Group(); head.position.set(0.86, 1.68, 0); body.add(head);
  head.add(mesh(Box(0.42, 0.24, 0.24), fur, { pos: [0.12, 0, 0] }));
  head.add(mesh(Box(0.16, 0.16, 0.18), dark, { pos: [0.36, -0.04, 0] }));
  head.add(mesh(Sph(rudolph ? 0.075 : 0.05, 10, 8), rudolph ? hdr('#ff2a1a', 4.5) : dark, { pos: [0.45, -0.01, 0] }));
  for (const s of [-1, 1]) {
    head.add(mesh(new THREE.ConeGeometry(0.06, 0.18, 5), fur, { pos: [-0.02, 0.1, s * 0.15], rot: [s * 1.1, 0, 0] }));
    head.add(mesh(Sph(0.03, 6, 5), dark, { pos: [0.22, 0.05, s * 0.12] }));
    const a = new THREE.Group(); a.position.set(-0.02, 0.12, s * 0.07); a.rotation.set(s * 0.35, 0, 0.35); head.add(a);
    a.add(mesh(Cyl(0.025, 0.035, 0.6, 5), antlerM, { pos: [0, 0.3, 0] }));
    for (let k = 0; k < 3; k++) a.add(mesh(Cyl(0.018, 0.025, 0.22, 5), antlerM, { pos: [0.07, 0.25 + k * 0.13, 0], rot: [0, 0, -0.9] }));
  }
  body.add(mesh(Sph(0.09, 8, 6), mat('#f1ece2'), { pos: [-0.62, 1.12, 0] }));
  const legs = [[0.38, 0.17], [0.38, -0.17], [-0.38, 0.17], [-0.38, -0.17]].map(([x, z]) => {
    const p = new THREE.Group(); p.position.set(x, 0.95, z); body.add(p);
    p.add(mesh(Cyl(0.06, 0.045, 0.85, 6), fur, { pos: [0, -0.42, 0] }));
    p.add(mesh(Box(0.1, 0.08, 0.1), dark, { pos: [0.02, -0.86, 0] }));
    return p;
  });
  return {
    group: g,
    update(t, k) {   // k: gallop 0..1 (front pair and back pair swing in opposition, legs tuck in flight)
      const ph = t * 9 + seed * 1.3;
      legs.forEach((p, i) => { p.rotation.z = k * (i < 2 ? 0.75 * Math.sin(ph + i * 0.4) - 0.35 : 0.75 * Math.sin(ph + PI + i * 0.4) + 0.35); });
      body.position.y = k * 0.07 * Math.abs(Math.sin(ph));
      head.rotation.z = k * 0.08 * Math.sin(ph * 2);
    },
  };
}

// ================================================================ SLEIGH TEAM (sleigh at the origin, team ahead along +x)
// st.team: { gallop 0..1, heat 0..1 (plasma glow), shock 0..1 (Mach cone), streak 0..1, sack (scale, 1 = normal) }
export function sleighTeam() {
  const g = new THREE.Group(), red = mat('#b3202a', { roughness: 0.55 }), gold = mat('#d9b04c', { metalness: 0.65, roughness: 0.3 });
  const sl = new THREE.Group(); g.add(sl);
  sl.add(mesh(Box(2.9, 0.45, 1.5), red, { pos: [0, 0.75, 0] }));
  sl.add(mesh(Box(0.55, 1.35, 1.5), red, { pos: [-1.25, 1.35, 0] }));
  for (const s of [-1, 1]) {
    sl.add(mesh(Box(2.9, 0.75, 0.1), red, { pos: [0, 1.15, s * 0.75] }));
    sl.add(mesh(Box(3.0, 0.09, 0.14), gold, { pos: [0, 1.55, s * 0.76] }));
    const curve = new THREE.CatmullRomCurve3([[-1.7, 0.05], [0.6, 0.05], [1.55, 0.12], [1.95, 0.55], [1.7, 0.95], [1.35, 0.8]].map(([x, y]) => new THREE.Vector3(x, y, s * 0.62)));
    sl.add(mesh(new THREE.TubeGeometry(curve, 40, 0.06, 6), gold));
    for (const x of [-1.1, 0.0, 0.9]) sl.add(mesh(Cyl(0.04, 0.04, 0.5, 6), gold, { pos: [x, 0.3, s * 0.62] }));
  }
  sl.add(mesh(new THREE.TorusGeometry(0.42, 0.1, 8, 16, PI), red, { pos: [1.35, 1.05, 0], rot: [0, 0, -PI / 2], scale: [1, 1, 7] }));
  const sack = new THREE.Group(); sack.position.set(-0.75, 1.0, 0); sl.add(sack);
  sack.add(mesh(Sph(0.72, 14, 10), mat('#9a6a3e', { flatShading: true }), { pos: [0, 0.45, 0], scale: [1, 1.05, 0.95] }));
  ['#3ecf8e', '#ffd34d', '#4f8de0', '#e2504a'].forEach((c, i) => sack.add(mesh(Box(0.35, 0.3, 0.35), mat(c), { pos: [-0.3 + i * 0.2, 1.05 + (i % 2) * 0.12, (i % 2 ? 1 : -1) * 0.2], rot: [0, i, 0.2 * i] })));
  const santa = makeSanta(); santa.group.position.set(0.35, 0.82, 0); santa.group.scale.setScalar(0.92); sl.add(santa.group);
  const deer = [];
  [[4.2, 0.6], [4.2, -0.6], [6.4, 0.6], [6.4, -0.6], [8.6, 0.6], [8.6, -0.6], [10.8, 0.6], [10.8, -0.6], [13.0, 0]].forEach(([x, z], i) => {
    const d = reindeer({ rudolph: i === 8, seed: i + 1 }); d.group.position.set(x, 0.2, z); g.add(d.group); deer.push(d);
  });
  const reinPts = []; deer.forEach(d => { reinPts.push(new THREE.Vector3(0.95, 1.6, d.group.position.z * 0.3), new THREE.Vector3(d.group.position.x + 0.2, 1.3, d.group.position.z)); });
  g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(reinPts), new THREE.LineBasicMaterial({ color: '#d9b04c' })));
  // speed effects: plasma glow at the nose, Mach cone, streak behind
  const add = (m) => (g.add(m), m);
  const plasma = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#ffb36b', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })));
  plasma.position.set(14, 1.2, 0);
  const sheath = add(mesh(new THREE.ConeGeometry(3.2, 20, 24, 1, true), new THREE.MeshBasicMaterial({ color: C('#ff9a4a').multiplyScalar(2), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), { pos: [5, 1.2, 0], rot: [0, 0, PI / 2], cast: false }));
  const cone = add(mesh(new THREE.ConeGeometry(14, 60, 32, 1, true), new THREE.MeshBasicMaterial({ color: '#9fb8e8', transparent: true, opacity: 0, depthWrite: false, side: THREE.FrontSide, blending: THREE.AdditiveBlending }), { pos: [-14, 1.2, 0], rot: [0, 0, PI / 2], cast: false }));
  const trail = Array.from({ length: 44 }, (_, i) => { const s = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#ffd9a0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }))); s.position.set(-2 - i * 3, 1.2, 0); return s; });
  return {
    group: g, santa, sack, deer,
    update(t, st = {}) {
      deer.forEach(d => d.update(t, st.gallop ?? 1));
      sack.scale.setScalar(st.sack ?? 1);
      const h = clamp(st.heat || 0);
      plasma.material.opacity = h; plasma.scale.setScalar(4 + 14 * h * (1 + 0.08 * Math.sin(t * 40)));
      sheath.material.opacity = 0.5 * h * (0.85 + 0.15 * Math.sin(t * 33));
      cone.material.opacity = 0.16 * clamp(st.shock || 0) * (0.9 + 0.1 * Math.sin(t * 25));
      trail.forEach((s, i) => { const k = 1 - i / trail.length; s.material.opacity = clamp(st.streak || 0) * k * 0.6; s.scale.setScalar(4 + 6 * k); });
    },
  };
}

// ================================================================ VILLAGE (street along x, houses at z = ±9, big tree at x = 52)
// st: { snow 0..1, freeze (time at which falling snow is frozen), shatter (s since the boom; <0 = intact), lights 0..1,
//       team: {pos, yaw, pitch, roll, ...sleighTeam st} | null, moon 0..1, puffs 0..1 }
export function villageSet() {
  const S = makeScene({ top: '#040a1d', bottom: '#1f3766', fog: [70, 360], hemi: ['#7d95d9', '#28324f', 0.75],
    sun: { color: '#b9ccff', intensity: 1.15, pos: [-40, 60, 35], shadow: 70 } });
  const add = m => (S.scene.add(m), m);
  add(mesh(new THREE.PlaneGeometry(1600, 1600), SNOW, { rot: [-PI / 2, 0, 0], cast: false }));
  add(mesh(new THREE.PlaneGeometry(180, 8), mat('#c3cede', { roughness: 1 }), { rot: [-PI / 2, 0, 0], pos: [0, 0.02, 0], cast: false }));
  // stars and moon
  const sp = new Float32Array(1400 * 3);
  for (let i = 0; i < 1400; i++) { const u = 0.08 + 0.92 * rnd(i, 1), a = rnd(i, 2) * TAU, r = 900, s = Math.sqrt(1 - u * u); sp.set([Math.cos(a) * s * r, u * r, Math.sin(a) * s * r], i * 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 2.0, color: '#dfe8ff', sizeAttenuation: false, fog: false })));
  const moonTex = canvasTex(256, 256, (c, w) => { const gr = c.createRadialGradient(w / 2, w / 2, w * 0.3, w / 2, w / 2, w * 0.34); gr.addColorStop(0, '#fffbe8'); gr.addColorStop(1, 'rgba(255,251,232,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, w); c.fillStyle = 'rgba(200,196,180,0.35)'; [[0.42, 0.4, 0.05], [0.58, 0.55, 0.07], [0.5, 0.64, 0.03]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x * w, y * w, r * w, 0, TAU); c.fill(); }); });
  const MOON = new THREE.Vector3(-260, 230, -520);
  const moon = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, color: C('#fffbe8').multiplyScalar(1.6), fog: false, depthWrite: false })));
  moon.position.copy(MOON); moon.scale.setScalar(120);
  const halo = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#9fb8ff', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, fog: false, depthWrite: false })));
  halo.position.copy(MOON); halo.scale.setScalar(420);
  // houses
  const lit = glow('#ffc66e', 1.7), broken = mat('#141a28', { roughness: 0.3 });
  const wallC = ['#c9a27e', '#9fb3c8', '#d9c9a6', '#b98a7a', '#a7b89a', '#d3b8a0'], roofC = ['#7a2f2a', '#3d4a5c', '#5a3a2a', '#6b2d36'];
  const windows = [], chimneys = [], roofs = [];
  const lightPts = [], lightCol = [];
  const BULB = ['#ff4b3e', '#3ee07a', '#ffd25a', '#4fa2ff'].map(c => C(c));
  let n = 0;
  for (const side of [-1, 1]) for (let x = -44; x <= 44; x += 11, n++) {
    const W2 = 8 + 2 * rnd(n, 1), D = 7, Hh = 4.2 + 2.2 * rnd(n, 2), z = side * (9 + D / 2), rh = 2.6 + rnd(n, 3);
    const house = new THREE.Group(); house.position.set(x, 0, z); add(house);
    house.add(mesh(Box(W2, Hh, D), mat(wallC[n % wallC.length]), { pos: [0, Hh / 2, 0] }));
    house.add(mesh(prism(D + 1.0, rh, W2 + 0.8), mat(roofC[n % roofC.length]), { pos: [0, Hh, 0] }));
    house.add(mesh(prism(D + 0.8, rh + 0.22, W2 + 0.6), SNOW, { pos: [0, Hh + 0.14, 0] }));
    const cx = (rnd(n, 4) - 0.5) * W2 * 0.5, cz = -side * 1.1, ch = rh + 1.6;
    house.add(mesh(Box(0.85, ch, 0.85), mat('#8a3b2e'), { pos: [cx, Hh + ch / 2 - 0.4, cz] }));
    house.add(mesh(Box(1.0, 0.2, 1.0), SNOW, { pos: [cx, Hh + ch - 0.3, cz] }));
    chimneys.push(new THREE.Vector3(x + cx, Hh + ch - 0.2, z + cz));
    roofs.push(new THREE.Vector3(x, Hh + rh + 0.4, z));
    const fz = -side * (D / 2 + 0.05);
    house.add(mesh(Box(1.2, 2.2, 0.12), mat('#4a2f22'), { pos: [W2 * 0.25, 1.1, fz] }));
    house.add(mesh(Box(0.5, 0.5, 0.1), glow('#2e7d4f', 0.4), { pos: [W2 * 0.25, 1.65, fz - side * 0.04] }));       // wreath
    const rows = Hh > 5.4 ? [1.7, 3.9] : [2.0];
    rows.forEach((wy, r) => [-W2 * 0.25, r ? W2 * 0.25 : null].forEach(wx => {
      if (wx === null) return;
      const m = mesh(Box(1.15, 1.25, 0.1), lit, { pos: [wx, wy, fz], cast: false }); house.add(m);
      windows.push({ m, p: new THREE.Vector3(x + wx, wy, z + fz), nz: -side, d: Math.abs(x + wx) / 900 + 0.06 * rnd(windows.length, 9) });
    }));
    for (let k = 0; k <= 12; k++) { lightPts.push(x - W2 / 2 - 0.3 + (W2 + 0.6) * k / 12, Hh - 0.05 - 0.12 * Math.sin(PI * (k % 3) / 3), z - side * (D / 2 + 0.55)); lightCol.push(BULB[(k + n) % 4]); }
  }
  const bulbs = new THREE.InstancedMesh(Sph(0.11, 8, 6), new THREE.MeshBasicMaterial({ color: C('#ffffff').multiplyScalar(3) }), lightPts.length / 3);
  const tm = new THREE.Matrix4();
  for (let i = 0; i < lightPts.length / 3; i++) { tm.makeTranslation(lightPts[i * 3], lightPts[i * 3 + 1], lightPts[i * 3 + 2]); bulbs.setMatrixAt(i, tm); bulbs.setColorAt(i, lightCol[i]); }
  add(bulbs);
  // warm light pools on the snow under the windows (fake bounce light, cheap)
  const pool = new THREE.MeshBasicMaterial({ map: softTex, color: '#ffb35c', transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false });
  windows.forEach(w => { if (w.p.y < 2.5) add(mesh(new THREE.PlaneGeometry(3.4, 3.4), pool, { rot: [-PI / 2, 0, 0], pos: [w.p.x, 0.05, w.p.z + w.nz * 1.6], cast: false, receive: false })); });
  // big tree with lights and a star at the end of the street
  const big = pine(16, 7); big.position.set(54, 0, 0); add(big);
  const tb = new THREE.InstancedMesh(Sph(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: C('#ffffff').multiplyScalar(3) }), 90);
  for (let i = 0; i < 90; i++) { const k = i / 90, y = 2 + 12.5 * k, r = 5.0 * (1 - k) + 0.4, a = k * 34; tm.makeTranslation(54 + Math.cos(a) * r, y, Math.sin(a) * r); tb.setMatrixAt(i, tm); tb.setColorAt(i, BULB[i % 4]); }
  add(tb);
  add(mesh(new THREE.OctahedronGeometry(0.9), hdr('#ffd25a', 4), { pos: [54, 16.6, 0] }));
  // pines behind the houses
  for (let i = 0; i < 46; i++) {
    const side = i % 2 ? 1 : -1, x = -70 + 140 * rnd(i, 11), z = side * (22 + 30 * rnd(i, 12));
    const p = pine(6 + 6 * rnd(i, 13), i); p.position.set(x, 0, z); add(p);
  }
  const smoke = spritePool(chimneys.length * 5, softTex, THREE.NormalBlending, '#aab4c8'); add(smoke.group);
  // falling snow (world-fixed box) and shattered glass
  const NS = 2600, spos = new Float32Array(NS * 3), sgeo = new THREE.BufferGeometry();
  sgeo.setAttribute('position', new THREE.BufferAttribute(spos, 3));
  const snow = add(new THREE.Points(sgeo, new THREE.PointsMaterial({ size: 0.16, map: softTex, color: '#ffffff', transparent: true, depthWrite: false })));
  snow.frustumCulled = false;
  const NG = windows.length * 22, gpos = new Float32Array(NG * 3), ggeo = new THREE.BufferGeometry();
  ggeo.setAttribute('position', new THREE.BufferAttribute(gpos, 3));
  const glass = add(new THREE.Points(ggeo, new THREE.PointsMaterial({ size: 0.22, map: softTex, color: C('#d8ecff').multiplyScalar(2.6), transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending })));
  glass.frustumCulled = false;
  const puffs = roofs.map(r => { const s = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#eef3ff', transparent: true, opacity: 0, depthWrite: false }))); s.position.copy(r); return s; });
  const ring = add(mesh(new THREE.RingGeometry(0.9, 1, 96), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), { rot: [-PI / 2, 0, 0], pos: [0, 0.08, 0], cast: false }));
  const team = sleighTeam(); add(team.group); team.group.rotation.order = 'YZX';
  // mascot in a Santa hat
  const capy = capybara({ scale: 0.8, seed: 4 }); add(capy.group);
  const hat = new THREE.Group(); hat.position.set(1.2, 1.98, 0); hat.rotation.z = 0.45; capy.group.add(hat);
  hat.add(mesh(new THREE.ConeGeometry(0.3, 0.7, 12), mat('#c3212e'), { pos: [0, 0.35, 0] }));
  hat.add(mesh(new THREE.TorusGeometry(0.3, 0.08, 6, 16), mat('#f4f1ea', { roughness: 1 }), { rot: [PI / 2, 0, 0] }));
  hat.add(mesh(Sph(0.1), mat('#f4f1ea', { roughness: 1 }), { pos: [0, 0.72, 0] }));
  return {
    scene: S.scene, sky: S.sky, chimneys, roofs, windows, team, capy, MOON,
    fx: { ao: { radius: 1.2 }, bloom: { strength: 0.55, threshold: 1.0 } },
    update(t, st = {}) {
      const ts = st.freeze ?? t, sk = st.snow ?? 1;
      for (let i = 0; i < NS; i++) {
        const y = 30 - ((rnd(i, 21) * 30 + ts * (0.9 + 0.6 * rnd(i, 22))) % 30);
        spos[i * 3] = -70 + 140 * rnd(i, 23) + Math.sin(ts * 0.6 + i) * 0.4; spos[i * 3 + 1] = sk > 0 ? y : -50; spos[i * 3 + 2] = -24 + 48 * rnd(i, 24) + Math.cos(ts * 0.5 + i) * 0.4;
      }
      sgeo.attributes.position.needsUpdate = true;
      chimneys.forEach((c, ci) => { for (let j = 0; j < 5; j++) { const sp = smoke.list[ci * 5 + j]; sp.visible = true; const age = (t * 0.16 + j / 5 + rnd(ci, 3)) % 1; sp.position.set(c.x + age * 2.5, c.y + 0.4 + age * 7, c.z); sp.scale.setScalar(0.8 + age * 4); sp.material.opacity = (st.smoke ?? 0.7) * 0.5 * Math.sin(PI * age); } });
      const sh = st.shatter ?? -1;
      windows.forEach((w, wi) => {
        const tau = sh - w.d, on = tau < 0 && (st.lights ?? 1) > 0.5;
        w.m.material = tau >= 0 ? broken : on ? lit : broken;
        for (let k = 0; k < 22; k++) {
          const j = (wi * 22 + k) * 3, a = Math.max(0, tau);
          const vx = (rnd(j, 1) - 0.5) * 5, vy = 1 + rnd(j, 2) * 4, vz = w.nz * (3 + rnd(j, 3) * 6);
          gpos[j] = w.p.x + (rnd(j, 4) - 0.5) * 1.1 + vx * a; gpos[j + 1] = Math.max(0.04, w.p.y + (rnd(j, 5) - 0.5) * 1.2 + vy * a - 4.9 * a * a); gpos[j + 2] = w.p.z + vz * a;
        }
      });
      ggeo.attributes.position.needsUpdate = true;
      glass.material.opacity = sh >= 0 ? 1 : 0;
      puffs.forEach((p, i) => { const a = sh - Math.abs(p.position.x) / 900; const k = a > 0 ? clamp(a / 1.6) : 0; p.material.opacity = (st.puffs ?? 1) * (a > 0 ? 0.85 * (1 - k) : 0); p.scale.setScalar(3 + 14 * ease.out(k)); p.position.y = roofs[i].y + 2 * k; });
      const rs = st.ring ?? sh, rk = rs >= 0 ? clamp(rs / 0.9) : 1; ring.material.opacity = 0.7 * (1 - rk); ring.scale.setScalar(2 + 90 * ease.out(rk));
      const T = st.team;
      team.group.visible = !!T;
      if (T) {
        team.group.position.set(...T.pos); team.group.rotation.set(T.roll || 0, T.yaw || 0, T.pitch || 0);
        team.group.scale.setScalar(T.scale ?? 1); team.update(t, T);
      }
      const cp = st.capy; capy.group.visible = !!cp;
      if (cp) { capy.group.position.set(...cp.pos); capy.group.rotation.y = cp.rotY ?? 0; capy.update(t, { mood: cp.mood || 'calm', blink: true, lookUp: cp.lookUp ?? 0 }); }
      halo.material.opacity = 0.35 * (st.moon ?? 1); moon.material.opacity = st.moon ?? 1;
    },
  };
}

// ================================================================ NIGHT GLOBE (city lights on the night side, midnight line, route trail)
// st: { face, spin, glow, lights 0..1, midnight 0..1, route: {t0, k (fraction of the trip)} }
export function nightGlobeSet() {
  const G = globeSet(), R = G.R;
  let sunL = null; G.scene.traverse(o => { if (o.isDirectionalLight) sunL = o; });
  sunL.position.set(30, 8, -34); sunL.intensity = 3.2;
  const SUN = sunL.position.clone().normalize(), ANTI = SUN.clone().negate();
  // city lights: warm dots scattered inside the land outlines (denser 10-55°N, none on Antarctica/Greenland)
  const tex = canvasTex(2048, 1024, (c, w, h) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    const X = lo => (lo + 180) / 360 * w, Y = la => (90 - la) / 180 * h;
    let seed = 1;
    for (const poly of ALL_LAND) {
      const path = new Path2D(); poly.forEach(([lo, la], i) => (i ? path.lineTo(X(lo), Y(la)) : path.moveTo(X(lo), Y(la)))); path.closePath();
      const los = poly.map(p => p[0]), las = poly.map(p => p[1]), lo0 = Math.min(...los), lo1 = Math.max(...los), la0 = Math.min(...las), la1 = Math.max(...las);
      const nTry = Math.round((lo1 - lo0) * (la1 - la0) * 0.9);
      for (let i = 0; i < nTry; i++, seed++) {
        const lo = lerp(lo0, lo1, rnd(seed, 1)), la = lerp(la0, la1, rnd(seed, 2));
        if (la < -56 || la > 72 || (lo > -75 && lo < -10 && la > 59)) continue;
        const dens = la > 10 && la < 55 ? 1 : 0.45;
        if (rnd(seed, 3) > dens || !c.isPointInPath(path, X(lo), Y(la))) continue;
        const b = 0.35 + 0.65 * rnd(seed, 4) ** 2;
        c.fillStyle = `rgba(255,${Math.round(190 + 40 * rnd(seed, 5))},120,${b})`;
        c.fillRect(X(lo), Y(la), rnd(seed, 6) > 0.9 ? 3 : 2, 2);
      }
    }
  });
  const lightsMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, sun: { value: SUN }, k: { value: 1 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D map; uniform vec3 sun; uniform float k; varying vec2 vUv; varying vec3 vN; void main(){ float night = smoothstep(0.05, -0.2, dot(normalize(vN), sun)); vec3 c = texture2D(map, vUv).rgb; gl_FragColor = vec4(c * night * k * 2.2, 1.0); }',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  G.group.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.002, 96, 48), lightsMat));
  // midnight line (antisolar meridian) and the route trail, both drawn as soft points so they glow
  const NM = 90, mpos = new Float32Array(NM * 3), mgeo = new THREE.BufferGeometry(); mgeo.setAttribute('position', new THREE.BufferAttribute(mpos, 3));
  const mline = new THREE.Points(mgeo, new THREE.PointsMaterial({ size: 0.28, map: softTex, color: C('#9fd0ff').multiplyScalar(2.2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  mline.frustumCulled = false; G.scene.add(mline);
  const NR = 420, rpos = new Float32Array(NR * 3), rgeo = new THREE.BufferGeometry(); rgeo.setAttribute('position', new THREE.BufferAttribute(rpos, 3));
  const route = new THREE.Points(rgeo, new THREE.PointsMaterial({ size: 0.22, map: softTex, color: C('#ffcf6a').multiplyScalar(2.5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  route.frustumCulled = false; G.group.add(route);
  const sleighDot = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: C('#fff1c4').multiplyScalar(3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  G.group.add(sleighDot);
  const axis = new THREE.Vector3(), tmp = new THREE.Vector3(), m4 = new THREE.Matrix4(), eul = new THREE.Euler();
  const latAt = k => 62 * Math.cos(k * TAU * 7.5) * (1 - 0.25 * k) - 6;   // zig-zag north-south while chasing midnight west
  return {
    ...G, R,
    fx: { bloom: { strength: 0.8, threshold: 0.9, radius: 0.5 } },
    update(t, st = {}) {
      G.update(t, st);
      lightsMat.uniforms.k.value = st.lights ?? 1;
      // midnight meridian in world space: great half-circle through the antisolar point, pole to pole along the globe axis
      axis.set(0, 1, 0).applyEuler(G.group.rotation).normalize();
      const e = tmp.copy(ANTI).addScaledVector(axis, -ANTI.dot(axis)).normalize();
      const mk = clamp(st.midnight ?? 0);
      for (let i = 0; i < NM; i++) {
        const la = lerp(-1.35, 1.35, i / (NM - 1)), r = R * 1.012 * (mk > 0 ? 1 : 0);
        mpos[i * 3] = (e.x * Math.cos(la) + axis.x * Math.sin(la)) * r; mpos[i * 3 + 1] = (e.y * Math.cos(la) + axis.y * Math.sin(la)) * r; mpos[i * 3 + 2] = (e.z * Math.cos(la) + axis.z * Math.sin(la)) * r;
      }
      mgeo.attributes.position.needsUpdate = true; mline.material.opacity = mk;
      // route: midnight longitude at earlier moments of the trip, in the globe's own frame (sticks to the ground)
      const rt = st.route; route.visible = sleighDot.visible = !!rt;
      if (rt) {
        const spin = st.spin ?? 0.03;
        for (let i = 0; i < NR; i++) {
          const k = rt.k * i / (NR - 1), tau = rt.t0 + (t - rt.t0) * (i / (NR - 1));
          eul.set(G.group.rotation.x, G.group.rotation.y - spin * (t - tau), 0); m4.makeRotationFromEuler(eul).invert();
          const loc = tmp.copy(ANTI).applyMatrix4(m4);
          const lon = Math.atan2(loc.x, loc.z), la = latAt(k) * PI / 180;
          const r = R * 1.008;
          rpos[i * 3] = Math.sin(lon) * Math.cos(la) * r; rpos[i * 3 + 1] = Math.sin(la) * r; rpos[i * 3 + 2] = Math.cos(lon) * Math.cos(la) * r;
        }
        rgeo.attributes.position.needsUpdate = true;
        sleighDot.position.set(rpos[(NR - 1) * 3], rpos[(NR - 1) * 3 + 1], rpos[(NR - 1) * 3 + 2]); sleighDot.scale.setScalar(R * 0.12);
      }
    },
  };
}
