// Takes everything personal out of a count before it could leave the browser. Kept apart from the sending, so it can be checked on its own.
/** An error message without the parts that may quote a person, a game or an address: only what broke, and where in the code. */
export function scrub(message: unknown, file = '', line = 0): string {
  const m = String(message ?? '').split('\n')[0].replace(/["“][^"”]*["”]?/g, '"…"').replace(/\{.*\}?/g, '{…}').replace(/(Invalid [\w ]+:).*/, '$1 …').replace(/'(?![\w$.]{1,40}')[^']*'/g, "'…'").replace(/https?:\/\/[^\s)]+/g, u => /\/(assets\/[\w.-]+|engine\/[\w.-]+|data\/[\w./-]+)/.exec(u)?.[1] ?? 'an address').replace(/\S+@\S+/g, '…').replace(/\/(friend|player|watch|review|puzzles\/battle)\/[^\s/?]+/g, '/$1/…').trim().slice(0, 160);
  const f = /\/(?:assets|engine)\/([\w.-]+)/.exec(file)?.[1]; return `${m || 'No message'}${f ? ` (${f}:${line})` : ''}`;
}
/** How long somebody has been coming here, in steps too wide to tell one player from another. Worked out from the days their own progress already remembers. */
export function acquainted(days: Record<string, number>, today: string): { returning: boolean; since: string } {
  const first = Object.keys(days).sort()[0]; if (!first || first >= today) return { returning: false, since: 'today' };
  const n = Math.round((Date.parse(today) - Date.parse(first)) / 864e5); return { returning: true, since: n < 7 ? 'this week' : n < 30 ? 'this month' : 'longer ago' };
}
/** Only the name of the site somebody came from, never the page. */
export function origin(referrer: string, here: string): string { try { const h = new URL(referrer).hostname; return h && h !== here ? h.slice(0, 80) : ''; } catch { return ''; } }
/** Numbers in steps, for things where the exact figure would say more than is needed. */
export const step = (n: number, size: number) => Math.round(n / size) * size;
