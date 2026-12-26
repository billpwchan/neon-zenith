// A Hong Kong double-decker's outside: the company's colour on the panels, a dot-matrix blind over the windscreen and a
// number at the back, lamps at the corners, a rear window. The model comes with bare tan panels and none of these
import * as THREE from 'three/webgpu';
import { texture, vec2, vec3, float, mix, step, abs, smoothstep, fract, floor, max, fwidth } from 'three/tsl';

const ROUTES = [['1A', '天星碼頭'], ['6', '油麻地'], ['104', '天頂大廈'], ['N21', '機場']];
const W = 128, H = 22; // the matrix, in lamps

let blinds = null;
function blindTexture() {
  if (blinds) return blinds;
  const c = document.createElement('canvas');
  c.width = W; c.height = H * ROUTES.length;
  const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#fff'; x.textBaseline = 'middle';
  ROUTES.forEach(([no, zh], i) => {
    const y = i * H + H / 2 + 1;
    x.textAlign = 'left'; x.font = 'bold 21px "Arial Narrow", Arial, sans-serif'; x.fillText(no, 2, y, 36);
    x.textAlign = 'center'; x.font = 'bold 18px "PingFang HK", "Microsoft JhengHei", "Noto Sans TC", sans-serif'; x.fillText(zh, 84, y, 84);
  });
  blinds = new THREE.CanvasTexture(c);
  blinds.flipY = false; blinds.minFilter = THREE.LinearMipmapLinearFilter; blinds.anisotropy = 8; blinds.magFilter = THREE.NearestFilter;
  return blinds;
}

const inside = (v, lo, hi, soft = 0.012) => smoothstep(lo - soft, lo + soft, v).mul(smoothstep(hi + soft, hi - soft, v));

// alb: the model's own colour. variant, seed: this bus. Returns its colour, where it is glass, and the light of its lamps
export function livery(alb, P, N, variant, seed, brake, headlights) {
  const tan = smoothstep(0.24, 0.36, alb.r.sub(alb.b).div(max(alb.r, 1e-3))).mul(step(0.1, alb.r)).mul(step(alb.g, alb.r.mul(0.86)));
  let paint = mix(vec3(0.4, 0.012, 0.014), vec3(0.72, 0.42, 0.015), step(0.55, variant));
  paint = mix(paint, vec3(0.62, 0.6, 0.54), step(0.85, variant));
  // a pale skirt sweeping up towards the tail
  const sweep = smoothstep(0.03, 0, P.y.sub(float(0.95).add(smoothstep(0.5, 5.8, P.z).mul(1.1))));
  paint = mix(paint, mix(vec3(0.6, 0.58, 0.52), vec3(0.3, 0.01, 0.012), step(0.85, variant)), sweep);
  let col = mix(alb.rgb, paint.mul(alb.r.div(0.305).clamp(0.4, 1.25)), tan);

  const front = step(N.z, -0.6).mul(step(P.z, -5.2)), back = step(0.6, N.z).mul(step(5.4, P.z)), ax = abs(P.x);
  const pane = inside(ax, -1, 0.98).mul(inside(P.y, 3.25, 4.2)).mul(back);
  const grille = inside(ax, -1, 0.82).mul(inside(P.y, 0.95, 1.75)).mul(back);
  col = mix(col, vec3(0.012).add(step(0.5, fract(P.y.mul(14))).mul(0.02)), grille);

  // the blind: lamps on a grid, amber, each a round dot until they are too small to tell apart
  const show = (u, v) => {
    const cell = vec2(u.mul(W), v.mul(H)), dot = smoothstep(0.55, 0.3, fract(cell).sub(0.5).length()), fine = smoothstep(0.25, 0.6, max(fwidth(cell.x), fwidth(cell.y)));
    const row = floor(seed.mul(ROUTES.length));
    return texture(blindTexture(), vec2(u, v.clamp(0.02, 0.98).add(row).div(ROUTES.length))).r.mul(mix(dot, float(0.62), fine));
  };
  const fu = P.x.negate().add(0.93).div(1.86), fv = float(3.27).sub(P.y).div(0.32);
  const bu = P.x.add(0.3).div(0.6).mul(0.3), bv = float(2.88).sub(P.y).div(0.34);
  const fb = inside(ax, -1, 0.93).mul(inside(P.y, 2.95, 3.27)).mul(front), bb = inside(ax, -1, 0.31).mul(inside(P.y, 2.54, 2.88)).mul(back);
  // the model's own display says DEMO
  const panel = inside(ax, -1, 1).mul(inside(P.y, 2.75, 3.42)).mul(front);
  col = mix(col, vec3(0.006), max(panel, bb));
  let light = vec3(1.0, 0.5, 0.07).mul(3.4).mul(show(fu, fv).mul(fb).add(show(bu, bv).mul(bb)));

  const head = smoothstep(0.13, 0.08, vec2(ax.sub(0.95), P.y.sub(0.92)).length()).mul(front);
  const tail = inside(ax, 1.02, 1.17).mul(inside(P.y, 0.95, 1.4)).mul(back), high = inside(ax, 1.05, 1.17).mul(inside(P.y, 4.3, 4.42)).mul(back);
  light = light.add(vec3(1.0, 0.93, 0.82).mul(head).mul(float(2.5).add(headlights.mul(5))));
  light = light.add(vec3(1.0, 0.03, 0.03).mul(max(tail, high)).mul(mix(float(2.4), float(8), brake)));
  return { col, pane, light };
}
