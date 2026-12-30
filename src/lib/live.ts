// Letting friends watch a game while it is being played. The host's page tells the server what is on the board, and only when the server says that both players
// share their games and have an account. The server decides who may listen (supabase/migrations/*_profiles.sql).
import { useCallback, useEffect, useRef, useState } from 'react';
import { client } from './account';
import { plain } from './name';
import { VARIANTS } from './variant';
import type { Color, VariantId } from './variant';
/** What is on the board. `at` is the host's own time, so that an older message never undoes a newer one. */
export interface Scene { at: number; no: number; variant: VariantId; tc: string; host: Color; fen: string; moves: string[]; clock: { w: number; b: number } | null; run: Color | null; /** Both players are at the board. */ here: boolean; end: { winner: Color | null; reason: string } | null }
/** Whose side a spectator is on: the host's, the guest's or nobody's. Colours change from game to game, people do not. */
export type Camp = '' | 'h' | 'g';
export interface Fan { handle: string; name: string; side: Camp }
export interface Cheer extends Fan { kind: string; id: number }
/** The only things a spectator can say. Nobody can be told a move with these. */
export const CHEERS: [string, string][] = [['go', 'Come on!'], ['wow', 'What a move!'], ['ouch', 'Ouch'], ['clap', 'Well played']];
export const words = (kind: string) => CHEERS.find(c => c[0] === kind)?.[1] ?? '';
const fan = (f: any): Fan => ({ handle: String(f?.handle ?? ''), name: plain(String(f?.name ?? '')) || String(f?.handle ?? ''), side: f?.side === 'h' || f?.side === 'g' ? f.side : '' }), fans = (l: unknown): Fan[] => (Array.isArray(l) ? l.slice(0, 200).map(fan) : []);
const col = (c: unknown): Color | null => (c === 'w' || c === 'b' ? c : null), ms = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.min(x, 1e8)) : 0);
/** Another player's browser wrote this, so only what makes sense is kept. */
export function readScene(x: any): Scene | null {
  if (!x || typeof x !== 'object' || typeof x.fen !== 'string' || !Array.isArray(x.moves) || !['standard', ...VARIANTS.map(v => v.id)].includes(x.variant)) return null;
  return { at: Number.isFinite(x.at) ? x.at : 0, no: +x.no || 1, variant: x.variant, tc: String(x.tc ?? '0+0').slice(0, 12), host: col(x.host) ?? 'w', fen: x.fen.slice(0, 200), moves: x.moves.slice(0, 1000).map(String), clock: x.clock && typeof x.clock === 'object' ? { w: ms(x.clock.w), b: ms(x.clock.b) } : null, run: col(x.run), here: x.here !== false, end: x.end && typeof x.end === 'object' ? { winner: col(x.end.winner), reason: String(x.end.reason ?? '').slice(0, 40) } : null };
}
const call = async (f: string, args: Record<string, unknown>) => { const { data, error } = await (await client()).rpc(f, args); if (error) throw error; return data; };
/** Hears what is said at a board. Returns how to stop. */
function hear(code: string, on: Record<string, (p: any) => void>): () => void {
  let stop = () => {}, off = false;
  void (async () => { const c = await client(); await c.realtime.setAuth(); if (off) return; const ch = c.channel(`watch:${code}`, { config: { private: true } }); for (const [e, f] of Object.entries(on)) ch.on('broadcast', { event: e }, m => !off && f(m.payload)); ch.subscribe(); stop = () => void c.removeChannel(ch); })().catch(() => {}); // without it, the page still asks twice a minute
  return () => { off = true; stop(); };
}
/** Cheers stay for a moment and are gone. */
function useCheers(): [Cheer[], (p: any) => void] { const [l, set] = useState<Cheer[]>([]), n = useRef(0); return [l, useCallback((p: any) => { if (!words(p?.kind)) return; const c = { ...fan(p), kind: p.kind as string, id: ++n.current }; set(x => [...x, c].slice(-3)); setTimeout(() => set(x => x.filter(y => y !== c)), 7000); }, [])]; }

