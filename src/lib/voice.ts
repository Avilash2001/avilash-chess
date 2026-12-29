// Turns what a browser thinks it heard into a move. Pure: words and legal moves in, an answer out.
// The spellings below are real mishearings; scripts/check-voice.mjs replays the recordings they came from.
/** A legal move, from chess.js or from the variant rules. Squares are the ones the board would be given. */
export interface Option { san: string; piece: string; from: string; to: string; captured?: string; promotion?: string }
export type Heard<T extends Option = Option> =
  | { kind: 'move'; move: T }
  | { kind: 'which'; moves: T[] } // more than one fits what was said
  | { kind: 'guess'; moves: T[] } // nothing fits exactly, but these sound like it
  | { kind: 'part'; text: string } // "bishop", and then a breath
  | { kind: 'illegal'; read: string }
  | { kind: 'cancel' } | { kind: 'unclear' };

const words = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => v.split(' ').map(w => [w, k]))) as Record<string, string>;
const PIECES = words({ k: 'king kings k', q: 'queen queens quinn q', r: 'rook rooks rock brook brooke ruke ruk look luke tower r', b: 'bishop bishops', n: 'knight knights night nights nite knife nike right horse n', p: 'pawn pawns pond prawn spawn pound porn pont ponto pontu punt' });
const FILES = words({ a: 'alpha alfa', b: 'bravo', c: 'charlie', d: 'delta', e: 'echo', f: 'foxtrot', g: 'golf', h: 'hotel' });
/** Words that sound like a letter. Trusted only when a number follows. */
const SOUNDS = words({ a: 'hey ay eh', b: 'be bee', c: 'see sea', d: 'dee', e: 'ee he', f: 'ef eff if', g: 'gee ji', h: 'age aitch each' });
const RANKS = words({ 1: 'one won', 2: 'two', 3: 'three free tree', 4: 'four fore', 5: 'five', 6: 'six sicks', 7: 'seven', 8: 'eight ate' });
const WHOLE = words({ b4: 'before', b6: 'basics', e2: 'youtube etoo eto e2o', e8: 'eat', a8: 'aid' });
const TAKES = /^(x|take|takes|taking|took|capture|captures|capturing|hits)$/;
/** Words that change nothing. Any other unknown word means the sentence was probably misheard. */
const FILLER = /^(a|an|the|to|too|on|onto|in|into|at|from|and|then|please|i|want|meant|mean|sorry|actually|my|move|moves|moving|play|plays|go|goes|it|becomes|become|becoming|promote|promotes|promoting|promotion|equals|check|checkmate|mate|with|file|row|side|chess|side)$/;
const STOPS = /^(no|nope|cancel|stop|wait|undo|wrong|not that)\b/, NO = /^(no|nope|cancel|stop|wait|undo|wrong|not that)( (no|nope|that|it|the|this|one|move|wait|stop|cancel|please|thanks|wrong|is|not))*$/, YES = /^(yes|yeah|yep|yup|ok|okay|correct|sure|right|exactly)( (yes|please|that|this|one|it|is|correct|right))*$/;
const RHYMES = 'bcdeg', NAME: Record<string, string> = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
const plain = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

interface Tok { t: 'piece' | 'file' | 'rank' | 'sq' | 'near' | 'x'; v: string }
function tokens(text: string): { toks: Tok[]; odd: boolean } {
  const w = plain(text).replace(/\bquinte?x\b|\bqu(ee|i)n+ ?tex\b/g, 'queen takes').replace(/^(etx|etax|ex)\b/, 'e takes').replace(/^8 ?x\b/, 'ea takes')
    // "nf3", "exd5", "d2h": run-together notation is cut into its letters and numbers
    .replace(/\b([kqrbn]?)([a-h]?)([1-8]?)(x?)([a-h])([1-8])([qrbn]?)\b/g, ' $1 $2 $3 $4 $5 $6 $7 ').trim().split(/\s+/);
  const toks: Tok[] = [], rank = (x?: string) => (x === undefined ? '' : /^[1-8]$/.test(x) ? x : RANKS[x] ?? ''); let odd = false;
  const square = (i: number) => !!WHOLE[w[i]] || /^[ptvzs][1-8]$/.test(w[i] ?? '') || (!!rank(w[i + 1]) && (/^[a-hptvzs]$/.test(w[i]) || !!FILES[w[i]] || !!SOUNDS[w[i]]));
  for (let i = 0; i < w.length; i++) {
    const it = w[i], n = w[i + 1], f = /^[a-h]$/.test(it) ? it : FILES[it] ?? (rank(n) ? SOUNDS[it] : undefined);
    // "e to" is e2 unless a destination follows ("b to d2"), and "e for" is e4.
    const r = rank(n) || (/^(to|too)$/.test(n ?? '') && !w[i + 2] ? '2' : n === 'for' ? '4' : ''), near = it.match(/^([ptvzs])([1-8])$/) ?? (/^[ptvzs]$/.test(it) && rank(n) ? [it + n, it, rank(n)] : null);
    if (it === 'ea') toks.push({ t: 'file', v: 'ea' }); // "8x": either letter
    else if (WHOLE[it]) toks.push({ t: 'sq', v: WHOLE[it] });
    else if (near) { toks.push({ t: 'near', v: near[1] + near[2] }); if (near[0].length > 1 && it.length === 1) i++; }
    else if (f && r) { toks.push({ t: 'sq', v: f + r }); i++; }
    else if (f && !(it === 'a' && PIECES[n ?? ''])) toks.push({ t: 'file', v: f });
    else if (PIECES[it]) toks.push({ t: 'piece', v: PIECES[it] });
    else if (rank(it) === '2' && toks.length && square(i + 1)) continue; // "knight 2 f3" is "knight to f3", not a knight on row 2
    else if (rank(it)) toks.push({ t: 'rank', v: rank(it) });
    else if (TAKES.test(it)) toks.push({ t: 'x', v: 'x' });
    else if (it && !FILLER.test(it)) odd = true;
  }
  return { toks, odd };
}
const inOrder = <T extends Option>(l: T[]) => [...l].sort((a, b) => +isLong(a) - +isLong(b) || (a.from + a.to).localeCompare(b.from + b.to));
const isCastle = (m: Option) => m.san.startsWith('O-O'), isLong = (m: Option) => m.san.startsWith('O-O-O');
const settle = <T extends Option>(l: T[], read: string): Heard<T> => (l.length === 1 ? { kind: 'move', move: l[0] } : l.length ? { kind: 'which', moves: inOrder(l) } : { kind: 'illegal', read });

