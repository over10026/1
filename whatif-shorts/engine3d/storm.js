// Solar-storm sets (Carrington episode). No people: the story is told with the Sun, the planet, the sky and machines.
//   sunSet()          the Sun with spots, a flare, prominences and a CME that travels to a small Earth (NOT TO SCALE)
//   stormGlobeSet()   Earth with its magnetic field, solar wind, aurora ovals, satellites and city lights that can fail
//   addAurora(set)    aurora curtains in the sky of any ground set (st.aurora)
//   telegraphSet()    an 1859 telegraph desk that sparks and sets its paper alight (1 unit = 1 cm)
//   substationSet()   a big grid transformer at night that overheats and arcs, with a skyline that goes dark (1 unit = 1 m)
//   nearMissSet()     top-down inner solar system: Sun, Earth's orbit, Earth, STEREO-A and a CME fired in any direction
import * as THREE from 'three';
import { TAU, clamp, lerp, rnd, ease, noise } from './core3d.js';
import { C, mat, mesh, canvasTex, softTex, flameTex, makeScene, spritePool, makeFire, makeSmoke, capybara } from './kit.js';
import { globeSet, lonLat } from './sets.js';
import { ALL_LAND } from './geo.js';

const PI = Math.PI;
const Box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const GLSL_NOISE = `
float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int k = 0; k < 4; k++) { s += a * n3(p); p *= 2.03; a *= 0.5; } return s; }
`;

export function starField(scene, n = 1800, r = 900) {
  const sp = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const u = rnd(i, 1) * 2 - 1, a = rnd(i, 2) * TAU, s = Math.sqrt(1 - u * u); sp.set([Math.cos(a) * s * r, u * r, Math.sin(a) * s * r], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ size: 2.2, color: '#ffffff', sizeAttenuation: false, fog: false }));
  scene.add(p); return p;
}

// small Earth texture (ocean, land, ice, a few clouds)
let _earth = null;
export function earthTex() {
  if (_earth) return _earth;
  const X = (lo, w) => (lo + 180) / 360 * w, Y = (la, h) => (90 - la) / 180 * h;
  return (_earth = canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#2a78c4'; g.fillRect(0, 0, w, h);
    for (const poly of ALL_LAND) { g.beginPath(); poly.forEach(([lo, la], i) => (i ? g.lineTo(X(lo, w), Y(la, h)) : g.moveTo(X(lo, w), Y(la, h)))); g.closePath(); g.fillStyle = '#5cae4c'; g.fill(); }
    g.fillStyle = '#f4f8fb'; g.fillRect(0, Y(-68, h), w, h); g.fillRect(0, 0, w, Y(78, h));
    for (let i = 0; i < 50; i++) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(rnd(i, 4) * w, lerp(h * 0.15, h * 0.85, rnd(i, 5)), 20 + 45 * rnd(i, 6), 4 + 5 * rnd(i, 7), 0, 0, TAU); g.fill(); }
  }));
}

// city lights texture (warm dots inside the land outlines)
let _lights = null;
function cityLightsTex() {
  if (_lights) return _lights;
  return (_lights = canvasTex(2048, 1024, (c, w, h) => {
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
        if (rnd(seed, 3) > (la > 10 && la < 55 ? 1 : 0.45) || !c.isPointInPath(path, X(lo), Y(la))) continue;
        c.fillStyle = `rgba(255,${Math.round(190 + 40 * rnd(seed, 5))},120,${0.35 + 0.65 * rnd(seed, 4) ** 2})`;
        c.fillRect(X(lo), Y(la), rnd(seed, 6) > 0.9 ? 3 : 2, 2);
      }
    }
  }));
}

// dipole field lines drawn as glowing dots; squashed on the day side and stretched into a tail on the night side
export function fieldDots(R, { Ls = [1.5, 2.0, 2.7, 3.6], nLon = 12, per = 90, size = 0.2 } = {}) {
  const N = Ls.length * nLon * per, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size, map: softTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false;
  const e1 = V(0, 0, 0), e2 = V(0, 0, 0), p = V(0, 0, 0), tmp = V(1, 0, 0);
  return {
    points: pts,
    // axis: magnetic north (world, unit); sun: unit vector to the Sun; centre: world position of the planet
    update(t, { axis, sun, centre = V(0, 0, 0), squash = 0, k = 1, flow = 1 }) {
      pts.visible = k > 0.01; pts.material.opacity = clamp(k);
      e1.copy(Math.abs(axis.x) < 0.9 ? tmp.set(1, 0, 0) : tmp.set(0, 0, 1)).cross(axis).normalize(); e2.crossVectors(axis, e1);
      let m = 0;
      Ls.forEach((L, li) => {
        const th0 = Math.asin(Math.sqrt(1 / L));
        for (let j = 0; j < nLon; j++) {
          const ph = j / nLon * TAU + li * 0.4;
          for (let q = 0; q < per; q++, m++) {
            const th = lerp(th0, PI - th0, q / (per - 1)), r = L * R * Math.sin(th) ** 2;
            const sx = Math.sin(th) * Math.cos(ph), sy = Math.sin(th) * Math.sin(ph), cz = Math.cos(th);
            p.set(e1.x * sx + e2.x * sy + axis.x * cz, e1.y * sx + e2.y * sy + axis.y * cz, e1.z * sx + e2.z * sy + axis.z * cz);
            const s = p.dot(sun), hgt = clamp((r / R - 1) / 2.5);
            let rr = r;
            if (s > 0) rr = r * (1 - squash * 0.5 * s * hgt);
            p.multiplyScalar(rr);
            if (s < 0) p.addScaledVector(sun, -squash * 1.6 * (-s) * (rr - R));
            p.add(centre);
            pos[m * 3] = p.x; pos[m * 3 + 1] = p.y; pos[m * 3 + 2] = p.z;
            const b = 0.35 + 1.6 * Math.pow(((q / per - t * 0.25 * flow + rnd(li * 31 + j, 4)) % 1 + 1) % 1, 10);
            col[m * 3] = 0.35 * b; col[m * 3 + 1] = 0.75 * b; col[m * 3 + 2] = 1.4 * b;
          }
        }
      });
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    },
  };
}

