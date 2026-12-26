// The lever latches. Keep it separate from local devices, including one-shots still waiting for a frame.
export class Flight {
  constructor() {
    this.locked = false;
    this.release();
  }

  lock() {
    this.release();
    this.locked = true;
  }

  release() {
    this.throttle = this.steer = this.lift = 0;
    this.boost = false;
    this.actions = [];
    this.down = [];
    this.braking = false;
  }

  read({ axes, buttons }, prompt, lesson) {
    if (axes?.length !== 4 || buttons?.length !== 16 ||
        !axes.every((v) => Number.isFinite(v) && Math.abs(v) <= 1) ||
        !buttons.every((v) => Number.isFinite(v) && v >= 0 && v <= 1)) return this.release();
    const stick = (v) => Math.abs(v) < 0.08 ? 0 : v;
    const brake = Math.max(buttons[1], buttons[4], buttons[6]);
    const thrust = Math.max(0, -axes[3], buttons[5], buttons[7]);
    const down = buttons.map((v) => v >= 0.5);
    if (this.locked) {
      // A reconnect can replay the last full input, even minutes later. Require a deliberate
      // brake press AND release with the lever at idle before accepting flight input again.
      if (this.braking && !brake && !thrust) this.locked = false;
      this.braking = brake >= 0.5 && !thrust;
      this.down = down;
      return;
    }
    this.throttle = brake ? -brake : thrust;
    this.steer = stick(axes[0]) || buttons[15] - buttons[14];
    this.lift = -stick(axes[1]) || buttons[12] - buttons[13];
    this.boost = !brake && buttons[0] >= 0.5;
    // Keep held controls through the handoff, but never queue lesson taps for the first frame.
    if (lesson) {
      const back = (down[9] && !this.down[9]) || (down[2] && !this.down[2]);
      this.down = down;
      return back;
    }
    const press = (i, action) => {
      if (down[i] && !this.down[i] && !this.actions.includes(action)) this.actions.push(action);
    };
    press(9, 'pause');
    press(8, 'map');
    press(3, 'camera');
    press(2, prompt ? 'confirm' : 'horn');
    this.down = down;
  }
}

const seat = { playerLabel: 'P1 PHONE', playerColor: '#3be8ff' };

export function flightView(prompt, locked, lesson) {
  return {
    ...seat, kind: 'gamepad', title: 'Neon Zenith', modes: ['flight', 'gamepad'], motion: 'flight',
    completeControls: true, parts: { left: 'stick', right: 'buttons-4', shoulders: 'lr' },
    faceLabels: { 'face.south': 'BOOST', 'face.east': 'BRAKE', 'face.west': lesson ? 'BACK' : prompt ? 'ENTER' : 'HORN', 'face.north': 'CAM' },
    captions: { 'stick.left': 'Steer / Lift', 'shoulder.right': 'Thrust', 'shoulder.left': 'Brake', 'menu.start': lesson ? 'Back' : 'Pause', 'menu.select': 'Map' },
    instruments: { lcd: ['P1 PHONE NEON ZENITH', ...(locked
      ? ['SET THROTTLE TO IDLE', 'TAP BRAKE TO RESUME']
      : ['UP CLIMB  DOWN DIVE', lesson ? 'PRACTICE  START BACK' : 'START MENU  SEL MAP'])] },
  };
}

// Menu keys are commands for the current screen only. Neither arbitrary screen actions nor
// links, clipboard, downloads or sharing are exposed to the controller.
export function panel(page, screens, game) {
  const title = screens.waiting || game?.state === 'title';
  const back = ['back', '返回 BACK', () => screens.act('resume')];
  const tab = (id, label) => [id, label, () => screens.act(id)];
  const runs = tab('runs', '賽道 RUNS'), settings = tab('settings', '設定 SETTINGS'), help = tab('controls', '操作 CONTROLS');
  const map = (label) => ['map', label, () => game.action('map')];
  switch (page) {
    case 'title': return ['霓虹天頂 NEON ZENITH', [
      tab('start', '出發 FREE RIDE'), runs, settings, help,
    ]];
    case 'runs': return ['賽道 RUNS', [
      ...screens.runs.list.map((r, i) => ['run' + i, r.zh + ' ' + r.en, () => screens.act('run', { i })]), back,
    ]];
    case 'menu': return title ? ['霓虹天頂 NEON ZENITH', [back, runs, settings, help]] : ['暫停 PAUSED', [
      tab('resume', '繼續 RESUME'), runs, tab('reset', game.run ? '重新開始 RESTART' : '返回街道 RESET'),
      ...(game.run ? [tab('endrun', '結束 END RUN')] : []),
      ['radio', '電台 RADIO', () => { screens.act('resume'); game.action('radio'); }],
      ...(game.state === 'countdown' ? [] : [tab('photo', '影相 PHOTO')]), settings, help,
    ]];
    case 'settings': {
      const cycle = (k, label, values) => [k, label, () => {
        const i = values.indexOf(screens.settings[k]);
        screens.act('set', { k, v: values[(i + 1) % values.length] });
      }];
      const level = [1, 0.8, 0.6, 0.4, 0.2, 0];
      return ['設定 NEXT VALUE', [
        cycle('quality', '畫質 QUALITY', ['auto', 'high', 'medium', 'low']), cycle('rain', '雨量 RAIN', [1, 0.6, 0.25, 0]),
        cycle('volume', '音量 VOLUME', level), cycle('music', '音樂 MUSIC', level),
        cycle('fov', '視野 FOV', [50, 55, 60, 65, 70, 75, 80]), cycle('hud', '介面 HUD', [0, 1]),
        cycle('shake', '晃動 SHAKE', [0, 1]), back,
      ]];
    }
    case 'controls': case 'credits': return ['拖動或傾斜 DRAG OR TILT', [back], '↑ CLIMB   ↓ DESCEND   START · MENU   SELECT · MAP'];
    case 'map': return ['地圖 WAYPOINT', [
      ...screens.runs.list.map((r, i) => ['pin' + i, r.zh + ' ' + r.en, () => screens.cb.onWaypoint(r.start.x, r.start.z)]),
      map('關閉 CLOSE'),
    ]];
    case 'photo': return ['影相 PHOTO', [
      ['shoot', '拍攝 SHOOT', () => game.action('confirm')], ['close', '返回 BACK', () => game.action('photo')],
    ]];
    case 'results': return ['完成 RUN COMPLETE', [
      ['retry', '再來 RETRY', () => screens.act('retry', { i: screens.lastRun })], tab('closeres', '繼續 CONTINUE'),
    ]];
    default: return ['載入城市 LOADING', [], '就緒後自動開始 STARTS WHEN READY'];
  }
}

export function menuView(page, [text, actions, sub]) {
  const keys = actions.map(([id, label], i) => ({
    id, label, event: 'pilot', payload: { page, id }, color: i ? '#385279' : '#08859a',
  }));
  const lcd = { type: 'lcd', title: 'NEON ZENITH   /   P1 PHONE', text, sub };
  return {
    ...seat, kind: 'surface', surface: { v: 1, id: 'kite-' + page, root: !keys.length ? lcd : {
      type: 'column', children: [
        { ...lcd, size: sub ? 160 : 114 },
        { type: 'keys', shape: 'tile', columns: keys.length > 4 ? 3 : Math.min(keys.length, 2), keys },
      ],
    } },
  };
}
