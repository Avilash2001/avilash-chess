import { useState } from 'react';
import { Icon, Modal, toast } from './ui';
import { sass } from '../lib/sass';
import { track } from '../lib/stats';
import { tag } from '../lib/via';
import type { Surface } from '../lib/via';
interface What { surface: Surface; /** Where the link goes. It has to be somewhere the other person can start at once. */ path?: string; text: string }
/** Phones have a share sheet that people know. On a computer the same button opens a system window with nobody in it, so there the words are copied. */
export const sheet = () => 'share' in navigator && matchMedia('(pointer: coarse)').matches;
const COPIED = ['Copied. Now go and bother somebody with it.', 'Copied. Paste it where it will hurt.', 'Copied. The rest is up to you.'];
/** Hands a message and its link to the phone, or to the clipboard. Returns the words when neither would take them. */
export async function share({ surface, path, text }: What): Promise<string | null> {
  const url = path && tag(location.origin + path, surface), all = url ? `${text}\n${url}` : text; track('share_tapped', { surface });
  if (sheet()) try { await navigator.share(url ? { text, url } : { text }); track('share_completed', { surface, how: 'sheet' }); return null; } catch (e) { if ((e as Error).name === 'AbortError') return null; /* closed again: that is an answer */ }
  try { await navigator.clipboard.writeText(all); toast(sass(COPIED, text, path ? 'Copied, with the link' : 'Copied')); track('share_completed', { surface, how: 'copy' }); return null; } catch { return all; }
}
export function ShareButton({ label = 'Share', className = 'btn grow', ...what }: What & { label?: string; className?: string }) {
  const [by, setBy] = useState<string | null>(null);
  return <><button type="button" className={className} onClick={async () => setBy(await share(what))}><Icon n="share" />{label}</button>
    {by && <Modal onClose={() => setBy(null)}><h2>Copy it by hand</h2><p className="mute">This browser would not let me do it for you.</p><textarea readOnly rows={Math.min(8, by.split('\n').length + 1)} aria-label="Message and link" autoFocus value={by} onFocus={e => e.target.select()} /><button className="btn" onClick={() => setBy(null)}>Done</button></Modal>}</>;
}
