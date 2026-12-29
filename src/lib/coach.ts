// Turns engine output plus board facts into plain sentences.
import { Chess } from 'chess.js';
import { boardOf, hits, see, targets, pinned, NAME, VAL, col, flip, material, sqIndex, attackers, hanging } from './tactics.ts';
import type { Col, Bd } from './tactics.ts';
export const mv = (uci: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
export function sanLine(fen: string, pv: string[], max = 8): string[] { const c = new Chess(fen), out: string[] = []; for (const u of pv.slice(0, max)) { try { out.push(c.move(mv(u)).san); } catch { break; } } return out; }
export function numbered(fen: string, sans: string[]): string { const p = fen.split(' '); let n = +p[5] || 1, w = p[1] === 'w'; return sans.map((s, i) => { const t = w ? `${n}. ${s}` : i === 0 ? `${n}… ${s}` : s; if (!w) n++; w = !w; return t; }).join(' '); }
const list = (a: string[]) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const forkOf = (b: Bd, s: number) => { const t = targets(b, s); return t.length >= 2 && see(b, s, flip(col(b[s]) as Col)) === 0 ? t : []; };
/** What a move does, as a verb phrase: "develops the knight and eyes the centre". */
export function describe(fen: string, uci: string): string {
  const c = new Chess(fen), before = boardOf(fen); let m; try { m = c.move(mv(uci)); } catch { return ''; }
  const after = boardOf(c.fen()), to = sqIndex(m.to), me = m.color as Col, them = flip(me), piece = NAME[m.piece];
  if (c.isCheckmate()) return 'delivers checkmate';
  const bits: string[] = [];
  if (m.promotion) bits.push(`promotes to a ${NAME[m.promotion]}`);
  if (m.captured) { const gain = see(before, to, me); bits.push(m.isEnPassant() ? 'captures en passant' : gain >= VAL[m.captured] && gain >= 1 ? `wins the ${NAME[m.captured]} on ${m.to}` : `takes the ${NAME[m.captured]} on ${m.to}`); }
  if (m.isKingsideCastle() || m.isQueensideCastle()) bits.push('gets the king to safety and brings a rook into play');
  const fk = forkOf(after, to);
  if (fk.length) bits.push(`forks the ${list(fk.map(s => NAME[after[s].toLowerCase()]))}`); else if (c.isCheck()) bits.push('gives check');
  else { const t = targets(after, to).filter(s => !hits(before, sqIndex(m.from)).includes(s) || m.captured); if (t.length) bits.push(`attacks the ${NAME[after[t[0]].toLowerCase()]} on ${'abcdefgh'[t[0] & 7]}${(t[0] >> 3) + 1}`); }
  if ('brq'.includes(m.piece)) for (const s of hits(after, to)) { if (after[s] && col(after[s]) === them) { const p = pinned(after, s); if (p && p.by === to && !pinned(before, s)) { bits.push(`pins the ${NAME[after[s].toLowerCase()]} to the ${NAME[after[p.behind].toLowerCase()]}`); break; } } }
  if (!m.captured && see(before, sqIndex(m.from), them) > 0 && see(after, to, them) === 0) bits.push(`moves the ${piece} out of danger`);
  else { const saved = hanging(before, me).filter(s => s !== sqIndex(m.from) && after[s] === before[s] && see(after, s, them) === 0); if (saved.length) bits.push(`protects the ${NAME[before[saved[0]].toLowerCase()]}`); }
  const home = me === 'w' ? '1' : '8';
  if (!bits.length) {
    if ('nb'.includes(m.piece) && m.from[1] === home) bits.push(`develops the ${piece}`);
    if (m.piece === 'p' && ['d4', 'e4', 'd5', 'e5', 'c4', 'c5'].includes(m.to)) bits.push('claims space in the centre');
    if (m.piece === 'p') { const f = to & 7, r = to >> 3; let passed = true; for (let i = 0; i < 64; i++) if (after[i] === (me === 'w' ? 'p' : 'P') && Math.abs((i & 7) - f) <= 1 && (me === 'w' ? i >> 3 > r : i >> 3 < r)) passed = false; if (passed) bits.push('pushes a passed pawn'); }
    if (m.piece === 'r') { const f = to & 7; if (!after.some((p, i) => p.toLowerCase() === 'p' && (i & 7) === f)) bits.push('puts the rook on an open file'); }
    if (m.piece === 'k' && after.filter(p => p && !'pk'.includes(p.toLowerCase())).length <= 4) bits.push('activates the king');
  }
  if (!bits.length) bits.push(m.piece === 'p' ? 'improves the pawn structure' : `improves the ${piece}`);
  return list(bits.slice(0, 2));
}
/** Why the opponent's reply hurts, if there is something concrete to point at. */
export function punish(fen: string, reply: string[]): string {
  if (!reply.length) return ''; const c = new Chess(fen), before = boardOf(fen); let m; try { m = c.move(mv(reply[0])); } catch { return ''; }
  const after = boardOf(c.fen()), to = sqIndex(m.to), me = m.color as Col;
  if (c.isCheckmate()) return `${m.san} is checkmate`;
  if (m.captured && see(before, to, me) > 0) { const def = attackers(before, to, flip(me)).length; return `the ${NAME[m.captured]} on ${m.to} ${def ? 'is not protected well enough' : 'is undefended'}, and ${m.san} wins material`; }
  const fk = forkOf(after, to); if (fk.length) return `${m.san} forks the ${list(fk.map(s => NAME[after[s].toLowerCase()]))}`;
  const d = new Chess(fen), sg = me === 'w' ? 1 : -1, base = material(before); let n = 0; for (const u of reply.slice(0, 7)) { try { d.move(mv(u)); n++; } catch { break; } }
  const swing = sg * (material(boardOf(d.fen())) - base); if (n >= 3 && swing >= 2) return `${m.san} starts a sequence that wins ${swing >= 8 ? 'a queen' : swing >= 5 ? 'a rook' : swing >= 3 ? 'a piece' : 'material'}`;
  return `${m.san} is a strong reply: it ${describe(fen, reply[0])}`;
}
export function openingAdvice(fen: string, ply: number, me: Col): string {
  const b = boardOf(fen), h = me === 'w' ? 0 : 56, minor = [1, 2, 5, 6].filter(f => b[h + f] && col(b[h + f]) === me && 'nb'.includes(b[h + f].toLowerCase())).length;
  const king = b.indexOf(me === 'w' ? 'K' : 'k'), hang = hanging(b, me), loot = hanging(b, flip(me));
  if (loot.length) return `Look at the ${NAME[b[loot[0]].toLowerCase()]} on ${'abcdefgh'[loot[0] & 7]}${(loot[0] >> 3) + 1}. Is it properly defended?`;
  if (hang.length) return `Careful: your ${NAME[b[hang[0]].toLowerCase()]} on ${'abcdefgh'[hang[0] & 7]}${(hang[0] >> 3) + 1} needs attention.`;
  if (ply < 24 && minor >= 2) return `You still have ${minor} minor pieces at home. Bringing them out is usually worth more than another pawn move.`;
  if (ply < 30 && king === h + 4) return 'Your king is still in the middle. Think about castling before the centre opens.';
  return 'Before you move, check three things: checks, captures and threats, for both sides.';
}
