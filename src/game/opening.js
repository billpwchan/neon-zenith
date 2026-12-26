// The first ride. The car lifts out of Temple Street by itself, goes up through the rain and the storm deck, comes out over
// the sea of cloud, sinks back between the signs and hands over the wheel; a key or a touch takes it at any moment.
// The climb and the flight above the clouds are a plain function of the second they are at, camera included. The same
// seconds are on film (public/flight-*.mp4, shot by scripts/flight.mjs), so whoever has set off before the city is there
// watches the film, and the city comes through it at the frame it has got to. Up there it can wait as long as it has to.
import * as THREE from 'three/webgpu';
import { groundAt } from '../city/layout.js';

export const ABOVE = 10.4; // seconds: from here on the car is over the clouds
const SINK = 14.8; // and here it noses down, if the city has been on the screen for a moment
const DECK = 2.1; // from the sea of cloud into it
const DIVE = 8.3; // out from under it to the height of the signs

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = (t) => t * t * (3 - 2 * t);
const ramp = (a, b, t) => ease(Math.min(1, Math.max(0, (t - a) / (b - a))));

// a smooth curve through [time, value] that never overshoots them (monotone cubic)
export function track(keys) {
  const n = keys.length, h = [], s = [], m = [];
  for (let i = 0; i < n - 1; i++) { h[i] = keys[i + 1][0] - keys[i][0]; s[i] = (keys[i + 1][1] - keys[i][1]) / h[i]; }
  m[0] = s[0]; m[n - 1] = s[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = s[i - 1] * s[i] <= 0 ? 0 : (3 * (h[i - 1] + h[i])) / ((2 * h[i] + h[i - 1]) / s[i - 1] + (h[i] + 2 * h[i - 1]) / s[i]);
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (t > keys[i + 1][0]) i++;
    const u = (t - keys[i][0]) / h[i], a = u * u * (3 - 2 * u), b = u * (1 - u);
    return keys[i][1] * (1 - a) + keys[i + 1][1] * a + h[i] * b * (m[i] * (1 - u) - m[i + 1] * u);
  };
}

