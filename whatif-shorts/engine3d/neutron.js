// Neutron-star sets (sugar-cube episode). No people.
//   kitchenSet()        a sunny kitchen; a glowing cube on the counter pulls the props in, shows its 1 g bubble, sinks, flashes
//   neutronStarSet()    a spinning neutron star with beams and field lines, or two of them merging into a gold-rich kilonova
//   strataSet()         a cross-section under the house: the cube punches down through floor, soil and bedrock
//   earthCutSet()       Earth with a wedge cut out (crust, mantle, cores); the cube swings through the centre
//   ringSet()           a gold ring close-up
//   blastGlobeSet()     the globe with a fireball and shock rings at one spot
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { TAU, clamp, lerp, rnd, ease, noise, renderer } from './core3d.js';
import { C, mat, mesh, canvasTex, softTex, makeScene, spritePool, capybara } from './kit.js';
import { globeSet, lonLat, faceLonLat } from './sets.js';
import { GLSL_NOISE, starField, earthTex, fieldDots } from './storm.js';

const PI = Math.PI;
const Box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
let envTex = null;
const env = () => envTex || (envTex = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture);

function cubeMesh(size) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: '#dfeeff', emissive: C('#8fc4ff'), emissiveIntensity: 1.4, roughness: 0.25, metalness: 0.2 });
  const b = mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), m, { pos: [0, size[1] / 2, 0] });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: C('#9fd0ff').multiplyScalar(2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, opacity: 0.45 }));
  halo.position.y = size[1] / 2; halo.scale.setScalar(size[0] * 4);
  g.add(b, halo);
  return { group: g, body: b, halo, m };
}

