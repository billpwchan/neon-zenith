<div align="center">

<a href="https://zenith.billpwchan.art/"><img src="docs/media/hero.jpg" alt="Neon Zenith title screen: Temple Street at night in the rain, neon signs reflected in the wet road" width="100%"></a>

# 霓虹天頂 · Neon Zenith

**A rain-soaked vertical city you can fly through, in your browser.**

Drive the Temple Street night market, lift off into the sky lanes, punch through the storm deck<br>and land on a spire 1,418 metres up. Real-time, open source, built on three.js WebGPU.

**[▶ Play it now](https://zenith.billpwchan.art/)** &nbsp;·&nbsp; [How it works](#how-it-works) &nbsp;·&nbsp; [Run it locally](#run-it-locally) &nbsp;·&nbsp; [Credits](CREDITS.md)

[![three.js r186](https://img.shields.io/badge/three.js-r186-000?logo=three.js&logoColor=white)](https://threejs.org)
[![WebGPU + WebGL2](https://img.shields.io/badge/WebGPU-WebGL2_fallback-ff3df2)](#browser-support)
[![TSL](https://img.shields.io/badge/shaders-100%25_TSL-3be8ff)](https://github.com/mrdoob/three.js/wiki/Three.js-Shading-Language)
[![License: MIT](https://img.shields.io/badge/code-MIT-ffb547)](LICENSE)
[![build](https://github.com/billpwchan/neon-zenith/actions/workflows/build.yml/badge.svg)](https://github.com/billpwchan/neon-zenith/actions/workflows/build.yml)
[![Featured in Ruan Yifeng's weekly, issue 415](https://img.shields.io/badge/featured%20in-%E7%A7%91%E6%8A%80%E7%88%B1%E5%A5%BD%E8%80%85%E5%91%A8%E5%88%8A%20%23415-ff3df2)](https://github.com/ruanyf/weekly/blob/master/docs/issue-415.md)

</div>

<br>

<p align="center">
  <img src="docs/media/sky-lane.webp" alt="Flying the SKY LANE time trial at 168 metres over the city, through magenta gates" width="100%">
  <br><sub>The <b>SKY LANE</b> time trial with the autopilot at the stick, captured frame by frame from the running game.</sub>
</p>

## The city

Neon Zenith is a single, continuous city of **9,373 buildings** on a 3.2 km grid, ringed by a harbour and a far shore. Every building, sign, awning, lamp post and rooftop water tank is solid. You can land on any roof, slide under the signs that hang over the street, or thread the canyon between two towers at full boost. Nothing is a skybox.

- **Temple Street, built by hand.** The street you start on is built in Blender lot by lot: modelled tenements in Poly Haven materials, shopfront modules, aircon units, cables, vending machines and bin bags. Its light is baked in Cycles from its own neon, shop windows and street lamps.
- **Buildings with a grammar.** Office towers come in setback, cantilevered-stack, twin-with-sky-bridge, finned-slab and core-and-wings forms. Each gets one of four crowns: an open frame with LED ring beams, a lit drum, a stepped top, or plant rooms under a cornice. Housing estates are cruciform, H-plan or slab. A dozen blocks fuse into arcologies. A street of towers is a street of different buildings.
- **Advertising that belongs to the city.** About 390 giant LED screens sit on podiums, run up tower shafts and stand on rooftop steel frames. They show sixteen fictional campaigns (cyberware clinics, energy drinks, a bank, a noodle bar) drawn to a canvas at load, so there are no image files and no real brands. They wipe between campaigns, glitch, and show their LED pitch when you fly close.
- **Weather with weight.** Rain falls as streaks tinted by the neon beneath them and stops under awnings. Lightning lights the underside of the cloud deck, which has a sea of moonlit cloud above it.
- **A flight model with two regimes.** On the street the KITE hovers a hand's width off the tarmac and drifts like a car. In the air it holds altitude like a VTOL. Taxis, minibuses and KMB buses keep left and stop at signals below you, and sky traffic streams along lanes at 72, 118, 168, 236 and 330 m.
- **Things to do.** Four time trials with medals (MARKET DASH, SKY LANE, ASCENT, THE DIVE), 31 hidden data shards, a city map with waypoints, and a radio. Finish a run and send a friend the link: it opens the same run with your time to beat.
- **Plays anywhere.** Keyboard, gamepad and touch. Phones get their own HUD and lighter textures. The audio is synthesised at runtime: rain, turbines, thunder and a score that thickens with speed and height. There are no audio files.

## Gallery

<table>
  <tr>
    <td width="50%"><img src="docs/media/market.jpg" alt="Temple Street at street level, neon signs and rain"><br><sub><b>Temple Street.</b> The baked hero district, lit by its own signs.</sub></td>
    <td width="50%"><img src="docs/media/tenements.jpg" alt="Tenement blocks with vertical neon signs"><br><sub><b>Tenement canyons.</b> Modelled facade kits up close, captured facades beyond.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/media/canyon.jpg" alt="The 168 metre sky lane between glass towers"><br><sub><b>The 168 m lane.</b> Curtain walls lit tenant by tenant.</sub></td>
    <td><img src="docs/media/rooftop.jpg" alt="A rooftop billboard over Kowloon rooftops"><br><sub><b>Rooftops.</b> Billboards on steel frames, plant rooms, water tanks.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/media/skyline.jpg" alt="The skyline from 90 metres with aviation lights"><br><sub><b>Skyline.</b> Setbacks, crowns and masts with flashing obstruction lights.</sub></td>
    <td><img src="docs/media/clouds.jpg" alt="The Zenith spire rising through the cloud deck under the moon"><br><sub><b>Above the weather.</b> The Zenith breaks the cloud deck at 660 m.</sub></td>
  </tr>
</table>

## Controls

| | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Thrust / brake | `W` / `S` | `RT` / `LT` | stick |
| Steer | `A` / `D` | left stick | stick |
| Climb / descend | `Space` / `C` | right stick | `UP` / `DOWN` |
| Boost (drift when turning at speed) | `Shift` | `RB` | `BOOST` |
| Camera | `V` | | `CAM` |
| Map · reset to street · horn · radio | `M` · `R` · `F` · `B` | | `MAP` |
| Take a photo: drag round the car, save it, or copy a link to the spot | `P` | | `影` |
| Menu | `Esc` | | `☰` |

<p align="center"><img src="docs/media/phone.jpg" alt="Neon Zenith on a phone, portrait, with touch controls" width="260"></p>

## How it works

Everything renders through three.js's `WebGPURenderer`, and every material is written in **TSL** (three.js's node shading language). TSL compiles to WGSL on WebGPU and to GLSL on the WebGL2 fallback, so there is one source for both. The repository has no `.glsl` file.

### A seeded city that never changes

`src/city/layout.js` lays out streets, districts (market, mixed, centre, estates, docks, the outer ring), blocks, lots, alleys, shops and signs from one seed. It does this in a single pass, and the hand-built district is keyed to the building ids that pass produces. `src/city/massing.js` then shapes every building from **its own** random stream, `rngFor(seed, salt)`. That way new architecture never shifts a lot, a sign or the baked street.

Determinism matters more than it looks. The usual shortcut, `array.sort(() => rng() - 0.5)`, is not deterministic in V8: the engine calls the comparator a different number of times depending on JIT state. We measured 4 calls in 98% of runs and 5 in the rest. Each extra call consumes a random number, so the city changed from load to load. Shuffles here use a seeded Fisher-Yates (`src/core/rng.js`).

### Three levels of facade

| Distance | What you see | How |
|---|---|---|
| < 180 m | **Modelled facade kits**: recessed windows, frames, AC units, grilles | Cells sliced from CC BY models in Blender (`kit_slice.py`), instanced along facades, with LODs |
| any | **Captured facades** of real-looking HK blocks | Orthographic Blender renders of whole modelled buildings (`facade_ortho.py`), packed into texture arrays of albedo, glass/window-id mask and normal. Each window gets its own **interior-mapped room** with parallax walls, furniture, curtains and a lamp, lit or dark per room. |
| any | **Procedural curtain walls** on towers | Analytic in the shader, sharp at any distance. Every tower draws its own grid, floor height, glazing ratio, glass tint and spandrel colour. Offices light by tenant: runs of bays per floor in warm, neutral or daylight tones, with corridor lights left on after hours. |

### Temple Street: composed, baked, packed

`assets-src/district/compose.py` builds the street in Blender. `export.py` unwraps and bakes each object's diffuse light in Cycles, then shelf-packs the results into one 4096² lightmap at roughly 10–14 px/m. It also bakes the light at street level top-down for the ground and for anything that moves. `pack.mjs` writes meshopt-compressed glTF and KTX2 textures: ETC1S for colour, UASTC for normals and data, and **UASTC HDR** for the lightmap. Props get distance LODs, and phones load 1K texture variants.

### Light without a thousand lights

Thousands of neon signs, shop windows and street lamps can't each be a real light, so their spill is rendered once into a top-down 2048² **street-light map** covering 3.5 km (`lightmap.js`). Roads, facades, rain, the fog and the underside of the cloud deck all sample it. Colour from every emitter costs one texture read. Walls also take a city-glow ambient term, warm and neon-tinted near the street and fading to the clouds' violet above. Dark glass picks up a matching reflection.

### Atmosphere

- **Fog** (`atmos/fog.js`) is analytic. Exponential height haze plus a cloud slab are integrated along each view ray, coloured by the street-light map below and moonlit from above.
- **Rain** (`atmos/rain.js`) is stateless. Each drop is a pure function of its index and time, drawn as a streak along its velocity relative to the camera, with splashes near the ground.
- **Post** (`core/post.js`) is scene, then bloom, grade, ACES, chromatic fringe and vignette, FXAA, and grain.

### Performance

A frame-time governor (`core/governor.js`) scales the scene pass when frames are missed and probes back up after a run of clean ones. Measured on an Apple M4 Max at 1920×1080 and device-pixel-ratio 2 (3840×2160 internal), headed Chrome:

| View | Frame time p95 | Frames > 20 ms | Draw calls | Triangles |
|---|---|---|---|---|
| Street level, Temple Street | 18.6 ms | 0 % | ~2,000 | 23 M |
| Mid-air over the markets | 18.5 ms | 0 % | ~1,330 | 19 M |
| Central business district | 18.6 ms | 0 % | ~1,300 | 10 M |
| High over the city | 18.6 ms | 0 % | ~830 | 8 M |

That is a locked 60 fps (vsync) with the resolution scale at 1.00 throughout. Most geometry is instanced in 300–400 m chunks and culled per chunk.

### Opening

The menu answers at once, over a short film of the street, and whatever is chosen early starts by itself when the city is ready. The street is lit with lighter maps first; the full ones replace them behind the running game.

What kept people waiting on Windows was the shader compiler. A number written into a TSL material becomes text in the shader, so every sign with its own colour had a shader of its own: 334 of them, of which 78 were different. Surfaces of one structure now share a material, and each mesh hands over its colour and pictures as it is drawn (`core/look.js`). The mirror and the reflection probe also had their own depth format, which built the whole scene again from the same code. Together that takes 557 pipelines down to 96. `scripts/compile-times.mjs` times every pipeline and counts the ones that differ only in their numbers; `KINDS=1` lists them.

## Run it locally

```bash
git clone https://github.com/billpwchan/neon-zenith.git
cd neon-zenith
npm install
npm run dev          # http://127.0.0.1:5200
```

This needs Node 20.19+. `npm run build` writes a static site to `dist/`, which you can host anywhere. About 50 MB comes down before the game starts, or 34 MB on a slow line, where the full-size pictures follow while you look around; on a fast one the 4K maps do. It is all cached after that. The `deploy/` folder holds the hardened Caddy-in-Docker setup and the release script used for the live demo.

### Optional phone pilot · 手機駕駛

The ordinary build and dev server work offline with the original controls. To enable a phone for the one pilot, use a separate local checkout of the [Controller+ SDK](https://github.com/controller-plus/sdk) at v0.40.3. After installing the game's dependencies, run these from the game directory.

```bash
git clone --depth 1 --branch v0.40.3 https://github.com/controller-plus/sdk.git ../controller-plus-sdk
test "$(git -C ../controller-plus-sdk rev-parse HEAD)" = be420f1a948c7a68496d1b4beb4b4e3395829b78
node scripts/phone.mjs ../controller-plus-sdk
npm run preview
```

Open `http://127.0.0.1:5201/` on the computer. Choose **手機 PHONE** on the title or pause screen. Read the notice and choose **連線 CONNECT**. Scan the code **on the computer** with the phone's camera, tap **Join in your browser** and choose **Skip** or **Play**. Alternatively use **ENTER CODE** at controller.plus. No account or app is needed. Keep the invitation private. The first phone gets P1 alongside the local controls.

Select Free Ride or a run on the phone. While the city loads, practise on the film. START or BACK returns to the title during practice. Held controls carry into the city.

In Flight, drag the horizon or opt into tilt to steer and climb. The throttle stays where you leave it. Hold the large **BOOST** button to accelerate. Older controllers and some hosted versions show **FIRE** on that same button. Hold BRAKE to slow down or reverse. Tap CAM to change view and HORN to sound it (ENTER at a prompt). SELECT opens the map and START opens the menu. For thumbs only, the controller's MENU also offers Gamepad with a stick and right/left shoulders for thrust/brake.

Lost signal releases the phone controls. The craft can coast and the clock keeps running. Reconnect from the same phone, return the lever to idle and tap BRAKE when prompted. To end the session or change phones choose **P1 PHONE** then **DISCONNECT**. Run `npm run build` to remove the option. Run `node --test scripts/phone.test.mjs` to check the adapter without a network.

The optional build copies the SDK's browser modules and [Integration License 0.1](https://github.com/controller-plus/sdk/blob/be420f1a948c7a68496d1b4beb4b4e3395829b78/LICENSE.md) from that exact Git revision into `dist/controller-plus/`. Keep the licence with the build. Only CONNECT imports the local `src/relay-host.mjs` and its dependencies and posts the game ID, title and one-seat limit to `https://controller.plus/relay/api/rooms`. The service provides the invitation and WebSocket endpoint. Its relay carries pairing and connection metadata, controller views and input. The separate phone site can count usage with a browser identifier. The game sends no scores, positions, photos or analytics. There is no peer connection or alternative relay search.

### Browser support

WebGPU runs in Chrome and Edge 113+ (Chrome 121+ on Android 12+), Safari 26+, Firefox 141+ on Windows and Firefox 145+ on Apple-silicon Macs with macOS 26. Other browsers fall back to WebGL2 automatically. Add `?webgl` to force the fallback.

### Debug URLs

| Parameter | Effect |
|---|---|
| `?play` | Skip the title, start free ride |
| `?run=0`…`3` | Start a time trial (market dash, sky lane, ascent, dive); add `&t=41.20` for a time to beat |
| `?car=x,y,z,yaw` | Start with the car standing here |
| `&bot` | Let the autopilot fly the run |
| `?fly` / `?cam=x,y,z,yaw,pitch` | Free camera, optionally placed |
| `?webgl` | Force the WebGL2 backend |

`node scripts/shot.mjs '<json>'` takes headed screenshots and frame-time measurements at a given size and pixel ratio. It is the tool behind the numbers above. It drives Chrome through Playwright: set `CHROME_PATH` to a Chrome or Chromium binary, or run `npx playwright-core install chromium` once.

## Rebuilding the assets

The packed, game-ready assets are committed under `public/`. The source models are not, because they are large and each comes from its own site; see [CREDITS.md](CREDITS.md). To rebuild, download the sources into `assets-src/` and run the pipelines from the repository root with Blender 5.x:

```bash
# captured facades → texture arrays (plus ambientCG Facade009 and Facade019B in assets-src/acg/)
for c in assets-src/facade/cfg/{hk3a,hk3c,hk3d,hk3e,hk3f,proc}.json; do blender -b --python assets-src/facade_ortho.py -- $c; done
node assets-src/facades.mjs

# modelled facade kits
blender -b --python assets-src/kit_slice.py -- assets-src/kit/cfg/brown.json
node assets-src/kit.mjs brown hk-brown '^building3win_40$' '^(Merged_materials|building3win_[01]?$|building3win_39$)'

# Temple Street: compose, bake (≈6 min), pack
blender -b --python assets-src/district/compose.py --python assets-src/district/export.py -- assets-src/district/cfg.json
node assets-src/district/pack.mjs

# neon sign atlas, typeset in the browser
node scripts/bake/bake.mjs
```

## Project layout

```
src/
  city/      layout + massing (the generator), buildings (facade shader), facadekit, district,
             adscreens, signs, props, lightmap, zenith
  vehicle/   KITE flight model, chase camera, car model and reflections
  life/      street traffic, sky traffic
  atmos/     sky, clouds, fog, rain, lightning
  game/      runs, shards, medals, title sequence
  core/      post stack, frame governor, input, seeded rng
  ui/        HUD, menus, city map, touch controls
  audio/     synthesised sound and score
assets-src/  Blender and Node pipelines that turn source models into public/
scripts/     screenshot and timing harness, sign atlas baker, lighter and compressed copies for the live site
```

## How it was made

Built over a weekend in October 2026 with [Claude Code](https://claude.com/claude-code) running **Claude Opus 5.5**. I set the direction and reviewed every pass from screenshots and real-GPU frame timings; the model wrote the code, the TSL shaders and the Blender pipelines.

The starting point was [threejspunk.com](https://www.threejspunk.com/): the first instruction was to study it and build something beyond it.

## Built on it

- [Agent Runner](https://github.com/walm/agent-runner) by walm: every AI agent you run gets its own building in this city, and an autopilot flies you to the one that needs you next.

Made something with the city? [Open an issue](https://github.com/billpwchan/neon-zenith/issues) and I'll add it here.

## More scenes

The same author's other real-time scenes, each open source and running in the browser.

<table><tr>
<td width="33%" valign="top"><a href="https://github.com/billpwchan/sakura-fantasy"><img src="https://raw.githubusercontent.com/billpwchan/sakura-fantasy/main/docs/media/social-preview.jpg" alt="桜幻想 Sakura Fantasy"></a><br><b><a href="https://github.com/billpwchan/sakura-fantasy">桜幻想 Sakura Fantasy</a></b><br><sub>A boat journey through a Japanese river valley in four seasons · <a href="https://sakura.billpwchan.art/">live</a></sub></td>
<td width="33%" valign="top"><a href="https://github.com/billpwchan/halcyon"><img src="https://raw.githubusercontent.com/billpwchan/halcyon/main/docs/media/social-preview.jpg" alt="Halcyon"></a><br><b><a href="https://github.com/billpwchan/halcyon">Halcyon</a></b><br><sub>A tropical atoll through one day: FFT ocean, reef, bioluminescent night · <a href="https://halcyon.billpwchan.art/">live</a></sub></td>
<td width="33%" valign="top"><a href="https://github.com/billpwchan/utsuroi"><img src="https://raw.githubusercontent.com/billpwchan/utsuroi/main/docs/media/social-preview.jpg" alt="移ろい Utsuroi"></a><br><b><a href="https://github.com/billpwchan/utsuroi">移ろい Utsuroi</a></b><br><sub>A Kyoto house and garden, walked from first light to last · <a href="https://utsuroi.billpwchan.art/">live</a></sub></td>
</tr></table>

The hosted site counts visits without cookies, ids or addresses: device type, seconds until the scene appeared, frame rate, and the error if it failed. A copy you host sends nothing.

## Credits

The code in this repository is MIT licensed. The 3D models are CC BY 4.0 by their authors. Textures and the HDRI are CC0 from Poly Haven and ambientCG. Fonts are under the SIL Open Font License. The advertising, signs and audio were made for this project. The full list, with links and the use of each asset, is in **[CREDITS.md](CREDITS.md)** and in the game under *Credits*.

<div align="center"><br><sub>霓虹天頂 · Kowloon, 2077, raining.</sub></div>
