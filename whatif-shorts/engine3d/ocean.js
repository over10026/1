// Deep-ocean sets: a descent column around a small sub (with the capybara inside), and a trench cutaway for size comparisons.
import * as THREE from 'three';
import { clamp, lerp, rnd, TAU, ease, camera } from './core3d.js';
import { C, softTex, makeScene, mat, mesh, capybara } from './kit.js';

const PI = Math.PI;
const M2U = 0.06; // metres of depth -> scene units for things that pass the sub (depth gates, walls)

// water colour by depth: [depth m, top, bottom, ambient]
const WATER = [[0, '#5cc2ee', '#1475b4', 1.25], [120, '#2b8fcf', '#0b4d86', 0.9], [300, '#0d4f86', '#05284a', 0.45], [700, '#082a4c', '#03142a', 0.34], [1000, '#05192f', '#020a17', 0.28], [11000, '#041226', '#01060f', 0.26]];
function waterAt(d) {
  let i = 0; while (i < WATER.length - 2 && d > WATER[i + 1][0]) i++;
  const [d0, t0, b0, a0] = WATER[i], [d1, t1, b1, a1] = WATER[i + 1], k = clamp((d - d0) / (d1 - d0));
  return [C(t0).lerp(C(t1), k), C(b0).lerp(C(b1), k), lerp(a0, a1, k)];
}

function glow(color, size, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  s.scale.setScalar(size); return s;
}

