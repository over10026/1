// CAPY BUILDS #2 "What if you had to build a house on ice that's sliding into the sea?" But → So chain: snow buries
// houses → legs → hydraulic legs jacked up yearly → the shelf floats and slides → skis + bulldozer → 8 modules with
// corridors → cold, wind, darkness → one red module → the crack → unhook and tow 23 km → Halley VI; the crack later
// calved an iceberg almost the size of Greater London. One capybara in a hard hat; one number on screen at a time.
import { run, wt, BEAT, SCRIPT, ctx, project, W, H, clamp, lerp, prog, ease } from '/engine3d/core3d.js';
import { hudReady, ACCENT, vis, titleCard, counter, chip, endCard, flash, stamp } from '/engine3d/hud.js';
import { antarcticSet } from '/engine3d/build.js';

await hudReady;
const A = antarcticSet();
const TOP_CHIP = 300, RED = '#ff5a4f', ICE = '#9fe3ff', CS = 44;
const io = (t, a, b) => ease.inOut(prog(t, a, b));
const bs = b => () => BEAT[b].start;
const face = (x, z, tx, tz) => Math.atan2(-(tz - z), tx - x);

// ---------------------------------------------------------------- timeline
const T_BURY = wt('hook', 'bury') - 0.1, T_MORE = wt('hook', 'More') - 0.1, T_BRIT = wt('hook', "Britain's") - 0.1, T_CRUSH = wt('hook', 'crushed') - 0.1;
const T_LEGS = BEAT.legs.start, T_BUT1 = wt('legs', 'But') - 0.1, T_SO1 = wt('legs', 'So', 1) - 0.1, T_JACK = wt('legs', 'jack') - 0.1, T_ONE = wt('legs', 'one') - 0.1;
const T_ICE = BEAT.ice.start, T_FLOAT = wt('ice', 'floating') - 0.1, T_SLIDE = wt('ice', 'sliding') - 0.1, T_400 = wt('ice', '400') - 0.1;
const T_SKIS = BEAT.skis.start, T_DOZER = wt('skis', 'bulldozer') - 0.1, T_INLAND = wt('skis', 'inland') - 0.1;
const T_MODS = BEAT.modules.start, T_SO3 = wt('modules', 'So') - 0.1, T_EIGHT = wt('modules', 'eight') - 0.1, T_TRAIN = wt('modules', 'train') - 0.1, T_JOINED = wt('modules', 'joined') - 0.1, T_UNH = wt('modules', 'unhook') - 0.1;
const T_COLD = BEAT.cold.start, T_56 = wt('cold', 'minus') - 0.1, T_WIND = wt('cold', 'winds') - 0.1, T_160 = wt('cold', '160') - 0.1, T_DARK = wt('cold', 'three') - 0.1, T_SO4 = wt('cold', 'So') - 0.1, T_RED = wt('cold', 'bright') - 0.1, T_COSY = wt('cold', 'the', 0) - 0.05;
const T_CRACK = BEAT.crack.start, T_C = wt('crack', 'crack') - 0.1, T_35 = wt('crack', '35') - 0.1, T_GROW = wt('crack', 'starts') - 0.1, T_SO5 = wt('crack', 'So') - 0.1, T_UNH2 = wt('crack', 'unhook') - 0.1, T_TOW = wt('crack', 'tow') - 0.1, T_23 = wt('crack', '23') - 0.1;
const T_REV = BEAT.reveal.start, T_BUILT = wt('reveal', "You've") - 0.1, T_AND = wt('reveal', 'And') - 0.1, T_2023 = wt('reveal', '2023') - 0.1, T_BERG = wt('reveal', 'broke') - 0.1, T_LON = wt('reveal', 'almost') - 0.1;
const T_END = BEAT.outro.start;
const NEW_X = A.TOW_X - 56;   // where the station stands after the move

