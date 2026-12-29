// Rules engine for chess and the variants chess.js does not cover. Squares: 0 = a1 ... 63 = h8.
export type VariantId = 'standard' | 'chess960' | 'crazyhouse' | 'koth' | 'threecheck' | 'atomic' | 'antichess' | 'horde' | 'fog';
export type Color = 'w' | 'b';
export interface VMove { from: number; to: number; promo?: string; drop?: string; castle?: 'K' | 'Q'; ep?: boolean }
export interface VResult { winner: Color | null; reason: string }
export interface VState {
  variant: VariantId; board: string[]; turn: Color; castle: Record<string, number>; ep: number; half: number; full: number;
  pocket: Record<Color, Record<string, number>>; promoted: boolean[]; checks: Record<Color, number>; reps: string[];
}
export const VARIANTS: { id: VariantId; name: string; blurb: string }[] = [
  { id: 'chess960', name: 'Chess960', blurb: 'The back rank is shuffled, so memorised openings are no help.' },
  { id: 'crazyhouse', name: 'Crazyhouse', blurb: 'Captured pieces switch sides. Drop them back on the board as your move.' },
  { id: 'threecheck', name: 'Three-check', blurb: 'Give check three times and you win.' },
  { id: 'koth', name: 'King of the Hill', blurb: 'Walk your king to one of the four centre squares to win.' },
  { id: 'atomic', name: 'Atomic', blurb: 'Every capture explodes, taking the pieces around it. Blow up the king to win.' },
  { id: 'antichess', name: 'Antichess', blurb: 'Captures are forced. Lose all your pieces to win.' },
  { id: 'horde', name: 'Horde', blurb: 'White has 36 pawns and no king. Black must capture every one.' },
  { id: 'fog', name: 'Fog of War', blurb: 'You only see squares your pieces can reach. Capture the king to win.' },
];
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const HORDE = 'rnbqkbnr/pppppppp/8/1PP2PP1/PPPPPPPP/PPPPPPPP/PPPPPPPP/PPPPPPPP w kq - 0 1';
export const sqName = (s: number) => 'abcdefgh'[s & 7] + ((s >> 3) + 1);
export const sqIndex = (n: string) => n.charCodeAt(0) - 97 + (n.charCodeAt(1) - 49) * 8;
const colorOf = (p: string): Color | null => (p === '' ? null : p < 'a' ? 'w' : 'b');
const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');
const own = (c: Color, t: string) => (c === 'w' ? t.toUpperCase() : t);
const step = (s: number, df: number, dr: number) => { const f = (s & 7) + df, r = (s >> 3) + dr; return f < 0 || f > 7 || r < 0 || r > 7 ? -1 : r * 8 + f; };
const N = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const D = [[1, 1], [1, -1], [-1, -1], [-1, 1]], O = [[1, 0], [-1, 0], [0, 1], [0, -1]], K8 = [...D, ...O];
const noKingRule = (v: VariantId) => v === 'antichess' || v === 'fog';

