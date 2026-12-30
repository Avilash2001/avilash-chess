// Optional accounts. Nothing here runs, loads or contacts a server until someone signs in or opens the sign-in form.
import { useSyncExternalStore } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { applyGames, clearLocal, gamesLoaded, get, getGames, onLocalChange, replaceState, repair, setSetting } from './store';
import { local as kept } from './keep';
import { nameFromEmail } from './name';
import type { Game, State } from './store';
import { newMeta, pending, syncOnce } from './sync';
import type { Meta, Remote } from './sync';
// The publishable key is meant to be public. Row level security is what keeps players apart.
const URL = import.meta.env.VITE_SUPABASE_URL ?? 'https://akbewrzcdxtknkucjszw.supabase.co', KEY = import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_V3OcJGTfweQBKQEBgt11aA_JAzbElv7';
const AUTH = 'kingside-auth', META = 'kingside-sync';
export interface Account { email: string | null; status: 'guest' | 'starting' | 'saving' | 'saved' | 'waiting'; note: string; /** Set when a nameless account was just given a name without the player watching. */ named: string }
let acc: Account = { email: null, status: kept.getItem(AUTH) ? 'starting' : 'guest', note: '', named: '' }; const subs = new Set<() => void>();
const set = (p: Partial<Account>) => { acc = { ...acc, ...p }; subs.forEach(f => f()); };
export const watchAccount = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useAccount = () => useSyncExternalStore(watchAccount, () => acc);

let made: Promise<SupabaseClient> | null = null;
/** For src/lib/friends.ts, and only once somebody has signed in. */
export const client = () => (made ??= import('@supabase/supabase-js').then(m => m.createClient(URL, KEY, { auth: { storageKey: AUTH, detectSessionInUrl: false } })).catch(e => { made = null; throw e; }));
let meta: Meta | null = (() => { try { return JSON.parse(kept.getItem(META) || 'null'); } catch { return null; } })();
/** Whose account this is, once it has been joined. */
export const whose = () => (acc.email && meta ? meta.uid : '');
const saveMeta = () => { if (meta) kept.setItem(META, JSON.stringify(meta)); else kept.removeItem(META); };

const remote = (c: SupabaseClient, uid: string): Remote => {
  const ok = <T,>(r: { data: T; error: { message: string; code?: string } | null }) => { if (r.error) throw Object.assign(new Error(r.error.message), { code: r.error.code }); return r.data; };
  const put: Remote['put'] = async rows => {
    try { return (ok(await c.from('games').upsert(rows.map(r => ({ ...r, user_id: uid })), { onConflict: 'user_id,id' }).select('id,updated_at')) ?? []).map(r => ({ id: r.id as string, at: r.updated_at as string })); }
    catch (e) { if ((e as { code?: string }).code !== '23514') throw e; if (rows.length === 1) return []; return [...await put(rows.slice(0, rows.length >> 1)), ...await put(rows.slice(rows.length >> 1))]; } // one oversized game must not hold up the rest
  };
  return {
    rev: async () => (ok(await c.from('progress').select('rev').maybeSingle()) as { rev: number } | null)?.rev ?? null,
    read: async () => { const r = ok(await c.from('progress').select('rev,state').maybeSingle()) as { rev: number; state: State } | null; return r && { rev: r.rev, state: repair(r.state) }; },
    write: async (state, rev) => {
      if (rev) return (ok(await c.from('progress').update({ state }).eq('user_id', uid).eq('rev', rev).select('rev').maybeSingle()) as { rev: number } | null)?.rev ?? null;
      const r = await c.from('progress').insert({ user_id: uid, state }).select('rev').single(); return r.error?.code === '23505' ? null : (ok(r) as { rev: number }).rev;
    },
    changes: async since => { const out: { id: string; at: string }[] = []; for (;;) { let q = c.from('games').select('id,updated_at').order('updated_at').order('id').range(out.length, out.length + 999); if (since) q = q.gt('updated_at', since); const d = ok(await q) ?? []; out.push(...d.map(r => ({ id: r.id as string, at: r.updated_at as string }))); if (d.length < 1000) return out; } },
    fetch: async ids => (ok(await c.from('games').select('id,data').in('id', ids)) ?? []) as { id: string; data: Game | null }[],
    put,
  };
};
const local = { state: get, setState: replaceState, game: (id: string) => getGames().find(g => g.id === id), applyGames, saveMeta };

