// Flat 2D cartoon layer drawn over the 3D render: characters, faces, callouts, buttons.
// Characters are drawn in a 1000-unit-tall local space (feet at 0, top of head at -1000).
import { ctx, TAU, clamp, lerp, ease, prog, FONT, W } from './core3d.js';

const LINE = '#1c1c1e';
const MOUTH = '#6b1d1d';

function rr(x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
const fs = (fill, lw = 12) => { ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = LINE; ctx.stroke(); };

// ---------------------------------------------------------------- face (shared by people, trees, clouds)
// Face features around (0, -790) with a 210-unit head radius.
export function face(pose, spec = {}, t = 0, opt = {}) {
  const expr = pose.expr || 'smile';
  const [lx, ly] = pose.look || [0, 0];
  const phase = spec.phase || 0;
  const blink = pose.blink ?? ((t * 0.55 + phase) % 3.1 < 0.11);
  const es = opt.eyeScale || 1;
  // eyes
  for (const sd of [-1, 1]) {
    const ex = sd * 78 * (opt.eyeSpread || 1), ey = -815;
    if (expr === 'laugh') {
      ctx.beginPath(); ctx.moveTo(ex - 45, ey + 10); ctx.quadraticCurveTo(ex, ey - 45, ex + 45, ey + 10);
      ctx.lineWidth = 16; ctx.strokeStyle = LINE; ctx.stroke(); continue;
    }
    if (blink) {
      ctx.beginPath(); ctx.moveTo(ex - 50, ey); ctx.quadraticCurveTo(ex, ey + 18, ex + 50, ey);
      ctx.lineWidth = 14; ctx.strokeStyle = LINE; ctx.stroke(); continue;
    }
    const r = (expr === 'shock' ? 70 : 60) * es;
    ctx.beginPath(); ctx.arc(ex, ey, r, 0, TAU); fs('#fff', 11);
    const pr = (expr === 'shock' ? 16 : 23) * es;
    ctx.beginPath(); ctx.arc(ex + lx * 22, ey + ly * 18, pr, 0, TAU); ctx.fillStyle = LINE; ctx.fill();
    ctx.beginPath(); ctx.arc(ex + lx * 22 - pr * 0.35, ey + ly * 18 - pr * 0.35, pr * 0.3, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill();
    if (pose.lids) { // tired / sad lids
      ctx.save(); ctx.beginPath(); ctx.arc(ex, ey, r, 0, TAU); ctx.clip();
      ctx.fillStyle = opt.lidColor || spec.skin || '#f3c9a0'; ctx.fillRect(ex - r, ey - r, r * 2, r * pose.lids);
      ctx.restore(); ctx.beginPath(); ctx.arc(ex, ey, r, 0, TAU); ctx.lineWidth = 11; ctx.strokeStyle = LINE; ctx.stroke();
    }
  }
  if (spec.glasses) {
    ctx.lineWidth = 13; ctx.strokeStyle = LINE;
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(sd * 78, -815, 76, 0, TAU); if (spec.shades) { ctx.fillStyle = '#1f2329'; ctx.fill(); } ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-6, -820); ctx.lineTo(6, -820); ctx.stroke();
  }
  // brows
  const B = {
    smile: [[-125, -905], [-40, -915]], smug: [[-125, -925], [-40, -905]], angry: [[-125, -930], [-40, -895]],
    worry: [[-125, -895], [-40, -932]], sad: [[-125, -895], [-40, -932]], shock: [[-125, -945], [-40, -955]],
    grin: [[-125, -912], [-40, -920]], laugh: [[-125, -905], [-40, -915]], o: [[-125, -940], [-40, -950]], flat: [[-125, -905], [-40, -905]],
  }[expr] || [[-125, -905], [-40, -915]];
  ctx.lineWidth = 17; ctx.strokeStyle = spec.brow || LINE; ctx.lineCap = 'round';
  for (const sd of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(sd * Math.abs(B[0][0]) * (opt.eyeSpread || 1), B[0][1]); ctx.lineTo(sd * Math.abs(B[1][0]) * (opt.eyeSpread || 1), B[1][1]); ctx.stroke();
  }
  // nose
  if (opt.nose !== false) {
    ctx.beginPath(); ctx.moveTo(-2, -775); ctx.quadraticCurveTo(-34, -742, 4, -728);
    ctx.lineWidth = 10; ctx.strokeStyle = LINE; ctx.stroke();
  }
  if (spec.mustache) {
    ctx.beginPath(); ctx.moveTo(0, -722);
    ctx.bezierCurveTo(-40, -745, -95, -735, -105, -700); ctx.bezierCurveTo(-70, -705, -30, -700, 0, -712);
    ctx.bezierCurveTo(30, -700, 70, -705, 105, -700); ctx.bezierCurveTo(95, -735, 40, -745, 0, -722);
    fs(spec.mustache, 8);
  }
  // mouth
  const my = -680 + (spec.mustache ? 12 : 0);
  ctx.lineWidth = 12; ctx.strokeStyle = LINE;
  if (expr === 'grin' || expr === 'laugh') {
    ctx.beginPath(); ctx.moveTo(-112, my - 25); ctx.quadraticCurveTo(0, my - 35, 112, my - 25);
    ctx.quadraticCurveTo(100, my + 120, 0, my + 122); ctx.quadraticCurveTo(-100, my + 120, -112, my - 25); ctx.closePath();
    ctx.save(); ctx.fillStyle = MOUTH; ctx.fill(); ctx.clip();
    ctx.fillStyle = '#fff'; ctx.fillRect(-120, my - 40, 240, 62);
    ctx.strokeStyle = '#c9c9c9'; ctx.lineWidth = 5;
    for (let x = -80; x <= 80; x += 40) { ctx.beginPath(); ctx.moveTo(x, my - 30); ctx.lineTo(x, my + 20); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(0, my + 110, 62, 32, 0, 0, TAU); ctx.fillStyle = '#e8707e'; ctx.fill();
    ctx.restore();
    ctx.lineWidth = 12; ctx.strokeStyle = LINE;
    ctx.beginPath(); ctx.moveTo(-112, my - 25); ctx.quadraticCurveTo(0, my - 35, 112, my - 25);
    ctx.quadraticCurveTo(100, my + 120, 0, my + 122); ctx.quadraticCurveTo(-100, my + 120, -112, my - 25); ctx.stroke();
  } else if (expr === 'o' || expr === 'shock') {
    const open = pose.mouthOpen ?? 1;
    ctx.beginPath(); ctx.ellipse(0, my + 20, 44, 30 + 34 * open, 0, 0, TAU);
    ctx.save(); ctx.fillStyle = MOUTH; ctx.fill(); ctx.clip();
    ctx.beginPath(); ctx.ellipse(0, my + 60 + 30 * open, 40, 26, 0, 0, TAU); ctx.fillStyle = '#e8707e'; ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.ellipse(0, my + 20, 44, 30 + 34 * open, 0, 0, TAU); ctx.stroke();
  } else {
    ctx.beginPath();
    if (expr === 'smile') { ctx.moveTo(-78, my - 10); ctx.quadraticCurveTo(0, my + 60, 78, my - 10); }
    else if (expr === 'smug') { ctx.moveTo(-70, my + 5); ctx.quadraticCurveTo(10, my + 35, 85, my - 25); }
    else if (expr === 'sad') { ctx.moveTo(-70, my + 35); ctx.quadraticCurveTo(0, my - 25, 70, my + 35); }
    else if (expr === 'worry') { ctx.moveTo(-75, my + 15); ctx.bezierCurveTo(-40, my - 15, -20, my + 40, 0, my + 12); ctx.bezierCurveTo(20, my - 15, 40, my + 40, 75, my + 10); }
    else if (expr === 'angry') { ctx.moveTo(-60, my + 25); ctx.lineTo(60, my + 25); }
    else { ctx.moveTo(-60, my + 15); ctx.lineTo(60, my + 15); }
    ctx.stroke();
  }
  if (pose.blush) {
    ctx.fillStyle = 'rgba(255,120,140,0.35)';
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sd * 140, -705, 40, 22, 0, 0, TAU); ctx.fill(); }
  }
  if (pose.sweat) {
    for (const [sx, sy, ph] of [[200, -880, 0], [-195, -900, 0.5]]) {
      const k = (t * 1.3 + ph) % 1, y = sy + k * 110;
      ctx.save(); ctx.globalAlpha = pose.sweat * (1 - k * 0.6);
      ctx.beginPath(); ctx.moveTo(sx, y - 40); ctx.bezierCurveTo(sx + 26, y - 5, sx + 26, y + 22, sx, y + 24);
      ctx.bezierCurveTo(sx - 26, y + 22, sx - 26, y - 5, sx, y - 40); fs('#7fd0ff', 7); ctx.restore();
    }
  }
}