export class Opening {
  constructor({ kite, rig, camera, city, start, street }) {
    Object.assign(this, { kite, rig, camera, city });
    const { x: x0, z: z0 } = start, y0 = start.y;
    // the climb: off the kerb, over the middle of the street, up
    this.climb = {
      x: track([[0, x0], [0.9, x0], [3.4, street], [ABOVE, street]]),
      y: track([[0, y0], [0.4, y0 + 0.05], [1.6, 2.6], [3, 11], [4.4, 30], [5.8, 72], [7.2, 165], [8.8, 370], [ABOVE, 612]]),
      z: track([[0, z0], [1, z0], [3, z0 - 5], [4.6, z0 - 17], [6.4, z0 - 38], [8.4, z0 - 74], [ABOVE, z0 - 120]]),
      nose: track([[0, 0], [0.7, 0.05], [2.4, 0.16], [5, 0.3], [9, 0.34], [ABOVE, 0.3]]),
      roll: track([[0, 0], [1, 0], [2, -0.12], [3.4, 0.07], [5, 0], [ABOVE, 0]]),
      // the camera goes from in front of the car, the picture the title opens on, round its side to behind it
      round: track([[0, 0.5], [0.8, 0.53], [2.3, 1.15], [3.3, 2.1], [4.6, 2.92], [6, Math.PI], [ABOVE, Math.PI]]),
      far: track([[0, 8.2], [2.4, 8.6], [5, 10.5], [7.5, 11.5], [ABOVE, 10]]),
      high: track([[0, 1.1], [1.6, 0.4], [3, -0.6], [4.8, 1.6], [6.4, 4], [ABOVE, 3]]),
      back: track([[0, 1.7], [1.2, 1.55], [2.2, 1.12], [3, 1], [ABOVE, 1]]),
      wide: track([[0, 0], [1.4, 2], [2.6, 11], [3.4, 9], [5.4, 0], [ABOVE, 0]]),
      aside: track([[0, 2.6], [2.4, 1.6], [4.4, 0], [ABOVE, 0]]),
      lookAhead: track([[0, 0], [3.4, 0], [6.4, 10], [ABOVE, 10]]),
      lookUp: track([[0, 0.7], [2.4, 0.9], [4.6, 1.2], [6.4, -2.2], [8.6, -1.4], [ABOVE, 2]]),
      fov: track([[0, 42], [2.4, 50], [5, 60], [7.2, 72], [ABOVE, 72]]),
    };
    // above: towards the Zenith, which breaks the clouds to the right, with the moon to the left
    const yaw = 0.395, fwd = V(-Math.sin(yaw), 0, -Math.cos(yaw)), right = V(Math.cos(yaw), 0, -Math.sin(yaw));
    const from = fwd.clone().multiplyScalar(-1650).addScaledVector(right, -330);
    this.sea = {
      yaw, fwd, right, from,
      on: (s) => (s < 6 ? 62 * s - 3.1 * s * s : 62 * 6 - 3.1 * 36 + 24.8 * (s - 6)),
      y: track([[0, 612], [0.9, 668], [2, 703], [3.4, 714], [6, 707], [9, 700]]),
      nose: track([[0, 0.3], [2.4, 0.12], [5, 0.03]]),
      far: track([[0, 10], [2.2, 11.5], [6, 11]]),
      high: track([[0, 3], [2, 2.3], [6, 2.1]]),
      lookUp: track([[0, 2], [2, 2.3], [6, 2.5]]),
      fov: track([[0, 72], [2.5, 64], [6, 60]]),
    };
    this.dive = {
      x: street, yaw: 0,
      nose: track([[0, -0.47], [1.6, -0.6], [3.8, -0.5], [5.4, -0.05], [6.2, 0.12], [7.4, 0.04], [DIVE, 0]]),
      y: track([[0, 604], [0.8, 530], [2.2, 368], [3.6, 196], [4.8, 84], [5.7, 38], [6.5, 21], [7.4, 14.6], [DIVE, 13.2]]) /* over the street's gate, whose sign ends at 10.6 */,
      z: track([[0, z0 + 372], [2.2, z0 + 262], [3.6, z0 + 184], [4.8, z0 + 126], [5.7, z0 + 88], [6.5, z0 + 58], [7.4, z0 + 27], [DIVE, z0 - 2]]),
    };
    this.on = false;
    this.lens = 1; // the film loses its top and bottom in a wide window: the city starts through the same lens
  }

  // at: the second the film has got to
  begin(at = 0, lens = 1) {
    this.on = true;
    this.t = at;
    this.lens = lens;
    this.left = 0;
    this.sink = Math.max(SINK, at + 2.2);
    this.fell = false;
    this.onBegin?.(at);
    this.pose(0);
  }

  // while the film fades out over it, it is at the film's second, or the street is there twice
  follow(at) {
    if (this.on && Math.abs(at - this.t) < 1) this.t += (at - this.t) * 0.3;
  }

  // → true while it flies itself
  update(dt) {
    this.t += dt;
    this.lens += (1 - this.lens) * (1 - Math.exp(-dt * 0.9));
    const s = this.t - this.sink;
    if (s > DECK + DIVE) { this.end(); return false; }
    this.pose(dt);
    return true;
  }

