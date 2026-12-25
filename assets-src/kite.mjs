// The car came as a million triangles, 7.4 MB of an opening that people leave after half a minute, all of them drawn in
// every frame. From the chase camera a pixel is about 6 mm of car. The body is one tenth of it and mirrors the street, so
// a normal that is a little off shows as a dent: it keeps its shape to a twentieth of a millimetre. The four levitators,
// the radiator and the bottles hold the rest and may move a millimetre and a half.
// The million: git show 89f130f:public/models/kite.glb
// usage: node assets-src/kite.mjs in.glb out.glb [mm for the body] [weight of its normals] [mm for the rest] [weight]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dequantize, weld, prune, reorder, quantize, getBounds } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { statSync } from 'node:fs';
const [src, out, ...how] = process.argv.slice(2);
const [bodyMm = 0.05, bodyTurn = 1, mm = 1.5, turn = 0.05] = how.map(Number);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(src);
await doc.transform(dequantize(), weld());
const { min, max } = getBounds(doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0]);
const metre = Math.max(...max.map((v, i) => v - min[i])) / 5; // the car is five metres long (LENGTH in src/vehicle/model.js)
let before = 0, after = 0, kept = 0;
for (const node of doc.getRoot().listNodes()) {
  const mesh = node.getMesh();
  if (!mesh || mesh.getExtras().done) continue;
  mesh.setExtras({ ...mesh.getExtras(), done: true });
  const m = node.getWorldMatrix(), scale = Math.cbrt(Math.abs(m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5])));
  const body = mesh.getName().startsWith('Cybercar'), [far, w] = body ? [bodyMm, bodyTurn] : [mm, turn];
  for (const p of mesh.listPrimitives()) {
    const index = p.getIndices(), pos = p.getAttribute('POSITION').getArray(), nor = p.getAttribute('NORMAL').getArray();
    const old = new Uint32Array(index.getArray());
    const [now] = MeshoptSimplifier.simplifyWithAttributes(old, new Float32Array(pos), 3, new Float32Array(nor), 3, [w, w, w], null, 0, (far / 1000) * metre / scale, ['ErrorAbsolute', 'Prune', 'Permissive']);
    before += old.length / 3; after += now.length / 3; if (body) kept += now.length / 3;
    index.setArray(now);
    if (!now.length) p.dispose();
  }
}
for (const mesh of doc.getRoot().listMeshes()) { const { done, ...rest } = mesh.getExtras(); mesh.setExtras(rest); }
await doc.transform(prune({ keepExtras: true }), reorder({ encoder: MeshoptEncoder }), quantize());
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(out, doc);
console.log(out.split('/').pop(), Math.round(before), '→', Math.round(after), 'triangles,', Math.round(kept), 'of them the body,', (statSync(out).size / 1e6).toFixed(2), 'MB');
