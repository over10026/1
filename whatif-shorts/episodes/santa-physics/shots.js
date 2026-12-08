// "What if Santa really delivered every present in one night?" The physics of one billion homes in 31 hours,
// then the twist: one part is real (the military has tracked Santa since 1955).
import * as THREE from 'three';
import { run, wt, BEAT, SCRIPT, project, ctx, W, H, clamp, lerp, prog, ease, rnd, TAU, FONT } from '/engine3d/core3d.js';
import { emoji } from '/engine3d/toon.js';
import { hudReady, ACCENT, SERIF, vis, titleCard, counter, readouts, chip, endCard, flash } from '/engine3d/hud.js';
import { villageSet, nightGlobeSet } from '/engine3d/winter.js';

await hudReady;
const at = (b, w, n = 0, off = 0) => () => wt(b, w, n) + off;
const bs = (b, off = 0) => () => BEAT[b].start + off;
const fmt = n => Math.round(n).toLocaleString('en-US');
const V = villageSet(), G = nightGlobeSet();
const TOP_CHIP = 300, GREEN = '#3ecf8e', RED = '#ff5a4f';

// ---------------------------------------------------------------- timeline
const T_MID = wt('rules', 'midnight') - 0.2;                 // route starts drawing
const T_SO = wt('speed', 'So') - 0.1, T_V = wt('speed', '2,000') + 0.3;
const T_BOOM = wt('boom', 'shock') - 0.05;
const T_BLINK = wt('stop', 'blink') + 0.05;
const T_HOT0 = wt('heat', 'Every'), T_HOT1 = wt('heat', 'power');
const T_SACK0 = wt('load', 'One') - 0.1, T_SACK1 = wt('load', 'tonnes');
const T_END = wt('outro', 'Send') - 0.25;
const sackAt = t => 1 + 39 * ease.inOut(prog(t, T_SACK0, T_SACK1 + 0.3));
const speedAt = t => 2060 * ease.in(prog(t, T_SO + 0.2, T_V));
const GLOBE = { face: [-150, 18], spin: 0.22 };
const routeK = t => 0.12 + 0.88 * ease.inOut(prog(t, T_MID, BEAT.speed.start + 3.0));

// team flying across the face of the Moon as seen from `cam` (s = sideways offset in m)
const _d = new THREE.Vector3(), _r = new THREE.Vector3(), _p = new THREE.Vector3();
function moonPass(cam, dist, s, extra = {}) {
  _d.copy(V.MOON).sub(_p.set(...cam)).normalize(); _r.set(-_d.z, 0, _d.x).normalize();
  _p.set(...cam).addScaledVector(_d, dist).addScaledVector(_r, s - 6.5);
  return { pos: [_p.x, _p.y - 1.5, _p.z], yaw: Math.atan2(-_r.z, _r.x), roll: 0.08, gallop: 1, ...extra };
}
const moonLook = (cam, drop) => { _d.copy(V.MOON).sub(_p.set(...cam)).normalize(); return [cam[0] + _d.x * 60, cam[1] + _d.y * 60 - drop, cam[2] + _d.z * 60]; };
const MCAM = [10, 1.6, 6];

// one house on the far side (n = 13: x = 0, z = 12.5) for the rooftop shots
const ROOF = V.roofs[4], RIDGE = ROOF.y - 0.4;   // n = 4: x = 0, z = -12.5, moonlit facade facing the street
const SKY_TEAM = [0, 70, 0];

