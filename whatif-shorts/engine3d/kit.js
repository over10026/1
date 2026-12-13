// Reusable 3D building blocks: sky dome, scenes with lights, instanced forests, rain, clouds,
// fire/smoke sprites, particle streams, canvas textures.
import * as THREE from 'three';
import { rnd, clamp, lerp, noise } from './core3d.js';

export const C = h => new THREE.Color(h);
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion();

// ---------------------------------------------------------------- textures
export function canvasTex(w, h, draw, repeat) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (repeat) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(repeat[0], repeat[1]); }
  return tex;
}
export const softTex = canvasTex(128, 128, (g, w) => {
  const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,0.6)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, w);
});
export const flameTex = canvasTex(128, 256, (g, w, h) => {
  const r = g.createRadialGradient(w / 2, h * 0.72, 4, w / 2, h * 0.62, h * 0.55);
  r.addColorStop(0, 'rgba(255,252,220,1)'); r.addColorStop(0.3, 'rgba(255,200,70,0.95)'); r.addColorStop(0.65, 'rgba(255,100,20,0.7)'); r.addColorStop(1, 'rgba(255,40,0,0)');
  g.fillStyle = r;
  g.beginPath(); g.moveTo(w / 2, 6); g.bezierCurveTo(w * 0.9, h * 0.45, w, h * 0.8, w / 2, h - 4); g.bezierCurveTo(0, h * 0.8, w * 0.1, h * 0.45, w / 2, 6); g.fill();
});
export function textTex(w, h, draw) { return canvasTex(w, h, draw); }

// ---------------------------------------------------------------- scene + sky
function skyDome(top, bottom) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { top: { value: C(top) }, bottom: { value: C(bottom) } },
    vertexShader: 'varying vec3 vDir;\nvoid main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vDir;\nvoid main(){ float h = clamp(vDir.y * 1.7 + 0.12, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, h), 1.0);\n#include <colorspace_fragment>\n}',
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), mat);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return { mesh, set(top, bottom) { mat.uniforms.top.value.copy(top); mat.uniforms.bottom.value.copy(bottom); } };
}

export function makeScene({ top = '#3d9be0', bottom = '#cfefff', fog = [60, 320], hemi = ['#ffffff', '#5b6b4b', 1.15],
  sun = { color: '#fff1d6', intensity: 2.3, pos: [30, 55, 25], shadow: 45 } } = {}) {
  const scene = new THREE.Scene();
  const sky = skyDome(top, bottom);
  scene.add(sky.mesh);
  if (fog) scene.fog = new THREE.Fog(bottom, fog[0], fog[1]);
  const hl = new THREE.HemisphereLight(hemi[0], hemi[1], hemi[2]);
  scene.add(hl);
  const dl = new THREE.DirectionalLight(sun.color, sun.intensity);
  dl.position.set(...sun.pos);
  if (sun.shadow) {
    dl.castShadow = true; dl.shadow.mapSize.set(2048, 2048);
    const s = sun.shadow;
    Object.assign(dl.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 400 });
    dl.shadow.bias = -0.0004; dl.shadow.normalBias = 0.03;
  }
  scene.add(dl, dl.target);
  const top0 = C(top), bot0 = C(bottom);
  return {
    scene, sky, hemi: hl, sun: dl,
    setSky(t, b) { sky.set(t, b); if (scene.fog) scene.fog.color.copy(b); },
    top0, bot0,
  };
}

