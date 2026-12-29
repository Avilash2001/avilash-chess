// Works out what a shared puzzle or analysis link is showing. Files starting with an underscore are not served.
import { Chess } from 'chess.js';
export const SITE = 'https://chess.avilash.org';
/** A position fit to draw, or null. Everything here arrives from the address bar, so nothing is trusted. */
export function position(fen) { if (typeof fen !== 'string' || fen.length > 100) return null; try { const c = new Chess(fen); return { fen: c.fen(), turn: c.turn() }; } catch { return null; } }
export async function puzzle(id, rating) {
  if (!/^[A-Za-z0-9]{3,8}$/.test(id ?? '')) return null; const band = Math.max(400, Math.min(2800, Math.floor((+rating || 1000) / 100) * 100));
  try {
    const r = await fetch(`${SITE}/data/puzzles/${band}.json`, { signal: AbortSignal.timeout(4000) }); if (!r.ok) return null; const p = (await r.json()).find(x => x[0] === id); if (!p) return null;
    const c = new Chess(p[1]), m = p[2].split(' ')[0]; c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }); return { fen: c.fen(), turn: c.turn(), rating: p[3] };
  } catch { return null; }
}
