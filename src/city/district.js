// Temple Street, composed and lit in Blender (assets-src/district): tenements, signs, cables and the market gate as
// static meshes over an atlas of Cycles' diffuse light; air-conditioners and street clutter as instances carrying
// the light measured where each stands; and the light at street level as a top-down map that the ground, the
// shopfronts and anything moving through the street read in place of the city-wide glow (lightmap.js).
// Baked surfaces take no diffuse from the scene's lights (their light is all in the bake) and keep their specular.
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import {
  texture, uv, vec2, vec3, float, positionWorld, normalWorld, normalMap, attribute, mix, smoothstep, step, fract, select, cross,
  normalize, cameraPosition, min, Fn, lights, normalView, positionViewDirection, positionView, normalGeometry,
  transformNormalToView, negateOnBackSide,
} from 'three/tsl';
import { noiseTex, handOver } from '../core/shared.js';
import { quickLine, PHONE } from '../core/line.js';
import { own, ownMap } from '../core/look.js';
import { iPR, instancePosition, rotY } from './instancing.js';
import { hash12 } from '../tsl/util.js';
import { toFloatGeometry } from '../vehicle/model.js';
import { still, stir, wake } from '../core/still.js';
import D from './district.json';

export const DISTRICT = D;
// the exposure the district was lit for in Blender, so baked light and emitters land as they rendered there
export const EXPO = 2 ** -0.8;

let ktx2 = null;
const CUT = __SLIM__ ? '.s' : ''; // the lighter copies (scripts/slim.mjs) only exist in a build
// The two light maps are HDR and reach the GPU as BC6H, which desktops have and most phones do not. There the loader
// unpacks them to half floats but still hands them over as compressed textures, and the upload fails: they become
// ordinary textures here
function unpacked(t) {
  if (t.format !== THREE.RGBAFormat) return t;
  const mips = t.mipmaps.map(({ data, width, height }) => ({ data: new Uint16Array(data.buffer, data.byteOffset, data.byteLength / 2), width, height }));
  const plain = new THREE.DataTexture(mips[0].data, mips[0].width, mips[0].height, t.format, t.type);
  plain.mipmaps = mips;
  plain.needsUpdate = true;
  return plain;
}
const lightMap = (t) => { handOver(t); t.colorSpace = THREE.LinearSRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; return t; };
const tiled = (t, k) => { handOver(t); if (k !== 'diff') t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };

// The larger surfaces, one at a time behind the running city (`best`: the 4K ones, for a fast line and a good card): each takes the lighter map's place wherever that
// is read. Same format, so no shader is built again. The 4K light map only where the chip takes it compressed (unpacked it
// would fill 170 MB).
let lmNode = null; // what samples the light map
export async function sharpen({ lm, ph }, best) {
  const jobs = [];
  if (best && ktx2.workerConfig.bptcSupported) jobs.push([lm, '/district/lightmap.ktx2', lightMap, (t) => { lmNode.value = t; }]);
  for (const [id, set] of Object.entries(ph)) for (const k of best ? ['nor', 'diff', 'arm'] : ['nor']) if (best || !(set[k].mipmaps[0]?.width >= 1024)) jobs.push([set[k], `/district/ph/${id}_${k}${best ? '' : '_1k'}.ktx2`, (t) => tiled(t, k), (t) => { set[k] = t; }]);
  for (const [old, url, dress, put] of jobs) {
    const t = dress(await ktx2.loadAsync(url));
    if (t.format !== old.format) { t.dispose(); continue; }
    put(t);
    wake();
    await new Promise((r) => setTimeout(r, 250));
    old.dispose();
  }
  performance.mark('sharp');
}
export async function loadDistrict(renderer) {
  // each of the loader's workers grows to 70 MB and keeps it: a phone gets two in place of four, and none once all is here
  ktx2 ??= new KTX2Loader().setWorkerLimit(PHONE ? 2 : 4).detectSupport(renderer);
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktx2);
  const [scene, props, lm, ground] = await Promise.all([
    gltf.loadAsync('/district/district.glb'),
    gltf.loadAsync(`/district/props${CUT}.glb`),
    ktx2.loadAsync('/district/lightmap_2k.ktx2').then(unpacked),
    ktx2.loadAsync('/district/ground.ktx2').then(unpacked),
  ]);
  for (const t of [lm, ground]) lightMap(t);
  const ids = new Set();
  scene.scene.traverse((o) => { if (o.isMesh && o.material.userData.nz_tex) ids.add(o.material.userData.nz_tex); });
  const ph = {}, relief = (await quickLine) ? '' : CUT;
  await Promise.all([...ids].map(async (id) => {
    const [diff, nor, arm] = await Promise.all(['diff', 'nor', 'arm'].map((k) => ktx2.loadAsync(`/district/ph/${id}_${k}${k === 'arm' ? CUT : k === 'nor' ? '_1k' + relief : '_1k'}.ktx2`).then((t) => tiled(t, k))));
    ph[id] = { diff, nor, arm };
  }));
  props.scene.traverse((o) => { for (const t of Object.values(o.material ?? {})) if (t?.isCompressedTexture) handOver(t); });
  if (PHONE) ktx2.dispose();
  return { scene: scene.scene, props: props.scene, lm, ground, ph };
}

