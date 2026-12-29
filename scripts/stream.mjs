// Lichess dumps are pzstd files: a 12-byte skippable frame holding the size of the next data frame, repeated.
// Node's zstd stops at the end of the first frame, so fetch and decompress frame by frame.
import { zstdDecompressSync } from 'node:zlib';
async function range(url, from, len) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { headers: { Range: `bytes=${from}-${from + len - 1}` } });
      if (r.status === 416) return null;
      if (r.status !== 206) throw new Error('HTTP ' + r.status);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) { if (i >= 3) throw e; await new Promise(s => setTimeout(s, 1500 * (i + 1))); }
  }
}
export async function* lines(url, maxBytes) {
  let at = 0, buf = '';
  while (at < maxBytes) {
    const h = await range(url, at, 12);
    if (!h || h.length < 12) break;
    if (h.readUInt32LE(0) !== 0x184d2a50) throw new Error('not a pzstd file: ' + h.toString('hex'));
    const size = h.readUInt32LE(8);
    const frame = await range(url, at + 12, size);
    at += 12 + size;
    buf += zstdDecompressSync(frame).toString('utf8');
    const parts = buf.split('\n'); buf = parts.pop();
    for (const p of parts) yield p;
  }
}