let running: Promise<boolean> | null = null, again = false, timer = 0, first = 0;
/** Resolves to true when everything on this device is safely in the account. */
function sync(): Promise<boolean> {
  if (running) { again = true; return running; }
  return (running = (async () => {
    try {
      const c = await client(); do { again = false; if (!meta) return false; set({ status: 'saving' }); await gamesLoaded; const m = meta; await syncOnce(m, local, remote(c, m.uid)); if (meta !== m) return false; } while (again || (meta && pending(meta)));
      set({ status: 'saved', note: '' }); return true;
    } catch (e) { if (meta) set({ status: 'waiting', note: /reached its limit/.test((e as Error).message) ? (e as Error).message : 'Your account cannot be reached. Progress is safe on this device and will be saved when the connection returns.' }); return false; } finally { running = null; }
  })());
}
const soon = () => { if (!meta) return; const now = Date.now(); first ||= now; clearTimeout(timer); timer = window.setTimeout(() => { first = 0; void sync(); }, Math.max(0, Math.min(4000, first + 30000 - now))); };
onLocalChange({
  state: () => { if (meta) { meta.dirty = true; saveMeta(); soon(); } },
  games: ids => { if (meta) { meta.games = [...new Set([...meta.games, ...ids])]; meta.gone = meta.gone.filter(i => !ids.includes(i)); saveMeta(); soon(); } },
  gone: ids => { if (meta) { meta.gone = [...new Set([...meta.gone, ...ids])]; meta.games = meta.games.filter(i => !ids.includes(i)); saveMeta(); soon(); } },
});
const wake = () => { if (meta && acc.email) void sync(); };
window.addEventListener('online', wake); document.addEventListener('visibilitychange', wake);

/** Joins this device to an account. Returns the name it had to make up, if the player had none anywhere. */
async function link(uid: string, email: string): Promise<string> {
  await gamesLoaded;
  if (meta?.uid !== uid) { const other = !!meta; meta = null; if (other) await clearLocal(); meta = newMeta(uid); meta.games = getGames().slice(0, 2500).map(g => g.id); saveMeta(); }
  set({ email, status: 'saving', note: '' });
  // Only once the account has answered: a name may be waiting there, and must not be written over.
  if (!(await sync()) || get().settings.name) return ''; const name = nameFromEmail(email); setSetting({ name }); void sync(); return name;
}
const plain = (e: { message: string; code?: string; status?: number }) => {
  const by: Record<string, string> = { invalid_credentials: 'That email and password do not match an account.', user_already_exists: 'There is already an account with that email. Sign in instead.', email_exists: 'There is already an account with that email. Sign in instead.', weak_password: 'Choose a longer or less common password.', email_address_invalid: 'That email address does not look right.', validation_failed: 'That email address does not look right.', over_request_rate_limit: 'Too many attempts. Wait a minute and try again.', same_password: 'That is already your password.', signup_disabled: 'New accounts are closed at the moment.' };
  return new Error((e.code && by[e.code]) || (!e.status || e.status >= 500 ? 'The account service could not be reached. Everything still works without it, so try again later.' : e.message));
};
const reach = () => client().catch(() => { throw plain({ message: '' }); });
export async function enter(kind: 'in' | 'up', email: string, password: string) {
  const c = await reach(), { data, error } = kind === 'up' ? await c.auth.signUp({ email, password }) : await c.auth.signInWithPassword({ email, password });
  if (error) throw plain(error); if (!data.session || !data.user) throw new Error('Check your inbox to confirm your email, then sign in.');
  return link(data.user.id, data.user.email ?? email);
}
/** Leaves nothing personal on the device. Returns false, and changes nothing, when unsaved progress would be lost. */
export async function leave(force = false): Promise<boolean> {
  if (!(await sync()) && !force) return false;
  const c = await reach(); await Promise.race([c.rpc('bye'), new Promise(ok => setTimeout(ok, 1500))]); clearTimeout(timer); meta = null; saveMeta(); await c.auth.signOut({ scope: 'local' }); await clearLocal(); set({ email: null, status: 'guest', note: '' }); return true;
}
/** Told to the server as a page closes, when there is no time left to wait for an answer. */
export const parting = (token: string) => { try { void fetch(`${URL}/rest/v1/rpc/bye`, { method: 'POST', keepalive: true, headers: { apikey: KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => {}); } catch { /* friends find out two minutes later */ } };
export async function changePassword(password: string) { const { error } = await (await reach()).auth.updateUser({ password }); if (error) throw plain(error); }
/** The account and everything in it is erased. This device keeps its own copy, as a guest. */
export async function deleteAccount() { const c = await reach(), { error } = await c.rpc('delete_account'); if (error) throw plain({ ...error, status: 500 }); clearTimeout(timer); meta = null; saveMeta(); await c.auth.signOut({ scope: 'local' }); set({ email: null, status: 'guest', note: '' }); }

if (acc.status === 'starting') void (async () => {
  try {
    const c = await client(), { data, error } = await c.auth.getSession();
    if (data.session) { const named = await link(data.session.user.id, data.session.user.email ?? ''); if (named) set({ named }); return; }
    if (error) throw error; set({ email: null, status: 'guest' });
  } catch { set({ status: 'guest', note: 'You could not be signed in just now. Your progress is safe on this device.' }); }
})();
