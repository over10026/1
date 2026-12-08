// "What if you sank to the bottom of the Mariana Trench?" One descent on one counter: DEPTH 0 -> 10,935 m.
import * as THREE from 'three';
import { run, wt, we, BEAT, SCRIPT, camera, project, ctx, W, H, clamp, lerp, prog, ease, rnd, TAU, FONT } from '/engine3d/core3d.js';
import { emoji } from '/engine3d/toon.js';
import { hudReady, ACCENT, vis, titleCard, counter, readouts, chip, endCard, flash } from '/engine3d/hud.js';
import { oceanSet, trenchCutawaySet } from '/engine3d/ocean.js';

await hudReady;
const at = (b, w, n = 0, off = 0) => () => wt(b, w, n) + off;
const bs = (b, off = 0) => () => BEAT[b].start + off;

// ---------------------------------------------------------------- the descent: depth keyed to the narration
const T_SINK = wt('hook', 'straight'), T_BLACK = wt('light', 'black'), T_LAND = wt('bottom', '10,935');
const KEYS = [
  [0, 0], [T_SINK, 0], [BEAT.light.start, 60], [wt('light', '200'), 200], [wt('light', '332'), 332], [wt('light', '1,000'), 1000],
  [BEAT.pressure.start, 1060], [BEAT.titanic.start - 0.3, 1120], [wt('titanic', '3,800'), 3800], [BEAT.fish.start, 6300],
  [wt('fish', '8,336'), 8336], [BEAT.bottom.start, 9700], [T_LAND, 10935],
];
function depth(t) {
  if (t <= KEYS[0][0]) return 0;
  for (let i = 1; i < KEYS.length; i++) { const [a, da] = KEYS[i - 1], [b, db] = KEYS[i]; if (t < b) return lerp(da, db, ease.inOut(prog(t, a, b))); }
  return KEYS[KEYS.length - 1][1];
}
const fmt = n => Math.round(n).toLocaleString('en-US');
const lights = t => clamp((t - T_BLACK - 0.25) / 0.12);
const GATES = [{ d: 200, label: '200 m' }, { d: 332, label: '332 m' }, { d: 1000, label: '1,000 m' }, { d: 3800, label: '3,800 m' }, { d: 8336, label: '8,336 m' }];
const gatesNear = d => GATES.filter(g => Math.abs(g.d - d) < 300).slice(0, 3);

// ---------------------------------------------------------------- sets
const SEA = oceanSet();
const CUT = trenchCutawaySet();
const FLOOR_LANDED = -1.17;
const seaSt = (o = {}) => t => { const d = depth(t); return { depth: d, lights: lights(t), gates: [], mood: 'calm', ...(typeof o === 'function' ? o(t, d) : o) }; };

