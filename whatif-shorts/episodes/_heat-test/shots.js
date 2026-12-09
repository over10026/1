// Test harness for engine3d/heat.js (stills at 0.1, 0.4, 0.7, 1.0, 1.3, 1.6, 1.9)
import { run, ctx, out, W, H, TAU, clamp } from '/engine3d/core3d.js';
import { person } from '/engine3d/toon.js';
import { heatCitySet, skinSet } from '/engine3d/heat.js';
import { hudReady } from '/engine3d/hud.js';
await hudReady;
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
  }
  ctx.restore();
}

const C = heatCitySet(), K = skinSet();
const capy = { pos: [1, 0.16, -6.2], rotY: 0.3, mood: 'calm' };
const shots = [
  { id: 'street', start: 0, set: C, state: { haze: 0, sign: { big: '46°', small: 'AIR TEMP' }, capy }, cam: { from: [-26, 1.7, 2.5], look: [6, 6, -2], fov: 50, handheld: 0 } },
  { id: 'haze', start: 0.3, set: C, state: { haze: 1, sign: { big: '35°', small: 'WET-BULB', color: '#ff6a4a' }, capy }, cam: { from: [-26, 1.7, 2.5], look: [6, 6, -2], fov: 50, handheld: 0 },
    draw(t) { shimmer(t, 1000, 1920, 3); dim(0.5); card(140, 560, 800, 760, 1); thermometer(380, 1140, 460, 0.8, '#ff5a4f'); thermometer(700, 1140, 460, 0.62, '#4aa3e6', true); person(540, 1900, 700, { skin: '#d9a07a', top: { color: '#3ecf8e' }, hair: 'short' }, { expr: 'worry', sweat: 1, lids: 0.4 }, t); } },
  { id: 'sign', start: 0.6, set: C, state: { haze: 0.6, sign: { big: '35°', small: 'WET-BULB', color: '#ff6a4a' }, capy }, cam: { from: [8, 2.2, -1], look: [3, 3.8, -8], fov: 46, handheld: 0 } },
  { id: 'night', start: 0.9, set: C, state: { night: 1, power: 1, capy }, cam: { from: [-40, 14, 0], look: [20, 8, 0], fov: 50, handheld: 0 } },
  { id: 'blackout', start: 1.2, set: C, state: { night: 1, power: 0.35 }, cam: { from: [-40, 14, 0], look: [20, 8, 0], fov: 50, handheld: 0 } },
  { id: 'skin-evap', start: 1.5, set: K, state: { evap: 1 }, cam: { from: [0, -9, 4.2], look: [0, 0.5, 0], fov: 40, handheld: 0 } },
  { id: 'skin-drip', start: 1.8, set: K, state: { evap: 0, grow: 1, drip: 1.5 }, cam: { from: [0, -9, 4.2], look: [0, 0.5, 0], fov: 40, handheld: 0 } },
];
run({ shots, cues: () => [], captionsOff: () => true, fx: { ao: true, bloom: true } });