// ---------------------------------------------------------------- people
const ARM = {
  down: [[150, -440], [165, -318]],
  shrug: [[235, -520], [270, -615]],
  hips: [[235, -465], [128, -378]],
  up: [[205, -725], [222, -885]],
  head: [[265, -725], [196, -905]],
  point: [[250, -585], [395, -615]],
  wave: [[240, -655], [262, -805]],
  cheek: [[215, -500], [150, -650]],
  pour: [[235, -600], [330, -760]],
};
function arm(side, pose, t) {
  const p = Array.isArray(pose) ? pose : (ARM[pose] || ARM.down); // or custom [[elbowX, elbowY], [handX, handY]]
  let [e, h] = [p[0].slice(), p[1].slice()];
  if (pose === 'wave') h[0] += Math.sin(t * 14) * 40;
  if (pose === 'shrug') h[1] += Math.sin(t * 6) * 8;
  ctx.beginPath(); ctx.moveTo(side * 100, -560); ctx.lineTo(side * e[0], e[1]); ctx.lineTo(side * h[0], h[1]);
  ctx.lineWidth = 24; ctx.strokeStyle = LINE; ctx.stroke();
  return [side * h[0], h[1]];
}

function torso(top) {
  const c = top.color || '#4a7fc1';
  ctx.beginPath(); ctx.moveTo(-108, -585); ctx.quadraticCurveTo(0, -600, 108, -585);
  ctx.lineTo(128, -320); ctx.quadraticCurveTo(0, -300, -128, -320); ctx.closePath();
  fs(top.type === 'overalls' ? (top.shirt || '#e9e2d0') : c);
  if (top.type === 'vest') {
    ctx.save(); ctx.clip();
    for (const sd of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(sd * 30, -600); ctx.lineTo(sd * 140, -600); ctx.lineTo(sd * 150, -300); ctx.lineTo(sd * 40, -300); ctx.closePath();
      fs(top.vest || '#c9b07a', 9);
      rr(sd > 0 ? 60 : -110, -470, 50, 46, 8); fs(top.vest || '#c9b07a', 7);
    }
    ctx.restore();
  } else if (top.type === 'suit') {
    ctx.beginPath(); ctx.moveTo(-46, -592); ctx.lineTo(46, -592); ctx.lineTo(0, -455); ctx.closePath(); fs('#fff', 9);
    ctx.beginPath(); ctx.moveTo(0, -585); ctx.lineTo(18, -560); ctx.lineTo(12, -440); ctx.lineTo(0, -420); ctx.lineTo(-12, -440); ctx.lineTo(-18, -560); ctx.closePath();
    fs(top.tie || '#d94a4a', 7);
  } else if (top.type === 'overalls') {
    rr(-92, -500, 184, 200, 18); fs(top.color || '#3d63a8', 10);
    ctx.lineWidth = 18; ctx.strokeStyle = top.color || '#3d63a8';
    ctx.beginPath(); ctx.moveTo(-80, -495); ctx.lineTo(-70, -590); ctx.moveTo(80, -495); ctx.lineTo(70, -590); ctx.stroke();
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(sd * 76, -488, 11, 0, TAU); fs('#f1c84b', 5); }
  }
}

