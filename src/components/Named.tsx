import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useAccount } from '../lib/account';
import { NAME_MAX, tidy } from '../lib/name';
import { get, setSetting, useStore } from '../lib/store';
import { openAccount } from './Account'; import { track } from '../lib/stats';
const ANON = 'kingside-anonymous', anonymous = () => { try { return sessionStorage.getItem(ANON) === '1'; } catch { return false; } };
/** What the other player is told. Never the email address. */
export const publicName = () => get().settings.name || 'Guest';
/** Stands at the door of a shared link. Somebody with a name walks straight through; anybody else is asked once. */
export function Named({ title, join, from, kind, children }: { title: string; join: string; from: string; kind: 'game' | 'battle'; children: ReactNode }) {
  const name = useStore(s => s.settings.name), a = useAccount(), [anon, setAnon] = useState(anonymous), [v, setV] = useState(''), [err, setErr] = useState(''), [slow, setSlow] = useState(false), inside = useRef(false), id = useId();
  useEffect(() => { const t = setTimeout(() => setSlow(true), 5000); return () => clearTimeout(t); }, []); useEffect(() => { track('invite_opened', { kind, named: !!get().settings.name }); }, []);
  if (name || anon) inside.current = true; if (inside.current) return <>{children}</>; // later changes never throw anyone out of a game
  if (!slow && (a.status === 'starting' || a.status === 'saving')) return <div className="page solo"><p className="mute" role="status">Finding your name…</p></div>;
  const go = () => { const n = tidy(v); if (!n) return setErr('Type a name, or stay anonymous.'); setSetting({ name: n }); track('invite_joined', { kind, name: 'given' }); };
  return <div className="page solo" style={{ maxWidth: 480 }}><h1>{title}</h1><p className="sub">What should {from || 'they'} call you?</p>
    <form className="stack" noValidate onSubmit={e => { e.preventDefault(); go(); }}><input type="text" aria-label="Your name" placeholder="Your name" autoComplete="nickname" autoFocus maxLength={NAME_MAX} value={v} onChange={e => { setV(e.target.value); setErr(''); }} aria-invalid={!!err} aria-describedby={err ? id : undefined} />{err && <p className="err" role="alert" id={id}>{err}</p>}<div className="row"><button className="btn pri grow">{join}</button><button type="button" className="btn grow" onClick={() => { try { sessionStorage.setItem(ANON, '1'); } catch { /* asked again next time */ } setAnon(true); track('invite_joined', { kind, name: 'anonymous' }); }}>Stay anonymous</button></div></form>
    <p className="mute small">Anonymous players show up as Guest. No account needed.{!a.email && <> Already have one? <button className="link" onClick={() => openAccount('in')}>Sign in</button></>}</p></div>;
}
/** An optional name for whoever creates the link. Gone once the player has a name. */
export function YourName() { const [ask] = useState(() => !get().settings.name), name = useStore(s => s.settings.name); return ask ? <label className="f" style={{ maxWidth: 360 }}>Your name<input type="text" placeholder="Guest" autoComplete="nickname" maxLength={NAME_MAX} value={name} onChange={e => setSetting({ name: e.target.value })} onBlur={() => setSetting({ name: tidy(get().settings.name) })} /></label> : null; }
