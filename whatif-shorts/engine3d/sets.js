// Reusable sets: globe (space), town square, crust cross-section. Each returns { scene, sky, update(t, st), ...anchors }.
import * as THREE from 'three';
import { clamp, lerp, rnd, TAU, ease } from './core3d.js';
import { C, canvasTex, softTex, makeScene, mat, mesh, makeForest, capybara } from './kit.js';
import { ALL_LAND } from './geo.js';

const PI = Math.PI;

// lon/lat (deg) -> point on a three.js SphereGeometry of radius r (matches equirectangular canvas textures)
export function lonLat(lon, lat, r = 10) {
  const phi = (lon + 180) / 360 * TAU, th = (90 - lat) / 180 * PI;
  return new THREE.Vector3(-r * Math.cos(phi) * Math.sin(th), r * Math.cos(th), r * Math.sin(phi) * Math.sin(th));
}
// rotation that turns (lon, lat) to face +z (the camera side)
export const faceLonLat = (lon, lat) => [lat * PI / 180, PI / 2 - (lon + 180) / 360 * TAU, 0];

// ================================================================ GLOBE
// st: { swell 0..1 (visual radius bump), cracks 0..1, quakes 0..1 (random rings), rings: {lon,lat,k} (rings from one place),
//       spin (rad/s), face: [lon, lat], glow }
export function globeSet({ R = 10 } = {}) {
  const S = makeScene({ top: '#03050d', bottom: '#0b1233', fog: null, hemi: ['#9fb6ff', '#101018', 0.4], sun: { color: '#ffffff', intensity: 3.0, pos: [40, 20, 30], shadow: 0 } });
  const sp = new Float32Array(1800 * 3);
  for (let i = 0; i < 1800; i++) { const u = rnd(i, 1) * 2 - 1, a = rnd(i, 2) * TAU, r = 900, s = Math.sqrt(1 - u * u); sp.set([Math.cos(a) * s * r, u * r, Math.sin(a) * s * r], i * 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  S.scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 2.2, color: '#ffffff', sizeAttenuation: false, fog: false })));
  const X = (lon, w) => (lon + 180) / 360 * w, Y = (lat, h) => (90 - lat) / 180 * h;
  const tex = canvasTex(2048, 1024, (g, w, h) => {
    g.fillStyle = '#2a78c4'; g.fillRect(0, 0, w, h);
    for (const poly of ALL_LAND) { g.beginPath(); poly.forEach(([lo, la], i) => (i ? g.lineTo(X(lo, w), Y(la, h)) : g.moveTo(X(lo, w), Y(la, h)))); g.closePath(); g.fillStyle = '#5cae4c'; g.fill(); }
    g.fillStyle = '#f4f8fb'; g.fillRect(0, Y(-68, h), w, h); g.fillRect(0, 0, w, Y(78, h));
    for (let i = 0; i < 70; i++) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(rnd(i, 4) * w, lerp(h * 0.15, h * 0.85, rnd(i, 5)), 40 + 90 * rnd(i, 6), 8 + 10 * rnd(i, 7), 0, 0, TAU); g.fill(); }
  });
  // glowing crack network
  const crackTex = canvasTex(2048, 1024, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.lineCap = 'round'; g.lineJoin = 'round';
    const seg = (x, y, a, len, wd, depth, s) => {
      if (depth > 5 || len < 6) return;
      g.lineWidth = wd; g.beginPath(); g.moveTo(x, y);
      let cx = x, cy = y;
      for (let k = 0; k < 6; k++) { a += (rnd(s * 7 + k, 3) - 0.5) * 0.9; cx += Math.cos(a) * len / 6; cy += Math.sin(a) * len / 6; g.lineTo(cx, cy); }
      g.stroke();
      if (rnd(s, 9) < 0.75) seg(cx, cy, a + 0.7, len * 0.62, wd * 0.7, depth + 1, s * 3 + 1);
      if (rnd(s, 8) < 0.75) seg(cx, cy, a - 0.6, len * 0.62, wd * 0.7, depth + 1, s * 3 + 2);
    };
    g.strokeStyle = '#ffb347';
    for (let i = 0; i < 36; i++) seg(rnd(i, 21) * w, lerp(h * 0.1, h * 0.9, rnd(i, 22)), rnd(i, 23) * TAU, 140 + 120 * rnd(i, 24), 7, 0, i + 1);
  });
  const group = new THREE.Group(); S.scene.add(group);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(R, 72, 40), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
  const cm = new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const cracks = new THREE.Mesh(new THREE.SphereGeometry(R * 1.004, 72, 40), cm);
  group.add(globe, cracks);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#7fc8ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.set(R * 3.1, R * 3.1, 1); glow.position.set(0, 0, -R * 0.2); S.scene.add(glow);
  // quake rings: flat rings lying on the surface
  const ringGeo = new THREE.RingGeometry(0.82, 1, 48);
  const rings = Array.from({ length: 26 }, (_, i) => {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#ffd28a', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    group.add(m); return m;
  });
  const up = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion();
  function placeRing(m, lon, lat, size, op) {
    const p = lonLat(lon, lat, R * 1.006);
    m.position.copy(p); q.setFromUnitVectors(up, p.clone().normalize()); m.quaternion.copy(q);
    m.scale.setScalar(Math.max(0.01, size)); m.material.opacity = op;
  }
  const G0 = C('#7fc8ff'), GH = C('#ffb070');
  return {
    scene: S.scene, sky: S.sky, R,
    update(t, st) {
      const sw = st.swell || 0;
      group.scale.setScalar(1 + sw);
      const f = st.face || [100, 10];
      const r0 = faceLonLat(f[0], f[1]);
      group.rotation.set(r0[0], r0[1] + (st.spin ?? 0.03) * t, 0);
      cm.opacity = clamp(st.cracks || 0) * (0.75 + 0.25 * Math.sin(t * 9));
      const qk = st.quakes || 0;
      rings.forEach((m, i) => {
        if (i < 20) {
          const ph = (t * 0.55 + rnd(i, 31)) % 1, lon = rnd(i, 32) * 360 - 180, lat = rnd(i, 33) * 120 - 60;
          placeRing(m, lon, lat, 0.3 + ph * 2.4, qk * (1 - ph) * 0.9);
        } else if (st.rings) {
          const k = i - 20, ph = (t * 0.45 + k / 6) % 1;
          placeRing(m, st.rings.lon, st.rings.lat, 0.3 + ph * 6, (st.rings.k ?? 1) * (1 - ph) * 0.85);
        } else m.material.opacity = 0;
      });
      const heat = clamp(st.cracks || 0);
      glow.material.color.copy(G0).lerp(GH, heat * 0.7);
      glow.material.opacity = (st.glow ?? 0.6) + 0.25 * sw * 10;
      glow.scale.setScalar(R * 3.1 * (1 + sw));
    },
  };
}

