// HUD overlays in the house style: title question, ticking counter, stat readouts, time chips, end card.
// All draw onto the 2D overlay canvas (1080x1920). Keep text clear of TikTok's UI:
// top ~150 px, bottom ~380 px, right ~140 px.
import { ctx, W, H, clamp, lerp, prog, ease, FONT } from './core3d.js';

export const SERIF = 'DM Serif Display';
export const ACCENT = '#FFD34D';
const INK = '#16181d';

// await before the first frame (top-level await in shots.js)
export const hudReady = (async () => {
  const faces = [
    new FontFace(SERIF, 'url(/engine3d/fonts/DMSerifDisplay-Regular.woff2)'),
    new FontFace(SERIF, 'url(/engine3d/fonts/DMSerifDisplay-Italic.woff2)', { style: 'italic' }),
  ];
  for (const f of faces) { await f.load(); document.fonts.add(f); }
  await document.fonts.load(`800 40px ${FONT}`);
})();

// fade in over `fi`, out over `fo`, visible t0..t1
export function vis(t, t0, t1 = Infinity, fi = 0.25, fo = 0.3) {
  if (t < t0 || t > t1) return 0;
  return Math.min(ease.out(prog(t, t0, t0 + fi)), t1 === Infinity ? 1 : ease.out(prog(t, t1, t1 - fo)));
}

function shadow(on, blur = 16, dy = 4, a = 0.55) {
  ctx.shadowColor = on ? `rgba(0,0,0,${a})` : 'transparent';
  ctx.shadowBlur = on ? blur : 0; ctx.shadowOffsetY = on ? dy : 0; ctx.shadowOffsetX = 0;
}

// ---------------------------------------------------------------- rich serif text: *word* = accent (italic, yellow)
function richWords(text) {
  const out = [];
  let spaceBefore = true;
  text.split('*').forEach((seg, i) => {
    seg.split(/(\s+)/).forEach(w => {
      if (!w) return;
      if (/^\s+$/.test(w)) { spaceBefore = true; return; }
      out.push({ w, acc: i % 2 === 1, glue: !spaceBefore && out.length > 0 }); // glued: no space before (e.g. "*Sun*?")
      spaceBefore = false;
    });
  });
  return out;
}
const serifFont = (size, acc) => `${acc ? 'italic ' : ''}${size}px "${SERIF}"`;
function layoutRich(text, size, maxW) {
  const words = richWords(text), lines = [];
  ctx.font = serifFont(size, false);
  const sp = ctx.measureText(' ').width;
  let cur = [], cw = 0;
  for (const x of words) {
    ctx.font = serifFont(size, x.acc);
    x.width = ctx.measureText(x.w).width;
    const gap = cur.length && !x.glue ? sp : 0;
    if (cur.length && !x.glue && cw + gap + x.width > maxW) { lines.push({ words: cur, width: cw }); cur = []; cw = 0; }
    cw += (cur.length && !x.glue ? sp : 0) + x.width; cur.push(x);
  }
  if (cur.length) lines.push({ words: cur, width: cw });
  return { lines, sp };
}
export function richText(text, x, y, { size = 92, maxW = 840, lh = 1.08, color = '#fff', accent = ACCENT, align = 'center' } = {}) {
  const { lines, sp } = layoutRich(text, size, maxW);
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  lines.forEach((ln, i) => {
    let cx = align === 'center' ? x - ln.width / 2 : x;
    const cy = y + i * size * lh;
    ln.words.forEach((wd, k) => {
      if (k && !wd.glue) cx += sp;
      ctx.font = serifFont(size, wd.acc);
      ctx.fillStyle = wd.acc ? accent : color;
      ctx.fillText(wd.w, cx, cy);
      cx += wd.width;
    });
  });
  return lines.length * size * lh;
}

