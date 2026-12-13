// CAPY BUILDS #3 "What if you had to stop the sea without blocking a single ship?" But → So chain: a wall blocks ships →
// a gate that opens is 360 m wide → two hollow 210 m gates parked in dry docks → too heavy to push: flood the docks so they
// float → they swing out on 10 m ball joints and meet → a gap underneath: fill them, they sink and seal → a computer
// decides at a 3 m forecast → the Maeslantkering; Dec 2023, first automatic closure, Rotterdam dry.
import { run, wt, BEAT, SCRIPT, ctx, project, W, H, clamp, lerp, prog, ease } from '/engine3d/core3d.js';
import { hudReady, ACCENT, vis, titleCard, counter, chip, endCard, flash, stamp } from '/engine3d/hud.js';
import { barrierSet } from '/engine3d/build.js';

await hudReady;
const B = barrierSet();
const TOP_CHIP = 300, RED = '#ff5a4f', SEA = '#9fe3ff', CS = 44;
const io = (t, a, b) => ease.inOut(prog(t, a, b));
const bs = b => () => BEAT[b].start;
const face = (x, z, tx, tz) => Math.atan2(-(tz - z), tx - x);
const K = B.BANK;

// ---------------------------------------------------------------- timeline
const T_SO0 = wt('hook', 'So') - 0.1, T_WALL = wt('hook', 'wall') - 0.2, T_BUT0 = wt('hook', 'But') - 0.1, T_PORT = wt('hook', "Europe's") - 0.1, T_SHIPS = wt('hook', 'ships') - 0.1;
const T_GATE = BEAT.gate.start, T_OPENS = wt('gate', 'opens') - 0.2, T_BUT1 = wt('gate', 'But') - 0.1, T_360 = wt('gate', '360') - 0.1;
const T_DOCKS = BEAT.docks.start, T_TWO = wt('docks', 'two') - 0.1, T_210 = wt('docks', '210') - 0.1, T_PARK = wt('docks', 'park') - 0.1, T_OUT = wt('docks', 'out') - 0.1;
const T_FLOAT = BEAT.float.start, T_SO3 = wt('float', 'So') - 0.1, T_STORM = wt('float', 'storm') - 0.1, T_FLOOD = wt('float', 'flood') - 0.1, T_FL = wt('float', 'hollow') - 0.1;
const T_JOINTS = BEAT.joints.start, T_SWING = wt('joints', 'swing') - 0.1, T_10 = wt('joints', '10') - 0.1, T_680 = wt('joints', '680') - 0.1, T_HIPS = wt('joints', 'like') - 0.1, T_MEET = wt('joints', 'meet') - 0.2, T_MID = wt('joints', 'middle') + 0.3;
const T_SINK = BEAT.sink.start, T_GAP = wt('sink', 'gap') - 0.1, T_SO5 = wt('sink', 'So') - 0.1, T_FILL = wt('sink', 'fill') - 0.1, T_SINKW = wt('sink', 'sink') - 0.1, T_SEAL = wt('sink', 'seal') - 0.1;
const T_WHEN = wt('sink', 'When') - 0.1, T_PUMP = wt('sink', 'pump') - 0.1, T_HOME = wt('sink', 'home') + 0.2;
const T_COMP = BEAT.computer.start, T_SO6 = wt('computer', 'So') - 0.1, T_DECIDE = wt('computer', 'decides') - 0.1, T_3 = wt('computer', '3') - 0.1, T_CLOSES = wt('computer', 'closes') - 0.1;
const T_REV = BEAT.reveal.start, T_BUILT = wt('reveal', "You've") - 0.1, T_DEC = wt('reveal', 'December') - 0.1, T_DRY = wt('reveal', 'Rotterdam') - 0.1;
const T_END = BEAT.outro.start;