// ---------------------------------------------------------------- 2D helpers
function label(txt, x, y, { size = 28, color = '#fff', a = 1, bg = 'rgba(15,17,24,0.82)', align = 'center' } = {}) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.font = `800 ${size}px ${FONT}`; ctx.letterSpacing = '3px'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = ctx.measureText(txt).width + size; let x0 = align === 'left' ? x : x - w / 2; x0 = clamp(x0, 30, W - 150 - w);
  if (bg) { ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x0, y - size * 0.85, w, size * 1.7, size * 0.4); ctx.fill(); }
  else { ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 12; }
  ctx.fillStyle = color; ctx.fillText(txt, x0 + w / 2, y + 1); ctx.restore();
}
function arrow2D(x0, y0, x1, y1, w, color, a = 1) {
  if (a <= 0) return;
  const ang = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0);
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x0, y0); ctx.rotate(ang); ctx.fillStyle = color; ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 8;
  ctx.beginPath(); ctx.moveTo(0, -w * 0.3); ctx.lineTo(L - w, -w * 0.3); ctx.lineTo(L - w, -w * 0.75); ctx.lineTo(L, 0); ctx.lineTo(L - w, w * 0.75); ctx.lineTo(L - w, w * 0.3); ctx.lineTo(0, w * 0.3); ctx.closePath(); ctx.fill(); ctx.restore();
}
function gateLabels(st) { // tag each depth ring at its right-hand edge
  for (const g of st.gates || []) {
    const y = (st.depth - g.d) * SEA.M2U; if (Math.abs(y) > 9) continue;
    const p = project([6.2, y, 2.5]); if (p) label(g.label, p.x - 40, p.y, { size: 26, color: ACCENT, a: clamp(1 - Math.abs(y) / 9) * 1.2 });
  }
}
function pressureArrows(t, a, k) { // arrows squeezing in on the hull from all sides
  if (a <= 0) return;
  const c = project([0.2, 0, 0]); if (!c) return;
  for (let i = 0; i < 12; i++) {
    const ang = i / 12 * TAU + 0.13, ph = (t * 0.9 + i * 0.37) % 1, r0 = 420 - 60 * ph, r1 = r0 - 90 - 70 * k;
    arrow2D(c.x + Math.cos(ang) * r0, c.y + Math.sin(ang) * r0 * 1.15, c.x + Math.cos(ang) * r1, c.y + Math.sin(ang) * r1 * 1.15, 34, '#7fd3ff', a * (0.55 + 0.45 * (1 - ph)));
  }
}
function fingertipCard(t, a) { // "a small car on every fingernail"
  if (a <= 0) return;
  const k = ease.out(clamp(a)), x = W / 2, y = 1060 + 30 * (1 - k), w = 520, h = 440;
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(12,14,20,0.9)'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 36); ctx.fill();
  ctx.clip();
  ctx.fillStyle = '#efc2a2'; ctx.beginPath(); ctx.roundRect(x - 95, y + 10, 190, 320, 95); ctx.fill();           // finger
  ctx.fillStyle = '#ffe7dc'; ctx.beginPath(); ctx.roundRect(x - 62, y + 30, 124, 110, [56, 56, 24, 24]); ctx.fill(); // nail
  ctx.restore();
  emoji('🚗', x, y - 30 - 10 * Math.max(0, Math.sin(t * 5)) * (1 - k), 150, a);
  label('≈ 1.1 TONNES ON EVERY cm²', x, y - h / 2 + 52, { size: 28, a, bg: null, color: ACCENT });
}

