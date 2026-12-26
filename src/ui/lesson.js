// Between "ride" and the city's arrival: the menu steps aside, the film fills the picture and answers the controls. It
// leans with the steering, sinks and rises with the lift, runs faster on the boost. Whoever waits learns to drive, and
// the city then takes over with the hands already in place.
// Everything moves by CSS transition, which goes on while the shaders keep the page's own thread busy.
import { say } from './lang.js';

const KEYS = [
  [['KeyW', 'W'], ['KeyS', 'S'], '油門 · 剎車', 'THRUST · BRAKE'],
  [['KeyA', 'A'], ['KeyD', 'D'], '轉向', 'STEER'],
  [['Space', 'SPACE'], ['KeyC', 'C'], '上升 · 下降', 'CLIMB · DESCEND'],
  [['ShiftLeft', 'SHIFT'], null, '加速', 'BOOST'],
];
const SAME = { ArrowUp: 'KeyW', ArrowDown: 'KeyS', ArrowLeft: 'KeyA', ArrowRight: 'KeyD', ShiftRight: 'ShiftLeft' };
const cap = (k) => (k ? `<kbd data-c="${k[0]}">${k[1]}</kbd>` : '');

export class Lesson {
  constructor(title, film, input, { touch, onBack }) {
    this.input = input;
    this.film = film;
    title.insertAdjacentHTML('beforeend', `
      <div class="t-go">
        <div class="g-name"></div>
        ${touch
          ? `<div class="g-cap left"><span class="zh">${say('油門 · 轉向')}</span>THRUST · STEER</div><div class="g-cap right"><span class="zh">${say('升降 · 加速')}</span>LIFT · BOOST</div>`
          : `<div class="g-keys">${KEYS.map(([a, b, zh, en]) => `<div>${cap(a)}${cap(b)}<p><span class="zh">${say(zh)}</span>${en}</p></div>`).join('')}</div>`}
        <div class="g-wait"><div class="bar"><i></i></div><span class="st"></span><button class="g-back"><span class="zh">${say('返回')}</span>BACK</button></div>
      </div>`);
    this.el = title.querySelector('.t-go');
    this.caps = new Map([...this.el.querySelectorAll('kbd')].map((k) => [k.dataset.c, k]));
    this.el.querySelector('.g-back').addEventListener('click', onBack);
  }

  start(name, aloft = false) {
    this.el.querySelector('.g-name').innerHTML = name;
    this.el.querySelector('.st').innerHTML = `<b>0%</b>${aloft ? `${say('馬上輪到你駕駛')}<span class="en">THE WHEEL IS YOURS IN A MOMENT</span>` : `${say('城市就緒後自動開始')}<span class="en">STARTS BY ITSELF</span>`}`;
    this.on = true;
    this.film?.classList.add('driven');
    const tick = () => {
      if (!this.on) return;
      const s = this.input.poll(), down = new Set([...this.input.down].map((c) => SAME[c] ?? c));
      for (const [code, k] of this.caps) {
        const now = down.has(code);
        k.classList.toggle('on', now);
        if (now) k.classList.add('done');
      }
      if (this.film) {
        this.film.style.setProperty('--lean', s.steer || s.lift ? 1 : 0); // room for it to lean without showing its edge
        this.film.style.setProperty('--steer', s.steer);
        this.film.style.setProperty('--lift', s.lift);
        this.film.style.setProperty('--push', s.boost ? 1 : Math.max(0, s.throttle) * 0.35);
        const v = this.film.querySelector('video'), rate = s.boost ? 2 : 1 + s.throttle * 0.35;
        if (v && v.playbackRate !== rate) v.playbackRate = rate;
      }
      requestAnimationFrame(tick);
    };
    tick();
  }

  progress(f) {
    this.el.querySelector('i').style.width = `${Math.round(f * 100)}%`;
    this.el.querySelector('b').textContent = `${Math.round(f * 100)}%`;
  }

  // the film keeps its lean while it fades into the city
  stop(back) {
    this.on = false;
    if (back) this.film?.classList.remove('driven');
  }
}
