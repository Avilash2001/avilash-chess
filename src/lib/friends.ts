// Friends: who they are, who is here, and who wants to play. Only for people with an account, and nothing here asks the server anything before they sign in.
// The server decides what may be seen (supabase/migrations/*_friends.sql). One question brings everything back, and a private channel says when to ask it again.
import { useSyncExternalStore } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { client, parting, watchAccount, whose } from './account';
import { local } from './keep';
import { plain } from './name';
import { get } from './store';
export interface Mate { handle: string; name: string; online?: boolean; /** Their profile is public. */ shared?: boolean }
/** A game between two friends that may be watched right now. */
export interface Show { code: string; white: Mate; black: Mate; variant: string; tc: string }
/** Somebody has a game waiting. `code` is the one in its link. */
export interface Call extends Mate { code: string; variant: string; tc: string }
export interface Asked extends Call { status: 'sent' | 'accepted' | 'declined'; told: boolean }
export interface Circle {
  /** `off`: a guest. `away`: the server does not answer, or does not know about friends yet. */
  state: 'off' | 'starting' | 'ready' | 'away'; me: Mate | null; friends: Mate[];
  /** Requests to this player, requests from this player, and requests that were just accepted. */
  asks: Mate[]; sent: Mate[]; news: Mate[]; calls: Call[]; out: Asked[]; live: Show[];
}
const NOBODY: Circle = { state: 'off', me: null, friends: [], asks: [], sent: [], news: [], calls: [], out: [], live: [] };
/** Well inside the 130 seconds the server waits before it calls somebody offline. */
const BEAT = 50_000;
let now = NOBODY, who = '', token = '', channel: RealtimeChannel | null = null, busy: Promise<void> | null = null, again = false, timer = 0, soon = 0;
const subs = new Set<() => void>(), set = (c: Circle) => { now = c; subs.forEach(f => f()); };
export const circle = () => now;
export const useCircle = () => useSyncExternalStore(cb => { subs.add(cb); return () => { subs.delete(cb); }; }, circle);
export const named = <T extends Mate>(l: T[] | undefined): T[] => (l ?? []).map(m => ({ ...m, name: plain(m.name) || m.handle }));
/** Friends who are here come first. */
const sorted = (l: Mate[]) => [...l].sort((a, b) => +!!b.online - +!!a.online);

/** Says "I am here" and hears everything back. */
function beat(): Promise<void> {
  if (busy) { again = true; return busy; }
  return (busy = (async () => {
    do {
      again = false; const uid = who; if (!uid) break;
      try {
        const { data, error } = await (await client()).rpc('social', { p_name: plain(get().settings.name) }); if (who !== uid) continue; if (error) throw error;
        if (!data) { clearTimeout(soon); soon = window.setTimeout(beat, 3000); continue; } // the account has no name yet, and is about to be given one
        set({ state: 'ready', me: named([data.me])[0], friends: sorted(named<Mate>(data.friends)), asks: named(data.asks), sent: named(data.sent), news: named(data.news), calls: named<Call>(data.calls), out: named<Asked>(data.out), live: ((data.live ?? []) as Show[]).map(l => ({ ...l, white: named([l.white])[0], black: named([l.black])[0] })) });
      } catch { if (who === uid) set(now.state === 'ready' ? { ...now, state: 'away', live: [], friends: now.friends.map(f => ({ ...f, online: false })) } : { ...now, state: 'away' }); }
    } while (again);
  })().finally(() => { busy = null; }));
}
const poked = () => { clearTimeout(soon); soon = window.setTimeout(beat, 120); };
async function listen(uid: string) {
  try {
    const c = await client(), { data } = await c.auth.getSession(); if (who !== uid) return; token = data.session?.access_token ?? ''; await c.realtime.setAuth(); if (who !== uid) return;
    channel = c.channel(`player:${uid}`, { config: { private: true } }).on('broadcast', { event: 'poke' }, poked); channel.subscribe(s => { if (s === 'SUBSCRIBED') poked(); }); // whatever was said while the line was down is asked for again
  } catch { /* without the line, news arrives with the next beat */ }
}
function follow() {
  const uid = whose(); if (uid === who) return; who = uid; clearInterval(timer); clearTimeout(soon); if (channel) { const old = channel; channel = null; void client().then(c => c.removeChannel(old)).catch(() => {}); } token = '';
  if (!uid) return set(NOBODY); set({ ...NOBODY, state: 'starting' }); poked(); timer = window.setInterval(beat, BEAT); void listen(uid);
}
watchAccount(follow); follow();
let watching = false; watchAccount(() => { if (watching || !whose()) return; watching = true; void client().then(c => c.auth.onAuthStateChange((_e, s) => { token = s?.access_token ?? ''; })).catch(() => { watching = false; }); }); // passes are renewed every hour
const wake = () => { if (who && !document.hidden) poked(); };
document.addEventListener('visibilitychange', wake); window.addEventListener('online', wake); window.addEventListener('pageshow', wake);
window.addEventListener('pagehide', () => { if (who && token) parting(token); });

