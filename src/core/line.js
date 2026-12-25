// What a visitor sees first follows their line. The files both ways have in common (the street, its light, the cars: 15 MB)
// come down first and time it. A quick line gets everything at full size from the first frame, because the lighter
// copies would save it two seconds; on a slow one they save ten or twenty, and most of those visitors used to leave
// before the city was there. They open on the copies and get the full pictures while they are looking around. A phone
// keeps the copies: on its few pixels the two look the same, and at full size its system ended the page.
export const PHONE = __SLIM__ && matchMedia('(pointer: coarse)').matches && !(navigator.deviceMemory >= 8 && Math.min(screen.width, screen.height) > 700);
const FAST = 50e6 / 8; // bytes a second
export const MB = { light: 34, full: 52 };

const OURS = /^\/(models|district|tex)\//;
let got = 0, from = 0, first = 0, tell;
const known = new Promise((r) => { tell = r; });
const ask = window.fetch;
if (__SLIM__ && !PHONE) window.fetch = async (what, how) => {
  const res = await ask(what, how), url = new URL(what.url || what, location.href);
  if (!res.ok || !res.body || !OURS.test(url.pathname)) return res;
  // a packed file is counted as it travelled: the street shrinks to a third, the others to two thirds or so
  const packed = !res.headers.get('content-encoding') ? 1 : url.pathname.endsWith('district.glb') ? 0.3 : 0.65;
  return new Response(res.body.pipeThrough(new TransformStream({ transform(part, out) {
    const t = performance.now();
    got += part.byteLength * packed;
    // the line needs a moment to open up, so its first half megabyte is not counted
    if (!from && got > 5e5) { from = t; first = got; setTimeout(judge, 900); }
    if (got > 9e6) judge();
    out.enqueue(part);
  } })), { status: res.status, headers: res.headers });
};
function judge() {
  window.fetch = ask;
  const quick = (got - first) / Math.max(1, performance.now() - from) * 1000 > FAST;
  // a second visit finds its files in the browser's cache, which says nothing about the line: it opens as the first one ended
  const here = performance.getEntriesByType('resource').filter((e) => OURS.test(new URL(e.name).pathname) && e.decodedBodySize > 1e5);
  let last = null;
  try { last = localStorage.getItem('nz.line'); } catch { /* private window */ }
  const cached = here.length > 1 && here.every((e) => e.transferSize < e.encodedBodySize / 2);
  tell(cached && last ? last !== 'slow' && last : quick && 'fast');
  if (!cached || !last) remember(quick ? 'fast' : 'slow');
}
export function remember(word) { try { localStorage.setItem('nz.line', word); } catch { /* it is timed again next visit */ } }
// → 'fast'; 'full' where a slow line has already brought the full pictures on an earlier visit; or false. Settled within a
// second of the first file, or when nothing more comes to time it by
export const quickLine = !__SLIM__ ? Promise.resolve('fast') : PHONE ? Promise.resolve(false) : Promise.race([known, new Promise((r) => setTimeout(r, 6000, false))]);

// megabytes down so far, told as each file lands
export function watchDownload(tell) {
  let bytes = 0;
  const seen = (list) => { for (const e of list) bytes += e.encodedBodySize || 0; tell(bytes / 1048576); };
  const o = new PerformanceObserver((l) => seen(l.getEntries()));
  o.observe({ type: 'resource', buffered: true });
  return () => o.disconnect();
}
