// Static board facts the coach talks about: attackers, exchanges, forks, hanging pieces.
import { sqName, sqIndex } from './variant.ts';
export type Bd = string[];
export const NAME: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
export const VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
export type Col = 'w' | 'b';
export const col = (p: string): Col | '' => (p === '' ? '' : p < 'a' ? 'w' : 'b');
export const flip = (c: Col): Col => (c === 'w' ? 'b' : 'w');
export function boardOf(fen: string): Bd { const b: Bd = Array(64).fill(''); let r = 7, f = 0; for (const c of fen.split(' ')[0]) { if (c === '/') { r--; f = 0; } else if (c >= '1' && c <= '8') f += +c; else b[r * 8 + f++] = c; } return b; }
const DIR = [[1, 1], [1, -1], [-1, -1], [-1, 1], [1, 0], [-1, 0], [0, 1], [0, -1]], KN = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const at = (s: number, x: number, y: number) => { const f = (s & 7) + x, r = (s >> 3) + y; return f < 0 || f > 7 || r < 0 || r > 7 ? -1 : r * 8 + f; };
/** Squares attacked by the piece standing on s. */
export function hits(b: Bd, s: number): number[] {
  const p = b[s]; if (!p) return []; const t = p.toLowerCase(), out: number[] = [];
  if (t === 'p') { for (const x of [-1, 1]) { const q = at(s, x, col(p) === 'w' ? 1 : -1); if (q >= 0) out.push(q); } return out; }
  if (t === 'n' || t === 'k') { for (const [x, y] of t === 'n' ? KN : DIR) { const q = at(s, x, y); if (q >= 0) out.push(q); } return out; }
  for (const [x, y] of t === 'b' ? DIR.slice(0, 4) : t === 'r' ? DIR.slice(4) : DIR) { let q = at(s, x, y); while (q >= 0) { out.push(q); if (b[q]) break; q = at(q, x, y); } }
  return out;
}
export const attackers = (b: Bd, s: number, by: Col) => b.map((_, i) => i).filter(i => col(b[i]) === by && hits(b, i).includes(s));
/** Best material result for `by` if they start capturing on s (never negative). */
export function see(b: Bd, s: number, by: Col): number {
  if (!b[s]) return 0; const a = attackers(b, s, by); if (!a.length) return 0;
  const from = a.sort((x, y) => VAL[b[x].toLowerCase()] - VAL[b[y].toLowerCase()])[0];
  if (b[from].toLowerCase() === 'k' && attackers(b, s, flip(by)).length) return 0;
  const n = b.slice(); n[s] = b[from]; n[from] = ''; return Math.max(0, VAL[b[s].toLowerCase()] - see(n, s, flip(by)));
}
export const hanging = (b: Bd, c: Col) => b.map((_, i) => i).filter(i => col(b[i]) === c && b[i].toLowerCase() !== 'k' && see(b, i, flip(c)) > 0);
/** Enemy pieces the piece on s genuinely threatens. */
export function targets(b: Bd, s: number): number[] {
  const me = col(b[s]) as Col, v = VAL[b[s].toLowerCase()];
  return hits(b, s).filter(q => b[q] && col(b[q]) === flip(me) && (b[q].toLowerCase() === 'k' || VAL[b[q].toLowerCase()] > v || !attackers(b, q, flip(me)).length)).filter(q => b[q].toLowerCase() !== 'p');
}
export function pinned(b: Bd, s: number): { by: number; behind: number } | null {
  const c = col(b[s]); if (!c || b[s].toLowerCase() === 'k') return null;
  for (const [x, y] of DIR) { let q = at(s, x, y); while (q >= 0 && !b[q]) q = at(q, x, y); if (q < 0 || col(b[q]) !== c || !'kq'.includes(b[q].toLowerCase())) continue; let r = at(s, -x, -y); while (r >= 0 && !b[r]) r = at(r, -x, -y); if (r < 0 || col(b[r]) === c) continue; const t = b[r].toLowerCase(), diag = x !== 0 && y !== 0; if ((t === 'q' && b[q].toLowerCase() === 'k') || t === (diag ? 'b' : 'r')) return { by: r, behind: q }; }
  return null;
}
export const material = (b: Bd) => b.reduce((n, p) => n + (p && p.toLowerCase() !== 'k' ? (p < 'a' ? 1 : -1) * VAL[p.toLowerCase()] : 0), 0);
export function phase(b: Bd, ply: number): 'opening' | 'middlegame' | 'endgame' { const big = b.filter(p => p && !'pk'.includes(p.toLowerCase())).length; return big <= 6 ? 'endgame' : ply < 20 && big >= 11 ? 'opening' : 'middlegame'; }
export { sqName, sqIndex };
