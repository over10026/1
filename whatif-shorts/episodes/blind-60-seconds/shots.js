// "What if everyone went blind for 60 seconds?" One counter, SIGHT RETURNS IN 60.00, shown ~1.7x faster.
// While everyone is blind the picture is drained of colour; it floods back when sight returns.
import * as THREE from 'three';
import { run, wt, BEAT, SCRIPT, camera, project, place, ctx, W, H, clamp, lerp, prog, ease, rnd, TAU, FONT } from '/engine3d/core3d.js';
import { person, emoji, decalFace } from '/engine3d/toon.js';
import { hudReady, ACCENT, SERIF, vis, titleCard, counter, readouts, chip, endCard, flash } from '/engine3d/hud.js';
import { globeSet, townSquareSet, roadSet, lonLat } from '/engine3d/sets.js';
import { hospitalSet, airportSet } from '/engine3d/places.js';
import { softTex } from '/engine3d/kit.js';

await hudReady;
const at = (b, w, n = 0, off = 0) => () => wt(b, w, n) + off;
const bs = (b, off = 0) => () => BEAT[b].start + off;

// ---------------------------------------------------------------- timeline
const T_DARK = wt('rules', 'one') + 0.45, T_SEE = wt('back', 'back');
const SPEED = 60 / (T_SEE - T_DARK);
const left = t => (t < T_DARK ? 60 : Math.max(0, 60 - (t - T_DARK) * SPEED));
const blind = t => clamp((t - T_DARK) / 0.15) * (1 - clamp((t - T_SEE) / 0.45));
const isBlind = t => t >= T_DARK && t < T_SEE;

