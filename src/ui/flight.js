// The first ride on film (game/opening.js), which plays behind the title from the first second. Whoever sets off before the
// city is here is in it at once, and the city takes over at the second it has got to.
import { ABOVE } from '../game/opening.js';

const LAST = 1.2; // the film's end is over the clouds: it dips and goes back to the first quiet second up there
const CALM = ABOVE + 4;

export class Flight {
  constructor(film) {
    this.film = film;
    this.v = film?.querySelector('video');
    // which second is on the screen, and when: currentTime runs ahead of the picture after a jump and while the city is built
    const shown = (now, m) => { this.shown = { t: m.mediaTime, at: m.expectedDisplayTime }; this.v.requestVideoFrameCallback(shown); };
    this.v?.requestVideoFrameCallback?.(shown);
    this.v?.addEventListener('timeupdate', () => this.dip());
    this.v?.addEventListener('ended', () => { this.v.currentTime = CALM; this.v.play().catch(() => {}); });
    this.v?.addEventListener('playing', () => this.aboard && this.board());
    this.v?.addEventListener('seeked', () => this.film.classList.remove('dip'));
  }

  dip() {
    const { duration: d, currentTime: t } = this.v;
    if (d > CALM + 5 && t > d - LAST) this.film.classList.add('dip');
  }

  // it is a picture that moves, not the still
  get on() {
    return !!this.v?.isConnected && !this.v.paused && this.v.readyState > 2 && this.v.currentTime > 0;
  }

  // somebody has set off and is in the film: for the count they are in, by film, and `live` follows when the city takes over
  board() {
    this.aboard = true;
    if (!this.on || performance.getEntriesByName('in').length) return;
    if (!performance.getEntriesByName('ready').length) performance.mark('ready');
    performance.mark('in');
  }

  // the ride begins in the street, however far the film has got behind the title
  again() {
    if (this.on && this.v.currentTime > 3) this.v.currentTime = 0;
  }

  get at() {
    if (!this.v?.isConnected) return 0;
    const s = this.shown, since = s ? (performance.now() - s.at) / 1000 : 1;
    return since < 0.5 ? Math.max(0, s.t + since) : this.v.currentTime;
  }

  // how much of the film's height a window wider than the film still shows
  get lens() {
    return Math.min(1, (this.v?.videoWidth || 16) / (this.v?.videoHeight || 9) / (innerWidth / innerHeight));
  }

  // the city is here: the film fades out over it
  leave() {
    this.film?.classList.add('done');
    this.leaving = true;
    setTimeout(() => { this.leaving = false; this.film?.remove(); }, 1300);
  }
}
