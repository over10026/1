// Heat sets for the wet-bulb episode: a city street in a humid heat wave that can go dark in a blackout (heatCitySet),
// and a macro close-up of skin where sweat either evaporates or just pools and drips (skinSet). 1 unit = 1 m (city), 1 mm (skin).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { TAU, clamp, lerp, rnd, ease, renderer } from './core3d.js';
import { C, mat, mesh, canvasTex, softTex, makeScene, spritePool, capybara } from './kit.js';

const PI = Math.PI;
const Box = (x, y, z) => new THREE.BoxGeometry(x, y, z);

// ---------------------------------------------------------------- facades: one window grid per palette (window every 3 m x 3.2 m)
function facadeTex(wall, frame, glass, seed, lit) {
  return canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = lit ? '#000' : wall; c.fillRect(0, 0, w, h);
    if (!lit) { c.fillStyle = 'rgba(0,0,0,0.06)'; c.fillRect(0, h * 0.86, w, h * 0.14); }
    const on = lit ? rnd(seed, 9) < 0.62 : true;
    if (!on) return;
    c.fillStyle = lit ? `hsl(${34 + 10 * rnd(seed, 3)},90%,${55 + 15 * rnd(seed, 4)}%)` : frame; c.fillRect(w * 0.24, h * 0.2, w * 0.52, h * 0.56);
    if (!lit) { c.fillStyle = glass; c.fillRect(w * 0.28, h * 0.24, w * 0.44, h * 0.48); c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(w * 0.28, h * 0.24, w * 0.16, h * 0.48); }
    else { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(w * 0.49, h * 0.2, w * 0.02, h * 0.56); }
  });
}
const PALETTES = [['#e9c9a4', '#f6efe4', '#4b6d8c'], ['#d98f6d', '#f3e3d0', '#3f5f7c'], ['#efe2c6', '#ffffff', '#56738f'], ['#bfc9cf', '#f1f1ee', '#3d5872'], ['#e6b48a', '#fff4e4', '#465f78'], ['#cfb5a0', '#efe6da', '#4a6680']];

// LED sign: a CanvasTexture redrawn only when its text changes
function ledSign() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  let last = '';
  return {
    tex,
    set(big, small, color = '#7dff7a') {
      const key = big + '|' + small + '|' + color; if (key === last) return; last = key;
      const c = cv.getContext('2d'); c.fillStyle = '#050805'; c.fillRect(0, 0, 512, 256);
      c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '900 150px Inter, sans-serif'; c.fillText(big, 256, 112);
      c.font = '800 44px Inter, sans-serif'; c.fillText(small, 256, 218);
      tex.needsUpdate = true;
    },
  };
}

