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
  const names = new WeakMap(), sizes = new WeakMap(), codes = new WeakMap(), list = (window.__programs = []), open = new Set();
  P.shaderSource = function (s, text) { names.set(s, /#define SHADER_NAME (\S+)/.exec(text)?.[1]); sizes.set(s, text.length); codes.set(s, text); return source.call(this, s, text); };
  P.attachShader = function (p, s) { names.set(p, names.get(s) || names.get(p)); sizes.set(p, (sizes.get(p) || 0) + (sizes.get(s) || 0)); codes.set(p, (codes.get(p) || '') + (codes.get(s) || '')); return attach.call(this, p, s); };
  P.linkProgram = function (p) {
    link.call(this, p);
    const r = { name: names.get(p) || '?', kb: Math.round(sizes.get(p) / 1024), from: performance.now(), to: 0, code: codes.get(p) };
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
  window.__busy = [];
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__busy.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true });
  if (!window.GPUDevice) return;
  const D = GPUDevice.prototype, shader = D.createShaderModule;
  D.createShaderModule = function (d) { const m = shader.call(this, d); sizes.set(m, d.code.length); codes.set(m, d.code); return m; };
  for (const kind of ['Render', 'Compute']) {
    const make = D[`create${kind}PipelineAsync`], now = D[`create${kind}Pipeline`];
    const entry = (d, held) => {
      const parts = [d.vertex, d.fragment, d.compute].filter(Boolean).map((x) => sizes.get(x.module) || 0);
      const r = { name: `${kind[0]} ${d.label || ''}`, kb: Math.round(parts.reduce((a, b) => a + b, 0) / 1024), from: performance.now(), to: 0, held, code: [d.vertex, d.fragment, d.compute].filter(Boolean).map((x) => codes.get(x.module)).join('\n//////\n') };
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
const { list, busy, api, ready, down } = await page.evaluate(() => ({
  list: window.__programs, busy: window.__busy ?? [], api: document.querySelector('canvas')?.getContext('webgpu') ? 'WebGPU' : 'WebGL 2', ready: performance.getEntriesByName('ready')[0]?.startTime,
  down: Math.max(...performance.getEntriesByType('resource').filter((r) => r.encodedBodySize > 2e5).map((r) => r.responseEnd)),
}));
const s = (ms) => (ms / 1000).toFixed(1).padStart(6);
const done = list.filter((r) => r.to);
console.log(`${url}\nlast large file ${s(down)} s, ready ${s(ready ?? NaN)} s, ${list.length} programs, ${api}`);
if (done.length) console.log(`linking from ${s(Math.min(...done.map((r) => r.from)))} to ${s(Math.max(...done.map((r) => r.to)))} s`);
// numbers written into the code (a sign's own colour) keep programs apart that are otherwise the same
const bare = (c) => (c ?? '').replace(/\d+\.\d+(e[-+]?\d+)?/g, '#').replace(/\b(nodeVarying|nodeVar|nodeConst|nodeUniform|NodeBuffer_|render_?|object|_?)\d+/g, '$1');
const kinds = Map.groupBy(done, (r) => bare(r.code));
const work = busy.filter(([at]) => at > down && at < (ready ?? Infinity)).reduce((a, [, d]) => a + d, 0);
console.log(`${new Set(done.map((r) => r.code)).size} different shaders, ${kinds.size} once their numbers are left out; the page itself was busy ${s(work)} s of it`);
if (process.env.KINDS) for (const [, rs] of [...kinds].sort((a, b) => b[1].length - a[1].length).slice(0, 40)) console.log(String(rs.length).padStart(4), String(new Set(rs.map((r) => r.code)).size).padStart(4), String(rs[0].kb).padStart(4), 'KB', [...new Set(rs.map((r) => r.name.replace(/^R renderPipeline_/, '').replace(/_\d+$/, '')))].slice(0, 4).join(' | ').slice(0, 150));
if (process.env.DUMP) (await import('node:fs')).writeFileSync(process.env.DUMP, JSON.stringify(done));
console.log('\n  asked   done   took    KB  program');
for (const r of done.sort((a, b) => (b.to - b.from) - (a.to - a.from)).slice(0, 20)) console.log(`${s(r.from)} ${s(r.to)} ${s(r.to - r.from)} ${String(r.kb).padStart(5)}  ${r.name}${r.held ? ' (held the page)' : ''}`);
console.log(`\n${Math.round((Date.now() - t0) / 1000)} s in all`);
await browser.close();
