// "What if the Amazon never got rain again?" in the low-poly 3D + flat cartoon style.
// Sets are three.js scenes; characters, faces and callouts are 2D, drawn over the render at projected points.
// Every shot is keyed to a spoken word, so the cut list follows whatever voiceover is aligned.
import * as THREE from 'three';
import { run, wt, we, BEAT, TIM, camera, project, place, ctx, W, H, clamp, lerp, prog, ease, pulse, rnd, noise, TAU, FONT } from '/engine3d/core3d.js';
import { person, decalFace, dolphin, callout, emoji, followButton, heatLines } from '/engine3d/toon.js';
import { C, canvasTex, softTex, makeScene, mat, mesh, makeForest, heroTree, makeRain, makeClouds, makeFire, makeSmoke, makeVapor, makeStream } from '/engine3d/kit.js';

await Promise.all(['900 60px Inter', '800 60px Inter', '700 40px Inter'].map(f => document.fonts.load(f)));

const PI = Math.PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const at = (b, w, n = 0, off = 0) => () => wt(b, w, n) + off;
const bs = (b, off = 0) => () => BEAT[b].start + off;
const beatEnd = id => { const i = TIM.beats.findIndex(b => b.id === id); return i + 1 < TIM.beats.length ? TIM.beats[i + 1].start : TIM.duration; };

// map data (lon, lat)
const SA = [[-77.3, 8.7], [-75.5, 10.5], [-74.2, 11.3], [-71.7, 12.4], [-71.5, 11.0], [-70.0, 12.0], [-68.2, 10.5], [-66.0, 10.6],
  [-64.0, 10.7], [-61.9, 10.7], [-60.8, 8.6], [-58.2, 6.8], [-55.2, 5.9], [-52.3, 4.9], [-51.6, 4.2], [-50.0, 1.8],
  [-50.2, 0.0], [-48.5, -1.4], [-44.3, -2.5], [-41.8, -2.9], [-38.5, -3.7], [-35.2, -5.5], [-34.8, -7.1], [-35.7, -9.6],
  [-38.5, -13.0], [-39.0, -15.0], [-39.7, -19.0], [-40.3, -20.3], [-42.0, -22.9], [-44.5, -23.3], [-46.3, -24.0], [-48.5, -26.0],
  [-48.6, -28.5], [-50.3, -31.0], [-52.1, -32.2], [-53.4, -33.7], [-54.9, -34.9], [-56.2, -34.9], [-57.8, -34.4], [-58.4, -34.6],
  [-57.3, -36.3], [-56.7, -36.4], [-57.5, -38.0], [-61.0, -38.9], [-62.3, -38.8], [-62.0, -40.5], [-65.0, -40.8], [-63.6, -42.5],
  [-65.0, -43.3], [-67.5, -45.9], [-65.8, -47.1], [-68.0, -50.0], [-68.4, -52.3], [-66.0, -54.8], [-67.3, -55.9], [-70.0, -55.0],
  [-72.5, -53.5], [-74.8, -51.5], [-75.5, -47.5], [-74.0, -44.0], [-73.8, -41.8], [-73.5, -39.0], [-73.2, -37.0], [-71.6, -33.0],
  [-71.3, -29.9], [-70.8, -27.1], [-70.4, -23.6], [-70.2, -20.2], [-70.3, -18.4], [-71.3, -17.6], [-75.1, -15.4], [-76.2, -13.7],
  [-77.1, -12.0], [-79.0, -8.1], [-81.3, -4.7], [-80.4, -3.4], [-80.9, -2.2], [-80.7, -0.9], [-79.6, 1.0], [-78.8, 1.8],
  [-77.4, 3.9], [-77.5, 6.5], [-77.9, 7.2]];
const AMAZONIA = [[-76, 3], [-72, 4], [-67, 4.5], [-62, 4], [-58, 3], [-54, 2], [-51, 1], [-49, -1.5], [-46, -3], [-47, -6.5],
  [-50, -9.5], [-53, -12], [-58, -13.5], [-63, -14.5], [-67, -14.5], [-70, -13], [-73, -10], [-75.5, -7], [-77, -4], [-77.5, 0]];
const AMAZON_R = [[-77.5, -4.5], [-73.5, -4.0], [-70, -3.8], [-66, -3.3], [-63, -3.4], [-60, -3.1], [-57, -2.6], [-54.5, -2.2], [-52.5, -1.6], [-50.5, -0.6], [-49.5, -0.2]];
const SKY_MAIN = [[-33, 1.5], [-42, -0.5], [-50, -2], [-58, -3.5], [-65, -5], [-71, -7.5], [-73.5, -11.5], [-70.5, -15.5], [-65, -18.5], [-59, -21], [-53, -22.8], [-47.5, -23.5]];
const SKY_BRANCH = [[-65, -18.5], [-62.5, -23.5], [-60.5, -28.5], [-58.6, -33.8]];
const CITIES = [[-46.6, -23.5], [-43.2, -22.9], [-58.4, -34.6], [-57.6, -25.3]];
const FARMS = [[-52.5, -19.5], [-55.5, -28.5], [-61.5, -31.5], [-49.5, -16.5]];

// ---------------------------------------------------------------- characters (2D)
const RANGER = { skin: '#f3c9a0', hair: '#5a3a22', hairStyle: 'short', hat: 'safari', top: { type: 'vest', color: '#d8c08a', vest: '#6f8f4e' } };
const RANGER_OLD = { ...RANGER, hair: '#d4d4d4', mustache: '#dcdcdc', brow: '#b8b8b8', phase: 1.3 };
const FISHER = { skin: '#c98f63', hair: '#2b1d14', hat: 'cap', capColor: '#d9483b', top: { type: 'shirt', color: '#3b7fc4' }, phase: 2 };
const FARMER = { skin: '#e8b48a', hair: '#7a4a25', hat: 'straw', mustache: '#7a4a25', top: { type: 'overalls', color: '#3d63a8', shirt: '#e9d8b0' }, phase: 3 };
const WORKER = { skin: '#8d5a3b', hair: '#1b1410', hairStyle: 'short', glasses: true, top: { type: 'suit', color: '#2c3e57', tie: '#d94a4a' }, phase: 4 };

function actor(p, h, spec, pose, t) { const q = place(p, h); if (q) person(q.x, q.y, q.h, spec, pose, t); return q; }

// ---------------------------------------------------------------- shared helpers
const SKY = {
  sun: ['#3d9be0', '#cfefff', 2.4, 1.15], rain: ['#5d6b7a', '#b9c2cb', 0.75, 0.95], hot: ['#4fa0d8', '#f4dfae', 2.8, 1.15],
  smoke: ['#5a4038', '#d98a50', 1.3, 0.8], dusk: ['#d9824a', '#ffd9a0', 2.0, 1.0], studio: ['#a8d8f0', '#eef8fd', 2.2, 1.25],
};
const _t = new THREE.Color(), _b = new THREE.Color(), _x = new THREE.Color(), _f = new THREE.Vector3();
function sky(S, a = 'sun', b = a, k = 0) {
  const A = SKY[a], B = SKY[b];
  _t.set(A[0]).lerp(_x.set(B[0]), k); _b.set(A[1]).lerp(_x.set(B[1]), k);
  S.setSky(_t, _b);
  S.sun.intensity = lerp(A[2], B[2], k); S.hemi.intensity = lerp(A[3], B[3], k);
}
function aimSun(S, c, off = [30, 55, 25]) { S.sun.target.position.set(c[0], c[1], c[2]); S.sun.position.set(c[0] + off[0], c[1] + off[1], c[2] + off[2]); }
function ahead(dist) { camera.getWorldDirection(_f); return [camera.position.x + _f.x * dist, camera.position.y + _f.y * dist, camera.position.z + _f.z * dist]; }

