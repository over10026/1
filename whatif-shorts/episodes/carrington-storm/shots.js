// "What if the biggest solar storm ever recorded hit Earth tomorrow?" The flare, the 17.6 h cloud, 1859's auroras and
// telegraphs, today's grid and satellites, then the twist: a Carrington-class cloud crossed Earth's orbit in July 2012.
// No people on screen: the Sun, the planet, an 1859 desk, a substation, a city at night, a top-down near-miss map.
import { run, wt, BEAT, SCRIPT, ctx, project, W, H, clamp, lerp, prog, ease, rnd } from '/engine3d/core3d.js';
import { hudReady, ACCENT, vis, titleCard, counter, readouts, chip, endCard, flash } from '/engine3d/hud.js';
import { sunSet, stormGlobeSet, addAurora, telegraphSet, substationSet, nearMissSet } from '/engine3d/storm.js';
import { heatCitySet } from '/engine3d/heat.js';

await hudReady;
const bs = (b, off = 0) => () => BEAT[b].start + off;
const SUN = sunSet(), G = stormGlobeSet(), TG = telegraphSet(), SS = substationSet(), CITY = heatCitySet(), NM = nearMissSet();
addAurora(SS, { z: -420 }); addAurora(CITY, { z: -300, y: 40, rotY: -Math.PI / 2 });
const TOP_CHIP = 300, RED = '#ff5a4f', GREY = 'rgba(30,32,40,0.85)', AUR = '#7dffb0';

// ---------------------------------------------------------------- timeline
const T_1859 = wt('hook', 'happened') - 0.1, T_NEXT = wt('hook', 'Next') - 0.1;
const T_FLASH = wt('flare', 'flash'), T_LIGHT = wt('flare', 'light') - 0.1, T_BEHIND = wt('flare', 'Behind') - 0.1;
const T_SQUASH = wt('aurora', 'squashed') - 0.1, T_AUR = wt('aurora', 'Auroras') - 0.1, T_CARIB = wt('aurora', 'Caribbean');
const T_TELE = wt('aurora', 'Telegraph') - 0.1, T_SHOCK = wt('aurora', 'shocks') - 0.05, T_PAPER = wt('aurora', 'sparks') - 0.1, T_LINES = wt('aurora', 'and', 0) - 0.05;
const T_GRID = BEAT.grid.start, T_1989 = wt('grid', '1989') - 0.1, T_COLL = wt('grid', 'collapsed') - 0.1, T_CARR = wt('grid', 'Carrington') - 0.3;
const T_XF = wt('grid', 'transformers') - 0.05, T_EACH = wt('grid', 'each') - 0.1;
const T_SATS = BEAT.sats.start, T_2022 = wt('sats', '2022') - 0.1, T_MINOR = wt('sats', 'minor') - 0.1, T_STAR = wt('sats', 'Starlinks');
const T_EST = wt('sats', 'One') - 0.1;
const T_TWIST = BEAT.twist.start, T_JULY = wt('twist', 'July') - 0.1, T_TORE = wt('twist', 'tore') - 0.1, T_IF = wt('twist', 'If') - 0.1, T_HIT = wt('twist', 'hit') + 0.1;
const T_END = wt('outro', 'Tell') - 0.2;
const hoursLeft = t => 17.6 * (1 - ease.inOut(prog(t, T_BEHIND + 0.3, BEAT.aurora.start - 0.2)));
const aurLat = t => lerp(67, 20, ease.inOut(prog(t, T_AUR - 0.3, T_CARIB + 0.2)));
// near miss: Earth at -25 deg, STEREO-A ~121 deg ahead; the active region faces +85 deg in 2012, faced Earth a week before
const E_ANG = -25, S_ANG = 96, CME_2012 = 85;
const faceAt = t => t < T_IF ? CME_2012 : lerp(CME_2012, E_ANG, ease.inOut(prog(t, T_IF + 0.1, T_IF + 1.3)));
const T_FIRE2 = T_IF + 1.35;

