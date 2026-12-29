import { Chess } from 'chess.js';
import { NAME } from './links';
import type { Game } from './store';
const tcOf = (t = '') => { const m = t.match(/^(\d+)(?:\+(\d+))?$/); return m ? `${+m[1] % 60 ? (+m[1] / 60).toFixed(1) : +m[1] / 60}+${m[2] ?? 0}` : t.includes('/') ? 'daily' : ''; };
/** Lichess only says "Normal", so work out how the game ended from the last move and the result. */
const ending = (t: string, last: string, r: string) => (last.endsWith('#') ? 'checkmate' : /forfeit/i.test(t) ? 'time' : /^normal$/i.test(t) ? (r === '1/2-1/2' ? 'draw' : 'resignation') : t);
export function splitPgn(t: string): string[] { return t.replace(/\r/g, '').split(/\n\s*\n(?=\[\w+ ")/).map(s => s.trim()).filter(Boolean); }
export function fromPgn(pgn: string, me = '', source = 'pgn'): Game | null {
  const c = new Chess(); try { c.loadPgn(pgn); } catch { return null; } const h = c.getHeaders(), sans = c.history(); if (!sans.length) return null;
  if (h.Variant && !/^(standard|from position)$/i.test(h.Variant)) return null;
  const val = (x?: string) => (x && x !== '?' ? x : ''), who = me.trim().toLowerCase(), white = val(h.White) || 'White', black = val(h.Black) || 'Black', d = val(h.UTCDate) || val(h.Date), ref = val(h.Link) || (/^https?:/.test(h.Site ?? '') ? h.Site! : '');
  const clocks = [...pgn.matchAll(/\[%clk (\d+):(\d+):([\d.]+)\]/g)].map(m => +m[1] * 3600 + +m[2] * 60 + +m[3]); let hash = 5381; for (const ch of ref || pgn) hash = ((hash * 33) ^ ch.charCodeAt(0)) >>> 0;
  const date = Date.parse(`${d.replace(/\./g, '-')}T${val(h.UTCTime) || '12:00:00'}Z`);
  return { id: 'i' + hash.toString(36), date: Number.isFinite(date) ? date : Date.now(), mode: 'import', white, black, we: +(h.WhiteElo ?? 0) || undefined, be: +(h.BlackElo ?? 0) || undefined, me: who && white.toLowerCase() === who ? 'w' : who && black.toLowerCase() === who ? 'b' : null, result: (['1-0', '0-1', '1/2-1/2'].includes(h.Result ?? '') ? h.Result : '*') as Game['result'], end: ending(val(h.Termination), sans[sans.length - 1], h.Result ?? ''), tc: tcOf(h.TimeControl), sans, clocks: clocks.length === sans.length ? clocks : undefined, fen: h.FEN ?? undefined, source, ref: ref || undefined };
}
async function ok(r: Response, who: string) { if (r.status === 404) throw new Error(`No player called "${who}" was found there.`); if (r.status === 429) throw new Error('That site is asking us to slow down. Wait a minute and try again.'); if (!r.ok) throw new Error(`The site answered with an error (${r.status}).`); return r; }
export async function fromChessCom(user: string, max: number): Promise<Game[]> {
  const u = encodeURIComponent(user.trim().toLowerCase()), a = (await (await ok(await fetch(`https://api.chess.com/pub/player/${u}/games/archives`), user)).json()).archives as string[], out: Game[] = [];
  for (const url of a.reverse()) { const g = (await (await ok(await fetch(url), user)).json()).games as { pgn?: string; rules: string }[]; for (const x of g.reverse()) { if (x.rules !== 'chess' || !x.pgn) continue; const p = fromPgn(x.pgn, user, 'chess.com'); if (p) out.push(p); if (out.length >= max) return out; } }
  return out;
}
export async function fromLichess(user: string, max: number): Promise<Game[]> { const r = await ok(await fetch(`https://lichess.org/api/games/user/${encodeURIComponent(user.trim())}?max=${max}&clocks=true&perfType=ultraBullet,bullet,blitz,rapid,classical,correspondence`, { headers: { Accept: 'application/x-chess-pgn' } }), user); return splitPgn(await r.text()).map(p => fromPgn(p, user, 'lichess')).filter((g): g is Game => !!g); }
export function toPgn(g: Game): string {
  const d = new Date(g.date), h: Record<string, string> = { Event: NAME, Site: g.ref ?? NAME, Date: `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`, White: g.white, Black: g.black, Result: g.result };
  if (g.we) h.WhiteElo = String(g.we); if (g.be) h.BlackElo = String(g.be); if (g.eco) h.ECO = g.eco; if (g.opening) h.Opening = g.opening; if (g.variant && g.variant !== 'standard') h.Variant = g.variant; if (g.fen) { h.SetUp = '1'; h.FEN = g.fen; }
  const p = (g.fen ?? 'x w - - 0 1').split(' '); let n = +p[5] || 1, w = p[1] === 'w', b = ''; g.sans.forEach((s, i) => { b += w ? `${n}. ${s} ` : `${i ? '' : n + '... '}${s} `; if (!w) n++; w = !w; });
  return Object.entries(h).map(([k, v]) => `[${k} "${v.replace(/"/g, "'")}"]`).join('\n') + `\n\n${b}${g.result}\n`;
}
