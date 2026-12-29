// The daily climb: five puzzles, each steeper than the last, the same for everybody at the same moment. The day is the UTC one.
// What a player did is one short word per step, kept under the date in `daily`, next to the plain true and false from when the day had a single puzzle:
//   "1a 2a 1b x"  solved first try; solved on the second; solved with a hint; came off here
//   "1a ~1a"      one step done, and one wrong try so far on the next
//   "+ 1a"        one step done, on a day that already had an old result. The plus goes once the climb is over
export const STEPS = 5, TRIES = 3;
/** Rating each step starts from. The first should be within reach of somebody who has just learned the moves. */
const FROM = [700, 1100, 1500, 1800, 2100], FIRST = Date.UTC(2026, 11, 28), DAY = 864e5, HINTS = 'abc';
export const utcDay = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
export const numberOf = (day: string) => Math.round((Date.parse(day) - FIRST) / DAY);
export const untilNext = (now = Date.now()) => DAY - (now % DAY);
/** Which file a step comes from, and which puzzle in it: the `nth`, counted round and round. Long strides through the file look random, and nothing comes back until all of it has been used, which takes about eight years. */
export function placeOf(day: string, step: number): { band: number; nth: number } { const n = Math.abs(numberOf(day)); return { band: FROM[step] + (n % 2) * 100, nth: (n >> 1) * 7919 + step * 101 }; }

export interface Step { /** Attempts it took, 1 to 3. Zero for the step where the player came off. */ tries: number; hints: number }
export interface Climb { steps: Step[]; /** Wrong tries and hints so far on the step being tried. */ wrong: number; hints: number }
export type Day = boolean | string | undefined;
const bare = (v: string) => v.replace(/^\+ ?/, '');
export function read(v: Day): Climb {
  const c: Climb = { steps: [], wrong: 0, hints: 0 }; if (typeof v !== 'string') return c;
  for (const w of bare(v).split(' ')) { const m = /^(~?)([0-3x])([abc]?)$/.exec(w); if (!m || c.steps.length >= STEPS || fell(c)) break; const hints = Math.max(0, HINTS.indexOf(m[3] || 'a')); if (m[1]) { c.wrong = Math.min(TRIES - 1, +m[2] || 0); c.hints = hints; break; } c.steps.push({ tries: m[2] === 'x' ? 0 : Math.max(1, +m[2]), hints }); }
  return c;
}
export const write = (c: Climb) => [...c.steps.map(s => (s.tries ? s.tries + HINTS[s.hints] : 'x')), ...(over(c) || (!c.wrong && !c.hints) ? [] : [`~${c.wrong}${HINTS[c.hints]}`])].join(' ');
export const fell = (c: Climb) => c.steps.some(s => !s.tries);
export const over = (c: Climb) => c.steps.length >= STEPS || fell(c);
/** How many steps were climbed. */
export const height = (c: Climb) => c.steps.filter(s => s.tries).length;
/** Whether a day counts. A single puzzle from before the climb does, solved or not: the player turned up. */
export const done = (v: Day) => (typeof v === 'string' ? over(read(v)) : v !== undefined);
/** Whether a day had already been earned by the single puzzle there used to be. */
const earned = (v: Day) => (typeof v === 'string' ? v[0] === '+' : v !== undefined), onTop = (v: string, old: boolean) => (old && !done(v) ? `+ ${bare(v)}` : bare(v));
/** What to keep for a day whose climb has moved on. */
export const stored = (was: Day, c: Climb) => onTop(write(c), earned(was));
export function climbStreak(daily: Record<string, boolean | string>, day = utcDay()): number { const counts = (d: string) => done(daily[d]) || earned(daily[d]); let t = Date.parse(day), n = 0; if (!counts(day)) t -= DAY; while (counts(utcDay(t))) { n++; t -= DAY; } return n; }
/** Two devices, one day: whoever got further. Gives the same answer whichever way round it is asked. */
export function further(a: boolean | string, b: boolean | string): boolean | string {
  if (typeof a !== 'string' && typeof b !== 'string') return a || b;
  return onTop(typeof a !== 'string' ? (b as string) : typeof b !== 'string' ? a : better(bare(a), bare(b)), earned(a) || earned(b));
}
function better(a: string, b: string): string {
  const rank = (v: string) => { const c = read(v); return [height(c), +over(c), -c.steps.reduce((n, s) => n + s.hints, 0), -c.steps.reduce((n, s) => n + s.tries, 0), c.wrong]; }, x = rank(a), y = rank(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] > y[i] ? a : b; return a < b ? a : b;
}
export type Mark = 'clean' | 'tries' | 'hint' | 'fell' | 'none';
export const markOf = (s?: Step): Mark => (!s ? 'none' : !s.tries ? 'fell' : s.hints ? 'hint' : s.tries > 1 ? 'tries' : 'clean');
const SHOW: Record<Mark, string> = { clean: '⭐', tries: '✅', hint: '💡', fell: '❌', none: '➖' };
/** One mark a step. Says how it went and nothing about how it was done. */
export const row = (c: Climb) => Array.from({ length: STEPS }, (_, i) => SHOW[markOf(c.steps[i])]).join('');