// the street-level map: game (x, z) → texel; rows run from z1 down (the EXR's top row is the plane's far edge)
const R = D.region;
export const groundUV = (xz) => vec2(xz.x.sub(R.x0).div(R.x1 - R.x0), float(R.z1).sub(xz.y).div(R.z1 - R.z0));
// metres inside the region's edge, for fading between the baked map and the city's own
export const insideRegion = (xz) => xz.x.sub(R.x0).min(float(R.x1).sub(xz.x)).min(xz.y.sub(R.z0)).min(float(R.z1).sub(xz.y));

// rain streaks down every wall, as compose.py's grime() darkens the base colour in Blender
const grime = (clean) => {
  const n = texture(noiseTex, vec2(positionWorld.x.add(positionWorld.z).mul(0.35), positionWorld.y.mul(0.35))).a;
  return mix(float(1), clean, smoothstep(0.42, 0.78, n));
};

// A room behind every lit pane (interior mapping). export.py gives each pane its own frame: metres across and up
// from its lower left corner (uv2) and its size (uv3). The view ray, in that frame, runs to the first of the side
// walls, floor, ceiling or back wall of a room a little wider and taller than the window: a fluorescent tube on
// the ceiling, cabinets and counters against the back wall, and on some panes a curtain or blinds part drawn.
// Returns how bright the pane is against its flat emission.
const room = Fn(() => {
  // glTF stores every UV set as 1 - v, these two included
  const p = vec2(uv(2).x, float(1).sub(uv(2).y)), size = vec2(uv(3).x, float(1).sub(uv(3).y));
  const n = normalWorld, t = normalize(cross(vec3(0, 1, 0), n));
  const V = normalize(positionWorld.sub(cameraPosition));
  const d = vec3(V.dot(t), V.y, V.dot(n).min(-0.03));
  const w = size.x, h = size.y;
  const x0 = float(-0.5), x1 = w.add(0.5), y0 = float(-0.95), y1 = h.add(0.45), depth = float(3.2);
  const tx = select(d.x.greaterThan(0), x1.sub(p.x), p.x.sub(x0)).div(d.x.abs().max(1e-4));
  const ty = select(d.y.greaterThan(0), y1.sub(p.y), p.y.sub(y0)).div(d.y.abs().max(1e-4));
  const tz = depth.div(d.z.negate());
  const tm = min(tx, min(ty, tz));
  const H = vec3(p.x.add(d.x.mul(tm)), p.y.add(d.y.mul(tm)), d.z.mul(tm));
  // one id per window: the world position of its lower left corner, snapped to half metres first (the hash
  // turns the last bits of float jitter across the pane into speckle)
  const o = positionWorld.sub(t.mul(p.x)).sub(vec3(0, p.y, 0)).mul(2).add(0.37).floor();
  const seed = hash12(vec2(o.x.add(o.z.mul(17.0)), o.y));
  const back = step(tz, tx).mul(step(tz, ty));
  const flat = step(ty, tx).mul(step(ty, tz)).mul(back.oneMinus());
  const side = back.oneMinus().mul(flat.oneMinus());
  const ceiling = flat.mul(step(0, d.y)), floorHit = flat.mul(step(d.y, 0));
  const up = H.y.sub(y0); // height above the room's floor
  // cabinets and counters along the back wall, one per 0.9 m cell, or a gap
  const cell = hash12(vec2(H.x.div(0.9).floor(), seed.mul(57)));
  const top = select(cell.lessThan(0.3), float(0), select(cell.lessThan(0.65), float(0.85), float(1.85)));
  const furn = back.mul(step(up, top));
  const lip = furn.mul(smoothstep(top.sub(0.05), top.sub(0.01), up));
  // walls, floor, ceiling and furniture; the room is tinted by the pane's own colour (the caller multiplies)
  const base = float(0.7).sub(side.mul(0.16)).sub(floorHit.mul(0.42)).add(ceiling.mul(0.08));
  const surf = mix(base, float(0.2), furn).add(lip.mul(0.5));
  // lit from the tube: falls off with distance from it
  const L = vec3(w.mul(0.5), y1.sub(0.08), depth.mul(-0.5));
  const r2 = H.sub(L).dot(H.sub(L));
  const lamp = float(1.5).div(r2.mul(0.4).add(1)).add(0.22);
  const tube = ceiling.mul(smoothstep(0.07, 0.03, H.z.sub(L.z).abs())).mul(smoothstep(w.mul(0.32), w.mul(0.28), H.x.sub(L.x).abs()));
  let shade = surf.mul(lamp).add(tube.mul(5));
  // a curtain pulled across part of some panes, lit through from behind; blinds half down on others
  const k = fract(seed.mul(13.1));
  const curtain = step(0.3, seed).mul(step(seed, 0.55)).mul(step(p.x, w.mul(k.mul(0.5).add(0.25))));
  const folds = p.x.mul(26).sin().mul(0.18).add(0.72);
  const blind = step(seed, 0.3).mul(step(h.mul(k.mul(0.5).add(0.3)), p.y));
  const slats = smoothstep(0.35, 0.5, fract(p.y.mul(12))).mul(smoothstep(0.95, 0.8, fract(p.y.mul(12)))).mul(0.45).add(0.4);
  shade = mix(mix(shade, folds, curtain), slats, blind);
  return shade.mul(fract(seed.mul(7.31)).mul(0.6).add(0.7));
});