function hair(spec) {
  if (!spec.hair || spec.hairStyle === 'bald') return;
  ctx.save(); ctx.beginPath(); ctx.arc(0, -790, 210, 0, TAU); ctx.clip();
  ctx.beginPath(); ctx.ellipse(0, -975, 260, 175, 0, 0, TAU);
  if (spec.hairStyle === 'side') ctx.ellipse(-150, -900, 90, 140, 0.3, 0, TAU);
  ctx.fillStyle = spec.hair; ctx.fill();
  ctx.restore();
}

function hat(spec) {
  const h = spec.hat;
  if (!h) return;
  if (h === 'safari') {
    ctx.beginPath(); ctx.ellipse(0, -925, 300, 58, 0, 0, TAU); fs('#d8bf86');
    ctx.beginPath(); ctx.moveTo(-172, -930); ctx.bezierCurveTo(-176, -1125, 176, -1125, 172, -930); ctx.closePath(); fs('#d8bf86');
    ctx.save(); ctx.clip(); ctx.fillStyle = '#7a5a30'; ctx.fillRect(-200, -985, 400, 46); ctx.restore();
    ctx.beginPath(); ctx.moveTo(-172, -930); ctx.bezierCurveTo(-176, -1125, 176, -1125, 172, -930); ctx.lineWidth = 12; ctx.strokeStyle = LINE; ctx.stroke();
  } else if (h === 'straw') {
    ctx.beginPath(); ctx.ellipse(0, -938, 345, 70, 0, 0, TAU); fs('#ebc55e');
    rr(-150, -1085, 300, 160, 46); fs('#ebc55e');
    rr(-150, -975, 300, 34, 6); fs('#c0392b', 8);
  } else if (h === 'cap') {
    ctx.beginPath(); ctx.ellipse(150, -890, 170, 38, -0.08, 0, TAU); fs(spec.capColor || '#d9483b');
    ctx.beginPath(); ctx.moveTo(-205, -880); ctx.bezierCurveTo(-205, -1080, 205, -1080, 205, -880); ctx.closePath(); fs(spec.capColor || '#d9483b');
  } else if (h === 'scrub') { // surgical cap
    ctx.beginPath(); ctx.moveTo(-214, -835); ctx.bezierCurveTo(-218, -1065, 218, -1065, 214, -835); ctx.closePath(); fs(spec.capColor || '#7ec8e3');
  } else if (h === 'hardhat') {
    ctx.beginPath(); ctx.ellipse(0, -905, 270, 46, 0, 0, TAU); fs('#f5c518');
    ctx.beginPath(); ctx.moveTo(-200, -905); ctx.bezierCurveTo(-200, -1110, 200, -1110, 200, -905); ctx.closePath(); fs('#f5c518');
  }
}