// gate motion over the whole film
const closeAt = t => t < T_SINK ? io(t, T_SWING, T_MID) : t < T_WHEN ? 1 : t < T_COMP ? 1 - io(t, T_PUMP + 0.5, T_COMP - 0.1) : io(t, T_CLOSES, T_REV + 0.6);
const floatAt = t => t < T_SO3 ? 0 : t < T_COMP ? io(t, T_FL, T_FL + 0.7) : 1;
const sinkAt = t => t < T_SINK ? 0 : t < T_WHEN ? io(t, T_SINKW - 0.2, T_SEAL + 0.2) : t < T_COMP ? 1 - io(t, T_PUMP, T_PUMP + 0.6) : io(t, T_REV + 0.4, T_REV + 1.4);
const dockAt = t => t < T_FLOOD ? 0 : io(t, T_FLOOD, T_FL + 0.2);
const gs = t => ({ gates: 1, close: closeAt(t), float: floatAt(t), sink: sinkAt(t), dock: dockAt(t) });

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
// dimension line between two 3D points with end ticks
function dim(p0, p1, a, k = 1) {
  const A0 = project(p0), B0 = project(p1); if (!A0 || !B0 || a <= 0) return;
  const mx = (A0.x + B0.x) / 2, my = (A0.y + B0.y) / 2, ax = lerp(mx, A0.x, k), ay = lerp(my, A0.y, k), bx = lerp(mx, B0.x, k), by = lerp(my, B0.y, k);
  const ang = Math.atan2(by - ay, bx - ax), nx = -Math.sin(ang) * 22, ny = Math.cos(ang) * 22;
  ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = ACCENT; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 10;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.moveTo(ax - nx, ay - ny); ctx.lineTo(ax + nx, ay + ny); ctx.moveTo(bx - nx, by - ny); ctx.lineTo(bx + nx, by + ny); ctx.stroke(); ctx.restore();
}
// the decision computer: a terminal that types its rule
function terminal(t, t0, t1) {
  const a = vis(t, t0, t1, 0.25, 0.25); if (a <= 0) return;
  const x = 120, y = 430, w = W - 240, h = 330;
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(8,16,14,0.9)'; ctx.strokeStyle = '#3ddc84'; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(x, y, w, h, 22); ctx.fill(); ctx.stroke();
  const lines = [['> SEA LEVEL FORECAST', t0 + 0.1], ['  ROTTERDAM: +3.0 m', T_3], ['> DECISION: CLOSE', T_CLOSES], ['  NO HUMAN NEEDED', T_CLOSES + 0.5]];
  ctx.font = '700 46px ui-monospace, "DejaVu Sans Mono", monospace'; ctx.textBaseline = 'top';
  lines.forEach(([s, ts], i) => { if (t < ts) return; const n = Math.floor(clamp((t - ts) / 0.6) * s.length); ctx.fillStyle = i === 1 ? ACCENT : i === 2 ? '#ff8a80' : '#3ddc84'; ctx.fillText(s.slice(0, n) + ((t - ts) % 0.5 < 0.25 && n < s.length ? '█' : ''), x + 40, y + 40 + i * 66); });
  ctx.restore();
}
function zzz(t, p3) {
  const p = project(p3); if (!p) return;
  ctx.save(); ctx.font = '800 54px Inter'; ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 6;
  for (let k = 0; k < 3; k++) { const u = (t * 0.6 + k / 3) % 1; ctx.globalAlpha = Math.sin(Math.PI * u); const x = p.x + 40 + u * 90, y = p.y - 40 - u * 160;
    ctx.font = `800 ${40 + 30 * u}px Inter`; ctx.strokeText('z', x, y); ctx.fillText('z', x, y); }
  ctx.restore();
}
// cross-section: a floating gate leaves a gap; filled with water it sinks onto the sill and seals
function section(t, t0, t1) {
  const a = vis(t, t0, t1, 0.3, 0.25); if (a <= 0) return;
  const x0 = 80, w = W - 160, y0 = 420, h = 600, bedY = y0 + h - 80, m = 17;   // px per metre
  const sinkK = ease.inOut(prog(t, T_SINKW - 0.2, T_SEAL + 0.2)), fillK = prog(t, T_FILL, T_SEAL), flowK = 1 - prog(t, T_SINKW, T_SEAL);
  const seaY = bedY - 19 * m, cityY = bedY - lerp(18.2, 16.4, sinkK) * m, gx = x0 + w / 2, gw = 64, gh = 22 * m, gBot = bedY - 3 * m * (1 - sinkK);
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(10,16,28,0.9)'; ctx.beginPath(); ctx.roundRect(x0, y0, w, h, 26); ctx.fill(); ctx.clip();
  ctx.fillStyle = '#7fb6d8'; ctx.fillRect(x0, y0, w, h);                          // sky
  ctx.fillStyle = '#2d6f93'; ctx.fillRect(x0, seaY, gx - x0, bedY - seaY); ctx.fillRect(gx, cityY, x0 + w - gx, bedY - cityY);
  ctx.fillStyle = '#6f6450'; ctx.fillRect(x0, bedY, w, h);                       // riverbed + sill
  ctx.fillStyle = '#9c9a92'; ctx.fillRect(gx - 70, bedY - 6, 140, 10);
  // water rushing under the gap
  ctx.strokeStyle = `rgba(190,235,255,${0.95 * flowK})`; ctx.lineWidth = 7; ctx.lineCap = 'round';
  for (let k = 0; k < 7; k++) { const u = (t * 0.8 + k / 7) % 1, x = lerp(gx - 320, gx + 320, u), y = bedY - 1.5 * m * (1 - sinkK) - 2;
    ctx.globalAlpha = a * Math.sin(Math.PI * u); ctx.beginPath(); ctx.moveTo(x - 18, y - 12); ctx.lineTo(x, y); ctx.lineTo(x - 18, y + 12); ctx.stroke(); }
  ctx.globalAlpha = a;
  // the gate: hollow box, filling with water, red band near the top
  ctx.fillStyle = '#f1f1ec'; ctx.fillRect(gx - gw / 2, gBot - gh, gw, gh);
  ctx.fillStyle = '#2d6f93'; ctx.fillRect(gx - gw / 2 + 8, gBot - 8 - (gh - 16) * fillK, gw - 16, (gh - 16) * fillK);
  ctx.fillStyle = '#d8332b'; ctx.fillRect(gx - gw / 2, gBot - gh + 30, gw, 12);
  ctx.font = '800 40px Inter'; ctx.letterSpacing = '3px'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.fillText('SEA', x0 + 140, seaY - 26); ctx.fillText('RIVER', x0 + w - 150, cityY - 26);
  if (flowK > 0.05 && t < T_SINKW + 0.3) { ctx.fillStyle = RED; ctx.fillText('GAP', gx + 150, bedY - 70); }
  if (t > T_SEAL) { ctx.globalAlpha = a * clamp((t - T_SEAL) / 0.3); ctx.fillStyle = ACCENT; ctx.fillText('SEALED', gx + 170, bedY - 70); }
  ctx.restore();
}
function tint(a, rgb) { if (a > 0) { ctx.fillStyle = `rgba(${rgb},${a})`; ctx.fillRect(0, 0, W, H); } }
function topScrim(a, h = 760) {
  if (a <= 0) return;
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, `rgba(6,10,20,${0.5 * a})`); g.addColorStop(0.6, `rgba(6,10,20,${0.22 * a})`); g.addColorStop(1, 'rgba(6,10,20,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, h);
}

