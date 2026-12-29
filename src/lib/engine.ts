// Thin wrapper over Stockfish running in a web worker. All scores are from White's point of view.
import { download, during, stalled } from './loading.ts';
/** Told how the engine is doing. The checks use this file without a page around it, so it does not reach for the counter itself. */
let tell: (what: 'ready' | 'failed' | 'fell', detail: string | number) => void = () => {}; export const hearEngine = (f: typeof tell) => { tell = f; };
export interface Line { cp: number | null; mate: number | null; pv: string[]; depth: number }
export interface Result { lines: Line[]; best: string; aborted: boolean }
export interface GoOpts { depth?: number; movetime?: number; nodes?: number; multipv?: number; elo?: number; onInfo?: (lines: Line[]) => void }
export function parseInfo(l: string, whiteToMove: boolean): { idx: number; line: Line } | null {
  if (!l.startsWith('info') || !l.includes(' pv ') || l.includes('bound')) return null;
  const n = (k: string) => { const m = l.match(new RegExp(`\\b${k} (-?\\d+)`)); return m ? +m[1] : null; };
  const sg = whiteToMove ? 1 : -1, cp = n('score cp'), mate = n('score mate');
  return { idx: (n('multipv') ?? 1) - 1, line: { cp: cp === null ? null : cp * sg, mate: mate === null ? null : mate * sg, depth: n('depth') ?? 0, pv: l.split(' pv ')[1].trim().split(/\s+/) } };
}
const FILE = '/engine/stockfish-19-lite-single', SIZE = 1_845_971; let here: Promise<void> | null = null;
/** Fetches the engine into the browser's cache first. A worker that cannot load its own files never says so. */
const fetched = () => (here ??= during('Waking the engine…', part => Promise.all([download(FILE + '.js', () => {}), download(FILE + '.wasm', part, SIZE)]).then(() => {})).catch(e => { here = null; throw e; }));
export class Engine {
  private w: Worker | null = null; private listeners = new Set<(l: string) => void>(); private chain: Promise<unknown> = Promise.resolve(); private running = false; private gen = 0; private opts: Record<string, string> = {}; private up: Promise<Worker> | null = null; private broke: ((e: Error) => void) | null = null;
  private async start(): Promise<Worker> {
    const t0 = Date.now(); await fetched(); const w = new Worker(FILE + '.js'); this.opts = {}; this.listeners.clear();
    w.onmessage = e => { const t = String(e.data); for (const l of t.split('\n')) for (const f of [...this.listeners]) f(l); };
    let slow = 0; try { await new Promise<void>((ok, no) => { w.onerror = e => { e.preventDefault?.(); no(new Error(e.message || 'The engine did not start')); }; slow = setTimeout(() => no(new Error('The engine did not answer')), 25000) as unknown as number; void this.ask(w, 'uci', 'uciok').then(() => { w.postMessage('setoption name Hash value 32'); return this.ask(w, 'isready', 'readyok'); }).then(ok); }); } catch (e) { w.terminate(); throw e; } finally { clearTimeout(slow); }
    w.onerror = e => { e.preventDefault?.(); w.terminate(); this.w = this.up = null; this.listeners.clear(); tell('fell', e.message); this.broke?.(new Error('The engine stopped')); };
    tell('ready', Math.round((Date.now() - t0) / 1000)); return (this.w = w);
  }
  /** Resolves once the engine can think. If it cannot be fetched, the page says so and this waits for another try, so nothing that asked is forgotten. */
  ready(): Promise<Worker> { return (this.up ??= (async () => { for (;;) try { return await this.start(); } catch (e) { tell('failed', (e as Error).message); await (stuck ??= stalled('engine', 'The engine did not arrive. Check your connection, and I will wake it again.').then(() => { stuck = null; })); } })()); }
  private ask(w: Worker, cmd: string, until: string) { return new Promise<void>(res => { const f = (l: string) => { if (l.startsWith(until)) { this.listeners.delete(f); res(); } }; this.listeners.add(f); w.postMessage(cmd); }); }
  private set(k: string, v: string | number) { if (this.opts[k] !== String(v)) { this.opts[k] = String(v); this.w!.postMessage(`setoption name ${k} value ${v}`); } }
  /** Cancels everything queued and running. */
  stop() { this.gen++; if (this.running) this.w?.postMessage('stop'); }
  go(fen: string, o: GoOpts): Promise<Result> {
    const my = this.gen, off = { lines: [], best: '', aborted: true };
    const think = () => new Promise<Result>((res, no) => {
      const w = this.w!; this.broke = e => { this.running = false; no(e); };
      const white = fen.split(' ')[1] === 'w', lines: Line[] = []; let last = 0;
      this.set('MultiPV', o.multipv ?? 1); this.set('UCI_LimitStrength', o.elo ? 'true' : 'false'); if (o.elo) this.set('UCI_Elo', Math.max(1320, Math.min(3190, o.elo)));
      const f = (l: string) => {
        const p = parseInfo(l, white);
        if (p) { lines[p.idx] = p.line; if (o.onInfo && my === this.gen && Date.now() - last > 80) { last = Date.now(); o.onInfo(lines.filter(Boolean).slice()); } }
        else if (l.startsWith('bestmove')) { this.listeners.delete(f); this.running = false; this.broke = null; const best = l.split(' ')[1]; const ls = lines.filter(Boolean); if (o.onInfo && my === this.gen) o.onInfo(ls.slice()); res({ lines: ls, best: best === '(none)' ? '' : best, aborted: my !== this.gen }); }
      };
      this.listeners.add(f); this.running = true; w.postMessage(`position fen ${fen}`);
      w.postMessage('go' + (o.depth ? ` depth ${o.depth}` : '') + (o.nodes ? ` nodes ${o.nodes}` : '') + (o.movetime ? ` movetime ${o.movetime}` : '') + (!o.depth && !o.nodes && !o.movetime ? ' depth 16' : ''));
    });
    const run = async (): Promise<Result> => { if (my !== this.gen) return off; await this.ready(); if (my !== this.gen) return off; try { return await think(); } catch { await this.ready(); return my === this.gen ? think() : off; } }; // one fall is forgiven
    const p = this.chain.then(run, run); this.chain = p; return p;
  }
}
let stuck: Promise<void> | null = null; const pool: Record<string, Engine> = {};
/** Separate engines so the opponent's thinking never competes with the analysis panel. */
export const engine = (role: 'analysis' | 'bot' | 'review' = 'analysis') => (pool[role] ??= new Engine());
export const winPct = (l: { cp: number | null; mate: number | null }) => (l.mate !== null ? (l.mate > 0 ? 100 : 0) : 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, l.cp ?? 0)))) - 1));
export const fmtEval = (l?: { cp: number | null; mate: number | null } | null) => (!l ? '…' : l.mate !== null ? (Math.abs(l.mate) < 1 ? '#' : `${l.mate < 0 ? '-' : ''}M${Math.abs(l.mate)}`) : `${(l.cp ?? 0) > 0 ? '+' : ''}${((l.cp ?? 0) / 100).toFixed(1)}`);