const LOST = 'Friends cannot be reached just now. Try again in a moment.';
async function ask(f: string, args: Record<string, unknown>): Promise<unknown> { const { data, error } = await client().then(c => c.rpc(f, args)).catch(() => ({ data: null, error: true })); if (error) throw new Error(LOST); await beat(); return data; }
/** A username as people type it: "@Ada", or a pasted link that ends in ?add=ada. */
export const handleOf = (s: string) => (/[?&]add=([^&#\s]+)/.exec(s)?.[1] ?? s).trim().replace(/^@/, '').toLowerCase();
export const addPath = (handle: string) => `/friends?add=${handle}`;
/** Sends a request. Returns what to tell the player, and throws when it did not go. */
export async function befriend(typed: string): Promise<string> {
  const h = handleOf(typed); if (!h) throw new Error('Type a username.');
  switch (await ask('befriend', { p_handle: h })) {
    case 'sent': return `Request sent to @${h}`; case 'accepted': return `You and @${h} are friends now`; case 'already': return `You and @${h} are friends already`;
    case 'self': throw new Error('That is you. You two know each other already.'); case 'full': throw new Error('Too many requests are waiting for an answer. Take some back first.'); case 'nobody': throw new Error(`Nobody here is called @${h}. Usernames are on everybody’s own Friends page.`); default: throw new Error(LOST);
  }
}
/** Opens this player's profile and games to anybody, and their games with other sharing friends to friends of both. */
export const setShared = (on: boolean) => ask('set_shared', { p_on: on });
export const playerPath = (handle: string) => `/player/${handle}`;
/** A public profile, for guests as well, exactly as the server sent it (tidied in lib/player.ts). Null when there is nothing to see. */
export async function fetchPlayer(handle: string): Promise<unknown> { const { data, error } = await client().then(c => c.rpc('friend_profile', { p_handle: handle })).catch(() => ({ data: null, error: true })); if (error) throw new Error(LOST); return data; }
export const answerFriend = (handle: string, yes: boolean) => ask('answer_friend', { p_handle: handle, p_yes: yes });
export const unfriend = (handle: string) => ask('unfriend', { p_handle: handle });
export async function setHandle(typed: string) { const r = await ask('set_handle', { p_handle: handleOf(typed) }); if (r === 'taken') throw new Error('Somebody has that one already.'); if (r !== 'ok') throw new Error('Use 3 to 20 letters, numbers or underscores.'); }
/** Tells a friend about a game this browser is already hosting. The link to it keeps working for anybody else. */
export async function challenge(code: string, handle: string, variant: string, tc: string) { const r = await ask('challenge', { p_code: code, p_handle: handle, p_variant: variant, p_tc: tc }); if (r !== 'sent') throw new Error(r === 'stranger' ? 'You are not friends any more.' : 'The challenge could not be sent. The link still works.'); }
export const answerCall = (code: string, yes: boolean) => ask('answer_challenge', { p_code: code, p_yes: yes });
/** Takes a challenge back, if there was one. */
export const withdraw = (code: string) => { if (now.out.some(o => o.code === code)) void ask('drop_challenge', { p_code: code }).catch(() => {}); };
export const noted = (what: { handle?: string; code?: string }) => ask('noted', { p_handle: what.handle ?? null, p_code: what.code ?? null }).catch(() => {});

/** Everything that would like an answer, or has not been read. */
export const waiting = (c: Circle) => c.calls.length + c.asks.length + c.news.length + c.out.filter(o => o.status !== 'sent' && !o.told).length;
const RANG = 'queenfall-rang';
/** True in one tab only, so that five open tabs do not ring five times. */
export function first(id: string): boolean { const had = (local.getItem(RANG) ?? '').split(' '); if (had.includes(id)) return false; local.setItem(RANG, [...had, id].slice(-30).join(' ')); return true; }
