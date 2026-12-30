import { words } from '../lib/live';
import type { Camp, Cheer, Fan } from '../lib/live';
/** Who is watching, whose side they are on, and what they are shouting. The same for the players and for the crowd. */
export function Crowd({ fans, cheers, sides, me }: { fans: Fan[]; cheers: Cheer[]; /** What to call each side. */ sides: Record<Exclude<Camp, ''>, string>; me?: string }) {
  if (!fans.length && !cheers.length) return null;
  return <div className="panel stack" style={{ gap: 8 }}><h3>{fans.length} watching</h3><p className="small mute">{fans.slice(0, 12).map((f, i) => <span key={f.handle}>{i > 0 && ', '}<b>{f.handle === me ? 'You' : f.name}</b>{f.side && ` for ${sides[f.side]}`}</span>)}{fans.length > 12 && ` and ${fans.length - 12} more`}</p>
    <div className="cheers" aria-live="polite">{cheers.map(c => <p key={c.id}><b>{c.handle === me ? 'You' : c.name}</b> {words(c.kind)}</p>)}</div></div>;
}