// ================================================================ TOWN SQUARE
// Plaza at the origin (26 x 26), houses around, fountain, café, trampoline, car, trees, hills.
// st: { sky, myth 0..1 (props float up), cracks 0..1, mascot: {mood, float} }
// anchors: KID (trampoline centre), CAFE (table), MASCOT (feet), WALKERS[]
export function townSquareSet() {
  const S = makeScene({ top: '#4aa3e6', bottom: '#d6f0ff', fog: [70, 260], sun: { color: '#fff1d6', intensity: 2.5, pos: [28, 50, 30], shadow: 36 } });
  const add = m => (S.scene.add(m), m);
  add(mesh(new THREE.PlaneGeometry(900, 900), mat('#78b24e'), { rot: [-PI / 2, 0, 0], cast: false }));
  // hills
  for (let i = 0; i < 9; i++) {
    const r = 30 + 30 * rnd(i, 1);
    add(mesh(new THREE.SphereGeometry(r, 10, 6, 0, TAU, 0, PI / 2), mat(i % 2 ? '#6aa847' : '#5f9e44', { flatShading: true }),
      { pos: [-160 + i * 40 + rnd(i, 2) * 10, -r * 0.55, -150 - rnd(i, 3) * 40], scale: [1.4, 0.75, 1], cast: false }));
  }
  const plazaMat = mat('#e2d6c1');
  add(mesh(new THREE.BoxGeometry(28, 0.12, 28), plazaMat, { pos: [0, 0.06, 0], cast: false }));
  // paving lines
  const lineMat = mat('#cdbfa6');
  for (let i = -12; i <= 12; i += 3) { add(mesh(new THREE.BoxGeometry(28, 0.02, 0.08), lineMat, { pos: [0, 0.13, i], cast: false })); add(mesh(new THREE.BoxGeometry(0.08, 0.02, 28), lineMat, { pos: [i, 0.13, 0], cast: false })); }
  const crackTex = canvasTex(1024, 1024, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(40,28,20,0.95)'; g.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      let x = rnd(i, 41) * w, y = rnd(i, 42) * h, a = rnd(i, 43) * TAU; g.lineWidth = 7; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 14; k++) { a += (rnd(i * 31 + k, 44) - 0.5) * 1.1; x += Math.cos(a) * 34; y += Math.sin(a) * 34; g.lineTo(x, y); g.lineWidth = Math.max(2, 7 - k * 0.4); }
      g.stroke();
    }
  });
  const crackMat = new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, opacity: 0, depthWrite: false });
  add(mesh(new THREE.PlaneGeometry(28, 28), crackMat, { rot: [-PI / 2, 0, 0], pos: [0, 0.14, 0], cast: false, receive: false }));
  // fountain
  add(mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.7, 16), mat('#cfc6b6'), { pos: [0, 0.35, -2] }));
  add(mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.1, 16), mat('#5fb6e6', { roughness: 0.2 }), { pos: [0, 0.66, -2], cast: false }));
  add(mesh(new THREE.CylinderGeometry(0.35, 0.5, 1.8, 8), mat('#cfc6b6'), { pos: [0, 1.2, -2] }));
  add(mesh(new THREE.SphereGeometry(0.7, 10, 6, 0, TAU, 0, PI / 2), mat('#cfc6b6'), { pos: [0, 2.1, -2], rot: [PI, 0, 0] }));
  // houses around three sides
  const walls = ['#f2d7b6', '#e9b9a2', '#f4e7c8', '#cfe0e8', '#f1c6c0', '#e6d3a8', '#d9e4c6', '#f0dfcf'];
  const roofs = ['#b5523b', '#8e4a39', '#a85f3f', '#6d5a52'];
  const winMat = mat('#4d6a86', { roughness: 0.3 }), doorMat = mat('#6b4a33');
  const house = (x, z, w, h, d, rotY, i) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
    g.add(mesh(new THREE.BoxGeometry(w, h, d), mat(walls[i % walls.length]), { pos: [0, h / 2, 0] }));
    const roof = new THREE.CylinderGeometry(d * 0.62, d * 0.62, w * 1.04, 3, 1); roof.rotateZ(PI / 2);
    g.add(mesh(roof, mat(roofs[i % roofs.length], { flatShading: true }), { pos: [0, h + d * 0.26, 0], scale: [1, 0.75, 1] }));
    g.add(mesh(new THREE.BoxGeometry(1.1, 1.9, 0.08), doorMat, { pos: [0, 0.95, d / 2 + 0.03] }));
    for (let r = 0; r < Math.floor(h / 2.6); r++) for (const sx of [-w * 0.3, w * 0.3])
      g.add(mesh(new THREE.BoxGeometry(0.9, 1.0, 0.08), winMat, { pos: [sx, 2.6 + r * 2.4, d / 2 + 0.03], cast: false }));
    S.scene.add(g); return g;
  };
  let hi = 0;
  for (let k = 0; k < 5; k++) house(-12 + k * 6, -17, 5.6, 5 + 3 * rnd(k, 5), 5, 0, hi++);
  for (let k = 0; k < 3; k++) house(-18, -9 + k * 7, 5.6, 4.5 + 3 * rnd(k, 6), 5, PI / 2, hi++);
  for (let k = 0; k < 3; k++) house(18, -9 + k * 7, 5.6, 4.5 + 3 * rnd(k, 7), 5, -PI / 2, hi++);
  const trees = makeForest({ n: 26, area: [-40, 40, -60, -22], seed: 7, h: [4, 7], scale: 1 });
  S.scene.add(trees.group);
  // ---- floating props (myth)
  const props = [];
  const prop = (obj, base, k = 1) => { obj.position.set(...base); S.scene.add(obj); props.push({ obj, base, k, i: props.length }); return obj; };
  // café tables + umbrellas
  const CAFE = [6.5, 0, 4.5];
  for (let k = 0; k < 2; k++) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.06, 12), mat('#ffffff'), { pos: [0, 1.0, 0] }));
    g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 6), mat('#444'), { pos: [0, 0.5, 0] }));
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), mat('#eee'), { pos: [0, 1.3, 0] }));
    g.add(mesh(new THREE.ConeGeometry(1.7, 0.8, 8), mat(k ? '#e85d4a' : '#2f9e8f', { flatShading: true }), { pos: [0, 2.7, 0] }));
    g.add(mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.18, 10), mat('#ffffff'), { pos: [0.25, 1.12, 0.1] }));
    prop(g, [CAFE[0] + k * 3.2, 0, CAFE[2] - k * 1.5], 1);
  }
  // benches
  for (const [x, z, r] of [[-7, 4, 0], [-9.5, -4, PI / 2]]) {
    const g = new THREE.Group(); g.rotation.y = r;
    g.add(mesh(new THREE.BoxGeometry(2.6, 0.12, 0.7), mat('#8a5a36'), { pos: [0, 0.55, 0] }));
    g.add(mesh(new THREE.BoxGeometry(2.6, 0.6, 0.1), mat('#8a5a36'), { pos: [0, 0.9, -0.32] }));
    for (const sx of [-1.1, 1.1]) g.add(mesh(new THREE.BoxGeometry(0.1, 0.55, 0.6), mat('#333'), { pos: [sx, 0.27, 0] }));
    prop(g, [x, 0, z], 0.8);
  }
  // little car
  const car = new THREE.Group();
  car.add(mesh(new THREE.BoxGeometry(3.6, 0.9, 1.7), mat('#e8c341'), { pos: [0, 0.75, 0] }));
  car.add(mesh(new THREE.BoxGeometry(2.0, 0.8, 1.5), mat('#e8c341'), { pos: [-0.2, 1.55, 0] }));
  car.add(mesh(new THREE.BoxGeometry(1.9, 0.6, 1.55), mat('#9cc6e0', { roughness: 0.2 }), { pos: [-0.2, 1.58, 0] }));
  for (const [x, z] of [[1.1, 0.85], [-1.1, 0.85], [1.1, -0.85], [-1.1, -0.85]]) car.add(mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 12), mat('#222'), { pos: [x, 0.38, z], rot: [PI / 2, 0, 0] }));
  car.rotation.y = 0.5;
  prop(car, [9.5, 0, -6], 0.7);
  // trampoline (stays put; kid bounces)
  const KID = [-6, 0, 8.5];
  const tr = new THREE.Group(); tr.position.set(...KID);
  tr.add(mesh(new THREE.TorusGeometry(1.5, 0.09, 6, 24), mat('#2f6fd6'), { pos: [0, 0.8, 0], rot: [PI / 2, 0, 0] }));
  tr.add(mesh(new THREE.CircleGeometry(1.42, 24), mat('#1d1d1f'), { pos: [0, 0.79, 0], rot: [-PI / 2, 0, 0] }));
  for (let k = 0; k < 4; k++) tr.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 6), mat('#888'), { pos: [Math.cos(k * PI / 2) * 1.4, 0.4, Math.sin(k * PI / 2) * 1.4] }));
  S.scene.add(tr);
  // mascot
  const capy = capybara({ scale: 0.75, seed: 2 });
  const MASCOT = [2.2, 0.12, 6.5];
  capy.group.position.set(...MASCOT); capy.group.rotation.y = -0.6;
  prop(capy.group, MASCOT, 1.1);
  const WALKERS = [[-2.5, 0.12, 3], [3.8, 0.12, -6.5], [-11, 0.12, 0.5]];
  // myth float offset for any base point (shared with 2D actors)
  const floatY = (i, myth, t) => myth * (1.2 + 5.5 * rnd(i, 61)) * (1 + 0.04 * Math.sin(t * 1.3 + i));
  return {
    scene: S.scene, sky: S.sky, KID, CAFE, MASCOT, WALKERS, capy, floatY,
    update(t, st) {
      const myth = st.myth || 0;
      for (const p of props) {
        p.obj.position.set(p.base[0], p.base[1] + floatY(p.i, myth, t) * p.k, p.base[2]);
        p.obj.rotation.x = myth * 0.5 * Math.sin(t * 0.6 + p.i);
        p.obj.rotation.z = myth * 0.4 * Math.sin(t * 0.5 + p.i * 2);
      }
      capy.group.rotation.y = -0.6 + (st.mascotTurn || 0);
      capy.update(t, { mood: st.mood || 'calm', float: myth > 0.05 ? 1 : 0 });
      crackMat.opacity = clamp(st.cracks || 0);
    },
  };
}

