import { useEffect, useRef, useState } from 'react';
import { untilNext, utcDay } from '../lib/daily';
/** How long until the next climb. It turns at midnight UTC, for everybody at once. */
export function NextClimb({ onNew }: { onNew: () => void }) {
  const [, tick] = useState(0), day = useRef(utcDay()), cb = useRef(onNew); cb.current = onNew; useEffect(() => { const f = () => { if (utcDay() !== day.current) { day.current = utcDay(); cb.current(); } else tick(n => n + 1); }, h = setInterval(f, 1000); document.addEventListener('visibilitychange', f); return () => { clearInterval(h); document.removeEventListener('visibilitychange', f); }; }, []);
  const s = Math.ceil(untilNext() / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return <span className="num">Next one in {h ? `${h} h ${m} min` : `${m}:${String(s % 60).padStart(2, '0')}`}.</span>;
}
