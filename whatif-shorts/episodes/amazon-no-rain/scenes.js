// "What if the Amazon never got rain again?" scenes. Uses globals from engine/core.js.
// Every scene is a pure function of time t, so any frame can be rendered on its own.

// ---------------------------------------------------------------- colour arrays
const C = h => rgb(h).slice();
const mixA = (A, B, k) => A.map((v, i) => v + (B[i] - v) * clamp(k));
const css = (A, a = 1) => `rgba(${A[0] | 0},${A[1] | 0},${A[2] | 0},${a})`;
const emoji = (ch, x, y, size, alpha = 1, scale = 1, gray = 0) => {
  if (alpha <= 0 || scale <= 0) return;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y); ctx.scale(scale, scale);
  if (gray) ctx.filter = `grayscale(${gray}) brightness(${1 - 0.35 * gray})`;
  ctx.font = `${size}px "Noto Color Emoji"`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(ch, 0, 0);
  ctx.restore();
};

// ================================================================ LANDSCAPE
const TREES = [
  { x: 80, h: 520, s: 1.05, dz: 60 }, { x: 330, h: 440, s: 0.92, dz: 10 }, { x: 560, h: 610, s: 1.22, dz: 90 },
  { x: 790, h: 470, s: 0.98, dz: 30 }, { x: 1010, h: 560, s: 1.12, dz: 80 }, { x: 1180, h: 420, s: 0.9, dz: 0 },
];
TREES.forEach((tr, i) => {
  tr.blobs = [{ x: 0, y: 0, r: 0.62 }];
  for (let j = 0; j < 9; j++) {
    const a = Math.PI + (j / 8) * Math.PI, d = 0.6 + 0.35 * rnd(i, j);
    tr.blobs.push({ x: Math.cos(a) * 1.05 * d, y: Math.sin(a) * 0.62 * d + 0.18, r: 0.36 + 0.2 * rnd(i, j + 20) });
  }
});
const ACACIAS = [{ x: 210, s: 1.1, dz: 40 }, { x: 690, s: 0.8, dz: 0 }, { x: 960, s: 1.25, dz: 90 }];

function skyCols(o) {
  let top = C('#2c93db'), bot = C('#bfe8ff');
  top = mixA(top, C('#4b6676'), o.rainSky); bot = mixA(bot, C('#a3bbc1'), o.rainSky);
  top = mixA(top, C('#d08c44'), o.dry); bot = mixA(bot, C('#f4d59a'), o.dry);
  top = mixA(top, C('#4a2316'), o.smoke); bot = mixA(bot, C('#e0763a'), o.smoke);
  top = mixA(top, C('#e39a45'), o.savanna); bot = mixA(bot, C('#fde3a7'), o.savanna);
  return [top, bot];
}

function cloudPath(x, y, s) {
  const B = [[-1.0, 0.15, 0.5], [-0.5, -0.15, 0.72], [0.15, -0.35, 0.85], [0.75, -0.1, 0.66], [1.2, 0.18, 0.45], [0.1, 0.2, 0.6]];
  ctx.beginPath();
  for (const [bx, by, br] of B) { ctx.moveTo(x + (bx + br) * 100 * s, y + by * 100 * s); ctx.arc(x + bx * 100 * s, y + by * 100 * s, br * 100 * s, 0, TAU); }
}

function hills(t, o, G) {
  const L = [
    { y: G - 250, r: 80, step: 95, par: 0.25, lush: '#4f8f68', dry: '#9a8a55', sav: '#dcb877', fog: 0.55 },
    { y: G - 160, r: 95, step: 115, par: 0.5, lush: '#3a7d4f', dry: '#8a7843', sav: '#cfa765', fog: 0.33 },
    { y: G - 70, r: 110, step: 135, par: 0.8, lush: '#2a6a3d', dry: '#786434', sav: '#c09656', fog: 0.12 },
  ];
  const [, bot] = skyCols(o);
  const camX = t * 16;
  L.forEach((l, li) => {
    let col = mixA(C(l.lush), C(l.dry), o.dry);
    col = mixA(col, C('#3b2c22'), o.burnt * 0.8);
    col = mixA(col, C(l.sav), o.savanna);
    col = mixA(col, bot, l.fog);
    const rr = l.r * lerp(1, 0.22, o.savanna);
    ctx.beginPath(); ctx.moveTo(-150, H); ctx.lineTo(-150, l.y);
    const off = camX * l.par;
    for (let i = Math.floor((off - 200) / l.step); i * l.step - off < W + 200; i++) {
      const cx = i * l.step - off, r = rr * (0.6 + 0.6 * rnd(i, li + 3));
      ctx.arc(cx, l.y - r * 0.2, r, Math.PI, 0);
    }
    ctx.lineTo(W + 150, l.y); ctx.lineTo(W + 150, H); ctx.closePath();
    ctx.fillStyle = css(col); ctx.fill();
  });
}

function smokeColumns(t, a, G) {
  if (a <= 0) return;
  const EM = [120, 400, 640, 900, 1040];
  EM.forEach((ex, e) => {
    for (let j = 0; j < 12; j++) {
      const age = (t * 0.16 + j / 12 + rnd(e, 7)) % 1;
      const px = ex + Math.sin(age * 3 + e) * 50 + age * 160, py = G - 220 - age * 1250;
      const pr = 70 + age * 250;
      const al = 0.42 * Math.sin(Math.PI * age) * a;
      circle(px, py, pr); ctx.fillStyle = mix('#2a2320', '#7a6f66', age, al); ctx.fill();
    }
  });
}

function tree(t, tr, i, o, G) {
  const base = G + (o.cut > 0 ? 10 : 40 + tr.dz);
  const s = tr.s * o.treeScale, h = tr.h * o.treeScale;
  const sway = Math.sin(t * 1.1 + i * 1.7) * 8 * s * (0.4 + o.rain);
  const cx = tr.x + sway, cy = base - h, R = 175 * s;
  // fire state for this tree
  const ign = o.fireT + (tr.x / W) * 1.1;
  const burn = o.fire * prog(t, ign, ign + 0.5);
  const dryK = clamp(o.dry + burn * 0.4);
  // trunk
  ctx.beginPath();
  ctx.moveTo(tr.x - 26 * s, base); ctx.quadraticCurveTo(tr.x - 14 * s, base - h * 0.5, cx - 11 * s, cy + R * 0.2);
  ctx.lineTo(cx + 11 * s, cy + R * 0.2); ctx.quadraticCurveTo(tr.x + 14 * s, base - h * 0.5, tr.x + 26 * s, base);
  ctx.closePath(); ctx.fillStyle = mix('#5a3a22', '#2a1a12', burn); ctx.fill();
  ctx.lineWidth = 9 * s; ctx.strokeStyle = mix('#5a3a22', '#2a1a12', burn); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(tr.x, base - h * 0.55); ctx.quadraticCurveTo(cx - R * 0.3, cy + R * 0.3, cx - R * 0.55, cy + R * 0.1);
  ctx.moveTo(tr.x, base - h * 0.62); ctx.quadraticCurveTo(cx + R * 0.3, cy + R * 0.35, cx + R * 0.6, cy + R * 0.15); ctx.stroke();
  // canopy (shrinks as leaves drop)
  const k = 1 - 0.28 * dryK - 0.25 * burn;
  const pal = [
    ['#17572c', '#2f9a4b', '#72cf6a'], ['#6b5f22', '#a39a3e', '#d6c46a'], ['#4a2c14', '#7a4f26', '#a8743c'],
  ];
  const pick = j => mixN(pal.map(p => p[j]), dryK);
  const passes = [[pick(0), 0, 12 * s, 1], [pick(1), 0, 0, 0.92], [pick(2), -0.22, -0.28, 0.42]];
  passes.forEach(([col, ox, oy, rk], pi) => {
    ctx.beginPath();
    tr.blobs.forEach((b, j) => {
      const bx = cx + b.x * R + (pi === 2 ? ox * b.r * R : 0), by = cy + b.y * R + (pi === 2 ? oy * b.r * R : oy);
      const r = b.r * R * k * rk;
      if (r > 0) { ctx.moveTo(bx + r, by); ctx.arc(bx, by, r, 0, TAU); }
    });
    ctx.fillStyle = col; ctx.fill();
    if (burn > 0 && pi === 1) { ctx.fillStyle = `rgba(30,18,12,${burn * 0.7})`; ctx.fill(); }
  });
  // flames
  const fl = Math.max(burn, o.spark === i ? 0.35 * prog(t, o.sparkT, o.sparkT + 0.2) : 0);
  if (fl > 0) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let j = 0; j < 7; j++) {
      const b = tr.blobs[(j * 3) % tr.blobs.length];
      const bx = cx + b.x * R * 0.9, by = cy + b.y * R - b.r * R * k * 0.5;
      const hh = (130 + 130 * rnd(i, j + 40)) * s * fl * (0.65 + 0.6 * noise(t * 7 + j * 3.1, i));
      const ww = 70 * s * (0.8 + 0.4 * rnd(i, j + 50));
      const wob = (noise(t * 5 + j, i + 9) - 0.5) * 40 * s;
      const g = ctx.createLinearGradient(0, by, 0, by - hh);
      g.addColorStop(0, 'rgba(255,240,150,0.95)'); g.addColorStop(0.35, 'rgba(255,160,40,0.9)'); g.addColorStop(1, 'rgba(255,60,20,0)');
      ctx.beginPath(); ctx.moveTo(bx - ww / 2, by);
      ctx.quadraticCurveTo(bx - ww * 0.7, by - hh * 0.45, bx + wob, by - hh);
      ctx.quadraticCurveTo(bx + ww * 0.7, by - hh * 0.45, bx + ww / 2, by); ctx.closePath();
      ctx.fillStyle = g; ctx.fill();
    }
    ctx.restore();
  }
}

