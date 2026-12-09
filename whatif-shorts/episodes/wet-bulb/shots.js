// "What if your city hit a 35 °C wet-bulb day?" What wet-bulb means, why sweat stops working, the core-temperature
// climb, where it has already happened, the blackout risk, then the twist: the lab limit is 31, not 35.
import * as THREE from 'three';
import { run, wt, BEAT, SCRIPT, project, camera, ctx, out, W, H, clamp, lerp, prog, ease, rnd, TAU, FONT } from '/engine3d/core3d.js';
import { person } from '/engine3d/toon.js';
import { hudReady, ACCENT, vis, titleCard, counter, readouts, chip, endCard, flash } from '/engine3d/hud.js';
import { heatCitySet, skinSet } from '/engine3d/heat.js';
import { globeSet, lonLat } from '/engine3d/sets.js';

await hudReady;
const at = (b, w, n = 0, off = 0) => () => wt(b, w, n) + off;
const bs = (b, off = 0) => () => BEAT[b].start + off;
const CITY = heatCitySet(), SKIN = skinSet(), G = globeSet();
const TOP_CHIP = 300, RED = '#ff5a4f', GREY = 'rgba(30,32,40,0.85)';

// ---------------------------------------------------------------- timeline
const T_IT = wt('hook', 'It') - 0.05, T_SCI = wt('hook', 'Scientists') - 0.15;
const T_40 = wt('explain', '40') - 0.1;
const T_STOP = wt('body', 'But') - 0.1;
const T_C0 = BEAT.core.start + 0.2, T_C40 = wt('core', '40'), T_C42 = wt('core', 'fail') + 0.3;
const coreAt = t => t < T_C40 ? 37 + 3 * ease.inOut(prog(t, T_C0, T_C40)) : 40 + 2 * ease.out(prog(t, T_C40, T_C42));
const T_OUT = wt('blackout', 'blackout') - 0.1;
const powerAt = t => 1 - ease.inOut(prog(t, T_OUT, T_OUT + 1.4));
const T_31 = wt('twist', '31') - 0.1;
const T_END = wt('outro', 'Tell') - 0.2;
const SIGN_AIR = { big: '40°', small: 'AIR TEMP', color: '#ffd34d' }, SIGN_WB = { big: '35°', small: 'WET-BULB', color: '#ff6a4a' };
const CAPY = { pos: [1.2, 0.16, -6.3], rotY: 0.35, mood: 'calm' };
const SPOTS = [['JACOBABAD', 68.45, 28.28, 'l'], ['RAS AL KHAIMAH', 55.94, 25.79, 'b'], ['DERA ISMAIL KHAN', 70.9, 31.83, 'l'], ['DHAHRAN', 50.1, 26.29, 'l'], ['JEDDAH', 39.19, 21.49, 'r']];

