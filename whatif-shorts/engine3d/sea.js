// Seawater sets (ep 12). No people: a capybara castaway, the open ocean, cells in close-up and a lab bench.
//   oceanSet()   open ocean (1 unit = 1 m) with a life raft, capybara, cup, solar still, gulls, rain, two WWII-style lifeboats
//                and a day/night cycle
//   cellsSet()   macro: red cells in plasma; salt ions flood in, water streams out, cells shrink and crinkle
//   labSet()     bench (1 unit = 1 m): 1 L seawater -> kidney -> up to 2 L of urine, plus a glass and salt piles
import * as THREE from 'three';
import { TAU, clamp, lerp, rnd, ease } from './core3d.js';
import { C, mat, mesh, canvasTex, softTex, makeScene, spritePool, makeRain, makeClouds, capybara } from './kit.js';
import { starField } from './storm.js';

const PI = Math.PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Box = (x, y, z) => new THREE.BoxGeometry(x, y, z);

// ================================================================ OCEAN
// st: { waves 0..2, phase (time of day 0..1: 0.25 sunrise, 0.5 noon, 0.75 sunset), raft 0..1, capy: {mood, lookUp},
//       cup 0..1, still 0..1, gulls 0..1, rain 0..1, boats 0..1 (two lifeboats instead of the raft), haze 0..1 }
export function oceanSet() {
  const S = makeScene({ top: '#2f7fd0', bottom: '#cfe9f7', fog: [90, 620], hemi: ['#ffffff', '#2a5a7a', 0.9],
    sun: { color: '#fff1d6', intensity: 2.4, pos: [60, 80, -40], shadow: 8 } });
  const add = m => (S.scene.add(m), m);
  const stars = starField(S.scene, 1500, 1200);
  // water: a grid that is dense at the raft and coarse at the horizon
  const N = 150, geo = new THREE.PlaneGeometry(2, 2, N, N); geo.rotateX(-PI / 2);
  const P = geo.attributes.position, base = new Float32Array(P.count * 2);
  for (let i = 0; i < P.count; i++) {
    const u = P.getX(i), v = P.getZ(i), f = x => Math.sign(x) * Math.abs(x) ** 2.3 * 700;
    base[i * 2] = f(u); base[i * 2 + 1] = f(v);
  }
  const waterM = new THREE.MeshStandardMaterial({ color: '#1c6890', roughness: 0.22, metalness: 0.1, flatShading: true });
  const water = add(new THREE.Mesh(geo, waterM)); water.receiveShadow = true; water.frustumCulled = false;
  const W = [[0.21, 0.0, 0.9, 0.32], [0.13, 1.9, 1.3, 0.22], [0.37, 0.7, 1.7, 0.1], [0.55, 2.6, 2.3, 0.06]];   // [k, dir, speed, amp]
  let amp = 1;
  const h = (x, z, t) => { let y = 0; for (const [k, d, s, a] of W) y += a * Math.sin(k * (x * Math.cos(d) + z * Math.sin(d)) + t * s); return y * amp; };
  // sun disc
  const sunS = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: C('#fff4d8').multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
  sunS.scale.setScalar(120);
  // life raft: orange tube, floor, canopy with an opening facing +z
  const raft = new THREE.Group(); add(raft);
  const orange = mat('#ff6a1a', { roughness: 0.6, flatShading: true });
  raft.add(mesh(new THREE.TorusGeometry(1.05, 0.24, 10, 28), orange, { rot: [PI / 2, 0, 0], pos: [0, 0.12, 0] }));
  raft.add(mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.08, 28), mat('#3a3f46'), { pos: [0, 0.02, 0] }));
  raft.add(mesh(new THREE.SphereGeometry(0.95, 18, 8, PI * 0.9, PI * 1.2, 0, PI / 2), mat('#ff7f2a', { roughness: 0.7, side: THREE.DoubleSide, flatShading: true }), { pos: [0, 0.2, 0], scale: [1, 1.05, 1] }));
  raft.add(mesh(new THREE.TorusGeometry(0.95, 0.04, 6, 24, PI), mat('#e9e3d6'), { rot: [0, 0, 0], pos: [0, 0.2, 0] }));
  const capy = capybara({ scale: 0.3, seed: 12 }); capy.group.position.set(0.0, 0.1, 0.5); capy.group.rotation.y = 0.5; raft.add(capy.group);
  const cup = mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.11, 14, 1, true), mat('#b9c0c6', { metalness: 0.8, roughness: 0.3, side: THREE.DoubleSide }), { pos: [0.5, 0.11, 0.55] }); raft.add(cup);
  const cupW = mesh(new THREE.CircleGeometry(0.055, 14), mat('#2b8bb8', { roughness: 0.1 }), { rot: [-PI / 2, 0, 0], pos: [0.5, 0.14, 0.55] }); raft.add(cupW);
  // solar still: a clear cone on a float tied beside the raft
  const still = new THREE.Group(); still.position.set(1.7, 0, 0.6); add(still);
  still.add(mesh(new THREE.TorusGeometry(0.32, 0.07, 8, 20), mat('#f2f2ee', { roughness: 0.5 }), { rot: [PI / 2, 0, 0], pos: [0, 0.05, 0] }));
  const coneM = new THREE.MeshStandardMaterial({ color: '#e8f6ff', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false });
  still.add(mesh(new THREE.ConeGeometry(0.33, 0.55, 20, 1, true), coneM, { pos: [0, 0.35, 0], cast: false }));
  still.add(mesh(new THREE.CircleGeometry(0.3, 20), mat('#15171a'), { rot: [-PI / 2, 0, 0], pos: [0, 0.09, 0] }));
  const dropsM = new THREE.PointsMaterial({ size: 0.035, color: '#dff4ff', transparent: true, opacity: 0.9, depthWrite: false });
  const dg = new THREE.BufferGeometry(), dp = new Float32Array(60 * 3);
  for (let i = 0; i < 60; i++) { const a = rnd(i, 1) * TAU, y = 0.12 + 0.4 * rnd(i, 2), r = 0.31 * (1 - (y - 0.08) / 0.55); dp.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3); }
  dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); still.add(new THREE.Points(dg, dropsM));
  // two WWII-style wooden lifeboats
  const boats = new THREE.Group(); add(boats);
  const hullM = mat('#8a5a34', { roughness: 0.8, flatShading: true }), inM = mat('#5e3d22', { roughness: 0.9 }), whiteM = mat('#e9e4d8', { roughness: 0.7, flatShading: true });
  const boatPos = [[-1.8, 0, 1.42], [2.0, -3.5, 1.75]];   // bow-on so both fit a vertical frame
  const boatList = boatPos.map(([x, z, ry]) => {
    const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = ry;
    b.add(mesh(new THREE.SphereGeometry(1, 20, 10, 0, TAU, PI / 2, PI / 2), hullM, { scale: [3.1, 1.0, 1.05], pos: [0, 0.8, 0] }));
    b.add(mesh(new THREE.SphereGeometry(1, 20, 10, 0, TAU, PI / 2, PI / 2), whiteM, { scale: [3.12, 0.18, 1.07], pos: [0, 0.8, 0] }));
    b.add(mesh(new THREE.CircleGeometry(1, 20), inM, { rot: [-PI / 2, 0, 0], scale: [3.0, 0.98, 1], pos: [0, 0.72, 0] }));
    for (const sx of [-1.4, 0, 1.4]) b.add(mesh(Box(0.25, 0.08, 1.9), whiteM, { pos: [sx, 0.7, 0] }));
    boats.add(b); return b;
  });
  // gulls
  const gullM = mat('#f4f4f0', { roughness: 0.7, side: THREE.DoubleSide, flatShading: true });
  const gulls = [0, 1, 2].map(i => {
    const g = new THREE.Group(); const body = mesh(new THREE.ConeGeometry(0.12, 0.6, 6), gullM, { rot: [0, 0, -PI / 2], cast: false });
    const wl = mesh(new THREE.PlaneGeometry(0.9, 0.22), gullM, { pos: [0, 0, 0.45], cast: false }), wr = mesh(new THREE.PlaneGeometry(0.9, 0.22), gullM, { pos: [0, 0, -0.45], cast: false });
    wl.rotation.x = -PI / 2; wr.rotation.x = -PI / 2;
    const L = new THREE.Group(), Rg = new THREE.Group(); L.add(wl); Rg.add(wr); g.add(body, L, Rg); add(g);
    return { g, L, Rg, r: 7 + 3 * i, y: 9 + 2.5 * i, w: 0.35 - 0.06 * i, ph: i * 2.1 };
  });
  // rain + clouds
  const rain = makeRain(1400); add(rain.mesh);
  const clouds = makeClouds([{ x: -40, y: 38, z: -120, s: 9 }, { x: 10, y: 42, z: -150, s: 11 }, { x: 60, y: 36, z: -110, s: 8 }, { x: -10, y: 30, z: -40, s: 7 }, { x: 25, y: 33, z: -60, s: 8 }]); add(clouds.mesh);
  // sky colours across the day
  const SKY = { day: [C('#2f7fd0'), C('#cfe9f7')], dusk: [C('#2b3f7a'), C('#ff9a5a')], night: [C('#02040c'), C('#0b1430')] };
  const tTop = new THREE.Color(), tBot = new THREE.Color(), wDay = C('#1c6890'), wNight = C('#081a2a'), wDusk = C('#3b4a6a');
  return {
    scene: S.scene, sky: S.sky, h,
    fx: { ao: { radius: 0.5 }, bloom: { strength: 0.5, threshold: 1.05, radius: 0.5 } },
    update(t, st = {}) {
      amp = st.waves ?? 1;
      for (let i = 0; i < P.count; i++) { const x = base[i * 2], z = base[i * 2 + 1]; P.setXYZ(i, x, h(x, z, t), z); }
      P.needsUpdate = true;
      // time of day
      const ph = st.phase ?? 0.45, el = Math.sin(TAU * (ph - 0.25)), az = (ph - 0.5) * PI;
      const dayK = clamp(el * 3 + 0.2), duskK = clamp(1 - Math.abs(el) * 4) * (el > -0.25 ? 1 : 0);
      tTop.copy(SKY.night[0]).lerp(SKY.day[0], dayK).lerp(SKY.dusk[0], duskK * 0.7);
      tBot.copy(SKY.night[1]).lerp(SKY.day[1], dayK).lerp(SKY.dusk[1], duskK * 0.8);
      const ck = clamp(st.rain ?? 0); tTop.lerp(C('#5a6470'), ck * 0.7); tBot.lerp(C('#9aa4ad'), ck * 0.7);
      S.setSky(tTop, tBot);
      const sd = V(Math.sin(az) * Math.cos(Math.asin(clamp(el, -1, 1))), el, -Math.cos(az) * Math.cos(Math.asin(clamp(el, -1, 1)))).normalize();
      S.sun.position.copy(sd).multiplyScalar(120); S.sun.intensity = 2.4 * clamp(el * 4 + 0.1) * (1 - 0.6 * ck);
      S.sun.color.set(duskK > 0.4 ? '#ffb070' : '#fff1d6');
      S.hemi.intensity = lerp(0.25, 0.9, dayK) * (1 - 0.3 * ck);
      sunS.position.copy(sd).multiplyScalar(1000); sunS.visible = el > -0.08 && ck < 0.6; sunS.material.color.set(duskK > 0.4 ? '#ffb070' : '#fff4d8').multiplyScalar(3);
      stars.visible = dayK < 0.3; stars.material.opacity = 1 - dayK;
      waterM.color.copy(wNight).lerp(wDay, dayK).lerp(wDusk, duskK * 0.5);
      // raft bobbing on the waves
      const rk = st.raft ?? 1; raft.visible = rk > 0.01 && !(st.boats > 0.5);
      const bob = (o, x, z, s = 1) => {
        const y = h(x, z, t), dx = (h(x + 0.8, z, t) - h(x - 0.8, z, t)) / 1.6, dz = (h(x, z + 0.8, t) - h(x, z - 0.8, t)) / 1.6;
        o.position.y = y * s; o.rotation.z = Math.atan(dx) * 0.6 * s; o.rotation.x = -Math.atan(dz) * 0.6 * s;
      };
      bob(raft, 0, 0);
      const cp = st.capy || {}; capy.update(t, { mood: cp.mood || 'calm', blink: true, lookUp: cp.lookUp ?? 0 });
      cup.visible = cupW.visible = (st.cup ?? 0) > 0.01;
      still.visible = (st.still ?? 0) > 0.01; bob(still, 1.7, 0.6); dropsM.opacity = 0.9 * clamp(st.still ?? 0);
      boats.visible = (st.boats ?? 0) > 0.5; boatList.forEach((b, i) => { const [x, z] = boatPos[i]; const y = h(x, z, t); b.position.y = y; b.rotation.z = 0.05 * Math.sin(t * 0.9 + i); });
      const gk = st.gulls ?? 0;
      gulls.forEach(G => {
        G.g.visible = gk > 0.01; if (!G.g.visible) return;
        const a = t * G.w + G.ph; G.g.position.set(Math.cos(a) * G.r, G.y + 0.4 * Math.sin(t * 1.3 + G.ph), -Math.sin(a) * G.r - 2);
        G.g.rotation.y = a + PI; const f = 0.5 * Math.sin(t * 6 + G.ph); G.L.rotation.x = f; G.Rg.rotation.x = -f;
      });
      rain.update(t, { amount: ck, center: [0, 8, 0], size: [30, 20, 30], speed: 18 });
      clouds.update(t, { opacity: ck > 0.01 ? 0.95 : 0.85, color: ck > 0.01 ? '#7d858e' : '#ffffff', drift: 0.6 });
      S.scene.fog.far = lerp(620, 160, ck) * lerp(1, 0.6, clamp(st.haze ?? 0));
    },
  };
}