// ---------------------------------------------------------------- 1. title question
// series: optional small label above the title, e.g. 'CAPY BUILDS · #1' (yellow chip)
export function titleCard(t, { text, t0 = 0, t1 = 4.2, y = 400, size = 96, maxW = 860, series = '' }) {
  const a = vis(t, t0, t1, 0.3, 0.4);
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a;
  shadow(true, 22, 5, 0.6);
  richText(text, W / 2, y + (1 - a) * 24, { size, maxW });
  ctx.restore();
  if (series) chip(t, { text: series, t0, t1, y: y - size * 1.05, size: 32, fill: ACCENT, ink: INK });
}

// ---------------------------------------------------------------- tabular text (fixed-width digit cells)
function tabular(str, x, y, font, align = 'center') {
  ctx.font = font;
  const dw = ctx.measureText('0').width, pw = ctx.measureText('.').width * 1.15;
  const cell = ch => (/[0-9]/.test(ch) ? dw : /[.,:]/.test(ch) ? pw : ctx.measureText(ch).width);
  const total = [...str].reduce((s, ch) => s + cell(ch), 0);
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  ctx.textAlign = 'center';
  for (const ch of str) { const w = cell(ch); ctx.fillText(ch, cx + w / 2, y); cx += w; }
  return total;
}
function spaced(str, x, y, font, spacing, align = 'center') {
  ctx.font = font; ctx.letterSpacing = `${spacing}px`;
  ctx.textAlign = align; ctx.fillText(str, x + (align === 'center' ? spacing / 2 : 0), y);
  ctx.letterSpacing = '0px';
}

// ---------------------------------------------------------------- 2. counter
// value: number (or a string you formatted). decimals for numbers. unit: small text after the digits.
export function counter(t, { label, value, decimals = 2, unit = '', t0 = 0, t1 = Infinity, x = W / 2, y = 700, size = 150,
  color = '#fff', labelColor = 'rgba(255,255,255,0.9)', pulseAt = null }) {
  const a = vis(t, t0, t1);
  if (a <= 0) return;
  const str = typeof value === 'number' ? value.toFixed(decimals) : value;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textBaseline = 'alphabetic';
  shadow(true, 18, 4, 0.55);
  ctx.fillStyle = labelColor;
  spaced(label, x, y - size * 0.82, `700 30px ${FONT}`, 6);
  const s = pulseAt != null ? 1 + 0.08 * Math.max(0, 1 - Math.abs(t - pulseAt) / 0.25) : 1;
  ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = color;
  const w = tabular(str, 0, 0, `${size}px "${SERIF}"`);
  if (unit) { ctx.font = `600 ${Math.round(size * 0.3)}px ${FONT}`; ctx.textAlign = 'left'; ctx.fillText(unit, w / 2 + 14, -size * 0.08); }
  ctx.restore();
}

// ---------------------------------------------------------------- stat readouts: [{label, value}] side by side
export function readouts(t, items, { t0 = 0, t1 = Infinity, y = 870, size = 64, gap = 420, x = W / 2 } = {}) {
  const a = vis(t, t0, t1);
  if (a <= 0 || !items.length) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textBaseline = 'alphabetic';
  shadow(true, 14, 3, 0.55);
  const x0 = x - (gap * (items.length - 1)) / 2;
  items.forEach((it, i) => {
    const cx = x0 + i * gap;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    spaced(it.label, cx, y - size * 0.95, `700 24px ${FONT}`, 4);
    ctx.fillStyle = it.color || '#fff';
    const w = tabular(it.value, cx, y, `${size}px "${SERIF}"`);
    if (it.unit) { ctx.font = `600 ${Math.round(size * 0.38)}px ${FONT}`; ctx.textAlign = 'left'; ctx.fillText(it.unit, cx + w / 2 + 8, y - 4); }
  });
  ctx.restore();
}