/** For the two players. `say` tells the server that something has changed; `scene` is only asked for by the host. */
export function useStage({ code, host, on, scene, sat }: { code: string; host: boolean; on: boolean; scene: () => Scene | null; /** Guest: the server knows about this seat now, so the host should ask again. */ sat: () => void }) {
  const [open, setOpen] = useState(false), [crowd, setCrowd] = useState<Fan[]>([]), [cheers, cheer] = useCheers(), now = useRef({ on, scene, sat, open: false, busy: false, again: false, told: false }); Object.assign(now.current, { on, scene, sat });
  const ask = useCallback(async () => {
    const n = now.current; if (!n.on) return; if (n.busy) { n.again = true; return; } n.busy = true;
    try { do { n.again = false; const r = await call('live_say', { p_code: code, p_host: host, p_state: host ? n.scene() : null }); n.open = !!r?.open && n.on; setOpen(n.open); setCrowd(n.open ? fans(r.crowd) : []); if (!host && !n.told) { n.told = true; n.sat(); } } while (n.again && n.on); } catch { /* the game does not need an audience */ } finally { n.busy = false; }
  }, []);
  useEffect(() => { if (!on) return; void ask(); const t = setInterval(ask, 50_000); return () => { clearInterval(t); now.current.open = false; now.current.told = false; setOpen(false); setCrowd([]); if (host) void call('live_leave', { p_code: code }).catch(() => {}); }; }, [on]);
  useEffect(() => (open ? hear(code, { crowd: p => setCrowd(fans(p?.crowd)), cheer }) : undefined), [open]);
  return { open, crowd, cheers, ask, /** After a move. Costs nothing while nobody may watch. */ say: useCallback(() => { if (host && now.current.open) void ask(); }, []) };
}

export interface Seats { host: { handle: string; name: string }; guest: { handle: string; name: string } }
/** For somebody watching. `none`: there is nothing here they may see. `over`: there was, and it has stopped. */
export function useWatch(code: string, on: boolean) {
  const [scene, setScene] = useState<Scene | null>(null), [age, setAge] = useState(0), [seats, setSeats] = useState<Seats | null>(null), [crowd, setCrowd] = useState<Fan[]>([]), [state, setState] = useState<'asking' | 'live' | 'none' | 'over' | 'away'>('asking'), [cheers, cheer] = useCheers(), last = useRef(0);
  const take = (raw: unknown, old: number) => { const s = readScene(raw); if (!s || s.at < last.current) return; last.current = s.at; setAge(old); setScene(s); };
  const ask = useCallback(async (side: Camp | null = null) => {
    try { const r = await call('watch', { p_code: code, p_side: side }); if (!r) return setState(last.current ? 'over' : 'none'); const s = readScene(r.state), w = fan(r.white), b = fan(r.black); if (s) setSeats(s.host === 'w' ? { host: w, guest: b } : { host: b, guest: w }); take(r.state, ms(r.age)); setCrowd(fans(r.crowd)); setState('live'); }
    catch { setState(x => (x === 'asking' ? 'away' : x)); }
  }, [code]);
  useEffect(() => {
    if (!on) return; last.current = 0; setScene(null); setState('asking'); void ask(); const t = setInterval(() => void ask(), 30_000), wake = () => { if (!document.hidden) void ask(); }; document.addEventListener('visibilitychange', wake);
    const stop = hear(code, { state: p => { take(p, 0); setState('live'); }, crowd: p => setCrowd(fans(p?.crowd)), cheer, gone: () => setState('over') });
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', wake); stop(); void call('unwatch', { p_code: code }).catch(() => {}); };
  }, [code, on]);
  return { scene, age, seats, crowd, cheers, state, ask, shout: (kind: string) => call('cheer', { p_code: code, p_kind: kind }).then(Boolean, () => false) };
}
