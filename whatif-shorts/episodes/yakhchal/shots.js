// CAPY BUILDS #1 "What if you needed ice in the desert, with no electricity?" A But → So build chain that ends in a real
// building: pool that freezes under a clear night sky, shade wall, ice pit with straw, stepped dome, sarooj, convection,
// then "You've built a yakhchal". One capybara in a hard hat; bright desert daylight; one number on screen at a time.
import { run, wt, BEAT, SCRIPT, ctx, project, W, H, clamp, lerp, prog, ease, rnd } from '/engine3d/core3d.js';
import { hudReady, ACCENT, vis, titleCard, counter, chip, endCard, flash, stamp } from '/engine3d/hud.js';
import { desertSet } from '/engine3d/build.js';

await hudReady;
const D = desertSet();
const TOP_CHIP = 300, RED = '#ff5a4f', ICE = '#9fe3ff', SUMMER = 1.25;
const io = (t, a, b) => ease.inOut(prog(t, a, b));

// ---------------------------------------------------------------- timeline
const T_BUT0 = wt('hook', 'But') - 0.1, T_40 = wt('hook', '40') - 0.1;
const T_POOL = BEAT.pool.start, T_FLOOD = wt('pool', 'flood') - 0.1, T_NIGHT = wt('pool', 'night'), T_SKY = wt('pool', 'The') - 0.05, T_PULL = wt('pool', 'pulls') - 0.1, T_UNTIL = wt('pool', 'until') - 0.05, T_FRZ = wt('pool', 'freezes');
const T_SHADE = BEAT.shade.start, T_MELT = wt('shade', 'melts') - 0.1, T_SO2 = wt('shade', 'So') - 0.1, T_BUILD = wt('shade', 'build'), T_SITS = wt('shade', 'and', 0) - 0.05;
const T_PIT = BEAT.pit.start, T_BREAK = wt('pit', 'break') - 0.05, T_BUT2 = wt('pit', 'But') - 0.1, T_SO3 = wt('pit', 'So') - 0.1, T_STACK = wt('pit', 'stack') - 0.1, T_END3 = wt('pit', 'between') + 0.4;
const T_DOME = BEAT.dome.start, T_SO4 = wt('dome', 'So') - 0.1, T_COVER = wt('dome', 'cover'), T_18 = wt('dome', '18') - 0.1, T_WALLS = wt('dome', 'walls') - 0.1;
const T_MORT = BEAT.mortar.start, T_SO5 = wt('mortar', 'So') - 0.1, T_SAR = wt('mortar', 'sarooj') - 0.05;
const ING = ['sand', 'clay', 'lime', 'ash', 'goat', 'egg'].map(w => wt('mortar', w) - 0.05), ING_NAME = ['SAND', 'CLAY', 'LIME', 'ASH', 'GOAT HAIR', 'EGG WHITES'];
const T_AIR = BEAT.air.start, T_HOT = wt('air', 'hottest') - 0.1, T_COLD = wt('air', 'cold') - 0.1;
const T_REV = BEAT.reveal.start, T_40B = wt('reveal', '40') - 0.1, T_STILL = wt('reveal', 'still') - 0.15, T_CONG = wt('reveal', 'Congratulations') - 0.05, T_BUILT = wt('reveal', "You've") - 0.1, T_2400 = wt('reveal', '2,400') - 0.1;
const T_END = BEAT.outro.start;
const mortarAt = t => ING.reduce((a, ti) => a + clamp((t - ti) / 0.22), 0);

