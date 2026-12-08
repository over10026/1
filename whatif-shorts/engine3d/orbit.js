// Orbit sets for the mega-constellation episode: a globe wrapped in up to 150,000 satellites with a Kessler debris
// cascade (orbitSet), a close-up collision in low orbit (collisionSet), a satellite model, and moving satellites
// in a ground-view sky (addSkySats). Globe: R = 10 units = 6,371 km.
import * as THREE from 'three';
import { TAU, clamp, lerp, rnd, ease } from './core3d.js';
import { C, mat, mesh, canvasTex, softTex, makeScene } from './kit.js';
import { globeSet } from './sets.js';

const PI = Math.PI;
const Box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const RE = 6371;

// ---------------------------------------------------------------- satellite model (faces +x, ~10 m wide, 1 unit = 1 m)
const panelTex = canvasTex(256, 128, (c, w, h) => {
  c.fillStyle = '#16233f'; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#4c6aa8'; c.lineWidth = 2;
  for (let x = 0; x <= w; x += 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
  for (let y = 0; y <= h; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
});
export function satellite({ radiators = false, seed = 1 } = {}) {
  const g = new THREE.Group();
  const foil = mat('#c9a24a', { metalness: 0.75, roughness: 0.35 }), grey = mat('#8d939c', { metalness: 0.5, roughness: 0.45 });
  const panel = new THREE.MeshStandardMaterial({ map: panelTex, metalness: 0.4, roughness: 0.25, emissive: C('#0d1a33'), emissiveIntensity: 0.4 });
  g.add(mesh(Box(2.6, 0.5, 1.4), grey, { pos: [0, 0, 0] }));
  g.add(mesh(Box(2.2, 0.15, 1.2), foil, { pos: [0, 0.32, 0] }));
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.2, 6), grey, { pos: [0, 0.9, 0] }));
  g.add(mesh(new THREE.ConeGeometry(0.45, 0.25, 12, 1, true), grey, { pos: [0, 1.5, 0], rot: [PI, 0, 0] }));
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 6), grey, { pos: [0, 0, s * 1.3], rot: [PI / 2, 0, 0] }));
    g.add(mesh(Box(2.4, 0.06, 4.6), panel, { pos: [0, 0, s * 4.2] }));
  }
  if (radiators) for (const s of [-1, 1]) for (const k of [0, 1]) g.add(mesh(Box(0.05, 3.2, 1.3), mat('#eef1f4', { roughness: 0.5 }), { pos: [s * (1.5 + k * 0.5), -1.6, 0] }));
  g.rotation.y = rnd(seed, 1) * 0.2;
  return g;
}