// What sets a surface apart from the others of its kind: as glTF describes it, or the Poly Haven set its extras name
function lookOf(src, ph) {
  const ex = src.userData, set = ex.nz_tex && ph[ex.nz_tex];
  // Blender's tubes run to strength 45, which AgX takes in its stride; under ACES and the game's bloom that much
  // turns every board into a haze, so strong emitters are rolled off (windows at 1-3 barely move)
  const I = src.emissiveIntensity * EXPO;
  return {
    tint: set ? new THREE.Color(...ex.nz_tint) : src.color,
    clean: 1 - (ex.nz_grime || 0),
    rough: set ? 1 : src.roughness,
    metal: set ? 1 : src.metalness,
    // glTF UVs run down the image; derivative tangents then need the y flip GLTFLoader also applies
    bump: set ? new THREE.Vector2(1, -1) : src.normalScale,
    emit: src.emissive.clone().multiplyScalar(I / (1 + I / 8)),
    opacity: src.opacity,
    maps: set || { diff: src.map, arm: src.roughnessMap, nor: src.normalMap },
  };
}

// The normal of an instance, turned with it. three takes the frame of a normal map from the mesh's own normal, which
// knows nothing of the instance, so it is worked out here the way three does (thetenthplanet.de/archives/1180)
function turnedNormal(map, bump) {
  const n = transformNormalToView(rotY(normalGeometry, iPR.w)).toVarying().normalize().toVar();
  const facing = negateOnBackSide(n);
  if (!map) return facing;
  const q0 = positionView.dFdx(), q1 = positionView.dFdy(), a = uv().dFdx(), b = uv().dFdy();
  const p1 = q1.cross(n), p0 = n.cross(q0);
  const T = p1.mul(a.x).add(p0.mul(b.x)).toVar(), B = p1.mul(a.y).add(p0.mul(b.y)).toVar();
  const det = T.dot(T).max(B.dot(B)), k = det.equal(0).select(0, det.inverseSqrt());
  const t = map.rgb.mul(2).sub(1).toVar();
  return T.mul(t.x.mul(bump.x).mul(k)).add(B.mul(t.y.mul(bump.y).mul(k))).add(facing.mul(t.z)).normalize();
}

