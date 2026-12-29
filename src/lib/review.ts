import { Chess } from 'chess.js';
import { engine, winPct } from './engine.ts';
import type { Line } from './engine.ts';
import { describe, mv, punish, sanLine } from './coach.ts';
import { boardOf, phase, see, sqIndex, flip, VAL, hanging } from './tactics.ts';
import type { Col } from './tactics.ts';
export type Cls = 'brilliant' | 'great' | 'best' | 'excellent' | 'good' | 'book' | 'forced' | 'inaccuracy' | 'mistake' | 'miss' | 'blunder';
export const CLS: Record<Cls, { label: string; mark: string; color: string }> = {
  brilliant: { label: 'Brilliant', mark: '!!', color: '#2bb8c4' }, great: { label: 'Great find', mark: '!', color: '#5b8def' }, best: { label: 'Best', mark: '★', color: '#4caf7a' }, excellent: { label: 'Excellent', mark: '✓', color: '#6dbb7f' }, good: { label: 'Good', mark: '·', color: '#94b89a' },
  book: { label: 'Book', mark: '≡', color: '#b0907a' }, forced: { label: 'Forced', mark: '→', color: '#8f98a8' }, inaccuracy: { label: 'Inaccuracy', mark: '?!', color: '#e6bb45' }, mistake: { label: 'Mistake', mark: '?', color: '#e8914a' }, miss: { label: 'Missed chance', mark: '×', color: '#e07a7a' }, blunder: { label: 'Blunder', mark: '??', color: '#d64545' },
};
export interface RMove { san: string; uci: string; cls: Cls; cp: number | null; mate: number | null; best: string; bestSan: string; pv: string[]; reply: string[]; loss: number; acc: number; text: string }
export interface Side { acc: number; est: number; counts: Partial<Record<Cls, number>>; phases: Record<string, number | null> }
export interface Review { moves: RMove[]; w: Side; b: Side; depth: number; key: number[] }
export interface Judge { cls: Cls; loss: number }
export const accuracyOf = (loss: number) => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
/** before: lines at the position (best first). after: evaluation once the move is made. prevGain: win% the opponent just gave away. */
export function judge(fen: string, uci: string, before: Line[], after: Line, book: boolean, prevGain: number): Judge {
  const c = new Chess(fen), me = c.turn() as Col, sg = (p: number) => (me === 'w' ? p : 100 - p), legal = c.moves().length;
  const wb = sg(winPct(before[0])), wa = sg(winPct(after)), isBest = before[0].pv[0] === uci, loss = isBest ? 0 : Math.max(0, wb - wa);
  if (book) return { cls: 'book', loss }; if (legal === 1) return { cls: 'forced', loss: 0 };
  const m = c.move(mv(uci)), b0 = boardOf(fen), b1 = boardOf(c.fen());
  if (c.isCheckmate()) return { cls: 'best', loss: 0 };
  if (loss < 2) {
    const to = sqIndex(m.to), cost = see(b1, to, flip(me)) - (m.captured ? VAL[m.captured] : 0);
    const left = hanging(b1, me).filter(s => s !== to && VAL[b1[s].toLowerCase()] >= 3 && see(b0, s, flip(me)) === 0).length > 0 && !m.captured && !c.isCheck();
    const second = before[1] ? sg(winPct(before[1])) : wb;
    if (!c.isCheckmate() && m.piece !== 'p' && (cost >= 2 || left) && wa >= 50 && second < 97) return { cls: 'brilliant', loss };
    if (isBest && before[1] && wb - second >= 12 && !(m.captured && see(b0, to, me) >= VAL[m.captured]) && wb > 25) return { cls: 'great', loss };
    return { cls: isBest ? 'best' : 'excellent', loss };
  }
  if (loss < 5) return { cls: 'good', loss };
  if (loss >= 10 && prevGain >= 10 && wa >= 40) return { cls: 'miss', loss };
  return { cls: loss < 10 ? 'inaccuracy' : loss < 20 ? 'mistake' : 'blunder', loss };
}
export function comment(fen: string, uci: string, cls: Cls, before: Line, after: Line, opening?: string): string {
  const c = new Chess(fen), me = c.turn(), m = c.move(mv(uci)), what = describe(fen, uci), best = sanLine(fen, before.pv, 1)[0] ?? '', bestWhat = before.pv[0] ? describe(fen, before.pv[0]) : '';
  const mine = (n: number | null) => n !== null && (me === 'w' ? n > 0 : n < 0), theirs = (n: number | null) => n !== null && n !== 0 && (me === 'w' ? n < 0 : n > 0);
  if (c.isCheckmate()) return `${m.san} is checkmate. Game over.`;
  if (cls === 'book') return `${m.san} is a known opening move${opening ? ` (${opening})` : ''}. It ${what}.`;
  if (cls === 'forced') return `${m.san} was the only legal move.`;
  if (['inaccuracy', 'mistake', 'blunder', 'miss'].includes(cls)) {
    const alt = best && best !== m.san ? ` ${best} was better: it ${bestWhat}.` : '';
    if (mine(before.mate) && !mine(after.mate)) return `This lets a forced mate slip. ${best} was mate in ${Math.abs(before.mate!)}.`;
    if (theirs(after.mate) && !theirs(before.mate)) return `This allows a forced mate in ${Math.abs(after.mate!)}, starting with ${sanLine(c.fen(), after.pv, 1)[0] ?? 'a check'}.${alt}`;
    if (cls === 'miss') return `Your opponent slipped and this lets them off the hook.${alt}`;
    const trade = m.captured && after.pv[0]?.slice(2, 4) === m.to && VAL[m.captured] >= VAL[m.piece]; const p = trade ? '' : punish(c.fen(), after.pv); return `${m.san} ${cls === 'blunder' ? 'is a serious error' : cls === 'mistake' ? 'is a mistake' : 'is slightly inaccurate'}${p ? `: ${p}` : ''}.${alt}`;
  }
  if (cls === 'brilliant') return `${m.san} gives up material on purpose, and it works. It ${what}.`;
  if (cls === 'great') return `${m.san} was the one move that keeps things on track. It ${what}.`;
  if (cls === 'best') return `${m.san} is the engine's first choice. It ${what}.`;
  return `${m.san} ${what}.${cls === 'good' && best && best !== m.san ? ` ${best} was a touch more precise.` : ''}`;
}
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
/** Same shape as Lichess's published method: volatility-weighted mean blended with the harmonic mean. */
export function gameAccuracy(wins: number[], accs: { acc: number; ply: number }[]): number {
  if (!accs.length) return 100; const win = Math.max(2, Math.min(8, Math.floor(wins.length / 10)));
  const ws = accs.map(({ ply }) => { const s = wins.slice(Math.max(0, ply - win + 1), ply + 2), m = mean(s); return Math.max(0.5, Math.min(12, Math.sqrt(mean(s.map(x => (x - m) ** 2))))); });
  const wm = accs.reduce((n, a, i) => n + a.acc * ws[i], 0) / ws.reduce((x, y) => x + y, 0), hm = accs.length / accs.reduce((n, a) => n + 1 / Math.max(1, a.acc), 0);
  return (wm + hm) / 2;
}
/** A rough guide only: strength shown in this one game, nudged toward the player's rating when known. */
export const estimate = (acc: number, elo?: number) => { const raw = Math.max(150, Math.min(2900, 200 + 2600 * Math.pow(Math.max(0, acc - 38) / 60, 1.7))); return Math.round((elo ? raw * 0.6 + elo * 0.4 : raw) / 50) * 50; };
export async function reviewGame(sans: string[], startFen: string | undefined, depth: number, bookName: (fen: string) => string | undefined, onProgress: (p: number) => void, cancelled: () => boolean, elos?: { w?: number; b?: number }): Promise<Review | null> {
  const c = startFen ? new Chess(startFen) : new Chess(), fens = [c.fen()], ucis: string[] = []; for (const s of sans) { const m = c.move(s); ucis.push(m.from + m.to + (m.promotion ?? '')); fens.push(c.fen()); }
  const e = engine('review'), evs: Line[][] = [];
  for (let i = 0; i < fens.length; i++) {
    if (cancelled()) { e.stop(); return null; }
    const g = new Chess(fens[i]);
    if (g.isCheckmate()) evs.push([{ cp: null, mate: g.turn() === 'w' ? -0.5 : 0.5, pv: [], depth: 0 }]); else if (g.isGameOver() && !g.isThreefoldRepetition()) evs.push([{ cp: 0, mate: null, pv: [], depth: 0 }]);
    else { const r = await e.go(fens[i], { depth, multipv: 2, movetime: 4000 }); if (r.aborted) return null; evs.push(r.lines.length ? r.lines : [{ cp: 0, mate: null, pv: [], depth: 0 }]); }
    onProgress((i + 1) / fens.length);
  }
  return assemble(fens, sans, ucis, evs, depth, bookName, elos);
}
export function assemble(fens: string[], sans: string[], ucis: string[], evs: Line[][], depth: number, bookName: (fen: string) => string | undefined, elos?: { w?: number; b?: number }): Review {
  const wins = evs.map(l => winPct(l[0])), out: RMove[] = []; let book = true, prev = 0;
  const side = (): Side => ({ acc: 0, est: 0, counts: {}, phases: {} }), S = { w: side(), b: side() }, acc: Record<Col, { acc: number; ply: number; ph: string }[]> = { w: [], b: [] };
  sans.forEach((san, i) => {
    const me = fens[i].split(' ')[1] as Col, nm = bookName(fens[i + 1]); book = book && !!nm;
    const j = judge(fens[i], ucis[i], evs[i], evs[i + 1][0], book, prev), a = accuracyOf(j.loss); prev = j.loss;
    const after = evs[i + 1][0], bf = evs[i][0];
    out.push({ san, uci: ucis[i], cls: j.cls, cp: after.cp, mate: after.mate, best: bf.pv[0] ?? '', bestSan: sanLine(fens[i], bf.pv, 1)[0] ?? '', pv: bf.pv.slice(0, 8), reply: after.pv.slice(0, 6), loss: +j.loss.toFixed(1), acc: +a.toFixed(1), text: comment(fens[i], ucis[i], j.cls, bf, after, nm) });
    S[me].counts[j.cls] = (S[me].counts[j.cls] ?? 0) + 1; acc[me].push({ acc: a, ply: i, ph: phase(boardOf(fens[i]), i) });
  });
  for (const k of ['w', 'b'] as Col[]) { S[k].acc = +gameAccuracy(wins, acc[k]).toFixed(1); S[k].est = estimate(S[k].acc, elos?.[k]); for (const p of ['opening', 'middlegame', 'endgame']) { const x = acc[k].filter(a => a.ph === p); S[k].phases[p] = x.length ? +mean(x.map(a => a.acc)).toFixed(1) : null; } }
  const key = out.map((m, i) => ({ i, k: m.cls === 'brilliant' ? 100 : m.cls === 'great' ? 25 : m.loss })).filter(x => x.k >= 10).sort((a, b) => b.k - a.k).slice(0, 8).map(x => x.i).sort((a, b) => a - b);
  return { moves: out, w: S.w, b: S.b, depth, key };
}