// ================================================================ CRUST CROSS-SECTION
// A deep slab of layered rock with a mini town on top and springs on the cut face.
// The rock stretches upward from its (off-screen) base, so the surface rises above the dashed line.
// st: { rise 0..1 (surface lifted up to MAX_RISE), squeeze 0..1 (springs pressed a little), arrows 0..1 }
export function crustSet() {
  const S = makeScene({ top: '#9fd3f2', bottom: '#eef8fd', fog: null, hemi: ['#ffffff', '#8a7a6a', 1.25], sun: { color: '#fff4e0', intensity: 2.2, pos: [12, 22, 18], shadow: 16 } });
  const Wd = 14, D = 6, BOT = -18, MAX_RISE = 4;
  const rock = new THREE.Group(); rock.position.y = BOT; S.scene.add(rock);
  const layers = [[0, -0.5, '#6aa847'], [-0.5, -2.6, '#c99a62'], [-2.6, -5.4, '#9a8f86'], [-5.4, -9.5, '#6f6862'], [-9.5, BOT, '#5a544f']];
  for (const [a, b, c] of layers) rock.add(mesh(new THREE.BoxGeometry(Wd, a - b, D), mat(c, { flatShading: true }), { pos: [0, (a + b) / 2 - BOT, 0] }));
  for (let i = 0; i < 90; i++) rock.add(mesh(new THREE.DodecahedronGeometry(0.08 + 0.12 * rnd(i, 1), 0), mat(rnd(i, 2) < 0.5 ? '#4f4843' : '#b8a48a'),
    { pos: [(rnd(i, 3) - 0.5) * (Wd - 0.6), -0.7 - rnd(i, 4) * 16 - BOT, D / 2 + 0.02], cast: false }));
  class Helix extends THREE.Curve {
    constructor(turns, r, h) { super(); this.turns = turns; this.r = r; this.h = h; }
    getPoint(u, out = new THREE.Vector3()) { const a = u * this.turns * TAU; return out.set(Math.cos(a) * this.r, u * this.h, Math.sin(a) * this.r); }
  }
  const SPR_BASE = -15, SPR_TOP = -1.0;
  const springGeo = new THREE.TubeGeometry(new Helix(20, 0.6, SPR_TOP - SPR_BASE), 900, 0.1, 6, false);
  const springMat = mat('#e3e7ec', { metalness: 0.55, roughness: 0.3 });
  [-4.2, 0, 4.2].forEach(x => rock.add(mesh(springGeo, springMat, { pos: [x, SPR_BASE - BOT, D / 2 + 0.65] })));
  // mini town rides on the surface
  const town = new THREE.Group(); S.scene.add(town);
  const tw = ['#f2d7b6', '#e9b9a2', '#cfe0e8', '#f4e7c8', '#f1c6c0'];
  for (let k = 0; k < 5; k++) {
    const x = -5 + k * 2.5, h = 0.8 + 0.5 * rnd(k, 9), z = -1 + rnd(k, 8);
    town.add(mesh(new THREE.BoxGeometry(1.4, h, 1.2), mat(tw[k]), { pos: [x, h / 2, z] }));
    const roof = new THREE.CylinderGeometry(0.75, 0.75, 1.5, 3, 1); roof.rotateZ(PI / 2);
    town.add(mesh(roof, mat('#b5523b', { flatShading: true }), { pos: [x, h + 0.25, z], scale: [1, 0.6, 1] }));
  }
  for (let k = 0; k < 6; k++) town.add(mesh(new THREE.ConeGeometry(0.4, 1.2, 6), mat('#3f9a45', { flatShading: true }), { pos: [-6 + k * 2.4 + 1.2, 0.6, 1.6 + rnd(k, 7) * 0.8] }));
  // up arrows on the cut face
  const arrowMat = mat('#ff8a3d', { emissive: C('#ff6a1a'), emissiveIntensity: 0.5 });
  const arrows = [-2.1, 2.1].map(x => {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.2, 10), arrowMat, { pos: [0, 0, 0] }));
    g.add(mesh(new THREE.ConeGeometry(0.6, 1.0, 12), arrowMat, { pos: [0, 1.6, 0] }));
    g.position.set(x, -7, D / 2 + 1.0); S.scene.add(g); return g;
  });
  // dashed reference line at the original ground height (stays put)
  const dashMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  for (let i = 0; i < 26; i++) S.scene.add(mesh(new THREE.BoxGeometry(0.55, 0.07, 0.07), dashMat, { pos: [-12.5 + i * 1.0, 0, D / 2 + 1.3], cast: false, receive: false }));
  let top = 0;
  return {
    scene: S.scene, sky: S.sky, D, MAX_RISE,
    top: () => top,
    update(t, st) {
      const s = 1 + (st.rise || 0) * MAX_RISE / -BOT - (st.squeeze || 0) * 0.02;
      rock.scale.y = s; top = BOT * (1 - s);
      town.position.y = top;
      const a = clamp(st.arrows || 0);
      arrows.forEach((g, i) => { g.visible = a > 0.01; g.scale.setScalar(Math.max(0.01, a)); g.position.y = top - 7 + 0.35 * Math.sin(t * 5 + i * 1.7); });
    },
  };
}