export function backRank960(n = Math.floor(Math.random() * 960)): string {
  const r: string[] = Array(8).fill(''); let k = n;
  r[(k % 4) * 2 + 1] = 'b'; k = Math.floor(k / 4); r[(k % 4) * 2] = 'b'; k = Math.floor(k / 4);
  const free = () => r.map((x, i) => (x ? -1 : i)).filter(i => i >= 0);
  r[free()[k % 6]] = 'q'; k = Math.floor(k / 6);
  const pairs = [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]][k]; const f = free();
  r[f[pairs[0]]] = 'n'; r[f[pairs[1]]] = 'n'; const g = free(); r[g[0]] = 'r'; r[g[1]] = 'k'; r[g[2]] = 'r';
  return r.join('');
}
export function initial(variant: VariantId, seed?: number): VState {
  if (variant === 'horde') return parse(HORDE, variant);
  if (variant === 'chess960') { const b = backRank960(seed); return parse(`${b}/pppppppp/8/8/8/8/PPPPPPPP/${b.toUpperCase()} w KQkq - 0 1`, variant); }
  return parse(START, variant);
}
export function parse(fen: string, variant: VariantId): VState {
  const [bd, turn = 'w', cr = '-', ep = '-', half = '0', full = '1'] = fen.split(' ');
  const board: string[] = Array(64).fill(''), promoted: boolean[] = Array(64).fill(false);
  const pocket = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } } as VState['pocket'];
  let place = bd; const m = bd.match(/^(.*)\[(.*)\]$/);
  if (m) { place = m[1]; for (const c of m[2]) if (c !== '-') pocket[c < 'a' ? 'w' : 'b'][c.toLowerCase()]++; }
  let r = 7, f = 0, last = 0;
  for (const c of place) { if (c === '/') { r--; f = 0; } else if (c >= '1' && c <= '8') f += +c; else if (c === '~') promoted[last] = true; else { last = r * 8 + f; board[last] = c; f++; } }
  const castle: Record<string, number> = { K: -1, Q: -1, k: -1, q: -1 };
  if (variant !== 'antichess') for (const c of cr) {
    if (c === '-') continue; const w = c < 'a', rank = w ? 0 : 56, king = board.indexOf(w ? 'K' : 'k'), rook = w ? 'R' : 'r', l = c.toLowerCase();
    if (l === 'k') { for (let i = 7; i > (king & 7); i--) if (board[rank + i] === rook) { castle[w ? 'K' : 'k'] = rank + i; break; } }
    else if (l === 'q') { for (let i = 0; i < (king & 7); i++) if (board[rank + i] === rook) { castle[w ? 'Q' : 'q'] = rank + i; break; } }
    else { const s = rank + l.charCodeAt(0) - 97; const side = (s & 7) > (king & 7) ? 'K' : 'Q'; castle[w ? side : side.toLowerCase()] = s; }
  }
  return { variant, board, turn: turn as Color, castle, ep: ep === '-' ? -1 : sqIndex(ep), half: +half, full: +full, pocket, promoted, checks: { w: 0, b: 0 }, reps: [] };
}
export function toFen(s: VState): string {
  let out = '';
  for (let r = 7; r >= 0; r--) { let e = 0; for (let f = 0; f < 8; f++) { const p = s.board[r * 8 + f]; if (!p) e++; else { if (e) { out += e; e = 0; } out += p; if (s.promoted[r * 8 + f]) out += '~'; } } if (e) out += e; if (r) out += '/'; }
  if (s.variant === 'crazyhouse') { let k = ''; for (const c of ['w', 'b'] as Color[]) for (const t of 'qrbnp') k += own(c, t).repeat(s.pocket[c][t]); out += `[${k}]`; }
  const cr = 'KQkq'.split('').filter(c => s.castle[c] >= 0).join('') || '-';
  return `${out} ${s.turn} ${cr} ${s.ep >= 0 ? sqName(s.ep) : '-'} ${s.half} ${s.full}`;
}
export function attacked(b: string[], sq: number, by: Color): boolean {
  const pd = by === 'w' ? -1 : 1;
  for (const df of [-1, 1]) { const t = step(sq, df, pd); if (t >= 0 && b[t] === own(by, 'p')) return true; }
  for (const [x, y] of N) { const t = step(sq, x, y); if (t >= 0 && b[t] === own(by, 'n')) return true; }
  for (const [x, y] of K8) { const t = step(sq, x, y); if (t >= 0 && b[t] === own(by, 'k')) return true; }
  for (const [dirs, a] of [[D, 'b'], [O, 'r']] as [number[][], string][]) for (const [x, y] of dirs) { let t = step(sq, x, y); while (t >= 0 && !b[t]) t = step(t, x, y); if (t >= 0 && (b[t] === own(by, a) || b[t] === own(by, 'q'))) return true; }
  return false;
}
const kingSq = (s: VState, c: Color) => s.board.indexOf(own(c, 'k'));
export function inCheck(s: VState, c: Color = s.turn): boolean {
  if (noKingRule(s.variant)) return false; const k = kingSq(s, c); if (k < 0) return false;
  if (s.variant === 'atomic') { const e = kingSq(s, other(c)); if (e >= 0 && Math.max(Math.abs((k & 7) - (e & 7)), Math.abs((k >> 3) - (e >> 3))) <= 1) return false; }
  return attacked(s.board, k, other(c));
}
function pseudo(s: VState): VMove[] {
  const out: VMove[] = [], me = s.turn, b = s.board, up = me === 'w' ? 1 : -1;
  const add = (from: number, to: number, ep?: boolean) => {
    const r = to >> 3; if (b[from].toLowerCase() === 'p' && (r === 0 || r === 7)) { for (const p of s.variant === 'antichess' ? 'qrbnk' : 'qrbn') out.push({ from, to, promo: p }); } else out.push(ep ? { from, to, ep } : { from, to });
  };
  for (let i = 0; i < 64; i++) {
    const p = b[i]; if (!p || colorOf(p) !== me) continue; const t = p.toLowerCase();
    if (t === 'p') {
      const one = step(i, 0, up);
      if (one >= 0 && !b[one]) { add(i, one); const rk = i >> 3, two = step(one, 0, up); if ((rk === (me === 'w' ? 1 : 6) || (s.variant === 'horde' && me === 'w' && rk === 0)) && two >= 0 && !b[two]) add(i, two); }
      for (const df of [-1, 1]) { const c = step(i, df, up); if (c < 0) continue; if (b[c] && colorOf(b[c]) !== me) add(i, c); else if (c === s.ep && !b[c]) add(i, c, true); }
    } else if (t === 'n' || t === 'k') { for (const [x, y] of t === 'n' ? N : K8) { const c = step(i, x, y); if (c >= 0 && colorOf(b[c]) !== me) add(i, c); } }
    else for (const [x, y] of t === 'b' ? D : t === 'r' ? O : K8) { let c = step(i, x, y); while (c >= 0) { if (colorOf(b[c]) === me) break; add(i, c); if (b[c]) break; c = step(c, x, y); } }
  }
  if (s.variant === 'crazyhouse') for (const t of 'pnbrq') if (s.pocket[me][t]) for (let i = 0; i < 64; i++) { const r = i >> 3; if (!b[i] && !(t === 'p' && (r === 0 || r === 7))) out.push({ from: -1, to: i, drop: t }); }
  const k = kingSq(s, me);
  if (k >= 0 && !(s.variant !== 'fog' && inCheck(s))) for (const side of ['K', 'Q'] as const) {
    const rook = s.castle[me === 'w' ? side : side.toLowerCase()]; if (rook < 0) continue;
    const rank = me === 'w' ? 0 : 56, kt = rank + (side === 'K' ? 6 : 2), rt = rank + (side === 'K' ? 5 : 3);
    const lo = Math.min(k, kt, rook, rt), hi = Math.max(k, kt, rook, rt); let ok = true;
    for (let i = lo; i <= hi && ok; i++) if (i !== k && i !== rook && b[i]) ok = false;
    if (ok && s.variant !== 'fog') { const bb = b.slice(); bb[k] = ''; for (let i = Math.min(k, kt); i <= Math.max(k, kt) && ok; i++) if (attackedV(s, bb, i, other(me))) ok = false; }
    if (ok) out.push({ from: k, to: kt, castle: side });
  }
  return out;
}
function attackedV(s: VState, b: string[], sq: number, by: Color) {
  if (s.variant === 'atomic') { const e = b.indexOf(own(by, 'k')); if (e >= 0 && Math.max(Math.abs((sq & 7) - (e & 7)), Math.abs((sq >> 3) - (e >> 3))) <= 1) return false; }
  return attacked(b, sq, by);
}
const isCapture = (s: VState, m: VMove) => !m.castle && !m.drop && (!!s.board[m.to] || !!m.ep);
export function play(s: VState, m: VMove): VState {
  const me = s.turn, opp = other(me), board = s.board.slice(), promoted = s.promoted.slice(), castle = { ...s.castle };
  const pocket = { w: { ...s.pocket.w }, b: { ...s.pocket.b } }, checks = { ...s.checks }; let ep = -1, half = s.half + 1;
  const drop = (sq: number) => { for (const c in castle) if (castle[c] === sq) castle[c] = -1; };
  if (m.drop) { board[m.to] = own(me, m.drop); pocket[me][m.drop]--; half = 0; }
  else if (m.castle) {
    const key = me === 'w' ? m.castle : m.castle.toLowerCase(), rook = castle[key], rank = me === 'w' ? 0 : 56;
    board[m.from] = ''; board[rook] = ''; board[rank + (m.castle === 'K' ? 6 : 2)] = own(me, 'k'); board[rank + (m.castle === 'K' ? 5 : 3)] = own(me, 'r');
    castle[me === 'w' ? 'K' : 'k'] = -1; castle[me === 'w' ? 'Q' : 'q'] = -1;
  } else {
    const p = board[m.from], cap = m.ep ? m.to + (me === 'w' ? -8 : 8) : board[m.to] ? m.to : -1;
    if (cap >= 0) { half = 0; if (s.variant === 'crazyhouse') { const t = promoted[cap] ? 'p' : board[cap].toLowerCase(); if (t !== 'k') pocket[me][t]++; } board[cap] = ''; promoted[cap] = false; drop(cap); }
    board[m.from] = ''; board[m.to] = m.promo ? own(me, m.promo) : p; promoted[m.to] = m.promo ? true : promoted[m.from]; promoted[m.from] = false;
    if (p.toLowerCase() === 'p') { half = 0; if (Math.abs(m.to - m.from) === 16 && !(s.variant === 'horde' && me === 'w' && m.from < 8)) ep = (m.to + m.from) / 2; }
    if (p.toLowerCase() === 'k') { castle[me === 'w' ? 'K' : 'k'] = -1; castle[me === 'w' ? 'Q' : 'q'] = -1; }
    drop(m.from);
    if (cap >= 0 && s.variant === 'atomic') { board[m.to] = ''; for (const [x, y] of K8) { const t = step(m.to, x, y); if (t >= 0 && board[t] && board[t].toLowerCase() !== 'p') { board[t] = ''; drop(t); } } }
  }
  const n: VState = { variant: s.variant, board, turn: opp, castle, ep, half, full: s.full + (me === 'b' ? 1 : 0), pocket, promoted, checks, reps: s.reps };
  if (s.variant === 'threecheck' && inCheck(n)) checks[me]++;
  return n;
}
/** play() plus repetition history; use this for real games, play() for search. */
export function commit(s: VState, m: VMove): VState { const n = play(s, m); n.reps = [...s.reps, toFen(n).split(' ').slice(0, 4).join(' ')]; return n; }
function goalOver(s: VState): boolean {
  const just = other(s.turn);
  if (s.variant === 'koth') return [27, 28, 35, 36].includes(kingSq(s, just));
  if (s.variant === 'threecheck') return s.checks[just] >= 3;
  if (s.variant === 'atomic' || s.variant === 'fog') return kingSq(s, s.turn) < 0;
  if (s.variant === 'horde') return s.turn === 'w' && !s.board.some(p => p && p < 'a');
  return false;
}
export function moves(s: VState): VMove[] {
  if (goalOver(s)) return [];
  let list = pseudo(s); const me = s.turn;
  if (s.variant === 'fog') return list;
  if (s.variant === 'antichess') { const c = list.filter(m => isCapture(s, m)); return c.length ? c : list; }
  if (s.variant === 'atomic') list = list.filter(m => !(isCapture(s, m) && s.board[m.from].toLowerCase() === 'k'));
  return list.filter(m => {
    if (m.castle && s.variant !== 'chess960') return true;
    const n = play(s, m);
    if (s.variant === 'atomic') { if (kingSq(n, me) < 0) return false; if (kingSq(n, n.turn) < 0) return true; }
    return !inCheck(n, me);
  });
}
export function result(s: VState): VResult | null {
  const just = other(s.turn);
  if (goalOver(s)) return { winner: just, reason: { koth: 'king reached the hill', threecheck: 'third check', atomic: 'king exploded', fog: 'king captured', horde: 'horde destroyed' }[s.variant as string] ?? 'goal reached' };
  if (!moves(s).length) {
    if (s.variant === 'antichess') return { winner: s.turn, reason: s.board.some(p => colorOf(p) === s.turn) ? 'no moves left' : 'all pieces lost' };
    return inCheck(s) ? { winner: just, reason: 'checkmate' } : { winner: null, reason: 'stalemate' };
  }
  if (s.half >= 100) return { winner: null, reason: 'fifty-move rule' };
  const last = s.reps[s.reps.length - 1]; if (last && s.reps.filter(r => r === last).length >= 3) return { winner: null, reason: 'threefold repetition' };
  return null;
}
export function san(s: VState, m: VMove): string {
  let t: string; const n = play(s, m);
  if (m.castle) t = m.castle === 'K' ? 'O-O' : 'O-O-O';
  else if (m.drop) t = `${m.drop.toUpperCase()}@${sqName(m.to)}`;
  else {
    const p = s.board[m.from].toUpperCase(), cap = isCapture(s, m) ? 'x' : '';
    if (p === 'P') t = (cap ? sqName(m.from)[0] + 'x' : '') + sqName(m.to) + (m.promo ? '=' + m.promo.toUpperCase() : '');
    else { const a = moves(s).filter(x => x.from >= 0 && x.from !== m.from && x.to === m.to && !x.castle && s.board[x.from] === s.board[m.from]); let d = ''; if (a.length) { const nm = sqName(m.from); d = a.every(x => sqName(x.from)[0] !== nm[0]) ? nm[0] : a.every(x => sqName(x.from)[1] !== nm[1]) ? nm[1] : nm; } t = p + d + cap + sqName(m.to); }
  }
  if (inCheck(n)) t += moves(n).length ? '+' : '#';
  return t;
}
export const encode = (m: VMove) => (m.drop ? `${m.drop.toUpperCase()}@${sqName(m.to)}` : m.castle ? `O-${m.castle}` : sqName(m.from) + sqName(m.to) + (m.promo ?? ''));
export const decode = (s: VState, t: string) => moves(s).find(m => encode(m) === t);
export function visible(s: VState, c: Color): Set<number> {
  const seen = new Set<number>(); s.board.forEach((p, i) => { if (colorOf(p) === c) seen.add(i); });
  for (const m of pseudo({ ...s, turn: c, ep: s.turn === c ? s.ep : -1 })) seen.add(m.to);
  const up = c === 'w' ? 1 : -1; s.board.forEach((p, i) => { if (p === own(c, 'p')) { const t = step(i, 0, up); if (t >= 0) seen.add(t); } });
  return seen;
}
export function perft(s: VState, d: number): number { const l = moves(s); if (d === 1) return l.length; let n = 0; for (const m of l) n += perft(play(s, m), d - 1); return n; }

