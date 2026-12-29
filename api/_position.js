// Works out what a shared puzzle or analysis link is showing, and turns away what no link of ours would ask for. Files starting with an underscore are not served.
import { Chess } from 'chess.js';
export const SITE = 'https://chess.avilash.org', NAME = 'Queenfall';
/** A position fit to draw, or null. Everything here arrives from the address bar, so nothing is trusted. */
export function position(fen) { if (typeof fen !== 'string' || fen.length > 100) return null; try { const c = new Chess(fen); return { fen: c.fen(), turn: c.turn() }; } catch { return null; } }
/** The same picture always has the same address: move counters and castling rights do not show on a board. So every repeat comes from the cache. */
export const card = (kind, fen, flip) => { const [men, turn] = fen.split(' '); return `${SITE}/api/card?kind=${kind}&fen=${encodeURIComponent(`${men} ${flip ?? turn} - - 0 1`)}`; };
/** Reading only, and nothing longer than a real link. Answers the request itself and returns true when it is turned away. */
export function refused(req, res) {
  const all = Object.values(req.query ?? {}); if ((req.method === 'GET' || req.method === 'HEAD') && all.length <= 8 && all.every(v => typeof v === 'string' && v.length <= 1400)) return false;
  res.statusCode = req.method === 'GET' || req.method === 'HEAD' ? 400 : 405; res.setHeader('Cache-Control', 'public, s-maxage=86400'); res.setHeader('Content-Type', 'text/plain; charset=utf-8'); res.end('That is not one of my links.'); return true;
}
/** Puzzle files stay in memory while the function is warm. There are 25 of them at most. */
const files = new Map(), file = band => { if (!files.has(band)) files.set(band, fetch(`${SITE}/data/puzzles/${band}.json`, { signal: AbortSignal.timeout(4000) }).then(r => { if (!r.ok) throw new Error('no file'); return r.json(); }).catch(e => { files.delete(band); throw e; })); return files.get(band); };
export async function puzzle(id, rating) {
  if (!/^[A-Za-z0-9]{3,8}$/.test(id ?? '')) return null; const band = Math.max(400, Math.min(2800, Math.floor((+rating || 1000) / 100) * 100));
  try {
    const p = (await file(band)).find(x => x[0] === id); if (!p) return null;
    const c = new Chess(p[1]), m = p[2].split(' ')[0]; c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }); return { fen: c.fen(), turn: c.turn(), rating: p[3] };
  } catch { return null; }
}