// ================================================================ KITCHEN (1 unit = 1 m). Counter along the back wall (z -3), top at 0.92.
// st: { cube 0..1 (appear), pull 0..1 (props slide in), zone 0..1 (1 g bubble), sink 0..1 (cube goes through the counter),
//       floorHole 0..1, flash 0..1, shock 0..1, capy: {pos, rotY, mood, lookUp}, sun 0..1 }
export function kitchenSet() {
  const S = makeScene({ top: '#a9d8ff', bottom: '#eaf6ff', fog: null, hemi: ['#ffffff', '#c9b89c', 1.15], sun: { color: '#fff1d6', intensity: 2.6, pos: [-6, 9, 7], shadow: 9 } });
  const add = m => (S.scene.add(m), m);
  const CUBE = V(0.2, 0.92, -2.62);
  // floor tiles + walls
  const tiles = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#efe9df'; c.fillRect(0, 0, w, h); c.fillStyle = '#d9d0c2'; c.fillRect(0, 0, w / 2, h / 2); c.fillRect(w / 2, h / 2, w / 2, h / 2); c.strokeStyle = 'rgba(0,0,0,0.12)'; c.lineWidth = 3; c.strokeRect(0, 0, w, h); }, [8, 8]);
  add(mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.6 }), { rot: [-PI / 2, 0, 0], pos: [0, 0, 1], cast: false }));
  const wallM = mat('#f3e3c8'), splash = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d7dde2'; c.lineWidth = 3; for (let x = 0; x <= w; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y <= h; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } }, [6, 2]);
  // back wall with a window (built from 4 pieces so the window is a real opening onto a bright garden sky)
  const WX = 1.6, WY = 1.95, WW = 1.6, WH = 1.1;
  for (const [w, h, x, y] of [[10, WY - WH / 2, 0, (WY - WH / 2) / 2], [10, 3.2 - (WY + WH / 2), 0, (WY + WH / 2 + 3.2) / 2], [WX - WW / 2 + 5, WH, (-5 + WX - WW / 2) / 2, WY], [5 - WX - WW / 2, WH, (WX + WW / 2 + 5) / 2, WY]])
    add(mesh(Box(w, h, 0.12), wallM, { pos: [x, y, -3.06], cast: false }));
  add(mesh(new THREE.PlaneGeometry(6.2, 0.45), new THREE.MeshStandardMaterial({ map: splash, roughness: 0.4 }), { pos: [-0.4, 1.145, -2.995], cast: false }));
  add(mesh(Box(0.12, 3.2, 8), wallM, { pos: [-3.6, 1.6, 0.9], cast: false }));
  for (const [w, h, x, y] of [[WW + 0.12, 0.07, 0, WH / 2], [WW + 0.12, 0.07, 0, -WH / 2], [0.07, WH, -WW / 2, 0], [0.07, WH, WW / 2, 0], [0.04, WH, 0, 0]]) add(mesh(Box(w, h, 0.16), mat('#ffffff'), { pos: [WX + x, WY + y, -3.02] }));
  add(mesh(Box(WW + 0.2, 0.05, 0.22), mat('#ffffff'), { pos: [WX, WY - WH / 2 - 0.02, -2.94] }));
  const garden = add(mesh(new THREE.PlaneGeometry(14, 8), new THREE.MeshBasicMaterial({ map: canvasTex(512, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8ccaf5'); g.addColorStop(0.62, '#d9f0ff'); g.addColorStop(0.63, '#7fbf5a'); g.addColorStop(1, '#5f9f45'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { c.fillStyle = `hsl(${100 + 25 * rnd(i, 1)},40%,${32 + 12 * rnd(i, 2)}%)`; c.beginPath(); c.ellipse(rnd(i, 3) * w, h * 0.6, 20 + 40 * rnd(i, 4), 30 + 50 * rnd(i, 5), 0, 0, TAU); c.fill(); }
  }) }), { pos: [WX, 1.8, -7], cast: false }));
  garden.material.color.setScalar(1.25);
  // lower cabinets + counter + upper cabinets
  const cab = mat('#5f8f7c', { roughness: 0.55 }), top = new THREE.MeshStandardMaterial({ color: '#33373e', roughness: 0.35, metalness: 0.05 }); // dark slate so the glowing cube reads in close-up
  add(mesh(Box(6.2, 0.86, 0.62), cab, { pos: [-0.4, 0.43, -2.69] }));
  for (let i = 0; i < 8; i++) { const x = -3.3 + i * 0.775; add(mesh(Box(0.74, 0.72, 0.02), mat('#6fa18c', { roughness: 0.5 }), { pos: [x + 0.38, 0.46, -2.37] })); add(mesh(Box(0.02, 0.18, 0.03), mat('#c9ccd0', { metalness: 0.8, roughness: 0.3 }), { pos: [x + 0.68, 0.62, -2.35] })); }
  const counter = add(mesh(Box(6.3, 0.05, 0.66), top, { pos: [-0.4, 0.895, -2.69] }));
  for (const x of [-2.6, -1.5, -0.4]) add(mesh(Box(1.05, 0.72, 0.36), cab, { pos: [x, 2.35, -2.86] }));
  // sink + tap, hob, fridge
  add(mesh(Box(0.6, 0.02, 0.42), mat('#b9c0c6', { metalness: 0.7, roughness: 0.25 }), { pos: [1.6, 0.925, -2.7], cast: false }));
  add(mesh(new THREE.TorusGeometry(0.12, 0.015, 8, 16, PI), mat('#c9ccd0', { metalness: 0.9, roughness: 0.2 }), { pos: [1.6, 1.05, -2.92] }));
  add(mesh(Box(0.62, 0.02, 0.5), mat('#1b1c1f', { roughness: 0.2 }), { pos: [-2.4, 0.925, -2.68], cast: false }));
  for (const [x, z] of [[-2.55, -2.55], [-2.25, -2.55], [-2.55, -2.82], [-2.25, -2.82]]) add(mesh(new THREE.RingGeometry(0.05, 0.08, 20), mat('#555a60'), { pos: [x, 0.937, z], rot: [-PI / 2, 0, 0], cast: false }));
  add(mesh(Box(0.8, 2.0, 0.7), mat('#e8ecef', { roughness: 0.3, metalness: 0.2 }), { pos: [3.25, 1.0, -2.65] }));
  add(mesh(Box(0.03, 0.5, 0.03), mat('#9aa0a6', { metalness: 0.8 }), { pos: [2.9, 1.3, -2.28] }));
  // pendant lamp, plant on the sill, a small table with a fruit bowl
  add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.0, 6), mat('#222'), { pos: [0.4, 2.7, -1.6] }));
  add(mesh(new THREE.ConeGeometry(0.22, 0.2, 20, 1, true), mat('#f6c64a', { side: THREE.DoubleSide }), { pos: [0.4, 2.15, -1.6] }));
  add(mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.12, 12), mat('#c46a4a'), { pos: [WX - 0.5, WY - WH / 2 + 0.06, -2.93] }));
  for (let i = 0; i < 5; i++) add(mesh(new THREE.IcosahedronGeometry(0.07, 0), mat('#4f9a52', { flatShading: true }), { pos: [WX - 0.5 + (rnd(i, 1) - 0.5) * 0.12, WY - WH / 2 + 0.17 + rnd(i, 2) * 0.08, -2.93] }));
  // props that get pulled in: [mesh, home]
  const props = [];
  const prop = (m, p) => { m.position.copy(p); add(m); props.push({ m, home: p.clone(), rot: m.rotation.clone(), d: p.distanceTo(CUBE), seed: props.length }); };
  const mugM = [mat('#e94f4f', { roughness: 0.4 }), mat('#3f7fd9', { roughness: 0.4 }), mat('#f2c23a', { roughness: 0.4 })];
  [[-0.5, -2.5], [0.85, -2.75], [-1.2, -2.6]].forEach(([x, z], i) => {
    const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 16), mugM[i], { pos: [0, 0.05, 0] }), mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 12), mugM[i], { pos: [0.05, 0.05, 0], rot: [0, 0, 0] }));
    prop(g, V(x, 0.92, z));
  });
  const bowl = new THREE.Group(); bowl.add(mesh(new THREE.SphereGeometry(0.16, 20, 10, 0, TAU, PI / 2, PI / 2), mat('#f4efe6', { side: THREE.DoubleSide }), { pos: [0, 0.12, 0], rot: [PI, 0, 0] }));
  prop(bowl, V(-1.9, 0.92, -2.62));
  ['#e8503a', '#f39a2b', '#e8503a', '#9ccc3c', '#f39a2b'].forEach((c, i) => prop(mesh(new THREE.IcosahedronGeometry(0.045, 1), mat(c, { flatShading: true, roughness: 0.5 })), V(-1.9 + (rnd(i, 3) - 0.5) * 0.16, 1.0 + rnd(i, 4) * 0.03, -2.62 + (rnd(i, 5) - 0.5) * 0.16)));
  const kettle = new THREE.Group(); kettle.add(mesh(new THREE.SphereGeometry(0.1, 20, 14), mat('#d6dadf', { metalness: 0.8, roughness: 0.25 }), { pos: [0, 0.1, 0], scale: [1, 0.9, 1] }), mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.12, 8), mat('#d6dadf', { metalness: 0.8, roughness: 0.25 }), { pos: [0.11, 0.13, 0], rot: [0, 0, -0.9] }));
  prop(kettle, V(-0.95, 0.92, -2.82));
  prop(mesh(Box(0.32, 0.02, 0.22), mat('#c98f55', { roughness: 0.7 })), V(0.55, 0.93, -2.55));
  prop(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.07, 10), mat('#ffffff')), V(-0.15, 0.955, -2.75));
  prop(mesh(Box(0.16, 0.006, 0.02), mat('#cfd3d8', { metalness: 0.9, roughness: 0.2 })), V(0.45, 0.925, -2.48));
  prop(mesh(Box(0.18, 0.006, 0.02), mat('#cfd3d8', { metalness: 0.9, roughness: 0.2 })), V(-0.25, 0.925, -2.46));
  // the cube (1.6 x 1.1 x 1.6 cm) with its glow and light
  const cube = cubeMesh([0.016, 0.011, 0.016]); cube.group.position.copy(CUBE); add(cube.group);
  const cubeLight = add(new THREE.PointLight('#9fd0ff', 0, 4, 2)); cubeLight.position.copy(CUBE).add(V(0, 0.25, 0.12)); // kept well above the counter: a light 5 cm away whites out close-ups
  // 1 g bubble (radius 2.8 m) + its floor ring
  const zoneMat = new THREE.ShaderMaterial({
    uniforms: { k: { value: 0 }, time: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform float k, time; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.5); gl_FragColor = vec4(vec3(0.45, 0.75, 1.0) * (0.06 + 0.9 * f) * k, 1.0); }',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const zone = add(mesh(new THREE.SphereGeometry(2.8, 64, 32), zoneMat, { pos: [CUBE.x, CUBE.y, CUBE.z], cast: false, receive: false }));
  const ringR = Math.sqrt(2.8 ** 2 - CUBE.y ** 2);
  const zring = add(mesh(new THREE.RingGeometry(ringR - 0.025, ringR + 0.025, 96), new THREE.MeshBasicMaterial({ color: C('#8fc8ff').multiplyScalar(2), transparent: true, opacity: 0, depthWrite: false }), { pos: [CUBE.x, 0.012, CUBE.z], rot: [-PI / 2, 0, 0], cast: false }));
  // hole + cracks in the counter, hole in the floor
  const crackTex = canvasTex(256, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(40,40,40,0.9)'; c.lineCap = 'round';
    for (let i = 0; i < 14; i++) { let x = w / 2, y = h / 2, a = i / 14 * TAU + rnd(i, 1) * 0.4; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 8; k++) { a += (rnd(i * 9 + k, 2) - 0.5) * 0.7; x += Math.cos(a) * 14; y += Math.sin(a) * 14; c.lineTo(x, y); c.lineWidth = 2; } c.stroke(); }
    c.fillStyle = '#050505'; c.beginPath(); c.arc(w / 2, h / 2, 10, 0, TAU); c.fill();
  });
  const holeM = new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, opacity: 0, depthWrite: false });
  add(mesh(new THREE.PlaneGeometry(0.28, 0.28), holeM, { pos: [CUBE.x, 0.922, CUBE.z], rot: [-PI / 2, 0, 0], cast: false }));
  const floorHoleM = holeM.clone(); floorHoleM.opacity = 0;
  add(mesh(new THREE.PlaneGeometry(0.4, 0.4), floorHoleM, { pos: [CUBE.x, 0.004, -2.2], rot: [-PI / 2, 0, 0], cast: false }));
  const dust = spritePool(40, softTex, THREE.NormalBlending, '#d8d2c8'); add(dust.group);
  // flash + shock sphere
  const flash = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: C('#ffffff').multiplyScalar(6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })));
  flash.position.copy(CUBE);
  const shock = add(mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.MeshBasicMaterial({ color: C('#cfe6ff').multiplyScalar(3), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), { pos: [CUBE.x, CUBE.y, CUBE.z], cast: false, receive: false }));
  const capy = capybara({ scale: 0.33, seed: 4 }); add(capy.group);
  return {
    scene: S.scene, sky: S.sky, CUBE, capy,
    fx: { ao: { radius: 0.35 }, bloom: { strength: 0.55, threshold: 1.0, radius: 0.45 } },
    update(t, st = {}) {
      const ck = clamp(st.cube ?? 1), sink = clamp(st.sink ?? 0), pull = clamp(st.pull ?? 0);
      cube.group.visible = ck > 0.01 && sink < 0.999;
      cube.group.position.copy(CUBE).add(V(0, -sink * 0.95, 0)); cube.group.scale.setScalar(ease.out(ck));
      cube.halo.material.opacity = 0.3 * ck * (1 - sink); cube.m.emissiveIntensity = 1.4 * (0.9 + 0.1 * Math.sin(t * 6));
      cubeLight.intensity = 0.35 * ck * (1 - sink);
      props.forEach(p => {
        const delay = clamp((p.d - 0.2) / 2.2), k = ease.in(clamp((pull - delay * 0.75) / 0.25));
        const tgt = CUBE.clone().add(V((rnd(p.seed, 1) - 0.5) * 0.08, 0.02 + rnd(p.seed, 2) * 0.05, (rnd(p.seed, 3) - 0.5) * 0.08)).add(V(0, -sink * 0.95, 0));
        p.m.position.lerpVectors(p.home, tgt, k);
        p.m.rotation.set(p.rot.x + k * (rnd(p.seed, 4) - 0.5) * 3, p.rot.y + k * (rnd(p.seed, 5) - 0.5) * 3, p.rot.z + k * (rnd(p.seed, 6) - 0.5) * 3);
        p.m.scale.setScalar(1 - 0.75 * clamp((k - 0.9) / 0.1));
        p.m.visible = sink < 0.3 || k < 0.99;
      });
      const zk = clamp(st.zone ?? 0); zoneMat.uniforms.k.value = zk; zone.visible = zk > 0.01; zring.material.opacity = zk;
      holeM.opacity = clamp(sink * 4); floorHoleM.opacity = clamp(st.floorHole ?? 0);
      dust.list.forEach((s, i) => {
        const age = clamp((sink - 0.05) * 2.2 - rnd(i, 1) * 0.2);
        s.visible = age > 0 && age < 1;
        if (!s.visible) return;
        s.position.set(CUBE.x + (rnd(i, 2) - 0.5) * 0.3 * age, 0.94 + 0.25 * age * rnd(i, 3), CUBE.z + (rnd(i, 4) - 0.2) * 0.3 * age);
        s.scale.setScalar(0.04 + 0.12 * age); s.material.opacity = 0.5 * (1 - age);
      });
      const fl = clamp(st.flash ?? 0); flash.material.opacity = fl; flash.scale.setScalar(0.3 + 9 * fl);
      const sh = clamp(st.shock ?? 0); shock.material.opacity = 0.7 * (1 - sh) * (sh > 0 ? 1 : 0); shock.scale.setScalar(0.05 + 12 * ease.out(sh));
      S.sun.intensity = 2.6 * (st.sun ?? 1);
      const cp = st.capy; capy.group.visible = !!cp;
      if (cp) { capy.group.position.set(...cp.pos); capy.group.rotation.y = cp.rotY ?? 0; capy.update(t, { mood: cp.mood || 'calm', blink: true, lookUp: cp.lookUp ?? 0 }); }
    },
  };
}

