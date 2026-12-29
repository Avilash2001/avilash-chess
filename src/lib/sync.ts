// Keeps one device and one account in step. Knows nothing about Supabase or the browser, so it can be tested on its own.
import type { Game, State } from './store.ts';
import { mergeState } from './merge.ts';
/** What this device remembers about its last conversation with the account. */
export interface Meta { uid: string; rev: number; dirty: boolean; games: string[]; gone: string[]; cursor: string; known: Record<string, string> }
export const newMeta = (uid: string): Meta => ({ uid, rev: 0, dirty: true, games: [], gone: [], cursor: '', known: {} });
export interface Remote {
  /** Revision of the saved progress, or null when the account is empty. */
  rev(): Promise<number | null>;
  read(): Promise<{ rev: number; state: State } | null>;
  /** Saves on top of `rev` (0 for the first save). Null means another device got there first. */
  write(state: State, rev: number): Promise<number | null>;
  changes(since: string): Promise<{ id: string; at: string }[]>;
  fetch(ids: string[]): Promise<{ id: string; data: Game | null }[]>;
  /** Null data marks a deleted game. Returns the server's timestamp for each row it accepted. */
  put(rows: { id: string; data: Game | null }[]): Promise<{ id: string; at: string }[]>;
}
export interface Local { state(): State; setState(s: State): void; game(id: string): Game | undefined; applyGames(put: Game[], drop: string[]): void; saveMeta(): void }
const OVERLAP = 60_000, back = (iso: string, ms: number) => (iso ? new Date(Date.parse(iso) - ms).toISOString() : '');
const chunks = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
export const pending = (m: Meta) => m.dirty || m.games.length > 0 || m.gone.length > 0;

async function syncState(m: Meta, l: Local, r: Remote) {
  for (let tries = 0; tries < 5; tries++) {
    const rev = await r.rev();
    if (rev !== null && rev !== m.rev) {
      const theirs = await r.read(); if (!theirs) continue;
      if (m.rev === 0) { // first time this device meets the account: keep both, but the account's settings win
        const mine = l.state(), s = mergeState(theirs.state, mine); l.setState({ ...s, settings: { ...s.settings, name: s.settings.name || mine.settings.name } }); m.dirty = true;
      } else l.setState(m.dirty ? mergeState(l.state(), theirs.state) : theirs.state);
      m.rev = theirs.rev; l.saveMeta();
    }
    if (rev !== null && !m.dirty) return;
    const sent = l.state(), next = await r.write(sent, rev === null ? 0 : m.rev);
    if (next !== null) { m.rev = next; m.dirty = l.state() !== sent; l.saveMeta(); return; }
  }
  throw new Error('Another device is saving at the same time.');
}
async function syncGames(m: Meta, l: Local, r: Remote) {
  const seen = await r.changes(back(m.cursor, OVERLAP)), want = seen.filter(c => m.known[c.id] !== c.at && !m.games.includes(c.id) && !m.gone.includes(c.id));
  for (const part of chunks(want, 40)) {
    const got = await r.fetch(part.map(c => c.id)), fresh = got.filter(g => !m.games.includes(g.id) && !m.gone.includes(g.id));
    l.applyGames(fresh.flatMap(g => (g.data ? [g.data] : [])), fresh.filter(g => !g.data).map(g => g.id));
    for (const c of part) m.known[c.id] = c.at;
  }
  if (seen.length) m.cursor = seen[seen.length - 1].at;
  l.saveMeta();
  const rows = [...m.gone.map(id => ({ id, data: null })), ...m.games.flatMap(id => { const g = l.game(id); return g ? [{ id, data: g as Game | null }] : []; })];
  m.games = m.games.filter(id => l.game(id));
  for (const part of chunks(rows, 40)) {
    const done = await r.put(part); for (const d of done) m.known[d.id] = d.at;
    // A game that changed while it was being sent stays on the list.
    const sent = new Map(part.map(p => [p.id, p.data])); m.gone = m.gone.filter(id => !(sent.has(id) && sent.get(id) === null)); m.games = m.games.filter(id => !sent.has(id) || sent.get(id) !== l.game(id)); l.saveMeta();
  }
  const old = back(m.cursor, 2 * OVERLAP); for (const id in m.known) if (Date.parse(m.known[id]) < Date.parse(old)) delete m.known[id];
  l.saveMeta();
}
export async function syncOnce(m: Meta, l: Local, r: Remote) { await syncState(m, l, r); await syncGames(m, l, r); }