// ---------------------------------------------------------------- 2D pieces
// wavy heat lines from a 3D point (dir -1 = upwards on screen, +1 = downwards)
function heat(p3, a, { color = '255,140,60', len = 170, dir = -1, t = 0, seed = 0 } = {}) {
  const p = project(p3); if (!p || a <= 0) return;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 7;
  const ph = (t * 1.2 + seed * 0.37) % 1;
  for (let k = 0; k < 2; k++) {
    const u = (ph + k * 0.5) % 1, y0 = p.y + dir * u * len * 0.6, al = a * Math.sin(Math.PI * u);
    ctx.strokeStyle = `rgba(${color},${0.9 * al})`; ctx.beginPath();
    for (let s = 0; s <= 1.001; s += 0.05) { const y = y0 + dir * s * len * 0.5, x = p.x + 12 * Math.sin(s * 9 + t * 6 + seed); s === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
    ctx.stroke();
  }
  ctx.restore();
}
function tag(p3, text, a, { dy = -60, color = '#fff', size = 34, bg = 'rgba(10,14,20,0.72)' } = {}) {
  const p = project(p3); if (!p || a <= 0) return;
  const s = 0.8 + 0.2 * ease.out(clamp(a * 1.4));
  ctx.save(); ctx.globalAlpha = a; ctx.font = `800 ${size}px Inter`; ctx.letterSpacing = '2px'; ctx.textAlign = 'center';
  const w = ctx.measureText(text).width + 30, x = clamp(p.x, w / 2 + 16, W - w / 2 - 16), y = p.y + dy;
  ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(-w / 2, -size * 0.98, w, size * 1.42, 14); ctx.fill();
  ctx.fillStyle = color; ctx.fillText(text, 0, 0); ctx.restore();
}
function tint(a, rgb) { if (a > 0) { ctx.fillStyle = `rgba(${rgb},${a})`; ctx.fillRect(0, 0, W, H); } }
function topScrim(a, h = 760) {
  if (a <= 0) return;
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, `rgba(6,10,20,${0.55 * a})`); g.addColorStop(0.6, `rgba(6,10,20,${0.25 * a})`); g.addColorStop(1, 'rgba(6,10,20,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, h);
}
const CS = 44;
const but = (text, t0, t1) => t => chip(t, { text: `BUT: ${text}`, t0, t1, y: TOP_CHIP, fill: RED, ink: '#fff', size: CS });
const so = (text, t0, t1) => t => chip(t, { text: `SO: ${text}`, t0, t1, y: TOP_CHIP, fill: ACCENT, size: CS });

// ---------------------------------------------------------------- shots
const C0 = { x: 0, z: 9.5, ry: 0 };
const POOL_Z = (D.POOL.z0 + D.POOL.z1) / 2, YX = D.yard.x, YZ = D.yard.z;
const face = (x, z, tx, tz) => Math.atan2(-(tz - z), tx - x);   // capybara yaw to look from (x,z) at (tx,tz)
const shots = [
  // hook: empty desert at noon, Capy trots in
  { id: 'h-wide', start: 0, set: D, punch: 0,
    state: t => ({ phase: 0.5, sunEl: SUMMER, poolOn: 0, capy: { x: lerp(-4, 1, prog(t, 0, T_BUT0)), z: 0, ry: 0, walk: t < T_BUT0 - 0.2 ? 1 : 0 } }),
    cam: { from: [10, 7, -20], to: [6.5, 3.6, -13], look: [0, 1.4, 0], fov: 40, handheld: 0.003, ease: 'out' } },
  { id: 'h-hot', start: () => T_BUT0, set: D,
    state: { phase: 0.5, sunEl: SUMMER, poolOn: 0, capy: { x: 1, z: 0, ry: 0.6, mood: 'alarmed', lookUp: 0.25 } },
    cam: { from: [4.6, 1.3, -5.6], to: [4.2, 1.35, -5.0], look: [1.4, 1.8, -0.3], fov: 40, handheld: 0.006 } },
  // pool: winter, flood a shallow pool, night falls, it freezes
  { id: 'p-dusk', start: bs('pool'), set: D, punch: 0,
    state: t => ({ phase: lerp(0.66, 0.9, io(t, T_POOL, T_NIGHT + 0.2)), poolOn: t > T_FLOOD ? 1 : 0, pool: 0, capy: { x: -4, z: 25.8, ry: Math.PI / 2 + 0.2 } }),
    cam: { from: [8, 4.5, 34], to: [6.5, 4, 32], look: [-1.5, 1.5, 19], fov: 44, handheld: 0.003 } },
  { id: 'p-night', start: () => T_SKY, set: D,
    state: t => ({ phase: 0.92, pool: io(t, T_UNTIL, T_FRZ + 0.5), capy: { x: -3, z: 26.2, ry: Math.PI / 2 + 0.3, lookUp: 0.35 } }),
    cam: { from: [-9, 2.4, 33], to: [-7, 2.2, 31], look: [3, 3.5, 18], fov: 46, handheld: 0.003 },
    draw(t) {
      const a = vis(t, T_PULL, T_FRZ + 0.2, 0.3, 0.3);
      [[-10, 20], [-4, 22], [2, 19.5], [8, 22.5], [13, 20.5], [-13, 23]].forEach(([x, z], i) => heat([x, 0.2, z], a, { color: '255,190,120', t, seed: i, len: 240 }));
    } },
  // shade: the noon sun melts it; a wall on the sunny side keeps the pool in shadow
  { id: 's-noon', start: bs('shade'), set: D, punch: 0,
    state: t => ({ phase: 0.5, pool: 1 - 0.65 * io(t, T_MELT, T_SO2 - 0.1), capy: { x: -3, z: 26.2, ry: Math.PI / 2, mood: 'alarmed' } }),
    cam: { from: [6, 4.5, 33], to: [5, 4, 31], look: [0, 1.2, 18], fov: 44, handheld: 0.004 },
    draw(t) { const a = vis(t, T_MELT, T_SO2, 0.2, 0.2); [[-8, 21], [0, 20], [8, 22]].forEach(([x, z], i) => heat([x, 0.2, z], a, { t, seed: i, len: 220 })); } },
  { id: 's-wall', start: () => T_SO2, set: D,
    state: t => ({ phase: lerp(0.44, 0.58, prog(t, T_SITS, BEAT.pit.start)), wall: ease.out(prog(t, T_BUILD - 0.1, T_BUILD + 1.4)), pool: lerp(0.35, 1, io(t, T_SITS, T_SITS + 1.4)), capy: { x: -3, z: 26.2, ry: Math.PI / 2, lookUp: 0.3 } }),
    cam: { from: [10, 38, 52], to: [8, 33, 47], look: [0, 0, 17], fov: 40, handheld: 0.002 } },
  // pit: break the ice before sunrise; you need it in summer; dig a pit, ice + straw in layers
  { id: 'k-dawn', start: bs('pit'), set: D, punch: 0,
    state: t => ({ phase: lerp(0.245, 0.27, prog(t, T_PIT, T_BUT2)), wall: 1, pool: 1, grid: io(t, T_BREAK, T_BREAK + 1.0), capy: { x: 1, y: 0.13, z: 21, ry: -0.4 } }),
    cam: { from: [4, 15, 33], to: [3, 12, 31], look: [0, 0, 21], fov: 40, handheld: 0.003 } },
  { id: 'k-summer', start: () => T_BUT2, set: D,
    state: { phase: 0.5, sunEl: SUMMER, wall: 1, pool: 1, grid: 1, capy: { x: 1, y: 0.13, z: 21, ry: -0.4, mood: 'alarmed', lookUp: 0.3 } },
    cam: { from: [7, 1.6, 27], to: [6.4, 1.6, 26], look: [1, 1.5, 21], fov: 42, handheld: 0.006 } },
  { id: 'k-pit', start: () => T_SO3, set: D,
    state: t => ({ phase: 0.42, wall: 1, pool: 1, grid: 1, pit: 1, fill: prog(t, T_STACK, T_END3 - 0.3), capy: { x: 7.2, z: -3.2, ry: face(7.2, -3.2, 0, 0) } }),
    cam: { from: [14, 17, -8], to: [11.5, 14, -6.5], look: [0, -3.5, 0], fov: 40, handheld: 0.003 } },
  // dome: the sun bakes everything; cover the pit with a stepped dome; 18 m tall, walls 2 m thick
  { id: 'd-bake', start: bs('dome'), set: D, punch: 0,
    state: { phase: 0.5, sunEl: SUMMER, wall: 1, pool: 1, grid: 1, pit: 1, fill: 1, capy: { x: 7.2, z: -3.2, ry: face(7.2, -3.2, 0, 0), mood: 'alarmed', lookUp: 0.35 } },
    cam: { from: [5, 2.6, 11], to: [4.6, 2.8, 10], look: [0, 3, -4], fov: 46, handheld: 0.005 },
    draw(t) { const a = vis(t, T_DOME + 0.3, T_SO4, 0.3, 0.2); [[-3, 0, 1], [2, 0, -1], [0, 0, 3]].forEach((p, i) => heat(p, a, { t, seed: i, len: 260 })); } },
  { id: 'd-build', start: () => T_SO4, set: D,
    state: t => ({ phase: 0.45, wall: 1, pool: 1, grid: 1, pit: 1, fill: 1, dome: prog(t, T_COVER, T_18 - 0.05), capy: { x: 13, z: -7, ry: face(13, -7, 0, 0), lookUp: 0.45 } }),
    cam: { from: [20, 4, -16], to: [36, 15, -30], look: [0, 8, 2], fov: 42, handheld: 0.003, ease: 'inOut' } },
  { id: 'd-cut', start: () => T_WALLS, set: D,
    state: { phase: 0.45, wall: 1, pool: 1, grid: 1, pit: 1, fill: 1, dome: 1, cut: 1 },
    cam: { from: [38, 6, 4], to: [34, 5.5, 3.5], look: [0, 5, 0], fov: 42, handheld: 0.003 },
    draw(t) { tag([6.4, 1.2, 6.4], '2 m THICK', vis(t, wt('dome', '2') - 0.05, BEAT.mortar.start, 0.2, 0.2), { dy: -70, color: ACCENT }); } },
  // mortar: plain mud lets heat creep in; sarooj (sand, clay, lime, ash, goat hair, egg whites)
  { id: 'm-mud', start: bs('mortar'), set: D, punch: 0,
    state: t => ({ phase: 0.5, sunEl: SUMMER, wall: 1, pool: 1, grid: 1, pit: 1, fill: 1, dome: 1, cut: 1, heatWall: io(t, wt('mortar', 'lets') - 0.1, T_SO5) }),
    cam: { from: [36, 6.5, 2], to: [33, 6, 1.6], look: [0, 5.5, 0], fov: 42, handheld: 0.004 },
    draw(t) {
      const a = vis(t, wt('mortar', 'mud') - 0.2, T_SO5, 0.3, 0.2), k = io(t, wt('mortar', 'lets') - 0.1, T_SO5);
      [[11, 1.5], [10.2, 4], [9.2, 6.5], [8, 9]].forEach(([r, y], i) => { const rr = lerp(r + 2, r - 1.6, k); for (const sz of [1, -1]) heat([rr * 0.707, y, sz * rr * 0.707], a, { t, seed: i + (sz > 0 ? 0 : 5), len: 120, dir: 1, color: '255,80,40' }); });
    } },
  { id: 'm-yard', start: () => T_SO5, set: D,
    state: t => ({ phase: 0.46, wall: 1, pool: 1, grid: 1, pit: 1, fill: 1, dome: 1, yard: 1, mortar: mortarAt(t), mix: io(t, ING[5] + 0.35, BEAT.air.start), capy: { x: YX - 0.3, z: YZ - 1.6, ry: -Math.PI / 2 + 0.15, mood: t > ING[5] ? 'happy' : 'calm', lookUp: 0.1 } }),
    cam: { from: [YX + 0.4, 7.2, YZ + 14], to: [YX + 0.2, 6.4, YZ + 12.5], look: [YX, 1.1, YZ + 0.6], fov: 40, handheld: 0.003 },
    draw(t) {
      ING.forEach((ti, i) => { const [x, , z] = D.ingAt(i); tag([x, 0.7, z], ING_NAME[i], vis(t, ti, BEAT.air.start, 0.15, 0.2), { dy: i % 2 ? 95 : -60, size: 30, color: i === 5 ? ACCENT : '#fff' }); });
    } },
  // air: hot air rises to the crown, cold air sinks onto the ice
  { id: 'a-air', start: bs('air'), set: D, punch: 0,
    state: t => ({ phase: 0.46, wall: 1, pool: 1, grid: 1, pit: 1, fill: 1, dome: 1, cut: 1, air: ease.out(prog(t, T_AIR, T_HOT)) }),
    cam: { from: [36, 8, 3], to: [32, 7.5, 2.5], look: [0, 5.5, 0], fov: 42, handheld: 0.003 },
    draw(t) {
      tag([2, 13, 0], 'HOT AIR RISES', vis(t, T_HOT + 0.4, T_REV, 0.2, 0.2), { color: '#ffb27a', dy: -40 });
      tag([3, -1.5, 0], 'COLD AIR SINKS', vis(t, T_COLD + 0.3, T_REV, 0.2, 0.2), { color: ICE, dy: 50 });
    } },
  // reveal: 40 °C outside, ice inside; Congratulations, you built a yakhchal
  { id: 'r-hot', start: bs('reveal'), set: D, punch: 0,
    state: { phase: 0.5, sunEl: SUMMER, wall: 1, pool: 0, grid: 0, pit: 1, fill: 1, dome: 1 },
    cam: { from: [30, 3.5, -30], to: [24, 5.5, -24], look: [0, 7.5, 3], fov: 42, handheld: 0.003 },
    draw(t) { const a = vis(t, T_40B, T_STILL, 0.2, 0.15); [[12, 0, -12], [16, 0, -8], [8, 0, -16]].forEach((p, i) => heat(p, a, { t, seed: i, len: 200 })); } },
  { id: 'r-ice', start: () => T_STILL, set: D,
    state: { phase: 0.5, sunEl: SUMMER, wall: 1, pool: 0, pit: 1, fill: 1, dome: 1, cut: 1, air: 0.5, capy: { x: 7, z: 1.2, ry: Math.PI + 0.2, mood: 'happy' } },
    cam: { from: [17.5, 4.4, 4.2], to: [16, 4.0, 3.6], look: [3.5, 0.6, 0.2], fov: 42, handheld: 0.003 } },
  { id: 'r-stamp', start: () => T_BUILT, set: D, punch: 0,
    state: { phase: 0.6, sunEl: SUMMER, wall: 1, pool: 0, pit: 1, fill: 1, dome: 1, capy: { x: 13, z: -7, ry: face(13, -7, 0, 0), mood: 'happy', lookUp: 0.3 } },
    cam: { from: [46, 28, -8], to: [32, 23, -34], look: [0, 6, 4], fov: 40, handheld: 0.002, ease: 'inOut' } },
  // outro: golden hour
  { id: 'outro', start: bs('outro'), set: D, punch: 0,
    state: { phase: 0.72, sunEl: SUMMER, wall: 1, pool: 0, pit: 1, fill: 1, dome: 1, capy: { x: 13, z: -7, ry: face(13, -7, 0, 0), mood: 'happy', lookUp: 0.3 } },
    cam: { from: [-14, 8, -40], to: [-11, 7, -35], look: [0, 7, 2], fov: 40, handheld: 0.002 } },
];
function bs(b, off = 0) { return () => BEAT[b].start + off; }

// ---------------------------------------------------------------- HUD
const chips = [
  but('IT\'S 40 °C OUT HERE', T_BUT0, T_POOL),
  so('WAIT FOR WINTER', T_POOL + 0.1, T_FLOOD - 0.05), so('FLOOD A SHALLOW POOL AT NIGHT', T_FLOOD, T_SKY - 0.05),
  t => chip(t, { text: 'A CLEAR, DRY SKY PULLS THE HEAT OUT', t0: T_SKY, t1: T_SHADE, y: TOP_CHIP, fill: ICE, size: CS }),
  but('THE NOON SUN MELTS IT', T_SHADE + 0.1, T_SO2 - 0.05), so('A TALL WALL ON THE SUNNY SIDE', T_SO2, T_SITS - 0.05),
  t => chip(t, { text: 'THE POOL STAYS IN SHADOW ALL DAY', t0: T_SITS, t1: T_PIT, y: TOP_CHIP, fill: ICE, size: CS }),
  t => chip(t, { text: 'BEFORE SUNRISE: CUT IT INTO BLOCKS', t0: T_PIT + 0.1, t1: T_BUT2 - 0.05, y: TOP_CHIP, fill: ICE, size: CS }),
  but('YOU NEED IT IN SUMMER', T_BUT2, T_SO3 - 0.05), so('A DEEP PIT', T_SO3, T_STACK - 0.05),
  t => chip(t, { text: 'ICE, STRAW, ICE, STRAW…', t0: T_STACK, t1: T_DOME, y: TOP_CHIP, fill: ICE, size: CS }),
  but('THE SUN BAKES EVERYTHING', T_DOME + 0.1, T_SO4 - 0.05), so('A GIANT DOME', T_SO4, T_18 - 0.05),
  but('PLAIN MUD LETS HEAT CREEP IN', T_MORT + 0.1, T_SO5 - 0.05), so('SAROOJ MORTAR', T_SO5, T_AIR),
  t => chip(t, { text: 'THE DOME SHAPE HELPS TOO', t0: T_AIR + 0.1, t1: T_HOT - 0.05, y: TOP_CHIP, fill: ACCENT, size: CS }),
];
function hud(t) {
  const ta = vis(t, 0, T_BUT0 - 0.05, 0, 0.25);
  topScrim(Math.max(ta, vis(t, T_BUT0, T_END, 0.2, 0.2) * 0.8));
  titleCard(t, { text: SCRIPT.titleCard, t0: 0, t1: T_BUT0 - 0.05, y: 360, size: 84, series: SCRIPT.series });
  chips.forEach(f => f(t));
  // heat tints (hook, summer, bake) and a cool tint at night
  tint(0.12 * vis(t, T_BUT0, T_POOL, 0.3, 0.3), '255,120,40');
  tint(0.1 * vis(t, T_BUT2, T_SO3, 0.2, 0.2), '255,120,40');
  tint(0.12 * vis(t, T_DOME, T_SO4, 0.3, 0.3), '255,120,40');
  // one number at a time
  counter(t, { label: 'OUTSIDE', value: 40 * ease.out(prog(t, T_40, T_40 + 0.6)), decimals: 0, unit: '°C', t0: T_40, t1: T_POOL, y: 600, size: 150, color: '#ffb27a' });
  counter(t, { label: 'TALL', value: 18 * ease.out(prog(t, T_18 - 0.1, T_18 + 0.5)), decimals: 0, unit: 'm', t0: T_18 - 0.1, t1: T_WALLS - 0.05, y: 600, size: 150 });
  counter(t, { label: 'OUTSIDE', value: 40, decimals: 0, unit: '°C', t0: T_40B, t1: T_STILL - 0.05, y: 600, size: 150, color: '#ffb27a' });
  chip(t, { text: 'AND YOU STILL HAVE ICE', t0: T_STILL, t1: T_BUILT - 0.05, y: TOP_CHIP, fill: ICE, size: CS });
  stamp(t, { text: 'YAKHCHAL', t0: T_BUILT + 0.15, t1: T_2400 - 0.05, y: 640, size: 110, sub: 'PERSIAN ICE HOUSE' });
  counter(t, { label: 'BUILT IN PERSIA ABOUT', value: '2,400', decimals: 0, unit: 'YEARS AGO', t0: T_2400, t1: T_END, y: 620, size: 140 });
  flash(t, T_FRZ, 0.3, '220,245,255', 0.45);
  flash(t, T_CONG, 0.35, '255,255,255', 0.5);
  endCard(t, { t0: T_END, ...SCRIPT.endCard, follow: true });
}

// ---------------------------------------------------------------- sound
function cues() {
  const c = [];
  const m = (t, level, o = {}) => c.push({ t, type: 'music', level, ...o });
  m(0, 1, { mood: 'curious', bpm: 100 }); m(T_POOL, 2); m(T_SHADE, 2); m(T_PIT, 2); m(T_DOME, 3); m(T_MORT, 2); m(T_AIR, 2); m(T_CONG - 0.6, 0); m(T_CONG, 3); m(T_END, 1);
  const beatSfx = [T_POOL, T_SHADE, T_PIT, T_DOME, T_MORT, T_AIR, T_REV];
  beatSfx.forEach(t => c.push({ t, type: 'whoosh', gain: 0.35 }));
  [T_BUT0, T_SHADE + 0.1, T_BUT2, T_DOME + 0.1, T_MORT + 0.1].forEach(t => c.push({ t, type: 'down', gain: 0.3 }));
  [T_POOL + 0.1, T_SO2, T_SO3, T_SO4, T_SO5].forEach(t => c.push({ t, type: 'ping', gain: 0.3 }));
  c.push({ t: T_40, type: 'count', dur: 0.6, gain: 0.15 }, { t: T_40 + 0.6, type: 'pop', gain: 0.35 });
  c.push({ t: T_FLOOD, type: 'bubbles', dur: 1.4, gain: 0.35 }, { t: T_FRZ, type: 'crack', gain: 0.5 });
  c.push({ t: T_MELT, type: 'bubbles', dur: 1.2, gain: 0.3 }, { t: T_BUILD - 0.1, type: 'rumble', dur: 1.6, gain: 0.5 }, { t: T_BUILD + 1.3, type: 'impact', gain: 0.35, shake: 0.2 });
  c.push({ t: T_BREAK, type: 'crack', gain: 0.4 }, { t: T_BREAK + 0.45, type: 'crack', gain: 0.3 });
  for (let i = 0; i < 6; i++) c.push({ t: T_STACK + i * ((T_END3 - 0.3 - T_STACK) / 6), type: 'click', gain: 0.25 });
  c.push({ t: T_COVER, type: 'rumble', dur: T_18 - T_COVER, gain: 0.5 }, { t: T_18 - 0.1, type: 'count', dur: 0.6, gain: 0.15 }, { t: T_18 + 0.5, type: 'pop', gain: 0.35 });
  c.push({ t: T_WALLS, type: 'zip', gain: 0.3 });
  ING.forEach(t => c.push({ t, type: 'pop', gain: 0.3 }));
  c.push({ t: ING[5] + 0.35, type: 'bubbles', dur: 0.9, gain: 0.25 });
  c.push({ t: T_HOT, type: 'riser', dur: 1.2, gain: 0.25 }, { t: T_COLD, type: 'down', gain: 0.3 });
  c.push({ t: T_40B, type: 'pop', gain: 0.3 }, { t: T_STILL, type: 'ping', gain: 0.35 });
  c.push({ t: T_CONG - 1.2, type: 'riser', dur: 1.1, gain: 0.35 }, { t: T_BUILT + 0.15, type: 'impact', gain: 0.55, shake: 0.35 }, { t: T_BUILT + 0.3, type: 'bell', gain: 0.35 });
  c.push({ t: T_2400, type: 'pop', gain: 0.35 });
  return c;
}

run({ shots, cues, hud, captionStyle: 'pop', captionHi: true, chunkMax: 3, captionY: 1390, captionSize: 70,
  fx: { ao: { radius: 0.6 }, bloom: { strength: 0.35, threshold: 1.05 } },
  captionsOff: t => t >= T_END });
