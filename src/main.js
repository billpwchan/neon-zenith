import * as THREE from 'three/webgpu';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { U, loadTex, loadArray, fullPictures } from './core/shared.js';
import { createPost } from './core/post.js';
import { Governor } from './core/governor.js';
import { keepStill } from './core/still.js';
import { sorry } from './core/sorry.js';
import { generateCity, districtSeedAt, CITY } from './city/layout.js';
import { buildLightmap, LM } from './city/lightmap.js';
import { createBuildings } from './city/buildings.js';
import FAC from './city/facades.json';
import { createGround, LAYER_NOREFL, LAYER_KIT } from './city/ground.js';
import { loadFacadeKits, createFacadeKit } from './city/facadekit.js';
import { loadShopKit, createShopKit } from './city/shopkit.js';
import { loadDistrict, createDistrict, sharpen, groundUV, insideRegion, EXPO } from './city/district.js';
import { createSky } from './atmos/sky.js';
import { createClouds } from './atmos/clouds.js';
import { installFog, FOG } from './atmos/fog.js';
import { FlyCam } from './debug/flycam.js';
import { createSigns } from './city/signs.js';
import { createAdScreens, drawAdAtlas, loadAdFonts, createAviationLights } from './city/adscreens.js';
import { createProps } from './city/props.js';
import { createZenith } from './city/zenith.js';
import './ui/base.css';
import './ui/ui.css';
import { Hud, fmtTime } from './ui/hud.js';
import { Screens } from './ui/screens.js';
import { Photo } from './ui/photo.js';
import { drawCityMap } from './ui/citymap.js';
import { createTouch, isTouch } from './ui/touch.js';
import { Sound } from './audio/audio.js';
import { Lightning } from './atmos/lightning.js';
import { buildRuns, buildShards, RunVisuals, RunBook } from './game/runs.js';
import { Game } from './game/game.js';
import { Attract } from './game/attract.js';
import { Opening } from './game/opening.js';
import { Flight } from './ui/flight.js';
import { Bot } from './debug/bot.js';
import { cullChunks } from './city/instancing.js';
import { createKiteModel, createReflectionProbe } from './vehicle/model.js';
import { Kite } from './vehicle/kite.js';
import { CameraRig } from './vehicle/camera.js';
import { Input } from './core/input.js';
import { quickLine, remember, watchDownload, PHONE, MB } from './core/line.js';
import { buildHeightmap } from './city/heightmap.js';
import { createRain } from './atmos/rain.js';
import { say } from './ui/lang.js';
import { Traffic, TRAFFIC_FILES } from './life/traffic.js';
import { SkyTraffic } from './life/skytraffic.js';

const params = new URLSearchParams(location.search);
// billpwchan.art only: that a photograph was taken or a time was sent on, and nothing about who or what
const said = (step) => { if (/\.billpwchan\.art$/.test(location.hostname) && !navigator.webdriver) navigator.sendBeacon?.(`/visit?e=at&step=${step}`); };

const DEFAULTS = { quality: 'auto', rain: 1, volume: 0.8, music: 0.6, fov: 60, hud: 1, shake: 1 };
function loadSettings() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem('nz.settings') || '{}') }; } catch { return { ...DEFAULTS }; }
}

const ui = document.getElementById('ui');
// #fade and #loader are static markup in index.html, so the loader paints before this bundle arrives
ui.querySelector('#loader').classList.remove('boot');
const loaderBar = ui.querySelector('#loader .bar i'), loaderSt = ui.querySelector('#loader .st');
let screens = null;
// the next frame, or at once in a tab nobody is looking at: no frames come there, and somebody who opened this behind another
// page came back to a city that had not begun to load
function soon() {
  return new Promise((r) => {
    const go = () => { document.removeEventListener('visibilitychange', go); r(); };
    if (document.hidden) { const c = new MessageChannel(); c.port1.onmessage = go; c.port2.postMessage(0); return; }
    requestAnimationFrame(go);
    document.addEventListener('visibilitychange', go);
  });
}
function progress(f, text) {
  loaderBar.style.width = `${Math.round(f * 100)}%`;
  loaderSt.textContent = text;
  screens?.progress(f, text);
  return soon();
}

