import { useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Chess } from 'chess.js';
import BotGame, { activeGame } from './BotGame';
import type { Setup } from './BotGame';
import VGame from './VGame';
import type { VSetup } from './VGame';
import { Avatar, Check, Seg, TcPicker } from '../components/ui';
import { BOTS } from '../lib/bots';
import { useStore, uid } from '../lib/store'; import { sass } from '../lib/sass';
import { VARIANTS } from '../lib/variant';
import type { VariantId } from '../lib/variant';
type Side = 'w' | 'b' | 'r'; const pickSide = (s: Side): 'w' | 'b' => (s === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : s);
export default function Play() {
  const loc = useLocation(), nav = useNavigate(), [q] = useSearchParams(), given = (loc.state as { fen?: string } | null)?.fen, saved = activeGame(), rec = useStore(s => s.bots);
  const [tab, setTab] = useState<'bot' | 'coach' | 'variant' | 'local'>((q.get('tab') as 'bot') || 'bot'), [bot, setBot] = useState('wren'), [elo, setElo] = useState(1500), [side, setSide] = useState<Side>('r'), [tc, setTc] = useState('10+0'), [help, setHelp] = useState({ takeback: false, hints: false, bar: false, threats: false }), [v, setV] = useState<VariantId>('chess960'), [lv, setLv] = useState(2), [lvar, setLvar] = useState<VariantId>('standard'), [fen, setFen] = useState(given ?? ''), [err, setErr] = useState('');
  const [game, setGame] = useState<{ k: string; s: Setup } | null>(null), [vg, setVg] = useState<VSetup | null>(null);
  if (game) return <BotGame key={game.k} setup={game.s} onExit={() => setGame(null)} again={() => setGame({ k: uid(), s: { ...game.s, sans: undefined, clock: undefined, color: game.s.color === 'w' ? 'b' : 'w' } })} />;
  if (vg) return <VGame key={vg.key} setup={vg} onExit={() => setVg(null)} again={() => setVg({ ...vg, key: uid(), me: vg.mode === 'local' ? 'w' : vg.me === 'w' ? 'b' : 'w' })} />;
  const go = () => {
    if (tab === 'variant') return setVg({ variant: v, mode: 'ai', me: pickSide(side), tc, level: lv, key: uid() }); const f = fen.trim(); if (f) { try { const c = new Chess(f); if (c.isGameOver()) throw new Error('That game is already over.'); } catch (e) { return setErr(`That position cannot be played: ${(e as Error).message}`); } }
    if (tab === 'local') return setVg({ variant: f ? 'standard' : lvar, mode: 'local', me: 'w', tc, fen: f || undefined, key: uid() });
    setGame({ k: uid(), s: { bot, elo, color: pickSide(side), tc: tab === 'coach' ? '0+0' : tc, coach: tab === 'coach', help: tab === 'coach' ? { takeback: true, hints: true, bar: true, threats: help.threats } : help, fen: f || undefined } });
  };
  return <div className="page"><div className="head"><div><h1>Play</h1><p>Pick someone to beat. Or someone to lose to. I do not judge, the engine does.{sass(['x'], 0) && ' All sixteen bots are unlocked, and not one of them is wearing a crown icon.'}</p></div><button className="btn" onClick={() => nav('/friend')}>Play a friend by link</button></div>
    {saved && <div className="panel row between"><p>You have an unfinished game against {BOTS.find(b => b.id === saved.bot)?.name ?? 'the engine'}, move {Math.floor((saved.sans?.length ?? 0) / 2) + 1}.</p><button className="btn pri" onClick={() => setGame({ k: uid(), s: saved })}>Resume</button></div>}
    <Seg label="Mode" value={tab} onChange={t => { setTab(t); setErr(''); }} options={[['bot', 'Against a bot'], ['coach', 'With the coach'], ['variant', 'Variants'], ['local', 'Same device']]} />
    {tab === 'coach' && <p className="sub">The coach explains every move you make, warns you about blunders and lets you take them back. No clock, no rating.</p>}{tab === 'local' && <><p className="sub">Two players, one screen.</p><Seg label="Variant" value={lvar} onChange={setLvar} options={[['standard', 'Standard'], ...VARIANTS.map(x => [x.id, x.name] as [VariantId, string])]} /></>}
    {(tab === 'bot' || tab === 'coach') && <><div className="grid bots">{BOTS.map(b => { const r = rec[b.id]; return <button key={b.id} className="tile" aria-pressed={bot === b.id} onClick={() => setBot(b.id)}><div className="row" style={{ flexWrap: 'nowrap' }}><Avatar name={b.name} /><div><b>{b.name}</b> <span className="num">{b.elo}</span>{r && <div className="small mute num">{r[0]} won, {r[2]} lost{r[1] ? `, ${r[1]} drawn` : ''}</div>}</div></div><span>{b.line}</span></button>; })}<button className="tile" aria-pressed={bot === 'custom'} onClick={() => setBot('custom')}><b>Your own setting</b><span>Dial in any strength from 250 to 3200.</span></button></div><p className="sub onlym">{BOTS.find(b => b.id === bot)?.line ?? 'Any strength from 250 to 3200. Choose wisely.'}</p>{bot === 'custom' && <label className="f" style={{ maxWidth: 420 }}>Strength: {elo}<input type="range" min={250} max={3200} step={50} value={elo} onChange={e => setElo(+e.target.value)} /></label>}</>}
    {tab === 'variant' && <><div className="grid">{VARIANTS.map(x => <button key={x.id} className="tile" aria-pressed={v === x.id} onClick={() => setV(x.id)}><b>{x.name}</b><span>{x.blurb}</span></button>)}</div><Seg label="Difficulty" value={lv} onChange={setLv} options={[[1, 'Easy'], [2, 'Medium'], [3, 'Hard']]} /></>}
    <div className="panel stack" style={{ maxWidth: 780 }}>{tab !== 'local' && <div className="stack" style={{ gap: 6 }}><h3>Your colour</h3><Seg label="Colour" value={side} onChange={setSide} options={[['w', 'White'], ['r', 'Random'], ['b', 'Black']]} /></div>}{tab !== 'coach' && <div className="stack" style={{ gap: 6 }}><h3>Time</h3><TcPicker value={tc} onChange={setTc} /></div>}
      {tab === 'bot' && <div className="stack" style={{ gap: 2 }}><h3>Help during the game</h3><Check on={help.takeback} set={b => setHelp({ ...help, takeback: b })}>Take back moves</Check><Check on={help.hints} set={b => setHelp({ ...help, hints: b })}>Hints</Check><Check on={help.bar} set={b => setHelp({ ...help, bar: b })}>Evaluation bar</Check><Check on={help.threats} set={b => setHelp({ ...help, threats: b })}>Show my opponent's threat</Check><p className="mute small">{Object.values(help).some(Boolean) || fen ? 'With help on, or from a set-up position, the game is unrated.' : 'No help: this game is rated.'}</p></div>}
      {tab === 'coach' && <Check on={help.threats} set={b => setHelp({ ...help, threats: b })}>Show my opponent's threat with an arrow</Check>}
      {tab !== 'variant' && <details open={!!given}><summary>Start from a position</summary><label className="f" style={{ marginTop: 8 }}>FEN<input type="text" value={fen} onChange={e => { setFen(e.target.value); setErr(''); }} placeholder="Leave empty for the normal starting position" /></label></details>}</div><div className="startbar">{err && <p className="err" role="alert">{err}</p>}<button className="btn pri" onClick={go}>Start game</button></div></div>;
}
