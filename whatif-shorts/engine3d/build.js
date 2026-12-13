// CAPY BUILDS sets (eps 13–15): bright daylight, one capybara in a hard hat as "you", each step of a real build.
//   desertSet()    ep 13 yakhchal (1 unit = 1 m): ice pool, shade wall, pit with ice + straw, stepped dome (whole or cut
//                  away), hot/cold air, sarooj ingredients, day/night
import * as THREE from 'three';
import { TAU, clamp, lerp, rnd, ease } from './core3d.js';
import { C, mat, mesh, canvasTex, softTex, makeScene, spritePool, makeRain, makeClouds, capybara } from './kit.js';
import { starField, addAurora } from './storm.js';

const PI = Math.PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const pop = k => k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;   // ease-out-back

// sun direction for a time of day ph (0.25 sunrise, 0.5 noon, 0.75 sunset); noon sun in the south (-z), east = +x
function sunDir(ph, maxEl) {
  const h = (ph - 0.5) * TAU, e = maxEl * Math.sin(TAU * (ph - 0.25));
  return { d: V(-Math.sin(h) * Math.cos(e), Math.sin(e), -Math.cos(h) * Math.cos(e)).normalize(), e };
}

// low-poly palm
function palm(x, z, s = 1, seed = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s);
  const trunkM = mat('#8a6a45', { flatShading: true }), leafM = mat('#4f9a3c', { flatShading: true, side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) g.add(mesh(new THREE.CylinderGeometry(0.22 - i * 0.015, 0.26 - i * 0.015, 1.1, 6), trunkM, { pos: [Math.sin(i * 0.5 + seed) * 0.15 * i * 0.3, 0.55 + i * 1.0, 0], rot: [0, i, 0.04 * i] }));
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU + seed, l = mesh(new THREE.ConeGeometry(0.5, 3.4, 4), leafM, { pos: [Math.cos(a) * 1.4, 6.1, Math.sin(a) * 1.4] });
    l.rotation.set(0, -a, PI / 2 + 0.45); l.scale.set(1, 1, 0.25); g.add(l);
  }
  return g;
}

