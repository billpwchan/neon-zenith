// The way out from under a sign. Kowloon hangs things over its streets, and one key held down has to lead somewhere: a car
// that climbs into the underside of a lamp's arm slides out from beneath it and goes on up, one that runs into the end of a
// sign goes round it, one that faces a wall turns to where the street is open, and one behind a queue of cars lifts over
// it. Where to is looked for on a grid laid round the car, over the same boxes it collides with; kite.js carries it there.
import { queryBoxes } from '../city/layout.js';

const GAP = 0.1; // clearance kept from everything on the way
const _b = [];

// The cells round the car at height y: whether the body fits there (1: no, 2: hardly), and whether anything hangs over (dir 1)
// or stretches beneath it (dir -1) in the whole column. A body standing askew is taken for the box round it, so it may
// seem to be inside what it only stands beside: that much it may be again on its way
function lay(boxes, kite, y, step, n, dir) {
  const fx = Math.abs(Math.sin(kite.yaw)), fz = Math.abs(Math.cos(kite.yaw));
  const hx = kite.hl * fx + kite.hw * fz + GAP, hz = kite.hl * fz + kite.hw * fx + GAP;
  const w = 2 * n + 1, shut = new Uint8Array(w * w), lid = new Float32Array(w * w).fill(Infinity);
  const { x, z } = kite.pos;
  for (const b of boxes) {
    const at = y - kite.yLo < b.y1 && y + kite.yHi > b.y0;
    const over = dir > 0 ? b.y0 >= y + kite.yHi : !b.solid && b.y1 <= y - kite.yLo;
    if (!at && !over) continue;
    const i0 = Math.max(0, Math.ceil((b.x0 - hx - x) / step) + n), i1 = Math.min(w - 1, Math.floor((b.x1 + hx - x) / step) + n);
    const j0 = Math.max(0, Math.ceil((b.z0 - hz - z) / step) + n), j1 = Math.min(w - 1, Math.floor((b.z1 + hz - z) / step) + n);
    const far = dir > 0 ? b.y0 - y : y - b.y1, no = i0 <= n && i1 >= n && j0 <= n && j1 >= n ? 2 : 1;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const c = j * w + i;
      if (at) { if (shut[c] !== 1) shut[c] = no; } else if (far < lid[c]) lid[c] = far;
    }
  }
  return { shut, lid, w };
}

const WAYS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];

// the cheapest cell that `good` takes, walking only over cells the body fits in; a wall between two of them is never cut across
function walk({ shut, w }, n, reach, good) {
  const cost = new Float32Array(w * w).fill(Infinity), from = new Int32Array(w * w).fill(-1), start = n * w + n;
  const rings = [[start]];
  cost[start] = 0;
  for (let r = 0; r < rings.length; r++) for (const c of rings[r] ?? []) {
    if (Math.floor(cost[c]) !== r) continue;
    if (good(c, cost[c])) {
      const path = [];
      for (let k = c; k !== start; k = from[k]) path.unshift(k);
      return path;
    }
    const i = c % w, j = (c - i) / w;
    for (const [di, dj, d] of WAYS) {
      const a = i + di, b = j + dj, k = b * w + a, to = cost[c] + d * (shut[k] === 2 ? 4 : 1);
      if (a < 0 || b < 0 || a >= w || b >= w || shut[k] === 1 || to > reach || to >= cost[k] - 1e-4) continue;
      if (di && dj && (shut[j * w + a] === 1 || shut[b * w + i] === 1)) continue;
      cost[k] = to; from[k] = c;
      (rings[Math.floor(to)] ??= []).push(k);
    }
  }
  return null;
}

// corners only: a straight run of cells is one leg
function legs(path, kite, step, n, w) {
  const out = [];
  path.forEach((c, k) => {
    const next = path[k + 1], before = k ? path[k - 1] : n * w + n;
    if (next === undefined || next - c !== c - before) out.push({ x: kite.pos.x + (c % w - n) * step, z: kite.pos.z + (Math.floor(c / w) - n) * step });
  });
  return out;
}

// can it change height where it stands, from where it is to y?
function shaft(boxes, kite, y) {
  const fx = Math.abs(Math.sin(kite.yaw)), fz = Math.abs(Math.cos(kite.yaw)), p = kite.pos;
  const hx = (kite.hl * fx + kite.hw * fz) * 0.8, hz = (kite.hl * fz + kite.hw * fx) * 0.8, lo = Math.min(y, p.y) - kite.yLo, hi = Math.max(y, p.y) + kite.yHi;
  return !boxes.some((b) => b.x0 < p.x + hx && b.x1 > p.x - hx && b.z0 < p.z + hz && b.z1 > p.z - hz && b.y0 < hi - 0.02 && b.y1 > lo + 0.02);
}