// ---- small alpha-beta player for the variants ----
const VAL: Record<string, number> = { p: 100, n: 310, b: 325, r: 500, q: 930, k: 0 };
function evaluate(s: VState): number {
  let v = 0; const anti = s.variant === 'antichess';
  for (let i = 0; i < 64; i++) {
    const p = s.board[i]; if (!p) continue; const t = p.toLowerCase(), sg = p < 'a' ? 1 : -1, f = i & 7, r = p < 'a' ? i >> 3 : 7 - (i >> 3);
    if (anti) { v -= sg * (t === 'p' ? 100 : 200); continue; }
    const c = 3.5 - Math.max(Math.abs(f - 3.5), Math.abs((i >> 3) - 3.5)); let x = VAL[t];
    if (t === 'p') x += r * r * 2 + (f > 1 && f < 6 ? c * 6 : 0); else if (t === 'n' || t === 'b') x += c * 9 + (r ? 8 : 0); else if (t === 'q') x += c * 2; else if (t === 'k') x += s.variant === 'koth' ? c * 28 : r === 0 && (f > 5 || f < 3) ? 30 : -r * 9;
    if (s.variant === 'horde' && p === 'P') x = 45 + r * 8;
    v += sg * x;
  }
  for (const c of ['w', 'b'] as Color[]) { const sg = c === 'w' ? 1 : -1; for (const t in s.pocket[c]) v += sg * s.pocket[c][t] * VAL[t] * 1.1; if (s.variant === 'threecheck') v += sg * [0, 150, 450, 0][Math.min(3, s.checks[c])]; }
  return s.turn === 'w' ? v : -v;
}
export function search(s: VState, ms: number, maxDepth: number): VMove | null {
  const end = Date.now() + ms; let out = false, nodes = 0;
  const order = (st: VState, l: VMove[], first?: VMove) => l.map(m => { let k = 0; if (first && encode(m) === encode(first)) k = 1e6; else if (isCapture(st, m)) k = 1000 + VAL[(st.board[m.to] || 'p').toLowerCase()] * 10 - VAL[st.board[m.from].toLowerCase()]; else if (m.promo) k = 900; return { m, k }; }).sort((a, b) => b.k - a.k).map(x => x.m);
  const neg = (st: VState, d: number, a: number, b: number, ply: number): number => {
    if ((++nodes & 127) === 0 && Date.now() > end) out = true; if (out) return 0;
    const l = moves(st);
    if (!l.length) { const r = result(st); return !r || !r.winner ? 0 : r.winner === st.turn ? 1e5 - ply : -1e5 + ply; }
    if (d <= 0) { const e = evaluate(st); if (d <= -3 || st.variant === 'antichess' || st.variant === 'atomic') return e; if (e >= b) return e; a = Math.max(a, e); for (const m of order(st, l.filter(x => isCapture(st, x)))) { a = Math.max(a, -neg(play(st, m), d - 1, -b, -a, ply + 1)); if (a >= b) break; } return a; }
    for (const m of order(st, l)) { a = Math.max(a, -neg(play(st, m), d - 1, -b, -a, ply + 1)); if (a >= b || out) break; }
    return a;
  };
  const root = moves(s); if (!root.length) return null; let best = root[Math.floor(Math.random() * root.length)];
  for (let d = 1; d <= maxDepth && !out; d++) { let a = -1e9, cur: VMove | null = null; for (const m of order(s, root, best)) { const v = -neg(play(s, m), d - 1, -1e9, -a, 1) + (d === 1 ? Math.random() * 8 : 0); if (out) break; if (v > a) { a = v; cur = m; } } if (cur && !out) best = cur; }
  return best;
}
export const variantName = (v: string) => (v === 'standard' ? 'Standard' : VARIANTS.find(x => x.id === v)?.name ?? v);