// ---------------------------------------------------------------- 2D pieces
function scrim(a, y0 = 220, h = 700) {
  if (a <= 0) return;
  const gr = ctx.createLinearGradient(0, y0, 0, y0 + h);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.3, `rgba(0,0,0,${0.3 * a})`); gr.addColorStop(0.7, `rgba(0,0,0,${0.16 * a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, y0, W, h);
}
function dim(a) { if (a > 0) { ctx.fillStyle = `rgba(4,8,20,${a})`; ctx.fillRect(0, 0, W, H); } }
function sparkle(x, y, k, s = 1) {   // k 0..1 life
  if (k <= 0 || k >= 1) return;
  const a = Math.sin(Math.PI * k), r = (18 + 40 * k) * s;
  ctx.save(); ctx.globalAlpha = a; ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y); ctx.rotate(k * 1.5);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(255,240,180,1)'); g.addColorStop(1, 'rgba(255,200,80,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,245,200,0.95)'; ctx.lineWidth = 4 * s; ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) { const an = i * Math.PI / 2; ctx.beginPath(); ctx.moveTo(Math.cos(an) * r * 0.2, Math.sin(an) * r * 0.2); ctx.lineTo(Math.cos(an) * r * 1.3, Math.sin(an) * r * 1.3); ctx.stroke(); }
  ctx.restore();
}
function lids(t, t0, d = 0.32) {   // a blink: both eyelids close and open
  const k = prog(t, t0, t0 + d); if (k <= 0 || k >= 1) return;
  const c = Math.sin(Math.PI * k), h = (H / 2 + 40) * ease.out(c);
  ctx.fillStyle = '#05060a';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, h - 60); ctx.quadraticCurveTo(W / 2, h + 60, 0, h - 60); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(W, H); ctx.lineTo(W, H - h + 60); ctx.quadraticCurveTo(W / 2, H - h - 60, 0, H - h + 60); ctx.closePath(); ctx.fill();
}
function card(x, y, w, h, a) {
  ctx.save(); ctx.globalAlpha = a; ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#f6f1e6'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 28); ctx.fill(); ctx.restore();
}
function ship(x, y, w, k) {   // container ship icon, k = pop-in 0..1
  if (k <= 0) return;
  const s = ease.out(clamp(k)), h = w * 0.34;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const cols = ['#e2504a', '#3e7fd6', '#3ecf8e', '#ffd34d', '#8e6bd6', '#ff8a3d'];
  for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) { ctx.fillStyle = cols[(i * 3 + j * 5) % 6]; ctx.fillRect(-w * 0.42 + i * w * 0.075, -h * 0.25 - j * h * 0.2, w * 0.07, h * 0.18); }
  ctx.fillStyle = '#f2f2ee'; ctx.fillRect(w * 0.28, -h * 0.85, w * 0.1, h * 0.6);
  ctx.fillStyle = '#1f2f4a'; ctx.beginPath(); ctx.moveTo(-w / 2, -h * 0.25); ctx.lineTo(w / 2, -h * 0.25); ctx.lineTo(w * 0.42, h * 0.25); ctx.lineTo(-w * 0.46, h * 0.25); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c0392b'; ctx.fillRect(-w * 0.44, h * 0.1, w * 0.86, h * 0.15);
  ctx.restore();
}
function newspaper(t, a) {   // a generic 1950s "call Santa" ad with two digits swapped
  if (a <= 0) return;
  const x = 150, y = 830, w = 780, h = 470;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, y + h / 2); ctx.rotate(-0.035); ctx.translate(-W / 2, -(y + h / 2));
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 30; ctx.fillStyle = '#efe6cf'; ctx.fillRect(x, y, w, h); ctx.shadowBlur = 0;
  ctx.strokeStyle = '#2b2620'; ctx.lineWidth = 6; ctx.strokeRect(x + 22, y + 22, w - 44, h - 44);
  ctx.fillStyle = '#2b2620'; ctx.textAlign = 'center';
  ctx.font = `64px "${SERIF}"`; ctx.fillText('Kids! Call Santa', W / 2, y + 110);
  ctx.font = `600 30px ${FONT}`; ctx.fillText('ON HIS PRIVATE PHONE, DAY OR NIGHT', W / 2, y + 165);
  ctx.font = `800 82px ${FONT}`; ctx.fillText('ME 2-6681', W / 2 - 2, y + 290);
  ctx.font = `600 26px ${FONT}`; ctx.fillStyle = '#5a5146'; ctx.fillText('1955 NEWSPAPER AD · RECREATED', W / 2, y + 400);
  const sk = ease.out(prog(t, wt('twist', 'wrong') - 0.05, wt('twist', 'wrong') + 0.2));
  if (sk > 0) {
    ctx.save(); ctx.translate(W / 2 + 140, y + 250); ctx.rotate(-0.2); ctx.scale(2.2 - 1.2 * sk, 2.2 - 1.2 * sk); ctx.globalAlpha = a * sk;
    ctx.strokeStyle = '#d0302a'; ctx.lineWidth = 8; ctx.strokeRect(-210, -52, 420, 104);
    ctx.fillStyle = '#d0302a'; ctx.font = `900 62px ${FONT}`; ctx.textBaseline = 'middle'; ctx.fillText('WRONG NUMBER', 0, 4); ctx.restore();
  }
  ctx.restore();
}
function radar(t, k, { x = W / 2, y = 1040, r = 340, blip = [0.38, -0.4], label = 'SANTA' } = {}) {
  if (k <= 0) return;
  const s = 0.85 + 0.15 * ease.out(clamp(k));
  ctx.save(); ctx.globalAlpha = clamp(k); ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath(); ctx.arc(0, 0, r + 24, 0, TAU); ctx.fillStyle = '#1b2026'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = '#04170c'; ctx.fill(); ctx.clip();
  ctx.strokeStyle = 'rgba(80,255,140,0.28)'; ctx.lineWidth = 3;
  for (let i = 1; i <= 4; i++) { ctx.beginPath(); ctx.arc(0, 0, r * i / 4, 0, TAU); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.stroke();
  const a = t * 2.4;
  const cg = ctx.createConicGradient(a - 1.2, 0, 0);
  cg.addColorStop(0, 'rgba(80,255,140,0)'); cg.addColorStop(0.19, 'rgba(80,255,140,0.5)'); cg.addColorStop(0.191, 'rgba(80,255,140,0)');
  ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, a - 1.2, a); ctx.closePath(); ctx.fill();
  const dots = [[-0.5, 0.2], [0.6, 0.45], [-0.2, -0.65], [0.15, 0.7], blip];
  dots.forEach(([dx, dy], i) => {
    const ang = Math.atan2(dy, dx), since = ((a - ang) % TAU + TAU) % TAU, f = 1 - since / TAU, main = i === dots.length - 1;
    ctx.globalAlpha = clamp(k) * (main ? 0.55 + 0.45 * f : 0.25 * f);
    ctx.fillStyle = main ? '#ff5a4a' : '#7dffa8'; ctx.beginPath(); ctx.arc(dx * r, dy * r, main ? 16 : 9, 0, TAU); ctx.fill();
  });
  ctx.restore();
  ctx.save(); ctx.globalAlpha = clamp(k); ctx.font = `800 34px ${FONT}`; ctx.letterSpacing = '4px'; ctx.fillStyle = '#ff8a7a'; ctx.textAlign = 'left';
  ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 10; ctx.fillText(label, x + blip[0] * r * s + 28, y + blip[1] * r * s - 18); ctx.restore();
}
function deerGrid(t, t0, t1) {   // 1 reindeer, then a herd that keeps multiplying
  const k = prog(t, t0, t1); if (k <= 0) return;
  const n = Math.max(1, Math.round(Math.pow(30, ease.inOut(k)))), cols = n, rows = Math.ceil(n * 0.62);
  const size = Math.min(380, 940 / cols), x0 = W / 2 - (cols - 1) * size / 2, y0 = 1060 - (rows - 1) * size / 2;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) emoji('🦌', x0 + i * size, y0 + j * size, size * 0.92, clamp(k * 6));
}

// ---------------------------------------------------------------- shots
const village = (o = {}) => t => ({ moon: 1, snow: 1, smoke: 0.7, ...o });
const teamFX = (p, ap = 0.0028) => ({ dof: { at: p, aperture: ap, maxblur: 0.012 } });
const shots = [
  // hook: the team crosses the Moon over the village
  { id: 'h-moon', start: 0, set: V, punch: 0,
    state: t => ({ moon: 1, snow: 1, smoke: 0.7, team: moonPass(MCAM, 70, lerp(-34, 24, prog(t, 0, BEAT.rules.start))) }),
    cam: { from: MCAM, to: [10.5, 1.7, 5.4], look: moonLook(MCAM, 2), fov: 54, handheld: 0.008 } },
  // rules: the village, then the night globe with the midnight line
  { id: 'r-street', start: bs('rules'), set: V, state: village({ capy: { pos: [-16.5, 0, 3.3], rotY: Math.PI - 0.95, mood: 'happy', lookUp: 0.12 } }),
    cam: { from: [-26.5, 1.6, 2.4], to: [-24.5, 1.65, 2.2], look: [0, 3.4, -1.5], fov: 48, handheld: 0.01 } },
  { id: 'r-globe', start: at('rules', 'If', 0, -0.1), set: G,
    state: t => ({ ...GLOBE, lights: 1, midnight: vis(t, T_MID, Infinity, 0.5), route: { t0: T_MID, k: routeK(t) }, glow: 0.5 }),
    cam: { from: [0, 3, 64], to: [0, 3, 60], look: [0, 0.6, 0], fov: 33, handheld: 0.006 } },
  // speed: the whole route, then the sleigh winding up to 2,060 km/s
  { id: 's-route', start: bs('speed'), set: G, punch: 0,
    state: t => ({ ...GLOBE, lights: 1, midnight: 1, route: { t0: T_MID, k: routeK(t) }, glow: 0.5 }),
    cam: { from: [0, 3, 60], to: [0, 6, 84], look: [0, 0.6, 0], fov: 33, handheld: 0.006, ease: 'out' } },
  { id: 's-sleigh', start: () => T_SO, set: V,
    state: t => { const k = speedAt(t) / 2060; return village({ moon: 0, team: { pos: SKY_TEAM, gallop: 1, streak: k, roll: 0.05 * Math.sin(t * 2) } })(t); },
    cam: { from: [19, 72.2, 15], to: [17, 72.0, 13.5], look: [5.5, 71.2, 0], fov: 46, handheld: 0.03 }, fx: teamFX([5, 71.5, 0], 0.0018) },
  // stop: frozen on one roof, then a thousand chimneys in a blink
  { id: 'st-roof', start: bs('stop'), set: V,
    state: village({ freeze: 33.3, smoke: 0.4, team: { pos: [ROOF.x - 3.5, RIDGE - 0.1, ROOF.z], gallop: 0 } }),
    cam: { from: [ROOF.x + 4.2, RIDGE + 2.3, -3.6], to: [ROOF.x + 3.6, RIDGE + 2.1, -3.2], look: [ROOF.x - 1.0, RIDGE + 0.9, ROOF.z], fov: 46, handheld: 0.006 },
    fx: teamFX([ROOF.x, RIDGE + 1, ROOF.z], 0.0022) },
  { id: 'st-blink', start: at('stop', 'thousand', 0, -0.32), set: V, state: village({ smoke: 0.5 }),
    cam: { from: [-38, 42, 44], to: [-35, 40, 41], look: [2, 0, 0], fov: 46, handheld: 0.006 },
    draw(t) {
      const t0 = wt('stop', 'thousand') - 0.05, t1 = T_BLINK - 0.05;
      V.chimneys.forEach((c, i) => { const p = project([c.x, c.y + 0.6, c.z]); if (p) sparkle(p.x, p.y, prog(t, t0 + (t1 - t0) * (i / V.chimneys.length), t0 + (t1 - t0) * (i / V.chimneys.length) + 0.5), 0.9); });
      lids(t, T_BLINK);
    } },
  // boom: the pass, the shock wave, the glass
  { id: 'b-pass', start: bs('boom'), set: V,
    state: t => village({ team: { pos: [lerp(-60, 200, prog(t, T_BOOM - 0.9, T_BOOM - 0.1)), 26, -4], heat: 0.5, shock: 1, streak: 1, gallop: 1 } })(t),
    cam: { from: [-6, 1.7, 2.5], to: [-5.5, 1.7, 2.4], look: [8, 11, -3], fov: 56, handheld: 0.012 } },
  { id: 'b-shatter', start: () => T_BOOM - 0.06, set: V, punch: 0,
    state: t => village({ shatter: t - T_BOOM })(t),
    cam: { from: [-34, 6.5, 0.4], to: [-29, 5.8, 0.2], look: [12, 3.2, 0], fov: 50, handheld: 0.012 } },
  { id: 'b-aerial', start: at('boom', 'Windows', 0, -0.1), set: V,
    state: t => village({ shatter: t - T_BOOM, ring: (t - wt('boom', 'Windows') + 0.1) * 0.55, puffs: 0 })(t),
    cam: { from: [-62, 42, 34], to: [-57, 38, 30], look: [8, 0, 0], fov: 48, handheld: 0.008 } },
  // heat: plasma at the nose, then a meteor over the village
  { id: 'he-team', start: bs('heat'), set: V,
    state: t => { const h = ease.in(prog(t, T_HOT0 - 0.4, T_HOT1)); return village({ team: { pos: SKY_TEAM, gallop: 1, heat: 0.1 + 0.9 * h, shock: 0.3 + 0.7 * h, streak: 1, roll: 0.04 * Math.sin(t * 3) } })(t); },
    cam: { from: [26, 74, 12], to: [22, 73, 10.5], look: [7, 71.2, 0], fov: 42, handheld: 0.035 }, fx: teamFX([7, 71.2, 0], 0.002),
    draw(t) { const h = prog(t, T_HOT0, T_HOT1); if (h > 0) { const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, H * 0.7); g.addColorStop(0, 'rgba(255,120,40,0)'); g.addColorStop(1, `rgba(255,90,30,${0.35 * h})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); } } },
  { id: 'he-meteor', start: at('heat', 'team', 0, -0.3), set: V,
    state: t => village({ team: { pos: [lerp(-40, 170, prog(t, wt('heat', 'team') - 0.3, BEAT.load.start)), 85, -130], yaw: 0, pitch: -0.12, heat: 1, shock: 0.6, streak: 1, scale: 1.4 } })(t),
    cam: { from: [-22, 1.6, 2.2], to: [-21, 1.7, 2.0], look: [10, 30, -40], fov: 56, handheld: 0.012 } },
  // load: the sack outgrows the village, ten container ships, a herd of reindeer
  { id: 'l-sack', start: bs('load'), set: V, punch: 0,
    state: t => village({ shatter: 99, team: { pos: [40, 0.02, 0.6], gallop: 0, sack: sackAt(t) } })(t),
    cam: t => { const sc = sackAt(t), d = 9 + 1.9 * sc; return { from: [39.25 - d, 1.8 + 0.2 * sc, lerp(1.6, 2.2, sc / 40)], look: [38, 1.4 + 0.5 * sc, 0], fov: 50, handheld: 0.01, ease: 'linear' }; } },
  { id: 'l-ships', start: at('load', 'ten', 0, -0.1), set: V, punch: 0,
    state: village({ shatter: 99, team: { pos: [40, 0.02, 0.6], gallop: 0, sack: 40 } }),
    cam: { from: [-45, 9.8, 2.2], to: [-48, 10.2, 2.2], look: [38, 21.4, 0], fov: 50, handheld: 0.01 },
    draw(t) {
      const a = vis(t, wt('load', 'ten') - 0.05, Infinity, 0.2); dim(0.45 * a); card(90, 840, 900, 470, a);
      ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#1c1c1e'; ctx.textAlign = 'center'; ctx.font = `800 34px ${FONT}`; ctx.letterSpacing = '3px';
      ctx.fillText("10 × THE WORLD'S BIGGEST", W / 2, 905); ctx.fillText('CONTAINER SHIP', W / 2, 950); ctx.restore();
      for (let i = 0; i < 10; i++) ship(230 + (i % 5) * 155, 1065 + Math.floor(i / 5) * 140, 140, prog(t, wt('load', 'ten') + i * 0.09, wt('load', 'ten') + i * 0.09 + 0.25) * a);
      ctx.save(); ctx.globalAlpha = a * 0.8; ctx.fillStyle = '#4a4540'; ctx.textAlign = 'center'; ctx.font = `600 24px ${FONT}`; ctx.fillText('≈ 240,000 TONNES EACH', W / 2, 1275); ctx.restore();
    } },
  { id: 'l-deer', start: at('load', "You'd", 0, -0.1), set: V, punch: 0,
    state: village({ shatter: 99, team: { pos: [40, 0.02, 0.6], gallop: 0, sack: 40 } }),
    cam: { from: [-48, 10.2, 2.2], to: [-51, 10.6, 2.2], look: [38, 21.4, 0], fov: 50, handheld: 0.01 },
    draw(t) { dim(0.5 * vis(t, wt('load', "You'd") - 0.1, Infinity, 0.2)); deerGrid(t, wt('load', "You'd"), wt('load', 'it') + 0.2); } },
  // twist: the newspaper ad, the radar
  { id: 't-ad', start: bs('twist'), set: V, state: village({ capy: { pos: [-16.5, 0, 3.3], rotY: Math.PI - 0.95, mood: 'happy', lookUp: 0.12 } }),
    cam: { from: [-24.5, 1.65, 2.2], to: [-23.5, 1.7, 2.1], look: [0, 3.4, -1.5], fov: 48, handheld: 0.008 },
    draw(t) { const a = vis(t, wt('twist', 'In') - 0.1, Infinity, 0.3); dim(0.55 * a); newspaper(t, a); } },
  { id: 't-radar', start: at('twist', 'military', 0, -0.15), set: G,
    state: t => ({ ...GLOBE, lights: 1, midnight: 1, route: { t0: T_MID, k: 1 }, glow: 0.5 }),
    cam: { from: [0, 6, 84], to: [0, 5, 78], look: [0, 0.6, 0], fov: 33, handheld: 0.006 },
    draw(t) { const a = vis(t, wt('twist', 'military') - 0.15, Infinity, 0.3); dim(0.62 * a); radar(t, a); } },
  // outro: back to the Moon
  { id: 'outro', start: bs('outro'), set: V, punch: 0,
    state: t => ({ moon: 1, snow: 1, smoke: 0.7, team: moonPass(MCAM, 70, lerp(-30, 30, prog(t, BEAT.outro.start, T_END + 1))) }),
    cam: { from: [10.5, 1.7, 5.4], to: [11, 1.8, 4.8], look: moonLook(MCAM, 2), fov: 54, handheld: 0.006 } },
];

