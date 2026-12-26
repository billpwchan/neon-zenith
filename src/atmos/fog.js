// Analytic fog: exponential height haze plus the storm-cloud slab, both integrated along the view ray.
// The haze takes its colour from the city light below it; the slab glows from underneath and is moonlit on top.
import * as THREE from 'three/webgpu';
import { Fn, positionWorld, cameraPosition, vec3, vec4, float, exp, abs, max, min, select, mix, smoothstep, clamp, texture, fog, length } from 'three/tsl';
import { U, common, noiseTex } from '../core/shared.js';
import { lmUV } from '../city/lightmap.js';

export const FOG = {
  hazeA: common(0.0024),
  hazeB: common(1 / 210),
  cloudK: common(0.065),
  base: common(new THREE.Color(0.018, 0.016, 0.032)),
  glow: common(new THREE.Color(0.55, 0.32, 0.62)),
  // the city's light under the deck, taken from elsewhere: the first ride changes places inside the cloud (game/opening.js)
  lent: common(new THREE.Color(0, 0, 0)),
  lend: common(0),
};

// optical depth of the haze and of the cloud slab between the camera and a point
export const fogDepths = Fn(([P, C]) => {
  const d = P.sub(C);
  const dist = length(d).max(1e-3);
  const dy = d.y.div(dist);
  const k = FOG.hazeB.mul(dy).mul(dist);
  const shape = select(abs(k).greaterThan(1e-3), float(1).sub(exp(k.negate())).div(k), float(1).sub(k.mul(0.5)));
  const haze = FOG.hazeA.mul(exp(FOG.hazeB.negate().mul(C.y.max(-50)))).mul(dist).mul(shape);
  // path length inside [cloudBase, cloudTop]
  const lo = min(C.y, P.y), hi = max(C.y, P.y);
  const inside = min(hi, U.cloudTop).sub(max(lo, U.cloudBase)).max(0);
  const span = hi.sub(lo).max(1e-3);
  const path = select(span.greaterThan(0.05), inside.div(span).mul(dist), select(C.y.greaterThan(U.cloudBase).and(C.y.lessThan(U.cloudTop)), dist, float(0)));
  const cloud = path.mul(FOG.cloudK);
  return vec4(haze, cloud, dist, dy);
});

export const hazeColor = Fn(([P, lmFar]) => {
  const glowHere = texture(lmFar, lmUV(P.xz)).rgb;
  const h = smoothstep(U.cloudTop, float(0), P.y);
  const below = vec3(FOG.base).add(glowHere.mul(0.45).add(vec3(FOG.glow).mul(0.022)).mul(h.mul(0.8).add(0.2)));
  const above = vec3(0.03, 0.04, 0.07);
  return mix(above, below, smoothstep(U.cloudTop.add(120), U.cloudBase, cameraPosition.y.max(P.y)));
});

// 1 for a camera in the deck, 0 under and over it
export const inDeck = Fn(([y]) => smoothstep(U.cloudBase.sub(6), U.cloudBase.add(30), y).mul(smoothstep(U.cloudTop.add(5), U.cloudTop, y)));

// from within the deck and from over it, the colour of a ray is that of the cloud it meets first, not of what lies behind:
// taken at the far end, the lit streets would show through as if the storm were glass
const met = Fn(([P, C]) => {
  const d = P.sub(C), dist = length(d).max(1e-3);
  const reach = C.y.sub(U.cloudTop).max(0).div(d.y.negate().div(dist).max(0.02)).add(45);
  return mix(P, C.add(d.mul(reach.div(dist).min(1))), smoothstep(U.cloudBase.sub(10), U.cloudBase.add(25), C.y));
});

export const cloudColor = Fn(([far, lmFar]) => {
  const P = met(far, cameraPosition);
  const under = mix(texture(lmFar, lmUV(P.xz)).rgb, vec3(FOG.lent), FOG.lend).add(vec3(0.038, 0.034, 0.06));
  // from above: moonlit grey-violet, with the city's glow coming up through it
  const top = vec3(0.075, 0.074, 0.115).add(under.mul(0.22));
  const t = smoothstep(U.cloudBase, U.cloudTop.add(60), cameraPosition.y);
  const flash = vec3(0.6, 0.7, 1.0).mul(U.flash).mul(2.0);
  const wisp = texture(noiseTex, P.xz.add(P.y.mul(0.7)).div(190)).r.mul(0.7).add(0.65);
  return mix(under, top, t).mul(mix(float(1), wisp, inDeck(cameraPosition.y))).add(flash);
});

// what the deck puts before the sky for a camera inside it, along a direction: its colour and its share
export const cloudAhead = Fn(([d, lmFar]) => {
  const y = cameraPosition.y;
  const way = select(d.y.greaterThan(0), U.cloudTop.sub(y), y.sub(U.cloudBase)).max(0).div(abs(d.y).max(0.01));
  return vec4(cloudColor(cameraPosition.add(d.mul(400)), lmFar), float(1).sub(exp(way.mul(FOG.cloudK).negate())).mul(inDeck(y)));
});

// a light that is added to the picture has no fog colour to take on, it only gets weaker: the share that comes through
export const comesThrough = Fn(() => {
  const fd = fogDepths(positionWorld, cameraPosition);
  return exp(fd.x.add(fd.y).negate());
});

export function installFog(scene, lightmap) {
  const node = Fn(() => {
    const P = positionWorld;
    const fd = fogDepths(P, cameraPosition);
    const haze = fd.x, cloud = fd.y;
    const total = haze.add(cloud);
    const factor = float(1).sub(exp(total.negate()));
    const col = mix(hazeColor(P, lightmap.far), cloudColor(P, lightmap.far), cloud.div(total.max(1e-5)));
    return vec4(col, clamp(factor, 0, 1));
  })();
  scene.fogNode = fog(node.rgb, node.a);
  return node;
}
