// "What if a sugar cube of neutron star appeared in your kitchen?" The cube's weight, where it comes from, its pull,
// the fall through the floor and through the Earth, then the twist: it would explode at once, and that kind of
// explosion is how the universe makes gold. No people on screen: kitchen, star, strata, cutaway, ring.
import { run, wt, BEAT, SCRIPT, ctx, project, W, H, clamp, lerp, prog, ease, rnd } from '/engine3d/core3d.js';
import { hudReady, ACCENT, vis, titleCard, counter, readouts, chip, endCard, flash } from '/engine3d/hud.js';
import { kitchenSet, neutronStarSet, strataSet, earthCutSet, ringSet, blastGlobeSet } from '/engine3d/neutron.js';

await hudReady;
const at = (b, w, n = 0, off = 0) => () => wt(b, w, n) + off;
const bs = (b, off = 0) => () => BEAT[b].start + off;
const K = kitchenSet(), N = neutronStarSet(), ST = strataSet(), E = earthCutSet(), RG = ringSet(), BG = blastGlobeSet();
const TOP_CHIP = 300, RED = '#ff5a4f', BLUE = '#8fc4ff', GREY = 'rgba(30,32,40,0.85)';

// ---------------------------------------------------------------- timeline
const T_APPEAR = 0.7, T_WEIGH = wt('hook', 'weighs') - 0.15, T_HUMAN = wt('hook', 'More') - 0.1;
const T_CITY = wt('star', 'squeezed') - 0.1, T_SPIN = wt('star', 'spinning') - 0.1;
const T_1M = wt('pull', 'From') - 0.1, T_3M = wt('pull', 'Within') - 0.1, T_SLIDE = wt('pull', 'Everything') - 0.1;
const T_PRESS = wt('fall', 'presses') - 0.1, T_FALL = wt('fall', 'falls') - 0.15;
const T_E0 = wt('earth', 'centre') - 0.1, T_E1 = BEAT.twist.start - 0.1;
const T_NEVER = BEAT.twist.start, T_WITHOUT = wt('twist', 'Without') - 0.1, T_BURST = wt('twist', 'bursts') - 0.05, T_THOUS = wt('twist', 'thousands') - 0.1;
const T_GOLD = BEAT.gold.start, T_MAKES = wt('gold', 'makes') - 0.1, T_2017 = wt('gold', '2017') - 0.1, T_RING = wt('gold', 'The', 2) - 0.15;
const T_END = wt('outro', 'Tell') - 0.2;
const CAPY = { pos: [-0.9, 0, 0.3], rotY: 0.6, mood: 'calm' };   // 3.1 m from the cube: just outside the 1 g bubble
const fallY = t => 4.9 * Math.max(0, t - T_FALL) ** 2;            // free fall, metres below the counter
const minutes = t => 40 * ease.inOut(prog(t, T_E0 + 0.3, T_E1 - 0.2));