// ---------------------------------------------------------------- shots
// north gate's inner end cap when parked, and the direction into the dock's dry pocket behind it
const CAP = [237 * Math.cos(128.6 * Math.PI / 180), B.PZ + 237 * Math.sin(128.6 * Math.PI / 180)], CAPD = [Math.sin(128.6 * Math.PI / 180), -Math.cos(128.6 * Math.PI / 180)];
const shots = [
  // hook: a storm floods the city; a wall across the river; but ships need to get through
  { id: 'h-flood', start: 0, set: B, punch: 0,
    state: t => ({ gates: 0, storm: 1, sea: 3.6 + 4 * io(t, 0, T_SO0 - 0.3), city: 3.6 + 4 * io(t, 0, T_SO0 - 0.3), focus: [2300, 300], rainAt: [1900, 60, 250] }),
    cam: { from: [1720, 64, 110], to: [1760, 58, 120], look: [2700, 30, 300], fov: 44, handheld: 0.004 } },
  { id: 'h-wall', start: () => T_SO0, set: B,
    state: t => ({ gates: 0, wall: ease.out(prog(t, T_WALL, T_WALL + 0.9)), focus: [-420, 0] }),
    cam: { from: [-160, 70, 380], to: [-200, 60, 340], look: [-420, -4, 0], fov: 42, handheld: 0.003 } },
  { id: 'h-ship', start: () => T_BUT0, set: B,
    state: t => ({ gates: 0, wall: 1, ship: { x: lerp(-1000, -570, ease.out(prog(t, T_BUT0 - 0.6, T_SHIPS + 0.4))) }, focus: [-560, 0], capy: null }),
    cam: { from: [-860, 40, 190], to: [-820, 34, 170], look: [-520, 8, 0], fov: 42, handheld: 0.004 } },
  // gate: a gate that opens; but the river is 360 m wide
  { id: 'g-doors', start: bs('gate'), set: B, punch: 0,
    state: t => ({ gates: 0, wall: 1, doors: io(t, T_OPENS, T_BUT1), ship: { x: -570 }, focus: [-420, 0] }),
    cam: { from: [-640, 70, 230], to: [-620, 66, 215], look: [-420, 0, 0], fov: 42, handheld: 0.003 } },
  { id: 'g-wide', start: () => T_BUT1, set: B,
    state: { gates: 0, wall: 1, doors: 1, ship: { x: -570 }, focus: [-420, 0] },
    cam: { from: [-430, 360, 640], to: [-430, 380, 680], look: [-420, 0, 0], fov: 40, handheld: 0.002 },
    draw(t) { dim([-380, K + 2, 180], [-380, K + 2, -180], vis(t, T_360 - 0.2, T_DOCKS, 0.2, 0.2), ease.out(prog(t, T_360 - 0.2, T_360 + 0.4))); } },
  // docks: two hollow gates, 210 m each, parked in dry docks on the banks, out of the ships' way
  { id: 'd-docks', start: bs('docks'), set: B, punch: 0,
    state: t => ({ gates: prog(t, T_TWO, T_TWO + 0.8), ship: t > T_OUT - 1 ? { x: lerp(-900, 150, io(t, T_OUT - 1, T_FLOAT + 0.5)) } : null, focus: [-150, 0] }),
    cam: { from: [-170, 430, 780], to: [-170, 400, 720], look: [-170, 0, 40], fov: 40, handheld: 0.002 },
    draw(t) { tag([-190, 12, -300], 'DRY DOCK', vis(t, T_PARK + 0.2, T_FLOAT, 0.2, 0.2), { size: 34 }); } },
  // float: far too heavy to push → flood the docks, the hollow gates float
  { id: 'f-heavy', start: bs('float'), set: B, punch: 0,
    state: t => ({ gates: 1, focus: [-146, 372], capy: { x: CAP[0] + 3.4 * CAPD[0], y: B.BED, z: CAP[1] + 3.4 * CAPD[1], s: 1.8, ry: face(CAP[0] + CAPD[0], CAP[1] + CAPD[1], CAP[0], CAP[1]), mood: 'alarmed', walk: 0.9 } }),
    cam: { from: [CAP[0] + 24 * CAPD[0], -11, CAP[1] + 24 * CAPD[1]], to: [CAP[0] + 22 * CAPD[0], -12, CAP[1] + 22 * CAPD[1]], look: [CAP[0] + 2 * CAPD[0], -9.2, CAP[1] + 2 * CAPD[1]], fov: 62, handheld: 0.005 } },
  { id: 'f-flood', start: () => T_SO3, set: B,
    state: t => ({ ...gs(t), storm: 0.5 * io(t, T_STORM, T_FL), sea: 1.5 * io(t, T_STORM, T_FL), focus: [-180, 260] }),
    cam: { from: [-81, 30, 409], to: [-86, 26, 406], look: [-182, -6, 338], fov: 44, handheld: 0.003 } },
  // joints: swing out on 10 m ball joints (680 t each), like giant hips, and meet in the middle
  { id: 'j-ball', start: bs('joints'), set: B, punch: 0,
    state: t => ({ ...gs(t), storm: 0.5, sea: 1.5, focus: [0, 186], capy: { x: 3, y: 7, z: 176.5, s: 1.6, ry: face(3, 176.5, 0, 186), mood: 'calm', lookUp: 0.5 } }),
    cam: { from: [26, 12, 160], to: [22, 11, 164], look: [-4, 7, 186], fov: 44, handheld: 0.003 } },
  { id: 'j-meet', start: () => T_HIPS + 0.6, set: B,
    state: t => ({ ...gs(t), storm: 0.5, sea: 1.5, focus: [-150, 0] }),
    cam: { from: [-160, 470, 690], to: [-160, 440, 650], look: [-170, 0, 0], fov: 40, handheld: 0.002 } },
  // sink: a gap underneath → fill them: they sink and seal → after the storm, pump out and float home
  { id: 's-gap', start: bs('sink'), set: B, punch: 0,
    state: t => ({ ...gs(t), storm: 0.6, sea: 1.5, focus: [-150, 0] }),
    cam: { from: [-330, 300, -420], to: [-320, 280, -400], look: [-170, 0, 0], fov: 40, handheld: 0.002 },
    draw(t) { section(t, T_SINK + 0.1, T_WHEN); } },
  { id: 's-home', start: () => T_WHEN, set: B,
    state: t => ({ ...gs(t), storm: 0.6 * (1 - io(t, T_WHEN, T_PUMP)), sea: 1.5 * (1 - io(t, T_WHEN, T_PUMP)), focus: [-150, 0] }),
    cam: { from: [-160, 440, 650], to: [-160, 470, 700], look: [-170, 0, 0], fov: 40, handheld: 0.002 } },
  // computer: a tired human might wait too long → a computer decides at a 3 m forecast and closes it by itself
  { id: 'c-tired', start: bs('computer'), set: B, punch: 0,
    state: t => ({ ...gs(t), storm: 0.4, sea: 1.2, focus: [0, 186], capy: { x: 20, z: 214, ry: face(20, 214, 60, 160), mood: 'sleepy' } }),
    cam: { from: [36, 5.5, 206], to: [34, 5.2, 207], look: [21.5, 5.2, 213], fov: 40, handheld: 0.003 },
    draw(t) { zzz(t, [21.2, 6.6, 213.2]); } },
  { id: 'c-comp', start: () => T_SO6, set: B,
    state: t => ({ ...gs(t), storm: 0.4 + 0.6 * io(t, T_SO6, T_REV), sea: 1.2 + 1.8 * io(t, T_SO6, T_REV), focus: [-150, 0] }),
    cam: { from: [380, 150, -320], to: [340, 140, -290], look: [-150, 0, 0], fov: 40, handheld: 0.003 } },
  // reveal: the Maeslantkering; Dec 2023 it closed by itself for the first time; Rotterdam stayed dry
  { id: 'r-stamp', start: bs('reveal'), set: B, punch: 0,
    state: t => ({ ...gs(t), storm: 1, sea: 3, city: 0.3, focus: [-150, 0] }),
    cam: { from: [140, 120, -420], to: [100, 110, -380], look: [-170, 0, 0], fov: 40, handheld: 0.003, ease: 'inOut' } },
  { id: 'r-dry', start: () => T_DEC, set: B,
    state: t => ({ ...gs(t), storm: 1, sea: 3, city: 0.3, focus: [-150, 0], capy: { x: -150.6, y: B.BED + 22, z: 3, ry: face(-150.6, 3, -133, 14), mood: 'happy' } }),
    cam: { from: [-131, 8.5, 15], to: [-134, 8, 13], look: [-150, 5, 2], fov: 44, handheld: 0.004 } },
  // outro: the storm has passed
  { id: 'outro', start: bs('outro'), set: B, punch: 0,
    state: { gates: 1, storm: 0.15, sea: 0.3, ship: { x: -200 }, focus: [-150, 0] },
    cam: { from: [300, 160, -360], to: [280, 150, -330], look: [-170, 0, 0], fov: 40, handheld: 0.002 } },
];