async function loadTextures() {
  const night = new HDRLoader().loadAsync('/tex/env_night.hdr');
  const [roadAlbedo, roadNormal, roadRao, walkAlbedo, walkNormal, walkRao, concreteAlbedo, shutterAlbedo, signs, facAlbedo, facMask, facNormal, shopAlbedo, shopMask] = await Promise.all([
    loadTex('/tex/road_albedo.webp', { srgb: true }),
    loadTex('/tex/road_normal.webp'),
    loadTex('/tex/road_rao.webp'),
    loadTex('/tex/walk_albedo.webp', { srgb: true }),
    loadTex('/tex/walk_normal.webp'),
    loadTex('/tex/walk_rao.webp'),
    loadTex('/tex/concrete_albedo.webp', { srgb: true }),
    loadTex('/tex/shutter_albedo.webp', { srgb: true }),
    loadTex('/tex/signs.webp', { srgb: true, repeat: false }),
    loadArray('/tex/facade_albedo.webp', FAC.size, { srgb: true }),
    loadArray('/tex/facade_mask.webp', FAC.maskSize),
    loadArray('/tex/facade_normal.webp', FAC.normalSize),
    loadTex('/tex/shop_albedo.webp', { srgb: true }),
    loadTex('/tex/shop_mask.webp'),
  ]);
  const env = await night;
  env.mapping = THREE.EquirectangularReflectionMapping;
  // the panorama's lamps peak at ~20000 against a p99.9 of ~47; a smooth pane mirrors such a texel as a white flare,
  // so they are capped (half floats of positive values order like their bits)
  const cap = THREE.DataUtils.toHalfFloat(64);
  const d = env.image.data;
  for (let i = 0; i < d.length; i++) if ((i & 3) !== 3 && (d[i] & 0x7fff) > cap) d[i] = d[i] & 0x8000 ? 0 : cap;
  const facades = { albedo: facAlbedo, mask: facMask, normal: facNormal };
  return { roadAlbedo, roadNormal, roadRao, walkAlbedo, walkNormal, walkRao, concreteAlbedo, shutterAlbedo, signs, env, facades, shopAlbedo, shopMask };
}

