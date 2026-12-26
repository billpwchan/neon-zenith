// What is behind a bus's window. The glass is a flat pane in the model, so the ray through it goes on into a box the size of
// the deck: a ceiling with two strips of light, the wall and the dark windows across the aisle, a floor, and rows of seats
// with somebody in some of them. It is worked out from where the eye is, so it slides past as the bus does.
import { vec3, vec2, float, mix, step, abs, sign, smoothstep, sin, cos, fract, floor, min, max, dot, length, normalize, cameraPosition } from 'three/tsl';

const ROW = 0.86, BAY = 1.5; // metres from seat to seat, and from pillar to pillar
const LED = vec3(0.86, 0.95, 1.0);

// P: the point on the glass in the vehicle's own metres (forward is -Z). ipr: where the vehicle stands and its heading.
// box: half width, half length, and for each deck its floor and ceiling. Returns the light that comes out
export function cabin(P, ipr, seed, { half, end, decks }) {
  const cs = cos(ipr.w), sn = sin(ipr.w), c = cameraPosition.sub(ipr.xyz);
  const eye = vec3(c.x.mul(cs).sub(c.z.mul(sn)), c.y, c.x.mul(sn).add(c.z.mul(cs)));
  const raw = normalize(P.sub(eye)), d = sign(raw).mul(max(abs(raw), vec3(1e-4)));
  const up = decks.length > 1 ? step(decks[1][0], P.y) : float(0);
  const lo = decks.length > 1 ? mix(float(decks[0][0]), float(decks[1][0]), up) : float(decks[0][0]);
  const hi = decks.length > 1 ? mix(float(decks[0][1]), float(decks[1][1]), up) : float(decks[0][1]);
  const p = vec3(P.x.clamp(-half, half), P.y.clamp(lo, hi), P.z.clamp(-end, end));

  // the first wall of the box the ray comes to
  const tx = sign(d.x).mul(half).sub(p.x).div(d.x), ty = mix(lo, hi, step(0, d.y)).sub(p.y).div(d.y), tz = sign(d.z).mul(end).sub(p.z).div(d.z);
  const t = min(tx, min(ty, tz)), h = p.add(d.mul(t));
  const over = step(ty, min(tx, tz)).mul(step(0, d.y)), under = step(ty, min(tx, tz)).mul(step(d.y, 0)), across = step(tx, min(ty, tz));
  const strip = smoothstep(0.1, 0.05, abs(abs(h.x).sub(half * 0.48))).mul(smoothstep(0.47, 0.44, abs(fract(h.z.div(BAY)).sub(0.5))));
  const pane = smoothstep(0.62, 0.68, h.y.sub(lo)).mul(smoothstep(1.62, 1.56, h.y.sub(lo))).mul(smoothstep(0.47, 0.45, abs(fract(h.z.div(BAY)).sub(0.5))));
  let light = vec3(0.17, 0.17, 0.16);
  light = mix(light, mix(vec3(0.24, 0.235, 0.22), vec3(0.022, 0.026, 0.034), pane), across);
  light = mix(light, vec3(0.05, 0.052, 0.056), under);
  light = mix(light, mix(vec3(0.36, 0.37, 0.37), LED.mul(3.2), strip), over);

  // seats stand across the ray every ROW metres; the nearest one it meets hides the rest
  const first = floor(p.z.div(ROW)).add(step(0, d.z)), way = sign(d.z);
  for (let i = 4; i >= 0; i--) {
    const row = first.add(way.mul(i)), s = row.mul(ROW).sub(p.z).div(d.z), q = p.add(d.mul(s)), y = q.y.sub(lo), side = step(0, q.x);
    const there = step(0, s).mul(step(s, t)).mul(step(abs(q.z), end - 0.9));
    const x = abs(q.x).sub(half * 0.6); // the middle of the pair of seats on this side of the aisle
    const seat = smoothstep(half * 0.36, half * 0.34, abs(x)).mul(smoothstep(1.1, 1.06, y.add(x.mul(x).mul(1.4))));
    const who = fract(sin(dot(vec2(row.add(up.mul(37)), side.add(seed.mul(91))), vec2(12.9898, 78.233))).mul(43758.5453));
    const lean = who.sub(0.8).mul(half * 0.7), head = smoothstep(0.125, 0.105, length(vec2(x.sub(lean), y.sub(1.24).mul(0.82))));
    const body = smoothstep(0.24, 0.21, length(vec2(x.sub(lean), max(y.sub(0.92), 0))));
    const taken = step(0.62, who);
    const top = smoothstep(0.7, 1.4, y); // the light comes from above
    light = mix(light, mix(vec3(0.022, 0.05, 0.075), vec3(0.05, 0.11, 0.15), top), seat.mul(there));
    light = mix(light, mix(vec3(0.03, 0.028, 0.035), vec3(0.1, 0.085, 0.075), top).mul(fract(who.mul(7)).add(0.35)), max(head, body).mul(taken).mul(there));
  }
  // pillars between the panes, on the side windows only
  const pillar = smoothstep(0.468, 0.482, abs(fract(P.z.div(BAY)).sub(0.5))).mul(step(abs(P.z), end - 0.5));
  return light.mul(LED).mul(float(1).sub(pillar.mul(0.96)));
}