// ---------------------------------------------------------------- shots
const shots = [
  // hook: just under the surface, the sub starts to sink
  { id: 'h-surface', start: 0, set: SEA, state: seaSt({ sink: 1 }),
    cam: { from: [8.5, -2.4, 11], to: [7.6, -2.0, 9.8], look: [0, 1.6, 0], fov: 46, handheld: 0.03 } },
  { id: 'h-down', start: at('hook', 'straight', 0, -0.1), set: SEA, state: seaSt(),
    cam: { from: [3, -9, 9], to: [2.6, -8, 8], look: [0, 1.8, 0], fov: 50, handheld: 0.03 } },
  // light fades, the scuba record, then black
  { id: 'l-side', start: bs('light'), set: SEA, state: seaSt(),
    cam: { from: [0.6, 0.6, 13.5], to: [0.6, 0.6, 12.5], look: [0.6, 1.5, 0], fov: 44, handheld: 0.02 },
    },
  { id: 'l-dark', start: at('light', '332', 0, 0.6), set: SEA, state: seaSt(),
    cam: { from: [9.5, 2.2, 9], to: [8.6, 2.0, 8], look: [1.6, 1.4, 0], fov: 46, handheld: 0.02 },
    },
  // bioluminescence
  { id: 'glow', start: bs('glow'), set: SEA,
    state: seaSt(t => ({ jelly: ease.out(prog(t, BEAT.glow.start, BEAT.glow.start + 1.5)), angler: prog(t, BEAT.glow.start + 1.2, BEAT.glow.start + 3.5) })),
    cam: (t, lt, d) => { const a = lerp(0.35, 0.95, ease.inOut(clamp(lt / d))), r = 12.5; return { from: [Math.sin(a) * r, 2.2, Math.cos(a) * r], look: [1.5, 1.6, 0], fov: 46, handheld: 0.02 }; } },
  // pressure builds
  { id: 'pressure', start: bs('pressure'), set: SEA, state: seaSt({ jelly: 0.6 }),
    cam: { from: [6.5, 1.6, 8.6], to: [5.8, 1.5, 7.8], look: [0.3, 1.3, 0], fov: 42, handheld: 0.02 },
    draw(t) { pressureArrows(t, vis(t, wt('pressure', 'Every') + 0.3, BEAT.titanic.start + 0.1), prog(t, wt('pressure', 'hundred') - 0.6, wt('pressure', 'hundred') + 0.4)); } },
  // past the Titanic's depth, down the trench wall
  { id: 'titanic', start: bs('titanic'), set: SEA, state: seaSt(t => ({ wall: ease.out(prog(t, BEAT.titanic.start, BEAT.titanic.start + 0.8)) })),
    cam: { from: [11, 4, 11], to: [10, 3.2, 9.5], look: [0, 1.6, -2], fov: 46, handheld: 0.02 },
    },
  // the deepest fish
  { id: 'fish', start: bs('fish'), set: SEA, state: seaSt(t => ({ wall: 1, snail: prog(t, BEAT.fish.start + 0.2, wt('fish', '8,336') + 1.0) })),
    cam: { from: [7.5, 1.4, 9.5], to: [6.8, 1.2, 8.6], look: [2.6, 0.9, 0.3], fov: 42, handheld: 0.02 },
    },
  // Everest in the trench (cutaway, 1 unit = 1 km)
  { id: 'everest', start: bs('everest'), set: CUT, punch: 0,
    state: t => ({ drop: prog(t, wt('everest', 'Drop'), wt('everest', 'in') + 0.5), landT: wt('everest', 'in') + 0.5 }),
    cam: { from: [5, -3.6, 43], to: [4, -3.9, 41], look: [0, -5.3, 0], fov: 30, handheld: 0.01 },
    draw(t) {
      const top = project([0, -CUT.DEP + CUT.EV, 0]), surf = project([0, 0, 0]), bot = project([0, -CUT.DEP, 0]);
      const a1 = vis(t, wt('everest', 'in') + 0.5), a2 = vis(t, wt('everest', 'still') - 0.1);
      if (top) label('EVEREST  8,849 m', top.x, top.y + 120, { size: 28, a: a1 });
      if (top && surf && a2 > 0) {
        const x = top.x + 230;
        ctx.save(); ctx.globalAlpha = a2; ctx.strokeStyle = ACCENT; ctx.lineWidth = 5; ctx.setLineDash([12, 9]);
        ctx.beginPath(); ctx.moveTo(top.x + 30, top.y); ctx.lineTo(x + 30, top.y); ctx.moveTo(surf.x + 30, surf.y); ctx.lineTo(x + 30, surf.y); ctx.stroke(); ctx.restore();
        arrow2D(x, (top.y + surf.y) / 2, x, surf.y + 6, 30, ACCENT, a2); arrow2D(x, (top.y + surf.y) / 2, x, top.y - 6, 30, ACCENT, a2);
        label('2 km', x - 10, (top.y + surf.y) / 2, { size: 40, a: a2, color: '#1b1b1b', bg: ACCENT });
      }
      if (bot) label('TRENCH FLOOR  10,935 m', bot.x, bot.y + 60, { size: 26, a: vis(t, BEAT.everest.start + 0.4) });
      label('WIDTHS NOT TO SCALE', W / 2 - 10, 1500, { size: 20, a: 0.8, bg: null, color: 'rgba(255,255,255,0.8)' });
    } },
  // touchdown
  { id: 'bottom-land', start: bs('bottom'), set: SEA,
    state: seaSt(t => ({ wall: 0, floor: lerp(-14, FLOOR_LANDED, ease.out(prog(t, BEAT.bottom.start, T_LAND))), puff: prog(t, T_LAND - 0.05, T_LAND + 1.6), bag: 0, sink: t < T_LAND ? 1 : 0.2 })),
    cam: { from: [8.5, 2.2, 10], to: [7.8, 1.6, 9.0], look: [0.6, 1.1, 0], fov: 44, handheld: 0.02 } },
  { id: 'bottom-car', start: at('bottom', 'pressure', 0, -0.2), set: SEA,
    state: seaSt({ floor: FLOOR_LANDED, bag: 0, sink: 0.2, mood: 'alarmed' }),
    cam: { from: [-4.2, 1.8, 9.2], to: [-3.6, 1.6, 8.4], look: [0.6, 1.2, 0], fov: 42, handheld: 0.02 },
    draw(t) { fingertipCard(t, vis(t, wt('bottom', 'car') - 0.5, BEAT.twist.start)); } },
  // the twist: a plastic bag
  { id: 'twist-bag', start: bs('twist'), set: SEA, state: seaSt({ floor: FLOOR_LANDED, sink: 0.2 }),
    cam: t => { const k = ease.inOut(prog(t, BEAT.twist.start, wt('twist', 'bag'))), f = [lerp(3.2, 8.4, k), lerp(0.6, 0.5, k), lerp(6.8, 4.6, k)];
      return { from: f, look: [lerp(1.6, 5.2, k), lerp(1.0, 0.1, k), lerp(0, 0.6, k)], fov: lerp(42, 36, prog(t, wt('twist', 'bag'), wt('twist', 'but'))), handheld: 0.02 }; } },
  { id: 'twist-27', start: at('twist', 'but', 0, -0.1), set: SEA, state: seaSt({ floor: FLOOR_LANDED, sink: 0.2 }),
    cam: { from: [12, 4.4, 11], to: [14, 5.4, 13], look: [3.2, 1.0, 0], fov: 44, handheld: 0.015 } },
  { id: 'outro', start: bs('outro'), set: SEA, state: seaSt({ floor: FLOOR_LANDED, sink: 0.2 }),
    cam: { from: [14, 5.4, 13], to: [16, 6.4, 15], look: [3.2, 1.0, 0], fov: 44 } },
];