// ---------------------------------------------------------------- sets
const TOWN = townSquareSet(), ROAD = roadSet(), HOSP = hospitalSet(), AIR = airportSet(), GLOBE = globeSet();
// ~1,600 planes on great circles around the globe
const NF = 1600, fpos = new Float32Array(NF * 3), fgeo = new THREE.BufferGeometry();
fgeo.setAttribute('position', new THREE.BufferAttribute(fpos, 3));
const FL = Array.from({ length: NF }, (_, i) => {
  const p = lonLat(rnd(i, 2) * 360 - 180, lerp(-38, 64, rnd(i, 1) ** 0.85), 1).normalize();
  const a = new THREE.Vector3(rnd(i, 3) - 0.5, rnd(i, 4) - 0.5, rnd(i, 5) - 0.5).normalize();
  return { p, v: new THREE.Vector3().crossVectors(p, a).normalize(), w: 0.03 + 0.03 * rnd(i, 6) };
});
const fmat = new THREE.PointsMaterial({ size: 0.24, map: softTex, color: '#ffe27a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
const flights = new THREE.Points(fgeo, fmat); flights.frustumCulled = false; GLOBE.group.add(flights);
const _v = new THREE.Vector3();
function flightsAt(t) {
  FL.forEach((f, i) => { const th = f.w * t; _v.copy(f.p).multiplyScalar(Math.cos(th)).addScaledVector(f.v, Math.sin(th)).multiplyScalar(GLOBE.R * 1.03); fpos[i * 3] = _v.x; fpos[i * 3 + 1] = _v.y; fpos[i * 3 + 2] = _v.z; });
  fgeo.attributes.position.needsUpdate = true;
}

// ---------------------------------------------------------------- people
const SPECS = [
  { skin: '#e8b48a', hair: '#7a4a25', top: { type: 'shirt', color: '#3b7fc4' }, phase: 3 },
  { skin: '#8d5a3b', hair: '#1b1410', hairStyle: 'short', glasses: true, top: { type: 'suit', color: '#2c3e57', tie: '#d94a4a' }, phase: 4 },
  { skin: '#f3c9a0', hair: '#d4a24c', top: { type: 'shirt', color: '#ff8a3d' }, phase: 5 },
  { skin: '#c98f63', hair: '#2b1d14', hairStyle: 'side', top: { type: 'shirt', color: '#8e6bd6' }, phase: 1 },
  { skin: '#f1c9a5', hair: '#3a2416', top: { type: 'overalls', color: '#3d63a8' }, phase: 7 },
  { skin: '#8d5a3b', hair: '#2b1d14', hairStyle: 'short', top: { type: 'shirt', color: '#3ecf8e' }, phase: 9 },
];
const KID = { skin: '#f3c9a0', hair: '#7a4a25', top: { type: 'shirt', color: '#ffd34d' }, phase: 2 };
const DOC = (skin, cap, phase) => ({ skin, hair: '#2b1d14', hat: 'scrub', capColor: cap, mask: true, top: { type: 'shirt', color: '#3aa6a0' }, phase });
const NURSE = { skin: '#c98f63', hair: '#1b1410', hat: 'scrub', capColor: '#f4a3c0', top: { type: 'shirt', color: '#6fb7e8' }, phase: 6 };
const CANE = { skin: '#e8b48a', hair: '#9a9a9a', hairStyle: 'short', glasses: true, shades: true, top: { type: 'shirt', color: '#c0392b' }, phase: 8 };
const ARMS_OUT = [[235, -560], [345, -585]];
const caneProp = ctx2 => { ctx2.lineCap = 'round'; ctx2.strokeStyle = '#f4f4f2'; ctx2.lineWidth = 22; ctx2.beginPath(); ctx2.moveTo(170, -330); ctx2.lineTo(430, 0); ctx2.stroke(); ctx2.strokeStyle = '#d9483b'; ctx2.beginPath(); ctx2.moveTo(395, -45); ctx2.lineTo(430, 0); ctx2.stroke(); };

// walkers in the plaza: [x, z, dir]; walk until everyone goes blind, then freeze
const WALK = [[-0.8, 11.5, 1], [1.6, 9.8, -1], [-2.2, 7.6, 1], [2.6, 5.8, -1], [-0.4, 3.6, 1], [3.8, 1.6, -1]];
const V = 0.35;
const walkT = t => Math.min(t, T_DARK);
const dist2 = p => (p[0] - camera.position.x) ** 2 + (p[1] - camera.position.y) ** 2 + (p[2] - camera.position.z) ** 2;
function actor(p, h, spec, pose, t) { const q = place(p, h); if (q) person(q.x, q.y, q.h, spec, pose, t); return q; }
function poseFor(t, i, d, mode) {
  if (mode === 'relief') return { expr: i % 2 ? 'weak' : 'happy', arms: i % 3 ? 'down' : 'cheek', flip: d < 0, look: [0, 0] };
  if (isBlind(t)) return { expr: 'worry', blink: true, arms: [ARMS_OUT, ARMS_OUT], flip: d < 0, sweat: 0.7 };
  return { expr: 'smile', arms: 'down', flip: d < 0, look: [d * 0.5, 0] };
}
function walkers(t, mode, { kid = true, skip = [] } = {}) {
  const list = WALK.map(([x0, z0, d], i) => ({ i, d, p: [x0 + d * V * walkT(t) - d * 1.7, 0.12, z0] })).filter(a => !skip.includes(a.i));
  if (kid) list.push({ i: 99, d: 1, p: [list[0].p[0] - 0.6, 0.12, list[0].p[2] + 0.35], kid: true });
  list.sort((a, b) => dist2(b.p) - dist2(a.p)).forEach(a => {
    if (a.kid) { const blindK = isBlind(t); actor(a.p, 1.15, KID, { expr: blindK ? 'shock' : 'smile', blink: blindK, arms: ['down', t > wt('street', 'Kids') - 0.1 && blindK ? [[235, -660], [345, -830]] : 'down'] }, t); return; }
    actor(a.p, 1.75, SPECS[a.i % SPECS.length], poseFor(t, a.i, a.d, mode), t);
  });
}
function head2D(x, y, r, skin, pose, t) {
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = skin; ctx.fill(); ctx.lineWidth = Math.max(2, r * 0.06); ctx.strokeStyle = '#1c1c1e'; ctx.stroke(); ctx.restore();
  decalFace(x, y, r * 2, pose, t);
}
function label(txt, x, y, { size = 28, color = '#fff', a = 1, bg = 'rgba(15,17,24,0.82)' } = {}) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = clamp(a); ctx.font = `800 ${size}px ${FONT}`; ctx.letterSpacing = '3px'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = ctx.measureText(txt).width + size; const x0 = clamp(x - w / 2, 30, W - 150 - w);
  if (bg) { ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x0, y - size * 0.85, w, size * 1.7, size * 0.4); ctx.fill(); }
  else { ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 12; }
  ctx.fillStyle = color; ctx.fillText(txt, x0 + w / 2, y + 1); ctx.restore();
}

