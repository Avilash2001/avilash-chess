// The address of a public review: /review/shared?g=<the game>. The moves, how it ended and the ratings are in it. Names are not, unless the player says so.
import { pack, unpack } from '../../api/_game.js';
import { BOTS } from '../content/bots.ts';
import { plain } from './name.ts';
import type { Game } from './store.ts';
const bot = (n: string) => BOTS.some(b => b.name === n) || /^Engine \d+$/.test(n);
/** Null when the game cannot travel in a link: a variant, or longer than anybody would read. */
export function reviewPath(g: Game, names = false): string | null {
  if (g.variant) return null; const m = pack(g); if (!m) return null; const q = new URLSearchParams({ g: m });
  for (const [k, n] of [['w', g.white], ['b', g.black]]) if (names || (g.mode !== 'import' && bot(n))) { const p = plain(n); if (p) q.set(k, p); }
  return `/review/shared?${q}`;
}
/** The game in a link, dressed as one of our own so that every part of the review understands it. Throws when the link is broken. */
export function readGame(q: URLSearchParams): Game { const { last: _, ...m } = unpack(q.get('g') ?? ''); return { ...m, id: 'shared', date: Date.now(), mode: 'analysis', white: plain(q.get('w') ?? '') || 'White', black: plain(q.get('b') ?? '') || 'Black', tc: '' }; }
