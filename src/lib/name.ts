// What other people see a player called.
export const NAME_MAX = 24;
export const tidy = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();
/** A friendly first name for a new account: "ada.lovelace99@example.com" becomes "Ada Lovelace". The address itself is never shown to anyone. */
export function nameFromEmail(email: string): string {
  const local = email.split('@')[0].split('+')[0], words = local.split(/[._-]+/).map(w => w.replace(/\d+$/, '')).filter(w => /\p{L}/u.test(w)).map(w => w[0].toUpperCase() + w.slice(1).toLowerCase()), name = tidy(words.join(' '));
  if (name.length > 1) return name; let h = 7; for (const c of email.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0; return `Player ${1000 + (h % 9000)}`;
}
/** Keeps only what belongs in a name. A link can be written by anybody, so its words are not taken on trust. */
export const plain = (s: string) => tidy(s.replace(/[^\p{L}\p{M}\p{N} .'’-]/gu, ''));
/** An invitation says who it is from: /friend/abc?from=Ada. Without a name it is simply left out. */
export const invite = (path: string, from: string) => { const n = plain(from); return n ? `${path}?from=${encodeURIComponent(n)}` : path; };
export const inviter = (search: string) => plain(new URLSearchParams(search).get('from') ?? '');
