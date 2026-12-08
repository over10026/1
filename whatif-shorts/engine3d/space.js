// Space sets: an asteroid strike seen on the globe (impactSet) and the crater it leaves (craterSet).
import * as THREE from 'three';
import { TAU, clamp, lerp, rnd, noise, ease } from './core3d.js';
import { C, mat, mesh, canvasTex, softTex, makeScene, makeForest, makeFire, makeSmoke, spritePool } from './kit.js';
import { globeSet, lonLat } from './sets.js';

const PI = Math.PI;
// position hash (same point -> same value, so the non-indexed icosahedron stays closed)
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

// ---------------------------------------------------------------- a lumpy low-poly rock, radius ~1
export function rock({ seed = 3, color = '#50535c', detail = 2 } = {}) {
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const p = geo.attributes.position, v = new THREE.Vector3();
  const dents = Array.from({ length: 8 }, (_, i) => new THREE.Vector3(rnd(i, seed) - 0.5, rnd(i, seed + 1) - 0.5, rnd(i, seed + 2) - 0.5).normalize());
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const q = [+(v.x.toFixed(4)), +(v.y.toFixed(4)), +(v.z.toFixed(4))];
    let r = 1 + 0.1 * Math.sin(v.x * 3.1 + seed) * Math.cos(v.y * 2.3 + seed) + 0.07 * (h3(...q) - 0.5);
    for (const d of dents) { const c = v.dot(d); if (c > 0.92) r -= 0.16 * Math.sin((c - 0.92) / 0.08 * PI * 0.5); }
    p.setXYZ(i, v.x * r, v.y * r * 0.86, v.z * r * 0.94);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true }));
}