// ================================================================ CITY STREET IN A HEAT WAVE
// Street along x (road z ±5, pavements to ±8), apartment blocks both sides, a pharmacy sign at PHARMA, a capybara.
// st: { haze 0..1 (humid white-orange air), night 0..1, power 0..1 (share of blocks still lit; 1 = all),
//       sign: {big, small, color}, capy: {pos, rotY, mood, lookUp}, sun 0..1 }
export function heatCitySet() {
  const S = makeScene({ top: '#8fbfe0', bottom: '#f2dcb8', fog: [60, 300], hemi: ['#fff4e2', '#6b5a48', 1.0],
    sun: { color: '#fff0d0', intensity: 2.8, pos: [-30, 70, 26], shadow: 60 } });
  const add = m => (S.scene.add(m), m);
  add(mesh(new THREE.PlaneGeometry(1200, 1200), mat('#9a8b74'), { rot: [-PI / 2, 0, 0], cast: false }));
  add(mesh(new THREE.PlaneGeometry(400, 10), mat('#3a3a40', { roughness: 0.75 }), { rot: [-PI / 2, 0, 0], pos: [0, 0.01, 0], cast: false }));
  for (const s of [-1, 1]) add(mesh(Box(400, 0.16, 3), mat('#cfc7b8'), { pos: [0, 0.08, s * 6.5], cast: false }));
  for (let x = -200; x < 200; x += 6) add(mesh(Box(3, 0.02, 0.16), mat('#f2efe6'), { pos: [x, 0.02, 0], cast: false }));
  // apartment blocks
  const blocks = [], acPos = [];
  let bi = 0;
  for (const side of [-1, 1]) for (let x = -96; x < 96;) {
    const w = 9 + 7 * rnd(bi, 1), h = 12 + Math.round(6 * rnd(bi, 2)) * 3.2, d = 14, pal = PALETTES[bi % PALETTES.length];
    const rx = Math.max(1, Math.round(w / 3)), ry = Math.max(1, Math.round(h / 3.2));
    const day = facadeTex(...pal, bi, false).clone(), lit = facadeTex(...pal, bi, true).clone();
    for (const tx of [day, lit]) { tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(rx, ry); tx.needsUpdate = true; }
    const m = new THREE.MeshStandardMaterial({ map: day, emissiveMap: lit, emissive: C('#ffd9a0'), emissiveIntensity: 0, roughness: 0.85 });
    const b = add(mesh(Box(w, h, d), m, { pos: [x + w / 2, h / 2, side * (8 + d / 2)] }));
    add(mesh(Box(w + 0.3, 0.5, d + 0.3), mat(pal[1]), { pos: [x + w / 2, h + 0.25, side * (8 + d / 2)] }));
    // ground-floor shopfront band
    add(mesh(Box(w - 0.4, 3.2, 0.1), mat('#2c3440', { roughness: 0.3 }), { pos: [x + w / 2, 1.8, side * 8.02], cast: false }));
    blocks.push({ m, rank: rnd(bi, 7), x: x + w / 2 });
    for (let r = 1; r < ry; r++) for (let k = 0; k < rx; k++) if (rnd(bi * 97 + r * 13 + k, 8) < 0.3) acPos.push([x + (k + 0.5) * w / rx + 0.9, (r + 0.25) * h / ry, side * (8 - 0.3)]);
    x += w + 0.6; bi++;
  }
  // AC units hanging off the facades (instanced boxes + dark fan discs)
  const acBox = new THREE.InstancedMesh(Box(0.9, 0.62, 0.5), mat('#e7e7e2', { roughness: 0.6 }), acPos.length);
  const acFan = new THREE.InstancedMesh(new THREE.CircleGeometry(0.22, 12), mat('#3a3d42'), acPos.length);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion();
  acPos.forEach(([x, y, z], i) => {
    acBox.setMatrixAt(i, M.compose(new THREE.Vector3(x, y, z), Q.identity(), new THREE.Vector3(1, 1, 1)));
    const f = Math.sign(z) * -1;
    acFan.setMatrixAt(i, M.compose(new THREE.Vector3(x + 0.12, y, z + f * 0.26), Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), f > 0 ? 0 : PI), new THREE.Vector3(1, 1, 1)));
  });
  acBox.castShadow = true; add(acBox); add(acFan);
  // pharmacy: green cross + LED temperature panel on the near (z < 0) side
  const PHARMA = [4, 0, -8];
  const crossM = new THREE.MeshBasicMaterial({ color: C('#21e05a').multiplyScalar(1.8) });
  const cross = new THREE.Group(); cross.position.set(PHARMA[0] - 2.4, 4.6, -7.4);
  cross.add(mesh(Box(1.5, 0.5, 0.2), crossM, { cast: false }), mesh(Box(0.5, 1.5, 0.2), crossM, { cast: false }));
  cross.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 5), mat('#444'), { pos: [0, 0, -0.35], rot: [PI / 2, 0, 0] }));
  add(cross);
  const sign = ledSign(); sign.set('46°', 'AIR TEMP');
  const signMat = new THREE.MeshBasicMaterial({ map: sign.tex, color: C('#ffffff').multiplyScalar(1.6), toneMapped: true });
  const panel = add(mesh(new THREE.PlaneGeometry(2.4, 1.2), signMat, { pos: [PHARMA[0], 4.6, -7.85], cast: false, receive: false }));
  add(mesh(Box(2.6, 1.4, 0.12), mat('#1d1f22'), { pos: [PHARMA[0], 4.6, -7.93] }));
  // street lamps, parked cars, a few dusty trees
  const lampMat = new THREE.MeshBasicMaterial({ color: C('#ffd59a') });
  const lamps = [];
  for (let x = -84; x <= 84; x += 21) for (const s of [-1, 1]) {
    add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 7, 6), mat('#4a4d52'), { pos: [x + s * 5, 3.5, s * 5.6] }));
    add(mesh(Box(1.6, 0.1, 0.12), mat('#4a4d52'), { pos: [x + s * 5, 7, s * 5.0], rot: [0, PI / 2, 0] }));
    lamps.push(add(mesh(Box(0.5, 0.14, 0.3), lampMat, { pos: [x + s * 5, 6.92, s * 4.3], cast: false })));
  }
  const carCols = ['#d8d8d4', '#2f6fd6', '#c0392b', '#e8c341', '#3d3f45', '#f2f2ee'];
  for (let i = 0; i < 16; i++) {
    const s = i % 2 ? 1 : -1, x = -80 + i * 10.5 + rnd(i, 2) * 3; if (Math.abs(x - PHARMA[0]) < 5 && s < 0) continue;
    const g = new THREE.Group(), cm = mat(carCols[i % carCols.length], { roughness: 0.35, metalness: 0.2 });
    g.add(mesh(Box(4.2, 0.8, 1.8), cm, { pos: [0, 0.7, 0] }), mesh(Box(2.4, 0.7, 1.6), cm, { pos: [-0.3, 1.4, 0] }));
    g.add(mesh(Box(2.3, 0.55, 1.65), mat('#28323c', { roughness: 0.15 }), { pos: [-0.3, 1.42, 0] }));
    for (const [wx, wz] of [[1.3, 0.85], [-1.3, 0.85], [1.3, -0.85], [-1.3, -0.85]]) g.add(mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.25, 12), mat('#1b1b1d'), { pos: [wx, 0.36, wz], rot: [PI / 2, 0, 0] }));
    g.position.set(x, 0, s * 3.9); add(g);
  }
  const leaf = mat('#7f8f4a', { flatShading: true }), trunk = mat('#6b5240');
  for (let i = 0; i < 10; i++) {
    const s = i % 2 ? 1 : -1, x = -70 + i * 15 + 4;
    add(mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.2, 6), trunk, { pos: [x, 1.6, s * 6.6] }));
    add(mesh(new THREE.IcosahedronGeometry(1.7, 0), leaf, { pos: [x, 4.0, s * 6.6], scale: [1, 0.8, 1] }));
  }
  // capybara mascot
  const capy = capybara({ scale: 0.8, seed: 6 }); add(capy.group);
  const DAY = { top: C('#8fbfe0'), bot: C('#f2dcb8') }, HAZE = { top: C('#e6d6bd'), bot: C('#fff0d6') }, NIGHT = { top: C('#050a1c'), bot: C('#1a1f33') };
  const tt = new THREE.Color(), tb = new THREE.Color();
  const fog0 = S.scene.fog;
  return {
    scene: S.scene, sky: S.sky, PHARMA, capy, blocks,
    fx: { ao: { radius: 1.6 }, bloom: { strength: 0.5, threshold: 1.0 } },
    update(t, st = {}) {
      const hz = clamp(st.haze ?? 0), nt = clamp(st.night ?? 0), pw = st.power ?? 1;
      tt.copy(DAY.top).lerp(HAZE.top, hz).lerp(NIGHT.top, nt); tb.copy(DAY.bot).lerp(HAZE.bot, hz).lerp(NIGHT.bot, nt);
      S.setSky(tt, tb); fog0.near = lerp(60, 14, hz * (1 - nt)); fog0.far = lerp(300, 170, hz * (1 - nt));
      S.sun.intensity = 2.8 * (1 - nt) * (st.sun ?? 1); S.hemi.intensity = lerp(1.0, 0.18, nt) + 0.25 * hz * (1 - nt);
      S.sun.color.set('#fff0d0').lerp(C('#ffd6a0'), hz);
      const lit = nt * (st.lights ?? 1);
      blocks.forEach(b => { b.m.emissiveIntensity = (b.rank < pw ? 1.4 : 0) * lit; });
      lamps.forEach((l, i) => { l.visible = lit > 0.05 && (rnd(i, 3) < pw); });
      const sg = st.sign; if (sg) sign.set(sg.big, sg.small, sg.color);
      signMat.color.setScalar(pw > 0.5 || nt < 0.5 ? 1.6 : 0); crossM.color.set('#21e05a').multiplyScalar(pw > 0.5 || nt < 0.5 ? 1.8 : 0);
      const cp = st.capy; capy.group.visible = !!cp;
      if (cp) { capy.group.position.set(...cp.pos); capy.group.rotation.y = cp.rotY ?? 0; capy.update(t, { mood: cp.mood || 'calm', blink: true, lookUp: cp.lookUp ?? 0 }); }
    },
  };
}