async function boot() {
  if (window.__soft) return; // index.html plays a film instead (public/film/soft.js)
  // The menu comes first and works at once, over a film of the city; the city itself comes down behind it. What is
  // chosen meanwhile is kept and starts by itself.
  const settings = loadSettings();
  const sound = new Sound(settings);
  const city = generateCity();
  const runs = buildRuns(city);
  const book = new RunBook(runs);
  const mapImage = drawCityMap(city);
  const hud = new Hud(ui, mapImage);
  const input = new Input();
  const bare = params.has('cam') || params.has('fly'); // a camera for making pictures: no title
  // ?run=1&t=72.34: a link from somebody who drove run 1 in that time
  const rt = parseFloat(params.get('t'));
  const rival = runs[params.get('run')] && rt > 3 && rt < 3600 ? { i: +params.get('run'), t: rt } : null;
  let game, live = false, chosen = null; // live: the shaders are ready too, not only the city
  const play = (label, begin, aloft) => { if (live) begin(); else { chosen = begin; screens.queue(label, aloft); if (touch) touchUi.show(true); } };
  // The first time, the car flies the first ride itself (game/opening.js). Not for somebody who has flown here before, who came
  // for a race or a place, or who asked for less motion. ?intro shows it again
  const flight = new Flight(document.getElementById('film'));
  let fresh = !matchMedia('(prefers-reduced-motion: reduce)').matches && !['run', 'car', 'cam', 'fly', 'play', 'bot'].some((k) => params.has(k));
  try { fresh &&= !localStorage.getItem('nz.flown'); } catch { /* private window: it is always the first time */ }
  if (params.has('intro')) fresh = true;
  // → the second it starts at: where the film is for whoever set off on it, else in the street
  const firstRide = () => {
    if (!fresh) return null;
    fresh = false;
    try { localStorage.setItem('nz.flown', 1); } catch { /* the same */ }
    return flight.on && chosen ? { at: flight.at, lens: flight.lens } : { at: 0, lens: 1 };
  };
  screens = new Screens(ui, {
    settings, runs: book, mapImage, input,
    onBack: () => { chosen = null; flight.aboard = false; touchUi.show(false); },
    onStart: () => {
      if (!live && fresh) flight.board();
      play(`<span class="zh">${say('出發')}</span>FREE RIDE`, () => game.ride(), fresh && flight.on);
      if (!live && fresh) flight.again();
    },
    onResume: () => (live ? game.pauseToggle() : screens.closePause()),
    onRun: (i) => play(`<span class="zh">${say(runs[i].zh)}</span>${runs[i].en}${rival?.i === i ? ` · ${say('對手')} TO BEAT ${fmtTime(rival.t)}` : ''}`, () => { if (game.state === 'loading') game.startFree(); game.startRun(i); }),
    onReset: () => game?.reset(),
    onEndRun: () => game?.endRun(),
    onWaypoint: (x, z) => game?.setWaypoint(x, z),
    onUi: () => { sound.start(); sound.ui(); },
    onSaid: said,
    onSetting: (k) => (game ? applySetting(k) : keepSettings()),
  });
  const touch = isTouch();
  const touchUi = createTouch(ui, input);
  const keepSettings = () => { try { localStorage.setItem('nz.settings', JSON.stringify(settings)); } catch {} };
  if (!bare) {
    screens.wait();
    if (runs[params.get('run')]) screens.act('run', { i: params.get('run') });
    else if (params.has('play')) screens.act('start');
    ui.querySelector('#loader').classList.add('done');
  }

  const canvas = document.getElementById('gl');
  const webgpu = !!navigator.gpu && !params.has('webgl');
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: webgpu, forceWebGL: !webgpu });
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  await renderer.init();
  keepStill(renderer);
  await progress(0.08, `LOADING THE CITY · ${say('載入城市')}`);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.25, 12000);
  camera.layers.enable(LAYER_NOREFL);
  camera.layers.enable(LAYER_KIT);

  let total = MB.light;
  quickLine.then((quick) => { if (quick) total = MB.full; });
  const unwatch = watchDownload((mb) => progress(0.08 + 0.62 * Math.min(1, mb / total), `LOADING THE CITY · ${say('載入城市')}　${Math.min(total, Math.round(mb))} / ${total} MB`));
  // the cars are built after the city; sent for now, they come from the browser's cache then
  const later = ['/models/kite.glb', ...TRAFFIC_FILES].map((u) => fetch(u).then((r) => r.arrayBuffer()).catch(() => null));
  const [tex, kits, shopKitData, districtData] = await Promise.all([loadTextures(), loadFacadeKits(), loadShopKit(), loadDistrict(renderer), ...later]);
  unwatch();
  performance.mark('down');
  scene.environment = tex.env;
  scene.environmentIntensity = 0.1;
  scene.environmentRotation.y = 1.2;

  await progress(0.72, `RAISING THE CITY · ${say('生成城市')}`);
  const lightmap = buildLightmap(city);
  // inside Temple Street the light at street level is Blender's; the consumers scale this map by ~2.4 against albedo
  lightmap.district = { ground: districtData.ground, uv: groundUV, inside: insideRegion, scale: EXPO / 2.4 };
  installFog(scene, lightmap);

  const sky = createSky(lightmap);
  scene.add(sky.mesh);
  const clouds = createClouds(lightmap);
  scene.add(clouds.group);
  const buildings = createBuildings(city, tex, lightmap, tex.facades, new Set(kits.map((k) => k.meta.layer)));
  scene.add(buildings.group);
  const facadeKit = createFacadeKit(city, kits, tex.facades, lightmap, tex);
  scene.add(facadeKit.group);
  const district = createDistrict(districtData);
  scene.add(district.group);
  const shopKit = createShopKit(city, shopKitData, lightmap);
  scene.add(shopKit.group);
  const ground = createGround(city, tex, lightmap);
  scene.add(ground.group);
  const signs = createSigns(city, tex);
  scene.add(signs.group);
  await loadAdFonts();
  const ads = createAdScreens(city, drawAdAtlas(isTouch()));
  scene.add(ads.group);
  scene.add(createAviationLights(city).group);
  const props = createProps(city, tex, lightmap);
  scene.add(props.group);
  scene.add(createZenith(city).group);
  const heightTex = buildHeightmap(city);
  const rain = createRain(lightmap, heightTex);
  scene.add(rain.group);
  const traffic = new Traffic(city, lightmap);
  await traffic.load();
  scene.add(traffic.group);
  const sky2 = new SkyTraffic(city);
  scene.add(sky2.group);

  await progress(0.8, `TRAFFIC AND WEATHER · ${say('交通與天氣')}`);
  const hemi = new THREE.HemisphereLight(0x3a3060, 0x120a14, 0.35);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight(0x8090c0, 0.25);
  moon.position.copy(U.moonDir.value).multiplyScalar(1000);
  scene.add(moon);

  const post = createPost(renderer, scene, camera);
  // Most of a frame goes by the shape, not the pixel: at a quarter of the size it took this city as long as at the whole.
  // So a slow machine leaves shapes out, once: fewer buildings with modelled fronts, the road's mirror every second
  // frame, the reflections on the car every fourth, half the rain
  // Measured with every draw made ten times: of a street frame's 45 ms the mirror took 13 and the modelled fronts 12.
  let probeEvery = 1;
  const relist = () => { if (facadeKit.update(camera, true)) shopKit.list(U.kitCenter.value, facadeKit.sees); };
  const leaner = [
    () => { probeEvery = 4; U.kitNear.value = 90; ground.thrift(); rain.setQuality(0.45); relist(); },
    () => { U.kitNear.value = 65; facadeKit.thrift(); ground.thriftier(); relist(); },
  ];
  const lighten = () => { leaner.shift()?.(); return leaner.length > 0; };
  // the ms the graphics card needs for a frame, whatever the display does: the middle one of the next five
  let timed = null;
  const cost = () => new Promise((give) => { const l = []; timed = (ms) => { if (l.push(ms) === 5) { timed = null; give(l.sort((a, b) => a - b)[2]); } }; });
  const gov = new Governor((s) => post.setScale(s), { min: 0.5, max: 1, lighten, cost });

  const probe = createReflectionProbe(128);
  const model = createKiteModel(probe.texture);
  await model.userData.build(lightmap);
  scene.add(model);
  const kite = new Kite(city, model);
  const street = city.xs.reduce((a, l) => (l.w < 20 && Math.abs(l.p + 720) < Math.abs(a.p + 720) ? l : a), city.xs[0]);
  kite.place(street.p - 5.4, 0, -136, 0); // pulled in at the kerb, mid-block, between two lamps: nothing hangs over it
  const rig = new CameraRig(camera, kite, city);
  const opening = new Opening({ kite, rig, camera, city, start: kite.pos.clone(), street: street.p });
  {
    // the light over Temple Street, for the cloud it goes into and comes out of again
    const far = lightmap.far.image, px = (v) => (v / LM.extent + 1) * 0.5 * far.width, [r, g, b] = far.getContext('2d').getImageData(px(street.p), px(-250), 1, 1).data;
    FOG.lent.value.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
    opening.lend = (k) => { FOG.lend.value = k; };
  }

  const shards = buildShards(city);
  const visuals = new RunVisuals();
  scene.add(visuals.group);
  const lightning = new Lightning((d) => sound.thunder(d));
  hud.onPrompt = () => input.queue.push('confirm');
  const fade = ui.querySelector('#fade');
  const attract = new Attract(camera, kite, city, fade);
  function applySetting(k) {
    keepSettings();
    if (k === 'quality' || k === 'all') {
      const q = settings.quality;
      gov.locked = q !== 'auto';
      const scale = { auto: gov.scale, high: 1, medium: 0.75, low: 0.58 }[q];
      gov.scale = scale;
      post.setScale(scale);
      rain.setQuality(q === 'low' ? 0.45 : q === 'medium' ? 0.75 : 1);
    }
    if (k === 'rain' || k === 'all') { U.rain.value = settings.rain; rain.group.visible = settings.rain > 0; }
    if (k === 'volume' || k === 'music' || k === 'all') sound.applySettings();
    if (k === 'fov' || k === 'all') rig.fovBase = settings.fov;
    if (k === 'hud' || k === 'all') { hud.show(!!settings.hud && game && game.state !== 'title'); }
    if (k === 'shake' || k === 'all') rig.shakeScale = settings.shake;
  }
  game = new Game({ opening, firstRide, city, kite, rig, camera, input, hud, screens, sound, visuals, runs, book, shards, settings, attract, traffic, skyTraffic: sky2, touch, rival });
  applySetting('all');

  const fly = new FlyCam(camera, canvas);
  const cam = params.get('cam');
  fly.enabled = !!cam || params.has('fly');
  if (cam) {
    const [x, y, z, yaw, pitch] = cam.split(',').map(Number);
    fly.set(x, y, z, yaw, pitch);
  }
  // ?car=x,y,z,yaw: the car stands where a photograph was taken
  const car = (params.get('car') || '').split(',').map(Number);
  if (car.length === 4 && car.every(Number.isFinite)) {
    kite.place(THREE.MathUtils.clamp(car[0], -2600, 2600), THREE.MathUtils.clamp(car[1], 0, 1800), THREE.MathUtils.clamp(car[2], -2600, 2600), car[3]);
    kite.collide();
  }

  // a print is one frame of the loop drawn at its own size, whatever the governor has the screen at: the passes draw
  // once per animation frame, so a second picture inside the same frame would be the first one stretched
  let print = null;
  const takePhoto = (edge) => new Promise((give) => { print = { edge, give }; });
  const printSize = () => {
    const long = Math.max(innerWidth, innerHeight);
    Object.assign(print, { scale: gov.scale, ratio: renderer.getPixelRatio() });
    if (print.edge / long > print.ratio * 1.05) renderer.setPixelRatio(Math.min(3, print.edge / long));
    post.setScale(1);
  };
  const printCopy = () => {
    const c = document.createElement('canvas');
    c.width = canvas.width; c.height = canvas.height;
    c.getContext('2d').drawImage(canvas, 0, 0);
    print.give(c);
    print.done = true;
  };
  const printOver = () => {
    if (renderer.getPixelRatio() !== print.ratio) renderer.setPixelRatio(print.ratio);
    post.setScale(print.scale);
    gov.reset();
    print = null;
  };
  const photo = new Photo(ui, {
    rig, kite, take: takePhoto,
    place: () => ({ ...districtSeedAt(kite.pos.x, kite.pos.z), alt: Math.max(0, Math.round(kite.pos.y)) }),
    onOpen: () => { screens.open = 'photo'; hud.show(false); sound.ui(); },
    onClose: () => { screens.open = null; hud.show(!!settings.hud); sound.ui(); },
    onTake: () => { sound.shutter(); if (!game.flags.photo) { game.flags.photo = true; said('photo'); } },
  });
  screens.cb.onPhoto = () => game.action('photo');
  game.photo = photo;

  facadeKit.update(camera, true);
  shopKit.list(U.kitCenter.value, facadeKit.sees);
  sky2.update(camera.position, true);
  district.warm();
  // Warm-up: every pipeline is compiled before it is first drawn, so nothing hitches when it comes into view. A target
  // needs its own set of all of them, and most of the time goes into writing the shaders, on the processor. So on a slow
  // machine only the picture itself is compiled behind the loader; the road's mirror follows once it is on screen, and
  // the street shines a few seconds later. The car's reflections always come last.
  const everything = (run) => {
    const touched = [];
    scene.traverse((o) => {
      if (o.isMesh || o.isGroup) touched.push([o, o.visible, o.frustumCulled]);
      if (o.isMesh) o.frustumCulled = false;
      o.visible = true;
    });
    const result = run();
    for (const [o, v, f] of touched) { o.visible = v; o.frustumCulled = f; }
    return result;
  };
  // compileAsync builds for the current render target, and the scene is never drawn straight to the canvas: it goes
  // into the post pass, the ground mirror and the car's cube probe. Compiled for the canvas, every one of those
  // variants was built synchronously in the first frames instead (a 0.5–3 s freeze on the title screen).
  // The render context is also keyed by call depth, and compileAsync always looks its context up at depth 0. The
  // scene pass draws at depth 2: the output quad renders FXAA's render-to-texture, which renders the scene pass.
  // Measured with renderer._renderContexts; if the post chain changes, so does this number.
  // compileAsync also waits for each pipeline before it starts the next, which leaves the driver's threads idle, so
  // the meshes are dealt out to many calls that run side by side.
  const LANES = 64;
  const compile = (target, cam, depth, lanes) => everything(() => {
    const prevTarget = renderer.getRenderTarget(), contexts = renderer._renderContexts, getContext = contexts.get;
    const hands = Array.from({ length: lanes }, () => new THREE.Group());
    const laneOf = new Map(); // meshes that share a material share its shaders: in one call the second finds them made
    scene.traverse((o) => {
      if (!o.material) return;
      const m = [].concat(o.material)[0];
      if (!laneOf.has(m)) laneOf.set(m, laneOf.size % lanes);
      hands[laneOf.get(m)].children.push(o);
    });
    renderer.setRenderTarget(target);
    contexts.get = (rt, mrt) => getContext.call(contexts, rt, mrt, depth);
    try { return Promise.all(hands.map((h) => renderer.compileAsync(h, cam, scene))); } finally { contexts.get = getContext; renderer.setRenderTarget(prevTarget); }
  });
  // clouds, rain, sky traffic and the race rings are see-through sheets seen from both sides. three draws those twice,
  // back then front, in a way compileAsync does not prepare. They are flat or only add light, so once looks the same
  scene.traverse((o) => { for (const m of [].concat(o.material ?? [])) if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true; });
  await progress(0.86, `COMPILING SHADERS · ${say('編譯著色器')}`);
  // the pass gives its depth texture this type when it first draws. Compiled before that, all 286 pipelines were for
  // another depth format and none was used: the first frame built them again, in one go, on the spot
  // The mirror and the probe get the same type: a pipeline is made for one depth format, and with their own (24 bits) each
  // of them had the whole street built a second and a third time from the same code
  if (renderer.reversedDepthBuffer) {
    post.scenePass.renderTarget.depthTexture.type = THREE.FloatType;
    for (const rt of [ground.reflRT, probe.rt]) rt.depthTexture = new THREE.DepthTexture(rt.width, rt.height, THREE.FloatType);
  }
  const began = performance.now();
  await compile(post.scenePass.renderTarget, camera, 2, LANES);
  const mirror = () => compile(ground.reflRT, ground.mirrorCam, 0, LANES);
  if (performance.now() - began < 3000) { await mirror(); ground.shine(-1500); }
  performance.mark('built');
  await progress(0.95, `IGNITION · ${say('點火')}`);
  everything(() => { ground.updateReflection(renderer, scene, camera); post.render(); });
  district.update(camera);
  // How fast is this machine? The opening view, drawn and waited for, before anybody is in it: the quickest of a few,
  // since whatever else it is busy with only ever adds. At two sizes, which tells what goes by the pixel
  const { device, gl } = renderer.backend;
  const drawn = async () => { // the graphics card has finished what it was given
    if (device) return device.queue.onSubmittedWorkDone();
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), turn = new MessageChannel();
    gl.flush();
    while (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) await new Promise((r) => { turn.port1.onmessage = r; turn.port2.postMessage(0); }); // its answer changes only between tasks
    gl.deleteSync(fence);
  };
  if (settings.quality === 'auto') {
    if (document.hidden) await new Promise((r) => document.addEventListener('visibilitychange', r, { once: true })); // everything else is done by now
    const time = async (n) => {
      let best = Infinity;
      for (let i = 0; i < n; i++) {
        await new Promise((r) => requestAnimationFrame(r)); // the passes draw once an animation frame
        const t = performance.now();
        ground.updateReflection(renderer, scene, camera);
        post.render();
        await drawn();
        best = Math.min(best, performance.now() - t);
      }
      return best;
    };
    const full = window.__ms = await time(4);
    if (full > 14) {
      gov.setScale(0.5);
      let low = await time(3);
      const fill = Math.max(0.5, (full - low) / 0.75);
      while (low > 18 && leaner.length) { lighten(); low = await time(3); }
      const still = Math.max(0, low - fill / 4);
      window.__ms = low;
      gov.setScale(Math.sqrt(Math.max(13 - still, still * 0.3) / fill));
    }
  }
  let probed = false, warming = true;
  const warmRest = async () => {
    try {
      if (!ground.shining) { await mirror(); ground.shine(); }
      await compile(probe.rt, probe.cam.children[0], 0, LANES);
      probe.update(renderer, scene, kite.model.position, [kite.model, rain.group, sky2.group], 6);
      probed = true;
    } finally {
      warming = false;
      gov.reset();
      performance.mark('warm');
    }
  };

  window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  });

  let last = performance.now();
  let prevCam = camera.position.clone();
  let t0 = performance.now(), frames = 0;
  // the clouds and the sky lanes go by this clock: on film it was at 100 when the ride began
  opening.onBegin = (at) => { t0 = performance.now() - (100 + at) * 1000; lightning.next = 32 - at; }; // no lightning on the first ride: it washes the picture out
  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); // the first frame may have begun before `last` was read
    if (!warming) gov.tick(now - last); // frames that share the processor with the compiler say nothing about the GPU
    last = now;
    // the traffic moves to where this frame draws it before the car is moved and pushed out of it, or every
    // collision would be against where the traffic was a frame ago
    U.time.value = (now - t0) / 1000;
    traffic.update(dt, camera.position, U.time.value, kite);
    if (flight.leaving && flight.on) opening.follow(flight.at);
    if (fly.enabled) fly.update(dt);
    else game.update(dt);
    lightning.update(dt, camera.position);
    U.carPos.value.copy(kite.pos);
    U.carFwd.value.copy(kite.fwd);
    U.camPos.value.copy(camera.position);
    U.camVel.value.copy(camera.position).sub(prevCam).divideScalar(Math.max(dt, 1e-3));
    prevCam.copy(camera.position);
    sky.update(camera);
    if (facadeKit.update(camera)) shopKit.list(U.kitCenter.value, facadeKit.sees);
    sky2.update(camera.position);
    district.update(camera);
    cullChunks(scene, camera.position);
    clouds.update(camera);
    if (probed && frames++ % probeEvery === 0) probe.update(renderer, scene, kite.model.position, [kite.model, rain.group, sky2.group], 1);
    if (print?.done) printOver();
    if (print) printSize();
    const began = performance.now(), tell = timed;
    ground.updateReflection(renderer, scene, camera);
    post.render();
    if (tell) drawn().then(() => tell(performance.now() - began));
    if (print) printCopy();
  }
  renderer.setAnimationLoop(frame);

  await progress(1, 'READY');
  performance.mark('city');
  if (!performance.getEntriesByName('ready').length) performance.mark('ready');
  ui.querySelector('#loader').classList.add('done');
  live = true;
  screens.arrived();
  input.queue.length = 0;
  if (touch) touchUi.show(true);
  else addEventListener('touchstart', () => { game.touch = true; hud.setHints(true); touchUi.show(true); }, { once: true, passive: true });
  if (fly.enabled) hud.show(false);
  else if (chosen) chosen();
  else game.title();
  flight.leave();
  if (params.has('bot')) game.bot = new Bot();
  warmRest().then(async () => {
    if (PHONE || settings.quality === 'low') return;
    await fullPictures();
    const quick = await quickLine;
    await sharpen(districtData, settings.quality === 'high' || (quick === 'fast' && settings.quality === 'auto' && gov.scale > 0.95));
    if (!quick) remember('full'); // all of it is in the browser's cache now, so the next visit starts there
  });
  if (touch) game.touchUi = touchUi;

  window.__nz = { lighten, renderer, scene, camera, post, gov, city, lightmap, fly, U, ground, facadeKit, shopKit, district, kite, rig, input, traffic, game, runs, shards, sound, hud, screens, ready: true, backend: renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl' };
}

boot().catch((e) => {
  const msg = sorry(e);
  loaderSt.textContent = '';
  ui.querySelector('#loader .lw')?.insertAdjacentHTML('beforeend', `<div class="err">${msg}</div>`);
  screens?.failed(msg);
});
