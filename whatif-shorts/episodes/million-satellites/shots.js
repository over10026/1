// "What if 1 million satellites circled Earth?" The FCC licence (25 Nov 2026), the sky, re-entries, dodges,
// a real collision, Kessler syndrome, then the twist: the CRASH clock drops from days to minutes.
import { run, wt, BEAT, SCRIPT, project, ctx, W, H, clamp, lerp, prog, ease, rnd, TAU, FONT } from '/engine3d/core3d.js';
import { hudReady, ACCENT, vis, titleCard, counter, readouts, chip, endCard, flash } from '/engine3d/hud.js';
import { orbitSet, collisionSet, addSkySats } from '/engine3d/orbit.js';
import { villageSet } from '/engine3d/winter.js';

await hudReady;
const at = (b, w, n = 0, off = 0) => () => wt(b, w, n) + off;
const bs = (b, off = 0) => () => BEAT[b].start + off;
const fmt = n => Math.round(n).toLocaleString('en-US');
const O = orbitSet(), K = collisionSet(), V = addSkySats(villageSet());
const TOP_CHIP = 300, RED = '#ff5a4f', GREY = 'rgba(30,32,40,0.85)';

// ---------------------------------------------------------------- timeline
const T_LIC = wt('hook', 'Last') - 0.1, T_DC = wt('hook', 'data') - 0.15;
const T_MIL = wt('today', 'million') - 0.1, T_APART = wt('today', '25') - 0.15;
const T_HUB = wt('sky', 'Hubble') - 0.25;
const T_HIT = wt('crash', 'happens') + 0.3;
const T_MIN = wt('twist', 'Minutes') - 0.05;
const T_END = wt('outro', 'Tell') - 0.2;
const nAt = t => 17000 * Math.pow(1e6 / 17000, ease.inOut(prog(t, T_MIL, T_APART - 0.2)));
const sizeAt = n => lerp(0.42, 0.13, Math.log(n / 17000) / Math.log(1e6 / 17000));
const GLOBE = { face: [15, 18], spin: 0.02, ff: 0.05 };
const swarm = (o = {}) => ({ ...GLOBE, n: 1e6, size: 0.13, ...o });
const genAt = t => 3.9 * ease.inOut(prog(t, BEAT.kessler.start + 0.2, wt('kessler', 'decades')));
const GEN_OF = [0, 1, 2, 2, 3, 3];   // the cascade generation each debris ring in orbitSet belongs to
function kessler(gen, t0, dt) {   // debris state plus a flash for the newest ring
  const g = Math.floor(gen), i = GEN_OF.indexOf(Math.min(g, 3));
  return { kessler: { gen, k: 1 }, flash: { t0: t0 + g * dt, gen: Math.max(0, i) } };
}
const SKY = { snow: 0.5, smoke: 0.5, team: null, moon: 1 };
const CAPY = { pos: [-16.3, 0, 0.7], rotY: 1.25, mood: 'calm', lookUp: 0.9 };

