// The way round, for two browsers whose networks will not let them talk directly: the same messages, passed on by the site's own Supabase project. Nothing is stored there.
// Knows nothing about Supabase itself, so that it can be tested on its own (scripts/check-relay.mjs).
/** What peer.ts needs from a line, whichever way it runs. PeerJS's own connections fit it too. */
export interface Line { readonly open: boolean; metadata?: unknown; send(m: unknown): unknown; close(o?: unknown): void }
/** c: which line. s: who speaks, host or guest. k: what it is. n: number of a message. a: everything up to here has arrived. */
interface Packet { c: string; s: 'h' | 'g'; k: 'knock' | 'here' | 'sit' | 'ok' | 'full' | 'data' | 'ask' | 'ack' | 'bye'; seat?: string; n?: number; a?: number; d?: unknown }
/** Somewhere to say things that everybody at the same table hears, except whoever said them. Things may get lost. */
export interface Air { say(p: unknown): void; leave(): void }
export type Tune = (hear: (p: any) => void, up: (ok: boolean) => void) => Air;
const TICK = 1500, SILENT = 18_000, FORGET = 400;
class Wire implements Line {
  open = true; metadata: { seat: string }; heard = Date.now(); private n = 0; private got = 0; private out = new Map<number, { d: unknown; at: number }>(); private early = new Map<number, unknown>();
  private put: (p: Partial<Packet>) => void; private on: { data: (d: unknown) => void; close: () => void };
  constructor(seat: string, put: (p: Partial<Packet>) => void, on: { data: (d: unknown) => void; close: () => void }) { this.metadata = { seat }; this.put = put; this.on = on; }
  send(d: unknown) { if (!this.open || this.out.size > FORGET) return; this.out.set(++this.n, { d, at: Date.now() }); this.put({ k: 'data', n: this.n, a: this.got, d }); }
  close() { if (!this.open) return; this.put({ k: 'bye' }); this.end(); }
  end() { if (!this.open) return; this.open = false; this.on.close(); }
  hear(p: Packet) {
    this.heard = Date.now(); if (typeof p.a === 'number') for (const n of this.out.keys()) if (n <= p.a) this.out.delete(n);
    if (p.k === 'bye') return this.end(); if (p.k === 'ask') return this.put({ k: 'ack', a: this.got }); if (p.k !== 'data' || typeof p.n !== 'number') return;
    if (p.n > this.got && p.n <= this.got + FORGET) this.early.set(p.n, p.d); const ready: unknown[] = []; while (this.early.has(this.got + 1)) { ready.push(this.early.get(++this.got)); this.early.delete(this.got); }
    this.put({ k: 'ack', a: this.got }); for (const d of ready) if (this.open) this.on.data(d); // in order, and each of them once
  }
  /** `late`: this page was asleep, so the silence may be its own. */
  tick(late: boolean) { if (!this.open) return; const now = Date.now(), quiet = now - this.heard; if (quiet > SILENT && !late) return this.end(); if (quiet > 6000) this.put({ k: 'ask', a: this.got }); for (const [n, m] of this.out) if (now - m.at > 1200) { m.at = now; this.put({ k: 'data', n, a: this.got, d: m.d }); } }
}
export interface Way { up: () => boolean; close: () => void }
export function openWay(tune: Tune, host: boolean, seat: string, on: {
  /** A line is ready. For the guest, only after `want` has said yes. */
  line: (l: Line) => void; data: (l: Line, d: unknown) => void; gone: (l: Line) => void; full: () => void; /** Guest: about to take this way, so the other one can stop trying. */ sit?: () => void;
  /** Guest: is there still no other line? Host: may this player sit down? */
  want: (seat: string) => boolean; up?: (ok: boolean) => void;
}): Way {
  const id = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join(''), lines = new Map<string, Wire>(); let mine = id(), sat = false, ok = false, dead = false, last = Date.now(), beats = 0;
  const say = (c: string, p: Partial<Packet>) => { if (ok) air.say({ ...p, c, s: host ? 'h' : 'g' }); };
  const make = (c: string, who: string) => { const w: Wire = new Wire(who, p => say(c, p), { data: d => on.data(w, d), close: () => { lines.delete(c); if (!host) { mine = id(); sat = false; } if (!dead) on.gone(w); } }); lines.set(c, w); on.line(w); };
  const knock = () => { if (!host && ok && !lines.size && on.want('')) say(mine, { k: sat ? 'sit' : 'knock', seat }); };
  const air = tune(p => {
    if (dead || !p || typeof p !== 'object' || typeof p.c !== 'string' || p.s === (host ? 'h' : 'g')) return; const w = lines.get(p.c);
    if (host) {
      const who = String(p.seat ?? '').slice(0, 40);
      if (p.k === 'knock') say(p.c, { k: on.want(who) ? 'here' : 'full' }); else if (p.k === 'sit') { if (!w) { if (!on.want(who)) return say(p.c, { k: 'full' }); say(p.c, { k: 'ok' }); make(p.c, who); } else say(p.c, { k: 'ok' }); } else if (w) w.hear(p); else if (p.k === 'ask' || p.k === 'data') say(p.c, { k: 'bye' }); // a line this page no longer knows
    } else if (p.c === mine) {
      if (w) w.hear(p); else if (p.k === 'here' && on.want('')) { sat = true; on.sit?.(); knock(); } else if (p.k === 'ok' && sat && on.want('')) make(mine, seat); else if (p.k === 'ok') { say(mine, { k: 'bye' }); mine = id(); sat = false; } else if (p.k === 'full') on.full(); else if (p.k === 'bye') { mine = id(); sat = false; }
    }
  }, now => { if (dead) return; ok = now; on.up?.(now); knock(); });
  const timer = setInterval(() => { const now = Date.now(), late = now - last > 6000; last = now; beats++; for (const w of [...lines.values()]) w.tick(late); if (beats < 40 || beats % 3 === 0) knock(); }, TICK);
  return { up: () => ok, close: () => { if (dead) return; for (const w of [...lines.values()]) w.close(); dead = true; clearInterval(timer); air.leave(); } };
}