// ---------------------------------------------------------------- 2D pieces
function scrim(a, y0 = 220, h = 700) {
  if (a <= 0) return;
  const gr = ctx.createLinearGradient(0, y0, 0, y0 + h);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.3, `rgba(0,0,0,${0.3 * a})`); gr.addColorStop(0.7, `rgba(0,0,0,${0.16 * a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, y0, W, h);
}
function dim(a, rgb = '10,6,4') { if (a > 0) { ctx.fillStyle = `rgba(${rgb},${a})`; ctx.fillRect(0, 0, W, H); } }
function card(x, y, w, h, a, fill = '#f6f1e6') {
  ctx.save(); ctx.globalAlpha = a; ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
  ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, 28); ctx.fill(); ctx.restore();
}
// heat shimmer: re-blit thin strips of the finished 3D frame with a wobble (y0..y1 band, amp px)
function shimmer(t, y0, y1, amp) {
  if (amp <= 0) return;
  for (let y = y0; y < y1; y += 4) {
    const k = (y - y0) / (y1 - y0), dx = Math.sin(y * 0.045 + t * 9) * amp * (0.3 + 0.7 * k) + Math.sin(y * 0.11 - t * 5) * amp * 0.4;
    ctx.drawImage(out, 0, y, W, 4, dx, y, W, 4);
  }
}
// a thermometer: bulb at (x, y), tube up to height h; k 0..1 fill; wet: a blue wet sock on the bulb
function thermometer(x, y, h, k, color, wet = false, a = 1) {
  ctx.save(); ctx.globalAlpha = a; ctx.lineJoin = 'round';
  const r = 34, tw = 30;
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1c1c1e'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.roundRect(x - tw / 2 - 6, y - h, tw + 12, h, 22); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y + 6, r + 6, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y + 6, r - 4, 0, TAU); ctx.fill();
  const top = y - 18 - (h - 40) * clamp(k);
  ctx.fillRect(x - tw / 2 + 4, top, tw - 8, y - top + 4);
  for (let i = 1; i < 8; i++) { const yy = y - 18 - (h - 40) * i / 8; ctx.fillStyle = '#1c1c1e'; ctx.fillRect(x + tw / 2 + 6, yy - 2, 18, 4); }
  if (wet) {
    ctx.fillStyle = 'rgba(80,160,235,0.85)'; ctx.beginPath(); ctx.ellipse(x, y + 4, r + 16, r + 20, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(40,110,190,0.9)'; ctx.lineWidth = 5;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x - r - 10, y - 16 + i * 14); ctx.quadraticCurveTo(x, y - 6 + i * 14, x + r + 10, y - 16 + i * 14); ctx.stroke(); }
    for (let i = 0; i < 3; i++) {   // little drops falling off the sock
      const ph = (i * 0.33 + (ctx.__t || 0) * 0.9) % 1;
      ctx.fillStyle = `rgba(80,160,235,${0.9 * (1 - ph)})`; ctx.beginPath(); ctx.arc(x - 18 + i * 18, y + r + 26 + ph * 60, 7, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}
function label(text, x, y, size, color = '#1c1c1e', a = 1, weight = 800) {
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.font = `${weight} ${size}px ${FONT}`; ctx.letterSpacing = '3px'; ctx.fillText(text, x, y); ctx.restore();
}
// dry vs wet thermometer card
function thermoCard(t, a) {
  if (a <= 0) return;
  ctx.__t = t;
  card(150, 560, 780, 740, a);
  const kw = 0.5 + 0.12 * ease.inOut(prog(t, BEAT.explain.start + 0.2, BEAT.explain.start + 2.2));   // the wet one drops as water evaporates
  thermometer(380, 1160, 470, 0.66, RED, false, a); thermometer(700, 1160, 470, kw + 0.16 * (1 - prog(t, BEAT.explain.start + 0.2, BEAT.explain.start + 2.2)), '#4aa3e6', true, a);
  label('AIR', 380, 640, 30, '#55504a', a); label('WET-BULB', 700, 640, 30, '#55504a', a);
  const s = vis(t, T_40 - 0.05, Infinity, 0.2);
  label('40°', 380, 1270, 64, RED, a * s, 900); label('35°', 700, 1270, 64, '#2f7fd0', a * s, 900);
}
// a person on a card, getting hotter (k 0..1), with a core thermometer
function hotPerson(t, a, core) {
  if (a <= 0) return;
  const k = clamp((core - 37) / 5);
  card(120, 560, 840, 760, a, '#fbe7d6');
  ctx.save(); ctx.globalAlpha = a;
  const g = ctx.createRadialGradient(470, 1050, 40, 470, 1050, 420); g.addColorStop(0, `rgba(255,90,40,${0.35 * k})`); g.addColorStop(1, 'rgba(255,90,40,0)');
  ctx.fillStyle = g; ctx.fillRect(120, 560, 840, 760);
  person(450, 1270, 640, { skin: lerp(0, 1, k) > 0.6 ? '#e39a7c' : '#d9a07a', top: { color: '#3ecf8e' }, hair: '#3a2a20' },
    { expr: k < 0.45 ? 'worry' : 'sad', sweat: 0.4 + 0.6 * k, lids: 0.15 + 0.5 * k, tilt: 0.12 * k * Math.sin(t * 1.3) }, t);
  ctx.restore();
  thermometer(800, 1200, 520, (core - 36) / 7, core >= 40 ? RED : '#ff9a4a', false, a);
}
// pulsing hot-spot markers on the globe
const _v = new THREE.Vector3();
function hotspots(t, t0, a) {
  if (a <= 0) return;
  SPOTS.forEach(([name, lon, lat, side], i) => {
    const k = prog(t, t0 + i * 0.35, t0 + i * 0.35 + 0.3); if (k <= 0) return;
    G.group.localToWorld(_v.copy(lonLat(lon, lat, 10.05)));
    const n = _v.clone().normalize(), toCam = camera.position.clone().sub(_v);
    if (n.dot(toCam) <= 0) return;
    const p = project([_v.x, _v.y, _v.z]); if (!p) return;
    const ph = ((t - t0) * 1.2 + i * 0.3) % 1;
    ctx.save(); ctx.globalAlpha = a * k;
    ctx.strokeStyle = `rgba(255,90,60,${1 - ph})`; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(p.x, p.y, 14 + 46 * ph, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#ff5a3c'; ctx.shadowColor = 'rgba(255,90,60,0.9)'; ctx.shadowBlur = 20; ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, TAU); ctx.fill();
    ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 10; ctx.fillStyle = '#fff'; ctx.font = `800 26px ${FONT}`; ctx.letterSpacing = '2px';
    ctx.textAlign = side === 'l' ? 'right' : side === 'r' ? 'left' : 'center'; ctx.fillText(name, p.x + (side === 'l' ? -26 : side === 'r' ? 26 : 0), p.y + (side === 'b' ? 50 : 9));
    ctx.restore();
  });
}

// ---------------------------------------------------------------- shots
const street = (o = {}) => t => ({ haze: 1, sign: SIGN_AIR, capy: CAPY, ...o });
const shots = [
  // hook: a city street sinking into humid haze, then the sign flips to the wet-bulb
  { id: 'h-street', start: 0, set: CITY, punch: 0,
    state: t => ({ haze: 0.25 + 0.75 * prog(t, 0, T_SCI), sign: SIGN_AIR, capy: CAPY }),
    cam: { from: [-26, 1.7, 2.5], to: [-20, 1.75, 2.2], look: [6, 6, -2], fov: 50, handheld: 0.006 },
    draw(t) { shimmer(t, 1150, 1920, 2.5); } },
  { id: 'h-sign', start: () => T_SCI, set: CITY, state: street({ sign: SIGN_WB, capy: null }),
    cam: { from: [8.5, 2.3, -1.2], to: [8, 2.5, -1.8], look: [3.2, 3.9, -8], fov: 46, handheld: 0.008 } },
  // explain: dry vs wet thermometer
  { id: 'e-thermo', start: bs('explain'), set: CITY, punch: 0, state: street({ sign: SIGN_WB, capy: null }),
    cam: { from: [8, 2.5, -1.8], to: [7.6, 2.6, -2.2], look: [3.2, 3.9, -8], fov: 46, handheld: 0.006 },
    draw(t) { const a = vis(t, BEAT.explain.start + 0.05, Infinity, 0.25); dim(0.55 * a); thermoCard(t, a); } },
  // body: sweat evaporating, then just dripping
  { id: 'b-evap', start: bs('body'), set: SKIN, state: { evap: 1, heat: 1 },
    cam: { from: [0.5, -9, 4.2], to: [0, -8.2, 3.8], look: [0, 0.5, 0], fov: 40, handheld: 0.004 } },
  { id: 'b-drip', start: () => T_STOP, set: SKIN, punch: 0, state: t => ({ evap: 0.04, heat: 0, grow: ease.out(prog(t, T_STOP, T_STOP + 1.4)), drip: Math.max(0, t - T_STOP - 0.9) }),
    cam: { from: [0, -8.2, 3.8], to: [-0.4, -7.4, 3.4], look: [0, 0.3, 0], fov: 40, handheld: 0.004 } },
  // core: the heat builds up
  { id: 'c-core', start: bs('core'), set: CITY, punch: 0, state: street({ capy: { ...CAPY, mood: 'alarmed' } }),
    cam: { from: [-14, 1.6, 2.8], to: [-12, 1.65, 2.4], look: [6, 4, -4], fov: 50, handheld: 0.006 },
    draw(t) { shimmer(t, 1100, 1920, 3); const a = vis(t, BEAT.core.start + 0.05, Infinity, 0.25); dim(0.5 * a); hotPerson(t, a, coreAt(t)); } },
  // where: the Gulf and Pakistan
  { id: 'w-globe', start: bs('where'), set: G, punch: 0, state: { face: [55, 25], spin: 0.006, glow: 0.5 },
    cam: { from: [0, 3, 46], to: [0, 2.6, 37], look: [0, 1.2, 0], fov: 38, handheld: 0.004, ease: 'out' },
    draw(t) { hotspots(t, wt('where', 'Stations') - 0.1, 1); } },
  // blackout: the city at night, then the lights go
  { id: 'bo-night', start: bs('blackout'), set: CITY, punch: 0, state: t => ({ night: 1, power: powerAt(t), capy: null }),
    cam: { from: [-44, 15, 1], to: [-38, 13, 0.5], look: [20, 7, 0], fov: 50, handheld: 0.006 } },
  // twist: back to the street; the sign says 31
  { id: 'tw-sign', start: bs('twist'), set: CITY, state: t => street({ sign: t >= T_31 ? { big: '31°', small: 'REAL LIMIT', color: '#ff4a3a' } : SIGN_WB, capy: null })(t),
    cam: { from: [8.8, 2.2, -0.6], to: [7.6, 2.5, -1.8], look: [3.2, 3.9, -8], fov: 46, handheld: 0.008 } },
  { id: 'tw-street', start: at('twist', "That's", 0, -0.15), set: CITY, punch: 0, state: street({ sign: { big: '31°', small: 'REAL LIMIT', color: '#ff4a3a' } }),
    cam: { from: [-22, 1.7, 2.6], to: [-19, 1.7, 2.4], look: [6, 6, -2], fov: 50, handheld: 0.006 },
    draw(t) { shimmer(t, 1150, 1920, 3); } },
  // outro: the capybara in the shade
  { id: 'outro', start: bs('outro'), set: CITY, punch: 0, state: street({ sign: { big: '31°', small: 'REAL LIMIT', color: '#ff4a3a' }, capy: { ...CAPY, rotY: -0.9 } }),
    cam: { from: [7.5, 1.5, 4.2], to: [6.6, 1.55, 3.6], look: [1.8, 2.6, -7], fov: 46, handheld: 0.006 },
    draw(t) { shimmer(t, 1250, 1920, 2); } },
];

// ---------------------------------------------------------------- HUD
function hud(t) {
  const ta = vis(t, 0, T_SCI - 0.05, 0, 0.25);
  if (ta > 0) { const g = ctx.createLinearGradient(0, 0, 0, 760); g.addColorStop(0, `rgba(20,10,4,${0.6 * ta})`); g.addColorStop(0.6, `rgba(20,10,4,${0.35 * ta})`); g.addColorStop(1, 'rgba(20,10,4,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, 760); }
  titleCard(t, { text: SCRIPT.titleCard, t0: 0, t1: T_SCI - 0.05, y: 330, size: 84 });
  scrim(Math.max(vis(t, T_SCI, BEAT.explain.start), vis(t, BEAT.body.start, BEAT.core.start), vis(t, BEAT.where.start, BEAT.blackout.start), vis(t, BEAT.blackout.start, BEAT.outro.start)));
  readouts(t, [{ label: 'SURVIVABLE FOR', value: 'a few hours' }], { t0: wt('hook', 'nobody') - 0.1, t1: BEAT.explain.start, y: 560, size: 84 });
  chip(t, { text: 'THE THEORETICAL HUMAN LIMIT', t0: T_SCI, t1: BEAT.explain.start, y: TOP_CHIP, fill: RED, ink: '#fff' });
  chip(t, { text: '40 °C AIR · 70% HUMIDITY (OUR MATHS)', t0: T_40, t1: BEAT.body.start, y: TOP_CHIP, fill: ACCENT });
  readouts(t, [{ label: 'YOUR BODY AT REST', value: '≈100', unit: 'W' }], { t0: wt('body', '100') - 0.1, t1: T_STOP - 0.05, y: 560, size: 110 });
  chip(t, { text: 'EVAPORATING SWEAT CARRIES HEAT AWAY', t0: wt('body', 'Sweat') - 0.1, t1: T_STOP - 0.05, y: TOP_CHIP });
  chip(t, { text: 'AT 35: NO COOLING · SWEAT DRIPS', t0: T_STOP, t1: BEAT.core.start, y: TOP_CHIP, fill: RED, ink: '#fff' });
  const c = coreAt(t);
  counter(t, { label: 'CORE BODY TEMP', value: c, decimals: 1, unit: '°C', t0: BEAT.core.start + 0.1, t1: BEAT.where.start, y: 470, size: 120, color: c >= 40 ? RED : '#fff', pulseAt: T_C40 });
  chip(t, { text: '≈ +1.5 °C AN HOUR (OUR ROUGH MATHS)', t0: wt('core', 'about') - 0.1, t1: T_C40 - 0.1, y: TOP_CHIP, fill: GREY, ink: '#fff' });
  chip(t, { text: 'HEATSTROKE', t0: T_C40 - 0.05, t1: wt('core', 'Even') - 0.1, y: TOP_CHIP, fill: RED, ink: '#fff' });
  chip(t, { text: 'EVEN IN SHADE, WITH WATER', t0: wt('core', 'Even') - 0.1, t1: BEAT.where.start, y: TOP_CHIP });
  chip(t, { text: 'ALREADY RECORDED, BRIEFLY', t0: BEAT.where.start + 0.1, t1: wt('where', 'about') - 0.1, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: '≈14 TIMES, 1979–2017 · 1–2 H EACH', t0: wt('where', 'about') - 0.1, t1: BEAT.blackout.start, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: 'AIR CONDITIONING = LIFE SUPPORT', t0: BEAT.blackout.start + 0.1, t1: wt('blackout', 'One') - 0.1, y: TOP_CHIP });
  chip(t, { text: 'MODEL · PHOENIX HEAT WAVE + BLACKOUT', t0: wt('blackout', 'One') - 0.1, t1: BEAT.twist.start, y: TOP_CHIP, fill: RED, ink: '#fff' });
  readouts(t, [{ label: 'NEEDING EMERGENCY CARE', value: '≈ 1 in 2' }], { t0: wt('blackout', 'Half') - 0.1, t1: BEAT.twist.start, y: 560, size: 110 });
  chip(t, { text: 'THE REAL LIMIT', t0: BEAT.twist.start + 0.05, t1: T_31 - 0.1, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: 'LAB TESTS · PENN STATE 2022', t0: T_31 - 0.05, t1: wt('twist', "That's") - 0.15, y: TOP_CHIP, fill: ACCENT });
  readouts(t, [{ label: 'WET-BULB LIMIT, YOUNG & HEALTHY', value: '≈31', unit: '°C' }], { t0: T_31 - 0.05, t1: BEAT.outro.start, y: 560, size: 120 });
  chip(t, { text: '= 35 °C AIR AT 75% HUMIDITY', t0: wt('twist', "That's") - 0.1, t1: BEAT.outro.start, y: TOP_CHIP, fill: RED, ink: '#fff' });
  flash(t, T_STOP, 0.25, '255,255,255', 0.35);
  flash(t, T_OUT + 0.6, 0.3, '0,0,0', 0.5);
  flash(t, T_31, 0.3, '255,90,70', 0.4);
  endCard(t, { t0: T_END, ...SCRIPT.endCard });
}

// ---------------------------------------------------------------- sound
function cues() {
  const c = [];
  const m = (t, level, o = {}) => c.push({ t, type: 'music', level, ...o });
  m(0, 1, { mood: 'tense', bpm: 92 }); m(T_SCI, 2); m(BEAT.explain.start, 1); m(BEAT.body.start, 2); m(T_STOP, 1); m(BEAT.core.start, 3);
  m(BEAT.where.start, 2); m(BEAT.blackout.start, 2); m(T_OUT, 0); m(wt('blackout', 'Half'), 1); m(BEAT.twist.start - 0.1, 0); m(T_31, 3); m(BEAT.outro.start, 1);
  c.push({ t: 0, type: 'fire', dur: 3.6, gain: 0.12, fadeIn: 1.2 }, { t: 0.2, type: 'riser', dur: T_SCI - 0.2, gain: 0.3 });
  c.push({ t: T_SCI, type: 'impact', gain: 0.5, shake: 0.25 }, { t: T_SCI + 0.05, type: 'click', gain: 0.4 });
  c.push({ t: BEAT.explain.start, type: 'zip', gain: 0.4 }, { t: BEAT.explain.start + 0.4, type: 'bubbles', gain: 0.25 }, { t: T_40, type: 'pop', gain: 0.45 }, { t: T_40 + 0.15, type: 'pop', gain: 0.4 });
  c.push({ t: BEAT.body.start, type: 'whoosh', gain: 0.45 }, { t: wt('body', '100'), type: 'pop', gain: 0.45 });
  for (let i = 0; i < 6; i++) c.push({ t: wt('body', 'Sweat') + i * 0.3, type: 'bubbles', gain: 0.1, pan: rnd(i, 2) - 0.5 });
  c.push({ t: T_STOP, type: 'down', gain: 0.45 });
  for (let i = 0; i < 4; i++) c.push({ t: T_STOP + 1.0 + i * 0.35, type: 'ping', gain: 0.12, pan: rnd(i, 3) - 0.5 });
  c.push({ t: BEAT.core.start, type: 'whoosh', gain: 0.45 }, { t: T_C0, type: 'riser', dur: T_C40 - T_C0, gain: 0.5 }, { t: T_C0, type: 'count', dur: T_C42 - T_C0, gain: 0.2 });
  for (let i = 0; T_C0 + i * 0.55 < BEAT.where.start; i++) c.push({ t: T_C0 + i * 0.55, type: 'tick', gain: 0.18 });
  c.push({ t: T_C40, type: 'impact', gain: 0.6, shake: 0.4 }, { t: wt('core', 'organs'), type: 'crack', gain: 0.35 });
  c.push({ t: BEAT.where.start, type: 'whoosh', gain: 0.5 });
  for (let i = 0; i < SPOTS.length; i++) c.push({ t: wt('where', 'Stations') - 0.1 + i * 0.35, type: 'ping', gain: 0.22, pan: 0.2 - i * 0.1 });
  c.push({ t: BEAT.blackout.start, type: 'zip', gain: 0.35 }, { t: BEAT.blackout.start, type: 'rumble', dur: T_OUT - BEAT.blackout.start + 0.3, gain: 0.18, fadeIn: 0.5 });
  c.push({ t: T_OUT + 0.2, type: 'down', gain: 0.6 }, { t: T_OUT + 0.6, type: 'click', gain: 0.6 }, { t: wt('blackout', 'Half'), type: 'pop', gain: 0.45 });
  c.push({ t: BEAT.twist.start, type: 'riser', dur: T_31 - BEAT.twist.start, gain: 0.45 }, { t: T_31, type: 'impact', gain: 0.8, shake: 0.6 }, { t: T_31 + 0.05, type: 'click', gain: 0.4 });
  c.push({ t: wt('twist', "That's"), type: 'pop', gain: 0.45 });
  c.push({ t: BEAT.outro.start, type: 'fire', dur: 5, gain: 0.1, fadeIn: 1 });
  return c;
}

run({ shots, cues, hud, captionStyle: 'line', chunkMax: 7, lineMax: 30, captionY: 1335,
  fx: { ao: { radius: 1.6 }, bloom: { strength: 0.5, threshold: 1.0 } },
  captionsOff: t => t >= T_END });
