import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as PE } from 'react';
import { useStore } from '../lib/store';
import { CLS } from '../lib/review';
import type { Cls } from '../lib/review';
import { sqIndex, sqName } from '../lib/variant';
import { boardOf } from '../lib/tactics';
import { buzz, markDrop, play } from '../lib/sound';
import { ascend, awake, rays, shatter, shudder, stride } from '../lib/magic';
import { Chess } from 'chess.js';
import { began } from '../lib/stats';
export type Dests = Map<string, string[]>;
export interface Arrow { from: string; to: string; color?: string }
export interface BoardProps { fen: string; flip?: boolean; dests?: Dests; onMove?: (from: string, to: string, promo?: string) => boolean | void; last?: string[] | null; check?: string | null; arrows?: Arrow[]; marks?: { sq: string; color: string }[]; badge?: { sq: string; cls: Cls } | null; fog?: Set<number> | null; premove?: 'w' | 'b' | null; onPremove?: (m: string[] | null) => void; premoved?: string[] | null; dropPiece?: string | null; onSquare?: (sq: string) => void; promos?: string; free?: boolean; label?: string; coords?: boolean; /** Whether the checked king is mated. Worked out for standard chess when left out. */ mate?: boolean }
interface P { id: number; t: string; s: number }
let nid = 1;
function diff(prev: P[], b: string[]): P[] {
  const left = [...prev], out: P[] = [], need: { t: string; s: number }[] = [];
  b.forEach((t, s) => { if (!t) return; const i = left.findIndex(p => p.s === s && p.t === t); if (i >= 0) out.push(left.splice(i, 1)[0]); else need.push({ t, s }); });
  for (const n of need) { let i = left.findIndex(p => p.t === n.t); if (i < 0 && (n.s >> 3 === 7 || n.s >> 3 === 0)) i = left.findIndex(p => p.t === (n.t < 'a' ? 'P' : 'p') && (p.s >> 3 === 6 || p.s >> 3 === 1)); out.push({ id: i >= 0 ? left.splice(i, 1)[0].id : nid++, ...n }); }
  return out.sort((a, c) => a.id - c.id);
}
export const pieceUrl = (set: string, t: string) => `/pieces/${set}/${t < 'a' ? 'w' : 'b'}${t.toUpperCase()}.svg`;
export default function Board(p: BoardProps) {
  const st = useStore(s => s.settings), ref = useRef<HTMLDivElement>(null), prev = useRef<P[]>([]);
  const b = useMemo(() => boardOf(p.fen), [p.fen.split(' ')[0]]);
  const pcs = useMemo(() => (prev.current = diff(prev.current, b)), [b]);
  const [sel, setSel] = useState<string | null>(null), [drag, setDrag] = useState<{ sq: string; x: number; y: number; moved: boolean; was: boolean } | null>(null), [promo, setPromo] = useState<[string, string] | null>(null);
  const [draw, setDraw] = useState<Arrow[]>([]), [rc, setRc] = useState<string | null>(null), noAnim = useRef(false), [no, setNo] = useState(false);
  useEffect(() => { setSel(null); setPromo(null); setDraw([]); }, [p.fen]);
  const fx = useRef<HTMLDivElement>(null), was = useRef<{ pcs: P[]; fen: string }>({ pcs, fen: p.fen }), alive = awake(st.magic, st.anim);
  const mated = useMemo(() => { if (!p.check) return false; if (p.mate !== undefined) return p.mate; try { return new Chess(p.fen).isCheckmate(); } catch { return false; } }, [p.check, p.fen, p.mate]);
  useLayoutEffect(() => { // compare with the last position and bring the difference to life
    const old = was.current; was.current = { pcs, fen: p.fen }; if (!alive || p.fog || old.pcs === pcs || !fx.current) return;
    const before = new Map(old.pcs.map(q => [q.id, q])), now = new Set(pcs.map(q => q.id)), hero = pcs.find(q => before.has(q.id) && p.last?.[1] && q.s === sqIndex(p.last[1]) && before.get(q.id)!.s === sqIndex(p.last[0])); if (!hero) return;
    const layer = fx.current, pc = (id: number) => ref.current!.querySelector<HTMLElement>(`[data-pc="${id}"] i`), dropped = noAnim.current, hit = dropped ? 0 : st.anim * 0.7, gone = old.pcs.filter(q => !now.has(q.id)), [hx, hy] = xy(hero.s), [ox, oy] = xy(before.get(hero.id)!.s);
    for (const q of pcs) { const o = before.get(q.id), n = pc(q.id); if (!o || !n || o.s === q.s) continue; const dx = xy(q.s)[0] - xy(o.s)[0]; stride(n, q.t.toLowerCase(), dx, st.anim, dropped && q === hero); }
    if (gone.length <= 9) for (const q of gone) { const [x, y] = xy(q.s); shatter(layer, pieceUrl(st.pieces, q.t), x, y, hx - ox, hy - oy, hit); }
    if (before.get(hero.id)!.t !== hero.t) ascend(layer, hx, hy, hit);
    if (p.check && !mated) { const k = pcs.find(q => q.s === sqIndex(p.check!)); if (k) { const n = pc(k.id), [x, y] = xy(k.s); if (n) shudder(n, hit); rays(layer, x, y, 12, hit, 'var(--bad)', 0.9); } }
  }, [pcs]);
  useEffect(() => { noAnim.current = false; });
  const xy = (s: number) => { const f = s & 7, r = s >> 3; return p.flip ? [7 - f, r] : [f, 7 - r]; };
  const at = (e: { clientX: number; clientY: number }) => { const r = ref.current!.getBoundingClientRect(), x = Math.floor(((e.clientX - r.left) / r.width) * 8), y = Math.floor(((e.clientY - r.top) / r.height) * 8); if (x < 0 || x > 7 || y < 0 || y > 7) return null; return sqName(p.flip ? y * 8 + 7 - x : (7 - y) * 8 + x); };
  const pos = (e: { clientX: number; clientY: number }) => { const r = ref.current!.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * 8 - 0.5, y: ((e.clientY - r.top) / r.height) * 8 - 0.5 }; };
  const canPre = (sq: string) => !!p.premove && st.premove && !!b[sqIndex(sq)] && (b[sqIndex(sq)] < 'a' ? 'w' : 'b') === p.premove;
  const attempt = (from: string, to: string, dragged: boolean): boolean => {
    if (from === to) return false;
    if (p.free) { p.onMove?.(from, to); return true; }
    if (p.dests?.get(from)?.includes(to)) {
      began();
      const pc = b[sqIndex(from)]; if (pc.toLowerCase() === 'p' && (to[1] === '8' || to[1] === '1')) { if (st.autoQueen && !p.promos) { if (dragged) markDrop(); p.onMove?.(from, to, 'q'); } else { setPromo([from, to]); return true; } } else { noAnim.current = dragged; if (dragged) markDrop(); buzz(8); p.onMove?.(from, to); }
      setSel(null); return true;
    }
    if (canPre(from)) { play('premove'); p.onPremove?.([from, to]); setSel(null); return true; }
    if (p.dests?.size && (dragged || p.check)) { play('illegal'); buzz([20, 40, 20]); if (p.check) { setNo(true); setTimeout(() => setNo(false), 420); } } return false;
  };
  const down = (e: PE) => {
    const sq = at(e); if (!sq || promo) return;
    if (e.button === 2) { setRc(sq); return; } if (e.button) return; setDraw([]); if (p.premoved) p.onPremove?.(null);
    if (p.onSquare) { p.onSquare(sq); if (!p.free) return; } if (p.dropPiece) return;
    if (sel && attempt(sel, sq, false)) return;
    const side = p.dests?.size ? b[sqIndex([...p.dests.keys()][0])] < 'a' : null, here = b[sqIndex(sq)], mine = p.dests?.has(sq) || (side !== null && !!here && (here < 'a') === side) || canPre(sq) || (p.free && b[sqIndex(sq)]);
    if (mine) { ref.current!.setPointerCapture(e.pointerId); setDrag({ sq, ...pos(e), moved: false, was: sel === sq }); setSel(sq); } else setSel(null);
  };
  const move = (e: PE) => { if (drag) { const n = pos(e); setDrag({ ...drag, ...n, moved: drag.moved || at(e) !== drag.sq || Math.hypot(n.x - drag.x, n.y - drag.y) > 0.12 }); } };
  const up = (e: PE) => {
    if (rc) { const sq = at(e); if (sq) setDraw(d => { const i = d.findIndex(a => a.from === rc && a.to === sq); return i >= 0 ? d.filter((_, k) => k !== i) : [...d, { from: rc, to: sq, color: e.shiftKey ? '#e06060' : '#e6a23c' }]; }); setRc(null); return; }
    if (!drag) return; const sq = at(e), d = drag; setDrag(null);
    if (sq && sq !== d.sq) attempt(d.sq, sq, true); else if (!sq && p.free) p.onMove?.(d.sq, ''); else if (d.was) setSel(null);
  };
  const hl = (sq: string, color: string, k: string, cls = '') => { const [x, y] = xy(sqIndex(sq)); return <div key={k + sq} className={`sq ${cls}`} style={{ left: `${x * 12.5}%`, top: `${y * 12.5}%`, background: color }} />; };
  const arrows = [...(p.arrows ?? []), ...draw.filter(a => a.from !== a.to)], showCo = p.coords ?? st.coords;
  return (
    <div ref={ref} className={`board ${p.dests?.size ? 'can' : ''}`} role="img" aria-label={p.label ?? 'Chess board'} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { setDrag(null); setRc(null); }} onContextMenu={e => e.preventDefault()} style={{ cursor: p.dests?.size ? 'pointer' : undefined }}>
      {p.last?.map((s, i) => s && hl(s, '#f3c44a73', 'l' + i))}{p.check && hl(p.check, 'radial-gradient(#e0404099,#e0404033)', 'c', no ? 'nudge' : '')}
      {p.marks?.map((m, i) => hl(m.sq, m.color, 'm' + i))}{draw.filter(a => a.from === a.to).map(a => hl(a.from, '#e06060a0', 'd'))}{p.premoved?.map(s => hl(s, '#5b8def99', 'p'))}{sel && hl(sel, '#f3c44a99', 's')}
      {st.dests && sel && p.dests?.get(sel)?.map(s => hl(s, 'transparent', 't', b[sqIndex(s)] ? 'ring' : 'dot'))}
      {p.fog && Array.from({ length: 64 }, (_, i) => !p.fog!.has(i) && hl(sqName(i), '#1a232d', 'f', 'fogged'))}
      {showCo && Array.from({ length: 8 }, (_, i) => <span key={i}><span className={`co ${i % 2 ? 'd' : 'l'}`} style={{ left: `${i * 12.5 + 10.2}%`, bottom: '.8%' }}>{'abcdefgh'[p.flip ? 7 - i : i]}</span><span className={`co ${i % 2 ? 'l' : 'd'}`} style={{ left: '.7%', top: `${i * 12.5 + 1}%` }}>{p.flip ? i + 1 : 8 - i}</span></span>)}
      {pcs.map(q => { if (p.fog && !p.fog.has(q.s)) return null; const d = drag?.moved && drag.sq === sqName(q.s) ? drag : null, [x, y] = d ? [d.x, d.y] : xy(q.s); return <div key={q.id} data-pc={q.id} className={`pc ${d ? 'drag' : ''} ${alive && !d && sel === sqName(q.s) ? 'lift' : ''} ${mated && p.check === sqName(q.s) ? (alive ? 'fall' : 'fallen') : ''}`} style={{ transform: `translate(${x * 100}%,${y * 100}%)`, transition: d || noAnim.current ? 'none' : `transform ${st.anim}ms ease-out` }}><i style={{ backgroundImage: `url(${pieceUrl(st.pieces, q.t)})` }} /></div>; })}
      <div className="fx" ref={fx} aria-hidden="true" />
      {arrows.length > 0 && <svg className="ar" viewBox="0 0 8 8">{arrows.map((a, i) => { const [x1, y1] = xy(sqIndex(a.from)), [x2, y2] = xy(sqIndex(a.to)), dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, c = a.color ?? '#4caf7a', ex = x2 + 0.5 - ux * 0.12, ey = y2 + 0.5 - uy * 0.12, bx = ex - ux * 0.36, by = ey - uy * 0.36; return <g key={i} opacity=".82"><line x1={x1 + 0.5 + ux * 0.3} y1={y1 + 0.5 + uy * 0.3} x2={bx} y2={by} stroke={c} strokeWidth=".15" /><polygon points={`${ex},${ey} ${bx - uy * 0.22},${by + ux * 0.22} ${bx + uy * 0.22},${by - ux * 0.22}`} fill={c} /></g>; })}</svg>}
      {p.badge && (() => { const [x, y] = xy(sqIndex(p.badge.sq)); return <div className="badge" style={{ left: `${Math.min(94, x * 12.5 + 9)}%`, top: `${Math.max(0.4, y * 12.5 - 1.6)}%`, background: CLS[p.badge.cls].color }}>{CLS[p.badge.cls].mark}</div>; })()}
      {promo && <div className="promo" onPointerDown={e => { e.stopPropagation(); if (e.target === e.currentTarget) setPromo(null); }}><div>{(p.promos ?? 'qrbn').split('').map(t => <button key={t} aria-label={`Promote to ${{ q: 'queen', r: 'rook', b: 'bishop', n: 'knight', k: 'king' }[t]}`} style={{ backgroundImage: `url(${pieceUrl(st.pieces, promo[1][1] === '8' ? t.toUpperCase() : t)})` }} onClick={() => { const [f, t2] = promo; setPromo(null); setSel(null); p.onMove?.(f, t2, t); }} />)}</div></div>}
    </div>
  );
}