  pose(dt) {
    const k = this.kite, cam = this.camera, t = this.t, s = t - this.sink, was = k.pos.clone();
    k.mode = 'air';
    k.boosting = t > 4 && t < ABOVE + 1;
    let nose = 0, roll = 0;
    // the cloud keeps the colour of Temple Street's light until it is out of it, and has it again before it is back
    this.lend?.(t < ABOVE ? ramp(ABOVE - 0.7, ABOVE - 0.1, t) : s < DECK ? Math.max(ramp(ABOVE + 0.75, ABOVE, t), ramp(DECK - 0.75, DECK - 0.05, s)) : ramp(DECK + 0.6, DECK, s));
    if (t < ABOVE) {
      const c = this.climb;
      k.pos.set(c.x(t), c.y(t), c.z(t));
      k.yaw = 0;
      nose = c.nose(t); roll = c.roll(t);
      // held upright, the picture is a third as wide: the car stands further off and in the middle
      const tall = cam.aspect < 1, fwd = V(0, 0, -1), side = V(1, 0, 0), a = c.round(t), d = c.far(t) * (tall ? c.back(t) : 1);
      cam.position.copy(k.pos).addScaledVector(fwd, Math.cos(a) * d).addScaledVector(side, Math.sin(a) * d);
      cam.position.y = Math.max(groundAt(this.city, cam.position.x, cam.position.z, cam.position.y) + 0.5, k.pos.y + c.high(t));
      const to = k.pos.clone().sub(cam.position).setY(0).normalize();
      cam.lookAt(k.pos.clone().addScaledVector(V(to.z, 0, -to.x), c.aside(t) * (tall ? 0.12 : 1)).addScaledVector(fwd, c.lookAhead(t)).add(V(0, c.lookUp(t), 0)));
      this.lensTo(c.fov(t) + (tall ? c.wide(t) : 0));
    } else if (s < DECK) {
      const c = this.sea, u = t - ABOVE, down = s > 0 ? s / DECK : 0;
      k.pos.copy(c.from).addScaledVector(c.fwd, c.on(u) + (s > 0 ? 9 * s * s : 0)).setY(c.y(u) + Math.sin(u * 0.7) * 0.5 * Math.min(1, u / 6) - 118 * down * down * (1.6 - 0.6 * down));
      k.yaw = c.yaw;
      nose = c.nose(u) - 0.5 * ease(down);
      roll = Math.sin(u * 0.42) * 0.05;
      cam.position.copy(k.pos).addScaledVector(c.fwd, -c.far(u)).add(V(0, c.high(u) + 1.6 * down, 0));
      cam.lookAt(k.pos.clone().addScaledVector(c.fwd, 9).add(V(0, c.lookUp(u) - 6 * ease(down), 0)));
      this.lensTo(c.fov(u) + 8 * down);
    } else {
      // out from under the deck, over the street it left: up here nobody can see that it is another place
      const c = this.dive, d = s - DECK;
      const p = (x) => V(c.x, c.y(x), c.z(x));
      k.pos.copy(p(d));
      k.yaw = c.yaw;
      k.vel.copy(p(d + 0.02)).sub(p(Math.max(0, d - 0.02))).divideScalar(d < 0.02 ? 0.02 + d : 0.04);
      k.fwd.set(0, 0, -1);
      k.groundY = groundAt(this.city, k.pos.x, k.pos.z, k.pos.y);
      k.syncModel(dt, { throttle: 0, steer: 0, lift: 0 });
      k.pitch = c.nose(d); k.roll = 0;
      k.model.rotation.set(k.pitch, k.yaw, 0, 'YXZ');
      if (!this.fell) { this.fell = true; this.rig.takeOver(was, c.yaw - this.sea.yaw); }
      this.rig.update(dt);
      return;
    }
    if (dt > 0) k.vel.copy(k.pos).sub(was).divideScalar(dt);
    k.fwd.set(-Math.sin(k.yaw), 0, -Math.cos(k.yaw));
    k.groundY = groundAt(this.city, k.pos.x, k.pos.z, k.pos.y);
    k.syncModel(dt, { throttle: 0.4, steer: 0, lift: 1 });
    k.pitch = nose; k.roll = roll;
    k.model.rotation.set(nose, k.yaw, roll, 'YXZ');
    if (t < 0.8) k.tilt = 0;
  }

  lensTo(fov) {
    const cam = this.camera;
    cam.fov = (Math.atan(Math.tan((fov * Math.PI) / 360) * this.lens) * 360) / Math.PI;
    cam.updateProjectionMatrix();
  }

  // the wheel is theirs, wherever the car is by now: it keeps what speed it can fly at, and the picture swings behind it
  end() {
    if (!this.on) return;
    this.on = false;
    this.lend?.(0);
    const k = this.kite, v = k.vel;
    v.y = THREE.MathUtils.clamp(v.y, -40, 34);
    v.x = THREE.MathUtils.clamp(v.x, -45, 45); v.z = THREE.MathUtils.clamp(v.z, -45, 45);
    k.boosting = false;
    k.yawRate = 0;
    if (k.pos.y - k.groundY < 0.5) { k.mode = 'ground'; v.set(0, 0, 0); }
    if (this.t - this.sink < DECK) this.rig.takeOver();
  }
}