// x,y = feet in screen px, h = full height in px. pose: {expr, look, arms:[left,right]|str, tilt, sweat, blush, blink, lids}
export function person(x, y, h, spec, pose = {}, t = 0) {
  if (!h || h < 6) return;
  ctx.save();
  ctx.translate(x, y); ctx.scale(h / 1000, h / 1000);
  if (pose.flip) ctx.scale(-1, 1);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (pose.shadow !== false) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(0, 0, 175, 34, 0, 0, TAU); ctx.fill(); }
  const bob = Math.sin(t * 2.4 + (spec.phase || 0)) * 7 + (pose.hop ? -Math.abs(Math.sin(t * 9)) * 60 : 0);
  ctx.translate(0, bob);
  // legs + shoes
  ctx.lineWidth = 30; ctx.strokeStyle = LINE;
  ctx.beginPath(); ctx.moveTo(-52, -310); ctx.lineTo(-62, -40); ctx.moveTo(52, -310); ctx.lineTo(62, -40); ctx.stroke();
  for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sd * 78, -24, 56, 28, 0, 0, TAU); ctx.fillStyle = LINE; ctx.fill(); }
  torso(spec.top || {});
  const arms = Array.isArray(pose.arms) ? pose.arms : [pose.arms || 'down', pose.arms || 'down'];
  const hands = [arm(-1, arms[0], t), arm(1, arms[1], t)];
  if (pose.prop) { ctx.save(); pose.prop(ctx); ctx.restore(); } // held object, drawn between body and hands (local units)
  // head
  ctx.save();
  ctx.translate(0, -600); ctx.rotate(pose.tilt || 0); ctx.translate(0, 600);
  for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(sd * 206, -780, 42, 0, TAU); fs(spec.skin || '#f3c9a0', 11); }
  ctx.beginPath(); ctx.arc(0, -790, 210, 0, TAU); ctx.fillStyle = spec.skin || '#f3c9a0'; ctx.fill();
  hair(spec);
  ctx.beginPath(); ctx.arc(0, -790, 210, 0, TAU); ctx.lineWidth = 12; ctx.strokeStyle = LINE; ctx.stroke();
  face(pose, spec, t);
  if (spec.mask) { // surgical mask over the mouth, straps to the ears
    ctx.lineWidth = 8; ctx.strokeStyle = LINE; ctx.beginPath(); ctx.moveTo(-160, -720); ctx.lineTo(-205, -780); ctx.moveTo(160, -720); ctx.lineTo(205, -780); ctx.stroke();
    rr(-165, -765, 330, 165, 60); fs(spec.mask === true ? '#a8d8ea' : spec.mask, 10);
  }
  hat(spec);
  ctx.restore();
  for (const [hx, hy] of hands) { ctx.beginPath(); ctx.arc(hx, hy, 30, 0, TAU); fs(spec.skin || '#f3c9a0', 9); }
  ctx.restore();
}

