import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ShareProfile } from '../components/Friends';
import { GameRows } from '../components/GameRows';
import { Activity, Ladder, Milestones, Ratings, tally } from '../components/Record';
import { Avatar, Seg } from '../components/ui';
import { useAccount } from '../lib/account';
import { fetchPlayer, useCircle } from '../lib/friends';
import { reviewPath } from '../lib/gamelink';
import { readPlayer } from '../lib/player';
import type { Player } from '../lib/player';
import { track } from '../lib/stats';
/** Somebody else's games. They open as a shared review, worked out on this device, and are never added to the reader's own. */
function Played({ p }: { p: Player }) {
  const [flt, setFlt] = useState('here'), [n, setN] = useState(20), here = p.games.filter(g => g.mode !== 'import'), list = flt === 'friend' ? here.filter(g => g.mode === 'friend') : flt === 'import' ? p.games.filter(g => g.mode === 'import') : here;
  return <section className="stack"><div className="row between"><h2>Games</h2><Seg label="Games" value={flt} onChange={f => { setFlt(f); setN(20); }} options={[['here', 'Played here'], ['friend', 'Against friends'], ['import', 'Imported']]} /></div>{list.length ? <><GameRows list={list.slice(0, n)} to={g => reviewPath(g, true)} />{list.length > n && <button className="btn" onClick={() => setN(n + 40)}>Show more</button>}</> : <p className="mute">No games of this kind yet.</p>}{p.games.length >= 1000 && <p className="mute small">These are the last 1,000 games.</p>}</section>;
}
export default function PlayerPage() {
  const handle = (useParams().handle ?? '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20), a = useAccount(), c = useCircle(), [p, setP] = useState<Player | null | undefined>(), [err, setErr] = useState(''), [again, setAgain] = useState(0), ready = c.state === 'off' ? a.status !== 'starting' : !!c.me || c.state === 'away', self = c.me?.handle === handle, mate = c.friends.find(f => f.handle === handle), open = self || !!mate?.shared;
  useEffect(() => { setP(undefined); setErr(''); if (!ready) return; let on = true; fetchPlayer(handle).then(x => { if (!on) return; const r = x ? readPlayer(x) : null; setP(r); if (r) track('player_viewed', { who: self ? 'self' : mate ? 'friend' : c.me ? 'stranger' : 'guest' }); }).catch(e => on && setErr((e as Error).message)); return () => { on = false; }; }, [handle, ready, open, again]);
  const back = c.me ? <Link className="btn" to="/friends">Friends</Link> : <Link className="btn" to="/play?bot=wren">Play a game yourself</Link>, asked = c.sent.some(m => m.handle === handle), add = <Link className="btn pri" to={`/friends?add=${handle}`}>Add as a friend</Link>;
  if (err) return <div className="page solo" style={{ maxWidth: 520 }}><h1>This cannot be reached just now</h1><p className="sub">It is not you. Try again in a moment.</p><div className="row"><button className="btn pri" onClick={() => setAgain(again + 1)}>Try again</button>{back}</div></div>;
  if (p === undefined) return <div className="page solo"><p className="mute" role="status">Finding @{handle}…</p></div>;
  if (!p) return <div className="page solo" style={{ maxWidth: 520 }}><h1>{mate ? `${mate.name} keeps their profile private` : 'Nothing to see here'}</h1><p className="sub">{mate ? 'They can open it in Settings, under Public profile.' : `Either @${handle} keeps their profile private, or nobody here is called that.`}</p><div className="row">{back}</div></div>;
  const live = c.live.find(l => l.white.handle === p.handle || l.black.handle === p.handle);
  return <div className="page"><div className="head"><div className="row"><Avatar name={p.name} /><div><h1>{p.name}</h1><p>@{p.handle}. {mate && <><span className={mate.online ? 'ok' : ''}>{mate.online ? 'Online' : 'Offline'}</span>. </>}{tally(p.state, p.games)}</p></div></div><div className="row">{self ? <Link className="btn" to="/settings#public">Change what they see</Link> : <>{live && <Link className="btn pri" to={`/watch/${live.code}`}>Watch their game</Link>}{mate ? <Link className={`btn ${live ? '' : 'pri'}`} to={`/friend?to=${p.handle}`}>Challenge</Link> : asked ? <span className="mute">Friend request sent</span> : add}</>}{back}</div></div>
    {self && <section className="keep" aria-label="Your public profile"><p>{p.shared ? 'This page is public. Strangers see the same, except that friends you played are called “A friend”.' : 'Your profile is private, so only you can see this page.'}</p>{p.shared && <ShareProfile handle={p.handle} />}</section>}
    <Ratings key={p.handle} ratings={p.state.ratings} whose={p.name} /><Played p={p} /><div className="hero"><Activity days={p.state.days} /><Ladder bots={p.state.bots} /></div><Milestones s={p.state} g={p.games} /></div>;
}
