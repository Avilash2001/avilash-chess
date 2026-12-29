import { useSyncExternalStore } from 'react';
import type { Review } from './review';
export interface Settings { name: string; appearance: 'dark' | 'light'; board: string; pieces: string; sound: boolean; volume: number; anim: number; dests: boolean; coords: boolean; premove: boolean; autoQueen: boolean; voice: boolean; pack: 'wood' | 'marble' | 'arcade'; haptics: boolean; sass: boolean; confirmResign: boolean; depth: number; goal: number; goalDate: string; chesscom: string; lichess: string }
export type Pool = 'bullet' | 'blitz' | 'rapid' | 'classical' | 'variant' | 'puzzle';
export interface RatingState { r: number; n: number; hist: [number, number][] }
export interface Game { id: string; date: number; mode: 'bot' | 'coach' | 'friend' | 'variant' | 'import' | 'analysis'; white: string; black: string; we?: number; be?: number; me: 'w' | 'b' | null; result: '1-0' | '0-1' | '1/2-1/2' | '*'; end: string; tc: string; sans: string[]; clocks?: number[]; fen?: string; variant?: string; source?: string; ref?: string; eco?: string; opening?: string; review?: Review; delta?: number; starred?: boolean }
export interface SRS { due: number; ivl: number; ease: number; lapses: number }
export interface Mistake { id: string; fen: string; best: string; pv: string[]; played: string; text: string; game: string; srs: SRS }
export interface State { settings: Settings; ratings: Record<Pool, RatingState>; seen: string[]; themes: Record<string, [number, number]>; streakBest: number; rush: Record<string, number>; solved: number; failed: number; daily: Record<string, boolean>; lessons: Record<string, number>; drills: Record<string, number>; vision: Record<string, number>; solo: number; bots: Record<string, [number, number, number]>; days: Record<string, number>; reps: Record<string, SRS>; myLines: { id: string; name: string; side: 'w' | 'b'; sans: string[] }[]; mistakes: Mistake[]; badges: Record<string, number>; guess: Record<string, number> }
const R = (): RatingState => ({ r: 800, n: 0, hist: [] });
export const DEFAULTS: State = {
  settings: { name: 'Avilash', appearance: 'dark', board: 'slate', pieces: 'cburnett', sound: true, volume: 0.6, anim: 180, dests: true, coords: true, premove: true, autoQueen: false, voice: false, pack: 'wood', haptics: true, sass: true, confirmResign: true, depth: 14, goal: 1500, goalDate: '2027-12-31', chesscom: '', lichess: '' },
  ratings: { bullet: R(), blitz: R(), rapid: R(), classical: R(), variant: R(), puzzle: R() }, seen: [], themes: {}, streakBest: 0, rush: {}, solved: 0, failed: 0, daily: {}, lessons: {}, drills: {}, vision: {}, solo: 0, bots: {}, days: {}, reps: {}, myLines: [], mistakes: [], badges: {}, guess: {},
};
const KEY = 'open-file-v1';
// Someone arriving through an invite link is a visitor, not the owner of the site.
if (!localStorage.getItem(KEY) && /^\/(friend|puzzles\/battle)\/\w/.test(location.pathname)) DEFAULTS.settings.name = 'Guest';
function load(): State { try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); return { ...structuredClone(DEFAULTS), ...s, settings: { ...DEFAULTS.settings, ...s.settings }, ratings: { ...structuredClone(DEFAULTS.ratings), ...s.ratings } }; } catch { return structuredClone(DEFAULTS); } }
let state = load(); const subs = new Set<() => void>(); let timer = 0;
const flush = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { console.warn('Could not save progress: browser storage is full or blocked.'); } };
export const get = () => state;
export function update(f: (s: State) => Partial<State>) { state = { ...state, ...f(state) }; subs.forEach(s => s()); clearTimeout(timer); timer = window.setTimeout(flush, 150); }
window.addEventListener('pagehide', flush);
export const useStore = <T,>(sel: (s: State) => T): T => useSyncExternalStore(cb => { subs.add(cb); return () => { subs.delete(cb); }; }, () => sel(state));
export const setSetting = (p: Partial<Settings>) => update(s => ({ settings: { ...s.settings, ...p } }));
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const active = (n = 1) => update(s => ({ days: { ...s.days, [today()]: (s.days[today()] ?? 0) + n } }));
export function dayStreak(days: Record<string, number>): number { const d = new Date(); let n = 0; if (!days[today(d)]) d.setDate(d.getDate() - 1); while (days[today(d)]) { n++; d.setDate(d.getDate() - 1); } return n; }
/** Elo with a larger step while the rating is still settling. Returns the change. */
export function rate(pool: Pool, opp: number, score: number): number {
  const c = state.ratings[pool], k = c.n < 10 ? 64 : c.n < 30 ? 36 : 20, d = Math.round(k * (score - 1 / (1 + 10 ** ((opp - c.r) / 400)))), r = Math.max(100, c.r + d);
  update(s => ({ ratings: { ...s.ratings, [pool]: { r, n: c.n + 1, hist: [...c.hist, [Date.now(), r] as [number, number]].slice(-500) } } })); return r - c.r;
}
export const srsNew = (): SRS => ({ due: Date.now(), ivl: 0, ease: 2.3, lapses: 0 });
export function srsNext(s: SRS, ok: boolean): SRS { if (!ok) return { due: Date.now() + 6e5, ivl: 0, ease: Math.max(1.4, s.ease - 0.2), lapses: s.lapses + 1 }; const ivl = s.ivl === 0 ? 1 : s.ivl === 1 ? 3 : Math.round(s.ivl * s.ease); return { ...s, ivl, due: Date.now() + ivl * 864e5 }; }
// ---- games live in IndexedDB: they outgrow localStorage quickly ----
let games: Game[] = [], ready = false; const gsubs = new Set<() => void>(); const ping = () => gsubs.forEach(f => f());
const db = new Promise<IDBDatabase | null>(res => { try { const r = indexedDB.open('open-file', 1); r.onupgradeneeded = () => r.result.createObjectStore('games', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => res(null); } catch { res(null); } });
export const gamesLoaded = db.then(d => new Promise<void>(res => { const done = () => { ready = true; ping(); res(); }; if (!d) return done(); const q = d.transaction('games').objectStore('games').getAll(); q.onsuccess = () => { const have = new Set(games.map(g => g.id)); games = [...games, ...(q.result as Game[]).filter(g => !have.has(g.id))].sort((a, b) => b.date - a.date); done(); }; q.onerror = done; }));
export const useGames = () => useSyncExternalStore(cb => { gsubs.add(cb); return () => { gsubs.delete(cb); }; }, () => games);
export const useGamesReady = () => useSyncExternalStore(cb => { gsubs.add(cb); return () => { gsubs.delete(cb); }; }, () => ready);
export const getGames = () => games;
export async function saveGames(gs: Game[]) { const m = new Map(games.map(g => [g.id, g])); gs.forEach(g => m.set(g.id, g)); games = [...m.values()].sort((a, b) => b.date - a.date); ping(); const d = await db; if (d) { const t = d.transaction('games', 'readwrite').objectStore('games'); gs.forEach(g => t.put(g)); } }
export async function deleteGame(id: string) { games = games.filter(g => g.id !== id); ping(); const d = await db; d?.transaction('games', 'readwrite').objectStore('games').delete(id); }
export const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
export const exportAll = async () => { await gamesLoaded; return JSON.stringify({ app: 'open-file', version: 1, state, games }); };
export async function importAll(text: string) { const d = JSON.parse(text); if (d.app !== 'open-file' || !d.state) throw new Error('This is not an Open File backup.'); state = { ...structuredClone(DEFAULTS), ...d.state }; subs.forEach(s => s()); flush(); await saveGames(d.games ?? []); }
export async function resetAll() { state = structuredClone(DEFAULTS); subs.forEach(s => s()); flush(); games = []; ping(); const d = await db; d?.transaction('games', 'readwrite').objectStore('games').clear(); }
