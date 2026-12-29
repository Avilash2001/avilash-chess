import { Chess } from 'chess.js';
import { engine } from './engine';
import { explorer, epd } from './data';
export interface Bot { id: string; name: string; elo: number; line: string; book: number; style?: 'attack' | 'trade' | 'pawn' }
export const BOTS: Bot[] = [
  { id: 'pip', name: 'Pip', elo: 250, line: 'Just learned how the horse moves. Very excited about it.', book: 0 },
  { id: 'juno', name: 'Juno', elo: 400, line: 'Grabs anything that is not nailed down.', book: 0, style: 'trade' },
  { id: 'moss', name: 'Moss', elo: 550, line: 'Pushes pawns and hopes for the best.', book: 0, style: 'pawn' },
  { id: 'teodor', name: 'Teodor', elo: 700, line: 'Knows one trap. Will try it every game.', book: 2, style: 'attack' },
  { id: 'wren', name: 'Wren', elo: 850, line: 'Careful in the opening, dizzy in the middlegame.', book: 6 },
  { id: 'bao', name: 'Bao', elo: 1000, line: 'Plays in the park on Sundays and rarely hangs a queen.', book: 6 },
  { id: 'ines', name: 'Inés', elo: 1150, line: 'Throws everything at your king.', book: 8, style: 'attack' },
  { id: 'halvard', name: 'Halvard', elo: 1300, line: 'Solid, patient, happy to trade into an endgame.', book: 8, style: 'trade' },
  { id: 'saffi', name: 'Saffi', elo: 1450, line: 'Club regular. Punishes loose pieces.', book: 10 },
  { id: 'okoro', name: 'Okoro', elo: 1600, line: 'Sees two moves further than you would like.', book: 12 },
  { id: 'marguerite', name: 'Marguerite', elo: 1800, line: 'Has a reply prepared for that opening.', book: 14 },
  { id: 'dmitar', name: 'Dmitar', elo: 2000, line: 'Turns small advantages into long afternoons.', book: 16 },
  { id: 'yuki', name: 'Yuki', elo: 2200, line: 'Master strength. Calm until it is too late.', book: 18 },
  { id: 'castellan', name: 'The Castellan', elo: 2500, line: 'Nothing gets through.', book: 20 },
  { id: 'vesper', name: 'Vesper', elo: 2800, line: 'Plays as if the answer key were open.', book: 20 },
  { id: 'meridian', name: 'Meridian', elo: 3200, line: 'The engine with the limiter off. Good luck.', book: 0 },
];
export const custom = (elo: number): Bot => ({ id: 'custom', name: `Engine ${elo}`, elo, line: 'Set to the strength you chose.', book: 8 });
/** Starts fetching what a bot needs before it is asked to move. */
export const warm = (bot: Bot, standard = true) => { if (standard && bot.book) void explorer().catch(() => {}); void engine('bot').ready(); };
export async function botMove(fen: string, ply: number, bot: Bot, standard = true): Promise<string> {
  const c = new Chess(fen), legal = c.moves({ verbose: true }); if (legal.length === 1) return legal[0].lan;
  if (standard && ply < bot.book) { try { const s = (await Promise.race([explorer(), new Promise<never>((_, no) => setTimeout(no, 5000))])).positions[epd(fen)]; if (s) { const t = s.map(m => m[1] + m[2] + m[3]), sum = t.reduce((a, b) => a + b, 0); let x = Math.random() * sum; for (let i = 0; i < s.length; i++) { x -= t[i]; if (x <= 0 && t[i] / sum > 0.03) return c.move(s[i][0]).lan; } } } catch { /* no book, think instead */ } }
  const e = engine('bot');
  if (bot.elo >= 3000) return (await e.go(fen, { movetime: 1200 })).best;
  if (bot.elo >= 1350) return (await e.go(fen, { elo: bot.elo, movetime: 350 })).best;
  // Below the engine's own floor: look shallowly at every move, then choose with human-sized error.
  const skill = Math.max(0, Math.min(1, (bot.elo - 200) / 1600)), oversight = 0.55 * (1 - skill) ** 1.4, temp = 30 + 260 * (1 - skill) ** 1.5;
  if (Math.random() < oversight) { const w = legal.map(m => 1 + (m.captured ? 2.5 : 0) + (m.san.includes('+') ? 1 : 0) + (bot.style === 'pawn' && m.piece === 'p' ? 3 : 0)); let x = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) { x -= w[i]; if (x <= 0) return legal[i].lan; } }
  const r = await e.go(fen, { depth: skill > 0.5 ? 5 : skill > 0.25 ? 4 : 3, multipv: Math.min(legal.length, 24) }); if (!r.lines.length) return r.best;
  const sg = c.turn() === 'w' ? 1 : -1, val = r.lines.map(l => { const m = legal.find(x => x.lan === l.pv[0]); let v = l.mate !== null ? sg * Math.sign(l.mate) * 1500 : sg * (l.cp ?? 0); if (m) { if (bot.style === 'attack' && m.san.includes('+')) v += 40; if (bot.style === 'trade' && m.captured) v += 45; if (bot.style === 'pawn' && m.piece === 'p') v += 45; } return v; });
  const top = Math.max(...val), p = val.map(v => Math.exp((v - top) / temp)); let x = Math.random() * p.reduce((a, b) => a + b, 0); for (let i = 0; i < p.length; i++) { x -= p[i]; if (x <= 0) return r.lines[i].pv[0]; } return r.best;
}
