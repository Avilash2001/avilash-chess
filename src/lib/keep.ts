// Browser storage that never throws. Some browsers and in-app viewers block it, and a full disk refuses new entries: the site then remembers things until the page is closed.
type Kind = 'localStorage' | 'sessionStorage';
const box = (kind: Kind) => {
  const mem = new Map<string, string>(), real = (): Storage | null => { try { return globalThis[kind] ?? null; } catch { return null; } };
  return {
    getItem(k: string): string | null { if (mem.has(k)) return mem.get(k)!; try { return real()?.getItem(k) ?? null; } catch { return null; } },
    /** False when it is only kept until the page closes. */
    setItem(k: string, v: string): boolean { try { const s = real(); if (s) { s.setItem(k, v); mem.delete(k); return true; } } catch { /* blocked or full */ } mem.set(k, v); return false; },
    removeItem(k: string) { mem.delete(k); try { real()?.removeItem(k); } catch { /* it was never there */ } },
    keys(): string[] { let on: string[] = []; try { const s = real(); if (s) on = Object.keys(s); } catch { /* none */ } return [...new Set([...on, ...mem.keys()])]; },
  };
};
export const local = box('localStorage'), session = box('sessionStorage');
