// "What if all the ice on Earth melted tonight?" House style: low-poly 3D sets, serif HUD, one-line subtitles.
// The night runs on one clock: SEA LEVEL climbs as glaciers, Greenland and Antarctica melt, and the sky goes from night to sunrise.
import * as THREE from 'three';
import { run, wt, we, BEAT, TIM, SCRIPT, camera, project, place, ctx, W, H, clamp, lerp, prog, ease, pulse, rnd, noise, TAU, FONT } from '/engine3d/core3d.js';
import { person } from '/engine3d/toon.js';
import { hudReady, ACCENT, SERIF, vis, titleCard, counter, readouts, chip, endCard, flash } from '/engine3d/hud.js';
import { globeSet, townSquareSet, iceSheetSet, lonLat } from '/engine3d/sets.js';

await hudReady;

const at = (b, w, n = 0, off = 0) => () => wt(b, w, n) + off;
const bs = (b, off = 0) => () => BEAT[b].start + off;

// ---------------------------------------------------------------- the night's clock
const T0 = wt('rules', 'Midnight');
const PH = [ // [t0, t1, sea level at end (m), clock at end (h), ice left at end (%)]
  [wt('glaciers', 'First'), wt('glaciers', '32') + 0.3, 0.32, 0.75, 99.5],
  [wt('greenland', 'Then'), wt('greenland', 'under') + 0.3, 7.74, 1.7, 88.2],
  [wt('antarctica', 'Antarctica'), wt('antarctica', '66') + 0.3, 65.64, 6.0, 0],
];
function night(t) { // -> { sl, hours, ice }
  let sl = 0, hrs = t < T0 ? 0 : 0.75 * prog(t, T0, PH[0][0]) * 0.2, ice = 100;
  let prev = { sl: 0, h: hrs, ice: 100 };
  for (const [a, b, s1, h1, i1] of PH) {
    const k = ease.inOut(prog(t, a, b));
    if (t < a) break;
    sl = lerp(prev.sl, s1, k); hrs = lerp(prev.h, h1, prog(t, a, b)); ice = lerp(prev.ice, i1, k);
    prev = { sl: s1, h: h1, ice: i1 };
  }
  return { sl, hrs, ice };
}
const clockStr = h => { const m = Math.floor(h * 60); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const T_SUNRISE = PH[2][1], T_DAY = BEAT.map.start + 1.5;

// sky palettes [top, bottom, sun, hemi]
const DUSK = ['#24315f', '#e89a62', 1.1, 0.85], NIGHT = ['#070b1e', '#22305e', 0.5, 0.62], DAWN = ['#5a86c8', '#ffb27a', 2.0, 1.0], DAY = ['#4aa3e6', '#d6f0ff', 2.5, 1.15];
const _a = new THREE.Color(), _b = new THREE.Color();
const mix = (A, B, k) => [_a.set(A[0]).lerp(_b.set(B[0]), k).getStyle(), _a.set(A[1]).lerp(_b.set(B[1]), k).getStyle(), lerp(A[2], B[2], k), lerp(A[3], B[3], k)];
function skyAt(t) {
  if (t < T0 - 0.4) return DUSK;
  if (t < T0) return mix(DUSK, NIGHT, prog(t, T0 - 0.4, T0));
  const h = night(t).hrs;
  if (t < T_SUNRISE + 0.2) return mix(NIGHT, DAWN, prog(h, 4, 6));
  return mix(DAWN, DAY, prog(t, T_SUNRISE + 1.5, T_DAY + 1));
}

// ---------------------------------------------------------------- sets
const GLOBE = globeSet({ iceLayers: true });
const TOWN = townSquareSet();
const ICE = iceSheetSet();
const TOWN_ELEV = 1, ROOF_CAP = 11.5;              // the town sits 1 m above today's sea; water drawn up to just over the roofs
const townWater = t => Math.min(night(t).sl - TOWN_ELEV, ROOF_CAP);

// ---------------------------------------------------------------- 2D helpers
function label(txt, x, y, { size = 30, color = '#fff', align = 'center', a = 1, bg = null } = {}) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  ctx.font = `800 ${size}px ${FONT}`; ctx.letterSpacing = '3px'; ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (bg) {
    const w = ctx.measureText(txt).width + size; let x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w + size / 2 : x - size / 2;
    const x1 = clamp(x0, 30, W - 150 - w); x += x1 - x0; x0 = x1;
    ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x0, y - size * 0.85, w, size * 1.7, size * 0.4); ctx.fill();
  } else { ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 3; }
  ctx.fillStyle = color; ctx.fillText(txt, x, y + 1);
  ctx.restore();
}
function arrow2D(x0, y0, x1, y1, w, color, a = 1) {
  if (a <= 0) return;
  const ang = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0);
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x0, y0); ctx.rotate(ang);
  ctx.fillStyle = color; ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 8;
  ctx.beginPath(); ctx.moveTo(0, -w * 0.3); ctx.lineTo(L - w, -w * 0.3); ctx.lineTo(L - w, -w * 0.75); ctx.lineTo(L, 0);
  ctx.lineTo(L - w, w * 0.75); ctx.lineTo(L - w, w * 0.3); ctx.lineTo(0, w * 0.3); ctx.closePath(); ctx.fill();
  ctx.restore();
}
const notToScale = (a = 1, y = 1250) => label('NOT TO SCALE', W / 2 - 10, y, { size: 22, color: 'rgba(255,255,255,0.8)', a });

