import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { openAccount } from '../components/Account';
import Board, { pieceUrl } from '../components/Board';
import { Crowd } from '../components/Stage';
import { MoveList, NavBar, Player, Seg, useClock } from '../components/ui';
import { useAccount } from '../lib/account';
import { useCircle } from '../lib/friends';
import { reviewPath } from '../lib/gamelink';
import { CHEERS, useWatch } from '../lib/live';
import type { Camp, Scene, Seats } from '../lib/live';
import { cleanCode } from '../lib/rooms';
import { endSound, moveSound, play } from '../lib/sound';
import { track } from '../lib/stats';
import { useStore } from '../lib/store';
import { commit, decode, inCheck, parse, san, sqName, toFen, variantName, VARIANTS } from '../lib/variant';
import type { Color, VState } from '../lib/variant';
interface Ply { s: VState; san: string; last: string[] }
/** Plays the moves again here, so an impossible one simply ends the list. */
function replay(c: Scene): Ply[] { let s = parse(c.fen, c.variant); const h: Ply[] = [{ s, san: '', last: [] }]; for (const t of c.moves) { const m = decode(s, t); if (!m) break; const sn = san(s, m); s = commit(s, m); h.push({ s, san: sn, last: m.drop ? [sqName(m.to)] : [sqName(m.from), sqName(m.to)] }); } return h; }
const Alone = ({ title, children }: { title: string; children: string }) => <div className="page solo" style={{ maxWidth: 520 }}><h1>{title}</h1><p className="sub">{children}</p><div className="row"><Link className="btn pri" to="/friends">Friends</Link></div></div>;
export default function Watch() {
  const code = cleanCode(useParams().code ?? ''), a = useAccount(), c = useCircle(), w = useWatch(code, !!c.me); useEffect(() => { if (w.scene) track('watch_started', { variant: w.scene.variant }); }, [!!w.scene]);
  if (c.state === 'off' && a.status !== 'starting') return <div className="page solo" style={{ maxWidth: 520 }}><h1>Only friends can watch</h1><p className="sub">Sign in, and if both players are your friends and share their games, you can.</p><div className="row"><button className="btn pri" onClick={() => openAccount('in')}>Sign in</button></div></div>;
  if (w.state === 'away' || (c.state === 'away' && !c.me)) return <Alone title="This cannot be reached just now">It is not you. Try again in a moment.</Alone>;
  if (w.state === 'none' || (w.state === 'over' && !w.scene)) return <Alone title="There is no game to watch here">It may have ended. You can watch when both players are your friends and both have a public profile.</Alone>;
  if (!w.scene || !w.seats) return <div className="page solo"><p className="mute" role="status">Finding you a seat…</p></div>;
  return <Seat key={w.scene.no} w={w} scene={w.scene} seats={w.seats} me={c.me?.handle ?? ''} />;
}
let camp: { code: string; side: Camp } = { code: '', side: '' }; // kept when they play again and the board is drawn afresh
function Seat({ w, scene, seats, me }: { w: ReturnType<typeof useWatch>; scene: Scene; seats: Seats; me: string }) {
  const code = cleanCode(useParams().code ?? ''), set = useStore(s => s.settings), clock = useClock(() => {}), hist = useMemo(() => { try { return replay(scene); } catch { return null; } }, [scene.fen, scene.moves.join()]), [side, setSide] = useState<Camp>(camp.code === code ? camp.side : ''), who = (s: Camp): Color => (s === 'g' ? (scene.host === 'w' ? 'b' : 'w') : scene.host), [flip, setFlip] = useState(!!side && who(side) === 'b'), [view, setView] = useState<number | null>(null), [rest, setRest] = useState(false), n = hist?.length ?? 0, seen = useRef(n), over = useRef(!!scene.end);
  useEffect(() => { if (scene.clock) { const k = scene.clock, r = scene.end ? null : scene.run; clock.set(k.w - (r === 'w' ? w.age : 0), k.b - (r === 'b' ? w.age : 0), r); } }, [scene]);
  useEffect(() => { if (hist && n === seen.current + 1) { const h = hist[n - 1]; moveSound(h.san, { from: h.last.length > 1 ? h.last[0] : undefined, to: h.last.at(-1), mine: false, boom: scene.variant === 'atomic' && h.san.includes('x') }); } if (n !== seen.current) setView(null); seen.current = n; }, [n]);
  useEffect(() => { if (scene.end && !over.current) endSound(!scene.end.winner || !side ? 0.5 : scene.end.winner === who(side) ? 1 : 0); over.current = !!scene.end; }, [scene.end]);
  if (!hist) return <Alone title="This game cannot be shown">Something about it did not make sense here.</Alone>;
  const name = (col: Color) => (col === scene.host ? seats.host : seats.guest).name, at = Math.min(view ?? n - 1, n - 1), shown = hist[at], s = shown.s, v = scene.variant, king = s.board.indexOf(s.turn === 'w' ? 'K' : 'k');
  const pick = (x: Camp) => { setSide(x); camp = { code, side: x }; if (x) setFlip(who(x) === 'b'); void w.ask(x); track('watch_side', { side: x ? 'somebody' : 'nobody' }); };
  const shout = async (k: string) => { setRest(true); setTimeout(() => setRest(false), 2300); if (await w.shout(k)) play('chat'); };
  const Row = (col: Color) => <div key={col} className="stack" style={{ gap: 6 }}><Player name={name(col)} color={col} fen={['crazyhouse', 'horde'].includes(v) ? undefined : toFen(s)} ms={scene.clock ? clock[col] : null} running={clock.run === col} extra={v === 'threecheck' ? <span className="pill">{s.checks[col]} of 3 checks</span> : undefined} />{v === 'crazyhouse' && <div className="pocket" aria-label={`${col === 'w' ? 'White' : 'Black'} pieces to drop`}>{'pnbrq'.split('').map(t => <button key={t} disabled aria-label={`${s.pocket[col][t] || 0} ${t}`} style={{ backgroundImage: `url(${pieceUrl(set.pieces, col === 'w' ? t.toUpperCase() : t)})`, opacity: s.pocket[col][t] ? 1 : undefined }}>{s.pocket[col][t] > 0 && <small>{s.pocket[col][t]}</small>}</button>)}</div>}</div>;
  const e = scene.end, review = e && v === 'standard' ? reviewPath({ id: '', date: 0, mode: 'friend', white: name('w'), black: name('b'), me: null, result: !e.winner ? '1/2-1/2' : e.winner === 'w' ? '1-0' : '0-1', end: e.reason, tc: '', sans: hist.slice(1).map(h => h.san) }, true) : null;
  return <div className="arena">
    <div className="boardcol">{Row(flip ? 'w' : 'b')}<Board fen={toFen(s).replace(/\[.*?\]/, '').replace(/~/g, '')} flip={flip} last={shown.last} check={inCheck(s) && king >= 0 ? sqName(king) : null} mate={e?.reason === 'checkmate' && at === n - 1} marks={v === 'koth' ? ['d4', 'e4', 'd5', 'e5'].map(q => ({ sq: q, color: '#e9c22e45' })) : []} label={`${name('w')} against ${name('b')}`} />{Row(flip ? 'b' : 'w')}</div>
    <div className="stack">
      <div className="panel stack" style={{ gap: 8 }}><h2>{name('w')} against {name('b')}</h2><p className="mute small">{variantName(v)}, {scene.tc === '0+0' ? 'no clock' : scene.tc}. {VARIANTS.find(x => x.id === v)?.blurb}</p>
        <p role="status">{e ? <b>{e.winner ? `${name(e.winner)} won` : 'A draw'}, by {e.reason}.</b> : w.state === 'over' ? 'The game has stopped, or is not shown any more.' : !scene.here ? `Waiting for ${seats.guest.name} to come back to the board.` : <span className="ok">Live</span>}{e && w.state === 'live' && <span className="mute"> If they play again, it carries on here.</span>}</p>{review && <div className="row"><Link className="btn" to={review}>Review the game</Link></div>}</div>
      <div className="panel stack"><MoveList sans={hist.slice(1).map(h => h.san)} at={at} go={k => setView(k >= n - 1 ? null : k)} start={hist[0].s.turn === 'b' ? 1 : 0} /><NavBar at={at} max={n - 1} go={k => setView(k >= n - 1 ? null : k)} onFlip={() => setFlip(!flip)} /></div>
      {w.state === 'live' && <div className="panel stack"><h3>Who are you for?</h3><Seg label="Who are you for?" value={side} onChange={pick} options={[['h', seats.host.name], ['', 'Nobody'], ['g', seats.guest.name]]} /><div className="row">{CHEERS.map(([k, l]) => <button key={k} className="btn sm" disabled={rest} onClick={() => void shout(k)}>{l}</button>)}</div><p className="mute small">Both players can see that you are here, and hear you cheer. That is all you can say, so nobody gets any help.</p></div>}
      <Crowd fans={w.crowd} cheers={w.cheers} me={me} sides={{ h: seats.host.name, g: seats.guest.name }} />
    </div></div>;
}