// curved ribbon along x = cx(z) (rivers, mud beds)
function ribbon(cx, z0, z1, half, y, step = 2, vScale = 1) {
  const pos = [], uv = [], idx = [];
  let i = 0;
  for (let z = z0; z <= z1 + 1e-6; z += step, i++) {
    const x = cx(z);
    pos.push(x - half, y, z, x + half, y, z);
    uv.push(0, z / vScale, 1, z / vScale);
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function rain2D(t, a, seed = 0) {
  if (a <= 0) return;
  ctx.save(); ctx.strokeStyle = `rgba(225,235,255,${0.5 * a})`; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
  for (let i = 0; i < 80; i++) {
    const sp = 2600 * (0.8 + 0.4 * rnd(i, 9 + seed));
    const y = ((rnd(i, 8 + seed) * (H + 300) + t * sp) % (H + 300)) - 150, x = rnd(i, 7 + seed) * (W + 200) - 100 - y * 0.12;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 10, y + 80); ctx.stroke();
  }
  ctx.restore();
}
function glow2D(rgb, a, cx = W / 2, cy = H * 0.95, r = H * 0.95) {
  if (a <= 0) return;
  const g = ctx.createRadialGradient(cx, cy, 50, cx, cy, r);
  g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
const fmt = n => Math.round(n).toLocaleString('en-US');

// ================================================================ FOREST
const riverX = z => 18 + 9 * Math.sin(z / 22);
const R = [2, 0, 1]; // where the ranger stands
function forestSet() {
  const S = makeScene({ fog: [90, 360], sun: { color: '#fff1d6', intensity: 2.4, pos: [35, 60, 30], shadow: 50 } });
  const groundMat = mat('#4a8a36');
  S.scene.add(mesh(new THREE.PlaneGeometry(1400, 1400), groundMat, { rot: [-PI / 2, 0, 0], cast: false }));
  const waterMat = mat('#3d8fd0', { roughness: 0.22, metalness: 0.05 });
  S.scene.add(mesh(ribbon(riverX, -400, 80, 4.4, 0.06), waterMat, { cast: false }));
  const keep = (x, z) => Math.abs(x - riverX(z)) > 7.5 && Math.hypot(x + 2, z + 3) > 12.5 && !(z > -10 && Math.abs(x) < 20);
  const forest = makeForest({ n: 1000, area: [-100, 100, -200, 16], keep, seed: 3, h: [5, 8.5], scale: 1.35 });
  S.scene.add(forest.group);
  const hero = heroTree(-7, -6, 1);
  S.scene.add(hero.group);
  const rain = makeRain(1700); S.scene.add(rain.mesh);
  const clouds = makeClouds(Array.from({ length: 30 }, (_, i) => ({ x: lerp(-160, 160, rnd(i, 51)), y: 62 + 14 * rnd(i, 52), z: lerp(-260, 40, rnd(i, 53)), s: 5 + 4 * rnd(i, 54) })));
  S.scene.add(clouds.mesh);
  const spots = forest.trees.filter(tr => tr.z < -12 && tr.z > -75 && Math.abs(tr.x) < 62).filter((_, i) => i % 2 === 0).slice(0, 60)
    .map(tr => ({ x: tr.x, y: tr.h + 0.6, z: tr.z, s: 1.5 }));
  const fire = makeFire(spots); S.scene.add(fire.group);
  const smoke = makeSmoke(spots.filter((_, i) => i % 6 === 0).map(s => [s.x, s.y + 2, s.z]), 9, '#3d342f');
  S.scene.add(smoke.group);
  const vapOrigins = [hero.top.map((v, i) => (i === 1 ? v + 2.5 : v)), ...forest.trees.filter(tr => Math.abs(tr.x) < 45 && tr.z < -12 && tr.z > -45).slice(0, 16).map(tr => [tr.x, tr.h + 2.5, tr.z])];
  const vapor = makeVapor(vapOrigins, 7); S.scene.add(vapor.group);
  const skyRiver = makeStream([V(-130, 24, -40), V(-60, 27, -62), V(0, 25, -72), V(60, 28, -95), V(130, 26, -125)], 1100, { size: 1.7, width: 10, color: '#cfefff', seed: 7 });
  S.scene.add(skyRiver.points);
  const G0 = C('#4a8a36'), GD = C('#a08b52'), GB = C('#3b3029'), L0 = C('#3c9a40'), LD = C('#9b7a3a');
  return {
    scene: S.scene, sky: S.sky, hero, forest,
    update(t, st) {
      sky(S, st.sky || 'sun', st.sky2 || st.sky || 'sun', st.skyK || 0);
      aimSun(S, st.sunAt || [0, 0, -10], [35, 60, 30]);
      const dry = st.dry || 0, burnt = st.burnt || 0;
      forest.setState({ dry, burnt, leaf: st.leaf || 0 });
      groundMat.color.copy(G0).lerp(GD, dry).lerp(GB, burnt);
      hero.leafMat.color.copy(L0).lerp(LD, st.heroDry ?? dry);
      hero.group.position.x = st.shiver ? Math.sin(t * 55) * 0.05 * st.shiver : 0;
      rain.update(t, { amount: st.rain || 0, freezeT: st.freezeT ?? Infinity, center: ahead(14), size: [44, 30, 44] });
      clouds.update(t, { opacity: st.clouds ?? 0, color: st.cloudColor || '#ffffff', drift: 0.8, offset: [0, st.cloudY || 0, 0] });
      fire.update(t, { fire: st.fire || 0, fireT: st.fireT || 0, spread: st.spread ?? 1, range: [-62, 62], lightPos: [0, 8, -20] });
      smoke.update(t, { amount: st.smoke || 0, rise: 38, spreadR: 14, wind: 8, rate: 0.16 });
      vapor.update(t, { amount: st.vapor || 0, rise: 14, size: 3.6 });
      skyRiver.update(t, { amount: st.stream || 0, reveal: st.streamReveal ?? 1, speed: 0.05 });
    },
  };
}

// ================================================================ SOIL DIORAMA
function dioramaSet() {
  const S = makeScene({ top: '#a8d8f0', bottom: '#eef8fd', fog: null, hemi: ['#ffffff', '#8a7a6a', 1.3], sun: { color: '#fff4e0', intensity: 2.2, pos: [12, 30, 22], shadow: 16 } });
  const g = new THREE.Group(); S.scene.add(g);
  g.add(mesh(new THREE.BoxGeometry(10, 7, 5), mat('#8a5a35'), { pos: [0, -3.5, 0] }));
  g.add(mesh(new THREE.BoxGeometry(10.3, 0.7, 5.3), mat('#4fa043', { flatShading: true }), { pos: [0, 0.15, 0] }));
  g.add(mesh(new THREE.PlaneGeometry(10, 1.3), mat('#6d4428'), { pos: [0, -0.85, 2.51], cast: false }));
  const waterMat = mat('#4aa3e8', { roughness: 0.3, emissive: '#1d5f9a', emissiveIntensity: 0.3 });
  const water = mesh(new THREE.PlaneGeometry(9.7, 1), waterMat, { pos: [0, 0, 2.52], cast: false });
  g.add(water);
  const rootMat = mat('#4a2e17');
  const TX = [-3.2, 0.2, 3.4], leafMat = mat('#3fa043', { flatShading: true });
  const rootCurves = [];
  TX.forEach((x, i) => {
    g.add(mesh(new THREE.CylinderGeometry(0.22, 0.32, 3.2, 8), mat('#6e4628'), { pos: [x, 1.9, 0.6] }));
    [[0, 4.3, 0, 1.4], [-0.9, 3.8, 0.3, 1.0], [0.9, 3.9, -0.2, 1.05], [0.1, 5.0, -0.3, 0.9]].forEach(([bx, by, bz, r]) =>
      g.add(mesh(new THREE.IcosahedronGeometry(r * (0.9 + 0.2 * rnd(i, 3)), 1), leafMat, { pos: [x + bx, by, 0.6 + bz] })));
    [-1, 0, 1].forEach((s, j) => {
      const pts = [[x, -0.25], [x + s * 0.35, -1.5], [x + s * 0.75 + 0.15 * s, -3.2 - 0.25 * j], [x + s * 0.95 + 0.2 * (rnd(i, j + 5) - 0.5), -5.4 + 0.5 * rnd(i, j)]].map(([a, b]) => V(a, b, 2.56));
      const c = new THREE.CatmullRomCurve3(pts); rootCurves.push(c);
      g.add(mesh(new THREE.TubeGeometry(c, 24, 0.12, 6), rootMat, { cast: false }));
    });
  });
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 10, 8), mat('#8fd0ff', { emissive: '#2a7fd0', emissiveIntensity: 0.5 }), 45);
  g.add(drops);
  const m4 = new THREE.Matrix4(), pv = new THREE.Vector3();
  return {
    scene: S.scene, sky: S.sky,
    level: () => -6.9 + water.scale.y,
    update(t, st) {
      const h = 0.05 + 3.6 * (st.level ?? 1);
      water.scale.y = h; water.position.y = -6.9 + h / 2;
      const n = st.drink ? 45 : 0;
      drops.count = n; drops.visible = n > 0;
      for (let i = 0; i < n; i++) {
        const c = rootCurves[i % rootCurves.length], u = (t * 0.7 + rnd(i, 3)) % 1;
        c.getPointAt(1 - u, pv); pv.z += 0.1;
        const s = Math.sin(PI * u) * 1.2;
        m4.makeScale(s, s, s).setPosition(pv); drops.setMatrixAt(i, m4);
      }
      drops.instanceMatrix.needsUpdate = true;
    },
  };
}

// ================================================================ LEAF (macro)
function leafSet() {
  const S = makeScene({ top: '#9bd47a', bottom: '#e6f7d6', fog: null, sun: { color: '#fffbe8', intensity: 2.0, pos: [8, 20, 12], shadow: 14 } });
  const tex = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#3f9a3a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1100; i++) {
      g.fillStyle = rnd(i, 1) > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,40,0,0.07)';
      g.beginPath(); g.ellipse(rnd(i, 2) * w, rnd(i, 3) * h, 16 + rnd(i, 4) * 14, 11 + rnd(i, 5) * 9, rnd(i, 6) * 3, 0, TAU); g.fill();
    }
    g.strokeStyle = 'rgba(190,240,150,0.5)'; g.lineCap = 'round';
    g.lineWidth = 30; g.beginPath(); g.moveTo(w * 0.5, h); g.lineTo(w * 0.5, 0); g.stroke();
    g.lineWidth = 11;
    for (let i = 0; i < 6; i++) {
      const y = h * (0.04 + i * 0.17);
      g.beginPath(); g.moveTo(w * 0.5, y + 130); g.quadraticCurveTo(w * 0.3, y + 50, 0, y);
      g.moveTo(w * 0.5, y + 130); g.quadraticCurveTo(w * 0.7, y + 50, w, y); g.stroke();
    }
  });
  S.scene.add(mesh(new THREE.PlaneGeometry(44, 44), mat('#ffffff', { map: tex, roughness: 0.55 }), { rot: [-PI / 2, 0, 0], cast: false }));
  const guardMat = mat('#a6e06e', { roughness: 0.45 }), poreMat = mat('#1a2c12', { roughness: 1 });
  const STOMA = [[0, 0], [-4.4, -2.4], [4.2, -3.0], [-3.6, 4.0], [3.9, 3.7], [0.5, -6.6], [-0.7, 7.4], [-7.5, 1.2], [7.6, 0.6]];
  const stomata = STOMA.map(([x, z], i) => {
    const sg = new THREE.Group(); sg.position.set(x, 0, z); sg.rotation.y = (rnd(i, 3) - 0.5) * 0.7;
    const L = mesh(new THREE.SphereGeometry(1, 22, 14), guardMat, { scale: [0.5, 0.36, 1.55] });
    const Rr = mesh(new THREE.SphereGeometry(1, 22, 14), guardMat, { scale: [0.5, 0.36, 1.55] });
    const pore = mesh(new THREE.CircleGeometry(1, 28), poreMat, { rot: [-PI / 2, 0, 0], cast: false, receive: false });
    pore.position.y = 0.03;
    sg.add(L, Rr, pore); S.scene.add(sg);
    return { L, R: Rr, pore };
  });
  const vapor = makeVapor(STOMA.map(([x, z]) => [x, 0.5, z]), 6); S.scene.add(vapor.group);
  return {
    scene: S.scene, sky: S.sky,
    update(t, st) {
      const o = st.open ?? 1;
      stomata.forEach((s, i) => {
        const w = 0.06 + 0.5 * o * (0.92 + 0.08 * Math.sin(t * 3 + i));
        s.L.position.set(-(0.42 + w * 0.7), 0.12, 0); s.R.position.set(0.42 + w * 0.7, 0.12, 0);
        s.pore.scale.set(Math.max(0.03, w * 0.95), 1.3, 1);
      });
      vapor.update(t, { amount: (st.vapor ?? 1) * clamp(o * 1.4), rise: 6, size: 1.5 });
    },
  };
}

