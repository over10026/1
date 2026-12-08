// "What if the asteroid behind the Geminids hit Earth?" Approach on a DISTANCE TO IMPACT counter, then time jumps after impact.
import * as THREE from 'three';
import { run, wt, BEAT, SCRIPT, camera, project, place, ctx, W, H, clamp, lerp, prog, ease, rnd, TAU, FONT } from '/engine3d/core3d.js';
import { person, emoji } from '/engine3d/toon.js';
import { hudReady, ACCENT, vis, titleCard, counter, readouts, chip, endCard, flash } from '/engine3d/hud.js';
import { townSquareSet } from '/engine3d/sets.js';
import { impactSet, craterSet } from '/engine3d/space.js';

await hudReady;
const at = (b, w, n = 0, off = 0) => () => wt(b, w, n) + off;
const bs = (b, off = 0) => () => BEAT[b].start + off;
const fmt = n => Math.round(n).toLocaleString('en-US');
const _c1 = new THREE.Color(), _c2 = new THREE.Color();
const mixHex = (a, b, k) => '#' + _c1.set(a).lerp(_c2.set(b), clamp(k)).getHexString();
const mixSky = (a, b, k) => [mixHex(a[0], b[0], k), mixHex(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k)];

// ---------------------------------------------------------------- timeline
const T_FROM = wt('rules', 'From'), T_ENTRY = BEAT.entry.start, T_IMP = wt('impact', 'Impact');
const T_NEAR = wt('rules', 'it') - 0.05;
function distance(t) { // km to impact: Moon distance to the top of the atmosphere (log scale), then 100 km in real time
  if (t < T_FROM) return 384400;
  if (t < T_ENTRY) return Math.exp(lerp(Math.log(384400), Math.log(100), ease.in(prog(t, T_FROM, T_ENTRY))));
  return 100 * (1 - prog(t, T_ENTRY, T_IMP));
}

// ---------------------------------------------------------------- sets
const IMP = { lon: 20, lat: 15 };
const SET = impactSet({ impact: IMP });
const CR = craterSet();
const TOWN = townSquareSet();
const NIGHT = ['#060a20', '#1b2754', 0.35, 0.5];
const BRIGHT = ['#ffb36b', '#fff1d2', 3.2, 1.4];
const EMBER_SKY = ['#3a0e08', '#d9572a', 0.5, 0.55];
const GREY = ['#5c5752', '#8f877d', 0.6, 0.6];
const sunNight = () => { TOWN.S.sun.color.set('#a9bfff'); TOWN.S.sun.position.set(-20, 40, 12); };
const townSt = (sky, o = {}) => t => {
  const s = typeof sky === 'function' ? sky(t) : sky;
  if (!o.keepSun) sunNight();
  if (o.grey) { TOWN.S.sun.color.set('#d8c9b5'); TOWN.S.sun.position.set(28, 50, 30); }
  return { sky: s, mood: o.mood || 'calm', mascotTurn: o.turn ?? 0.5 };
};
const SPACE = (o = {}) => t => ({ face: [IMP.lon, IMP.lat], spin: 0, glow: 0.6, rock: null, moon: null, ...(typeof o === 'function' ? o(t) : o) });
const boom = t => t - T_IMP;

