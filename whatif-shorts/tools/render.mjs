#!/usr/bin/env node
// Render an episode to MP4: node tools/render.mjs <episode-dir> [--stills t1,t2,...] [--workers N] [--fps 30]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const epDir = path.resolve(args[0] || 'episodes/amazon-no-rain');
const ep = path.basename(epDir);
const FPS = Number(opt('--fps', 30));
const WORKERS = Number(opt('--workers', 4));
const outDir = path.join(ROOT, 'out');
fs.mkdirSync(outDir, { recursive: true });

const data = {
  script: JSON.parse(fs.readFileSync(path.join(epDir, 'script.json'), 'utf8')),
  timings: JSON.parse(fs.readFileSync(path.join(epDir, 'timings.json'), 'utf8')),
};
// 3D episodes (shots.js) use ES modules, which need http://; 2D episodes load from file://
const is3d = fs.existsSync(path.join(epDir, 'shots.js'));
const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.woff2': 'font/woff2' };
let server = null, url;
if (is3d) {
  server = http.createServer((req, res) => {
    const f = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  url = `http://127.0.0.1:${server.address().port}/engine3d/index.html?ep=${encodeURIComponent(ep)}` + (process.env.FX ? `&fx=${process.env.FX}` : '');
} else {
  url = pathToFileURL(path.join(ROOT, 'engine/index.html')).href + `?ep=${encodeURIComponent(ep)}`;
}

async function openPage(browser) {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(d => { window.__DATA = d; }, data);
  await page.goto(url);
  await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
  await page.evaluate(() => window.ready);
  if (errors.length) throw new Error('page errors:\n' + errors.join('\n'));
  page.__errors = errors;
  return page;
}

const browser = await chromium.launch();
try {
  const page = await openPage(browser);
  const { duration, cues } = await page.evaluate(() => window.getCues());
  fs.writeFileSync(path.join(epDir, 'cues.json'), JSON.stringify({ duration, cues }, null, 1));

  const stills = opt('--stills');
  if (stills) {
    const dir = path.join(outDir, 'stills'); fs.mkdirSync(dir, { recursive: true });
    for (const t of stills.split(',').map(Number)) {
      const b64 = await page.evaluate(t => window.frame(t, 0.85), t);
      fs.writeFileSync(path.join(dir, `${ep}_${t.toFixed(2)}.jpg`), Buffer.from(b64.split(',')[1], 'base64'));
    }
    if (page.__errors.length) throw new Error(page.__errors.join('\n'));
    console.log(`stills -> ${dir}`);
    await browser.close(); if (server) server.close();
    process.exit(0);
  }

  const N = Math.ceil(duration * FPS);
  const per = Math.ceil(N / WORKERS);
  const t0 = Date.now();
  let done = 0;
  const pages = [page, ...(await Promise.all(Array.from({ length: WORKERS - 1 }, () => openPage(browser))))];
  const parts = await Promise.all(pages.map(async (pg, w) => {
    const a = w * per, b = Math.min(N, a + per);
    const file = path.join(outDir, `${ep}_part${w}.mp4`);
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-maxrate', '8M', '-bufsize', '16M', '-pix_fmt', 'yuv420p', '-threads', '1', file], { stdio: ['pipe', 'inherit', 'inherit'] });
    const closed = new Promise((res, rej) => ff.on('close', c => (c ? rej(new Error('ffmpeg ' + c)) : res())));
    for (let i = a; i < b; i++) {
      const b64 = await pg.evaluate(t => window.frame(t), i / FPS);
      const buf = Buffer.from(b64.slice(b64.indexOf(',') + 1), 'base64');
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if (++done % 150 === 0) console.log(`${done}/${N} frames (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
    }
    ff.stdin.end();
    await closed;
    if (pg.__errors.length) throw new Error(pg.__errors.join('\n'));
    return file;
  }));
  const list = path.join(outDir, `${ep}_parts.txt`);
  fs.writeFileSync(list, parts.map(p => `file '${p}'`).join('\n'));
  const silent = path.join(outDir, `${ep}_video.mp4`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', silent]);
  parts.forEach(p => fs.unlinkSync(p)); fs.unlinkSync(list);
  console.log(`video: ${silent} (${N} frames in ${((Date.now() - t0) / 1000).toFixed(0)}s)`);
} finally {
  await browser.close();
  if (server) server.close();
}