// a lon/lat point on the (rotated) globe -> screen, or null when it is on the far side
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Vector3();
function globePt(lon, lat) {
  GLOBE.group.updateMatrixWorld();
  _v.copy(lonLat(lon, lat, GLOBE.R)).applyMatrix4(GLOBE.group.matrixWorld);
  _n.copy(_v).normalize();
  if (_n.dot(_c.subVectors(camera.position, _v).normalize()) < 0.15) return null;
  return project([_v.x, _v.y, _v.z]);
}
function placeTag(txt, lon, lat, a, color = '#fff', dy = -44, dx = 0) {
  const p = globePt(lon, lat); if (!p || a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#ff5a4f'; ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, TAU); ctx.fill(); ctx.restore();
  label(txt, p.x + dx, p.y + dy, { size: 28, a, bg: 'rgba(15,17,24,0.82)', color });
}
function bubbles(x, y, s, t, a = 1) {
  ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3;
  for (let i = 0; i < 14; i++) {
    const ph = (t * 0.6 + rnd(i, 3)) % 1, bx = x + (rnd(i, 4) - 0.5) * s * 0.8 + Math.sin(t * 3 + i) * 6, by = y - ph * s * 2.2;
    ctx.globalAlpha = a * (1 - ph); ctx.beginPath(); ctx.arc(bx, by, 4 + 8 * rnd(i, 5), 0, TAU); ctx.stroke();
  }
  ctx.restore();
}
function splash(x, y, s, t, t0) {
  const k = (t - t0) / 1.1; if (k < 0 || k > 1) return;
  ctx.save(); ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 40; i++) {
    const ang = -Math.PI * (0.1 + 0.8 * rnd(i, 7)), v = s * (0.4 + 0.8 * rnd(i, 8));
    const px = x + Math.cos(ang) * v * k * 1.4, py = y + Math.sin(ang) * v * k * 2 + s * 2.2 * k * k;
    ctx.globalAlpha = (1 - k) * 0.9; ctx.beginPath(); ctx.arc(px, py, 5 + 9 * rnd(i, 9), 0, TAU); ctx.fill();
  }
  ctx.restore();
}
function sun2D(t, a) { // the Sun at top right, beaming at the globe
  if (a <= 0) return;
  const sx = 880, sy = 940, R = 170, c = project([0, 0, 0]);
  ctx.save(); ctx.globalAlpha = a;
  const g = ctx.createRadialGradient(sx, sy, 8, sx, sy, R); g.addColorStop(0, '#fffbe0'); g.addColorStop(0.25, '#ffd34d'); g.addColorStop(1, 'rgba(255,170,40,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, R, 0, TAU); ctx.fill();
  if (c) for (let i = 0; i < 7; i++) {
    const off = (i - 3) * 22, ph = (t * 1.2 + i * 0.17) % 1;
    ctx.strokeStyle = `rgba(255,220,120,${0.55 * (1 - ph)})`; ctx.lineWidth = 6;
    const x0 = lerp(sx, c.x, ph * 0.6) + off * 0.3, y0 = lerp(sy, c.y, ph * 0.6) + off;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (c.x - sx) * 0.12, y0 + (c.y - sy) * 0.12); ctx.stroke();
  }
  ctx.restore();
}
function poleArrows(t, a) { // water flowing from the poles toward the equator, on the globe disc
  if (a <= 0) return;
  const c = project([0, 0, 0]), e = project([GLOBE.R, 0, 0]); if (!c || !e) return;
  const r = Math.abs(e.x - c.x);
  for (const sgn of [-1, 1]) for (let i = 0; i < 3; i++) {
    const x = c.x + (i - 1) * r * 0.45, ph = (t * 0.7 + i * 0.3) % 1;
    const y0 = c.y + sgn * r * (0.82 - 0.25 * ph), y1 = y0 - sgn * r * 0.28;
    arrow2D(x, y0, x, y1, 30, '#7fd3ff', a * (1 - ph * 0.5));
  }
}

