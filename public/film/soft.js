// What a browser without a graphics card sees, and a phone without the memory: a film of the place, why it is a film, and the ways on.
// Loaded by index.html only then; main.js stops when window.__soft is set.
(function () {
  const FILMS = ['/flight-wide.mp4', '/flight-tall.mp4'], PLACE = ['一座能开车飞上去的霓虹城。', 'A rainy city you can drive and fly through.', '車で走り、空へ飛び上がれる、雨のネオン街です。'], NAME = `霓虹天頂 <small>Neon Zenith</small>`, SITE = 'zenith', FACE = `'Zenith Hei', system-ui, sans-serif`, REPO = 'https://github.com/billpwchan/neon-zenith';
  const why = window.__soft, phone = why !== 'card', wide = !matchMedia('(orientation: portrait)').matches, FILM = FILMS[wide ? 0 : FILMS.length - 1];
  performance.mark('failed', { detail: { fell: 'ended by the phone: film shown', small: 'a phone with 2 GB: film shown' }[why] || 'no graphics card in use: film shown (WebGL context is software)' });
  const lang = /^zh/i.test(navigator.language) ? 0 : /^ja/i.test(navigator.language) ? 2 : 1, in3 = (...l) => l[lang], to = (k) => { const u = new URL(location.href); u.searchParams.set(k, ''); return u.pathname + u.search.replace(/=(?=&|$)/g, ''); };
  const say = {
    fell: ['这台手机的内存不够，刚才浏览器把页面关掉了，所以先放一段在里面拍的影片。用电脑打开，就能自己进去。', ' This phone ran out of memory and closed the page, so here is a film of it. On a computer you can go in yourself.', 'この端末のメモリが足りず、ブラウザがページを閉じたため、中で撮影した映像を流しています。パソコンで開けば、自分で走れます。'],
    small: ['整个场景对这台手机来说太大，所以先放一段在里面拍的影片。用电脑打开，就能自己进去。', ' It is too large for this phone, so here is a film of it. On a computer you can go in yourself.', 'この端末には大きすぎるため、中で撮影した映像を流しています。パソコンで開けば、自分で走れます。'],
  }[why] || ['这个浏览器没有用上显卡，所以先放一段在里面拍的影片。想自己进去，请在浏览器设置里打开「硬件加速」（图形加速），再重启浏览器。', ' This browser is drawing without your graphics card, so this is a film of it. To go in yourself, turn on hardware (graphics) acceleration in the browser’s settings and restart it.', 'このブラウザではグラフィックボードが使われていないため、中で撮影した映像を流しています。自分で走るには、ブラウザの設定で「ハードウェア アクセラレーション」（グラフィック アクセラレーション）をオンにして、再起動してください。'];
  document.getElementById('film')?.remove(); // one film is enough for a phone short of memory
  document.head.insertAdjacentHTML('beforeend', `<style>
    #soft { position: fixed; inset: 0; z-index: 99; background: #08080a; color: #f4efe6; font: 17px/1.55 ${FACE}; }
    #soft video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; cursor: pointer; }
    #soft::after { content: ''; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(transparent 42%, rgba(6, 6, 9, 0.82)); }
    #soft div { position: absolute; z-index: 1; left: max(28px, 5vw); bottom: max(28px, 5vh); width: min(540px, calc(100vw - 56px)); text-shadow: 0 1px 12px rgba(0, 0, 0, 0.7); }
    #soft h1 { margin: 0 0 10px; font-size: 44px; line-height: 1.1; font-weight: 500; }
    @media (max-width: 600px) { #soft h1 small { display: block; font-size: 24px; } }
    #soft p { margin: 0 0 18px; }
    #soft a { display: inline-block; margin: 0 22px 0 0; padding: 6px 0; color: inherit; text-decoration: none; border-bottom: 1px solid rgba(244, 239, 230, 0.45); }
    #soft button { margin: 0 22px 14px 0; padding: 10px 20px; font: inherit; color: #111; background: #f4efe6; border: 0; border-radius: 4px; cursor: pointer; }
    #soft button:focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }
    #soft a:hover, #soft a:focus-visible { border-color: currentColor; }
  </style>`);
  document.body.insertAdjacentHTML('beforeend', `<section id="soft"><video src="${FILM}" poster="/og.jpg" muted autoplay loop playsinline></video><div>
    <h1>${NAME}</h1>
    <p>${PLACE[lang]}${say[lang]}</p>
    ${phone ? `<button type="button">${in3('发到电脑', 'Send to my computer', 'パソコンに送る')}</button>` : ''}<a href="${to('live')}">${phone ? in3('再试一次', 'Try again', 'もう一度試す') : in3('照样进去', 'Go in anyway', 'このまま入る')}</a>${phone ? '<br>' : ''}<a href="${REPO}" target="_blank" rel="noopener">${in3('源码', 'Source', 'ソース')}</a><a href="https://billpwchan.art/?ref=w-${SITE}" target="_blank" rel="noopener">${in3('其他世界', 'Other worlds', 'ほかの世界')}</a></div></section>`);
  // the address on its way to a computer: the phone's own share sheet, or the clipboard
  document.querySelector('#soft button')?.addEventListener('click', async (e) => {
    const b = e.currentTarget, url = location.origin + '/?ref=phone';
    try {
      if (navigator.share) return await navigator.share({ title: document.title, url });
      await navigator.clipboard.writeText(url);
      b.textContent = in3('链接已复制', 'Link copied', 'リンクをコピーしました');
    } catch (err) { if (err.name !== 'AbortError') b.textContent = url; }
  });
  const film = document.querySelector('#soft video'), turn = () => (film.paused ? film.play() : film.pause());
  film.addEventListener('click', turn);
  addEventListener('keydown', (e) => {
    if (e.target.closest?.('a, button')) return;
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); turn(); }
    if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') film.currentTime = (film.currentTime + (e.code === 'ArrowRight' ? 3 : film.duration - 3)) % film.duration;
  });
})();
