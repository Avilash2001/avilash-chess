// Browser-to-browser link for friend games. PeerJS's free broker introduces the two browsers; moves then travel directly.
import type { DataConnection, Peer as PeerT } from 'peerjs';
export type Status = 'starting' | 'waiting' | 'connected' | 'lost' | 'error';
export interface Room { send: (m: unknown) => void; close: () => void }
export { newCode } from './rooms';
import { seat } from './rooms';
export function openRoom(code: string, host: boolean, on: { status: (s: Status, why?: string) => void; message: (m: any) => void }): Room {
  let peer: PeerT | null = null, conn: DataConnection | null = null, dead = false, timer = 0, tries = 0;
  const id = `openfile-${code}`;
  const whose = (c: DataConnection) => (c.metadata as { seat?: string } | undefined)?.seat;
  const wire = (c: DataConnection) => {
    // A host whose phone is asleep neither answers nor refuses. Give up on that attempt and make another.
    if (!host) setTimeout(() => { if (!dead && conn !== c && !c.open) { c.close(); on.status('lost'); retry(); } }, 9000);
    c.on('open', () => { const back = !!whose(c) && !!conn && whose(c) === whose(conn); // the same friend, returning before the old line was seen to drop
      if (conn && conn !== c && conn.open && !back) { c.send({ t: 'full' }); setTimeout(() => c.close(), 300); return; } const old = conn; conn = c; tries = 0; clearTimeout(timer); on.status('connected'); if (old && old !== c) old.close(); });
    c.on('data', d => { if (c === conn || !host) on.message(d); });
    const gone = () => { if (c !== conn || dead) return; conn = null; on.status('lost'); if (!host) retry(); }; c.on('close', gone); c.on('error', gone);
  };
  const retry = () => { clearTimeout(timer); if (!dead) timer = window.setTimeout(() => { if (peer?.destroyed || peer?.disconnected) { peer?.destroy(); void start(); } else if (!conn && peer) wire(peer.connect(id, { reliable: true, metadata: { seat: seat() } })); }, Math.min(8000, 1500 * ++tries)); };
  const start = async () => {
    const { Peer } = await import('peerjs'); if (dead) return; peer = host ? new Peer(id) : new Peer();
    peer.on('open', () => { if (host) on.status(conn?.open ? 'connected' : 'waiting'); else wire(peer!.connect(id, { reliable: true, metadata: { seat: seat() } })); });
    peer.on('connection', c => wire(c)); peer.on('disconnected', () => { if (!dead && !peer?.destroyed) try { peer?.reconnect(); } catch { /* retried below */ } });
    peer.on('error', e => { if (dead) return; const t = (e as { type?: string }).type; if (t === 'peer-unavailable') { on.status('lost', 'Your friend is not in the room yet. Retrying…'); retry(); } else if (t === 'unavailable-id') { on.status('starting', 'Reopening your room…'); peer?.destroy(); clearTimeout(timer); timer = window.setTimeout(start, 3000); } else { on.status('error', 'Connection problem. Retrying…'); retry(); } });
  };
  // Without this the other side only notices a closed tab once the connection times out.
  const bye = () => { conn?.close({ flush: false }); peer?.destroy(); };
  window.addEventListener('pagehide', bye);
  // Coming back from another app, or from a tunnel: phones cut the line while the page is out of sight.
  const wake = () => { if (dead || document.hidden || conn?.open) return; tries = 0; clearTimeout(timer); if (!peer || peer.destroyed || peer.disconnected) { peer?.destroy(); void start(); } else if (!host) retry(); };
  document.addEventListener('visibilitychange', wake); window.addEventListener('online', wake); window.addEventListener('pageshow', wake);
  on.status('starting'); void start();
  return { send: m => { if (conn?.open) conn.send(m); }, close: () => { dead = true; window.removeEventListener('pagehide', bye); document.removeEventListener('visibilitychange', wake); window.removeEventListener('online', wake); window.removeEventListener('pageshow', wake); clearTimeout(timer); conn?.close(); peer?.destroy(); } };
}
