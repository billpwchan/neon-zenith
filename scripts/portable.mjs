// The city as one zip that runs from any folder, for sites that host a game's files themselves (itch.io and the like):
//   node scripts/portable.mjs   →  .cache/portable/neon-zenith.zip
// The live build asks for its files from the root of the address; here every one of those is made relative.
import { build } from 'vite';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync, unlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';

const OUT = resolve('.cache/portable/neon-zenith'), ZIP = `${OUT}.zip`;
await build({ base: './', logLevel: 'warn', build: { outDir: OUT, emptyOutDir: true } });
const files = (d) => readdirSync(d).flatMap((f) => (f.startsWith('._') ? [] : statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)]));
const ROOTS = readdirSync(OUT).filter((f) => !f.startsWith('._') && f !== 'index.html');
const at = new RegExp(`(["'\`(,]\\s*)/(?=(?:${ROOTS.map((r) => r.replace(/\./g, '\\.')).join('|')})(?:[/"'\`)?]|$)|flight-)`, 'g');
let n = 0;
for (const f of files(OUT).filter((p) => /\.(js|css|html)$/.test(p))) {
  const up = /\.css$/.test(f) ? '../' : './'; // a stylesheet counts from its own folder, a script from the page
  writeFileSync(f, readFileSync(f, 'utf8').replace(at, (_, before) => (n++, before + up)));
}
if (existsSync(ZIP)) unlinkSync(ZIP);
execFileSync('zip', ['-q', '-r', '-X', ZIP, '.', '-x', '*/._*', '._*', '.DS_Store'], { cwd: OUT });
const all = files(OUT);
console.log(`${ZIP}: ${all.length} files, ${(all.reduce((a, f) => a + statSync(f).size, 0) / 1e6).toFixed(0)} MB, zipped ${(statSync(ZIP).size / 1e6).toFixed(0)} MB, ${n} paths made relative`);
