// "What if Earth lost gravity for 7 seconds?" House style: low-poly 3D sets, serif HUD, one-line subtitles.
// Every shot is keyed to a spoken word, so the cut list follows whatever voiceover is aligned.
import * as THREE from 'three';
import { run, wt, we, BEAT, TIM, SCRIPT, camera, project, place, camPath, ctx, W, H, clamp, lerp, prog, ease, pulse, rnd, noise, TAU, FONT } from '/engine3d/core3d.js';
import { person } from '/engine3d/toon.js';
import { hudReady, ACCENT, SERIF, vis, titleCard, counter, readouts, chip, endCard, flash } from '/engine3d/hud.js';
import { globeSet, townSquareSet, crustSet } from '/engine3d/sets.js';

await hudReady;

const PI = Math.PI;
const at = (b, w, n = 0, off = 0) => () => wt(b, w, n) + off;
const bs = (b, off = 0) => () => BEAT[b].start + off;

// ---------------------------------------------------------------- story clock
const T_OFF = wt('off', 'Gravity');      // gravity switches off
const T_SEVEN = wt('speed', '247');      // 7 s of gravity-off have passed (shown slowed down)
const T_BACK = wt('back', 'comes');      // gravity returns
const SLOW = (T_SEVEN - T_OFF) / 7;
const elapsed = t => 7 * clamp((t - T_OFF) / (T_SEVEN - T_OFF));
const G = 9.81, V7 = G * 7;
const speedKmh = t => G * elapsed(t) * 3.6;
const risen = t => 0.5 * G * elapsed(t) ** 2 + (t > T_BACK ? V7 * (t - T_BACK) / SLOW : 0);

// myth (hook): everything floats off, then drops back at "We wouldn't"
const T_FLOAT = wt('hook', 'gravity'), T_DROP = wt('flip', 'We');
const myth = t => (t < T_DROP ? ease.inOut(prog(t, T_FLOAT, wt('hook', 'away') + 0.3)) : 1 - ease.in(prog(t, T_DROP, T_DROP + 0.35)));

// globe breathing (exaggerated): grows while the planet expands, then rings
const T_RING = BEAT.ring.start;
function swell(t) {
  if (t < BEAT.speed.start) return 0;
  if (t < T_RING) return 0.05 * ease.inOut(prog(t, BEAT.speed.start, T_RING));
  const k = t - T_RING, decay = Math.exp(-k / 18);
  return 0.05 * Math.cos(k * TAU / 3.4) * decay;
}

// ---------------------------------------------------------------- sets
const TOWN = townSquareSet();
const CRUST = crustSet();
const GLOBE = globeSet();
const SUMATRA = [95.9, 3.3];

// ---------------------------------------------------------------- 2D people
const KID = { skin: '#f1c9a5', hair: '#3a2416', top: { type: 'shirt', color: '#ff8a3d' }, phase: 1 };
const BARISTA = { skin: '#c98f63', hair: '#2b1d14', hairStyle: 'short', top: { type: 'shirt', color: '#2f9e8f' }, phase: 2 };
const WALK = [
  { skin: '#e8b48a', hair: '#7a4a25', top: { type: 'shirt', color: '#3b7fc4' }, phase: 3 },
  { skin: '#8d5a3b', hair: '#1b1410', hairStyle: 'short', glasses: true, top: { type: 'suit', color: '#2c3e57', tie: '#d94a4a' }, phase: 4 },
  { skin: '#f3c9a0', hair: '#d4a24c', top: { type: 'shirt', color: '#e05d7a' }, phase: 5 },
];
function actor(p, h, spec, pose, t) { const q = place(p, h); if (q) person(q.x, q.y, q.h, spec, pose, t); return q; }
const dist2 = p => (p[0] - camera.position.x) ** 2 + (p[1] - camera.position.y) ** 2 + (p[2] - camera.position.z) ** 2;