// ================================================================ RIVER / LAKE
const cxR = z => 6 * Math.sin(z / 40);
const BED = -2.96;
const BOAT = [cxR(-4) + 6.0, -4];
const FISH = [cxR(-2) + 4.6, BED, -1.2];
const NEWS = [cxR(14) + 1.5, 14];
const THERMO = [cxR(6) - 3.0, 6];
const DOL = [[cxR(0) + 1.5, 0], [cxR(-3) - 2.5, -3]];
function crackTex() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#b48d5e'; g.fillRect(0, 0, w, h);
    const pts = Array.from({ length: 34 }, (_, i) => [rnd(i, 61) * w, rnd(i, 62) * h]);
    // voronoi-ish cracks: connect each point to its 3 nearest (wrapped)
    g.strokeStyle = '#5b4128'; g.lineCap = 'round';
    pts.forEach((p, i) => {
      const near = pts.map((q, j) => [j, Math.hypot(((q[0] - p[0] + w * 1.5) % w) - w / 2, ((q[1] - p[1] + h * 1.5) % h) - h / 2)]).sort((a, b) => a[1] - b[1]).slice(1, 4);
      near.forEach(([j]) => {
        const q = pts[j]; let dx = ((q[0] - p[0] + w * 1.5) % w) - w / 2, dy = ((q[1] - p[1] + h * 1.5) % h) - h / 2;
        for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
          g.lineWidth = 5 + 3 * rnd(i, j); g.beginPath(); g.moveTo(p[0] + ox, p[1] + oy);
          g.lineTo(p[0] + ox + dx * 0.5 + (rnd(i + j, 3) - 0.5) * 20, p[1] + oy + dy * 0.5 + (rnd(i + j, 4) - 0.5) * 20);
          g.lineTo(p[0] + ox + dx, p[1] + oy + dy); g.stroke();
        }
      });
    });
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(255,240,210,${0.05 + 0.05 * rnd(i, 9)})`; g.fillRect(rnd(i, 7) * w, rnd(i, 8) * h, 6, 6); }
  }, [1, 1]);
}
function newsTex() {
  return canvasTex(640, 840, (g, w, h) => {
    g.fillStyle = '#f3efe4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1c1c1e'; g.textAlign = 'center';
    g.font = `900 66px ${FONT}`; g.fillText('THE WORLD TODAY', w / 2, 88);
    g.fillRect(30, 108, w - 60, 6); g.font = `700 22px ${FONT}`; g.fillText('OCTOBER 2023  ·  AMAZON EDITION', w / 2, 142); g.fillRect(30, 158, w - 60, 3);
    g.font = `900 84px ${FONT}`; g.fillText('RIVERS HIT', w / 2, 262); g.fillText('RECORD LOW', w / 2, 352);
    g.fillStyle = '#9a7a52'; g.fillRect(40, 390, 330, 250);
    g.fillStyle = '#c9a676'; g.beginPath(); g.moveTo(40, 560); g.lineTo(370, 520); g.lineTo(370, 640); g.lineTo(40, 640); g.fill();
    g.fillStyle = '#6a8fc0'; g.beginPath(); g.ellipse(205, 600, 90, 18, 0, 0, TAU); g.fill();
    g.fillStyle = '#555';
    for (let c = 0; c < 2; c++) for (let i = 0; i < 18; i++) {
      const x0 = c ? 390 : 40, y0 = c ? 400 : 670, wd = c ? 210 : 330;
      if (y0 + i * 22 > h - 30) continue;
      g.fillRect(x0, y0 + i * 22, wd * (i % 6 === 5 ? 0.6 : 1), 9);
    }
  });
}
function riverSet() {
  const S = makeScene({ top: '#4fa0d8', bottom: '#f4dfae', fog: [100, 340], sun: { color: '#fff0d0', intensity: 2.7, pos: [30, 50, 20], shadow: 40 } });
  const prof = d => (d < 2.2 ? -3.7 : d < 3.6 ? lerp(-3.7, -3, ease.sine((d - 2.2) / 1.4)) : d < 9 ? -3 : d < 21 ? lerp(-3, 0.7, ease.sine((d - 9) / 12)) : 0.7);
  const geo = new THREE.PlaneGeometry(280, 440, 140, 180); geo.rotateX(-PI / 2); geo.translate(0, 0, -130);
  const P = geo.attributes.position, cols = new Float32Array(P.count * 3);
  const cBank = C('#6a9a3e'), cMud = C('#9c7a50'), cWet = C('#6e5a40'), cc = new THREE.Color();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), d = Math.abs(x - cxR(z));
    let y = prof(d);
    if (d > 21) y += 2.2 * noise(x * 0.06 + 3, 1) * noise(z * 0.05, 2) + 0.4 * noise(x * 0.3, 4);
    else y += 0.12 * (noise(x * 0.5, 5) - 0.5);
    P.setY(i, y);
    if (y < -3.2) cc.copy(cWet); else if (y < -2.6) cc.copy(cMud); else if (y < 0.4) cc.copy(cWet).lerp(cBank, clamp((y + 2.6) / 3)); else cc.copy(cBank);
    cc.offsetHSL(0, 0, (rnd(i, 3) - 0.5) * 0.04);
    cols.set([cc.r, cc.g, cc.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); geo.computeVertexNormals();
  S.scene.add(mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }), { cast: false }));
  const crackMat = mat('#ffffff', { map: crackTex(), roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const sd of [-1, 1]) S.scene.add(mesh(ribbon(z => cxR(z) + sd * 6.5, -340, 90, 2.9, BED, 2, 12), crackMat, { cast: false }));
  const waterMat = mat('#3b8fd1', { roughness: 0.18, metalness: 0.05, transparent: true, opacity: 0.88 });
  const water = mesh(ribbon(cxR, -340, 90, 26, 0, 2), waterMat, { cast: false });
  S.scene.add(water);
  const forest = makeForest({ n: 520, area: [-120, 120, -320, 50], keep: (x, z) => Math.abs(x - cxR(z)) > 24, seed: 9, h: [5, 8], scale: 1.3 });
  S.scene.add(forest.group);
  // boat
  const boat = new THREE.Group();
  boat.add(mesh(new THREE.BoxGeometry(1.8, 0.8, 4.4), mat('#f2efe8'), { pos: [0, 0, 0] }));
  boat.add(mesh(new THREE.BoxGeometry(1.84, 0.22, 4.44), mat('#d9483b'), { pos: [0, 0.32, 0] }));
  boat.add(mesh(new THREE.BoxGeometry(1.3, 0.9, 1.5), mat('#3b7fc4'), { pos: [0, 0.85, -0.5] }));
  boat.add(mesh(new THREE.ConeGeometry(0.9, 1.4, 4), mat('#f2efe8'), { pos: [0, 0, 2.6], rot: [PI / 2, PI / 4, 0], scale: [1, 1, 0.45] }));
  S.scene.add(boat);
  // thermometer
  const th = new THREE.Group(); th.position.set(THERMO[0], BED, THERMO[1]);
  th.add(mesh(new THREE.CylinderGeometry(0.34, 0.34, 5.2, 20), mat('#ffffff', { transparent: true, opacity: 0.45, roughness: 0.1 }), { pos: [0, 3.3, 0] }));
  th.add(mesh(new THREE.SphereGeometry(0.62, 20, 14), mat('#e3352b', { emissive: '#7a1008', emissiveIntensity: 0.4 }), { pos: [0, 0.75, 0] }));
  const col = mesh(new THREE.CylinderGeometry(0.17, 0.17, 1, 12), mat('#e3352b', { emissive: '#7a1008', emissiveIntensity: 0.4 }), { pos: [0, 1, 0] });
  th.add(col);
  for (let i = 0; i < 9; i++) th.add(mesh(new THREE.BoxGeometry(i % 2 ? 0.25 : 0.4, 0.05, 0.05), mat('#1c1c1e'), { pos: [0.42, 1.6 + i * 0.5, 0.1], cast: false }));
  S.scene.add(th);
  const news = mesh(new THREE.PlaneGeometry(3.2, 4.2), mat('#ffffff', { map: newsTex(), roughness: 0.9 }), { pos: [NEWS[0], BED + 0.04, NEWS[1]], rot: [-PI / 2, 0, 0.32], cast: false });
  S.scene.add(news);
  const W0 = C('#3b8fd1'), WM = C('#7d8a4a');
  return {
    scene: S.scene, sky: S.sky,
    update(t, st) {
      sky(S, st.sky || 'hot');
      aimSun(S, st.sunAt || [0, 0, 0], [30, 50, 20]);
      const lvl = st.level ?? 0;
      water.position.y = lvl; water.visible = lvl > -3.68;
      waterMat.color.copy(W0).lerp(WM, st.murky || 0);
      const by = Math.max(lvl, BED) + 0.3, grounded = clamp((BED + 0.5 - lvl) / 0.5);
      boat.position.set(BOAT[0], by + Math.sin(t * 2) * 0.05 * (1 - grounded), BOAT[1]);
      boat.rotation.set(0.04 * grounded, 0.3, 0.2 * grounded);
      th.visible = !!st.thermo;
      const temp = st.temp ?? 28, hh = 0.6 + (temp - 20) / 22 * 4.2;
      col.scale.y = hh; col.position.y = 0.9 + hh / 2;
      news.visible = !!st.news;
      forest.setState({ dry: st.dry ?? 0.25 });
    },
    thermoTop: temp => [THERMO[0], BED + 0.9 + 0.6 + (temp - 20) / 22 * 4.2, THERMO[1]],
  };
}

// ================================================================ RAIN CYCLE (floating island)
function cycleSet() {
  const S = makeScene({ top: '#7cc4f0', bottom: '#e9f6ff', fog: null, hemi: ['#ffffff', '#6a7a8a', 1.25], sun: { color: '#fff3dc', intensity: 2.3, pos: [15, 35, 25], shadow: 18 } });
  const isl = new THREE.Group(); S.scene.add(isl);
  isl.add(mesh(new THREE.CylinderGeometry(9, 7, 2.4, 11), mat('#8a5a35', { flatShading: true }), { pos: [0, -1.2, 0] }));
  isl.add(mesh(new THREE.ConeGeometry(7, 7, 11), mat('#6f472a', { flatShading: true }), { pos: [0, -5.9, 0], rot: [PI, 0, 0] }));
  isl.add(mesh(new THREE.CylinderGeometry(9.15, 9.15, 0.5, 11), mat('#4fa043', { flatShading: true }), { pos: [0, 0.2, 0] }));
  const forest = makeForest({ n: 48, area: [-8, 8, -8, 8], keep: (x, z) => Math.hypot(x, z) < 7.6, seed: 21, h: [2.2, 3.4], scale: 0.62, blobs: 3 });
  forest.group.position.y = 0.45; isl.add(forest.group);
  const clouds = makeClouds([{ x: 0, y: 14, z: 0, s: 2.3 }, { x: -3.2, y: 13.5, z: 1, s: 1.7 }, { x: 3.4, y: 13.6, z: -0.6, s: 1.8 }, { x: 1, y: 15.1, z: -1.4, s: 1.4 }]);
  S.scene.add(clouds.mesh);
  const vap = makeStream([V(-4.5, 2.6, 0.5), V(-5.6, 6, 1), V(-4.8, 9.5, 0.6), V(-2.4, 12.4, 0)], 260, { size: 0.9, width: 2.2, color: '#ffffff', seed: 3 });
  S.scene.add(vap.points);
  const rain = makeRain(260); S.scene.add(rain.mesh);
  // two curved arrows (vapour up on the left, rain down on the right)
  const arrMat = mat('#2f9be0', { roughness: 0.5, emissive: '#0d4f84', emissiveIntensity: 0.25 });
  const RA = 8.4, CY = 6.6, AZ = 9.5;
  const mkArrow = (a0, a1) => {
    const gp = new THREE.Group();
    const tor = mesh(new THREE.TorusGeometry(RA, 0.42, 10, 48, a1 - a0), arrMat, { rot: [0, 0, a0] });
    const head = mesh(new THREE.ConeGeometry(1.35, 2.6, 14), arrMat);
    const a = a0, tx = Math.sin(a), ty = -Math.cos(a); // clockwise tangent at the start angle
    head.position.set(Math.cos(a) * RA + tx * 1.1, Math.sin(a) * RA + ty * 1.1, 0); head.rotation.z = Math.atan2(-tx, ty);
    gp.add(tor, head); gp.position.set(0, CY, AZ);
    S.scene.add(gp); return gp;
  };
  const arrows = [mkArrow(0.66 * PI, 1.24 * PI), mkArrow(-0.34 * PI, 0.24 * PI)];
  const A0 = C('#2f9be0'), AG = C('#8a8f96');
  return {
    scene: S.scene, sky: S.sky,
    update(t, st) {
      forest.setState({ dry: st.dry || 0, leaf: (st.dry || 0) * 0.6 });
      clouds.update(t, { opacity: st.cloud ?? 1, color: st.cloudColor || '#ffffff', drift: 0, scale: st.cloudScale ?? 1 });
      vap.update(t, { amount: st.vapor ?? 1, speed: 0.25 });
      rain.update(t, { amount: st.rain ?? 1, center: [3.2, 7.4, 0], size: [5, 9, 4], speed: 12, len: 0.8 });
      const pop = st.arrows ?? 1, cr = st.crack ?? 0;
      arrMat.color.copy(A0).lerp(AG, clamp(cr * 3));
      arrows.forEach((a, i) => {
        const k = ease.back(clamp(pop * 1.4 - i * 0.4));
        a.scale.setScalar(Math.max(0.001, k));
        const fall = Math.max(0, cr - 0.15);
        a.position.set((i ? 1 : -1) * fall * 3, CY - fall * fall * 30, AZ + fall * 2);
        a.rotation.set(fall * 0.8, 0, (i ? -1 : 1) * fall * 1.4 + Math.sin(t * 60) * 0.03 * clamp(cr * 8) * (cr < 0.15));
      });
    },
  };
}

// ================================================================ SOUTH AMERICA MAP
const M = (lon, lat, h = 0) => [lon + 58, h, -(lat + 18)];
function inPoly(x, y, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function mapSet() {
  const S = makeScene({ top: '#8fd0f5', bottom: '#e6f6ff', fog: null, hemi: ['#ffffff', '#5a7a9a', 1.2], sun: { color: '#fff4e0', intensity: 2.3, pos: [-25, 60, 30], shadow: 50 } });
  S.scene.add(mesh(new THREE.PlaneGeometry(500, 500), mat('#2f7fc1', { roughness: 0.35 }), { rot: [-PI / 2, 0, 0], cast: false }));
  const shp = poly => new THREE.Shape(poly.map(([lon, lat]) => new THREE.Vector2(lon + 58, lat + 18)));
  const land = new THREE.ExtrudeGeometry(shp(SA), { depth: 1.2, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.3, bevelSegments: 1 });
  land.rotateX(-PI / 2);
  const landMat = mat('#a8c96a', { flatShading: true });
  S.scene.add(mesh(land, landMat));
  const az = new THREE.ExtrudeGeometry(shp(AMAZONIA), { depth: 1.55, bevelEnabled: false }); az.rotateX(-PI / 2);
  const azMat = mat('#2f8a3a');
  S.scene.add(mesh(az, azMat));
  // little trees on Amazonia
  const pts = [];
  for (let i = 0; pts.length < 320 && i < 6000; i++) {
    const lon = lerp(-78, -45, rnd(i, 71)), lat = lerp(-15, 5, rnd(i, 72));
    if (inPoly(lon, lat, AMAZONIA)) pts.push([lon, lat, 0.7 + 0.5 * rnd(i, 73)]);
  }
  const treeMat = mat('#ffffff', { flatShading: true });
  const trees = new THREE.InstancedMesh(new THREE.ConeGeometry(0.45, 1.2, 5).translate(0, 0.6, 0), treeMat, pts.length);
  trees.castShadow = true;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), cc = new THREE.Color();
  pts.forEach(([lon, lat, s], i) => { m4.compose(ps.set(...M(lon, lat, 1.55)), q, sc.setScalar(s)); trees.setMatrixAt(i, m4); });
  S.scene.add(trees);
  const T0 = C('#2c7d33'), TD = C('#a4823e');
  // Andes
  const AN = [[-73, 8], [-77, 1], [-78.5, -6], [-75.5, -12], [-71, -17], [-69, -23], [-70, -30], [-70.8, -37], [-71.8, -44], [-73, -50]];
  const anC = new THREE.CatmullRomCurve3(AN.map(([lon, lat]) => V(...M(lon, lat, 1.4))));
  const anMat = mat('#8f7f6c', { flatShading: true }), snow = mat('#ffffff', { flatShading: true });
  for (let i = 0; i <= 44; i++) {
    const p = anC.getPointAt(i / 44), h = 2 + 1.6 * rnd(i, 81);
    S.scene.add(mesh(new THREE.ConeGeometry(1.15, h, 5), anMat, { pos: [p.x + (rnd(i, 82) - 0.5) * 0.8, 1.4 + h / 2, p.z] }));
    S.scene.add(mesh(new THREE.ConeGeometry(0.42, h * 0.36, 5), snow, { pos: [p.x + (rnd(i, 82) - 0.5) * 0.8, 1.4 + h * 0.82, p.z], cast: false }));
  }
  // Amazon river
  S.scene.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(AMAZON_R.map(([lon, lat]) => V(...M(lon, lat, 1.58)))), 60, 0.3, 6), mat('#3d8fd0', { roughness: 0.3 }), { cast: false }));
  // flying rivers
  const arc = (path, h0, h1) => path.map(([lon, lat], i) => V(...M(lon, lat, lerp(h0, h1, Math.sin(PI * i / (path.length - 1))))));
  const main = makeStream(arc(SKY_MAIN, 3.2, 6.2), 900, { size: 1.15, width: 2.6, color: '#bfeaff', seed: 11 });
  const branch = makeStream(arc(SKY_BRANCH, 4.5, 4.0), 260, { size: 1.0, width: 2.0, color: '#bfeaff', seed: 12 });
  S.scene.add(main.points, branch.points);
  // cities + farms
  const cityG = CITIES.map((c, ci) => {
    const g = new THREE.Group(); g.position.set(...M(c[0], c[1], 1.45));
    for (let i = 0; i < 6; i++) { const h = 0.6 + 1.8 * rnd(ci, i); g.add(mesh(new THREE.BoxGeometry(0.5, h, 0.5), mat(i % 2 ? '#e8e4dc' : '#b9c3cf'), { pos: [(rnd(ci, i + 9) - 0.5) * 1.6, h / 2, (rnd(ci, i + 19) - 0.5) * 1.6] })); }
    S.scene.add(g); return g;
  });
  const farmMat = mat('#cfd45a', { flatShading: true });
  const farmG = FARMS.map((c, ci) => {
    const g = new THREE.Group(); g.position.set(...M(c[0], c[1], 1.46));
    for (let i = 0; i < 4; i++) g.add(mesh(new THREE.BoxGeometry(0.7, 0.12, 2.0), i % 2 ? farmMat : mat('#8cc04f'), { pos: [(i - 1.5) * 0.75, 0.06, 0], cast: false }));
    g.rotation.y = rnd(ci, 5); S.scene.add(g); return g;
  });
  let lastDry = -1;
  return {
    scene: S.scene, sky: S.sky,
    update(t, st) {
      const dry = st.dry || 0;
      if (dry !== lastDry) {
        lastDry = dry;
        pts.forEach((p, i) => { trees.setColorAt(i, cc.copy(T0).lerp(TD, clamp(dry + (rnd(i, 5) - 0.5) * 0.2)).offsetHSL(0, 0, (rnd(i, 6) - 0.5) * 0.06)); });
        trees.instanceColor.needsUpdate = true;
        azMat.color.set('#2f8a3a').lerp(C('#b39a55'), dry);
      }
      main.update(t, { amount: st.stream ?? 1, reveal: st.reveal ?? 1, speed: 0.07 });
      branch.update(t, { amount: (st.stream ?? 1) * clamp((st.reveal ?? 1) * 1.6 - 0.6), reveal: clamp((st.reveal ?? 1) * 2 - 1), speed: 0.07 });
      const cp = st.cities ?? 1;
      cityG.forEach((g, i) => g.scale.setScalar(Math.max(0.001, ease.back(clamp(cp * 2.2 - i * 0.3)))));
      farmG.forEach((g, i) => g.scale.setScalar(Math.max(0.001, ease.back(clamp(cp * 2.2 - i * 0.3 - 0.2)))));
      farmMat.color.set('#cfd45a').lerp(C('#a07a40'), st.farmDry || 0);
    },
  };
}

// ================================================================ FARM + CITY
const FARMER_AT = [1.5, 0, 5], CITY_X = 72, WORKER_AT = [72.5, 0, 9];
function townSet() {
  const S = makeScene({ fog: [90, 330], sun: { color: '#fff1d6', intensity: 2.4, pos: [30, 55, 25], shadow: 40 } });
  const groundMat = mat('#6b9a45');
  S.scene.add(mesh(new THREE.PlaneGeometry(1200, 1200), groundMat, { rot: [-PI / 2, 0, 0], cast: false }));
  const soil = mesh(new THREE.PlaneGeometry(26, 24), mat('#7a5534'), { rot: [-PI / 2, 0, 0], pos: [0, 0.02, -7], cast: false });
  S.scene.add(soil);
  const plants = [];
  for (let x = -12; x <= 12; x += 1.25) for (let z = -18; z <= 3.5; z += 0.95) plants.push([x + (rnd(x * 10, z * 10) - 0.5) * 0.2, z]);
  const crop = new THREE.InstancedMesh(new THREE.ConeGeometry(0.38, 1.5, 5).translate(0, 0.75, 0), mat('#ffffff', { flatShading: true }), plants.length);
  crop.castShadow = crop.receiveShadow = true;
  S.scene.add(crop);
  const barn = new THREE.Group(); barn.position.set(-15, 0, -16); barn.rotation.y = 0.35;
  barn.add(mesh(new THREE.BoxGeometry(6, 4, 8), mat('#b83a2e'), { pos: [0, 2, 0] }));
  const roof = new THREE.CylinderGeometry(3.6, 3.6, 8.4, 3, 1); roof.rotateX(PI / 2); roof.rotateZ(PI / 2);
  barn.add(mesh(roof, mat('#5a3a2a', { flatShading: true }), { pos: [0, 4.9, 0], scale: [1, 0.55, 1] }));
  barn.add(mesh(new THREE.BoxGeometry(2.2, 2.6, 0.1), mat('#f2efe8'), { pos: [0, 1.3, 4.02] }));
  S.scene.add(barn);
  S.scene.add(mesh(new THREE.CylinderGeometry(1.6, 1.6, 8, 14), mat('#c9ccd1'), { pos: [-8, 4, -22] }));
  S.scene.add(mesh(new THREE.SphereGeometry(1.6, 14, 8, 0, TAU, 0, PI / 2), mat('#9aa2ab'), { pos: [-8, 8, -22] }));
  const far = makeForest({ n: 220, area: [-120, 40, -150, -30], seed: 33, h: [5, 8], scale: 1.3 });
  S.scene.add(far.group);
  // city
  const street = mesh(new THREE.PlaneGeometry(70, 16), mat('#4a4d52'), { rot: [-PI / 2, 0, 0], pos: [CITY_X, 0.03, 6], cast: false });
  S.scene.add(street);
  S.scene.add(mesh(new THREE.PlaneGeometry(70, 3), mat('#b9b4aa'), { rot: [-PI / 2, 0, 0], pos: [CITY_X, 0.05, 12.5], cast: false }));
  const winTex = (base, lit) => canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = lit; g.fillRect(6 + i * 30, 8 + j * 30, 22, 20); }
  }, [1, 1]);
  const facades = [winTex('#d8d2c4', '#7fb4d9'), winTex('#9fb3c8', '#e9f2fb'), winTex('#c7b299', '#5f86a8'), winTex('#e6e1d8', '#8fbfe0')];
  for (let i = 0; i < 22; i++) {
    const w = 5 + 4 * rnd(i, 91), h = 10 + 26 * rnd(i, 92), d = 5 + 3 * rnd(i, 93);
    const x = CITY_X - 34 + (i % 11) * 6.4 + rnd(i, 94) * 1.5, z = i < 11 ? -6 - rnd(i, 95) * 3 : -18 - rnd(i, 96) * 6;
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv; const n = g.attributes.normal;
    for (let k = 0; k < uv.count; k++) { const ny = Math.abs(n.getY(k)) > 0.5; uv.setXY(k, uv.getX(k) * (ny ? 0.01 : Math.round(w / 2.2)), uv.getY(k) * (ny ? 0.01 : Math.round(h / 2.4))); }
    S.scene.add(mesh(g, mat('#ffffff', { map: facades[i % 4], roughness: 0.7 }), { pos: [x, h / 2, z] }));
  }
  const C0 = C('#5fae3d'), CD = C('#b39a4a'), cc = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), ps = new THREE.Vector3(), sc = new THREE.Vector3();
  let last = -1;
  return {
    scene: S.scene, sky: S.sky,
    update(t, st) {
      sky(S, st.sky || 'sun', st.sky2 || st.sky || 'sun', st.skyK || 0);
      aimSun(S, st.sunAt || [0, 0, 0]);
      const dry = st.dry || 0;
      if (dry !== last) {
        last = dry;
        plants.forEach(([x, z], i) => {
          const d = clamp(dry * (0.8 + 0.4 * rnd(i, 2)));
          cc.copy(C0).lerp(CD, d).offsetHSL(0, 0, (rnd(i, 3) - 0.5) * 0.06); crop.setColorAt(i, cc);
          q.setFromAxisAngle(ps.set(1, 0, rnd(i, 4) - 0.5).normalize(), d * 0.5);
          m4.compose(ps.set(x, 0, z), q, sc.set(1, (0.85 + 0.3 * rnd(i, 5)) * (1 - 0.45 * d), 1)); crop.setMatrixAt(i, m4);
        });
        crop.instanceColor.needsUpdate = true; crop.instanceMatrix.needsUpdate = true;
        groundMat.color.set('#6b9a45').lerp(C('#b39a5c'), dry);
      }
    },
  };
}

// ================================================================ SAVANNA
function savannaSet() {
  const S = makeScene({ top: '#d9824a', bottom: '#ffd9a0', fog: [60, 260], sun: { color: '#ffe2b0', intensity: 2.2, pos: [-30, 40, 20], shadow: 40 } });
  S.scene.add(mesh(new THREE.PlaneGeometry(1200, 1200), mat('#c9a45a'), { rot: [-PI / 2, 0, 0], cast: false }));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), ps = new THREE.Vector3(), sc = new THREE.Vector3(), cc = new THREE.Color();
  const N = 900, grass = new THREE.InstancedMesh(new THREE.ConeGeometry(0.22, 0.9, 4).translate(0, 0.45, 0), mat('#ffffff', { flatShading: true }), N);
  for (let i = 0; i < N; i++) {
    const x = lerp(-60, 60, rnd(i, 1)), z = lerp(-110, 14, rnd(i, 2));
    m4.compose(ps.set(x, 0, z), q.setFromAxisAngle(ps.clone().set(0, 1, 0), rnd(i, 3) * 3), sc.setScalar(0.7 + 0.8 * rnd(i, 4))); grass.setMatrixAt(i, m4);
    grass.setColorAt(i, cc.set('#d9b25c').offsetHSL(0, 0, (rnd(i, 5) - 0.5) * 0.12));
  }
  S.scene.add(grass);
  const acacia = (x, z, s) => {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    g.add(mesh(new THREE.CylinderGeometry(0.18 * s, 0.3 * s, 4 * s, 7), mat('#5a3d26'), { pos: [0, 2 * s, 0], rot: [0, 0, 0.12] }));
    g.add(mesh(new THREE.IcosahedronGeometry(2.6 * s, 1), mat('#7d8f3a', { flatShading: true }), { pos: [0.3 * s, 4.3 * s, 0], scale: [1.4, 0.32, 1.1] }));
    g.add(mesh(new THREE.IcosahedronGeometry(1.6 * s, 1), mat('#6f8234', { flatShading: true }), { pos: [-1.6 * s, 3.9 * s, 0.6 * s], scale: [1.3, 0.3, 1] }));
    S.scene.add(g);
  };
  [[-7, -6, 1.1], [9, -14, 1.3], [-22, -30, 1.4], [24, -40, 1.5], [-40, -60, 1.6], [3, -70, 1.4], [44, -85, 1.6], [-14, -95, 1.5]].forEach(a => acacia(...a));
  const stump = mat('#3a2a1f');
  for (let i = 0; i < 14; i++) S.scene.add(mesh(new THREE.CylinderGeometry(0.3, 0.4, 1 + rnd(i, 7) * 2.5, 6), stump, { pos: [lerp(-40, 40, rnd(i, 8)), 0.6, lerp(-80, -8, rnd(i, 9))], rot: [0, 0, (rnd(i, 10) - 0.5) * 0.4] }));
  const smoke = makeSmoke([[-45, 0, -90], [5, 0, -120], [45, 0, -80], [-85, 0, -150], [85, 0, -150], [-15, 0, -60]], 10, '#4a403a');
  S.scene.add(smoke.group);
  const co2 = canvasTex(256, 256, (g, w) => {
    g.beginPath(); g.arc(w / 2, w / 2, w * 0.44, 0, TAU); g.fillStyle = 'rgba(70,70,74,0.92)'; g.fill();
    g.lineWidth = 8; g.strokeStyle = '#1c1c1e'; g.stroke();
    g.fillStyle = '#fff'; g.font = `900 86px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CO₂', w / 2, w / 2 + 4);
  });
  const bubbles = Array.from({ length: 22 }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: co2, transparent: true, depthWrite: false })); S.scene.add(s); return s;
  });
  return {
    scene: S.scene, sky: S.sky,
    update(t, st) {
      S.sun.target.position.set(0, 0, 0);
      smoke.update(t, { amount: st.smoke ?? 0.4, rise: 70, spreadR: 24, wind: 12, rate: 0.08 });
      const b = st.co2 || 0;
      bubbles.forEach((s, i) => {
        const age = (t * 0.22 + rnd(i, 1)) % 1, k = clamp(b * 1.5 - rnd(i, 2) * 0.5);
        s.visible = k > 0.01;
        const sz = (3.2 + 2.8 * rnd(i, 3)) * ease.back(clamp(age * 5)) * k;
        s.scale.set(sz, sz, 1);
        s.position.set(lerp(-24, 24, rnd(i, 4)) + Math.sin(age * 6 + i) * 1.5, 3 + age * 40, lerp(-45, -12, rnd(i, 5)));
        s.material.opacity = k * (1 - clamp((age - 0.8) / 0.2));
      });
    },
  };
}