// ---------------------------------------------------------------- the sub
function makeSub() {
  const g = new THREE.Group();
  const Y = mat('#ffc22e', { flatShading: true, roughness: 0.5 }), G = mat('#3b4250', { flatShading: true, roughness: 0.6 }), K = mat('#20242c', { roughness: 0.5 });
  g.add(mesh(new THREE.CylinderGeometry(0.95, 0.95, 2.1, 16, 1, true), Y, { pos: [-0.55, 0, 0], rot: [0, 0, PI / 2] }));                     // hull, open at the front
  g.add(mesh(new THREE.SphereGeometry(0.95, 16, 10, 0, PI), Y, { pos: [-1.6, 0, 0], rot: [0, -PI / 2, 0] }));                                     // rear cap
  g.add(mesh(new THREE.CircleGeometry(0.94, 16), G, { pos: [0.3, 0, 0], rot: [0, PI / 2, 0] }));                                                   // cabin back wall
  g.add(mesh(new THREE.BoxGeometry(1.1, 0.6, 0.5), Y, { pos: [-0.6, 1.05, 0] }));                          // sail
  g.add(mesh(new THREE.TorusGeometry(0.9, 0.09, 8, 28), G, { pos: [0.5, 0, 0], rot: [0, PI / 2, 0] }));     // dome rim
  const dome = mesh(new THREE.SphereGeometry(0.9, 20, 14, 0, PI), new THREE.MeshPhysicalMaterial({ color: '#cfefff', transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0, depthWrite: false }),
    { pos: [0.5, 0, 0], rot: [0, PI / 2, 0], cast: false });
  g.add(dome);
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(2.6, 0.08, 0.12), G, { pos: [0, -1.12, s * 0.62] }));                    // skids
    g.add(mesh(new THREE.BoxGeometry(0.08, 0.3, 0.08), G, { pos: [0.7, -0.98, s * 0.62] }));
    g.add(mesh(new THREE.BoxGeometry(0.08, 0.3, 0.08), G, { pos: [-0.7, -0.98, s * 0.62] }));
    g.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.7, 10), G, { pos: [-1.75, -0.2, s * 0.95], rot: [0, 0, PI / 2] })); // thrusters
  }
  const prop = new THREE.Group(); prop.position.set(-2.2, 0, 0); g.add(prop);
  for (let i = 0; i < 3; i++) prop.add(mesh(new THREE.BoxGeometry(0.05, 0.75, 0.14), K, { rot: [i * TAU / 3, 0, 0.3] }));
  const capy = capybara({ scale: 0.36, seed: 4 }); capy.group.position.set(0.25, -0.52, 0); g.add(capy.group);
  // headlights: emissive lamps, spotlights and soft visible beams
  const lampM = new THREE.MeshStandardMaterial({ color: '#fff7d6', emissive: '#fff2c0', emissiveIntensity: 0 });
  const lights = [], beams = [];
  const beamTex = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 128; const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.75, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0.9)');
    x.fillStyle = gr; x.fillRect(0, 0, 4, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 10), lampM, { pos: [1.2, -0.85, s * 0.5], rot: [0, 0, PI / 2], cast: false }));
    const L = new THREE.SpotLight('#fff2d0', 0, 45, 0.5, 0.45, 1.0); L.position.set(1.5, -0.72, s * 0.45);
    L.target.position.set(10, -2.3, s * 1.2); g.add(L, L.target); lights.push(L);
    const bm = new THREE.Mesh(new THREE.ConeGeometry(2.6, 11, 24, 1, true), new THREE.MeshBasicMaterial({ map: beamTex, color: '#fff3d0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    bm.position.set(1.5 + 5.4, -0.72 - 0.95, s * 0.45); bm.rotation.z = PI / 2 + 0.17; g.add(bm); beams.push(bm);
  }
  const cabin = new THREE.PointLight('#ffd9a0', 3, 3.2, 1.5); cabin.position.set(0.9, 0.25, 0); g.add(cabin);
  const cabinGlow = glow('#ffd9a0', 2.2, 0.3); cabinGlow.position.set(1.25, -0.05, 0); g.add(cabinGlow);
  const blink = glow('#ff4a3a', 0.6, 0); blink.position.set(-0.2, 1.42, 0); g.add(blink);
  return {
    group: g, capy,
    update(t, on, mood) {
      prop.rotation.x = t * 9;
      lampM.emissiveIntensity = on * 3;
      lights.forEach(L => (L.intensity = on * 420));
      beams.forEach(b => (b.material.opacity = on * 0.2));
      cabin.intensity = 2.5 + on * 2; cabinGlow.material.opacity = 0.25 + on * 0.25;
      blink.material.opacity = (Math.sin(t * 5) > 0.6 ? 1 : 0.1) * Math.max(0.3, on);
      capy.update(t, { mood });
    },
  };
}

// ---------------------------------------------------------------- creatures
function jellyfish(color, seed) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.6, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.6, 16, 10, 0, TAU, 0, PI / 2), m); g.add(bell);
  const tents = [];
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU, pts = [];
    for (let k = 0; k <= 8; k++) pts.push(new THREE.Vector3(Math.cos(a) * 0.4, -k * 0.28, Math.sin(a) * 0.4));
    const tm = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.025, 4), m); g.add(tm); tents.push(tm);
  }
  const gl = glow(color, 3.2, 0.55); g.add(gl);
  return { group: g, update(t) { const p = Math.sin(t * 2.2 + seed); bell.scale.set(1 + 0.12 * p, 1 - 0.15 * p, 1 + 0.12 * p); tents.forEach((x, i) => (x.rotation.z = 0.12 * Math.sin(t * 1.8 + i + seed))); } };
}
function anglerfish() {
  const g = new THREE.Group();
  const B = mat('#2a2230', { flatShading: true, roughness: 0.7 }), T = mat('#f4f1e6', { roughness: 0.4 });
  g.add(mesh(new THREE.IcosahedronGeometry(1, 1), B, { scale: [1.25, 0.95, 0.85] }));
  const jaw = mesh(new THREE.ConeGeometry(0.8, 1.0, 7, 1, true), B, { pos: [1.0, -0.35, 0], rot: [0, 0, -PI / 2 - 0.25] }); g.add(jaw);
  for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.2; g.add(mesh(new THREE.ConeGeometry(0.05, 0.28, 4), T, { pos: [1.35, -0.15 + Math.cos(a) * 0.05, Math.sin(a) * 0.55], rot: [0, 0, PI] })); }
  g.add(mesh(new THREE.ConeGeometry(0.55, 1.1, 5), B, { pos: [-1.5, 0, 0], rot: [0, 0, PI / 2], scale: [1, 1, 0.3] }));                // tail
  const eye = mesh(new THREE.SphereGeometry(0.12, 8, 6), T, { pos: [0.75, 0.35, 0.55] }); g.add(eye);
  const stalk = []; for (let k = 0; k <= 6; k++) stalk.push(new THREE.Vector3(0.4 + k * 0.22, 0.9 + Math.sin(k / 6 * PI) * 0.7, 0));
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stalk), 12, 0.03, 4), B));
  const lure = new THREE.Group(); lure.position.copy(stalk[6]); g.add(lure);
  lure.add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshStandardMaterial({ color: '#c6fff4', emissive: '#7fffe8', emissiveIntensity: 3 })));
  const lg = glow('#7fffe8', 2.6, 0.9); lure.add(lg);
  const pl = new THREE.PointLight('#7fffe8', 6, 6, 1.5); lure.add(pl);
  return { group: g, update(t) { jaw.rotation.z = -PI / 2 - 0.25 - 0.12 * Math.max(0, Math.sin(t * 1.3)); lure.position.y = stalk[6].y + 0.06 * Math.sin(t * 2.5); lg.material.opacity = 0.7 + 0.3 * Math.sin(t * 3.1); } };
}
function snailfish() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: '#f3c7c9', emissive: '#4a2a2c', transparent: true, opacity: 0.82, roughness: 0.3, flatShading: true });
  g.add(mesh(new THREE.SphereGeometry(0.42, 12, 10), m, { scale: [1.15, 0.9, 0.8] }));
  const tail = new THREE.Group(); tail.position.x = -0.35; g.add(tail);
  tail.add(mesh(new THREE.ConeGeometry(0.34, 1.6, 8), m, { pos: [-0.8, 0, 0], rot: [0, 0, PI / 2], scale: [1, 1, 0.55] }));
  for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.06, 8, 6), mat('#111'), { pos: [0.3, 0.12, s * 0.27] }));
  return { group: g, update(t) { tail.rotation.y = 0.35 * Math.sin(t * 5); g.rotation.y = 0.08 * Math.sin(t * 5 + 1); } };
}
function amphipod(seed) {
  const g = new THREE.Group(), m = mat('#e9dcc8', { flatShading: true, roughness: 0.5 });
  for (let i = 0; i < 5; i++) g.add(mesh(new THREE.SphereGeometry(0.16 - i * 0.012, 6, 5), m, { pos: [0.2 - i * 0.2, 0.12 + 0.03 * Math.sin(i), 0], scale: [1, 0.8, 0.7], cast: false }));
  const legs = [];
  for (let i = 0; i < 6; i++) { const l = mesh(new THREE.BoxGeometry(0.02, 0.18, 0.02), m, { pos: [0.15 - i * 0.12, 0.03, (i % 2 ? 1 : -1) * 0.1], cast: false }); g.add(l); legs.push(l); }
  return { group: g, update(t) { legs.forEach((l, i) => (l.rotation.x = 0.5 * Math.sin(t * 14 + i * 1.7 + seed))); } };
}

