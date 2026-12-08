// Reusable sets: globe (space), town square, crust cross-section. Each returns { scene, sky, update(t, st), ...anchors }.
import * as THREE from 'three';
import { clamp, lerp, rnd, TAU, ease } from './core3d.js';
import { C, canvasTex, softTex, makeScene, mat, mesh, makeForest, capybara } from './kit.js';
import { ALL_LAND, CONT } from './geo.js';

const PI = Math.PI;

function poly(g, pts, w, h) {
  g.beginPath(); pts.forEach(([lo, la], i) => { const x = (lo + 180) / 360 * w, y = (90 - la) / 180 * h; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fill();
}
// Lowlands flooded by a ~66 m rise (simplified outlines after National Geographic's 2013 "If All the Ice Melted" maps)
export const FLOOD = [
  [[-97.5, 26], [-97, 29.5], [-94, 30.8], [-90.5, 31.2], [-89.5, 36.5], [-88, 35], [-87.5, 31], [-84.5, 31.2], [-81.5, 33], [-78, 35.5], [-76.5, 38.8], [-74.5, 40.6], [-75.5, 38], [-76, 35.5], [-79, 33.2], [-80.5, 31], [-80, 26.5], [-80.3, 25], [-81.7, 25.2], [-82.8, 27.8], [-84.2, 30], [-86, 30.3], [-89.5, 29.2], [-94, 29.5]],
  [[2.5, 51], [4.5, 51.5], [7, 52.2], [9.5, 53.2], [11, 54.3], [12.6, 55.6], [10.5, 57.6], [8.2, 57], [8.2, 55], [7, 53.6], [4.8, 53.2]],
  [[-1.2, 51.3], [1.5, 51.2], [1.8, 52.7], [0.2, 53.3], [-0.8, 52.4]],
  [[86, 21.6], [89, 21.7], [92.3, 21.4], [92.4, 24.5], [90.6, 25.8], [88.2, 26], [86.5, 24.8]],
  [[114, 34.5], [116, 39.8], [119.5, 40.2], [119, 37], [120.5, 34], [121.8, 31.5], [120.5, 28.5], [118, 29.5], [115.5, 31]],
  [[-74, -4.5], [-70, -2.5], [-65, -2], [-60, -1.8], [-54, -0.5], [-50.5, 0.5], [-48.5, -1.5], [-52, -3], [-58, -4], [-64, -5.5], [-70, -6.5]],
  [[-60.5, -21], [-57.2, -21.5], [-57.5, -27], [-58.3, -33.8], [-60.8, -33], [-61, -27]],
  [[136, -26.5], [139.5, -26], [141, -29], [139.5, -31.2], [137.2, -30.8]],
];

// Major plate boundaries, heavily simplified (after USGS / Bird 2003 plate maps), as [lon, lat] polylines.
export const FAULTS = [
  [[-75, -50], [-74, -40], [-72, -30], [-71, -20], [-77, -10], [-81, -3], [-80, 2], [-79, 7], [-87, 12], [-92, 14], [-98, 16], [-105, 19]], // Andes, Central America
  [[-115, 32], [-117, 34], [-121, 36.5], [-124, 40], [-125, 42], [-127, 47], [-129, 50]], // San Andreas, Cascadia
  [[-136, 58], [-145, 60], [-155, 57], [-165, 54], [-175, 52], [175, 51], [165, 54], [162, 56]], // Alaska, Aleutians
  [[162, 56], [158, 51], [150, 45], [145, 40], [142, 35], [142, 30], [143, 20], [145, 13]], // Kamchatka, Japan, Mariana
  [[138, 34], [131, 31], [125, 24], [122, 18], [126, 10], [126, 5], [128, 0], [128, -5]], // Ryukyu, Philippines
  [[93, 10], [95, 5], [98, 0], [102, -5], [107, -8], [115, -10], [120, -10], [128, -8]], // Sumatra, Java
  [[-173, -15], [-175, -20], [-177, -30], [-178, -38], [175, -42], [168, -46]], // Tonga, New Zealand
  [[-10, 36], [0, 37], [10, 38], [15, 39], [20, 38], [26, 36], [30, 37], [36, 37], [40, 39], [44, 39], [50, 36], [57, 28], [63, 26], [68, 27], [73, 34], [80, 31], [88, 28], [95, 28], [97, 25], [95, 20], [94, 15], [93, 10]], // Mediterranean to Himalaya
  [[-35, -55], [-15, -45], [-13, -30], [-13, -10], [-15, 0], [-30, 5], [-40, 12], [-45, 20], [-40, 30], [-30, 38], [-28, 45], [-30, 55], [-20, 63], [-15, 68], [-5, 73], [5, 78]], // Mid-Atlantic Ridge
  [[-110, -50], [-112, -30], [-110, -10], [-104, 5], [-108, 15]], // East Pacific Rise
  [[57, 13], [60, 5], [66, -5], [70, -20], [60, -30], [40, -45], [25, -53]], // Indian Ocean ridges
];
// points spaced along the fault lines (for quake rings)
export const FAULT_PTS = (() => {
  const out = [];
  FAULTS.forEach(line => { for (let i = 0; i < line.length - 1; i += 2) out.push(line[i]); });
  return out;
})();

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
export function globeSet({ R = 10, iceLayers = false } = {}) {
  const S = makeScene({ top: '#03050d', bottom: '#0b1233', fog: null, hemi: ['#9fb6ff', '#101018', 0.4], sun: { color: '#ffffff', intensity: 3.0, pos: [40, 20, 30], shadow: 0 } });
  const sp = new Float32Array(1800 * 3);
  for (let i = 0; i < 1800; i++) { const u = rnd(i, 1) * 2 - 1, a = rnd(i, 2) * TAU, r = 900, s = Math.sqrt(1 - u * u); sp.set([Math.cos(a) * s * r, u * r, Math.sin(a) * s * r], i * 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  S.scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 2.2, color: '#ffffff', sizeAttenuation: false, fog: false })));
  const X = (lon, w) => (lon + 180) / 360 * w, Y = (lat, h) => (90 - lat) / 180 * h;
  const tex = canvasTex(2048, 1024, (g, w, h) => {
    g.fillStyle = '#2a78c4'; g.fillRect(0, 0, w, h);
    for (const poly of ALL_LAND) { g.beginPath(); poly.forEach(([lo, la], i) => (i ? g.lineTo(X(lo, w), Y(la, h)) : g.moveTo(X(lo, w), Y(la, h)))); g.closePath(); g.fillStyle = '#5cae4c'; g.fill(); }
    if (iceLayers) { // bare rock under the ice sheets
      const rock = '#8d8174';
      g.fillStyle = rock; g.fillRect(0, Y(-66, h), w, h);
      g.fillStyle = '#2a78c4'; // West Antarctica sits below sea level
      poly(g, [[-150, -74], [-120, -72], [-90, -71], [-70, -73], [-60, -77], [-80, -81], [-120, -83], [-160, -80]], w, h);
      g.fillStyle = rock; poly(g, CONT.gl, w, h);
    } else { g.fillStyle = '#f4f8fb'; g.fillRect(0, Y(-68, h), w, h); g.fillRect(0, 0, w, Y(78, h)); }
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
  // ice + flood layers (only with iceLayers): north (Arctic + Greenland), south (Antarctica), mountain glaciers, flooded lowlands
  const layer = (draw, r) => {
    const m = new THREE.MeshStandardMaterial({ map: canvasTex(2048, 1024, (g, w, h) => { g.clearRect(0, 0, w, h); draw(g, w, h); }), transparent: true, opacity: 1, depthWrite: false, roughness: 0.6 });
    const me = new THREE.Mesh(new THREE.SphereGeometry(R * r, 72, 40), m); me.visible = iceLayers; group.add(me); return m;
  };
  const ICE = '#f4f8fb';
  const iceN = layer((g, w, h) => { g.fillStyle = ICE; g.fillRect(0, 0, w, Y(78, h)); poly(g, CONT.gl, w, h); }, 1.0025);
  const iceS = layer((g, w, h) => {
    g.fillStyle = ICE; g.fillRect(0, Y(-67, h), w, h);
    for (let i = 0; i < 40; i++) { g.beginPath(); g.ellipse(rnd(i, 81) * w, Y(-66.5, h), 30 + 40 * rnd(i, 82), 10 + 14 * rnd(i, 83), 0, 0, TAU); g.fill(); }
  }, 1.0025);
  const iceG = layer((g, w, h) => {
    g.fillStyle = ICE;
    for (const [lo, la, rx, ry] of [[86, 29, 70, 16], [78, 35, 40, 12], [10, 46.3, 16, 6], [-147, 61.5, 40, 10], [-135, 58, 20, 8], [-70, -33, 8, 26], [-73, -49, 8, 18], [44, 42.5, 16, 5], [-123, 50, 10, 14]])
      { g.beginPath(); g.ellipse(X(lo, w), Y(la, h), rx, ry, 0, 0, TAU); g.fill(); }
  }, 1.0028);
  const flood = layer((g, w, h) => { // lighter 'new sea' blue with a bright rim so lost land stands out
    g.fillStyle = '#5ab8f2'; g.strokeStyle = 'rgba(235,248,255,0.9)'; g.lineWidth = 3; g.lineJoin = 'round';
    for (const p of FLOOD) { poly(g, p, w, h); g.stroke(); }
  }, 1.002);
  // fault lines (st.faults 0..1), glowing red
  const fm = new THREE.MeshBasicMaterial({ map: canvasTex(2048, 1024, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [lw, col] of [[16, 'rgba(255,80,60,0.35)'], [6, '#ff5a4f']]) {
      g.lineWidth = lw; g.strokeStyle = col;
      for (const line of FAULTS) {
        g.beginPath(); let px = null;
        line.forEach(([lo, la]) => { const x = X(lo, w), y = Y(la, h); if (px != null && Math.abs(x - px) > w / 2) g.moveTo(x, y); else if (px == null) g.moveTo(x, y); else g.lineTo(x, y); px = x; });
        g.stroke();
      }
    }
  }), transparent: true, opacity: 0, depthWrite: false });
  const faultMesh = new THREE.Mesh(new THREE.SphereGeometry(R * 1.003, 72, 40), fm); group.add(faultMesh);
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
    scene: S.scene, sky: S.sky, R, group,
    update(t, st) {
      const sw = st.swell || 0;
      group.scale.setScalar(1 + sw);
      const f = st.face || [100, 10];
      const r0 = faceLonLat(f[0], f[1]);
      group.rotation.set(r0[0], r0[1] + (st.spin ?? 0.03) * t, 0);
      cm.opacity = clamp(st.cracks || 0) * (0.75 + 0.25 * Math.sin(t * 9));
      fm.opacity = clamp(st.faults || 0) * (0.85 + 0.15 * Math.sin(t * 7));
      const qk = st.quakes || 0;
      rings.forEach((m, i) => {
        if (i < 20) {
          const ph = (t * 0.55 + rnd(i, 31)) % 1;
          const [lon, lat] = st.faultQuakes ? FAULT_PTS[(i * 7) % FAULT_PTS.length] : [rnd(i, 32) * 360 - 180, rnd(i, 33) * 120 - 60];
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
      if (iceLayers) {
        const ic = st.ice || {};
        iceN.opacity = clamp(ic.n ?? 1); iceS.opacity = clamp(ic.s ?? 1); iceG.opacity = clamp(ic.g ?? 1);
        flood.opacity = clamp(st.flood || 0);
      }
    },
  };
}

// ================================================================ TOWN SQUARE
// Plaza at the origin (26 x 26), houses around, fountain, café, trampoline, car, trees, hills.
// st: { sky, myth 0..1 (props float up), cracks 0..1, mascot: {mood, float} }
// anchors: KID (trampoline centre), CAFE (table), MASCOT (feet), WALKERS[]
const TOWN_CAPY_Y = 0.12;
export function townSquareSet({ bunting = false } = {}) {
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
  const prop = (obj, base, k = 1) => { obj.position.set(...base); S.scene.add(obj); props.push({ obj, base, k, i: props.length, ry: obj.rotation.y }); return obj; };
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
  // flood water (st.water = surface height, null = none), sky override and underwater fog
  const waterMat = new THREE.MeshStandardMaterial({ color: '#3a8fc8', transparent: true, opacity: 0.84, roughness: 0.15, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
  const water = add(mesh(new THREE.PlaneGeometry(900, 900), waterMat, { rot: [-PI / 2, 0, 0], cast: false, receive: false }));
  water.visible = false;
  const fog0 = S.scene.fog, underFog = new THREE.Fog('#1d5f86', 1, 34);
  const BUOY = [1, 1, 1, 1, 0, 1]; // cafe x2, bench x2, car (sinks), capybara
  // myth float offset for any base point (shared with 2D actors)
  const floatY = (i, myth, t) => myth * (1.2 + 5.5 * rnd(i, 61)) * (1 + 0.04 * Math.sin(t * 1.3 + i));
  // 'slide' myth: everything drifts sideways across the plaza (shared with 2D actors)
  const slideXZ = (i, k) => [k * (5 + 9 * rnd(i, 62)) * (rnd(i, 63) < 0.35 ? -1 : 1), k * (rnd(i, 64) - 0.5) * 6];
  // bunting strung across the plaza between the side houses; st.bunting 0..1 = left end lets go and it drops
  const BUNT = { a: [-15.4, 4.3, -6.5], b: [15.4, 4.3, -6.5], sag: 1.3, n: 48 };
  let buntUpdate = () => {};
  if (bunting) {
    const segMat = mat('#f4f1ea'), segGeo = new THREE.CylinderGeometry(0.035, 0.035, 1, 5);
    const segs = Array.from({ length: BUNT.n }, () => add(mesh(segGeo, segMat, { cast: false })));
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute([-0.32, 0, 0, 0.32, 0, 0, 0, -0.62, 0], 3)); fg.computeVertexNormals();
    const FC = ['#ff5a4f', '#ffd34d', '#3ecf8e', '#4aa3e6', '#ff8a3d', '#e05d7a'];
    const flags = Array.from({ length: 24 }, (_, i) => add(mesh(fg, mat(FC[i % FC.length], { side: THREE.DoubleSide }), { cast: false })));
    const L = BUNT.b[0] - BUNT.a[0], P = [], up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3();
    const pt = (u, k, t) => { // u 0 = left (free) end, 1 = right anchor
      const x0 = lerp(BUNT.a[0], BUNT.b[0], u), y0 = BUNT.a[1] - BUNT.sag * 4 * u * (1 - u);
      const sA = (1 - u) * L * 1.02, wall = BUNT.b[1] - 0.1; // arc length from the right anchor
      const x1 = sA < wall ? BUNT.b[0] - 0.15 : BUNT.b[0] - 0.15 - (sA - wall), y1 = sA < wall ? BUNT.b[1] - sA : 0.12;
      const ki = clamp(k * 1.4 - 0.4 * u) ** 1.6;
      return [lerp(x0, x1, ki), lerp(y0, y1, ki) + Math.sin(ki * PI) * 0.6, BUNT.a[2] + 0.4 * Math.sin(ki * PI) * Math.sin(t * 3 + u * 5)];
    };
    buntUpdate = (t, k) => {
      for (let j = 0; j <= BUNT.n; j++) P[j] = pt(j / BUNT.n, k, t);
      segs.forEach((m, j) => {
        const a = P[j], b = P[j + 1]; d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
        m.scale.set(1, d.length() + 0.02, 1); m.quaternion.setFromUnitVectors(up, d.normalize());
      });
      flags.forEach((f, i) => {
        const u = (i + 0.5) / flags.length, p = pt(u, k, t), ki = clamp(k * 1.4 - 0.4 * u) ** 1.6;
        f.position.set(...p); f.rotation.set(-PI / 2 * clamp(ki * 1.4 - 0.4), 0, 0.12 * Math.sin(t * 2 + i));
      });
    };
  }
  return {
    scene: S.scene, sky: S.sky, KID, CAFE, MASCOT, WALKERS, capy, floatY, slideXZ, S,
    update(t, st) {
      const myth = st.myth || 0, wl = st.water ?? null;
      water.visible = wl != null;
      if (wl != null) water.position.y = wl + 0.06 * Math.sin(t * 1.4);
      S.scene.fog = st.under ? underFog : fog0;   // switch first: setSky copies its bottom colour into the active fog
      if (st.under) S.setSky(C('#0d3550'), C('#1d5f86'));
      else if (st.sky) { S.setSky(C(st.sky[0]), C(st.sky[1])); S.sun.intensity = st.sky[2]; S.hemi.intensity = st.sky[3]; }
      else { S.setSky(S.top0, S.bot0); S.sun.intensity = 2.5; S.hemi.intensity = 1.15; }
      const sl = st.slide || 0;
      buntUpdate(t, st.bunting || 0);
      for (const p of props) {
        let y = p.base[1] + floatY(p.i, myth, t) * p.k;
        const [sx, sz] = slideXZ(p.i, sl);
        if (wl != null && BUOY[p.i]) y = Math.max(y, wl - (p.i === 5 ? 0.62 : p.i < 2 ? 1.9 : 0.5) + 0.08 * Math.sin(t * 1.4 + p.i));
        if (p.i === 5 && st.capyY != null) y = st.capyY;
        p.obj.position.set(p.base[0] + sx, y, p.base[2] + sz);
        p.obj.rotation.y = p.ry + sl * (rnd(p.i, 65) - 0.5) * 1.6;
        p.obj.rotation.x = myth * 0.5 * Math.sin(t * 0.6 + p.i);
        p.obj.rotation.z = myth * 0.4 * Math.sin(t * 0.5 + p.i * 2);
      }
      capy.group.rotation.y = -0.6 + (st.mascotTurn || 0);
      const swim = wl != null && wl > TOWN_CAPY_Y + 0.62;
      capy.update(t, { mood: st.mood || 'calm', float: myth > 0.05 ? 1 : swim ? 0.45 : 0 });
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

// ================================================================ ICE CLIFF
// A polar ice sheet ending in a cliff (front face at x = -6), sea to the right with icebergs.
// st: { melt 0..1, level (sea surface y), bulge (extra water height next to the ice, pulled by its gravity),
//       calve 0..1 (one front block topples into the sea), sky [top, bottom, sun, hemi] }
// waterAt(x, st) gives the sea height at x, for 2D markers.
export function iceSheetSet() {
  const S = makeScene({ top: '#7fb6e0', bottom: '#e6f3fb', fog: [80, 320], hemi: ['#ffffff', '#7d8fa3', 1.2], sun: { color: '#fff6e6', intensity: 2.4, pos: [30, 40, 40], shadow: 50 } });
  const X0 = -6, XF = -2;
  const waterAt = (x, st) => (st.level || 0) + (st.bulge || 0) * Math.exp(-Math.max(0, x - XF) / (st.L || 16));
  // sea: subdivided plane so it can bulge toward the ice
  const wg = new THREE.PlaneGeometry(260, 200, 130, 1); wg.rotateX(-PI / 2); wg.translate(120, 0, -40);
  const wpos = wg.attributes.position, wx = Float32Array.from({ length: wpos.count }, (_, i) => wpos.getX(i));
  const sea = mesh(wg, new THREE.MeshStandardMaterial({ color: '#2f78b8', roughness: 0.25, metalness: 0.1, flatShading: true }), { cast: false });
  S.scene.add(sea);
  S.scene.add(mesh(new THREE.PlaneGeometry(900, 900), mat('#24557f'), { rot: [-PI / 2, 0, 0], pos: [0, -14, 0], cast: false }));
  // ice: back plateau + jagged front columns. Vertex colours (white snow top, blue toward the sea) and jittered
  // corners keep it from reading as tower blocks.
  const ice = new THREE.Group(); ice.position.y = -10; S.scene.add(ice);
  const iceMat = mat('#ffffff', { flatShading: true, roughness: 0.45, vertexColors: true, emissive: '#16324a' });
  const TOPC = C('#ffffff'), MIDC = C('#cbe7f7'), LOWC = C('#6fb3dd');
  const iceBlock = (w, h, d, seed, jit = 0.5, seg = [2, 4, 2]) => {
    const g = new THREE.BoxGeometry(w, h, d, seg[0], seg[1], seg[2]), p = g.attributes.position, col = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const hsh = Math.round(x * 7.1 + y * 13.3 + z * 17.7 + seed * 31);  // same jitter for coincident vertices
      const u = (y + h / 2) / h;
      p.setX(i, x + (rnd(hsh, 11) - 0.5) * jit * 2);
      p.setZ(i, z + (rnd(hsh, 12) - 0.5) * jit * 2);
      if (u > 0.99) p.setY(i, y - rnd(hsh, 13) * 1.6);
      const c = u > 0.93 ? TOPC.clone() : LOWC.clone().lerp(MIDC, clamp((u - 0.4) / 0.5));
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  };
  ice.add(mesh(iceBlock(120, 22, 160, 1, 1.4, [6, 4, 40]), iceMat, { pos: [X0 - 66, 11, -30] }));
  const cols = [];
  for (let i = 0; i < 26; i++) {
    const z = -70 + i * 3.4, hgt = 20.5 + 2 * rnd(i, 91), dx = 2 + 3 * rnd(i, 92);
    const c = mesh(iceBlock(dx * 2, hgt, 4.4, i + 2), iceMat, { pos: [X0 - 6 + dx, hgt / 2, z], rot: [0, (rnd(i, 93) - 0.5) * 0.2, 0] });
    c.userData.base = c.position.clone(); ice.add(c); cols.push(c);
  }
  // the block that calves
  const calf = new THREE.Group(); calf.position.set(X0 + 1, 0, 2); ice.add(calf);
  calf.add(mesh(iceBlock(5, 21, 6, 40), iceMat, { pos: [-2.5, 10.5, 0] }));
  const iceA = mat('#f3f8fc', { flatShading: true, roughness: 0.5 });
  // icebergs
  const bergs = Array.from({ length: 14 }, (_, i) => {
    const b = mesh(new THREE.DodecahedronGeometry(1, 0), iceA, { cast: true });
    b.scale.set(1.5 + 3 * rnd(i, 95), 0.9 + 1.2 * rnd(i, 96), 1.5 + 2.5 * rnd(i, 97));
    b.userData = { x: 4 + 70 * rnd(i, 98), z: -60 + 70 * rnd(i, 99), ph: rnd(i, 100) * TAU };
    S.scene.add(b); return b;
  });
  return {
    scene: S.scene, sky: S.sky, X0, waterAt,
    update(t, st) {
      for (let i = 0; i < wpos.count; i++) wpos.setY(i, waterAt(wx[i], st) + 0.12 * Math.sin(wx[i] * 0.35 + t * 1.6));
      wpos.needsUpdate = true; wg.computeVertexNormals();
      const m = clamp(st.melt || 0);
      ice.scale.y = 1 - 0.97 * m; ice.position.x = -(st.retreat ?? 14) * m * m; ice.visible = m < 0.995;
      const col = clamp(st.collapse || 0);   // the front columns topple into the sea, nearest first
      cols.forEach((c, i) => {
        const k = ease.in(clamp((col - (25 - i) / 25 * 0.7) / 0.3)), b = c.userData.base;
        c.rotation.z = -1.3 * k; c.position.set(b.x + 5 * k, b.y - 13 * k, b.z); c.visible = k < 0.999;
      });
      const k = ease.in(clamp(st.calve || 0));
      calf.rotation.z = -k * 1.5; calf.position.y = -k * 9; calf.position.x = X0 + 1 + k * 5;
      bergs.forEach((b, i) => {
        const u = b.userData, x = u.x + t * 0.3;
        b.position.set(x, waterAt(x, st) + 0.15 * Math.sin(t * 1.2 + u.ph), u.z);
        b.rotation.y = u.ph + t * 0.05; b.visible = m < 0.9;
        b.scale.multiplyScalar(1); 
      });
      if (st.sky) { S.setSky(C(st.sky[0]), C(st.sky[1])); S.sun.intensity = st.sky[2]; S.hemi.intensity = st.sky[3]; }
      else { S.setSky(S.top0, S.bot0); S.sun.intensity = 2.4; S.hemi.intensity = 1.2; }
    },
  };
}

// ================================================================ ROAD WITH A BEND
// Country road along +x that bends left (toward -z) at x = 0 (radius 25). 1 unit = 1 m. A yellow car drives along z = 0.
// st: { carX, brake 0..1, steer (front-wheel angle, rad), wheelAng (spin, rad; default rolls with carX), trail 0..1, x0 (trail start) }
export function roadSet() {
  const S = makeScene({ top: '#4aa3e6', bottom: '#d6f0ff', fog: [110, 360], sun: { color: '#fff1d6', intensity: 2.5, pos: [30, 50, 40], shadow: 70 } });
  const add = m => (S.scene.add(m), m);
  add(mesh(new THREE.PlaneGeometry(900, 900), mat('#78b24e'), { rot: [-PI / 2, 0, 0], cast: false }));
  const RB = 25, HW = 3.5, asphalt = mat('#4a4d52', { roughness: 0.95 }), white = mat('#f2f2ee'), yellow = mat('#ffd34d');
  // straight in, bend, straight out
  add(mesh(new THREE.BoxGeometry(160, 0.06, HW * 2), asphalt, { pos: [-80, 0.03, 0], cast: false }));
  add(mesh(new THREE.RingGeometry(RB - HW, RB + HW, 48, 1, -PI / 2, PI / 2), asphalt, { rot: [-PI / 2, 0, 0], pos: [0, 0.061, -RB], cast: false }));
  add(mesh(new THREE.BoxGeometry(HW * 2, 0.06, 160), asphalt, { pos: [RB, 0.03, -RB - 80], cast: false }));
  for (const e of [-1, 1]) {
    add(mesh(new THREE.BoxGeometry(160, 0.02, 0.16), white, { pos: [-80, 0.07, e * (HW - 0.3)], cast: false }));
    add(mesh(new THREE.BoxGeometry(0.16, 0.02, 160), white, { pos: [RB + e * (HW - 0.3), 0.07, -RB - 80], cast: false }));
    add(mesh(new THREE.RingGeometry(RB + e * (HW - 0.3) - 0.08, RB + e * (HW - 0.3) + 0.08, 48, 1, -PI / 2, PI / 2), white, { rot: [-PI / 2, 0, 0], pos: [0, 0.075, -RB], cast: false }));
  }
  for (let x = -158; x < 0; x += 4) add(mesh(new THREE.BoxGeometry(2, 0.02, 0.18), yellow, { pos: [x, 0.075, 0], cast: false }));
  for (let z = -RB - 2; z > -RB - 160; z -= 4) add(mesh(new THREE.BoxGeometry(0.18, 0.02, 2), yellow, { pos: [RB, 0.075, z], cast: false }));
  for (let k = 0; k < 10; k++) { const a = -PI / 2 + (k + 0.5) / 10 * PI / 2; add(mesh(new THREE.BoxGeometry(2, 0.02, 0.18), yellow, { pos: [Math.cos(a) * RB, 0.08, -RB - Math.sin(a) * RB], rot: [0, a + PI / 2, 0], cast: false })); }
  // bend warning sign (faces the oncoming car, angled to camera)
  const signTex = canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.save(); g.translate(w / 2, h / 2); g.rotate(PI / 4);
    g.fillStyle = '#1c1c1e'; g.fillRect(-88, -88, 176, 176); g.fillStyle = '#ffd34d'; g.fillRect(-78, -78, 156, 156); g.restore();
    g.strokeStyle = '#1c1c1e'; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.moveTo(150, 190); g.lineTo(150, 130); g.quadraticCurveTo(150, 92, 112, 92); g.stroke();
    g.fillStyle = '#1c1c1e'; g.beginPath(); g.moveTo(84, 92); g.lineTo(118, 64); g.lineTo(118, 120); g.closePath(); g.fill();
  });
  const sign = new THREE.Group(); sign.position.set(-9, 0, 5.2); sign.rotation.y = -0.9;
  sign.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.6, 6), mat('#9a9ea3'), { pos: [0, 1.3, 0] }));
  sign.add(mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshStandardMaterial({ map: signTex, transparent: true, side: THREE.DoubleSide, roughness: 0.6 }), { pos: [0, 2.7, 0.05], cast: false }));
  add(sign);
  // scenery: trees off the road and off the car's straight path, a few houses, hay bales ahead
  const onRoad = (x, z) => (x < 6 && Math.abs(z) < 7) || (x > -6 && z < 6 && Math.abs(Math.hypot(x, z + RB) - RB) < 8) || (Math.abs(x - RB) < 8 && z < -18) || (x > -2 && x < 60 && Math.abs(z) < 6);
  const trees = makeForest({ n: 120, area: [-140, 120, -170, 60], keep: (x, z) => !onRoad(x, z) && !(x < 50 && z > -2 && z < 34), seed: 11, h: [4, 7] });
  S.scene.add(trees.group);
  const walls = ['#f2d7b6', '#e9b9a2', '#cfe0e8', '#f4e7c8'];
  [[-30, -14, 0.2], [-48, -16, -0.1], [-14, -40, 0.4], [48, -48, 1.3]].forEach(([x, z, r], i) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = r;
    g.add(mesh(new THREE.BoxGeometry(6, 4.5, 5), mat(walls[i]), { pos: [0, 2.25, 0] }));
    const roof = new THREE.CylinderGeometry(3.1, 3.1, 6.2, 3, 1); roof.rotateZ(PI / 2);
    g.add(mesh(roof, mat('#b5523b', { flatShading: true }), { pos: [0, 5.8, 0], scale: [1, 0.75, 1] }));
    g.add(mesh(new THREE.BoxGeometry(1.1, 1.9, 0.08), mat('#6b4a33'), { pos: [0, 0.95, 2.53] }));
    add(g);
  });
  for (let k = 0; k < 5; k++) add(mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.3, 14), mat('#e2c26a'), { pos: [44 + 2.2 * k, 0.9, -3 + (k % 2) * 3.5], rot: [PI / 2, 0, 0.3 * k] }));
  // mascot watching from inside the bend
  const capy = capybara({ scale: 0.75, seed: 4 });
  capy.group.position.set(8, 0, -9); capy.group.rotation.y = 2.7; add(capy.group);
  // the car (faces +x): body, cabin, glass, steerable front wheels, brake lights
  const car = new THREE.Group(); add(car);
  const body = mat('#e8c341');
  car.add(mesh(new THREE.BoxGeometry(3.8, 0.9, 1.8), body, { pos: [0, 0.75, 0] }));
  car.add(mesh(new THREE.BoxGeometry(2.1, 0.8, 1.6), body, { pos: [-0.25, 1.6, 0] }));
  car.add(mesh(new THREE.BoxGeometry(2.0, 0.6, 1.65), mat('#9cc6e0', { roughness: 0.2 }), { pos: [-0.25, 1.62, 0] }));
  const lampF = mat('#fff7d6', { emissive: C('#fff1b0'), emissiveIntensity: 0.6 }), lampR = mat('#5a1410', { emissive: C('#ff2a1a'), emissiveIntensity: 0 });
  for (const z of [-0.6, 0.6]) { car.add(mesh(new THREE.BoxGeometry(0.06, 0.22, 0.38), lampF, { pos: [1.91, 0.85, z] })); car.add(mesh(new THREE.BoxGeometry(0.06, 0.22, 0.38), lampR, { pos: [-1.91, 0.85, z] })); }
  const wheels = [[1.2, 0.9, 1], [1.2, -0.9, 1], [-1.2, 0.9, 0], [-1.2, -0.9, 0]].map(([x, z, front]) => {
    const steer = new THREE.Group(); steer.position.set(x, 0.4, z); car.add(steer);
    const spin = new THREE.Group(); steer.add(spin);
    spin.add(mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.32, 14), mat('#222'), { rot: [PI / 2, 0, 0] }));
    spin.add(mesh(new THREE.BoxGeometry(0.5, 0.12, 0.34), mat('#c9ccd1'), {}));
    return { steer, spin, front };
  });
  const trailMat = new THREE.MeshBasicMaterial({ color: '#ffd34d', transparent: true, opacity: 0.85 });
  const trail = add(mesh(new THREE.BoxGeometry(1, 0.03, 0.3), trailMat, { cast: false, receive: false }));
  return {
    scene: S.scene, sky: S.sky, car, capy, RB,
    update(t, st) {
      const x = st.carX ?? -40;
      car.position.set(x, 0, st.carZ ?? 0);
      car.rotation.y = st.carYaw || 0;
      const ang = st.wheelAng ?? -x / 0.4;
      wheels.forEach(w => { w.spin.rotation.z = ang; w.steer.rotation.y = w.front ? (st.steer || 0) : 0; });
      lampR.emissiveIntensity = 2.2 * clamp(st.brake || 0);
      const x0 = st.x0 ?? x, tr = clamp(st.trail || 0), len = Math.max(0.01, (x - 1.9 - x0));
      trail.visible = tr > 0.01 && len > 0.2; trailMat.opacity = 0.85 * tr;
      trail.scale.set(len, 1, 1); trail.position.set(x0 + len / 2, 0.1, 0);
      capy.update(t, { mood: st.mood || 'calm', float: 0 });
    },
  };
}

