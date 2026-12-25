// How long the browser takes to build each WebGPU pipeline or WebGL program, slowest first: node scripts/compile-times.mjs [url]
// Direct3D compiles far more slowly than Metal, so this is run on Windows (.github/workflows/compile-times.yml). It
// needs no graphics card: the compiler works on the processor either way.
import { chromium } from 'playwright-core';

const url = process.argv[2] || 'https://zenith.billpwchan.art/?ref=selftest';
const win = process.platform === 'win32';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--ignore-gpu-blocklist', '--mute-audio', '--enable-unsafe-webgpu', ...(win ? ['--use-angle=d3d11-warp', ...(process.env.FLAGS || '').split(' ').filter(Boolean)] : ['--use-angle=metal'])] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', (e) => console.log('error', e.message.slice(0, 200)));
await page.addInitScript(() => {
  const P = WebGL2RenderingContext.prototype, link = P.linkProgram, source = P.shaderSource, attach = P.attachShader, ask = P.getProgramParameter;
  const names = new WeakMap(), sizes = new WeakMap(), list = (window.__programs = []), open = new Set();
  P.shaderSource = function (s, text) { names.set(s, /#define SHADER_NAME (\S+)/.exec(text)?.[1]); sizes.set(s, text.length); return source.call(this, s, text); };
  P.attachShader = function (p, s) { names.set(p, names.get(s) || names.get(p)); sizes.set(p, (sizes.get(p) || 0) + (sizes.get(s) || 0)); return attach.call(this, p, s); };
  P.linkProgram = function (p) {
    link.call(this, p);
    const r = { name: names.get(p) || '?', kb: Math.round(sizes.get(p) / 1024), from: performance.now(), to: 0 };
    list.push(r); open.add([this, p, r]);
  };
  // a program asked for its state before it is done holds the page until it is: that counts as its end
  P.getProgramParameter = function (p, what) {
    const v = ask.call(this, p, what);
    if (what !== 0x91b1) for (const o of open) if (o[1] === p) { o[2].to = performance.now(); o[2].held = true; open.delete(o); }
    return v;
  };
  const poll = () => { for (const o of open) if (ask.call(o[0], o[1], 0x91b1)) { o[2].to = performance.now(); open.delete(o); } setTimeout(poll, 20); };
  poll();
  if (!window.GPUDevice) return;
  const D = GPUDevice.prototype, shader = D.createShaderModule;
  D.createShaderModule = function (d) { const m = shader.call(this, d); sizes.set(m, d.code.length); return m; };
  for (const kind of ['Render', 'Compute']) {
    const make = D[`create${kind}PipelineAsync`], now = D[`create${kind}Pipeline`];
    const entry = (d, held) => {
      const parts = [d.vertex, d.fragment, d.compute].filter(Boolean).map((x) => sizes.get(x.module) || 0);
      const r = { name: `${kind[0]} ${d.label || ''}`, kb: Math.round(parts.reduce((a, b) => a + b, 0) / 1024), from: performance.now(), to: 0, held };
      list.push(r); return r;
    };
    D[`create${kind}PipelineAsync`] = function (d) { const r = entry(d); return make.call(this, d).finally(() => { r.to = performance.now(); }); };
    D[`create${kind}Pipeline`] = function (d) { const r = entry(d, true), p = now.call(this, d); r.to = performance.now(); return p; };
  }
});
const t0 = Date.now();
page.on('console', (m) => { if (m.type() !== 'log') console.log(m.type(), m.text().slice(0, 200)); });
await page.goto(url, { waitUntil: 'commit' });
await page.waitForFunction(() => performance.getEntriesByName('ready').length || performance.getEntriesByName('failed').length, null, { timeout: 420000 }).catch(() => console.log('not ready after 7 minutes'));
const { list, api, ready, down } = await page.evaluate(() => ({
  list: window.__programs, api: document.querySelector('canvas')?.getContext('webgpu') ? 'WebGPU' : 'WebGL 2', ready: performance.getEntriesByName('ready')[0]?.startTime,
  down: Math.max(...performance.getEntriesByType('resource').filter((r) => r.encodedBodySize > 2e5).map((r) => r.responseEnd)),
}));
const s = (ms) => (ms / 1000).toFixed(1).padStart(6);
const done = list.filter((r) => r.to);
console.log(`${url}\nlast large file ${s(down)} s, ready ${s(ready ?? NaN)} s, ${list.length} programs, ${api}`);
if (done.length) console.log(`linking from ${s(Math.min(...done.map((r) => r.from)))} to ${s(Math.max(...done.map((r) => r.to)))} s`);
console.log('\n  asked   done   took    KB  program');
for (const r of done.sort((a, b) => (b.to - b.from) - (a.to - a.from)).slice(0, 45)) console.log(`${s(r.from)} ${s(r.to)} ${s(r.to - r.from)} ${String(r.kb).padStart(5)}  ${r.name}${r.held ? ' (held the page)' : ''}`);
console.log(`\n${Math.round((Date.now() - t0) / 1000)} s in all`);
await browser.close();