function kidY(t) { const T = 1.05, ph = ((t + 0.3) % T) / T; return { y: 0.8 + 6 * ph * (1 - ph), ph }; }
function townPeople(t, { m = 0, mood = 'smile', kid = true, walkers = true } = {}) {
  const list = [];
  if (kid) {
    const { y, ph } = kidY(t), fy = 2.4 + TOWN.floatY(20, 1, t);
    const ky = lerp(y, fy, m);
    list.push({ p: [TOWN.KID[0], ky, TOWN.KID[2]], h: 1.3, spec: KID,
      pose: { expr: m > 0.3 ? 'shock' : 'grin', arms: m > 0.3 ? 'up' : (ph > 0.15 && ph < 0.85 ? 'up' : 'down'), shadow: false, look: [0, -0.3] } });
  }
  if (walkers) TOWN.WALKERS.forEach((w, i) => {
    const y = w[1] + TOWN.floatY(10 + i, m, t);
    list.push({ p: [w[0], y, w[2]], h: 1.75, spec: WALK[i], pose: { expr: m > 0.3 ? 'shock' : mood, arms: m > 0.3 ? 'up' : 'down', shadow: m < 0.1, look: [0.3 * (i - 1), 0] } });
  });
  list.sort((a, b) => dist2(b.p) - dist2(a.p)).forEach(a => actor(a.p, a.h, a.spec, a.pose, t));
}

// coffee pot held at screen point (hx, hy), size s px; pours a stream into cup (cx, cy)
function coffeePour(hx, hy, s, cx, cy, t, pour = 1) {
  ctx.save();
  ctx.translate(hx, hy); ctx.rotate(-0.55);
  ctx.lineJoin = 'round'; ctx.lineWidth = s * 0.06; ctx.strokeStyle = '#1c1c1e';
  ctx.beginPath(); ctx.moveTo(-0.15 * s, -0.35 * s); ctx.quadraticCurveTo(0.25 * s, 0, -0.15 * s, 0.35 * s); ctx.stroke(); // handle
  ctx.beginPath(); ctx.moveTo(-1.05 * s, -0.5 * s); ctx.lineTo(-0.2 * s, -0.5 * s); ctx.lineTo(-0.1 * s, 0.5 * s); ctx.lineTo(-1.15 * s, 0.5 * s); ctx.closePath();
  ctx.fillStyle = '#c94f3a'; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-1.0 * s, -0.12 * s); ctx.lineTo(-1.5 * s, -0.42 * s); ctx.lineTo(-1.08 * s, 0.12 * s); ctx.closePath(); ctx.fill(); ctx.stroke(); // spout
  ctx.fillStyle = '#1c1c1e'; ctx.fillRect(-0.8 * s, -0.66 * s, 0.4 * s, 0.16 * s);
  const m = ctx.getTransform();
  ctx.restore();
  if (pour <= 0) return;
  const tip = new DOMPoint(-1.5 * s, -0.4 * s).matrixTransform(m);
  ctx.save();
  ctx.lineCap = 'round'; ctx.strokeStyle = '#6b3e1f'; ctx.lineWidth = s * 0.11;
  ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo(tip.x - s * 0.15 + Math.sin(t * 20) * 2, (tip.y + cy) / 2, cx, cy);
  ctx.stroke();
  ctx.restore();
}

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
function globeScreen(sw = 0) {
  const c = project([0, 0, 0]), e = project([GLOBE.R * (1 + sw), 0, 0]);
  return c && e ? { x: c.x, y: c.y, r: Math.hypot(e.x - c.x, e.y - c.y) } : null;
}
function radialArrows(t, a, k = 1) {
  const g = globeScreen(swell(t)); if (!g || a <= 0) return;
  for (let i = 0; i < 12; i++) {
    const ang = i / 12 * TAU + 0.13, ph = (t * 0.9 + i * 0.37) % 1;
    const r0 = g.r * (1.06 + 0.1 * ph), r1 = r0 + g.r * 0.16 * k;
    arrow2D(g.x + Math.cos(ang) * r0, g.y + Math.sin(ang) * r0, g.x + Math.cos(ang) * r1, g.y + Math.sin(ang) * r1, 26, '#ffb347', a * (1 - ph * 0.6));
  }
}
function soundRings(t, t0, a = 1) {
  const g = globeScreen(Math.max(0, swell(t))); if (!g || a <= 0) return;
  ctx.save(); ctx.strokeStyle = '#ffe7a8';
  for (let i = 0; i < 3; i++) {
    const k = ((t - t0) / 1.7 + i / 3) % 1;
    ctx.globalAlpha = a * (1 - k) * 0.8; ctx.lineWidth = 8 * (1 - k) + 2;
    ctx.beginPath(); ctx.arc(g.x, g.y, g.r * (1.04 + k * 0.55), 0, TAU); ctx.stroke();
  }
  ctx.restore();
}
function notToScale(a = 1) { label('NOT TO SCALE', W / 2 - 10, 1250, { size: 22, color: 'rgba(255,255,255,0.75)', a }); }
function speedStreaks(t, a = 1) {
  ctx.save(); ctx.strokeStyle = '#ffffff'; ctx.lineCap = 'round';
  for (let i = 0; i < 34; i++) {
    const x = rnd(i, 71) * W, len = 140 + 260 * rnd(i, 72), y = ((t * 2600 + rnd(i, 73) * 3000) % (H + len * 2)) - len;
    ctx.globalAlpha = a * (0.18 + 0.25 * rnd(i, 74)); ctx.lineWidth = 3 + 4 * rnd(i, 75);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + len); ctx.stroke();
  }
  ctx.restore();
}
function dim(a) { if (a > 0) { ctx.fillStyle = `rgba(4,6,14,${a})`; ctx.fillRect(0, 0, W, H); } }

