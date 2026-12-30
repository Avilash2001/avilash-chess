// A friend's profile as it came from the server. Players write their own progress, so nothing in it is taken on trust: whatever does not fit is left out.
import { repair } from './store';
import type { Game, State } from './store';
import { plain } from './name';
export interface Player { handle: string; name: string; online: boolean; shared: boolean; state: State; games: Game[] }
type Bag = Record<string, unknown>;
const bag = (x: unknown): Bag => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Bag) : {}), num = (x: unknown, or = 0) => (typeof x === 'number' && Number.isFinite(x) ? x : or), words = (x: unknown, n = 60) => (typeof x === 'string' ? x.slice(0, n) : undefined);
const each = <T,>(x: unknown, f: (v: unknown) => T): Record<string, T> => Object.fromEntries(Object.entries(bag(x)).map(([k, v]) => [k, f(v)]));
const RESULTS = ['1-0', '0-1', '1/2-1/2', '*'], MODES = ['bot', 'coach', 'friend', 'variant', 'import', 'analysis'];
function game(x: unknown): Game | null {
  const g = bag(x), sans = Array.isArray(g.sans) ? g.sans.filter((s): s is string => typeof s === 'string' && s.length < 12) : []; if (typeof g.id !== 'string' || !RESULTS.includes(g.result as string) || !MODES.includes(g.mode as string)) return null;
  const side = (s: unknown) => { const b = bag(s); return { acc: num(b.acc), est: 0, counts: { brilliant: num(bag(b.counts).brilliant) }, phases: {} }; }, r = bag(g.review), rated = (v: unknown) => (typeof v === 'number' ? num(v) || undefined : undefined);
  return { id: g.id, date: num(g.date), mode: g.mode as Game['mode'], white: plain(words(g.white) ?? '') || 'White', black: plain(words(g.black) ?? '') || 'Black', we: rated(g.we), be: rated(g.be), me: g.me === 'w' || g.me === 'b' ? g.me : null, result: g.result as Game['result'], end: words(g.end) ?? '', tc: words(g.tc, 12) ?? '', sans, fen: words(g.fen, 120), variant: words(g.variant, 20), eco: words(g.eco, 4), opening: words(g.opening, 120), review: r.w && r.b ? { moves: [], key: [], depth: 0, w: side(r.w), b: side(r.b) } : undefined };
}
export function readPlayer(raw: unknown): Player | null {
  const d = bag(raw), s = bag(d.state), blank = repair({ v: 2 }); if (typeof d.handle !== 'string') return null; const three = (v: unknown) => (Array.isArray(v) ? [num(v[0]), num(v[1]), num(v[2])] : [0, 0, 0]) as [number, number, number], ivl = (v: unknown) => ({ due: 0, ivl: num(v), ease: 0, lapses: 0 });
  for (const k in blank.ratings) { const r = bag(bag(s.ratings)[k]); if (typeof r.r === 'number') blank.ratings[k as keyof State['ratings']] = { r: Math.round(num(r.r, 800)), n: num(r.n), hist: (Array.isArray(r.hist) ? r.hist : []).filter(h => Array.isArray(h) && Number.isFinite(h[0]) && Number.isFinite(h[1])) as [number, number][] }; }
  const state: State = { ...blank, solved: num(s.solved), streakBest: num(s.streakBest), rush: each(s.rush, v => num(v)), days: each(s.days, v => num(v)), bots: each(s.bots, three), lessons: each(s.lessons, v => num(v)), drills: each(s.drills, v => num(v)), reps: each(s.reps, v => ivl(bag(v).ivl)), mistakes: (Array.isArray(s.mistakes) ? s.mistakes : []).map((m, i) => ({ id: String(i), fen: '', best: '', pv: [], played: '', text: '', game: '', srs: ivl(bag(bag(m).srs).ivl) })) };
  return { handle: d.handle, name: plain(words(d.name) ?? '') || d.handle, online: !!d.online, shared: !!d.shared, state, games: (Array.isArray(d.games) ? d.games : []).map(game).filter((g): g is Game => !!g) };
}