// ---------------------------------------------------------------- 2D helpers
function label(txt, x, y, { size = 28, color = '#fff', a = 1, bg = 'rgba(15,17,24,0.82)' } = {}) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = clamp(a); ctx.font = `800 ${size}px ${FONT}`; ctx.letterSpacing = '3px'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = ctx.measureText(txt).width + size; const x0 = clamp(x - w / 2, 30, W - 150 - w);
  if (bg) { ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x0, y - size * 0.85, w, size * 1.7, size * 0.4); ctx.fill(); }
  else { ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 12; }
  ctx.fillStyle = color; ctx.fillText(txt, x0 + w / 2, y + 1); ctx.restore();
}
function dimLine(a, b, txt, k, { off = 0, color = ACCENT } = {}) { // measuring line with end ticks and a label
  if (!a || !b || k <= 0) return;
  const e = ease.out(clamp(k)), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  const ax = lerp(mx, a.x, e), ay = lerp(my, a.y, e) + off, bx = lerp(mx, b.x, e), by = lerp(my, b.y, e) + off;
  ctx.save(); ctx.globalAlpha = clamp(k * 2); ctx.strokeStyle = color; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 8;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  const nx = -(by - ay), ny = bx - ax, L = Math.hypot(nx, ny) || 1;
  for (const [x, y] of [[ax, ay], [bx, by]]) { ctx.beginPath(); ctx.moveTo(x - nx / L * 22, y - ny / L * 22); ctx.lineTo(x + nx / L * 22, y + ny / L * 22); ctx.stroke(); }
  ctx.restore();
  label(txt, mx, my + off - 52, { size: 40, color: '#1b1b1b', bg: ACCENT, a: clamp(k * 2 - 0.4) });
}
// meteors radiating from one point in the sky (2D); clipped above the rooftops
function meteors(t, { rate = 2, seed = 1, radiant = [700, 140], color = '255,255,255', len = [160, 420], width = 4, a = 1, skyY = 850, t0 = 0 } = {}) {
  if (a <= 0) return;
  const n = Math.ceil((t - t0 + 1) * rate) + 2;
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, skyY); ctx.clip(); ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const ts = t0 + (i + rnd(i, seed) * 0.8) / rate - 0.6, life = 0.45 + 0.4 * rnd(i, seed + 1), u = (t - ts) / life;
    if (u < 0 || u > 1) continue;
    const ang = lerp(0.15, 0.92, rnd(i, seed + 2)) * Math.PI, r0 = 60 + 420 * rnd(i, seed + 3), L = lerp(len[0], len[1], rnd(i, seed + 4));
    const dx = Math.cos(ang), dy = Math.sin(ang), hr = r0 + L * ease.out(u), tl = L * 0.55 * Math.min(1, u * 2.5);
    const hx = radiant[0] + dx * hr, hy = radiant[1] + dy * hr, tx = hx - dx * tl, ty = hy - dy * tl;
    const op = a * Math.sin(Math.PI * u) * (0.55 + 0.45 * rnd(i, seed + 5));
    const g = ctx.createLinearGradient(tx, ty, hx, hy); g.addColorStop(0, `rgba(${color},0)`); g.addColorStop(1, `rgba(${color},${op})`);
    ctx.strokeStyle = g; ctx.lineWidth = width * (0.6 + 0.8 * rnd(i, seed + 6)); ctx.shadowColor = `rgba(${color},${op})`; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
  }
  ctx.restore();
}
// the big fireball crossing the sky to the horizon (2D); k 0..1
function fireball(k) {
  if (k <= 0 || k >= 1) return;
  const e = ease.in(k), x0 = 140, y0 = 60, x1 = 840, y1 = 930;
  const hx = lerp(x0, x1, e), hy = lerp(y0, y1, e), r = lerp(14, 95, e), dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const sky = ctx.createRadialGradient(hx, hy, 0, hx, hy, 900); sky.addColorStop(0, `rgba(255,190,110,${0.5 * e})`); sky.addColorStop(1, 'rgba(255,120,60,0)');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  ctx.restore(); ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, 860); ctx.clip();
  const tl = lerp(180, 760, e), tx = hx - dx / L * tl, ty = hy - dy / L * tl;
  const g = ctx.createLinearGradient(tx, ty, hx, hy); g.addColorStop(0, 'rgba(255,120,40,0)'); g.addColorStop(0.7, 'rgba(255,170,80,0.85)'); g.addColorStop(1, 'rgba(255,250,230,1)');
  ctx.strokeStyle = g; ctx.lineCap = 'round'; ctx.lineWidth = r * 1.3; ctx.shadowColor = 'rgba(255,160,80,0.9)'; ctx.shadowBlur = 40;
  ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
  const hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, r * 2.4); hg.addColorStop(0, 'rgba(255,255,245,1)'); hg.addColorStop(0.35, 'rgba(255,230,170,0.95)'); hg.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(hx, hy, r * 2.4, 0, TAU); ctx.fill();
  ctx.restore();
}
function streaks(t, a) { // speed lines rushing past
  if (a <= 0) return;
  ctx.save(); ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const ph = (t * 2.2 + rnd(i, 7)) % 1, y = lerp(250, 1250, rnd(i, 8)), x = lerp(W + 300, -400, ph), L = 120 + 260 * rnd(i, 9);
    ctx.strokeStyle = `rgba(255,255,255,${a * 0.5 * Math.sin(Math.PI * ph)})`; ctx.lineWidth = 2 + 3 * rnd(i, 10);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + L, y - L * 0.18); ctx.stroke();
  }
  ctx.restore();
}
// town onlookers (2D, always in front)
const SPECS = [
  { skin: '#e8b48a', hair: '#7a4a25', top: { type: 'shirt', color: '#3b7fc4' }, phase: 3 },
  { skin: '#8d5a3b', hair: '#1b1410', hairStyle: 'short', top: { type: 'shirt', color: '#ff8a3d' }, phase: 4 },
  { skin: '#f3c9a0', hair: '#d4a24c', top: { type: 'shirt', color: '#8e6bd6' }, phase: 5 },
];
const WATCH = [{ p: [-1.4, 0.12, 5.6], h: 1.75, s: 0, flip: false }, { p: [0.1, 0.12, 6.4], h: 1.2, s: 2, flip: false }, { p: [4.9, 0.12, 5.4], h: 1.75, s: 1, flip: true }];
const TCAM = (o = {}) => ({ from: [2, 1.6, 22], to: [2.2, 1.65, 21], look: [0.4, 5.3, -30], fov: 56, handheld: 0.012, ...o });
function onlookers(t, mood) {
  for (const w of WATCH) {
    const q = place(w.p, w.h); if (!q) continue;
    const sd = w.flip ? -1 : 1;
    const pose = mood === 'alarm' ? { expr: 'shock', arms: 'up', look: [sd * 0.4, -1], sweat: 0.8 }
      : mood === 'happy' ? { expr: 'happy', arms: [w.s === 2 ? 'wave' : 'down', 'point'], look: [sd * 0.5, -1] }
      : mood === 'sad' ? { expr: 'worry', arms: 'down', look: [0, 0.4], lids: 0.3 }
      : mood === 'glow' ? { expr: 'o', arms: 'down', look: [sd * 0.6, -1] }
      : { expr: 'smile', arms: ['down', 'point'], look: [sd * 0.5, -1] };
    person(q.x, q.y, q.h, SPECS[w.s], { ...pose, flip: w.flip }, t);
  }
}
function rockSpan(pos, scale) { // screen points across the rock (for the size line)
  const r = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(scale * 1.02);
  return [project([pos[0] - r.x, pos[1] - r.y, pos[2] - r.z]), project([pos[0] + r.x, pos[1] + r.y, pos[2] + r.z])];
}
// 2093 pass: Earth, the Moon's orbit and Phaethon's track, 2D over a far view of the globe
function orbitDiagram(t, a) {
  if (a <= 0) return;
  const e = project([0, 0, 0]); if (!e) return;
  const rM = 64, rP = rM * 7.7, k = prog(t, wt('twist', 'Its') - 0.2, BEAT.dust.start);
  ctx.save(); ctx.globalAlpha = a;
  ctx.setLineDash([10, 10]); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(e.x, e.y, rM, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  const ma = t * 0.6; ctx.fillStyle = '#c9c5bd'; ctx.beginPath(); ctx.arc(e.x + Math.cos(ma) * rM, e.y + Math.sin(ma) * rM, 9, 0, TAU); ctx.fill();
  // Phaethon's track: a gentle arc whose closest point is rP to the right of Earth
  const pt = u => [e.x + rP + 120 * u * u, e.y + u * 520];
  ctx.strokeStyle = 'rgba(255,211,77,0.85)'; ctx.lineWidth = 5; ctx.beginPath();
  for (let i = 0; i <= 60; i++) { const [x, y] = pt(lerp(-1, 1, i / 60)); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ctx.stroke();
  const [px, py] = pt(lerp(-1, 1, ease.inOut(k)));
  ctx.fillStyle = '#6a6d76'; ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(px, py, 16, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.restore();
  const a2 = a * vis(t, wt('twist', 'almost') - 0.1);
  if (a2 > 0) { // distance arrow
    ctx.save(); ctx.globalAlpha = a2; ctx.strokeStyle = ACCENT; ctx.lineWidth = 5; ctx.setLineDash([14, 10]);
    ctx.beginPath(); ctx.moveTo(e.x + 30, e.y); ctx.lineTo(e.x + rP - 22, e.y); ctx.stroke(); ctx.restore();
    label('2.96 MILLION km', e.x + rP / 2 + 10, e.y - 44, { size: 30, color: '#1b1b1b', bg: ACCENT, a: a2 });
  }
  label('7.7 × THE MOON', e.x + rP / 2 + 10, e.y + 46, { size: 30, a: a * vis(t, wt('twist', 'eight') - 0.1) });
  label("MOON'S ORBIT", e.x, e.y + rM + 40, { size: 22, a: a * 0.95 });
  label('PHAETHON · 14 DEC 2093', e.x + rP - 30, e.y - 330, { size: 26, color: ACCENT, a: a * vis(t, wt('twist', '2093') - 0.2) });
}

// ---------------------------------------------------------------- shots
const ROCK_C = [14, 6, 26], MOON = [-2.4, -3.2, 129];
const NEAR_A = new THREE.Vector3(5, 4, 72), NEAR_B = new THREE.Vector3(0, 0.4, 10.8);
const nearPos = t => NEAR_A.clone().lerp(NEAR_B, ease.in(prog(t, T_NEAR, T_ENTRY + 0.2)));
const shots = [
  // hook: Geminids over the town at night
  { id: 'h-sky', start: 0, set: TOWN, state: townSt(NIGHT, { turn: 0.4 }),
    cam: TCAM(),
    draw(t) { meteors(t, { rate: 5, seed: 2 }); onlookers(t, 'calm'); } },
  { id: 'h-stream', start: at('hook', 'dust', 0, -0.05), set: SET,
    state: SPACE(t => ({ face: [60, 10], spin: 0.04, dust: 1, rock: { pos: [-20, 7, 26], scale: 1.6 } })),
    cam: { from: [-34, 13, 52], to: [-29, 11, 46], look: [-6, 1, 0], fov: 42, handheld: 0.01 },
    draw(t) { const p = project([-20, 7, 26]); if (p) label('PHAETHON', p.x, p.y - 110, { size: 28, color: ACCENT, a: vis(t, wt('hook', 'Phaethon') - 0.3) }); } },
  { id: 'h-rock', start: at('hook', 'But', 0, -0.05), set: SET,
    state: SPACE({ face: [60, 10], spin: 0.04, dust: 0.5, rock: { pos: ROCK_C, scale: 2.6 } }),
    cam: { from: [21.5, 8.4, 39], to: [18.8, 7.4, 33.5], look: ROCK_C, fov: 40, handheld: 0.012 } },
  // rules: size, speed, from the Moon
  { id: 'r-size', start: bs('rules'), set: SET,
    state: SPACE({ face: [60, 10], spin: 0.04, rock: { pos: ROCK_C, scale: 2.6 } }),
    cam: { from: [3, 7, 44], to: [3.6, 7, 43], look: [13.4, 5.6, 26], fov: 38, handheld: 0.01 },
    draw(t) { const [a, b] = rockSpan(ROCK_C, 2.6); dimLine(a, b, '≈ 5–6 km', prog(t, wt('rules', '5') - 0.25, wt('rules', '5') + 0.3), { off: 280 }); } },
  { id: 'r-speed', start: at('rules', '35', 0, -0.15), set: SET,
    state: SPACE(t => ({ face: [60, 10], spin: 0.04, rock: { pos: [ROCK_C[0] - 2 * Math.sin(t * 9) * 0.02, ROCK_C[1], ROCK_C[2]], scale: 2.6 } })),
    cam: (t, lt) => ({ from: [20 + 1.2 * lt, 8.5, 34 - 3 * lt], look: [ROCK_C[0], ROCK_C[1], ROCK_C[2] - 2], fov: 44, handheld: 0.05 }),
    draw(t, lt) { streaks(t, clamp(lt * 3)); } },
  { id: 'r-moon', start: at('rules', 'From', 0, -0.1), set: SET,
    state: SPACE(t => { const k = prog(t, T_FROM, T_NEAR + 0.2); return { face: [IMP.lon, IMP.lat], moon: MOON, rock: { pos: [lerp(1.8, 0.6, k), lerp(-1.2, 0.2, k), lerp(124, 60, k)], scale: 0.9 } }; }),
    cam: { from: [1.5, 1, 146], to: [1.2, 0.9, 143], look: [0, -0.5, 100], fov: 44, handheld: 0.01 },
    draw(t) {
      const m = project(MOON), e = project([0, 0, 0]);
      if (m) label('MOON', m.x + 120, m.y - 250, { size: 26, a: vis(t, T_FROM + 0.1, T_NEAR) });
      if (e) label('EARTH', e.x, e.y + 210, { size: 26, a: vis(t, T_FROM + 0.4, T_NEAR) });
      label('DISTANCES NOT TO SCALE', W / 2, 1440, { size: 20, bg: null, color: 'rgba(255,255,255,0.8)', a: 0.9 });
    } },
  { id: 'r-near', start: () => T_NEAR, set: SET,
    state: SPACE(t => { const p = nearPos(t); return { face: [IMP.lon, IMP.lat], rock: { pos: [p.x, p.y, p.z], scale: 0.9, heat: prog(t, T_ENTRY - 0.6, T_ENTRY + 0.1), dir: [-0.07, -0.06, -1] } }; }),
    cam: t => { const p = nearPos(t), k = prog(t, T_NEAR, T_ENTRY); return { from: [p.x + lerp(1.2, 0.8, k), p.y + lerp(1.6, 1.0, k), p.z + lerp(12, 8, k)], look: [0, 0, lerp(0, 6, k)], fov: 42, handheld: 0.02, ease: 'linear' }; } },
  // entry: the fireball crosses the night sky above the town and drops behind the hills
  { id: 'e-town', start: bs('entry', -0.12), set: TOWN, punch: 0,
    state: t => { const k = ease.in(prog(t, T_ENTRY, T_IMP)), h = prog(t, T_IMP, T_IMP + 0.12);
      const s = townSt(mixSky(mixSky(NIGHT, BRIGHT, k * 0.85), ['#fff6e8', '#ffffff', 4, 2], h))(t);
      TOWN.S.sun.color.set(mixHex('#a9bfff', '#ffd9a8', k)); TOWN.S.sun.position.set(lerp(-40, 70, k), lerp(70, 14, k), lerp(-20, -60, k));
      return { ...s, mood: k > 0.4 ? 'alarmed' : 'calm', mascotTurn: 0.4 }; },
    cam: TCAM({ to: [2, 1.55, 22.6], handheld: 0.02 }),
    draw(t) { meteors(t, { rate: 3.2, seed: 2, a: 1 - prog(t, T_ENTRY, T_ENTRY + 1.5) }); fireball(prog(t, T_ENTRY, T_IMP)); onlookers(t, prog(t, T_ENTRY, T_IMP) > 0.45 ? 'alarm' : 'glow'); } },
  // impact, seen from space
  { id: 'i-globe', start: () => T_IMP + 0.22, set: SET,
    state: SPACE(t => ({ face: [IMP.lon, IMP.lat - 55], boom: boom(t) })),
    cam: { from: [0, 4, 52], to: [0, 4.5, 58], look: [0, 6.5, 0], fov: 40, handheld: 0.02 } },
  { id: 'i-dino', start: at('impact', "That's", 0, -0.1), set: SET,
    state: SPACE(t => ({ face: [IMP.lon - 25, IMP.lat - 40], boom: boom(t) })),
    cam: { from: [6, 6, 58], to: [10, 7.5, 66], look: [0, 5.5, 0], fov: 38, handheld: 0.015 },
    draw(t) { const a = vis(t, wt('impact', 'dinosaurs') - 0.4); if (a > 0) emoji('🦖', W / 2 + 250, 1180 - 30 * Math.abs(Math.sin(t * 6)) * a, 170, a); } },
  // crater
  { id: 'c-crater', start: bs('crater'), set: CR, punch: 1.5,
    state: t => ({ sky: ['#b8805c', '#efc39a', 2.4, 1.0], melt: 1, plume: 1 - 0.4 * prog(t, BEAT.crater.start, BEAT.ejecta.start), smoke: 0.5, quake: 1, quakeT: wt('crater', 'ground') - 0.1 }),
    cam: { from: [-12, 92, 175], to: [-8, 80, 152], look: [0, -6, 6], fov: 40, handheld: 0.02 },
    draw(t) {
      const a = project([-CR.RC, 5, 0]), b = project([CR.RC, 5, 0]);
      dimLine(a, b, '70 km', prog(t, wt('crater', '70') - 0.25, wt('crater', '70') + 0.3), { off: -10 });
      const m = vis(t, wt('crater', 'biggest') - 0.3);
      label('MAGNITUDE ≈ 9.5', W / 2, 1080, { size: 40, color: '#1b1b1b', bg: ACCENT, a: m });
      label('= THE BIGGEST QUAKE EVER RECORDED (CHILE, 1960)', W / 2, 1165, { size: 22, a: m });
    } },
  // ejecta rains back down around the world
  { id: 'j-globe', start: bs('ejecta'), set: SET,
    state: SPACE(t => ({ face: [IMP.lon - 15, IMP.lat - 20], boom: boom(t), ejecta: 1.05 * prog(t, BEAT.ejecta.start - 0.1, wt('ejecta', 'as') + 0.2), embers: 0.9 })),
    cam: { from: [-6, 9, 44], to: [8, 10, 43], look: [0, 1, 0], fov: 40, handheld: 0.015 } },
  { id: 'j-town', start: at('ejecta', 'as', 0, -0.1), set: TOWN,
    state: townSt(EMBER_SKY, { turn: 0.4, mood: 'alarmed' }),
    cam: TCAM({ from: [1.6, 1.6, 21], to: [2.2, 1.7, 19.8], handheld: 0.03 }),
    draw(t) { meteors(t, { rate: 26, seed: 5, color: '255,190,120', len: [200, 520], width: 4.5, radiant: [560, -200], t0: wt('ejecta', 'as') - 0.6 }); onlookers(t, 'alarm'); } },
  { id: 'j-fire', start: at('ejecta', 'Near', 0, -0.1), set: CR,
    state: t => ({ sky: ['#8a4a30', '#e0905e', 1.8, 0.8], melt: 0.8, plume: 0.4, smoke: 1, fire: 1, fireT: wt('ejecta', 'Near') - 0.4, spread: 2.2, burnt: prog(t, wt('ejecta', 'Near'), BEAT.winter.start + 0.5) * 0.7 }),
    cam: { from: [150, 26, 120], to: [140, 22, 108], look: [40, 0, 20], fov: 40, handheld: 0.02 } },
  // impact winter
  { id: 'w-globe', start: bs('winter'), set: SET,
    state: SPACE(t => ({ face: [IMP.lon - 40, IMP.lat - 15], spin: 0.05, boom: boom(t), embers: 0.5 * (1 - prog(t, BEAT.winter.start, BEAT.winter.start + 2)), haze: ease.inOut(prog(t, BEAT.winter.start + 0.2, wt('winter', 'months') + 0.3)), glow: 0.35 })),
    cam: { from: [0, 4, 54], to: [0, 3.5, 48], look: [0, 4.5, 0], fov: 40, handheld: 0.01 } },
  { id: 'w-town', start: at('winter', 'crops', 0, -0.15), set: TOWN, state: townSt(GREY, { grey: true, mood: 'calm', turn: 0 }),
    cam: TCAM({ from: [2.6, 1.7, 20], to: [2.3, 1.7, 19.2], fov: 50, handheld: 0.01 }),
    draw(t) { onlookers(t, 'sad'); } },
  // twist: it won't hit
  { id: 't-pass', start: bs('twist'), set: SET,
    state: SPACE(t => { const k = prog(t, BEAT.twist.start, wt('twist', 'Its')); return { face: [60, 10], spin: 0.04, glow: 0.6, rock: { pos: [lerp(-30, 30, k), 14, lerp(10, 0, k)], scale: 1.8 } }; }),
    cam: { from: [0, 5, 62], to: [0, 5, 58], look: [0, 5, 0], fov: 42, handheld: 0.01 } },
  { id: 't-orbit', start: at('twist', 'Its', 0, -0.1), set: SET, punch: 0,
    state: SPACE({ face: [60, 10], spin: 0.04, swell: -0.92, glow: 2.9 }),
    cam: { from: [13, -5, 120], to: [13, -5, 118], look: [13, -5, 0], fov: 34, handheld: 0.005 },
    draw(t) { orbitDiagram(t, vis(t, wt('twist', 'Its'), Infinity, 0.3)); } },
  // the real show
  { id: 'd-town', start: bs('dust'), set: TOWN, state: townSt(NIGHT, { mood: 'happy', turn: 0.4 }),
    cam: TCAM({ from: [1.6, 1.6, 21.2], to: [2.2, 1.6, 22.2] }),
    draw(t) { meteors(t, { rate: 5, seed: 9, t0: BEAT.dust.start - 1 }); onlookers(t, 'happy'); } },
  { id: 'outro', start: bs('outro'), set: TOWN, state: townSt(NIGHT, { mood: 'happy', turn: 0.4 }),
    cam: TCAM({ from: [2.2, 1.6, 22.2], to: [2.4, 1.6, 23.4], handheld: 0 }),
    draw(t) { meteors(t, { rate: 5, seed: 9, t0: BEAT.dust.start - 1 }); onlookers(t, 'happy'); } },
];

// ---------------------------------------------------------------- HUD
const TOP_CHIP = 300;
function scrim(a, y0 = 220, h = 700) {
  if (a <= 0) return;
  const gr = ctx.createLinearGradient(0, y0, 0, y0 + h);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.3, `rgba(0,0,0,${0.25 * a})`); gr.addColorStop(0.7, `rgba(0,0,0,${0.14 * a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, y0, W, h);
}
function hud(t) {
  const T_TITLE = wt('hook', 'Earth') + 0.7;
  titleCard(t, { text: SCRIPT.titleCard, t0: 0, t1: T_TITLE, y: 330, size: 84 });
  // speed
  const sp = vis(t, wt('rules', '35') - 0.1, T_FROM - 0.1);
  scrim(Math.max(sp, vis(t, T_FROM - 0.1, T_IMP + 1.2), vis(t, wt('impact', '20') - 0.2, BEAT.crater.start)));
  readouts(t, [{ label: 'SPEED', value: '35', unit: 'km/s' }, { label: 'THAT IS', value: '126,000', unit: 'km/h' }], { t0: wt('rules', '35') - 0.1, t1: T_FROM - 0.1, y: 600, size: 66 });
  // the counter
  const d = distance(t);
  counter(t, { label: 'DISTANCE TO IMPACT', value: fmt(d), unit: 'km', t0: T_FROM - 0.1, t1: T_IMP + 1.2, y: 560, size: 140, color: d < 0.5 ? ACCENT : '#fff', pulseAt: T_IMP });
  // energy
  readouts(t, [{ label: 'ENERGY', value: '20 million', unit: 'Mt' }, { label: 'HIROSHIMA BOMBS', value: '1.3 billion' }],
    { t0: wt('impact', '20') - 0.1, t1: BEAT.crater.start, y: 770, size: 58, gap: 470 });
  chip(t, { text: "MOON TO EARTH: 3 HOURS", t0: T_FROM + 0.3, t1: T_ENTRY, y: TOP_CHIP });
  chip(t, { text: 'ATMOSPHERE · REAL TIME', t0: T_ENTRY + 0.1, t1: T_IMP, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: 'IMPACT', t0: T_IMP + 0.22, t1: wt('impact', "That's") - 0.1, y: TOP_CHIP, fill: '#ff5a4f', ink: '#fff' });
  chip(t, { text: 'SAME LEAGUE AS THE DINOSAUR KILLER', t0: wt('impact', "That's"), t1: BEAT.crater.start, y: TOP_CHIP, fill: '#ff5a4f', ink: '#fff' });
  chip(t, { text: '+1 MINUTE', t0: BEAT.crater.start, t1: BEAT.ejecta.start, y: TOP_CHIP });
  chip(t, { text: '+1 HOUR', t0: BEAT.ejecta.start, t1: BEAT.winter.start, y: TOP_CHIP });
  chip(t, { text: '+1 MONTH', t0: BEAT.winter.start, t1: BEAT.twist.start, y: TOP_CHIP });
  chip(t, { text: 'CROPS FAIL WORLDWIDE', t0: wt('winter', 'crops') - 0.1, t1: BEAT.twist.start, y: 420, fill: '#ff5a4f', ink: '#fff' });
  chip(t, { text: 'RELAX: IT WON’T HIT US', t0: BEAT.twist.start + 0.1, t1: wt('twist', 'Its') - 0.1, y: TOP_CHIP, fill: '#3ecf8e', ink: '#0d2a1d' });
  chip(t, { text: 'NEXT CLOSE PASS · 14 DEC 2093', t0: wt('twist', '2093') - 0.1, t1: BEAT.dust.start, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: 'GEMINIDS PEAK · NIGHT OF 13 DEC', t0: BEAT.dust.start + 0.2, t1: wt('outro', 'Send') - 0.25, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: 'UP TO ~120 METEORS AN HOUR', t0: wt('dust', "That's") - 0.1, t1: BEAT.outro.start, y: 420 });
  flash(t, T_IMP, 0.5, '255,250,235', 1);
  flash(t, BEAT.twist.start, 0.3, '255,255,255', 0.5);
  endCard(t, { t0: wt('outro', 'Send') - 0.25, ...SCRIPT.endCard });
}

// ---------------------------------------------------------------- sound
function cues() {
  const c = [];
  const m = (t, level, o = {}) => c.push({ t, type: 'music', level, ...o });
  m(0, 1, { mood: 'tense', bpm: 90 }); m(wt('hook', 'But'), 2); m(T_FROM, 2); m(T_ENTRY, 3); m(T_IMP - 0.05, 0); m(wt('impact', "That's"), 2);
  m(BEAT.crater.start, 3); m(BEAT.winter.start, 1); m(BEAT.twist.start - 0.1, 0); m(wt('twist', 'Its'), 1); m(BEAT.dust.start, 2); m(BEAT.outro.start, 2);
  for (let i = 0; i < 4; i++) c.push({ t: 0.5 + i * 1.1, type: 'ping', gain: 0.18, pan: rnd(i, 3) - 0.5 });
  c.push({ t: wt('hook', 'dust') - 0.05, type: 'whoosh', gain: 0.4 }, { t: wt('hook', 'But') - 0.05, type: 'whoosh', gain: 0.45 });
  c.push({ t: wt('rules', '5') + 0.1, type: 'pop', gain: 0.5 });
  c.push({ t: wt('rules', '35') - 0.15, type: 'whoosh', gain: 0.7 }, { t: wt('rules', '35') + 0.3, type: 'whoosh', gain: 0.5 });
  c.push({ t: T_FROM - 0.1, type: 'count', dur: T_ENTRY - T_FROM, gain: 0.25 });
  c.push({ t: T_NEAR, type: 'whoosh', gain: 0.5 });
  c.push({ t: T_ENTRY, type: 'riser', dur: T_IMP - T_ENTRY, gain: 0.9 }, { t: T_ENTRY, type: 'rumble', dur: T_IMP - T_ENTRY + 0.2, gain: 0.5, fadeIn: 2.5 });
  c.push({ t: T_IMP, type: 'impact', shake: 1, gain: 1 }, { t: T_IMP, type: 'rumble', dur: BEAT.winter.start - T_IMP, gain: 0.55, fadeIn: 0.05 });
  c.push({ t: wt('impact', '20'), type: 'pop', gain: 0.5 }, { t: wt('impact', 'billion'), type: 'pop', gain: 0.5 }, { t: wt('impact', 'dinosaurs'), type: 'pop', gain: 0.5 });
  c.push({ t: BEAT.crater.start, type: 'whoosh', gain: 0.5 }, { t: wt('crater', '70'), type: 'zip', gain: 0.5 });
  c.push({ t: wt('crater', 'ground') - 0.1, type: 'impact', shake: 0.7, gain: 0.7 }, { t: wt('crater', 'ground'), type: 'crack', gain: 0.5 }, { t: wt('crater', 'biggest'), type: 'pop', gain: 0.5 });
  c.push({ t: BEAT.ejecta.start, type: 'whoosh', gain: 0.5 });
  for (let i = 0; i < 9; i++) c.push({ t: wt('ejecta', 'as') + i * 0.18, type: 'whoosh', gain: 0.22, pan: rnd(i, 5) * 1.4 - 0.7 });
  c.push({ t: wt('ejecta', 'Near') - 0.1, type: 'fire', dur: BEAT.winter.start - wt('ejecta', 'Near') + 0.4, gain: 0.6, fadeIn: 0.4 });
  c.push({ t: BEAT.winter.start, type: 'down', gain: 0.5 }, { t: wt('winter', 'crops') - 0.1, type: 'pop', gain: 0.4 });
  c.push({ t: BEAT.twist.start, type: 'bell', gain: 0.6 }, { t: BEAT.twist.start + 0.1, type: 'whoosh', gain: 0.4 });
  c.push({ t: wt('twist', '2093'), type: 'pop', gain: 0.5 }, { t: wt('twist', 'almost'), type: 'zip', gain: 0.4 }, { t: wt('twist', 'eight'), type: 'pop', gain: 0.45 });
  for (let i = 0; i < 5; i++) c.push({ t: BEAT.dust.start + 0.4 + i * 0.9, type: 'ping', gain: 0.16, pan: rnd(i, 8) - 0.5 });
  c.push({ t: BEAT.outro.start, type: 'whoosh', gain: 0.45 });
  return c;
}

run({ shots, cues, hud, captionStyle: 'line', chunkMax: 7, lineMax: 30, captionY: 1335,
  captionsOff: t => t >= wt('outro', 'Send') - 0.25 });