// ================================================================ SPACE (globe)
const CONT = {
  na: [[-168, 66], [-140, 70], [-110, 72], [-80, 72], [-62, 60], [-55, 50], [-66, 44], [-76, 35], [-81, 25], [-90, 29], [-97, 26], [-97, 18], [-88, 15], [-83, 9], [-78, 8], [-85, 12], [-95, 16], [-105, 20], [-112, 30], [-118, 34], [-124, 40], [-124, 48], [-135, 58], [-150, 60], [-165, 55]],
  gl: [[-55, 82], [-30, 83], [-20, 72], [-42, 60], [-52, 66]],
  ea: [[-10, 36], [-9, 43], [-2, 44], [-5, 48], [2, 51], [8, 54], [5, 58], [10, 63], [20, 70], [40, 68], [60, 70], [80, 73], [100, 77], [140, 72], [170, 70], [180, 66], [160, 58], [142, 52], [140, 40], [128, 35], [122, 30], [120, 22], [108, 20], [105, 10], [100, 13], [98, 8], [92, 20], [80, 15], [77, 8], [72, 20], [60, 25], [50, 30], [44, 13], [35, 28], [35, 35], [28, 41], [22, 38], [12, 44], [14, 38], [5, 43], [0, 38]],
  af: [[-17, 15], [-17, 21], [-10, 30], [-5, 36], [10, 37], [20, 32], [32, 31], [35, 28], [43, 12], [51, 12], [42, -2], [40, -15], [35, -25], [20, -35], [17, -29], [12, -17], [13, -5], [9, 4], [-8, 4], [-14, 10]],
  au: [[114, -22], [122, -18], [130, -12], [137, -12], [142, -11], [146, -19], [153, -26], [150, -37], [140, -38], [132, -32], [115, -34]],
};
function spaceSet() {
  const S = makeScene({ top: '#03050d', bottom: '#0b1233', fog: null, hemi: ['#9fb6ff', '#101018', 0.35], sun: { color: '#ffffff', intensity: 3.2, pos: [40, 20, 30], shadow: 0 } });
  const sp = new Float32Array(1800 * 3);
  for (let i = 0; i < 1800; i++) { const u = rnd(i, 1) * 2 - 1, a = rnd(i, 2) * TAU, r = 900, s = Math.sqrt(1 - u * u); sp.set([Math.cos(a) * s * r, u * r, Math.sin(a) * s * r], i * 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  S.scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 2.2, color: '#ffffff', sizeAttenuation: false, fog: false })));
  const tex = canvasTex(2048, 1024, (g, w, h) => {
    const X = lon => (lon + 180) / 360 * w, Y = lat => (90 - lat) / 180 * h;
    g.fillStyle = '#2a78c4'; g.fillRect(0, 0, w, h);
    const fillP = (poly, col) => { g.beginPath(); poly.forEach(([lo, la], i) => (i ? g.lineTo(X(lo), Y(la)) : g.moveTo(X(lo), Y(la)))); g.closePath(); g.fillStyle = col; g.fill(); };
    Object.values(CONT).forEach(p => fillP(p, '#5cae4c'));
    fillP(SA, '#5cae4c'); fillP(AMAZONIA, '#2f8a3a');
    fillP([[-17, 15], [-17, 21], [-10, 30], [-5, 36], [10, 37], [20, 32], [32, 31], [35, 28], [38, 18], [20, 15], [0, 14]], '#d8b46a');
    g.fillStyle = '#f4f8fb'; g.fillRect(0, Y(-68), w, h); g.fillRect(0, 0, w, Y(78));
    for (let i = 0; i < 70; i++) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(rnd(i, 4) * w, lerp(h * 0.15, h * 0.85, rnd(i, 5)), 40 + 90 * rnd(i, 6), 8 + 10 * rnd(i, 7), 0, 0, TAU); g.fill(); }
  });
  const hot = canvasTex(2048, 1024, (g, w, h) => {
    const X = lon => (lon + 180) / 360 * w, Y = lat => (90 - lat) / 180 * h;
    g.fillStyle = '#3d6f86'; g.fillRect(0, 0, w, h);
    const fillP = (poly, col) => { g.beginPath(); poly.forEach(([lo, la], i) => (i ? g.lineTo(X(lo), Y(la)) : g.moveTo(X(lo), Y(la)))); g.closePath(); g.fillStyle = col; g.fill(); };
    Object.values(CONT).forEach(p => fillP(p, '#c9823f'));
    fillP(SA, '#c9823f'); fillP(AMAZONIA, '#b0692c');
    g.fillStyle = '#d8dde0'; g.fillRect(0, Y(-74), w, h); g.fillRect(0, 0, w, Y(82));
  });
  const gm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
  const hm = new THREE.MeshStandardMaterial({ map: hot, roughness: 0.8, transparent: true, opacity: 0, emissive: new THREE.Color('#ff5a1a'), emissiveIntensity: 0, depthWrite: false });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(10, 72, 40), gm);
  const hglobe = new THREE.Mesh(new THREE.SphereGeometry(10.03, 72, 40), hm);
  S.scene.add(globe, hglobe);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#7fc8ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.set(31, 31, 1); glow.position.set(0, 0, -2); S.scene.add(glow);
  const B0 = C('#7fc8ff'), BH = C('#ff5a2a');
  return {
    scene: S.scene, sky: S.sky,
    update(t, st) {
      const h = st.heat || 0;
      globe.rotation.set(-0.26, -PI / 6 + t * 0.05 - 3.3, 0); hglobe.rotation.copy(globe.rotation);
      hm.opacity = 0.9 * h; hm.emissiveIntensity = 0.35 * h; hglobe.visible = h > 0.01;
      glow.material.color.copy(B0).lerp(BH, h); glow.material.opacity = 0.55 + 0.35 * h;
    },
  };
}