// ================================================================ DESERT (ep 13 yakhchal)
// st: { phase 0..1, poolOn 0|1, pool 0 water..1 ice, grid 0..1 (ice scored into blocks), wall 0..1 (rises), pit 0|1 (open),
//       fill 0..1 (pit stacked with ice + straw), dome 0..1 (rings built), cut 0|1 (cutaway), air 0..1 (hot air up, cold
//       air down), mortar 0..6 (ingredients shown), mix 0..1, capy: {x, y, z, ry, mood, walk, lookUp} or null }
export function desertSet() {
  const S = makeScene({ top: '#2f8fe8', bottom: '#cfe9ff', fog: [220, 1100], hemi: ['#ffffff', '#c9a477', 1.3],
    sun: { color: '#fff4e0', intensity: 3.0, pos: [0, 60, -60], shadow: 48 } });
  const add = m => (S.scene.add(m), m);
  const stars = starField(S.scene, 1400, 1200);
  S.sun.target.position.set(0, 0, 8);
  const SAND = '#f1d7a6', ADOBE = '#dcbc8c', ADOBE_D = '#c9a370', CUT = '#f3dcb0';
  // ground with a hole for the ice pit
  const PIT_R = 6, PIT_D = 6;
  const gs = new THREE.Shape(); gs.moveTo(-700, -700); gs.lineTo(700, -700); gs.lineTo(700, 700); gs.lineTo(-700, 700); gs.lineTo(-700, -700);
  const hole = new THREE.Path(); hole.absarc(0, 0, PIT_R, 0, TAU, true); gs.holes.push(hole);
  const groundG = new THREE.ShapeGeometry(gs, 48); groundG.rotateX(-PI / 2);
  const ground = add(mesh(groundG, mat(SAND, { roughness: 1 }), { cast: false }));
  // dunes + far mountains
  const duneM = mat('#eccb92', { flatShading: true, roughness: 1 });
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + 0.3, r = 500 + 140 * rnd(i, 11);   // far dunes only: near ones float against the haze
    add(mesh(new THREE.SphereGeometry(1, 10, 6, 0, TAU, 0, PI / 2), duneM, { pos: [Math.cos(a) * r, 0, Math.sin(a) * r], scale: [110 + 60 * rnd(i, 12), 16 + 14 * rnd(i, 13), 60], rot: [0, -a + PI / 2, 0], cast: false })); }
  // palms + two small mud houses for scale
  [[-27, 22, 1.1, 1], [-31, 27, 0.9, 2], [26, 25, 1.0, 3], [30, 19, 1.2, 4], [-24, -12, 1.0, 5]].forEach(p => add(palm(...p)));
  const houseM = mat('#d9ad76', { flatShading: true });
  [[-40, 0, 0.2], [-36, -12, -0.3]].forEach(([x, z, r]) => { add(mesh(Box(6, 4, 5), houseM, { pos: [x, 2, z], rot: [0, r, 0] })); add(mesh(Box(1.1, 1.8, 0.1), mat('#5a3d26'), { pos: [x + 0.8 * Math.sin(r) + 0, 0.9, z + 2.52], rot: [0, r, 0] })); });
  // ---- shade wall (E-W) and the ice pool north of it
  const WALL_Z = 15, wall = new THREE.Group(); wall.position.set(0, 0, WALL_Z); add(wall);
  const wallG = Box(50, 10, 1.4); wallG.translate(0, 5, 0);
  wall.add(mesh(wallG, mat(ADOBE, { flatShading: true })));
  for (let x = -24; x <= 24; x += 4) { const b = Box(1.6, 10.8, 2.4); b.translate(0, 5.4, 0); wall.add(mesh(b, mat(ADOBE_D, { flatShading: true }), { pos: [x, 0, -0.4] })); }
  const POOL = { x0: -16, x1: 16, z0: 17.5, z1: 24.5 }, pw = POOL.x1 - POOL.x0, pd = POOL.z1 - POOL.z0, pcx = 0, pcz = (POOL.z0 + POOL.z1) / 2;
  const rimM = mat(ADOBE_D, { flatShading: true }), poolG = new THREE.Group(); add(poolG);
  [[pw + 1, pd / 2 + 0.25, 0], [pw + 1, -pd / 2 - 0.25, 0]].forEach(([w, dz]) => poolG.add(mesh(Box(w, 0.35, 0.5), rimM, { pos: [pcx, 0.17, pcz + dz] })));
  [[pw / 2 + 0.25], [-pw / 2 - 0.25]].forEach(([dx]) => poolG.add(mesh(Box(0.5, 0.35, pd), rimM, { pos: [pcx + dx, 0.17, pcz] })));
  const poolM = new THREE.MeshStandardMaterial({ color: '#3c8fc0', roughness: 0.12, metalness: 0.05 });
  poolG.add(mesh(new THREE.PlaneGeometry(pw, pd), poolM, { rot: [-PI / 2, 0, 0], pos: [pcx, 0.12, pcz], cast: false }));
  const gridTex = canvasTex(1024, 224, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(120,170,200,0.95)'; g.lineWidth = 3;
    for (let x = 0; x <= w; x += w / pw) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y <= h; y += h / pd) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  });
  const gridM = new THREE.MeshBasicMaterial({ map: gridTex, transparent: true, opacity: 0, depthWrite: false });
  poolG.add(mesh(new THREE.PlaneGeometry(pw, pd), gridM, { rot: [-PI / 2, 0, 0], pos: [pcx, 0.135, pcz], cast: false, receive: false }));
  // ---- pit: walls, floor, ice blocks + straw layers
  const pitCover = add(mesh(new THREE.CircleGeometry(PIT_R + 0.05, 32), mat(SAND, { roughness: 1 }), { rot: [-PI / 2, 0, 0], pos: [0, 0.005, 0], cast: false }));
  const pitWall = add(mesh(new THREE.CylinderGeometry(PIT_R, PIT_R, PIT_D, 32, 1, true), mat('#c29a68', { side: THREE.BackSide, flatShading: true }), { pos: [0, -PIT_D / 2, 0], cast: false }));
  add(mesh(new THREE.CircleGeometry(PIT_R, 32), mat('#b08a5c'), { rot: [-PI / 2, 0, 0], pos: [0, -PIT_D + 0.01, 0], cast: false }));
  const iceM = new THREE.MeshStandardMaterial({ color: '#d9f3ff', roughness: 0.18, metalness: 0.02, emissive: '#2c6f96', emissiveIntensity: 0.35, flatShading: true });
  const LAYERS = 6, LH = 0.62, SH = 0.24, cells = [];
  for (let l = 0; l < LAYERS; l++) for (let ix = -5; ix <= 5; ix++) for (let iz = -5; iz <= 5; iz++) {
    const x = ix * 1.02, z = iz * 1.02; if (Math.hypot(x, z) > PIT_R - 0.75) continue;
    cells.push({ l, x: x + (rnd(cells.length, 7) - 0.5) * 0.08, z: z + (rnd(cells.length, 8) - 0.5) * 0.08, y: -PIT_D + l * (LH + SH) + LH / 2, r: (rnd(cells.length, 9) - 0.5) * 0.12 });
  }
  const iceI = add(new THREE.InstancedMesh(Box(0.94, LH, 0.94), iceM, cells.length)); iceI.castShadow = iceI.receiveShadow = true;
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
  cells.forEach((c, i) => { _q.setFromEuler(_e.set(0, c.r, 0)); iceI.setMatrixAt(i, _m.compose(_v.set(c.x, c.y, c.z), _q, _s)); });
  const perLayer = cells.filter(c => c.l === 0).length;
  const strawM = mat('#e3c15c', { flatShading: true });
  const straw = Array.from({ length: LAYERS }, (_, l) => add(mesh(new THREE.CylinderGeometry(PIT_R - 0.15, PIT_R - 0.15, SH, 28), strawM, { pos: [0, -PIT_D + (l + 1) * LH + l * SH + SH / 2, 0] })));
  // ---- dome: 12 stepped rings, whole or with a 90° wedge cut away towards +z
  const N = 12, RH = 1.5, R0 = 10;
  const ro = y => Math.max(0.55, R0 * (1 - (y / 18.6) ** 1.5)), thick = y => lerp(2, 0.35, y / 18);
  const domeM = mat(ADOBE, { flatShading: true }), capM = mat(CUT, { flatShading: true, side: THREE.DoubleSide, emissive: '#6a5232', emissiveIntensity: 0.35 });
  const dome = new THREE.Group(); add(dome);
  const PH0 = PI * 0.75, PHL = PI * 1.5;   // cut version spans phi 135°..405°: the open wedge faces +x (east)
  const rings = [];
  for (let i = 0; i < N; i++) {
    const y0 = i * RH, y1 = y0 + RH, ob = ro(y0), ot = Math.min(ob, ro(y1) + 0.22), ib = Math.max(0.15, ob - thick(y0)), it = Math.max(0.12, ot - thick(y1));
    const prof = [V(ib, 0, 0), V(ob, 0, 0), V(ot, RH, 0), V(it, RH, 0), V(ib, 0, 0)].map(p => new THREE.Vector2(p.x, p.y));
    const g = new THREE.Group(); g.position.y = y0; dome.add(g);
    const full = mesh(new THREE.LatheGeometry(prof, 30), domeM); g.add(full);
    const cut = new THREE.Group(); g.add(cut);
    cut.add(mesh(new THREE.LatheGeometry(prof, 24, PH0, PHL), domeM));
    const cs = new THREE.Shape(prof.slice(0, 4));
    for (const ph of [PH0, PH0 + PHL]) { const c = mesh(new THREE.ShapeGeometry(cs), capM); c.rotation.y = ph - PI / 2; cut.add(c); }
    rings.push({ g, full, cut });
  }
  const finial = mesh(new THREE.ConeGeometry(0.7, 1.2, 8), domeM, { pos: [0, N * RH + 0.5, 0] }); dome.add(finial);
  // inner floor ledge between the pit and the dome wall
  const ledge = add(mesh(new THREE.RingGeometry(PIT_R, R0 - 1.9, 40), mat('#c49a66'), { rot: [-PI / 2, 0, 0], pos: [0, 0.02, 0], cast: false }));
  // ---- hot and cold air inside the dome
  const hot = spritePool(46, softTex, THREE.NormalBlending, '#ff8a3d'), cold = spritePool(46, softTex, THREE.NormalBlending, '#5fc3ff');
  add(hot.group); add(cold.group);
  // ---- sarooj: mixing trough + six ingredients (sand, clay, lime, ash, goat hair, egg whites)
  const yard = new THREE.Group(); yard.position.set(-19, 0, -2); add(yard);
  const woodM = mat('#8a5a34', { flatShading: true });
  yard.add(mesh(Box(3.4, 0.7, 1.6), woodM, { pos: [0, 0.35, 0] }));
  const mixM = mat('#b39a7e', { roughness: 1 });
  const mixTop = mesh(Box(3.1, 0.05, 1.3), mixM, { pos: [0, 0.66, 0] }); yard.add(mixTop);
  const pile = (col, r = 0.42, h = 0.5) => mesh(new THREE.ConeGeometry(r, h, 7), mat(col, { flatShading: true }), { pos: [0, h / 2, 0] });
  const ingredients = [];
  const ingPos = [[-2.0, 1.6], [-1.2, 2.0], [-0.4, 2.2], [0.4, 2.2], [1.2, 2.0], [2.0, 1.6]];
  const mk = [
    () => pile('#efd395'), () => pile('#b5603a'), () => pile('#f6f3ea'), () => pile('#8e8a86'),
    () => { const g = new THREE.Group(), hm = mat('#3b2f28', { flatShading: true }); for (let k = 0; k < 7; k++) g.add(mesh(new THREE.DodecahedronGeometry(0.22, 0), hm, { pos: [(rnd(k, 1) - 0.5) * 0.6, 0.18 + rnd(k, 2) * 0.25, (rnd(k, 3) - 0.5) * 0.5], scale: [1.6, 0.6, 0.8], rot: [0, k, 0] })); return g; },
    () => { const g = new THREE.Group(), em = mat('#fff4e2', { roughness: 0.4 }); [[-0.25, 0], [0.25, 0.05], [0, 0.32]].forEach(([x, z]) => g.add(mesh(new THREE.SphereGeometry(0.2, 12, 8), em, { pos: [x, 0.26, z], scale: [1, 1.3, 1] }))); return g; },
  ];
  mk.forEach((f, i) => { const o = new THREE.Group(); o.add(f()); o.position.set(ingPos[i][0], 0, ingPos[i][1]); yard.add(o); ingredients.push(o); });
  // ---- capybara builder
  const capy = capybara({ scale: 1, seed: 13, hat: true }); add(capy.group);
  // sun disc + sky
  const sunS = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: C('#fff4d8').multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
  sunS.scale.setScalar(110);
  const SKY = { day: [C('#2f8fe8'), C('#f4e8d0')], dusk: [C('#4a6ab8'), C('#ffc08a')], night: [C('#0d2858'), C('#3a5a98')] };
  const MOON = V(0.35, 0.72, 0.6).normalize();
  const tTop = new THREE.Color(), tBot = new THREE.Color(), water = C('#3c8fc0'), ice = C('#e4f6ff'), waterN = C('#1f4f78');
  const mixCol = [C('#b39a7e'), C('#a8826a'), C('#c9b9a4'), C('#a59c92'), C('#988776'), C('#b7a58e')];
  return {
    scene: S.scene, sky: S.sky, PIT_R, PIT_D, WALL_Z, POOL, yard: yard.position, N, RH,
    ingAt: i => [yard.position.x + ingPos[i][0], 0, yard.position.z + ingPos[i][1]],
    fx: { ao: { radius: 0.6 }, bloom: { strength: 0.35, threshold: 1.05, radius: 0.5 } },
    update(t, st = {}) {
      // time of day (winter: noon sun about 35° up)
      const ph = st.phase ?? 0.5, { d: sd, e } = sunDir(ph, st.sunEl ?? 0.62);
      const dayK = clamp(Math.sin(e) * 5 + 0.25), duskK = clamp(1 - Math.abs(Math.sin(e)) * 5) * (e > -0.15 ? 1 : 0);
      tTop.copy(SKY.night[0]).lerp(SKY.day[0], dayK).lerp(SKY.dusk[0], duskK * 0.6);
      tBot.copy(SKY.night[1]).lerp(SKY.day[1], dayK).lerp(SKY.dusk[1], duskK * 0.8);
      S.setSky(tTop, tBot);
      const night = e < -0.02;   // moonlight at night so the set stays readable
      S.sun.position.copy(night ? MOON : sd).multiplyScalar(120).add(S.sun.target.position);
      S.sun.intensity = night ? 0.9 : 3.0 * clamp(Math.sin(e) * 4 + 0.08);
      S.sun.color.set(night ? '#b9caff' : duskK > 0.4 ? '#ffc08a' : '#fff4e0');
      S.hemi.intensity = lerp(0.85, 1.3, dayK); S.hemi.color.set(dayK < 0.3 ? '#a9c0ff' : '#ffffff'); S.hemi.groundColor.set(dayK < 0.3 ? '#4a5470' : '#c9a477');
      sunS.position.copy(night ? MOON : sd).multiplyScalar(1000); sunS.visible = night || e > -0.05;
      sunS.scale.setScalar(night ? 45 : 110); sunS.material.color.set(night ? '#eef3ff' : '#fff4d8').multiplyScalar(night ? 1.6 : 3);
      stars.visible = dayK < 0.4; stars.material.opacity = 1 - dayK;
      // pool: water -> ice, scored into blocks
      poolG.visible = (st.poolOn ?? 1) > 0;
      const pk = clamp(st.pool ?? 0);
      poolM.color.copy(water).lerp(waterN, (1 - dayK) * 0.6).lerp(ice, pk); poolM.roughness = lerp(0.1, 0.35, pk); poolM.emissive.set('#2c6f96'); poolM.emissiveIntensity = 0.35 * pk;
      gridM.opacity = clamp(st.grid ?? 0) * pk;
      // shade wall rises from the ground
      const wk = clamp(st.wall ?? 0); wall.visible = wk > 0.005; wall.scale.y = Math.max(0.005, ease.out(wk));
      // pit: stack ice layer by layer, straw between
      const fill = clamp(st.fill ?? 0) * LAYERS;
      let count = 0;
      for (let l = 0; l < LAYERS; l++) count += Math.round(perLayer * clamp(fill - l));
      iceI.count = Math.min(cells.length, count);
      straw.forEach((s, l) => { s.visible = l < LAYERS - 1 && fill >= l + 1; });
      pitCover.visible = !(st.pit > 0);
      // dome: rings appear bottom-up; cutaway swaps each ring for its wedge-cut twin
      const dk = clamp(st.dome ?? 0) * N, cut = (st.cut ?? 0) > 0.5;
      rings.forEach((r, i) => { const k = clamp(dk - i); r.g.visible = k > 0.001; r.g.scale.y = Math.max(0.001, ease.out(k)); r.full.visible = !cut; r.cut.visible = cut; });
      finial.visible = dk >= N - 0.01 && !cut;
      ledge.visible = dk > 0.01;
      // convection: hot air rises to the crown, cold air sinks into the pit (loops)
      const ak = clamp(st.air ?? 0);
      hot.list.forEach((s, i) => {
        s.visible = ak > 0.01; if (!s.visible) return;
        const u = (t * 0.16 + rnd(i, 1)) % 1, a = rnd(i, 2) * TAU, r0 = 0.5 + 4 * rnd(i, 3), y = lerp(7, 15.5, u), r = r0 * (1 - u * 0.8);
        s.position.set(Math.sin(a) * Math.min(r, ro(y) - thick(y) - 0.5), y, Math.cos(a) * Math.min(r, ro(y) - thick(y) - 0.5));
        s.scale.setScalar(1.1 + 0.6 * u); s.material.opacity = ak * 0.85 * Math.sin(PI * clamp(u * 1.3));
      });
      cold.list.forEach((s, i) => {
        s.visible = ak > 0.01; if (!s.visible) return;
        const u = (t * 0.13 + rnd(i, 4)) % 1, a = rnd(i, 5) * TAU, y = lerp(5, -4.5, u), lim = y > 0 ? ro(y) - thick(y) - 0.6 : PIT_R - 0.6, r = Math.min(lim, (3 + 4 * rnd(i, 6)) * (y > 0 ? 1 : 0.8));
        s.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
        s.scale.setScalar(1.2); s.material.opacity = ak * 0.8 * Math.sin(PI * clamp(u * 1.2));
      });
      // heat creeping into the cut wall section
      const hw = clamp(st.heatWall ?? 0); capM.emissive.set(hw > 0 ? '#ff4a1a' : '#6a5232'); capM.emissiveIntensity = hw > 0 ? 0.25 + 0.6 * hw : 0.35;
      // sarooj ingredients + mixing
      const mo = st.mortar ?? 0;
      yard.visible = mo > 0.001 || (st.yard ?? 0) > 0;
      ingredients.forEach((o, i) => { const k = pop(clamp((mo - i) * 1.6)); o.visible = k > 0.001; o.scale.setScalar(Math.max(0.001, k)); });
      const mi = clamp(st.mix ?? 0); mixM.color.copy(mixCol[Math.min(5, Math.floor(mo))] || mixCol[0]).lerp(C('#c7a37a'), mi); mixTop.visible = mo > 0.5;
      // capybara
      const cp = st.capy; capy.group.visible = !!cp;
      if (cp) { capy.group.position.set(cp.x ?? 0, cp.y ?? 0, cp.z ?? 0); capy.group.rotation.y = cp.ry ?? 0; capy.update(t, { mood: cp.mood || 'calm', walk: cp.walk || 0, lookUp: cp.lookUp || 0 }); }
    },
  };
}