// ================================================================ IMPACT (globe + asteroid + effects)
// st (plus everything globeSet takes): rock: {pos, scale, heat 0..1, dir [x,y,z] (travel direction)} | null,
//   moon: [x,y,z] | null, dust 0..1 (Phaethon's dust stream), impact: {lon, lat}, boom: seconds since impact (<0 = none),
//   ejecta 0..1 (flight progress), embers 0..1, haze 0..1
export function impactSet({ impact = { lon: 20, lat: 15 } } = {}) {
  const G = globeSet();
  const { R, scene, group } = G;
  const sun = scene.children.find(o => o.isDirectionalLight), hemi = scene.children.find(o => o.isHemisphereLight);
  const sun0 = sun.intensity, hemi0 = hemi.intensity;
  // asteroid + heat glow trailing behind it
  const rk = rock({ seed: 7 }); rk.castShadow = false; scene.add(rk);
  const tail = spritePool(16, softTex, THREE.AdditiveBlending, '#ffb066'); scene.add(tail.group);
  // Moon
  const moonTex = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#a7a39d'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) { g.fillStyle = 'rgba(70,70,78,0.35)'; g.beginPath(); g.ellipse(rnd(i, 71) * w, lerp(h * 0.2, h * 0.8, rnd(i, 72)), 20 + 50 * rnd(i, 73), 12 + 26 * rnd(i, 74), 0, 0, TAU); g.fill(); }
    for (let i = 0; i < 90; i++) { const x = rnd(i, 75) * w, y = rnd(i, 76) * h, r = 2 + 7 * rnd(i, 77); g.strokeStyle = 'rgba(60,60,64,0.45)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); }
  });
  const moon = new THREE.Mesh(new THREE.SphereGeometry(R * 0.273, 48, 24), new THREE.MeshStandardMaterial({ map: moonTex, roughness: 1 }));
  scene.add(moon);
  // dust stream: a band of grains along Phaethon's orbit that Earth runs through
  const NS = 1400, dpos = new Float32Array(NS * 3), dgeo = new THREE.BufferGeometry();
  dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dmat = new THREE.PointsMaterial({ size: 1.0, map: softTex, color: '#d9e6ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const dust = new THREE.Points(dgeo, dmat); dust.frustumCulled = false; scene.add(dust);
  const DUST_DIR = new THREE.Vector3(1, 0.12, 0.55).normalize(), DUST_N = new THREE.Vector3().crossVectors(DUST_DIR, new THREE.Vector3(0, 1, 0)).normalize();
  // impact effects live on the globe group so they turn with it
  const N0 = lonLat(impact.lon, impact.lat, 1).normalize();
  const E1 = new THREE.Vector3().crossVectors(N0, new THREE.Vector3(0, 1, 0)).normalize(), E2 = new THREE.Vector3().crossVectors(N0, E1);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20), new THREE.MeshBasicMaterial({ color: '#ffd08a', transparent: true, opacity: 0, depthWrite: false }));
  // shock ring: a circle on the surface around the impact, growing outward
  const shock = new THREE.Mesh(new THREE.RingGeometry(0.975, 1, 160), new THREE.MeshBasicMaterial({ color: '#fff0c8', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  shock.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), N0); group.add(shock);
  dome.position.copy(N0).multiplyScalar(R); group.add(dome);
  const plume = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#8f7563', transparent: true, opacity: 0, depthWrite: false }));
  plume.position.copy(N0).multiplyScalar(R * 1.06); group.add(plume);
  const scar = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#ff7a2a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  scar.position.copy(N0).multiplyScalar(R * 1.01); group.add(scar);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#fffbe8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }));
  flash.renderOrder = 5; scene.add(flash);
  // ejecta: N grains on ballistic arcs around the globe, then embers where they land
  const NE = 1100, fpos = new Float32Array(NE * 3), lpos = new Float32Array(NE * 3);
  const fgeo = new THREE.BufferGeometry(), lgeo = new THREE.BufferGeometry();
  fgeo.setAttribute('position', new THREE.BufferAttribute(fpos, 3)); lgeo.setAttribute('position', new THREE.BufferAttribute(lpos, 3));
  const fmat = new THREE.PointsMaterial({ size: 0.55, map: softTex, color: '#ffd27a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const lmat = new THREE.PointsMaterial({ size: 0.55, map: softTex, color: '#ff6a24', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const flying = new THREE.Points(fgeo, fmat), landed = new THREE.Points(lgeo, lmat);
  flying.frustumCulled = landed.frustumCulled = false; group.add(flying, landed);
  const EJ = Array.from({ length: NE }, (_, i) => {
    const th = 0.06 + 2.95 * rnd(i, 82) ** 1.5;
    return { a: rnd(i, 81) * TAU, th, hgt: R * (0.06 + 0.55 * (th / PI) * (0.5 + rnd(i, 83))), del: 0.3 * rnd(i, 84), dur: 0.3 + 0.4 * th / PI };
  });
  const tmp = new THREE.Vector3(), dir = new THREE.Vector3();
  const onSphere = (a, th, r, out) => { dir.copy(E1).multiplyScalar(Math.cos(a)).addScaledVector(E2, Math.sin(a)); return out.copy(N0).multiplyScalar(Math.cos(th)).addScaledVector(dir, Math.sin(th)).multiplyScalar(r); };
  // impact winter: a murky shell over everything
  const hazeMat = new THREE.MeshStandardMaterial({ color: '#4a403a', transparent: true, opacity: 0, depthWrite: false, roughness: 1 });
  const haze = new THREE.Mesh(new THREE.SphereGeometry(R * 1.035, 64, 32), hazeMat); group.add(haze);
  const world = new THREE.Vector3();
  return {
    scene, sky: G.sky, R, group, impact,
    // world position of a lon/lat on the surface (after update has turned the globe)
    surface(lon, lat, r = R) { group.updateMatrixWorld(); return group.localToWorld(lonLat(lon, lat, r)); },
    update(t, st) {
      G.update(t, st);
      group.updateMatrixWorld();
      // rock
      const r = st.rock;
      rk.visible = !!r;
      tail.list.forEach(s => (s.visible = false));
      if (r) {
        rk.position.set(...r.pos); rk.scale.setScalar(r.scale);
        rk.rotation.set(t * 0.25 + 0.4, t * 0.6, 0.2);
        const heat = clamp(r.heat || 0);
        rk.material.emissive = rk.material.emissive || new THREE.Color();
        rk.material.emissive.set('#ff7a2a').multiplyScalar(heat * 0.9);
        if (heat > 0.01) {
          const d = new THREE.Vector3(...(r.dir || [0, 0, -1])).normalize();
          tail.list.forEach((s, i) => {
            const k = i / tail.list.length;
            s.visible = true;
            s.position.copy(rk.position).addScaledVector(d, -r.scale * (0.3 + k * 9 * heat));
            const sc = r.scale * (3.2 - 2.4 * k) * (0.85 + 0.3 * noise(t * 9 + i, i)) * (0.5 + 0.5 * heat);
            s.scale.set(sc, sc, 1);
            s.material.opacity = heat * (1 - k) * 0.85;
            s.material.color.set(k < 0.2 ? '#fff2d0' : '#ff9a4a');
          });
        }
      }
      // moon
      moon.visible = !!st.moon; if (st.moon) { moon.position.set(...st.moon); moon.rotation.y = 2.2; }
      // dust stream
      const da = st.dust || 0; dust.visible = da > 0.01; dmat.opacity = da;
      if (dust.visible) for (let i = 0; i < NS; i++) {
        const u = ((rnd(i, 91) + t * 0.012 * (0.8 + 0.4 * rnd(i, 92))) % 1) * 2 - 1; // -1..1 along the stream
        const s = u * 260, w = (rnd(i, 93) - 0.5) * 18 * (1 + Math.abs(u)), hh = (rnd(i, 94) - 0.5) * 7;
        tmp.copy(DUST_DIR).multiplyScalar(s).addScaledVector(DUST_N, w); tmp.y += hh + 0.0009 * s * s;
        dpos[i * 3] = tmp.x; dpos[i * 3 + 1] = tmp.y; dpos[i * 3 + 2] = tmp.z;
      }
      dgeo.attributes.position.needsUpdate = true;
      // impact flash, hot dome, dust plume, glowing scar
      const b = st.boom ?? -1;
      world.copy(N0).multiplyScalar(R); group.localToWorld(world);
      flash.position.copy(world);
      const fl = b >= 0 ? Math.max(0, 1 - b / 0.9) : 0;
      flash.material.opacity = fl; flash.scale.setScalar(R * (1.2 + 5 * (1 - fl)) * (fl > 0 ? 1 : 0));
      const kd = b >= 0 ? ease.out(clamp(b / 3)) : 0;
      dome.visible = b >= 0; dome.scale.setScalar(R * (0.04 + 0.42 * kd));
      dome.material.opacity = b >= 0 ? 0.95 * (1 - clamp((b - 1.5) / 4)) : 0; dome.visible = dome.visible && dome.material.opacity > 0.01;
      if (b < 0.8) dome.material.color.set('#fff1c0').lerp(C('#ff7a1a'), clamp(b / 0.8)); else dome.material.color.set('#ff7a1a').lerp(C('#4f3a2e'), clamp((b - 0.8) / 2.6));
      const th = 0.95 * ease.out(clamp(b / 3.2));
      shock.visible = b > 0 && b < 3.6; shock.position.copy(N0).multiplyScalar(R * 1.012 * Math.cos(th)); shock.scale.setScalar(R * 1.012 * Math.max(0.01, Math.sin(th)));
      shock.material.opacity = 0.95 * (1 - clamp(b / 3.6));
      const kp = b >= 0 ? ease.out(clamp((b - 0.4) / 6)) : 0;
      plume.visible = kp > 0; plume.scale.setScalar(R * 0.5 * kp); plume.material.opacity = 0.5 * kp * (1 - clamp(st.haze || 0));
      scar.material.opacity = b >= 0 ? clamp(b / 0.5) * (0.8 + 0.2 * Math.sin(t * 6)) : 0; scar.scale.setScalar(R * 0.22);
      // ejecta
      const e = st.ejecta || 0, em = st.embers ?? 0;
      flying.visible = e > 0 && e < 1.6; landed.visible = em > 0.01; lmat.opacity = em;
      EJ.forEach((p, i) => {
        const u = clamp((e - p.del) / p.dur);
        if (u > 0 && u < 1) onSphere(p.a, p.th * u, R * 1.01 + p.hgt * Math.sin(PI * u), tmp); else tmp.set(0, 0, 0);
        fpos[i * 3] = tmp.x; fpos[i * 3 + 1] = tmp.y; fpos[i * 3 + 2] = tmp.z;
        if (u >= 1 || (em > 0 && e === 0)) onSphere(p.a, p.th, R * 1.006, tmp); else tmp.set(0, 0, 0);
        lpos[i * 3] = tmp.x; lpos[i * 3 + 1] = tmp.y; lpos[i * 3 + 2] = tmp.z;
      });
      fgeo.attributes.position.needsUpdate = true; lgeo.attributes.position.needsUpdate = true;
      // impact winter
      const hz = clamp(st.haze || 0);
      haze.visible = hz > 0.01; hazeMat.opacity = 0.9 * hz;
      sun.intensity = sun0 * (1 - 0.55 * hz); hemi.intensity = hemi0 * (1 - 0.4 * hz);
    },
  };
}

// ================================================================ CRATER (1 unit = 1 km)
// A 70 km crater in a forested plain. st: { melt 0..1, plume 0..1, fire 0..1, fireT, smoke 0..1, quake 0..1 (rings on the ground),
//   quakeT (start time), sky [top, bottom, sun, hemi] }
export function craterSet({ RC = 35 } = {}) {
  const S = makeScene({ top: '#c98d63', bottom: '#f0c9a0', fog: [140, 520], hemi: ['#ffe7cf', '#5a4a3c', 1.0],
    sun: { color: '#ffd9b0', intensity: 2.6, pos: [120, 90, 60], shadow: 160 } });
  S.sun.shadow.camera.far = 700;
  const add = m => (S.scene.add(m), m);
  // terrain: displaced grid with vertex colours (bowl, central peak, raised rim, ejecta blanket, plain)
  const geo = new THREE.PlaneGeometry(700, 700, 260, 260); geo.rotateX(-PI / 2);
  const p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  const BOWL = C('#3b2d26'), RIM = C('#8a7563'), BLANK = C('#a8927a'), GRASS = C('#6fa24e'), GRASS2 = C('#5e9443'), MELT = C('#ff7a2e');
  const height = (x, z) => {
    const r = Math.hypot(x, z), u = r / RC;
    let y = 0.6 * (noise(x * 0.03, 3) + noise(z * 0.03, 4) - 1);
    if (u < 1) y += -9 * (1 - u * u) + 4.5 * Math.exp(-((r / 5) ** 2)) + 1.2 * Math.sin(u * 14) * u * (1 - u);
    y += 4.2 * Math.exp(-(((r - RC) / 4.5) ** 2));
    if (u >= 1) y += 1.4 * Math.exp(-(r - RC) / 14) * (0.7 + 0.6 * noise(Math.atan2(z, x) * 6, 8));
    return y;
  };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), u = r / RC;
    p.setY(i, height(x, z));
    if (u < 0.35) c.copy(MELT).lerp(BOWL, clamp((u - 0.12) / 0.23));
    else if (u < 0.92) c.copy(BOWL);
    else if (u < 1.12) c.copy(BOWL).lerp(RIM, clamp((u - 0.92) / 0.08));
    else if (u < 1.8) c.copy(BLANK).lerp(GRASS, clamp((u - 1.3) / 0.5));
    else c.copy(rnd(i, 5) < 0.5 ? GRASS : GRASS2);
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const ground = add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 })));
  ground.receiveShadow = true;
  // molten floor glow
  const meltMat = new THREE.MeshBasicMaterial({ color: '#ff8a3a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  add(mesh(new THREE.CircleGeometry(RC * 0.42, 48), meltMat, { pos: [0, -5.2, 0], rot: [-PI / 2, 0, 0], cast: false, receive: false }));
  const meltLight = add(new THREE.PointLight('#ff7a2a', 0, 160, 1.4)); meltLight.position.set(0, 8, 0);
  // forest on the plain (trees are far too big for 1 km units: it reads as a miniature)
  const forest = makeForest({ n: 1300, area: [-330, 330, -330, 330], seed: 13, h: [2.4, 4.2], scale: 1.35,
    keep: (x, z) => { const r = Math.hypot(x, z); return r > RC * 1.55 && r < 320; } });
  { // sit the trees on the terrain: trunks once, leaf blobs through setState (which rebuilds them from forest.blobs)
    const trunks = forest.group.children[0], m = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    for (let i = 0; i < trunks.count; i++) { trunks.getMatrixAt(i, m); m.decompose(v, q, s); v.y += height(v.x, v.z) - 0.2; m.compose(v, q, s); trunks.setMatrixAt(i, m); }
    trunks.instanceMatrix.needsUpdate = true;
    forest.blobs.forEach(b => (b.y += height(b.tree.x, b.tree.z) - 0.2));
    forest.setState({ dry: 0.001 });
  }
  add(forest.group);
  // fires spreading outward through the forest
  const spots = forest.trees.filter((tr, i) => i % 3 === 0).map(tr => ({ x: tr.x, y: height(tr.x, tr.z), z: tr.z, s: 2.2 }));
  const fire = makeFire(spots); add(fire.group);
  const smoke = makeSmoke(Array.from({ length: 14 }, (_, i) => { const a = i / 14 * TAU + 0.2, r = RC * (1.7 + 0.6 * rnd(i, 3)); return [Math.cos(a) * r, 4, Math.sin(a) * r]; }), 8, '#3d3430');
  add(smoke.group);
  const plume = makeSmoke([[0, -2, 0], [6, -2, -4], [-5, -2, 3]], 12, '#6b5c50'); add(plume.group);
  // quake rings on the ground
  const rings = Array.from({ length: 5 }, () => add(mesh(new THREE.RingGeometry(0.93, 1, 96), new THREE.MeshBasicMaterial({ color: '#ffe0a8', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }), { rot: [-PI / 2, 0, 0], cast: false, receive: false })));
  return {
    scene: S.scene, sky: S.sky, S, RC, height,
    update(t, st) {
      if (st.sky) { S.setSky(C(st.sky[0]), C(st.sky[1])); S.sun.intensity = st.sky[2]; S.hemi.intensity = st.sky[3]; }
      const m = clamp(st.melt ?? 1);
      meltMat.opacity = m * (0.75 + 0.25 * Math.sin(t * 5)); meltLight.intensity = m * 2600;
      fire.update(t, { fire: st.fire || 0, fireT: st.fireT || 0, spread: st.spread ?? 2.5, axis: 'r', range: [RC * 1.5, 320], lightPos: [0, 30, 60] });
      forest.setState({ dry: 0.001, burnt: clamp(st.burnt || 0) });
      smoke.update(t, { amount: st.smoke || 0, rise: 60, spreadR: 22, wind: 18, rate: 0.1 });
      plume.update(t, { amount: st.plume || 0, rise: 140, spreadR: 40, wind: 10, rate: 0.08 });
      const q = st.quake || 0, qt = st.quakeT ?? 0;
      rings.forEach((rg, i) => {
        const ph = ((t - qt) * 0.6 + i / rings.length) % 1;
        rg.visible = q > 0 && t >= qt; rg.scale.setScalar(RC * (1.1 + ph * 6)); rg.position.y = 1.5;
        rg.material.opacity = q * (1 - ph) * 0.8;
      });
    },
  };
}
