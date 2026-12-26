// Title, pause (settings, controls, runs), full map and run results.
import { MAP, toMap, districtLabels } from './citymap.js';
import { fmtTime } from './hud.js';
import { CITY } from '../city/layout.js';
import { isTouch } from './touch.js';
import { Lesson } from './lesson.js';
import { JA, say } from './lang.js';

const CONTROLS = [
  ['油門 / 剎車 Thrust / brake', 'W / S'],
  ['轉向 Steer', 'A / D'],
  ['上升 Climb', 'SPACE'],
  ['下降 Descend', 'C'],
  ['加速 Boost', 'SHIFT'],
  ['漂移 Drift', 'SHIFT + turn at speed'],
  ['鏡頭 Camera', 'V'],
  ['地圖 Map', 'M'],
  ['影相 Photo', 'P'],
  ['重置 Reset to street', 'R'],
  ['響號 Horn', 'F'],
  ['電台 Radio on/off', 'B'],
  ['選單 Menu', 'ESC'],
  ['手掣 Gamepad', 'RT/LT · L-stick · R-stick lift · RB boost'],
];

const TOUCH = [
  ['油門 / 剎車 Thrust / brake', '搖桿 stick ↕'],
  ['轉向 Steer', '搖桿 stick ↔'],
  ['上升 / 下降 Climb / descend', 'UP · DOWN'],
  ['加速 Boost', 'BOOST'],
  ['漂移 Drift', 'BOOST + 急轉 turn'],
  ['鏡頭 Camera', 'CAM'],
  ['地圖 Map', 'MAP'],
  ['影相 Photo', '影'],
  ['選單 Menu', '☰'],
];

const REPO = 'https://github.com/billpwchan/neon-zenith';
const SITE = 'https://zenith.billpwchan.art';
const WORLDS = `<div class="worlds"><span class="zh">${say('其他世界')}</span>OTHER WORLDS${[['sakura', 'SAKURA FANTASY'], ['halcyon', 'HALCYON'], ['utsuroi', 'UTSUROI']]
  .map(([h, name]) => `<a href="https://${h}.billpwchan.art/?ref=w-zenith" target="_blank" rel="noopener">${name}</a>`).join('')}</div>`;

// third-party models in the build, and what each licence asks
const CREDITS = [
  ['Lotus Esprit Hover GT 2076', 'maomornity', 'CC BY 4.0', '79fef7f8b1174bf69305e8c28431d26d', 'your car'],
  ['Toyota Crown Comfort (Hong Kong taxi)', 'zxgod118', 'CC BY 4.0', 'a8f3ad22901643809ca72450ac3cc5f6', 'taxis'],
  ['Generic passenger car pack', 'comrade1280', 'CC BY 4.0', '20f9af9b8a404d5cb022ac6fe87f21f5', 'private cars'],
  ['toyota coaster 2017', 'Emmetv96', 'CC BY 4.0', 'b59e858adf6944ecba44bd4ce88acfa5', 'minibuses'],
  ['Low Poly 2013 Toyota HiAce', 'Alvin.Woodly', 'CC BY 4.0', 'f83b4ed4d8534efb81def77b6c1b642d', 'vans'],
  ['Hong Kong KMB Bus Game Ready', 'softmind', 'CC BY 4.0', '1e0d21d8fb1d426c80f65e11c11abdd7', 'buses'],
  ['Asian Shop Pack Free Gameready', 'abhayexe', 'CC BY 4.0', '2f603ad8d5c640f7b9794f6916f9fbdd', 'shopfronts'],
  ['Procedural Hong Kong building', 'udayjeet', 'CC BY 4.0', '528a732e84c44fd49c4726f341014a23', 'facade kit'],
  ['Full Gameready City Buildings III [HongKong]', 'abhayexe', 'CC BY 4.0', '03a5255bb9624d4e82cb8e15e0070b70', 'facades, facade kit'],
  ['Japanese Vending Machine', 'filadog', 'CC BY 4.0', '4768555100004c75b5167d1aa02c683b', 'Temple Street'],
];

// how it stands against the time somebody sent
function duel(time, rival) {
  const won = time < rival, by = Math.abs(time - rival).toFixed(2);
  if (JA) return `<span class="zh">${won ? `勝ち ${by} 秒差` : `あと ${by} 秒`}</span>${won ? '届いた記録を抜きました' : `届いた記録は ${fmtTime(rival)}`}`;
  return `<span class="zh">${won ? '贏咗' : '仲差'} ${by} 秒</span>${won ? `${by} S FASTER THAN THE TIME YOU WERE SENT` : `${by} S OFF THE TIME YOU WERE SENT, ${fmtTime(rival)}`}`;
}

