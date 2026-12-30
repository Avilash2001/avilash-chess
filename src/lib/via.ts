// Every link the site hands out says which button it came from: ?via=daily. Chat apps never say where a visitor came from, so this is the only way to see whether sharing works.
/** The parts of the site that make links. api/share.js and scripts/check-share.mjs know this list too. */
export const SURFACES = ['friend', 'nudge', 'battle', 'puzzle', 'position', 'bot', 'review', 'rush', 'daily', 'battle-result', 'friend-result', 'add-friend', 'profile'] as const;
export type Surface = (typeof SURFACES)[number];
/** Places where links are posted by hand, for whoever runs the site. */
const PLACES = ['reddit', 'hn', 'lichess', 'youtube', 'shorts', 'tiktok', 'instagram', 'x', 'bluesky', 'mastodon', 'threads', 'facebook', 'whatsapp', 'telegram', 'discord', 'producthunt', 'github', 'devto', 'newsletter', 'press', 'qr'];
const KNOWN = new Set<string>([...SURFACES, ...PLACES]);
/** Adds the tag to a path or a full address, in front of any #part. */
export const tag = (url: string, via: Surface) => { const [a, ...h] = url.split('#'); return `${a}${a.includes('?') ? '&' : '?'}via=${via}${h.length ? '#' + h.join('#') : ''}`; };
/** Where this visit came from. Words that are not on the list become "other", so nothing typed into an address is ever passed on. */
export function arrival(search: string): string { const v = new URLSearchParams(search).get('via'); return v === null ? '' : KNOWN.has(v) ? v : 'other'; }
/** The same address without its tag, so that copying it from the address bar does not claim to be a share. */
export const untag = (search: string) => { const rest = search.replace(/^\?/, '').split('&').filter(p => p && !/^via(=|$)/.test(p)).join('&'); return rest ? `?${rest}` : ''; };