// ---------------------------------------------------------------- 3. time chip ("+10 MIN")
function rr(x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
export function chip(t, { text, t0, t1 = Infinity, x = W / 2, y = 1010, size = 38, fill = 'rgba(255,255,255,0.95)', ink = INK }) {
  if (t < t0 || t > t1) return;
  const k = ease.back(prog(t, t0, t0 + 0.3)), a = vis(t, t0, t1, 0.12, 0.25);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(x, y); ctx.scale(k, k);
  ctx.font = `800 ${size}px ${FONT}`; ctx.letterSpacing = '2px';
  const tw = ctx.measureText(text).width, maxW = W - 120;           // shrink long chips so they never hit the frame edge
  if (tw + size * 1.3 > maxW) { size = Math.floor(size * (maxW - size * 1.3) / tw); ctx.font = `800 ${size}px ${FONT}`; }
  const w = ctx.measureText(text).width + size * 1.3, h = size * 1.7;
  shadow(true, 14, 4, 0.35);
  rr(-w / 2, -h / 2, w, h, h / 2); ctx.fillStyle = fill; ctx.fill();
  shadow(false);
  ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 1, 2);
  ctx.letterSpacing = '0px';
  ctx.restore();
}

// ---------------------------------------------------------------- 4. end card
// question: rich text (*accent*), ask: the one action (uppercase), sub: small line (e.g. "Sources in caption")
// follow: draw an animated follow button under the ask (TikTok-style red "+" that is tapped and turns into a tick)
export function endCard(t, { t0, question, ask, sub = '', y = 720, follow = false, followText = 'Follow for more what ifs' }) {
  if (follow && t >= t0) return endCardFollow(t, { t0, question, ask, sub, y, followText });
  if (t < t0) return;
  const a = ease.out(prog(t, t0, t0 + 0.45));
  ctx.save();
  ctx.fillStyle = `rgba(8,9,12,${0.97 * a})`; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = ease.out(prog(t, t0 + 0.2, t0 + 0.6));
  const hq = richText(question, W / 2, y, { size: 84, maxW: 820 });
  const ly = y + hq + 10;
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(W / 2 - 60, ly, 120, 3);
  ctx.globalAlpha = ease.out(prog(t, t0 + 0.5, t0 + 0.9));
  ctx.fillStyle = ACCENT; ctx.textBaseline = 'alphabetic';
  const lines = wrap(ask.toUpperCase(), `800 46px ${FONT}`, 820, 2);
  lines.forEach((ln, i) => spaced(ln, W / 2, ly + 100 + i * 62, `800 46px ${FONT}`, 2));
  if (sub) { ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = `500 30px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText(sub, W / 2, ly + 130 + lines.length * 62); }
  ctx.restore();
}
function endCardFollow(t, { t0, question, ask, sub, y, followText }) {
  const a = ease.out(prog(t, t0, t0 + 0.45));
  ctx.save();
  ctx.fillStyle = `rgba(8,9,12,${0.97 * a})`; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = ease.out(prog(t, t0 + 0.2, t0 + 0.6));
  const hq = richText(question, W / 2, y, { size: 84, maxW: 820 });
  let ly = y + hq + 10;
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(W / 2 - 60, ly, 120, 3);
  ctx.globalAlpha = ease.out(prog(t, t0 + 0.5, t0 + 0.9));
  ctx.fillStyle = ACCENT; ctx.textBaseline = 'alphabetic';
  const lines = wrap(ask.toUpperCase(), `800 46px ${FONT}`, 820, 2);
  lines.forEach((ln, i) => spaced(ln, W / 2, ly + 100 + i * 62, `800 46px ${FONT}`, 2));
  ly += 100 + lines.length * 62;
  // follow line + button: appears at +1.0 s, tapped at +1.9 s (squash), tick from +2.05 s
  const fa = ease.out(prog(t, t0 + 1.0, t0 + 1.35));
  ctx.globalAlpha = fa;
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  spaced(followText.toUpperCase(), W / 2, ly + 60, `700 32px ${FONT}`, 3);
  const bx = W / 2, by = ly + 150, tap = t0 + 1.9, done = t >= tap + 0.15;
  const k = ease.back(prog(t, t0 + 1.0, t0 + 1.35)) * (t > tap && t < tap + 0.3 ? 1 - 0.18 * Math.sin(Math.PI * (t - tap) / 0.3) : 1);
  ctx.save(); ctx.translate(bx, by); ctx.scale(k, k);
  shadow(true, 18, 4, 0.4);
  ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.fillStyle = done ? '#ffffff' : '#fe2c55'; ctx.fill();
  shadow(false);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 9;
  if (!done) { ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(18, 0); ctx.moveTo(0, -18); ctx.lineTo(0, 18); ctx.stroke(); }
  else {
    const p = ease.out(prog(t, tap + 0.15, tap + 0.4));
    ctx.strokeStyle = '#fe2c55'; ctx.beginPath(); ctx.moveTo(-19, 1);
    const pts = [[-19, 1], [-6, 14], [20, -13]], L1 = Math.hypot(13, 13), L2 = Math.hypot(26, 27), d = p * (L1 + L2);
    if (d <= L1) ctx.lineTo(-19 + 13 * d / L1, 1 + 13 * d / L1);
    else { ctx.lineTo(-6, 14); const q = (d - L1) / L2; ctx.lineTo(-6 + 26 * q, 14 - 27 * q); }
    ctx.stroke();
  }
  ctx.restore();
  if (sub) { ctx.globalAlpha = fa; ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.font = `500 30px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText(sub, W / 2, by + 120); }
  ctx.restore();
}