export class Screens {
  constructor(root, { settings, runs, onStart, onResume, onRun, onSetting, onReset, onWaypoint, onEndRun, onUi, onSaid, onBack, mapImage, input }) {
    this.root = root;
    this.settings = settings;
    this.runs = runs;
    this.cb = { onStart, onResume, onRun, onSetting, onReset, onWaypoint, onEndRun, onUi, onSaid, onBack };
    this.input = input;
    this.mapImage = mapImage;
    this.open = null;
    root.insertAdjacentHTML('beforeend', `
      <div id="title" class="hidden">
        <div class="t-wrap">
          <div class="t-kicker">KOWLOON · 2077 · ${say('雨夜')}</div>
          <div class="t-zh"><span>霓</span><span>虹</span><span>天</span><span>頂</span></div>
          <div class="t-en">NEON ZENITH</div>
          <div class="t-tag">${JA ? '<span class="zh">雨の夜の垂直都市。夜市の通りを走り、空の車線に乗り、<br>雲を突き抜けて、高さ 1,418 メートルの天頂へ。</span>' : 'A vertical city in the rain. Drive the market streets, ride the sky lanes, break through the cloud deck and land on the Zenith, 1,418 metres up.<br><span class="zh">雨中的垂直城市 — 由街市飛上雲端。</span>'}</div>
          <div class="t-menu">
            <button class="btn primary" data-act="start"><span class="zh">${say('出發')}</span>FREE RIDE</button>
            <button class="btn" data-act="runs"><span class="zh">${say('賽道')}</span>RUNS</button>
            <button class="btn" data-act="settings"><span class="zh">${say('設定')}</span>SETTINGS</button>
            <button class="btn" data-act="controls"><span class="zh">${say('操作')}</span>CONTROLS</button>
            <button class="btn" data-act="credits"><span class="zh">${say('鳴謝')}</span>CREDITS</button>
            <a class="btn ghost" href="${REPO}" target="_blank" rel="noopener"><span class="zh">${say('源碼')}</span>GITHUB ★</a>
          </div>
          ${isTouch() ? '' : `<div class="t-press">${say('PRESS ENTER')}</div>`}
          <div class="t-wait"><div class="bar"><i></i></div><span class="st"></span></div>
        </div>
        <div class="t-foot">WEBGPU · THREE.JS · LIT IN BLENDER CYCLES<br>POLY HAVEN CC0 · MODELS CC BY · FONTS OFL</div>
      </div>
      <div id="pause" class="screen hidden"><div class="sheet"></div></div>
      <div id="mapscreen" class="screen hidden">
        <canvas></canvas>
        <div class="map-legend">
          <h3><span class="zh">${say('地圖')}</span>CITY MAP</h3>
          <div><i style="background:#3be8ff;transform:rotate(45deg)"></i>YOU · ${say('你')}</div>
          <div><i style="background:#ffb547;border-radius:50%"></i>RUN START · ${say('賽道起點')}</div>
          <div><i style="background:#ff3df2;transform:rotate(45deg)"></i>SHARD · ${say('晶片')}</div>
          <div><i style="background:#ff3df2;border-radius:50%"></i>THE ZENITH · ${say('天頂')}</div>
          <div><i style="border:1px solid #3be8ff"></i>WAYPOINT · ${say('導航點')}</div>
        </div>
        <button class="btn map-close interactive" data-act="closemap"><span class="zh">${say('關閉')}</span>CLOSE · M</button>
        <div class="map-tip">${say('CLICK TO SET A WAYPOINT · DRAG TO PAN · WHEEL TO ZOOM')}</div>
      </div>
      <div id="results" class="screen hidden"><div class="sheet"></div></div>`);
    this.title = root.querySelector('#title');
    this.pause = root.querySelector('#pause');
    this.pauseSheet = this.pause.querySelector('.sheet');
    this.mapEl = root.querySelector('#mapscreen');
    this.mapCanvas = this.mapEl.querySelector('canvas');
    this.results = root.querySelector('#results');
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      this.cb.onUi?.();
      this.act(b.dataset.act, b.dataset);
    });
    root.addEventListener('click', (e) => { const a = e.target.closest('a[target=_blank]'); if (a) setTimeout(() => a.blur(), 0); });
    this.view = { cx: 0, cz: 0, zoom: 1 };
    this.bindMap();
  }

  act(a, data) {
    const cb = this.cb;
    if (a === 'start') cb.onStart();
    else if (a === 'resume') cb.onResume();
    else if (a === 'runs') this.showPause('runs');
    else if (a === 'settings') this.showPause('settings');
    else if (a === 'controls') this.showPause('controls');
    else if (a === 'credits') this.showPause('credits');
    else if (a === 'menu') this.showPause('menu');
    else if (a === 'run') cb.onRun(+data.i);
    else if (a === 'reset') cb.onReset();
    else if (a === 'endrun') { this.closePause(); cb.onEndRun(); }
    else if (a === 'photo') cb.onPhoto?.();
    else if (a === 'closemap') this.closeMap();
    else if (a === 'set') { this.settings[data.k] = isNaN(+data.v) ? data.v : +data.v; cb.onSetting(data.k); this.showPause(this.tab); }
    else if (a === 'closeres') this.closeResults();
    else if (a === 'retry') { this.closeResults(); cb.onRun(+data.i); }
    else if (a === 'share') this.shareRun(+data.i, +data.t, data.m);
  }

  // the title before the city is here
  wait() {
    this.waiting = true;
    this.title.classList.add('waiting');
    this.showTitle(true);
    this.keys = (e) => {
      if (e.repeat) return;
      if (e.code === 'Enter' && !this.open && !this.queued) { this.cb.onUi?.(); this.act('start'); }
      else if (e.code === 'Escape') { if (this.queued && !this.open) this.unqueue(); else this.closePause(); }
    };
    addEventListener('keydown', this.keys);
  }

  progress(f, text) {
    if (!this.waiting || this.broken) return;
    this.title.querySelector('.t-wait i').style.width = `${Math.round(f * 100)}%`;
    this.title.querySelector('.t-wait .st').textContent = text;
    this.lesson?.progress(f);
    this.last = [f, text];
  }

  // chosen before the city is here: it says so, and starts by itself
  // aloft: on film the first ride has begun, and the city takes over from it
  queue(label, aloft = false) {
    performance.mark('go');
    this.queued = label;
    this.closePause();
    document.activeElement?.blur?.(); // or the space bar would press the button again
    this.lesson ??= new Lesson(this.title, document.getElementById('film'), this.input, { touch: isTouch(), onBack: () => this.unqueue() });
    this.title.classList.add('queued');
    this.lesson.start(label, aloft);
    this.progress(...(this.last ?? [0, '']));
  }

  // back to the menu, the city goes on coming
  unqueue() {
    this.queued = null;
    this.lesson.stop(true);
    this.title.classList.remove('queued');
    this.cb.onBack();
  }

  arrived() {
    this.waiting = false;
    removeEventListener('keydown', this.keys);
    this.title.classList.remove('waiting');
    if (this.queued) this.lesson.stop();
  }

  failed(message) {
    if (this.queued) this.unqueue();
    this.broken = true;
    this.closePause();
    this.title.classList.add('failed');
    const st = this.title.querySelector('.t-wait .st');
    st.className = 'st err';
    st.textContent = message;
  }

  showTitle(on) {
    this.title.classList.toggle('hidden', !on);
    if (!on) return;
    const spans = this.title.querySelectorAll('.t-zh span');
    // ignite the four characters one by one, like tubes catching
    spans.forEach((s, i) => setTimeout(() => s.classList.add('on'), 500 + i * 360 + (i === 2 ? 220 : 0)));
    setTimeout(() => this.title.querySelectorAll('.t-en, .t-tag, .t-menu, .t-press').forEach((e) => e.classList.add('on')), this.waiting ? 350 : 1500);
  }

  hideTitle() {
    this.title.classList.add('out');
    setTimeout(() => { this.title.classList.add('hidden'); this.title.classList.remove('queued'); }, 800);
  }

  showPause(tab = 'menu') {
    this.tab = tab;
    this.open = 'pause';
    this.pause.classList.remove('hidden');
    const s = this.settings;
    const seg = (k, opts) => `<span class="seg">${opts.map(([v, l]) => `<button class="${String(s[k]) === String(v) ? 'on' : ''}" data-act="set" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</span>`;
    const slider = (k, min, max, step) => `<span class="val">${s[k]}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${s[k]}" data-k="${k}">`;
    const tabs = `<div class="tabs">
      <button class="btn ${tab === 'menu' ? 'sel' : ''}" data-act="menu"><span class="zh">${say('暫停')}</span>PAUSED</button>
      <button class="btn ${tab === 'runs' ? 'sel' : ''}" data-act="runs"><span class="zh">${say('賽道')}</span>RUNS</button>
      <button class="btn ${tab === 'settings' ? 'sel' : ''}" data-act="settings"><span class="zh">${say('設定')}</span>SETTINGS</button>
      <button class="btn ${tab === 'controls' ? 'sel' : ''}" data-act="controls"><span class="zh">${say('操作')}</span>CONTROLS</button>
      <button class="btn ${tab === 'credits' ? 'sel' : ''}" data-act="credits"><span class="zh">${say('鳴謝')}</span>CREDITS</button></div>`;
    let body = '';
    if (tab === 'menu') {
      body = `<div class="runs">
        <div class="runc" data-act="resume"><div class="ix">▶</div><div class="nm"><span class="zh">${say('繼續')}</span><small>RESUME${isTouch() ? '' : ' · ESC'}</small></div><div></div></div>
        ${this.inRun
          ? `<div class="runc" data-act="reset"><div class="ix">↺</div><div class="nm"><span class="zh">${say('重新開始')}</span><small>RESTART RUN · R</small></div><div></div></div>
        <div class="runc" data-act="endrun"><div class="ix">×</div><div class="nm"><span class="zh">${say('結束賽道')}</span><small>END RUN</small></div><div></div></div>`
          : `<div class="runc" data-act="reset"><div class="ix">↺</div><div class="nm"><span class="zh">${say('返回街道')}</span><small>BACK TO THE STREET · R</small></div><div></div></div>`}
        ${this.cb.onPhoto ? `<div class="runc" data-act="photo"><div class="ix zh">${say('影')}</div><div class="nm"><span class="zh">${say('影相')}</span><small>TAKE A PHOTO${isTouch() ? '' : ' · P'}</small></div><div></div></div>` : ''}
      </div>${WORLDS}`;
    } else if (tab === 'runs') {
      body = `<div class="runs">${this.runs.list.map((r, i) => {
        const best = this.runs.best(i);
        const medal = best ? this.runs.medal(i, best) : null;
        return `<div class="runc" data-act="run" data-i="${i}"><div class="ix">0${i + 1}</div><div class="nm"><span class="zh">${say(r.zh)}</span><small>${r.en}</small><div class="ds">${say(r.desc)}</div></div>
          <div class="bt">${best ? `<b>${fmtTime(best)}${medal ? `<span class="medal ${medal}"></span>` : ''}</b>BEST` : `<b>—</b>GOLD ${fmtTime(r.medals[0])}`}</div></div>`;
      }).join('')}</div>`;
    } else if (tab === 'settings') {
      body = `
        <div class="row"><span><span class="zh">${say('畫質')}</span>QUALITY</span>${seg('quality', [['auto', 'AUTO'], ['high', 'HIGH'], ['medium', 'MEDIUM'], ['low', 'LOW']])}</div>
        <div class="row"><span><span class="zh">${say('雨量')}</span>RAIN</span>${seg('rain', [[1, 'STORM'], [0.6, 'STEADY'], [0.25, 'DRIZZLE'], [0, 'OFF']])}</div>
        <div class="row"><span><span class="zh">${say('主音量')}</span>MASTER VOLUME</span><span>${slider('volume', 0, 1, 0.05)}</span></div>
        <div class="row"><span><span class="zh">${say('音樂')}</span>MUSIC</span><span>${slider('music', 0, 1, 0.05)}</span></div>
        <div class="row"><span><span class="zh">${say('視野')}</span>FIELD OF VIEW</span><span>${slider('fov', 50, 80, 1)}</span></div>
        <div class="row"><span><span class="zh">${say('介面')}</span>HUD</span>${seg('hud', [[1, 'ON'], [0, 'OFF']])}</div>
        <div class="row"><span><span class="zh">${say('鏡頭晃動')}</span>CAMERA SHAKE</span>${seg('shake', [[1, 'ON'], [0, 'OFF']])}</div>`;
    } else if (tab === 'credits') {
      body = `<div class="cred">${CREDITS.map(([name, by, lic, id, use]) => `<a href="https://sketchfab.com/3d-models/${id}" target="_blank" rel="noopener"><span>${name}<small>${use}</small></span><span>${by}<small>${lic}</small></span></a>`).join('')}
        <p>Textures, air-conditioners, crates and bags: Poly Haven, CC0. Distant office facades: ambientCG, CC0. Fonts: Chiron Hei HK, Chiron Sung HK, Oxanium, JetBrains Mono, Monoton, Tilt Neon, Neonderthaw, LXGW WenKai TC, Noto Serif TC, under the SIL Open Font License. The models were re-exported and compressed for the web, and the building models sliced and rendered into facades; <a href="${REPO}/blob/main/CREDITS.md" target="_blank" rel="noopener">CREDITS.md</a> has the details. Licences: <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, <a href="https://openfontlicense.org" target="_blank" rel="noopener">SIL OFL 1.1</a>, <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener">CC0</a>.</p>
        <p class="src"><span class="zh">${say('源碼')}</span>Neon Zenith is open source under the MIT licence: <a href="${REPO}" target="_blank" rel="noopener">github.com/billpwchan/neon-zenith</a> ★</p></div>`;
    } else {
      body = `<div class="ctl">${(isTouch() ? TOUCH : CONTROLS).map(([a, k]) => `<div><span>${say(a)}</span><span>${say(k)}</span></div>`).join('')}</div>`;
    }
    this.pauseSheet.innerHTML = `<h2><span class="zh">${say('選單')}</span>NEON ZENITH</h2>${tabs}${body}`;
    this.pauseSheet.querySelectorAll('input[type=range]').forEach((inp) => {
      inp.addEventListener('input', () => {
        this.settings[inp.dataset.k] = +inp.value;
        inp.previousElementSibling.textContent = inp.value;
        this.cb.onSetting(inp.dataset.k);
      });
    });
  }

  closePause() {
    this.pause.classList.add('hidden');
    if (this.open === 'pause') this.open = null;
  }

  // ---- map ----
  bindMap() {
    const c = this.mapCanvas;
    let drag = null, moved = false;
    c.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, cx: this.view.cx, cz: this.view.cz }; moved = false; });
    addEventListener('pointerup', (e) => {
      if (drag && !moved && this.open === 'map') {
        const p = this.screenToWorld(e.clientX, e.clientY);
        this.cb.onWaypoint(p.x, p.z);
      }
      drag = null;
    });
    addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
      const s = this.mapScale();
      this.view.cx = drag.cx - dx / s;
      this.view.cz = drag.cz - dy / s;
    });
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.view.zoom = Math.max(0.6, Math.min(5, this.view.zoom * Math.exp(-e.deltaY * 0.0015)));
    }, { passive: false });
  }

  mapScale() {
    const r = this.mapCanvas.getBoundingClientRect();
    return (Math.min(r.width, r.height) / (MAP.extent * 2)) * this.view.zoom;
  }

  screenToWorld(px, py) {
    const r = this.mapCanvas.getBoundingClientRect();
    const s = this.mapScale();
    return { x: this.view.cx + (px - r.left - r.width / 2) / s, z: this.view.cz + (py - r.top - r.height / 2) / s };
  }

  openMap(player) {
    this.open = 'map';
    this.mapEl.classList.remove('hidden');
    this.view.cx = player.x * 0.5;
    this.view.cz = player.z * 0.5;
    this.view.zoom = 1.15;
  }

  closeMap() {
    this.mapEl.classList.add('hidden');
    if (this.open === 'map') this.open = null;
  }

  drawMap(state) {
    if (this.open !== 'map') return;
    const c = this.mapCanvas;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const r = c.getBoundingClientRect();
    if (c.width !== Math.round(r.width * dpr)) { c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr); }
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#03040a';
    g.fillRect(0, 0, r.width, r.height);
    const s = this.mapScale();
    const k = MAP.size / (MAP.extent * 2);
    const ox = r.width / 2 - this.view.cx * s, oz = r.height / 2 - this.view.cz * s;
    const W = (x) => ox + x * s, Z = (z) => oz + z * s;
    g.imageSmoothingEnabled = true;
    g.drawImage(this.mapImage, W(-MAP.extent), Z(-MAP.extent), MAP.size / k * s, MAP.size / k * s);
    // district names
    g.textAlign = 'center';
    for (const d of districtLabels()) {
      g.fillStyle = 'rgba(232,240,255,0.75)';
      g.font = `600 ${Math.round(13 + this.view.zoom * 2)}px "Zenith Hei", sans-serif`;
      g.fillText(d.zh, W(d.x), Z(d.z));
      g.fillStyle = 'rgba(190,205,235,0.45)';
      g.font = `500 9px "Oxanium Variable", sans-serif`;
      g.fillText(d.en.split('').join(String.fromCharCode(8202)), W(d.x), Z(d.z) + 14);
    }
    // markers
    for (const m of state.markers) {
      g.save();
      g.translate(W(m.x), Z(m.z));
      if (m.label) { g.fillStyle = m.color; g.font = '500 10px "Oxanium Variable"'; g.textAlign = 'left'; g.fillText(m.label, 9, 4); }
      g.fillStyle = m.color; g.strokeStyle = m.color;
      if (m.shape === 'ring') { g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, 6, 0, Math.PI * 2); g.stroke(); }
      else if (m.shape === 'dot') { g.beginPath(); g.arc(0, 0, 4.5, 0, Math.PI * 2); g.fill(); }
      else { g.rotate(Math.PI / 4); g.globalAlpha = m.dim ? 0.3 : 1; g.fillRect(-3.5, -3.5, 7, 7); }
      g.restore();
    }
    // player
    g.save();
    g.translate(W(state.player.x), Z(state.player.z));
    g.rotate(state.player.bearing);
    g.fillStyle = '#3be8ff';
    g.shadowColor = '#3be8ff'; g.shadowBlur = 10;
    g.beginPath(); g.moveTo(0, -11); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.closePath(); g.fill();
    g.restore();
  }

  // ---- results ----
  showResults(i, time, best, medal, newBest, rival = null) {
    this.open = 'results';
    this.lastRun = i;
    const r = this.runs.list[i];
    const sheet = this.results.querySelector('.sheet');
    const names = ['GOLD', 'SILVER', 'BRONZE'];
    sheet.innerHTML = `<h2><span class="zh">${say(r.zh)}</span>${r.en}</h2>
      <div class="sub">${newBest ? `NEW BEST · ${say('新紀錄')}` : `RUN COMPLETE · ${say('完成')}`}</div>
      <div class="big">${fmtTime(time)}</div>
      <div class="sub">BEST ${fmtTime(best)}</div>
      ${rival ? `<div class="duel ${time < rival ? 'won' : ''}">${duel(time, rival)}</div>` : ''}
      <div class="medalrow">${r.medals.map((m, k) => `<span class="${time <= m ? 'got' : ''}">${names[k]} ${fmtTime(m)}<span class="medal ${['gold', 'silver', 'bronze'][k]}" style="opacity:${time <= m ? 1 : 0.2}"></span></span>`).join('')}</div>
      <div class="foot"><button class="btn" data-act="share" data-i="${i}" data-t="${time}" data-m="${medal || ''}"><span class="zh">${say(rival && time < rival ? '回敬' : '下戰書')}</span>${rival && time < rival ? 'SEND IT BACK' : 'CHALLENGE A FRIEND'}</button><button class="btn" data-act="retry" data-i="${i}"><span class="zh">${say('再來')}</span>RETRY · R</button><button class="btn primary" data-act="closeres"><span class="zh">${say('繼續')}</span>CONTINUE · ENTER</button></div>
      <a class="src" href="${REPO}" target="_blank" rel="noopener"><span class="zh">${say('源碼')}</span>OPEN SOURCE ON GITHUB ★</a>${WORLDS}`;
    this.results.classList.remove('hidden');
  }

  // the link carries the time to beat and drops the reader straight into the same run
  async shareRun(i, time, medal) {
    const r = this.runs.list[i];
    const url = `${SITE}/?run=${i}&t=${time.toFixed(2)}`;
    const mine = `${r.en} ${say(r.zh)} · ${fmtTime(time)}${medal ? ` · ${medal.toUpperCase()}` : ''}`;
    const text = JA ? `『霓虹天頂 Neon Zenith』${mine}。ブラウザでこの記録に挑戦：` : `${mine} in Neon Zenith. Beat it, in your browser:`;
    const btn = this.results.querySelector('[data-act=share]');
    this.cb.onSaid?.('shared');
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: 'Neon Zenith 霓虹天頂', text, url }); return; }
      await navigator.clipboard.writeText(`${text} ${url}`);
      btn.innerHTML = `<span class="zh">${say('已複製')}</span>LINK COPIED`;
    } catch { /* share sheet dismissed or clipboard denied */ }
  }

  closeResults() {
    this.results.classList.add('hidden');
    if (this.open === 'results') this.open = null;
  }
}
