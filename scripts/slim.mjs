// Lighter files for phones and slow lines, made while the site is built and never committed: the relief and roughness
// maps of the street and its props at half size. Colour maps stay whole, they are small already. A .ktx2 holds its own
// half-size version (its second mip level), so nothing is encoded again: the largest level is cut off the end of the
// file and the header says so. The .webp pictures go to the graphics card unpacked, 90 MB for the signs alone, and a phone
// ends a page that asks for too much: there is a half-size copy of each. Not of the masks: they number the windows, and the
// mean of two numbers is a third window.
import { readFileSync, readdirSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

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

// four pixels into one. Colour is averaged as light, or thin neon on a dark wall would come out dim
const LIGHT = Float64Array.from({ length: 256 }, (_, v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
const code = (l) => 255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055);
export async function halve(file, colour) {
  const { data, info: { width: w, height: h, channels: n } } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
  const W = w >> 1, H = h >> 1, out = Buffer.alloc(W * H * n);
  for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < n; c++, o++) {
    const i = (y * 2 * w + x * 2) * n + c, a = data[i], b = data[i + n], d = data[i + w * n], e = data[i + w * n + n];
    out[o] = colour && c < 3 ? Math.round(code((LIGHT[a] + LIGHT[b] + LIGHT[d] + LIGHT[e]) / 4)) : (a + b + d + e + 2) >> 2;
  }
  return sharp(out, { raw: { width: W, height: H, channels: n } }).webp({ quality: 90, effort: 5, smartSubsample: true, exact: true }).toBuffer();
}

export function slim() {
  let dist;
  return {
    name: 'slim',
    config: (_, { command }) => ({ define: { __SLIM__: JSON.stringify(command === 'build') } }),
    configResolved(c) { dist = c.build.outDir; },
    async closeBundle() {
      const put = async (path, make) => {
        const from = join('public', path), to = join(dist, path.replace(/\.(\w+)$/, '.s.$1')), { atime, mtime } = statSync(from);
        const data = await make(readFileSync(from));
        if (!data) throw new Error(`${path} has no lighter copy`);
        writeFileSync(to, data);
        utimesSync(to, atime, mtime); // an unchanged file stays unchanged from one release to the next
      };
      await put('district/props.glb', slimGlb);
      for (const f of readdirSync('public/district/ph')) if (/^[^.].*_(arm|nor_1k)\.ktx2$/.test(f)) await put(`district/ph/${f}`, slimKtx);
      await Promise.all(readdirSync('public/tex').filter((f) => /^[^.].*\.webp$/.test(f) && !f.includes('_mask')).map((f) => put(`tex/${f}`, (b) => halve(b, /albedo|signs/.test(f)))));
    },
  };
}
