import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Status, Trouble } from '../lib/peer';
import { ShareButton } from './Share';
/** Only one tab may sit in a room. Two would answer to the same address and shut each other out. */
export function OneTab({ room, children }: { room: string; children: ReactNode }) {
  const [state, set] = useState<'wait' | 'here' | 'taken'>('wait'), leave = useRef<(() => void) | null>(null), gone = useRef(false);
  const claim = (how: 'ask' | 'again' | 'steal') => {
    if (!navigator.locks) return set('here');
    navigator.locks.request(`kingside-${room}`, how === 'steal' ? { steal: true } : { ifAvailable: true }, lock => {
      if (gone.current) return; if (!lock) { if (how === 'ask') setTimeout(() => !gone.current && claim('again'), 700); else set('taken'); return; } // a page being reloaded lets go a moment late
      set('here'); return new Promise<void>(r => { leave.current = r; });
    }).catch(e => { if (!gone.current) set((e as Error)?.name === 'SecurityError' ? 'here' : 'taken'); }); // with storage blocked there are no locks to ask for, and the game matters more
  };
  useEffect(() => { gone.current = false; claim('ask'); return () => { gone.current = true; leave.current?.(); }; }, []);
  if (state === 'here') return <>{children}</>; if (state === 'wait') return <div className="page solo"><p className="mute" role="status">One moment…</p></div>;
  return <div className="page solo" style={{ maxWidth: 520 }}><h1>This is open in another tab</h1><p className="sub">You can only sit on one chair at a time. Carry on in the other tab, or move the game here.</p><div className="row"><button className="btn pri" onClick={() => { set('wait'); claim('steal'); }}>Play here instead</button></div></div>;
}
export function Ended({ from, again, to }: { from?: string; again: string; to: string }) { const nav = useNavigate(); return <div className="page solo" style={{ maxWidth: 520 }}><h1>This invitation has ended</h1><p className="sub">Links that nobody takes up last for a day. {from ? `Ask ${from} for a new one` : 'Ask for a new one'}, or start your own.</p><div className="row"><button className="btn pri" onClick={() => nav(to)}>{again}</button></div></div>; }
/** What to say to somebody at an empty board. It never gives up, and it says whose fault it is not. */
export function Away({ from, mine, long, why }: { from: string; mine: boolean; long: boolean; why?: Trouble }) {
  const who = from || 'Your friend', [say, more] = why === 'offline' ? ['You are offline.', 'The game starts as soon as you are back.'] : why === 'browser' ? ['This browser cannot make the connection.', 'An up-to-date Chrome, Safari, Firefox or Edge can. Open the same link there.']
    : why === 'blocked' ? [`${who} is there, but your networks will not let the two of you talk.`, 'Some office, school and mobile networks do this. If one of you changes to other Wi-Fi or to mobile data, it will work by itself. I am still trying.']
    : why === 'broker' ? ['The service that introduces the two of you is not answering.', `It is not you, and it is not ${from || 'your friend'}. I try again every few seconds, so leave this open.`]
    : !long ? [`Looking for ${from || 'your friend'}…`, ''] : why === 'asleep' ? [`${who} has stepped away from the board.`, 'Phones put a page to sleep when another app is open, such as the chat where you got this link. I knock every few seconds, and the game starts the moment they look back.'] : [`${who} is not at the board yet.`, 'Keep this page open. I knock every few seconds, and the game starts the moment they are back.'];
  return <><div className="waking" aria-hidden="true"><i /><i /><i /></div><p role="status">{say}</p>{more && <p className="sub">{more}</p>}{long && why !== 'offline' && why !== 'browser' && <div className="row"><ShareButton className="btn pri" surface="nudge" text={why === 'blocked' ? BLOCKED : HERE} label={`Tell ${from || 'them'} you are here`} /></div>}{mine && <p className="mute small">Did you make this link yourself? Then open it in the browser you made it in, and you will be the host again.</p>}</>;
}
const HERE = 'I am at the board. Go back to the page where you made the link and we are playing.', BLOCKED = 'I am at the board, but one of our networks is in the way. Try other Wi-Fi or mobile data, and keep the page open.';
/** What the person who made the link is told while they wait. */
export const hostSays = (s: Status, why?: Trouble) => (s === 'connected' ? 'Somebody is at the door, choosing a name…' : why === 'blocked' ? 'Your friend found the game, but your networks will not let the two of you talk. Other Wi-Fi or mobile data usually helps. Still trying…' : why === 'offline' ? 'You are offline. The link still works once you are back.' : why === 'broker' ? 'The service that introduces the two of you is not answering. The link stays good, and I keep trying…' : why === 'browser' ? 'This browser cannot play friends by link. An up-to-date Chrome, Safari, Firefox or Edge can.' : why === 'reopening' ? 'Reopening your room…' : s === 'waiting' ? 'Waiting for your friend…' : s === 'lost' ? 'They were here a moment ago. Waiting for them to come back…' : 'Setting up…');
/** Keeps the screen lit while somebody waits. A phone that goes dark drops the line. */
export function useAwake(on: boolean) { useEffect(() => { if (!on || !('wakeLock' in navigator)) return; let lock: WakeLockSentinel | null = null, gone = false; const ask = () => { if (!document.hidden) navigator.wakeLock.request('screen').then(l => { if (gone) void l.release(); else lock = l; }).catch(() => {}); }; ask(); document.addEventListener('visibilitychange', ask); return () => { gone = true; document.removeEventListener('visibilitychange', ask); void lock?.release().catch(() => {}); }; }, [on]); }
/** Says so in the tab's name when somebody arrives while the page is out of sight. */
export function useCall(here: boolean, text: string) { useEffect(() => { if (!here || !document.hidden) return; const was = document.title; document.title = `● ${text}`; const back = () => { if (!document.hidden) document.title = was; }; document.addEventListener('visibilitychange', back); return () => { document.removeEventListener('visibilitychange', back); document.title = was; }; }, [here]); }
export function useLong(waiting: boolean, ms: number) { const [long, set] = useState(false); useEffect(() => { set(false); if (!waiting) return; const t = setTimeout(() => set(true), ms); return () => clearTimeout(t); }, [waiting, ms]); return long; }