// ---------------------------------------------------------------- the car (50 km/h, reacts for 21 m, brakes for 14 m)
const VC = 50 / 3.6, CX0 = -20, T_C0 = wt('cars', 'driver'), T_BR = T_C0 + 21 / VC, DEC = VC * VC / 28;
function carX(t) {
  if (t < T_BR) return CX0 + VC * (t - T_C0);
  const u = Math.min(t - T_BR, VC / DEC);
  return CX0 + 21 + VC * u - 0.5 * DEC * u * u;
}
const carSt = (o = {}) => t => { const x = carX(t); return { carX: x, carZ: 0.6 * prog(x, 0, 15), carYaw: -0.12 * prog(x, 2, 15), brake: t > T_BR ? 1 : 0, trail: prog(t, T_C0, T_C0 + 0.3), x0: CX0, mood: isBlind(t) ? 'alarmed' : 'calm', ...o }; };
function driver(t) {
  const x = carX(t), p = project([x + 0.1, 1.55, 0.86]); if (!p) return;
  const q = project([x + 0.1, 1.55 + 0.21, 0.86]); const r = q ? Math.abs(q.y - p.y) : 10;
  head2D(p.x, p.y, r, '#c98f63', { expr: isBlind(t) ? 'shock' : 'smile', blink: isBlind(t) }, t);
}

// ---------------------------------------------------------------- planes
const glide = t => { const k = prog(t, wt('planes', 'but') - 0.1, wt('planes', 'Their')); return [lerp(-1100, -420, k), lerp(62, 26, k)]; };
const circA = t => 1.2 + 0.12 * (t - wt('back', 'planes'));
const goAround = t => { const k = ease.inOut(prog(t, wt('planes', 'Their') - 0.1, BEAT.back.start + 0.2)); const [x0, y0] = glide(wt('planes', 'Their')); return [x0 + 300 * k + 160 * k * k, y0 + 120 * k * k, 0.04 + 0.2 * clamp(k * 3)]; };

