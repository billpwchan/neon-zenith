// Optional static build. Take the browser modules and their licence from the pinned Git objects,
// never a working copy, npm install or CDN. The ordinary Vite build needs no SDK checkout.
import { execFileSync } from 'node:child_process';
import { build } from 'vite';

const sdk = process.argv[2];
if (!sdk) throw new Error('Usage: node scripts/phone.mjs path/to/controller-plus-sdk');
const revision = 'be420f1a948c7a68496d1b4beb4b4e3395829b78'; // v0.40.3
const git = (...args) => execFileSync('git', ['-C', sdk, ...args], { encoding: 'utf8' });
const files = git('ls-tree', '--name-only', revision, 'src/').split('\n').filter((f) => /^src\/[\w-]+\.mjs$/.test(f));
if (!files.includes('src/relay-host.mjs')) throw new Error('Missing Controller+ relay host');

await build({
  mode: 'phone',
  plugins: [{
    name: 'phone',
    generateBundle() {
      for (const f of [...files, 'LICENSE.md']) {
        this.emitFile({ type: 'asset', fileName: 'controller-plus/' + f, source: git('show', revision + ':' + f) });
      }
    },
  }],
});
