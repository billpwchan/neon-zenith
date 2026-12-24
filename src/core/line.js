// The first visit is about 120 MB of city, and on an ordinary home line that is the best part of a minute. So the
// first file down is also a stopwatch: a slow line gets the street's lighter surfaces, the set phones already use
// (about 52 MB), and a fast one loses nothing.
const FAST = 60e6 / 8; // bytes a second: above this the full set is down in about fifteen seconds
export const MB = { full: 115, light: 49 };

const KEY = 'nz.line';
const recall = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const keep = (v) => { try { localStorage.setItem(KEY, v); } catch { /* private window: it is timed again next visit */ } };

// The street travels compressed (scripts/press.mjs) and the reader sees it unpacked: how many bytes came down the line
// for each one read. A .glb gives its full length in bytes 8 to 11
function travelled(res, head) {
  if (!res.headers.get('content-encoding')) return 1;
  const sent = +res.headers.get('content-length'), full = new DataView(head.buffer, head.byteOffset).getUint32(8, true);
  return sent ? Math.min(1, sent / full) : 0.3;
}

// → { light, buffer }: the verdict comes after about a second, while the rest of the file is still on its way
export async function timedFetch(url, { always = '' } = {}) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} ${res.status}`);
  let verdict;
  const rate = new Promise((r) => { verdict = r; });
  const buffer = (async () => {
    const reader = res.body.getReader(), parts = [], t0 = performance.now();
    let bytes = 0, from = 0, b0 = 0, packed = 1;
    const speed = (t) => (from ? (bytes - b0) / Math.max(1, t - from) : bytes / Math.max(1, t)) * 1000;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!parts.length) packed = travelled(res, value);
      parts.push(value);
      bytes += value.byteLength * packed;
      const t = performance.now() - t0;
      if (t > 1000) verdict(speed(t));
      // the line needs a moment to open up, so the first half megabyte is not counted
      if (!from && bytes > 5e5) { from = t; b0 = bytes; }
    }
    verdict(speed(performance.now() - t0));
    return new Blob(parts).arrayBuffer();
  })();
  buffer.catch(() => verdict(0));
  const speed = await rate;
  if (always) return { light: always === 'light', buffer };
  // a file already in the browser's cache says nothing about the line: keep to the set that is cached beside it
  const cached = performance.getEntriesByName(new URL(url, location.href).href).some((e) => e.encodedBodySize && e.transferSize < 2000);
  const last = recall();
  const light = cached && last ? last === 'light' : speed < FAST;
  keep(light ? 'light' : 'full');
  return { light, buffer };
}

// megabytes down so far, told as each file lands
export function watchDownload(tell) {
  let bytes = 0;
  const seen = (list) => { for (const e of list) bytes += e.encodedBodySize || 0; tell(bytes / 1048576); };
  const o = new PerformanceObserver((l) => seen(l.getEntries()));
  o.observe({ type: 'resource', buffered: true });
  return () => o.disconnect();
}