// ================================================================ FAULT BLOCK
// Two blocks of layered crust meeting at a strike-slip fault (plane z = 0). A road and a fence cross it.
// Stress bends the road (locked fault); a slip snaps both blocks sideways and leaves the road offset.
// st: { stress 0..1, slip 0..1, glow 0..1 (fault line), arrows 0..1, dust 0..1 (since the slip) }
export function faultSet() {
  const S = makeScene({ top: '#9fd3f2', bottom: '#eef8fd', fog: null, hemi: ['#ffffff', '#8a7a6a', 1.25], sun: { color: '#fff4e0', intensity: 2.2, pos: [14, 24, 18], shadow: 22 } });
  const Wx = 18, Dz = 8, Hy = 8, OFF = 3.2, LC = 2.6;
  const layers = [[0, -0.4, '#6aa847'], [-0.4, -2.0, '#c99a62'], [-2.0, -4.2, '#9a8f86'], [-4.2, -6.2, '#6f6862'], [-6.2, -Hy, '#5a544f']];
  const tw = ['#f2d7b6', '#e9b9a2', '#cfe0e8', '#f4e7c8', '#f1c6c0', '#e6d3a8'];
  const blocks = [-1, 1].map(side => { // side -1 = back block (z < 0), +1 = front block
    const g = new THREE.Group(); S.scene.add(g);
    const zc = side * Dz / 2;
    for (const [a, b, c] of layers) g.add(mesh(new THREE.BoxGeometry(Wx, a - b, Dz), mat(c, { flatShading: true }), { pos: [0, (a + b) / 2, zc] }));
    for (let i = 0; i < 40; i++) g.add(mesh(new THREE.DodecahedronGeometry(0.08 + 0.12 * rnd(i + side * 50, 1), 0), mat(rnd(i, 2) < 0.5 ? '#4f4843' : '#b8a48a'),
      { pos: [(rnd(i + side * 50, 3) - 0.5) * (Wx - 0.6), -0.6 - rnd(i + side * 50, 4) * 7, side > 0 ? Dz + 0.02 : -Dz - 0.02], cast: false }));
    // houses + trees ride on the block
    const spots = side < 0 ? [[-6.5, -4.5], [-4, -6.2], [6, -3.5], [7.6, -5.9]] : [[-7, 4.5], [-4.6, 2.8], [6, 5.4], [7.6, 3.0]];
    spots.forEach(([x, z], k) => {
      const h = 0.9 + 0.5 * rnd(k + side * 9, 9);
      g.add(mesh(new THREE.BoxGeometry(1.5, h, 1.3), mat(tw[(k + (side > 0 ? 2 : 0)) % tw.length]), { pos: [x, h / 2, z] }));
      const roof = new THREE.CylinderGeometry(0.8, 0.8, 1.6, 3, 1); roof.rotateZ(PI / 2);
      g.add(mesh(roof, mat('#b5523b', { flatShading: true }), { pos: [x, h + 0.27, z], scale: [1, 0.6, 1] }));
    });
    for (let k = 0; k < 7; k++) {
      const x = -8.2 + k * 2.7 + 0.6 * rnd(k + side * 7, 7), z = side * (1.4 + rnd(k + side * 7, 8) * 5.5);
      if (Math.abs(x) < 4.6) continue;
      g.add(mesh(new THREE.ConeGeometry(0.45, 1.4, 6), mat('#3f9a45', { flatShading: true }), { pos: [x, 0.7, z] }));
    }
    return { g, side };
  });
  // road + fence: short segments that bend with the stress, then offset with the slip
  const NSEG = 40, segL = (2 * Dz) / NSEG;
  const roadMat = mat('#4a4d52', { roughness: 0.95 }), dashMat = mat('#ffd34d'), fenceMat = mat('#f4f1ea');
  const road = [], dash = [], fence = [];
  for (let i = 0; i < NSEG; i++) {
    road.push(S.scene.add(mesh(new THREE.BoxGeometry(2.6, 0.06, segL + 0.02), roadMat, { cast: false })).children.at(-1));
    if (i % 2 === 0) dash.push(S.scene.add(mesh(new THREE.BoxGeometry(0.14, 0.02, segL * 0.9), dashMat, { cast: false })).children.at(-1));
    fence.push(S.scene.add(mesh(new THREE.BoxGeometry(0.08, 0.5, 0.08), fenceMat, {})).children.at(-1));
  }
  const rail = Array.from({ length: NSEG - 1 }, () => S.scene.add(mesh(new THREE.BoxGeometry(0.05, 0.05, 1), fenceMat, { cast: false })).children.at(-1));
  // fault line on top and down both side faces
  const glowMat = new THREE.MeshBasicMaterial({ color: '#ff3b30', transparent: true, opacity: 0 });
  const fl = [mesh(new THREE.BoxGeometry(Wx + 6, 0.05, 0.14), glowMat, { pos: [0, 0.035, 0], cast: false }),
    mesh(new THREE.BoxGeometry(0.06, Hy, 0.14), glowMat, { pos: [Wx / 2 + 0.03, -Hy / 2, 0], cast: false }),
    mesh(new THREE.BoxGeometry(0.06, Hy, 0.14), glowMat, { pos: [-Wx / 2 - 0.03, -Hy / 2, 0], cast: false })];
  fl.forEach(m => S.scene.add(m));
  // stress arrows: back block pushed +x, front block pushed -x
  const arrowMat = mat('#ff8a3d', { emissive: C('#ff6a1a'), emissiveIntensity: 0.5 });
  const arrows = [[-1, -3], [1, 3]].map(([side, z]) => {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.28, 0.28, 3.2, 10), arrowMat, { rot: [0, 0, PI / 2] }));
    g.add(mesh(new THREE.ConeGeometry(0.75, 1.3, 12), arrowMat, { pos: [-side * 2.2, 0, 0], rot: [0, 0, side * PI / 2] }));
    g.position.set(-side * 2.6, 1.8, z); S.scene.add(g); return { g, side };
  });
  // dust puffs along the fault after the slip
  const dust = Array.from({ length: 26 }, (_, i) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#d9c7a8', transparent: true, opacity: 0, depthWrite: false }));
    S.scene.add(sp); return { sp, x: (rnd(i, 91) - 0.5) * Wx, v: 0.6 + rnd(i, 92) };
  });
  const shift = (side, k, q, z) => -side * OFF / 2 * ((1 - q) * k * (1 - Math.exp(-Math.abs(z) / LC)) + q); // side -1 back (+x), +1 front (-x)
  return {
    scene: S.scene, sky: S.sky, Wx, Dz, Hy, OFF,
    roadX: z => shift(z < 0 ? -1 : 1, 0, 0, z),
    update(t, st) {
      const k = clamp(st.stress || 0), q = clamp(st.slip || 0);
      blocks.forEach(b => { b.g.position.x = -b.side * OFF / 2 * q; });
      const fx = [];
      for (let i = 0; i < NSEG; i++) {
        const z = -Dz + (i + 0.5) * segL, side = z < 0 ? -1 : 1, x = shift(side, k, q, z);
        const side2 = z < 0 ? -1 : 1, dxdz = (shift(side2, k, q, z + 0.05) - shift(side2, k, q, z - 0.05)) / 0.1, ang = Math.atan(dxdz);
        road[i].position.set(x, 0.035, z); road[i].rotation.y = ang; road[i].scale.z = Math.sqrt(1 + dxdz * dxdz);
        if (i % 2 === 0) { dash[i / 2].position.set(x, 0.075, z); dash[i / 2].rotation.y = ang; }
        fence[i].position.set(x + 3.2, 0.25, z); fx.push([x + 3.2, z]);
      }
      rail.forEach((m, i) => {
        const [x0, z0] = fx[i], [x1, z1] = fx[i + 1], L = Math.hypot(x1 - x0, z1 - z0);
        m.position.set((x0 + x1) / 2, 0.42, (z0 + z1) / 2); m.scale.z = L; m.rotation.y = Math.atan2(x1 - x0, z1 - z0);
      });
      glowMat.opacity = clamp(st.glow || 0) * (0.75 + 0.25 * Math.sin(t * 8));
      const a = clamp(st.arrows || 0);
      arrows.forEach(({ g, side }) => { g.visible = a > 0.01; g.scale.setScalar(Math.max(0.01, a) * (0.5 + 0.2 * k)); g.position.x = -side * 2.6 - side * OFF / 2 * q - side * 0.2 * Math.sin(t * 5); });
      const dk = st.dust || 0;
      dust.forEach((d, i) => {
        const p = clamp(dk * d.v); d.sp.visible = p > 0 && p < 1;
        d.sp.position.set(d.x, 0.3 + p * 2.5, (rnd(i, 93) - 0.5) * 1.2); d.sp.scale.setScalar(0.6 + p * 2);
        d.sp.material.opacity = 0.45 * (1 - p) * clamp(p * 6);
      });
    },
  };
}
