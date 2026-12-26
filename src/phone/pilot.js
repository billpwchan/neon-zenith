import { Flight, flightView, menuView, panel } from './controls.js';
import './pilot.css';

const relay = 'https://controller.plus';
const host = '/controller-plus/src/relay-host.mjs';
const flying = (page) => page === 'flight' || page === 'lesson';

export function pilot(screens, getGame) {
  const flight = new Flight();
  let request, room, players, seat, paired, page, prompt, locked, expiry, failed;
  const off = [];

  const button = document.createElement('button');
  button.className = 'btn phone';
  screens.title.querySelector('[data-act=runs]').after(button);
  const pause = screens.phoneButton = button.cloneNode(true);
  const hud = button.cloneNode(true);
  hud.id = 'pilot';
  screens.root.append(hud);
  const box = document.createElement('dialog');
  box.id = 'pair';
  box.className = 'sheet';
  box.setAttribute('aria-labelledby', 'pair-title');
  box.innerHTML = `
    <h2 id="pair-title"><span class="zh">手機駕駛</span> P1 PHONE · CONTROLLER+</h2>
    <div role="status"></div>
    <p>按「連線」後，遊戲會透過 controller.plus 傳送配對資料、操作介面和指令。持有邀請的人可駕駛。手機網頁可記錄使用次數。<br>
    Connect opens a room on controller.plus. Its relay carries pairing data, control layouts and inputs.
    Anyone with the invitation can pilot. The phone site may count usage. Internet required.</p>
    <div class="invite" hidden>
      <img alt="掃描配對 Scan to pair">
      <div>用手機相機掃描，選「Join in your browser」。<br>
      Scan this screen with your phone camera. Tap <b>Join in your browser</b>, then <b>Skip</b> or <b>Play</b>.
      No app or account needed.
      <p>或到 controller.plus 選 ENTER CODE<br>Or use ENTER CODE at controller.plus<strong class="mono"></strong></p></div>
    </div>
    <p class="tips">拖動或傾斜轉向及升降 · 油門保持原位 · BRAKE 剎車或倒車<br>
    按住 BOOST 大鍵加速（舊版或部分網頁版顯示 FIRE）。<br>
    Slide to set thrust. Drag or tilt to steer and climb. Hold the large BOOST button to accelerate
    (labelled FIRE on older controllers and some web versions). BRAKE slows or reverses.
    START opens the menu, SELECT the map.</p>
    <div class="foot"><button class="btn primary"></button><button class="btn"></button></div>`;
  screens.root.append(box);
  const status = box.querySelector('[role=status]'), invite = box.querySelector('.invite');
  const qr = invite.querySelector('img'), code = invite.querySelector('strong');
  const [connect, cancel] = box.querySelectorAll('button');
  function updateHud() {
    const hidden = !(seat || failed) || !flying(current());
    if (hud.hidden !== hidden) hud.hidden = hidden;
    const label = paired && flight.locked ? 'P1 PHONE · 收油再按剎車 IDLE + BRAKE' :
      paired && screens.waiting && screens.queued ? 'P1 PHONE · 練習 PRACTICE · START 返回 BACK' : button.textContent;
    if (hud.textContent !== label) hud.textContent = label;
  }

  function show(message = '', waiting = false) {
    status.textContent = message;
    invite.hidden = !waiting;
    if (!waiting) { qr.removeAttribute('src'); code.textContent = ''; }
    else {
      qr.hidden = !room.qrSVG;
      if (room.qrSVG) qr.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(room.qrSVG);
      code.parentElement.hidden = !room.joinCode;
      code.textContent = room.joinCode || '';
    }
    connect.hidden = !!request || (!!room && !seat);
    connect.textContent = room ? '中斷 DISCONNECT' : failed ? '重試 RETRY' : '連線 CONNECT';
    cancel.textContent = seat ? '返回 BACK' : '取消 CANCEL';
    for (const b of [button, pause, hud]) {
      b.textContent = paired ? 'P1 PHONE · 已連線' : seat ? 'P1 PHONE · 重新連線 RECONNECTING' :
        failed ? 'P1 PHONE · 重試 RETRY' : '手機 PHONE';
      b.classList.toggle('away', failed || (!!seat && !paired));
    }
    updateHud();
  }
  show();
  for (const b of [button, pause, hud]) {
    b.onclick = () => {
      screens.cb.onUi();
      if (b === hud && !screens.waiting) getGame().pauseToggle();
      box.showModal();
    };
    b.onkeydown = (e) => {
      if (['Enter', 'Space', 'Tab'].includes(e.code)) e.stopPropagation();
    };
  }
  box.onclose = () => { if (document.activeElement.matches('.phone')) document.activeElement.blur(); };
  box.onkeydown = (e) => e.stopPropagation();
  box.oncancel = () => { if (!seat) stop(); };
  cancel.onclick = () => { if (!seat) stop(); box.close(); };
  connect.onclick = () => { if (room) { stop(); box.close(); } else start(); };
  qr.onerror = () => {
    if (invite.hidden) return;
    qr.hidden = true;
    if (room.joinCode) status.textContent = '請輸入配對碼 USE ENTER CODE';
    else stop('未能顯示配對碼 QR UNAVAILABLE');
  };

  function stop(error) {
    request?.abort();
    request = null;
    clearTimeout(expiry);
    flight.release();
    off.splice(0).forEach((f) => f());
    players?.close();
    const old = room;
    room = players = seat = paired = page = null;
    flight.locked = false;
    failed = !!error;
    show(error);
    old?.close();
  }
  addEventListener('pagehide', () => { stop(); box.close(); });

  function current() {
    if (screens.open) return screens.open === 'pause' ? screens.tab : screens.open;
    if (screens.waiting) return screens.queued ? 'lesson' : 'title';
    return getGame()?.state === 'title' ? 'title' : 'flight';
  }

  function sync() {
    if (!seat && !failed) return;
    const game = getGame();
    updateHud();
    if (!paired) return;
    const next = current();
    const enter = next === 'flight' && !game.run && (game.nearRun != null || game.clock < game.tipTill);
    if (next === page && prompt === enter && locked === flight.locked) return;
    if (page !== next && !(page === 'lesson' && next === 'flight')) flight.release();
    page = next;
    prompt = enter;
    locked = flight.locked;
    screens.input.phone = flight;
    room.view(seat, flying(page) ? flightView(prompt, locked, page === 'lesson') : menuView(page, panel(page, screens, game)));
  }
  // During the loading film the desktop menus already work, before the first game frame.
  screens.root.addEventListener('click', sync);
  addEventListener('keydown', () => { if (screens.waiting) sync(); });

  function roster(all) {
    const p = seat ? all.get(seat) : all.values().next().value;
    if (p) seat = p.id;
    const online = all.online && !!p?.connected;
    if (!online) {
      if (flying(page)) flight.lock();
      else flight.release();
      page = null;
    } else if (!paired) box.close();
    paired = online;
    show(paired ? '已連線 PAIRED · P1 PHONE' : !all.online ? '連線中斷 HOST RECONNECTING' :
      seat ? '保留座位 PHONE DISCONNECTED · P1 RESERVED' : '等候配對 WAITING FOR P1', !seat && all.online);
    sync();
  }

  async function start() {
    const attempt = request = new AbortController();
    failed = false;
    show('連線中 CONNECTING…');
    try {
      const { createRoom, trackPlayers } = await import(/* @vite-ignore */ host);
      if (attempt.signal.aborted) return;
      const opened = await createRoom({
        game: { id: 'neon-zenith', name: 'Neon Zenith' }, maxPlayers: 1, localControllers: false, peer: false, relay,
        fetchImpl: (url, options) => fetch(url, { ...options, redirect: 'error', referrerPolicy: 'no-referrer',
          signal: AbortSignal.any([options.signal, attempt.signal]) }),
      });
      if (attempt.signal.aborted) return opened.close();
      request = null;
      room = opened;
      if (!room.qrSVG && !room.joinCode) return stop('未能顯示配對碼 QR UNAVAILABLE');
      if (room.expires) expiry = setTimeout(() => stop('已過期 ROOM EXPIRED'), Date.parse(room.expires) - Date.now());
      players = trackPlayers(room, { changed: roster });
      off.push(room.on('reconnect', ({ playerId }) => {
        if (playerId === seat && flying(page)) flight.lock();
      }));
      off.push(room.on('input', ({ playerId, input, recovered }) => {
        if (!paired || playerId !== seat || !flying(page) || current() !== page) return;
        if (recovered) { flight.lock(); sync(); return; }
        const back = flight.read(input, prompt, page === 'lesson');
        if (back) screens.unqueue();
        if (page === 'lesson') sync();
      }));
      off.push(room.on('event', ({ playerId, event, payload }) => {
        if (!paired || playerId !== seat) return;
        if (event === 'controller-leave') { stop(); return; }
        if (event !== 'pilot' || flying(page) || page !== current() || payload?.page !== page) return;
        const action = panel(page, screens, getGame())[1].find(([id]) => id === payload.id);
        if (action) { action[2](); sync(); }
      }));
      off.push(room.on('removed', ({ playerId }) => { if (seat === playerId) stop(); }));
      off.push(room.on('error', ({ code }) => {
        if (code) stop('連線失敗 CONNECTION FAILED');
      }));
      off.push(room.session.on('disconnected', () => {
        if (room.session.finalError) stop('連線已結束 ROOM CLOSED');
      }));
    } catch (e) {
      if (!attempt.signal.aborted) stop(['room_limit', 'rate_limited'].includes(e.code)
        ? '請稍後再試 RETRY IN ONE MINUTE' : '無法連線 COULD NOT CONNECT');
    }
  }
  return { sync };
}
