// The first ride on film: the same seconds the game flies (src/game/opening.js), drawn frame by frame on a stepped clock, with
// the shutter open for half of each frame. The film stays over the clouds to its end; the game takes over wherever it is.
//   npm run dev, then: node scripts/flight.mjs wide|tall [from=0] [to=40]   → .cache/flight/<shape>/00000.jpg …
//   WHOLE=1 node scripts/flight.mjs og 24.4 24.5                            → pictures of the way back down, for public/og.jpg
//   node scripts/flight.mjs cut                                             → public/flight-*.mp4, public/still-*.webp
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CHROME } from './chrome.mjs';

const FPS = 30, OPEN = 4, DIR = '.cache/flight'; // OPEN: pictures laid over one another for each frame
const SIZE = { wide: [1280, 720], tall: [720, 1280], og: [1200, 630] }; // og: the preview picture
const [what = 'wide', from = 0, to = 40] = process.argv.slice(2);
const run = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a.map(String)], { stdio: 'inherit', env: { ...process.env, SVT_LOG: '1' } });

if (what === 'cut') {
  for (const shape of ['wide', 'tall']) {
    const pics = ['-framerate', FPS, '-i', `${DIR}/${shape}/%05d.jpg`], out = `public/flight-${shape}`;
    const pix = ['-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', '-an'];
    run(...pics, ...pix, '-c:v', 'libsvtav1', '-preset', 3, '-crf', 43, '-g', FPS * 4, '-svtav1-params', 'tune=0:film-grain=4', `${out}.av1.mp4`);
    run(...pics, ...pix, '-c:v', 'libx264', '-preset', 'veryslow', '-crf', 29, '-maxrate', '2600k', '-bufsize', '5200k', '-g', FPS * 4, '-profile:v', 'high', '-level', '4.0', `${out}.mp4`);
    execFileSync('cwebp', ['-quiet', '-m', '6', '-q', '82', `${DIR}/${shape}/00000.jpg`, '-o', `public/still-${shape}.webp`]);
  }
  process.exit();
}

const [W, H] = SIZE[what], every = +process.env.EVERY || 1, dir = process.env.OUT || join(DIR, what); // EVERY=15: a quick look
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ headless: false, executablePath: CHROME, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--force-color-profile=srgb', `--window-size=${W},${H + 90}`] });
const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1.5 })).newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.addInitScript(() => {
  const now = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window);
  let at = 0, by = false, asked = [];
  performance.now = () => (by ? at : now());
  window.requestAnimationFrame = (cb) => (by ? asked.push(cb) : raf((t) => (by ? asked.push(cb) : cb(t))));
  window.__clock = { hold() { at = now(); by = true; }, step(ms) { at += ms; const l = asked; asked = []; for (const cb of l) cb(at); } };
});
await page.goto(`${process.env.URL || 'http://127.0.0.1:5200/'}?intro&full`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__nz?.ready, null, { timeout: 240000 });
await page.waitForTimeout(1000 * (process.env.WAIT || 9)); // the mirror, the probe and the full-size pictures; longer for other traffic in the street
await page.evaluate(({ from, W, H, whole }) => {
  const z = window.__nz, g = z.game;
  z.gov.locked = true; z.gov.setScale(1);
  g.settings.shake = 0; // the lens stays where the game will take it up
  window.__clock.hold();
  g.startFree(true, 0);
  if (!whole) g.opening.sink = Infinity;
  g.opening.t = Math.max(0, from - 3); // three seconds for the traffic and the light to settle
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  window.__film = { c, g: c.getContext('2d', { willReadFrequently: true }), gl: document.getElementById('gl') };
  window.__film.g.imageSmoothingQuality = 'high';
}, { from: +from, W, H, whole: !!process.env.WHOLE }); // WHOLE=1: down again as well, for looking at
const pre = Math.round(Math.min(3, +from) * FPS);
for (let i = 0; i < pre; i++) await page.evaluate((ms) => window.__clock.step(ms), 1000 / FPS);
const began = Date.now();
for (let f = Math.round(from * FPS); f < to * FPS; f++) {
  if (f % every) { await page.evaluate((ms) => window.__clock.step(ms), 1000 / FPS); continue; }
  const url = await page.evaluate(({ OPEN, ms, W, H }) => {
    const F = window.__film;
    for (let k = 0; k < OPEN; k++) {
      window.__clock.step(OPEN > 1 ? ms / 2 / OPEN : ms);
      F.g.globalAlpha = 1 / (k + 1);
      F.g.drawImage(F.gl, 0, 0, W, H);
    }
    if (OPEN > 1) window.__clock.step(ms / 2);
    return F.c.toDataURL('image/jpeg', 0.96);
  }, { OPEN: every === 1 && f / FPS < 12.5 ? OPEN : 1, ms: 1000 / FPS, W, H });
  writeFileSync(join(dir, `${String(f).padStart(5, '0')}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
}
console.log(`${what} ${from}–${to} s in ${Math.round((Date.now() - began) / 1000)} s; at ${await page.evaluate(() => window.__nz.game.opening.t.toFixed(3))}`);
await browser.close();
