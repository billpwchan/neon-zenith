// Everyone opens on the street's lighter surfaces (about 49 MB). The first file down is also a stopwatch: where the
// line is fast, the full surfaces (another 66 MB) follow once the visitor is in (sharpen() in city/district.js).
const FAST = 40e6 / 8; // bytes a second
export const MB = 49;

// The street travels compressed (scripts/press.mjs) and the reader sees it unpacked: how many bytes came down the line
// for each one read. A .glb gives its full length in bytes 8 to 11
function travelled(res, head) {
  if (!res.headers.get('content-encoding')) return 1;
  const sent = +res.headers.get('content-length'), full = new DataView(head.buffer, head.byteOffset).getUint32(8, true);
  return sent ? Math.min(1, sent / full) : 0.3;
}

// → { fast, buffer }: the verdict comes after about a second, while the rest of the file is still on its way
export async function timedFetch(url) {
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
  return { fast: (await rate) > FAST, buffer };
}

// megabytes down so far, told as each file lands
export function watchDownload(tell) {
  let bytes = 0;
  const seen = (list) => { for (const e of list) bytes += e.encodedBodySize || 0; tell(bytes / 1048576); };
  const o = new PerformanceObserver((l) => seen(l.getEntries()));
  o.observe({ type: 'resource', buffered: true });
  return () => o.disconnect();
}