// ---------------------------------------------------------------- HUD
const ch = (text, t0, t1, fill = ACCENT, ink) => t => chip(t, { text, t0, t1, y: TOP_CHIP, fill, ink, size: CS });
const but = (text, t0, t1) => ch(`BUT: ${text}`, t0, t1, RED, '#fff'), so = (text, t0, t1) => ch(`SO: ${text}`, t0, t1);
const chips = [
  so('A WALL ACROSS THE RIVER', T_SO0, T_BUT0 - 0.05), but('SHIPS NEED TO GET THROUGH', T_BUT0, T_PORT - 0.05), ch('EUROPE\'S BIGGEST PORT', T_PORT, T_GATE, SEA),
  so('A GATE THAT OPENS', T_GATE + 0.1, T_BUT1 - 0.05), but('THE RIVER IS 360 m WIDE', T_BUT1, T_DOCKS),
  so('TWO HOLLOW GATES IN DRY DOCKS', T_DOCKS + 0.1, T_FLOAT),
  but('FAR TOO HEAVY TO PUSH', T_FLOAT + 0.1, T_SO3 - 0.05), so('FLOOD THE DOCKS: THEY FLOAT', T_SO3, T_JOINTS),
  ch('THEY SWING OUT ON BALL JOINTS', T_SWING, T_HIPS - 0.05, SEA), ch('LIKE GIANT HIPS', T_HIPS, T_SINK, SEA),
  but('A GAP UNDERNEATH', T_SINK + 0.1, T_SO5 - 0.05), so('FILL THEM: THEY SINK AND SEAL', T_SO5, T_WHEN - 0.05), ch('STORM OVER: PUMP OUT, FLOAT HOME', T_WHEN, T_COMP, SEA),
  but('A TIRED HUMAN MIGHT WAIT TOO LONG', T_COMP + 0.1, T_SO6 - 0.05), so('A COMPUTER DECIDES', T_SO6, T_REV),
];
function hud(t) {
  topScrim(Math.max(vis(t, 0, T_SO0, 0, 0.25), vis(t, T_SO0, T_END, 0.2, 0.2) * 0.8));
  titleCard(t, { text: SCRIPT.titleCard, t0: 0, t1: T_SO0 - 0.05, y: 360, size: 84, series: SCRIPT.series });
  chips.forEach(f => f(t));
  counter(t, { label: 'RIVER WIDTH', value: 360 * ease.out(prog(t, T_360, T_360 + 0.6)), decimals: 0, unit: 'm', t0: T_360, t1: T_DOCKS, y: 600, size: 150 });
  counter(t, { label: 'EACH GATE', value: 210 * ease.out(prog(t, T_210, T_210 + 0.6)), decimals: 0, unit: 'm', t0: T_210, t1: T_PARK - 0.05, y: 600, size: 150 });
  counter(t, { label: 'BALL JOINT', value: '10', unit: 'm WIDE', t0: T_10, t1: T_680 - 0.05, y: 600, size: 150 });
  counter(t, { label: 'EACH JOINT WEIGHS', value: 680 * ease.out(prog(t, T_680, T_680 + 0.6)), decimals: 0, unit: 'TONNES', t0: T_680, t1: T_HIPS - 0.05, y: 600, size: 150 });
  terminal(t, T_DECIDE, T_REV);
  stamp(t, { text: 'MAESLANTKERING', t0: T_BUILT + 0.15, t1: T_DEC - 0.05, y: 640, size: 92, sub: 'ROTTERDAM, NETHERLANDS' });
  counter(t, { label: 'FIRST CLOSURE ALL BY ITSELF', value: 'DEC 2023', unit: '', t0: T_DEC, t1: T_DRY - 0.05, y: 600, size: 120 });
  chip(t, { text: 'ROTTERDAM STAYED DRY', t0: T_DRY, t1: T_END, y: TOP_CHIP, fill: ACCENT, size: CS });
  tint(0.1 * vis(t, 0, T_SO0, 0, 0.3), '40,60,90');
  flash(t, wt('reveal', 'Congratulations') - 0.05, 0.35, '255,255,255', 0.5);
  endCard(t, { t0: T_END, ...SCRIPT.endCard, follow: true });
}