// ---------------------------------------------------------------- 2D pieces
function scrim(a, y0 = 220, h = 700) {
  if (a <= 0) return;
  const gr = ctx.createLinearGradient(0, y0, 0, y0 + h);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.3, `rgba(0,0,0,${0.3 * a})`); gr.addColorStop(0.7, `rgba(0,0,0,${0.16 * a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, y0, W, h);
}
function dim(a, rgb = '4,8,20') { if (a > 0) { ctx.fillStyle = `rgba(${rgb},${a})`; ctx.fillRect(0, 0, W, H); } }
// a telescope photo: stars, two galaxies, then satellite streaks one after another
function telescope(t, t0, a) {
  if (a <= 0) return;
  const S = 700, x0 = (W - S) / 2, y0 = 470;
  ctx.save(); ctx.globalAlpha = a;
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 40; ctx.fillStyle = '#04060c';
  ctx.beginPath(); ctx.roundRect(x0, y0, S, S, 22); ctx.fill(); ctx.shadowBlur = 0;
  ctx.save(); ctx.beginPath(); ctx.roundRect(x0, y0, S, S, 22); ctx.clip();
  for (const [gx, gy, rx, ry, rot, c] of [[0.3, 0.35, 90, 34, 0.6, '170,190,255'], [0.72, 0.68, 60, 26, -0.4, '255,215,170']]) {
    ctx.save(); ctx.translate(x0 + gx * S, y0 + gy * S); ctx.rotate(rot); ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, `rgba(${c},0.85)`); g.addColorStop(0.25, `rgba(${c},0.35)`); g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.fill(); ctx.restore();
  }
  for (let i = 0; i < 320; i++) {
    const r = 0.6 + rnd(i, 3) ** 6 * 4, x = x0 + rnd(i, 1) * S, y = y0 + rnd(i, 2) * S;
    ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.65 * rnd(i, 4)})`; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const k = prog(t, t0 + i * 0.32, t0 + i * 0.32 + 0.35); if (k <= 0) continue;
    const ya = y0 + S * (0.05 + 0.9 * rnd(i, 11)), yb = y0 + S * (0.05 + 0.9 * rnd(i, 12)), xa = x0 - 20, xb = x0 + S + 20;
    const xe = lerp(xa, xb, ease.out(k)), ye = lerp(ya, yb, ease.out(k));
    for (const [w, al] of [[12, 0.12], [5, 0.35], [2, 0.95]]) { ctx.strokeStyle = `rgba(235,245,255,${al})`; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(xa, ya); ctx.lineTo(xe, ye); ctx.stroke(); }
  }
  ctx.restore();
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.textAlign = 'center';
  ctx.font = `700 24px ${FONT}`; ctx.letterSpacing = '3px'; ctx.fillText('TELESCOPE PHOTO · ILLUSTRATION', W / 2, y0 + S + 46);
  ctx.restore();
}
// near-miss pings: little rings popping across the swarm, faster and faster
function pings(t, t0, t1, rate0, rate1) {
  if (t < t0) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 160; i++) {
    const k = i / 160, ti = t0 + (t1 - t0) * Math.pow(k, rate0 / rate1), age = (t - ti) / 0.6;
    if (age <= 0 || age >= 1) continue;
    const x = 120 + rnd(i, 1) * (W - 240), y = 620 + rnd(i, 2) * 820, r = 10 + 40 * ease.out(age);
    ctx.strokeStyle = `rgba(255,211,77,${0.9 * (1 - age)})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- shots
const sky = (o = {}) => t => ({ ...SKY, satSky: { n: 4000, speed: 1.1, lit: 0.55 }, ...o });
const shots = [
  // hook: a planet in a shell of a million satellites, then one orbital data centre
  { id: 'h-globe', start: 0, set: O, punch: 0, state: swarm(),
    cam: { from: [0, 4, 64], to: [-9, 6, 60], look: [0, 3, 0], fov: 40, handheld: 0.004 } },
  { id: 'h-dc', start: () => T_DC, set: K, state: { dc: true },
    cam: { from: [15, 4, 19], to: [12.5, 4.2, 16], look: [0, -1.2, 0], fov: 40, handheld: 0.006 } },
  // today: 17,000 now, then a million, then the view from inside the shell
  { id: 't-today', start: bs('today'), set: O, punch: 0,
    state: t => { const n = nAt(t); return { ...GLOBE, n, size: sizeAt(n) }; },
    cam: { from: [0, 4, 62], to: [0, 4, 56], look: [0, 3, 0], fov: 40, handheld: 0.004 } },
  { id: 't-close', start: () => T_APART, set: O, state: swarm({ ff: 0.12, size: 0.07 }),
    cam: { from: [5, 9.2, 14], to: [3, 9.6, 12.5], look: [0, 6.2, 0], fov: 46, handheld: 0.006 } },
  // sky: a winter street under a moving sky, then a streaked telescope photo
  { id: 's-sky', start: bs('sky'), set: V, state: sky({ capy: CAPY }),
    cam: { from: [-21.6, 0.5, 6.3], to: [-21.3, 0.55, 6.0], look: [-10, 5, -6], fov: 56, handheld: 0.006 } },
  { id: 's-hubble', start: () => T_HUB, set: V, punch: 0, state: sky(),
    cam: { from: [-20, 1.7, 3], to: [-20, 1.7, 3], look: [-14, 40, -10], fov: 60, handheld: 0.004 },
    draw(t) { const a = vis(t, T_HUB + 0.05, Infinity, 0.25); dim(0.55 * a); telescope(t, T_HUB + 0.35, a); } },
  // rain: fireballs over the rooftops
  { id: 'r-rain', start: bs('rain'), set: V, state: sky({ capy: { ...CAPY, mood: 'alarmed' }, fireballs: { t0: BEAT.rain.start + 0.3, every: 0.4, az: [22, 66], el: [18, 40] } }),
    cam: { from: [-21.9, 0.6, 6.6], to: [-21.4, 0.65, 6.1], look: [-10, 8, -6], fov: 58, handheld: 0.008 } },
  // dodge: inside the swarm, near misses everywhere
  { id: 'd-dodge', start: bs('dodge'), set: O, state: swarm({ ff: 0.08, size: 0.07 }),
    cam: { from: [-6, 8.8, 12.5], to: [-4.5, 9.4, 11.5], look: [0, 6.4, 0], fov: 46, handheld: 0.006 },
    draw(t) { pings(t, wt('dodge', '200,000'), BEAT.crash.start, 1, 6); } },
  // crash: two satellites meet, in slow motion
  { id: 'c-crash', start: bs('crash'), set: K, punch: 0, state: { tc: T_HIT, slow: 1 / 2000, spread: 0.4 },
    cam: { from: [0, 1, 32], to: [0, 0.8, 24], look: [0, 3, 0], fov: 40, handheld: 0.006 } },
  { id: 'c-cloud', start: at('crash', 'one-centimetre', 0, -0.15), set: K, state: { tc: T_HIT, slow: 1 / 2000, spread: 0.4 },
    cam: { from: [1.5, 1.2, 9], to: [0.5, 0.6, 4], look: [0, 0, 0], fov: 46, handheld: 0.01, ease: 'linear' } },
  // kessler: debris rings spreading around the planet
  { id: 'k-kessler', start: bs('kessler'), set: O, punch: 0,
    state: t => ({ ...swarm({ bright: 1.1 }), ...kessler(genAt(t), BEAT.kessler.start + 0.2, (wt('kessler', 'decades') - BEAT.kessler.start) / 3.9) }),
    cam: { from: [0, 6, 64], to: [6, 8, 56], look: [0, 3, 0], fov: 40, handheld: 0.004 } },
  // twist: the CRASH clock, then the cascade in minutes
  { id: 'tw-clock', start: bs('twist'), set: O, punch: 0,
    state: t => { const g = 3.9 * ease.out(prog(t, T_MIN, T_MIN + 0.9)); return { ...swarm({ bright: 1.2 }), ...(t >= T_MIN ? kessler(g, T_MIN, 0.22) : {}) }; },
    cam: { from: [-6, 5, 66], to: [0, 4, 54], look: [0, 3, 0], fov: 40, handheld: 0.004, ease: 'linear' },
    draw(t) { dim(0.35 * vis(t, BEAT.twist.start + 0.1, T_MIN, 0.3, 0.2), '20,4,6'); } },
  // outro: the street, the sky
  { id: 'outro', start: bs('outro'), set: V, punch: 0, state: sky({ capy: CAPY }),
    cam: { from: [-22.4, 0.55, 7.0], to: [-21.8, 0.6, 6.5], look: [-10, 5, -6], fov: 56, handheld: 0.004 } },
];

// ---------------------------------------------------------------- HUD
function hud(t) {
  titleCard(t, { text: SCRIPT.titleCard, t0: 0, t1: T_LIC - 0.05, y: 330, size: 84 });
  scrim(Math.max(vis(t, T_LIC, BEAT.today.start), vis(t, BEAT.today.start, BEAT.sky.start), vis(t, BEAT.dodge.start, BEAT.crash.start), vis(t, BEAT.twist.start, BEAT.outro.start)));
  chip(t, { text: 'US FCC LICENCE · 25 NOV 2026', t0: T_LIC, t1: T_DC - 0.05, y: TOP_CHIP });
  readouts(t, [{ label: 'SATELLITES, UP TO', value: '1,000,000' }], { t0: wt('hook', 'up') - 0.1, t1: T_DC - 0.05, y: 560, size: 110 });
  chip(t, { text: 'ORBITAL DATA CENTRES FOR AI', t0: T_DC + 0.05, t1: BEAT.today.start, y: TOP_CHIP, fill: ACCENT });
  const n = nAt(t);
  counter(t, { label: 'SATELLITES IN ORBIT', value: fmt(n), t0: wt('today', '17,000') - 0.1, t1: T_APART - 0.1, y: 560, size: 130, color: n > 999000 ? ACCENT : '#fff', pulseAt: T_APART - 0.2 });
  chip(t, { text: 'WORKING TODAY · 2 IN 3 ARE STARLINK', t0: wt('today', 'two') - 0.1, t1: T_MIL - 0.05, y: TOP_CHIP });
  chip(t, { text: 'IF 1 MILLION', t0: T_MIL, t1: T_APART - 0.1, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: '≈25 KM APART (OUR MATHS)', t0: T_APART, t1: BEAT.sky.start, y: TOP_CHIP, fill: ACCENT });
  readouts(t, [{ label: 'ORBIT SPEED', value: '27,000', unit: 'km/h' }], { t0: wt('today', '27,000') - 0.1, t1: BEAT.sky.start, y: 560, size: 100 });
  chip(t, { text: 'OUR ESTIMATE', t0: wt('sky', 'half') - 0.1, t1: BEAT.rain.start, y: TOP_CHIP, fill: GREY, ink: '#fff' });
  readouts(t, [{ label: 'LIGHTS IN THE SKY', value: '≈ 1 in 2' }], { t0: wt('sky', 'half') - 0.1, t1: T_HUB, y: 520, size: 96 });
  readouts(t, [{ label: 'HUBBLE PHOTOS STREAKED', value: '≈ 1 in 2' }], { t0: wt('sky', 'photos') - 0.1, t1: BEAT.rain.start, y: 430, size: 64 });
  readouts(t, [{ label: 'BURNING UP: ONE EVERY', value: '≈ 3', unit: 'min' }], { t0: wt('rain', 'one') - 0.1, t1: BEAT.dodge.start, y: 560, size: 110 });
  chip(t, { text: '≈550 A DAY (OUR MATHS)', t0: wt('rain', 'one') - 0.1, t1: wt('rain', 'leaving') - 0.1, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: 'ALUMINIUM OXIDE, HIGH IN THE AIR', t0: wt('rain', 'leaving') - 0.1, t1: BEAT.dodge.start, y: TOP_CHIP });
  chip(t, { text: 'STARLINK · DEC 2025 – MAY 2026', t0: BEAT.dodge.start + 0.1, t1: wt('dodge', 'With') - 0.1, y: TOP_CHIP });
  readouts(t, [{ label: 'COLLISION DODGES', value: '207,152' }], { t0: wt('dodge', '200,000') - 0.1, t1: wt('dodge', 'With') - 0.1, y: 560, size: 110 });
  const dg = 9e6 * ease.in(prog(t, wt('dodge', 'With'), wt('dodge', 'dodges') + 0.2));
  counter(t, { label: 'DODGES PER DAY', value: fmt(dg), t0: wt('dodge', 'With') - 0.05, t1: BEAT.crash.start, y: 560, size: 120, color: dg >= 9e6 - 1 ? ACCENT : '#fff', pulseAt: wt('dodge', 'dodges') + 0.2 });
  chip(t, { text: 'AT 1 MILLION (OUR MATHS)', t0: wt('dodge', 'With') - 0.05, t1: BEAT.crash.start, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: '10 FEB 2009 · IRIDIUM × COSMOS', t0: wt('crash', '2009') - 0.1, t1: wt('crash', 'one-centimetre') - 0.1, y: TOP_CHIP, fill: ACCENT });
  readouts(t, [{ label: 'CLOSING SPEED', value: '42,000', unit: 'km/h' }, { label: 'TRACKED PIECES', value: '2,000+' }], { t0: wt('crash', '42,000') - 0.1, t1: wt('crash', 'one-centimetre') - 0.1, y: 560, size: 72, gap: 470 });
  chip(t, { text: '1 CM PIECE = A HAND GRENADE (ESA)', t0: wt('crash', 'one-centimetre') - 0.1, t1: BEAT.kessler.start, y: TOP_CHIP, fill: RED, ink: '#fff' });
  chip(t, { text: 'CRASH → DEBRIS → MORE CRASHES', t0: BEAT.kessler.start + 0.1, t1: wt('kessler', 'called') - 0.1, y: TOP_CHIP });
  chip(t, { text: 'KESSLER SYNDROME', t0: wt('kessler', 'called') - 0.1, t1: BEAT.twist.start, y: TOP_CHIP, fill: RED, ink: '#fff' });
  chip(t, { text: 'IF EVERY SATELLITE STOPPED DODGING', t0: wt('twist', 'Today') - 0.1, t1: T_MIN - 0.1, y: TOP_CHIP, fill: RED, ink: '#fff' });
  readouts(t, [{ label: 'FIRST BIG CRASH, TODAY', value: '2–6', unit: 'days' }], { t0: wt('twist', 'study') - 0.1, t1: T_MIN - 0.1, y: 560, size: 110 });
  readouts(t, [{ label: 'WITH 1 MILLION', value: 'minutes' }], { t0: T_MIN, t1: BEAT.outro.start, y: 560, size: 120 });
  chip(t, { text: 'OUR ROUGH MATHS', t0: T_MIN, t1: BEAT.outro.start, y: TOP_CHIP, fill: GREY, ink: '#fff' });
  flash(t, T_HIT, 0.4, '255,250,235', 0.85);
  flash(t, T_MIN, 0.35, '255,90,70', 0.5);
  endCard(t, { t0: T_END, ...SCRIPT.endCard });
}

// ---------------------------------------------------------------- sound
function cues() {
  const c = [];
  const m = (t, level, o = {}) => c.push({ t, type: 'music', level, ...o });
  m(0, 1, { mood: 'tense', bpm: 96 }); m(BEAT.today.start, 2); m(T_MIL, 3); m(BEAT.sky.start, 1); m(BEAT.rain.start, 2); m(BEAT.dodge.start, 3);
  m(BEAT.crash.start, 1); m(T_HIT - 0.05, 0); m(wt('crash', '2009'), 2); m(BEAT.kessler.start, 3); m(BEAT.twist.start - 0.1, 0); m(wt('twist', 'Today'), 1);
  m(T_MIN, 3); m(BEAT.outro.start, 1);
  c.push({ t: 0.2, type: 'riser', dur: 2.4, gain: 0.3 }, { t: T_LIC, type: 'pop', gain: 0.45 }, { t: wt('hook', 'up'), type: 'pop', gain: 0.5 });
  c.push({ t: T_DC - 0.1, type: 'whoosh', gain: 0.5 }, { t: BEAT.today.start, type: 'whoosh', gain: 0.4 });
  c.push({ t: wt('today', '17,000'), type: 'pop', gain: 0.45 }, { t: wt('today', 'two'), type: 'tick', gain: 0.35 });
  c.push({ t: T_MIL, type: 'count', dur: T_APART - T_MIL - 0.2, gain: 0.25 }, { t: T_MIL, type: 'riser', dur: T_APART - T_MIL, gain: 0.5 });
  c.push({ t: T_APART, type: 'whoosh', gain: 0.6 }, { t: T_APART + 0.05, type: 'impact', gain: 0.35, shake: 0.2 }, { t: wt('today', '27,000'), type: 'zip', gain: 0.4 });
  c.push({ t: BEAT.sky.start, type: 'down', gain: 0.35 });
  for (let i = 0; i < 8; i++) c.push({ t: BEAT.sky.start + 0.4 + i * 0.4, type: 'ping', gain: 0.08, pan: rnd(i, 2) * 1.6 - 0.8 });
  c.push({ t: wt('sky', 'half') - 0.05, type: 'pop', gain: 0.4 }, { t: T_HUB, type: 'whoosh', gain: 0.4 });
  for (let i = 0; i < 7; i++) c.push({ t: T_HUB + 0.35 + i * 0.32, type: 'tear', gain: 0.18, pan: rnd(i, 4) - 0.5 });
  c.push({ t: BEAT.rain.start, type: 'rumble', dur: BEAT.dodge.start - BEAT.rain.start, gain: 0.25, fadeIn: 0.8 });
  for (let i = 0; i < 12; i++) c.push({ t: BEAT.rain.start + 0.45 + i * 0.45, type: 'whoosh', gain: 0.22, pan: rnd(i, 5) * 1.6 - 0.8 });
  c.push({ t: wt('rain', 'one'), type: 'pop', gain: 0.45 });
  c.push({ t: BEAT.dodge.start, type: 'zip', gain: 0.4 }, { t: wt('dodge', '200,000'), type: 'pop', gain: 0.5 });
  for (let i = 0; i < 18; i++) c.push({ t: wt('dodge', '200,000') + 0.2 + i * 0.3 * Math.pow(0.9, i), type: 'ping', gain: 0.1, pan: rnd(i, 6) * 1.6 - 0.8 });
  c.push({ t: wt('dodge', 'With'), type: 'count', dur: wt('dodge', 'dodges') + 0.2 - wt('dodge', 'With'), gain: 0.25 }, { t: wt('dodge', 'dodges') + 0.2, type: 'pop', gain: 0.55 });
  c.push({ t: T_HIT - 1.1, type: 'whoosh', gain: 0.6, pan: -0.6 }, { t: T_HIT - 0.8, type: 'whoosh', gain: 0.6, pan: 0.6 });
  c.push({ t: T_HIT, type: 'impact', gain: 1, shake: 0.9 }, { t: T_HIT + 0.02, type: 'crack', gain: 0.8 }, { t: T_HIT, type: 'rumble', dur: 3, gain: 0.45, fadeIn: 0.05 });
  for (let i = 0; i < 14; i++) c.push({ t: T_HIT + 0.08 + i * 0.08 + rnd(i, 7) * 0.05, type: 'ping', gain: 0.14, pan: rnd(i, 8) * 1.8 - 0.9 });
  c.push({ t: wt('crash', '42,000'), type: 'pop', gain: 0.45 }, { t: wt('crash', '2,000'), type: 'pop', gain: 0.45 });
  c.push({ t: wt('crash', 'grenade'), type: 'impact', gain: 0.5, shake: 0.4 });
  const dt = (wt('kessler', 'decades') - BEAT.kessler.start) / 3.9;
  for (let g = 0; g < 4; g++) c.push({ t: BEAT.kessler.start + 0.2 + g * dt, type: 'crack', gain: 0.35 + 0.1 * g, pan: rnd(g, 9) - 0.5 });
  c.push({ t: wt('kessler', 'called'), type: 'impact', gain: 0.45, shake: 0.3 });
  for (let i = 0; T_MIN - 0.5 - i * 0.5 > BEAT.twist.start + 0.3; i++) c.push({ t: T_MIN - 0.5 - i * 0.5, type: 'tick', gain: 0.3 });
  c.push({ t: T_MIN, type: 'impact', gain: 0.9, shake: 0.8 }, { t: T_MIN + 0.02, type: 'crack', gain: 0.7 });
  for (let i = 0; i < 4; i++) c.push({ t: T_MIN + 0.22 * i, type: 'crack', gain: 0.3, pan: rnd(i, 10) - 0.5 });
  for (let i = 0; i < 6; i++) c.push({ t: BEAT.outro.start + 0.3 + i * 0.5, type: 'ping', gain: 0.07, pan: rnd(i, 11) - 0.5 });
  return c;
}

run({ shots, cues, hud, captionStyle: 'line', chunkMax: 7, lineMax: 30, captionY: 1335,
  fx: { ao: { radius: 1.2 }, bloom: { strength: 0.55, threshold: 1.0 } },
  captionsOff: t => t >= T_END });