export function mat(color, o = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, ...o }); }
export function mesh(geo, material, { pos = [0, 0, 0], rot = [0, 0, 0], scale = 1, cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(...pos); m.rotation.set(...rot);
  if (Array.isArray(scale)) m.scale.set(...scale); else m.scale.setScalar(scale);
  m.castShadow = cast; m.receiveShadow = receive;
  return m;
}

// ---------------------------------------------------------------- forest (instanced)
const LUSH = [C('#2f8a3a'), C('#3fa043'), C('#4cae4a'), C('#2a7a36')];
const DRY = C('#a99a3e'), BROWN = C('#7e5328'), BURNT = C('#2b2018');
export function makeForest({ n = 200, area = [-60, 60, -90, 20], keep = () => true, seed = 1, h = [4.5, 8.5], scale = 1, blobs = 4 } = {}) {
  const trees = [];
  for (let i = 0; trees.length < n && i < n * 40; i++) {
    const x = lerp(area[0], area[1], rnd(i, seed)), z = lerp(area[2], area[3], rnd(i, seed + 1));
    if (!keep(x, z)) continue;
    trees.push({ x, z, h: lerp(h[0], h[1], rnd(i, seed + 2)) * scale, s: scale * (0.85 + 0.5 * rnd(i, seed + 3)), v: rnd(i, seed + 4), id: i });
  }
  const group = new THREE.Group();
  const tg = new THREE.CylinderGeometry(0.2, 0.34, 1, 7); tg.translate(0, 0.5, 0);
  const trunks = new THREE.InstancedMesh(tg, mat('#6b4528'), trees.length);
  const leaves = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), mat('#ffffff', { roughness: 0.95, flatShading: true }), trees.length * blobs);
  trunks.castShadow = leaves.castShadow = true; leaves.receiveShadow = true; trunks.receiveShadow = true;
  const B = [];
  trees.forEach((tr, i) => {
    _m.compose(_p.set(tr.x, 0, tr.z), _q.identity(), _s.set(tr.s, tr.h, tr.s)); trunks.setMatrixAt(i, _m);
    for (let j = 0; j < blobs; j++) {
      const a = rnd(tr.id, j + 10) * Math.PI * 2, d = j === 0 ? 0 : 1.1 * tr.s;
      B.push({ x: tr.x + Math.cos(a) * d, y: tr.h + (j === 0 ? 0.6 : rnd(tr.id, j + 20) * 0.9) * tr.s, z: tr.z + Math.sin(a) * d,
        r: (j === 0 ? 1.9 : 1.3 + 0.5 * rnd(tr.id, j + 30)) * tr.s, base: LUSH[(tr.id + j) % 4], v: rnd(tr.id, j + 40), tree: tr });
    }
  });
  group.add(trunks, leaves);
  let last = '';
  function setState({ dry = 0, burnt = 0, leaf = 0 } = {}) {
    const key = `${dry.toFixed(3)}|${burnt.toFixed(3)}|${leaf.toFixed(3)}`;
    if (key === last) return; last = key;
    B.forEach((b, i) => {
      const d = clamp(dry + (b.v - 0.5) * 0.15);
      _c.copy(b.base);
      if (d < 0.5) _c.lerp(DRY, d * 2); else _c.copy(DRY).lerp(BROWN, (d - 0.5) * 2);
      _c.lerp(BURNT, clamp(burnt * (0.7 + 0.3 * b.v)));
      leaves.setColorAt(i, _c);
      const k = 1 - 0.45 * leaf * (0.6 + 0.4 * b.v) - 0.35 * burnt;
      _m.compose(_p.set(b.x, b.y, b.z), _q.identity(), _s.set(b.r * k, b.r * k * 0.82, b.r * k));
      leaves.setMatrixAt(i, _m);
    });
    leaves.instanceColor.needsUpdate = true; leaves.instanceMatrix.needsUpdate = true;
  }
  setState({});
  return { group, trees, blobs: B, setState };
}

// One bigger "hero" tree made of real meshes (for close-ups with a face).
export function heroTree(x, z, s = 1) {
  const g = new THREE.Group();
  const tm = mat('#6e4628');
  g.add(mesh(new THREE.CylinderGeometry(0.75 * s, 1.15 * s, 9 * s, 12), tm, { pos: [x, 4.5 * s, z] }));
  const lm = mat('#3c9a40', { flatShading: true });
  const blobs = [[0, 10, 0, 3.2], [-2.4, 9.2, 0.6, 2.4], [2.5, 9.4, -0.4, 2.5], [0.6, 11.4, -1, 2.2], [-1, 9, -2, 2.2], [1.2, 8.8, 2, 2]];
  const meshes = blobs.map(([bx, by, bz, r]) => { const m = mesh(new THREE.IcosahedronGeometry(r * s, 1), lm, { pos: [x + bx * s, by * s, z + bz * s] }); g.add(m); return m; });
  return { group: g, leafMat: lm, meshes, faceAnchor: [x, 3.3 * s, z + 1.0 * s], top: [x, 10 * s, z] };
}

