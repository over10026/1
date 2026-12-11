// "What if the only thing you could drink was seawater?" How salty it is, what it does to cells, why the kidneys lose,
// the spiral, then the twist: drinking nothing lasts longer (WWII lifeboats), and what actually helps.
// No people on screen: a capybara castaway on a life raft, cells in close-up and a lab bench.
import { run, wt, BEAT, SCRIPT, ctx, project, W, H, clamp, lerp, prog, ease, rnd } from '/engine3d/core3d.js';
import { hudReady, ACCENT, vis, titleCard, counter, readouts, chip, endCard, flash } from '/engine3d/hud.js';
import { oceanSet, cellsSet, labSet } from '/engine3d/sea.js';

await hudReady;
const bs = (b, off = 0) => () => BEAT[b].start + off;
const O = oceanSet(), CE = cellsSet(), L = labSet();
const TOP_CHIP = 300, RED = '#ff5a4f', GREY = 'rgba(30,32,40,0.85)', SEA = '#7fd0ff';

// ---------------------------------------------------------------- timeline
const T_97 = wt('hook', 'About') - 0.1, T_SO = wt('hook', 'So') - 0.1;
const T_SALT = BEAT.salt.start, T_GLASS = wt('salt', 'One') - 0.1;
const T_REL = BEAT.cells.start, T_BUT = wt('cells', 'But') - 0.1, T_PULL = wt('cells', 'pulls') - 0.1, T_SHR = wt('cells', 'shrink'), T_BRAIN = wt('cells', 'brain') - 0.1;
const T_BLOOD = wt('cells', 'Your', 1) - 0.1, T_THIRST = wt('cells', 'thirstier') - 0.2;
const T_KID = BEAT.kidneys.start, T_FLUSH = wt('kidneys', 'flush') - 0.1, T_CANT = wt('kidneys', "can't") - 0.1, T_EVERY = wt('kidneys', 'Every') - 0.1;
const T_HALF = wt('kidneys', 'half'), T_TWO = wt('kidneys', 'two') + 0.2, T_DRIER = wt('kidneys', 'You', 2) - 0.1;
const T_SPIRAL = BEAT.spiral.start, T_CONF = wt('spiral', 'confusion') - 0.1, T_DEL = wt('spiral', 'delirium') - 0.1, T_SEIZ = wt('spiral', 'seizures') - 0.1;
const T_TWIST = BEAT.twist.start, T_WW2 = wt('twist', 'World') - 0.15, T_FOUR = wt('twist', 'four') - 0.1, T_THREE = wt('twist', 'three') - 0.1;
const T_SURV = BEAT.survive.start, T_SHADE = wt('survive', 'Shade') - 0.1, T_STILL = wt('survive', 'solar') - 0.1, T_LITRE = wt('survive', 'litre') - 0.1;
const T_END = wt('outro', 'Tell') - 0.2;
// litres: seawater drains as urine rises to 1.5 L, then 2 L
const urineAt = t => t < T_EVERY ? 0 : t < T_HALF ? 1.5 * ease.inOut(prog(t, T_EVERY, T_HALF + 0.1)) : 1.5 + 0.5 * ease.inOut(prog(t, T_HALF + 0.1, T_TWO));
const seaAt = t => 1 - ease.inOut(prog(t, T_EVERY, T_TWO));
const sodium = t => t < T_SPIRAL ? lerp(140, 146, ease.inOut(prog(t, T_BLOOD, T_THIRST + 0.4))) : lerp(146, 160, ease.inOut(prog(t, T_SPIRAL + 0.3, T_SEIZ + 0.4)));
const days = t => 5 * ease.inOut(prog(t, T_SURV + 0.2, T_SHADE - 0.2));