// ================================================================ ANTARCTIC (ep 14 Halley VI)
// 1 unit = 1 m. The shelf top is at y = snow; the sea lies beyond the shelf edge (+x); a crack runs across the shelf (along z)
// inland of the station's old site; inland = -x. Everything on the shelf sits in `world`, which can slide towards the sea.
// st: { snow (m of new snow), hut 0..1 (an old base, buried as snow rises), crush 0..1, station 0|1, stationX (row centre),
//       base (module floor height above the original surface), base0 + jack 0..1 (legs extend one at a time), skis 0..1, split 0..1 (one long house -> 8 modules),
//       corr 0..1 (corridors), unhook 0..1 (corridors off, gaps widen), convoy 0..1 (modules towed inland one by one),
//       red 0..1 (centre module turns red), lights 0..1 (window glow), dozer: {x, z, ry, strain, cable: module index} | null,
//       slide (m the shelf has moved seawards), crack 0..1, berg 0..1 (iceberg breaks away), wind 0..1, dark 0..1 (polar
//       night + aurora), sunEl, focus: [x, z] (shadow centre), capy: {x, y, z, ry, mood, walk, lookUp} | null }
export function antarcticSet() {
  const S = makeScene({ top: '#2b78d0', bottom: '#dcecfb', fog: [300, 2600], hemi: ['#ffffff', '#c9dcef', 1.45],
    sun: { color: '#fff6e8', intensity: 2.8, pos: [-60, 40, 50], shadow: 70 } });
  const add = m => (S.scene.add(m), m);
  const stars = starField(S.scene, 1600, 1200);
  const SNOW = '#f3f8fd', CRACK_X = -60, EDGE_X = 420, TOW_X = -330;
  const world = new THREE.Group(); add(world);
  // sea + the shelf (main part and the piece that becomes the iceberg)
  const seaM = mat('#164a72', { roughness: 0.25, metalness: 0.1 });
  add(mesh(new THREE.PlaneGeometry(9000, 9000), seaM, { rot: [-PI / 2, 0, 0], pos: [0, -8, 0], cast: false }));
  const shelf = new THREE.Group(); world.add(shelf);
  const iceM = mat(SNOW, { roughness: 0.95 }), cliffM = mat('#cfe3f2', { flatShading: true, roughness: 0.8 });
  const slab = (x0, x1) => { const g = new THREE.Group(); const w = x1 - x0;
    g.add(mesh(Box(w, 40, 6000), [cliffM, cliffM, iceM, cliffM, cliffM, cliffM], { pos: [x0 + w / 2, -20, 0], cast: false })); return g; };
  const mainS = slab(-4000, CRACK_X), berg = slab(CRACK_X, EDGE_X); shelf.add(mainS, berg);
  // sastrugi (wind-carved ridges) for texture
  const sasG = new THREE.DodecahedronGeometry(1, 0), sasM = mat('#e9f2fa', { flatShading: true, roughness: 1 });
  const sas = new THREE.InstancedMesh(sasG, sasM, 420); sas.receiveShadow = true;
  { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < 420; i++) { const x = -420 + 800 * rnd(i, 21), z = -300 + 600 * rnd(i, 22); if (Math.abs(z) < 14 && x > -10 && x < 100) { m4.makeScale(0, 0, 0); sas.setMatrixAt(i, m4); continue; }
      q.setFromEuler(e.set(0, 0.3 * (rnd(i, 23) - 0.5), 0)); sas.setMatrixAt(i, m4.compose(V(x, 0, z), q, V(2 + 4 * rnd(i, 24), 0.25 + 0.3 * rnd(i, 25), 0.8 + rnd(i, 26)))); } }
  shelf.add(sas);
  // the crack: a jagged dark ribbon across the shelf, growing from z = 0 both ways
  const crackM = mat('#0e2b48', { roughness: 0.6 }), crackSeg = [];
  for (let i = 0; i < 90; i++) { const s = i % 2 ? 1 : -1, k = Math.floor(i / 2), z = s * k * 9, x = CRACK_X + 4 * Math.sin(k * 1.7) + 2 * Math.sin(k * 4.1);
    const m = mesh(Box(1, 0.08, 9.6), crackM, { pos: [x, 0.04, z + s * 4.5], rot: [0, 0.35 * Math.sin(k * 2.3), 0], cast: false }); shelf.add(m); crackSeg.push({ m, k }); }
  // an old base (wooden hut) that the snow buries and crushes
  const hut = new THREE.Group(); world.add(hut); hut.position.set(4, 0, 0);
  const hutM = mat('#c0552e', { flatShading: true }), roofM = mat('#5b3a2a', { flatShading: true });
  hut.add(mesh(Box(7, 3, 5), hutM, { pos: [0, 1.5, 0] }));
  const roof = new THREE.Group(); roof.position.y = 3; hut.add(roof);
  const roofG = new THREE.CylinderGeometry(3.3, 3.3, 7.4, 3, 1); roofG.rotateZ(PI / 2);
  roof.add(mesh(roofG, roofM, { pos: [0, 0.8, 0], scale: [1, 0.55, 1.05] }));
  hut.add(mesh(Box(0.5, 1.6, 0.5), roofM, { pos: [2.2, 4.4, 1] }));
  hut.add(mesh(Box(1.1, 2, 0.1), mat('#3b2a20'), { pos: [-1.5, 1, 2.52] }));
  // ---- the station: 8 modules on hydraulic legs with skis (index 4 is the big centre module)
  const station = new THREE.Group(); world.add(station);
  const blueM = () => mat('#3f86d6', { flatShading: true, roughness: 0.55 });
  const legM = mat('#d8dde3', { metalness: 0.6, roughness: 0.35 }), pistM = mat('#8a949e', { metalness: 0.8, roughness: 0.3 }), skiM = mat('#2b2f36', { roughness: 0.6 });
  const mods = [];
  for (let i = 0; i < 8; i++) {
    const big = i === 4, L = big ? 11 : 8.5, Wd = big ? 8 : 7, Ht = big ? 6.2 : 4.2;
    const sh = new THREE.Shape(); const hw = Wd / 2;
    [[-hw + 0.7, 0], [hw - 0.7, 0], [hw, 0.6], [hw, Ht - 0.9], [hw - 0.9, Ht], [-hw + 0.9, Ht], [-hw, Ht - 0.9], [-hw, 0.6]].forEach(([z, y], k) => k ? sh.lineTo(z, y) : sh.moveTo(z, y));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false }); geo.translate(0, 0, -L / 2); geo.rotateY(PI / 2);
    const bodyM = blueM(), g = new THREE.Group(); station.add(g);
    g.add(mesh(geo, bodyM));
    const winM = new THREE.MeshStandardMaterial({ color: '#203040', emissive: '#ffc970', emissiveIntensity: 0, roughness: 0.3 });
    for (const s of [1, -1]) for (const fl of big ? [1.6, 4.0] : [2.2]) g.add(mesh(Box(L - 1.6, 0.75, 0.05), winM, { pos: [0, fl, s * (hw + 0.01)], cast: false }));
    g.add(mesh(Box(0.05, 1.8, 1.0), mat('#1e2833'), { pos: [L / 2 + 0.01, 1.4, 0], cast: false }));
    const legs = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => {
      const lx = sx * (L / 2 - 1.2), lz = sz * (hw - 0.8);
      const sleeve = mesh(new THREE.CylinderGeometry(0.34, 0.34, 1, 10), legM), piston = mesh(new THREE.CylinderGeometry(0.2, 0.2, 1, 10), pistM), ski = mesh(Box(3.6, 0.28, 0.9), skiM);
      station.add(sleeve, piston, ski); return { lx, lz, sleeve, piston, ski };
    });
    mods.push({ g, L, Wd, Ht, bodyM, winM, legs, big, x: 0, y: 0 });
  }
  const corrM = mat('#9fb3c6', { flatShading: true }), corrs = Array.from({ length: 7 }, () => { const m = mesh(Box(1, 2.0, 1.8), corrM); station.add(m); return m; });
  // ---- bulldozer (faces +x) and its tow cable
  const dozer = new THREE.Group(); world.add(dozer);
  const yel = mat('#f2b21b', { flatShading: true, roughness: 0.5 }), dark = mat('#2a2d33', { flatShading: true });
  for (const s of [1, -1]) dozer.add(mesh(Box(5, 1.2, 1.1), dark, { pos: [0, 0.6, s * 1.5] }));
  dozer.add(mesh(Box(3.8, 1.5, 2.6), yel, { pos: [-0.2, 1.75, 0] }));
  dozer.add(mesh(Box(1.9, 1.6, 2.2), yel, { pos: [-0.9, 3.2, 0] }));
  dozer.add(mesh(Box(1.95, 0.9, 2.25), mat('#1b2a38', { roughness: 0.2 }), { pos: [-0.9, 3.35, 0], cast: false }));
  dozer.add(mesh(Box(0.35, 1.5, 3.8), yel, { pos: [3.1, 1.0, 0] }));
  dozer.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.2, 6), dark, { pos: [0.8, 3.0, 0.7] }));
  const cable = mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 6), mat('#222'), { cast: false }); world.add(cable);
  const puff = spritePool(18, softTex, THREE.NormalBlending, '#ffffff'); world.add(puff.group);
  // ---- marker flags
  const flagM = [mat('#e8392f', { side: THREE.DoubleSide }), mat('#1d1f24', { side: THREE.DoubleSide })];
  [[-14, 14], [10, 22], [60, 20], [96, -16], [-20, -18], [40, -26]].forEach(([x, z], i) => {
    const f = new THREE.Group(); f.position.set(x, 0, z); world.add(f);
    f.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 5), mat('#7a6a55'), { pos: [0, 1.2, 0] }));
    f.add(mesh(new THREE.PlaneGeometry(0.8, 0.5), flagM[i % 2], { pos: [0.4, 2.15, 0], cast: false }));
  });
  // ---- blowing snow
  const NS = 1800, sg = new THREE.BufferGeometry(), sp = new Float32Array(NS * 3); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const snowPts = new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.16, color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false }));
  snowPts.frustumCulled = false; add(snowPts);
  const capy = capybara({ scale: 1, seed: 14, hat: true }); world.add(capy.group);
  const sunS = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: C('#fff4d8').multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
  sunS.scale.setScalar(130);
  const SKY = { day: [C('#2b78d0'), C('#e9f4ff')], night: [C('#04102a'), C('#16345e')] };
  const tTop = new THREE.Color(), tBot = new THREE.Color(), BLUE = C('#3f86d6'), RED = C('#e0302a');
  const out = {
    scene: S.scene, sky: S.sky, CRACK_X, EDGE_X, TOW_X,
    modAt: i => [mods[i].x + world.position.x, mods[i].y, 0],
    fx: { ao: { radius: 0.8 }, bloom: { strength: 0.4, threshold: 1.0, radius: 0.5 } },
    update(t, st = {}) {
      const dk = clamp(st.dark ?? 0), el = st.sunEl ?? 0.5, az = 2.4;
      tTop.copy(SKY.day[0]).lerp(SKY.night[0], dk); tBot.copy(SKY.day[1]).lerp(SKY.night[1], dk); S.setSky(tTop, tBot);
      const sd = V(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
      const fc = st.focus || [40, 0];
      S.sun.target.position.set(fc[0] + (st.slide || 0), 0, fc[1]);
      S.sun.position.copy(dk > 0.5 ? V(0.3, 0.8, 0.5).normalize() : sd).multiplyScalar(150).add(S.sun.target.position);
      S.sun.intensity = lerp(2.8, 0.55, dk); S.sun.color.set(dk > 0.5 ? '#9fb6ff' : '#fff6e8');
      S.hemi.intensity = lerp(1.45, 0.55, dk); S.hemi.color.set(dk > 0.5 ? '#8fa8ff' : '#ffffff');
      sunS.position.copy(sd).multiplyScalar(1000); sunS.visible = dk < 0.5;
      stars.visible = dk > 0.3; stars.material.opacity = dk;
      seaM.color.set(dk > 0.5 ? '#0a2238' : '#164a72');
      // the shelf drifts seawards; snow builds up; the iceberg breaks away
      world.position.x = st.slide || 0;
      const snow = st.snow || 0; shelf.position.y = snow;
      const bk = clamp(st.berg ?? 0); berg.position.set(bk * 160, -bk * 3, bk * 30); berg.rotation.y = -bk * 0.12;
      const ck = clamp(st.crack ?? 0); crackSeg.forEach(c => { c.m.visible = c.k < ck * 45; c.m.scale.x = 1 + ck * 2.5; });
      // old hut: buried by rising snow, then crushed
      hut.visible = (st.hut ?? 0) > 0.01;
      const cr = clamp(st.crush ?? 0); hut.scale.y = lerp(1, 0.35, ease.inOut(cr)); hut.rotation.z = 0.08 * cr; roof.rotation.x = 0.25 * cr;
      // station layout: one long house -> 8 modules -> unhooked -> towed inland
      station.visible = (st.station ?? 0) > 0;
      const sp_ = clamp(st.split ?? 1), un = clamp(st.unhook ?? 0), gap = lerp(0, 3.2, sp_) + 6 * un, cv = clamp(st.convoy ?? 0);
      const tot = mods.reduce((a, m) => a + m.L, 0) + gap * 7; let cx = (st.stationX ?? 40) - tot / 2, skk = pop(clamp(st.skis ?? 1));
      const b1 = st.base ?? 4, b0 = st.base0 ?? b1, jk = clamp(st.jack ?? 1);
      mods.forEach((m, i) => {
        let x = cx + m.L / 2; cx += m.L + gap;
        const k = ease.inOut(clamp(cv * 1.7 - i * 0.09)); x = lerp(x, TOW_X - i * 16, k);
        m.x = x;
        // corner heights (legs jack up one at a time on every module)
        const hs = m.legs.map((L, j) => lerp(b0, b1, ease.inOut(clamp(jk * 4 - j)))), hy = hs.reduce((a, b) => a + b, 0) / 4;
        m.y = hy; m.g.position.set(x, hy, 0);
        m.g.rotation.z = Math.atan2((hs[0] + hs[1]) - (hs[2] + hs[3]), 2 * (m.L - 2.4)) ;
        m.g.rotation.x = -Math.atan2((hs[0] + hs[2]) - (hs[1] + hs[3]), 2 * (m.Wd - 1.6));
        m.legs.forEach((L, j) => {
          const top = hs[j], len = Math.max(0.05, top - snow), sl = Math.min(len, 1.6);
          L.sleeve.scale.y = sl; L.sleeve.position.set(x + L.lx, top - sl / 2, L.lz);
          L.piston.scale.y = len; L.piston.position.set(x + L.lx, snow + len / 2, L.lz);
          L.ski.position.set(x + L.lx, snow + 0.14, L.lz); L.ski.scale.setScalar(Math.max(0.001, skk)); L.ski.visible = skk > 0.001;
        });
        const rk = m.big ? clamp(st.red ?? 0) : 0; m.bodyM.color.copy(BLUE).lerp(RED, rk); m.bodyM.emissive.set('#e0302a'); m.bodyM.emissiveIntensity = rk * lerp(0.08, 0.35, dk);
        m.winM.emissiveIntensity = 1.6 * clamp(st.lights ?? 0);
      });
      corrs.forEach((c, i) => { const a = mods[i], b = mods[i + 1], g = (b.x - b.L / 2) - (a.x + a.L / 2);
        c.visible = station.visible && (st.corr ?? 0) > 0.01 && un < 0.3 && g > 0.2; c.scale.x = Math.max(0.01, g + 0.4); c.scale.y = clamp(st.corr ?? 0);
        c.position.set((a.x + a.L / 2 + b.x - b.L / 2) / 2, (a.y + b.y) / 2 + 1.6, 0); });
      // bulldozer + cable
      const dz = st.dozer; dozer.visible = cable.visible = !!dz; puff.list.forEach(s => s.visible = false);
      if (dz) {
        const strain = dz.strain || 0, lm = mods[dz.cable ?? 0], dxx = dz.lead ? lm.x - lm.L / 2 - 10 : dz.x; dozer.position.set(dxx, snow + Math.abs(Math.sin(t * 30)) * 0.04 * strain, dz.z ?? 0); dozer.rotation.y = dz.ry ?? PI;
        dozer.rotation.z = 0.03 * strain * Math.sin(t * 25);
        const m = mods[dz.cable ?? 0], hitch = V(m.x + m.L / 2 * (dz.ry === 0 ? -1 : 1) * -1, m.y + 0.6, 0);
        const back = V(-2.8, 1.0, 0).applyAxisAngle(V(0, 1, 0), dozer.rotation.y).add(dozer.position);
        const mid = hitch.clone().add(back).multiplyScalar(0.5), len = hitch.distanceTo(back);
        cable.position.copy(mid); cable.scale.y = len; cable.quaternion.setFromUnitVectors(V(0, 1, 0), back.clone().sub(hitch).normalize());
        cable.visible = dz.cable !== null && dz.cable !== undefined;
        if (strain > 0.01) puff.list.forEach((s, i) => { const u = (t * 1.6 + i / 18) % 1; s.visible = true;
          s.position.set(dxx + (1.5 + u * 4) * Math.cos(dozer.rotation.y) * -1 + (rnd(i, 1) - 0.5) * 2, snow + 0.4 + u * 1.5, (dz.z ?? 0) + (i % 2 ? 1.6 : -1.6)); s.scale.setScalar(0.8 + u * 2.2); s.material.opacity = strain * 0.7 * (1 - u); });
      }
      // blowing snow around the camera focus
      const wk = clamp(st.wind ?? 0); snowPts.visible = wk > 0.01;
      if (snowPts.visible) { const c = st.windAt || [fc[0], 4, fc[1]];
        for (let i = 0; i < NS; i++) { const x = ((rnd(i, 31) * 80 + t * 38 * wk) % 80) - 40, y = rnd(i, 32) * 14 + 0.3 * Math.sin(t * 3 + i), z = rnd(i, 33) * 60 - 30; sp.set([c[0] + x, c[1] - 3 + y + snow, c[2] + z], i * 3); }
        sg.attributes.position.needsUpdate = true; snowPts.material.opacity = 0.85 * wk; }
      const cp = st.capy; capy.group.visible = !!cp;
      if (cp) { capy.group.position.set(cp.x ?? 0, (cp.y ?? 0) + snow, cp.z ?? 0); capy.group.rotation.y = cp.ry ?? 0; capy.update(t, { mood: cp.mood || 'calm', walk: cp.walk || 0, lookUp: cp.lookUp || 0 }); }
    },
  };
  addAurora(out, { n: 3, z: -600, y: 90, width: 1400, height: 260, x: 0, rotY: 0.4 });
  return out;
}