// ================================================================ CALENDAR
function calendarSet() {
  const S = makeScene({ top: '#f0dcc0', bottom: '#fbf3e6', fog: null, hemi: ['#ffffff', '#9a7a5a', 1.2], sun: { color: '#fff1dc', intensity: 2.2, pos: [8, 16, 12], shadow: 10 } });
  const wood = canvasTex(1024, 1024, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      const c = ['#b07a48', '#a8713f', '#b98552', '#a46d3d'][i % 4];
      g.fillStyle = c; g.fillRect(0, i * h / 8, w, h / 8);
      g.strokeStyle = 'rgba(70,40,20,0.25)'; g.lineWidth = 2;
      for (let k = 0; k < 6; k++) { g.beginPath(); const y = i * h / 8 + 10 + k * 20; g.moveTo(0, y); for (let x = 0; x <= w; x += 64) g.lineTo(x, y + Math.sin(x * 0.01 + i + k) * 4); g.stroke(); }
      g.fillStyle = 'rgba(40,20,10,0.5)'; g.fillRect(0, i * h / 8, w, 4);
    }
  }, [3, 3]);
  S.scene.add(mesh(new THREE.PlaneGeometry(80, 80), mat('#ffffff', { map: wood, roughness: 0.7 }), { rot: [-PI / 2, 0, 0], cast: false }));
  const cal = new THREE.Group(); cal.position.set(0, 0, 0); cal.rotation.x = -0.22; S.scene.add(cal);
  const PW = 5.4, PH = 6.8, TOP = 7.6;
  cal.add(mesh(new THREE.BoxGeometry(PW + 0.6, PH + 0.6, 0.35), mat('#2b2f36'), { pos: [0, TOP - PH / 2, -0.25] }));
  for (let i = 0; i < 5; i++) cal.add(mesh(new THREE.TorusGeometry(0.28, 0.07, 8, 16), mat('#c9ccd1', { metalness: 0.6, roughness: 0.3 }), { pos: [(i - 2) * 1.1, TOP + 0.05, 0.05], rot: [0, PI / 2, 0] }));
  // stand legs
  cal.add(mesh(new THREE.BoxGeometry(0.3, 0.3, 4), mat('#2b2f36'), { pos: [-2.2, 0.3, -1.6] }));
  cal.add(mesh(new THREE.BoxGeometry(0.3, 0.3, 4), mat('#2b2f36'), { pos: [2.2, 0.3, -1.6] }));
  const cache = {};
  const pageTex = label => cache[label] || (cache[label] = canvasTex(540, 680, (g, w, h) => {
    const [word, num] = label.split(' ');
    g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e0473c'; g.fillRect(0, 0, w, 150);
    g.fillStyle = '#fff'; g.font = `900 60px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('NO RAIN', w / 2, 82);
    g.fillStyle = '#1c1c1e'; g.font = `800 78px ${FONT}`; g.fillText(word, w / 2, 248);
    g.font = `900 ${num.length > 1 ? 280 : 320}px ${FONT}`; g.fillText(num, w / 2, 475);
    g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, h - 10, w, 10);
  }));
  const under = mesh(new THREE.PlaneGeometry(PW, PH), mat('#ffffff', { roughness: 0.8 }), { pos: [0, TOP - PH / 2, -0.04], cast: false });
  const pivot = new THREE.Group(); pivot.position.set(0, TOP, 0.02);
  const front = mesh(new THREE.PlaneGeometry(PW, PH), mat('#ffffff', { roughness: 0.8 }), { pos: [0, -PH / 2, 0] });
  const back = mesh(new THREE.PlaneGeometry(PW, PH), mat('#efece4', { roughness: 0.8, side: THREE.BackSide }), { pos: [0, -PH / 2, 0], cast: false });
  pivot.add(front, back); cal.add(under, pivot);
  return {
    scene: S.scene, sky: S.sky,
    update(t, st, lt) {
      under.material.map = pageTex(st.to); front.material.map = pageTex(st.from);
      under.material.needsUpdate = front.material.needsUpdate = true;
      const k = ease.inOut(prog(lt, 0.04, 0.36));
      pivot.rotation.x = -k * PI * 0.92;
      pivot.visible = k < 0.999;
    },
  };
}

// ---------------------------------------------------------------- build sets
const FOREST = forestSet(), DIO = dioramaSet(), LEAF = leafSet(), RIVER = riverSet(), CYCLE = cycleSet(), MAP = mapSet(),
  TOWN = townSet(), SAV = savannaSet(), SPACE = spaceSet(), CAL = calendarSet();

// ---------------------------------------------------------------- key times
const FREEZE = wt('hook', 'rain', 1) + 0.05;
const BURN = wt('month6', 'burning');
const CYC = wt('year1', 'Amazon') - 0.1;
const CRACK = wt('year1', "couldn't");

const calSeq = [['day1', 'DAY 0', 'DAY 1'], ['week2', 'DAY 1', 'WEEK 2'], ['month3', 'WEEK 2', 'MONTH 3'], ['month6', 'MONTH 3', 'MONTH 6'],
  ['year1', 'MONTH 6', 'YEAR 1'], ['year5', 'YEAR 1', 'YEAR 5'], ['year30', 'YEAR 5', 'YEAR 30']];
const calShots = calSeq.map(([b, from, to], i) => ({
  id: 'cal-' + b, start: bs(b), set: CAL, state: { from, to },
  cam: { from: [1.2 - (i % 2) * 2.4, 5.0, 17.5], to: [0.4 - (i % 2) * 0.8, 4.5, 14], look: [0, 4.0, 0], fov: 38, handheld: 0.02, ease: 'out' },
}));

const RAINCLOUD = '#8d96a0';
const shots = [
  // ------------------------------------------------ hook
  { id: 'h-aerial', start: 0, set: FOREST, state: { sky: 'rain', rain: 1, clouds: 1, cloudColor: RAINCLOUD },
    cam: { from: [16, 58, 78], to: [8, 40, 46], look: [0, 4, -40], lookTo: [0, 6, -30], ease: 'out' } },
  { id: 'h-ranger', start: at('hook', 'never'), set: FOREST, state: { sky: 'rain', rain: 1, clouds: 1, cloudColor: RAINCLOUD },
    cam: { from: [3.5, 1.75, 6.6], to: [3.1, 1.7, 5.6], look: [2, 1.45, 1] },
    draw(t) { actor(R, 1.75, RANGER, { expr: 'worry', look: [0.3, -1], arms: ['down', 'cheek'] }, t); rain2D(t, 1); } },
  { id: 'h-sky', start: at('hook', 'drop'), set: FOREST,
    state: t => { const k = prog(t, FREEZE + 0.15, FREEZE + 0.6); return { sky: 'rain', sky2: 'sun', skyK: k, rain: 1, freezeT: FREEZE, clouds: 1 - k, cloudColor: RAINCLOUD }; },
    cam: { from: [2, 1.7, 5.4], to: [2, 1.9, 4.4], look: [-3, 20, -30], lookTo: [-3, 23, -28] } },

  // ------------------------------------------------ day 1
  calShots[0],
  { id: 'd1-shrug', start: at('day1', 'nothing'), set: FOREST, state: { sky: 'sun', clouds: 0.8 },
    cam: { from: [3.7, 1.8, 7.4], to: [3.2, 1.7, 6.0], look: [2, 1.3, 1] },
    draw(t) { actor(R, 1.75, RANGER, { expr: t < wt('day1', 'happens') ? 'flat' : 'smug', arms: 'shrug', look: [0.5, 0] }, t); } },
  { id: 'd1-wide', start: at('day1', 'The'), set: FOREST, state: { sky: 'sun', clouds: 0.8 },
    cam: { from: [-55, 48, 30], to: [5, 44, 22], look: [-12, 4, -60], lookTo: [10, 4, -60] } },
  { id: 'd1-sponge', start: at('day1', 'giant'), set: DIO, state: { level: 1 },
    cam: { from: [11, 4, 25], to: [8.5, 3, 21], look: [0, -2.4, 0] },
    draw(t) { const p = project([0, -3.2, 2.6]); if (p) emoji('🧽', p.x, p.y, 240, prog(t, wt('day1', 'sponge'), wt('day1', 'sponge') + 0.25)); } },
  { id: 'd1-drink', start: at('day1', 'off'), set: DIO, state: t => ({ level: 1 - 0.5 * ease.inOut(prog(t, wt('day1', 'off'), beatEnd('day1'))), drink: 1 }),
    cam: { from: [6, 0.5, 27], to: [4.5, -0.3, 23], look: [0, -2.6, 0] },
    draw(t) {
      const p = project([0, DIO.level(), 2.6]);
      if (p) callout(p.x, p.y - 10, 'SAVINGS', 'water stored underground', prog(t, wt('day1', 'savings'), wt('day1', 'savings') + 0.3), '#1f6fd1');
    } },

  // ------------------------------------------------ week 2
  calShots[1],
  { id: 'w2-face', start: at('week2', 'the'), set: FOREST, state: t => ({ sky: 'hot', clouds: 0.3, shiver: t > wt('week2', 'panic') ? 1 : 0 }),
    cam: { from: [-5.2, 3.4, 3.2], to: [-6.1, 3.4, 1.7], look: [-7, 3.5, -5] },
    draw(t) {
      const a = project([-7.9, 3.4, -4.85]), b = project([-6.1, 3.4, -4.85]);
      if (a && b) decalFace((a.x + b.x) / 2, a.y, Math.abs(b.x - a.x), { expr: t < wt('week2', 'panic') ? 'worry' : 'shock', sweat: 1, look: [0.3, 0] }, t, { lid: '#6e4628' });
    } },
  { id: 'w2-tree', start: at('week2', 'A'), set: FOREST, state: { sky: 'hot', clouds: 0.3, vapor: 0.7 },
    cam: { from: [-0.5, 1.1, 10], to: [-1.8, 1.3, 7.5], look: [-7, 7.5, -6] },
    draw(t) {
      const a = project([-7.9, 3.4, -4.85]), b = project([-6.1, 3.4, -4.85]);
      if (a && b) decalFace((a.x + b.x) / 2, a.y, Math.abs(b.x - a.x), { expr: 'worry', sweat: 1, look: [0.4, -0.6] }, t, { lid: '#6e4628' });
    } },
  { id: 'w2-canopy', start: at('week2', 'hundreds'), set: FOREST, state: { sky: 'hot', clouds: 0.3, vapor: 1 },
    cam: { from: [3, 25, 16], to: [1, 23, 12], look: [-7, 11, -6] },
    draw(t) {
      const p = project([-7, 14.5, -6]);
      if (p) callout(p.x, Math.max(560, p.y), '~300 LITERS', 'of water a day, from ONE big tree', prog(t, wt('week2', 'hundreds') + 0.1, wt('week2', 'hundreds') + 0.4), '#1f6fd1');
    } },
  { id: 'w2-leaf', start: at('week2', 'so'), set: LEAF, state: { open: 1, vapor: 1 },
    cam: { from: [3, 9.5, 12.5], to: [1.6, 7.2, 9.6], look: [0, 0, 0] } },
  { id: 'w2-shut', start: at('week2', 'shut'), set: LEAF, state: t => ({ open: 1 - ease.out(prog(t, wt('week2', 'shut'), wt('week2', 'shut') + 0.12)), vapor: 1 }),
    cam: { from: [0.6, 5.2, 6.2], to: [0.4, 4.7, 5.4], look: [0, 0, 0] } },

  // ------------------------------------------------ month 3
  calShots[2],
  { id: 'm3-river', start: at('month3', 'the'), set: RIVER, state: t => ({ level: lerp(0.1, -3.3, ease.inOut(prog(t, wt('month3', 'the'), wt('month3', 'shrink') + 0.3))) }),
    cam: { from: [34, 24, 42], to: [28, 19, 34], look: [0, -2, -20] } },
  { id: 'm3-fisher', start: at('month3', 'shrink'), set: RIVER, state: { level: -3.35 },
    cam: { from: [FISH[0] - 1.2, -1.0, 6.6], to: [FISH[0] - 0.9, -1.15, 5.6], look: [FISH[0] + 0.3, -1.8, -1.5] },
    draw(t) { actor(FISH, 1.75, FISHER, { expr: 'shock', arms: 'head', look: [0.6, 0] }, t); } },
  { id: 'm3-news', start: at('month3', 'In'), set: RIVER, state: { level: -3.35, news: 1 },
    cam: { from: [NEWS[0] + 0.3, BED + 8.4, NEWS[1] + 2.2], to: [NEWS[0], BED + 6.3, NEWS[1] + 1.0], look: [NEWS[0], BED, NEWS[1]], lookTo: [NEWS[0], BED, NEWS[1] - 0.1], handheld: 0.02 } },
  { id: 'm3-dry', start: at('month3', 'drought'), set: RIVER, state: { level: -3.4, murky: 1, dry: 0.5 },
    cam: { from: [cxR(34) + 2, -1.6, 34], to: [cxR(28) + 1, -1.9, 28], look: [cxR(-30), -2.2, -30] },
    draw() { glow2D('255,240,190', 0.5, W * 0.82, H * 0.12, H * 0.5); } },
  { id: 'm3-thermo', start: at('month3', 'lake'), set: RIVER,
    state: t => ({ level: -2.4, murky: 1, thermo: 1, dry: 0.4, temp: lerp(29, 39, ease.out(prog(t, wt('month3', 'hit'), we('month3', 'Celsius')))) }),
    cam: { from: [THERMO[0] + 3.5, 0.2, THERMO[1] + 13], to: [THERMO[0] + 1.8, 0.5, THERMO[1] + 10.5], look: [THERMO[0], 0.2, THERMO[1]] },
    draw(t, lt, d, st) {
      const p = project(RIVER.thermoTop(39));
      glow2D('255,120,40', 0.18 * prog(st.temp, 33, 39));
      if (p) callout(p.x, p.y - 30, `${Math.round(st.temp)}°C`, st.temp >= 38.5 ? '102°F  ·  Lake Tefé, Brazil' : 'water temperature', prog(t, wt('month3', 'hit'), wt('month3', 'hit') + 0.25), '#e3352b');
    } },
  { id: 'm3-dolphins', start: at('month3', 'over'), set: RIVER, state: { level: -2.6, murky: 1, dry: 0.4 },
    cam: { from: [cxR(10) + 1, -1.7, 11], to: [cxR(8) + 0.6, -1.9, 9], look: [cxR(-1), -2.5, -1] },
    draw(t) {
      DOL.forEach(([x, z], i) => {
        const q = place([x, -2.6, z], 1); if (!q) return;
        dolphin(q.x, q.y - q.h * 0.12, q.h * 2.4, { expr: 'sad', flip: i === 1, rot: 0.05 }, t + i, q.y);
      });
      callout(540, 640, '100+ DOLPHINS', 'died in the heat (2023)', prog(t, wt('month3', 'hundred'), wt('month3', 'hundred') + 0.3), '#c0392b');
    } },
  { id: 'm3-dolphin', start: at('month3', 'dolphins'), set: RIVER, state: { level: -2.6, murky: 1, dry: 0.4 },
    cam: { from: [DOL[0][0] + 2.2, -1.7, DOL[0][1] + 8.5], to: [DOL[0][0] + 1.8, -1.8, DOL[0][1] + 7.2], look: [DOL[0][0], -2.4, DOL[0][1]] },
    draw(t) {
      const q = place([DOL[0][0], -2.6, DOL[0][1]], 1); if (!q) return;
      const k = prog(t, wt('month3', 'died'), wt('month3', 'died') + 0.5);
      dolphin(q.x, q.y - q.h * (0.14 - 0.06 * k), q.h * 2.4, { expr: k > 0.3 ? 'weak' : 'sad', pale: k, rot: 0.05 + 0.08 * k }, t, q.y);
    } },

  // ------------------------------------------------ month 6
  calShots[3],
  { id: 'm6-smug', start: at('month6', 'a'), set: FOREST, state: { sky: 'hot', dry: 0.6, clouds: 0 },
    cam: { from: [3.6, 1.8, 7.0], to: [3.0, 1.7, 5.6], look: [2, 1.35, 1] },
    draw(t) { actor(R, 1.75, RANGER, { expr: t < wt('month6', 'burn') ? 'smug' : 'laugh', arms: 'hips', look: [0.4, 0] }, t); } },
  { id: 'm6-fire', start: at('month6', 'starts'), set: FOREST,
    state: t => ({ sky: 'hot', sky2: 'smoke', skyK: prog(t, BURN + 0.2, BURN + 1.2), dry: 0.65, fire: 1, fireT: BURN, spread: 0.9, smoke: prog(t, BURN + 0.2, BURN + 1) }),
    cam: { from: [4, 34, 44], to: [2, 28, 32], look: [0, 6, -38] } },

  // ------------------------------------------------ year 1
  calShots[4],
  { id: 'y1-shock', start: at('year1', 'the'), set: FOREST, state: { sky: 'smoke', dry: 0.7, burnt: 0.3, fire: 1, fireT: BURN - 10, smoke: 1 },
    cam: { from: [3.0, 2.1, 4.8], to: [2.8, 2.0, 4.0], look: [2, 1.6, 1] },
    draw(t) {
      glow2D('255,120,30', 0.35 + 0.08 * noise(t * 9, 3));
      actor(R, 1.75, RANGER, { expr: 'shock', arms: 'head', sweat: 1, look: [0, 0] }, t);
    } },
  { id: 'y1-cycle', start: CYC, set: CYCLE, state: t => ({ arrows: prog(t, CYC, CYC + 0.8), rain: 1, vapor: 1 }),
    cam: { from: [0, 9, 68], to: [0, 8, 58], look: [0, 4.5, 0] } },
  { id: 'y1-half', start: at('year1', 'half'), set: CYCLE, state: { rain: 1, vapor: 1 },
    cam: { from: [10, 11, 63], to: [8, 10, 57], look: [0, 5.5, 0] },
    draw(t) { callout(540, 330, 'UP TO 50%', 'of its rain comes from its own trees', prog(t, wt('year1', 'half'), wt('year1', 'half') + 0.3), '#1f6fd1'); } },
  { id: 'y1-dying', start: at('year1', 'even'), set: CYCLE,
    state: t => { const back = ease.out(prog(t, wt('year1', 'clouds'), wt('year1', 'clouds') + 0.5)); const dry = ease.inOut(prog(t, wt('year1', 'even'), wt('year1', 'dying'))); return { dry, vapor: 1 - dry, rain: 0, cloud: back, cloudScale: lerp(0.5, 1, back), cloudColor: '#d9dde2' }; },
    cam: { from: [-10, 8, 60], to: [-6, 8.5, 53], look: [0, 4.5, 0] } },
  { id: 'y1-crack', start: CRACK, set: CYCLE,
    state: t => { const k = prog(t, CRACK, CRACK + 1.4); return { dry: 1, vapor: 0, rain: t < CRACK + 0.35 ? 0.4 * (Math.sin(t * 40) > 0) : 0, cloud: 1 - prog(t, CRACK + 0.4, CRACK + 1.2), cloudColor: '#c9cdd2', crack: k }; },
    cam: { from: [0, 8, 56], to: [0, 7.5, 47], look: [0, 4.5, 0] } },

  // ------------------------------------------------ year 5
  calShots[5],
  { id: 'y5-map', start: at('year5', 'the'), set: MAP,
    state: t => { const v = wt('year5', 'vanish'), k = prog(t, v, v + 0.7); return { stream: (1 - k) * (k > 0 ? (noise(t * 25, 5) > 0.45 ? 1 : 0.2) : 1), reveal: 1, cities: 1, dry: 0.75 * k }; },
    cam: { from: [2, 66, 64], to: [-2, 54, 50], look: [-4, 0, -4] } },
  { id: 'y5-flash', start: at('year5', 'This'), set: FOREST, state: { sky: 'sun', clouds: 0.6, stream: 1, vapor: 1 },
    cam: { from: [24, 22, 30], to: [12, 24, 24], look: [0, 18, -45], lookTo: [-4, 19, -45] } },
  { id: 'y5-count', start: at('year5', '20'), set: FOREST, state: { sky: 'sun', clouds: 0.6, stream: 1, vapor: 1 },
    cam: { from: [-12, 14, 8], to: [-7, 16, 4], look: [0, 26, -60] },
    draw(t) {
      const k = ease.out(prog(t, wt('year5', '20'), wt('year5', 'tons')));
      callout(540, 760, fmt(20e9 * k), 'TONS OF WATER A DAY', prog(t, wt('year5', '20'), wt('year5', '20') + 0.25), '#1f6fd1');
    } },
  { id: 'y5-rise', start: at('year5', 'into'), set: FOREST, state: { sky: 'sun', clouds: 0.6, stream: 1, vapor: 1 },
    cam: { from: [-70, 52, 40], to: [-38, 46, 28], look: [0, 16, -60] },
    draw(t) { callout(540, 640, '20 BILLION TONS', 'into the air, every day', 1, '#1f6fd1'); } },
  { id: 'y5-vs', start: at('year5', 'More'), set: FOREST, state: { sky: 'sun', clouds: 0.5, stream: 1, vapor: 0.8 },
    cam: { from: [riverX(24), 17, 24], to: [riverX(18), 20, 18], look: [riverX(-40), 0, -40], lookTo: [4, 27, -85], ease: 'inOut' },
    draw(t) {
      callout(540, 1150, '17 BILLION t', 'the Amazon River, per day', prog(t, wt('year5', 'Amazon'), wt('year5', 'Amazon') + 0.3), '#1f6fd1');
      callout(540, 560, '20 BILLION t', 'the sky river, per day', prog(t, wt('year5', 'itself'), wt('year5', 'itself') + 0.3), '#2a9d5c');
    } },
  { id: 'y5-reach', start: at('year5', 'That'), set: MAP, state: t => ({ stream: 1, reveal: lerp(0.35, 1, ease.out(prog(t, wt('year5', 'That'), wt('year5', 'farms')))), cities: prog(t, wt('year5', 'rain'), wt('year5', 'farms')) }),
    cam: { from: [-2, 50, 56], to: [-1, 42, 44], look: [-6, 0, 2] } },
  { id: 'y5-farm', start: at('year5', 'farms'), set: TOWN, state: { sky: 'sun', dry: 0 },
    cam: { from: [6.5, 2.3, 14], to: [5.6, 2.1, 12.5], look: [1.2, 1.2, 4] },
    draw(t) { actor(FARMER_AT, 1.75, FARMER, { expr: 'grin', arms: ['hips', 'wave'], look: [0.5, 0] }, t); } },
  { id: 'y5-city', start: at('year5', 'cities'), set: TOWN, state: { sky: 'sun', sunAt: [CITY_X, 0, 0] },
    cam: { from: [CITY_X + 2.0, 2.0, 17.2], to: [CITY_X + 1.6, 1.9, 15.6], look: [CITY_X + 0.4, 3.4, -6] },
    draw(t) { actor(WORKER_AT, 1.8, WORKER, { expr: 'smile', arms: ['down', 'wave'], look: [0.5, 0] }, t); } },
  { id: 'y5-dryfarm', start: at('year5', 'South'), set: TOWN, state: t => ({ sky: 'sun', sky2: 'hot', skyK: prog(t, wt('year5', 'South'), wt('year5', 'South') + 0.8), dry: ease.inOut(prog(t, wt('year5', 'South'), wt('year5', 'South') + 1.0)) }),
    cam: { from: [8, 3, 16.5], to: [5.6, 2.2, 12], look: [1.2, 1.1, 4] },
    draw(t) { actor(FARMER_AT, 1.75, FARMER, { expr: t < wt('year5', 'South') + 0.4 ? 'o' : 'sad', arms: 'head', sweat: 1, look: [-0.5, 0.5] }, t); } },

  // ------------------------------------------------ year 30
  calShots[6],
  { id: 'y30-savanna', start: at('year30', 'the'), set: SAV, state: { smoke: 0.35 },
    cam: { from: [9, 6, 22], to: [3.6, 2.0, 8.6], look: [0, 2.5, -10], lookTo: [0, 1.4, 1.5], ease: 'inOut' },
    draw(t) { actor([0, 0, 1.5], 1.7, RANGER_OLD, { expr: 'sad', arms: 'down', look: [-0.4, 0.2], lids: 0.35 }, t); } },
  { id: 'y30-smoke', start: at('year30', 'billions'), set: SAV, state: t => ({ smoke: 1, co2: prog(t, wt('year30', 'carbon') - 0.3, wt('year30', 'carbon') + 0.6) }),
    cam: { from: [0, 3, 22], to: [0, 7, 14], look: [0, 18, -60], lookTo: [0, 26, -60] } },
  { id: 'y30-globe', start: at('year30', 'heating'), set: SPACE, state: t => ({ heat: ease.out(prog(t, wt('year30', 'heating'), wt('year30', 'planet'))) }),
    cam: { from: [0, 0, 34], to: [0, 1.5, 47], look: [0, 0, 0], handheld: 0.02 },
    draw(t, lt, d, st) {
      const c = project([0, 0, 0]), e = project([10, 0, 0]);
      if (c && e) heatLines(c.x, c.y, Math.abs(e.x - c.x), st.heat, t);
    } },

  // ------------------------------------------------ outro
  { id: 'o-rain', start: bs('outro'), set: FOREST, state: t => ({ sky: 'sun', sky2: 'rain', skyK: 0.6, rain: 0.7 * prog(t, BEAT.outro.start, BEAT.outro.start + 0.6), clouds: 1, cloudColor: '#b9c0c8' }),
    cam: { from: [32, 42, 52], to: [20, 34, 40], look: [0, 6, -40] } },
  { id: 'o-makes', start: at('outro', 'It'), set: FOREST, state: { sky: 'sun', sky2: 'rain', skyK: 0.5, rain: 0.45, clouds: 1, cloudY: -30, cloudColor: '#d5dae0', vapor: 1 },
    cam: { from: [2, 21, 26], to: [0, 24, 19], look: [-6, 22, -30] } },
  { id: 'o-follow', start: at('outro', 'Follow'), set: FOREST, state: { sky: 'sun', clouds: 0.8 },
    cam: { from: [3.0, 2.0, 4.9], to: [2.9, 1.95, 4.4], look: [2, 1.6, 1] },
    draw(t) {
      actor(R, 1.75, RANGER, { expr: 'grin', arms: ['down', 'wave'], look: [0, 0] }, t);
      followButton(540, 1560, prog(t, wt('outro', 'Follow'), wt('outro', 'Follow') + 0.3), pulse(t, wt('outro', 'more') + 0.1, 0.25));
    } },
];

function cues() {
  const c = [];
  c.push({ t: 0, type: 'rain', dur: FREEZE + 0.1, gain: 1 });
  c.push({ t: FREEZE - 0.05, type: 'click' }, { t: FREEZE + 0.1, type: 'zip' });
  for (const [b] of calSeq) c.push({ t: BEAT[b].start + 0.06, type: 'tear' });
  c.push({ t: wt('day1', 'The'), type: 'whoosh' });
  c.push({ t: wt('day1', 'sponge'), type: 'pop' }, { t: wt('day1', 'savings'), type: 'pop' });
  c.push({ t: wt('week2', 'panic'), type: 'wobble' }, { t: wt('week2', 'hundreds') + 0.1, type: 'pop' });
  c.push({ t: wt('week2', 'shut'), type: 'impact', shake: 0.9 });
  c.push({ t: wt('month3', 'the'), type: 'whoosh' }, { t: wt('month3', 'In'), type: 'pop' });
  c.push({ t: wt('month3', 'hit'), type: 'riser', dur: we('month3', 'Celsius') - wt('month3', 'hit') });
  c.push({ t: we('month3', 'Celsius'), type: 'impact', shake: 0.35, gain: 0.6 });
  c.push({ t: wt('month3', 'hundred'), type: 'pop' }, { t: wt('month3', 'died'), type: 'down', gain: 0.7 });
  c.push({ t: BURN, type: 'impact', shake: 1.0 }, { t: BURN, type: 'fire', dur: CYC - BURN });
  c.push({ t: wt('year1', 'point'), type: 'impact', shake: 0.6 });
  c.push({ t: CYC, type: 'whoosh' });
  for (let i = 0; i < 2; i++) c.push({ t: CYC + 0.2 + i * 0.32, type: 'pop', gain: 0.6 });
  c.push({ t: wt('year1', 'half'), type: 'pop' }, { t: wt('year1', 'clouds'), type: 'pop', gain: 0.6 });
  c.push({ t: CRACK, type: 'crack', shake: 1.0 }, { t: wt('year1', 'cycle'), type: 'impact', shake: 0.4 });
  c.push({ t: wt('year5', 'vanish'), type: 'down', gain: 0.8 });
  c.push({ t: wt('year5', 'This'), type: 'whoosh' });
  c.push({ t: wt('year5', '20'), type: 'count', dur: wt('year5', 'tons') - wt('year5', '20') });
  c.push({ t: wt('year5', 'Amazon'), type: 'pop' }, { t: wt('year5', 'itself'), type: 'pop' });
  for (let i = 0; i < 8; i++) c.push({ t: wt('year5', 'rain') + i * 0.09, type: 'pop', gain: 0.4 });
  c.push({ t: wt('year5', 'South'), type: 'down' });
  c.push({ t: wt('year30', 'the'), type: 'whoosh' }, { t: wt('year30', 'carbon'), type: 'rumble', dur: 2.6 });
  c.push({ t: wt('year30', 'heating'), type: 'impact', shake: 0.5 });
  c.push({ t: BEAT.outro.start, type: 'rain', dur: TIM.duration - BEAT.outro.start, gain: 0.8, fadeIn: 0.8 });
  c.push({ t: wt('outro', 'makes'), type: 'impact', shake: 0.5 });
  c.push({ t: wt('outro', 'Follow'), type: 'pop' }, { t: wt('outro', 'more') + 0.1, type: 'click' });
  return c;
}

run({ shots, cues, chunkMax: 3, captionY: 1335 });