// ---------------------------------------------------------------- shots
const TOWN_W = { from: [0, 2.4, 23], to: [0.4, 2.35, 22.2], look: [0.5, 1.6, 0], fov: 50, handheld: 0.012 };
const shots = [
  // hook: an ordinary day
  { id: 'h-town', start: 0, set: TOWN, state: { mood: 'calm' }, cam: TOWN_W, draw(t) { walkers(t, 'day'); } },
  { id: 'h-road', start: at('hook', 'It', 0, -0.05), set: ROAD, state: carSt(),
    cam: t => { const x = carX(t); return { from: [x + 2.5, 1.7, 9.5], look: [x + 0.6, 1.1, 0], fov: 40, handheld: 0.03 }; },
    draw(t) { driver(t); } },
  // rules: one face, then darkness
  { id: 'r-face', start: bs('rules'), set: TOWN, state: { mood: 'calm' }, punch: 0,
    cam: { from: [2, 1.7, 15], to: [2, 1.7, 14.2], look: [0, 2.2, 0], fov: 40, handheld: 0.01 },
    draw(t) {
      ctx.save(); ctx.fillStyle = 'rgba(10,12,18,0.35)'; ctx.fillRect(0, 0, W, H); ctx.restore();
      const shut = t > wt('rules', 'one') + 0.12;
      const k = ease.out(prog(t, BEAT.rules.start, BEAT.rules.start + 0.5)), hh = 2300;
      const lx = Math.sin(t * 1.3) * 0.6;
      person(W / 2, 980 + 0.79 * hh + 260 * (1 - k), hh, SPECS[0], { expr: shut ? 'worry' : t > wt('rules', 'In') ? 'o' : 'smile', blink: shut, look: [lx, -0.2], shadow: false }, t);
    } },
  { id: 's-street', start: () => T_DARK + 0.55, set: TOWN, state: { mood: 'alarmed' }, cam: { ...TOWN_W, from: [0.6, 3.3, 22], to: [1.0, 3.2, 21] }, draw(t) { walkers(t, 'blind'); } },
  { id: 's-kid', start: at('street', 'Kids', 0, -0.1), set: TOWN, state: { mood: 'alarmed' },
    cam: { from: [0.8, 1.35, 16.6], to: [0.75, 1.32, 16.0], look: [0.7, 1.3, 11.6], fov: 38, handheld: 0.01 }, draw(t) { walkers(t, 'blind'); } },
  // cars
  { id: 'c-chase', start: bs('cars'), set: ROAD, state: carSt(),
    cam: t => { const x = Math.min(carX(t), 8); return { from: [x - 13, 3.4, 9.5], look: [x + 7, 1.0, -2], fov: 42, handheld: 0.03 }; },
    draw(t) { driver(t); } },
  { id: 'c-crane', start: at('cars', '35', 0, -0.25), set: ROAD, state: carSt(),
    cam: { from: [-4, 30, 38], to: [0, 27, 34], look: [6, 0, -4], fov: 44 },
    draw(t) {
      const a = project([CX0, 0.3, 4.2]), b = project([carX(t), 0.3, 4.2]);
      if (a && b) {
        ctx.save(); ctx.globalAlpha = vis(t, wt('cars', '35') - 0.2); ctx.strokeStyle = ACCENT; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore();
        label('35 m', (a.x + b.x) / 2, (a.y + b.y) / 2 + 50, { size: 40, color: '#1b1b1b', bg: ACCENT, a: vis(t, wt('cars', '35') - 0.2) });
      }
      const c = project([carX(t) + 1, 3.5, 0.6]);
      if (c) label('NOBODY STEERING', c.x, c.y - 40, { size: 26, a: vis(t, wt('cars', 'nobody') - 0.1) });
    } },
  // operating theatre
  { id: 'o-room', start: bs('surgery'), set: HOSP, state: t => ({ bpm: 74, clock: 20 + (t - T_DARK) * SPEED }),
    cam: { from: [-3.6, 2.2, 4.4], to: [-3.1, 2.1, 3.9], look: [0.3, 1.15, -0.3], fov: 46, handheld: 0.01 },
    draw(t) {
      const f = isBlind(t);
      actor([1.35, 0, 0.55], 1.72, DOC('#c98f63', '#7ec8e3', 2), { expr: 'worry', blink: f, arms: ['point', 'point'], flip: true }, t);
      actor([-0.35, 0, 0.85], 1.78, DOC('#e8b48a', '#f4a3c0', 5), { expr: 'worry', blink: f, arms: ['point', ARMS_OUT], sweat: 0.6 }, t);
    } },
  { id: 'b-crib', start: bs('births'), set: HOSP, state: t => ({ bpm: 74, clock: 20 + (t - T_DARK) * SPEED }),
    cam: { from: [2.2, 1.75, 1.6], to: [2.5, 1.7, 1.1], look: [4.6, 1.05, -3.0], fov: 44, handheld: 0.01 },
    draw(t) {
      const c = project([HOSP.CRIB[0], 0.86, HOSP.CRIB[2]]);
      if (c) emoji('👶', c.x, c.y - 10, 130, vis(t, BEAT.births.start + 0.2));
      actor([3.75, 0, -2.2], 1.72, NURSE, { expr: 'worry', blink: isBlind(t), arms: [ARMS_OUT, ARMS_OUT], flip: false }, t);
    } },
  // planes
  { id: 'p-globe', start: bs('planes'), set: GLOBE, state: t => { flightsAt(t); return { face: [10, 35], spin: 0.02, glow: 0.6 }; },
    cam: { from: [0, 6, 36], to: [5, 7, 34], look: [0, 3.2, 0], fov: 40, handheld: 0.01 } },
  { id: 'p-cruise', start: at('planes', 'Autopilot', 0, -0.1), set: AIR, state: t => ({ cruise: true, plane: { pos: [0, 0, 0], pitch: 0.02, gear: 0 } }),
    cam: { from: [90, 22, 80], to: [80, 19, 72], look: [0, -2, 0], fov: 36, handheld: 0.01 } },
  { id: 'p-land', start: at('planes', 'but', 0, -0.1), set: AIR, state: t => { const [x, y] = glide(t); return { plane: { pos: [x, y, 0], pitch: 0.05, gear: 1 } }; },
    cam: t => { const [x, y] = glide(t); return { from: [x - 110, y + 25, 14], look: [x + 200, y - 2, 0], fov: 40, handheld: 0.02, ease: 'linear' }; },
    draw(t) { const r = project([200, 1, 0]); if (r) label('RUNWAY', r.x, r.y - 30, { size: 24, a: vis(t, wt('planes', 'runway') - 0.3) * 0.9 }); } },
  { id: 'p-climb', start: at('planes', 'Their', 0, -0.1), set: AIR, state: t => { const [x, y, p] = goAround(t); return { plane: { pos: [x, y, 0], pitch: p, gear: prog(t, wt('planes', 'climb'), wt('planes', 'climb') + 0.1) < 1 ? 1 : 0 } }; },
    cam: t => { const [x, y] = goAround(t); return { from: [-150, 4, 95], look: [x, y, 0], fov: 38, handheld: 0.015, ease: 'linear' }; } },
  // sight returns
  { id: 'k-town', start: bs('back'), set: TOWN, state: t => ({ mood: t > T_SEE ? 'happy' : 'alarmed' }), cam: { ...TOWN_W, from: [1.0, 3.2, 21], to: [0.2, 3.3, 22.5] },
    draw(t) { walkers(t, t > T_SEE + 0.3 ? 'relief' : 'blind'); } },
  { id: 'k-car', start: at('back', 'Cars', 0, -0.1), set: ROAD, state: carSt({ mood: 'happy' }),
    cam: { from: [26, 9, 24], to: [24, 8, 21], look: [13, 1, 0], fov: 40, handheld: 0.01 },
    draw(t) { driver(t); } },
  { id: 'k-plane', start: at('back', 'planes', 0, -0.1), set: AIR,
    state: t => { const a = circA(t); return { plane: { pos: [900 + Math.cos(a) * 380, 220, Math.sin(a) * 380], yaw: -a - Math.PI / 2, roll: -0.35, gear: 0 } }; },
    cam: t => { const a = circA(t), b = a - 0.12; return { from: [900 + Math.cos(b) * 520, 270, Math.sin(b) * 520], look: [900 + Math.cos(a) * 380, 190, Math.sin(a) * 380], fov: 40, handheld: 0.01, ease: 'linear' }; } },
  { id: 'k-relief', start: at('back', 'For', 0, -0.1), set: TOWN, state: { mood: 'happy' }, cam: { from: [-2, 2.2, 19], to: [-1, 2.0, 17.6], look: [0, 1.4, 6], fov: 40, handheld: 0.01 },
    draw(t) { walkers(t, 'relief'); } },
  // the twist
  { id: 't-cane', start: bs('twist'), set: TOWN, state: { mood: 'calm' },
    cam: t => { const x = lerp(-3.2, -1.4, prog(t, BEAT.twist.start, BEAT.outro.start)); return { from: [x + 1.0, 1.5, 18.2], look: [x, 1.15, 12], fov: 36, handheld: 0.008 }; },
    draw(t) {
      walkers(t, 'relief', { kid: false, skip: [0, 4] });
      const x = lerp(-3.2, -1.4, prog(t, BEAT.twist.start, BEAT.outro.start));
      actor([x, 0.12, 12.3], 1.75, CANE, { expr: 'smile', arms: ['down', 'down'], prop: caneProp }, t);
    } },
  { id: 'outro', start: bs('outro'), set: TOWN, state: { mood: 'happy' }, cam: { ...TOWN_W, from: [0.2, 3.3, 22.5], to: [0, 3.6, 24], handheld: 0 }, draw(t) { walkers(t, 'relief'); } },
];

