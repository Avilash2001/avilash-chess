import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Arrow } from './Board';
import { Icon } from './ui';
import { say } from '../lib/notation';
import { NAME } from '../lib/links';
import { canListen, listen } from '../lib/listen';
import { aboutMoves, best, choose, stops } from '../lib/voice';
import type { Option } from '../lib/voice';
import { setSetting, useStore } from '../lib/store';
/** How long a heard move shows as an arrow before it is played, and how long it waits when the player speaks again: a while for a noise, longer for chess. */
const LOOK = 1000, HOLD = 1800, LISTEN = 4000;
interface Props { options: Option[]; /** Names the position, so an answer never lands in a later one. */ at: string; ready: boolean; play: (from: string, to: string, promo?: string) => unknown; show: (a: Arrow[]) => void; pocket?: boolean }
export function VoiceMoves(p: Props) {
  const always = useStore(s => s.settings.voiceMoves), seen = useStore(s => s.settings.voiceSeen), can = canListen();
  const [on, setOn] = useState(always && can), [live, setLive] = useState(false), [next, setNext] = useState<Option | null>(null), [held, setHeld] = useState(false), [ask, setAsk] = useState<{ moves: Option[]; sure: boolean } | null>(null), [text, setText] = useState(''), [ghost, setGhost] = useState(''), [used, setUsed] = useState(false);
  const timer = useRef(0), begun = useRef({ text: '', t: 0 }), now = useRef({ p, next, ask, held }); now.current = { p, next, ask, held };
  const clear = () => { clearTimeout(timer.current); setNext(null); setAsk(null); setHeld(false); setGhost(''); };
  const fire = (m: Option, ms: number) => { clearTimeout(timer.current); timer.current = window.setTimeout(() => { const n = now.current; clear(); setText(''); if (n.p.ready) n.p.play(m.from, m.to, m.promotion); }, ms); };
  const offer = (m: Option) => { clear(); setNext(m); setText(''); setUsed(true); fire(m, LOOK); };
  const cancel = () => { clear(); setText('Cancelled. Say another move.'); };
  const heard = (g: string[]) => {
    const { p, next, ask } = now.current; setGhost(''); if (!p.ready) return; const before = Date.now() - begun.current.t < 6000 ? begun.current.text : ''; begun.current = { text: '', t: 0 };
    if (ask) { const m = g.map(x => choose(x, ask.moves)).find(Boolean); if (m) return offer(m); }
    const h = best(g, p.options, before);
    if (h.kind === 'cancel') return next || ask ? cancel() : setText(t => (t.startsWith('Cancelled') ? t : ''));
    if (h.kind === 'move') return next?.san === h.move.san ? fire(next, 300) : offer(h.move);
    if (h.kind === 'which' || h.kind === 'guess') { clear(); setText(''); return setAsk({ moves: h.moves, sure: h.kind === 'which' }); }
    if (!g.some(aboutMoves)) { if (next) return fire(next, 300); if (ask) return; } // a cough does not stop a move, but more chess does
    clear();
    if (h.kind === 'part') { begun.current = { text: h.text, t: Date.now() }; return setText(`${g[0]}… to which square?`); }
    setText(h.kind === 'illegal' ? `I heard “${h.read}”. That is not legal here.` : `I heard “${g[0]}”. Try “knight to f3”.`);
  };
  const hearing = (t: string) => { const { next, held } = now.current; setGhost(t); if (!next) return; if (stops(t)) return cancel(); setHeld(true); if (aboutMoves(t)) { clearTimeout(timer.current); timer.current = window.setTimeout(() => { clear(); setText('I lost that. Say your move again.'); }, LISTEN); } else if (!held) fire(next, HOLD); };
  const ears = useRef({ heard, hearing }); ears.current = { heard, hearing };
  useEffect(() => { if (!on || !p.ready) return; const stop = listen({ heard: g => ears.current.heard(g), hearing: t => ears.current.hearing(t), ready: setLive, failed: why => { setLive(false); setOn(false); clear(); setText(why); } }); return () => { stop(); setLive(false); }; }, [on, p.ready, p.at]); // a sentence begun in one position is never finished in the next
  useEffect(() => { clear(); setText(''); begun.current = { text: '', t: 0 }; }, [p.at, p.ready]);
  useEffect(() => { p.show((next ? [next] : ask?.moves ?? []).map(m => ({ from: m.from, to: m.to, color: '#e9c22e' }))); }, [next, ask]);
  useEffect(() => () => { clearTimeout(timer.current); now.current.p.show([]); }, []);
  // Touching the board, or Escape, takes over from the voice.
  useEffect(() => { if (!next) return; const tap = (e: Event) => { if ((e.target as Element).closest?.('.board')) cancel(); }, key = (e: KeyboardEvent) => { if (e.key === 'Escape') cancel(); }; document.addEventListener('pointerdown', tap, true); document.addEventListener('keydown', key); return () => { document.removeEventListener('pointerdown', tap, true); document.removeEventListener('keydown', key); }; }, [next]);
  if (!can) return null;
  const flip = () => { clear(); setText(''); setOn(!on); if (!seen) setSetting({ voiceSeen: true }); };
  const line = next ? `${say(next.san) || next.san}.` : ask ? (ask.sure ? 'Which one?' : 'Did you mean this?') : text || (!on ? '' : !p.ready ? 'Waiting for your turn.' : live ? 'Listening. Say your move.' : 'One moment…');
  return <div className="panel stack voice"><div className="row"><button className="btn" aria-pressed={on} onClick={flip}><Icon n="mic" />{on ? 'Voice on' : 'Say your move'}</button>{on && live && p.ready && <i className="ear" aria-hidden="true" />}<p className="grow"><span className={ghost ? 'unseen' : undefined} role="status">{line}</span>{ghost && <span aria-hidden="true">“{ghost}”</span>}</p></div>
    {next && <div className="row"><div className={`fuse grow ${held ? 'held' : ''}`} aria-hidden="true"><i key={next.san} style={{ animationDuration: `${LOOK}ms` }} /></div><button className="btn sm" onClick={cancel}>Cancel</button></div>}
    {ask && <div className="row">{ask.moves.map(m => <button key={m.san} className="btn sm" onClick={() => offer(m)}>{m.san}{ask.moves.filter(x => x.san[0] === m.san[0] && x.to === m.to).length > 1 && ` from ${m.from}`}</button>)}<button className="btn sm" onClick={cancel}>{ask.moves.length === 1 ? 'No' : ask.moves.length === 2 ? 'Neither' : 'None'}</button></div>}
    {!on && !seen && <div className="row between"><p className="small grow"><b>New:</b> play without touching the board. Press the button and say “knight to f3”.</p><button className="btn sm icon" aria-label="Hide this tip" onClick={() => setSetting({ voiceSeen: true })}><Icon n="close" /></button></div>}
    {on && !used && <p className="mute small">Your browser turns speech into text and may send the sound to its own speech service. {NAME} never receives it. {p.pocket && 'Pieces from your pocket are still placed by hand. '}<Link to="/settings">Accent and settings</Link></p>}
  </div>;
}
