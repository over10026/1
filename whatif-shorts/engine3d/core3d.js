// 3D engine core: renderer, camera rig, shot timeline, 2D overlay compositing, captions, cue export.
// An episode module builds sets and calls run({ shots, cues, chunkMax }).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const W = 1080, H = 1920;
export const glCanvas = document.createElement('canvas');
glCanvas.width = W; glCanvas.height = H;
export const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;

export const out = document.getElementById('c');
out.width = W; out.height = H;
export const ctx = out.getContext('2d');
export const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 3000);
export const FONT = 'Inter';

// ---------------------------------------------------------------- math
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => (x >= a ? (x <= b ? x : b) : a);
export const lerp = (a, b, k) => a + (b - a) * k;
export const prog = (t, a, b) => clamp((t - a) / (b - a));
export const ease = {
  out: k => 1 - Math.pow(1 - k, 3),
  in: k => k * k * k,
  inOut: k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  sine: k => 0.5 - 0.5 * Math.cos(Math.PI * k),
  back: k => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); },
  linear: k => k,
};
export function rnd(i, s = 0) {
  let h = (Math.imul(i | 0, 374761393) + Math.imul(s | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function noise(x, s = 0) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(rnd(i, s), rnd(i + 1, s), u);
}
export const pulse = (t, t0, d = 0.4) => (t < t0 ? 0 : Math.max(0, 1 - (t - t0) / d));
export const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

// ---------------------------------------------------------------- timing
const DATA = window.__DATA;
export const TIM = DATA.timings;
export const SCRIPT = DATA.script;
export const BEAT = Object.fromEntries(TIM.beats.map(b => [b.id, b]));
const norm = s => s.toLowerCase().replace(/[^a-z0-9']/g, '');
export function word(beatId, w, n = 0) {
  const b = BEAT[beatId];
  if (!b) throw new Error(`no beat ${beatId}`);
  let c = 0;
  for (const x of b.words) if (norm(x.w).startsWith(norm(w)) && c++ === n) return x;
  throw new Error(`word "${w}"#${n} not in beat ${beatId}`);
}
export const wt = (b, w, n) => word(b, w, n).s;
export const we = (b, w, n) => word(b, w, n).e;

// ---------------------------------------------------------------- projection (3D point -> overlay pixels)
const _p = new THREE.Vector3(), _q = new THREE.Vector3();
export function project(p) {
  _p.set(p[0], p[1], p[2]);
  _q.copy(_p).applyMatrix4(camera.matrixWorldInverse);
  if (_q.z > -camera.near) return null;
  _p.project(camera);
  return { x: (_p.x + 1) / 2 * W, y: (1 - _p.y) / 2 * H };
}
// feet position + world height -> screen x,y (feet) and pixel height
export function place(p, height) {
  const a = project(p), b = project([p[0], p[1] + height, p[2]]);
  if (!a || !b) return null;
  return { x: a.x, y: a.y, h: Math.hypot(a.x - b.x, a.y - b.y) };
}

// ---------------------------------------------------------------- captions (small, centred, white)
function chunks(maxWords, maxLen = 16) {
  const out = [];
  for (const b of TIM.beats) {
    let cur = [];
    const flush = () => { if (cur.length) out.push({ words: cur, beat: b.id }); cur = []; };
    for (const w of b.words) {
      const len = cur.reduce((a, x) => a + x.w.length + 1, 0) + w.w.length;
      if (cur.length && (cur.length >= maxWords || len > maxLen)) flush();
      cur.push(w);
      if (/[.,:;?!…]$/.test(w.w)) flush();
    }
    flush();
  }
  out.forEach((c, i) => {
    c.s = c.words[0].s;
    const last = c.words[c.words.length - 1].e;
    const next = out[i + 1] && out[i + 1].beat === c.beat ? out[i + 1].words[0].s : last + 0.4;
    c.e = Math.min(next, last + 0.5);
  });
  return out;
}
let CH = null;
export function drawCaptions(t, y = 1335) {
  const line = EP.captionStyle === 'line';
  CH = CH || (line ? chunks(EP.chunkMax || 8, EP.lineMax || 30) : chunks(EP.chunkMax || 3));
  const c = CH.find(c => t >= c.s && t < c.e);
  if (!c) return;
  if (EP.captionsOff && EP.captionsOff(t)) return;
  const txt = c.words.map(w => w.w.replace(/…$/, '...')).join(' ');
  if (line) return drawLine(txt, t, c, y);
  let size = EP.captionSize || 66;
  ctx.font = `800 ${size}px ${FONT}`;
  const w = ctx.measureText(txt).width;
  if (w > 860) { size *= 860 / w; ctx.font = `800 ${size}px ${FONT}`; }
  const pop = lerp(0.85, 1, ease.out(prog(t, c.s, c.s + 0.1)));
  ctx.save();
  ctx.translate(W / 2, y); ctx.scale(pop, pop);
  ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  if (EP.captionHi) {            // karaoke: draw word by word, the word being spoken in yellow
    const sp = ctx.measureText(' ').width, ws = c.words.map(x => ({ x, s: x.w.replace(/…$/, '...'), w: ctx.measureText(x.w.replace(/…$/, '...')).width }));
    let cx = -(ws.reduce((a, q) => a + q.w, 0) + sp * (ws.length - 1)) / 2;
    ctx.textAlign = 'left';
    let cur = -1; ws.forEach((q, i) => { if (t >= q.x.s - 0.03) cur = i; });
    for (const [i, q] of ws.entries()) {
      const on = i === cur;
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillText(q.s, cx + 3, 6);
      ctx.strokeStyle = '#141414'; ctx.lineWidth = size * 0.2; ctx.strokeText(q.s, cx, 0);
      ctx.fillStyle = on ? (EP.captionHi === true ? '#FFD34D' : EP.captionHi) : '#fff'; ctx.fillText(q.s, cx, 0);
      cx += q.w + sp;
    }
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillText(txt, 3, 6);
    ctx.strokeStyle = '#141414'; ctx.lineWidth = size * 0.2; ctx.strokeText(txt, 0, 0);
    ctx.fillStyle = '#fff'; ctx.fillText(txt, 0, 0);
  }
  ctx.restore();
}

// one short subtitle line (house style): Inter 600, white, soft shadow, fades in
function drawLine(txt, t, c, y) {
  let size = 50;
  ctx.font = `600 ${size}px ${FONT}`;
  const w = ctx.measureText(txt).width;
  if (w > 800) { size *= 800 / w; ctx.font = `600 ${size}px ${FONT}`; }
  const a = Math.min(ease.out(prog(t, c.s, c.s + 0.12)), ease.out(prog(t, c.e, c.e - 0.1)));
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 3;
  ctx.strokeStyle = 'rgba(10,10,12,0.55)'; ctx.lineWidth = 6; ctx.strokeText(txt, W / 2 - 10, y);
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#fff'; ctx.fillText(txt, W / 2 - 10, y);
  ctx.restore();
}

// camera along a smooth path: points/looks = [[x,y,z], ...] (1+ each). Use as a shot's `cam`.
export function camPath(points, looks, o = {}) {
  const pts = points.map(v3), lks = (Array.isArray(looks[0]) ? looks : [looks]).map(v3);
  const curve = a => (a.length > 1 ? new THREE.CatmullRomCurve3(a, false, 'centripetal') : { getPoint: () => a[0].clone() });
  const cp = curve(pts), cl = curve(lks), e = ease[o.ease || 'inOut'];
  return (t, lt, d) => {
    const k = e(clamp(lt / d)), p = cp.getPoint(k), l = cl.getPoint(k);
    return { from: [p.x, p.y, p.z], look: [l.x, l.y, l.z], fov: o.fov || 40, fovTo: o.fovTo, handheld: o.handheld ?? 0.02, ease: 'linear' };
  };
}

// ---------------------------------------------------------------- shot timeline
let EP = null, SHOTS = null, SHAKES = null;
function resolve() {
  SHOTS = EP.shots.map(s => ({ ...s, start: typeof s.start === 'function' ? s.start() : s.start }))
    .sort((a, b) => a.start - b.start);
  SHOTS.forEach((s, i) => { s.end = i + 1 < SHOTS.length ? SHOTS[i + 1].start : TIM.duration; });
  SHAKES = EP.cues().filter(c => c.shake);
}
export function shotAt(t) {
  let s = SHOTS[0];
  for (const x of SHOTS) if (t >= x.start) s = x;
  return s;
}
const _look = new THREE.Vector3();
function applyCamera(shot, t) {
  const d = shot.end - shot.start, lt = t - shot.start;
  const c = typeof shot.cam === 'function' ? shot.cam(t, lt, d) : shot.cam;
  const k = (ease[c.ease || 'sine'])(clamp(lt / d));
  const from = c.from, to = c.to || c.from, la = c.look, lb = c.lookTo || c.look;
  camera.position.set(lerp(from[0], to[0], k), lerp(from[1], to[1], k), lerp(from[2], to[2], k));
  _look.set(lerp(la[0], lb[0], k), lerp(la[1], lb[1], k), lerp(la[2], lb[2], k));
  // handheld drift + impact shake
  const hh = c.handheld ?? 0.04;
  let sh = 0;
  for (const s of SHAKES) sh += s.shake * pulse(t, s.t, 0.45) ** 2;
  const amp = hh + sh * 0.35;
  _look.x += (noise(t * 0.7, 11) - 0.5) * amp * 2 + (noise(t * 22, 3) - 0.5) * sh * 0.5;
  _look.y += (noise(t * 0.6, 12) - 0.5) * amp * 2 + (noise(t * 22, 4) - 0.5) * sh * 0.5;
  // punch-in on every cut: start ~2.5° wider and settle (energy at cuts); shots can opt out with punch: 0
  const pk = shot.punch ?? EP.punch ?? 2.5, pu = lt < 0.45 ? pk * (1 - ease.out(lt / 0.45)) : 0;
  const fov = lerp(c.fov || 40, c.fovTo || c.fov || 40, k) + pu;
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.lookAt(_look);
  camera.updateMatrixWorld();
}

// ---------------------------------------------------------------- post-FX (opt-in: EP.fx, set.fx, shot.fx merge in that order)
// fx = { ao: {radius, intensity} | true, bloom: {strength, radius, threshold} | true, dof: {at: [x,y,z] | focus, aperture, maxblur} }
// AO and bloom run at half resolution (~0.4 s + ~0.3 s a frame on CPU); DOF ~0.45 s, so keep it for close-ups.
let FX = null;
const FX_Q = new URLSearchParams(location.search).get('fx');
function fxInit() {
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }));
  const rp = new RenderPass(new THREE.Scene(), camera);
  const ao = new GTAOPass(new THREE.Scene(), camera, W / 2, H / 2);
  ao.overrideVisibility = function () {   // keep sprites, particles, sky and see-through layers out of the AO depth pass
    const c = this._visibilityCache;
    this.scene.traverse(o => { c.set(o, o.visible); if (o.isPoints || o.isLine || o.isSprite || o.userData.noAO || (o.material && !Array.isArray(o.material) && o.material.transparent)) o.visible = false; });
  };
  const dof = new BokehPass(new THREE.Scene(), camera, { focus: 10, aperture: 0.002, maxblur: 0.008 });
  const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.5, 0.4, 1.0);
  [rp, ao, dof, bloom, new OutputPass()].forEach(p => composer.addPass(p));
  ao.setSize(W / 2, H / 2); bloom.setSize(W / 2, H / 2);
  FX = { composer, rp, ao, dof, bloom, aoR: null };
}
const _fwd = new THREE.Vector3(), _at = new THREE.Vector3();
function renderGL(set, shot, t) {
  let fx = FX_Q === '0' ? null : FX_Q === '1' ? { ao: true, bloom: true } : EP.fx;
  if (fx) fx = { ...fx, ...(set.fx || {}), ...((typeof shot.fx === 'function' ? shot.fx(t) : shot.fx) || {}) };
  if (!fx || !(fx.ao || fx.bloom || fx.dof)) return renderer.render(set.scene, camera);
  if (!FX) fxInit();
  if (set.sky) set.sky.mesh.userData.noAO = true;
  FX.rp.scene = FX.ao.scene = FX.dof.scene = set.scene;
  FX.ao.enabled = !!fx.ao; FX.bloom.enabled = !!fx.bloom; FX.dof.enabled = !!fx.dof;
  if (fx.ao) {
    const o = fx.ao === true ? {} : fx.ao, r = o.radius ?? 0.5;
    if (r !== FX.aoR) { FX.ao.updateGtaoMaterial({ radius: r, distanceExponent: 1, thickness: o.thickness ?? 1, scale: 1 }); FX.aoR = r; }
    FX.ao.blendIntensity = o.intensity ?? 1;
  }
  if (fx.bloom) { const o = fx.bloom === true ? {} : fx.bloom; FX.bloom.strength = o.strength ?? 0.5; FX.bloom.radius = o.radius ?? 0.4; FX.bloom.threshold = o.threshold ?? 1.0; }
  if (fx.dof) {
    const o = fx.dof, u = FX.dof.uniforms;
    let f = o.focus ?? 10;
    if (o.at) { camera.getWorldDirection(_fwd); f = _at.set(...o.at).sub(camera.position).dot(_fwd); }
    u.focus.value = f; u.aperture.value = o.aperture ?? 0.002; u.maxblur.value = o.maxblur ?? 0.008;
  }
  FX.composer.render();
}

