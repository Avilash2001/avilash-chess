import { useState } from 'react';
import { Modal } from './ui';
import { play } from '../lib/sound';
import { PREMIUM } from '../lib/sass';
import { track } from '../lib/stats';
/** The only paywall on the site. It does not lead anywhere. */
export default function Premium({ className = 'btn sm' }: { className?: string }) {
  const [open, setOpen] = useState(false), [n, setN] = useState(-1), t = PREMIUM[Math.max(0, n) % PREMIUM.length];
  return <><button className={className} onClick={() => { setN(n + 1); setOpen(true); track('premium_pressed', { times: n + 2 }); play((n + 1) % PREMIUM.length === 2 ? 'badge' : 'illegal'); }}>Upgrade to Premium</button>{open && <Modal onClose={() => setOpen(false)}><h2>{t[0]}</h2><p>{t[1]}</p><button className="btn pri" autoFocus onClick={() => setOpen(false)}>Take me back</button></Modal>}</>;
}
