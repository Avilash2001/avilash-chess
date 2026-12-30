import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { openAccount } from '../components/Account';
import { game, MateRow, Public, useTry } from '../components/Friends';
import { ShareButton } from '../components/Share';
import { copy, Icon, Modal, toast } from '../components/ui';
import { useAccount } from '../lib/account';
import { befriend as words } from '../lib/boast';
import { addPath, answerFriend, befriend, handleOf, playerPath, setHandle, unfriend, useCircle } from '../lib/friends';
import type { Mate } from '../lib/friends';
import { sass } from '../lib/sass';
import { track } from '../lib/stats';
import { tag } from '../lib/via';
/** The username, and the link that does the typing for a friend. */
function You({ me }: { me: Mate }) {
  const [edit, setEdit] = useState(false), [v, setV] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), url = location.origin + tag(addPath(me.handle), 'add-friend');
  const save = async () => { setBusy(true); try { await setHandle(v); setEdit(false); toast('Username changed'); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  return <section className="panel stack"><h2>Your username</h2><div className="row between"><b className="handle">@{me.handle}</b><button className="btn sm" onClick={() => { setV(me.handle); setErr(''); setEdit(true); }}>Change</button></div><p className="mute small">Friends type this to add you, or open your link. They see your name, {me.name}, and never your email.</p>
    <div className="row"><button className="btn grow" onClick={() => { track('share_tapped', { surface: 'add-friend' }); void copy(url, 'Link copied').then(ok => ok && track('share_completed', { surface: 'add-friend', how: 'copy' })); }}>Copy your friend link</button><ShareButton surface="add-friend" path={addPath(me.handle)} text={words()} /></div>
    {edit && <Modal onClose={() => setEdit(false)}><h2>Change your username</h2><form className="stack" onSubmit={e => { e.preventDefault(); void save(); }}><label className="f">Username<input type="text" autoFocus autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" maxLength={20} value={v} onFocus={e => e.target.select()} onChange={e => { setV(e.target.value); setErr(''); }} aria-invalid={!!err} /></label><p className="mute small">Letters, numbers and underscores. Links with the old one, to add you or to your profile, stop working, and your friends stay your friends.</p>{err && <p className="err" role="alert">{err}</p>}<div className="row"><button className="btn pri grow" disabled={busy}>Save</button><button type="button" className="btn grow" onClick={() => setEdit(false)}>Cancel</button></div></form></Modal>}</section>;
}
function Add() {
  const [v, setV] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const go = async () => { setBusy(true); setErr(''); try { toast(await befriend(v)); track('friend_asked', { how: 'name' }); setV(''); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  return <section className="panel stack"><h2>Add a friend</h2><form className="stack" onSubmit={e => { e.preventDefault(); void go(); }}><div className="row"><input className="grow" style={{ width: 'auto' }} type="text" aria-label="Your friend’s username" placeholder="Their username" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" value={v} onChange={e => { setV(e.target.value); setErr(''); }} aria-invalid={!!err} aria-describedby={err ? 'add-err' : undefined} /><button className="btn pri" disabled={busy || !v.trim()}>Send request</button></div>{err && <p className="err" role="alert" id="add-err">{err}</p>}</form></section>;
}
export default function Friends() {
  const a = useAccount(), c = useCircle(), t = useTry(), [q, setQ] = useSearchParams(), add = handleOf(q.get('add') ?? '').replace(/[^a-z0-9_]/g, '').slice(0, 20), [drop, setDrop] = useState<Mate | null>(null), clear = () => setQ({}, { replace: true }), known = c.friends.find(f => f.handle === add), self = !!add && c.me?.handle === add;
  useEffect(() => { if (self || known) { toast(self ? 'That is your own friend link. Send it to somebody else.' : `You and ${known!.name} are friends already`); clear(); } }, [self, !!known]);
  const head = <div className="head"><div><h1>Friends</h1><p>{sass(['People who agreed to this. See who is here, and challenge them without sending a link.'], 0, 'See who is here, and challenge them without sending a link.')}</p></div><Link className="btn" to="/friend">Play by link</Link></div>;
  if (c.state === 'off') return <div className="page">{head}{a.status === 'starting' ? <p className="mute" role="status">Signing in…</p> : <section className="panel stack" style={{ maxWidth: 780 }}><h2>{add ? `Sign in to add @${add}` : 'Friends need an account'}</h2><p className="mute">It is how the site knows who is who. It is free and takes an email and a password. Playing somebody by link still needs nothing at all.</p><div className="row"><button className="btn pri" onClick={() => openAccount('up')}>Create account</button><button className="btn" onClick={() => openAccount('in')}>Sign in</button></div></section>}</div>;
  if (!c.me) return <div className="page">{head}<p className="sub" role="status">{c.state === 'away' ? 'Friends cannot be reached just now. I keep trying. Playing by link still works.' : 'Finding your friends…'}</p></div>;
  const answer = (m: Mate, yes: boolean) => t.go(async () => { await answerFriend(m.handle, yes); track('friend_answered', { yes }); if (yes) toast(`You and ${m.name} are friends now`); }), n = c.friends.filter(f => f.online).length;
  return <div className="page">{head}
    {c.state === 'away' && <p className="mute" role="status">Friends cannot be reached just now, so this may be out of date. I keep trying.</p>}
    {add && !self && !known && <section className="keep" aria-label="Friend link"><p>Add <b>@{add}</b> as a friend?</p><div className="row"><button className="btn sm pri" disabled={t.busy} onClick={() => t.go(async () => { toast(await befriend(add)); track('friend_asked', { how: 'link' }); clear(); })}>Send request</button><button className="link" onClick={clear}>No thanks</button></div></section>}
    <div className="hero"><div className="stack">
      {c.asks.length > 0 && <section className="panel"><h2>Friend requests</h2>{c.asks.map(m => <MateRow key={m.handle} m={m} note="Wants to be friends"><button className="btn sm pri" disabled={t.busy} onClick={() => answer(m, true)}>Accept</button><button className="btn sm" disabled={t.busy} onClick={() => answer(m, false)}>Decline</button></MateRow>)}</section>}
      {c.live.length > 0 && <section className="panel"><h2>Live now</h2>{c.live.map(l => <div key={l.code} className="mate"><span className="grow"><b>{l.white.name}</b> against <b>{l.black.name}</b><br /><span className="small mute">{game(l)}</span></span><Link className="btn sm pri" to={`/watch/${l.code}`}>Watch</Link></div>)}</section>}
      <section className="panel"><div className="row between"><h2>Your friends</h2>{c.friends.length > 0 && <span className="mute small" role="status">{n} of {c.friends.length} online</span>}</div>{c.friends.length ? c.friends.map(m => <MateRow key={m.handle} m={m}>{m.shared && <Link className="btn sm" to={playerPath(m.handle)}>Profile</Link>}<Link className="btn sm" to={`/friend?to=${m.handle}`}>Challenge</Link><button className="btn sm icon" aria-label={`Remove ${m.name}`} title="Remove" onClick={() => setDrop(m)}><Icon n="close" /></button></MateRow>) : <p className="mute">{sass(['Nobody yet. Send somebody your link, or type their username. It is less awkward than it sounds.'], 0, 'Nobody yet. Send somebody your link, or type their username.')}</p>}</section>
      {c.sent.length > 0 && <section className="panel"><h2>Waiting for an answer</h2>{c.sent.map(m => <MateRow key={m.handle} m={m} note="Request sent"><button className="btn sm" disabled={t.busy} onClick={() => t.go(() => unfriend(m.handle))}>Take back</button></MateRow>)}</section>}
    </div><div className="stack"><Add /><You me={c.me} /><Public /></div></div>
    {drop && <Modal onClose={() => setDrop(null)}><h2>Remove {drop.name}?</h2><p className="mute">You will not see each other here any more. They are not told, and either of you can ask again.</p><div className="row"><button className="btn bad grow" disabled={t.busy} onClick={async () => { if (await t.go(() => unfriend(drop.handle))) setDrop(null); }}>Remove</button><button className="btn grow" autoFocus onClick={() => setDrop(null)}>Keep</button></div></Modal>}</div>;
}