function acacia(t, a, o, G) {
  const base = G + 30 + a.dz, s = a.s;
  ctx.strokeStyle = '#4a3220'; ctx.lineCap = 'round';
  ctx.lineWidth = 16 * s;
  ctx.beginPath(); ctx.moveTo(a.x, base); ctx.lineTo(a.x + 8 * s, base - 170 * s);
  ctx.lineTo(a.x - 70 * s, base - 260 * s); ctx.moveTo(a.x + 8 * s, base - 170 * s); ctx.lineTo(a.x + 80 * s, base - 270 * s); ctx.stroke();
  const layers = [['#5c5a26', 0, 1], ['#7c7a36', -10, 0.9], ['#9c9646', -22, 0.6]];
  layers.forEach(([col, dy, k]) => {
    ctx.beginPath(); ctx.ellipse(a.x + 5 * s, base - 285 * s + dy * s, 190 * s * k, 48 * s * k, 0, 0, TAU);
    ctx.fillStyle = col; ctx.fill();
  });
}

function rainLayer(t, o) {
  if (o.rain <= 0) return;
  const frozen = t > o.freezeT;
  const te = Math.min(t, o.freezeT), post = t - o.freezeT;
  const fade = frozen ? 1 - prog(post, 0.15, 0.55) : 1;
  if (fade <= 0) return;
  const n = Math.round(380 * o.rain);
  ctx.save();
  ctx.strokeStyle = `rgba(205,228,255,${0.6 * fade})`; ctx.lineCap = 'round';
  ctx.lineWidth = frozen ? 7 : 3.2;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const v = 1900 + 700 * rnd(i, 2), len = (42 + 34 * rnd(i, 3)) * (frozen ? lerp(0.35, 0.05, prog(post, 0, 0.3)) : 1);
    const y = ((rnd(i, 4) * (H + 300) + te * v) % (H + 300)) - 150 + (frozen ? post * post * 900 * rnd(i, 5) : 0);
    const x = rnd(i, 1) * (W + 500) - 250 + y * 0.16;
    ctx.moveTo(x, y); ctx.lineTo(x - len * 0.16, y - len);
  }
  ctx.stroke();
  if (!frozen) {
    ctx.lineWidth = 3; ctx.strokeStyle = `rgba(220,235,255,${0.5 * o.rain})`;
    for (let j = 0; j < 40; j++) {
      const cyc = t / 0.45 + rnd(j, 8), ph = cyc % 1, gen = Math.floor(cyc);
      const x = rnd(j, gen) * W, y = o.G + 20 + rnd(j, gen + 99) * 600;
      ctx.beginPath(); ctx.ellipse(x, y, 4 + ph * 26, (4 + ph * 26) * 0.3, 0, 0, TAU);
      ctx.globalAlpha = 1 - ph; ctx.stroke();
    }
  }
  ctx.restore();
}

function cutaway(t, o, G) {
  const k = ease.out(o.cut);
  if (k <= 0) return;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, G, W, (H - G) * k); ctx.clip();
  const g = ctx.createLinearGradient(0, G, 0, H);
  g.addColorStop(0, '#7a5532'); g.addColorStop(1, '#3b2616');
  ctx.fillStyle = g; ctx.fillRect(0, G, W, H - G);
  for (let i = 0; i < 90; i++) {
    ctx.beginPath(); ctx.ellipse(rnd(i, 61) * W, G + 30 + rnd(i, 62) * (H - G), 6 + 14 * rnd(i, 63), 4 + 8 * rnd(i, 64), rnd(i, 65) * 3, 0, TAU);
    ctx.fillStyle = rnd(i, 66) > 0.5 ? 'rgba(40,24,12,0.45)' : 'rgba(160,120,80,0.35)'; ctx.fill();
  }
  // water table
  const wy = lerp(H + 20, G + 230, o.water);
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 30) ctx.lineTo(x, wy + Math.sin(x * 0.018 + t * 2.2) * 8);
  ctx.lineTo(W, H); ctx.closePath();
  const wg = ctx.createLinearGradient(0, wy, 0, H);
  wg.addColorStop(0, 'rgba(80,175,255,0.75)'); wg.addColorStop(1, 'rgba(30,90,200,0.85)');
  ctx.fillStyle = wg; ctx.fill();
  for (let i = 0; i < 26; i++) {
    const age = (t * 0.3 + rnd(i, 70)) % 1, bx = rnd(i, 71) * W, by = lerp(H, wy, age);
    if (by > wy + 10) { circle(bx + Math.sin(t * 3 + i) * 8, by, 5 + 7 * rnd(i, 72)); ctx.fillStyle = 'rgba(200,235,255,0.55)'; ctx.fill(); }
  }
  // roots drinking: droplets climb towards the trunks
  TREES.forEach((tr, ti) => {
    for (let r = 0; r < 3; r++) {
      const ex = tr.x + (r - 1) * 150 + (rnd(ti, r + 80) - 0.5) * 80, ey = G + 330 + rnd(ti, r + 90) * 300;
      const qx = tr.x + (ex - tr.x) * 0.2, qy = G + 160;
      ctx.lineCap = 'round';
      ctx.lineWidth = 22 * tr.s; ctx.strokeStyle = '#5e3c22';
      ctx.beginPath(); ctx.moveTo(tr.x, G + 10); ctx.quadraticCurveTo(qx, qy, ex, ey); ctx.stroke();
      ctx.lineWidth = 8 * tr.s; ctx.strokeStyle = '#8a5d36'; ctx.stroke();
      for (let d = 0; d < 3; d++) {
        const u = 1 - ((t * 0.55 + d / 3 + rnd(ti, r)) % 1);
        const px = (1 - u) ** 2 * tr.x + 2 * (1 - u) * u * qx + u * u * ex;
        const py = (1 - u) ** 2 * (G + 10) + 2 * (1 - u) * u * qy + u * u * ey;
        circle(px, py, 9 * tr.s); ctx.fillStyle = `rgba(110,200,255,${0.9 * clamp(o.water * 1.5)})`; ctx.fill();
      }
    }
  });
  ctx.restore();
  ctx.fillStyle = '#a07a4c'; ctx.fillRect(0, G - 3, W, 7);
}

function landscape(t, opt) {
  const o = Object.assign({ G: 1240, rain: 0, freezeT: Infinity, clouds: 0.35, dry: 0, fire: 0, fireT: Infinity,
    smoke: 0, burnt: 0, savanna: 0, cut: 0, water: 1, spark: -1, sparkT: 0, treeScale: 1, sunK: 1 }, opt);
  if (o.rainSky === undefined) o.rainSky = o.rain;
  const G = o.G;
  const [top, bot] = skyCols(o);
  const sg = ctx.createLinearGradient(0, 0, 0, G);
  sg.addColorStop(0, css(top)); sg.addColorStop(1, css(bot));
  ctx.fillStyle = sg; ctx.fillRect(0, 0, W, G + 10);
  // sun
  const sunA = (1 - o.rainSky) * o.sunK;
  if (sunA > 0) {
    const sc = mixN(['#fff6c8', '#ffd27a', '#ff5a2a'], clamp(o.dry * 0.6 + o.smoke * 0.8));
    const sx = 800, sy = 520;
    const gl = ctx.createRadialGradient(sx, sy, 40, sx, sy, 420);
    gl.addColorStop(0, hexA('#fff1c0', 0.7 * sunA)); gl.addColorStop(1, hexA('#fff1c0', 0));
    ctx.fillStyle = gl; ctx.fillRect(sx - 420, sy - 420, 840, 840);
    circle(sx, sy, 95); ctx.fillStyle = sc.replace(/[\d.]+\)$/, `${sunA})`); ctx.fill();
  }
  // clouds
  if (o.clouds > 0) {
    const cc = mixA(C('#ffffff'), C('#5f707a'), o.rainSky);
    [[100, 300, 1.2, 22], [520, 420, 1.5, 14], [900, 260, 1.0, 30], [300, 600, 0.9, 18], [760, 680, 1.1, 26]].forEach(([bx, by, s, sp], i) => {
      const x = ((bx + t * sp) % (W + 600)) - 250;
      cloudPath(x, by, s); ctx.fillStyle = css(cc, 0.92 * o.clouds); ctx.fill();
    });
  }
  hills(t, o, G);
  smokeColumns(t, o.smoke, G);
  // ground
  let g0 = mixA(C('#3f7d34'), C('#9a7b45'), o.dry), g1 = mixA(C('#24521f'), C('#6d5530'), o.dry);
  g0 = mixA(g0, C('#d1a85c'), o.savanna); g1 = mixA(g1, C('#a07a3c'), o.savanna);
  g0 = mixA(g0, C('#3a2a20'), o.burnt * 0.7);
  const gg = ctx.createLinearGradient(0, G, 0, H);
  gg.addColorStop(0, css(g0)); gg.addColorStop(1, css(g1));
  ctx.fillStyle = gg; ctx.fillRect(0, G, W, H - G);
  const crackA = prog(o.dry + o.savanna, 0.5, 1);
  if (crackA > 0 && o.cut <= 0) {
    ctx.strokeStyle = `rgba(60,38,20,${0.55 * crackA})`; ctx.lineWidth = 4; ctx.lineJoin = 'round';
    for (let i = 0; i < 16; i++) {
      let x = rnd(i, 30) * W, y = G + 60 + rnd(i, 31) * (H - G - 80);
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) { x += (rnd(i, s + 32) - 0.5) * 140; y += (rnd(i, s + 40) - 0.3) * 60; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  }
  cutaway(t, o, G);
  if (o.savanna > 0) {
    ctx.save(); ctx.globalAlpha = o.savanna;
    ACACIAS.forEach(a => acacia(t, a, o, G));
    ctx.strokeStyle = '#b8893e'; ctx.lineWidth = 4;
    for (let i = 0; i < 70; i++) {
      const x = rnd(i, 50) * W, y = G + 30 + rnd(i, 51) * (H - G);
      ctx.beginPath();
      for (let b = -2; b <= 2; b++) { ctx.moveTo(x, y); ctx.lineTo(x + b * 9 + Math.sin(t * 2 + i) * 4, y - 26 - 10 * rnd(i, b + 60)); }
      ctx.stroke();
    }
    ctx.restore();
  }
  if (o.savanna < 1) {
    ctx.save(); ctx.globalAlpha = 1 - o.savanna;
    TREES.forEach((tr, i) => tree(t, tr, i, o, G));
    ctx.restore();
  }
  // foreground ferns / grass
  const fc = mixN(['#1d5a24', '#7a6a2e', '#c99a4a'], clamp(o.dry * 0.5 + o.savanna * 0.5 + o.burnt * 0.3));
  ctx.fillStyle = fc;
  ctx.beginPath();
  for (let i = 0; i < 46; i++) {
    const x = (i / 45) * (W + 80) - 40, hh = 170 + 140 * rnd(i, 55), sw = Math.sin(t * 1.6 + i) * 14;
    ctx.moveTo(x - 16, H + 10); ctx.quadraticCurveTo(x + sw * 0.4, H - hh * 0.6, x + sw + (rnd(i, 56) - 0.5) * 50, H - hh);
    ctx.quadraticCurveTo(x + 6, H - hh * 0.5, x + 16, H + 10);
  }
  ctx.fill();
  // embers + glow
  if (o.fire > 0) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const fg = ctx.createRadialGradient(W / 2, G, 100, W / 2, G, 1150);
    fg.addColorStop(0, `rgba(255,120,40,${0.38 * o.fire})`); fg.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = fg; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) {
      const age = (t * 0.35 + rnd(i, 21)) % 1;
      const x = rnd(i, 22) * W + Math.sin(t * 2 + i) * 30, y = G - 60 - age * 1250;
      circle(x, y, 2 + 3.5 * rnd(i, 23)); ctx.fillStyle = `rgba(255,180,70,${(1 - age) * o.fire})`; ctx.fill();
    }
    ctx.restore();
  }
  if (o.rain > 0) { ctx.fillStyle = `rgba(70,95,110,${0.16 * o.rainSky})`; ctx.fillRect(0, 0, W, H); }
  rainLayer(t, o);
}

