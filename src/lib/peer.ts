// The link between two browsers for friend games. A broker introduces them; moves then travel directly. PeerJS's free public one is used unless the build names another.
// Many networks do not allow that, so a second way is always open beside it (relay.ts): whichever gets through first carries the game.
import type { DataConnection, Peer as PeerT, PeerOptions } from 'peerjs';
export type Status = 'starting' | 'waiting' | 'connected' | 'lost' | 'error';
/** Why two browsers are not talking. `away`: nobody has the room open. `asleep`: it is open, but on a phone showing another app. `blocked`: both are there and a network keeps them apart. `broker`: the introduction service does not answer. */
export type Trouble = 'away' | 'asleep' | 'blocked' | 'broker' | 'offline' | 'browser' | 'reopening';
export interface Room { send: (m: unknown) => void; close: () => void }
export { newCode } from './rooms';
import { seat } from './rooms';
import { client } from './account';
import { openWay } from './relay';
import type { Line, Tune, Way } from './relay';
/** Another broker, or other STUN and TURN servers, can be named when the site is built. Everything here ends up in the page, so relay passwords have to be the kind that may be seen. */
const options = ((): PeerOptions | undefined => {
  const e = import.meta.env, o: PeerOptions = {};
  if (e.VITE_PEER_HOST) Object.assign(o, { host: e.VITE_PEER_HOST, port: +(e.VITE_PEER_PORT || 443), path: e.VITE_PEER_PATH || '/', key: e.VITE_PEER_KEY || 'peerjs', secure: e.VITE_PEER_SECURE !== 'false' });
  if (e.VITE_ICE_SERVERS) try { o.config = { iceServers: JSON.parse(e.VITE_ICE_SERVERS), sdpSemantics: 'unified-plan' }; } catch { console.warn('VITE_ICE_SERVERS is not a JSON list, so the usual servers are used.'); }
  return Object.keys(o).length ? o : undefined;
})();
/** A table on the site's own Supabase project. Anybody with the link can sit at it, account or not, exactly as with the direct way. */
const table = (code: string): Tune => (hear, up) => {
  let left = false, say: (p: unknown) => void = () => {}, leave = () => {};
  void client().then(c => {
    if (left) return; const ch = c.channel(`table:${code}`, { config: { broadcast: { self: false } } }); ch.on('broadcast', { event: 'm' }, m => hear(m.payload)); let on = false;
    say = p => { if (on) void ch.send({ type: 'broadcast', event: 'm', payload: p }); }; leave = () => { on = false; void c.removeChannel(ch); }; ch.subscribe(s => { on = s === 'SUBSCRIBED'; if (!left) up(on); });
  }).catch(() => {}); // the direct way is still there
  return { say: p => say(p), leave: () => { left = true; leave(); } };
};
/** The direct way gets this long to work by itself. */
const HEAD_START = 2500;
export function openRoom(code: string, host: boolean, on: { status: (s: Status, why?: Trouble) => void; message: (m: any) => void }): Room {
  let peer: PeerT | null = null, conn: Line | null = null, way: Way | null = null, later = 0, dead = false, timer = 0, tries = 0, poked = 0, forget = () => {};
  const id = `openfile-${code}`;
  const whose = (c: Line) => (c.metadata as { seat?: string } | undefined)?.seat;
  /** A line works. The same friend may be returning before the old one was seen to drop. */
  const took = (c: Line) => { const old = conn; conn = c; tries = 0; clearTimeout(timer); on.status('connected'); if (old && old !== c) old.close(); };
  const lost = (c: Line) => { if (c !== conn || dead) return; conn = null; on.status('lost', 'away'); around(0); if (!host) retry(); };
  /** Opens the second way. The host listens from the start, and the guest tries it when the direct one is slow or has failed. */
  const around = (ms: number) => { if (dead || way) return; clearTimeout(later); later = window.setTimeout(() => { if (dead || way || (conn?.open && !host)) return; way = openWay(table(code), host, seat(), {
    line: c => { forget(); took(c); }, data: (c, d) => { if (c === conn) on.message(d); }, gone: lost, full: () => on.message({ t: 'full' }), sit: () => forget(),
    want: who => !conn?.open || (host && !!who && whose(conn) === who), up: ok => { if (ok && host && !conn?.open) on.status('waiting'); } }); }, ms); };
  const wire = (c: DataConnection) => {
    let given = false;
    // An answer that never turns into a line means the networks are in the way. No answer at all means a phone that is asleep, which neither answers nor refuses.
    const giveUp = () => { if (dead || given || conn === c || c.open) return; given = true; if (conn?.open) return c.close(); const answered = !!c.peerConnection?.remoteDescription; if (host) { if (answered && !way?.up()) on.status('waiting', 'blocked'); return; } c.close(); on.status('lost', answered ? 'blocked' : 'asleep'); retry(); };
    setTimeout(giveUp, 9000); c.on('error', giveUp); if (!host) forget = () => { given = true; c.close(); };
    c.on('open', () => { const back = !!whose(c) && !!conn && whose(c) === whose(conn); // the same friend, returning before the old line was seen to drop
      if (!host && conn?.open) return c.close(); if (conn && conn !== c && conn.open && !back) { c.send({ t: 'full' }); setTimeout(() => c.close(), 300); return; } took(c); });
    c.on('data', d => { if (c === conn || !host) on.message(d); });
    const gone = () => lost(c); c.on('close', gone); c.on('error', gone);
  };
  const retry = () => { clearTimeout(timer); if (!dead) timer = window.setTimeout(() => { if (conn?.open) return; if (!peer || peer.destroyed || peer.disconnected) { peer?.destroy(); void start(); } else if (!conn) wire(peer.connect(id, { reliable: true, metadata: { seat: seat() } })); }, Math.min(4000, 1500 * ++tries)); };
  const start = async () => {
    let P: typeof PeerT; try { P = (await import('peerjs')).Peer; } catch { if (!dead && !conn?.open) { if (!way?.up()) on.status('error', 'offline'); retry(); } return; } if (dead) return; peer = host ? new P(id, options) : options ? new P(options) : new P(); const mine = peer;
    peer.on('open', () => { if (host) on.status(conn?.open ? 'connected' : 'waiting'); else if (!conn) wire(mine.connect(id, { reliable: true, metadata: { seat: seat() } })); });
    peer.on('connection', c => wire(c)); peer.on('disconnected', () => { setTimeout(() => { if (dead || mine !== peer || mine.destroyed || !mine.disconnected) return; poked = Date.now(); try { mine.reconnect(); } catch { /* retried below */ } }, Math.max(0, poked + 5000 - Date.now())); }); // at once the first time, then patiently
    peer.on('error', e => { if (dead || mine !== peer) return; const t = (e as { type?: string }).type; if (t === 'unavailable-id') { if (!conn?.open && !way?.up()) on.status('starting', 'reopening'); peer?.destroy(); clearTimeout(timer); timer = window.setTimeout(start, 3000); } else if (conn?.open) return; /* the game does not need the broker any more */ else if (t === 'peer-unavailable') { forget(); on.status('lost', 'away'); retry(); } else if (t === 'browser-incompatible') on.status('error', 'browser'); else if (host && way?.up()) retry(); /* friends still get in by the other way */ else { on.status('error', navigator.onLine === false ? 'offline' : t === 'webrtc' ? 'blocked' : 'broker'); retry(); } });
  };
  // Without this the other side only notices a closed tab once the connection times out.
  const bye = () => { conn?.close({ flush: false }); way?.close(); way = null; peer?.destroy(); };
  window.addEventListener('pagehide', bye);
  // Coming back from another app, or from a tunnel: phones cut the line while the page is out of sight.
  const wake = () => { if (dead || document.hidden || conn?.open) return; around(0); tries = 0; clearTimeout(timer); if (!peer || peer.destroyed || peer.disconnected) { peer?.destroy(); void start(); } else if (!host) retry(); };
  document.addEventListener('visibilitychange', wake); window.addEventListener('online', wake); window.addEventListener('pageshow', wake);
  on.status('starting'); void start(); around(host ? 0 : HEAD_START);
  return { send: m => { if (conn?.open) conn.send(m); }, close: () => { dead = true; window.removeEventListener('pagehide', bye); document.removeEventListener('visibilitychange', wake); window.removeEventListener('online', wake); window.removeEventListener('pageshow', wake); clearTimeout(timer); clearTimeout(later); conn?.close(); way?.close(); peer?.destroy(); } };
}