// ---------------------------------------------------------------- rain
export function makeRain(N = 1500) {
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 1, 0.04), new THREE.MeshBasicMaterial({ color: '#dbe9ff', transparent: true, opacity: 0.55, depthWrite: false }), N);
  m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false;
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.12));
  return {
    mesh: m,
    update(t, { amount = 0, freezeT = Infinity, center = [0, 8, 0], size = [44, 30, 44], speed = 22, len = 1.1 } = {}) {
      const n = Math.floor(N * clamp(amount));
      const frozen = t > freezeT, te = Math.min(t, freezeT), post = t - freezeT;
      const fade = frozen ? 1 - clamp((post - 0.25) / 0.35) : 1;
      if (!n || fade <= 0) { m.visible = false; return; }
      m.visible = true; m.count = n; m.material.opacity = 0.55 * fade;
      for (let i = 0; i < n; i++) {
        const span = size[1];
        let y = center[1] + span / 2 - ((rnd(i, 4) * span + te * speed * (0.8 + 0.4 * rnd(i, 2))) % span);
        if (frozen) y -= post * post * 14 * rnd(i, 5);
        const x = center[0] + (rnd(i, 1) - 0.5) * size[0] + y * 0.12, z = center[2] + (rnd(i, 3) - 0.5) * size[2];
        _m.compose(_p.set(x, y, z), tilt, _s.set(frozen ? 2.2 : 1, frozen ? 0.09 : len, frozen ? 2.2 : 1));
        m.setMatrixAt(i, _m);
      }
      m.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------- clouds
export function makeClouds(list) {
  const per = 6;
  const material = mat('#ffffff', { roughness: 1, transparent: true, opacity: 1 });
  const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), material, list.length * per);
  m.castShadow = false; m.receiveShadow = false;
  const base = [];
  list.forEach((c, i) => {
    for (let j = 0; j < per; j++) {
      const a = (j / per) * Math.PI * 2;
      base.push({ c, dx: Math.cos(a) * 1.6 * c.s * (j ? 1 : 0), dy: (j ? rnd(i, j) * 0.6 : 0.5) * c.s, dz: Math.sin(a) * 0.9 * c.s * (j ? 1 : 0), r: (j ? 1.1 + 0.5 * rnd(i, j + 9) : 1.9) * c.s });
    }
  });
  return {
    mesh: m, material,
    update(t, { opacity = 1, color = '#ffffff', drift = 0.6, offset = [0, 0, 0], scale = 1 } = {}) {
      m.visible = opacity > 0.01; material.opacity = opacity; material.color.set(color); material.emissive.set(color).multiplyScalar(0.5);
      base.forEach((b, i) => {
        const x = b.c.x + b.dx + t * drift + offset[0], y = b.c.y + b.dy + offset[1], z = b.c.z + b.dz + offset[2];
        _m.compose(_p.set(x, y, z), _q.identity(), _s.setScalar(b.r * scale).setY(b.r * scale * 0.75));
        m.setMatrixAt(i, _m);
      });
      m.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------- fire, smoke, embers, vapour (sprites)
export function spritePool(n, tex, blending, color = '#ffffff') {
  const g = new THREE.Group();
  const list = [];
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, blending, transparent: true, depthWrite: false, fog: true }));
    s.visible = false; g.add(s); list.push(s);
  }
  return { group: g, list };
}
export function makeFire(spots /* [{x,y,z,s}] */) {
  const per = 3;
  const flames = spritePool(spots.length * per, flameTex, THREE.AdditiveBlending);
  const light = new THREE.PointLight('#ff8a3a', 0, 60, 1.6);
  const g = new THREE.Group(); g.add(flames.group, light);
  return {
    group: g,
    update(t, { fire = 0, fireT = 0, spread = 1.2, axis = 'x', range = [-40, 40], lightPos = [0, 6, 10] } = {}) {
      light.position.set(...lightPos);
      light.intensity = fire * (900 + 300 * noise(t * 8, 2));
      spots.forEach((sp, i) => {
        const front = fireT + (((axis === 'x' ? sp.x : axis === 'z' ? sp.z : Math.hypot(sp.x, sp.z)) - range[0]) / (range[1] - range[0])) * spread; // axis 'r': spreads outward from the origin
        const k = fire * clamp((t - front) / 0.5);
        for (let j = 0; j < per; j++) {
          const s = flames.list[i * per + j];
          s.visible = k > 0.01;
          if (!s.visible) continue;
          const fl = 0.7 + 0.5 * noise(t * 7 + j * 3 + i, i);
          const h = (2.6 + 1.6 * rnd(i, j)) * sp.s * k * fl;
          s.scale.set(h * 0.55, h, 1);
          s.position.set(sp.x + (j - 1) * 0.9 * sp.s + (noise(t * 3 + j, i + 5) - 0.5) * 0.4, sp.y + h * 0.42, sp.z + (rnd(i, j + 7) - 0.5) * 1.2);
          s.material.opacity = clamp(k * 1.2);
        }
      });
    },
  };
}
export function makeSmoke(columns /* [[x,y,z]] */, per = 10, color = '#3a322d') {
  const pool = spritePool(columns.length * per, softTex, THREE.NormalBlending, color);
  return {
    group: pool.group,
    update(t, { amount = 0, rise = 22, spreadR = 9, wind = 5, rate = 0.13 } = {}) {
      columns.forEach((c, ci) => {
        for (let j = 0; j < per; j++) {
          const s = pool.list[ci * per + j];
          const age = (t * rate + j / per + rnd(ci, 3)) % 1;
          s.visible = amount > 0.01;
          if (!s.visible) continue;
          const r = (2 + age * spreadR);
          s.scale.set(r * 2, r * 2, 1);
          s.position.set(c[0] + age * wind + Math.sin(age * 4 + ci) * 1.5, c[1] + age * rise, c[2]);
          s.material.opacity = amount * 0.55 * Math.sin(Math.PI * age);
          s.material.color.set(color).lerp(C('#8a8079'), age * 0.6);
        }
      });
    },
  };
}
// rising puffs (water vapour off a canopy)
export function makeVapor(origins /* [[x,y,z]] */, per = 8) {
  const pool = spritePool(origins.length * per, softTex, THREE.NormalBlending, '#ffffff');
  return {
    group: pool.group,
    update(t, { amount = 0, rise = 10, size = 2.2 } = {}) {
      origins.forEach((o, oi) => {
        for (let j = 0; j < per; j++) {
          const s = pool.list[oi * per + j];
          const age = (t * 0.35 + j / per + rnd(oi, 9)) % 1;
          s.visible = amount > 0.01;
          if (!s.visible) continue;
          const r = size * (0.6 + age * 1.4);
          s.scale.set(r, r, 1);
          s.position.set(o[0] + Math.sin(age * 5 + oi + j) * 0.8, o[1] + age * rise, o[2] + Math.cos(age * 4 + j) * 0.6);
          s.material.opacity = amount * 0.65 * Math.sin(Math.PI * age);
        }
      });
    },
  };
}
// particles flowing along a polyline path (a river in the sky)
export function makeStream(points /* Vector3[] */, n = 400, { size = 0.5, width = 1.5, color = '#bfe9ff', seed = 1 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const material = new THREE.PointsMaterial({ size, map: softTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const pts = new THREE.Points(geo, material);
  pts.frustumCulled = false;
  const tmp = new THREE.Vector3(), tan = new THREE.Vector3(), nrm = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  return {
    points: pts, curve,
    update(t, { amount = 1, reveal = 1, speed = 0.08 } = {}) {
      pts.visible = amount > 0.01; material.opacity = amount;
      for (let i = 0; i < n; i++) {
        let u = (rnd(i, seed) + t * speed * (0.7 + 0.6 * rnd(i, seed + 1))) % 1;
        if (u > reveal) u = -1;
        if (u < 0) { pos[i * 3 + 1] = -9999; continue; }
        curve.getPointAt(u, tmp); curve.getTangentAt(u, tan);
        nrm.crossVectors(tan, up).normalize();
        const o = (rnd(i, seed + 2) - 0.5) * width, oy = (rnd(i, seed + 3) - 0.5) * width * 0.5;
        pos[i * 3] = tmp.x + nrm.x * o; pos[i * 3 + 1] = tmp.y + oy; pos[i * 3 + 2] = tmp.z + nrm.z * o;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------- mascot: low-poly capybara (faces +x, feet at y=0, ~1.9 tall)
// update(t, { mood: 'calm'|'alarmed'|'happy'|'sleepy', float: 0..1, blink: true, lookUp, walk: 0..1 (trot in place) })
// hat: true (yellow hard hat) or a colour
export function capybara({ scale = 1, fur = '#a8754a', seed = 1, hat = false } = {}) {
  const g = new THREE.Group(), rig = new THREE.Group();
  g.add(rig);
  const F = mat(fur, { flatShading: true }), D = mat('#7a5233', { flatShading: true }), K = mat('#1a1411', { roughness: 0.35 }),
    WH = mat('#fbfbf7', { roughness: 0.4 });
  const dod = r => new THREE.DodecahedronGeometry(r, 0);
  const body = mesh(dod(1), F, { pos: [0, 1.0, 0], scale: [1.32, 0.86, 0.82] });
  const head = new THREE.Group(); head.position.set(1.12, 1.42, 0);
  head.add(mesh(dod(0.62), F, { pos: [0.2, 0, 0], scale: [1.2, 0.86, 0.8] }));
  head.add(mesh(new THREE.BoxGeometry(0.58, 0.5, 0.6), D, { pos: [0.78, -0.12, 0], rot: [0, 0, -0.08] }));
  head.add(mesh(new THREE.BoxGeometry(0.06, 0.12, 0.32), K, { pos: [1.08, 0.0, 0] }));
  const ears = [-1, 1].map(s => { const e = mesh(dod(0.13), D, { pos: [-0.05, 0.46, s * 0.3], scale: [0.7, 1, 0.6] }); head.add(e); return e; });
  const eyes = [-1, 1].map(s => {
    const eg = new THREE.Group(); eg.position.set(0.42, 0.2, s * 0.36);
    const white = mesh(new THREE.SphereGeometry(0.1, 10, 8), WH, { cast: false });
    const pupil = mesh(new THREE.SphereGeometry(0.075, 10, 8), K, { pos: [0.04, 0, s * 0.02], cast: false });
    eg.add(white, pupil); head.add(eg); return { eg, white, pupil };
  });
  const lids = [-1, 1].map(s => { const l = mesh(new THREE.SphereGeometry(0.115, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), F, { pos: [0.42, 0.2, s * 0.36], cast: false }); head.add(l); return l; });
  const legs = [[0.75, 0.42], [0.75, -0.42], [-0.75, 0.42], [-0.75, -0.42]].map(([x, z]) => {
    const p = new THREE.Group(); p.position.set(x, 0.62, z);
    p.add(mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.62, 6), F, { pos: [0, -0.31, 0] }));
    p.add(mesh(new THREE.BoxGeometry(0.26, 0.08, 0.2), D, { pos: [0.04, -0.6, 0] }));
    rig.add(p); return p;
  });
  rig.add(body, head);
  if (hat) {
    const HM = mat(hat === true ? '#ffc21a' : hat, { roughness: 0.45, flatShading: true }), hh = new THREE.Group();
    hh.add(mesh(new THREE.SphereGeometry(0.44, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), HM, { scale: [1.12, 0.78, 1] }));
    hh.add(mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.05, 14), HM, { pos: [0.08, 0.01, 0], scale: [1.15, 1, 1] }));
    hh.add(mesh(new THREE.BoxGeometry(0.62, 0.07, 0.08), HM, { pos: [0, 0.32, 0] }));
    hh.position.set(0.16, 0.36, 0); hh.rotation.z = -0.12; head.add(hh);
  }
  g.scale.setScalar(scale);
  return {
    group: g,
    update(t, st = {}) {
      const mood = st.mood || 'calm', fl = st.float || 0;
      const alarmed = mood === 'alarmed';
      // breathing + idle head motion
      body.scale.y = 0.86 * (1 + 0.015 * Math.sin(t * 2.2 + seed));
      head.rotation.z = (alarmed ? 0.12 : 0.03 * Math.sin(t * 0.7 + seed)) + (st.lookUp || 0);
      head.rotation.y = alarmed ? 0.18 * Math.sin(t * 7) : 0.08 * Math.sin(t * 0.45 + seed);
      // eyes: calm = sleepy half-closed lids; alarmed = wide
      const blink = st.blink !== false && (t * 0.37 + seed * 0.13) % 1 < 0.035;
      lids.forEach((l, i) => {
        l.visible = !alarmed;
        l.rotation.set(0, 0, blink || mood === 'sleepy' ? -0.15 : mood === 'happy' ? -0.9 : -1.15);
      });
      eyes.forEach(e => { const s = alarmed ? 1.35 : 1; e.eg.scale.set(s, s, s); });
      ears.forEach((e, i) => { e.rotation.x = (i ? -1 : 1) * (alarmed ? 0.5 : 0.15); e.position.y = alarmed ? 0.52 : 0.46; });
      // floating: legs splay, slow tumble
      const wk = st.walk || 0, gait = t * 9 + seed;
      legs.forEach((p, i) => { p.rotation.z = fl * (i < 2 ? 0.6 : -0.6) * (1 + 0.15 * Math.sin(t * 3 + i)) + wk * 0.55 * Math.sin(gait + (i === 0 || i === 3 ? 0 : Math.PI)); p.rotation.x = fl * (i % 2 ? 0.3 : -0.3); });
      rig.rotation.z = fl * 0.25 * Math.sin(t * 0.8) + wk * 0.04 * Math.sin(gait * 2);
      rig.position.y = (alarmed && !fl ? Math.abs(Math.sin(t * 9)) * 0.08 : 0) + wk * 0.07 * Math.abs(Math.sin(gait));
    },
  };
}
