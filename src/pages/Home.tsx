import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Board from '../components/Board';
import { daily } from '../lib/data';
import type { Puzzle } from '../lib/data';
import { dayStreak, today, useGames, useStore } from '../lib/store';
import { LESSONS } from '../content/lessons';
import { Icon } from '../components/ui';
import Statue from '../components/Statue';
import { OpenSource } from '../components/Footer';
import { play } from '../lib/sound';
import { CHAPTERS } from '../content/notation';
import { QUOTES, streakLine } from '../lib/sass';
import { Goal } from './Me'; import { GameRows } from './Games'; import { activeGame } from './BotGame'; import { Chess } from 'chess.js'; import { mv } from '../lib/coach';
/** What all this would come to, if it came to anything. */
function Bill() {
  const s = useStore(x => x), g = useGames(), [n, setN] = useState(0), said = ['Ask for a refund', 'Refunded: 0.00', 'Refunded again: 0.00', 'You are now 0.00 in profit'], rows: [string, number][] = [['Full game reviews', g.filter(x => x.review).length], ['Puzzles, no daily limit', s.solved + s.failed], ['Games against unlocked bots', g.filter(x => x.mode === 'bot' || x.mode === 'coach').length], ['Lessons, all of them open', Object.keys(s.lessons).length], ['Insults from the website', g.length + s.failed + 1]];
  return <section className="bill"><div className="stack"><h2>Your bill so far</h2><p className="mute">Playing a game on Chess.com is free too, to be fair to them. Then you want a second review, a few more puzzles or a more interesting bot, and out comes the pricing page. I got tired of the pricing page.</p><div><button className="btn sm" onClick={() => { setN(Math.min(3, n + 1)); play('chat'); }}>{said[n]}</button></div></div><table className="table"><thead><tr><th>Item</th><th>Used</th><th>Price</th></tr></thead><tbody>{rows.map(([l, c]) => <tr key={l}><td>{l}</td><td>{c.toLocaleString()}</td><td>0.00</td></tr>)}</tbody><tfoot><tr><th>Total due</th><td /><td className="big">0.00</td></tr></tfoot></table></section>;
}
export default function Home() {
  const [qi, setQi] = useState(() => Math.floor(Date.now() / 864e5)), s = useStore(x => x), g = useGames(), [p, setP] = useState<Puzzle | null>(null), next = LESSONS.find(l => !s.lessons[l.id]), due = s.mistakes.filter(m => m.srs.due <= Date.now()).length, lines = Object.values(s.reps).filter(r => r.due <= Date.now()).length, todo = g.find(x => !x.review && x.me && !x.variant), act = activeGame(), str = dayStreak(s.days), read = CHAPTERS.filter(x => s.notation[x.id]).length, [turn, setTurn] = useState(0); useEffect(() => { daily().then(setP).catch(() => {}); }, []); useEffect(() => { const t = setInterval(() => setTurn(n => n + 1), 9000); return () => clearInterval(t); }, []);
  const c = p && new Chess(p.fen); if (c) c.move(mv(p!.moves[0])); const plan: [string, string, string, boolean][] = [['Solve the puzzle of the day', '/puzzles/daily', s.daily[today()] === undefined ? 'One position, no clock' : 'Done for today', s.daily[today()] !== undefined], ...(due ? [['Fix your own mistakes', '/puzzles/mistakes', `${due} ${due === 1 ? 'position is' : 'positions are'} due`, false] as [string, string, string, boolean]] : []), ...(lines ? [['Refresh your openings', '/openings/train/due', `${lines} ${lines === 1 ? 'line is' : 'lines are'} due`, false] as [string, string, string, boolean]] : []), ...(read < CHAPTERS.length && (read > 0 || g.length < 10) ? [['Learn to read chess moves', '/notation', read ? `Chapter ${read + 1} of ${CHAPTERS.length}` : 'What Nf3 means, in ten short chapters', false] as [string, string, string, boolean]] : []), ...(next ? [[`Lesson: ${next.title}`, `/learn/${next.id}`, next.blurb, false] as [string, string, string, boolean]] : []), ['Play one slower game', '/play', '10 minutes or more teaches the most', g.some(x => x.mode !== 'import' && today(new Date(x.date)) === today())], ...(todo ? [['Review your last game', `/review/${todo.id}`, `${todo.white} against ${todo.black}`, false] as [string, string, string, boolean]] : [])];
  return <div className="page home">
    <section className="opening"><div className="words"><h1>{s.settings.name ? `Your move, ${s.settings.name}` : 'Your move'}</h1><p className="sub">{streakLine(str)}</p><div className="row">{act && <Link className="btn" to="/play">Resume game</Link>}<Link className="btn pri" to="/play">Play</Link><Link className="btn" to="/friend">Play a friend</Link></div></div>
      <Statue piece={'NKQRBP'[turn % 6]} rows={54} />
      {c ? <Link to="/puzzles/daily" className="today"><div style={{ pointerEvents: 'none' }}><Board fen={c.fen()} flip={c.turn() === 'b'} label="Puzzle of the day" /></div><p><b>Puzzle of the day</b> <span className="mute">{c.turn() === 'w' ? 'White' : 'Black'} to move. Can you see it? No pressure.</span></p></Link> : <div className="today"><div className="board" aria-hidden="true" /></div>}</section>
    {s.settings.sass && <button className="quote" aria-label="Another quote" onClick={() => setQi(qi + 1)}><q>{QUOTES[qi % QUOTES.length][0]}</q> <cite>{QUOTES[qi % QUOTES.length][1]}</cite></button>}
    <div className="hero"><section className="plan"><h2>Today's training</h2>{plan.map(([t, to, d, ok]) => <Link key={t} to={to} className="todo"><span aria-hidden="true" className={ok ? 'box on' : 'box'}>{ok && <Icon n="tick" />}</span><span className="grow"><b>{t}</b><br /><span className="mute small">{d}</span></span><Icon n="next" /></Link>)}</section><Goal /></div>
    {g.length > 0 ? <section className="stack"><div className="row between"><h2>Recent games</h2><Link to="/games">All games</Link></div><GameRows list={g.slice(0, 5)} /></section> : <div className="panel row between"><p>Already play somewhere else? Bring your games over. Every review is free, even the embarrassing ones.</p><Link className="btn" to="/games">Import games</Link></div>}
    {s.settings.sass && <Bill />}
    <OpenSource /></div>;
}