// ---------------------------------------------------------------- descent column
// st: { depth (m), lights (0..1), mood, jelly, angler, snail (0..1 presence), wall (0..1), floor (scene y of the
//       sea floor or null), bag (0..1), puff (0..1 sediment cloud), gates: [{ d, label }], sink (sub bob amount) }
export function oceanSet() {
  const S = makeScene({ top: '#5cc2ee', bottom: '#1475b4', fog: [2, 70], hemi: ['#bfe6ff', '#0b2a44', 1.2], sun: { color: '#e8f6ff', intensity: 1.6, pos: [8, 40, 10], shadow: 0 } });
  const sub = makeSub(); S.scene.add(sub.group);
  // marine snow: wraps around the sub, drifts up as we sink
  const N = 1400, P = new Float32Array(N * 3), base = [];
  for (let i = 0; i < N; i++) base.push([(rnd(i, 1) - 0.5) * 40, (rnd(i, 2) - 0.5) * 40, (rnd(i, 3) - 0.5) * 40]);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(P, 3));
  const snowM = new THREE.PointsMaterial({ color: '#d8ecff', size: 0.09, map: softTex, transparent: true, opacity: 0.8, depthWrite: false });
  const snow = new THREE.Points(pg, snowM); snow.frustumCulled = false; S.scene.add(snow);
  // sun shafts near the surface
  const rays = new THREE.Group(); S.scene.add(rays);
  const rayTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  for (let i = 0; i < 9; i++) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(1.2 + 2 * rnd(i, 21), 40), new THREE.MeshBasicMaterial({ map: rayTex, color: '#dff4ff', transparent: true, opacity: 0.15, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    r.position.set((rnd(i, 22) - 0.5) * 30, 8, -6 - rnd(i, 23) * 16); r.rotation.set(0, rnd(i, 24) * PI, 0.25); rays.add(r);
  }
  const surface = mesh(new THREE.PlaneGeometry(400, 400, 40, 40), new THREE.MeshBasicMaterial({ color: '#bfe9ff', transparent: true, opacity: 0.6, side: THREE.DoubleSide, fog: false }), { rot: [PI / 2, 0, 0], cast: false, receive: false });
  S.scene.add(surface);
  // creatures (positions are offsets from the sub, they drift on slow orbits)
  const jellies = [['#ff7ad9', [5, 2, -3]], ['#7fd8ff', [-4, 3.5, -6]], ['#b48cff', [7, -2.5, -8]], ['#7fffc8', [-6, -3, -4]]].map(([c, p], i) => { const j = jellyfish(c, i); j.home = p; S.scene.add(j.group); return j; });
  const angler = anglerfish(); S.scene.add(angler.group);
  const snail = snailfish(); snail.group.scale.setScalar(0.55); S.scene.add(snail.group);
  // trench wall: stacked jittered rock blocks, scrolls up with depth
  const wall = new THREE.Group(); S.scene.add(wall);
  const rockM = mat('#56606e', { flatShading: true, roughness: 0.95 });
  for (let i = 0; i < 90; i++) {
    const r = mesh(new THREE.DodecahedronGeometry(1, 0), rockM, { pos: [(rnd(i, 31) - 0.5) * 40, (i / 90) * 60 - 30, -10 - rnd(i, 32) * 3], scale: [2 + 3 * rnd(i, 33), 1.5 + 2 * rnd(i, 34), 1.5 + rnd(i, 35)], cast: false });
    wall.add(r);
  }
  // sea floor, rocks, amphipods, the bag
  const fl = new THREE.Group(); S.scene.add(fl);
  const fg = new THREE.PlaneGeometry(90, 90, 60, 60); fg.rotateX(-PI / 2);
  const fp = fg.attributes.position;
  for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), z = fp.getZ(i); fp.setY(i, 0.35 * Math.sin(x * 0.4 + z * 0.2) + 0.25 * Math.sin(z * 0.7) + 0.6 * (rnd(i, 41) - 0.5) * 0.4); }
  fg.computeVertexNormals();
  fl.add(mesh(fg, mat('#7a705e', { flatShading: true, roughness: 1 }), { cast: false }));
  for (let i = 0; i < 26; i++) fl.add(mesh(new THREE.DodecahedronGeometry(0.4 + 0.9 * rnd(i, 42), 0), mat('#5a5448', { flatShading: true }), { pos: [(rnd(i, 43) - 0.5) * 40, 0.1, (rnd(i, 44) - 0.5) * 30], scale: [1, 0.6, 1] }));
  const pods = Array.from({ length: 7 }, (_, i) => { const a = amphipod(i); a.home = [3 + rnd(i, 45) * 6, (rnd(i, 46) - 0.5) * 5]; a.group.scale.setScalar(0.9 + 0.5 * rnd(i, 47)); fl.add(a.group); return a; });
  const bagG = new THREE.IcosahedronGeometry(1, 2), bp = bagG.attributes.position;
  for (let i = 0; i < bp.count; i++) { const k = 1 + 0.28 * (rnd(Math.round(bp.getX(i) * 50 + bp.getY(i) * 70 + bp.getZ(i) * 90), 48) - 0.5); bp.setXYZ(i, bp.getX(i) * k, bp.getY(i) * k, bp.getZ(i) * k); }
  bagG.computeVertexNormals();
  const bag = new THREE.Group(); bag.position.set(5.2, 0.35, 0.6); fl.add(bag);
  const bagM = new THREE.MeshStandardMaterial({ color: '#f4f6f8', transparent: true, opacity: 0.8, roughness: 0.35, flatShading: true, side: THREE.DoubleSide });
  bag.add(mesh(bagG, bagM, { scale: [1.0, 0.42, 0.75] }));
  for (const s of [-1, 1]) bag.add(mesh(new THREE.TorusGeometry(0.28, 0.05, 6, 12, PI), bagM, { pos: [0.55, 0.32, s * 0.25], rot: [0, s * 0.3, -0.5] }));
  // sediment puff
  const puff = new THREE.Group(); fl.add(puff);
  for (let i = 0; i < 24; i++) { const s = glow('#b9ab90', 1, 0); s.material.blending = THREE.NormalBlending; s.userData = { a: rnd(i, 51) * TAU, v: 0.6 + rnd(i, 52) }; puff.add(s); }
  // depth gates: flat rings that pass the sub at milestone depths
  const gates = [0, 1, 2].map(() => { const r = new THREE.Mesh(new THREE.TorusGeometry(7, 0.035, 6, 64), new THREE.MeshBasicMaterial({ color: '#ffd34d', transparent: true, opacity: 0.9, fog: false })); r.rotation.x = PI / 2; S.scene.add(r); return r; });

  const subPos = new THREE.Vector3();
  return {
    scene: S.scene, sky: S.sky, sub, M2U,
    gateY: (d, st) => (st.depth - d) * M2U, // scene y of a milestone depth (positive = still below the sub... above when passed)
    update(t, st) {
      const d = st.depth || 0;
      const [top, bot, amb] = waterAt(d);
      S.setSky(top, bot); S.scene.fog.far = lerp(70, 26, clamp(d / 1000)); S.scene.fog.near = 1;
      S.hemi.intensity = amb; S.sun.intensity = lerp(0.45, 1.6, clamp(1 - d / 300)); S.sun.color.set(d > 300 ? '#7fb2e6' : '#e8f6ff');
      const bob = (st.sink ?? 1) * 0.08 * Math.sin(t * 1.3);
      sub.group.position.set(0, bob, 0); sub.group.rotation.set(0.04 * Math.sin(t * 0.9), st.subYaw || 0, 0.03 * Math.sin(t * 1.1) + (st.pitch || 0));
      sub.update(t, st.lights ?? 0, st.mood || 'calm');
      subPos.copy(sub.group.position);
      // snow scrolls up as depth grows
      const off = d * M2U * 1.0;
      const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
      for (let i = 0; i < N; i++) { const b = base[i]; let x = b[0] + Math.sin(t * 0.3 + i) * 0.2, y = ((b[1] + off + 20) % 40 + 40) % 40 - 20, z = b[2];
        if ((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2 < 9) y += 1000; // never right in front of the lens
        P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; }
      pg.attributes.position.needsUpdate = true;
      snowM.opacity = 0.35 + 0.45 * clamp(d / 400) ;
      // rays + surface
      const rk = clamp(1 - d / 160); rays.visible = surface.visible = rk > 0.01;
      rays.children.forEach((r, i) => (r.material.opacity = rk * (0.1 + 0.08 * Math.sin(t * 0.7 + i))));
      surface.position.y = 6 + d * M2U * 4; surface.material.opacity = 0.6 * rk;
      // creatures
      jellies.forEach((j, i) => { const k = st.jelly || 0; j.group.visible = k > 0.01; const a = t * 0.15 + i * 1.7;
        j.group.position.set(j.home[0] + Math.cos(a) * 1.2, j.home[1] + 0.4 * Math.sin(t * 0.8 + i) + (1 - k) * 12, j.home[2] + Math.sin(a) * 1.2); j.group.scale.setScalar(0.9 + 0.3 * rnd(i, 61)); j.update(t); });
      { const k = st.angler || 0; angler.group.visible = k > 0.01; angler.group.position.set(lerp(14, 4.5, ease.out(k)), -1.5 + 0.2 * Math.sin(t), 2.2); angler.group.rotation.y = PI + 0.25; angler.update(t); }
      { const k = st.snail || 0; snail.group.visible = k > 0.01; snail.group.position.set(lerp(-8, 4.4, ease.out(k)) + 0.2 * Math.sin(t * 0.7), -1.25 + 0.15 * Math.sin(t * 1.4), 0.5); snail.update(t); }
      // wall
      wall.visible = (st.wall || 0) > 0.01; wall.position.y = ((d * M2U * 0.6) % 30) - 0; wall.position.x = lerp(-30, 0, ease.out(st.wall || 0));
      // floor
      fl.visible = st.floor != null;
      if (fl.visible) {
        fl.position.y = st.floor;
        pods.forEach((p, i) => { const a = t * 0.25 + i; p.group.position.set(p.home[0] + Math.cos(a) * 0.8, 0.12, p.home[1] + Math.sin(a * 0.8) * 0.8); p.group.rotation.y = -a + PI / 2; p.update(t); });
        bag.visible = (st.bag ?? 1) > 0.01; bag.rotation.set(0.1 * Math.sin(t * 0.8), t * 0.05, 0.12 * Math.sin(t * 0.6)); bag.position.y = 0.35 + 0.12 * Math.sin(t * 0.9);
        const pk = st.puff || 0;
        puff.children.forEach(s => { const u = s.userData, r = pk * 4 * u.v; s.position.set(Math.cos(u.a) * r, 0.3 + pk * 1.2 * u.v, Math.sin(u.a) * r); s.scale.setScalar(1 + pk * 3); s.material.opacity = 0.5 * Math.sin(PI * clamp(pk)) ; });
      }
      // gates
      const list = st.gates || [];
      gates.forEach((g, i) => { const it = list[i]; if (!it) { g.visible = false; return; } const y = (d - it.d) * M2U; g.visible = Math.abs(y) < 16; g.position.set(0, y, 0); g.material.opacity = 0.9 * clamp(1 - Math.abs(y) / 16); });
    },
  };
}

