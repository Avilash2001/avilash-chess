import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Chess } from 'chess.js';
import type { Move } from 'chess.js';
import Board from '../components/Board';
import type { Arrow } from '../components/Board';
import { checkSq, destsOf, EvalBar, Modal, MoveInput, MoveList, NavBar, parseTc, Player, poolOf, Tag, useClock, Avatar } from '../components/ui';
import { BOTS, custom, botMove, warm } from '../lib/bots';
import type { Bot } from '../lib/bots';
import { active, get, rate, saveGames, uid, update } from '../lib/store';
import type { Game } from '../lib/store';
import { engine } from '../lib/engine';
import type { Line } from '../lib/engine';
import { comment, judge } from '../lib/review';
import type { Cls } from '../lib/review';
import { describe, mv, openingAdvice, sanLine } from '../lib/coach';
import { endSound, moveSound, play as snd, speak } from '../lib/sound'; import { curtain } from '../lib/magic';
import { DREW, LOST, sass, WON } from '../lib/sass'; import { talker } from '../content/talk'; import type { Moment } from '../content/talk'; import { SavePrompt } from '../components/Account'; import { ShareButton } from '../components/Share'; import { beat, wilted } from '../lib/boast';
import { openingOf, openings, epd } from '../lib/data';
import { VoiceMoves } from '../components/VoiceMoves';
import { began, fault, track } from '../lib/stats';
import { dropGame, keepGame } from '../lib/active';
import type { Setup } from '../lib/active';
export default function BotGame({ setup, onExit, again }: { setup: Setup; onExit: () => void; again: () => void }) {
  const nav = useNavigate(), bot: Bot = useMemo(() => BOTS.find(b => b.id === setup.bot) ?? custom(setup.elo ?? 1500), []), me = setup.color, them = me === 'w' ? 'b' : 'w', { min, inc } = parseTc(setup.tc), helped = setup.coach || Object.values(setup.help).some(Boolean) || !!setup.fen;
  const g = useRef<Chess>(null as unknown as Chess); if (!g.current) { g.current = setup.fen ? new Chess(setup.fen) : new Chess(); for (const s of setup.sans ?? []) g.current.move(s); }
  const [, bump] = useState(0), [view, setView] = useState<number | null>(null), [flip, setFlip] = useState(me === 'b'), [over, setOver] = useState<{ result: Game['result']; end: string; delta: number; id: string } | null>(null), [modal, setModal] = useState(false), [pre, setPre] = useState<string[] | null>(null), [ask, setAsk] = useState(false), say = useMemo(() => talker(bot.id), []), [chat, setChat] = useState(() => (get().bots[bot.id] && say('again')) || say('hi')!), [offer, setOffer] = useState('');
  const [line, setLine] = useState<Line | null>(null), [hint, setHint] = useState<Arrow[]>([]), [hintLv, setHintLv] = useState(0), [threat, setThreat] = useState<Arrow[]>([]), [talk, setTalk] = useState<{ cls?: Cls; text: string; ply: number } | null>(null), [stuck, setStuck] = useState(false), [kick, setKick] = useState(0), [spoke, setSpoke] = useState<Arrow[]>([]);
  const alive = useRef(true); useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const gen = useRef(0), undone = useRef(0), done = useRef(false), clocks = useRef<number[]>([]), base = useRef<{ fen: string; p: Promise<Line[]> } | null>(null);
  const c = g.current, sans = c.history(), fens = useMemo(() => { const x = setup.fen ? new Chess(setup.fen) : new Chess(), a = [x.fen()], l: string[][] = [[]]; for (const s of sans) { const m = x.move(s); a.push(x.fen()); l.push([m.from, m.to]); } return { a, l }; }, [sans.length, sans[sans.length - 1]]);
  const at = view ?? sans.length, live = at === sans.length, turn = c.turn();
  const finish = useCallback(async (result: Game['result'], end: string) => {
    if (done.current) return; done.current = true; gen.current++; clock.stop(); dropGame(); setPre(null);
    const score = result === '1/2-1/2' ? 0.5 : (result === '1-0') === (me === 'w') ? 1 : 0; setTimeout(() => endSound(score), end === 'checkmate' ? 750 : 0); setChat(say(score === 0.5 ? 'draw' : score ? 'lose' : 'win')!); const pool = poolOf(min, inc), rec = c.history(); let delta = 0; const my = get().ratings[pool].r, id = uid();
    track('bot_finished', { bot: bot.id, coach: setup.coach, helped, result: score === 1 ? 'won' : score ? 'drew' : 'lost', how: end, moves: Math.ceil(rec.length / 2) });
    if (rec.length >= 2) {
      if (!helped) { delta = rate(pool, bot.elo, score); update(s => { const b = s.bots[bot.id] ?? [0, 0, 0]; const n = [...b] as [number, number, number]; n[score === 1 ? 0 : score === 0.5 ? 1 : 2]++; return { bots: { ...s.bots, [bot.id]: n } }; }); }
      active(3); const op = setup.fen ? null : await openingOf(rec).catch(() => null), nm = get().settings.name || 'You';
      await saveGames([{ id, date: Date.now(), mode: setup.coach ? 'coach' : 'bot', white: me === 'w' ? nm : bot.name, black: me === 'b' ? nm : bot.name, we: me === 'w' ? my : bot.elo, be: me === 'b' ? my : bot.elo, me, result, end, tc: setup.tc, sans: rec, clocks: min && clocks.current.length === rec.length ? clocks.current : undefined, fen: setup.fen, eco: op?.eco, opening: op?.name, delta }]);
    }
    setOver({ result, end, delta, id: rec.length >= 2 ? id : '' }); setTimeout(() => alive.current && setModal(true), curtain(end));
  }, []);
  const clock = useClock(f => { const x = new Chess(c.fen()), winner = f === 'w' ? 'b' : 'w', bare = x.board().flat().filter(p => p && p.color === winner && p.type !== 'k').length === 0; void finish(bare ? '1/2-1/2' : winner === 'w' ? '1-0' : '0-1', bare ? 'time ran out, but no mating material' : 'time'); }, me);
  const felt = useRef<number | null>(null), slipped = useRef(false);
  /** What the bot makes of a move, if anything. The rarest thing wins. */
  const remark = (m: Move, san: string) => {
    const yours = m.color === me, slip = !yours && slipped.current; if (!yours) slipped.current = false;
    const what: Moment | null = san.includes('#') ? null : m.flags.includes('e') ? 'ep' : m.promotion ? (yours ? 'queen' : 'crown') : san.includes('+') ? (yours ? 'checked' : 'check') : slip ? 'slip' : m.captured && 'nbrq'.includes(m.captured) ? (yours ? 'ouch' : 'take') : yours && san.startsWith('O-O') ? 'castle' : c.history().length % 24 === 0 ? 'mid' : null, t = what && (say(what) ?? (slip && m.captured && 'nbrq'.includes(m.captured) ? say('take') : undefined)); if (t) setChat(t);
  };
  const after = (san: string) => {
    const lm = c.history({ verbose: true }).at(-1)!; moveSound(san, { from: lm.from, to: lm.to, mine: lm.color === me }); remark(lm, san); const by = c.turn() === 'w' ? 'b' : 'w'; if (min) { clock.press(by, inc * 1000); const n = clock.now(); clocks.current.push(n[by] / 1000); }
    setView(null); setHint([]); setHintLv(0); setThreat([]); setOffer(''); bump(x => x + 1);
    keepGame({ ...setup, sans: c.history(), clock: min ? { w: clock.now().w, b: clock.now().b } : undefined });
    if (c.isCheckmate()) void finish(c.turn() === 'w' ? '0-1' : '1-0', 'checkmate'); else if (c.isStalemate()) void finish('1/2-1/2', 'stalemate'); else if (c.isInsufficientMaterial()) void finish('1/2-1/2', 'insufficient material'); else if (c.isThreefoldRepetition()) void finish('1/2-1/2', 'threefold repetition'); else if (c.isDrawByFiftyMoves()) void finish('1/2-1/2', 'fifty-move rule');
  };
  const eyes = setup.coach || setup.help.bar || setup.help.hints;
  const feedback = async (before: string, uci: string, ply: number) => {
    const my = undone.current, b = base.current?.fen === before ? await base.current.p : (await engine().go(before, { depth: 13, multipv: 2 })).lines; const x = new Chess(before); x.move(mv(uci)); if (!b.length) return;
    let l: Line; if (x.isCheckmate()) l = { cp: null, mate: me === 'w' ? 0.5 : -0.5, pv: [], depth: 0 }; else { const r = await engine().go(x.fen(), { depth: 13 }); if (!r.lines[0]) return; l = r.lines[0]; }
    if (my !== undone.current) return; const nm = (await openings().catch(() => null))?.names[epd(x.fen())]?.[1], j = judge(before, uci, b, l, !!nm && ply < 20 && !setup.fen, 0), t = comment(before, uci, j.cls, b[0], l, nm); setTalk({ cls: j.cls, text: t, ply }); speak(t); if (j.cls === 'brilliant') snd('brilliant'); else if (j.cls === 'blunder') setTimeout(() => snd('blunder'), 180); setLine(l);
  };
  const mine = (from: string, to: string, promo?: string): boolean => {
    if (done.current || c.turn() !== me) return false; const before = c.fen(); let m; try { m = c.move({ from, to, promotion: promo ?? 'q' }); } catch { return false; }
    began(); if (setup.coach) { setTalk(null); void feedback(before, m.lan, c.history().length - 1); } after(m.san); return true;
  };
  useEffect(() => { warm(bot, !setup.fen); if (!setup.sans?.length) { snd('start'); track('bot_started', { bot: bot.id, coach: setup.coach, clock: setup.tc !== '0+0' }); } if (min) clock.set(setup.clock?.w ?? min * 60000, setup.clock?.b ?? min * 60000, c.history().length ? c.turn() : null); if (setup.coach && !setup.sans?.length) setTalk({ text: `Welcome. I will comment on each of your moves. You can take back as often as you like: this game is for learning, so it is unrated.`, ply: -1 }); return () => { gen.current++; undone.current++; engine('bot').stop(); engine().stop(); }; }, []);
  useEffect(() => { // opponent
    if (done.current || turn === me) return; const my = ++gen.current, t0 = Date.now(), fen = c.fen(), ply = c.history().length; setStuck(false);
    void (async () => { try { const u = await botMove(fen, ply, bot, !setup.fen, cp => { slipped.current = felt.current !== null && cp - felt.current > 220 && felt.current < 500; felt.current = cp; }); const wait = Math.min(min ? Math.max(250, clock.now()[them] / 90) : 700, 1400) * (0.6 + Math.random() * 0.8) - (Date.now() - t0); if (wait > 0) await new Promise(r => setTimeout(r, wait)); if (my !== gen.current || done.current || !u) return; const m = c.move(mv(u)); after(m.san); } catch (e) { fault(`Bot: ${(e as Error)?.message}`); if (my === gen.current) setStuck(true); } })();
  }, [sans.length, turn, kick]);
  useEffect(() => { // my turn: premove, then background evaluation
    if (done.current || turn !== me) return;
    if (pre) { const [a, b] = pre; setPre(null); if (mine(a, b)) return; }
    if (!eyes && !setup.help.threats) return; const fen = c.fen(), p = engine().go(fen, { depth: 13, multipv: 2, onInfo: l => { if (c.fen() === fen && setup.help.bar) setLine(l[0]); } }).then(r => r.lines); base.current = { fen, p };
    if (setup.help.threats && !c.isCheck()) { const f = fen.split(' '); f[1] = them; f[3] = '-'; void engine().go(f.join(' '), { depth: 9 }).then(r => { if (c.fen() === fen && r.best) setThreat([{ from: r.best.slice(0, 2), to: r.best.slice(2, 4), color: '#e06060' }]); }).catch(() => {}); }
  }, [sans.length, turn]);
  useEffect(() => { if (over || turn !== me) return; const t = setTimeout(() => { const l = say('wait'); if (l) setChat(l); }, 45000); return () => clearTimeout(t); }, [sans.length, turn, !!over]);
  const takeback = () => { if (done.current) return; snd('reply', 0.6); gen.current++; undone.current++; engine('bot').stop(); do c.undo(); while (c.history().length && c.turn() !== me); if (min) { clocks.current.length = c.history().length; const n = clock.now(); clock.set(n.w, n.b, c.history().length ? c.turn() : null); } setTalk(null); setHint([]); setHintLv(0); setView(null); setPre(null); bump(x => x + 1); };
  const giveHint = async () => { snd('hint'); const fen = c.fen(), l = base.current?.fen === fen ? await base.current.p : (await engine().go(fen, { depth: 13, multipv: 2 })).lines, u = l[0]?.pv[0]; if (!u || c.fen() !== fen) return; const s = sanLine(fen, [u], 1)[0]; if (hintLv === 0) { setHint([{ from: u.slice(0, 2), to: u.slice(0, 2) }]); setHintLv(1); setTalk({ text: `${openingAdvice(fen, sans.length, me)} The piece to look at is on ${u.slice(0, 2)}.`, ply: sans.length }); } else { setHint([{ from: u.slice(0, 2), to: u.slice(2, 4) }]); setHintLv(2); setTalk({ text: `${s} is strongest here. It ${describe(fen, u)}.`, ply: sans.length }); } };
  const offerDraw = async () => { snd('notify'); setOffer('Thinking about it…'); const r = await engine('review').go(c.fen(), { depth: 12 }), v = r.lines[0], s = v ? (v.mate !== null ? Math.sign(v.mate) * 9999 : v.cp ?? 0) * (them === 'w' ? 1 : -1) : 0; if (s <= -10 || (Math.abs(s) < 30 && sans.length > 60)) void finish('1/2-1/2', 'draw agreed'); else setOffer(`${bot.name} declines the draw.`); };
  const vc = useMemo(() => new Chess(fens.a[at]), [fens, at]), moved = talk?.cls && talk.ply + 1 === at ? fens.l[at]?.[1] : null;
  const bad = talk?.cls && ['blunder', 'mistake', 'miss'].includes(talk.cls);
  const myMove = live && !over && turn === me, options = useMemo(() => (myMove ? new Chess(c.fen()).moves({ verbose: true }) : []), [c.fen(), myMove]);
  const look = (n: number) => { if (n === at + 1 && sans[n - 1]) moveSound(sans[n - 1], { from: fens.l[n][0], to: fens.l[n][1] }); setView(n >= sans.length ? null : n); };
  const won = over && (over.result === '1-0') === (me === 'w') && over.result !== '1/2-1/2' && !!over.id, count = Math.ceil(sans.length / 2), brag = over?.id && !setup.fen && (won || (bot.shown && over.result !== '1/2-1/2')) ? <ShareButton surface="bot" path={bot.id === 'custom' ? '/play' : `/play?bot=${bot.id}`} text={won ? beat(bot.name, bot.shown ?? bot.elo, count, chat, helped) : wilted(bot.name, bot.shown!, count, chat)} /> : null;
  const P = (col: 'w' | 'b') => <Player key={col} name={col === me ? get().settings.name || 'You' : bot.name} elo={col === me ? get().ratings[poolOf(min, inc)].r : bot.shown ?? bot.elo} fen={fens.a[at]} color={col} ms={min ? clock[col] : null} running={clock.run === col} />;
  const board = <Board fen={fens.a[at]} flip={flip} dests={live && !over && turn === me ? destsOf(vc) : undefined} onMove={mine} last={fens.l[at]} check={checkSq(vc)} arrows={live && !over ? [...threat, ...hint.filter(h => h.from !== h.to), ...spoke] : []} marks={live ? hint.filter(h => h.from === h.to).map(h => ({ sq: h.from, color: '#4caf7a99' })) : []} badge={moved ? { sq: moved, cls: talk!.cls! } : null} premove={live && !over && turn !== me ? me : null} premoved={pre} onPremove={setPre} />;
  return (
    <div className="arena">
      <div className="boardcol">{P(flip ? 'w' : 'b')}{setup.help.bar || setup.coach ? <div className="withbar"><EvalBar line={line} flip={flip} />{board}</div> : board}{P(flip ? 'b' : 'w')}</div>
      <div className="stack">
        <div className="panel stack">{talk && setup.coach || talk && setup.help.hints ? <div className="coach"><Avatar name="Coach" /><div className="stack" style={{ gap: 6 }} aria-live="polite">{talk.cls && <Tag c={talk.cls} />}<p>{talk.text}</p>{bad && !over && <div className="row"><button className="btn sm" onClick={takeback}>Take it back</button></div>}</div></div> : <div className="coach"><Avatar name={bot.name} /><p aria-live="polite">{get().settings.sass ? chat : over ? 'Game over.' : bot.line}</p></div>}{stuck && !over && <div className="row between" role="alert"><p className="err">{sass([`${bot.name} has lost the thread.`], 0, `${bot.name} could not find a move.`)}</p><button className="btn sm" onClick={() => setKick(kick + 1)}>{sass([`Wake ${bot.name} up`], 0, 'Try again')}</button></div>}</div>
        {!over && <VoiceMoves options={options} at={c.fen()} ready={myMove && !ask} play={mine} show={setSpoke} />}
        {!over ? <div className="row">{(setup.coach || setup.help.hints) && <button className="btn grow" disabled={turn !== me} onClick={giveHint}>{hintLv ? 'Show the move' : 'Hint'}</button>}{(setup.coach || setup.help.takeback) && <button className="btn grow" disabled={sans.length < 1} onClick={takeback}>Take back</button>}<button className="btn grow" disabled={sans.length < 2} onClick={offerDraw}>Offer draw</button><button className="btn grow bad" onClick={() => (sans.length < 2 ? (dropGame(), onExit()) : get().settings.confirmResign ? setAsk(true) : void finish(me === 'w' ? '0-1' : '1-0', 'resignation'))}>{sans.length < 2 ? 'Leave' : 'Resign'}</button></div> : <div className="row"><button className="btn pri grow" disabled={!over.id} onClick={() => nav(`/review/${over.id}`)}>Review game</button><button className="btn grow" onClick={again}>Rematch</button><button className="btn grow" onClick={onExit}>New game</button>{brag}</div>}
        <div className="panel stack"><MoveList sans={sans} at={at} go={look} start={setup.fen?.split(' ')[1] === 'b' ? 1 : 0} /><NavBar at={at} max={sans.length} go={look} onFlip={() => setFlip(!flip)} />{!over && <span className="keys"><MoveInput fen={c.fen()} onMove={s => { if (c.turn() !== me) return false; try { const m = new Chess(c.fen()).move(s); return mine(m.from, m.to, m.promotion); } catch { return false; } }} /></span>}</div>
        {offer && <p className="mute" role="status">{offer}</p>}
      </div>
      {ask && <Modal onClose={() => setAsk(false)}><h2>Resign this game?</h2><p className="mute">It counts as a loss{helped ? '' : ' and affects your rating'}.</p><div className="row"><button className="btn bad grow" onClick={() => { setAsk(false); void finish(me === 'w' ? '0-1' : '1-0', 'resignation'); }}>Resign</button><button className="btn grow" autoFocus onClick={() => setAsk(false)}>Keep playing</button></div></Modal>}
      {modal && over && <Modal onClose={() => setModal(false)}><h2>{over.result === '1/2-1/2' ? 'Draw' : (over.result === '1-0') === (me === 'w') ? 'You won' : `${bot.name} won`}</h2><p className="mute">By {over.end}.{!helped && over.id ? '' : ' Unrated.'} {sass(over.result === '1/2-1/2' ? DREW : (over.result === '1-0') === (me === 'w') ? WON : LOST, over.id + sans.length)}</p>{get().settings.sass && chat && <div className="coach"><Avatar name={bot.name} /><p>{chat}</p></div>}{bot.shown && <p className="mute small">{bot.name} plays at about {bot.elo}.{get().settings.sass && ' It did not bring this up.'}</p>}{!helped && over.id && <p className="big">{get().ratings[poolOf(min, inc)].r} <span style={{ fontSize: 20 }} className={over.delta >= 0 ? 'ok' : 'err'}>{over.delta >= 0 ? '+' : ''}{over.delta}</span></p>}<div className="row">{over.id && <button className="btn pri grow" onClick={() => nav(`/review/${over.id}`)}>Review game</button>}<button className="btn grow" onClick={again}>Rematch</button><button className="btn grow" onClick={onExit}>New game</button>{brag}</div>{over.id && <SavePrompt plain what={helped || !over.delta ? 'This game is in your history.' : 'Your rating moved.'} />}</Modal>}
    </div>
  );
}
