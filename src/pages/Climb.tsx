import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SavePrompt } from '../components/Account';
import { NextClimb } from '../components/NextClimb';
import PuzzleBoard from '../components/PuzzleBoard';
import { ShareButton } from '../components/Share';
import { climbed } from '../lib/boast';
import { climbStreak, fell, height, markOf, numberOf, over, read, STEPS, stored, TRIES, utcDay } from '../lib/daily';
import type { Climb as C, Mark, Step } from '../lib/daily';
import { climbStep } from '../lib/data';
import type { Puzzle } from '../lib/data';
import { record } from '../lib/record';
import { climbLine, RIGHT, sass, WRONG } from '../lib/sass';
import { play } from '../lib/sound';
import { track } from '../lib/stats';
import { get, update, useStore } from '../lib/store';
const GLYPH: Record<Mark, string> = { clean: '★', tries: '✓', hint: '?', fell: '×', none: '' }, SAY: Record<Mark, string> = { clean: 'solved at the first try', tries: 'solved after a wrong try', hint: 'solved with a hint', fell: 'missed', none: 'not reached' };
const Steps = ({ c, at }: { c: C; at: number }) => <ol className="climb" aria-label="Your climb">{Array.from({ length: STEPS }, (_, i) => { const m = markOf(c.steps[i]); return <li key={i} style={{ '--i': i } as React.CSSProperties} className={m !== 'none' ? m : i === at ? 'at' : ''} aria-label={`Step ${i + 1}: ${i === at && m === 'none' ? 'you are here' : SAY[m]}`}>{GLYPH[m] || i + 1}</li>; })}</ol>;
export default function Climb() {
  const nav = useNavigate(), [day, setDay] = useState(() => utcDay()), c = read(useStore(s => s.daily[day])), streak = climbStreak(useStore(s => s.daily)), rating = useStore(s => s.ratings.puzzle.r);
  // `i` is the step on the board, or -1 at the end. It only moves when the player does, so a finished step stays until they go on. `free` is a walk that no longer counts.
  const from = (d: string) => { const x = read(get().daily[d]); return over(x) ? -1 : x.steps.length; }, [i, setI] = useState(() => from(day)), [free, setFree] = useState(false), [p, setP] = useState<Puzzle | null>(null), [n, setN] = useState(0), [hint, setHint] = useState<0 | 1 | 2>(0), [phase, setPhase] = useState<'play' | 'wrong' | 'ok' | 'fell'>('play'), [reveal, setReveal] = useState(false), [ended, setEnded] = useState(false), [err, setErr] = useState(''), [delta, setDelta] = useState<number | null>(null), [asked, ask] = useState(0);
  const done = over(c), resting = i < 0, [now, setNow] = useState(day), late = now !== day;
  /** Midnight UTC can pass with the page open. Coming back to a climb nobody has touched moves on to the new one; anything else is only told, because taking a board away from somebody who is thinking is rude. */
  useEffect(() => { const look = () => setNow(utcDay()), back = () => { look(); if (!document.hidden && !free && utcDay() !== day && typeof get().daily[day] !== 'string') fresh(); }, h = setInterval(look, 20000); document.addEventListener('visibilitychange', back); return () => { clearInterval(h); document.removeEventListener('visibilitychange', back); }; }, [day, free]);
  useEffect(() => { if (resting) return; let on = true; setErr(''); setP(null); climbStep(day, i).then(x => { if (!on) return; setP(x); setHint(0); setPhase('play'); setReveal(false); setEnded(false); setDelta(null); setN(k => k + 1); }).catch(() => on && setErr('Today’s puzzles could not be loaded. Check your connection and try again.')); if (i + 1 < STEPS) void climbStep(day, i + 1).catch(() => {}); /* so the next one is ready */ return () => { on = false; }; }, [day, i, free, asked]);
  /** Always works from what is saved now, so a second tab or another device is not overwritten with something older. */
  const save = (f: (c: C) => C) => { const was = get().daily[day], next = f(read(was)); if (typeof was !== 'string') track('daily_started', { number: numberOf(day) }); update(s => ({ daily: { ...s.daily, [day]: stored(was, next) } })); if (over(next)) track('daily_finished', { number: numberOf(day), height: height(next), clean: next.steps.filter(s => markOf(s) === 'clean').length, hints: next.steps.reduce((k, s) => k + s.hints, 0) }); };
  const land = (s: Step) => { if (free || !p) return; if (read(get().daily[day]).steps.length > i) return; /* already done in another tab */ save(x => ({ steps: [...x.steps, s], wrong: 0, hints: 0 })); setDelta(record(p, s.tries === 1 && !s.hints, true)); };
  const drop = () => { setPhase('fell'); setReveal(true); land({ tries: 0, hints: Math.max(c.hints, hint) }); };
  const wrong = () => { if (phase === 'fell') return; if (free) return setPhase('wrong'); if (c.wrong + 1 >= TRIES) return drop(); setPhase('wrong'); save(x => ({ ...x, wrong: x.wrong + 1 })); };
  const solved = () => { setEnded(true); if (reveal) return; setPhase('ok'); setTimeout(() => play(!free && !c.wrong && !hint && !c.hints ? 'streak' : 'right', i / STEPS), 140); land({ tries: c.wrong + 1, hints: Math.max(c.hints, hint) }); };
  const help = () => { const h = (hint + 1) as 1 | 2; setHint(h); if (!free) save(x => ({ ...x, hints: Math.max(x.hints, h) })); };
  const on = () => { if (free && i + 1 < STEPS) return setI(i + 1); setFree(false); setI(from(day)); };
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Enter' && ended && !resting && !(e.target as HTMLElement).closest('button,a,input')) on(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); });
  const black = p && p.fen.split(' ')[1] === 'w', left = TRIES - c.wrong, last = free ? i + 1 >= STEPS : done, more = fell(c) && c.steps.length < STEPS;
  const fresh = () => { const d = utcDay(); setFree(false); setDay(d); setI(from(d)); };
  const head = <div className="head"><div><h1>The daily climb</h1><p>No. {numberOf(day)}. Five puzzles, each steeper than the last, and the same five for everybody{late ? '' : ' today'}. Three tries a step.</p></div>{streak > 0 && <div className="center"><div className="big">{streak}</div><span className="mute small">{streak === 1 ? 'day climbed' : 'days in a row'}</span></div>}</div>;
  if (resting) return <div className="page" style={{ maxWidth: 720 }}>{head}<Steps c={c} at={-1} /><div className="panel stack"><h2>{climbLine(c)}</h2><p className="mute">{height(c)} of {STEPS} steps. {utcDay() === day ? <NextClimb onNew={() => ask(asked + 1)} /> : 'The next climb is ready.'}</p>
      <div className="row">{utcDay() !== day && <button className="btn pri" onClick={fresh}>Start the next climb</button>}<ShareButton className={`btn ${utcDay() === day ? 'pri' : ''}`} surface="daily" path="/puzzles/daily" text={climbed(day, c)} label="Share your climb" /><button className="btn" onClick={() => { setFree(true); setI(more ? c.steps.length : 0); }}>{more ? 'Climb the rest, off the record' : 'Climb it again, off the record'}</button></div><p className="mute small">What you share shows how it went, and none of the moves.</p></div>
      <SavePrompt what={streak > 1 ? `${streak} days in a row.` : 'That is the first day of a streak.'} /><div className="row"><Link className="btn" to="/puzzles/train">Keep going with rated puzzles</Link><Link className="btn" to="/puzzles">All puzzles</Link></div></div>;
  return <div className="page">{head}{late && !free && <div className="panel row between" role="status"><p>A new day has started, and a new climb with it. You can finish this one first: it counts for its own day.</p><button className="btn" onClick={fresh}>Go to the new one</button></div>}{err && <div className="panel row between"><p className="err" role="alert">{err}</p><button className="btn" onClick={() => ask(asked + 1)}>Try again</button></div>}
    <div className="arena"><div className="boardcol">{p ? <PuzzleBoard key={`${p.id}-${n}`} fen={p.fen} moves={p.moves} lead quietEnd hint={hint} reveal={reveal} onWrong={wrong} onSolved={solved} /> : <div className="board" aria-hidden="true" />}</div>
      <div className="stack"><Steps c={c} at={i} /><div className="panel stack"><h2>{phase === 'ok' ? (free || markOf(c.steps[i]) === 'clean' ? sass(RIGHT, day + i, 'Solved') : sass(['Got there in the end.', 'Up you come. Mind the scuff marks.', 'Solved. The how can stay between us.'], day + i, 'Solved')) : phase === 'fell' ? 'That is where you came off' : phase === 'wrong' ? sass(WRONG, day + i + c.wrong, 'Not that one. Try again.') : p ? `${black ? 'Black' : 'White'} to move` : 'One moment…'}</h2>
        <p className="mute" aria-live="polite">{phase === 'ok' || phase === 'fell' ? <>Step {i + 1} was rated {p?.rating}.{phase === 'fell' && !ended && ' This is how it goes.'}</> : free ? `Step ${i + 1} of ${STEPS}. This one is for fun and changes nothing.` : `Step ${i + 1} of ${STEPS}. ${left === TRIES ? 'Find the best move. Every reply is part of the puzzle.' : left === 1 ? 'Last try.' : `${left} tries left.`}`}</p>
        <div className="row"><span className="big">{rating}</span>{delta !== null && <b className={delta >= 0 ? 'ok' : 'err'}>{delta >= 0 ? '+' : ''}{delta}</b>}<span className="mute small">puzzle rating</span></div>
        {phase === 'ok' || phase === 'fell' ? <div className="row"><button className="btn pri grow" onClick={on}>{last ? (free ? 'Done' : 'See how you did') : 'Next step'}</button>{p && <button className="btn grow" onClick={() => nav('/analysis', { state: { fen: p.fen, moves: p.moves } })}>Analyse</button>}</div>
          : <div className="row"><button className="btn grow" disabled={!p || hint === 2} onClick={help}>{hint ? 'Show the move' : 'Hint'}</button>{free ? <button className="btn grow" onClick={() => { setFree(false); setI(from(day)); }}>Stop</button> : <button className="btn grow" disabled={!p} onClick={drop}>Give up here</button>}</div>}
        {!free && phase !== 'ok' && phase !== 'fell' && <p className="mute small">A hint leaves a mark on your climb. Giving up ends it.</p>}</div>
        <div className="row">{p && <a className="btn sm" href={`https://lichess.org/training/${p.id}`} target="_blank" rel="noreferrer">Source on Lichess</a>}<Link className="btn sm" to="/puzzles">All puzzles</Link></div></div></div></div>;
}