// ---------------------------------------------------------------- 5. reveal stamp (rubber stamp slams onto the frame)
export function stamp(t, { text, t0, t1 = Infinity, x = W / 2, y = 620, size = 88, rot = -0.12, color = '#e8392f', sub = '' }) {
  if (t < t0 || t > t1) return;
  const p = prog(t, t0, t0 + 0.22), k = lerp(2.2, 1, ease.inOut(p)) * (p >= 1 ? 1 + 0.04 * Math.exp(-(t - t0 - 0.22) * 12) : 1);
  const a = Math.min(ease.out(prog(t, t0, t0 + 0.12)), vis(t, t0, t1, 0.01, 0.3) || 1);
  ctx.save();
  ctx.globalAlpha = a * 0.95; ctx.translate(x, y); ctx.rotate(rot); ctx.scale(k, k);
  ctx.font = `900 ${size}px ${FONT}`; ctx.letterSpacing = '4px';
  const tw = ctx.measureText(text).width, maxW = 860;
  if (tw > maxW) { size = Math.floor(size * maxW / tw); ctx.font = `900 ${size}px ${FONT}`; }
  const w = ctx.measureText(text).width + size * 0.9, h = size * 1.45 + (sub ? size * 0.55 : 0);
  ctx.lineWidth = size * 0.09; ctx.strokeStyle = color;
  rr(-w / 2, -h / 2, w, h, size * 0.18); ctx.stroke();
  rr(-w / 2 + size * 0.14, -h / 2 + size * 0.14, w - size * 0.28, h - size * 0.28, size * 0.1); ctx.lineWidth = size * 0.03; ctx.stroke();
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 2, sub ? -size * 0.22 : 2);
  if (sub) { ctx.font = `800 ${Math.round(size * 0.34)}px ${FONT}`; ctx.letterSpacing = '3px'; ctx.fillText(sub, 2, size * 0.5); }
  ctx.letterSpacing = '0px';
  ctx.restore();
}

function wrap(text, font, maxW, spacing = 0) {
  ctx.font = font; ctx.letterSpacing = `${spacing}px`;
  const out = []; let cur = '';
  for (const w of text.split(' ')) {
    const tryS = cur ? cur + ' ' + w : w;
    if (cur && ctx.measureText(tryS).width > maxW) { out.push(cur); cur = w; } else cur = tryS;
  }
  if (cur) out.push(cur);
  ctx.letterSpacing = '0px';
  return out;
}

// ---------------------------------------------------------------- full-frame flash (gravity returns, impacts)
export function flash(t, t0, d = 0.35, color = '255,255,255', peak = 0.7) {
  const k = pulse01(t, t0, d) * peak;
  if (k <= 0) return;
  ctx.save(); ctx.fillStyle = `rgba(${color},${k})`; ctx.fillRect(0, 0, W, H); ctx.restore();
}
const pulse01 = (t, t0, d) => (t < t0 ? 0 : Math.max(0, 1 - (t - t0) / d));
