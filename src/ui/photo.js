// The photograph: the interface steps aside, the car hangs in the air, a drag takes the camera round it and the wheel
// (or two fingers) moves it in and out. The print carries where it was taken and the address of the city.
import { isTouch } from './touch.js';
import { say } from './lang.js';

const SITE = 'https://zenith.billpwchan.art';
const EDGE = 2560; // a print's long side on a computer; a phone prints the size of its screen

export class Photo {
  constructor(root, { rig, kite, take, place, onOpen, onClose, onTake }) {
    Object.assign(this, { root, rig, kite, take, place, onOpen, onClose, onTake, on: false });
    root.insertAdjacentHTML('beforeend', `
      <div id="photo" class="hidden">
        <div class="p-frame"></div>
        <div class="p-tip">${say(isTouch() ? '拖動取景 DRAG TO FRAME · 雙指縮放 PINCH TO ZOOM' : '拖動取景 DRAG TO FRAME · 滾輪遠近 WHEEL TO ZOOM')}</div>
        <div class="p-bar">
          <button class="btn" data-p="back"><span class="zh">${say('返回')}</span>BACK${isTouch() ? '' : ' · P'}</button>
          <button class="p-shutter" data-p="shoot" aria-label="Take the photograph"><i></i></button>
          <button class="btn" data-p="link"><span class="zh">${say('此地')}</span>LINK HERE</button>
        </div>
        <div class="p-print hidden"><img alt="Your photograph">
          <div class="p-acts"><button class="btn primary" data-p="save"></button><button class="btn" data-p="again"><span class="zh">${say('再影')}</span>ANOTHER</button></div>
        </div>
      </div>`);
    this.el = root.querySelector('#photo');
    this.printEl = this.el.querySelector('.p-print');
    this.save = this.el.querySelector('[data-p=save]');
    this.el.addEventListener('click', (e) => {
      const p = e.target.closest('[data-p]')?.dataset.p;
      if (p === 'back') this.close();
      else if (p === 'shoot') this.shoot();
      else if (p === 'again') this.printEl.classList.add('hidden');
      else if (p === 'save') this.keep();
      else if (p === 'link') this.link(e.target.closest('.btn'));
    });
    this.drag();
  }

  drag() {
    const fingers = new Map(), el = this.el.querySelector('.p-frame');
    let gap = 0;
    el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; });
    el.addEventListener('pointermove', (e) => {
      const was = fingers.get(e.pointerId), v = this.rig.photo;
      if (!was || !v) return;
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size === 1) {
        v.yaw -= (e.clientX - was[0]) * 0.005;
        v.pitch = Math.max(-0.5, Math.min(1.35, v.pitch + (e.clientY - was[1]) * 0.004));
      } else {
        const [a, b] = [...fingers.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (gap) this.zoom(gap / g);
        gap = g;
      }
    });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, (e) => { fingers.delete(e.pointerId); gap = 0; });
    this.el.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  }

  zoom(f) { const v = this.rig.photo; if (v) v.dist = Math.max(3.5, Math.min(140, v.dist * f)); }

  open() {
    this.on = true;
    this.rig.frame();
    this.printEl.classList.add('hidden');
    this.el.classList.remove('hidden');
    this.onOpen();
  }

  close() {
    this.on = false;
    this.rig.photo = null;
    this.el.classList.add('hidden');
    this.onClose();
  }

  // the address of this very spot: whoever opens it starts with the car here
  url() {
    const p = this.kite.pos;
    return `${SITE}/?car=${p.x.toFixed(0)},${p.y.toFixed(0)},${p.z.toFixed(0)},${this.kite.yaw.toFixed(2)}`;
  }

  async link(btn) {
    const old = btn.innerHTML;
    try {
      if (navigator.share && isTouch()) { await navigator.share({ title: 'Neon Zenith 霓虹天頂', url: this.url() }); return; }
      await navigator.clipboard.writeText(this.url());
      btn.innerHTML = `<span class="zh">${say('已複製')}</span>LINK COPIED`;
      setTimeout(() => { btn.innerHTML = old; }, 2200);
    } catch { /* the sheet was dismissed, or the clipboard refused */ }
  }

  async shoot() {
    if (this.busy) return;
    this.busy = true;
    const src = await this.take(isTouch() ? 0 : EDGE);
    this.onTake();
    this.el.classList.remove('flash');
    void this.el.offsetWidth;
    this.el.classList.add('flash');
    this.sign(src);
    const blob = await new Promise((r) => src.toBlob(r, 'image/jpeg', 0.93));
    const d = new Date(), two = (n) => String(n).padStart(2, '0');
    this.file = new File([blob], `neon-zenith-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.jpg`, { type: 'image/jpeg' });
    this.sheet = isTouch() && !!navigator.canShare?.({ files: [this.file] });
    this.save.innerHTML = this.sheet ? `<span class="zh">${say('分享')}</span>SHARE` : `<span class="zh">${say('儲存')}</span>SAVE`;
    const img = this.printEl.querySelector('img');
    URL.revokeObjectURL(img.src);
    img.src = URL.createObjectURL(blob);
    this.printEl.classList.remove('hidden');
    this.busy = false;
  }

  async keep() {
    if (this.sheet) {
      try { await navigator.share({ files: [this.file], text: `Neon Zenith 霓虹天頂 · ${this.where} · ${this.url()}` }); } catch { /* dismissed */ }
      return;
    }
    const a = document.createElement('a');
    a.href = this.printEl.querySelector('img').src;
    a.download = this.file.name;
    a.click();
  }

  // lower left where it was taken, lower right whose city it is
  sign(c) {
    const g = c.getContext('2d'), W = c.width, H = c.height, k = Math.min(W, H) / 1080, m = Math.round(38 * k);
    const { zh, en, alt } = this.place();
    this.where = `${zh} ${en}`;
    const shade = g.createLinearGradient(0, H - 150 * k, 0, H);
    shade.addColorStop(0, 'rgba(2, 3, 8, 0)');
    shade.addColorStop(1, 'rgba(2, 3, 8, 0.55)');
    g.fillStyle = shade;
    g.fillRect(0, H - 150 * k, W, 150 * k);
    g.textBaseline = 'alphabetic';
    const line = (text, font, x, color, gap = 0, align = 'left') => { g.font = font; g.fillStyle = color; g.textAlign = align; if ('letterSpacing' in g) g.letterSpacing = `${gap * k}px`; g.fillText(text, x, H - m); return g.measureText(text).width; };
    const zhW = line(zh, `500 ${26 * k}px "Zenith Hei", "PingFang HK", sans-serif`, m, 'rgba(255, 255, 255, 0.95)', 5);
    line(`${en} · ${alt} M`, `400 ${15 * k}px "Oxanium Variable", sans-serif`, m + zhW + 12 * k, 'rgba(232, 240, 255, 0.72)', 4);
    const w = line('zenith.billpwchan.art', `400 ${15 * k}px "Oxanium Variable", sans-serif`, W - m, 'rgba(232, 240, 255, 0.72)', 2, 'right');
    g.shadowColor = '#ff3df2'; g.shadowBlur = 16 * k;
    line('霓虹天頂', `700 ${30 * k}px "Zenith Sung", "Songti TC", serif`, W - m - w - 16 * k, '#ffe9fd', 4, 'right');
    g.shadowBlur = 0;
  }
}
