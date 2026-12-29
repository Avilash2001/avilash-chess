import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Chess } from 'chess.js';
import { parts, say } from '../lib/notation';
/** A move split into its parts, each with its own colour block. The colours mean the same thing everywhere. */
export function Token({ san, label, size = '' }: { san: string; label?: boolean; size?: 'big' | 'small' | '' }) {
  const p = parts(san); if (!p) return <b className="tok">{san}</b>;
  return <span className={`tok ${size}`} role="img" aria-label={`${san}: ${say(san)}`}>{p.map((x, i) => <span key={i} data-role={x.role} aria-hidden="true"><b>{x.text}</b><i />{label && <small>{x.says}</small>}</span>)}</span>;
}
/** The line under a move list that says the current move in words. */
export function Says({ san, turn, black }: { san?: string; turn?: number; black?: boolean }) { const s = san && say(san); return s ? <p className="says"><span><b className="num">{turn ? `${turn}${black ? '…' : '.'} ` : ''}{san}</b> {s}.</span> <Link to="/notation">Learn to read moves</Link></p> : null; }
export const useAfter = (fen: string, san: string) => useMemo(() => { const c = new Chess(fen), m = c.move(san); return { fen: c.fen(), last: [m.from, m.to], check: c.isCheck() ? c.findPiece({ type: 'k', color: c.turn() })[0] ?? null : null }; }, [fen, san]);