// ---------------------------------------------------------------- 2D pieces
function tag(p3, text, a, { dy = -60, color = '#fff', size = 34, bg = 'rgba(10,14,20,0.72)' } = {}) {
  const p = project(p3); if (!p || a <= 0) return;
  const s = 0.8 + 0.2 * ease.out(clamp(a * 1.4));
  ctx.save(); ctx.globalAlpha = a; ctx.font = `800 ${size}px Inter`; ctx.letterSpacing = '2px'; ctx.textAlign = 'center';
  const w = ctx.measureText(text).width + 30, x = clamp(p.x, w / 2 + 16, W - w / 2 - 16), y = p.y + dy;
  ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(-w / 2, -size * 0.98, w, size * 1.42, 14); ctx.fill();
  ctx.fillStyle = color; ctx.fillText(text, 0, 0); ctx.restore();
}
// a fat arrow between two 3D points (screen space), drawn growing from a to b
function arrow(p0, p1, a, k = 1, color = ACCENT) {
  const A0 = project(p0), B0 = project(p1); if (!A0 || !B0 || a <= 0) return;
  const x1 = lerp(A0.x, B0.x, k), y1 = lerp(A0.y, B0.y, k), ang = Math.atan2(y1 - A0.y, x1 - A0.x);
  ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 16; ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 12;
  ctx.beginPath(); ctx.moveTo(A0.x, A0.y); ctx.lineTo(x1 - 30 * Math.cos(ang), y1 - 30 * Math.sin(ang)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - 52 * Math.cos(ang - 0.5), y1 - 52 * Math.sin(ang - 0.5)); ctx.lineTo(x1 - 52 * Math.cos(ang + 0.5), y1 - 52 * Math.sin(ang + 0.5)); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function tint(a, rgb) { if (a > 0) { ctx.fillStyle = `rgba(${rgb},${a})`; ctx.fillRect(0, 0, W, H); } }
function topScrim(a, h = 760) {
  if (a <= 0) return;
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, `rgba(6,10,20,${0.5 * a})`); g.addColorStop(0.6, `rgba(6,10,20,${0.22 * a})`); g.addColorStop(1, 'rgba(6,10,20,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, h);
}

// ---------------------------------------------------------------- shots
const ROW = { station: 1, split: 0, skis: 0, base: 4 };   // one long house on legs at the old site
const snowHook = t => 1.2 * io(t, T_MORE + 0.2, T_BRIT) + 2.2 * io(t, T_BRIT, T_CRUSH - 0.1);
const shots = [
  // hook: a hut on the snow gets buried, then crushed
  { id: 'h-hut', start: 0, set: A, punch: 0,
    state: t => ({ hut: 1, snow: snowHook(t), crush: io(t, T_CRUSH, T_CRUSH + 0.6), focus: [4, 0], capy: { x: 10, z: 6, ry: face(10, 6, 4, 0), mood: t > T_BURY ? 'alarmed' : 'calm' } }),
    cam: { from: [26, 9, 26], to: [21, 6.5, 20], look: [5, 2, 1], fov: 40, handheld: 0.003, ease: 'out' } },
  // legs: on legs; the snow keeps rising; hydraulic legs jacked up, one at a time
  { id: 'l-legs', start: bs('legs'), set: A, punch: 0,
    state: t => ({ ...ROW, snow: 2.4 * io(t, T_BUT1 + 0.1, T_SO1), focus: [40, 0], capy: { x: 86, z: 10, ry: face(86, 10, 60, 0), mood: t > T_BUT1 && t < T_SO1 ? 'alarmed' : 'calm', lookUp: 0.2 } }),
    cam: { from: [104, 9, 44], to: [98, 7, 38], look: [52, 3, 0], fov: 40, handheld: 0.003 } },
  { id: 'l-jack', start: () => T_SO1, set: A,
    state: t => ({ ...ROW, snow: 2.4, base0: 4, base: 6.4, jack: prog(t, T_JACK, T_ONE + 0.9), focus: [80, 0] }),
    cam: { from: [104, 4, 24], to: [100, 4.4, 21], look: [80, 4.5, 0], fov: 42, handheld: 0.004 },
    draw(t) { tag([79.5, 2.6, 3.3], 'HYDRAULIC LEG', vis(t, T_SO1 + 0.6, T_ICE, 0.2, 0.2), { dy: 0, color: ACCENT }); } },
  // ice: the ground floats and slides towards the sea
  { id: 'i-float', start: bs('ice'), set: A, punch: 0,
    state: { ...ROW, snow: 2.4, base: 6.4, focus: [A.EDGE_X - 40, 0] },
    cam: { from: [A.EDGE_X + 95, 7, 30], to: [A.EDGE_X + 80, 6, 24], look: [A.EDGE_X, 0, -6], fov: 44, handheld: 0.003 } },
  { id: 'i-slide', start: () => T_SLIDE, set: A,
    state: t => ({ ...ROW, snow: 2.4, base: 6.4, slide: 40 * io(t, T_SLIDE, T_SKIS), focus: [200, 0] }),
    cam: { from: [-230, 190, 10], to: [-205, 175, 8], look: [260, 0, 0], fov: 40, handheld: 0.002 },
    draw(t) { const a = vis(t, T_SLIDE + 0.2, T_SKIS, 0.2, 0.2), sx = 40 * io(t, T_SLIDE, T_SKIS); arrow([110 + sx, 12, 0], [380 + sx, 12, 0], a, ease.out(prog(t, T_SLIDE + 0.2, T_SLIDE + 1.2))); } },
  // skis: skis on the legs; a bulldozer drags the house inland
  { id: 'k-skis', start: bs('skis'), set: A, punch: 0,
    state: t => ({ ...ROW, snow: 2.4, base: 6.4, skis: prog(t, T_SKIS + 0.4, T_SKIS + 0.9), focus: [0, 0] }),
    cam: { from: [1.5, 3.8, 10.5], to: [2.4, 3.5, 8.8], look: [6, 3.0, 2.7], fov: 42, handheld: 0.004 } },
  { id: 'k-dozer', start: () => T_DOZER, set: A,
    state: t => ({ ...ROW, snow: 2.4, base: 6.4, skis: 1, dozer: { x: lerp(-60, -22, ease.out(prog(t, T_DOZER, T_INLAND + 0.4))), z: 0, ry: Math.PI, cable: t > T_INLAND ? 0 : null }, focus: [-10, 0] }),
    cam: { from: [-62, 11, 30], to: [-55, 8.5, 24], look: [-14, 3, 0], fov: 40, handheld: 0.003 } },
  // modules: nothing can drag a whole house → 8 modules like train carriages, corridors that unhook
  { id: 'm-strain', start: bs('modules'), set: A, punch: 0,
    state: { ...ROW, snow: 2.4, base: 6.4, skis: 1, dozer: { x: -22, z: 0, ry: Math.PI, cable: 0, strain: 1 }, focus: [-10, 0], capy: { x: -24, z: 9, ry: face(-24, 9, -20, 0), mood: 'alarmed' } },
    cam: { from: [-36, 4, 16], to: [-34, 4.2, 13.5], look: [-20, 2.2, 0], fov: 42, handheld: 0.006 } },
  { id: 'm-split', start: () => T_SO3, set: A,
    state: t => ({ ...ROW, snow: 2.4, base: 6.4, skis: 1, split: io(t, T_EIGHT, T_TRAIN + 0.2), corr: io(t, T_JOINED, T_JOINED + 0.6), unhook: t > T_UNH + 0.1 ? 0.25 * Math.sin(Math.PI * clamp((t - T_UNH - 0.1) / 0.8)) : 0, focus: [40, 0] }),
    cam: { from: [120, 26, 46], to: [112, 22, 40], look: [40, 3, 0], fov: 40, handheld: 0.002 },
    draw(t) { tag([40, 12, 0], '8 MODULES', vis(t, T_EIGHT + 0.5, T_JOINED, 0.2, 0.2), { color: ACCENT, size: 40 }); } },
  // cold: −56 °C, 160 km/h winds, three months of darkness → one bright red module
  { id: 'c-wind', start: bs('cold'), set: A, punch: 0,
    state: t => ({ station: 1, split: 1, corr: 1, skis: 1, snow: 2.4, base: 6.4, wind: ease.out(prog(t, T_COLD, T_WIND + 0.4)), dark: io(t, T_DARK, T_DARK + 0.8), lights: io(t, T_DARK + 0.3, T_DARK + 1.0), aurora: { k: io(t, T_DARK + 0.4, T_SO4) }, focus: [40, 0], windAt: [70, 4, 20], capy: { x: 64, z: 16, ry: face(64, 16, 40, 0), mood: 'alarmed' } }),
    cam: { from: [84, 4.5, 38], to: [80, 5.5, 33], look: [44, 6, 0], fov: 42, handheld: 0.006 } },
  { id: 'c-red', start: () => T_SO4, set: A,
    state: t => ({ station: 1, split: 1, corr: 1, skis: 1, snow: 2.4, base: 6.4, wind: 0.4, dark: 1, lights: 1, red: io(t, T_RED, T_RED + 0.5), aurora: { k: 1 }, focus: [40, 0], windAt: [50, 4, 14], capy: { x: 44, z: 9, ry: face(44, 9, 44, 0) + 0.4, mood: t > T_COSY ? 'happy' : 'calm', lookUp: 0.35 } }),
    cam: { from: [56, 3, 30], to: [52, 3.6, 25], look: [41, 8, 0], fov: 44, handheld: 0.003 } },
  // crack: quiet for 35 years, it starts to grow → unhook all 8, tow them 23 km to safety
  { id: 'x-crack', start: bs('crack'), set: A, punch: 0,
    state: t => ({ station: 1, split: 1, corr: 1, skis: 1, snow: 2.4, base: 6.4, crack: 0.25 * io(t, T_C, T_C + 0.6) + 0.75 * io(t, T_GROW, T_SO5 + 0.3), focus: [0, 0] }),
    cam: { from: [-150, 95, 120], to: [-138, 86, 108], look: [-30, 0, 0], fov: 40, handheld: 0.002 } },
  { id: 'x-tow', start: () => T_SO5, set: A,
    state: t => { const cv = io(t, T_TOW, BEAT.reveal.start - 0.2); return { station: 1, split: 1, corr: 1, skis: 1, snow: 2.4, base: 6.4, crack: 1, unhook: io(t, T_UNH2, T_UNH2 + 0.8), convoy: cv,
      dozer: { lead: true, z: 0, ry: Math.PI, cable: 0 }, focus: [-150, 0] }; },
    cam: t => { const lx = lerp(-23.2, A.TOW_X, ease.inOut(clamp(io(t, T_TOW, BEAT.reveal.start - 0.2) * 1.7))); return { from: [lx + 62, 40, 34], look: [lx - 22, 0, 0], fov: 40, handheld: 0.002, ease: 'linear' }; } },
  // reveal: the new site; stamp; that crack later broke off an iceberg almost the size of Greater London
  { id: 'r-hero', start: bs('reveal'), set: A, punch: 0,
    state: { station: 1, stationX: NEW_X, split: 1, corr: 1, skis: 1, snow: 2.4, base: 6.4, crack: 1, lights: 0.6, red: 1, sunEl: 0.25, focus: [NEW_X, 0], capy: { x: NEW_X + 20, z: 16, ry: face(NEW_X + 20, 16, NEW_X, 0), mood: 'happy', lookUp: 0.3 } },
    cam: { from: [NEW_X + 80, 9, 70], to: [NEW_X + 62, 14, 74], look: [NEW_X + 4, 4, 0], fov: 40, handheld: 0.002, ease: 'inOut' } },
  { id: 'r-berg', start: () => T_AND, set: A,
    state: t => ({ station: 1, stationX: NEW_X, split: 1, corr: 1, skis: 1, snow: 2.4, base: 6.4, crack: 1, red: 1, berg: io(t, T_BERG, T_END), focus: [0, 0] }),
    cam: { from: [-200, 520, 420], to: [-170, 560, 440], look: [80, 0, 0], fov: 40, handheld: 0.002 } },
  // outro: dusk, lights on, aurora
  { id: 'outro', start: bs('outro'), set: A, punch: 0,
    state: { station: 1, stationX: NEW_X, split: 1, corr: 1, skis: 1, snow: 2.4, base: 6.4, red: 1, lights: 1, dark: 0.75, aurora: { k: 0.9 }, focus: [NEW_X, 0], capy: { x: NEW_X + 20, z: 16, ry: face(NEW_X + 20, 16, NEW_X, 0), mood: 'happy', lookUp: 0.3 } },
    cam: { from: [NEW_X + 70, 6, 60], to: [NEW_X + 62, 7, 52], look: [NEW_X, 8, 0], fov: 42, handheld: 0.002 } },
];

// ---------------------------------------------------------------- HUD
const ch = (text, t0, t1, fill = ACCENT, ink) => t => chip(t, { text, t0, t1, y: TOP_CHIP, fill, ink, size: CS });
const but = (text, t0, t1) => ch(`BUT: ${text}`, t0, t1, RED, '#fff'), so = (text, t0, t1) => ch(`SO: ${text}`, t0, t1);
const chips = [
  ch('SNOW BURIES EVERYTHING', T_BURY, T_BRIT - 0.05, ICE), but('BRITAIN\'S FIRST BASES: BURIED, THEN CRUSHED', T_BRIT, T_LEGS),
  so('PUT IT ON LEGS', T_LEGS + 0.1, T_BUT1 - 0.05), but('THE SNOW KEEPS RISING', T_BUT1, T_SO1 - 0.05), so('HYDRAULIC LEGS, JACKED UP EVERY YEAR', T_SO1, T_ICE),
  but('THE GROUND IS A FLOATING ICE SHELF', T_ICE + 0.1, T_SLIDE - 0.05), ch('IT SLIDES TOWARDS THE SEA', T_SLIDE, T_SKIS, ICE),
  so('SKIS + A BULLDOZER', T_SKIS + 0.1, T_MODS), but('NOTHING CAN DRAG A WHOLE HOUSE', T_MODS + 0.1, T_SO3 - 0.05), so('SPLIT IT INTO MODULES', T_SO3, T_JOINED - 0.05),
  ch('FLEXIBLE CORRIDORS THAT UNHOOK', T_JOINED, T_COLD, ICE),
  ch('3 MONTHS OF DARKNESS', T_DARK, T_SO4 - 0.05, ICE), so('ONE MODULE BRIGHT RED', T_SO4, T_COSY - 0.05), ch('THE COSY HEART OF THE STATION', T_COSY, T_CRACK, '#ff8a80', '#fff'),
  but('A CRACK STARTS TO GROW', T_GROW, T_SO5 - 0.05), so('UNHOOK ALL 8 AND TOW THEM', T_SO5, T_23 - 0.05),
];
function hud(t) {
  topScrim(Math.max(vis(t, 0, T_BURY, 0, 0.25), vis(t, T_BURY, T_END, 0.2, 0.2) * 0.8));
  titleCard(t, { text: SCRIPT.titleCard, t0: 0, t1: T_BURY - 0.05, y: 360, size: 80, series: SCRIPT.series });
  chips.forEach(f => f(t));
  counter(t, { label: 'NEW SNOW EVERY YEAR', value: '>1', unit: 'm', t0: T_MORE, t1: T_BRIT - 0.05, y: 600, size: 150 });
  counter(t, { label: 'SLIDING TOWARDS THE SEA', value: 400 * ease.out(prog(t, T_400, T_400 + 0.7)), decimals: 0, unit: 'm/YEAR', t0: T_400, t1: T_SKIS, y: 600, size: 150 });
  counter(t, { label: 'MODULES', value: '8', unit: '', t0: T_EIGHT, t1: T_TRAIN - 0.05, y: 600, size: 150 });
  counter(t, { label: 'OUTSIDE', value: -56 * ease.out(prog(t, T_56, T_56 + 0.6)), decimals: 0, unit: '°C', t0: T_56, t1: T_WIND - 0.05, y: 600, size: 150, color: ICE });
  counter(t, { label: 'WINDS OVER', value: 160 * ease.out(prog(t, T_160, T_160 + 0.6)), decimals: 0, unit: 'km/h', t0: T_160, t1: T_DARK - 0.05, y: 600, size: 150 });
  counter(t, { label: 'QUIET FOR', value: '35', unit: 'YEARS', t0: T_35, t1: T_GROW - 0.05, y: 600, size: 150 });
  counter(t, { label: 'TOWED TO SAFETY', value: 23 * ease.out(prog(t, T_23, T_23 + 0.7)), decimals: 0, unit: 'km', t0: T_23, t1: T_REV, y: 600, size: 150 });
  stamp(t, { text: 'HALLEY VI', t0: T_BUILT + 0.15, t1: T_AND - 0.05, y: 640, size: 110, sub: 'BRUNT ICE SHELF, ANTARCTICA' });
  chip(t, { text: 'AND THAT CRACK?', t0: T_AND, t1: T_LON - 0.05, y: TOP_CHIP, fill: RED, ink: '#fff', size: CS });
  counter(t, { label: 'ICEBERG A-81 (2023)', value: '1,550', unit: 'km²', t0: T_LON, t1: T_END, y: 600, size: 140 });
  chip(t, { text: 'ALMOST THE SIZE OF GREATER LONDON', t0: T_LON, t1: T_END, y: TOP_CHIP, fill: ICE, size: CS });
  tint(0.12 * vis(t, T_56, T_SO4, 0.3, 0.3), '120,170,255');
  flash(t, T_CRUSH + 0.1, 0.3, '255,255,255', 0.35);
  flash(t, wt('reveal', 'Congratulations') - 0.05, 0.35, '255,255,255', 0.5);
  endCard(t, { t0: T_END, ...SCRIPT.endCard, follow: true });
}

// ---------------------------------------------------------------- sound
function cues() {
  const c = [];
  const m = (t, level, o = {}) => c.push({ t, type: 'music', level, ...o });
  m(0, 1, { mood: 'curious', bpm: 100 }); m(T_LEGS, 2); m(T_ICE, 2); m(T_MODS, 3); m(T_COLD, 2); m(T_CRACK, 3); m(T_REV - 0.6, 0); m(T_REV, 3); m(T_AND, 2); m(T_END, 1);
  [T_LEGS, T_ICE, T_SKIS, T_MODS, T_COLD, T_CRACK, T_REV].forEach(t => c.push({ t, type: 'whoosh', gain: 0.35 }));
  [T_BRIT, T_BUT1, T_ICE + 0.1, T_MODS + 0.1, T_GROW].forEach(t => c.push({ t, type: 'down', gain: 0.3 }));
  [T_LEGS + 0.1, T_SO1, T_SKIS + 0.1, T_SO3, T_SO4, T_SO5].forEach(t => c.push({ t, type: 'ping', gain: 0.3 }));
  c.push({ t: T_BURY, type: 'rumble', dur: T_CRUSH - T_BURY, gain: 0.3 }, { t: T_CRUSH, type: 'crack', gain: 0.55 }, { t: T_CRUSH + 0.15, type: 'impact', gain: 0.45, shake: 0.3 });
  for (let i = 0; i < 4; i++) c.push({ t: T_JACK + i * ((T_ONE + 0.9 - T_JACK) / 4), type: 'click', gain: 0.3 });
  c.push({ t: T_400, type: 'count', dur: 0.7, gain: 0.15 }, { t: T_400 + 0.7, type: 'pop', gain: 0.35 });
  c.push({ t: T_SKIS + 0.4, type: 'pop', gain: 0.35 }, { t: T_DOZER, type: 'rumble', dur: T_MODS - T_DOZER + 1.6, gain: 0.4 });
  c.push({ t: T_MODS + 0.3, type: 'wobble', gain: 0.35 }, { t: T_EIGHT, type: 'zip', gain: 0.35 }, { t: T_EIGHT + 0.4, type: 'pop', gain: 0.3 }, { t: T_JOINED, type: 'click', gain: 0.3 }, { t: T_UNH, type: 'click', gain: 0.3 });
  c.push({ t: T_COLD, type: 'rain', dur: T_SO4 - T_COLD + 1.5, gain: 0.35, fadeIn: 0.6 });
  c.push({ t: T_56, type: 'count', dur: 0.6, gain: 0.15 }, { t: T_160, type: 'count', dur: 0.6, gain: 0.15 }, { t: T_DARK, type: 'down', gain: 0.3 }, { t: T_RED, type: 'bell', gain: 0.3, dur: 2 });
  c.push({ t: T_C, type: 'crack', gain: 0.45 }, { t: T_GROW, type: 'crack', gain: 0.55 }, { t: T_GROW + 0.4, type: 'rumble', dur: 1.2, gain: 0.4 });
  c.push({ t: T_UNH2, type: 'click', gain: 0.35 }, { t: T_TOW, type: 'rumble', dur: T_REV - T_TOW, gain: 0.35 }, { t: T_23, type: 'count', dur: 0.7, gain: 0.15 });
  c.push({ t: wt('reveal', 'Congratulations') - 1.1, type: 'riser', dur: 1.0, gain: 0.35 }, { t: T_BUILT + 0.15, type: 'impact', gain: 0.55, shake: 0.35 }, { t: T_BUILT + 0.3, type: 'bell', gain: 0.35 });
  c.push({ t: T_BERG, type: 'crack', gain: 0.6 }, { t: T_BERG + 0.2, type: 'rumble', dur: 2.5, gain: 0.45 }, { t: T_LON, type: 'pop', gain: 0.35 });
  return c;
}

run({ shots, cues, hud, captionStyle: 'pop', captionHi: true, chunkMax: 3, captionY: 1390, captionSize: 70,
  fx: { ao: { radius: 0.8 }, bloom: { strength: 0.4, threshold: 1.0 } },
  captionsOff: t => t >= T_END });
