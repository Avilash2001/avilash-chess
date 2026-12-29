// Browser-to-browser link for friend games. PeerJS's free broker introduces the two browsers; moves then travel directly.
import type { DataConnection, Peer as PeerT } from 'peerjs';
export type Status = 'starting' | 'waiting' | 'connected' | 'lost' | 'error';
export interface Room { send: (m: unknown) => void; close: () => void }
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
export function openRoom(code: string, host: boolean, on: { status: (s: Status, why?: string) => void; message: (m: any) => void }): Room {
  let peer: PeerT | null = null, conn: DataConnection | null = null, dead = false, timer = 0, tries = 0;
  const id = `openfile-${code}`;
  const wire = (c: DataConnection) => {
    c.on('open', () => { if (conn && conn !== c && conn.open) { c.send({ t: 'full' }); setTimeout(() => c.close(), 300); return; } conn = c; tries = 0; on.status('connected'); });
    c.on('data', d => { if (c === conn || !host) on.message(d); });
    const gone = () => { if (c !== conn || dead) return; conn = null; on.status('lost'); if (!host) retry(); }; c.on('close', gone); c.on('error', gone);
  };
  const retry = () => { clearTimeout(timer); if (!dead) timer = window.setTimeout(() => { if (peer?.destroyed || peer?.disconnected) { peer?.destroy(); void start(); } else if (!conn && peer) wire(peer.connect(id, { reliable: true })); }, Math.min(8000, 1500 * ++tries)); };
  const start = async () => {
    const { Peer } = await import('peerjs'); if (dead) return; peer = host ? new Peer(id) : new Peer();
    peer.on('open', () => { if (host) on.status(conn?.open ? 'connected' : 'waiting'); else wire(peer!.connect(id, { reliable: true })); });
    peer.on('connection', c => wire(c)); peer.on('disconnected', () => { if (!dead && !peer?.destroyed) try { peer?.reconnect(); } catch { /* retried below */ } });
    peer.on('error', e => { if (dead) return; const t = (e as { type?: string }).type; if (t === 'peer-unavailable') { on.status('lost', 'Your friend is not in the room yet. Retrying…'); retry(); } else if (t === 'unavailable-id') { on.status('starting', 'Reopening your room…'); peer?.destroy(); clearTimeout(timer); timer = window.setTimeout(start, 3000); } else { on.status('error', 'Connection problem. Retrying…'); retry(); } });
  };
  // Without this the other side only notices a closed tab once the connection times out.
  const bye = () => { conn?.close({ flush: false }); peer?.destroy(); };
  window.addEventListener('pagehide', bye);
  on.status('starting'); void start();
  return { send: m => { if (conn?.open) conn.send(m); }, close: () => { dead = true; window.removeEventListener('pagehide', bye); clearTimeout(timer); conn?.close(); peer?.destroy(); } };
}
