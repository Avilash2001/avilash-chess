import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Board from '../components/Board';
import { Seg } from '../components/ui';
import { hits } from '../lib/tactics';
import { sqIndex, sqName } from '../lib/variant';
import { active, update, useStore } from '../lib/store';
import { play } from '../lib/sound';
type S = { b: string[]; used: number[] };
/** Built backwards from one piece, so every puzzle is solvable. Each piece may capture at most twice. */
function make(n: number): S {
  for (;;) {
    const b: string[] = Array(64).fill(''), used: number[] = Array(64).fill(0), any = () => 'QRRBBNNPP'[Math.floor(Math.random() * 9)]; b[Math.floor(Math.random() * 64)] = any(); let k = 1, tries = 0;
    while (k < n && tries++ < 400) { const occ = b.map((p, i) => (p && used[i] < 2 ? i : -1)).filter(i => i >= 0), at = occ[Math.floor(Math.random() * occ.length)]; if (at === undefined) break; const src = b.map((_, i) => i).filter(i => !b[i] && (() => { const t = b.slice(); t[i] = b[at]; t[at] = 'X'; return hits(t, i).includes(at); })()); if (!src.length) continue; const s = src[Math.floor(Math.random() * src.length)]; b[s] = b[at]; used[s] = used[at] + 1; b[at] = any(); used[at] = 0; if (b[at] === 'P' && (at >> 3 === 0 || at >> 3 === 7)) b[at] = 'N'; k++; }
    if (k === n) return { b, used: Array(64).fill(0) };
  }
}
const fenOf = (b: string[]) => Array.from({ length: 8 }, (_, r) => { let s = '', e = 0; for (let f = 0; f < 8; f++) { const p = b[(7 - r) * 8 + f]; if (!p) e++; else { if (e) s += e; e = 0; s += p; } } return s + (e || ''); }).join('/') + ' w - - 0 1';
export default function LastPiece() {
  const [n, setN] = useState(5), [hist, setHist] = useState<S[]>(() => [make(5)]), best = useStore(s => s.solo), cur = hist[hist.length - 1], left = cur.b.filter(Boolean).length;
  const dests = useMemo(() => { const m = new Map<string, string[]>(); cur.b.forEach((p, i) => { if (p && cur.used[i] < 2) { const t = hits(cur.b, i).filter(q => cur.b[q]); if (t.length) m.set(sqName(i), t.map(sqName)); } }); return m; }, [cur]); const fresh = (k = n) => { setN(k); setHist([make(k)]); };
  const move = (f: string, t: string) => { const a = sqIndex(f), z = sqIndex(t), b = cur.b.slice(), used = cur.used.slice(); b[z] = b[a]; b[a] = ''; used[z] = used[a] + 1; used[a] = 0; setHist([...hist, { b, used }]); if (b.filter(Boolean).length === 1) { setTimeout(() => play('solved'), 140); update(s => ({ solo: s.solo + 1 })); active(); } else play('capture', 0.4, { human: true }); };
  return <div className="page"><div className="head"><div><h1>Last piece standing</h1><p>Every move must be a capture, and each piece can capture twice at most. Finish with one piece.</p></div><Link className="btn sm" to="/puzzles">All puzzles</Link></div><div className="arena"><div className="boardcol"><Board fen={fenOf(cur.b)} dests={dests} onMove={move} marks={cur.used.flatMap((u, i) => (u && cur.b[i] ? [{ sq: sqName(i), color: u === 1 ? '#e6bb4566' : '#e0606080' }] : []))} promos="q" /></div><div className="stack"><div className="panel stack"><h2>{left === 1 ? 'Solved' : !dests.size ? 'Stuck. Step back and try another order.' : `${left} pieces left`}</h2><p className="mute">Yellow has captured once, red is finished. {best} solved in total.</p><div className="row">{left === 1 ? <button className="btn pri grow" onClick={() => fresh()}>Next</button> : <><button className="btn grow" disabled={hist.length < 2} onClick={() => setHist(hist.slice(0, -1))}>Undo</button><button className="btn grow" disabled={hist.length < 2} onClick={() => setHist([hist[0]])}>Restart</button><button className="btn grow" onClick={() => fresh()}>Skip</button></>}</div></div><div className="panel stack"><h3>Pieces</h3><Seg value={n} onChange={fresh} options={[[4, '4'], [5, '5'], [6, '6'], [8, '8'], [10, '10']]} /></div></div></div></div>;
}