// ================================================================ THE SUN (radius 30 at the origin) + a small Earth at EARTH
// st: { flare: {t0}, cme: {t0, k 0..1 (trip from Sun to Earth)}, spots 0..1, earth 0..1 (show the small Earth), field: {k, squash},
//       proms 0..1, spin }
function makeSunMat(spots, radii) {
  return new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, flare: { value: 0 }, spot: { value: spots }, spotR: { value: radii }, spotK: { value: 1 } },
    vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vW; void main(){ vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: GLSL_NOISE + `
      uniform float time; uniform float flare; uniform vec3 spot[3]; uniform float spotR[3]; uniform float spotK;
      varying vec3 vP; varying vec3 vN; varying vec3 vW;
      void main(){
        vec3 p = normalize(vP);
        float g = fbm(p * 38.0 + vec3(0.0, time * 0.12, 0.0)), g2 = fbm(p * 6.0 - vec3(time * 0.04));
        vec3 c = mix(vec3(0.95, 0.3, 0.03), vec3(1.0, 0.8, 0.36), smoothstep(0.28, 0.8, g * 0.75 + g2 * 0.4));
        float mu = clamp(dot(normalize(vN), normalize(cameraPosition - vW)), 0.0, 1.0);
        c *= (0.38 + 0.62 * pow(mu, 0.5)) * 1.12;
        for (int i = 0; i < 3; i++) {
          float d = acos(clamp(dot(p, spot[i]), -1.0, 1.0)), r = spotR[i] * spotK;
          float pen = smoothstep(r, r * 0.55, d), um = smoothstep(r * 0.55, r * 0.3, d);
          c *= 1.0 - 0.5 * pen - 0.42 * um;
          c += vec3(1.0, 0.96, 0.9) * flare * (i == 0 ? 7.0 : 2.0) * smoothstep(r * 2.6, r * 0.7, d) * (0.7 + 0.3 * n3(p * 60.0 + time));
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}
const SPOTS = [[0.25, 0.32, 0.93, 0.09], [0.12, 0.22, 0.97, 0.045], [0.36, 0.28, 0.89, 0.035]];
export function sunSet({ EARTH = [150, -12, 0], ER = 4 } = {}) {
  const S = makeScene({ top: '#000004', bottom: '#020208', fog: null, hemi: ['#ffffff', '#000000', 0.15], sun: { color: '#fff2dc', intensity: 3.2, pos: [0, 0, 0], shadow: 0 } });
  const add = m => (S.scene.add(m), m);
  starField(S.scene);
  const RS = 30, D = V(...EARTH).normalize();
  const spots = SPOTS.map(([x, y, z]) => V(x, y, z).normalize());
  const sunMat = makeSunMat(spots, SPOTS.map(s => s[3]));
  const sun = add(new THREE.Mesh(new THREE.SphereGeometry(RS, 96, 64), sunMat));
  sun.userData.noAO = true;
  const corona = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: C('#ff8a2c'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.45 })));
  corona.scale.setScalar(RS * 2.7);
  const corona2 = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: C('#ffb36a'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.16 })));
  corona2.scale.setScalar(RS * 4.6);
  // prominence loops over the active region
  const promMat = new THREE.MeshBasicMaterial({ color: C('#ff5a1f').multiplyScalar(2.2), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const proms = [];
  for (let i = 0; i < 4; i++) {
    const a = spots[0].clone().add(V(rnd(i, 1) - 0.5, rnd(i, 2) - 0.5, 0).multiplyScalar(0.35)).normalize().multiplyScalar(RS);
    const b = spots[0].clone().add(V(rnd(i, 3) - 0.5, rnd(i, 4) - 0.5, 0).multiplyScalar(0.35)).normalize().multiplyScalar(RS);
    const mid = a.clone().add(b).multiplyScalar(0.5).normalize().multiplyScalar(RS * (1.18 + 0.12 * rnd(i, 5)));
    const m = add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 40, 0.35 + 0.25 * rnd(i, 6), 6), promMat));
    proms.push(m);
  }
  const flareS = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: C('#fff6ea').multiplyScalar(4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })));
  flareS.position.copy(spots[0]).multiplyScalar(RS * 1.02);
  // CME: a bubble of plasma (shell + legs) that grows as it travels along D
  const NC = 9000, cpos = new Float32Array(NC * 3), ccol = new Float32Array(NC * 3);
  const cgeo = new THREE.BufferGeometry(); cgeo.setAttribute('position', new THREE.BufferAttribute(cpos, 3)); cgeo.setAttribute('color', new THREE.BufferAttribute(ccol, 3));
  const cme = add(new THREE.Points(cgeo, new THREE.PointsMaterial({ size: 1.1, map: softTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  cme.frustumCulled = false;
  const dirs = [];
  for (let i = 0; i < NC; i++) { const u = rnd(i, 11) * 2 - 1, a = rnd(i, 12) * TAU, s = Math.sqrt(1 - u * u); dirs.push(V(Math.cos(a) * s, u, Math.sin(a) * s)); }
  // the small Earth (with its magnetic field) at EARTH
  const E = V(...EARTH);
  const earth = add(mesh(new THREE.SphereGeometry(ER, 48, 32), new THREE.MeshStandardMaterial({ map: earthTex(), roughness: 0.8 }), { pos: EARTH, rot: [0.4, 2.2, 0], cast: false }));
  const eglow = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#7fc8ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 })));
  eglow.position.copy(E); eglow.scale.setScalar(ER * 3.2);
  const field = fieldDots(ER, { Ls: [1.6, 2.3, 3.2], nLon: 8, per: 70, size: 0.32 }); add(field.points);
  const axis = V(0.15, 1, 0.1).normalize(), toSun = E.clone().negate().normalize();
  S.sun.target.position.copy(E);
  return {
    scene: S.scene, sky: S.sky, RS, D, EARTH: E, spot: spots[0].clone().multiplyScalar(RS),
    fx: { ao: false, bloom: { strength: 0.7, threshold: 1.05, radius: 0.55 } },
    update(t, st = {}) {
      sunMat.uniforms.time.value = t; sun.rotation.y = (st.spin ?? 0.01) * t;
      sunMat.uniforms.spotK.value = st.spots ?? 1;
      const F = st.flare, fk = F ? (t < F.t0 ? 0 : Math.exp(-(t - F.t0) * 0.9) * clamp((t - F.t0) / 0.15)) : 0;
      sunMat.uniforms.flare.value = fk;
      flareS.material.opacity = clamp(fk); flareS.scale.setScalar(RS * (0.3 + 0.9 * fk));
      flareS.position.copy(spots[0]).applyAxisAngle(V(0, 1, 0), sun.rotation.y).multiplyScalar(RS * 1.02);
      proms.forEach((m, i) => { m.visible = (st.proms ?? 1) > 0.01; m.rotation.y = sun.rotation.y; m.scale.setScalar(1 + 0.03 * Math.sin(t * 1.3 + i)); });
      promMat.opacity = 0.85 * (st.proms ?? 1);
      const K = st.cme; cme.visible = !!K;
      if (K) {
        const k = clamp(K.k ?? 0), dist = E.length() - RS - ER * 2.2;
        const s = dist * k, rb = RS * 0.35 + s * 0.42 + RS * 0.5 * ease.out(clamp(k * 6));
        const ctr = D.clone().multiplyScalar(RS + s * 0.98 - rb * 0.25);
        for (let i = 0; i < NC; i++) {
          const d = dirs[i]; let x, y, z, b;
          if (i % 5 === 0) {   // legs: strands from the Sun's surface to the trailing edge of the bubble
            const f = rnd(i, 13), base = D.clone().multiplyScalar(RS).addScaledVector(d, RS * 0.18);
            const tip = ctr.clone().addScaledVector(d, rb * 0.6).addScaledVector(D, -rb * 0.5);
            x = lerp(base.x, tip.x, f); y = lerp(base.y, tip.y, f); z = lerp(base.z, tip.z, f); b = 0.6;
          } else {
            const shell = 0.82 + 0.18 * Math.sqrt(rnd(i, 14)), front = Math.max(0, d.dot(D));
            const r = rb * shell * (1 + 0.15 * front) * (1 + 0.06 * Math.sin(t * 2 + i));
            x = ctr.x + d.x * r; y = ctr.y + d.y * r; z = ctr.z + d.z * r; b = 0.55 + 1.1 * front;
          }
          cpos[i * 3] = x; cpos[i * 3 + 1] = y; cpos[i * 3 + 2] = z;
          const fade = (1 - 0.45 * k) * clamp(k * 20);
          ccol[i * 3] = 1.6 * b * fade; ccol[i * 3 + 1] = 0.85 * b * fade; ccol[i * 3 + 2] = 0.4 * b * fade;
        }
        cgeo.attributes.position.needsUpdate = true; cgeo.attributes.color.needsUpdate = true;
      }
      const ek = st.earth ?? 1; earth.visible = eglow.visible = ek > 0.01; earth.rotation.y = 2.2 + t * 0.05;
      const fl = st.field; field.update(t, { axis, sun: toSun, centre: E, squash: fl?.squash ?? 0, k: (fl?.k ?? 0.8) * ek });
    },
  };
}

// ================================================================ STORM GLOBE (R = 10)
// st: { face, spin, glow, lights 0..1, cut (latitude ° beyond which cities are dark; 90 = none), kill 0..1 (share of lights dead),
//       flick 0..1, aurora: {lat (° magnetic), k, red 0..1}, field: {k, squash}, wind: {k, speed}, sats: {k, fail 0..1, drag 0..1} }
const MAG_POLE = [-72.7, 80.7];
export function stormGlobeSet() {
  const G = globeSet(), R = G.R;
  let sunL = null; G.scene.traverse(o => { if (o.isDirectionalLight) sunL = o; });
  sunL.position.set(60, 8, 14);
  const SUN = sunL.position.clone().normalize();
  const axisL = lonLat(...MAG_POLE, 1).normalize();          // magnetic north in the globe's own frame
  // city lights that can fail (by latitude band + random)
  const lightsMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: cityLightsTex() }, sun: { value: SUN }, k: { value: 1 }, cut: { value: 90 }, kill: { value: 0 }, flick: { value: 0 }, time: { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D map; uniform vec3 sun; uniform float k, cut, kill, flick, time; varying vec2 vUv; varying vec3 vN;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        float night = smoothstep(0.05, -0.2, dot(normalize(vN), sun));
        float lat = abs(vUv.y - 0.5) * 180.0, cell = hh(floor(vUv * vec2(256.0, 128.0)));
        float alive = (1.0 - smoothstep(cut - 3.0, cut + 3.0, lat)) * step(kill, cell);
        alive *= 1.0 - flick * step(0.5, fract(sin(time * 23.0 + cell * 91.0) * 7.3));
        gl_FragColor = vec4(texture2D(map, vUv).rgb * night * k * alive * 2.2, 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  G.group.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.002, 96, 48), lightsMat));
  // aurora glow band on the surface (both ovals)
  const auroraU = { axis: { value: axisL }, sun: { value: SUN }, lat: { value: 67 }, k: { value: 0 }, red: { value: 0 }, time: { value: 0 } };
  const bandMat = new THREE.ShaderMaterial({
    uniforms: auroraU,
    vertexShader: 'varying vec3 vL; varying vec3 vN; void main(){ vL = normalize(position); vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 axis, sun; uniform float lat, k, red, time; varying vec3 vL; varying vec3 vN;
      void main(){
        float ml = degrees(asin(clamp(dot(vL, axis), -1.0, 1.0)));
        vec3 e1 = normalize(cross(axis, abs(axis.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), e2 = cross(axis, e1);
        float lo = atan(dot(vL, e2), dot(vL, e1));
        float d = abs(ml) - lat, w = 2.2 + 0.08 * (70.0 - lat);
        float band = exp(-d * d / (w * w)) * (0.6 + 0.4 * sin(lo * 13.0 + time * 1.4 + 3.0 * sin(lo * 3.0 - time * 0.35)));
        float night = 0.08 + 0.92 * smoothstep(0.15, -0.25, dot(normalize(vN), sun));
        vec3 c = mix(vec3(0.2, 1.0, 0.45), vec3(1.0, 0.18, 0.28), clamp(red + 0.5 * smoothstep(0.0, w, d), 0.0, 1.0));
        gl_FragColor = vec4(c * band * k * night * 2.2, 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  G.group.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.006, 128, 64), bandMat));
  // aurora curtains standing on the ovals (rebuilt when the latitude changes)
  const NS = 256, cv = new Float32Array(2 * (NS + 1) * 2 * 3), cuv = new Float32Array(2 * (NS + 1) * 2 * 2), cidx = [];
  for (let h = 0; h < 2; h++) for (let i = 0; i < NS; i++) { const a = h * (NS + 1) * 2 + i * 2; cidx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  for (let h = 0; h < 2; h++) for (let i = 0; i <= NS; i++) { const a = h * (NS + 1) * 2 + i * 2; cuv.set([i / NS, 0, i / NS, 1], a * 2); }
  const cgeo = new THREE.BufferGeometry(); cgeo.setAttribute('position', new THREE.BufferAttribute(cv, 3)); cgeo.setAttribute('uv', new THREE.BufferAttribute(cuv, 2)); cgeo.setIndex(cidx);
  const curtMat = new THREE.ShaderMaterial({
    uniforms: auroraU,
    vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }',
    fragmentShader: GLSL_NOISE + `uniform vec3 sun; uniform float k, red, time; varying vec2 vUv; varying vec3 vW;
      void main(){
        float rays = 0.35 + 0.65 * n3(vec3(vUv.x * 160.0, time * 0.8, 0.0)) * (0.6 + 0.4 * sin(vUv.x * 40.0 + time));
        float a = pow(1.0 - vUv.y, 1.6) * smoothstep(0.0, 0.08, vUv.y);
        float night = 0.03 + 0.97 * smoothstep(0.2, -0.2, dot(normalize(vW), sun));
        vec3 c = mix(vec3(0.2, 1.0, 0.45), vec3(1.0, 0.2, 0.3), clamp(red + vUv.y * 0.9, 0.0, 1.0));
        gl_FragColor = vec4(c * a * rays * k * night * 2.4, 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const curtain = new THREE.Mesh(cgeo, curtMat); curtain.frustumCulled = false; G.group.add(curtain);
  let lastLat = null;
  const e1 = V(0, 0, 0), e2 = V(0, 0, 0), q = V(0, 0, 0);
  e1.copy(V(0, 1, 0)).cross(axisL).normalize(); e2.crossVectors(axisL, e1);
  function buildCurtain(L) {
    const la = L * PI / 180;
    for (let h = 0; h < 2; h++) for (let i = 0; i <= NS; i++) {
      const lo = i / NS * TAU, s = h ? -1 : 1, wob = 1 + 0.02 * Math.sin(lo * 7);
      q.copy(axisL).multiplyScalar(s * Math.sin(la)).addScaledVector(e1, Math.cos(la) * Math.cos(lo)).addScaledVector(e2, Math.cos(la) * Math.sin(lo)).normalize();
      const a = (h * (NS + 1) * 2 + i * 2) * 3;
      cv.set([q.x * R * 1.006, q.y * R * 1.006, q.z * R * 1.006, q.x * R * 1.11 * wob, q.y * R * 1.11 * wob, q.z * R * 1.11 * wob], a);
    }
    cgeo.attributes.position.needsUpdate = true;
  }
  // magnetic field + solar wind
  const field = fieldDots(R); G.scene.add(field.points);
  const NW = 3200, wpos = new Float32Array(NW * 3), wgeo = new THREE.BufferGeometry(); wgeo.setAttribute('position', new THREE.BufferAttribute(wpos, 3));
  const wind = new THREE.Points(wgeo, new THREE.PointsMaterial({ size: 0.2, map: softTex, color: C('#ffc46a').multiplyScalar(1.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  wind.frustumCulled = false; G.scene.add(wind);
  const wb = V(0, 1, 0).cross(SUN).normalize(), wc = V(0, 0, 0).crossVectors(SUN, wb);
  // satellites: LEO, GPS (MEO) and GEO rings (radii NOT TO SCALE)
  const NSAT = 900, spos = new Float32Array(NSAT * 3), scol = new Float32Array(NSAT * 3), sorb = [];
  for (let i = 0; i < NSAT; i++) {
    const u = rnd(i, 41), shell = u < 0.62 ? 0 : u < 0.86 ? 1 : 2;
    const r = R * [1.09, 1.9, 2.45][shell], inc = shell === 2 ? 0 : [53, 55, 0][shell] * PI / 180 + (rnd(i, 42) - 0.5) * 0.5;
    sorb.push({ r, ci: Math.cos(inc), si: Math.sin(inc), raan: rnd(i, 43) * TAU, ph: rnd(i, 44) * TAU, w: Math.pow(R / r, 1.5) * 0.35, shell, fail: rnd(i, 45) });
  }
  const sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.BufferAttribute(spos, 3)); sgeo.setAttribute('color', new THREE.BufferAttribute(scol, 3));
  const sats = new THREE.Points(sgeo, new THREE.PointsMaterial({ size: 0.3, map: softTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sats.frustumCulled = false; G.scene.add(sats);
  const axisW = V(0, 0, 0);
  return {
    ...G, R, SUN,
    fx: { ao: false, bloom: { strength: 0.85, threshold: 0.9, radius: 0.5 } },
    update(t, st = {}) {
      G.update(t, st);
      const lu = lightsMat.uniforms;
      lu.k.value = st.lights ?? 1; lu.cut.value = st.cut ?? 90; lu.kill.value = st.kill ?? 0; lu.flick.value = st.flick ?? 0; lu.time.value = t;
      const A = st.aurora || {};
      auroraU.k.value = A.k ?? 0; auroraU.red.value = A.red ?? 0; auroraU.time.value = t; auroraU.lat.value = A.lat ?? 67;
      curtain.visible = (A.k ?? 0) > 0.01;
      const L = Math.round((A.lat ?? 67) * 4) / 4; if (L !== lastLat) { buildCurtain(L); lastLat = L; }
      axisW.copy(axisL).applyEuler(G.group.rotation).normalize();
      const F = st.field; field.update(t, { axis: axisW, sun: SUN, squash: F?.squash ?? 0, k: F?.k ?? 0 });
      // solar wind flowing past a paraboloid magnetopause (standoff shrinks as the field is squashed)
      const Wd = st.wind; wind.visible = !!Wd && (Wd.k ?? 1) > 0.01;
      if (wind.visible) {
        wind.material.opacity = clamp(Wd.k ?? 1);
        const r0 = R * lerp(3.1, 1.7, clamp(F?.squash ?? 0)), span = R * 12, sp = (Wd.speed ?? 1) * R * 1.6;
        for (let i = 0; i < NW; i++) {
          const x = R * 6 - (((t * sp * (0.8 + 0.4 * rnd(i, 51)) + rnd(i, 52) * span) % span));
          let rho = R * 4.2 * Math.sqrt(rnd(i, 53)); const ang = rnd(i, 54) * TAU;
          if (x < r0) { const rs = Math.sqrt((r0 - x) * 2.6 * r0); if (rho < rs) rho = rs + 0.15 * R * rnd(i, 55); }
          const cy = Math.cos(ang) * rho, sz = Math.sin(ang) * rho;
          wpos[i * 3] = SUN.x * x + wb.x * cy + wc.x * sz; wpos[i * 3 + 1] = SUN.y * x + wb.y * cy + wc.y * sz; wpos[i * 3 + 2] = SUN.z * x + wb.z * cy + wc.z * sz;
        }
        wgeo.attributes.position.needsUpdate = true;
      }
      const Sa = st.sats; sats.visible = !!Sa && (Sa.k ?? 1) > 0.01;
      if (sats.visible) {
        const fail = Sa.fail ?? 0, drag = Sa.drag ?? 0;
        sorb.forEach((o, i) => {
          const dead = o.fail < fail, u = o.ph + o.w * t;
          const r = o.shell === 0 ? o.r - (dead ? drag * 0.06 * R : 0) : o.r;
          const x = Math.cos(u) * r, z0 = Math.sin(u) * r, y = z0 * o.si, z = z0 * o.ci;
          spos[i * 3] = x * Math.cos(o.raan) + z * Math.sin(o.raan); spos[i * 3 + 1] = y; spos[i * 3 + 2] = -x * Math.sin(o.raan) + z * Math.cos(o.raan);
          const fl = dead ? (0.5 + 0.5 * Math.sin(t * 17 + i)) : 1;
          scol[i * 3] = (dead ? 2.2 : 1.4) * fl * (Sa.k ?? 1); scol[i * 3 + 1] = (dead ? 0.35 : 1.4) * fl * (Sa.k ?? 1); scol[i * 3 + 2] = (dead ? 0.3 : 1.5) * fl * (Sa.k ?? 1);
        });
        sgeo.attributes.position.needsUpdate = true; sgeo.attributes.color.needsUpdate = true;
      }
    },
  };
}

// ================================================================ AURORA CURTAINS for ground sets
// addAurora(set, opts) wraps set.update; st.aurora = { k 0..1, red 0..1 (low-latitude storms glow red), sway }
export function addAurora(set, { n = 3, z = -340, y = 70, width = 900, height = 220, x = 0, rotY = 0 } = {}) {
  const U = { time: { value: 0 }, k: { value: 0 }, red: { value: 0 } };
  const mk = (i) => new THREE.ShaderMaterial({
    uniforms: { ...U, seed: { value: i * 1.7 } },
    vertexShader: GLSL_NOISE + 'uniform float time, seed; varying vec2 vUv; void main(){ vUv = uv; vec3 p = position; p.z += 60.0 * sin(p.x * 0.006 + seed + time * 0.08) + 25.0 * sin(p.x * 0.017 - time * 0.15 + seed); p.y += 10.0 * sin(p.x * 0.01 + time * 0.1); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
    fragmentShader: GLSL_NOISE + `uniform float time, k, red, seed; varying vec2 vUv;
      void main(){
        float rays = 0.25 + 0.75 * n3(vec3(vUv.x * 220.0 + seed * 10.0, time * 0.6, seed)) ;
        rays *= 0.65 + 0.35 * sin(vUv.x * 60.0 + time * 0.7 + seed);
        float a = smoothstep(0.0, 0.12, vUv.y) * pow(1.0 - vUv.y, 1.3) * smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
        vec3 g = vec3(0.25, 1.0, 0.5), r = vec3(1.0, 0.2, 0.35);
        vec3 c = mix(g, r, clamp(red + vUv.y * (0.6 + 0.4 * red), 0.0, 1.0));
        gl_FragColor = vec4(c * a * rays * k * 1.35, 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  const mats = [], group = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const m = mk(i); mats.push(m);
    const me = new THREE.Mesh(new THREE.PlaneGeometry(width * (0.8 + 0.3 * rnd(i, 1)), height * (0.7 + 0.5 * rnd(i, 2)), 200, 1), m);
    me.position.set(x + (rnd(i, 3) - 0.5) * width * 0.4, y + height * 0.5 + i * 18, z - i * 70); me.frustumCulled = false; me.renderOrder = -5;
    group.add(me);
  }
  group.rotation.y = rotY; set.scene.add(group);
  const u0 = set.update.bind(set);
  set.update = (t, st = {}, ...rest) => {
    u0(t, st, ...rest);
    const A = st.aurora || {}; group.visible = (A.k ?? 0) > 0.01;
    mats.forEach(m => { m.uniforms.time.value = t * (A.sway ?? 1); m.uniforms.k.value = A.k ?? 0; m.uniforms.red.value = A.red ?? 0; });
  };
  return group;
}

// ================================================================ 1859 TELEGRAPH DESK (1 unit = 1 cm; desk top at y 75)
// st: { tap 0..1 (key tapping), spark 0..1, fire 0..1, fireT, smoke 0..1, aurora 0..1 (red sky in the window), lamp 0..1 }
export function telegraphSet() {
  const S = makeScene({ top: '#140d07', bottom: '#20150c', fog: null, hemi: ['#ffd9a8', '#1a120a', 0.3], sun: { color: '#ffd7a0', intensity: 0.9, pos: [90, 160, 120], shadow: 110 } });
  const add = m => (S.scene.add(m), m);
  const wood = canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = '#6b3f22'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { c.strokeStyle = `rgba(${rnd(i, 1) < 0.5 ? '40,20,8' : '140,90,50'},0.35)`; c.lineWidth = 1 + 2 * rnd(i, 2); c.beginPath(); const y = rnd(i, 3) * h; c.moveTo(0, y); for (let x = 0; x <= w; x += 32) c.lineTo(x, y + 6 * Math.sin(x * 0.02 + i)); c.stroke(); }
  });
  const brass = mat('#c9a24a', { metalness: 0.85, roughness: 0.3 }), dark = mat('#2a1a10', { roughness: 0.6 }), black = mat('#121212', { roughness: 0.35 });
  add(mesh(Box(170, 5, 85), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55 }), { pos: [0, 72.5, 0] }));
  for (const [x, z] of [[-78, -36], [78, -36], [-78, 36], [78, 36]]) add(mesh(Box(5, 70, 5), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.6 }), { pos: [x, 35, z] }));
  add(mesh(new THREE.PlaneGeometry(800, 400), mat('#3a2a1c'), { rot: [-PI / 2, 0, 0], cast: false }));
  // back wall with striped paper and a window onto the night sky
  const paper = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#2f3a2a'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 32) { c.fillStyle = 'rgba(230,210,150,0.1)'; c.fillRect(x, 0, 6, h); } }, [6, 3]);
  add(mesh(new THREE.PlaneGeometry(600, 300), new THREE.MeshStandardMaterial({ map: paper, roughness: 0.9 }), { pos: [0, 150, -45], cast: false }));
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, k: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: GLSL_NOISE + `uniform float time, k; varying vec2 vUv;
      void main(){ vec3 night = mix(vec3(0.01, 0.015, 0.05), vec3(0.03, 0.04, 0.1), vUv.y);
        float rays = 0.4 + 0.6 * n3(vec3(vUv.x * 30.0, time * 0.5, 1.0));
        vec3 au = mix(vec3(0.2, 0.9, 0.4), vec3(1.0, 0.12, 0.2), smoothstep(0.1, 0.6, vUv.y)) * rays * smoothstep(0.0, 0.5, vUv.y) * 1.6;
        gl_FragColor = vec4(night + au * k, 1.0); }`,
  });
  const WIN = [52, 150, -44.5];
  add(mesh(new THREE.PlaneGeometry(56, 70), skyMat, { pos: WIN, cast: false }));
  for (const [w, h, x, y] of [[62, 4, 0, 37], [62, 4, 0, -37], [4, 78, -30, 0], [4, 78, 30, 0], [56, 2.5, 0, 0], [2.5, 70, 0, 0]]) add(mesh(Box(w, h, 4), mat('#e8dcc4'), { pos: [WIN[0] + x, WIN[1] + y, -43] }));
  // telegraph key
  const KEY = [-12, 75, 8];
  const key = new THREE.Group(); key.position.set(...KEY); add(key);
  key.add(mesh(Box(20, 2, 11), dark, { pos: [0, 1, 0] }));
  const lever = new THREE.Group(); lever.position.set(-2, 4.2, 0); key.add(lever);
  lever.add(mesh(Box(17, 1.1, 1.6), brass, { pos: [3, 0, 0] }));
  lever.add(mesh(new THREE.CylinderGeometry(1.7, 1.7, 1.6, 16), black, { pos: [11, 1.2, 0] }));
  key.add(mesh(new THREE.CylinderGeometry(0.6, 0.6, 3.2, 10), brass, { pos: [-2, 2.6, 0] }));
  key.add(mesh(new THREE.CylinderGeometry(0.5, 0.5, 2.4, 10), brass, { pos: [6, 2.2, 0] }));
  for (const z of [-3.6, 3.6]) key.add(mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.8, 10), brass, { pos: [-8, 2.9, z] }));
  // sounder: two coils and an armature
  const SND = [16, 75, -6];
  const snd = new THREE.Group(); snd.position.set(...SND); add(snd);
  snd.add(mesh(Box(16, 2, 10), dark, { pos: [0, 1, 0] }));
  for (const x of [-2.5, 2.5]) snd.add(mesh(new THREE.CylinderGeometry(2, 2, 6, 16), mat('#8a3b1e', { metalness: 0.6, roughness: 0.4 }), { pos: [x, 5, 0] }));
  const arm = mesh(Box(12, 1, 1.6), brass, { pos: [0, 8.8, 0] }); snd.add(arm);
  // wires from the key to the wall and up to the ceiling
  const wireMat = mat('#5b3a20', { roughness: 0.5 });
  const wire = (pts, r = 0.35) => add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), 60, r, 6), wireMat));
  wire([[KEY[0] - 8, KEY[1] + 3, KEY[2] - 3.6], [-22, 76, -10], [-30, 76, -40], [-30, 110, -44], [-30, 260, -44]]);
  wire([[KEY[0] - 8, KEY[1] + 3, KEY[2] + 3.6], [-24, 76.5, 0], [-40, 76.5, -20], [-36, 110, -44.2], [-36, 260, -44.2]]);
  wire([[SND[0], 77, SND[2] - 4], [10, 76, -30], [4, 100, -44.2], [4, 260, -44.2]]);
  // battery jars
  for (let i = 0; i < 3; i++) {
    const x = 50 + i * 9, z = -22;
    add(mesh(new THREE.CylinderGeometry(3.6, 3.6, 13, 20), new THREE.MeshPhysicalMaterial({ color: '#cfe6ee', roughness: 0.05, transmission: 0.6, transparent: true, opacity: 0.45 }), { pos: [x, 81.5, z], cast: false }));
    add(mesh(new THREE.CylinderGeometry(3.2, 3.2, 9, 20), mat('#2d6fa8', { roughness: 0.2 }), { pos: [x, 79.5, z], cast: false }));
    add(mesh(new THREE.CylinderGeometry(0.8, 0.8, 16, 8), mat('#9aa0a6', { metalness: 0.7, roughness: 0.4 }), { pos: [x, 83, z] }));
  }
  // paper slips + tape reel (they catch fire)
  const PAPER = [-48, 75.2, 14];
  const slip = mat('#efe6cf', { roughness: 0.9 });
  for (let i = 0; i < 4; i++) add(mesh(Box(21, 0.15, 28), slip, { pos: [PAPER[0] + i * 0.8, PAPER[1] + i * 0.16, PAPER[2] - i * 0.6], rot: [0, 0.2 + i * 0.07, 0] }));
  add(mesh(new THREE.CylinderGeometry(4.5, 4.5, 2.5, 24), slip, { pos: [-30, 77, -20], rot: [PI / 2, 0, 0] }));
  add(mesh(Box(34, 0.1, 2.5), slip, { pos: [-30, 75.15, -8], rot: [0, 0.3, 0] }));
  // oil lamp
  const LAMP = [34, 75, 18];
  add(mesh(new THREE.CylinderGeometry(4, 5, 5, 16), brass, { pos: [LAMP[0], LAMP[1] + 2.5, LAMP[2]] }));
  add(mesh(new THREE.SphereGeometry(4.5, 16, 12), new THREE.MeshPhysicalMaterial({ color: '#fff4dc', roughness: 0.1, transmission: 0.7, transparent: true, opacity: 0.35 }), { pos: [LAMP[0], LAMP[1] + 12, LAMP[2]], scale: [1, 1.5, 1], cast: false }));
  const lampFlame = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, color: C('#ffffff').multiplyScalar(2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));
  lampFlame.position.set(LAMP[0], LAMP[1] + 11, LAMP[2]); lampFlame.scale.set(2.2, 4.4, 1);
  const lampLight = add(new THREE.PointLight('#ffb35a', 2400, 260, 1.3)); lampLight.position.set(LAMP[0], LAMP[1] + 14, LAMP[2]);
  // sparks + contact glow
  const CONTACT = V(KEY[0] + 4, KEY[1] + 4.6, KEY[2]);
  const sparks = spritePool(90, softTex, THREE.AdditiveBlending, '#ffd08a'); add(sparks.group);
  sparks.list.forEach(s => s.material.color.multiplyScalar(3));
  const glow = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: C('#b8d4ff').multiplyScalar(4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })));
  glow.position.copy(CONTACT);
  const arcLight = add(new THREE.PointLight('#a8c8ff', 0, 200, 1.4)); arcLight.position.copy(CONTACT).add(V(0, 4, 4));
  const fire = makeFire([{ x: PAPER[0], y: PAPER[1], z: PAPER[2], s: 1.8 }, { x: PAPER[0] + 7, y: PAPER[1], z: PAPER[2] - 6, s: 1.3 }]); add(fire.group);
  const smoke = makeSmoke([[PAPER[0], PAPER[1] + 10, PAPER[2]]], 10, '#3c342c'); add(smoke.group);
  return {
    scene: S.scene, sky: S.sky, KEY: V(...KEY), CONTACT, PAPER: V(...PAPER), WIN: V(...WIN),
    fx: { ao: { radius: 4 }, bloom: { strength: 0.6, threshold: 1.0, radius: 0.5 } },
    update(t, st = {}) {
      skyMat.uniforms.time.value = t; skyMat.uniforms.k.value = st.aurora ?? 0;
      const tap = st.tap ?? 0, press = tap * (Math.sin(t * 9) > 0.2 || Math.sin(t * 3.1) > 0.7 ? 1 : 0);
      lever.rotation.z = -0.045 * press; arm.position.y = 8.8 - 0.4 * press;
      const lk = st.lamp ?? 1; lampFlame.visible = lk > 0.01; lampFlame.scale.set(2.2, 4.4 * (0.9 + 0.1 * noise(t * 8, 3)), 1); lampLight.intensity = 2400 * lk * (0.92 + 0.08 * noise(t * 9, 4));
      const sp = clamp(st.spark ?? 0), fl = sp * (noise(t * 25, 7) > 0.45 ? 1 : 0.25);
      glow.material.opacity = 0.7 * fl; glow.scale.setScalar(1.5 + 3 * fl * noise(t * 31, 8)); arcLight.intensity = 1500 * fl;
      sparks.list.forEach((s, i) => {
        const life = 0.7, age = ((t * 1.3 + rnd(i, 1) * life) % life) / life;
        s.visible = sp > 0.02 && rnd(i, 9) < sp;
        if (!s.visible) return;
        const vx = (rnd(i, 2) - 0.5) * 50, vy = 15 + 40 * rnd(i, 3), vz = (rnd(i, 4) - 0.5) * 50, a = age * life;
        s.position.set(CONTACT.x + vx * a, Math.max(75.2, CONTACT.y + vy * a - 490 * a * a), CONTACT.z + vz * a);
        s.scale.setScalar(0.25 + 0.35 * (1 - age)); s.material.opacity = (1 - age);
      });
      fire.update(t, { fire: st.fire ?? 0, fireT: st.fireT ?? 0, spread: 0.8, range: [PAPER[0] - 1, PAPER[0] + 8], lightPos: [PAPER[0], PAPER[1] + 12, PAPER[2] + 6] });
      smoke.update(t, { amount: st.smoke ?? 0, rise: 70, spreadR: 9, wind: 6, rate: 0.25 });
    },
  };
}

// ================================================================ GRID SUBSTATION AT NIGHT (1 unit = 1 m)
// st: { heat 0..1 (tank glows), arc 0..1 (random flashes), burst: {t0} (big flash + spark shower), smoke 0..1, fire 0..1, fireT,
//       power 0..1 (share of the skyline + floodlights still lit), aurora: {...} (via addAurora), capy: {pos, rotY, mood, lookUp} }
function litWindowsTex(seed) {
  return canvasTex(64, 64, (c, w, h) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    if (rnd(seed, 9) < 0.6) { c.fillStyle = `hsl(${36 + 10 * rnd(seed, 3)},90%,${55 + 15 * rnd(seed, 4)}%)`; c.fillRect(w * 0.25, h * 0.25, w * 0.5, h * 0.45); }
  });
}
function pylon(h = 34) {
  const g = new THREE.Group(), steel = mat('#6c7480', { metalness: 0.6, roughness: 0.5 });
  const leg = (x0, z0, x1, z1, y0, y1) => { const a = V(x0, y0, z0), b = V(x1, y1, z1), len = a.distanceTo(b), m = mesh(Box(0.25, len, 0.25), steel); m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); m.rotateX(PI / 2); g.add(m); };
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) leg(sx * 4, sz * 4, sx * 0.9, sz * 0.9, 0, h);
  for (let y = 4; y < h - 2; y += 5) { const w = lerp(4, 0.9, y / h); for (const s of [-1, 1]) { leg(-w, s * w, w, s * w, y, y + 5); leg(s * w, -w, s * w, w, y, y + 5); } }
  for (const y of [h * 0.72, h * 0.88]) g.add(mesh(Box(16, 0.4, 0.5), steel, { pos: [0, y, 0] }));
  return g;
}
export function substationSet() {
  const S = makeScene({ top: '#03050d', bottom: '#0c1222', fog: [60, 520], hemi: ['#8aa0c8', '#0a0c10', 0.5], sun: { color: '#a9bbff', intensity: 0.7, pos: [-30, 60, 40], shadow: 40 } });
  const add = m => (S.scene.add(m), m);
  starField(S.scene, 1400, 1000);
  const gravel = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#5a5a58'; c.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { c.fillStyle = `rgba(${rnd(i, 1) < 0.5 ? '255,255,255' : '0,0,0'},${0.08 + 0.1 * rnd(i, 2)})`; c.fillRect(rnd(i, 3) * w, rnd(i, 4) * h, 2, 2); } }, [60, 60]);
  add(mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshStandardMaterial({ map: gravel, roughness: 1 }), { rot: [-PI / 2, 0, 0], cast: false }));
  add(mesh(Box(12, 0.4, 9), mat('#8c8c88'), { pos: [0, 0.2, 0] }));
  // transformer
  const tankMat = new THREE.MeshStandardMaterial({ color: '#7c8a80', metalness: 0.4, roughness: 0.55, emissive: C('#ff5a14'), emissiveIntensity: 0 });
  add(mesh(Box(7, 4.2, 4), tankMat, { pos: [0, 2.5, 0] }));
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) add(mesh(Box(0.12, 3.2, 1.3), tankMat, { pos: [-3.2 + i * 0.8, 2.4, s * 2.65] }));
  add(mesh(new THREE.CylinderGeometry(0.6, 0.6, 4.5, 20), tankMat, { pos: [0.5, 5.8, -1.2], rot: [0, 0, PI / 2] }));
  for (const x of [-1.2, 2.2]) add(mesh(Box(0.2, 1.2, 0.2), tankMat, { pos: [x, 5, -1.2] }));
  const porcelain = mat('#a8542e', { roughness: 0.35 }), cap = mat('#b9bec4', { metalness: 0.8, roughness: 0.3 });
  const TOPS = [];
  for (let b = 0; b < 3; b++) {
    const x = -2.4 + b * 2.1, z = 0.9;
    for (let i = 0; i < 12; i++) add(mesh(new THREE.CylinderGeometry(i % 2 ? 0.2 : 0.32, i % 2 ? 0.2 : 0.32, 0.2, 14), porcelain, { pos: [x, 4.8 + i * 0.24, z] }));
    add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.35, 10), cap, { pos: [x, 7.8, z] }));
    TOPS.push(V(x, 8, z));
  }
  // gantry + conductors
  const steel = mat('#6c7480', { metalness: 0.6, roughness: 0.5 });
  for (const z of [-4, 4]) add(mesh(Box(0.5, 13, 0.5), steel, { pos: [-12, 6.5, z] }));
  add(mesh(Box(0.6, 0.6, 9), steel, { pos: [-12, 13, 0] }));
  const cond = mat('#9aa3ad', { metalness: 0.7, roughness: 0.4 });
  const sag = (a, b, s, r = 0.05) => add(mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, a.clone().lerp(b, 0.5).add(V(0, -s, 0)), b), 30, r, 5), cond, { cast: false }));
  TOPS.forEach((p, i) => sag(p, V(-12, 12.6, -3 + i * 3), 0.6));
  // pylon line receding to the city
  const PY = [[-40, -10], [-110, -40], [-190, -75], [-275, -110]];
  PY.forEach(([x, z], i) => { const p = pylon(); p.position.set(x, 0, z); p.rotation.y = -0.4; add(p); });
  for (let w = 0; w < 3; w++) {
    let prev = V(-12, 12.6, -3 + w * 3);
    PY.forEach(([x, z]) => { const nxt = V(x - 7 + w * 7 * Math.cos(0.4), 34 * 0.88 - 0.4, z + w * 7 * Math.sin(-0.4)); sag(prev, nxt, 3, 0.07); prev = nxt; });
  }
  // fence with a hazard sign
  const chain = canvasTex(128, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(200,205,210,0.9)'; c.lineWidth = 3; for (let i = -w; i < w * 2; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.stroke(); c.beginPath(); c.moveTo(i + h, 0); c.lineTo(i, h); c.stroke(); } }, [24, 2]);
  const fenceM = new THREE.MeshStandardMaterial({ map: chain, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.5 });
  add(mesh(new THREE.PlaneGeometry(40, 3), fenceM, { pos: [0, 1.5, 9], cast: false }));
  for (let x = -20; x <= 20; x += 4) add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 6), steel, { pos: [x, 1.6, 9] }));
  const sign = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#f5f5f0'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffcc00'; c.strokeStyle = '#111'; c.lineWidth = 12;
    c.beginPath(); c.moveTo(w / 2, 28); c.lineTo(w - 28, h - 60); c.lineTo(28, h - 60); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#111'; c.beginPath(); c.moveTo(140, 70); c.lineTo(100, 140); c.lineTo(128, 140); c.lineTo(112, 186); c.lineTo(160, 116); c.lineTo(132, 116); c.closePath(); c.fill();
    c.font = '900 30px Inter, sans-serif'; c.textAlign = 'center'; c.fillText('DANGER', w / 2, h - 22);
  });
  add(mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshStandardMaterial({ map: sign, roughness: 0.6 }), { pos: [3, 1.8, 9.05], cast: false }));
  // floodlights
  const flood = [];
  for (const [x, z] of [[-8, 7], [8, 7]]) {
    add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 9, 6), steel, { pos: [x, 4.5, z] }));
    const head = add(mesh(Box(0.8, 0.4, 0.4), new THREE.MeshBasicMaterial({ color: C('#fff3d6').multiplyScalar(3) }), { pos: [x, 9, z - 0.3], cast: false }));
    const l = add(new THREE.SpotLight('#fff1d6', 8, 45, 0.9, 0.6, 1)); l.position.set(x, 9, z); l.target.position.set(x * 0.2, 0, 0); add(l.target);
    flood.push({ head, l });
  }
  // distant skyline
  const sky = [];
  for (let i = 0; i < 70; i++) {
    const w = 10 + 18 * rnd(i, 1), h = 12 + 60 * rnd(i, 2) ** 2, x = -420 + i * 12 + rnd(i, 3) * 6, z = -380 - 60 * rnd(i, 4);
    const tx = litWindowsTex(i).clone(); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(Math.round(w / 3), Math.round(h / 3.5)); tx.needsUpdate = true;
    const m = new THREE.MeshStandardMaterial({ color: '#0b0d14', emissiveMap: tx, emissive: C('#ffd9a0'), emissiveIntensity: 1.6, roughness: 0.9 });
    add(mesh(Box(w, h, 14), m, { pos: [x, h / 2, z], cast: false }));
    sky.push({ m, rank: rnd(i, 7) });
  }
  // arcs, sparks, smoke, fire
  const flash = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: C('#cfe0ff').multiplyScalar(5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })));
  const arcL = add(new THREE.PointLight('#bcd4ff', 0, 80, 1.3));
  const sparks = spritePool(120, softTex, THREE.AdditiveBlending, '#ffc070'); add(sparks.group); sparks.list.forEach(s => s.material.color.multiplyScalar(3));
  const smoke = makeSmoke([[0.5, 5, 0], [-1.5, 5, 0.5]], 12, '#24201d'); add(smoke.group);
  const fire = makeFire([{ x: 0, y: 4.6, z: 0, s: 1.4 }, { x: 2, y: 4.6, z: 0.6, s: 1.0 }, { x: -2, y: 4.6, z: -0.6, s: 1.1 }]); add(fire.group);
  const capy = capybara({ scale: 0.8, seed: 9 }); add(capy.group);
  return {
    scene: S.scene, sky: S.sky, TOPS, capy,
    fx: { ao: { radius: 1.4 }, bloom: { strength: 0.7, threshold: 0.95, radius: 0.5 } },
    update(t, st = {}) {
      const pw = st.power ?? 1, ht = clamp(st.heat ?? 0);
      sky.forEach(b => { b.m.emissiveIntensity = b.rank < pw ? 1.6 : 0; });
      flood.forEach((f, i) => { const on = pw > 0.5 + 0.2 * i ? 1 : 0; f.head.material.color.set('#fff3d6').multiplyScalar(3 * on); f.l.intensity = 8 * on; });
      tankMat.emissiveIntensity = ht * (0.9 + 0.25 * noise(t * 5, 2));
      tankMat.emissive.set('#ff5a14');
      const B = st.burst, bk = B && t >= B.t0 ? Math.exp(-(t - B.t0) * 3) : 0;
      const ar = clamp(st.arc ?? 0) * (noise(t * 18, 5) > 0.62 ? 1 : 0);
      const fk = Math.max(bk, ar), which = Math.floor(noise(t * 3, 6) * 3) % 3;
      flash.position.copy(TOPS[B && bk > ar ? 1 : which]); flash.material.opacity = 0.9 * clamp(fk); flash.scale.setScalar(1 + 5 * fk);
      arcL.position.copy(flash.position).add(V(0, 1, 2)); arcL.intensity = 600 * fk;
      sparks.list.forEach((s, i) => {
        const t0 = B ? B.t0 : -99, a = t - t0 - rnd(i, 1) * 0.15;
        s.visible = a > 0 && a < 1.6;
        if (!s.visible) return;
        const o = TOPS[i % 3], vx = (rnd(i, 2) - 0.5) * 12, vy = 3 + 8 * rnd(i, 3), vz = (rnd(i, 4) - 0.5) * 12;
        s.position.set(o.x + vx * a, Math.max(0.1, o.y + vy * a - 4.9 * a * a), o.z + vz * a);
        s.scale.setScalar(0.18 * (1 - a / 1.6) + 0.05); s.material.opacity = 1 - a / 1.6;
      });
      smoke.update(t, { amount: st.smoke ?? 0, rise: 26, spreadR: 7, wind: 4, rate: 0.12 });
      fire.update(t, { fire: st.fire ?? 0, fireT: st.fireT ?? 0, spread: 0.5, range: [-2, 2], lightPos: [0, 7, 3] });
      const cp = st.capy; capy.group.visible = !!cp;
      if (cp) { capy.group.position.set(...cp.pos); capy.group.rotation.y = cp.rotY ?? 0; capy.update(t, { mood: cp.mood || 'calm', blink: true, lookUp: cp.lookUp ?? 0 }); }
    },
  };
}

// ================================================================ NEAR MISS (top-down; Sun r 14, orbit r 100, NOT TO SCALE)
// Angles in degrees, counter-clockwise seen from above (+y); screen-up is -z when the camera sits high on +z.
// st: { earth (deg), stereo (deg | null), face (deg: where the active region points), flare: {t0}, orbit 0..1,
//       cme: {k 0..1 (front from the Sun to ~1.3 orbits), dir (deg), width (deg half-angle), fade 0..1}, hit 0..1 }
export function nearMissSet() {
  const S = makeScene({ top: '#000004', bottom: '#020208', fog: null, hemi: ['#ffffff', '#000000', 0.35], sun: { color: '#fff2dc', intensity: 2.6, pos: [0, 300, 160], shadow: 0 } });   // lit from above so the small Earth reads
  const add = m => (S.scene.add(m), m);
  starField(S.scene, 2200, 1100);
  const RS = 14, RO = 100, ER = 5;
  const at = (deg, r = RO) => V(Math.cos(deg * PI / 180) * r, 0, -Math.sin(deg * PI / 180) * r);
  const spots = [V(1, 0.12, 0), V(0.96, 0.04, 0.26), V(0.97, 0.22, -0.18)].map(v => v.normalize());
  const sunMat = makeSunMat(spots, [0.16, 0.07, 0.06]);
  const sun = add(new THREE.Mesh(new THREE.SphereGeometry(RS, 64, 48), sunMat)); sun.userData.noAO = true;
  const corona = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: C('#ff8a2c'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.5 })));
  corona.scale.setScalar(RS * 3.2);
  const flareS = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: C('#fff6ea').multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })));
  // orbit ring
  const orbitM = new THREE.MeshBasicMaterial({ color: '#9fc8ff', transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
  add(mesh(new THREE.RingGeometry(RO - 0.45, RO + 0.45, 256), orbitM, { rot: [-PI / 2, 0, 0], cast: false, receive: false }));
  // Earth + glow + hit flash
  const earth = add(mesh(new THREE.SphereGeometry(ER, 48, 32), new THREE.MeshStandardMaterial({ map: earthTex(), roughness: 0.8 }), { rot: [0.4, 0, 0], cast: false }));
  const eglow = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#7fc8ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.6 })));
  eglow.scale.setScalar(ER * 3.4);
  const hitS = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: C('#ffb060').multiplyScalar(2.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })));
  // STEREO-A: a little probe with two panels
  const probe = new THREE.Group(); add(probe);
  probe.add(mesh(Box(2.2, 2.2, 2.2), mat('#d9b25a', { metalness: 0.6, roughness: 0.35 })));
  const panelM = new THREE.MeshStandardMaterial({ color: '#2a3f8c', metalness: 0.4, roughness: 0.3, emissive: C('#1a2a66'), emissiveIntensity: 0.6 });
  probe.add(mesh(Box(5, 0.2, 2.2), panelM, { pos: [-3.7, 0, 0] }), mesh(Box(5, 0.2, 2.2), panelM, { pos: [3.7, 0, 0] }));
  const pglow = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.35 })));
  pglow.scale.setScalar(10);
  // CME: a flattened cap of glowing points that sweeps outward along dir
  const NC = 7000, cpos = new Float32Array(NC * 3), ccol = new Float32Array(NC * 3);
  const cgeo = new THREE.BufferGeometry(); cgeo.setAttribute('position', new THREE.BufferAttribute(cpos, 3)); cgeo.setAttribute('color', new THREE.BufferAttribute(ccol, 3));
  const cme = add(new THREE.Points(cgeo, new THREE.PointsMaterial({ size: 2.2, map: softTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  cme.frustumCulled = false;
  const cr = []; for (let i = 0; i < NC; i++) cr.push([rnd(i, 21) * 2 - 1, rnd(i, 22) * 2 - 1, Math.sqrt(rnd(i, 23)), rnd(i, 24)]);
  return {
    scene: S.scene, sky: S.sky, RS, RO, at,
    fx: { ao: false, bloom: { strength: 0.65, threshold: 1.05, radius: 0.55 } },
    update(t, st = {}) {
      sunMat.uniforms.time.value = t;
      const face = st.face ?? 0; sun.rotation.y = face * PI / 180;
      const F = st.flare, fk = F ? (t < F.t0 ? 0 : Math.exp(-(t - F.t0) * 1.2) * clamp((t - F.t0) / 0.12)) : 0;
      sunMat.uniforms.flare.value = fk; flareS.material.opacity = clamp(fk); flareS.scale.setScalar(RS * (0.6 + 1.2 * fk));
      flareS.position.copy(at(face, RS * 1.05)).setY(RS * 0.12);
      orbitM.opacity = 0.45 * (st.orbit ?? 1);
      const ep = at(st.earth ?? 0); earth.position.copy(ep); eglow.position.copy(ep); earth.rotation.y = t * 0.3;
      const hk = clamp(st.hit ?? 0); hitS.position.copy(ep); hitS.material.opacity = hk; hitS.scale.setScalar(ER * (2 + 7 * hk));
      eglow.material.color.set(hk > 0.05 ? '#ffb070' : '#7fc8ff');
      probe.visible = pglow.visible = st.stereo != null;
      if (probe.visible) { const pp = at(st.stereo); probe.position.copy(pp); pglow.position.copy(pp); probe.rotation.y = st.stereo * PI / 180 + PI / 2; }
      const K = st.cme; cme.visible = !!K && (K.k ?? 0) > 0.001;
      if (cme.visible) {
        const k = clamp(K.k), front = RS + k * RO * 1.35, w = (K.width ?? 35) * PI / 180, dir = (K.dir ?? 0) * PI / 180, fade = (1 - clamp(K.fade ?? 0));
        for (let i = 0; i < NC; i++) {
          const [u, v, sh, q] = cr[i], a = dir + u * w, cu = Math.cos(u * PI / 2);
          const r = Math.max(RS, front * (0.78 + 0.22 * sh) * (0.86 + 0.14 * cu) * (1 + 0.03 * Math.sin(t * 2 + i)));
          const lead = i % 4 === 0 ? lerp(RS, r, q) : r;           // a quarter of the points fill the cone behind the front
          cpos[i * 3] = Math.cos(a) * lead; cpos[i * 3 + 1] = v * lead * 0.12; cpos[i * 3 + 2] = -Math.sin(a) * lead;
          const b = (i % 4 === 0 ? 0.35 : 0.7 + 0.8 * sh * cu) * fade * clamp(k * 25);
          ccol[i * 3] = 1.6 * b; ccol[i * 3 + 1] = 0.8 * b; ccol[i * 3 + 2] = 0.35 * b;
        }
        cgeo.attributes.position.needsUpdate = true; cgeo.attributes.color.needsUpdate = true;
      }
    },
  };
}
