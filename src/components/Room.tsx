import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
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
/** What to say to somebody waiting for a host who is not there. */
export function Away({ from, mine, long }: { from: string; mine: boolean; long: boolean }) { const who = from || 'Your friend'; return <><p role="status">{long ? `${who} is not here right now.` : `Looking for ${from || 'your friend'}…`}</p>{long && <p className="sub">Keep this page open and it starts the moment they come back. If you are in a hurry, ask them to open the link again.</p>}{mine && <p className="mute small">Did you make this link yourself? Then open it in the browser you made it in, and you will be the host again.</p>}</>; }
export function useLong(waiting: boolean, ms: number) { const [long, set] = useState(false); useEffect(() => { set(false); if (!waiting) return; const t = setTimeout(() => set(true), ms); return () => clearTimeout(t); }, [waiting, ms]); return long; }
