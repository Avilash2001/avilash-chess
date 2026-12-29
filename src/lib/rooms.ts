// What this browser remembers about games and battles shared by link, so that closing a tab never turns a host into a visitor.
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789', N = LETTERS.length, EPOCH = Date.UTC(2026, 0, 1), HOUR = 36e5;
/** An invitation nobody has taken up lasts a day. A game that has begun waits a week for its players. */
export const INVITE_LIFE = 24 * HOUR, GAME_LIFE = 7 * 24 * HOUR;
/** Eight random letters, then four that say when it was made, so any browser can tell that an old link has run out. */
export function newCode(now = Date.now()): string { let h = Math.max(0, Math.floor((now - EPOCH) / HOUR)), t = ''; for (let i = 0; i < 4; i++) { t = LETTERS[h % N] + t; h = Math.floor(h / N); } return Array.from(crypto.getRandomValues(new Uint8Array(8)), b => LETTERS[b % N]).join('') + t; }
export const cleanCode = (c: string) => c.toLowerCase().replace(/[^a-z0-9]/g, '');
/** When a link was made, or null for the shorter codes used before links carried a date. */
export function madeAt(code: string): number | null { if (code.length !== 12) return null; let h = 0; for (const c of code.slice(8)) { const i = LETTERS.indexOf(c); if (i < 0) return null; h = h * N + i; } return EPOCH + h * HOUR; }
export const ranOut = (code: string, now = Date.now()) => { const t = madeAt(code); return t !== null && now - t > INVITE_LIFE + HOUR; };
export interface Kept { host: boolean; /** Last touched. */ at?: number; /** Both players have been in the room. */ met?: boolean; foe?: string }
const alive = (k: Kept, now: number) => now - (k.at ?? now) < (k.met ? GAME_LIFE : INVITE_LIFE + HOUR);
export function shelf<T extends Kept>(prefix: string) {
  const read = (code: string): T | null => { try { const v = JSON.parse(localStorage.getItem(prefix + code) ?? sessionStorage.getItem(prefix + code) ?? 'null'); return v === 1 ? ({ host: true, at: Date.now() } as T) : v; } catch { return null; } };
  const drop = (code: string) => { try { localStorage.removeItem(prefix + code); sessionStorage.removeItem(prefix + code); } catch { /* storage blocked: nothing was kept */ } };
  return {
    load(code: string): T | null { const v = read(code); if (v && !alive(v, Date.now())) { drop(code); return null; } return v; },
    save(code: string, v: T) { const s = JSON.stringify({ ...v, at: Date.now() }); try { localStorage.setItem(prefix + code, s); } catch { try { sessionStorage.setItem(prefix + code, s); } catch { /* the room still works until the page closes */ } } },
    drop,
    /** Everything still open, most recent first. Old ones are cleared away in passing. */
    list(): [string, T][] { const out: [string, T][] = []; try { for (const k of Object.keys(localStorage)) if (k.startsWith(prefix)) { const c = k.slice(prefix.length), v = this.load(c); if (v) out.push([c, v]); } } catch { /* none */ } return out.sort((a, b) => (b[1].at ?? 0) - (a[1].at ?? 0)); },
  };
}
export const forgetRooms = () => { try { for (const k of Object.keys(localStorage)) if (/^of-(room|battle)-/.test(k)) localStorage.removeItem(k); } catch { /* none */ } };
/** Tells a returning player from a third one. Random, and only ever sent to the person being played. */
export const seat = () => { const K = 'kingside-seat'; try { let s = localStorage.getItem(K); if (!s) localStorage.setItem(K, (s = newCode())); return s; } catch { return newCode(); } };
