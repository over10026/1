// "What if friction vanished for 5 seconds?" House style: low-poly 3D sets, serif HUD, one-line subtitles.
// Every shot is keyed to a spoken word, so the cut list follows whatever voiceover is aligned.
import { run, wt, BEAT, SCRIPT, camera, project, place, ctx, W, H, clamp, lerp, prog, ease, pulse, rnd, TAU, FONT } from '/engine3d/core3d.js';
import { person, emoji } from '/engine3d/toon.js';
import { hudReady, ACCENT, SERIF, vis, titleCard, counter, readouts, chip, endCard, flash } from '/engine3d/hud.js';
import { globeSet, townSquareSet, roadSet, faultSet } from '/engine3d/sets.js';

await hudReady;

const PI = Math.PI;
const at = (b, w, n = 0, off = 0) => () => wt(b, w, n) + off;
const bs = (b, off = 0) => () => BEAT[b].start + off;

// ---------------------------------------------------------------- story clock
const T_OFF = wt('rules', 'gone');        // friction switches off
const T_BACK = wt('back', 'back');        // friction returns
const SLOW = (T_BACK - T_OFF) / 5;
const elapsed = t => 5 * clamp((t - T_OFF) / (T_BACK - T_OFF));

// myth (hook): everything slides away, then snaps back at "Most"
const T_SLIDE = wt('hook', 'everything'), T_MOST = wt('hook', 'Most');
const slide = t => (t < T_MOST ? ease.inOut(prog(t, T_SLIDE, wt('hook', 'away') + 0.4)) : 1 - ease.in(prog(t, T_MOST, T_MOST + 0.3)));

// ---------------------------------------------------------------- sets
const TOWN = townSquareSet({ bunting: true });
const ROAD = roadSet();
const FAULT = faultSet();
const GLOBE = globeSet();

// ---------------------------------------------------------------- 2D people
const BARISTA = { skin: '#c98f63', hair: '#2b1d14', hairStyle: 'short', top: { type: 'shirt', color: '#2f9e8f' }, phase: 2 };
const GUEST = { skin: '#f3c9a0', hair: '#d4a24c', top: { type: 'shirt', color: '#e05d7a' }, phase: 6 };
const HERO = { skin: '#e8b48a', hair: '#7a4a25', top: { type: 'shirt', color: '#3b7fc4' }, phase: 3 };
const SPECS = [
  HERO,
  { skin: '#8d5a3b', hair: '#1b1410', hairStyle: 'short', glasses: true, top: { type: 'suit', color: '#2c3e57', tie: '#d94a4a' }, phase: 4 },
  { skin: '#f3c9a0', hair: '#d4a24c', top: { type: 'shirt', color: '#ff8a3d' }, phase: 5 },
  { skin: '#c98f63', hair: '#2b1d14', hairStyle: 'side', top: { type: 'shirt', color: '#8e6bd6' }, phase: 1 },
  { skin: '#f1c9a5', hair: '#3a2416', top: { type: 'overalls', color: '#3d63a8' }, phase: 7 },
  { skin: '#e8b48a', hair: '#1b1410', top: { type: 'vest', color: '#f4e7c8', vest: '#c9b07a' }, phase: 8 },
  { skin: '#8d5a3b', hair: '#2b1d14', hairStyle: 'short', top: { type: 'shirt', color: '#3ecf8e' }, phase: 9 },
];
// walkers: start [x, z], direction along x. They walk, wobble once friction is gone, fall, then slide until it returns.
const WALKERS = [[-3.0, 10.8, 1], [3.0, 8.6, -1], [-5.0, 6.0, 1], [4.5, 4.0, -1], [-1.5, 1.8, 1], [8.5, 7.5, -1]];
const V = 0.1;
const T_WOB = wt('walk', 'walking'), T_FALL = wt('walk', 'street');
const fallAt = i => T_FALL + 0.1 * [3, 0, 5, 1, 4, 2][i];
function walker(i, t) {
  const [x0, z0, d] = WALKERS[i];
  const tt = t < T_BACK ? t : T_BACK + 0.25 * ease.out(prog(t, T_BACK, T_BACK + 0.5));
  const fall = ease.out(prog(t, fallAt(i), fallAt(i) + 0.35));
  const wob = t < fallAt(i) ? 0.22 * prog(t, T_WOB, fallAt(i)) * Math.sin(t * 9 + i * 1.7) : 0;
  return { p: [x0 + d * V * tt, 0.12, z0], d, rot: -d * (PI / 2 - 0.12) * fall + wob, fall, spec: SPECS[i] };
}
function actor(p, h, spec, pose, t, rot = 0) {
  const q = place(p, h); if (!q) return null;
  if (!rot) { person(q.x, q.y, q.h, spec, pose, t); return q; }
  ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(q.x - Math.sin(rot) * q.h * 0.45, q.y, q.h * 0.45 * Math.abs(Math.sin(rot)) + q.h * 0.1, q.h * 0.04, 0, 0, TAU); ctx.fill(); ctx.restore();
  ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(rot); person(0, 0, q.h, spec, { ...pose, shadow: false }, t); ctx.restore();
  return q;
}
const dist2 = p => (p[0] - camera.position.x) ** 2 + (p[1] - camera.position.y) ** 2 + (p[2] - camera.position.z) ** 2;
function walkers(t, { sl = 0, only = null } = {}) {
  const list = [];
  WALKERS.forEach((_, i) => {
    if (only && !only.includes(i)) return;
    const w = walker(i, t), [sx, sz] = TOWN.slideXZ(10 + i, sl);
    const down = w.fall > 0.5, back = t > T_BACK + 0.6;
    const expr = sl > 0.3 ? 'shock' : down ? (back ? 'weak' : 'shock') : t > T_WOB ? 'worry' : 'smile';
    list.push({ p: [w.p[0] + sx, w.p[1], w.p[2] + sz], spec: w.spec, rot: w.rot - Math.sign(sx) * 0.25 * sl,
      pose: { expr, arms: w.fall > 0.05 || sl > 0.3 ? 'up' : 'down', flip: w.d < 0, look: [w.d * 0.4, 0], sweat: t > T_WOB && !down ? 0.8 : 0 } });
  });
  list.sort((a, b) => dist2(b.p) - dist2(a.p)).forEach(a => actor(a.p, 1.75, a.spec, a.pose, t, a.rot));
}
const standing = t => WALKERS.reduce((n, _, i) => n + (t < fallAt(i) + 0.2 ? 1 : 0), 0);