// ================================================================ CELLS (macro, abstract units)
// st: { salt 0..1 (ions around the cells), shrink 0..1, flow 0..1 (water leaving the cells), tint 0..1 (danger red) }
export function cellsSet() {
  const S = makeScene({ top: '#3a0d14', bottom: '#14050a', fog: [14, 70], hemi: ['#ffd6d6', '#200608', 0.9], sun: { color: '#ffe8e0', intensity: 2.0, pos: [10, 20, 18], shadow: 0 } });
  const add = m => (S.scene.add(m), m);
  // biconcave red cell from a lathe profile
  const prof = [];
  for (let i = 0; i <= 24; i++) { const a = i / 24 * PI, r = Math.sin(a) * 1.0 + 0.001, x = r, y = Math.cos(a) * (0.18 + 0.32 * r * r); prof.push(new THREE.Vector2(Math.max(0.001, x), y)); }
  const cellGeo = new THREE.LatheGeometry(prof, 40);
  const cellBase = cellGeo.attributes.position.array.slice();
  const cellM = new THREE.MeshStandardMaterial({ color: '#d9363a', roughness: 0.42, metalness: 0.0, emissive: C('#5a0a0e'), emissiveIntensity: 0.6 });
  const SPOTS = [[0, 0, 0, 1.6], [-3.6, 2.4, -3, 1.3], [3.8, 1.8, -2.5, 1.35], [-3.2, -2.6, -1.5, 1.25], [3.4, -2.8, -4, 1.3], [0.6, 4.6, -7, 1.2], [-1, -5.2, -6, 1.15]];
  const cells = SPOTS.map(([x, y, z, s], i) => {
    const g = cellGeo.clone(); const m = new THREE.Mesh(g, cellM); m.position.set(x, y, z); m.scale.setScalar(s); m.rotation.set(0.9 + rnd(i, 1), rnd(i, 2) * TAU, 0.4 * rnd(i, 3)); add(m);
    return { m, g, s, x, y, z, i };
  });
  // salt ions: sodium (violet) and chloride (green)
  const NI = 420, ionGeo = new THREE.SphereGeometry(0.11, 10, 8);
  const na = new THREE.InstancedMesh(ionGeo, new THREE.MeshStandardMaterial({ color: '#b48cff', emissive: C('#7a4dff'), emissiveIntensity: 0.9, roughness: 0.3 }), NI);
  const cl = new THREE.InstancedMesh(ionGeo, new THREE.MeshStandardMaterial({ color: '#7dffa0', emissive: C('#2fd06a'), emissiveIntensity: 0.8, roughness: 0.3 }), NI);
  add(na); add(cl); na.frustumCulled = cl.frustumCulled = false;
  const _m = new THREE.Matrix4(), _p = V(0, 0, 0), _q = new THREE.Quaternion(), _s = V(1, 1, 1);
  // water: small light-blue dots; with flow they stream outward from each cell
  const NW = 1400, wpos = new Float32Array(NW * 3), wgeo = new THREE.BufferGeometry(); wgeo.setAttribute('position', new THREE.BufferAttribute(wpos, 3));
  const wat = add(new THREE.Points(wgeo, new THREE.PointsMaterial({ size: 0.16, map: softTex, color: C('#9fd8ff').multiplyScalar(1.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  wat.frustumCulled = false;
  const nrm = V(0, 0, 0);
  return {
    scene: S.scene, sky: S.sky,
    fx: { ao: { radius: 0.6 }, bloom: { strength: 0.45, threshold: 1.05, radius: 0.5 }, dof: { at: [0, 0, 0], aperture: 0.004, maxblur: 0.006 } },
    update(t, st = {}) {
      const sk = clamp(st.shrink ?? 0), salt = clamp(st.salt ?? 0), flow = clamp(st.flow ?? 0);
      cellM.emissive.set('#5a0a0e').lerp(C('#8a1010'), clamp(st.tint ?? 0));
      cells.forEach(c => {
        const a = c.g.attributes.position.array;
        for (let v = 0; v < a.length; v += 3) {
          const x = cellBase[v], y = cellBase[v + 1], z = cellBase[v + 2], r = Math.hypot(x, z);
          // crinkle: bumps around the rim, growing with shrink
          const ang = Math.atan2(z, x), bump = sk * 0.09 * Math.max(0, Math.sin(ang * 9 + c.i)) * r;
          const k = 1 - 0.28 * sk;
          a[v] = x * k + (r > 0.01 ? x / r : 0) * bump; a[v + 1] = y * lerp(1, 1.25, sk); a[v + 2] = z * k + (r > 0.01 ? z / r : 0) * bump;
        }
        c.g.attributes.position.needsUpdate = true; c.g.computeVertexNormals();
        c.m.position.set(c.x + 0.25 * Math.sin(t * 0.3 + c.i), c.y + 0.25 * Math.cos(t * 0.27 + c.i * 2), c.z);
        c.m.rotation.y += 0.002;
      });
      const nIon = Math.round(NI * salt); na.count = cl.count = nIon;
      for (let i = 0; i < nIon; i++) {
        for (const [M, o] of [[na, 0], [cl, 50]]) {
          const x = (rnd(i + o, 1) - 0.5) * 16 + 0.5 * Math.sin(t * 0.8 + i), y = (rnd(i + o, 2) - 0.5) * 13 + 0.5 * Math.cos(t * 0.7 + i * 1.3), z = -rnd(i + o, 3) * 9 + 2;
          _m.compose(_p.set(x, y, z), _q, _s.setScalar(1)); M.setMatrixAt(i, _m);
        }
      }
      na.instanceMatrix.needsUpdate = cl.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < NW; i++) {
        const c = cells[i % cells.length], ph = ((t * 0.35 + rnd(i, 7)) % 1);
        if (flow > 0.01 && rnd(i, 9) < flow) {
          nrm.set(rnd(i, 4) - 0.5, rnd(i, 5) - 0.5, rnd(i, 6) - 0.5).normalize();
          const d = c.s * (0.9 + ph * 2.6);
          wpos[i * 3] = c.m.position.x + nrm.x * d; wpos[i * 3 + 1] = c.m.position.y + nrm.y * d * 0.7; wpos[i * 3 + 2] = c.m.position.z + nrm.z * d;
        } else {
          wpos[i * 3] = (rnd(i, 1) - 0.5) * 16 + 0.4 * Math.sin(t + i); wpos[i * 3 + 1] = (rnd(i, 2) - 0.5) * 13 + 0.4 * Math.cos(t * 0.9 + i); wpos[i * 3 + 2] = -rnd(i, 3) * 9 + 2;
        }
      }
      wgeo.attributes.position.needsUpdate = true;
    },
  };
}

// ================================================================ LAB BENCH (1 unit = 1 m; bench top at y 0.9)
// st: { sea (litres in the left beaker), urine (litres in the right beaker), flow 0..1 (drops through the tubes),
//       glass 0..1 (seawater in the tumbler), salt 0..1 (piles grow), spoon 0..1 }
export function labSet() {
  const S = makeScene({ top: '#d9e4ec', bottom: '#eef2f5', fog: null, hemi: ['#ffffff', '#8a96a0', 0.9], sun: { color: '#fff6ea', intensity: 1.8, pos: [2, 5, 4], shadow: 2 } });
  const add = m => (S.scene.add(m), m);
  const Y0 = 0.9;
  // room: wall with tiles, bench
  const tiles = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#e8eef2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c8d2d8'; c.lineWidth = 3; for (let x = 0; x <= w; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y <= h; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } }, [8, 4]);
  add(mesh(new THREE.PlaneGeometry(8, 4), new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.6 }), { pos: [0, 2, -0.6], cast: false }));
  add(mesh(Box(4, 0.06, 1.0), mat('#2f353d', { roughness: 0.35 }), { pos: [0, Y0 - 0.03, -0.1] }));   // dark top so glass and salt read
  add(mesh(Box(4, Y0 - 0.06, 0.95), mat('#5d7a8c', { roughness: 0.6 }), { pos: [0, (Y0 - 0.06) / 2, -0.1] }));
  add(mesh(new THREE.PlaneGeometry(12, 12), mat('#9aa3aa'), { rot: [-PI / 2, 0, 0], pos: [0, 0, 0], cast: false }));
  const key = add(new THREE.PointLight('#ffffff', 1.2, 4, 2)); key.position.set(-0.4, Y0 + 0.8, 0.6);
  // beakers: r 0.06, h 0.22; 1 L of liquid stands 0.098 m tall
  const R = 0.06, HB = 0.22, PER_L = 1 / (PI * 0.057 * 0.057 * 1000);
  const glassM = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1 });
  function beaker(x, color) {
    const g = new THREE.Group(); g.position.set(x, Y0, 0); add(g);
    const shell = mesh(new THREE.CylinderGeometry(R, R, HB, 32, 1, true), glassM, { pos: [0, HB / 2, 0], cast: false }); shell.userData.noAO = true; g.add(shell);
    g.add(mesh(new THREE.CircleGeometry(R, 32), glassM, { rot: [-PI / 2, 0, 0], pos: [0, 0.002, 0], cast: false }));
    const liqM = new THREE.MeshStandardMaterial({ color, roughness: 0.15, transparent: true, opacity: 0.85, emissive: C(color), emissiveIntensity: 0.15 });
    const liq = mesh(new THREE.CylinderGeometry(R * 0.95, R * 0.95, 1, 32), liqM, { cast: false }); g.add(liq);
    for (let l = 0.5; l <= 2.0; l += 0.5) g.add(mesh(Box(0.022, 0.0025, 0.002), mat('#ffffff', { emissive: C('#ffffff'), emissiveIntensity: 0.3 }), { pos: [0, l * PER_L, R + 0.001], cast: false }));
    return { g, liq, set(L) { const hh = Math.max(0.0005, L * PER_L); liq.scale.y = hh; liq.position.y = hh / 2 + 0.002; liq.visible = L > 0.005; } };
  }
  const A = beaker(-0.26, '#2b8bb8'), B = beaker(0.26, '#f0c548');
  // kidney: a fat torus arc on a little stand
  const kg = new THREE.SphereGeometry(1, 40, 28), ka = kg.attributes.position;
  for (let i = 0; i < ka.count; i++) {
    const x = ka.getX(i), y = ka.getY(i), z = ka.getZ(i);
    let X = 0.06 * x + 0.035 * y * y; if (x > 0) X -= 0.03 * Math.max(0, 1 - (y / 0.45) ** 2) * x;   // bend + the dent (hilum) on the right
    ka.setXYZ(i, X, 0.1 * y, 0.042 * z);
  }
  kg.computeVertexNormals();
  const kid = add(mesh(kg, mat('#a8323a', { roughness: 0.4 }), { pos: [-0.01, Y0 + 0.17, 0] }));
  add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.1, 8), mat('#9aa3aa', { metalness: 0.7, roughness: 0.3 }), { pos: [0, Y0 + 0.05, 0] }));
  add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.01, 20), mat('#9aa3aa', { metalness: 0.7, roughness: 0.3 }), { pos: [0, Y0 + 0.005, 0] }));
  // tubes: beaker A -> kidney -> beaker B
  const tubeM = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.1, transparent: true, opacity: 0.35, depthWrite: false });
  const c1 = new THREE.CatmullRomCurve3([V(-0.26, Y0 + 0.2, 0), V(-0.26, Y0 + 0.27, 0), V(-0.12, Y0 + 0.3, 0), V(-0.05, Y0 + 0.2, 0)]);
  const c2 = new THREE.CatmullRomCurve3([V(0.04, Y0 + 0.14, 0), V(0.12, Y0 + 0.28, 0), V(0.26, Y0 + 0.27, 0), V(0.26, Y0 + 0.2, 0)]);
  for (const c of [c1, c2]) add(mesh(new THREE.TubeGeometry(c, 40, 0.006, 8), tubeM, { cast: false }));
  const drops = spritePool(24, softTex, THREE.NormalBlending, '#ffffff'); add(drops.group);
  // the salt vignette: a tumbler of seawater, a big pile (one glass, ~7 g) and a small pile on a spoon (5 g, WHO day limit)
  const GX = -0.86;
  const tumbler = mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.1, 24, 1, true), glassM, { pos: [GX, Y0 + 0.05, 0], cast: false }); add(tumbler);
  const tw = add(mesh(new THREE.CylinderGeometry(0.035, 0.031, 1, 24), new THREE.MeshStandardMaterial({ color: '#2b8bb8', roughness: 0.15, transparent: true, opacity: 0.85 }), { cast: false }));
  const saltM = mat('#ffffff', { roughness: 0.9, flatShading: true, emissive: C('#ffffff'), emissiveIntensity: 0.08 });
  const pile7 = add(mesh(new THREE.ConeGeometry(0.03, 0.022, 12), saltM, { pos: [GX + 0.09, Y0 + 0.011, 0.02] }));
  const spoon = new THREE.Group(); spoon.position.set(GX + 0.18, Y0 + 0.008, 0.03); spoon.rotation.y = -0.5; add(spoon);
  spoon.add(mesh(new THREE.SphereGeometry(0.022, 16, 8, 0, TAU, PI / 2, PI / 2), mat('#c9ced3', { metalness: 0.9, roughness: 0.25, side: THREE.DoubleSide }), { scale: [1, 0.45, 1.3], pos: [0, 0.009, 0] }));
  spoon.add(mesh(Box(0.008, 0.003, 0.12), mat('#c9ced3', { metalness: 0.9, roughness: 0.25 }), { pos: [0, 0.01, 0.085], rot: [0.12, 0, 0] }));
  const pile5 = mesh(new THREE.ConeGeometry(0.024, 0.017, 12), saltM, { pos: [0, 0.011, 0] }); spoon.add(pile5);
  return {
    scene: S.scene, sky: S.sky, Y0, GX, PER_L,
    fx: { ao: { radius: 0.12 }, bloom: { strength: 0.35, threshold: 1.1, radius: 0.4 }, dof: { at: [0, Y0 + 0.12, 0], aperture: 0.003, maxblur: 0.005 } },
    update(t, st = {}) {
      A.set(st.sea ?? 1); B.set(st.urine ?? 0);
      const fl = clamp(st.flow ?? 0);
      drops.list.forEach((s, i) => {
        s.visible = fl > 0.01; if (!s.visible) return;
        const c = i % 2 ? c2 : c1, u = ((t * 0.6 + i / 12) % 1);
        s.position.copy(c.getPointAt(u)); s.scale.setScalar(0.012); s.material.color.set(i % 2 ? '#f0c548' : '#2b8bb8'); s.material.opacity = fl;
      });
      kid.scale.set(1 + 0.03 * fl * Math.sin(t * 8), 1, 1);
      const gk = clamp(st.glass ?? 1), hh = Math.max(0.001, 0.09 * gk); tw.scale.y = hh; tw.position.set(GX, Y0 + hh / 2 + 0.002, 0); tw.visible = gk > 0.01;
      const sk = clamp(st.salt ?? 0); pile7.scale.setScalar(Math.max(0.001, ease.out(sk))); pile7.visible = sk > 0.01;
      const pk = clamp(st.spoon ?? sk); pile5.scale.setScalar(Math.max(0.001, ease.out(pk))); spoon.visible = (st.spoon ?? sk) > 0.001 || sk > 0.001;
    },
  };
}