// ================================================================ HUD
const STAGES = ['day1', 'week2', 'month3', 'month6', 'year1', 'year5', 'year30'];
const LEVEL = { day1: [100, 91], week2: [91, 72], month3: [72, 49], month6: [49, 30], year1: [30, 14], year5: [14, 4], year30: [4, 0] };
function curBeat(t) { let c = TIM.beats[0]; for (const b of TIM.beats) if (t >= b.start) c = b; return c; }

function drop(x, y, r, col) {
  ctx.beginPath(); ctx.moveTo(x, y - r * 1.6);
  ctx.bezierCurveTo(x + r * 0.9, y - r * 0.5, x + r, y + r * 0.2, x, y + r);
  ctx.bezierCurveTo(x - r, y + r * 0.2, x - r * 0.9, y - r * 0.5, x, y - r * 1.6);
  ctx.fillStyle = col; ctx.fill();
}

function hud(t) {
  const b = curBeat(t), si = STAGES.indexOf(b.id);
  if (si < 0) return;
  const k = prog(t, b.start, b.start + 0.35);
  ctx.save();
  ctx.globalAlpha = si === 0 ? ease.out(prog(t, b.start, b.start + 0.3)) : 1;
  const y = 250;
  ctx.font = `900 62px ${FONT}`;
  const bw = ctx.measureText(b.label).width + 76, bh = 96, battW = 300;
  const x0 = W / 2 - (bw + 18 + battW) / 2;
  // stage badge
  ctx.save(); ctx.translate(x0 + bw / 2, y);
  const s = lerp(0.5, 1, ease.back(k)); ctx.scale(s, s); ctx.rotate(lerp(-0.25, 0, ease.out(k)));
  roundRect(-bw / 2, -bh / 2, bw, bh, bh / 2); ctx.fillStyle = '#FFE14D'; ctx.fill();
  ctx.lineWidth = 7; ctx.strokeStyle = '#111'; ctx.stroke();
  ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.label, 0, 3);
  ctx.restore();
  // forest-water battery
  const lv = lerp(LEVEL[b.id][0], LEVEL[b.id][1], prog(t, b.start, b.end));
  const bx = x0 + bw + 18;
  roundRect(bx, y - bh / 2, battW, bh, bh / 2); ctx.fillStyle = 'rgba(8,20,15,0.72)'; ctx.fill();
  drop(bx + 46, y + 4, 16, '#5cc8ff');
  const blink = lv < 15 ? 0.55 + 0.45 * Math.cos(t * 9) : 1;
  roundRect(bx + 80, y - 24, 112, 48, 10); ctx.lineWidth = 5; ctx.strokeStyle = '#fff'; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.fillRect(bx + 194, y - 10, 8, 20);
  const fw = 100 * lv / 100;
  if (fw > 0) { roundRect(bx + 86, y - 18, fw, 36, 6); ctx.fillStyle = mixN(['#ff3b30', '#ffcc00', '#34c759'], lv / 100, blink); ctx.fill(); }
  ctx.font = `800 36px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  ctx.fillText(`${Math.round(lv)}%`, bx + 212, y + 2);
  // stage track
  const ty = 336;
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath(); ctx.moveTo(W / 2 - 180, ty); ctx.lineTo(W / 2 + 180, ty); ctx.stroke();
  ctx.strokeStyle = '#FFE14D'; ctx.beginPath(); ctx.moveTo(W / 2 - 180, ty); ctx.lineTo(W / 2 - 180 + 60 * lerp(Math.max(0, si - 1), si, ease.out(k)), ty); ctx.stroke();
  for (let i = 0; i < 7; i++) {
    const x = W / 2 + (i - 3) * 60;
    const r = i === si ? 13 + 3 * pulse(t, b.start, 0.5) : 9;
    circle(x, ty, r + 3); ctx.fillStyle = '#111'; ctx.fill();
    circle(x, ty, r); ctx.fillStyle = i <= si ? '#FFE14D' : 'rgba(255,255,255,0.55)'; ctx.fill();
  }
  ctx.restore();
}

// ================================================================ SCENES
function arrowCursor(x, y, s) {
  const P = [[0, 0], [0, 62], [15, 48], [27, 74], [39, 68], [27, 43], [47, 43]];
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath(); P.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath();
  ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#111'; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.restore();
}

function toggle(t, x, y, off, appear) {
  if (appear <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(appear, appear);
  roundRect(-230, -95, 460, 190, 60); ctx.fillStyle = 'rgba(255,255,255,0.96)'; ctx.fill();
  ctx.lineWidth = 7; ctx.strokeStyle = '#111'; ctx.stroke();
  ctx.font = `900 64px ${FONT}`; ctx.fillStyle = '#111'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('RAIN', -195, 4);
  const tx = 30, tw = 170, th = 96;
  roundRect(tx, -th / 2, tw, th, th / 2); ctx.fillStyle = mix('#34c759', '#9a9aa0', off); ctx.fill();
  const kx = lerp(tx + tw - th / 2, tx + th / 2, ease.back(off));
  circle(kx, 0, th / 2 - 8); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.stroke();
  ctx.restore();
}

function sceneHook(t) {
  const tap = wt('hook', 'rain', 1);
  const off = prog(t, tap, tap + 0.16);
  landscape(t, { rain: 1, freezeT: tap + 0.1, rainSky: 1 - ease.inOut(prog(t, tap + 0.2, tap + 0.9)),
    clouds: lerp(1, 0.35, prog(t, tap + 0.2, tap + 0.9)) });
  // title revealed word by word as it's spoken
  const ws = BEAT.hook.words, lines = [[0, 1, 2], [3, 4], [5, 6, 7], [8, 9, 10]];
  lines.forEach((ln, li) => {
    const size = 104, y = 520 + li * 126;
    ctx.font = `900 ${size}px ${FONT}`;
    const txt = ln.map(i => ws[i].w.toUpperCase());
    const space = size * 0.26;
    let tot = txt.reduce((a, s) => a + ctx.measureText(s).width, 0) + space * (txt.length - 1);
    const sc = Math.min(1, 960 / tot);
    let x = W / 2 - (tot * sc) / 2;
    ln.forEach((wi, j) => {
      const w = ctx.measureText(txt[j]).width * sc;
      const k = ease.back(prog(t, ws[wi].s - 0.04, ws[wi].s + 0.14));
      const col = wi === 3 || wi === 4 ? '#8CFF7A' : wi === 10 ? '#5cc8ff' : '#fff';
      bigText(txt[j], x + w / 2, y, size * sc, { fill: col, scale: k, sw: 18 * sc });
      x += w + space * sc;
    });
  });
  // the switch
  const appear = ease.back(prog(t, ws[5].s, ws[5].s + 0.3));
  toggle(t, W / 2, 1140, off, appear);
  // cursor flies in and taps
  const cIn = ease.inOut(prog(t, tap - 0.7, tap - 0.05));
  if (cIn > 0) {
    const press = 1 - 0.15 * pulse(t, tap, 0.18);
    const cx = lerp(1000, W / 2 + 160, cIn) + 40 * ease.out(prog(t, tap + 0.3, tap + 0.8));
    const cy = lerp(1650, 1150, cIn) + 120 * ease.in(prog(t, tap + 0.3, tap + 0.8));
    arrowCursor(cx, cy, 1.6 * press);
  }
}

function sceneDay1(t, lt, s0, s1) {
  const water = lerp(1, 0.72, ease.inOut(prog(t, wt('day1', 'living'), s1)));
  landscape(t, { G: 980, treeScale: 0.8, clouds: 0.3, dry: 0.04, cut: prog(lt, 0.15, 0.75), water });
  // "giant sponge"
  const sp = wt('day1', 'sponge'), spOut = wt('day1', 'savings');
  const a = ease.back(prog(t, sp - 0.05, sp + 0.25)) * (1 - prog(t, spOut, spOut + 0.25));
  if (a > 0) panel(W / 2, 620, 820, 250, 0.6 * a, 60);
  emoji('🧽', W / 2 - 220, 620, 170, 1, a * (1 + 0.05 * Math.sin(t * 6)));
  bigText('= FOREST', W / 2 + 110, 625, 104, { scale: a, fill: '#8CFF7A' });
  // water savings label
  const sv = wt('day1', 'savings');
  const ka = ease.back(prog(t, sv - 0.1, sv + 0.2));
  if (ka > 0) {
    panel(W / 2, 1475, 700, 110, 0.7 * ka, 55);
    bigText('WATER SAVINGS', W / 2 + 30, 1478, 62, { scale: ka, fill: '#9ee0ff' });
    ctx.save(); ctx.translate(W / 2 - 290, 1480); ctx.scale(ka, ka); drop(0, 4, 20, '#5cc8ff'); ctx.restore();
  }
}

function stoma(x, y, open, wob, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1 + wob * 0.04, 1 - wob * 0.03);
  const w = 95, h = 62;
  ctx.beginPath(); ctx.ellipse(0, 0, w + 14, h + 12, 0, 0, TAU); ctx.fillStyle = 'rgba(20,70,30,0.35)'; ctx.fill();
  const gap = 34 * open;
  [-1, 1].forEach(sd => {
    ctx.beginPath();
    ctx.ellipse(0, sd * (h * 0.5 + gap * 0.25), w, h * 0.55 + gap * 0.1, 0, 0, TAU);
    ctx.fillStyle = '#a9dc72'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#3d7a2a'; ctx.stroke();
    for (let c = -2; c <= 2; c++) { circle(c * 30, sd * (h * 0.5 + gap * 0.25), 7); ctx.fillStyle = '#5fa93e'; ctx.fill(); }
  });
  if (open > 0.02) {
    ctx.beginPath(); ctx.ellipse(0, 0, w * 0.72, gap * 0.55 + 1, 0, 0, TAU);
    ctx.fillStyle = '#0d2412'; ctx.fill();
  }
  ctx.restore();
}

const STOMATA = [[250, 760], [650, 700], [905, 830], [430, 1000], [790, 1070]];
function sceneLeaf(t, lt, s0, s1) {
  const panicT = wt('week2', 'panic'), hund = wt('week2', 'hundreds'), shutT = wt('week2', 'shut');
  const stress = prog(t, s0, s1);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0c2a17'); bg.addColorStop(1, '#16391f'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 14; i++) {
    circle(rnd(i, 1) * W, rnd(i, 2) * H, 60 + 120 * rnd(i, 3));
    ctx.fillStyle = `rgba(150,220,120,${0.05 + 0.06 * rnd(i, 4)})`; ctx.fill();
  }
  // leaf
  ctx.save(); ctx.translate(540, 980); ctx.rotate(-0.35);
  ctx.beginPath(); ctx.moveTo(-1050, 0);
  ctx.bezierCurveTo(-520, -580, 520, -580, 1050, 0); ctx.bezierCurveTo(520, 580, -520, 580, -1050, 0);
  const lg = ctx.createLinearGradient(0, -450, 0, 450);
  lg.addColorStop(0, mix('#4fae4a', '#a9a33c', stress * 0.7)); lg.addColorStop(0.5, mix('#3e9a40', '#94913a', stress * 0.7));
  lg.addColorStop(1, mix('#2f7f34', '#7d7a30', stress * 0.7));
  ctx.fillStyle = lg; ctx.fill();
  ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(20,60,20,0.5)'; ctx.stroke();
  ctx.save(); ctx.clip();
  ctx.strokeStyle = 'rgba(210,245,170,0.55)'; ctx.lineCap = 'round';
  ctx.lineWidth = 22; ctx.beginPath(); ctx.moveTo(-1050, 0); ctx.lineTo(1050, 0); ctx.stroke();
  ctx.lineWidth = 8;
  for (let i = -6; i <= 6; i++) {
    const x0 = i * 160;
    [-1, 1].forEach(sd => {
      const ex = x0 + 260, edge = 430 * (1 - (ex / 1050) ** 2);
      ctx.beginPath(); ctx.moveTo(x0, 0); ctx.quadraticCurveTo(x0 + 80, sd * 200, ex, sd * edge * 0.95); ctx.stroke();
    });
  }
  // drought spots
  for (let i = 0; i < 18; i++) {
    const a = prog(stress, rnd(i, 9) * 0.6, rnd(i, 9) * 0.6 + 0.3);
    if (a > 0) { circle((rnd(i, 10) - 0.5) * 1700, (rnd(i, 11) - 0.5) * 700, 20 + 40 * rnd(i, 12)); ctx.fillStyle = `rgba(150,110,40,${0.35 * a})`; ctx.fill(); }
  }
  ctx.restore(); ctx.restore();
  // stomata breathing out vapour
  const closed = ease.out(prog(t, shutT, shutT + 0.15));
  const breathe = 0.85 + 0.15 * Math.sin(t * 3);
  const open = (1 - closed) * breathe;
  const panic = prog(t, panicT, panicT + 0.2) * (1 - closed);
  const vap = (1 - closed) * (1 + 0.8 * prog(t, hund, hund + 0.5));
  STOMATA.forEach(([x, y], i) => {
    for (let j = 0; j < 7; j++) {
      const age = (t * 0.9 + j / 7 + rnd(i, j)) % 1;
      const px = x + Math.sin(age * 6 + i + j) * 26, py = y - 30 - age * 260;
      circle(px, py, 10 + age * 34); ctx.fillStyle = `rgba(225,245,255,${0.5 * (1 - age) * clamp(vap)})`; ctx.fill();
    }
    const wob = panic * Math.sin(t * 38 + i * 2) + 1.6 * pulse(t, shutT, 0.3) * Math.sin(t * 50);
    stoma(x, y, open, wob, -0.35 + 0.05 * Math.sin(i));
    if (panic > 0) {
      for (let d = 0; d < 2; d++) {
        const age = (t * 1.6 + d * 0.5 + rnd(i, 30)) % 1;
        drop(x + (d ? 110 : -110), y - 40 + age * 90, 11, `rgba(140,215,255,${(1 - age) * panic})`);
      }
    }
  });
  // stat + stamp
  const ka = ease.back(prog(t, hund - 0.05, hund + 0.25));
  if (ka > 0) {
    panel(W / 2, 525, 760, 200, 0.68 * ka, 46);
    bigText('~300 LITERS', W / 2, 495, 110, { scale: ka, fill: '#9ee0ff' });
    bigText('PER TREE · EVERY DAY', W / 2, 580, 44, { scale: ka, sw: 8 });
  }
  stamp(t, shutT, 'SHUT!', W / 2, 880, 120, '#e0302a', -0.1);
}

function dolphin(x, y, s, dir, rot, alpha, pale) {
  if (alpha <= 0) return;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y); ctx.scale(s * dir, s); ctx.rotate(rot);
  const body = mix('#f29ab1', '#c9c3c5', pale), belly = mix('#ffd3de', '#e2dfe0', pale), line = mix('#b85d78', '#8d8689', pale);
  ctx.beginPath(); ctx.ellipse(10, 30, 34, 14, 0.6, 0, TAU); ctx.fillStyle = line; ctx.fill(); // flipper
  ctx.beginPath();
  ctx.moveTo(165, 10); ctx.quadraticCurveTo(125, -2, 98, -12);
  ctx.bezierCurveTo(84, -50, 40, -58, 0, -52);
  ctx.bezierCurveTo(-60, -46, -125, -26, -172, -8);
  ctx.lineTo(-218, -42); ctx.quadraticCurveTo(-200, -2, -222, 34); ctx.lineTo(-172, 8);
  ctx.bezierCurveTo(-110, 36, -20, 48, 40, 32); ctx.bezierCurveTo(85, 24, 115, 20, 165, 10); ctx.closePath();
  ctx.fillStyle = body; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = line; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-120, 22); ctx.bezierCurveTo(-60, 40, 20, 40, 100, 18); ctx.lineTo(60, 28); ctx.bezierCurveTo(0, 38, -60, 34, -120, 22);
  ctx.fillStyle = belly; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-20, -52); ctx.quadraticCurveTo(-48, -76, -78, -44); ctx.fillStyle = body; ctx.fill(); ctx.stroke();
  circle(88, -14, 6); ctx.fillStyle = '#2a1a20'; ctx.fill();
  ctx.restore();
}

function thermometer(x, top, bot, frac, glow) {
  const tw = 46;
  roundRect(x - tw / 2 - 8, top - 8, tw + 16, bot - top + 16, (tw + 16) / 2); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = '#111'; ctx.stroke();
  circle(x, bot + 30, 50); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();
  const col = mix('#ff9f43', '#ff2d2d', frac);
  circle(x, bot + 30, 38); ctx.fillStyle = col; ctx.fill();
  const fy = lerp(bot, top + 14, frac);
  roundRect(x - tw / 2 + 6, fy, tw - 12, bot + 30 - fy, (tw - 12) / 2); ctx.fill();
  for (let i = 0; i <= 5; i++) { const ty = lerp(bot - 10, top + 20, i / 5); ctx.fillStyle = '#111'; ctx.fillRect(x + tw / 2 - 4, ty - 2, 20, 4); }
  if (glow > 0) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, bot + 30, 20, x, bot + 30, 160);
    g.addColorStop(0, `rgba(255,60,40,${0.6 * glow})`); g.addColorStop(1, 'rgba(255,60,40,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 160, bot - 130, 320, 320); ctx.restore();
  }
}

function sceneRiver(t, lt, s0, s1) {
  const tIn = wt('month3', 'In'), lake = wt('month3', 'lake'), cel = we('month3', 'Celsius');
  const over = wt('month3', 'over'), died = wt('month3', 'died'), real = wt('month3', 'real');
  const temp = lerp(29, 39, ease.inOut(prog(t, lake, cel)));
  const hot = (temp - 29) / 10;
  const sk = ctx.createLinearGradient(0, 0, 0, 800);
  sk.addColorStop(0, mix('#e7b062', '#d9893c', hot)); sk.addColorStop(1, '#f7e2b5');
  ctx.fillStyle = sk; ctx.fillRect(0, 0, W, 820);
  const gl = ctx.createRadialGradient(760, 470, 30, 760, 470, 380);
  gl.addColorStop(0, 'rgba(255,250,220,0.95)'); gl.addColorStop(0.25, 'rgba(255,230,160,0.6)'); gl.addColorStop(1, 'rgba(255,230,160,0)');
  ctx.fillStyle = gl; ctx.fillRect(380, 90, 760, 760);
  // far bank
  ctx.beginPath(); ctx.moveTo(-50, 830); for (let i = -1; i < 14; i++) ctx.arc(i * 90, 790, 55 + 30 * rnd(i, 4), Math.PI, 0);
  ctx.lineTo(W + 50, 830); ctx.closePath(); ctx.fillStyle = '#6f7d3a'; ctx.fill();
  // basin
  const bed = x => 800 + 640 * Math.pow(Math.sin(Math.PI * x / W), 0.75);
  const wy = lerp(812, 1030, ease.inOut(prog(t, s0 + 0.2, tIn))) + 70 * prog(t, tIn, s1);
  ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, bed(0));
  for (let x = 0; x <= W; x += 20) ctx.lineTo(x, bed(x));
  ctx.lineTo(W, H); ctx.closePath();
  const mg = ctx.createLinearGradient(0, 800, 0, H); mg.addColorStop(0, '#9c7646'); mg.addColorStop(1, '#4e3922');
  ctx.fillStyle = mg; ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, bed(0)); for (let x = 0; x <= W; x += 20) ctx.lineTo(x, bed(x)); ctx.lineTo(W, 0); ctx.closePath(); ctx.clip();
  // exposed, cracking mud on the banks
  ctx.fillStyle = '#b08a55'; ctx.fillRect(0, 805, W, wy - 805);
  ctx.strokeStyle = 'rgba(70,45,22,0.6)'; ctx.lineWidth = 4;
  for (let i = 0; i < 22; i++) {
    let x = rnd(i, 5) * W, y = 820 + rnd(i, 6) * (wy - 820);
    if (y > wy - 10) continue;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) { x += (rnd(i, s + 7) - 0.5) * 90; y += (rnd(i, s + 12) - 0.5) * 40; ctx.lineTo(x, Math.min(y, wy - 6)); }
    ctx.stroke();
  }
  const wcol = mix('#2b86c5', '#6f8a3a', hot);
  const wg = ctx.createLinearGradient(0, wy, 0, 1450); wg.addColorStop(0, wcol); wg.addColorStop(1, mix('#12456e', '#3d4a1f', hot));
  ctx.fillStyle = wg; ctx.fillRect(0, wy, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 6;
  ctx.beginPath(); for (let x = 0; x <= W; x += 20) ctx.lineTo(x, wy + Math.sin(x * 0.03 + t * 3) * 4); ctx.stroke();
  // dolphin
  const ph = lt * 0.7, dx = 540 + Math.sin(ph) * 230, dir = Math.cos(ph) >= 0 ? 1 : -1;
  const floatUp = ease.inOut(prog(t, died, died + 1.5));
  const dy = lerp(lerp(wy, 1400, 0.42), wy + 45, floatUp) + Math.sin(lt * 2.4) * 10;
  dolphin(dx, dy, 1.05, dir, Math.sin(lt * 4) * 0.05 * (1 - floatUp) + floatUp * 0.25 * dir, lerp(1, 0.55, floatUp), floatUp);
  ctx.restore();
  // heat shimmer
  ctx.strokeStyle = `rgba(255,255,255,${0.18 * hot})`; ctx.lineWidth = 4;
  for (let i = 0; i < 6; i++) {
    const x0 = 160 + i * 150, age = (t * 0.6 + i * 0.17) % 1;
    ctx.beginPath();
    for (let y = 0; y < 160; y += 10) ctx.lineTo(x0 + Math.sin(y * 0.08 + t * 6 + i) * 10, wy - 20 - age * 200 - y);
    ctx.stroke();
  }
  thermometer(110, 430, 940, hot, prog(temp, 36, 39) * (0.7 + 0.3 * Math.sin(t * 8)));
  // labels
  const kr = ease.back(prog(t, real - 0.05, real + 0.2));
  if (kr > 0) {
    ctx.save(); ctx.translate(W / 2, 430); ctx.scale(kr, kr);
    roundRect(-250, -40, 500, 80, 40); ctx.fillStyle = '#e0302a'; ctx.fill();
    ctx.font = `900 42px ${FONT}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('REAL EVENT · 2023', 0, 3); ctx.restore();
  }
  const kt = ease.back(prog(t, lake, lake + 0.25)) * (1 - prog(t, over - 0.1, over + 0.1));
  if (kt > 0) {
    bigText(`${Math.round(temp)}°C`, W / 2 + 40, 600, 180, { scale: kt, fill: mix('#ffe14d', '#ff4b3a', hot) });
    bigText(`(${Math.round(temp * 9 / 5 + 32)}°F)`, W / 2 + 40, 720, 56, { scale: kt, sw: 10 });
  }
  const kd = ease.back(prog(t, over, over + 0.25));
  if (kd > 0) {
    const n = Math.round(100 * ease.out(prog(t, over, over + 0.7)));
    bigText(`${n}+`, W / 2 + 40, 590, 190, { scale: kd, fill: '#ffb3c6' });
    bigText('RIVER DOLPHINS DIED', W / 2 + 40, 710, 58, { scale: kd, sw: 10 });
    bigText('Lake Tefé, Brazil', W / 2 + 40, 785, 40, { scale: kd, sw: 8, weight: 700, fill: '#ffe9c9' });
  }
}

