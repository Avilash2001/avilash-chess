// A whole game in an address. Each move is its place in the sorted list of legal moves, one byte each, so a game of forty moves takes about 120 letters.
// Used by the site (to write and read the links) and by api/share.js (to draw the preview). What comes in was typed by anybody, so every move is checked by playing it.
import { Chess } from 'chess.js';
const VERSION = 1, RESULTS = ['*', '1-0', '0-1', '1/2-1/2'], SIDES = [null, 'w', 'b'];
/** The only endings a link can carry. Imported games say things like "ada won by resignation", and that name stays home. */
const ENDS = ['', 'checkmate', 'resignation', 'time', 'stalemate', 'draw agreed', 'threefold repetition', 'insufficient material', 'fifty-move rule', 'abandonment'], ALSO = [[/checkmate/i, 1], [/resign/i, 2], [/mating material|insufficient/i, 7], [/time|forfeit/i, 3], [/stalemate/i, 4], [/agree|^draw$/i, 5], [/repetition/i, 6], [/fifty|50/i, 8], [/abandon/i, 9]];
export const LONGEST = 600;
const legal = c => c.moves({ verbose: true }).map(m => m.lan).sort(), sum = b => b.reduce((n, x) => (n * 31 + x) % 251, 7), elo = n => (Number.isFinite(n) && n > 0 && n < 4000 ? Math.round(n) : 0);
const step = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
/** Returns null for a game that is too long, or that is not standard chess. */
export function pack(g) {
  if (!g.sans.length || g.sans.length > LONGEST) return null;
  try {
    const c = g.fen ? new Chess(g.fen) : new Chess(), end = Math.max(0, ALSO.find(([r]) => r.test(g.end ?? ''))?.[1] ?? 0), b = [VERSION, Math.max(0, RESULTS.indexOf(g.result)) | (Math.max(0, SIDES.indexOf(g.me)) << 2) | (g.fen ? 16 : 0), end, elo(g.we) >> 8, elo(g.we) & 255, elo(g.be) >> 8, elo(g.be) & 255];
    if (g.fen) { const f = [...c.fen()].map(x => x.charCodeAt(0)); if (f.length > 100) return null; b.push(f.length, ...f); }
    for (const s of g.sans) { const l = legal(c), m = c.move(s); b.push(l.indexOf(m.lan)); }
    b.push(sum(b)); return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch { return null; }
}
/** Reads a link back into a game. Throws when it is cut short, changed, or was never one of ours. */
export function unpack(text) {
  const no = () => { throw new Error('This is not a whole game.'); }; if (typeof text !== 'string' || text.length > 1200 || !/^[\w-]{12,}$/.test(text)) no();
  let b; try { b = [...atob(text.replace(/-/g, '+').replace(/_/g, '/'))].map(x => x.charCodeAt(0)); } catch { no(); }
  const last = b.pop(); if (b[0] !== VERSION || sum(b) !== last || b[1] > 31) no(); let i = 7, fen, c;
  if (b[1] & 16) { const n = b[i++]; if (!n || n > 100) no(); fen = String.fromCharCode(...b.slice(i, i + n)); i += n; }
  try { c = fen ? new Chess(fen) : new Chess(); } catch { no(); }
  if (fen) { const foe = c.turn() === 'w' ? 'b' : 'w', k = c.findPiece({ type: 'k', color: foe })[0]; if (!k || c.isAttacked(k, c.turn())) no(); } // nobody can be about to take a king
  const at = b.slice(i); if (!at.length || at.length > LONGEST) no(); const sans = [];
  for (const k of at) { const u = legal(c)[k]; if (!u) no(); sans.push(step(c, u).san); }
  // The board knows better than the link how a game ended.
  const mate = c.isCheckmate(), dead = c.isStalemate(), result = mate ? (c.turn() === 'w' ? '0-1' : '1-0') : dead ? '1/2-1/2' : RESULTS[b[1] & 3], said = ENDS[b[2]] ?? '', end = mate ? 'checkmate' : dead ? 'stalemate' : said === 'checkmate' || said === 'stalemate' ? '' : said;
  return { sans, fen: fen && c ? fen : undefined, result, end, me: SIDES[(b[1] >> 2) & 3] ?? null, we: elo(b[3] * 256 + b[4]) || undefined, be: elo(b[5] * 256 + b[6]) || undefined, last: c.fen() };
}