// ---------------------------------------------------------------- orbitSet
// st: { face, spin, glow, n (satellites shown, real count), ff (orbits per second of video), shells: 0..1 highlight,
//       kessler: {t0, gen (0..3, how far the cascade has gone), k 0..1 opacity}, flash: {t0, at: [lon, lat]} }
const NMAX = 150000, PER = 1e6 / NMAX;            // one point stands for ~7 real satellites at 1 million
const SHELLS = [[340, 53, 0.25], [550, 53, 0.3], [550, 43, 0.15], [560, 97.6, 0.12], [1100, 70, 0.08], [1200, 87.9, 0.1]];
export function orbitSet() {
  const G = globeSet(), R = G.R;
  let sunL = null; G.scene.traverse(o => { if (o.isDirectionalLight) sunL = o; });
  sunL.position.set(40, 10, -8);
  const SUN = sunL.position.clone().normalize();
  // satellites: circular orbits, per-point inclination, RAAN, phase, angular speed (Kepler: ω ∝ r^-1.5)
  const pos = new Float32Array(NMAX * 3), col = new Float32Array(NMAX * 3);
  const orb = new Float32Array(NMAX * 6);   // r, cos i, sin i, raan, phase, omega
  for (let i = 0; i < NMAX; i++) {
    let u = rnd(i, 1), s = 0; while (s < SHELLS.length - 1 && u > SHELLS[s][2]) { u -= SHELLS[s][2]; s++; }
    const [alt, inc] = SHELLS[s], r = R * (1 + (alt + (rnd(i, 2) - 0.5) * 20) / RE), ii = (inc + (rnd(i, 3) - 0.5) * 1.5) * PI / 180;
    orb.set([r, Math.cos(ii), Math.sin(ii), rnd(i, 4) * TAU, rnd(i, 5) * TAU, Math.pow(R / r, 1.5) * (rnd(i, 6) < 0.5 ? 1 : 1)], i * 6);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const sats = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.055, map: softTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sats.frustumCulled = false; G.scene.add(sats);
  // debris: fragments of a few collisions, each generation spreading along its parent orbit into a ring
  const ND = 60000, dpos = new Float32Array(ND * 3), dgeo = new THREE.BufferGeometry();
  dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const debris = new THREE.Points(dgeo, new THREE.PointsMaterial({ size: 0.1, map: softTex, color: C('#ff7a3a').multiplyScalar(2.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  debris.frustumCulled = false; G.scene.add(debris);
  const GENS = [[550, 53, 0.4, 0], [550, 43, 2.1, 1], [340, 53, 4.4, 2], [560, 97.6, 1.0, 2], [1100, 70, 5.2, 3], [550, 53, 3.3, 3]];  // alt, inc, raan, gen
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: C('#fff1c4').multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
  G.scene.add(flash);
  const v = new THREE.Vector3(), w = new THREE.Vector3();
  const place = (out, r, ci, si, raan, u) => {   // orbit plane: tilt by inclination about x, then rotate by RAAN about y
    const x = Math.cos(u) * r, z0 = Math.sin(u) * r, y = z0 * si, z = z0 * ci;
    out.set(x * Math.cos(raan) + z * Math.sin(raan), y, -x * Math.sin(raan) + z * Math.cos(raan)); return out;
  };
  return {
    ...G, R, SUN, place,
    update(t, st = {}) {
      G.update(t, st);
      const n = clamp(Math.round((st.n ?? 0) / PER), 0, NMAX), ff = (st.ff ?? 0.05) * TAU, hl = st.shells ?? 0;
      geo.setDrawRange(0, n); sats.material.size = st.size ?? 0.13;
      for (let i = 0; i < n; i++) {
        const o = i * 6, r = orb[o];
        place(v, r, orb[o + 1], orb[o + 2], orb[o + 3], orb[o + 4] + orb[o + 5] * ff * t);
        pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
        // in Earth's shadow? (behind the planet and inside its cylinder)
        const d = v.x * SUN.x + v.y * SUN.y + v.z * SUN.z;
        const lit = d > 0 || (r * r - d * d) > R * R * 1.0;
        const b = lit ? (st.bright ?? 1.5) : 0.1, warm = hl * (r > R * 1.12 ? 1 : 0);
        col[i * 3] = b * (0.9 + 0.1 * warm); col[i * 3 + 1] = b * (0.95 - 0.25 * warm); col[i * 3 + 2] = b * (1 - 0.6 * warm);
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
      // Kessler cascade
      const K = st.kessler;
      debris.visible = !!K;
      if (K) {
        const gen = K.gen ?? 0; let m = 0;
        GENS.forEach(([alt, inc, raan, g], gi) => {
          const age = gen - g; if (age <= 0) return;
          const r = R * (1 + alt / RE), ii = inc * PI / 180, cnt = Math.min(Math.floor(ND / GENS.length), ND - m);
          const spread = Math.min(1, age * 0.55);          // 0: a tight cloud, 1: a full ring around the planet
          for (let j = 0; j < cnt; j++, m++) {
            const q = m * 7 + 3;
            const u = gi * 1.7 + (rnd(q, 1) - 0.5) * TAU * spread + ff * t * (1 + (rnd(q, 2) - 0.5) * 0.02);
            const dr = (rnd(q, 3) - 0.5) * 0.06 * (0.3 + spread), di = (rnd(q, 4) - 0.5) * 0.05, dn = (rnd(q, 5) - 0.5) * 0.08;
            place(w, r + dr, Math.cos(ii + di), Math.sin(ii + di), raan + dn, u);
            dpos[m * 3] = w.x; dpos[m * 3 + 1] = w.y; dpos[m * 3 + 2] = w.z;
          }
        });
        dgeo.setDrawRange(0, m); dgeo.attributes.position.needsUpdate = true;
        debris.material.opacity = clamp(K.k ?? 1);
      }
      const F = st.flash;
      if (F) {
        const [alt, inc, raan] = GENS[F.gen ?? 0], r = R * (1 + alt / RE), ii = inc * PI / 180;
        place(w, r, Math.cos(ii), Math.sin(ii), raan, (F.gen ?? 0) * 1.7 + ff * t);
        flash.position.copy(w); const a = clamp((t - F.t0) / 0.5);
        flash.material.opacity = t >= F.t0 ? (1 - a) : 0; flash.scale.setScalar(R * (0.12 + 0.4 * ease.out(a)));
      } else flash.material.opacity = 0;
    },
  };
}

// ---------------------------------------------------------------- collisionSet: two satellites meet at 10 km/s (1 unit = 1 m)
// Earth's limb below, black sky. st: { tc (time of impact), slow (playback factor; 1 = real speed), approach (m at tc-1s) }
export function collisionSet() {
  const S = makeScene({ top: '#000002', bottom: '#02040c', fog: null, hemi: ['#9fb6ff', '#06060a', 0.25], sun: { color: '#ffffff', intensity: 1.8, pos: [30, 20, 25], shadow: 0 } });
  const add = m => (S.scene.add(m), m);
  const sp = new Float32Array(1500 * 3);
  for (let i = 0; i < 1500; i++) { const u = rnd(i, 1) * 2 - 1, a = rnd(i, 2) * TAU, r = 1200, s = Math.sqrt(1 - u * u); sp.set([Math.cos(a) * s * r, u * r, Math.sin(a) * s * r], i * 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.8, color: '#ffffff', sizeAttenuation: false })));
  // Earth's limb: a big sphere far below with a blue edge glow
  const earthTex = canvasTex(1024, 512, (c, w, h) => {
    c.fillStyle = '#17467e'; c.fillRect(0, 0, w, h);
    c.filter = 'blur(6px)'; for (let i = 0; i < 10; i++) { c.fillStyle = '#5b8f4e'; c.beginPath(); c.ellipse(rnd(i, 11) * w, rnd(i, 12) * h, 40 + 90 * rnd(i, 13), 20 + 50 * rnd(i, 14), rnd(i, 15) * 3, 0, TAU); c.fill(); } c.filter = 'none';
    for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(255,255,255,${0.25 + 0.5 * rnd(i, 7)})`; c.beginPath(); c.ellipse(rnd(i, 1) * w, rnd(i, 2) * h, 10 + 60 * rnd(i, 3), 4 + 14 * rnd(i, 4), rnd(i, 5) * 3, 0, TAU); c.fill(); }
  });
  const earth = add(mesh(new THREE.SphereGeometry(1800, 96, 48), new THREE.MeshStandardMaterial({ map: earthTex, roughness: 0.9 }), { pos: [0, -1870, -400], rot: [0, 0, PI / 2], cast: false }));
  const rim = add(new THREE.Mesh(new THREE.SphereGeometry(1840, 96, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 w = modelMatrix * vec4(position,1.); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vV; void main(){ float f = pow(clamp(1. + dot(vN, vV), 0., 1.), 4.); gl_FragColor = vec4(vec3(0.3,0.6,1.) * f * 0.7, 1.); }',
  })));
  rim.position.set(0, -1870, -400);
  const A = satellite({ seed: 2 }), B = satellite({ seed: 5 }); add(A); add(B);
  const D = add(satellite({ radiators: true, seed: 7 })); D.scale.setScalar(1.6);   // st.dc: one orbital data centre on its own
  // fragments: a burst that keeps the pair's mean momentum (both move apart from the impact point)
  const NF = 2500, fpos = new Float32Array(NF * 3), fgeo = new THREE.BufferGeometry(); fgeo.setAttribute('position', new THREE.BufferAttribute(fpos, 3));
  const frags = add(new THREE.Points(fgeo, new THREE.PointsMaterial({ size: 0.09, map: softTex, color: C('#ffd2a0').multiplyScalar(1.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  frags.frustumCulled = false;
  const fl = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: C('#ffffff').multiplyScalar(2.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })));
  return {
    scene: S.scene, sky: null, A, B, fx: { bloom: { strength: 0.9, threshold: 0.9, radius: 0.5 } },
    update(t, st = {}) {
      const tc = st.tc ?? 2, slow = st.slow ?? 1 / 400, tau = (t - tc) * 10000 * slow, fs = st.spread ?? 1;   // metres travelled by each since impact (10 km/s closing → 5 km/s each)
      const pre = tau < 0;
      A.visible = B.visible = pre;
      A.position.set(Math.min(tau, 0) * 0.5 - 1.3, 0, 0); B.position.set(-Math.min(tau, 0) * 0.5 + 1.3, 0.4, 0.6);
      A.rotation.set(0.2, 0.3, t * 0.2); B.rotation.set(-0.3, 2.6, -t * 0.25);
      frags.visible = !pre;
      if (!pre) for (let i = 0; i < NF; i++) {
        const u = rnd(i, 1) * 2 - 1, a = rnd(i, 2) * TAU, s = Math.sqrt(1 - u * u), sp = 0.15 + rnd(i, 3) ** 2 * 0.85;
        const d = sp * tau * fs; fpos[i * 3] = Math.cos(a) * s * d * 1.2; fpos[i * 3 + 1] = u * d * 0.8; fpos[i * 3 + 2] = Math.sin(a) * s * d;
      }
      fgeo.attributes.position.needsUpdate = true;
      const fk = clamp((t - tc) / 0.3); fl.material.opacity = t >= tc ? (1 - fk) ** 2 : 0; fl.scale.setScalar(1.5 + 7 * ease.out(fk));
      earth.rotation.y = t * 0.004;
      D.visible = !!st.dc;
      if (st.dc) { A.visible = B.visible = frags.visible = false; fl.material.opacity = 0; D.rotation.set(0.25, 0.5 + t * 0.12, 0.12); }
    },
  };
}

// ---------------------------------------------------------------- moving satellites in a ground-view night sky
// Wraps a set's update. st.satSky: { n (points shown, up to 4000), speed (deg/s), flare 0..1 }
export function addSkySats(set, { N = 4000, R = 700 } = {}) {
  const pos = new Float32Array(N * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 5, map: softTex, color: C('#fff4dc').multiplyScalar(1.6), sizeAttenuation: false, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  const tpos = new Float32Array(N * 6), tgeo = new THREE.BufferGeometry(); tgeo.setAttribute('position', new THREE.BufferAttribute(tpos, 3));
  const trails = new THREE.LineSegments(tgeo, new THREE.LineBasicMaterial({ color: C('#fff4dc'), transparent: true, opacity: 0.22, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = trails.frustumCulled = false; set.scene.add(pts); set.scene.add(trails);
  // re-entry fireballs: a hot head and a long orange tail sliding down the sky
  const NB = 24, fb = [], fbMat = new THREE.LineBasicMaterial({ color: C('#ffb15a').multiplyScalar(2), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
  for (let i = 0; i < NB; i++) {
    const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: C('#fff0c8').multiplyScalar(3), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const tail = new THREE.Line(lg, fbMat); tail.frustumCulled = false;
    set.scene.add(head); set.scene.add(tail); fb.push({ head, tail });
  }
  const a0 = new THREE.Vector3(), b0 = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3();
  const base = set.update;
  set.update = (t, st = {}) => {
    base(t, st);
    // st.fireballs: { t0, every (s between fireballs), life (s), az [min, max], el [min, max] degrees (az 0 = -z, 90 = +x) }
    const F = st.fireballs;
    fb.forEach(({ head, tail }, i) => {
      const tt = F ? t - F.t0 - i * (F.every ?? 0.7) : -1, life = F?.life ?? 2.6, k = tt / life;
      const on = F && k > 0 && k < 1; head.visible = tail.visible = !!on;
      if (!on) return;
      const [z0, z1] = F.az ?? [-60, 60], az = (z0 + (z1 - z0) * rnd(i, 21)) * PI / 180, [e0, e1] = F.el ?? [34, 56], el0 = (e0 + (e1 - e0) * rnd(i, 22)) * PI / 180, dir = rnd(i, 23) < 0.5 ? -1 : 1;
      const sky = (u, out) => { const el = el0 - u * 0.5, a = az + dir * u * 0.45; return out.set(Math.sin(a) * Math.cos(el), Math.sin(el), -Math.cos(a) * Math.cos(el)).multiplyScalar(R * 0.9); };
      sky(k, p); sky(Math.max(0, k - 0.35), q);
      head.position.copy(p); head.scale.setScalar(R * 0.022 * (1 - 0.5 * k)); head.material.opacity = Math.min(1, (1 - k) * 3, k * 8);
      const a = tail.geometry.attributes.position; a.setXYZ(0, p.x, p.y, p.z); a.setXYZ(1, q.x, q.y, q.z); a.needsUpdate = true;
    });
    const S = st.satSky; pts.visible = trails.visible = !!S;
    if (!S) return;
    const n = Math.min(N, S.n ?? 0), sp = (S.speed ?? 0.6) * PI / 180;
    const at = (i, tt, out) => {   // each satellite moves along a great circle through the sky
      a0.set(rnd(i, 1) - 0.5, rnd(i, 2) * 0.6, rnd(i, 3) - 0.5).normalize();
      b0.set(rnd(i, 4) - 0.5, 0.15, rnd(i, 5) - 0.5).normalize();
      const ang = rnd(i, 6) * TAU + tt * sp * (0.7 + 0.6 * rnd(i, 7));
      return out.copy(a0).multiplyScalar(Math.cos(ang)).addScaledVector(b0.cross(a0).normalize(), Math.sin(ang));
    };
    for (let i = 0; i < n; i++) {
      at(i, t, p); const hide = p.y < 0.04 || rnd(i, 8) > (S.lit ?? 1);   // below the horizon or in Earth's shadow
      const y = hide ? -2 : p.y;
      pos[i * 3] = p.x * R; pos[i * 3 + 1] = y * R; pos[i * 3 + 2] = p.z * R;
      tpos.set([p.x * R, y * R, p.z * R], i * 6);
      at(i, t - (S.trail ?? 0.6), p);
      tpos.set([p.x * R, hide ? -2 * R : p.y * R, p.z * R], i * 6 + 3);
    }
    geo.setDrawRange(0, n); geo.attributes.position.needsUpdate = true;
    tgeo.setDrawRange(0, n * 2); tgeo.attributes.position.needsUpdate = true;
  };
  return set;
}