function sceneFire(t, lt, s0, s1) {
  const burnT = wt('month6', 'burning'), sparkT = wt('month6', 'burn'), tooT = wt('month6', 'too'), startsT = wt('month6', 'starts');
  const fire = prog(t, burnT - 0.05, burnT + 0.35);
  landscape(t, { dry: lerp(0.6, 0.85, prog(t, s0, s1)), clouds: 0.15, fire, fireT: burnT - 0.05, smoke: 0.9 * prog(t, burnT, burnT + 2.2),
    burnt: 0.6 * prog(t, burnT + 1, s1), spark: 2, sparkT });
  // orange flash on ignition
  const fl = 0.55 * pulse(t, burnT, 0.35);
  if (fl > 0) { ctx.fillStyle = `rgba(255,140,40,${fl})`; ctx.fillRect(0, 0, W, H); }
  const ka = ease.back(prog(t, tooT - 0.05, tooT + 0.2)) * (1 - prog(t, burnT + 0.6, burnT + 0.9));
  if (ka > 0) {
    ctx.save(); ctx.translate(W / 2, 560); ctx.scale(ka, ka);
    const red = prog(t, startsT, startsT + 0.15);
    roundRect(-390, -62, 780, 124, 62); ctx.fillStyle = mix('#1f9d55', '#c0392b', red, 0.95); ctx.fill();
    ctx.lineWidth = 7; ctx.strokeStyle = '#111'; ctx.stroke();
    ctx.font = `900 60px ${FONT}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('TOO WET TO BURN ✓', 0, 4);
    const strike = ease.out(prog(t, startsT, startsT + 0.25));
    if (strike > 0) { ctx.lineWidth = 12; ctx.strokeStyle = '#111'; ctx.beginPath(); ctx.moveTo(-340, 10); ctx.lineTo(-340 + 680 * strike, -6); ctx.stroke(); }
    ctx.restore();
  }
  const pt = wt('year1', 'point');
  stamp(t, pt, 'POINT OF NO RETURN', W / 2, 620, 76, '#c0392b', -0.06);
}

// --- year 1: the rain-recycling loop, then it breaks
function iconTree(x, y, s, dead) {
  ctx.fillStyle = '#6b4226'; ctx.fillRect(x - 8 * s, y, 16 * s, 40 * s);
  ctx.beginPath(); [[0, -18, 30], [-24, 0, 22], [24, 0, 22], [0, 4, 24]].forEach(([dx, dy, r]) => { ctx.moveTo(x + dx * s + r * s, y + dy * s); ctx.arc(x + dx * s, y + dy * s, r * s, 0, TAU); });
  ctx.fillStyle = mix('#2fa14f', '#8a5a2b', dead); ctx.fill();
}
function iconCloud(x, y, s, col) { cloudPath(x, y, s * 0.42); ctx.fillStyle = col; ctx.fill(); }
function iconVapor(x, y, s, a) {
  ctx.strokeStyle = `rgba(80,170,230,${a})`; ctx.lineWidth = 8 * s; ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    for (let k = 0; k <= 10; k++) ctx.lineTo(x + i * 26 * s + Math.sin(k * 0.9) * 8 * s, y + 34 * s - k * 7 * s);
    ctx.stroke();
  }
}
function sceneCycle(t, lt, s0, s1) {
  const half = wt('year1', 'half'), cloudsT = wt('year1', 'clouds'), dyingT = wt('year1', 'dying');
  const brk = wt('year1', "couldn't"), cyc = wt('year1', 'cycle');
  const gray = prog(t, brk, brk + 0.4);
  const bg = ctx.createRadialGradient(W / 2, 780, 50, W / 2, 780, 1100);
  bg.addColorStop(0, mix('#145a40', '#3a312b', gray)); bg.addColorStop(1, mix('#051a12', '#120e0c', gray));
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const cx = W / 2, cy = 770, R = 290;
  const nodes = [
    { a: Math.PI / 2, name: 'TREES' }, { a: Math.PI, name: 'VAPOR' }, { a: Math.PI * 1.5, name: 'CLOUDS' }, { a: 0, name: 'RAIN' },
  ];
  // arcs
  const gap = 0.36;
  const arcCol = mix('#7fe3a0', '#6d6660', gray);
  for (let i = 0; i < 4; i++) {
    const a0 = nodes[i].a + gap, a1 = (i === 3 ? Math.PI / 2 + TAU : nodes[(i + 1) % 4].a + (nodes[(i + 1) % 4].a < nodes[i].a ? TAU : 0)) - gap;
    const reveal = ease.out(prog(lt, 0.1 + i * 0.18, 0.35 + i * 0.18));
    if (reveal <= 0) continue;
    const broken = i === 0 ? gray : 0;
    const am = lerp(a0, a1, reveal);
    ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.strokeStyle = arcCol;
    if (broken > 0) {
      const mid = (a0 + a1) / 2, sep = 0.12 * ease.out(broken), drp = 40 * ease.in(prog(t, brk + 0.2, brk + 1.2));
      ctx.save(); ctx.translate(-10 * broken, drp); ctx.beginPath(); ctx.arc(cx, cy, R, a0, mid - sep); ctx.stroke(); ctx.restore();
      ctx.save(); ctx.translate(10 * broken, drp * 0.4); ctx.beginPath(); ctx.arc(cx, cy, R, mid + sep, a1); ctx.stroke(); ctx.restore();
      // crack bolt
      const mx = cx + Math.cos(mid) * R, my = cy + Math.sin(mid) * R;
      ctx.save(); ctx.globalAlpha = broken; ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = 8; ctx.lineJoin = 'miter';
      ctx.beginPath(); ctx.moveTo(mx - 50, my - 60); ctx.lineTo(mx + 10, my - 15); ctx.lineTo(mx - 20, my + 5); ctx.lineTo(mx + 45, my + 60); ctx.stroke(); ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(cx, cy, R, a0, am); ctx.stroke();
      if (reveal > 0.95) {
        const hx = cx + Math.cos(a1) * R, hy = cy + Math.sin(a1) * R, ang = a1 + Math.PI / 2;
        ctx.save(); ctx.translate(hx, hy); ctx.rotate(ang);
        ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-16, -22); ctx.lineTo(-16, 22); ctx.closePath(); ctx.fillStyle = arcCol; ctx.fill(); ctx.restore();
      }
    }
  }
  // water flowing round the loop (freezes and falls when it breaks)
  const tf = Math.min(t, brk);
  for (let i = 0; i < 18; i++) {
    const a = Math.PI / 2 + gap + ((tf - s0) * 0.9 + i / 18) * TAU % TAU;
    let x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
    const fall = Math.max(0, t - brk);
    y += 600 * fall * fall * (0.6 + 0.6 * rnd(i, 3));
    const al = prog(lt, 0.9, 1.3) * (1 - prog(t, brk + 0.3, brk + 0.9));
    if (al > 0) drop(x, y, 12, `rgba(120,210,255,${al})`);
  }
  // nodes
  nodes.forEach((n, i) => {
    const x = cx + Math.cos(n.a) * R, y = cy + Math.sin(n.a) * R;
    let s = ease.back(prog(lt, 0.05 + i * 0.18, 0.35 + i * 0.18));
    if (i === 2) s *= 1 + 0.18 * pulse(t, cloudsT, 0.5);
    if (s <= 0) return;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    circle(0, 0, 100); ctx.fillStyle = mix('#ffffff', '#cfc8c2', gray, 0.96); ctx.fill();
    ctx.lineWidth = 9; ctx.strokeStyle = i === 0 ? mix('#2fa14f', '#ff3b30', prog(t, dyingT, dyingT + 0.3)) : '#111'; ctx.stroke();
    if (i === 0) iconTree(0, -22, 1.1, prog(t, dyingT, dyingT + 0.4));
    if (i === 1) iconVapor(0, -30, 1.0, 1 - gray * 0.6);
    if (i === 2) iconCloud(0, -10, 1.0, mix('#9fc6dd', '#9b9590', gray));
    if (i === 3) { iconCloud(0, -32, 0.8, '#7f99ab'); for (let d = -1; d <= 1; d++) drop(d * 26, 18 + (d === 0 ? 10 : 0), 10, mix('#2f8fe0', '#8f8a86', gray)); }
    ctx.font = `900 28px ${FONT}`; ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(n.name, 0, 62);
    ctx.restore();
  });
  // centre stat
  const kc = ease.back(prog(t, half - 0.05, half + 0.25)) * (1 - prog(t, brk, brk + 0.25));
  if (kc > 0) {
    bigText('UP TO', cx, cy - 105, 44, { scale: kc, sw: 8 });
    bigText('50%', cx, cy - 10, 150, { scale: kc, fill: '#FFE14D' });
    bigText('OF ITS OWN RAIN', cx, cy + 85, 40, { scale: kc, sw: 8 });
  }
  stamp(t, cyc, 'CYCLE BROKEN', cx, cy, 84, '#c0392b', -0.08);
}

// --- year 5: the flying rivers on a map
const SA = [[-77.3, 8.7], [-75.5, 10.5], [-74.2, 11.3], [-71.7, 12.4], [-71.5, 11.0], [-70.0, 12.0], [-68.2, 10.5], [-66.0, 10.6],
  [-64.0, 10.7], [-61.9, 10.7], [-60.8, 8.6], [-58.2, 6.8], [-55.2, 5.9], [-52.3, 4.9], [-51.6, 4.2], [-50.0, 1.8],
  [-50.2, 0.0], [-48.5, -1.4], [-44.3, -2.5], [-41.8, -2.9], [-38.5, -3.7], [-35.2, -5.5], [-34.8, -7.1], [-35.7, -9.6],
  [-38.5, -13.0], [-39.0, -15.0], [-39.7, -19.0], [-40.3, -20.3], [-42.0, -22.9], [-44.5, -23.3], [-46.3, -24.0], [-48.5, -26.0],
  [-48.6, -28.5], [-50.3, -31.0], [-52.1, -32.2], [-53.4, -33.7], [-54.9, -34.9], [-56.2, -34.9], [-57.8, -34.4], [-58.4, -34.6],
  [-57.3, -36.3], [-56.7, -36.4], [-57.5, -38.0], [-61.0, -38.9], [-62.3, -38.8], [-62.0, -40.5], [-65.0, -40.8], [-63.6, -42.5],
  [-65.0, -43.3], [-67.5, -45.9], [-65.8, -47.1], [-68.0, -50.0], [-68.4, -52.3], [-66.0, -54.8], [-67.3, -55.9], [-70.0, -55.0],
  [-72.5, -53.5], [-74.8, -51.5], [-75.5, -47.5], [-74.0, -44.0], [-73.8, -41.8], [-73.5, -39.0], [-73.2, -37.0], [-71.6, -33.0],
  [-71.3, -29.9], [-70.8, -27.1], [-70.4, -23.6], [-70.2, -20.2], [-70.3, -18.4], [-71.3, -17.6], [-75.1, -15.4], [-76.2, -13.7],
  [-77.1, -12.0], [-79.0, -8.1], [-81.3, -4.7], [-80.4, -3.4], [-80.9, -2.2], [-80.7, -0.9], [-79.6, 1.0], [-78.8, 1.8],
  [-77.4, 3.9], [-77.5, 6.5], [-77.9, 7.2]];
const AMAZONIA = [[-76, 3], [-72, 4], [-67, 4.5], [-62, 4], [-58, 3], [-54, 2], [-51, 1], [-49, -1.5], [-46, -3], [-47, -6.5],
  [-50, -9.5], [-53, -12], [-58, -13.5], [-63, -14.5], [-67, -14.5], [-70, -13], [-73, -10], [-75.5, -7], [-77, -4], [-77.5, 0]];
const AMAZON_R = [[-77.5, -4.5], [-73.5, -4.0], [-70, -3.8], [-66, -3.3], [-63, -3.4], [-60, -3.1], [-57, -2.6], [-54.5, -2.2], [-52.5, -1.6], [-50.5, -0.6], [-49.5, -0.2]];
const SKY_MAIN = [[-33, 1.5], [-42, -0.5], [-50, -2], [-58, -3.5], [-65, -5], [-71, -7.5], [-73.5, -11.5], [-70.5, -15.5], [-65, -18.5], [-59, -21], [-53, -22.8], [-47.5, -23.5]];
const SKY_BRANCH = [[-65, -18.5], [-62.5, -23.5], [-60.5, -28.5], [-58.6, -33.8]];
const proj = ([lon, lat]) => [540 + (lon + 57.5) * 13.5 * 0.93, 945 - (lat + 22) * 13.5];
function sampleSpline(pts, n = 300) {
  const P = pts.map(proj), out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    for (let k = 0; k < 20; k++) {
      const u = k / 20, u2 = u * u, u3 = u2 * u;
      out.push([0, 1].map(d => 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * u + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * u2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * u3)));
    }
  }
  out.push(P[P.length - 1]);
  const L = [0];
  for (let i = 1; i < out.length; i++) L.push(L[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  return { pts: out, L, total: L[L.length - 1] };
}
function along(sp, u) {
  const d = clamp(u) * sp.total;
  let i = 1; while (i < sp.L.length - 1 && sp.L[i] < d) i++;
  const k = (d - sp.L[i - 1]) / (sp.L[i] - sp.L[i - 1] || 1);
  const a = sp.pts[i - 1], b = sp.pts[i];
  const dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1;
  return { x: a[0] + dx * k, y: a[1] + dy * k, nx: -dy / m, ny: dx / m };
}
const SP_MAIN = sampleSpline(SKY_MAIN), SP_BRANCH = sampleSpline(SKY_BRANCH);
function polyPath(pts) { ctx.beginPath(); pts.map(proj).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); }
function streamDraw(t, sp, n, width, reveal, a, seed) {
  if (a <= 0 || reveal <= 0) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const end = Math.max(2, Math.floor(sp.pts.length * reveal));
  [[width * 2.2, 0.1], [width * 1.1, 0.16]].forEach(([lw, al]) => {
    ctx.beginPath(); sp.pts.slice(0, end).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.lineWidth = lw; ctx.strokeStyle = `rgba(110,200,255,${al * a})`; ctx.stroke();
  });
  for (let i = 0; i < n; i++) {
    const u = (rnd(i, seed) + t * (0.1 + 0.05 * rnd(i, seed + 1))) % 1;
    if (u > reveal) continue;
    const p = along(sp, u), off = (rnd(i, seed + 2) - 0.5) * width * (1 + 0.3 * Math.sin(t * 2 + i));
    circle(p.x + p.nx * off, p.y + p.ny * off, 2.5 + 4 * rnd(i, seed + 3));
    ctx.fillStyle = `rgba(190,235,255,${0.85 * a})`; ctx.fill();
  }
  ctx.restore();
}
const CITIES = [[-46.6, -23.5], [-43.2, -22.9], [-58.4, -34.6], [-57.6, -25.3]];
const FARMS = [[-52.5, -19.5], [-55.5, -28.5], [-61.5, -31.5], [-49.5, -16.5]];
function sceneMap(t, lt, s0, s1) {
  const vanishT = wt('year5', 'vanish'), t20 = wt('year5', '20'), moreT = wt('year5', 'More'), thatT = wt('year5', 'That');
  const farmsT = wt('year5', 'farms'), southT = wt('year5', 'South');
  const dead = prog(t, southT, s1 - 0.1);
  const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0b3550'); bg.addColorStop(1, '#071c2e');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 2;
  for (let lon = -90; lon <= -20; lon += 10) { const [x] = proj([lon, 0]); ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let lat = 20; lat >= -70; lat -= 10) { const [, y] = proj([0, lat]); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  // land
  polyPath(SA); ctx.closePath();
  ctx.fillStyle = mix('#e9d9ae', '#d8c295', dead); ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.stroke();
  // rainforest
  ctx.save(); polyPath(SA); ctx.closePath(); ctx.clip();
  polyPath(AMAZONIA); ctx.closePath();
  const ac = mix('#2e9e4f', '#9a6a35', dead);
  ctx.lineWidth = 40; ctx.lineJoin = 'round'; ctx.strokeStyle = ac.replace(/[\d.]+\)$/, '0.45)'); ctx.stroke();
  ctx.fillStyle = ac; ctx.fill();
  ctx.restore();
  // Andes
  ctx.strokeStyle = 'rgba(120,90,60,0.55)'; ctx.lineWidth = 10; ctx.lineCap = 'round';
  polyPath([[-73, 9], [-76.5, 3], [-78.5, -2], [-77, -9], [-71, -16], [-68.5, -22], [-69.5, -30], [-71, -38], [-72, -46], [-73.5, -51]]); ctx.stroke();
  // Amazon river
  polyPath(AMAZON_R); ctx.lineWidth = 7; ctx.strokeStyle = mix('#3fa7ff', '#6e8a9a', dead); ctx.stroke();
  // flying river
  const reveal = ease.inOut(prog(lt, 0.15, 1.5));
  const flick = 1 - 0.6 * pulse(t, vanishT, 0.25) - 0.6 * pulse(t, vanishT + 0.18, 0.2);
  const strength = (1 - dead) * flick;
  streamDraw(t, SP_MAIN, 260, 44, reveal, strength, 11);
  streamDraw(t, SP_BRANCH, 110, 26, ease.inOut(prog(lt, 1.0, 2.0)), strength, 31);
  // cities and farms
  [...CITIES.map(c => ['🏙️', c]), ...FARMS.map(c => ['🌾', c])].forEach(([e, c], i) => {
    const [x, y] = proj(c), k = ease.back(prog(t, farmsT + i * 0.07, farmsT + i * 0.07 + 0.25));
    emoji(e, x, y, 66, 1, k, dead);
  });
  // labels
  const k1 = ease.back(prog(lt, 0.25, 0.55)) * (1 - prog(t, t20 - 0.15, t20));
  if (k1 > 0) { panel(W / 2, 440, 760, 120, 0.75 * k1, 60); bigText('☁️ RIVERS IN THE SKY', W / 2, 443, 62, { scale: k1, fill: '#9ee0ff' }); }
  const k2 = ease.back(prog(t, t20 - 0.05, t20 + 0.2)) * (1 - prog(t, moreT - 0.15, moreT));
  if (k2 > 0) {
    const n = Math.round(20e9 * ease.out(prog(t, t20, t20 + 0.9)));
    panel(W / 2, 440, 900, 160, 0.78 * k2, 50);
    bigText(n.toLocaleString('en-US'), W / 2, 418, 86, { scale: k2, fill: '#FFE14D' });
    bigText('TONS OF WATER INTO THE SKY · DAILY', W / 2, 484, 34, { scale: k2, sw: 6 });
  }
  const k3 = ease.back(prog(t, moreT - 0.05, moreT + 0.2)) * (1 - prog(t, farmsT - 0.2, farmsT));
  if (k3 > 0) {
    ctx.save(); ctx.translate(W / 2, 445); ctx.scale(k3, k3);
    panel(0, 0, 920, 190, 0.8, 40);
    const bars = [['SKY RIVER', 20, '#7fd6ff'], ['AMAZON RIVER', 17, '#2f7fe0']];
    bars.forEach(([lab, v, col], i) => {
      const y = -42 + i * 84, grow = ease.out(prog(t, moreT + i * 0.15, moreT + i * 0.15 + 0.6));
      ctx.font = `800 34px ${FONT}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(lab, -420, y);
      roundRect(-150, y - 24, 440 * (v / 20) * grow, 48, 24); ctx.fillStyle = col; ctx.fill();
      ctx.fillText(`${v}B t/day`, -150 + 440 * (v / 20) * grow + 16, y);
    });
    ctx.restore();
  }
  const k4 = ease.back(prog(t, farmsT - 0.05, farmsT + 0.2));
  if (k4 > 0) { panel(W / 2, 440, 760, 120, 0.75 * k4, 60); bigText(dead > 0.5 ? 'NOW: NO RAIN' : 'FEEDS FARMS + CITIES', W / 2, 443, 58, { scale: k4, fill: dead > 0.5 ? '#ff8a7a' : '#8CFF7A' }); }
}