// ---------------------------------------------------------------- 2D pieces
function scrim(a, y0 = 200, h = 720) {
  if (a <= 0) return;
  const gr = ctx.createLinearGradient(0, y0, 0, y0 + h);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.3, `rgba(4,6,14,${0.42 * a})`); gr.addColorStop(0.7, `rgba(4,6,14,${0.24 * a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, y0, W, h);
}
function label(p3, text, a, { dy = -60, color = '#fff', size = 30 } = {}) {
  const p = project(p3); if (!p || a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.font = `800 ${size}px Inter`; ctx.textAlign = 'center'; ctx.letterSpacing = '2px';
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 12; ctx.fillStyle = color; ctx.fillText(text, p.x, p.y + dy); ctx.restore();
}

// ---------------------------------------------------------------- shots
const CALM = { field: { k: 0.8 }, wind: { k: 0.5 }, aurora: { lat: 67, k: 0.7 }, sats: { k: 0.8 } };
const CAPY_SS = { pos: [6, 0, 14], rotY: 2.4, mood: 'calm', lookUp: 0.3 };
const CAPY_CITY = { pos: [1.2, 0.16, -6.3], rotY: 0.35, mood: 'calm', lookUp: 0.35 };
const shots = [
  // hook: the planet tonight; 1859; today's wired world
  { id: 'h-globe', start: 0, set: G, punch: 0, state: { face: [-80, 30], spin: 0.01, ...CALM },
    cam: { from: [-14, 10, 52], to: [-10, 8, 42], look: [0, -1, 0], fov: 40, handheld: 0.004, ease: 'out' } },
  { id: 'h-1859', start: () => T_1859, set: TG, state: { tap: 1, aurora: 1, lamp: 1 },
    cam: { from: [-28, 106, 74], to: [-24, 103, 66], look: [-8, 80, 0], fov: 40, handheld: 0.004 }, punch: 0 },
  { id: 'h-today', start: () => T_NEXT, set: SS, state: { heat: 0, power: 1, aurora: { k: 0 }, capy: CAPY_SS },
    cam: { from: [16, 4, 30], to: [13, 3.5, 25], look: [-2, 8, -10], fov: 44, handheld: 0.004 } },
  // flare: the flash, then the cloud and the countdown
  { id: 'f-sun', start: bs('flare'), set: SUN, punch: 0, state: { flare: { t0: T_FLASH }, earth: 0 },
    cam: { from: [28, 14, 125], to: [22, 10, 100], look: [6, 6, 0], fov: 40, handheld: 0.004 } },
  { id: 'f-cme', start: () => T_BEHIND, set: SUN, punch: 0,
    state: t => ({ flare: { t0: T_FLASH }, cme: { k: ease.inOut(prog(t, T_BEHIND, BEAT.aurora.start + 0.2)) }, field: { k: 0.8, squash: 0.25 * prog(t, BEAT.aurora.start - 1.5, BEAT.aurora.start) } }),
    cam: { from: [70, 8, 440], to: [82, 6, 400], look: [68, 30, 0], fov: 40, handheld: 0.004 } },
  // 1859: the field squashes, the aurora slides south; then the telegraph desk
  { id: 'a-globe', start: bs('aurora'), set: G, punch: 0,
    state: t => ({ face: [-78, 22], spin: 0, field: { k: 0.9, squash: ease.inOut(prog(t, T_SQUASH, T_SQUASH + 1.2)) }, wind: { k: 1, speed: 2 },
      aurora: { lat: aurLat(t), k: 1, red: 0.3 + 0.4 * prog(t, T_AUR, T_CARIB) }, sats: { k: 0 }, lights: 0 }),
    cam: { from: [-12, 14, 54], to: [-8, 8, 44], look: [0, -1, 0], fov: 40, handheld: 0.004 } },
  { id: 'a-spark', start: () => T_TELE, set: TG, state: t => ({ tap: 1, spark: prog(t, T_SHOCK - 0.3, T_SHOCK), aurora: 1, lamp: 1 }),
    cam: { from: [-20, 100, 62], to: [-17, 97, 54], look: [-8, 79, 2], fov: 40, handheld: 0.006 } },
  { id: 'a-fire', start: () => T_PAPER, set: TG, state: t => ({ spark: 0.7, fire: ease.out(prog(t, T_PAPER, T_PAPER + 0.6)), fireT: t - T_PAPER, smoke: 1, aurora: 1, lamp: 1 }),
    cam: { from: [-32, 100, 72], to: [-28, 97, 64], look: [-20, 82, 0], fov: 40, handheld: 0.005 } },
  { id: 'a-lines', start: () => T_LINES, set: TG, state: { tap: 1, spark: 0.25, aurora: 1, lamp: 0.6 },
    cam: { from: [8, 110, 90], to: [2, 104, 76], look: [-8, 80, 0], fov: 40, handheld: 0.004 } },
  // grid: the substation; Québec 1989; a transformer cooks
  { id: 'g-sub', start: bs('grid'), set: SS, punch: 0, state: t => ({ heat: 0.4 * prog(t, T_GRID, T_1989), power: 1, aurora: { k: 1, red: 0.5 }, capy: CAPY_SS }),
    cam: { from: [20, 5, 34], to: [16, 4, 28], look: [-2, 8, -10], fov: 44, handheld: 0.004 } },
  { id: 'g-quebec', start: () => T_1989, set: G, punch: 0,
    state: t => ({ face: [-72, 46], spin: 0, cut: lerp(90, 45, ease.in(prog(t, T_COLL, T_COLL + 2.2))), flick: prog(t, T_COLL - 0.6, T_COLL) * (1 - prog(t, T_COLL + 2.2, T_COLL + 2.6)),
      aurora: { lat: 45, k: 0.9, red: 0.4 }, field: { k: 0.6, squash: 0.8 }, wind: { k: 0.8, speed: 2 }, sats: { k: 0 } }),
    cam: { from: [-6, 18, 40], to: [-4, 15, 34], look: [0, 3, 0], fov: 40, handheld: 0.004 } },
  { id: 'g-xf', start: () => T_CARR, set: SS, punch: 0,
    state: t => ({ heat: lerp(0.4, 1, prog(t, T_CARR, T_XF)), arc: prog(t, T_CARR + 0.4, T_XF), burst: { t0: T_XF }, smoke: prog(t, T_XF, T_XF + 1), fire: prog(t, T_XF + 0.2, T_XF + 1), fireT: t - T_XF,
      power: t < T_XF + 0.3 ? 1 : 0.15, aurora: { k: 1, red: 0.7 }, capy: { ...CAPY_SS, mood: t > T_XF ? 'alarmed' : 'calm' } }),
    cam: { from: [14, 3, 24], to: [11, 3.2, 20], look: [-2, 8, -10], fov: 44, handheld: 0.006 } },
  // satellites dragged down; then a city without power
  { id: 's-sats', start: bs('sats'), set: G, punch: 0,
    state: t => ({ face: [-40, 20], spin: 0.01, field: { k: 0.6, squash: 0.4 }, wind: { k: 0.7, speed: 1.5 }, aurora: { lat: 60, k: 0.8 },
      sats: { k: 1, drag: prog(t, T_2022, T_MINOR + 0.5), fail: 0.78 * ease.inOut(prog(t, T_MINOR, T_STAR + 0.4)) } }),
    cam: { from: [-22, 16, 62], to: [-16, 12, 52], look: [0, 0, 0], fov: 40, handheld: 0.004 } },
  { id: 's-city', start: () => T_EST, set: CITY, punch: 0,
    state: t => ({ night: 1, power: lerp(1, 0.08, ease.inOut(prog(t, T_EST + 0.4, T_EST + 2.4))), aurora: { k: 1, red: 0.6 }, capy: CAPY_CITY }),
    cam: { from: [-26, 1.7, 2.5], to: [-22, 2.2, 1.5], look: [6, 14, -8], fov: 50, handheld: 0.004 } },
  // twist: top-down map of July 2012, then the same cloud a week earlier
  { id: 't-map', start: bs('twist'), set: NM, punch: 0,
    state: t => {
      const k12 = ease.out(prog(t, T_JULY + 0.3, T_IF + 0.2)), k2 = ease.in(prog(t, T_FIRE2, T_HIT));
      return { earth: E_ANG, stereo: S_ANG, face: faceAt(t), orbit: vis(t, T_TWIST, Infinity, 0.6),
        flare: { t0: t < T_FIRE2 ? T_JULY + 0.3 : T_FIRE2 },
        cme: t < T_FIRE2 ? { k: k12, dir: CME_2012, width: 38, fade: prog(t, T_IF + 0.2, T_IF + 0.9) } : { k: k2 * 0.79, dir: E_ANG, width: 38 },
        hit: t > T_HIT ? Math.exp(-(t - T_HIT) * 1.2) : 0 };
    },
    cam: { from: [0, 560, 165], to: [0, 530, 150], look: [0, 0, -20], fov: 40, handheld: 0.003 } },
  // outro: the dark city under the aurora
  { id: 'outro', start: bs('outro'), set: CITY, punch: 0, state: { night: 1, power: 0.08, aurora: { k: 1, red: 0.6 }, capy: CAPY_CITY },
    cam: { from: [-20, 2.4, 1.0], to: [-17, 2.8, 0.4], look: [6, 16, -8], fov: 50, handheld: 0.004 } },
];

// ---------------------------------------------------------------- HUD
function hud(t) {
  const ta = vis(t, 0, T_1859 - 0.05, 0, 0.25);
  if (ta > 0) { const g = ctx.createLinearGradient(0, 0, 0, 760); g.addColorStop(0, `rgba(2,4,12,${0.62 * ta})`); g.addColorStop(0.6, `rgba(2,4,12,${0.35 * ta})`); g.addColorStop(1, 'rgba(2,4,12,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, 760); }
  titleCard(t, { text: SCRIPT.titleCard, t0: 0, t1: T_1859 - 0.05, y: 330, size: 84 });
  scrim(Math.max(vis(t, T_1859, T_TWIST), vis(t, BEAT.outro.start, T_END)));
  chip(t, { text: '1 SEP 1859 · THE CARRINGTON EVENT', t0: T_1859, t1: T_NEXT - 0.05, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: 'NEXT TIME: EVERYTHING RUNS ON THE GRID', t0: T_NEXT, t1: BEAT.flare.start, y: TOP_CHIP, fill: GREY, ink: '#fff' });
  chip(t, { text: 'A SOLAR FLARE', t0: T_FLASH, t1: T_LIGHT - 0.05, y: TOP_CHIP, fill: ACCENT });
  readouts(t, [{ label: 'ITS LIGHT REACHES US IN', value: '8', unit: 'MIN' }], { t0: T_LIGHT, t1: T_BEHIND - 0.05, y: 560, size: 110 });
  chip(t, { text: 'THEN: A CLOUD OF MAGNETISED GAS (CME)', t0: T_BEHIND, t1: BEAT.aurora.start, y: TOP_CHIP, fill: ACCENT });
  counter(t, { label: 'HOURS UNTIL IT HITS (SPED UP)', value: hoursLeft(t), decimals: 1, unit: 'h', t0: T_BEHIND + 0.3, t1: BEAT.aurora.start, y: 520, size: 120 });
  chip(t, { text: 'EARTH\'S MAGNETIC SHIELD, SQUASHED', t0: T_SQUASH, t1: T_AUR - 0.05, y: TOP_CHIP, fill: GREY, ink: '#fff' });
  chip(t, { text: 'AURORAS AS FAR SOUTH AS THE CARIBBEAN', t0: T_AUR, t1: T_TELE - 0.05, y: TOP_CHIP, fill: AUR });
  counter(t, { label: 'AURORA REACHES', value: aurLat(t), decimals: 0, unit: '° N', t0: T_AUR, t1: T_TELE - 0.05, y: 520, size: 110 });
  chip(t, { text: '1859: TELEGRAPH OPERATORS SHOCKED', t0: T_TELE, t1: T_PAPER - 0.05, y: TOP_CHIP, fill: RED, ink: '#fff' });
  chip(t, { text: 'SPARKS SET PAPER ALIGHT', t0: T_PAPER, t1: T_LINES - 0.05, y: TOP_CHIP, fill: RED, ink: '#fff' });
  chip(t, { text: 'BATTERIES UNPLUGGED: RAN ON THE STORM FOR ~2 h', t0: T_LINES, t1: BEAT.grid.start, y: TOP_CHIP, fill: AUR });
  chip(t, { text: 'TODAY: THOSE CURRENTS HIT POWER GRIDS', t0: T_GRID + 0.1, t1: T_1989 - 0.05, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: '13 MAR 1989 · QUÉBEC · 6 MILLION LOST POWER', t0: T_1989, t1: T_CARR - 0.05, y: TOP_CHIP, fill: RED, ink: '#fff' });
  counter(t, { label: 'GRID COLLAPSE', value: 90 * ease.inOut(prog(t, T_COLL, T_COLL + 2.2)), decimals: 0, unit: 's', t0: T_COLL, t1: T_CARR - 0.05, y: 520, size: 120 });
  chip(t, { text: 'GIANT TRANSFORMERS OVERHEAT', t0: T_CARR, t1: T_EACH - 0.05, y: TOP_CHIP, fill: RED, ink: '#fff' });
  readouts(t, [{ label: 'WAIT FOR A NEW ONE', value: 'UP TO 4', unit: 'YEARS' }], { t0: T_EACH, t1: BEAT.sats.start, y: 560, size: 100 });
  chip(t, { text: 'FEB 2022 · 38 OF 49 NEW STARLINKS LOST', t0: T_2022, t1: T_EST - 0.05, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: 'FROM A MINOR (G1) STORM', t0: T_MINOR, t1: T_EST - 0.05, y: TOP_CHIP + 80, size: 30, fill: GREY, ink: '#fff' });
  chip(t, { text: 'ONE ESTIMATE (LLOYD\'S / AER)', t0: T_EST, t1: BEAT.twist.start, y: TOP_CHIP, fill: GREY, ink: '#fff' });
  readouts(t, [{ label: 'AMERICANS WITHOUT POWER', value: 'UP TO 40', unit: 'M' }, { label: 'FOR', value: 'WEEKS–2', unit: 'YRS' }], { t0: T_EST + 0.3, t1: BEAT.twist.start, y: 560, size: 84, gap: 470 });
  // twist map labels
  if (t >= T_TWIST) {
    const ma = vis(t, T_TWIST + 0.2, BEAT.outro.start, 0.4, 0.2);
    const A = d => { const v = NM.at(d); return [v.x, v.y, v.z]; };
    label(A(E_ANG), 'EARTH', ma, { dy: 70, color: '#9fd0ff' });
    label(A(S_ANG), 'STEREO-A (NASA PROBE)', ma * (1 - prog(t, T_IF, T_IF + 0.5)), { dy: -45, color: '#ffe08a', size: 26 });
    label([0, 0, 0], 'SUN', ma, { dy: 95, color: '#ffc27a' });
  }
  chip(t, { text: 'IT NEARLY HAPPENED', t0: T_TWIST + 0.1, t1: T_JULY - 0.05, y: TOP_CHIP, fill: RED, ink: '#fff' });
  chip(t, { text: '23 JULY 2012 · CARRINGTON-CLASS CLOUD', t0: T_JULY, t1: T_IF - 0.05, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: 'ONE WEEK EARLIER, THE SUN FACED US', t0: T_IF, t1: BEAT.outro.start, y: TOP_CHIP, fill: RED, ink: '#fff' });
  chip(t, { text: 'NOT TO SCALE', t0: T_TWIST + 0.3, t1: BEAT.outro.start, y: TOP_CHIP + 80, size: 26, fill: GREY, ink: '#fff' });
  flash(t, T_FLASH, 0.45, '255,246,230', 0.55);
  flash(t, T_XF, 0.35, '200,220,255', 0.6);
  flash(t, T_HIT, 0.4, '255,190,120', 0.5);
  endCard(t, { t0: T_END, ...SCRIPT.endCard });
}

// ---------------------------------------------------------------- sound
function cues() {
  const c = [];
  const m = (t, level, o = {}) => c.push({ t, type: 'music', level, ...o });
  m(0, 1, { mood: 'tense', bpm: 92 }); m(T_1859, 2); m(BEAT.flare.start, 2); m(T_BEHIND, 3); m(BEAT.aurora.start, 2); m(T_TELE, 2);
  m(BEAT.grid.start, 2); m(T_XF, 3); m(BEAT.sats.start, 2); m(T_EST, 1); m(T_TWIST - 0.1, 0); m(T_JULY, 2); m(T_IF, 1); m(T_HIT, 3); m(BEAT.outro.start, 1);
  c.push({ t: 0, type: 'rumble', dur: T_1859, gain: 0.15, fadeIn: 0.5 });
  c.push({ t: T_1859, type: 'whoosh', gain: 0.4 }, { t: T_1859 + 0.3, type: 'click', gain: 0.3 }, { t: T_1859 + 0.55, type: 'click', gain: 0.25 }, { t: T_NEXT, type: 'whoosh', gain: 0.35 });
  c.push({ t: T_FLASH, type: 'impact', gain: 0.6, shake: 0.3 }, { t: T_FLASH + 0.05, type: 'bell', gain: 0.25 }, { t: T_LIGHT, type: 'pop', gain: 0.35 });
  c.push({ t: T_BEHIND, type: 'riser', dur: BEAT.aurora.start - T_BEHIND, gain: 0.55 }, { t: T_BEHIND + 0.3, type: 'count', dur: BEAT.aurora.start - T_BEHIND - 0.6, gain: 0.16 });
  c.push({ t: BEAT.aurora.start, type: 'impact', gain: 0.8, shake: 0.6 }, { t: T_SQUASH, type: 'wobble', gain: 0.35 }, { t: T_AUR, type: 'riser', dur: T_CARIB - T_AUR + 0.3, gain: 0.25 });
  c.push({ t: T_TELE, type: 'whoosh', gain: 0.35 });
  for (let i = 0; i < 6; i++) c.push({ t: T_TELE + 0.2 + i * 0.22, type: 'click', gain: 0.3 });
  c.push({ t: T_SHOCK, type: 'zip', gain: 0.5, shake: 0.3 }, { t: T_SHOCK + 0.15, type: 'crack', gain: 0.35 });
  c.push({ t: T_PAPER, type: 'fire', dur: T_LINES - T_PAPER + 0.4, gain: 0.5 }, { t: T_PAPER + 0.1, type: 'zip', gain: 0.3 });
  for (let i = 0; i < 12; i++) c.push({ t: T_LINES + 0.3 + i * 0.25 + 0.08 * rnd(i, 3), type: 'click', gain: 0.25 });
  c.push({ t: T_GRID, type: 'rumble', dur: T_1989 - T_GRID, gain: 0.3, fadeIn: 0.5 }, { t: T_1989, type: 'whoosh', gain: 0.4 }, { t: T_COLL, type: 'down', gain: 0.5 });
  c.push({ t: T_CARR, type: 'riser', dur: T_XF - T_CARR, gain: 0.5 }, { t: T_XF, type: 'impact', gain: 0.9, shake: 0.8 }, { t: T_XF + 0.05, type: 'zip', gain: 0.5 }, { t: T_XF + 0.3, type: 'fire', dur: BEAT.sats.start - T_XF - 0.3, gain: 0.4 });
  c.push({ t: T_EACH, type: 'pop', gain: 0.35 });
  c.push({ t: BEAT.sats.start, type: 'whoosh', gain: 0.45 }, { t: T_2022, type: 'pop', gain: 0.35 });
  for (let i = 0; i < 8; i++) c.push({ t: T_MINOR + 0.2 + i * 0.3, type: 'tick', gain: 0.18, pan: rnd(i, 7) - 0.5 });
  c.push({ t: T_EST, type: 'whoosh', gain: 0.35 }, { t: T_EST + 0.5, type: 'down', gain: 0.55 });
  c.push({ t: T_TWIST, type: 'tear', gain: 0.4 }, { t: T_JULY + 0.3, type: 'impact', gain: 0.5 }, { t: T_JULY + 0.4, type: 'whoosh', gain: 0.5 });
  c.push({ t: T_IF, type: 'tear', gain: 0.3 }, { t: T_FIRE2, type: 'riser', dur: T_HIT - T_FIRE2, gain: 0.6 }, { t: T_HIT, type: 'impact', gain: 1.0, shake: 0.9 });
  c.push({ t: BEAT.outro.start, type: 'rumble', dur: 3, gain: 0.2, fadeIn: 0.3 });
  return c;
}

run({ shots, cues, hud, captionStyle: 'line', chunkMax: 7, lineMax: 30, captionY: 1335,
  fx: { ao: { radius: 0.35 }, bloom: { strength: 0.55, threshold: 1.0 } },
  captionsOff: t => t >= T_END });
