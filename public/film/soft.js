// What a browser without a graphics card sees: a film of the place, why it is a film, and two ways on.
// Loaded by index.html only then; main.js stops when window.__soft is set.
(function () {
  const FILM = '/film-wide.mp4', NAME = `霓虹天頂 <small>Neon Zenith</small>`, SITE = 'zenith', FACE = `'Zenith Hei', system-ui, sans-serif`, REPO = 'https://github.com/billpwchan/neon-zenith';
  performance.mark('failed', { detail: 'no graphics card in use: film shown (WebGL context is software)' });
  const zh = /^zh/i.test(navigator.language), to = (k) => { const u = new URL(location.href); u.searchParams.set(k, ''); return u.pathname + u.search.replace(/=(?=&|$)/g, ''); };
  document.head.insertAdjacentHTML('beforeend', `<style>
    #soft { position: fixed; inset: 0; z-index: 99; background: #08080a; color: #f4efe6; font: 17px/1.55 ${FACE}; }
    #soft video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; cursor: pointer; }
    #soft::after { content: ''; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(transparent 42%, rgba(6, 6, 9, 0.82)); }
    #soft div { position: absolute; z-index: 1; left: max(28px, 5vw); bottom: max(28px, 5vh); width: min(540px, calc(100vw - 56px)); text-shadow: 0 1px 12px rgba(0, 0, 0, 0.7); }
    #soft h1 { margin: 0 0 10px; font-size: 44px; line-height: 1.1; font-weight: 500; }
    #soft p { margin: 0 0 18px; }
    #soft a { display: inline-block; margin: 0 22px 0 0; padding: 6px 0; color: inherit; text-decoration: none; border-bottom: 1px solid rgba(244, 239, 230, 0.45); }
    #soft a:hover, #soft a:focus-visible { border-color: currentColor; }
  </style>`);
  document.body.insertAdjacentHTML('beforeend', `<section id="soft"><video src="${FILM}" poster="/og.jpg" muted autoplay loop playsinline></video><div>
    <h1>${NAME}</h1>
    <p>${zh ? '一座能开车飞上去的霓虹城。这个浏览器没有用上显卡，所以先放一段实景影片。想自己进去，请在浏览器设置里打开「硬件加速」（图形加速），再重启浏览器。' : 'A rainy city you can drive and fly through. This browser is drawing without your graphics card, so this is a film of it. To go in yourself, turn on hardware (graphics) acceleration in the browser’s settings and restart it.'}</p>
    <a href="${to('live')}">${zh ? '照样进去' : 'Go in anyway'}</a><a href="${REPO}" target="_blank" rel="noopener">${zh ? '源码' : 'Source'}</a><a href="https://billpwchan.art/?ref=w-${SITE}" target="_blank" rel="noopener">${zh ? '其他世界' : 'Other worlds'}</a></div></section>`);
  const film = document.querySelector('#soft video'), turn = () => (film.paused ? film.play() : film.pause());
  film.addEventListener('click', turn);
  addEventListener('keydown', (e) => {
    if (e.target.closest?.('a')) return;
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); turn(); }
    if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') film.currentTime = (film.currentTime + (e.code === 'ArrowRight' ? 3 : film.duration - 3)) % film.duration;
  });
})();