// ---------------------------------------------------------------- HUD
const TOP_CHIP = 300, HUD_ON = T_SINK - 0.2;
function ruler(t, a) { // depth ruler down the left edge (square-root scale so the shallow milestones fit)
  if (a <= 0) return;
  const x = 58, y0 = 340, y1 = 1470, Y = d => y0 + (y1 - y0) * Math.sqrt(d / 10935), d = depth(t);
  ctx.save(); ctx.globalAlpha = a;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke();
  ctx.strokeStyle = ACCENT; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, Y(d)); ctx.stroke();
  ctx.font = `700 18px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.textBaseline = 'middle';
  for (const km of [1, 2, 4, 6, 8, 10]) { const y = Y(km * 1000); ctx.fillRect(x - 8, y - 1, 16, 2); ctx.fillText(`${km} km`, x + 14, y); }
  for (const g of GATES) { ctx.fillStyle = d >= g.d ? ACCENT : 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(x, Y(g.d), 6, 0, TAU); ctx.fill(); }
  const ym = Y(d); ctx.fillStyle = ACCENT; ctx.beginPath(); ctx.moveTo(x + 12, ym); ctx.lineTo(x + 34, ym - 12); ctx.lineTo(x + 34, ym + 12); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function hud(t, shot) {
  titleCard(t, { text: SCRIPT.titleCard, t0: 0, t1: T_SINK + 0.6, y: 330, size: 86 });
  const onCut = shot.id === 'everest', ha = vis(t, HUD_ON, BEAT.twist.start + 0.3, 0.3, 0.3) * (onCut ? 0 : 1);
  if (ha > 0) { // soft scrim behind the numbers
    const gr = ctx.createLinearGradient(0, 220, 0, 920);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.3, `rgba(0,0,0,${0.22 * ha})`); gr.addColorStop(0.7, `rgba(0,0,0,${0.12 * ha})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 220, W, 700);
  }
  const d = depth(t), sun = 100 * Math.exp(-d / 43.4);
  if (ha > 0) {
    ctx.save(); ctx.globalAlpha = ha;
    counter(t, { label: 'DEPTH', value: fmt(d), unit: 'm', t0: HUD_ON, t1: BEAT.twist.start + 0.3, y: 560, size: 140, color: d >= 10935 ? ACCENT : '#fff', pulseAt: T_LAND });
    readouts(t, [{ label: 'PRESSURE', value: fmt(1 + d / 10), unit: 'atm' }, { label: 'SUNLIGHT', value: sun >= 10 ? sun.toFixed(0) : sun.toFixed(1), unit: '%' }],
      { t0: HUD_ON + 0.2, t1: BEAT.twist.start + 0.3, y: 770, size: 60, gap: 420 });
    ctx.restore();
    ruler(t, ha);
  }
  chip(t, { text: 'SUNLIGHT FADES  ·  200 m', t0: wt('light', '200'), t1: wt('light', '332'), y: TOP_CHIP });
  chip(t, { text: 'DEEPEST SCUBA DIVE  ·  332 m', t0: wt('light', '332'), t1: wt('light', '1,000'), y: TOP_CHIP });
  chip(t, { text: 'TOTAL DARKNESS  ·  1,000 m', t0: wt('light', '1,000'), t1: BEAT.glow.start + 1.2, y: TOP_CHIP });
  chip(t, { text: '+1 ATMOSPHERE EVERY 10 m', t0: wt('pressure', 'Every') + 0.2, t1: BEAT.titanic.start, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: "TITANIC'S DEPTH  ·  3,800 m", t0: wt('titanic', '3,800'), t1: BEAT.fish.start, y: TOP_CHIP });
  chip(t, { text: 'DEEPEST FISH FILMED  ·  8,336 m', t0: wt('fish', '8,336'), t1: BEAT.everest.start, y: TOP_CHIP });
  chip(t, { text: 'CHALLENGER DEEP  ·  10,935 m', t0: T_LAND, t1: wt('bottom', 'car') - 0.4, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: 'PLASTIC BAG  ·  10,898 m  ·  FILMED 1998', t0: wt('twist', 'plastic') - 0.2, t1: wt('twist', 'people') + 0.4, y: TOP_CHIP, fill: '#ff5a4f', ink: '#fff' });
  chip(t, { text: 'PEOPLE EVER DOWN HERE: 27', t0: wt('twist', 'people') + 0.4, t1: BEAT.outro.start, y: TOP_CHIP });
  flash(t, T_BLACK + 0.25, 0.25, '255,245,210', 0.25);
  endCard(t, { t0: BEAT.outro.start, ...SCRIPT.endCard });
}

