import { openings, epd } from './data';
import { reviewGame } from './review';
import { get, saveGames, srsNew, update } from './store';
import type { Game } from './store';
import { Chess } from 'chess.js';
/** Reviews a game and gives it back, keeping nothing. */
export async function workOut(g: Game, onP: (p: number) => void, cancelled: () => boolean, depth = get().settings.depth): Promise<(Game & { review: NonNullable<Game['review']> }) | null> {
  const o = await openings().catch(() => null), r = await reviewGame(g.sans, g.fen, depth, f => (g.fen ? undefined : o?.names[epd(f)]?.[1]), onP, cancelled, { w: g.we, b: g.be }); if (!r) return null;
  let op = { eco: g.eco, opening: g.opening }; if (!g.fen && !g.opening && o) { const c = new Chess(); for (const s of g.sans.slice(0, 36)) { c.move(s); const h = o.names[epd(c.fen())]; if (h) op = { eco: h[0], opening: h[1] }; } }
  return { ...g, ...op, review: r };
}
export async function runReview(g: Game, onP: (p: number) => void, cancelled: () => boolean, depth = get().settings.depth): Promise<Game | null> {
  const out = await workOut(g, onP, cancelled, depth); if (!out) return null; const r = out.review; await saveGames([out]);
  if (g.me) { const c = g.fen ? new Chess(g.fen) : new Chess(), add: ReturnType<typeof get>['mistakes'] = []; g.sans.forEach((s, i) => { const fen = c.fen(), m = r.moves[i]; if (c.turn() === g.me && ['blunder', 'mistake', 'miss'].includes(m.cls) && m.best) add.push({ id: `${g.id}-${i}`, fen, best: m.best, pv: m.pv, played: s, text: m.text, game: g.id, srs: srsNew() }); c.move(s); }); update(s => { const have = new Set(s.mistakes.map(m => m.id)); return { mistakes: [...s.mistakes, ...add.filter(m => !have.has(m.id))].slice(-400) }; }); }
  return out;
}