// ================================================================ NEUTRON STAR (1 unit = 1 km; R 12.5)
// st: { spin (turns/s shown), beams 0..1, field 0..1, merge: {k 0..1 (inspiral), t0 (merger time)}, kilo 0..1 (kilonova cloud), gold 0..1 }
function nsMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, axis: { value: V(0, 1, 0) }, k: { value: 1 } },
    vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vW; void main(){ vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: GLSL_NOISE + `uniform float time, k; uniform vec3 axis; varying vec3 vP; varying vec3 vN; varying vec3 vW;
      void main(){
        vec3 p = normalize(vP);
        float g = fbm(p * 9.0 + vec3(time * 0.05));
        float mu = clamp(dot(normalize(vN), normalize(cameraPosition - vW)), 0.0, 1.0);
        vec3 c = mix(vec3(0.35, 0.55, 1.0), vec3(0.85, 0.93, 1.0), g) * (0.55 + 0.6 * pow(mu, 0.6));
        float pole = pow(abs(dot(p, axis)), 18.0);
        c += vec3(0.8, 0.9, 1.0) * pole * 3.0;
        gl_FragColor = vec4(c * 1.15 * k, 1.0);
      }`,
  });
}
function beamMat() {
  return new THREE.ShaderMaterial({
    uniforms: { k: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float k; varying vec2 vUv; void main(){ float a = pow(vUv.y, 1.6) * (0.4 + 0.6 * sin(vUv.x * 3.14159)); gl_FragColor = vec4(vec3(0.55, 0.75, 1.0) * a * k * 1.6, 1.0); }',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
}
export function neutronStarSet() {
  const S = makeScene({ top: '#010208', bottom: '#030616', fog: null, hemi: ['#9fb6ff', '#000000', 0.2], sun: { color: '#ffffff', intensity: 0, pos: [10, 10, 10], shadow: 0 } });
  const add = m => (S.scene.add(m), m);
  starField(S.scene, 2200);
  const R = 12.5, TILT = 0.5;
  const star = new THREE.Group(); add(star);
  const tilt = new THREE.Group(); tilt.rotation.z = TILT; star.add(tilt);
  const nsM = nsMaterial(); nsM.uniforms.axis.value = V(0, 1, 0);
  const ns = mesh(new THREE.SphereGeometry(R, 64, 40), nsM, { cast: false }); ns.userData.noAO = true; tilt.add(ns);
  const glow = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: C('#7fb2ff').multiplyScalar(1.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.7 })));
  glow.scale.setScalar(R * 4.5);
  const bm = beamMat();
  for (const s of [1, -1]) { const b = mesh(new THREE.ConeGeometry(R * 1.6, R * 14, 32, 1, true), bm, { pos: [0, s * R * 7.6, 0], rot: [s > 0 ? PI : 0, 0, 0], cast: false }); tilt.add(b); }
  const field = fieldDots(R, { Ls: [1.6, 2.4, 3.4, 4.6], nLon: 10, per: 80, size: 0.9 }); add(field.points);
  // merger: a second star + kilonova cloud with gold glints
  const ns2 = add(mesh(new THREE.SphereGeometry(R, 48, 32), nsMaterial(), { cast: false })); ns2.userData.noAO = true;
  const glow2 = add(new THREE.Sprite(glow.material.clone())); glow2.scale.setScalar(R * 4.5);
  const NK = 14000, kpos = new Float32Array(NK * 3), kcol = new Float32Array(NK * 3), kdir = [];
  for (let i = 0; i < NK; i++) { const u = rnd(i, 1) * 2 - 1, a = rnd(i, 2) * TAU, s = Math.sqrt(1 - u * u); kdir.push([Math.cos(a) * s, u * 0.75, Math.sin(a) * s, 0.4 + 0.6 * Math.sqrt(rnd(i, 3)), rnd(i, 4)]); }
  const kgeo = new THREE.BufferGeometry(); kgeo.setAttribute('position', new THREE.BufferAttribute(kpos, 3)); kgeo.setAttribute('color', new THREE.BufferAttribute(kcol, 3));
  const kilo = add(new THREE.Points(kgeo, new THREE.PointsMaterial({ size: 1.4, map: softTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  kilo.frustumCulled = false;
  const mflash = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: C('#ffffff').multiplyScalar(5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })));
  const axisW = V(0, 0, 0);
  return {
    scene: S.scene, sky: S.sky, R,
    fx: { ao: false, bloom: { strength: 0.85, threshold: 0.95, radius: 0.55 } },
    update(t, st = {}) {
      nsM.uniforms.time.value = t;
      const M = st.merge;
      if (!M) {
        star.position.set(0, 0, 0); star.visible = true; ns2.visible = glow2.visible = false;
        star.rotation.y = (st.spin ?? 0.35) * TAU * t;
        bm.uniforms.k.value = st.beams ?? 1;
        axisW.set(0, 1, 0).applyEuler(tilt.rotation).applyAxisAngle(V(0, 1, 0), star.rotation.y).normalize();
        field.update(t, { axis: axisW, sun: V(1, 0, 0), squash: 0, k: st.field ?? 0.7 });
        glow.position.set(0, 0, 0); glow.material.opacity = 0.7;
      } else {
        // inspiral: separation shrinks, orbit speeds up; after t0 the two are one bright blob
        const k = clamp(M.k ?? 0), sep = R * lerp(9, 2.1, ease.in(k)), ph = M.phase ?? (t * lerp(0.6, 4, k * k) * TAU);
        const merged = M.t0 != null && t >= M.t0;
        bm.uniforms.k.value = 0; field.update(t, { axis: V(0, 1, 0), sun: V(1, 0, 0), k: 0 });
        star.rotation.y = 0; star.visible = !merged; ns2.visible = glow2.visible = !merged;
        star.position.set(Math.cos(ph) * sep / 2, 0, Math.sin(ph) * sep / 2); ns2.position.copy(star.position).negate();
        glow.position.copy(star.position); glow2.position.copy(ns2.position);
        const fk = merged ? Math.exp(-(t - M.t0) * 2.2) : 0;
        mflash.material.opacity = clamp(fk * 0.8); mflash.scale.setScalar(R * (1.5 + 5 * fk));
      }
      const K = clamp(st.kilo ?? 0), gold = clamp(st.gold ?? 0); kilo.visible = K > 0.01;
      if (kilo.visible) {
        const age = M && M.t0 != null ? Math.max(0, t - M.t0) : K * 4;
        for (let i = 0; i < NK; i++) {
          const d = kdir[i], r = R * (1 + 7 * d[3] * (1 - Math.exp(-age * 0.9))) * (1 + 0.04 * Math.sin(t * 2 + i)); // eases out to ~8 R so a long shot keeps it in frame
          kpos[i * 3] = d[0] * r; kpos[i * 3 + 1] = d[1] * r; kpos[i * 3 + 2] = d[2] * r;
          const isGold = d[4] < 0.35 + 0.45 * gold, tw = 0.6 + 0.4 * Math.sin(t * 7 + i * 1.7);
          const b = K * (isGold ? 1.6 * tw : 0.9) * Math.max(0.25, 1 - age * 0.08);
          kcol[i * 3] = b * (isGold ? 1.0 : 1.0); kcol[i * 3 + 1] = b * (isGold ? 0.72 : 0.45 + 0.3 * d[3]); kcol[i * 3 + 2] = b * (isGold ? 0.2 : 0.35 + 0.5 * (1 - d[3]));
        }
        kgeo.attributes.position.needsUpdate = true; kgeo.attributes.color.needsUpdate = true;
      }
    },
  };
}

// ================================================================ STRATA: a cross-section under the house (1 unit = 1 m, y 0 = floor)
// The section face is z = 0, facing +z. Layers: floor + foundation, soil, clay, gravel, bedrock to y -80.
// st: { y (cube depth, metres below the counter), trail 0..1, shake }
const LAYERS = [[0, -0.25, '#d9d0c2', 'TILE'], [-0.25, -0.7, '#a9a49a', 'CONCRETE'], [-0.7, -4, '#7a5a3c', 'SOIL'], [-4, -12, '#b0814f', 'CLAY'], [-12, -24, '#8f8a80', 'GRAVEL'], [-24, -400, '#5d5f66', 'BEDROCK']];
export function strataSet() {
  const S = makeScene({ top: '#a9d8ff', bottom: '#eaf6ff', fog: null, hemi: ['#ffffff', '#776655', 1.0], sun: { color: '#fff1d6', intensity: 2.2, pos: [6, 12, 14], shadow: 0 } });
  const add = m => (S.scene.add(m), m);
  const sec = canvasTex(256, 2048, (c, w, h) => {
    const Y = y => (-y / 80) * h;
    LAYERS.forEach(([a, b, col], i) => {
      c.fillStyle = col; c.fillRect(0, Y(a), w, Y(Math.max(b, -80)) - Y(a));
      for (let k = 0; k < 300; k++) { const yy = lerp(Y(a), Y(Math.max(b, -80)), rnd(i * 300 + k, 1)); c.fillStyle = `rgba(${rnd(k, 2) < 0.5 ? '0,0,0' : '255,255,255'},${0.05 + 0.08 * rnd(k, 3)})`; const s = i >= 4 ? 4 + 10 * rnd(k, 4) : 2 + 3 * rnd(k, 4); c.fillRect(rnd(i * 77 + k, 5) * w, yy, s, s * 0.7); }
    });
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2; LAYERS.forEach(([a]) => { c.beginPath(); c.moveTo(0, Y(a)); c.lineTo(w, Y(a)); c.stroke(); });
  });
  const block = add(mesh(Box(16, 80, 10), [mat('#5d5f66'), mat('#5d5f66'), mat('#7fa86a'), mat('#5d5f66'), new THREE.MeshStandardMaterial({ map: sec, roughness: 0.95 }), mat('#5d5f66')], { pos: [0, -40, -5], cast: false }));
  // the house above: floor slab, cabinet and counter silhouettes, a wall
  add(mesh(Box(16, 0.05, 6), mat('#efe9df'), { pos: [0, 0.025, -3] }));
  add(mesh(Box(4, 0.86, 0.62), mat('#5f8f7c'), { pos: [0, 0.43, -0.5] }));
  add(mesh(Box(4.1, 0.05, 0.66), mat('#efefea'), { pos: [0, 0.895, -0.5] }));
  add(mesh(Box(16, 3.2, 0.12), mat('#f3e3c8'), { pos: [0, 1.6, -1.2] }));
  const SHAFT_X = 0.2;
  const cube = cubeMesh([0.05, 0.035, 0.05]); add(cube.group);
  cube.halo.scale.setScalar(1.2);
  const trailM = new THREE.MeshBasicMaterial({ color: C('#ffb15a').multiplyScalar(2.2), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const trail = add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 10, 1, true), trailM, { cast: false }));
  const shaft = add(mesh(new THREE.PlaneGeometry(0.12, 1), new THREE.MeshBasicMaterial({ color: '#0b0b0d' }), { pos: [SHAFT_X, 0, 0.01], cast: false }));
  const debris = spritePool(60, softTex, THREE.NormalBlending, '#9a8f80'); add(debris.group);
  return {
    scene: S.scene, sky: S.sky, X: SHAFT_X,
    fx: { ao: false, bloom: { strength: 0.6, threshold: 1.0, radius: 0.45 } },
    update(t, st = {}) {
      const y = 0.92 - (st.y ?? 0);
      cube.group.position.set(SHAFT_X, y, 0.15);
      const top = 0.92, len = Math.max(0.01, top - y), sl = Math.max(0.01, Math.min(0, top) - y);
      shaft.scale.y = sl; shaft.position.set(SHAFT_X, -sl / 2, 0.012); shaft.visible = y < -0.05;
      const tl = Math.min(len, 6 * (st.trail ?? 1)); trail.scale.set(1, tl, 1); trail.position.set(SHAFT_X, y + tl / 2, 0.15); trail.visible = tl > 0.05;
      debris.list.forEach((s, i) => {
        const age = ((t * 1.8 + rnd(i, 1)) % 1);
        s.visible = len > 0.5;
        if (!s.visible) return;
        s.position.set(SHAFT_X + (rnd(i, 2) - 0.5) * 1.2 * age, y + 0.5 + age * 2.5 * rnd(i, 3), 0.3 + rnd(i, 4) * 0.5);
        s.scale.setScalar(0.1 + 0.4 * age); s.material.opacity = 0.45 * (1 - age);
      });
    },
  };
}