// --- year 30: savanna, smoke, a hotter planet
function globe(x, y, r, heat, t) {
  ctx.save();
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, mix('#6cc4ff', '#ff9a6a', heat * 0.35)); g.addColorStop(1, mix('#1d5fae', '#9a2e1e', heat * 0.35));
  circle(x, y, r); ctx.fillStyle = g; ctx.fill();
  ctx.clip();
  // Americas on the left, Africa/Europe on the right (stylised)
  const land = mix('#4caf50', '#9a9a3a', heat * 0.6);
  const blobs = [[-0.42, -0.45, 0.28], [-0.3, -0.18, 0.22], [-0.18, 0.12, 0.13], [-0.1, 0.35, 0.2], [-0.05, 0.62, 0.14],
    [0.42, -0.5, 0.18], [0.5, -0.08, 0.26], [0.52, 0.28, 0.2], [0.62, 0.52, 0.1]];
  ctx.beginPath();
  blobs.forEach(([dx, dy, rr]) => { ctx.moveTo(x + dx * r + rr * r, y + dy * r); ctx.arc(x + dx * r, y + dy * r, rr * r, 0, TAU); });
  ctx.fillStyle = land; ctx.fill();
  const sh = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.2, x, y, r * 1.05);
  sh.addColorStop(0, 'rgba(255,255,255,0.18)'); sh.addColorStop(0.6, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = sh; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
  circle(x, y, r); ctx.lineWidth = 7; ctx.strokeStyle = '#111'; ctx.stroke();
  if (heat > 0) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const hg = ctx.createRadialGradient(x, y, r * 0.95, x, y, r * 1.8);
    hg.addColorStop(0, `rgba(255,90,30,${0.55 * heat})`); hg.addColorStop(1, 'rgba(255,90,30,0)');
    ctx.fillStyle = hg; ctx.fillRect(x - r * 2, y - r * 2, r * 4, r * 4); ctx.restore();
    ctx.strokeStyle = `rgba(255,110,50,${0.85 * heat})`; ctx.lineWidth = 8; ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + 0.2, r0 = r * 1.15, r1 = r * (1.4 + 0.06 * Math.sin(t * 6 + i));
      ctx.beginPath();
      for (let k = 0; k <= 8; k++) {
        const rr = lerp(r0, r1, k / 8), w = Math.sin(k * 1.4 + t * 8) * 0.04;
        ctx.lineTo(x + Math.cos(a + w) * rr, y + Math.sin(a + w) * rr);
      }
      ctx.stroke();
    }
  }
}
function sceneSavanna(t, lt, s0, s1) {
  const savT = wt('year30', 'savanna'), carbonT = wt('year30', 'carbon'), heatT = wt('year30', 'heating');
  landscape(t, { savanna: 1, dry: 1, clouds: 0.1, smoke: 0.55 + 0.3 * prog(t, carbonT, carbonT + 1) });
  // CO2 bubbles
  for (let i = 0; i < 24; i++) {
    const st = carbonT + rnd(i, 3) * 1.2;
    const age = (t - st) / 3.2;
    if (age < 0 || age > 1) continue;
    const x = 120 + rnd(i, 4) * 840 + Math.sin(age * 5 + i) * 30, y = 1150 - age * 900, r = 34 + 22 * rnd(i, 5);
    const a = Math.min(1, age * 6) * (1 - prog(age, 0.75, 1));
    ctx.save(); ctx.globalAlpha = a;
    circle(x, y, r); ctx.fillStyle = 'rgba(60,55,55,0.55)'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.stroke();
    ctx.font = `900 ${r * 0.62}px ${FONT}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('CO₂', x, y + 2); ctx.restore();
  }
  // rainforest -> savanna
  const ka = ease.back(prog(lt, 0.2, 0.5)) * (1 - prog(t, heatT - 0.2, heatT));
  if (ka > 0) {
    bigText('RAINFOREST', W / 2, 480, 96, { scale: ka, fill: '#8CFF7A' });
    const st = ease.out(prog(t, savT - 0.25, savT));
    if (st > 0) { ctx.save(); ctx.globalAlpha = ka; ctx.lineWidth = 16; ctx.strokeStyle = '#e0302a'; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(250, 490); ctx.lineTo(250 + 580 * st, 470); ctx.stroke(); ctx.restore(); }
    const ks = ease.back(prog(t, savT, savT + 0.25));
    bigText('SAVANNA', W / 2, 600, 120, { scale: ks * ka, fill: '#FFC24D' });
  }
  const kg = ease.out(prog(t, heatT - 0.1, heatT + 0.5));
  if (kg > 0) {
    globe(W / 2, lerp(-250, 640, kg), 190, prog(t, heatT + 0.2, heatT + 1.6), t);
    const kt = ease.back(prog(t, heatT + 0.5, heatT + 0.8));
    emoji('🌡️', W / 2 + 250, 520, 130, 1, kt);
  }
}

function sceneOutro(t, lt, s0, s1) {
  const makesT = wt('outro', 'makes'), folT = wt('outro', 'Follow'), moreT = wt('outro', 'more');
  const rainIn = prog(lt, 0, 0.8);
  landscape(t, { rain: rainIn, rainSky: rainIn, clouds: lerp(0.35, 1, rainIn), dry: lerp(0.3, 0, rainIn) });
  // series tag up top
  const kt = ease.back(prog(lt, 0.1, 0.4));
  bigText('WHAT IF…?', W / 2, 270, 84, { scale: kt, fill: '#FFE14D' });
  stamp(t, makesT, 'IT MAKES IT.', W / 2, 640, 120, '#1f9d55', -0.05);
  const kf = ease.back(prog(t, folT - 0.05, folT + 0.3));
  if (kf > 0) {
    const tap = 1 - 0.08 * pulse(t, moreT + 0.1, 0.2);
    ctx.save(); ctx.translate(W / 2, 900); ctx.scale(kf * tap, kf * tap);
    roundRect(-250, -70, 500, 140, 70); ctx.fillStyle = '#FE2C55'; ctx.fill();
    ctx.lineWidth = 7; ctx.strokeStyle = '#111'; ctx.stroke();
    ctx.font = `900 70px ${FONT}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('+ FOLLOW', 0, 5); ctx.restore();
    bigText('for more what-ifs', W / 2, 1040, 50, { scale: kf, weight: 800, sw: 9 });
    const cIn = ease.inOut(prog(t, moreT - 0.5, moreT + 0.1));
    arrowCursor(lerp(1060, W / 2 + 200, cIn), lerp(1250, 915, cIn), 1.4 * tap);
  }
}

