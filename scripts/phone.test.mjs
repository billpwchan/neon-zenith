import test from 'node:test';
import assert from 'node:assert/strict';
import { Flight, flightView, menuView, panel } from '../src/phone/controls.js';

const pad = (axes, ...held) => ({
  axes: axes || [0, 0, 0, 0],
  buttons: Array.from({ length: 16 }, (_, i) => +held.includes(i)),
});
const state = (f) => [f.throttle, f.steer, f.lift, f.boost, ...f.actions];

test('Flight lever, steering, climb and boost combine, brake takes priority', () => {
  const f = new Flight();
  f.read(pad([0.3, -0.6, 0, -0.8], 0));
  assert.deepEqual(state(f), [0.8, 0.3, 0.6, true]);
  f.read(pad([0, 0.5, 0, -1], 0, 1));
  assert.deepEqual(state(f), [-1, 0, -0.5, false]);
  f.read(pad(null, 5, 12, 14));
  assert.deepEqual(state(f), [1, -1, 1, false]);
  f.read(pad(null, 4));
  assert.equal(f.throttle, -1);
  f.read(pad([0, 0, 0, NaN]));
  assert.deepEqual(state(f), [0, 0, 0, false]);
});

test('Flight names the large button BOOST and keeps the LCD useful on older controllers', () => {
  for (const view of [flightView(), flightView(true), flightView(false, true), flightView(false, false, true)]) {
    assert.equal(view.faceLabels['face.south'], 'BOOST');
    assert.doesNotMatch(view.instruments.lcd.join(' '), /FIRE/);
  }
  assert.match(flightView().instruments.lcd.join(' '), /CLIMB/);
  assert.match(flightView(false, true).instruments.lcd.join(' '), /IDLE.*BRAKE/);
});

test('the loading lesson hands off held controls but never buffers taps for the city', () => {
  const f = new Flight();
  const held = pad([0.3, -0.6, 0, -0.8], 0, 3, 8);
  f.read(held, false, true);
  assert.deepEqual(state(f), [0.8, 0.3, 0.6, true]);
  f.read(held, false, false);
  assert.deepEqual(state(f), [0.8, 0.3, 0.6, true]);
  for (const i of [2, 9]) {
    f.read(pad(), false, true);
    assert.equal(f.read(pad(null, i), false, true), true);
    assert.equal(f.read(pad(null, i), false, true), false);
    assert.deepEqual(f.actions, []);
  }
  assert.equal(flightView(false, false, true).faceLabels['face.west'], 'BACK');
});

test('a lost phone clears held input and pending keys, replay cannot restart the engine', () => {
  const f = new Flight();
  const full = pad([-1, 1, 0, -1], 0, 3, 9);
  f.read(full);
  assert.deepEqual(state(f), [1, -1, -1, true, 'pause', 'camera']);
  f.lock();
  f.release(); // switching views
  f.read(pad()); // synthetic neutral
  f.read(full);
  f.read(pad(full.axes, 1)); // still at full thrust
  f.read(pad());
  assert.equal(f.locked, true);
  assert.deepEqual(state(f), [0, 0, 0, false]);
  f.read(pad(null, 1));
  f.read(pad());
  assert.equal(f.locked, false);
  f.read(pad([0, 0, 0, -0.5]));
  assert.deepEqual(state(f), [0.5, 0, 0, false]);
});

test('brief taps survive to the next frame, holds do not repeat or change actions', () => {
  const f = new Flight();
  f.read(pad(null, 2, 8));
  f.read(pad(null, 2, 8), true);
  f.read(pad());
  assert.deepEqual(f.actions.splice(0), ['map', 'horn']);
  f.read(pad(null, 2), true);
  assert.deepEqual(f.actions, ['confirm']);
  f.release();
  assert.deepEqual(f.actions, []);
});

test('one P1 across views, retry runs the finished course and never shares it', () => {
  const calls = [];
  const results = panel('results', { lastRun: 2, act: (...args) => calls.push(args) });
  const view = menuView('results', results);
  assert.equal(view.playerLabel, flightView().playerLabel);
  assert.equal(view.playerColor, flightView().playerColor);
  assert.deepEqual(results[1].map(([id]) => id), ['retry', 'closeres']);
  results[1][0][2]();
  assert.deepEqual(calls, [['retry', { i: 2 }]]);
});