// Face painted onto something (tree trunk, cloud). size = px width of the face.
export function decalFace(x, y, size, pose, t, opt = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 420, size / 420); ctx.translate(0, 790);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  face(pose, { brow: opt.brow, skin: opt.lid, phase: opt.phase }, t, { nose: false, eyeScale: opt.eyeScale || 1.15, eyeSpread: 1.1, lidColor: opt.lid });
  ctx.restore();
}

// Cartoon pink river dolphin, facing right. waterY (px): part below is drawn faded.
export function dolphin(x, y, size, pose, t, waterY) {
  const draw = () => {
    ctx.save(); ctx.translate(x, y); const s = size / 420; ctx.scale(s * (pose.flip ? -1 : 1), s); ctx.rotate(pose.rot || 0);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const pale = pose.pale || 0;
    const body = pale ? `rgb(${lerp(242, 196, pale) | 0},${lerp(150, 186, pale) | 0},${lerp(175, 190, pale) | 0})` : '#f296b0';
    const tail = Math.sin(t * 5) * 0.12 * (1 - pale);
    ctx.save(); ctx.translate(-170, -5); ctx.rotate(tail);
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(-55, -55); ctx.quadraticCurveTo(-35, 0, -58, 50); ctx.lineTo(0, 12); ctx.closePath(); fs(body, 10);
    ctx.restore();
    ctx.beginPath(); ctx.ellipse(10, 40, 46, 18, 0.7, 0, TAU); fs(body, 9);
    ctx.beginPath();
    ctx.moveTo(210, 18); ctx.quadraticCurveTo(160, 0, 120, -18);
    ctx.bezierCurveTo(105, -85, 30, -95, -20, -80);
    ctx.bezierCurveTo(-90, -65, -150, -35, -175, -10);
    ctx.lineTo(-175, 12); ctx.bezierCurveTo(-110, 55, -10, 70, 60, 50); ctx.bezierCurveTo(120, 40, 160, 34, 210, 18); ctx.closePath();
    fs(body, 11);
    ctx.beginPath(); ctx.moveTo(-120, 30); ctx.bezierCurveTo(-50, 58, 40, 56, 120, 30); ctx.lineTo(80, 44); ctx.bezierCurveTo(10, 60, -60, 52, -120, 30);
    ctx.fillStyle = pale ? '#e6dfe1' : '#ffd6e0'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(-40, -82); ctx.quadraticCurveTo(-70, -115, -100, -70); fs(body, 9);
    // eye
    const ex = 95, ey = -30;
    if (pose.expr === 'weak') {
      ctx.beginPath(); ctx.moveTo(ex - 22, ey); ctx.quadraticCurveTo(ex, ey + 12, ex + 22, ey); ctx.lineWidth = 9; ctx.strokeStyle = LINE; ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(ex, ey, 26, 0, TAU); fs('#fff', 8);
      ctx.beginPath(); ctx.arc(ex + 4, ey + 2, 12, 0, TAU); ctx.fillStyle = LINE; ctx.fill();
      ctx.beginPath(); ctx.arc(ex, ey - 3, 4, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill();
    }
    if (pose.expr === 'sad' || pose.expr === 'weak') { ctx.beginPath(); ctx.moveTo(ex - 30, ey - 48); ctx.lineTo(ex + 22, ey - 36); ctx.lineWidth = 9; ctx.strokeStyle = LINE; ctx.stroke(); }
    ctx.beginPath();
    if (pose.expr === 'happy') { ctx.moveTo(140, 22); ctx.quadraticCurveTo(170, 38, 205, 20); } else { ctx.moveTo(140, 30); ctx.quadraticCurveTo(170, 18, 205, 22); }
    ctx.lineWidth = 7; ctx.strokeStyle = LINE; ctx.stroke();
    ctx.restore();
  };
  if (waterY == null) return draw();
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, waterY); ctx.clip(); draw(); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.rect(0, waterY, W, 4000); ctx.clip(); ctx.globalAlpha = 0.45; draw(); ctx.restore();
}