// ---------------------------------------------------------------- post: drain the colour while everyone is blind, black at the moment it starts
function post(t) {
  const b = blind(t);
  if (b > 0) {
    ctx.save(); ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = 0.92 * b; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H); ctx.restore();
    const vg = ctx.createRadialGradient(W / 2, H * 0.48, H * 0.22, W / 2, H * 0.48, H * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${0.62 * b})`); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  }
  const k = t < T_DARK ? clamp((t - (T_DARK - 0.15)) / 0.15) : 1 - clamp((t - (T_DARK + 0.5)) / 0.3);
  if (k > 0) { ctx.fillStyle = `rgba(0,0,0,${k})`; ctx.fillRect(0, 0, W, H); }
}

// ---------------------------------------------------------------- HUD
const TOP_CHIP = 300;
function countdown(t) {
  for (const w of ['three', 'two', 'one']) {
    const s = wt('rules', w), a = vis(t, s, s + 0.32, 0.03, 0.1); if (a <= 0) continue;
    const k = 1 + 0.25 * Math.max(0, 1 - (t - s) / 0.15);
    ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, 420); ctx.scale(k, k); ctx.font = `210px "${SERIF}"`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 24; ctx.fillStyle = '#fff'; ctx.fillText({ three: '3', two: '2', one: '1' }[w], 0, 0); ctx.restore();
  }
}
function scrim(a) {
  if (a <= 0) return;
  const gr = ctx.createLinearGradient(0, 220, 0, 920);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.3, `rgba(0,0,0,${0.24 * a})`); gr.addColorStop(0.7, `rgba(0,0,0,${0.13 * a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, 220, W, 700);
}
function hud(t) {
  titleCard(t, { text: SCRIPT.titleCard, t0: 0, t1: wt('hook', 'not') + 0.4, y: 330, size: 88, series: 'FOR N SECONDS · #3' });
  countdown(t);
  const ca = vis(t, T_DARK + 0.1, T_SEE + 1.3);
  scrim(ca);
  const v = left(t);
  counter(t, { label: 'SIGHT RETURNS IN', value: v, decimals: 2, t0: T_DARK + 0.1, t1: T_SEE + 0.8, y: 560, size: 150, color: v <= 0 ? ACCENT : '#fff', pulseAt: T_SEE });
  label(`SHOWN ${SPEED.toFixed(1)}× FASTER`, W / 2, 640, { size: 20, bg: null, color: 'rgba(255,255,255,0.8)', a: ca * (t < T_SEE ? 1 : 0) });
  readouts(t, [{ label: 'SPEED', value: '50', unit: 'km/h' }, { label: 'STILL ROLLING', value: Math.max(0, carX(t) - CX0).toFixed(0), unit: 'm' }], { t0: wt('cars', 'slams') - 0.1, t1: BEAT.surgery.start, y: 770, size: 60 });
  readouts(t, [{ label: 'OPERATIONS STARTING', value: '≈ 600', unit: 'a minute' }], { t0: wt('surgery', '600') - 0.1, t1: BEAT.births.start, y: 770, size: 64 });
  readouts(t, [{ label: 'BABIES BORN', value: '≈ 250', unit: 'a minute' }], { t0: wt('births', '250') - 0.1, t1: BEAT.planes.start, y: 770, size: 64 });
  readouts(t, [{ label: 'PLANES IN THE AIR', value: '10,000+' }], { t0: wt('planes', '10,000') - 0.1, t1: wt('planes', 'Autopilot') - 0.1, y: 770, size: 64 });
  chip(t, { text: 'AUTOPILOT: ON', t0: wt('planes', 'Autopilot'), t1: wt('planes', 'but') - 0.1, y: 770, fill: '#3ecf8e', ink: '#0d2a1d' });
  chip(t, { text: 'DOZENS LANDING RIGHT NOW', t0: wt('planes', 'dozens') - 0.1, t1: wt('planes', 'Their') - 0.1, y: 770, fill: '#ff5a4f', ink: '#fff' });
  chip(t, { text: 'GO AROUND: FULL POWER · CLIMB', t0: wt('planes', 'Their') - 0.05, t1: BEAT.back.start, y: 770, fill: ACCENT });
  chip(t, { text: 'SIGHT IS BACK', t0: T_SEE + 1.0, t1: wt('back', 'For') - 0.1, y: TOP_CHIP, fill: '#3ecf8e', ink: '#0d2a1d' });
  readouts(t, [{ label: 'BLIND EVERY DAY', value: '43 million', unit: 'people' }], { t0: wt('twist', '43') - 0.1, t1: BEAT.outro.start, y: 560, size: 80 });
  flash(t, T_SEE, 0.45, '255,255,255', 0.8);
  endCard(t, { t0: BEAT.outro.start, ...SCRIPT.endCard, follow: true });
}

// ---------------------------------------------------------------- sound
function cues() {
  const c = [];
  const m = (t, level, o = {}) => c.push({ t, type: 'music', level, ...o });
  m(0, 2, { mood: 'tense', bpm: 88 }); m(BEAT.rules.start, 1); m(T_DARK - 0.05, 0); m(T_DARK + 0.8, 1); m(BEAT.cars.start, 2); m(BEAT.surgery.start, 1);
  m(BEAT.planes.start, 2); m(wt('planes', 'but'), 3); m(T_SEE - 0.05, 0); m(T_SEE + 0.4, 2); m(BEAT.twist.start - 0.1, 0); m(BEAT.outro.start, 1);
  c.push({ t: wt('hook', 'It') - 0.05, type: 'whoosh', gain: 0.4 }, { t: BEAT.rules.start, type: 'whoosh', gain: 0.35 });
  for (const w of ['three', 'two', 'one']) c.push({ t: wt('rules', w), type: 'tick', gain: 0.9 });
  c.push({ t: T_DARK, type: 'down', gain: 0.7 }, { t: T_DARK, type: 'impact', gain: 0.45 });
  c.push({ t: T_DARK + 0.1, type: 'count', dur: T_SEE - T_DARK - 0.1, gain: 0.16 });
  c.push({ t: T_DARK + 0.1, type: 'rumble', dur: T_SEE - T_DARK, gain: 0.22, fadeIn: 1.5 });
  c.push({ t: BEAT.cars.start, type: 'whoosh', gain: 0.45 }, { t: T_BR, type: 'tear', gain: 0.6 }, { t: wt('cars', '35'), type: 'pop', gain: 0.5 });
  for (let k = 0; k < 6; k++) c.push({ t: BEAT.surgery.start + 0.3 + k * 0.81, type: 'ping', gain: 0.35 });
  c.push({ t: wt('surgery', '600'), type: 'pop', gain: 0.45 }, { t: BEAT.births.start, type: 'whoosh', gain: 0.35 }, { t: wt('births', '250'), type: 'pop', gain: 0.45 });
  c.push({ t: BEAT.planes.start, type: 'whoosh', gain: 0.5 }, { t: wt('planes', 'Autopilot'), type: 'whoosh', gain: 0.4 });
  c.push({ t: wt('planes', 'but'), type: 'rumble', dur: BEAT.back.start - wt('planes', 'but'), gain: 0.45, fadeIn: 0.6 });
  c.push({ t: wt('planes', 'Their'), type: 'riser', dur: BEAT.back.start - wt('planes', 'Their'), gain: 0.8 });
  c.push({ t: T_SEE, type: 'bell', gain: 0.6 }, { t: T_SEE, type: 'whoosh', gain: 0.5 });
  c.push({ t: wt('back', 'Cars'), type: 'whoosh', gain: 0.35 }, { t: wt('back', 'planes'), type: 'whoosh', gain: 0.35 });
  c.push({ t: wt('twist', '43'), type: 'pop', gain: 0.4 }, { t: BEAT.outro.start, type: 'whoosh', gain: 0.4 });
  return c;
}

run({ shots, cues, hud, post, captionStyle: 'line', chunkMax: 7, lineMax: 30, captionY: 1335, captionsOff: t => t >= BEAT.outro.start });