// ================================================================ SKIN MACRO (1 unit = 1 mm)
// A patch of skin with sweat beads. st: { evap 0..1 (vapour leaving + beads shrinking), grow 0..1 (beads swell),
//   drip (seconds since big beads started sliding down; 0 = none), heat 0..1 (orange heat leaving with the vapour) }
let envTex = null;
export function skinSet() {
  const S = makeScene({ top: '#2a1410', bottom: '#4a2a20', fog: null, hemi: ['#ffe2cc', '#3a1c14', 0.7], sun: { color: '#fff1e0', intensity: 2.2, pos: [3, 8, 6], shadow: 0 } });
  const add = m => (S.scene.add(m), m);
  if (!envTex) envTex = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const rim = new THREE.DirectionalLight('#ffb38a', 1.6); rim.position.set(-6, 3, -4); add(rim);
  // skin: a gently curved sheet with pores and fine creases in a bump map
  const bump = canvasTex(1024, 1024, (c, w, h) => {
    c.fillStyle = '#808080'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(40,40,40,0.5)'; c.lineWidth = 3;
    for (let i = 0; i < 70; i++) { c.beginPath(); let x = rnd(i, 1) * w, y = rnd(i, 2) * h, a = rnd(i, 3) * PI; c.moveTo(x, y); for (let k = 0; k < 6; k++) { a += (rnd(i * 9 + k, 4) - 0.5) * 0.6; x += Math.cos(a) * 40; y += Math.sin(a) * 40; c.lineTo(x, y); } c.stroke(); }
    for (let i = 0; i < 900; i++) { c.fillStyle = 'rgba(20,20,20,0.75)'; c.beginPath(); c.arc(rnd(i, 5) * w, rnd(i, 6) * h, 2 + 3 * rnd(i, 7), 0, TAU); c.fill(); }
    for (let i = 0; i < 3000; i++) { c.fillStyle = `rgba(${rnd(i, 8) < 0.5 ? '255,255,255' : '0,0,0'},0.12)`; c.fillRect(rnd(i, 9) * w, rnd(i, 10) * h, 3, 3); }
  });
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.set(2, 2);
  const g = new THREE.PlaneGeometry(14, 14, 120, 120), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, -0.025 * (x * x) + 0.08 * Math.sin(x * 0.9 + y * 0.4)); }
  g.computeVertexNormals();
  const skin = add(mesh(g, new THREE.MeshStandardMaterial({ color: '#d79a7a', roughness: 0.55, bumpMap: bump, bumpScale: 1.4, emissive: C('#5a1c10'), emissiveIntensity: 0.35 }), { cast: false }));
  const surf = (x, y) => -0.025 * x * x + 0.08 * Math.sin(x * 0.9 + y * 0.4);
  // sweat beads: squashed spheres, glassy
  const dropMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.04, metalness: 0, transmission: 1, thickness: 0.5, ior: 1.33, envMap: envTex, envMapIntensity: 0.55, specularIntensity: 1 });
  const NB = 46, beads = [];
  const dg = new THREE.SphereGeometry(1, 24, 14);
  for (let i = 0; i < NB; i++) {
    const r = 0.12 + 0.32 * rnd(i, 1) ** 1.5, x = (rnd(i, 2) - 0.5) * 9, y = (rnd(i, 3) - 0.5) * 11;
    const m = add(mesh(dg, dropMat, { cast: false })); m.userData.noAO = true;
    beads.push({ m, r, x, y, v: 0.6 + 1.4 * rnd(i, 4) });
  }
  // vapour (white, soft) and heat (orange, additive) leaving the skin
  const vap = spritePool(90, softTex, THREE.NormalBlending, '#ffffff'); add(vap.group);
  const hot = spritePool(60, softTex, THREE.AdditiveBlending, '#ff8a3d'); add(hot.group);
  [...vap.list, ...hot.list].forEach(s => { s.userData.noAO = true; });
  return {
    scene: S.scene, sky: S.sky, fx: { ao: false, bloom: { strength: 0.35, threshold: 1.1, radius: 0.4 } },
    update(t, st = {}) {
      const ev = clamp(st.evap ?? 0), gr = clamp(st.grow ?? 0), dr = Math.max(0, st.drip ?? 0), ht = clamp(st.heat ?? ev);
      beads.forEach((b, i) => {
        const sz = b.r * (1 - 0.55 * ev * (0.5 + 0.5 * Math.sin(t * 2 + i))) * (1 + 0.9 * gr * (0.4 + rnd(i, 6)));
        const fall = Math.max(0, sz - 0.4) * b.v * dr * 1.6;
        const y = b.y - fall, x = b.x + 0.15 * Math.sin(y * 1.3 + i);
        b.m.position.set(x, y, surf(x, y) + sz * 0.25); b.m.scale.set(sz, sz * (1 + 0.6 * Math.min(1, fall)), sz * 0.45);
      });
      vap.list.forEach((s, i) => {
        const life = 2.2, ph = ((t * 0.8 + rnd(i, 1) * life) % life) / life, b = beads[i % NB];
        s.visible = ev > 0.02;
        s.position.set(b.x + (rnd(i, 2) - 0.5) * 0.6 + Math.sin(t + i) * 0.2 * ph, b.y + ph * 0.5, surf(b.x, b.y) + 0.2 + ph * 3.2);
        s.scale.setScalar(0.8 + 2.6 * ph); s.material.opacity = ev * 0.12 * Math.sin(PI * ph);
      });
      hot.list.forEach((s, i) => {
        const life = 1.8, ph = ((t * 0.9 + rnd(i, 3) * life) % life) / life, b = beads[(i * 7) % NB];
        s.visible = ht > 0.02;
        s.position.set(b.x + (rnd(i, 4) - 0.5) * 0.4, b.y + ph * 0.3, surf(b.x, b.y) + 0.1 + ph * 2.4);
        s.scale.setScalar(0.5 + 1.2 * ph); s.material.opacity = ht * 0.16 * Math.sin(PI * ph);
      });
      skin.material.emissiveIntensity = 0.35 + 0.35 * (st.flush ?? 0);
    },
  };
}