// One material for each kind of surface (core/look.js), dressed on `mesh` with the look of `src`
function dresser(ph) {
  const kinds = new Map();
  const dress = (mesh, src, { light, from, panes = false, turned = false }) => {
    const look = lookOf(src, ph), { maps } = look, grimy = !!src.userData.nz_grime, set = !!src.userData.nz_tex;
    const glows = !!src.emissive.getHex(), glass = src.name.startsWith('glass_'), cut = src.alphaTest > 0 || src.transparent;
    const kind = [from, set, !!maps.diff, !!maps.arm, !!maps.nor, grimy, glows, glass, panes, cut, src.side].join();
    if (!kinds.has(kind)) {
      const m = new THREE.MeshStandardNodeMaterial({ name: src.name, side: src.side });
      const diff = maps.diff && ownMap('diff', look), arm = maps.arm && ownMap('arm', look), nor = maps.nor && ownMap('nor', look);
      let alb = own('tint', look), rough = own('rough', look), metal = own('metal', look);
      if (diff) alb = diff.rgb.mul(alb);
      if (grimy) alb = alb.mul(grime(own('clean', look)));
      if (arm) { rough = arm.g.mul(rough); metal = arm.b.mul(metal); }
      // a metal's colour is its specular; everything else gets its diffuse from the bake alone
      m.colorNode = alb.mul(metal);
      m.roughnessNode = rough;
      m.metalnessNode = metal;
      // glass reflects the environment alone: the moon, a point light, would be a sub-pixel spike on a near-mirror pane
      if (glass) m.lightsNode = lights([]);
      if (turned) { m.positionNode = instancePosition(); m.normalNode = turnedNormal(nor, own('bump', look)); }
      else if (nor) m.normalNode = normalMap(nor, own('bump', look));
      let e = (set ? alb.mul(arm.r) : alb).mul(light);
      if (glows) e = e.add(glass && panes ? own('emit', look).mul(room()) : own('emit', look));
      if (turned) {
        // the bake holds no specular, but in light from all round a dielectric still reflects a Fresnel share of
        // it: that sheen is what shows a glossy black bin bag under the neon instead of a hole
        const f = float(1).sub(normalView.dot(positionViewDirection).abs()).pow(5).mul(0.96).add(0.04);
        e = e.add(light.mul(f).mul(float(1).sub(rough).pow(2)).mul(float(1).sub(metal)));
      }
      m.emissiveNode = e;
      if (cut) {
        m.opacityNode = diff ? diff.a.mul(own('opacity', look)) : own('opacity', look);
        m.alphaTest = src.alphaTest || 0.5;
      }
      kinds.set(kind, m);
    }
    mesh.material = kinds.get(kind);
    mesh.userData.look = look;
  };
  return { dress, kinds };
}

export function createDistrict(data) {
  const group = new THREE.Group();
  group.name = 'district';
  const root = data.scene;
  // compose.py built the street around the origin; glTF's y-up export keeps x and turns Blender's -y into z
  root.position.set(D.origin[0], 0, D.origin[1]);
  group.add(root);

  lmNode = texture(data.lm, uv(1));
  const lmLight = lmNode.rgb.mul(EXPO);
  // signs and cables have no bake of their own: the street's light reaches them from below
  const spill = texture(data.ground, groundUV(positionWorld.xz)).rgb.mul(EXPO * 0.6)
    .mul(smoothstep(-0.6, 0.4, normalWorld.y.negate()).mul(0.6).add(0.4));
  const { dress, kinds } = dresser(data.ph);
  root.traverse((o) => {
    if (!o.isMesh) return;
    const baked = !!o.geometry.attributes.uv1;
    dress(o, o.material, { light: baked ? lmLight : spill, from: baked ? 'bake' : 'street', panes: !!o.geometry.attributes.uv3 });
    o.frustumCulled = true;
    still(o);
  });

  const props = createProps(data, dress);
  group.add(props.group);
  return { group, update: props.update, warm: props.warm, materials: kinds.size };
}

