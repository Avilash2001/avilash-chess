import { useEffect, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import Board from './Board';
import { checkSq, destsOf } from './ui';
import { mv } from '../lib/coach';
import { moveSound, play } from '../lib/sound';
export interface PB { fen: string; moves: string[]; lead?: boolean; accept?: string[]; strict?: boolean; hint?: 0 | 1 | 2; reveal?: boolean; flip?: boolean; quietEnd?: boolean; onWrong?: (uci: string, fen: string) => void; onSolved?: () => void; onProgress?: (n: number) => void; verify?: (fen: string, uci: string) => Promise<boolean> }
/** Plays out a solution line. With `lead`, the first move belongs to the opponent and is played automatically. */
export default function PuzzleBoard(p: PB) {
  const c = useRef<Chess>(null as unknown as Chess); if (!c.current) c.current = new Chess(p.fen);
  const [i, setI] = useState(0), [last, setLast] = useState<string[] | null>(null), [flash, setFlash] = useState<string | null>(null), [good, setGood] = useState<string | null>(null), [done, setDone] = useState(false), busy = useRef(false), alive = useRef(true), cb = useRef(p); cb.current = p;
  const me = (p.lead ? (p.fen.split(' ')[1] === 'w' ? 'b' : 'w') : p.fen.split(' ')[1]) as 'w' | 'b', mine = p.lead ? i % 2 === 1 : i % 2 === 0;
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const push = (u: string, n: number) => { const m = c.current.move(mv(u)); moveSound(m.san, { from: m.from, to: m.to, mine: m.color === me }); setLast([m.from, m.to]); setI(n); cb.current.onProgress?.(n); };
  useEffect(() => { if (done) return; if (i >= p.moves.length) { setDone(true); if (!p.quietEnd) setTimeout(() => play('solved'), 140); cb.current.onSolved?.(); return; } if (!mine || p.reveal) { const t = setTimeout(() => { try { push(p.moves[i], i + 1); } catch { /* line ended */ } }, i === 0 ? 450 : p.reveal ? 700 : 320); return () => clearTimeout(t); } }, [i, p.reveal, done]);
  const onMove = (from: string, to: string, promo?: string) => {
    if (busy.current || done) return; const u = from + to + (promo ?? ''), want = p.moves[i], fen = c.current.fen(), t = new Chess(fen); try { t.move(mv(u)); } catch { return; }
    const right = () => { setGood(to); setTimeout(() => alive.current && setGood(null), 500); }, wrong = () => { play('wrong'); setFlash(to); setTimeout(() => alive.current && setFlash(null), 450); cb.current.onWrong?.(u, fen); };
    if (u === want) { right(); push(u, i + 1); return; }
    if (t.isCheckmate() || (i === (p.lead ? 1 : 0) && p.accept?.includes(u))) { right(); c.current.move(mv(u)); moveSound(t.isCheckmate() ? '#' : '', { from, to }); setLast([from, to]); setI(p.moves.length); return; }
    if (p.verify) { busy.current = true; void p.verify(fen, u).then(ok => { busy.current = false; if (!alive.current) return; if (ok) { right(); const m = c.current.move(mv(u)); moveSound(m.san, { from, to }); setLast([from, to]); setI(p.moves.length); } else wrong(); }); return; } wrong();
  };
  const next = p.moves[i];
  return <Board fen={c.current.fen()} flip={p.flip ?? me === 'b'} dests={mine && !done && !p.reveal ? destsOf(c.current) : undefined} onMove={onMove} last={last} check={checkSq(c.current)} marks={[...(flash ? [{ sq: flash, color: '#e06060b0' }] : []), ...(good ? [{ sq: good, color: '#4caf7a90' }] : []), ...(p.hint && mine && next && !done ? [{ sq: next.slice(0, 2), color: '#4caf7a99' }] : [])]} arrows={p.hint === 2 && mine && next && !done ? [{ from: next.slice(0, 2), to: next.slice(2, 4) }] : []} />;
}