export function understand<T extends Option>(text: string, legal: T[]): Heard<T> {
  const t = plain(text); if (!t) return { kind: 'unclear' }; if (NO.test(t)) return { kind: 'cancel' };
  const again = t.match(/^(?:no|nope) (.+)/); if (again) return understand(again[1], legal); // "no, knight to f3"
  const { toks, odd } = tokens(t), last = toks.map(k => k.t === 'sq' || k.t === 'near').lastIndexOf(true), zeros = /^[o0]( ?[o0]){1,2}$/.test(t);
  if (zeros || (/\bcastl/.test(t) && last < 0)) {
    const long = zeros ? t.replace(/ /g, '').length === 3 : /queen|long/.test(t), short = zeros ? !long : /king|short/.test(t);
    return settle(legal.filter(m => isCastle(m) && (long ? isLong(m) : short ? !isLong(m) : true)), long ? 'castle on the queen’s side' : short ? 'castle on the king’s side' : 'castle');
  }
  const pieces = toks.filter(k => k.t === 'piece').map(k => k.v), few = (l: T[], max: number): Heard<T> | null => (l.length && l.length <= max ? { kind: 'guess', moves: inOrder(l) } : null);
  const x = toks.findIndex(k => k.t === 'x'), goal = last >= 0 ? toks[last] : null, split = x >= 0 && (last < 0 || x < last) ? x : last >= 0 ? last : toks.length;
  const head = toks.slice(0, split), mid = split === x ? toks.slice(x + 1, last >= 0 ? last : undefined) : [], end = goal ? toks.slice(last + 1) : [];
  const said = head.find(k => k.t === 'piece')?.v ?? (/\bcastle\b/.test(t) ? 'r' : ''), from = head.filter(k => k.t === 'file' || k.t === 'rank' || k.t === 'sq'), prey = mid.find(k => k.t === 'piece')?.v ?? '', takes = split === x;
  const extra = end.find(k => k.t === 'piece')?.v ?? (end[0]?.v === 'b' ? 'b' : ''), becomes = /promot|pramod|becom|equals/.test(t); // "b8=B": that last b is a bishop
  if (!goal && !prey) {
    if (becomes && pieces.length) { const p = pieces[pieces.length - 1]; return settle(legal.filter(m => m.promotion === p), `promote to a ${NAME[p]}`); }
    const r = [...toks].reverse().find(k => k.t === 'rank')?.v; // the letter was lost: "rook takes 8", "8 queen"
    if (r) { const p = pieces[pieces.length - 1], up = toks.findIndex(k => k.t === 'rank') < toks.findIndex(k => k.t === 'piece'); const l = legal.filter(m => m.to[1] === r && !isCastle(m) && (up ? m.promotion === p : p ? m.piece === p && (!takes || !!m.captured) && (!m.promotion || m.promotion === 'q') : false)); return few(l, 4) ?? { kind: 'unclear' }; }
    return pieces.length === 1 && !odd && toks.length <= 2 ? { kind: 'part', text: t } : { kind: 'unclear' };
  }
  const to = goal?.t === 'sq' ? goal.v : '', bee = !said && from.length === 1 && from[0].v === 'b'; // "b c4" may be a bishop or the b-pawn
  let who = said; if (!who && !bee && (from.length ? from.every(k => k.t === 'file') : !takes)) who = 'p';
  const promo = extra && (!who || who === 'p') && /[18]$/.test(goal?.v ?? '') ? extra : '';
  const shape = (m: T, x: boolean, loose = false) => !isCastle(m) && (!prey || m.captured === prey) && (!x || !!m.captured) && (m.promotion ? m.promotion === (promo || 'q') : !promo)
    && (bee ? m.piece === 'b' || (m.piece === 'p' && m.from[0] === 'b') : (!who || m.piece === who) && from.every(k => (k.t === 'sq' ? m.from === k.v || (loose && k.v[1] === '2' && m.from[0] === k.v[0]) : [...k.v].some(c => m.from.includes(c)))));
  const fits = (x: boolean) => legal.filter(m => (!goal || m.to === to) && shape(m, x)), close = fits(takes), exact = close.length ? close : legal.filter(m => (!goal || m.to === to) && shape(m, takes, true)), /* "b2 d4" may be "b to d4" */ hits = exact.length || !takes ? exact : to && !prey ? fits(false) : []; // "to e2" is often heard as "takes e2"
  const read = [NAME[who] ?? '', from.map(k => k.v).join(' '), takes ? 'takes' : 'to', NAME[prey] ?? '', to, promo && `becomes a ${NAME[promo]}`].filter(Boolean).join(' ');
  if (hits.length) return odd && !said ? { kind: 'guess', moves: inOrder(hits) } : settle(hits, read); // a word was lost, and it may have been the piece
  if (goal) { // b, c, d, e and g rhyme, and f is easily heard as s
    const [f, r] = goal.v, sound = f === 's' ? 'fh' : f === 'f' ? '' : goal.t === 'near' || RHYMES.includes(f) ? RHYMES : ''; const l = few(legal.filter(m => m.to[1] === r && sound.includes(m.to[0]) && shape(m, takes)), 2); if (l) return l;
  }
  return to ? { kind: 'illegal', read } : prey ? { kind: 'illegal', read } : { kind: 'unclear' };
}
const ORDER = ['guess', 'illegal', 'part', 'unclear'];
/** Browsers offer several guesses at a sentence, best first. `before` is the start of a sentence that was cut in two. */
export function best<T extends Option>(guesses: string[], legal: T[], before = ''): Heard<T> {
  if (guesses[0] && understand(guesses[0], legal).kind === 'cancel') return { kind: 'cancel' };
  const pick = (l: Heard<T>[]): Heard<T> => {
    const top = l.find(h => h.kind === 'move' || h.kind === 'which'); if (top?.kind === 'which') return top; // a worse guess does not settle an open question
    const sure = [...new Map(l.flatMap(h => (h.kind === 'move' ? [[h.move.san, h.move] as const] : []))).values()];
    return sure.length > 1 ? { kind: 'guess', moves: sure.slice(0, 3) } : top ?? ORDER.map(k => l.find(h => h.kind === k)).find(Boolean) ?? { kind: 'unclear' };
  };
  const rest = before ? guesses.filter(g => tokens(g).toks[0]?.t !== 'piece') : []; // "bishop… knight to f3" is a change of mind
  if (rest.length === guesses.length && rest.length) { const h = pick(rest.map(g => understand(`${before} ${g}`, legal))); if (h.kind === 'move' || h.kind === 'which' || h.kind === 'guess') return h; }
  return pick(guesses.map(g => understand(g, legal)));
}
/** Whether a sentence is about the game at all, rather than a cough or the radio. */
export const aboutMoves = (text: string) => STOPS.test(plain(text)) || /\b(not|wrong|mean|meant|sorry|castl\w*)\b/.test(plain(text)) || tokens(text).toks.length > 0;
/** Whether an unfinished sentence already says no. */
export const stops = (text: string) => STOPS.test(plain(text));
/** Answers "Which one?": "the b one", "from b1", "the first", "yes", or the whole move again. Null when the sentence says something else. */
export function choose<T extends Option>(text: string, options: T[]): T | null {
  const t = plain(text), nth = ['first', 'second', 'third', 'fourth'].findIndex(w => t.includes(w)); if (nth >= 0) return options[nth] ?? null; // before "one" is taken for a row
  if (YES.test(t)) return options.length === 1 ? options[0] : null;
  const count = t.match(/^(?:the |number |option )*(\w+)$/)?.[1], k = count && (/^[1-8]$/.test(count) ? count : RANKS[count]); if (k) return options[+k - 1] ?? null;
  const { toks, odd } = tokens(t.replace(/\bones?\b/g, '')); if (!toks.length || odd) { const full = understand(t, options); return full.kind === 'move' ? full.move : null; }
  const goal = /\bto\b/.test(t) && !/\bfrom\b/.test(t) ? toks.filter(q => q.t === 'sq').at(-1) : undefined; // "knight to f3" is not the knight on f3
  const took = toks.findIndex(q => q.t === 'x'), by = options.filter(m => toks.every(q => (q === goal ? m.to === q.v : q.t === 'piece' ? (took >= 0 && toks.indexOf(q) > took ? m.captured === q.v || m.promotion === q.v : m.piece === q.v || m.promotion === q.v) : q.t === 'sq' ? m.from === q.v || m.to === q.v : q.t === 'x' ? !!m.captured : q.t === 'near' ? false : [...q.v].some(c => m.from.includes(c)))));
  if (by.length === 1) return by[0]; const full = understand(t, options); return full.kind === 'move' ? full.move : null;
}