// ---------------------------------------------------------------- instanced props, one list per level of detail
function createProps(data, dress) {
  const group = new THREE.Group();
  group.name = 'district-props';
  const nodes = new Map();
  data.props.updateMatrixWorld(true);
  data.props.traverse((o) => {
    if (!o.isMesh) return;
    // a multi-material node comes in as a group of meshes
    const name = (o.parent && o.parent !== data.props && !o.parent.isScene ? o.parent : o).name;
    if (!nodes.has(name)) nodes.set(name, []);
    const g = toFloatGeometry(o.geometry);
    g.applyMatrix4(o.matrixWorld);
    nodes.get(name).push({ geometry: g, src: o.material });
  });
  const irr = attribute('aIrr', 'vec3');
  // the light they were measured in, a little stronger on what faces up
  const light = irr.mul(EXPO).mul(normalWorld.y.mul(0.15).add(0.9));
  const sets = [];
  for (const [kind, items] of Object.entries(D.props)) {
    const lods = [0, 1, 2].map((i) => nodes.get(`${kind}_lod${i}`)).filter(Boolean);
    if (!lods.length) continue;
    const n = items.length;
    lods[0][0].geometry.computeBoundingSphere();
    const r = lods[0][0].geometry.boundingSphere.radius;
    const levels = lods.map((parts) => {
      const pr = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
      const aIrr = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
      const size = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
      // plain meshes over instanced attributes, as in instancing.js
      const meshes = [];
      const geos = parts.map(({ geometry, src }) => {
        const geo = new THREE.InstancedBufferGeometry();
        geo.index = geometry.index;
        for (const [k, a] of Object.entries(geometry.attributes)) geo.setAttribute(k, a);
        geo.setAttribute('iPR', pr);
        geo.setAttribute('iS', size);
        geo.setAttribute('aIrr', aIrr);
        geo.instanceCount = 0;
        geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
        const mesh = new THREE.Mesh(geo);
        dress(mesh, src, { light, from: 'prop', turned: true });
        mesh.frustumCulled = false;
        mesh.name = `${kind}`;
        meshes.push(still(mesh));
        group.add(mesh);
        return geo;
      });
      return { pr, aIrr, geos, meshes };
    });
    // full detail within a few dozen metres of the camera, whatever their size
    const d0 = Math.max(14, r * 26), d1 = Math.max(60, r * 110);
    sets.push({ items, levels, d0, d1 });
  }

  let last = new THREE.Vector3(1e9, 0, 0), frame = 0;
  // the boot warm-up draws one of every level, so no level's buffers or pipeline wait for its first close pass
  const warm = () => {
    for (const s of sets) for (const L of s.levels) {
      const it = s.items[0];
      L.pr.array.set(it.slice(0, 4), 0);
      L.aIrr.array.set(it.slice(4, 7), 0);
      for (const g of L.geos) g.instanceCount = 1;
      L.pr.needsUpdate = L.aIrr.needsUpdate = true;
      L.meshes.forEach(stir);
    }
    last.set(1e9, 0, 0);
  };
  const update = (camera) => {
    frame++;
    if (camera.position.distanceToSquared(last) < 0.25 && frame % 30) return;
    last.copy(camera.position);
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    for (const s of sets) {
      const counts = s.levels.map(() => 0);
      for (const it of s.items) {
        const dx = it[0] - cx, dy = it[1] - cy, dz = it[2] - cz;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d > 900) continue;
        const li = Math.min(s.levels.length - 1, d < s.d0 ? 0 : d < s.d1 ? 1 : 2);
        const L = s.levels[li], k = counts[li]++;
        for (let i = 0; i < 4; i++) L.pr.array[k * 4 + i] = it[i];
        L.aIrr.array[k * 3] = it[4]; L.aIrr.array[k * 3 + 1] = it[5]; L.aIrr.array[k * 3 + 2] = it[6];
      }
      s.levels.forEach((L, i) => {
        const c = counts[i];
        for (const g of L.geos) g.instanceCount = c;
        L.meshes.forEach(stir);
        for (const a of [L.pr, L.aIrr]) {
          a.clearUpdateRanges();
          a.addUpdateRange(0, Math.max(1, c) * a.itemSize);
          a.needsUpdate = true;
        }
      });
    }
  };
  return { group, update, warm };
}