// a car stands in the way, in a queue at the lights as a rule: over its roof, if nothing hangs there. → { y, legs }, or null
export function wayOver(city, kite, roof) {
  const y = roof + kite.yLo + 0.3;
  return shaft(near(city, kite, 4), kite, y) ? { y, legs: [] } : null;
}

const near = (city, kite, r) => queryBoxes(city, kite.pos.x - r, kite.pos.z - r, kite.pos.x + r, kite.pos.z + r, _b).slice();

// up (dir 1) or down (dir -1) is shut: the nearest place where it is open all the way, else the one that leads furthest.
// → { y, legs }, or null where there is none
export function wayUp(city, kite, dir, floor) {
  let best = null;
  for (const [step, n] of [[0.5, 28], [1.25, 44]]) {
    const boxes = near(city, kite, step * n + 4);
    for (const back of [0, 1.5, 3, 5, 8]) {
      const y = kite.pos.y - back * dir;
      if (y < floor || (back && !shaft(boxes, kite, y))) break;
      const g = lay(boxes, kite, y, step, n, dir), path = walk(g, n, step * n, (c) => g.lid[c] === Infinity);
      if (path?.length) return { y, legs: legs(path, kite, step, n, g.w) };
      let far = back + 3; // further than where it was stopped, or it would come back to the same place
      for (let c = 0; c < g.lid.length; c++) if (g.shut[c] !== 1 && g.lid[c] < Infinity) far = Math.max(far, g.lid[c]);
      if (far > (best?.gain ?? 0) + back + 3) {
        const p = walk(g, n, step * n, (c) => g.lid[c] > back + 3 && g.lid[c] >= far * 0.7);
        if (p?.length) best = { gain: far - back, y, legs: legs(p, kite, step, n, g.w) };
      }
    }
    if (best) return best;
  }
  return null;
}

// ahead is shut: a step aside (in the air, or over or under) to where nine metres are open the way it is facing, else the
// smallest turn that opens fourteen. Where that did not help, over the roofs. → { y, legs, yaw }
export function wayOn(city, kite, air, floor, tries = 0) {
  const step = 0.5, n = 34, ahead = 9, boxes = near(city, kite, step * n + 4), p = kite.pos;
  const fx = -Math.sin(kite.yaw), fz = -Math.cos(kite.yaw);
  let best = null;
  for (const up of air ? [0, 1.5, -1.5, 3, -3, 5, -5, ...(tries ? [10, 20, 35, 60] : [])] : [0]) {
    const y = p.y + up;
    if (y < floor || (up && !shaft(boxes, kite, y))) continue;
    const g = lay(boxes, kite, y, step, n, 1);
    const open = (c) => {
      const i = c % g.w, j = (c - i) / g.w;
      for (let s = 1; s <= ahead / step; s++) {
        const a = Math.round(i + fx * s), b = Math.round(j + fz * s);
        if (a < 0 || b < 0 || a >= g.w || b >= g.w || g.shut[b * g.w + a]) return false;
      }
      return true;
    };
    const path = open(n * g.w + n) ? [] : walk(g, n, 7 / step, open);
    if (!path) continue;
    const cost = path.length * step + Math.abs(up) * 0.8;
    if (cost > 0 && (!best || cost < best.cost)) best = { cost, y, legs: legs(path, kite, step, n, g.w) };
  }
  if (best) return best;
  const far = near(city, kite, 20), yaw0 = kite.yaw;
  const free = (yaw) => {
    const sx = Math.abs(Math.sin(yaw)), sz = Math.abs(Math.cos(yaw)), hx = kite.hl * sx + kite.hw * sz, hz = kite.hl * sz + kite.hw * sx;
    let clear = 0;
    for (let s = 2.5; s <= 14; s += 1) {
      const x = p.x - Math.sin(yaw) * s, z = p.z - Math.cos(yaw) * s;
      if (far.some((b) => b.x0 < x + hx && b.x1 > x - hx && b.z0 < z + hz && b.z1 > z - hz && b.y0 < p.y + kite.yHi && b.y1 > p.y - kite.yLo && !(b.solid && b.y1 - 0.7 < p.y - kite.yLo))) break;
      clear = s;
    }
    return clear;
  };
  let turn = null, most = 4;
  for (let a = 15 + tries * 30; a <= 180; a += 15) for (const s of [1, -1]) {
    const c = free(yaw0 + (a * s * Math.PI) / 180);
    if (c > 13) return { y: p.y, legs: [], yaw: yaw0 + (a * s * Math.PI) / 180 };
    if (c > most) { most = c; turn = yaw0 + (a * s * Math.PI) / 180; }
  }
  return turn === null ? null : { y: p.y, legs: [], yaw: turn };
}
