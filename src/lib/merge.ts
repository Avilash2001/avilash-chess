// Joins two copies of the same player's progress, for when two devices both moved on since they last spoke.
// Every rule gives the same answer when run twice, so merging again never counts anything double.
import { further } from './daily.ts';
import type { SRS, State } from './store.ts';
type Rec<T> = Record<string, T>;
const join = <T,>(a: Rec<T> = {}, b: Rec<T> = {}, pick: (x: T, y: T) => T): Rec<T> => { const out: Rec<T> = { ...b, ...a }; for (const k in a) if (k in b) out[k] = pick(a[k], b[k]); return out; };
const most = (x: number, y: number) => Math.max(x, y), least = (x: number, y: number) => Math.min(x, y);
const each = <T extends number[]>(x: T, y: T) => x.map((v, i) => Math.max(v, y[i] ?? 0)) as T;
const later = (x: SRS, y: SRS) => (y.due > x.due ? y : x);
/** `a` is the newer copy: it wins wherever the two cannot both be kept. */
export function mergeState(a: State, b: State): State {
  const ids = new Set(a.mistakes.map(m => m.id)), lines = new Set(a.myLines.map(l => l.id)), theirs = new Map(b.mistakes.map(m => [m.id, m]));
  return {
    settings: a.settings,
    ratings: join(a.ratings, b.ratings, (x, y) => (y.n > x.n ? y : x)) as State['ratings'],
    seen: [...new Set([...b.seen, ...a.seen])].slice(-12000),
    themes: join(a.themes, b.themes, each), bots: join(a.bots, b.bots, each),
    solved: most(a.solved, b.solved), failed: most(a.failed, b.failed), streakBest: most(a.streakBest, b.streakBest), solo: most(a.solo, b.solo),
    rush: join(a.rush, b.rush, most), vision: join(a.vision, b.vision, most), guess: join(a.guess, b.guess, most), days: join(a.days, b.days, most), badges: join(a.badges, b.badges, most),
    lessons: join(a.lessons, b.lessons, least), // when it was first finished
    notation: join(a.notation, b.notation, least),
    drills: join(a.drills, b.drills, least), // fewest moves needed
    daily: join(a.daily, b.daily, further),
    reps: join(a.reps, b.reps, later),
    myLines: [...a.myLines, ...b.myLines.filter(l => !lines.has(l.id))],
    v: a.v, mistakes: [...a.mistakes.map(m => { const o = theirs.get(m.id); return o ? { ...m, srs: later(m.srs, o.srs) } : m; }), ...b.mistakes.filter(m => !ids.has(m.id))],
  };
}