// ================================================================ STORM BARRIER (ep 15 Maeslantkering)
// 1 unit = 1 m. The river runs along x (sea to -x, the city to +x), 360 m wide (z ±180), riverbed at y -17, banks top at y 4.
// Two sector gates: each a 22 m tall curved wall at radius R = 237 m around a ball joint on its bank (x 0, z ±186). Open,
// each gate lies in a curved dry dock cut into its bank; closing swings it 51° into the river so the two meet mid-river.
// st: { gates 0..1 (gates appear), close 0..1 (swing), dock 0..1 (docks flooded), float 0..1 (gates lift 3 m), sink 0..1 (ballast: down onto the sill),
//       wall 0..1 (a plain wall across the river), doors 0..1 (the wall as two doors that swing open), sea (sea-side water
//       level), city (river-side water level), storm 0..1, waves, xray 0..1 (see-through water), flow 0..1 (water rushing
//       under floating gates), ship: {x, z} | null, capy: {x, y, z, ry, mood, walk, lookUp} | null, focus: [x, z] }
export function barrierSet() {
  const S = makeScene({ top: '#3b8be0', bottom: '#dcecf8', fog: [900, 5200], hemi: ['#ffffff', '#7b8f6a', 1.25],
    sun: { color: '#fff4e0', intensity: 2.8, pos: [-200, 260, 160], shadow: 320 } });
  const add = m => (S.scene.add(m), m);
  S.sun.shadow.camera.far = 1400;
  const R = 237, SPAN = 51.4 * PI / 180, PZ = 186, BED = -17, BANK = 4, D2R = PI / 180;
  // ---- riverbed
  add(mesh(new THREE.PlaneGeometry(9000, 3000), mat('#6f6450', { roughness: 1 }), { rot: [-PI / 2, 0, 0], pos: [800, BED, 0], cast: false }));
  // ---- banks: extruded with a curved notch (the dry dock) around each gate's open position
  const bankM = mat('#8fbf5e', { flatShading: true, roughness: 1 }), quayM = mat('#a9a9a2', { roughness: 0.9 });
  function bankGeo(side) {   // side +1 north, -1 south; shape y = -world z
    const pz = side * PZ, rIn = R - 14, rOut = R + 14, a0 = 114 * D2R, sh = new THREE.Shape();
    const P = (x, z) => new THREE.Vector2(x, -z);
    const arcPt = (r, th) => P(r * Math.cos(th), pz + side * r * Math.sin(th));   // polar about the pivot, mirrored for the south
    const thEdge = r => Math.PI + Math.asin((PZ - 180) / r);   // where the arc meets the bank edge (|z| = 180)
    const pts = [P(-1300, side * 180)];
    const tO = thEdge(rOut), tI = thEdge(rIn);
    for (let k = 0; k <= 20; k++) pts.push(arcPt(rOut, lerp(tO, a0, k / 20)));
    for (let k = 0; k <= 20; k++) pts.push(arcPt(rIn, lerp(a0, tI, k / 20)));
    pts.push(P(3200, side * 180), P(3200, side * 2200), P(-1300, side * 2200));
    pts.forEach((p, i) => i ? sh.lineTo(p.x, p.y) : sh.moveTo(p.x, p.y));
    const g = new THREE.ExtrudeGeometry(sh, { depth: BANK - BED, bevelEnabled: false, curveSegments: 4 });
    g.rotateX(-PI / 2); g.translate(0, BED, 0); return g;
  }
  for (const side of [1, -1]) { const g = bankGeo(side); add(mesh(g, [bankM, quayM], { cast: false })); }
  // ---- water: one river surface whose level steps at the closed gate line (sea side / city side), plus the docks
  const NX = 220, NZ = 40, wG = new THREE.PlaneGeometry(4400, 380, NX, NZ); wG.rotateX(-PI / 2); wG.translate(800, 0, 0);
  const WP = wG.attributes.position;
  const waterM = new THREE.MeshStandardMaterial({ color: '#2d6f93', roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.92, flatShading: true, side: THREE.DoubleSide });
  const water = add(mesh(wG, waterM, { cast: false })); water.frustumCulled = false;
  const sea = add(mesh(new THREE.PlaneGeometry(6000, 9000), waterM, { rot: [-PI / 2, 0, 0], pos: [-4300, 0, 0], cast: false }));
  const flood = add(mesh(new THREE.PlaneGeometry(6000, 4400), new THREE.MeshStandardMaterial({ color: '#4f7f97', roughness: 0.25, transparent: true, opacity: 0.9 }), { rot: [-PI / 2, 0, 0], pos: [1600, 0, 0], cast: false }));
  const concreteFloor = mat('#9c9a92', { roughness: 1 });
  const dockW = [1, -1].map(side => {
    const sh = new THREE.Shape(), a0 = 114 * D2R, a1 = 182 * D2R, pz = side * PZ;
    const pt = (r, th) => [r * Math.cos(th), -(pz + side * r * Math.sin(th))];
    for (let k = 0; k <= 24; k++) { const [x, y] = pt(R + 14, lerp(a0, a1, k / 24)); k ? sh.lineTo(x, y) : sh.moveTo(x, y); }
    for (let k = 24; k >= 0; k--) { const [x, y] = pt(R - 14, lerp(a0, a1, k / 24)); sh.lineTo(x, y); }
    const g = new THREE.ShapeGeometry(sh); g.rotateX(-PI / 2);
    add(mesh(g.clone(), concreteFloor, { pos: [0, BED + 0.08, 0], cast: false }));   // dry-dock floor
    return add(mesh(g, waterM, { cast: false }));
  });
  // ---- sector gates + trusses + ball joints
  const gateM = mat('#f1f1ec', { roughness: 0.55, metalness: 0.2, side: THREE.DoubleSide, flatShading: true }), trussM = mat('#e6e6e0', { roughness: 0.5, metalness: 0.3 }), jointM = mat('#d9dcdf', { roughness: 0.35, metalness: 0.15 });
  const concrete = mat('#b9b7ae', { roughness: 0.95, flatShading: true });
  const beam = (a, b, th, m = trussM) => { const d = b.clone().sub(a), o = mesh(Box(th, th, d.length()), m); o.position.copy(a).add(b).multiplyScalar(0.5); o.lookAt(b); return o; };
  const gates = [1, -1].map(side => {
    const piv = new THREE.Group(); piv.position.set(0, 0, side * PZ); add(piv);
    const swing = new THREE.Group(); piv.add(swing);
    const lift = new THREE.Group(); swing.add(lift);
    // closed arc in pivot-local polar angle (from +x towards +z): north 180°..231.4°, south 128.6°..180°
    const th0 = side > 0 ? PI : PI - SPAN, thC = c => 90 * D2R - c;   // CylinderGeometry measures theta from +z towards +x
    const H = 22;
    for (const r of [R - 4, R + 4]) { const g = new THREE.CylinderGeometry(r, r, H, 40, 1, true, thC(th0 + SPAN), SPAN); g.translate(0, BED + H / 2, 0); lift.add(mesh(g, gateM)); }
    const top = new THREE.RingGeometry(R - 4, R + 4, 40, 1, th0, SPAN); top.rotateX(PI / 2); top.translate(0, BED + H, 0);
    lift.add(mesh(top, gateM));
    const P = (r, th, y) => V(r * Math.cos(th), y, r * Math.sin(th));
    for (const th of [th0, th0 + SPAN]) { const c = mesh(Box(8.2, H, 2), gateM); c.position.copy(P(R, th, BED + H / 2)); c.rotation.y = -th; lift.add(c); }
    // red band near the top so the gate reads at a distance
    const bandG = new THREE.CylinderGeometry(R + 4.2, R + 4.2, 2.2, 40, 1, true, thC(th0 + SPAN), SPAN); bandG.translate(0, BED + H - 3, 0);
    lift.add(mesh(bandG, mat('#d8332b', { side: THREE.DoubleSide, roughness: 0.6 }), { cast: false }));
    // truss: three main arms from the joint to the gate's back (rest on the joint, rise with the gate)
    const J = V(0, 8, 0), ths = [th0 + 0.04, th0 + SPAN / 2, th0 + SPAN - 0.04];
    ths.forEach(th => { lift.add(beam(J, P(R - 4, th, BED + H - 1), 3.2)); lift.add(beam(V(0, 2, 0), P(R - 4, th, BED + 2), 2.4)); });
    for (let k = 1; k <= 4; k++) { const f = k / 5; lift.add(beam(P(R * f, ths[0], lerp(8, BED + H - 1, f)), P(R * f, ths[2], lerp(8, BED + H - 1, f)), 1.6));
      lift.add(beam(P(R * f, ths[1], lerp(8, BED + H - 1, f)), P(R * f, ths[1], lerp(2, BED + 2, f)), 1.4)); }
    // ball joint on a pedestal (doesn't swing)
    piv.add(mesh(Box(26, BANK - BED + 4, 26), concrete, { pos: [0, (BANK + BED) / 2 + 1, 0] }));
    piv.add(mesh(new THREE.SphereGeometry(5, 20, 14), jointM, { pos: [0, 8, 0] }));
    return { piv, swing, lift, side };
  });
  // ---- a plain wall across the river, which can open as two doors hinged at the banks
  const wallM = mat('#b0aea6', { flatShading: true });
  const doors = [1, -1].map(side => { const h = new THREE.Group(); h.position.set(-420, 0, side * 180); add(h);
    h.add(mesh(Box(10, 30, 180), wallM, { pos: [0, BED + 15, -side * 90] })); return h; });
  // ---- container ship (bow to +x)
  const ship = new THREE.Group(); add(ship);
  ship.add(mesh(Box(250, 16, 40), mat('#2a2f3a', { flatShading: true }), { pos: [0, -2, 0] }));
  ship.add(mesh(Box(250.4, 4, 40.4), mat('#b3302a', { flatShading: true }), { pos: [0, -8, 0] }));
  ship.add(mesh(new THREE.CylinderGeometry(20, 20, 16, 3, 1, false, 0, PI), mat('#2a2f3a', { flatShading: true }), { pos: [125, -2, 0], rot: [0, 0, 0], scale: [1.2, 1, 1] }));
  ship.add(mesh(Box(16, 26, 38), mat('#f2f2ee', { flatShading: true }), { pos: [-108, 19, 0] }));
  ship.add(mesh(Box(10, 14, 10), mat('#2a2f3a'), { pos: [-118, 30, 0] }));
  { const cols = ['#d8332b', '#2f6fd6', '#f2b21b', '#2e9a5a', '#e8e8e2', '#7a4fc0', '#e06a1f'].map(c => C(c)), N = 18 * 6 * 4;
    const ci = new THREE.InstancedMesh(Box(12, 2.5, 2.4), mat('#ffffff', { roughness: 0.7 }), N); ci.castShadow = ci.receiveShadow = true;
    const m4 = new THREE.Matrix4(); let n = 0;
    for (let a = 0; a < 18; a++) for (let b = 0; b < 6; b++) for (let c = 0; c < 4; c++) {
      if (rnd(n, 41) < 0.12 && c === 3) { m4.makeScale(0, 0, 0); ci.setMatrixAt(n, m4); ci.setColorAt(n, cols[0]); n++; continue; }
      m4.makeTranslation(-88 + a * 12.6, 7.4 + c * 2.6, -16 + b * 6.4 + (c % 2) * 0.2); ci.setMatrixAt(n, m4.multiply(new THREE.Matrix4().makeScale(1, 1, 2.4))); ci.setColorAt(n, cols[Math.floor(rnd(n, 42) * cols.length)]); n++; }
    ship.add(ci); }
  // ---- city (east), cranes along the banks, a few houses behind the dikes, wind turbines on the coast
  const city = new THREE.Group(); add(city);
  const towerM = [mat('#c9d3dc', { flatShading: true }), mat('#8ea3b6', { flatShading: true }), mat('#e8e3d8', { flatShading: true })];
  for (let i = 0; i < 46; i++) { const x = 2300 + rnd(i, 51) * 900, z = -600 + rnd(i, 52) * 1200; if (Math.abs(z) < 200) continue; const h = 30 + 150 * rnd(i, 53) ** 2;
    city.add(mesh(Box(30 + 30 * rnd(i, 54), h, 30 + 30 * rnd(i, 55)), towerM[i % 3], { pos: [x, BANK + h / 2, z] })); }
  const craneM = mat('#2f6fd6', { flatShading: true }), craneR = mat('#d8332b', { flatShading: true });
  [[700, 1], [800, 1], [900, 1], [760, -1], [880, -1], [1000, -1], [1600, 1], [1700, -1]].forEach(([x, s], i) => {
    const g = new THREE.Group(); g.position.set(x, BANK, s * 215); add(g); const m = i % 2 ? craneM : craneR;
    for (const dx of [-8, 8]) for (const dz of [-8, 8]) g.add(mesh(Box(2, 46, 2), m, { pos: [dx, 23, dz] }));
    g.add(mesh(Box(3, 4, 90), m, { pos: [0, 48, -s * 25] })); g.add(mesh(Box(10, 6, 10), mat('#f2f2ee'), { pos: [0, 44, 0] }));
  });
  const houseM = [mat('#c96a4a', { flatShading: true }), mat('#e8e0d0', { flatShading: true })];
  for (let i = 0; i < 40; i++) { const s = i % 2 ? 1 : -1, x = 200 + rnd(i, 61) * 1400, z = s * (330 + rnd(i, 62) * 500);
    add(mesh(Box(14, 9, 10), houseM[i % 2], { pos: [x, BANK + 4.5, z], rot: [0, rnd(i, 63), 0] })); }
  const turbM = mat('#f4f4f2');
  const blades = [];
  [[-900, 520], [-1000, 650], [-1100, 780], [-950, -560], [-1080, -700]].forEach(([x, z], i) => {
    add(mesh(new THREE.CylinderGeometry(1.2, 2.2, 90, 8), turbM, { pos: [x, BANK + 45, z] }));
    const hub = new THREE.Group(); hub.position.set(x - 3, BANK + 90, z); add(hub); blades.push(hub);
    for (let k = 0; k < 3; k++) { const b = mesh(Box(1, 44, 3), turbM, { pos: [0, 22, 0] }); const p = new THREE.Group(); p.rotation.x = k * TAU / 3; p.add(b); hub.add(p); }
  });
  // ---- storm: rain + clouds; under-gate flow particles
  const rain = makeRain(1600); add(rain.mesh);
  const clouds = makeClouds([{ x: -600, y: 260, z: -500, s: 40 }, { x: 200, y: 300, z: -700, s: 50 }, { x: 900, y: 280, z: 500, s: 45 }, { x: -300, y: 240, z: 600, s: 42 }, { x: 600, y: 320, z: -300, s: 55 }]); add(clouds.mesh);
  const flow = spritePool(60, softTex, THREE.NormalBlending, '#bfe9ff'); add(flow.group);
  const capy = capybara({ scale: 1, seed: 15, hat: true }); add(capy.group);
  const SKY = { day: [C('#3b8be0'), C('#dcecf8')], storm: [C('#39414d'), C('#7d8794')] };
  const tTop = new THREE.Color(), tBot = new THREE.Color();
  const arcX = az => { const d = PZ - Math.min(PZ, Math.abs(az)); return -Math.sqrt(Math.max(0, R * R - d * d)); };   // x of the closed gate line at z
  return {
    scene: S.scene, sky: S.sky, R, PZ, BED, BANK, arcX,
    gateMid: side => { const g = gates[side > 0 ? 0 : 1]; const th = (side > 0 ? PI : PI - SPAN) + SPAN / 2; const v = V(R * Math.cos(th), 0, R * Math.sin(th)).applyAxisAngle(V(0, 1, 0), g.swing.rotation.y); return [v.x, BED + 22, v.z + side * PZ]; },
    fx: { ao: { radius: 3 }, bloom: { strength: 0.3, threshold: 1.05, radius: 0.5 } },
    update(t, st = {}) {
      const sk = clamp(st.storm ?? 0);
      tTop.copy(SKY.day[0]).lerp(SKY.storm[0], sk); tBot.copy(SKY.day[1]).lerp(SKY.storm[1], sk); S.setSky(tTop, tBot);
      S.sun.intensity = lerp(2.8, 1.1, sk); S.hemi.intensity = lerp(1.25, 1.05, sk);
      const fc = st.focus || [-150, 0]; S.sun.target.position.set(fc[0], 0, fc[1]); S.sun.position.set(fc[0] - 200, 260, fc[1] + 160);
      // gates: swing (open in the docks -> closed mid-river), float, sink
      const cl = clamp(st.close ?? 0), fl = clamp(st.float ?? 0), sn = clamp(st.sink ?? 0);
      const gk = pop(clamp(st.gates ?? 1));
      gates.forEach(g => { g.swing.rotation.y = g.side * SPAN * (1 - ease.inOut(cl)); g.lift.position.y = 3 * fl * (1 - sn) + 0.05 * Math.sin(t * 1.3 + g.side) * fl * (1 - sn);
        g.lift.visible = gk > 0.01; g.lift.scale.y = Math.max(0.01, gk); });
      // water levels: sea side / city side split at the closed gate line; docks fill
      const seaL = st.sea ?? 0, cityL = st.city ?? seaL, wv = (st.waves ?? 0.3) + sk * 1.6;
      for (let i = 0; i < WP.count; i++) { const x = WP.getX(i), z = WP.getZ(i), ax = arcX(z), k = clamp((ax - x) / 6 + 0.5);
        const lvl = lerp(cityL, seaL, k), w = wv * (0.6 * Math.sin(x * 0.03 + t * 1.4) + 0.4 * Math.sin(z * 0.05 + x * 0.012 - t * 1.1)) * lerp(0.35, 1, k);
        WP.setY(i, lvl + w); }
      WP.needsUpdate = true; wG.computeVertexNormals();
      sea.position.y = seaL;
      flood.visible = cityL > BANK + 0.2; flood.position.y = cityL;
      const dk = clamp(st.dock ?? 0); dockW.forEach(d => { d.visible = dk > 0.01; d.position.y = lerp(BED, seaL * 0 + 0, dk); });
      waterM.opacity = lerp(0.92, 0.28, clamp(st.xray ?? 0));
      // plain wall / doors
      const wk = clamp(st.wall ?? 0), dr = clamp(st.doors ?? 0);
      doors.forEach((d, i) => { d.visible = wk > 0.01; d.scale.y = Math.max(0.01, ease.out(wk)); d.position.y = 0; d.rotation.y = (i ? -1 : 1) * -dr * PI * 0.45; });
      // ship
      ship.visible = !!st.ship; if (st.ship) { ship.position.set(st.ship.x, Math.sin(t * 0.8) * 0.3 * (1 + sk * 3) + (st.ship.y ?? 0), st.ship.z ?? 0); ship.rotation.z = 0.004 * Math.sin(t * 0.7) * (1 + sk * 4); }
      blades.forEach((b, i) => b.rotation.x = t * (0.9 + sk * 1.2) + i);
      rain.update(t, { amount: sk, center: st.rainAt || [fc[0], 60, fc[1]], size: [500, 140, 500], speed: 60 });
      clouds.update(t, { opacity: lerp(0.0, 0.95, sk), color: '#5d6672', drift: 2 });
      // water rushing under floating gates (xray shots)
      const fw = clamp(st.flow ?? 0);
      flow.list.forEach((s, i) => { s.visible = fw > 0.01; if (!s.visible) return; const u = (t * 0.35 + rnd(i, 71)) % 1, zz = lerp(20, 170, rnd(i, 72));
        s.position.set(arcX(zz) - 60 + u * 120, BED + 1 + 1.6 * rnd(i, 73), zz); s.scale.setScalar(7); s.material.opacity = fw * Math.sin(PI * u); });
      const cp = st.capy; capy.group.visible = !!cp;
      if (cp) { capy.group.position.set(cp.x ?? 0, cp.y ?? BANK, cp.z ?? 0); capy.group.rotation.y = cp.ry ?? 0; capy.group.scale.setScalar(cp.s ?? 1); capy.update(t, { mood: cp.mood || 'calm', walk: cp.walk || 0, lookUp: cp.lookUp || 0 }); }
    },
  };
}