// ---------------------------------------------------------------- trench cutaway (1 unit = 1 km), for "drop Everest in"
// st: { drop (0..1 Everest falls in), dim (0..1 shows the 2 km gap) }
export function trenchCutawaySet() {
  const S = makeScene({ top: '#7cc4f0', bottom: '#d9f1ff', fog: null, hemi: ['#ffffff', '#3b4a5c', 1.25], sun: { color: '#fff4e0', intensity: 2.2, pos: [10, 30, 25], shadow: 30 } });
  const DEP = 10.935, EV = 8.849;
  // water slab (front face shows the depth gradient)
  const wt = (() => { const c = document.createElement('canvas'); c.width = 8; c.height = 256; const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#3fa6e0'); gr.addColorStop(0.15, '#155c99'); gr.addColorStop(0.5, '#082a4f'); gr.addColorStop(1, '#030c1a'); x.fillStyle = gr; x.fillRect(0, 0, 8, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const water = mesh(new THREE.BoxGeometry(30, DEP + 0.4, 6), new THREE.MeshStandardMaterial({ map: wt, transparent: true, opacity: 0.6, roughness: 0.2, depthWrite: false }), { pos: [0, -DEP / 2 + 0.2, 0], cast: false });
  S.scene.add(water);
  // rock with a V-shaped trench cut, extruded through the slab
  const sh = new THREE.Shape();
  sh.moveTo(-16, -15); sh.lineTo(16, -15); sh.lineTo(16, -5.8); sh.lineTo(9.5, -5.6); sh.lineTo(3.6, -DEP + 0.45); sh.lineTo(2.9, -DEP); sh.lineTo(-2.9, -DEP); sh.lineTo(-3.8, -DEP + 0.55); sh.lineTo(-9.8, -5.4); sh.lineTo(-16, -5.7); sh.closePath();
  const rock = mesh(new THREE.ExtrudeGeometry(sh, { depth: 6.4, bevelEnabled: false }), mat('#6b5a48', { flatShading: true }), { pos: [0, 0, -3.2] });
  S.scene.add(rock);
  // Everest: low-poly peak with a snow cap, base at the trench floor
  const ev = new THREE.Group(); S.scene.add(ev);
  const pg = new THREE.ConeGeometry(2.6, EV, 7, 4); const pp = pg.attributes.position;
  for (let i = 0; i < pp.count; i++) { const y = pp.getY(i); if (y < EV / 2 - 0.1) { const k = 1 + 0.18 * (rnd(Math.round(pp.getX(i) * 40 + y * 60 + pp.getZ(i) * 80), 71) - 0.5); pp.setX(i, pp.getX(i) * k); pp.setZ(i, pp.getZ(i) * k); } }
  pg.computeVertexNormals();
  ev.add(mesh(pg, mat('#a9adb8', { flatShading: true }), { pos: [0, EV / 2, 0] }));
  ev.add(mesh(new THREE.ConeGeometry(0.62, EV * 0.24, 7, 1), mat('#f7fbff', { flatShading: true }), { pos: [0, EV - EV * 0.12 + 0.02, 0] }));
  return {
    scene: S.scene, sky: S.sky, DEP, EV,
    update(t, st) {
      const k = ease.in(clamp(st.drop || 0));
      ev.position.set(-0.1, lerp(6, -DEP, k), 0); ev.visible = (st.drop || 0) > 0.001;
      if (k >= 1) ev.position.y = -DEP + 0.05 * Math.max(0, Math.sin((t - (st.landT || 0)) * 20)) * Math.exp(-(t - (st.landT || 0)) * 4);
    },
  };
}