// ---------------------------------------------------------------- sound
function cues() {
  const c = [];
  const m = (t, level, o = {}) => c.push({ t, type: 'music', level, ...o });
  m(0, 1, { mood: 'tense', bpm: 88 }); m(BEAT.light.start, 2); m(T_BLACK, 1); m(BEAT.pressure.start, 2); m(BEAT.titanic.start, 3);
  m(BEAT.everest.start, 2); m(T_LAND - 0.05, 0); m(wt('bottom', 'pressure'), 1); m(wt('twist', 'bag') - 0.3, 0); m(wt('twist', 'Only'), 1); m(BEAT.outro.start, 2);
  c.push({ t: 0, type: 'waves', dur: T_SINK + 0.6, gain: 0.45, fadeIn: 0.05 });
  c.push({ t: T_SINK - 0.1, type: 'bubbles', dur: 1.8, gain: 0.8 }, { t: T_SINK, type: 'whoosh', gain: 0.6 });
  c.push({ t: T_SINK, type: 'rumble', dur: BEAT.outro.start + 2 - T_SINK, gain: 0.35, fadeIn: 1.5 });
  for (const w of ['200', '332', '1,000']) c.push({ t: wt('light', w), type: 'ping', gain: 0.8 });
  c.push({ t: T_BLACK + 0.25, type: 'click', gain: 0.9 });
  c.push({ t: BEAT.glow.start, type: 'whoosh', gain: 0.4 });
  c.push({ t: BEAT.pressure.start, type: 'whoosh', gain: 0.4 }, { t: wt('pressure', 'hundred'), type: 'crack', gain: 0.35 });
  c.push({ t: BEAT.titanic.start, type: 'riser', dur: wt('titanic', '3,800') - BEAT.titanic.start }, { t: wt('titanic', '3,800'), type: 'ping' });
  c.push({ t: BEAT.fish.start, type: 'whoosh', gain: 0.4 }, { t: wt('fish', '8,336'), type: 'ping' });
  c.push({ t: BEAT.everest.start, type: 'whoosh', gain: 0.6 }, { t: wt('everest', 'in') + 0.5, type: 'impact', shake: 0.3, gain: 0.6 }, { t: wt('everest', 'still'), type: 'pop', gain: 0.6 });
  c.push({ t: BEAT.bottom.start, type: 'riser', dur: T_LAND - BEAT.bottom.start, gain: 0.8 }, { t: T_LAND, type: 'impact', shake: 0.6, gain: 0.8 });
  c.push({ t: wt('bottom', 'car') - 0.5, type: 'pop', gain: 0.6 });
  c.push({ t: wt('twist', 'bag') - 0.1, type: 'down', gain: 0.5 }, { t: wt('twist', '27'), type: 'pop', gain: 0.6 });
  c.push({ t: BEAT.outro.start, type: 'whoosh', gain: 0.5 }, { t: wt('outro', 'Yes'), type: 'pop', gain: 0.5 });
  return c;
}

run({ shots, cues, hud, captionStyle: 'line', chunkMax: 7, lineMax: 30, captionY: 1335,
  captionsOff: t => t < wt('hook', 'straight') - 0.05 || t >= BEAT.outro.start });