// elevator thought experiment panel
function liftPanel(cx, t, k, { space }) {
  if (k <= 0) return;
  const s = ease.back(clamp(k)), bw = 290, bh = 370, top = 880;
  ctx.save(); ctx.globalAlpha = clamp(k * 2);
  ctx.translate(cx, top + bh / 2); ctx.scale(s, s); ctx.translate(-cx, -(top + bh / 2));
  if (space) { // rocket flame
    for (let i = 0; i < 3; i++) {
      const fx = cx - 90 + i * 90, fl = 120 + 40 * noise(t * 12, i);
      const gr = ctx.createLinearGradient(0, top + bh, 0, top + bh + fl);
      gr.addColorStop(0, '#fff6c2'); gr.addColorStop(0.4, '#ffb347'); gr.addColorStop(1, 'rgba(255,90,40,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(fx - 32, top + bh); ctx.quadraticCurveTo(fx, top + bh + fl * 1.3, fx + 32, top + bh); ctx.closePath(); ctx.fill();
    }
  } else {
    ctx.fillStyle = '#5c9e44'; ctx.fillRect(cx - bw / 2 - 50, top + bh, bw + 100, 26);
    ctx.fillStyle = '#8a6a4a'; ctx.fillRect(cx - bw / 2 - 50, top + bh + 26, bw + 100, 40);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.roundRect(cx - bw / 2, top, bw, bh, 18); ctx.fill(); ctx.stroke();
  person(cx, top + bh - 14, 290, BARISTA, { expr: 'smile', arms: 'down', look: [0, 0] }, t);
  ctx.restore();
  label(space ? 'PUSHED UP IN SPACE' : 'STANDING ON EARTH', cx, top - 44, { size: 26, a: clamp(k * 2) });
}

// stretch meter: fill 0..1 where 0.1 = rock breaks
function stretchMeter(t, k, a) {
  if (a <= 0) return;
  const x0 = 150, x1 = 900, y = 330, h = 34;
  ctx.save(); ctx.globalAlpha = a;
  label('CRUST STRETCH', x0, y - 52, { size: 26, align: 'left' });
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.roundRect(x0, y, x1 - x0, h, h / 2); ctx.fill();
  const fx = lerp(x0, x1, clamp(k));
  const gr = ctx.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, '#ffd34d'); gr.addColorStop(0.12, '#ff8a3d'); gr.addColorStop(1, '#ff3b30');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.roundRect(x0, y, Math.max(h, fx - x0), h, h / 2); ctx.fill();
  const bx = lerp(x0, x1, 0.1);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(bx - 3, y - 14, 6, h + 28);
  ctx.restore();
  label('ROCK BREAKS', bx, y + h + 40, { size: 22, a });
  if (k > 0.97) { ctx.save(); ctx.globalAlpha = a; ctx.font = `86px "${SERIF}"`; ctx.fillStyle = ACCENT; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 14; ctx.fillText('10×', x1, y - 26); ctx.restore(); }
}

// ---------------------------------------------------------------- cameras
const globeCam = (from, to, look = [0, 0, 0], o = {}) => ({ from, to, look, lookTo: o.lookTo, fov: o.fov || 40, handheld: o.handheld ?? 0.015, ease: o.ease || 'sine' });
const capyAt = t => [TOWN.MASCOT[0], TOWN.MASCOT[1] + TOWN.floatY(5, myth(t), t) * 1.1, TOWN.MASCOT[2]];
const CUP = [6.75, 1.18, 4.6];
const townState = (o = {}) => t => ({ myth: myth(t), mood: 'calm', ...o });
const globeState = (o = {}) => t => ({ swell: swell(t), face: [100, 12], spin: 0.03, ...o });

// ---------------------------------------------------------------- shots
const shots = [
  // ------------------------------------------------ hook (cold open: things already lifting)
  { id: 'h-wide', start: 0, set: TOWN, state: townState(),
    cam: camPath([[-6, 34, 52], [2, 20, 40], [7, 11, 30]], [[0, 6, -4], [1, 4, 0], [2, 4, 3]], { fov: 46, ease: 'out', handheld: 0.03 }),
    draw(t) { townPeople(t, { m: myth(t) }); } },
  { id: 'h-myth', start: at('hook', 'Everyone'), set: TOWN, state: townState(),
    cam: (t, lt, d) => { const c = capyAt(t); return { from: [c[0] + 9, 1.6, c[2] + 15], to: [c[0] + 8, 2.0, c[2] + 13.5], look: [c[0] - 0.5, c[1] + 0.2, c[2] - 2], fov: 46, handheld: 0.04 }; },
    draw(t) { townPeople(t, { m: myth(t) }); } },
  { id: 'flip', start: at('flip', 'We'), set: TOWN, state: townState(),
    cam: { from: [7.6, 2.0, 13.8], to: [6.6, 1.9, 12.4], look: [2.6, 2.3, 6.5], fov: 40 },
    draw(t) { townPeople(t, { m: myth(t) }); } },

  // ------------------------------------------------ gravity off: nothing happens
  { id: 'off', start: T_OFF, set: TOWN, state: townState(),
    cam: (t, lt, d) => { const a = lerp(0.55, 0.15, ease.inOut(clamp(lt / d))), r = 34; return { from: [Math.sin(a) * r, 15, Math.cos(a) * r], look: [0, 1.0, 0], fov: 44, handheld: 0.02 }; },
    draw(t) { townPeople(t); } },
  { id: 'kid', start: at('off', 'The'), set: TOWN, state: townState(),
    cam: { from: [-1.4, 2.2, 20], to: [-2.2, 2.3, 18.6], look: [-6, 2.9, 8.5], fov: 40 },
    draw(t) { townPeople(t, { walkers: false }); } },
  { id: 'coffee', start: at('off', 'Your'), set: TOWN, state: townState(),
    cam: { from: [10.8, 2.3, 14.2], to: [10.3, 2.2, 13.2], look: [7.0, 1.75, 4.7], fov: 38 },
    draw(t) {
      const q = place([7.75, 0.12, 4.9], 1.9), c = project(CUP);
      if (!q || !c) return;
      person(q.x, q.y, q.h, BARISTA, { expr: 'smile', arms: ['down', 'pour'], flip: true, look: [-0.5, 0.4] }, t);
      const hx = q.x - 0.33 * q.h, hy = q.y - 0.76 * q.h;
      coffeePour(hx, hy, q.h * 0.17, c.x, c.y, t);
    } },

  // ------------------------------------------------ why: rock is a squeezed spring
  { id: 'why-squeeze', start: bs('why'), set: CRUST,
    state: t => ({ squeeze: ease.out(prog(t, wt('why', 'squeezed'), wt('why', 'squeezed') + 0.4)) }),
    cam: { from: [9, 3.5, 31], to: [7, 3, 28], look: [0, -0.4, 0], fov: 44 },
    draw(t) {
      const a = vis(t, wt('why', 'weight') - 0.2, wt('why', 'Without'));
      for (const x of [-4.5, 0.5, 5]) { const p = project([x, 3.4, 0]), p2 = project([x, 1.6, 0]); if (p && p2) arrow2D(p.x, p.y, p2.x, p2.y, 40, '#ffffff', a * 0.9); }
      const sp = project([2.1, -3.6, CRUST.D / 2 + 0.7]);
      if (sp) label('SQUEEZED', sp.x, sp.y, { a: vis(t, wt('why', 'squeezed'), wt('why', 'Without')), bg: 'rgba(20,22,28,0.8)', color: ACCENT });
    } },
  { id: 'why-push', start: at('why', 'Without'), set: CRUST,
    state: t => ({ rise: 0.85 * prog(t, wt('why', 'springs'), wt('why', 'fall') + 0.3) ** 2, arrows: ease.out(prog(t, wt('why', 'pushes') - 0.2, wt('why', 'pushes') + 0.3)) }),
    cam: { from: [-8, 3.5, 32], to: [-5, 4.5, 32], look: [0, 0.2, 0], lookTo: [0, 1.6, 0], fov: 44 },
    draw(t) {
      const l = project([0, 0, CRUST.D / 2 + 1.3]);
      if (l) label('WHERE THE GROUND WAS', 150, l.y + 36, { size: 26, align: 'left', a: vis(t, wt('why', 'ground')), bg: 'rgba(20,22,28,0.8)' });
      const top = CRUST.top();
      actor([3.4, top, 2.4], 1.15, KID, { expr: 'grin', arms: 'down', look: [0, 0] }, t);
    } },

  // ------------------------------------------------ Einstein: pushed up = gravity
  { id: 'einstein', start: bs('einstein'), set: GLOBE, state: globeState({ face: [20, 30] }),
    cam: globeCam([-26, -30, 30], [-24, -28, 26], [-6, -2, 0], { handheld: 0.01 }),
    draw(t) {
      dim(0.35);
      liftPanel(280, t, prog(t, BEAT.einstein.start + 0.1, BEAT.einstein.start + 0.5), { space: false });
      liftPanel(760, t, prog(t, wt('einstein', 'being'), wt('einstein', 'being') + 0.4), { space: true });
      const k = prog(t, wt('einstein', 'feels'), wt('einstein', 'feels') + 0.3);
      if (k > 0) { ctx.save(); ctx.globalAlpha = k; ctx.font = `150px "${SERIF}"`; ctx.fillStyle = ACCENT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const s = 1 + 0.15 * pulse(t, wt('einstein', 'gravity'), 0.3); ctx.translate(520, 1060); ctx.scale(s, s); ctx.fillText('=', 0, 0); ctx.restore(); }
    } },

  // ------------------------------------------------ the whole planet is expanding
  { id: 'speed-globe', start: bs('speed'), set: GLOBE, state: globeState(),
    cam: globeCam([0, 0, 88], [0, 0, 80], [0, 4.2, 0]),
    draw(t) { radialArrows(t, vis(t, wt('speed', 'expanding') - 0.3)); notToScale(vis(t, wt('speed', 'expanding'))); } },
  { id: 'speed-capy', start: at('speed', 'By'), set: TOWN, state: townState(),
    cam: { from: [8.2, 1.7, 14.4], to: [7.6, 1.75, 13.4], look: [2.2, 2.5, 6.0], fov: 38, handheld: 0.05 },
    draw(t) { speedStreaks(t, 0.9); } },

  // ------------------------------------------------ gravity returns
  { id: 'back', start: bs('back'), set: TOWN, state: townState(),
    cam: { from: [-14, 9, 26], to: [-12, 8, 23], look: [0, 3.5, 0], fov: 44 },
    draw(t) { speedStreaks(t, 0.7); townPeople(t); } },
  { id: 'back-globe', start: at('back', 'nothing'), set: GLOBE, state: globeState(),
    cam: globeCam([0, 0, 80], [0, 0, 86], [0, 4.0, 0]),
    draw(t) { radialArrows(t, 1, 1.3); notToScale(); } },

  // ------------------------------------------------ Earth rings like a bell
  { id: 'ring', start: bs('ring'), set: GLOBE, state: globeState({ spin: 0.05 }),
    cam: globeCam([8, 4, 64], [-4, 3, 62], [0, -0.8, 0]),
    draw(t) { soundRings(t, wt('ring', 'ringing'), vis(t, wt('ring', 'ringing') - 0.1)); } },
  { id: 'ring-20', start: at('ring', 'Every'), set: GLOBE, state: globeState({ spin: 0.05, face: [140, 10] }),
    cam: globeCam([0, 0, 66], [0, 0, 62], [0, -1.2, 0]),
    draw(t) {
      soundRings(t, wt('ring', 'ringing'), 0.6);
      const g = globeScreen(); if (!g) return;
      const sw = swell(t), up = wt('ring', 'swells'), dn = wt('ring', 'shrinks');
      const a = vis(t, up - 0.1);
      if (a > 0) {
        const gt = g.y - g.r * (1 + sw), grow = t < dn;
        label(grow ? '+13 km' : '−13 km', g.x - 10, gt - 70, { size: 40, color: ACCENT, a, bg: 'rgba(15,17,24,0.8)' });
        arrow2D(g.x - 10, grow ? gt - 6 : gt - 40, g.x - 10, grow ? gt - 40 : gt - 6, 22, ACCENT, a);
      }
      notToScale(vis(t, up));
    } },

  // ------------------------------------------------ the crust breaks
  { id: 'crack-globe', start: bs('crack'), set: GLOBE,
    state: t => ({ swell: swell(t), face: [60, 20], spin: 0.06, cracks: ease.out(prog(t, wt('crack', 'stretched'), wt('crack', 'breaking') + 0.2)) }),
    cam: globeCam([0, -6, 60], [0, -4, 54], [0, -1.6, 0]),
    draw(t) { stretchMeter(t, ease.inOut(prog(t, wt('crack', 'stretched'), wt('crack', 'breaking'))), vis(t, wt('crack', 'crust') - 0.1)); } },
  { id: 'crack-town', start: at('crack', 'Earthquakes'), set: TOWN, state: t => ({ myth: 0, mood: 'alarmed', cracks: ease.out(prog(t, wt('crack', 'Earthquakes'), wt('crack', 'everywhere') + 0.2)) }),
    cam: { from: [5, 3.2, 17], to: [4.2, 2.8, 14.5], look: [1.5, 2.2, 4], fov: 42, handheld: 0.06 },
    draw(t) { townPeople(t, { mood: 'shock' }); } },
  { id: 'crack-again', start: at('crack', 'again'), set: GLOBE,
    state: t => ({ swell: swell(t), face: [10, 15], spin: 0.08, cracks: 1, quakes: 1 }),
    cam: globeCam([0, 2, 58], [0, 2, 66], [0, -0.8, 0]) },

  // ------------------------------------------------ it really happened: Sumatra 2004
  { id: 'real', start: bs('real'), set: GLOBE,
    state: t => { const k = ease.inOut(prog(t, BEAT.real.start, wt('real', '2004'))); return { swell: 0, face: [lerp(30, SUMATRA[0], k), lerp(15, SUMATRA[1], k)], spin: 0, rings: { lon: SUMATRA[0], lat: SUMATRA[1], k: prog(t, wt('real', 'Sumatra') - 0.2, wt('real', 'Sumatra') + 0.4) } }; },
    cam: globeCam([0, 0, 64], [0, 0, 52], [0, -1, 0]),
    draw(t) {
      const p = project([0, 0, GLOBE.R]);
      soundRings(t, wt('real', 'rang'), vis(t, wt('real', 'rang') - 0.1) * 0.7);
      if (p) {
        ctx.save(); ctx.fillStyle = '#ff3b30'; ctx.globalAlpha = vis(t, wt('real', 'Sumatra') - 0.2);
        ctx.beginPath(); ctx.arc(p.x, p.y, 12 + 4 * Math.sin(t * 8), 0, TAU); ctx.fill(); ctx.restore();
      }
    } },
  { id: 'real-cm', start: at('real', 'By'), set: TOWN, state: townState({ mood: 'happy' }),
    cam: { from: [8.0, 1.8, 14.0], to: [7.5, 1.8, 13.2], look: [2.2, 2.5, 6.0], fov: 38 },
    draw(t) { townPeople(t, { kid: false }); } },

  // ------------------------------------------------ outro: end card over the calm town
  { id: 'outro', start: bs('outro'), set: TOWN, state: townState(),
    cam: { from: [0, 20, 38], to: [0, 18, 34], look: [0, 2, 0], fov: 46 } },
];

// ---------------------------------------------------------------- HUD (house style)
const TOP_CHIP = 300;
function hud(t, shot) {
  titleCard(t, { text: SCRIPT.titleCard, t0: 0, t1: wt('hook', 'Everyone') + 0.9, y: 330, size: 92 });
  chip(t, { text: 'MYTH', t0: wt('hook', 'Everyone'), t1: T_DROP + 0.2, y: 640, fill: '#ff5a4f', ink: '#fff' });
  chip(t, { text: 'REALITY', t0: wt('flip', 'Watch'), t1: T_OFF + 0.4, y: 640, fill: '#3ecf8e' });

  // gravity-off clock + live readouts (soft scrim behind them for legibility)
  const sa = vis(t, T_OFF, T_RING - 0.1, 0.3, 0.3);
  if (sa > 0 && shot.set !== GLOBE) {
    const gr = ctx.createLinearGradient(0, 220, 0, 920);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.3, `rgba(0,0,0,${0.3 * sa})`); gr.addColorStop(0.7, `rgba(0,0,0,${0.16 * sa})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 220, W, 700);
  }
  if (t >= T_OFF && t < T_BACK + 1.4) {
    const back = t >= T_BACK, zero = t >= T_SEVEN;
    const blink = zero && !back && (t * 2.5) % 1 < 0.5;
    counter(t, { label: back ? 'GRAVITY IS BACK' : 'GRAVITY RETURNS IN', value: Math.max(0, 7 - elapsed(t)), decimals: 2, unit: 's',
      t0: T_OFF, t1: T_BACK + 1.2, y: 560, size: 140, color: back ? ACCENT : blink ? '#ff6b5b' : '#fff', pulseAt: back ? T_BACK : null });
    if (!zero) label(`SHOWN ${Math.round(SLOW)}× SLOWER`, W / 2 - 10, 612, { size: 24, color: 'rgba(255,255,255,0.8)', a: vis(t, T_OFF + 0.3, T_SEVEN) });
  }
  readouts(t, [
    { label: 'GROUND SPEED', value: speedKmh(t).toFixed(0), unit: 'km/h', color: t >= T_SEVEN ? ACCENT : '#fff' },
    { label: 'GROUND RISEN', value: '+' + risen(t).toFixed(0), unit: 'm' },
  ], { t0: wt('why', 'pushes'), t1: T_RING - 0.1, y: 770, size: 62, gap: 400 });

  // time + place chips
  chip(t, { text: 'EVERY 20 MIN', t0: wt('ring', 'Every'), t1: BEAT.crack.start, y: TOP_CHIP });
  chip(t, { text: 'EARTHQUAKES EVERYWHERE', t0: wt('crack', 'Earthquakes'), t1: BEAT.real.start, y: TOP_CHIP, fill: '#ff5a4f', ink: '#fff' });
  chip(t, { text: '2004 · SUMATRA', t0: wt('real', '2004'), t1: wt('real', 'rang'), y: TOP_CHIP });
  chip(t, { text: 'RANG FOR WEEKS', t0: wt('real', 'rang'), t1: wt('real', 'By'), y: TOP_CHIP });
  chip(t, { text: 'WHOLE PLANET: ≈ 1 CM', t0: wt('real', 'By'), t1: BEAT.outro.start, y: TOP_CHIP, fill: ACCENT });

  flash(t, T_BACK, 0.5, '255,255,255', 0.85);
  endCard(t, { t0: BEAT.outro.start, ...SCRIPT.endCard });
}

// ---------------------------------------------------------------- sound
function cues() {
  const c = [];
  c.push({ t: 0, type: 'whoosh', gain: 0.7 });
  c.push({ t: T_FLOAT, type: 'wobble', gain: 0.5 });
  c.push({ t: wt('hook', 'Everyone'), type: 'pop' });
  c.push({ t: T_DROP + 0.3, type: 'impact', shake: 0.7 });
  c.push({ t: wt('flip', 'Watch'), type: 'pop' });
  c.push({ t: T_OFF, type: 'click' });
  for (let s = 6; s >= 0; s--) c.push({ t: T_OFF + (7 - s) * SLOW, type: 'tick', gain: 0.7 });
  c.push({ t: wt('off', 'The'), type: 'whoosh', gain: 0.5 }, { t: wt('off', 'Your'), type: 'whoosh', gain: 0.5 });
  c.push({ t: BEAT.why.start, type: 'whoosh' });
  c.push({ t: wt('why', 'squeezed'), type: 'wobble', gain: 0.5 });
  c.push({ t: wt('why', 'springs'), type: 'riser', dur: wt('why', 'fall') - wt('why', 'springs') });
  c.push({ t: BEAT.einstein.start, type: 'whoosh' }, { t: wt('einstein', 'being'), type: 'pop', gain: 0.6 }, { t: wt('einstein', 'feels'), type: 'pop' });
  c.push({ t: BEAT.speed.start, type: 'whoosh' }, { t: wt('speed', 'expanding'), type: 'rumble', dur: 3.2 });
  c.push({ t: wt('speed', 'By'), type: 'whoosh', gain: 0.6 });
  c.push({ t: T_SEVEN, type: 'impact', shake: 0.25, gain: 0.5 });
  c.push({ t: T_BACK, type: 'bell', dur: 3.2 }, { t: T_BACK, type: 'impact', shake: 0.6, gain: 0.7 });
  c.push({ t: wt('back', 'nothing'), type: 'whoosh' });
  c.push({ t: wt('ring', 'ringing'), type: 'bell', gain: 0.8, dur: 3.2 });
  c.push({ t: wt('ring', 'Every'), type: 'pop' }, { t: wt('ring', 'swells'), type: 'pop', gain: 0.6 }, { t: wt('ring', 'shrinks'), type: 'down', gain: 0.5 });
  c.push({ t: BEAT.crack.start, type: 'crack', shake: 0.3, gain: 0.6 }, { t: wt('crack', 'breaking'), type: 'crack', shake: 0.6 });
  c.push({ t: wt('crack', 'Earthquakes'), type: 'rumble', dur: BEAT.real.start - wt('crack', 'Earthquakes') + 0.3 });
  for (const [w, n] of [['everywhere', 0], ['once', 0], ['again', 0], ['again', 1]]) c.push({ t: wt('crack', w, n), type: 'impact', shake: 0.9, gain: 0.6 });
  c.push({ t: BEAT.real.start, type: 'whoosh' }, { t: wt('real', '2004'), type: 'pop' }, { t: wt('real', 'rang'), type: 'bell', gain: 0.45, dur: 3.2 });
  c.push({ t: wt('real', 'By'), type: 'pop' });
  c.push({ t: BEAT.outro.start, type: 'whoosh' }, { t: wt('outro', 'Friction'), type: 'pop' }, { t: wt('outro', 'Sun'), type: 'pop' });
  return c;
}

run({
  shots, cues, hud,
  captionStyle: 'line', chunkMax: 7, lineMax: 30, captionY: 1335,
  captionsOff: t => t < wt('hook', 'Everyone') - 0.05 || t >= BEAT.outro.start,
});