// ---------------------------------------------------------------- 2D pieces
function scrim(a, y0 = 200, h = 720) {
  if (a <= 0) return;
  const gr = ctx.createLinearGradient(0, y0, 0, y0 + h);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.3, `rgba(6,10,20,${0.42 * a})`); gr.addColorStop(0.7, `rgba(6,10,20,${0.24 * a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, y0, W, h);
}
// pulsing ring around the cube in wide kitchen shots (it is only 1.6 cm across)
function marker(t, a, label = '') {
  const p = project([0.2, 0.93, -2.62]); if (!p || a <= 0) return;
  const r = 34 + 6 * Math.sin(t * 5);
  ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = ACCENT; ctx.lineWidth = 5; ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 10;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
  if (label) { ctx.font = `800 30px Inter`; ctx.fillStyle = ACCENT; ctx.textAlign = 'center'; ctx.fillText(label, p.x, p.y + r + 40); }
  ctx.restore();
}
function tint(a, rgb) { if (a > 0) { ctx.fillStyle = `rgba(${rgb},${a})`; ctx.fillRect(0, 0, W, H); } }

// ---------------------------------------------------------------- shots
const kit = (o = {}) => t => ({ cube: ease.out(prog(t, T_APPEAR, T_APPEAR + 0.35)), capy: CAPY, ...o });
const shots = [
  // hook: a quiet kitchen; the cube pops into being on the counter
  { id: 'h-kitchen', start: 0, set: K, punch: 0, state: kit(),
    cam: { from: [-2.0, 1.7, 3.8], to: [-1.7, 1.6, 3.3], look: [0.2, 0.5, -2.0], fov: 46, handheld: 0.004 },
    draw(t) { marker(t, vis(t, T_APPEAR + 0.2, T_WEIGH, 0.2, 0.1), '1 CUBE'); } },
  { id: 'h-cube', start: () => T_WEIGH, set: K, state: kit({ capy: null }),
    cam: { from: [-0.04, 1.02, -2.3], to: [0.04, 0.99, -2.38], look: [0.2, 0.93, -2.62], fov: 32, handheld: 0.002 },
    fx: { dof: { at: [0.2, 0.93, -2.62], aperture: 0.006, maxblur: 0.006 } } },
  // star: where it comes from
  { id: 's-star', start: bs('star'), set: N, punch: 0, state: t => ({ spin: t < T_SPIN ? 0.25 : lerp(0.25, 2.2, ease.in(prog(t, T_SPIN, T_SPIN + 1.2))), beams: 1, field: 0.7 }),
    cam: { from: [0, 18, 190], to: [0, 12, 120], look: [0, 0, 0], fov: 40, handheld: 0.004, ease: 'out' } },
  { id: 's-spin', start: () => T_SPIN, set: N, state: t => ({ spin: lerp(0.4, 2.2, ease.in(prog(t, T_SPIN, T_SPIN + 1.2))), beams: 1, field: 0.8 }),
    cam: { from: [40, 30, 85], to: [30, 22, 70], look: [0, 0, 0], fov: 40, handheld: 0.004 } },
  // pull: the 1 g bubble, then everything slides in
  { id: 'p-close', start: bs('pull'), set: K, punch: 0, state: kit({ capy: null }),
    cam: { from: [-0.9, 1.25, -1.2], to: [-0.7, 1.15, -1.5], look: [0.2, 0.95, -2.62], fov: 40, handheld: 0.004 } },
  { id: 'p-zone', start: () => T_3M, set: K,
    state: t => kit({ zone: ease.inOut(prog(t, T_3M, T_3M + 0.8)), pull: ease.inOut(prog(t, T_SLIDE + 0.1, T_SLIDE + 1.9)) })(t),
    cam: { from: [-2.8, 2.6, 3.8], to: [-2.4, 2.3, 3.3], look: [0.4, 0.6, -2.0], fov: 48, handheld: 0.004 } },
  // fall: the counter gives way
  { id: 'f-counter', start: bs('fall'), set: K, state: t => kit({ pull: 1, capy: null, sink: 0.06 * prog(t, T_PRESS, T_PRESS + 0.4) + 0.94 * ease.in(prog(t, T_FALL, T_FALL + 0.35)) })(t),
    cam: { from: [-0.75, 1.55, -1.35], to: [-0.6, 1.4, -1.55], look: [0.2, 0.9, -2.62], fov: 40, handheld: 0.004 } },
  { id: 'f-strata', start: () => T_FALL + 0.45, set: ST, punch: 0, state: t => ({ y: fallY(t), trail: 1 }),
    cam: (t, lt, d) => { const y = 0.92 - fallY(t); return { from: [1.6, y + 3 - 0.4 * lt, 15 - lt], look: [0.2, y - 1.2, 0], fov: 40, handheld: 0.004 }; } },
  // earth: through the planet in ~40 minutes
  { id: 'e-cut', start: () => T_E0, set: E, punch: 0, state: t => ({ pos: Math.cos(Math.PI * minutes(t) / 40), trail: 1, path: 0.8 }),
    cam: { from: [-40, 10, 40], to: [-33, 8, 33], look: [0, 0, 0], fov: 40, handheld: 0.004 } },
  // twist: rewind to the counter; it can't stay squeezed; it bursts
  { id: 't-rewind', start: () => T_NEVER, set: K, state: kit({ cube: 1, capy: CAPY }),
    cam: { from: [-1.7, 1.6, 3.3], to: [-1.4, 1.5, 2.8], look: [0.2, 0.5, -2.0], fov: 46, handheld: 0.004 },
    draw(t) { tint(0.25 * (1 - prog(t, T_NEVER, T_NEVER + 0.6)), '120,160,255'); } },
  { id: 't-tremble', start: () => T_WITHOUT, set: K, punch: 0,
    state: t => kit({ cube: 1, capy: null, flash: 0.15 * ease.in(prog(t, T_WITHOUT, T_BURST)) + (t > T_BURST ? 1 : 0), shock: prog(t, T_BURST, T_BURST + 0.5) })(t),
    cam: t => { const s = 0.004 * prog(t, T_WITHOUT, T_BURST); return { from: [0.02 + s * Math.sin(t * 90), 1.02 + s * Math.cos(t * 77), -2.3], to: [0.06, 1.0, -2.36], look: [0.2, 0.93, -2.62], fov: 32, handheld: 0.002 }; },
    fx: { dof: { at: [0.2, 0.93, -2.62], aperture: 0.006, maxblur: 0.006 } } },
  { id: 't-globe', start: () => T_BURST + 0.45, set: BG, punch: 0, state: t => ({ face: [-88, 38], spin: 0, glow: 0.5, blast: { lon: -90, lat: 40, k: prog(t, T_BURST + 0.45, T_BURST + 5) } }),
    cam: { from: [0, 6, 46], to: [0, 5, 40], look: [0, 1.5, 0], fov: 40, handheld: 0.004 } },
  // gold: two neutron stars collide and forge gold
  { id: 'g-merge', start: bs('gold'), set: N, punch: 0,
    state: t => ({ merge: { k: prog(t, T_GOLD, T_MAKES + 0.3), t0: T_MAKES + 0.3 }, kilo: t > T_MAKES + 0.3 ? 1 : 0, gold: prog(t, T_MAKES + 0.3, T_2017 + 1) }),
    cam: { from: [0, 170, 470], to: [0, 120, 360], look: [0, 0, 0], fov: 40, handheld: 0.004, ease: 'inOut' } },
  { id: 'g-kilo', start: () => T_2017, set: N, punch: 0,
    state: t => ({ merge: { k: 1, t0: T_MAKES + 0.3 }, kilo: 1, gold: prog(t, T_MAKES + 0.3, T_2017 + 1) }),
    cam: { from: [0, 70, 300], to: [20, 80, 380], look: [0, 0, 0], fov: 40, handheld: 0.004 } },
  { id: 'g-ring', start: () => T_RING, set: RG, punch: 0, state: { dust: 1, sparkle: 1 },
    cam: { from: [0, 2.4, 5.6], to: [0.2, 2.0, 4.6], look: [0, 0.55, 0], fov: 40, handheld: 0.003 } },
  // outro: the cube back on the counter, the capybara unbothered
  { id: 'outro', start: bs('outro'), set: K, punch: 0, state: kit({ cube: 1 }),
    cam: { from: [-1.8, 0.65, 2.7], to: [-1.6, 0.6, 2.4], look: [-0.4, 0.3, -1.2], fov: 44, handheld: 0.004 } },
];

// ---------------------------------------------------------------- HUD
function hud(t) {
  const ta = vis(t, 0, T_WEIGH - 0.05, 0, 0.25);
  if (ta > 0) { const g = ctx.createLinearGradient(0, 0, 0, 760); g.addColorStop(0, `rgba(6,10,20,${0.62 * ta})`); g.addColorStop(0.6, `rgba(6,10,20,${0.35 * ta})`); g.addColorStop(1, 'rgba(6,10,20,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, 760); }
  titleCard(t, { text: SCRIPT.titleCard, t0: 0, t1: T_WEIGH - 0.05, y: 330, size: 84 });
  scrim(Math.max(vis(t, T_WEIGH, BEAT.star.start), vis(t, BEAT.pull.start, T_E1), vis(t, T_NEVER, T_BURST), vis(t, T_BURST + 0.5, BEAT.gold.start), vis(t, BEAT.outro.start, T_END)));
  readouts(t, [{ label: 'ONE SUGAR CUBE WEIGHS', value: '≈1.1 bn', unit: 't' }], { t0: T_WEIGH, t1: BEAT.star.start, y: 560, size: 110 });
  chip(t, { text: 'MORE THAN ALL 8 BILLION HUMANS', t0: T_HUMAN, t1: BEAT.star.start, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: 'A NEUTRON STAR', t0: BEAT.star.start + 0.1, t1: T_CITY - 0.05, y: TOP_CHIP });
  readouts(t, [{ label: 'MASS', value: '1.4', unit: 'SUNS' }, { label: 'WIDTH', value: '≈25', unit: 'km' }], { t0: T_CITY, t1: BEAT.pull.start, y: 520, size: 96 });
  chip(t, { text: 'UP TO 716 SPINS A SECOND', t0: T_SPIN, t1: BEAT.pull.start, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: 'PRETEND IT HOLDS TOGETHER', t0: BEAT.pull.start + 0.1, t1: T_3M - 0.05, y: TOP_CHIP, fill: GREY, ink: '#fff' });
  readouts(t, [{ label: 'PULL AT 1 METRE', value: '≈7.7', unit: 'g' }], { t0: T_1M, t1: BEAT.fall.start, y: 560, size: 110 });
  chip(t, { text: 'BLUE BUBBLE: PULLS HARDER THAN EARTH (2.8 m)', t0: T_3M, t1: BEAT.fall.start, y: TOP_CHIP, fill: BLUE });
  chip(t, { text: 'THE COUNTER CAN\'T HOLD IT', t0: BEAT.fall.start + 0.1, t1: T_PRESS - 0.05, y: TOP_CHIP, fill: GREY, ink: '#fff' });
  readouts(t, [{ label: 'PRESSURE VS GRANITE\'S LIMIT', value: '200,000,000×' }], { t0: T_PRESS, t1: T_FALL + 0.4, y: 560, size: 96 });
  const dep = fallY(t);
  counter(t, { label: 'DEPTH (FREE FALL)', value: dep, decimals: 1, unit: 'm', t0: T_FALL + 0.45, t1: T_E0, y: 470, size: 120 });
  chip(t, { text: 'NOTHING SLOWS IT DOWN', t0: T_FALL + 0.5, t1: T_E0, y: TOP_CHIP, fill: ACCENT });
  counter(t, { label: 'MINUTES (SPED UP)', value: minutes(t), decimals: 0, unit: 'min', t0: T_E0 + 0.1, t1: T_E1, y: 470, size: 120 });
  chip(t, { text: 'TO THE FAR SIDE OF THE PLANET', t0: T_E0 + 0.1, t1: T_E1, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: 'REALITY CHECK', t0: T_NEVER + 0.05, t1: T_WITHOUT - 0.05, y: TOP_CHIP, fill: RED, ink: '#fff' });
  chip(t, { text: 'ONLY THE STAR\'S GRAVITY HOLDS IT', t0: T_WITHOUT, t1: T_BURST, y: TOP_CHIP, fill: RED, ink: '#fff' });
  readouts(t, [{ label: 'ENERGY RELEASED', value: '≈10²⁷', unit: 'J' }], { t0: T_BURST + 0.6, t1: BEAT.gold.start, y: 560, size: 110 });
  chip(t, { text: '≈ THOUSANDS OF DINOSAUR-KILLER IMPACTS', t0: T_THOUS, t1: BEAT.gold.start, y: TOP_CHIP, fill: RED, ink: '#fff' });
  chip(t, { text: 'OUR ORDER-OF-MAGNITUDE ESTIMATE', t0: T_THOUS, t1: BEAT.gold.start, y: TOP_CHIP + 80, size: 30, fill: GREY, ink: '#fff' });
  chip(t, { text: 'NEUTRON STARS COLLIDING', t0: T_GOLD + 0.1, t1: T_2017 - 0.05, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: '2017 · GW170817 · 130 MILLION LIGHT-YEARS AWAY', t0: T_2017, t1: T_RING - 0.05, y: TOP_CHIP, fill: ACCENT });
  readouts(t, [{ label: 'GOLD + PLATINUM FORGED', value: '100s', unit: 'EARTHS' }], { t0: wt('gold', 'hundreds') - 0.1, t1: T_RING - 0.05, y: 560, size: 110 });
  chip(t, { text: 'MAYBE THE GOLD IN YOUR RING', t0: T_RING, t1: BEAT.outro.start, y: TOP_CHIP, fill: ACCENT });
  flash(t, T_APPEAR, 0.3, '190,220,255', 0.5);
  flash(t, T_FALL + 0.4, 0.25, '255,255,255', 0.35);
  flash(t, T_BURST, 0.9, '255,255,255', 1.0);
  flash(t, T_MAKES + 0.3, 0.5, '255,236,180', 0.6);
  endCard(t, { t0: T_END, ...SCRIPT.endCard });
}

// ---------------------------------------------------------------- sound
function cues() {
  const c = [];
  const m = (t, level, o = {}) => c.push({ t, type: 'music', level, ...o });
  m(0, 1, { mood: 'curious', bpm: 96 }); m(T_WEIGH, 2); m(BEAT.star.start, 2); m(BEAT.pull.start, 1); m(T_SLIDE, 3); m(BEAT.fall.start, 2); m(T_FALL, 3);
  m(T_E0, 2); m(T_NEVER - 0.1, 0); m(T_WITHOUT, 1); m(T_BURST, 3); m(BEAT.gold.start, 1); m(T_MAKES + 0.3, 2); m(T_RING, 1); m(BEAT.outro.start, 1);
  c.push({ t: T_APPEAR, type: 'ping', gain: 0.4 }, { t: T_APPEAR + 0.05, type: 'pop', gain: 0.35 });
  c.push({ t: T_WEIGH, type: 'impact', gain: 0.45, shake: 0.15 }, { t: T_HUMAN, type: 'pop', gain: 0.4 });
  c.push({ t: BEAT.star.start, type: 'whoosh', gain: 0.5 }, { t: T_CITY, type: 'pop', gain: 0.4 }, { t: T_SPIN, type: 'riser', dur: 1.4, gain: 0.3 });
  for (let i = 0; i < 10; i++) c.push({ t: T_SPIN + 0.2 + i * 0.12, type: 'tick', gain: 0.12 });
  c.push({ t: BEAT.pull.start, type: 'whoosh', gain: 0.45 }, { t: T_1M, type: 'pop', gain: 0.4 }, { t: T_3M, type: 'wobble', gain: 0.35 });
  for (let i = 0; i < 8; i++) c.push({ t: T_SLIDE + 0.3 + i * 0.18, type: 'click', gain: 0.25, pan: rnd(i, 4) - 0.5 });
  c.push({ t: T_PRESS, type: 'crack', gain: 0.35 }, { t: T_FALL, type: 'crack', gain: 0.6, shake: 0.5 }, { t: T_FALL + 0.05, type: 'impact', gain: 0.6 });
  c.push({ t: T_FALL + 0.45, type: 'down', gain: 0.5 }, { t: T_FALL + 0.45, type: 'rumble', dur: T_E0 - T_FALL, gain: 0.25, fadeIn: 0.2 });
  c.push({ t: T_E0, type: 'whoosh', gain: 0.5 }, { t: T_E0 + 0.3, type: 'count', dur: T_E1 - T_E0 - 0.5, gain: 0.18 });
  c.push({ t: T_NEVER, type: 'tear', gain: 0.4 }, { t: T_WITHOUT, type: 'riser', dur: T_BURST - T_WITHOUT, gain: 0.55 });
  c.push({ t: T_BURST, type: 'impact', gain: 1.0, shake: 0.9 }, { t: T_BURST + 0.1, type: 'rumble', dur: 3, gain: 0.35 });
  c.push({ t: T_THOUS, type: 'pop', gain: 0.4 });
  c.push({ t: BEAT.gold.start, type: 'whoosh', gain: 0.4 }, { t: BEAT.gold.start + 0.2, type: 'riser', dur: T_MAKES + 0.3 - BEAT.gold.start - 0.2, gain: 0.4 });
  c.push({ t: T_MAKES + 0.3, type: 'impact', gain: 0.6, shake: 0.3 }, { t: T_MAKES + 0.4, type: 'bell', gain: 0.4 });
  c.push({ t: T_2017, type: 'pop', gain: 0.35 }, { t: T_RING, type: 'ping', gain: 0.35 }, { t: T_RING + 0.3, type: 'bell', gain: 0.25 });
  return c;
}

run({ shots, cues, hud, captionStyle: 'line', chunkMax: 7, lineMax: 30, captionY: 1335,
  fx: { ao: { radius: 0.35 }, bloom: { strength: 0.55, threshold: 1.0 } },
  captionsOff: t => t >= T_END });
