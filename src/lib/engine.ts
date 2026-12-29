// Thin wrapper over Stockfish running in a web worker. All scores are from White's point of view.
export interface Line { cp: number | null; mate: number | null; pv: string[]; depth: number }
export interface Result { lines: Line[]; best: string; aborted: boolean }
export interface GoOpts { depth?: number; movetime?: number; nodes?: number; multipv?: number; elo?: number; onInfo?: (lines: Line[]) => void }
export function parseInfo(l: string, whiteToMove: boolean): { idx: number; line: Line } | null {
  if (!l.startsWith('info') || !l.includes(' pv ') || l.includes('bound')) return null;
  const n = (k: string) => { const m = l.match(new RegExp(`\\b${k} (-?\\d+)`)); return m ? +m[1] : null; };
  const sg = whiteToMove ? 1 : -1, cp = n('score cp'), mate = n('score mate');
  return { idx: (n('multipv') ?? 1) - 1, line: { cp: cp === null ? null : cp * sg, mate: mate === null ? null : mate * sg, depth: n('depth') ?? 0, pv: l.split(' pv ')[1].trim().split(/\s+/) } };
}
export class Engine {
  private w: Worker; private listeners = new Set<(l: string) => void>(); private chain: Promise<unknown>; private running = false; private gen = 0; private opts: Record<string, string> = {};
  constructor() {
    this.w = new Worker('/engine/stockfish-19-lite-single.js');
    this.w.onmessage = e => { const t = String(e.data); for (const l of t.split('\n')) for (const f of [...this.listeners]) f(l); };
    this.chain = this.ask('uci', 'uciok').then(() => { this.w.postMessage('setoption name Hash value 32'); return this.ask('isready', 'readyok'); });
  }
  private ask(cmd: string, until: string) { return new Promise<void>(res => { const f = (l: string) => { if (l.startsWith(until)) { this.listeners.delete(f); res(); } }; this.listeners.add(f); this.w.postMessage(cmd); }); }
  private set(k: string, v: string | number) { if (this.opts[k] !== String(v)) { this.opts[k] = String(v); this.w.postMessage(`setoption name ${k} value ${v}`); } }
  /** Cancels everything queued and running. */
  stop() { this.gen++; if (this.running) this.w.postMessage('stop'); }
  newGame() { this.w.postMessage('ucinewgame'); }
  go(fen: string, o: GoOpts): Promise<Result> {
    const my = this.gen;
    const run = () => new Promise<Result>(res => {
      if (my !== this.gen) { res({ lines: [], best: '', aborted: true }); return; }
      const white = fen.split(' ')[1] === 'w', lines: Line[] = []; let last = 0;
      this.set('MultiPV', o.multipv ?? 1); this.set('UCI_LimitStrength', o.elo ? 'true' : 'false'); if (o.elo) this.set('UCI_Elo', Math.max(1320, Math.min(3190, o.elo)));
      const f = (l: string) => {
        const p = parseInfo(l, white);
        if (p) { lines[p.idx] = p.line; if (o.onInfo && my === this.gen && Date.now() - last > 80) { last = Date.now(); o.onInfo(lines.filter(Boolean).slice()); } }
        else if (l.startsWith('bestmove')) { this.listeners.delete(f); this.running = false; const best = l.split(' ')[1]; const ls = lines.filter(Boolean); if (o.onInfo && my === this.gen) o.onInfo(ls.slice()); res({ lines: ls, best: best === '(none)' ? '' : best, aborted: my !== this.gen }); }
      };
      this.listeners.add(f); this.running = true; this.w.postMessage(`position fen ${fen}`);
      this.w.postMessage('go' + (o.depth ? ` depth ${o.depth}` : '') + (o.nodes ? ` nodes ${o.nodes}` : '') + (o.movetime ? ` movetime ${o.movetime}` : '') + (!o.depth && !o.nodes && !o.movetime ? ' depth 16' : ''));
    });
    const p = this.chain.then(run, run); this.chain = p; return p;
  }
  destroy() { this.gen++; this.w.terminate(); }
}
const pool: Record<string, Engine> = {};
/** Separate engines so the opponent's thinking never competes with the analysis panel. */
export const engine = (role: 'analysis' | 'bot' | 'review' = 'analysis') => (pool[role] ??= new Engine());
export const winPct = (l: { cp: number | null; mate: number | null }) => (l.mate !== null ? (l.mate > 0 ? 100 : 0) : 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, l.cp ?? 0)))) - 1));
export const fmtEval = (l?: { cp: number | null; mate: number | null } | null) => (!l ? '…' : l.mate !== null ? (Math.abs(l.mate) < 1 ? '#' : `${l.mate < 0 ? '-' : ''}M${Math.abs(l.mate)}`) : `${(l.cp ?? 0) > 0 ? '+' : ''}${((l.cp ?? 0) / 100).toFixed(1)}`);
