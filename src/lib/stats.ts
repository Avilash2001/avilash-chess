// Counts what happens on the site, never who did it: no cookies, nothing stored, no names, codes, moves or anything typed.
// Off unless the build is given VITE_STATS_URL and VITE_STATS_KEY. What it counts is described on /fine-print; keep that page true.
import { SITE } from './links';
import { pack, WHO } from './posthog';
import { acquainted, origin, scrub } from './scrub';
import { get, today } from './store';
import { arrival, untag } from './via';
const URL = import.meta.env.VITE_STATS_URL ?? '', KEY = import.meta.env.VITE_STATS_KEY ?? '';
/** Whether this copy of the site counts anything at all, and for whom. */
export const COUNTING = !!(URL && KEY), COUNTER = WHO;
/** Browsers can ask not to be tracked. This is not tracking, and it is still a no. */
export const asked = () => { const n = navigator as Navigator & { globalPrivacyControl?: boolean }; return n.globalPrivacyControl === true || n.doNotTrack === '1' || (window as { doNotTrack?: string }).doNotTrack === '1'; };
const on = COUNTING && !asked() && !navigator.webdriver;
export const via = arrival(location.search); if (via) try { history.replaceState(history.state, '', location.pathname + untag(location.search) + location.hash); } catch { /* the tag stays in the address bar */ }
/** A number for this one page load, so that "opened a link" and "made a move" can be put in order. It opens with the time, as the service asks. */
const visit = on ? (() => { const b = crypto.getRandomValues(new Uint8Array(16)), t = Date.now(); for (let i = 0; i < 6; i++) b[i] = Math.floor(t / 2 ** (40 - 8 * i)) & 255; b[6] = (b[6] & 15) | 112; b[8] = (b[8] & 63) | 128; return Array.from(b, x => x.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-'); })() : '';
const known = on ? acquainted(get().days, today()) : { returning: false, since: '' }, from = on ? origin(document.referrer, location.hostname) : '';
let page = '', left = 400;
export function track(name: string, props: Record<string, string | number | boolean | undefined> = {}) {
  if (!on || left-- <= 0) return;
  const p = Object.fromEntries(Object.entries({ ...known, screen: innerWidth < 760 ? 'phone' : innerWidth < 1180 ? 'tablet' : 'desktop', via: via || undefined, ...props }).filter(([, v]) => v !== undefined)) as Record<string, string | number | boolean>;
  const [url, body] = pack(URL, KEY, { name, props: p, visit, at: new Date(), site: SITE, page, from });
  try { void fetch(url, { method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => {}); } catch { /* a count is never worth an error */ }
}
/** `path` comes from the site's own list of pages, so a room code or a made-up address is never in it. */
export function viewed(path: string) { const first = !page; page = path; track('page'); if (first && via) track('arrived'); }
let moved = false;
/** The first move somebody makes on any board. Everything before it is just looking. */
export const began = () => { if (!moved) { moved = true; track('first_move'); } };
let faults = 0; const told = new Set<string>();
export function fault(message: unknown, file = '', line = 0, kind = 'error') { if (!on) return; const m = scrub(message, file, line); if (told.has(m) || faults >= 5) return; told.add(m); faults++; track('error', { message: m, kind }); }
if (on) {
  window.addEventListener('error', e => { if (e.message) fault(e.message, e.filename, e.lineno); });
  window.addEventListener('unhandledrejection', e => { const r = e.reason as { message?: unknown; name?: unknown } | null; fault(r?.message ?? r?.name ?? r, '', 0, 'promise'); });
}