// ---------------------------------------------------------------- 2D helpers
function label(txt, x, y, { size = 30, color = '#fff', align = 'center', a = 1, bg = null } = {}) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  ctx.font = `800 ${size}px ${FONT}`; ctx.letterSpacing = '3px'; ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (bg) {
    const w = ctx.measureText(txt).width + size; const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w + size / 2 : x - size / 2;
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
function dim(a) { if (a > 0) { ctx.fillStyle = `rgba(4,6,14,${a})`; ctx.fillRect(0, 0, W, H); } }
function bigText(txt, x, y, size, k, color = ACCENT) {
  if (k <= 0) return;
  ctx.save(); ctx.globalAlpha = clamp(k * 3); ctx.translate(x, y); const s = ease.back(clamp(k)); ctx.scale(s, s);
  ctx.font = `${size}px "${SERIF}"`; ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 18; ctx.fillText(txt, 0, 0); ctx.restore();
}
function streaks(x, y, w, len, a, dir = 1) {
  if (a <= 0) return;
  ctx.save(); ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.lineWidth = 6;
  for (let i = 0; i < 5; i++) { const xx = x - w / 2 + (i + 0.5) * w / 5, l = len * (0.6 + 0.4 * rnd(i, 7)); ctx.globalAlpha = a * (0.4 + 0.4 * rnd(i, 8));
    ctx.beginPath(); ctx.moveTo(xx, y + dir * 20); ctx.lineTo(xx, y + dir * (20 + l)); ctx.stroke(); }
  ctx.restore();
}

// white card behind a 2D close-up (pops in with k)
function card(x0, y0, x1, y1, k) {
  if (k <= 0) return;
  const s = ease.back(clamp(k)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  ctx.save(); ctx.globalAlpha = clamp(k * 2); ctx.translate(cx, cy); ctx.scale(s, s); ctx.translate(-cx, -cy);
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
  ctx.fillStyle = 'rgba(250,248,242,0.96)'; ctx.beginPath(); ctx.roundRect(x0, y0, x1 - x0, y1 - y0, 36); ctx.fill();
  ctx.restore();
}

// magnifier: shoe sole on paving, tiny bumps interlock (rough 1 = locked, 0 = smooth); top block slides by dx px
function magnifier(cx, cy, r, rough, dx, k, t) {
  if (k <= 0) return;
  const s = ease.back(clamp(k));
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = '#eef6fb'; ctx.fill();
  ctx.save(); ctx.clip();
  const A = 26 * rough, P = 64, jit = rough > 0.9 ? Math.sin(t * 30) * 1.5 : 0;
  const tri = x => Math.abs((((x / P) % 1) + 1) % 1 - 0.5) * 2 - 0.5; // triangle wave -0.5..0.5
  const edge = y0 => { for (let x = -r - P * 2; x <= r + P * 2; x += P / 4) ctx.lineTo(x, y0 - A * tri(x)); };
  // ground (bottom)
  ctx.beginPath(); ctx.moveTo(-r - P * 2, r + 10); edge(18); ctx.lineTo(r + P * 2, r + 10); ctx.closePath();
  ctx.fillStyle = '#cdbfa6'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = '#1c1c1e'; ctx.stroke();
  // sole (top), shifted by dx
  ctx.save(); ctx.translate(dx + jit, 0);
  ctx.beginPath(); ctx.moveTo(-r - P * 2, -r - 10); edge(15); ctx.lineTo(r + P * 2, -r - 10); ctx.closePath();
  ctx.fillStyle = '#3a3a3c'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = '#1c1c1e'; ctx.stroke();
  ctx.restore();
  ctx.font = `800 26px ${FONT}`; ctx.letterSpacing = '3px'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText('SHOE', dx * 0.6, -r * 0.45);
  ctx.fillStyle = '#5a4a36'; ctx.fillText('GROUND', 0, r * 0.55);
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.lineWidth = 14; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  ctx.lineWidth = 4; ctx.strokeStyle = '#1c1c1e'; ctx.beginPath(); ctx.arc(0, 0, r + 8, 0, TAU); ctx.stroke();
  ctx.restore();
}

// coffee cup force diagram
function forces(c, k1, k2, k3) {
  const L = 220;
  arrow2D(c.x + 40, c.y, c.x + 40, c.y + L, 50, '#ffffff', k1);
  label('WEIGHT', c.x + 80, c.y + L - 20, { size: 28, align: 'left', a: k1 });
  arrow2D(c.x - 40, c.y + L, c.x - 40, c.y, 50, '#3ecf8e', k2);
  label('TABLE', c.x - 80, c.y + L - 20, { size: 28, align: 'right', a: k2 });
  if (k3 > 0) {
    arrow2D(c.x - 60, c.y - 70, c.x - 60 - L * 1.15, c.y - 70, 50, 'rgba(255,255,255,0.55)', k3);
    ctx.save(); ctx.globalAlpha = k3; ctx.strokeStyle = '#ff5a4f'; ctx.lineWidth = 14; ctx.lineCap = 'round';
    const mx = c.x - 60 - L * 0.62, my = c.y - 70;
    ctx.beginPath(); ctx.moveTo(mx - 34, my - 34); ctx.lineTo(mx + 34, my + 34); ctx.moveTo(mx + 34, my - 34); ctx.lineTo(mx - 34, my + 34); ctx.stroke(); ctx.restore();
    label('NO SIDEWAYS PUSH', mx, my - 80, { size: 30, a: k3, bg: 'rgba(20,22,28,0.8)', color: ACCENT });
  }
}

// phone held between two hands (person-local units)
const HOLD = (hx = 82) => [[205, -400], [hx, -520]];
function phoneProp(dy, rot = 0, wob = 0) {
  return g => {
    g.translate(wob, -540 + dy); g.rotate(rot);
    g.beginPath(); g.roundRect(-56, -108, 112, 216, 20); g.fillStyle = '#1c1c1e'; g.fill();
    const gr = g.createLinearGradient(0, -96, 0, 96); gr.addColorStop(0, '#5fb6e6'); gr.addColorStop(1, '#2f6fd6');
    g.beginPath(); g.roundRect(-46, -96, 92, 192, 12); g.fillStyle = gr; g.fill();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { g.beginPath(); g.roundRect(-36 + c * 26, -78 + r * 30, 18, 18, 5); g.fill(); }
    g.fillStyle = '#1c1c1e'; g.beginPath(); g.roundRect(-14, -102, 28, 8, 4); g.fill();
  };
}

// sneaker with a bow (side view), u 0 = tied, 1 = open
function sneaker(cx, cy, s, u, t) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const LN = '#1c1c1e';
  ctx.beginPath(); ctx.roundRect(-285, -6, 575, 44, 22); ctx.fillStyle = '#f4f1ea'; ctx.fill(); ctx.lineWidth = 9; ctx.strokeStyle = LN; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-275, 0); ctx.lineTo(-268, -120); ctx.quadraticCurveTo(-262, -190, -205, -195); ctx.lineTo(-160, -195);
  ctx.quadraticCurveTo(-120, -150, -70, -162); ctx.lineTo(30, -150); ctx.quadraticCurveTo(150, -125, 232, -62); ctx.quadraticCurveTo(292, -28, 284, 0); ctx.closePath();
  ctx.fillStyle = '#e85d4a'; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(150, -110); ctx.quadraticCurveTo(250, -70, 284, 0); ctx.lineTo(160, 0); ctx.closePath(); ctx.fillStyle = '#f4f1ea'; ctx.fill(); ctx.stroke(); // toe cap
  ctx.beginPath(); ctx.roundRect(-150, -232, 90, 80, 20); ctx.fillStyle = '#d9483b'; ctx.fill(); ctx.stroke(); // tongue
  // criss-cross laces (loosen as it opens)
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 12;
  for (let k = 0; k < 3; k++) { const x = -40 + k * 52, y = -150 + k * 10, sp = 18 + 14 * u;
    ctx.beginPath(); ctx.moveTo(x - sp, y - 14); ctx.lineTo(x + sp, y + 14); ctx.moveTo(x + sp, y - 14); ctx.lineTo(x - sp, y + 14); ctx.stroke(); }
  // bow: loops shrink, ends flop down to the ground
  const bx = -70, by = -178, b = 1 - ease.in(clamp(u * 1.4));
  ctx.lineWidth = 12;
  if (b > 0.02) for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(bx + sd * 52 * b, by - 22 * b, 50 * b, 26 * b, sd * 0.45, 0, TAU); ctx.stroke(); }
  const k = ease.out(clamp(u * 1.2 - 0.15)), sw = Math.sin(t * 6) * 6 * k;
  for (const [ex0, ey0, ex1, ey1] of [[-110, -90, -190, 30], [-20, -95, 70, 34]]) {
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(lerp(bx - 10, ex1, 0.5) + sw, lerp(by + 40, ey1 - 40, k), lerp(ex0, ex1, k), lerp(ey0, ey1, k)); ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(bx, by, 12, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.restore();
}

// screw hook in a beam (cutaway) holding a hanging plant; u 0..1 = how far it has unwound, drop 0..1 = falling
function screwPanel(cx, top, u, drop, t) {
  const bw = 620, bh = 150, pitch = 18, off = 90 * u, fall = 900 * drop * drop;
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // beam
  ctx.beginPath(); ctx.roundRect(cx - bw / 2, top, bw, bh, 10); ctx.fillStyle = '#b07a45'; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = '#1c1c1e'; ctx.stroke();
  ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(80,45,20,0.35)'; ctx.lineWidth = 4;
  for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(cx - bw / 2, top + 18 + i * 20); ctx.bezierCurveTo(cx - 100, top + 10 + i * 20, cx + 100, top + 30 + i * 20, cx + bw / 2, top + 16 + i * 20); ctx.stroke(); }
  // the screw's hole (cutaway)
  ctx.fillStyle = '#6e4826'; ctx.fillRect(cx - 22, top + 18, 44, bh);
  ctx.restore();
  ctx.save(); ctx.translate(0, off + fall);
  // threaded shank, threads slide as it turns
  const s0 = top + 22, s1 = top + bh + 24;
  ctx.beginPath(); ctx.rect(cx - 15, s0, 30, s1 - s0); ctx.fillStyle = '#c9ccd1'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#1c1c1e'; ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.rect(cx - 22, s0, 44, s1 - s0 - 20); ctx.clip();
  ctx.strokeStyle = '#7d828a'; ctx.lineWidth = 5; const ph = (u * 12 * pitch) % pitch;
  for (let y = s0 - pitch + ph; y < s1; y += pitch) { ctx.beginPath(); ctx.moveTo(cx - 21, y + 6); ctx.lineTo(cx + 21, y - 6); ctx.stroke(); }
  ctx.restore();
  // hook
  const hy = s1 + 30;
  ctx.lineWidth = 16; ctx.strokeStyle = '#1c1c1e'; ctx.beginPath(); ctx.moveTo(cx, s1 - 4); ctx.lineTo(cx, hy); ctx.arc(cx + 26, hy, 26, PI, PI * 0.15, true); ctx.stroke();
  ctx.lineWidth = 9; ctx.strokeStyle = '#c9ccd1'; ctx.beginPath(); ctx.moveTo(cx, s1 - 4); ctx.lineTo(cx, hy); ctx.arc(cx + 26, hy, 26, PI, PI * 0.15, true); ctx.stroke();
  // hanger + pot + plant
  const py = hy + 115, sw = Math.sin(t * 2.2) * 4;
  ctx.strokeStyle = '#e9dcc0'; ctx.lineWidth = 6;
  for (const dx of [-70, 0, 70]) { ctx.beginPath(); ctx.moveTo(cx + 26, hy + 26); ctx.lineTo(cx + 26 + dx * 0.9 + sw, py - 10); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(cx - 60 + sw, py - 10); ctx.lineTo(cx + 112 + sw, py - 10); ctx.lineTo(cx + 92 + sw, py + 110); ctx.lineTo(cx - 40 + sw, py + 110); ctx.closePath();
  ctx.fillStyle = '#d9774a'; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = '#1c1c1e'; ctx.stroke();
  ctx.fillStyle = '#3f9a45';
  for (let i = 0; i < 6; i++) { const a = -PI / 2 + (i - 2.5) * 0.42; ctx.beginPath(); ctx.ellipse(cx + 26 + sw + Math.cos(a) * 60, py - 20 + Math.sin(a) * 50, 22, 46, a + PI / 2, 0, TAU); ctx.fill(); ctx.stroke(); }
  ctx.restore();
  // turning arrows round the shank while it unwinds
  const a = u > 0.02 && drop <= 0 ? 1 : 0;
  if (a) {
    ctx.strokeStyle = '#ff8a3d'; ctx.lineWidth = 10; const yy = top + bh + 50 + off, r = 64, a0 = (t * 9) % TAU;
    ctx.beginPath(); ctx.ellipse(cx, yy, r, r * 0.3, 0, a0, a0 + PI * 1.3); ctx.stroke();
    const ex = cx + Math.cos(a0 + PI * 1.3) * r, ey = yy + Math.sin(a0 + PI * 1.3) * r * 0.3;
    ctx.fillStyle = '#ff8a3d'; ctx.beginPath(); ctx.arc(ex, ey, 12, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// stress meter (fault)
function stressMeter(k, a, slipped) {
  if (a <= 0) return;
  const x0 = 170, x1 = 910, y = 700, h = 34;
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.roundRect(x0, y, x1 - x0, h, h / 2); ctx.fill();
  const gr = ctx.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, '#ffd34d'); gr.addColorStop(0.5, '#ff8a3d'); gr.addColorStop(1, '#ff3b30');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.roundRect(x0, y, Math.max(h, lerp(x0, x1, clamp(k)) - x0), h, h / 2); ctx.fill();
  ctx.restore();
  label(slipped ? 'STRESS RELEASED' : 'STRESS BUILDING', x0, y - 40, { size: 26, align: 'left', a, color: slipped ? ACCENT : '#fff' });
}

// ---------------------------------------------------------------- road / car vignette (real time: 50 km/h for 5 s)
const VCAR = 50 / 3.6, X0 = -35;
const T_CAR0 = wt('cars', 'brake') - 0.2, T_CAR1 = T_CAR0 + 5;
function carX(t) {
  if (t < T_CAR1) return X0 + VCAR * (t - T_CAR0);
  return X0 + VCAR * 5 + 1.6 * ease.out(prog(t, T_CAR1, T_CAR1 + 0.25));
}
const carDist = t => VCAR * clamp(t - T_CAR0, 0, 5);
const T_HCAR = wt('hook', 'The') - 0.05;
const hookCarX = t => -95 + VCAR * (t - T_HCAR);
const roadSt = t => ({ carX: carX(t), brake: vis(t, wt('cars', 'brake'), Infinity, 0.1), steer: 0.45 * ease.out(prog(t, wt('cars', 'steer') - 0.1, wt('cars', 'steer') + 0.3)),
  wheelAng: -Math.min(carX(t), carX(wt('cars', 'brake'))) / 0.4, trail: prog(t, wt('cars', 'keeps') - 0.2, wt('cars', 'keeps') + 0.3), x0: X0,
  mood: t > wt('cars', 'straight') ? 'alarmed' : 'calm' });

// ---------------------------------------------------------------- fault timeline
const T_LOCK = wt('faults', 'locked'), T_STRESS0 = wt('faults', 'centuries'), T_STRESS1 = wt('faults', 'Switch');
const T_SLIP = wt('faults', 'off') + 0.1, T_SLIPS = wt('faults', 'slips');
const stress = t => ease.inOut(prog(t, T_STRESS0, T_STRESS1));
const slip = t => ease.out(prog(t, T_SLIP, T_SLIP + 0.22));
const faultSt = t => ({ stress: stress(t), slip: slip(t), glow: vis(t, wt('faults', 'Faults') - 0.1), arrows: vis(t, T_STRESS0 - 0.1, T_SLIP + 0.6), dust: Math.max(0, (t - T_SLIP) / 1.6) });

// ---------------------------------------------------------------- shots
const townSt = (o = {}) => t => ({ slide: slide(t), bunting: prog(t, wt('knots', 'ropes') - 0.15, wt('knots', 'go')), mood: 'calm', ...(typeof o === 'function' ? o(t) : o) });
const CUP = [6.75, 1.18, 4.6];

const shots = [
  // ------------------------------------------------ hook: everything slides away (myth) ... then doesn't
  { id: 'h-wide', start: 0, set: TOWN, state: townSt(),
    cam: { from: [-3, 17, 36], to: [1, 10, 27], look: [0, 2, 2], lookTo: [0.5, 1.5, 4], fov: 46, ease: 'out', handheld: 0.03 },
    draw(t) { walkers(t, { sl: slide(t) }); } },
  { id: 'h-most', start: at('hook', 'Most'), set: TOWN, state: townSt(),
    cam: { from: [10, 4, 20], to: [9, 3.6, 18.5], look: [4, 1.5, 4.5], fov: 42 },
    draw(t) { walkers(t, { sl: slide(t) }); } },
  { id: 'h-car', start: T_HCAR, set: ROAD, state: t => ({ carX: hookCarX(t) }),
    cam: t => { const x = hookCarX(t); return { from: [x - 12, 2.4, 11], look: [x + 4, 1.1, 0], fov: 40, handheld: 0.04 }; } },

  // ------------------------------------------------ rules: tiny bumps lock together ... 3, 2, 1, gone
  { id: 'r-zoom', start: bs('rules'), set: TOWN, state: townSt(),
    cam: { from: [-2.8, 1.5, 11], to: [-2.6, 1.45, 10.4], look: [0.9, 1.0, 1.8], fov: 40 },
    draw(t) {
      walkers(t, { only: [4] });
      dim(0.25 * vis(t, wt('rules', 'grip') - 0.2));
      const gone = ease.inOut(prog(t, T_OFF, T_OFF + 0.35));
      const q = walker(4, t), f = project([q.p[0] + 0.25, 0.15, q.p[2]]), mk = prog(t, wt('rules', 'grip') - 0.25, wt('rules', 'grip') + 0.2);
      if (f && mk > 0) { ctx.save(); ctx.globalAlpha = clamp(mk * 2); ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.setLineDash([14, 10]); ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(700 - 150, 1060 - 120); ctx.stroke(); ctx.restore(); }
      magnifier(700, 1060, 200, 1 - gone, 260 * ease.in(prog(t, T_OFF + 0.3, T_OFF + 1.2)), prog(t, wt('rules', 'grip') - 0.25, wt('rules', 'grip') + 0.2), t);
    } },

  // ------------------------------------------------ still: standing still is fine
  { id: 's-stand', start: bs('still'), set: TOWN, state: townSt(),
    cam: { from: [4, 3.2, 17], to: [4.4, 3.0, 15.6], look: [4.5, 1.4, 5.5], fov: 40 },
    draw(t) {
      const list = [{ p: [7.75, 0.12, 4.9], spec: BARISTA, pose: { expr: 'smile', arms: 'down', flip: true, look: [-0.5, 0] } },
        { p: [4.4, 0.12, 6.3], spec: GUEST, pose: { expr: t > wt('still', 'Nothing') ? 'happy' : 'smile', arms: 'down', look: [0.4, 0] } }];
      list.forEach(a => actor(a.p, 1.75, a.spec, a.pose, t));
    } },
  { id: 's-coffee', start: at('still', 'Your', 0, -0.1), set: TOWN, state: townSt(),
    cam: { from: [5.8, 2.0, 8.0], to: [6.0, 1.95, 7.5], look: [6.9, 1.2, 4.6], fov: 38 },
    draw(t) {
      actor([8.3, 0.12, 5.2], 1.9, BARISTA, { expr: 'smile', arms: 'down', flip: true, look: [-0.5, 0.4] }, t);
      const c = project(CUP); if (!c) return;
      forces(c, prog(t, wt('still', 'stays') - 0.1, wt('still', 'stays') + 0.25), prog(t, wt('still', 'put') - 0.1, wt('still', 'put') + 0.25), prog(t, wt('still', 'sideways') - 0.25, wt('still', 'sideways') + 0.15));
    } },

  // ------------------------------------------------ walk: nothing to push against, the whole street goes down
  { id: 'w-street', start: bs('walk'), set: TOWN, state: townSt(),
    cam: { from: [0, 7.5, 27], to: [0, 6.5, 25], look: [0, 1.5, 5.5], fov: 46 },
    draw(t) { walkers(t); } },
  { id: 'w-fall', start: at('walk', 'so', 0, -0.1), set: TOWN, state: townSt(),
    cam: { from: [1.5, 3.6, 21], to: [1, 3.3, 19.8], look: [0, 1.0, 6], fov: 46, handheld: 0.04 },
    draw(t) { walkers(t); } },

  // ------------------------------------------------ grip: the phone slides through, then shoots out
  { id: 'g-hold', start: bs('grip'), set: TOWN, state: townSt(),
    cam: { from: [2, 1.7, 13], to: [1.6, 1.7, 12.4], look: [-1, 1.0, 2], fov: 40 },
    draw(t) {
      walkers(t); dim(0.4);
      const k = prog(t, wt('grip', 'slides'), wt('grip', 'fingers') + 0.35), dy = 760 * k * k;
      person(540, 1720, 1150, HERO, { expr: t < wt('grip', 'slides') ? 'smile' : k < 1 ? 'shock' : 'o', arms: [HOLD(), HOLD()], look: [0, k > 0 ? 0.6 : 0.2], prop: phoneProp(dy) }, t);
      streaks(540, 1720 - 1.15 * (540 - dy) - 120, 110, 140 * k, k > 0.05 && k < 0.95 ? 1 : 0, -1);
    } },
  { id: 'g-squeeze', start: at('grip', 'squeezing', 0, -0.2), set: TOWN, state: townSt(),
    cam: { from: [6, 1.8, 13], to: [5.4, 1.8, 12.4], look: [2, 1.0, 2], fov: 40 },
    draw(t) {
      walkers(t); dim(0.4);
      const sq = ease.inOut(prog(t, wt('grip', 'squeezing'), wt('grip', 'harder') + 0.2)), T_SH = wt('grip', 'shoot');
      const fly = Math.max(0, t - T_SH), dy = -18 * sq - (fly > 0 ? 2400 * fly * fly + 900 * fly : 0);
      const hx = fly > 0 ? lerp(66, 40, clamp(fly * 6)) : lerp(82, 66, sq);
      const wob = sq > 0 && fly <= 0 ? Math.sin(t * 60) * 3 * sq : 0;
      person(540, 1700, 1200, HERO, { flip: true, expr: fly > 0 ? 'shock' : sq > 0.2 ? 'worry' : 'smile', sweat: sq > 0.2 ? 0.9 : 0, arms: [HOLD(hx), HOLD(hx)],
        look: [0, fly > 0 ? -0.8 : 0.4], prop: fly > 0 ? null : phoneProp(dy, 0, wob) }, t);
      if (fly > 0) { ctx.save(); ctx.translate(540, 1700); ctx.scale(1.2, 1.2); phoneProp(dy, fly * 9)(ctx); ctx.restore(); }
      const a = vis(t, wt('grip', 'squeezing') - 0.1, T_SH + 0.1, 0.15, 0.15), y = 1700 - 1.2 * 520;
      arrow2D(540 - 330, y, 540 - 150, y, 54, ACCENT, a); arrow2D(540 + 330, y, 540 + 150, y, 54, ACCENT, a);
      label('SQUEEZE', 540, y + 110, { size: 32, color: ACCENT, a });
      streaks(540, 1700 - 1.2 * (540 - dy) + 110, 110, 220, fly > 0 && fly < 0.5 ? 1 : 0, 1);
    } },

  // ------------------------------------------------ cars: no brakes, no steering, straight on for 69 m
  { id: 'c-chase', start: bs('cars'), set: ROAD, state: roadSt,
    cam: t => { const x = carX(t); return { from: [x - 13, 3.6, 9.5], look: [x + 7, 1.0, -2.5], fov: 42, handheld: 0.03 }; } },
  { id: 'c-crane', start: at('cars', 'keeps', 0, -0.1), set: ROAD, state: roadSt,
    cam: { from: [-6, 36, 46], to: [0, 31, 40], look: [17, 0, -6], fov: 44 },
    draw(t) {
      const p = project([carX(t) + 1, 4.2, 0]);
      if (p) label(`${carDist(t).toFixed(0)} m`, p.x, p.y - 30, { size: 40, color: ACCENT, a: vis(t, wt('cars', 'keeps')), bg: 'rgba(15,17,24,0.82)' });
      const b = project([ROAD.RB * 0.72, 0.5, -ROAD.RB + ROAD.RB * 0.72]);
      if (b) label('THE ROAD BENDS', b.x, b.y + 70, { size: 26, a: vis(t, wt('cars', 'keeps') + 0.3), bg: 'rgba(20,22,28,0.75)' });
    } },

  // ------------------------------------------------ knots: laces open, ropes let go, screws unwind
  { id: 'k-shoe', start: bs('knots'), set: TOWN, state: townSt(),
    cam: { from: [0, 1.6, 15], to: [0.4, 1.7, 14.4], look: [0, 5, -10], fov: 42 },
    draw(t) {
      dim(0.35); const ck = prog(t, BEAT.knots.start, BEAT.knots.start + 0.3);
      card(90, 860, 990, 1300, ck);
      const u = prog(t, wt('knots', 'open') - 0.1, wt('knots', 'open') + 0.7);
      if (ck > 0.5) sneaker(540, 1190, 1.35, u, t);
      label(u > 0.3 ? 'NO FRICTION: IT SLIPS OPEN' : 'FRICTION HOLDS THE KNOT', 540, 790, { size: 30, color: u > 0.3 ? ACCENT : '#fff', a: vis(t, BEAT.knots.start + 0.2), bg: 'rgba(15,17,24,0.8)' });
    } },
  { id: 'k-rope', start: at('knots', 'ropes', 0, -0.15), set: TOWN, state: townSt(),
    cam: { from: [0, 5.5, 25], to: [0.5, 5.2, 23.5], look: [-1, 3.8, -2], fov: 42, handheld: 0.03 },
    draw(t) { walkers(t); } },
  { id: 'k-screw', start: at('knots', 'Anything', 0, 0.15), set: TOWN, state: townSt(),
    cam: { from: [-8, 3, 12], to: [-7.4, 3, 11.4], look: [-2, 3.5, -4], fov: 40 },
    draw(t) {
      dim(0.35); const ck = prog(t, wt('knots', 'Anything') + 0.15, wt('knots', 'Anything') + 0.45);
      card(90, 840, 990, 1300, ck);
      const u = ease.inOut(prog(t, wt('knots', 'starts') - 0.1, BEAT.faults.start - 0.2)), drop = prog(t, BEAT.faults.start - 0.2, BEAT.faults.start + 0.4);
      if (ck > 0.5) { ctx.save(); ctx.beginPath(); ctx.roundRect(90, 840, 900, 460, 36); ctx.clip(); ctx.translate(540, 870); ctx.scale(0.85, 0.85); ctx.translate(-540, -870); screwPanel(540, 870, u, drop, t); ctx.restore(); }
      label(u > 0.05 ? 'IT TURNS ITSELF OUT' : 'THREADS GRIP BY FRICTION', 540, 780, { size: 30, color: u > 0.05 ? ACCENT : '#fff', a: vis(t, wt('knots', 'screw') - 0.3), bg: 'rgba(15,17,24,0.8)' });
    } },

  // ------------------------------------------------ faults: locked by friction, centuries of stress, then all slip
  { id: 'f-block', start: bs('faults'), set: FAULT, state: faultSt,
    cam: { from: [8, 30, 30], to: [13, 13, 25], look: [0, -1, 0], lookTo: [0, -1.5, 0], fov: 42, ease: 'inOut' },
    draw(t) {
      const fl = project([-FAULT.Wx / 2 + 1.5, 0.1, 0]);
      if (fl) label('FAULT', fl.x, fl.y - 50, { size: 30, color: '#ff5a4f', a: vis(t, wt('faults', 'Faults')), bg: 'rgba(15,17,24,0.82)' });
    } },
  { id: 'f-lock', start: at('faults', 'locked', 0, -0.15), set: FAULT, state: faultSt,
    cam: { from: [11, 11, 21], to: [9, 9.5, 18.5], look: [0, -0.6, 0], fov: 42, handheld: 0.01 },
    draw(t) {
      const c = project([0, 0.3, 0]);
      const lk = vis(t, T_LOCK - 0.05, T_SLIP, 0.2, 0.2);
      if (c) { emoji(t < T_SLIP ? '🔒' : '🔓', c.x, c.y - 90, 96, lk * prog(t, T_LOCK - 0.05, T_LOCK + 0.3)); }
      label('LOCKED BY FRICTION', W / 2, 1200, { size: 30, a: vis(t, T_LOCK, T_SLIP), bg: 'rgba(15,17,24,0.82)' });
      stressMeter(t < T_SLIP ? stress(t) : 1 - slip(t), vis(t, T_STRESS0 - 0.2), t >= T_SLIP);
      if (t >= T_SLIP) bigText('SLIP!', W / 2, 1150, 150, prog(t, T_SLIP, T_SLIP + 0.25));
    } },
  { id: 'f-globe', start: at('faults', 'every'), set: GLOBE,
    state: t => ({ face: [lerp(150, 175, prog(t, wt('faults', 'every'), BEAT.back.start)), 20], spin: 0.04, faults: vis(t, wt('faults', 'every') - 0.1), quakes: ease.out(prog(t, T_SLIPS - 0.1, T_SLIPS + 0.4)), faultQuakes: true }),
    cam: { from: [0, 2, 62], to: [0, 2, 52], look: [0, -1.2, 0], fov: 40, handheld: 0.02 },
    draw(t) { label('PLATE BOUNDARIES (SIMPLIFIED)', W / 2 - 10, 1270, { size: 22, color: 'rgba(255,255,255,0.75)', a: vis(t, wt('faults', 'every')) }); } },

  // ------------------------------------------------ back: everything grinds to a stop, but the ground keeps shaking
  { id: 'b-town', start: bs('back'), set: TOWN, state: townSt(),
    cam: { from: [0, 7.5, 27], to: [0, 7, 25.5], look: [0, 1.5, 5.5], fov: 46 },
    draw(t) { walkers(t); } },
  { id: 'b-shake', start: at('back', 'but', 0, -0.1), set: TOWN, state: townSt(t => ({ cracks: ease.out(prog(t, wt('back', 'ground'), wt('back', 'shaking') + 0.4)), mood: 'alarmed' })),
    cam: { from: [3, 7, 23], to: [2.5, 6.5, 21.5], look: [0, 1.5, 4], fov: 44, handheld: 0.07 },
    draw(t) { walkers(t); } },

  // ------------------------------------------------ outro: end card over the town
  { id: 'outro', start: bs('outro'), set: TOWN, state: townSt(),
    cam: { from: [0, 20, 38], to: [0, 18, 34], look: [0, 2, 0], fov: 46 } },
];

// ---------------------------------------------------------------- HUD (house style)
const TOP_CHIP = 300;
function hud(t, shot) {
  titleCard(t, { text: SCRIPT.titleCard, t0: 0, t1: T_SLIDE + 0.6, y: 330, size: 92 });
  chip(t, { text: 'MYTH', t0: wt('hook', "You'd"), t1: T_MOST + 0.2, y: 640, fill: '#ff5a4f', ink: '#fff' });
  chip(t, { text: 'REALITY', t0: T_MOST, t1: BEAT.rules.start, y: 640, fill: '#3ecf8e' });

  // what friction is: icons on each word, then the countdown
  chip(t, { text: 'FRICTION = GRIP', t0: wt('rules', 'grip'), t1: wt('rules', 'In'), y: TOP_CHIP, fill: ACCENT });
  const ia = vis(t, wt('rules', 'shoes') - 0.1, wt('rules', 'In'), 0.15, 0.2);
  if (ia > 0) [['👟', 'SHOES', 'shoes'], ['🛑', 'BRAKES', 'brakes'], ['🪢', 'KNOTS', 'knot'], ['🔩', 'SCREWS', 'screw']].forEach(([e, l, w], i) => {
    const x = 180 + i * 240, k = prog(t, wt('rules', w) - 0.1, wt('rules', w) + 0.25);
    ctx.save(); ctx.globalAlpha = ia; emoji(e, x, 520, 110, k); ctx.restore();
    label(l, x, 620, { size: 26, a: ia * clamp(k * 2) });
  });
  [['3', 'three'], ['2', 'two'], ['1', 'one']].forEach(([n, w], i, arr) => {
    const t0 = wt('rules', w), t1 = i < arr.length - 1 ? wt('rules', arr[i + 1][1]) : T_OFF;
    if (t >= t0 && t < t1) bigText(n, W / 2, 560, 260, prog(t, t0, t0 + 0.18), '#fff');
  });
  flash(t, T_OFF, 0.4, '255,255,255', 0.6);
  chip(t, { text: 'FRICTION: OFF', t0: T_OFF, t1: BEAT.still.start + 0.6, y: TOP_CHIP, fill: '#ff5a4f', ink: '#fff' });

  // friction-off clock (hidden during the close-up vignettes) + scrim
  const showClock = (t >= T_OFF && t < BEAT.grip.start) || (t >= BEAT.back.start && t < T_BACK + 1.4);
  const sa = vis(t, T_OFF, BEAT.grip.start, 0.3, 0.2) + vis(t, BEAT.back.start, T_BACK + 1.5, 0.2, 0.3);
  const sr = shot.set === ROAD ? vis(t, BEAT.cars.start, BEAT.knots.start, 0.2, 0.2) : 0;
  if (Math.max(sa, sr) > 0 && (shot.set === TOWN || shot.set === ROAD)) {
    const sa2 = Math.max(sa, sr);
    const gr = ctx.createLinearGradient(0, 220, 0, 920);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.3, `rgba(0,0,0,${0.3 * sa2})`); gr.addColorStop(0.7, `rgba(0,0,0,${0.16 * sa2})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 220, W, 700);
  }
  if (showClock) {
    const back = t >= T_BACK;
    counter(t, { label: back ? 'FRICTION IS BACK' : 'FRICTION RETURNS IN', value: Math.max(0, 5 - elapsed(t)), decimals: 2, unit: 's',
      t0: t < BEAT.grip.start ? T_OFF : BEAT.back.start, t1: t < BEAT.grip.start ? BEAT.grip.start : T_BACK + 1.2, y: 560, size: 140, color: back ? ACCENT : '#fff', pulseAt: back ? T_BACK : null });
    if (!back) label(`SHOWN ${Math.round(SLOW)}× SLOWER`, W / 2 - 10, 612, { size: 24, color: 'rgba(255,255,255,0.8)', a: vis(t, T_OFF + 0.3, BEAT.grip.start - 0.1) * (t < BEAT.grip.start ? 1 : 0) });
  }
  readouts(t, [{ label: 'STILL STANDING', value: String(standing(t)), unit: `/ ${WALKERS.length}`, color: standing(t) === 0 ? '#ff6b5b' : '#fff' }],
    { t0: BEAT.walk.start + 0.2, t1: BEAT.grip.start, y: 770, size: 62 });

  // chips per vignette
  chip(t, { text: 'STANDING STILL: FINE', t0: wt('still', 'Nothing'), t1: BEAT.walk.start, y: TOP_CHIP, fill: '#3ecf8e' });
  chip(t, { text: 'NOTHING TO PUSH AGAINST', t0: wt('walk', 'nothing'), t1: BEAT.grip.start, y: TOP_CHIP });
  chip(t, { text: 'NO GRIP AT ALL', t0: wt('grip', 'slides'), t1: wt('grip', 'squeezing') - 0.2, y: TOP_CHIP });
  chip(t, { text: 'NO BRAKES · NO STEERING', t0: wt('cars', 'brake'), t1: BEAT.knots.start, y: TOP_CHIP, fill: '#ff5a4f', ink: '#fff' });
  if (shot.set === ROAD && t > BEAT.cars.start) {
    readouts(t, [{ label: 'SPEED', value: '50', unit: 'km/h' }, { label: 'DISTANCE', value: carDist(t).toFixed(0), unit: 'm', color: carDist(t) >= 69 ? ACCENT : '#fff' }],
      { t0: BEAT.cars.start + 0.2, t1: BEAT.knots.start, y: 560, size: 70, gap: 400 });
    label('OVER THE 5 SECONDS', W / 2, 660, { size: 24, color: 'rgba(255,255,255,0.85)', a: vis(t, T_CAR0, BEAT.knots.start) });
  }
  chip(t, { text: 'KNOTS UNTIE', t0: wt('knots', 'shoelaces'), t1: wt('knots', 'Anything') - 0.1, y: TOP_CHIP });
  chip(t, { text: 'SCREWS UNWIND', t0: wt('knots', 'Anything'), t1: BEAT.faults.start, y: TOP_CHIP });
  chip(t, { text: 'UNDERGROUND', t0: wt('faults', 'underground'), t1: T_LOCK - 0.15, y: TOP_CHIP });
  chip(t, { text: 'CENTURIES OF STRESS', t0: T_STRESS0, t1: T_SLIP, y: TOP_CHIP, fill: '#ff8a3d', ink: '#fff' });
  chip(t, { text: 'EVERY FAULT SLIPS AT ONCE', t0: wt('faults', 'every'), t1: BEAT.back.start, y: TOP_CHIP, fill: '#ff5a4f', ink: '#fff' });
  chip(t, { text: 'THE SHAKING DOESN’T STOP', t0: wt('back', 'but'), t1: BEAT.outro.start, y: TOP_CHIP, fill: '#ff5a4f', ink: '#fff' });

  flash(t, T_SLIP, 0.35, '255,240,220', 0.5);
  flash(t, T_BACK, 0.5, '255,255,255', 0.8);
  endCard(t, { t0: BEAT.outro.start, ...SCRIPT.endCard });
}

// ---------------------------------------------------------------- sound
function cues() {
  const c = [];
  const m = (t, level, o = {}) => c.push({ t, type: 'music', level, ...o });
  m(0, 1, { mood: 'curious', bpm: 100 }); m(BEAT.rules.start, 2); m(wt('rules', 'In'), 1); m(T_OFF, 0); m(BEAT.still.start, 1); m(BEAT.walk.start, 2);
  m(BEAT.cars.start, 3); m(BEAT.knots.start, 2); m(wt('faults', 'But'), 0); m(wt('faults', 'Faults'), 1); m(wt('faults', 'Switch'), 0); m(T_SLIPS, 3);
  m(BEAT.back.start, 2); m(wt('back', 'but'), 1); m(BEAT.outro.start, 2);
  // hook
  c.push({ t: 0, type: 'whoosh', gain: 0.6 }, { t: T_SLIDE, type: 'wobble', gain: 0.5 }, { t: T_SLIDE + 0.2, type: 'whoosh', gain: 0.5, pan: 0.6 });
  c.push({ t: wt('hook', "You'd"), type: 'pop', gain: 0.5 }, { t: T_MOST, type: 'impact', shake: 0.25, gain: 0.35 }, { t: T_MOST + 0.05, type: 'pop' });
  c.push({ t: T_HCAR, type: 'whoosh', gain: 0.6, pan: -0.4 });
  // rules
  c.push({ t: BEAT.rules.start, type: 'whoosh', gain: 0.45 }, { t: wt('rules', 'grip'), type: 'pop', gain: 0.6 });
  for (const w of ['shoes', 'brakes', 'knot', 'screw']) c.push({ t: wt('rules', w), type: 'pop', gain: 0.45 });
  for (const w of ['three', 'two', 'one']) c.push({ t: wt('rules', w), type: 'tick', gain: 0.9 });
  c.push({ t: T_OFF, type: 'click', gain: 0.8 }, { t: T_OFF, type: 'down', gain: 0.55 }, { t: T_OFF + 0.35, type: 'whoosh', gain: 0.4, pan: 0.5 });
  for (let s = 1; s <= 4; s++) c.push({ t: T_OFF + s * SLOW, type: 'tick', gain: 0.45 });
  // still
  c.push({ t: BEAT.still.start, type: 'whoosh', gain: 0.4 }, { t: wt('still', 'Your') - 0.1, type: 'whoosh', gain: 0.35 });
  c.push({ t: wt('still', 'stays'), type: 'pop', gain: 0.45 }, { t: wt('still', 'put'), type: 'pop', gain: 0.45 }, { t: wt('still', 'sideways'), type: 'pop', gain: 0.6 });
  // walk: slipping, then everyone hits the ground
  c.push({ t: BEAT.walk.start, type: 'whoosh', gain: 0.45 }, { t: T_WOB, type: 'wobble', gain: 0.45 }, { t: wt('walk', 'so') - 0.1, type: 'whoosh', gain: 0.4 });
  WALKERS.forEach((w, i) => c.push({ t: fallAt(i) + 0.3, type: 'impact', gain: 0.22, pan: w[0] / 14, ...(i === 3 ? { shake: 0.35 } : {}) }));
  // grip
  c.push({ t: BEAT.grip.start, type: 'whoosh', gain: 0.4 }, { t: wt('grip', 'slides'), type: 'down', gain: 0.5 });
  c.push({ t: wt('grip', 'squeezing') - 0.2, type: 'whoosh', gain: 0.35 }, { t: wt('grip', 'squeezing'), type: 'riser', dur: wt('grip', 'shoot') - wt('grip', 'squeezing'), gain: 0.6 });
  c.push({ t: wt('grip', 'shoot'), type: 'zip', gain: 0.7 }, { t: wt('grip', 'shoot') + 0.05, type: 'whoosh', gain: 0.6 });
  // cars
  c.push({ t: BEAT.cars.start, type: 'whoosh', gain: 0.5, pan: -0.5 }, { t: wt('cars', 'brake'), type: 'click', gain: 0.6 }, { t: wt('cars', 'steer'), type: 'wobble', gain: 0.45 });
  c.push({ t: wt('cars', 'keeps') - 0.1, type: 'whoosh', gain: 0.5, pan: 0.5 }, { t: wt('cars', '69'), type: 'pop', gain: 0.6 });
  // knots
  c.push({ t: BEAT.knots.start, type: 'whoosh', gain: 0.4 }, { t: wt('knots', 'open'), type: 'zip', gain: 0.5 });
  c.push({ t: wt('knots', 'ropes') - 0.15, type: 'whoosh', gain: 0.4 }, { t: wt('knots', 'go'), type: 'tear', gain: 0.4 });
  c.push({ t: wt('knots', 'Anything') - 0.1, type: 'whoosh', gain: 0.35 }, { t: wt('knots', 'starts'), type: 'count', dur: BEAT.faults.start - wt('knots', 'starts') - 0.2, gain: 0.5 });
  c.push({ t: BEAT.faults.start - 0.15, type: 'down', gain: 0.4 });
  // faults
  c.push({ t: BEAT.faults.start, type: 'whoosh', gain: 0.5 }, { t: wt('faults', 'Faults'), type: 'rumble', dur: T_SLIP - wt('faults', 'Faults'), gain: 0.25, fadeIn: 1.0 });
  c.push({ t: T_LOCK, type: 'click', gain: 0.7 }, { t: T_STRESS0, type: 'riser', dur: T_SLIP - T_STRESS0, gain: 0.7 });
  c.push({ t: T_SLIP, type: 'crack', shake: 0.9, gain: 0.8 }, { t: T_SLIP, type: 'impact', gain: 0.8 });
  c.push({ t: wt('faults', 'every'), type: 'whoosh', gain: 0.5 }, { t: T_SLIPS, type: 'impact', shake: 0.6, gain: 0.7 });
  c.push({ t: T_SLIPS, type: 'rumble', dur: BEAT.outro.start - T_SLIPS + 0.5, gain: 0.4, fadeIn: 0.1 });
  // back
  c.push({ t: BEAT.back.start, type: 'whoosh', gain: 0.4 }, { t: T_BACK, type: 'bell', dur: 3.2, gain: 0.6 }, { t: T_BACK, type: 'impact', shake: 0.35, gain: 0.6 });
  c.push({ t: wt('back', 'grinds'), type: 'tear', gain: 0.35 });
  for (const [w, s] of [['ground', 0.6], ['keeps', 0.5], ['shaking', 0.7]]) c.push({ t: wt('back', w), type: 'impact', shake: s, gain: 0.45 });
  // outro
  c.push({ t: BEAT.outro.start, type: 'whoosh', gain: 0.5 }, { t: wt('outro', 'Tell'), type: 'pop', gain: 0.5 });
  return c;
}

run({
  shots, cues, hud,
  captionStyle: 'line', chunkMax: 7, lineMax: 30, captionY: 1335,
  captionsOff: t => t < wt('hook', "You'd") - 0.05 || t >= BEAT.outro.start,
});