let _grain = null;
function grainPat() {
  if (_grain) return _grain;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), im = g.createImageData(256, 256);
  for (let i = 0; i < im.data.length; i += 4) { const v = 128 + (rnd(i >> 2, 53) - 0.5) * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0);
  return (_grain = ctx.createPattern(c, 'repeat'));
}
function render(t) {
  const shot = shotAt(t);
  const lt = t - shot.start, d = shot.end - shot.start;
  applyCamera(shot, t);
  const set = shot.set;
  const st = typeof shot.state === 'function' ? shot.state(t, lt, d) : (shot.state || {});
  if (set.sky) set.sky.mesh.position.copy(camera.position);
  set.update && set.update(t, st, lt, d);
  renderGL(set, shot, t);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.drawImage(glCanvas, 0, 0);
  if (shot.draw) shot.draw(t, lt, d, st);
  if (EP.post) EP.post(t, shot);
  // film grain: a pre-made noise tile at a random offset each frame (takes the CG flatness off)
  if (EP.grain !== 0) {
    ctx.save(); ctx.globalAlpha = EP.grain ?? 0.06; ctx.globalCompositeOperation = 'overlay';
    const ox = -Math.floor(rnd(Math.floor(t * 30), 51) * 256), oy = -Math.floor(rnd(Math.floor(t * 30), 52) * 256);
    ctx.fillStyle = grainPat(); ctx.translate(ox, oy); ctx.fillRect(-ox, -oy, W, H); ctx.restore();
  }
  // soft vignette
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.78);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  drawCaptions(t, EP.captionY || 1335);
  if (EP.hud) EP.hud(t, shot);
}

export function run(ep) {
  EP = ep;
  resolve();
  window.frame = (t, q = 0.93) => { render(t); return out.toDataURL('image/jpeg', q); };
  window.getCues = () => ({ duration: TIM.duration, cues: EP.cues().sort((a, b) => a.t - b.t), shots: SHOTS.map(s => [s.id, +s.start.toFixed(2)]) });
  window.ready = (async () => {
    await Promise.all(['800 66px Inter', '900 60px Inter', '700 40px Inter'].map(f => document.fonts.load(f)));
    await document.fonts.load('64px "Noto Color Emoji"', '🧽');
    render(0);
    return true;
  })();
}