// ---------------------------------------------------------------- HUD
function hud(t) {
  titleCard(t, { text: SCRIPT.titleCard, t0: 0, t1: BEAT.rules.start - 0.05, y: 330, size: 84 });
  scrim(Math.max(vis(t, wt('rules', '2.4') - 0.1, T_MID - 0.3), vis(t, T_SO, BEAT.boom.start + 4.5), vis(t, T_HOT0 - 0.2, BEAT.load.start), vis(t, T_SACK0, wt('load', 'ten') - 0.1)));
  readouts(t, [{ label: 'CHILDREN', value: '2.4 billion' }, { label: 'HOMES', value: '≈1 billion' }], { t0: wt('rules', '2.4') - 0.1, t1: T_MID - 0.3, y: 640, size: 64, gap: 470 });
  chip(t, { text: 'CHASING MIDNIGHT WEST', t0: wt('rules', 'chases') - 0.1, t1: wt('rules', '31') - 0.15, y: TOP_CHIP });
  chip(t, { text: '31 HOURS OF CHRISTMAS EVE', t0: wt('rules', '31') - 0.1, t1: BEAT.speed.start, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: 'ROUTE ≈ 230 MILLION KM', t0: wt('speed', 'route') - 0.1, t1: wt('speed', 'one') - 0.1, y: TOP_CHIP });
  chip(t, { text: '1.5 × THE EARTH–SUN DISTANCE', t0: wt('speed', 'one') - 0.1, t1: T_SO, y: TOP_CHIP, fill: ACCENT });
  const v = speedAt(t);
  counter(t, { label: 'SLEIGH SPEED', value: fmt(v), unit: 'km/s', t0: T_SO + 0.1, t1: BEAT.stop.start, y: 560, size: 140, color: v > 2059 ? ACCENT : '#fff', pulseAt: T_V });
  readouts(t, [{ label: 'MACH', value: '6,000' }, { label: 'VS FASTEST SPACECRAFT', value: '11×' }], { t0: wt('speed', "That's") - 0.1, t1: BEAT.stop.start, y: 790, size: 60, gap: 470 });
  readouts(t, [{ label: 'TIME PER HOME', value: '0.0001', unit: 's' }], { t0: BEAT.stop.start + 0.1, t1: wt('stop', 'thousand') - 0.35, y: 600, size: 96 });
  chip(t, { text: '≈1,000 HOMES PER BLINK', t0: wt('stop', 'thousand') - 0.1, t1: BEAT.boom.start, y: TOP_CHIP, fill: ACCENT });
  readouts(t, [{ label: "VS CONCORDE'S BOOM", value: '1,000×' }], { t0: wt('boom', 'thousand') - 0.1, t1: wt('boom', 'Windows') - 0.1, y: 600, size: 96 });
  chip(t, { text: 'STILL THAT STRONG 5 KM AWAY', t0: wt('boom', 'even') - 0.1, t1: wt('boom', 'Windows') - 0.1, y: TOP_CHIP, fill: RED, ink: '#fff' });
  chip(t, { text: 'WINDOWS BREAK AT ~0.5 PSI', t0: wt('boom', 'Windows') - 0.05, t1: BEAT.heat.start, y: TOP_CHIP });
  readouts(t, [{ label: "× HUMANITY'S TOTAL POWER", value: '300,000' }, { label: 'ON EACH', value: '1', unit: 'm²' }], { t0: wt('heat', '300,000') - 0.1, t1: wt('heat', 'team') - 0.3, y: 600, size: 72, gap: 470 });
  chip(t, { text: 'BURNS UP LIKE A METEOR', t0: wt('heat', 'burns') - 0.1, t1: BEAT.load.start, y: TOP_CHIP, fill: RED, ink: '#fff' });
  chip(t, { text: '1 KG PER CHILD (OUR GUESS)', t0: T_SACK0, t1: wt('load', 'ten') - 0.1, y: TOP_CHIP });
  readouts(t, [{ label: 'PRESENTS', value: '2.4 million', unit: 'tonnes' }], { t0: wt('load', '2.4') - 0.1, t1: wt('load', 'ten') - 0.1, y: 600, size: 84 });
  const deer = 18e6 * ease.in(prog(t, wt('load', "You'd"), wt('load', 'reindeer') + 0.2));
  counter(t, { label: 'REINDEER NEEDED', value: fmt(deer), t0: wt('load', "You'd") - 0.05, t1: BEAT.twist.start, y: 560, size: 120, color: deer >= 18e6 - 1 ? ACCENT : '#fff', pulseAt: wt('load', 'reindeer') + 0.2 });
  chip(t, { text: 'BUT THIS PART IS REAL', t0: BEAT.twist.start + 0.05, t1: wt('twist', '1955') - 0.1, y: TOP_CHIP, fill: GREEN, ink: '#0d2a1d' });
  chip(t, { text: '1955 · COLORADO SPRINGS', t0: wt('twist', '1955') - 0.1, t1: wt('twist', 'military') - 0.15, y: TOP_CHIP, fill: ACCENT });
  chip(t, { text: 'THE AIR DEFENCE HOTLINE RANG', t0: wt('twist', 'military') - 0.1, t1: wt('twist', 'colonel') - 0.1, y: TOP_CHIP, fill: RED, ink: '#fff' });
  chip(t, { text: 'THE COLONEL PLAYED ALONG', t0: wt('twist', 'colonel') - 0.1, t1: wt('twist', 'tracked') - 0.1, y: TOP_CHIP, fill: GREEN, ink: '#0d2a1d' });
  chip(t, { text: 'TRACKED EVERY CHRISTMAS EVE SINCE', t0: wt('twist', 'tracked') - 0.1, t1: BEAT.outro.start, y: TOP_CHIP, fill: ACCENT });
  readouts(t, [{ label: 'CALLS ON 24 DEC 2024', value: '380,000' }], { t0: wt('twist', 'tracked') - 0.1, t1: BEAT.outro.start, y: 560, size: 84 });
  chip(t, { text: 'TRACKING STARTS 24 DEC', t0: BEAT.outro.start + 0.1, t1: T_END, y: TOP_CHIP, fill: ACCENT });
  flash(t, T_BOOM, 0.45, '235,245,255', 0.9);
  flash(t, BEAT.twist.start, 0.3, '255,255,255', 0.45);
  endCard(t, { t0: T_END, ...SCRIPT.endCard });
}