// ---------------------------------------------------------------- sound
function cues() {
  const c = [];
  const m = (t, level, o = {}) => c.push({ t, type: 'music', level, ...o });
  m(0, 2, { mood: 'tense', bpm: 100 }); m(T_SO0, 1); m(T_GATE, 2); m(T_DOCKS, 2); m(T_FLOAT, 2); m(T_JOINTS, 3); m(T_SINK, 2); m(T_COMP, 2); m(T_REV - 0.6, 0); m(T_REV, 3); m(T_END, 1);
  c.push({ t: 0, type: 'rain', dur: T_SO0 + 0.2, gain: 0.7 }, { t: 0.3, type: 'waves', dur: T_SO0, gain: 0.5 });
  [T_GATE, T_DOCKS, T_FLOAT, T_JOINTS, T_SINK, T_COMP, T_REV].forEach(t => c.push({ t, type: 'whoosh', gain: 0.35 }));
  [T_BUT0, T_BUT1, T_FLOAT + 0.1, T_SINK + 0.1, T_COMP + 0.1].forEach(t => c.push({ t, type: 'down', gain: 0.3 }));
  [T_SO0, T_GATE + 0.1, T_DOCKS + 0.1, T_SO3, T_SO5, T_SO6].forEach(t => c.push({ t, type: 'ping', gain: 0.3 }));
  c.push({ t: T_WALL, type: 'rumble', dur: 1.0, gain: 0.45 }, { t: T_WALL + 0.9, type: 'impact', gain: 0.4, shake: 0.2 });
  c.push({ t: T_BUT0 - 0.6, type: 'waves', dur: 4, gain: 0.35 }, { t: T_SHIPS + 0.4, type: 'impact', gain: 0.3 });
  c.push({ t: T_OPENS, type: 'rumble', dur: 1.2, gain: 0.35 }, { t: T_360, type: 'count', dur: 0.6, gain: 0.15 }, { t: T_360 + 0.6, type: 'pop', gain: 0.35 });
  c.push({ t: T_TWO, type: 'pop', gain: 0.35 }, { t: T_210, type: 'count', dur: 0.6, gain: 0.15 }, { t: T_210 + 0.6, type: 'pop', gain: 0.35 });
  c.push({ t: T_FLOAT + 0.4, type: 'wobble', gain: 0.35 }, { t: T_STORM, type: 'rain', dur: T_SINK - T_STORM, gain: 0.45, fadeIn: 0.6 }, { t: T_FLOOD, type: 'bubbles', dur: 1.8, gain: 0.45 });
  c.push({ t: T_SWING, type: 'rumble', dur: T_MID - T_SWING, gain: 0.4 }, { t: T_10, type: 'pop', gain: 0.3 }, { t: T_680, type: 'count', dur: 0.6, gain: 0.15 }, { t: T_MID - 0.2, type: 'impact', gain: 0.4, shake: 0.2 });
  c.push({ t: T_GAP, type: 'bubbles', dur: 1.4, gain: 0.4 }, { t: T_FILL, type: 'bubbles', dur: 2.0, gain: 0.4 }, { t: T_SEAL, type: 'impact', gain: 0.45, shake: 0.25 }, { t: T_PUMP, type: 'bubbles', dur: 1.2, gain: 0.35 });
  c.push({ t: T_DECIDE, type: 'tick', gain: 0.25 }, { t: T_3, type: 'ping', gain: 0.3 }, { t: T_CLOSES, type: 'click', gain: 0.35 }, { t: T_CLOSES + 0.2, type: 'rumble', dur: 1.4, gain: 0.35 });
  c.push({ t: T_REV - 1.1, type: 'riser', dur: 1.0, gain: 0.35 }, { t: T_BUILT + 0.15, type: 'impact', gain: 0.55, shake: 0.35 }, { t: T_BUILT + 0.3, type: 'bell', gain: 0.35 });
  c.push({ t: T_REV, type: 'rain', dur: T_END - T_REV, gain: 0.45, fadeIn: 0.4 }, { t: T_REV, type: 'waves', dur: T_END - T_REV, gain: 0.5 }, { t: T_DEC, type: 'pop', gain: 0.35 });
  return c;
}

run({ shots, cues, hud, captionStyle: 'pop', captionHi: true, chunkMax: 3, captionY: 1390, captionSize: 70,
  fx: { ao: { radius: 3 }, bloom: { strength: 0.3, threshold: 1.05 } },
  captionsOff: t => t >= T_END });