// ---------------------------------------------------------------- state builders
const globeSt = (o = {}) => t => { const n = night(t); return { face: [-30, 20], spin: 0, glow: 0.55, ice: { n: 1, s: 1, g: 1 }, flood: 0, ...(typeof o === 'function' ? o(t, n) : o) }; };
const townSt = (o = {}) => t => ({ sky: skyAt(t), water: townWater(t), mood: 'calm', ...(typeof o === 'function' ? o(t) : o) });
const iceSt = (o = {}) => t => ({ sky: skyAt(t), ...(typeof o === 'function' ? o(t) : o) });
const glob = (from, to, look = [0, 0, 0], o = {}) => ({ from, to, look, lookTo: o.lookTo, fov: o.fov || 40, handheld: o.handheld ?? 0.015, ease: o.ease || 'sine' });
const faceKeys = (keys) => t => { // [[t, lon, lat], ...] -> eased face
  let f = [keys[0][1], keys[0][2]];
  for (let i = 1; i < keys.length; i++) { const [a, b] = [keys[i - 1], keys[i]]; if (t >= a[0]) { const k = ease.inOut(prog(t, a[0], b[0])); f = [lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; } }
  return f;
};
const CAPY = TOWN.MASCOT;
const CALVE0 = 0.25;

// ---------------------------------------------------------------- shots
const shots = [
  // ------------------------------------------------ hook (cold open: an ice cliff collapses at dusk)
  { id: 'h-cliff', start: 0, set: ICE, state: iceSt(t => ({ calve: prog(t, CALVE0, CALVE0 + 1.3) })),
    cam: { from: [26, 3.2, 30], to: [22, 3.6, 25], look: [-4, 6, -2], fov: 46, handheld: 0.03 },
    draw(t) { const p = project([-1, 0.3, 2]); if (p) splash(p.x, p.y, 120, t, CALVE0 + 1.0); } },
  { id: 'h-globe', start: at('hook', 'Every'), set: GLOBE,
    state: globeSt(t => ({ face: faceKeys([[wt('hook', 'Every'), 10, 40], [wt('hook', 'Greenland'), -42, 68], [wt('hook', 'Antarctica') + 0.4, 20, -62]])(t) })),
    cam: glob([0, 0, 58], [0, 0, 54], [0, -0.6, 0]),
    draw(t) {
      placeTag('GREENLAND', -42, 72, vis(t, wt('hook', 'Greenland') - 0.1, wt('hook', 'Antarctica')));
      placeTag('ANTARCTICA', 20, -78, vis(t, wt('hook', 'Antarctica') + 0.2));
    } },
  { id: 'h-gone', start: at('hook', 'Gone'), set: GLOBE,
    state: globeSt(t => { const k = ease.inOut(prog(t, wt('hook', 'Gone'), wt('hook', 'sunrise') + 0.3)); return { face: [-35, 25], ice: { n: 1 - k, s: 1 - k, g: 1 - k }, flood: k }; }),
    cam: glob([0, 0, 66], [0, 0, 60], [0, -0.6, 0]) },

  // ------------------------------------------------ midnight: the clock starts
  { id: 'r-midnight', start: T0, set: TOWN, state: townSt(),
    cam: (t, lt, d) => { const a = lerp(0.5, 0.25, ease.inOut(clamp(lt / d))), r = 36; return { from: [Math.sin(a) * r, 25, Math.cos(a) * r], look: [0, 7, -4], fov: 44, handheld: 0.02 }; } },
  { id: 'r-sun', start: at('rules', 'Melting'), set: GLOBE, state: globeSt({ face: [-20, 30], spin: 0.02 }),
    cam: glob([0, 0, 92], [0, 0, 86], [4, 5.5, 0]),
    draw(t) { sun2D(t, vis(t, wt('rules', 'two') - 0.4)); } },

  // ------------------------------------------------ glaciers
  { id: 'g-glaciers', start: bs('glaciers'), set: GLOBE,
    state: globeSt(t => ({ face: faceKeys([[BEAT.glaciers.start, 25, 32], [wt('glaciers', 'Himalayas') + 0.3, 52, 24], [wt('glaciers', 'Alaska') + 0.5, -150, 46]])(t),
      ice: { n: 1, s: 1, g: 1 - ease.inOut(prog(t, wt('glaciers', 'All'), wt('glaciers', '32') + 0.2)) } })),
    cam: glob([0, 0, 66], [0, 0, 62], [0, 6.4, 0]),
    draw(t) {
      placeTag('ALPS', 10, 46.3, vis(t, wt('glaciers', 'Alps') - 0.1, wt('glaciers', 'Alaska')));
      placeTag('HIMALAYAS', 86, 29, vis(t, wt('glaciers', 'Himalayas') - 0.1, wt('glaciers', 'Alaska')));
      placeTag('ALASKA', -147, 61.5, vis(t, wt('glaciers', 'Alaska') + 0.3));
    } },

  // ------------------------------------------------ Greenland
  { id: 'gr-globe', start: bs('greenland'), set: GLOBE,
    state: globeSt(t => ({ face: [-42, 62], ice: { n: 1 - ease.inOut(prog(t, wt('greenland', 'Greenland'), wt('greenland', 'm') + 0.2)), s: 1, g: 0 }, flood: 0.1 * prog(t, wt('greenland', 'Another'), wt('greenland', 'm')) })),
    cam: glob([0, 0, 66], [0, 0, 62], [0, 6.4, 0]) },
  { id: 'gr-town', start: at('greenland', 'Venice'), set: TOWN, state: townSt(),
    cam: { from: [16, 20, 30], to: [14, 19, 26], look: [-1, 9.5, -6], fov: 44, handheld: 0.025 } },

  // ------------------------------------------------ Antarctica
  { id: 'an-ice', start: bs('antarctica'), set: ICE,
    state: iceSt(t => { const k = ease.inOut(prog(t, wt('antarctica', 'Antarctica'), wt('antarctica', 'By') + 0.2)); return { melt: 0.55 * k, retreat: 0, level: 2.5 * k, collapse: prog(t, wt('antarctica', 'Antarctica') - 0.1, wt('antarctica', 'By')),
      calve: prog(t, wt('antarctica', 'Antarctica'), wt('antarctica', 'Antarctica') + 1.3) }; }),
    cam: { from: [24, 11, 30], to: [28, 13, 36], look: [-8, 3, -6], fov: 46 } },
  { id: 'an-town', start: at('antarctica', 'By'), set: TOWN, state: townSt(),
    cam: (t, lt, d) => { const w = Math.max(0, townWater(t)); return { from: [12, w + 7, 20], look: [0, w - 1.5, 0], fov: 44, handheld: 0.03 }; } },

  // ------------------------------------------------ the new map
  { id: 'map', start: bs('map'), set: GLOBE,
    state: globeSt(t => ({ ice: { n: 0, s: 0, g: 0 }, flood: ease.out(prog(t, BEAT.map.start, BEAT.map.start + 0.8)),
      face: faceKeys([[BEAT.map.start, -60, 32], [wt('map', 'Netherlands') + 0.3, -22, 42], [wt('map', 'Bangladesh') + 0.3, 88, 26], [wt('map', 'Amazon') + 0.4, -58, -4]])(t) })),
    cam: glob([0, 0, 64], [0, 0, 60], [0, 6.6, 0]),
    draw(t) {
      placeTag('FLORIDA', -81.5, 28, vis(t, wt('map', 'Florida') - 0.1, wt('map', 'Bangladesh')), '#fff', 46);
      placeTag('NETHERLANDS', 5.3, 52.5, vis(t, wt('map', 'Netherlands') - 0.1, wt('map', 'Bangladesh')), '#fff', 46, 40);
      placeTag('LONDON', -0.1, 51.5, vis(t, wt('map', 'London') - 0.1, wt('map', 'Bangladesh')), '#fff', -6, -120);
      placeTag('BANGLADESH', 90, 23.7, vis(t, wt('map', 'Bangladesh') + 0.2, wt('map', 'Amazon')), '#fff', 50);
      placeTag('AMAZON BAY', -62, -3.5, vis(t, wt('map', 'Amazon') + 0.3), ACCENT);
      notToScale(vis(t, BEAT.map.start + 0.5), 1420);
    } },

  // ------------------------------------------------ the capybara is fine
  { id: 'capy-surface', start: bs('capy'), set: TOWN, state: townSt({ mood: 'happy' }),
    cam: (t, lt, d) => { const w = townWater(t); return { from: [CAPY[0] + 5.5 - lt * 0.2, w + 1.6, CAPY[2] + 7.5 - lt * 0.3], look: [CAPY[0], w + 0.5, CAPY[2]], fov: 42, handheld: 0.03 }; } },
  { id: 'capy-under', start: at('capy', 'Capybaras'), set: TOWN,
    state: townSt(t => { const w = townWater(t), k = ease.inOut(prog(t, wt('capy', 'Capybaras'), wt('capy', 'breath'))); return { under: true, mood: 'happy', capyY: lerp(w - 0.62, w - 4.2, k) - 0.15 * Math.sin(t * 2) }; }),
    cam: (t, lt, d) => { const w = townWater(t); return { from: [CAPY[0] + 6, w - 5.2, CAPY[2] + 8], look: [CAPY[0], w - 3.4, CAPY[2]], fov: 46, handheld: 0.03 }; },
    draw(t, lt, d, st) {
      const q = project([CAPY[0] + 0.9, st.capyY + 1.1, CAPY[2] + 0.4]); if (q) bubbles(q.x, q.y, 70, t, 0.9);
      ctx.save(); ctx.fillStyle = 'rgba(20,90,140,0.18)'; ctx.fillRect(0, 0, W, H); ctx.restore();
    } },

  // ------------------------------------------------ the weird part: the sea drops next to the ice
  { id: 'weird-melt', start: bs('weird'), set: ICE,
    state: iceSt(t => { const k = ease.inOut(prog(t, wt('weird', 'melting'), wt('weird', 'drops'))); return { L: 5, melt: 0.55 * k, retreat: 0, bulge: 5 * (1 - k), level: 1.5 * k }; }),
    cam: { from: [2, 8, 48], to: [2, 7.6, 45], look: [2, 3.2, 0], fov: 46, handheld: 0.015 },
    draw(t, lt, d, st) { markers(t, st, prog(t, wt('weird', 'sea') - 0.1, wt('weird', 'sea') + 0.3)); notToScale(1, 1220); } },
  { id: 'weird-why', start: at('weird', 'The', 3), set: ICE,
    state: iceSt(t => { const k = ease.inOut(prog(t, wt('weird', 'Without'), wt('weird', 'away'))); return { L: 5, melt: 0.55 * k, retreat: 0, bulge: 5 * (1 - k), level: 1.5 * k }; }),
    cam: { from: [0, 7, 37], to: [1, 6.8, 34], look: [2, 3, 0], fov: 46, handheld: 0.015 },
    draw(t, lt, d, st) {
      const pull = vis(t, wt('weird', 'gravity') - 0.2, wt('weird', 'Without') + 0.1), away = vis(t, wt('weird', 'water'));
      const wp = x => project([x, ICE.waterAt(x, st) + 0.9, 3]);
      for (let i = 0; i < 3; i++) {
        const x = i * 2.8, ph = (t * 0.8 + i * 0.3) % 1, fade = 0.5 + 0.5 * (1 - ph);
        const a = wp(x + 2), b = wp(x - 1);
        if (a && b && pull > 0) arrow2D(a.x, a.y, b.x, b.y, 34, '#7fd3ff', pull * fade);
        if (a && b && away > 0) arrow2D(b.x, b.y, a.x, a.y, 34, '#ffd34d', away * fade);
      }
      const c = project([-5, 13, 0]);
      if (c) label("THE ICE'S GRAVITY", c.x + 40, c.y - 40, { size: 28, a: pull, bg: 'rgba(15,17,24,0.82)', color: '#7fd3ff' });
      notToScale(1, 1220);
    } },

  // ------------------------------------------------ the day gets longer
  { id: 'day', start: bs('day'), set: GLOBE,
    state: globeSt(t => ({ ice: { n: 0, s: 0, g: 0 }, flood: 1, face: [-20, 18], spin: lerp(0.45, 0.12, ease.inOut(prog(t, wt('day', 'Earth'), wt('day', 'arms')))) })),
    cam: glob([0, 0, 68], [0, 0, 64], [0, 4.4, 0]),
    draw(t) { poleArrows(t, vis(t, wt('day', 'water') - 0.2, wt('day', 'Your'))); } },

  // ------------------------------------------------ it's real, just slower
  { id: 'real', start: bs('real'), set: ICE, state: iceSt(t => ({ sky: DAY, calve: prog(t, wt('real', 'already') - 0.3, wt('real', 'already') + 1.0) })),
    cam: { from: [30, 13, 30], to: [26, 12, 26], look: [-4, 4, -2], fov: 46, handheld: 0.02 },
    draw(t) { const p = project([-1, 0.3, 2]); if (p) splash(p.x, p.y, 120, t, wt('real', 'already') + 0.7); } },

  // ------------------------------------------------ outro: end card over the drowned town at morning
  { id: 'outro', start: bs('outro'), set: TOWN, state: townSt({ mood: 'happy' }),
    cam: { from: [10, 16, 26], to: [9, 15, 23], look: [0, 10, 0], fov: 44 } },
];

// tide markers for the "sea drops next to the ice" shot
function markers(t, st, a) {
  if (a <= 0) return;
  const before = { L: 5, bulge: 5, level: 0 };
  for (const [x, txt] of [[-0.5, 'NEXT TO THE ICE'], [8, 'FAR AWAY']]) {
    const top = project([x, 5.6, 3]), bot = project([x, -1, 3]), b0 = project([x, ICE.waterAt(x, before), 3]), now = project([x, ICE.waterAt(x, st), 3]);
    if (!top || !bot || !b0 || !now) continue;
    ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.lineTo(bot.x, bot.y); ctx.stroke();
    ctx.setLineDash([10, 8]); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(b0.x - 40, b0.y); ctx.lineTo(b0.x + 40, b0.y); ctx.stroke();
    ctx.restore();
    const dy = now.y - b0.y;
    if (Math.abs(dy) > 12) arrow2D(now.x + 56, b0.y, now.x + 56, now.y, 30, dy > 0 ? '#ff5a4f' : '#3ecf8e', a);
    label(txt, top.x, top.y - 34, { size: 24, a, bg: 'rgba(15,17,24,0.82)' });
  }
}

// ---------------------------------------------------------------- HUD (house style)
const TOP_CHIP = 300, HUD_END = BEAT.capy.start - 0.1;
function hud(t, shot) {
  titleCard(t, { text: SCRIPT.titleCard, t0: 0, t1: wt('hook', 'Every') + 1.1, y: 330, size: 92 });

  const sa = vis(t, T0, HUD_END, 0.3, 0.3);
  if (sa > 0 && shot.set !== GLOBE) {
    const gr = ctx.createLinearGradient(0, 220, 0, 920);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.3, `rgba(0,0,0,${0.3 * sa})`); gr.addColorStop(0.7, `rgba(0,0,0,${0.16 * sa})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 220, W, 700);
  }
  const n = night(t);
  counter(t, { label: 'SEA LEVEL', value: '+' + n.sl.toFixed(2), unit: 'm', t0: T0, t1: HUD_END, y: 560, size: 140,
    color: n.sl > 7.8 ? ACCENT : '#fff', pulseAt: null });
  readouts(t, [{ label: 'TIME', value: clockStr(n.hrs) }, { label: 'ICE LEFT', value: n.ice.toFixed(n.ice > 99 ? 1 : 0), unit: '%' }],
    { t0: T0 + 0.2, t1: HUD_END, y: 770, size: 62, gap: 400 });

  chip(t, { text: '≈ 2 YEARS OF SUNLIGHT', t0: wt('rules', 'two'), t1: BEAT.glaciers.start, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: 'GLACIERS  +0.32 m', t0: wt('glaciers', '32'), t1: BEAT.greenland.start, y: TOP_CHIP });
  chip(t, { text: 'GREENLAND  +7.42 m', t0: wt('greenland', '7.4'), t1: BEAT.antarctica.start, y: TOP_CHIP });
  chip(t, { text: 'ANTARCTICA  +58 m', t0: wt('antarctica', '58'), t1: BEAT.map.start, y: TOP_CHIP });
  chip(t, { text: 'BREATH-HOLD: 5 MIN', t0: wt('capy', 'five'), t1: BEAT.weird.start, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: 'THE SEA DROPS HERE', t0: wt('weird', 'sea'), t1: wt('weird', 'The', 3), y: TOP_CHIP, fill: '#ff5a4f', ink: '#fff' });
  chip(t, { text: 'REAL LIFE: 5,000+ YEARS', t0: wt('real', 'thousands'), t1: wt('real', 'already'), y: TOP_CHIP });
  chip(t, { text: 'ALREADY MELTING', t0: wt('real', 'already'), t1: BEAT.outro.start, y: TOP_CHIP, fill: '#ff5a4f', ink: '#fff' });

  // the day gets longer: a day-length counter
  const dk = ease.out(prog(t, wt('day', 'Your'), wt('day', 'longer')));
  counter(t, { label: 'ONE DAY LASTS', value: `24:00:${(0.5 * dk).toFixed(2).padStart(5, '0')}`, unit: '', t0: wt('day', 'Earth') - 0.2, t1: BEAT.real.start - 0.05,
    y: 520, size: 112, color: dk > 0.98 ? ACCENT : '#fff', pulseAt: we('day', 'longer') });

  flash(t, wt('weird', 'The', 3), 0.3, '255,255,255', 0.5); // rewind to the ice
  endCard(t, { t0: BEAT.outro.start, ...SCRIPT.endCard });
}

// ---------------------------------------------------------------- sound
function cues() {
  const c = [];
  c.push({ t: 0, type: 'whoosh', gain: 0.6 }, { t: CALVE0 + 0.1, type: 'crack', gain: 0.7 }, { t: CALVE0 + 1.0, type: 'impact', shake: 0.5, gain: 0.7 });
  c.push({ t: 0, type: 'waves', dur: BEAT.hook.start + wt('hook', 'Every'), gain: 0.6 });
  c.push({ t: wt('hook', 'Every'), type: 'whoosh' }, { t: wt('hook', 'Greenland'), type: 'pop', gain: 0.6 }, { t: wt('hook', 'Antarctica'), type: 'pop', gain: 0.6 });
  c.push({ t: wt('hook', 'Gone'), type: 'down', gain: 0.6 });
  c.push({ t: T0, type: 'bell', gain: 0.55, dur: 3.2 });
  for (let h = 1; h <= 6; h++) { // a tick each time the clock passes an hour
    let lo = T0, hi = PH[2][1];
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (night(m).hrs < h) lo = m; else hi = m; }
    c.push({ t: hi, type: 'tick', gain: 0.7 });
  }
  c.push({ t: wt('rules', 'two'), type: 'pop' });
  c.push({ t: BEAT.glaciers.start, type: 'whoosh' });
  for (const w of ['Alps', 'Himalayas', 'Alaska']) c.push({ t: wt('glaciers', w), type: 'pop', gain: 0.55 });
  c.push({ t: wt('glaciers', '32'), type: 'pop' });
  c.push({ t: BEAT.greenland.start, type: 'whoosh' }, { t: wt('greenland', '7.4'), type: 'pop' });
  c.push({ t: wt('greenland', 'Venice'), type: 'waves', dur: BEAT.antarctica.start - wt('greenland', 'Venice') + 0.3, gain: 0.8, fadeIn: 0.6 });
  c.push({ t: BEAT.antarctica.start, type: 'whoosh' }, { t: wt('antarctica', 'Antarctica'), type: 'riser', dur: wt('antarctica', '66') - wt('antarctica', 'Antarctica') });
  c.push({ t: wt('antarctica', 'Antarctica') + 0.1, type: 'crack', gain: 0.5 }, ...[1.0, 1.9, 2.7].map(d => ({ t: wt('antarctica', 'Antarctica') + d, type: 'impact', gain: 0.4 })));
  c.push({ t: wt('antarctica', '58'), type: 'pop' }, { t: wt('antarctica', '66'), type: 'impact', shake: 0.4, gain: 0.7 });
  c.push({ t: wt('antarctica', 'By'), type: 'waves', dur: BEAT.map.start - wt('antarctica', 'By') + 0.2, gain: 0.9, fadeIn: 0.3 });
  c.push({ t: BEAT.map.start, type: 'whoosh' });
  for (const w of ['Florida', 'Netherlands', 'London', 'Bangladesh']) c.push({ t: wt('map', w), type: 'pop', gain: 0.6 });
  c.push({ t: wt('map', 'Amazon'), type: 'whoosh', gain: 0.6 });
  c.push({ t: BEAT.capy.start, type: 'waves', dur: BEAT.weird.start - BEAT.capy.start, gain: 0.7, fadeIn: 0.4 });
  c.push({ t: wt('capy', 'Capybaras'), type: 'wobble', gain: 0.5 }, { t: wt('capy', 'five'), type: 'pop' });
  c.push({ t: BEAT.weird.start, type: 'whoosh' }, { t: wt('weird', 'drops'), type: 'down', gain: 0.6 });
  c.push({ t: wt('weird', 'The', 1), type: 'whoosh', gain: 0.6 }, { t: wt('weird', 'Without'), type: 'riser', dur: 1.6 });
  c.push({ t: BEAT.day.start, type: 'whoosh' }, { t: wt('day', 'Your'), type: 'count', dur: we('day', 'longer') - wt('day', 'Your') }, { t: we('day', 'longer'), type: 'pop' });
  c.push({ t: BEAT.real.start, type: 'whoosh' }, { t: BEAT.real.start, type: 'waves', dur: BEAT.outro.start - BEAT.real.start + 0.4, gain: 0.6, fadeIn: 0.4 });
  c.push({ t: wt('real', 'already') - 0.3, type: 'crack', gain: 0.7 }, { t: wt('real', 'already') + 0.7, type: 'impact', shake: 0.5, gain: 0.7 });
  c.push({ t: BEAT.outro.start, type: 'whoosh' }, { t: wt('outro', 'Comment'), type: 'pop' });
  return c;
}

run({
  shots, cues, hud,
  captionStyle: 'line', chunkMax: 7, lineMax: 30, captionY: 1335,
  captionsOff: t => t < wt('hook', 'Every') - 0.05 || t >= BEAT.outro.start,
});