// ---------------------------------------------------------------- sound
function cues() {
  const c = [];
  const m = (t, level, o = {}) => c.push({ t, type: 'music', level, ...o });
  m(0, 1, { mood: 'wonder', bpm: 100 }); m(BEAT.rules.start, 2); m(T_SO, 3); m(BEAT.stop.start, 1); m(T_BOOM - 0.05, 0); m(wt('boom', 'Windows'), 2);
  m(BEAT.heat.start, 3); m(BEAT.load.start, 2); m(BEAT.twist.start - 0.1, 0); m(wt('twist', '1955'), 1); m(wt('twist', 'military'), 2); m(BEAT.outro.start, 2);
  for (let i = 0; i < 6; i++) c.push({ t: 0.3 + i * 0.55, type: 'bell', gain: 0.12, pan: rnd(i, 3) - 0.5 });
  c.push({ t: 0.6, type: 'whoosh', gain: 0.35, pan: -0.6 });
  c.push({ t: BEAT.rules.start, type: 'whoosh', gain: 0.4 }, { t: wt('rules', '2.4'), type: 'pop', gain: 0.45 }, { t: wt('rules', 'billion', 1), type: 'pop', gain: 0.45 });
  c.push({ t: wt('rules', 'If') - 0.1, type: 'whoosh', gain: 0.45 }, { t: wt('rules', '31'), type: 'pop', gain: 0.5 });
  c.push({ t: BEAT.speed.start, type: 'zip', gain: 0.4 }, { t: wt('speed', 'one'), type: 'pop', gain: 0.4 });
  c.push({ t: T_SO, type: 'whoosh', gain: 0.6 }, { t: T_SO + 0.2, type: 'riser', dur: T_V - T_SO, gain: 0.6 }, { t: T_SO + 0.2, type: 'count', dur: T_V - T_SO - 0.2, gain: 0.22 });
  c.push({ t: T_V, type: 'impact', gain: 0.5, shake: 0.3 }, { t: wt('speed', "That's"), type: 'pop', gain: 0.45 }, { t: wt('speed', 'fastest'), type: 'pop', gain: 0.4 });
  c.push({ t: BEAT.stop.start, type: 'down', gain: 0.4 }, { t: BEAT.stop.start + 0.05, type: 'tick', gain: 0.4 });
  for (let i = 0; i < 12; i++) c.push({ t: wt('stop', 'thousand') + i * 0.13, type: 'ping', gain: 0.12, pan: rnd(i, 9) * 1.6 - 0.8 });
  c.push({ t: T_BLINK, type: 'click', gain: 0.5 });
  c.push({ t: T_BOOM - 0.6, type: 'whoosh', gain: 0.8, pan: -0.6 }, { t: T_BOOM - 0.3, type: 'whoosh', gain: 0.7, pan: 0.6 });
  c.push({ t: T_BOOM, type: 'impact', gain: 1, shake: 1 }, { t: T_BOOM + 0.02, type: 'crack', gain: 0.8 }, { t: T_BOOM, type: 'rumble', dur: 3.2, gain: 0.5, fadeIn: 0.05 });
  for (let i = 0; i < 16; i++) c.push({ t: T_BOOM + 0.05 + i * 0.07 + rnd(i, 4) * 0.05, type: 'ping', gain: 0.16, pan: rnd(i, 5) * 1.8 - 0.9 });
  c.push({ t: wt('boom', 'thousand'), type: 'pop', gain: 0.45 });
  c.push({ t: wt('boom', 'Windows') - 0.1, type: 'crack', gain: 0.5 });
  for (let i = 0; i < 10; i++) c.push({ t: wt('boom', 'Windows') + i * 0.09, type: 'ping', gain: 0.14, pan: rnd(i, 6) * 1.6 - 0.8 });
  c.push({ t: BEAT.heat.start, type: 'whoosh', gain: 0.5 }, { t: T_HOT0 - 0.4, type: 'fire', dur: BEAT.load.start - T_HOT0 + 0.4, gain: 0.55, fadeIn: 1.5 }, { t: T_HOT0, type: 'riser', dur: T_HOT1 - T_HOT0, gain: 0.5 });
  c.push({ t: wt('heat', '300,000'), type: 'pop', gain: 0.5 }, { t: wt('heat', 'team') - 0.3, type: 'whoosh', gain: 0.9 }, { t: wt('heat', 'meteor'), type: 'impact', gain: 0.45, shake: 0.4 });
  c.push({ t: BEAT.load.start, type: 'down', gain: 0.4 }, { t: T_SACK0, type: 'wobble', gain: 0.4 }, { t: wt('load', '2.4'), type: 'pop', gain: 0.5 });
  for (let i = 0; i < 10; i++) c.push({ t: wt('load', 'ten') + i * 0.09, type: 'pop', gain: 0.22, pan: (i % 5) / 2.5 - 0.8 });
  c.push({ t: wt('load', "You'd") - 0.05, type: 'count', dur: wt('load', 'reindeer') + 0.2 - wt('load', "You'd"), gain: 0.22 }, { t: wt('load', 'reindeer') + 0.2, type: 'pop', gain: 0.5 });
  c.push({ t: BEAT.twist.start, type: 'bell', gain: 0.5 }, { t: BEAT.twist.start + 0.1, type: 'whoosh', gain: 0.4 });
  c.push({ t: wt('twist', 'In') - 0.1, type: 'zip', gain: 0.4 }, { t: wt('twist', 'wrong') + 0.05, type: 'impact', gain: 0.4 });
  for (let i = 0; i < 4; i++) c.push({ t: wt('twist', 'military') + 0.3 + i * (TAU / 2.4), type: 'ping', gain: 0.22, pan: 0.3 });
  c.push({ t: wt('twist', 'tracked'), type: 'pop', gain: 0.45 });
  for (let i = 0; i < 5; i++) c.push({ t: BEAT.outro.start + 0.2 + i * 0.6, type: 'bell', gain: 0.12, pan: rnd(i, 7) - 0.5 });
  return c;
}

run({ shots, cues, hud, captionStyle: 'line', chunkMax: 7, lineMax: 30, captionY: 1335,
  fx: { ao: { radius: 1.2 }, bloom: { strength: 0.55, threshold: 1.0 } },
  captionsOff: t => t >= T_END });
