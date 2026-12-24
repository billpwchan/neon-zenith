// Lighter files for phones and slow lines, made while the site is built and never committed: the relief and roughness
// maps of the street and its props at half size. Colour maps stay whole, they are small already. A .ktx2 holds its own
// half-size version (its second mip level), so nothing is encoded again: the largest level is cut off the end of the
// file and the header says so.
import { readFileSync, readdirSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ZSTD = 2; // how the relief and roughness maps are packed; colour is ETC1S

export function slimKtx(b) {
  const w = b.readUInt32LE(20), h = b.readUInt32LE(24), levels = b.readUInt32LE(40);
  // BC formats only take a first level whose sides are multiples of four
  if (b.readUInt32LE(44) !== ZSTD || levels < 3 || w < 1024 || (w >> 1) % 4 || (h >> 1) % 4) return null;
  const at = Number(b.readBigUInt64LE(80)), size = Number(b.readBigUInt64LE(88));
  if (at + size !== b.length) return null; // the largest level is last in the file
  const out = Buffer.from(b.subarray(0, at));
  out.writeUInt32LE(w >> 1, 20);
  out.writeUInt32LE(h >> 1, 24);
  out.writeUInt32LE(levels - 1, 40);
  out.copyWithin(80, 80 + 24, 80 + 24 * levels); // the level index, less its first entry
  return out;
}

export function slimGlb(b) {
  const jsonLength = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + jsonLength)), bin = 20 + jsonLength + 8;
  const maps = new Set((json.images ?? []).filter((i) => i.mimeType === 'image/ktx2').map((i) => i.bufferView));
  // compressed geometry points into the file from an extension, everything else from the view itself
  const parts = json.bufferViews.map((v, i) => ({ to: v.extensions?.EXT_meshopt_compression ?? v, map: maps.has(i) }))
    .sort((x, y) => (x.to.byteOffset ?? 0) - (y.to.byteOffset ?? 0));
  const out = [];
  let length = 0;
  for (const { to, map } of parts) {
    let data = b.subarray(bin + (to.byteOffset ?? 0), bin + (to.byteOffset ?? 0) + to.byteLength);
    data = (map && slimKtx(data)) || data;
    to.byteOffset = length;
    to.byteLength = data.length;
    const pad = Buffer.alloc((4 - (data.length % 4)) % 4);
    out.push(data, pad);
    length += data.length + pad.length;
  }
  json.buffers[0].byteLength = length;
  let text = Buffer.from(JSON.stringify(json));
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, ' ')]);
  const chunk = (size, type) => { const h = Buffer.alloc(8); h.writeUInt32LE(size, 0); h.writeUInt32LE(type, 4); return h; };
  const head = Buffer.from(b.subarray(0, 12));
  head.writeUInt32LE(12 + 8 + text.length + 8 + length, 8);
  return Buffer.concat([head, chunk(text.length, 0x4e4f534a), text, chunk(length, 0x004e4942), ...out]);
}

export function slim() {
  let dist;
  return {
    name: 'slim',
    config: (_, { command }) => ({ define: { __SLIM__: JSON.stringify(command === 'build') } }),
    configResolved(c) { dist = c.build.outDir; },
    closeBundle() {
      const put = (path, make) => {
        const from = join('public', path), to = join(dist, path.replace(/\.(\w+)$/, '.s.$1')), { atime, mtime } = statSync(from);
        const data = make(readFileSync(from));
        if (!data) throw new Error(`${path} has no lighter copy`);
        writeFileSync(to, data);
        utimesSync(to, atime, mtime); // an unchanged file stays unchanged from one release to the next
      };
      put('district/props.glb', slimGlb);
      for (const f of readdirSync('public/district/ph')) if (/^[^.].*_arm\.ktx2$/.test(f)) put(`district/ph/${f}`, slimKtx);
    },
  };
}