// ================================================================ EARTH CUTAWAY (R = 10). A 90° wedge removed; the cube swings along a diameter.
// st: { pos -1..1 (1 = your kitchen, -1 = the far side), trail 0..1 (path drawn), face, spin, path 0..1 }
export function earthCutSet() {
  const S = makeScene({ top: '#03050d', bottom: '#0b1233', fog: null, hemi: ['#ffffff', '#202030', 0.9], sun: { color: '#ffffff', intensity: 2.4, pos: [30, 25, 40], shadow: 0 } });
  const add = m => (S.scene.add(m), m);
  starField(S.scene);
  const R = 10, group = new THREE.Group(); add(group);
  // shell with a wedge missing between phi = 0 and phi = PI/2 (three.js phi starts at -x)
  const shell = mesh(new THREE.SphereGeometry(R, 96, 64, PI / 2, PI * 1.5), new THREE.MeshStandardMaterial({ map: earthTex(), roughness: 0.8 }), { cast: false });
  group.add(shell);
  const layers = canvasTex(1024, 1024, (c, w, h) => {
    const cx = w / 2, cy = h / 2, r = w / 2;
    for (const [f, col] of [[1, '#6b4a33'], [0.985, '#c2552c'], [0.85, '#e0702f'], [0.55, '#f2a23a'], [0.19, '#fff2b0']]) {
      const g = c.createRadialGradient(cx, cy, 0, cx, cy, r * f); g.addColorStop(0, col); g.addColorStop(1, col); c.fillStyle = col; c.beginPath(); c.arc(cx, cy, r * f, 0, TAU); c.fill();
    }
    const g = c.createRadialGradient(cx, cy, r * 0.55, cx, cy, r * 0.985); g.addColorStop(0, 'rgba(255,170,60,0.0)'); g.addColorStop(1, 'rgba(120,30,10,0.35)');
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, r * 0.985, 0, TAU); c.arc(cx, cy, r * 0.55, 0, TAU, true); c.fill();
  });
  const faceM = new THREE.MeshStandardMaterial({ map: layers, roughness: 0.9, emissive: C('#ff7a2a'), emissiveMap: layers, emissiveIntensity: 0.35, side: THREE.DoubleSide });
  // the two cut faces: half discs in the planes x = 0 (facing +x) and z = 0 (facing +z)
  const half = new THREE.CircleGeometry(R * 0.999, 96, -PI / 2, PI);
  const f1 = mesh(half, faceM, { rot: [0, PI / 2, 0], cast: false }); group.add(f1);           // plane x = 0, spans z >= 0 ... rotated into place below
  const f2 = mesh(half, faceM, { rot: [0, 0, 0], cast: false }); group.add(f2);
  f1.rotation.set(0, -PI / 2, 0); f2.rotation.set(0, PI, 0);
  // path + the cube (a bright dot) + trail
  const NP = 120, ppos = new Float32Array(NP * 3), pgeo = new THREE.BufferGeometry(); pgeo.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
  const path = new THREE.Points(pgeo, new THREE.PointsMaterial({ size: 0.16, map: softTex, color: C('#bfe2ff').multiplyScalar(2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  path.frustumCulled = false; group.add(path);
  const A = V(-0.06, R, 0.06), B = V(-0.06, -R, 0.06);   // along the wedge's edge: your kitchen at the top, the far side at the bottom
  const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: C('#d8ecff').multiplyScalar(4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  dot.scale.setScalar(1.4); group.add(dot);
  const NT = 60, tpos = new Float32Array(NT * 3), tgeo = new THREE.BufferGeometry(); tgeo.setAttribute('position', new THREE.BufferAttribute(tpos, 3));
  const trail = new THREE.Points(tgeo, new THREE.PointsMaterial({ size: 0.35, map: softTex, color: C('#ffb15a').multiplyScalar(2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  trail.frustumCulled = false; group.add(trail);
  const glow = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#7fc8ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.45 })));
  glow.scale.setScalar(R * 3); glow.position.z = -R * 0.3;
  let hist = [];
  return {
    scene: S.scene, sky: S.sky, R, group, A, B,
    fx: { ao: false, bloom: { strength: 0.7, threshold: 0.95, radius: 0.5 } },
    update(t, st = {}) {
      group.rotation.set(st.tiltX ?? 0.12, (st.rotY ?? 0) + (st.spin ?? 0) * t, 0);
      const pk = clamp(st.path ?? 1);
      for (let i = 0; i < NP; i++) { const f = i / (NP - 1); const p = A.clone().lerp(B, f); ppos.set([p.x, p.y, p.z], i * 3); }
      pgeo.attributes.position.needsUpdate = true; path.material.opacity = pk * 0.6;
      const pos = st.pos ?? 1, p = A.clone().lerp(B, (1 - pos) / 2);
      dot.position.copy(p); dot.visible = (st.dot ?? 1) > 0.01;
      hist.push(p.clone()); if (hist.length > NT) hist.shift();
      if (st.resetTrail) hist = [p.clone()];
      for (let i = 0; i < NT; i++) { const q = hist[Math.max(0, hist.length - 1 - i)] || p; tpos.set([q.x, q.y, q.z], i * 3); }
      tgeo.attributes.position.needsUpdate = true; trail.material.opacity = clamp(st.trail ?? 1);
    },
  };
}

// ================================================================ GOLD RING close-up (1 unit = 1 cm)
// st: { spin, sparkle 0..1, dust 0..1 (gold dust drifting down) }
export function ringSet() {
  const S = makeScene({ top: '#0a0a10', bottom: '#14141c', fog: null, hemi: ['#ffffff', '#202028', 0.5], sun: { color: '#fff4e0', intensity: 2.0, pos: [4, 9, 6], shadow: 6 } });
  const add = m => (S.scene.add(m), m);
  const gold = new THREE.MeshPhysicalMaterial({ color: '#ffcc55', metalness: 1, roughness: 0.2, envMap: env(), envMapIntensity: 0.8, clearcoat: 0.4 });
  const ring = new THREE.Group(); add(ring);
  ring.add(mesh(new THREE.TorusGeometry(1, 0.2, 40, 120), gold, { rot: [PI / 2, 0, 0], scale: [1, 1, 1.6] }));
  add(mesh(new THREE.CylinderGeometry(6, 6, 0.4, 64), new THREE.MeshStandardMaterial({ color: '#1d1a2a', roughness: 0.95 }), { pos: [0, -0.2, 0], cast: false }));
  const key = add(new THREE.PointLight('#ffd89a', 14, 12, 1.5)); key.position.set(-2, 3, 2);
  const sp = spritePool(30, softTex, THREE.AdditiveBlending, '#fff2c4'); add(sp.group); sp.list.forEach(s => s.material.color.multiplyScalar(1.6));
  const ND = 600, dpos = new Float32Array(ND * 3), dgeo = new THREE.BufferGeometry(); dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dust = add(new THREE.Points(dgeo, new THREE.PointsMaterial({ size: 0.05, map: softTex, color: C('#ffcf6a').multiplyScalar(2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  dust.frustumCulled = false;
  return {
    scene: S.scene, sky: S.sky,
    fx: { ao: { radius: 0.4 }, bloom: { strength: 0.4, threshold: 1.15, radius: 0.45 }, dof: { at: [0, 0.6, 0], aperture: 0.0015, maxblur: 0.004 } },
    update(t, st = {}) {
      ring.rotation.set(0.35, (st.spin ?? 0.25) * t, 0.15); ring.position.y = 0.6 + 0.04 * Math.sin(t * 1.2);
      const k = clamp(st.sparkle ?? 1);
      sp.list.forEach((s, i) => {
        const ph = ((t * 0.7 + rnd(i, 1)) % 1); s.visible = k > 0.01;
        const a = rnd(i, 2) * TAU; s.position.set(Math.cos(a) * 1.15, 0.6 + (rnd(i, 3) - 0.5) * 0.5, Math.sin(a) * 1.15 * 0.6);
        const f = Math.max(0, Math.sin(PI * ph)) ** 6; s.scale.setScalar(0.03 + 0.12 * f); s.material.opacity = k * f;
      });
      const dk = clamp(st.dust ?? 0); dust.visible = dk > 0.01;
      for (let i = 0; i < ND; i++) { const ph = (t * 0.05 + rnd(i, 4)) % 1; dpos.set([(rnd(i, 5) - 0.5) * 8, 5 - ph * 5.5, (rnd(i, 6) - 0.5) * 6], i * 3); }
      dgeo.attributes.position.needsUpdate = true; dust.material.opacity = dk;
    },
  };
}

// ================================================================ BLAST GLOBE: a fireball and shock rings at one place
// st: { face, spin, blast: {lon, lat, k 0..1}, glow }
export function blastGlobeSet() {
  const G = globeSet(), R = G.R;
  const fire = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20, 0, TAU, 0, PI / 2), new THREE.MeshBasicMaterial({ color: C('#fff0c8').multiplyScalar(1.8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  const outer = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20, 0, TAU, 0, PI / 2), new THREE.MeshBasicMaterial({ color: C('#ff7a2a').multiplyScalar(1.3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 96), new THREE.MeshBasicMaterial({ color: C('#ffd9a0').multiplyScalar(2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: C('#ffffff').multiplyScalar(5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
  const holder = new THREE.Group(); holder.add(fire, outer, ring, flash); G.group.add(holder);
  const up = V(0, 1, 0), q = new THREE.Quaternion(), qr = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -PI / 2);
  return {
    ...G, R,
    fx: { ao: false, bloom: { strength: 0.8, threshold: 0.95, radius: 0.5 } },
    update(t, st = {}) {
      G.update(t, st);
      const B = st.blast; holder.visible = !!B;
      if (!B) return;
      const p = lonLat(B.lon, B.lat, R), k = clamp(B.k ?? 0);
      holder.position.copy(p); q.setFromUnitVectors(up, p.clone().normalize()); holder.quaternion.copy(q);
      const r = R * 0.22 * ease.out(k);
      fire.scale.setScalar(Math.max(0.01, r * 0.6)); fire.material.opacity = clamp(1.2 - k);
      outer.scale.setScalar(Math.max(0.01, r)); outer.material.opacity = 0.6 * (1 - k);
      ring.scale.setScalar(Math.max(0.01, R * 0.5 * ease.out(k))); ring.quaternion.copy(qr); ring.material.opacity = 0.8 * (1 - k);
      flash.material.opacity = 0.9 * clamp(1 - k * 4); flash.scale.setScalar(R * (0.2 + 1.2 * k));
    },
  };
}
