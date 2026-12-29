// Things that have to be downloaded before play can go on, so that nobody is left looking at a board that does nothing.
import { useSyncExternalStore } from 'react';
export interface Task { what: string; /** From 0 to 1, when it is known. */ part: number | null; /** Set when it went wrong: what to say, and how to try again. */ failed?: { why: string; retry: () => void } }
let tasks: Task[] = []; const subs = new Set<() => void>(), tell = (t: Task[]) => { tasks = t; subs.forEach(f => f()); };
const swap = (a: Task, b: Task | null) => tell(tasks.flatMap(t => (t === a ? (b ? [b] : []) : [t])));
/** Runs a download, and says so on the page if it takes longer than a moment. */
export async function during<T>(what: string, job: (part: (p: number) => void) => Promise<T>): Promise<T> {
  let t: Task = { what, part: null }, shown = false, over = false; const h = setTimeout(() => { if (!over) { shown = true; tell([...tasks, t]); } }, 450);
  try { return await job(p => { const n = { ...t, part: p }; if (shown) swap(t, n); t = n; }); } finally { over = true; clearTimeout(h); if (shown) swap(t, null); }
}
/** Says that something failed, and waits until the player asks for another go or the connection comes back. */
export const stalled = (what: string, why: string) => new Promise<void>(go => { const t: Task = { what, part: null, failed: { why, retry: () => { window.removeEventListener('online', again); swap(t, null); go(); } } }, again = () => t.failed!.retry(); window.addEventListener('online', again); tell([...tasks, t]); });
export const useLoading = () => useSyncExternalStore(cb => { subs.add(cb); return () => { subs.delete(cb); }; }, () => tasks);
/** Reads a file to the end, reporting how much has arrived. Gives up when nothing has come for a while, which a plain fetch never does. */
export async function download(url: string, part: (p: number) => void, size = 0, quiet = 20000): Promise<void> {
  const stop = new AbortController(); let h = setTimeout(() => stop.abort(), quiet); const alive = () => { clearTimeout(h); h = setTimeout(() => stop.abort(), quiet); };
  try { const r = await fetch(url, { signal: stop.signal }); if (!r.ok) throw new Error(`Could not load ${url}`); const total = size || (r.headers.get('content-encoding') ? 0 : +(r.headers.get('content-length') ?? 0)), read = r.body?.getReader(); let n = 0; if (!read) { await r.arrayBuffer(); return; } for (;;) { const { done, value } = await read.read(); if (done) return; n += value.length; alive(); if (total) part(Math.min(1, n / total)); } } finally { clearTimeout(h); }
}