// ---------------------------------------------------------------- 2D pieces
function scrim(a, y0 = 200, h = 720) {
  if (a <= 0) return;
  const gr = ctx.createLinearGradient(0, y0, 0, y0 + h);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.3, `rgba(4,10,18,${0.42 * a})`); gr.addColorStop(0.7, `rgba(4,10,18,${0.24 * a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, y0, W, h);
}
function tag(p3, text, a, { dy = -60, color = '#fff', size = 30, bg = 'rgba(10,14,20,0.7)' } = {}) {
  const p = project(p3); if (!p || a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.font = `800 ${size}px Inter`; ctx.letterSpacing = '2px'; ctx.textAlign = 'center';
  const w = ctx.measureText(text).width + 28, x = clamp(p.x, w / 2 + 16, W - w / 2 - 16), y = p.y + dy;
  ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x - w / 2, y - size * 0.95, w, size * 1.4, 12); ctx.fill();
  ctx.fillStyle = color; ctx.fillText(text, x, y); ctx.restore();
}
function tint(a, rgb) { if (a > 0) { ctx.fillStyle = `rgba(${rgb},${a})`; ctx.fillRect(0, 0, W, H); } }

// ---------------------------------------------------------------- shots
const Y0 = L.Y0, GX = L.GX;
const shots = [
  // hook: a raft alone on the ocean
  { id: 'h-aerial', start: 0, set: O, punch: 0, state: { phase: 0.44, gulls: 1, cup: 1 },
    cam: { from: [10, 34, 52], to: [6, 22, 34], look: [0, 0, 0], fov: 40, handheld: 0.003, ease: 'out' } },
  { id: 'h-raft', start: () => T_97, set: O, state: { phase: 0.44, gulls: 1, cup: 1, capy: { lookUp: 0.2 } },
    cam: { from: [1.8, 1.5, 4.6], to: [1.3, 1.3, 3.8], look: [0, 0.4, 0], fov: 40, handheld: 0.004 } },
  // salt: a glass of seawater and its salt, next to a day's limit
  { id: 's-glass', start: bs('salt'), set: L, punch: 0, state: t => ({ glass: 1, salt: ease.out(prog(t, T_GLASS + 0.3, T_GLASS + 1.2)), spoon: ease.out(prog(t, T_GLASS + 1.4, T_GLASS + 2.0)), sea: 1, urine: 0 }),
    cam: { from: [-0.74, 1.2, 0.92], to: [-0.76, 1.15, 0.8], look: [-0.78, 0.95, 0], fov: 40, handheld: 0.002 },
    fx: { dof: { at: [-0.78, 0.94, 0], aperture: 0.003, maxblur: 0.004 } },
    draw(t) {
      tag([GX + 0.09, Y0 + 0.03, 0.02], '≈7 g: ONE GLASS', vis(t, T_GLASS + 0.8, T_REL, 0.25, 0.2), { dy: -40, color: SEA });
      tag([GX + 0.18, Y0 + 0.03, 0.03], '5 g: DAILY LIMIT', vis(t, T_GLASS + 1.7, T_REL, 0.25, 0.2), { dy: 70, color: ACCENT });
    } },
  // cells: brief relief, then water leaves the cells
  { id: 'c-relief', start: bs('cells'), set: O, state: { phase: 0.47, cup: 1, capy: { mood: 'happy' } },
    cam: { from: [1.9, 1.5, 4.4], to: [1.5, 1.4, 3.9], look: [0.1, 0.42, 0.3], fov: 40, handheld: 0.004 } },
  { id: 'c-cells', start: () => T_BUT, set: CE, punch: 0,
    state: t => ({ salt: lerp(0.15, 1, ease.inOut(prog(t, T_BUT + 0.3, T_PULL + 0.6))), flow: prog(t, T_PULL, T_PULL + 0.5), shrink: ease.inOut(prog(t, T_PULL + 0.4, T_SHR + 0.6)), tint: prog(t, T_BLOOD, T_THIRST) }),
    cam: { from: [0, 1.5, 13], to: [0.4, 0.8, 10], look: [0, 0, -1], fov: 40, handheld: 0.003 } },
  // kidneys: 1 litre in, up to 2 litres out
  { id: 'k-lab', start: bs('kidneys'), set: L, punch: 0, state: t => ({ glass: 1, salt: 1, spoon: 1, sea: seaAt(t), urine: urineAt(t), flow: prog(t, T_FLUSH, T_FLUSH + 0.4) * (1 - prog(t, T_TWO + 0.3, T_TWO + 0.8)) }),
    cam: { from: [0.05, 1.28, 1.55], to: [0, 1.22, 1.3], look: [0, 1.0, 0], fov: 40, handheld: 0.002 },
    draw(t) {
      const a = vis(t, T_KID + 0.3, T_SPIRAL, 0.3, 0.2);
      tag([-0.26, Y0 + 0.23, 0], 'SEAWATER IN', a, { dy: -40, color: SEA, size: 28 });
      tag([0.26, Y0 + 0.23, 0], 'URINE OUT', a, { dy: -40, color: ACCENT, size: 28 });
      tag([0.26, Y0, 0], `${urineAt(t).toFixed(1)} L`, vis(t, T_EVERY, T_SPIRAL, 0.2, 0.2), { dy: 80, color: ACCENT, size: 34 });
      tag([-0.26, Y0, 0], `${seaAt(t).toFixed(1)} L`, vis(t, T_KID + 0.3, T_SPIRAL, 0.2, 0.2), { dy: 80, color: SEA, size: 34 });
    } },
  // spiral: the raft at noon, everything getting worse
  { id: 'sp-raft', start: bs('spiral'), set: O, punch: 0, state: { phase: 0.5, cup: 1, waves: 1.4, haze: 0.6, capy: { mood: 'alarmed' } },
    cam: t => { const k = prog(t, T_SPIRAL, BEAT.twist.start); return { from: [lerp(3.0, -2.4, k), lerp(1.9, 1.5, k), lerp(4.6, 4.4, k)], look: [0, 0.4, 0.2], fov: 40, handheld: 0.012 }; },
    draw(t) { tint(0.22 * prog(t, T_CONF, T_SEIZ + 0.3) * (0.7 + 0.3 * Math.sin(t * 9)), '120,0,0'); } },
  // twist: drink nothing; WWII lifeboats
  { id: 't-raft', start: bs('twist'), set: O, state: { phase: 0.62, cup: 0, capy: { mood: 'calm' } },
    cam: { from: [-2.4, 1.6, 4.8], to: [-2.0, 1.5, 4.2], look: [0, 0.4, 0.2], fov: 40, handheld: 0.003 } },
  { id: 't-boats', start: () => T_WW2, set: O, punch: 0, state: { phase: 0.735, boats: 1, waves: 0.8 },
    cam: { from: [0.2, 6.5, 13.5], to: [0.2, 5.8, 11.5], look: [0.1, 0.4, -1.6], fov: 42, handheld: 0.003 },
    draw(t) {
      tag([-1.8, 1.4, 1.2], 'DRANK SEAWATER', vis(t, T_WW2 + 0.6, T_SURV, 0.3, 0.2), { dy: -70, color: RED, size: 28 });
      tag([2.0, 1.4, -3.5], 'NO SEAWATER', vis(t, T_WW2 + 0.9, T_SURV, 0.3, 0.2), { dy: -70, color: SEA, size: 28 });
      tag([-1.8, 1.4, 1.2], '~39% DIED', vis(t, T_FOUR, T_SURV, 0.2, 0.2), { dy: -10, color: '#fff', size: 40 });
      tag([2.0, 1.4, -3.5], '~3% DIED', vis(t, T_THREE, T_SURV, 0.2, 0.2), { dy: -10, color: '#fff', size: 40 });
    } },
  // survive: days pass; rain; a solar still
  { id: 'sv-days', start: bs('survive'), set: O, punch: 0, state: t => ({ phase: 0.45 + days(t), cup: 0, capy: { mood: 'calm' } }),
    cam: { from: [6, 5, 12], to: [5, 4, 10], look: [0, 0.6, 0], fov: 40, handheld: 0.003 } },
  { id: 'sv-rain', start: () => T_SHADE, set: O, state: { phase: 0.45, rain: 1, capy: { mood: 'happy', lookUp: 0.5 } },
    cam: { from: [2.4, 1.4, 4.6], to: [2.0, 1.3, 4.0], look: [0.2, 0.5, 0], fov: 40, handheld: 0.004 } },
  { id: 'sv-still', start: () => T_STILL, set: O, state: { phase: 0.6, still: 1, capy: { mood: 'happy' } },
    cam: { from: [3.4, 1.4, 4.2], to: [3.0, 1.2, 3.6], look: [1.2, 0.4, 0.3], fov: 40, handheld: 0.003 } },
  // outro: sunset
  { id: 'outro', start: bs('outro'), set: O, punch: 0, state: { phase: 0.735, still: 1, gulls: 1, capy: { mood: 'calm', lookUp: 0.2 } },
    cam: { from: [-3.5, 1.5, 6.5], to: [-3.0, 1.6, 5.6], look: [0.4, 0.6, 0], fov: 40, handheld: 0.003 } },
];

// ---------------------------------------------------------------- HUD
function hud(t) {
  const ta = vis(t, 0, T_97 - 0.05, 0, 0.25);
  if (ta > 0) { const g = ctx.createLinearGradient(0, 0, 0, 760); g.addColorStop(0, `rgba(4,10,18,${0.6 * ta})`); g.addColorStop(0.6, `rgba(4,10,18,${0.32 * ta})`); g.addColorStop(1, 'rgba(4,10,18,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, 760); }
  titleCard(t, { text: SCRIPT.titleCard, t0: 0, t1: T_97 - 0.05, y: 330, size: 86 });
  scrim(Math.max(vis(t, T_97, T_END), 0));
  readouts(t, [{ label: 'OF EARTH\'S WATER IS SALTY', value: '≈97%' }], { t0: T_97, t1: T_SO - 0.05, y: 560, size: 120 });
  chip(t, { text: 'SO WHY CAN\'T WE DRINK IT?', t0: T_SO, t1: T_SALT, y: TOP_CHIP, fill: ACCENT });
  readouts(t, [{ label: 'SALTIER THAN YOUR BLOOD', value: '≈3.5×' }], { t0: T_SALT + 0.1, t1: T_GLASS - 0.05, y: 560, size: 120 });
  chip(t, { text: 'ONE GLASS > A WHOLE DAY\'S SALT LIMIT', t0: T_GLASS, t1: T_REL, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: 'BRIEF RELIEF…', t0: T_REL + 0.1, t1: T_BUT - 0.05, y: TOP_CHIP, fill: SEA });
  chip(t, { text: 'SALT PULLS WATER OUT OF YOUR CELLS', t0: T_PULL, t1: T_BRAIN - 0.05, y: TOP_CHIP, fill: RED, ink: '#fff' });
  chip(t, { text: 'BRAIN CELLS SHRINK TOO', t0: T_BRAIN, t1: T_BLOOD - 0.05, y: TOP_CHIP, fill: RED, ink: '#fff' });
  counter(t, { label: 'BLOOD SODIUM (mmol/L, ILLUSTRATIVE)', value: sodium(t), decimals: 0, unit: '', t0: T_BLOOD, t1: T_KID, y: 520, size: 120 });
  chip(t, { text: 'THIRST STARTS AT JUST 1–2% SALTIER', t0: T_THIRST, t1: T_KID, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: 'KIDNEYS: MAX URINE ≈1.6% SALT · SEA 3.5%', t0: T_CANT, t1: T_EVERY - 0.05, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: 'EVERY 1 L IN COSTS 1.5–2 L OUT', t0: T_EVERY, t1: T_DRIER - 0.05, y: TOP_CHIP, fill: RED, ink: '#fff' });
  readouts(t, [{ label: 'NET LOSS, EACH LITRE YOU DRINK', value: '0.5–1', unit: 'L', color: '#ff8a80' }], { t0: T_DRIER, t1: T_SPIRAL, y: 560, size: 96 });
  counter(t, { label: 'BLOOD SODIUM (mmol/L, ILLUSTRATIVE)', value: sodium(t), decimals: 0, unit: '', t0: T_SPIRAL + 0.1, t1: T_TWIST, y: 700, size: 120, color: sodium(t) > 145 ? '#ff8a80' : '#fff' });
  chip(t, { text: 'DRINK MORE → DRY OUT FASTER', t0: T_SPIRAL + 0.1, t1: T_CONF - 0.05, y: TOP_CHIP, fill: RED, ink: '#fff' });
  chip(t, { text: 'CONFUSION', t0: T_CONF, t1: T_TWIST, y: TOP_CHIP, fill: GREY, ink: '#fff' });
  chip(t, { text: 'DELIRIUM', t0: T_DEL, t1: T_TWIST, y: TOP_CHIP + 80, fill: RED, ink: '#fff' });
  chip(t, { text: 'SEIZURES', t0: T_SEIZ, t1: T_TWIST, y: TOP_CHIP + 160, fill: RED, ink: '#fff' });
  chip(t, { text: 'DRINKING NOTHING LASTS LONGER', t0: T_TWIST + 0.1, t1: T_WW2 - 0.05, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: 'WWII LIFEBOATS · 448 SINKINGS · 27,000 PEOPLE', t0: T_WW2, t1: T_SURV, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: 'A PATTERN, NOT A CONTROLLED TRIAL', t0: T_THREE + 0.2, t1: T_SURV, y: TOP_CHIP + 80, size: 28, fill: GREY, ink: '#fff' });
  counter(t, { label: 'DAYS ADRIFT, NO WATER', value: days(t) * 1, decimals: 0, unit: '', t0: T_SURV + 0.1, t1: T_SHADE - 0.05, y: 520, size: 120 });
  chip(t, { text: 'IN HOT SUN: ABOUT 3–5 DAYS', t0: wt('survive', 'three') - 0.1, t1: T_SHADE - 0.05, y: TOP_CHIP, fill: RED, ink: '#fff' });
  chip(t, { text: 'SHADE + RAIN BUY TIME', t0: T_SHADE, t1: T_STILL - 0.05, y: TOP_CHIP, fill: SEA });
  readouts(t, [{ label: 'RAFT SOLAR STILL', value: '≈1', unit: 'L/DAY' }], { t0: T_LITRE, t1: BEAT.outro.start, y: 560, size: 110 });
  chip(t, { text: 'SOLAR STILL: SUN TURNS SEAWATER FRESH', t0: T_STILL, t1: BEAT.outro.start, y: TOP_CHIP, fill: ACCENT });
  flash(t, T_BUT, 0.25, '255,255,255', 0.35);
  endCard(t, { t0: T_END, ...SCRIPT.endCard });
}

// ---------------------------------------------------------------- sound
function cues() {
  const c = [];
  const m = (t, level, o = {}) => c.push({ t, type: 'music', level, ...o });
  m(0, 1, { mood: 'curious', bpm: 94 }); m(T_97, 2); m(T_SALT, 2); m(T_BUT, 2); m(T_KID, 2); m(T_SPIRAL, 3); m(T_TWIST - 0.1, 0); m(T_WW2, 1); m(T_SURV, 2); m(BEAT.outro.start, 1);
  c.push({ t: 0, type: 'waves', dur: T_SALT, gain: 0.6, fadeIn: 0.4 });
  c.push({ t: T_97, type: 'whoosh', gain: 0.4 }, { t: T_97 + 0.4, type: 'pop', gain: 0.35 }, { t: T_SO, type: 'ping', gain: 0.3 });
  c.push({ t: T_SALT, type: 'whoosh', gain: 0.4 }, { t: T_SALT + 0.2, type: 'pop', gain: 0.4 });
  for (let i = 0; i < 10; i++) c.push({ t: T_GLASS + 0.3 + i * 0.09, type: 'tick', gain: 0.12 });
  c.push({ t: T_GLASS + 0.8, type: 'pop', gain: 0.35 }, { t: T_GLASS + 1.7, type: 'pop', gain: 0.35 });
  c.push({ t: T_REL, type: 'waves', dur: T_BUT - T_REL, gain: 0.5 }, { t: T_REL + 0.3, type: 'bubbles', gain: 0.35 });
  c.push({ t: T_BUT, type: 'whoosh', gain: 0.45 }, { t: T_PULL, type: 'bubbles', gain: 0.4 }, { t: T_SHR, type: 'wobble', gain: 0.4 }, { t: T_THIRST, type: 'down', gain: 0.35 });
  c.push({ t: T_KID, type: 'whoosh', gain: 0.4 }, { t: T_FLUSH, type: 'bubbles', gain: 0.35 }, { t: T_EVERY, type: 'count', dur: T_TWO - T_EVERY, gain: 0.16 });
  c.push({ t: T_DRIER, type: 'down', gain: 0.5 });
  c.push({ t: T_SPIRAL, type: 'waves', dur: BEAT.twist.start - T_SPIRAL, gain: 0.5 }, { t: T_SPIRAL + 0.2, type: 'riser', dur: T_SEIZ - T_SPIRAL + 0.3, gain: 0.45 });
  c.push({ t: T_CONF, type: 'wobble', gain: 0.35 }, { t: T_DEL, type: 'wobble', gain: 0.4 }, { t: T_SEIZ, type: 'impact', gain: 0.6, shake: 0.5 });
  c.push({ t: T_TWIST, type: 'tear', gain: 0.4 }, { t: T_WW2, type: 'waves', dur: T_SURV - T_WW2, gain: 0.45, fadeIn: 0.5 }, { t: T_FOUR, type: 'pop', gain: 0.4 }, { t: T_THREE, type: 'pop', gain: 0.4 });
  c.push({ t: T_SURV, type: 'whoosh', gain: 0.4 }, { t: T_SURV + 0.2, type: 'count', dur: T_SHADE - T_SURV - 0.5, gain: 0.16 });
  c.push({ t: T_SHADE, type: 'rain', dur: T_STILL - T_SHADE + 0.3, gain: 0.8, fadeIn: 0.3 }, { t: T_STILL, type: 'ping', gain: 0.35 }, { t: T_LITRE, type: 'bell', gain: 0.3 });
  c.push({ t: BEAT.outro.start, type: 'waves', dur: 6, gain: 0.5, fadeIn: 0.4 });
  return c;
}

run({ shots, cues, hud, captionStyle: 'line', chunkMax: 7, lineMax: 30, captionY: 1335,
  fx: { ao: { radius: 0.35 }, bloom: { strength: 0.5, threshold: 1.0 } },
  captionsOff: t => t >= T_END });