// Info callout: white card pointing down at (x, y). k = pop progress 0..1.
export function callout(x, y, big, small, k, color = '#1c1c1e') {
  if (k <= 0) return;
  const s = ease.back(clamp(k));
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.font = `900 64px ${FONT}`; const w1 = ctx.measureText(big).width;
  ctx.font = `700 32px ${FONT}`; const w2 = small ? ctx.measureText(small).width : 0;
  const w = Math.max(w1, w2) + 70, h = small ? 150 : 104, top = -h - 34;
  ctx.beginPath(); ctx.moveTo(-22, top + h - 2); ctx.lineTo(0, -6); ctx.lineTo(22, top + h - 2); ctx.closePath();
  ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = LINE; ctx.stroke();
  rr(-w / 2, top, w, h, 26); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.fillRect(-20, top + h - 8, 40, 10);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 64px ${FONT}`; ctx.fillStyle = color; ctx.fillText(big, 0, top + (small ? 52 : h / 2 + 2));
  if (small) { ctx.font = `700 32px ${FONT}`; ctx.fillStyle = '#555'; ctx.fillText(small, 0, top + 112); }
  ctx.restore();
}

export function emoji(ch, x, y, size, k = 1) {
  if (k <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(ease.back(clamp(k)), ease.back(clamp(k)));
  ctx.font = `${size}px "Noto Color Emoji"`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ch, 0, 0);
  ctx.restore();
}

export function followButton(x, y, k, press = 0) {
  if (k <= 0) return;
  const s = ease.back(clamp(k)) * (1 - 0.08 * press);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  rr(-230, -64, 460, 128, 64); ctx.fillStyle = '#FE2C55'; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = LINE; ctx.stroke();
  ctx.font = `900 64px ${FONT}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('+ FOLLOW', 0, 4);
  ctx.restore();
}

// Heat-wave squiggles around a screen circle.
export function heatLines(x, y, r, a, t) {
  if (a <= 0) return;
  ctx.save(); ctx.strokeStyle = `rgba(255,110,50,${0.85 * a})`; ctx.lineWidth = 9; ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const ang = i / 9 * TAU + 0.3, r0 = r * 1.12, r1 = r * (1.36 + 0.05 * Math.sin(t * 6 + i));
    ctx.beginPath();
    for (let k = 0; k <= 8; k++) { const rr2 = lerp(r0, r1, k / 8), w = Math.sin(k * 1.5 + t * 8) * 0.045; ctx.lineTo(x + Math.cos(ang + w) * rr2, y + Math.sin(ang + w) * rr2); }
    ctx.stroke();
  }
  ctx.restore();
}