// ================================================================ wiring
function cues() {
  const c = [];
  const tap = wt('hook', 'rain', 1);
  c.push({ t: 0, type: 'rain', dur: tap + 0.1, gain: 1 });
  c.push({ t: tap, type: 'click' }, { t: tap + 0.1, type: 'zip' });
  for (const id of STAGES) c.push({ t: BEAT[id].start + 0.02, type: 'tick' });
  c.push({ t: wt('day1', 'sponge'), type: 'pop' }, { t: wt('day1', 'savings'), type: 'pop' });
  c.push({ t: wt('week2', 'panic'), type: 'wobble' }, { t: wt('week2', 'hundreds'), type: 'pop' });
  c.push({ t: wt('week2', 'shut'), type: 'impact', shake: 0.9 });
  c.push({ t: wt('month3', 'real'), type: 'pop' });
  c.push({ t: wt('month3', 'lake'), type: 'riser', dur: we('month3', 'Celsius') - wt('month3', 'lake') });
  c.push({ t: we('month3', 'Celsius'), type: 'impact', shake: 0.35, gain: 0.6 });
  c.push({ t: wt('month3', 'over'), type: 'pop' });
  c.push({ t: wt('month6', 'too'), type: 'pop' });
  const burnT = wt('month6', 'burning'), cycT = wt('year1', 'Amazon') - 0.15;
  c.push({ t: burnT, type: 'impact', shake: 1.0 }, { t: burnT, type: 'fire', dur: cycT - burnT });
  c.push({ t: wt('year1', 'point'), type: 'impact', shake: 0.6 });
  for (let i = 0; i < 4; i++) c.push({ t: cycT + 0.08 + i * 0.18, type: 'pop', gain: 0.6 });
  c.push({ t: wt('year1', 'half'), type: 'pop' });
  c.push({ t: wt('year1', "couldn't"), type: 'crack', shake: 1.0 });
  c.push({ t: wt('year1', 'cycle'), type: 'impact', shake: 0.4 });
  c.push({ t: wt('year5', '20'), type: 'count', dur: 0.9 }, { t: wt('year5', 'More'), type: 'pop' });
  for (let i = 0; i < 8; i++) c.push({ t: wt('year5', 'farms') + i * 0.07, type: 'pop', gain: 0.45 });
  c.push({ t: wt('year5', 'South'), type: 'down' });
  c.push({ t: wt('year30', 'savanna'), type: 'pop' }, { t: wt('year30', 'carbon'), type: 'rumble', dur: 2.6 });
  c.push({ t: wt('year30', 'heating'), type: 'impact', shake: 0.5 });
  c.push({ t: BEAT.outro.start, type: 'rain', dur: TIM.duration - BEAT.outro.start, gain: 0.8, fadeIn: 0.8 });
  c.push({ t: wt('outro', 'makes'), type: 'impact', shake: 0.5 });
  c.push({ t: wt('outro', 'Follow'), type: 'pop' }, { t: wt('outro', 'more') + 0.1, type: 'click' });
  return c;
}

const EPISODE = {
  hideCaptions: ['hook'],
  captionY: t => (t >= BEAT.year5.start && t < BEAT.year30.start ? 1500 : 1290),
  hud, cues,
  scenes: [
    { id: 'hook', start: 0, draw: sceneHook },
    { id: 'day1', start: () => BEAT.day1.start, draw: sceneDay1 },
    { id: 'leaf', start: () => BEAT.week2.start, draw: sceneLeaf },
    { id: 'river', start: () => BEAT.month3.start, draw: sceneRiver },
    { id: 'fire', start: () => BEAT.month6.start, draw: sceneFire },
    { id: 'cycle', start: () => wt('year1', 'Amazon') - 0.15, draw: sceneCycle },
    { id: 'map', start: () => BEAT.year5.start, draw: sceneMap },
    { id: 'savanna', start: () => BEAT.year30.start, draw: sceneSavanna },
    { id: 'outro', start: () => BEAT.outro.start, draw: sceneOutro },
  ],
};
