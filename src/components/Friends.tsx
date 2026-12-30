import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { answerCall, answerFriend, challenge, first, noted, playerPath, setShared, useCircle, waiting } from '../lib/friends';
import type { Asked, Call, Circle, Mate } from '../lib/friends';
import { invite } from '../lib/name';
import { shelf } from '../lib/rooms';
import type { Kept } from '../lib/rooms';
import { sass } from '../lib/sass';
import { play } from '../lib/sound';
import { track } from '../lib/stats';
import { get } from '../lib/store';
import { variantName } from '../lib/variant';
import { Avatar, Check, copy, Icon, Modal, toast } from './ui';
import { ShareButton } from './Share';
import { profile as boastful } from '../lib/boast';
import { tag } from '../lib/via';
import { useAccount } from '../lib/account';
import { useCall } from './Room';
export const game = (c: { variant: string; tc: string }) => `${variantName(c.variant)}, ${c.tc === '0+0' ? 'no clock' : c.tc}`;
/** Runs something that needs the server, once at a time, and says so when it did not work. */
export function useTry() { const [busy, set] = useState(false), live = useRef(true); useEffect(() => { live.current = true; return () => { live.current = false; }; }, []); return { busy, go: async (f: () => Promise<unknown>) => { set(true); try { await f(); return true; } catch (e) { toast((e as Error).message); return false; } finally { if (live.current) set(false); } } }; }
/** One person. Whether they are here is said in words as well, never by colour alone. */
export const MateRow = ({ m, note, children }: { m: Mate; note?: ReactNode; children?: ReactNode }) => <div className="mate"><span className="face"><Avatar name={m.name} />{m.online !== undefined && <i className={m.online ? 'on' : ''} />}</span><span className="grow">{m.shared ? <Link to={playerPath(m.handle)}><b>{m.name}</b></Link> : <b>{m.name}</b>} <span className="mute small">@{m.handle}</span><br /><span className={`small ${m.online ? 'ok' : 'mute'}`}>{note ?? (m.online ? 'Online' : 'Offline')}</span></span>{children && <span className="row">{children}</span>}</div>;
/** Only the browser that made a game can host it. */
const mine = (code: string) => !!shelf<Kept>('of-room-').load(code)?.host;
function useAnswers() {
  const nav = useNavigate(), t = useTry();
  return { ...t, take: (c: Call) => { track('challenge_answered', { yes: true }); nav(invite(`/friend/${c.code}`, c.name)); }, // the page it opens tells the server
    refuse: (c: Call) => t.go(async () => { await answerCall(c.code, false); track('challenge_answered', { yes: false }); }), sit: (o: Asked) => { void noted({ code: o.code }); nav(invite(`/friend/${o.code}`, get().settings.name)); }, friend: (m: Mate, yes: boolean) => t.go(async () => { await answerFriend(m.handle, yes); track('friend_answered', { yes }); if (yes) toast(`You and ${m.name} are friends now`); }) };
}
let open: () => void = () => {}; const openNews = () => open();
/** `kind` is where it stands: the side of the page, the top of a phone, or the phone's menu. */
export function Bell({ className = 'nav', onOpen }: { className?: string; onOpen?: () => void }) { const n = waiting(useCircle()); return <button type="button" className={className} title="Notifications" aria-label={n ? `Notifications, ${n} new` : 'Notifications'} aria-haspopup="dialog" onClick={() => { onOpen?.(); openNews(); }}><Icon n="bell" /><span>Notifications</span>{n > 0 && <em className="count">{n > 9 ? '9+' : n}</em>}</button>; }
/** The dot on the phone's menu button, for pages where the board has pushed the bell away. */
export const Pip = () => (waiting(useCircle()) ? <em className="count pip"><span className="unseen">New notifications</span></em> : null);
function News({ c, close }: { c: Circle; close: () => void }) {
  const a = useAnswers(), told = c.out.filter(o => o.status !== 'sent' && !o.told), seen = useRef<{ handle?: string; code?: string }[]>([]); seen.current = [...c.news.map(m => ({ handle: m.handle })), ...told.filter(o => o.status === 'declined').map(o => ({ code: o.code }))];
  const done = () => { seen.current.forEach(x => void noted(x)); close(); }; // things that only need reading are read once this closes
  return <Modal sheet onClose={done}><h2>Notifications</h2>{!waiting(c) && !c.live.length && <p className="mute">{sass(['Nothing new. Nobody wants anything from you. Enjoy it.'], 0, 'Nothing new.')}</p>}<div>
    {c.calls.map(x => <MateRow key={x.code} m={x} note={`Challenges you: ${game(x)}`}><button className="btn sm pri" onClick={() => { done(); a.take(x); }}>Play</button><button className="btn sm" disabled={a.busy} onClick={() => a.refuse(x)}>Not now</button></MateRow>)}
    {told.map(o => <MateRow key={o.code} m={o} note={o.status === 'declined' ? 'Cannot play right now' : mine(o.code) ? `Is at the board: ${game(o)}` : 'Is at the board, in the browser you made the game in'}>{o.status === 'accepted' && mine(o.code) && <button className="btn sm pri" onClick={() => { done(); a.sit(o); }}>Go to the game</button>}{o.status === 'accepted' && !mine(o.code) && <button className="btn sm" onClick={() => void noted({ code: o.code })}>Dismiss</button>}</MateRow>)}
    {c.asks.map(m => <MateRow key={m.handle} m={m} note="Wants to be friends"><button className="btn sm pri" disabled={a.busy} onClick={() => a.friend(m, true)}>Accept</button><button className="btn sm" disabled={a.busy} onClick={() => a.friend(m, false)}>Decline</button></MateRow>)}
    {c.live.map(l => <div key={l.code} className="mate"><span className="grow"><b>{l.white.name}</b> is playing <b>{l.black.name}</b><br /><span className="small mute">{game(l)}</span></span><Link className="btn sm" to={`/watch/${l.code}`} onClick={done}>Watch</Link></div>)}
    {c.news.map(m => <MateRow key={m.handle} m={m} note="Accepted your friend request"><Link className="btn sm" to={`/friend?to=${m.handle}`} onClick={done}>Challenge</Link></MateRow>)}
  </div><div className="row"><button className="btn grow" onClick={done}>Close</button><Link className="btn grow" to="/friends" onClick={done}>Friends</Link></div></Modal>;
}
/** Lives once at the top of the app, for people with an account: calls out what cannot wait, and holds the list of what can. */
export function Herald() {
  const c = useCircle(), { pathname } = useLocation(), [list, setList] = useState(false), [later, setLater] = useState<string[]>([]), a = useAnswers(), began = useRef(false), said = useRef(new Set<string>()), here = /^\/friend\/([^/]+)/.exec(pathname)?.[1];
  useEffect(() => { open = () => setList(true); return () => { open = () => {}; }; }, []);
  // Sitting down at a board answers the challenge, whether the way there was a notification or the link itself.
  useEffect(() => { if (!here) return; const once = (k: string, f: () => Promise<unknown>) => { if (said.current.has(k)) return; said.current.add(k); void f().catch(() => said.current.delete(k)); }; if (c.calls.some(x => x.code === here)) once('in' + here, () => answerCall(here, true)); const o = c.out.find(x => x.code === here); if (o && o.status !== 'sent' && !o.told) once(o.status + here, () => noted({ code: here })); }, [c, here]);
  const calls = c.calls.filter(x => x.code !== here && !later.includes(x.code)), ready = c.out.filter(o => o.status === 'accepted' && !o.told && o.code !== here && mine(o.code) && !later.includes(o.code));
  useEffect(() => {
    if (c.state !== 'ready') return; const quiet = !began.current || /^\/(friend|watch|puzzles\/(battle|rush))\/./.test(pathname); began.current = true; // nobody wants a doorbell in the middle of a game
    const fresh = <T,>(l: T[], id: (x: T) => string) => l.filter(x => first(id(x))), loud = fresh(calls, x => 'c' + x.code).length + fresh(ready, x => 'a' + x.code).length, ask = fresh(c.asks, m => 'f' + m.handle), yes = fresh(c.news, m => 'y' + m.handle), show = fresh(c.live, l => 'l' + l.code);
    if (ask.length) toast(ask.length > 1 ? `${ask.length} people want to be friends` : `${ask[0].name} wants to be friends`); else if (yes.length) toast(`${yes[0].name} accepted your friend request`); else if (show.length && !quiet) toast(`${show[0].white.name} is playing ${show[0].black.name}. You can watch.`); if (!quiet && (loud || ask.length || yes.length)) play(loud ? 'join' : 'notify');
  }, [c]);
  useCall(calls.length + ready.length > 0, calls.length ? `${calls[0].name} challenges you` : `${ready[0]?.name} is at the board`);
  return <>{calls.length + ready.length > 0 && <div className="callers" role="region" aria-label="Challenges">
    {ready.slice(0, 1).map(o => <div key={o.code} role="alert"><p><b>{o.name}</b> is at the board.<br /><span className="mute small">{game(o)}</span></p><span className="row"><button className="btn sm pri grow" onClick={() => a.sit(o)}>Go to the game</button><button className="btn sm" onClick={() => setLater([...later, o.code])}>Later</button></span></div>)}
    {calls.slice(0, 2).map(x => <div key={x.code} role="alert"><p><b>{x.name}</b> challenges you.<br /><span className="mute small">{game(x)}</span></p><span className="row"><button className="btn sm pri grow" onClick={() => a.take(x)}>Play</button><button className="btn sm" disabled={a.busy} onClick={() => a.refuse(x)}>Not now</button><button className="btn sm icon" aria-label="Decide later" title="Decide later" onClick={() => setLater([...later, x.code])}><Icon n="close" /></button></span></div>)}
  </div>}{list && <News c={c} close={() => setList(false)} />}</>;
}
/** The link to a public profile, for anybody at all. */
export function ShareProfile({ handle, look }: { handle: string; look?: boolean }) { const url = location.origin + tag(playerPath(handle), 'profile'); return <div className="row">{look && <Link className="btn" to={playerPath(handle)}>See it</Link>}<button className="btn grow" onClick={() => { track('share_tapped', { surface: 'profile' }); void copy(url, 'Link copied').then(ok => ok && track('share_completed', { surface: 'profile', how: 'copy' })); }}>Copy profile link</button><ShareButton surface="profile" path={playerPath(handle)} text={boastful()} /></div>; }
/** The one switch for being seen. It lives with the account, not on the device, and starts off. */
export function Public() {
  const c = useCircle(), t = useTry(), inn = !!useAccount().email, on = !!c.me?.shared; useEffect(() => { if (location.hash === '#public') document.getElementById('public')?.scrollIntoView(); }, [!!c.me]);
  return <section className="panel stack" id="public"><h2>Public profile</h2>{!inn ? <p className="mute">With an account, you can have a page with your ratings and games to show anybody. Without one there is nothing for anybody to see.</p> : !c.me ? <p className="mute" role="status">{c.state === 'away' ? 'This cannot be changed just now. Try again in a moment.' : 'One moment…'}</p> : <>
    <Check on={on} set={v => { if (!t.busy) void t.go(async () => { await setShared(v); track('profile_shared', { on: v }); toast(v ? 'Your profile is public now' : 'Your profile is private again'); }); }}>Let anybody see my profile and games</Check>
    <p className="mute small">{on ? 'Anybody with your link sees' : 'Anybody with your link would see'} your ratings, record, milestones and every game in your history, including imported ones, with an account or without. Strangers do not see who your friends are or whether you are online. When you play somebody who has this on as well, friends of you both can watch it live. Your email, goals and mistakes are never shown.</p>
    {on && <ShareProfile handle={c.me.handle} look />}</>}</section>;
}
/** Under the link to a new game: the friends it could go to without one. */
export function Invitees({ code, variant, tc }: { code: string; variant: string; tc: string }) {
  const c = useCircle(), t = useTry(), out = c.out.find(o => o.code === code), rest = c.friends.filter(f => f.handle !== out?.handle).slice(0, 5); if (c.state !== 'ready' || !rest.length) return null;
  const send = (m: Mate) => t.go(async () => { await challenge(code, m.handle, variant, tc); track('challenge_sent', { variant, online: !!m.online }); });
  return <section className="stack left"><h3>{out ? 'Or ask somebody else' : 'Or ask a friend here'}</h3><div>{rest.map(m => <MateRow key={m.handle} m={m}><button className="btn sm" disabled={t.busy} onClick={() => send(m)}>Challenge</button></MateRow>)}</div></section>;
}
