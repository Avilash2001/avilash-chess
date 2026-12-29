import { useEffect, useId, useRef, useState } from 'react';
import { useAccount } from '../lib/account';
import { session } from '../lib/keep';
import { NAME_MAX, tidy } from '../lib/name';
import { get, setSetting, useStore } from '../lib/store';
import { openAccount } from './Account'; import { track } from '../lib/stats';
const ANON = 'kingside-anonymous', anonymous = () => session.getItem(ANON) === '1';
/** What the other player is told. Never the email address. */
export const publicName = () => get().settings.name || 'Guest';
/** Whether somebody who came by link may go in. People with a name walk straight through; anybody else is asked once, and later changes never throw anyone out of a game. */
export function useDoor(ask: boolean, kind: 'game' | 'battle') { const name = useStore(s => s.settings.name), [anon, setAnon] = useState(anonymous), inside = useRef(!ask); if (name || anon) inside.current = true;
  useEffect(() => { if (!ask) return; track('invite_opened', { kind }); if (inside.current) track('invite_joined', { kind, name: 'known' }); }, []); return { open: inside.current, stay: () => { session.setItem(ANON, '1'); setAnon(true); } }; }
/** Stands at the door of a shared link. The connection is made behind it, so the game is ready when they knock. */
export function Door({ title, join, from, kind, ready, stay }: { title: string; join: string; from: string; kind: 'game' | 'battle'; /** The host is already there. */ ready: boolean; stay: () => void }) {
  const a = useAccount(), [v, setV] = useState(''), [err, setErr] = useState(''), [slow, setSlow] = useState(false), id = useId();
  useEffect(() => { const t = setTimeout(() => setSlow(true), 5000); return () => clearTimeout(t); }, []);
  if (!slow && (a.status === 'starting' || a.status === 'saving')) return <div className="page solo"><p className="mute" role="status">Finding your name…</p></div>;
  const go = () => { const n = tidy(v); if (!n) return setErr('Type a name, or stay anonymous.'); setSetting({ name: n }); track('invite_joined', { kind, name: 'given' }); };
  return <div className="page solo" style={{ maxWidth: 480 }}><h1>{title}</h1><p className="sub">{ready && `${from || 'Your friend'} is at the board already. `}What should {from || 'they'} call you?</p>
    <form className="stack" noValidate onSubmit={e => { e.preventDefault(); go(); }}><input type="text" aria-label="Your name" placeholder="Your name" autoComplete="nickname" autoFocus maxLength={NAME_MAX} value={v} onChange={e => { setV(e.target.value); setErr(''); }} aria-invalid={!!err} aria-describedby={err ? id : undefined} />{err && <p className="err" role="alert" id={id}>{err}</p>}<div className="row"><button className="btn pri grow">{join}</button><button type="button" className="btn grow" onClick={() => { stay(); track('invite_joined', { kind, name: 'anonymous' }); }}>Stay anonymous</button></div></form>
    <p className="mute small">Anonymous players show up as Guest. No account needed.{!a.email && <> Already have one? <button className="link" onClick={() => openAccount('in')}>Sign in</button></>}</p></div>;
}
/** An optional name for whoever creates the link. Gone once the player has a name. */
export function YourName() { const [ask] = useState(() => !get().settings.name), name = useStore(s => s.settings.name); return ask ? <label className="f" style={{ maxWidth: 360 }}>Your name<input type="text" placeholder="Guest" autoComplete="nickname" maxLength={NAME_MAX} value={name} onChange={e => setSetting({ name: e.target.value })} onBlur={() => setSetting({ name: tidy(get().settings.name) })} /></label> : null; }
