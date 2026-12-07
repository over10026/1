// Shared engine: timing lookups, easing, colour, captions, HUD, scene loop, SFX cues.
// An episode's scenes.js defines EPISODE = { scenes, cues, hud, captionY, hideCaptions }.
const W = 1080, H = 1920;
const canvas = document.getElementById('c');
canvas.width = W; canvas.height = H;
const ctx = canvas.getContext('2d');

const DATA = window.__DATA;
const TIM = DATA.timings;
const BEAT = Object.fromEntries(TIM.beats.map(b => [b.id, b]));
const FONT = 'Inter';

// ---------------------------------------------------------------- math
const clamp = (x, a = 0, b = 1) => (x >= a ? (x <= b ? x : b) : a); // NaN -> a
const lerp = (a, b, k) => a + (b - a) * k;
const prog = (t, a, b) => clamp((t - a) / (b - a)); // safe with Infinity (-> 0)
const TAU = Math.PI * 2;
const ease = {
  out: k => 1 - Math.pow(1 - k, 3),
  in: k => k * k * k,
  inOut: k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  back: k => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); },
  elastic: k => (k <= 0 ? 0 : k >= 1 ? 1 : Math.pow(2, -10 * k) * Math.sin((k * 10 - 0.75) * TAU / 3) + 1),
};
function rnd(i, s = 0) {
  let h = (Math.imul(i | 0, 374761393) + Math.imul(s | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function noise(x, s = 0) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(rnd(i, s), rnd(i + 1, s), u);
}
// pulse that rises at t0 and decays: for pops/impacts
const pulse = (t, t0, dur = 0.4) => (t < t0 ? 0 : Math.max(0, 1 - (t - t0) / dur));

// ---------------------------------------------------------------- colour
const _hex = {};
function rgb(h) {
  if (_hex[h]) return _hex[h];
  const n = parseInt(h.slice(1), 16);
  return (_hex[h] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]);
}
function mix(a, b, k, alpha = 1) {
  const A = rgb(a), B = rgb(b); k = clamp(k);
  return `rgba(${A[0] + (B[0] - A[0]) * k | 0},${A[1] + (B[1] - A[1]) * k | 0},${A[2] + (B[2] - A[2]) * k | 0},${alpha})`;
}
// mix along a list of stops by k in 0..1
function mixN(stops, k, alpha = 1) {
  k = clamp(k) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(k));
  return mix(stops[i], stops[i + 1], k - i, alpha);
}
function hexA(h, a) { const c = rgb(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }

// ---------------------------------------------------------------- timing lookups
const norm = s => s.toLowerCase().replace(/[^a-z0-9']/g, '');
function word(beatId, w, n = 0) {
  const b = BEAT[beatId];
  if (!b) throw new Error(`no beat ${beatId}`);
  let c = 0;
  for (const x of b.words) if (norm(x.w).startsWith(norm(w)) && c++ === n) return x;
  throw new Error(`word "${w}"#${n} not in beat ${beatId}`);
}
const wt = (b, w, n) => word(b, w, n).s;   // word start
const we = (b, w, n) => word(b, w, n).e;   // word end

// ---------------------------------------------------------------- drawing helpers
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, TAU); }
// Bold outlined text, the house style for all on-screen words.
function bigText(str, x, y, size, opts = {}) {
  const { fill = '#fff', stroke = '#111', sw = size * 0.16, align = 'center', weight = 900, scale = 1,
    rot = 0, alpha = 1, shadow = true, maxW = 0 } = opts;
  if (alpha <= 0 || scale <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale, scale);
  ctx.font = `${weight} ${size}px ${FONT}`;
  if (maxW) {
    const w = ctx.measureText(str).width;
    if (w > maxW) { const k = maxW / w; ctx.scale(k, k); }
  }
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.miterLimit = 2;
  if (shadow) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillText(str, size * 0.04, size * 0.09); }
  if (sw > 0) { ctx.strokeStyle = stroke; ctx.lineWidth = sw; ctx.strokeText(str, 0, 0); }
  ctx.fillStyle = fill; ctx.fillText(str, 0, 0);
  ctx.restore();
}
// Rubber-stamp style label that slams in at t0.
function stamp(t, t0, str, x, y, size, color, rot = -0.08, out = Infinity) {
  if (t < t0 || t > out + 0.25) return;
  const k = prog(t, t0, t0 + 0.22), fade = 1 - prog(t, out, out + 0.25);
  const s = lerp(2.2, 1, ease.out(k));
  ctx.save();
  ctx.globalAlpha = k * fade;
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  ctx.font = `900 ${size}px ${FONT}`;
  const w = ctx.measureText(str).width + size * 0.8, h = size * 1.35;
  roundRect(-w / 2, -h / 2, w, h, size * 0.25);
  ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fill();
  ctx.lineWidth = size * 0.12; ctx.strokeStyle = color; ctx.stroke();
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(str, 0, size * 0.04);
  ctx.restore();
}
// Dark rounded panel behind info text.
function panel(x, y, w, h, alpha = 0.6, r = 36) {
  ctx.save(); ctx.globalAlpha *= alpha;
  roundRect(x - w / 2, y - h / 2, w, h, r); ctx.fillStyle = '#0b1a14'; ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- captions
function buildChunks() {
  const out = [];
  for (const b of TIM.beats) {
    if ((EPISODE.hideCaptions || []).includes(b.id)) continue;
    let cur = [];
    const flush = () => { if (cur.length) out.push({ words: cur, beat: b.id }); cur = []; };
    for (const w of b.words) {
      const len = cur.reduce((a, x) => a + x.w.length + 1, 0) + w.w.length;
      if (cur.length && (cur.length >= 3 || len > 17)) flush();
      cur.push(w);
      if (/[.,:;?!…]$/.test(w.w)) flush();
    }
    flush();
  }
  out.forEach((c, i) => {
    c.s = c.words[0].s;
    const last = c.words[c.words.length - 1].e;
    const next = out[i + 1] && out[i + 1].beat === c.beat ? out[i + 1].words[0].s : last + 0.45;
    c.e = Math.min(next, last + 0.6);
  });
  return out;
}
let CHUNKS = null;
function drawCaptions(t) {
  CHUNKS = CHUNKS || buildChunks();
  const c = CHUNKS.find(c => t >= c.s && t < c.e);
  if (!c) return;
  const y = typeof EPISODE.captionY === 'function' ? EPISODE.captionY(t) : (EPISODE.captionY || 1290);
  let size = 96;
  ctx.font = `900 ${size}px ${FONT}`;
  const words = c.words.map(w => ({ ...w, txt: w.w.toUpperCase().replace(/…$/, '...') }));
  const space = size * 0.28;
  let total = words.reduce((a, w) => a + ctx.measureText(w.txt).width, 0) + space * (words.length - 1);
  const maxW = 900;
  if (total > maxW) { size *= maxW / total; total = maxW; ctx.font = `900 ${size}px ${FONT}`; }
  const pop = ease.back(prog(t, c.s, c.s + 0.16));
  let x = W / 2 - total / 2;
  for (const w of words) {
    const ww = ctx.measureText(w.txt).width * (size / size);
    const active = t >= w.s && t < Math.max(w.e, w.s + 0.12);
    const said = t >= w.s;
    const bump = active ? 1 + 0.1 * (1 - prog(t, w.s, w.s + 0.18)) : 1;
    bigText(w.txt, x + ww / 2, y, size, {
      fill: active ? '#FFE14D' : '#FFFFFF', alpha: said ? 1 : 0.92,
      scale: lerp(0.6, 1, pop) * bump, sw: size * 0.2,
    });
    x += ww + space;
  }
}

// ---------------------------------------------------------------- render loop
let SC = null;
function sceneAt(t) {
  SC = SC || EPISODE.scenes.map(s => ({ ...s, start: typeof s.start === 'function' ? s.start() : s.start }));
  let cur = SC[0], idx = 0;
  SC.forEach((s, i) => { if (t >= s.start) { cur = s; idx = i; } });
  const next = SC[idx + 1];
  return { sc: cur, idx, end: next ? next.start : TIM.duration };
}
let SHAKES = null;
function shakeAt(t) {
  SHAKES = SHAKES || EPISODE.cues().filter(c => c.shake);
  let a = 0;
  for (const s of SHAKES) a += s.shake * pulse(t, s.t, 0.45) ** 2;
  return a;
}

function render(t) {
  const { sc, idx, end } = sceneAt(t);
  const lt = t - sc.start;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);

  // camera: punch-in on every cut, slow drift, shake
  const punch = idx > 0 ? lerp(1.08, 1, ease.out(prog(lt, 0, 0.45))) : 1;
  const drift = 1 + 0.035 * prog(t, sc.start, end);
  const sh = shakeAt(t) * 22;
  const sx = (noise(t * 25, 1) - 0.5) * sh, sy = (noise(t * 25, 2) - 0.5) * sh;
  ctx.save();
  ctx.translate(W / 2 + sx, H / 2 + sy);
  ctx.scale(punch * drift, punch * drift);
  ctx.translate(-W / 2, -H / 2);
  sc.draw(t, lt, sc.start, end);
  ctx.restore();

  // white flash on cuts
  if (idx > 0) {
    const f = 0.6 * (1 - prog(lt, 0, 0.18));
    if (f > 0) { ctx.fillStyle = `rgba(255,255,255,${f})`; ctx.fillRect(0, 0, W, H); }
  }
  // gentle vignette
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);

  if (EPISODE.hud) EPISODE.hud(t);
  drawCaptions(t);
}

// Every scene cut gets a whoosh; episodes add their own cues.
function allCues() {
  sceneAt(0);
  const cues = SC.slice(1).map(s => ({ t: Math.max(0, s.start - 0.12), type: 'whoosh' }));
  return cues.concat(EPISODE.cues()).sort((a, b) => a.t - b.t);
}

window.frame = (t, q = 0.93) => { render(t); return canvas.toDataURL('image/jpeg', q); };
window.getCues = () => ({ duration: TIM.duration, cues: allCues() });
window.ready = (async () => {
  await Promise.all(['900 96px Inter', '800 40px Inter', '700 40px Inter', '600 40px Inter'].map(f => document.fonts.load(f)));
  await document.fonts.load('64px "Noto Color Emoji"', '🌾🏙️🧽');
  return true;
})();
