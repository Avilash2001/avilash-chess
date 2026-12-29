import { Chess } from 'chess.js';
import { during } from './loading';
import { placeOf } from './daily';
import { get } from './store';
export const epd = (fen: string) => fen.split(' ').slice(0, 4).join(' ');
const cache: Record<string, Promise<any>> = {};
const json = (u: string, what = 'Fetching puzzles…') => (cache[u] ??= during(what, () => fetch(u).then(r => { if (!r.ok) throw new Error(`Could not load ${u}`); return r.json(); })).catch(e => { delete cache[u]; throw e; }));
export interface Openings { names: Record<string, [string, string]>; list: [string, string, string][] }
export const openings = (): Promise<Openings> => json('/data/openings.json', 'Fetching the opening names…');
export type Stat = [string, number, number, number];
export const explorer = (): Promise<{ games: number; positions: Record<string, Stat[]> }> => json('/data/explorer.json', 'Fetching the opening book…');
export async function openingOf(sans: string[]): Promise<{ eco: string; name: string } | null> { const o = await openings(), c = new Chess(); let hit: [string, string] | null = null; for (const s of sans.slice(0, 36)) { try { c.move(s); } catch { break; } hit = o.names[epd(c.fen())] ?? hit; } return hit ? { eco: hit[0], name: hit[1] } : null; }
export interface Puzzle { id: string; fen: string; moves: string[]; rating: number; themes: string[] }
const toP = (a: any[]): Puzzle => ({ id: a[0], fen: a[1], moves: a[2].split(' '), rating: a[3], themes: a[4].split(' ') });
export const band = async (r: number): Promise<any[]> => json(`/data/puzzles/${Math.max(400, Math.min(2800, Math.floor(r / 100) * 100))}.json`);
export async function pick(target: number, theme?: string, skip: Set<string> = new Set()): Promise<Puzzle | null> {
  const seen = new Set([...get().seen, ...skip]); let fallback: any[] | null = null;
  for (const d of [0, 100, -100, 200, -200, 300, -300, 500, -500, 700, -700, 900, -900, 1100, 1300, 1500]) {
    const r = target + d; if (r < 400 || r >= 2900) continue; let l = await band(r); if (theme) l = l.filter(p => p[4].split(' ').includes(theme)); if (!l.length) continue;
    const f = l.filter(p => !seen.has(p[0])); if (f.length) { const near = f.sort((a, b) => Math.abs(a[3] - target) - Math.abs(b[3] - target)).slice(0, 60); return toP(near[Math.floor(Math.random() * near.length)]); } fallback ??= l;
  }
  return fallback ? toP(fallback[Math.floor(Math.random() * fallback.length)]) : null;
}
export async function byId(id: string, rating: number) { const l = await band(rating); const p = l.find(x => x[0] === id); return p ? toP(p) : null; }
/** Deterministic, so the same date or room code gives everyone the same puzzles. */
export function rng(seed: string) { let h = 1779033703; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 3432918353), h = (h << 13) | (h >>> 19); return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
/** One step of a day's climb. Only one small file each, so the home page can show the first without fetching the rest. */
export async function climbStep(day: string, step: number): Promise<Puzzle> { const { band: b, nth } = placeOf(day, step), l = await band(b); return toP(l[nth % l.length]); }
export async function ladder(seed: string, n = 80, from = 500): Promise<Puzzle[]> {
  const need = [...new Set(Array.from({ length: n }, (_, i) => Math.floor((from + i * 28) / 100)))]; let got = 0; // all at once: one after another takes a phone several seconds
  await during('Fetching puzzles…', part => Promise.all(need.map(b => band(b * 100).then(() => part(++got / need.length))))); const r = rng(seed), out: Puzzle[] = []; for (let i = 0; i < n; i++) { const l = await band(from + i * 28); out.push(toP(l[Math.floor(r() * l.length)])); } return out;
}
export const themeIndex = (): Promise<{ bands: Record<string, number>; themes: Record<string, number> }> => json('/data/puzzles/index.json');
export const themeName = (t: string) => { const m = t.match(/^mateIn(\d)$/); return m ? `Mate in ${m[1]}` : t.replace(/([A-Z])/g, ' $1').toLowerCase().replace(/^./, c => c.toUpperCase()); };
