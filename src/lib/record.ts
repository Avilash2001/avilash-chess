// Every solved or missed puzzle passes through here, wherever it was played.
import { active, rate, update } from './store';
import type { Puzzle } from './data';
export const record = (p: Puzzle, ok: boolean, rated: boolean): number => { const d = rated ? rate('puzzle', p.rating, ok ? 1 : 0) : 0; update(s => { const th = { ...s.themes }; for (const t of p.themes) { const [w, l] = th[t] ?? [0, 0]; th[t] = ok ? [w + 1, l] : [w, l + 1]; } return { themes: th, seen: s.seen.includes(p.id) ? s.seen : [...s.seen, p.id].slice(-12000), solved: s.solved + (ok ? 1 : 0), failed: s.failed + (ok ? 0 : 1) }; }); active(); return d; };
