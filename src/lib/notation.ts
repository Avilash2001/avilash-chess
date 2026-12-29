// Chess notation in plain English, and back again.
export type Role = 'piece' | 'from' | 'takes' | 'square' | 'promo' | 'check' | 'castle' | 'mark';
export interface Part { text: string; role: Role; says: string }
export const PIECE: Record<string, string> = { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', P: 'pawn' };
export const MARK: Record<string, string> = { '!!': 'a brilliant move', '!': 'a good move', '!?': 'an interesting move', '?!': 'a doubtful move', '?': 'a mistake', '??': 'a blunder' };
const SAN = /^([KQRBN])?([a-h]?[1-8]?)(x)?([a-h][1-8])(=[QRBN])?([+#])?([!?]{1,2})?$/, CASTLE = /^(O-O-O|O-O)([+#])?([!?]{1,2})?$/;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const tail = (check?: string, mark?: string): Part[] => [...(check ? [{ text: check, role: 'check' as const, says: check === '#' ? 'checkmate' : 'check' }] : []), ...(mark ? [{ text: mark, role: 'mark' as const, says: MARK[mark] ?? 'a comment' }] : [])];
/** Splits a move into the pieces of meaning it is made of. Null for anything that is not a standard move. */
export function parts(san: string): Part[] | null {
  const c = san.match(CASTLE); if (c) return [{ text: c[1], role: 'castle', says: c[1] === 'O-O' ? 'castle on the king’s side' : 'castle on the queen’s side' }, ...tail(c[2], c[3])];
  const m = san.match(SAN); if (!m) return null; const [, p, from, x, to, promo, check, mark] = m;
  const where = !from ? '' : from.length === 2 ? `the one on ${from}` : /[a-h]/.test(from) ? (p ? `the one on the ${from}-file` : `the pawn on the ${from}-file`) : `the one on row ${from}`;
  return [...(p ? [{ text: p, role: 'piece' as const, says: PIECE[p] }] : []), ...(from ? [{ text: from, role: 'from' as const, says: where }] : []), ...(x ? [{ text: 'x', role: 'takes' as const, says: 'takes' }] : []), { text: to, role: 'square', says: `on ${to}` }, ...(promo ? [{ text: promo, role: 'promo' as const, says: `becomes a ${PIECE[promo[1]]}` }] : []), ...tail(check, mark)];
}
/** "Nxe5+" becomes "Knight takes on e5, check". */
export function say(san: string): string {
  const c = san.match(CASTLE), m = san.match(SAN); if (!c && !m) return '';
  const end = (k?: string) => (k === '#' ? ', checkmate' : k === '+' ? ', check' : ''); if (c) return (c[1] === 'O-O' ? 'Castles on the king’s side' : 'Castles on the queen’s side') + end(c[2]);
  const [, p, from, x, to, promo, check] = m!, who = cap(PIECE[p ?? 'P']), which = !from ? '' : from.length === 2 ? ` from ${from}` : /[a-h]/.test(from) ? ` from the ${from}-file` : ` from row ${from}`;
  return `${who}${which} ${x ? `takes on ${to}` : `to ${to}`}${promo ? ` and becomes a ${PIECE[promo[1]]}` : ''}${end(check)}`;
}
const WORD: Record<string, string> = { king: 'K', queen: 'Q', rook: 'R', castle: 'R', tower: 'R', bishop: 'B', knight: 'N', horse: 'N', pawn: 'P' };
/** Understands "knight to f3", "queen takes d5" or "castle", as well as plain notation typed carelessly. */
export function hear(text: string, legal: string[]): string | null {
  const t = text.trim().toLowerCase().replace(/[.,!?]/g, ''); if (!t) return null; const bare = (s: string) => s.toLowerCase().replace(/[x+#=\s-]/g, '').replace(/0/g, 'o');
  const only = (l: string[]) => (l.length === 1 ? l[0] : null);
  // Case matters for one pair only: "Bc4" is a bishop and "bc4" is a pawn.
  const exact = legal.filter(s => s.replace(/[+#]/g, '') === text.trim().replace(/[+#]/g, '').replace(/0/g, 'O')); if (exact.length) return only(exact);
  const loose = legal.filter(s => bare(s) === bare(t)); if (loose.length) return only(loose.length > 1 ? loose.filter(s => /^[KQRBN]/.test(s) === /^[KQRBN]/.test(text.trim())) : loose);
  if (/^castles?\b/.test(t) && !/[a-h][1-8]/.test(t)) return only(legal.filter(s => (/(queen|long)/.test(t) ? /^O-O-O/ : /^O-O(?!-)/).test(s)));
  const sq = t.match(/[a-h][1-8]/g), names = t.match(/\b(king|queen|rook|castle|tower|bishop|knight|horse|pawn)\b/g); if (!sq || !names) return null;
  const to = sq[sq.length - 1], turn = /(become|promote|equals|=)/.test(t) && names.length > 1 ? WORD[names[names.length - 1]] : '', who = WORD[names[0]];
  const hits = legal.filter(s => { const p = parts(s); if (!p) return false; const f = (r: Role) => p.find(q => q.role === r)?.text; return f('square') === to && (f('piece') ?? 'P') === who && (sq.length < 2 || !f('from') || sq[0].includes(f('from')!)) && (f('promo') ? (turn ? f('promo') === '=' + turn : f('promo') === '=Q') : true); });
  return only(hits);
}
