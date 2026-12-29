// Original sound effects, modelled rather than recorded: struck wood or stone is a handful of quickly dying
// resonances plus a contact click, and a piece sliding on felt is a short band of filtered noise.
export type Pack = 'wood' | 'marble' | 'arcade';
export const RATE = 44100;
type Partial_ = [ratio: number, amp: number, decay: number];
interface Mat { body: number; parts: Partial_[]; click: number; clickHz: number; slideHz: number; slide: number }
const MAT: Record<Pack, Mat> = {
  wood: { body: 196, parts: [[1, 1, 0.05], [2.14, 0.72, 0.034], [3.92, 0.5, 0.022], [6.7, 0.3, 0.013], [11.3, 0.14, 0.007]], click: 0.5, clickHz: 3400, slideHz: 2300, slide: 0.16 },
  marble: { body: 330, parts: [[1, 0.75, 0.042], [2.76, 0.8, 0.05], [5.4, 0.55, 0.036], [8.93, 0.32, 0.022], [13.3, 0.16, 0.012]], click: 0.75, clickHz: 5600, slideHz: 4200, slide: 0.13 },
  arcade: { body: 262, parts: [[1, 1, 0.05], [2, 0.35, 0.04], [3, 0.3, 0.03]], click: 0.12, clickHz: 5000, slideHz: 3000, slide: 0.07 },
};
class Tape {
  data: Float32Array; private seed = 7;
  constructor(seconds: number) { this.data = new Float32Array(Math.ceil(seconds * RATE)); }
  private rnd() { this.seed = (this.seed * 16807) % 2147483647; return (this.seed / 2147483647) * 2 - 1; }
  tone(at: number, hz: number, amp: number, decay: number, o: { to?: number; attack?: number; square?: boolean; hold?: number } = {}) {
    const s = Math.floor(at * RATE), n = Math.min(this.data.length - s, Math.ceil(((o.hold ?? 0) + decay * 7) * RATE)), att = o.attack ?? 0.0012, span = (o.hold ?? 0) + decay * 3; let ph = 0;
    for (let i = 0; i < n; i++) { const t = i / RATE, f = o.to ? hz * Math.pow(o.to / hz, Math.min(1, t / span)) : hz; ph += f / RATE; let v = Math.sin(ph * 2 * Math.PI); if (o.square) v = Math.tanh(v * 4) * 0.6; const env = Math.min(1, t / att) * Math.exp(-Math.max(0, t - (o.hold ?? 0)) / decay); this.data[s + i] += v * env * amp; }
  }
  /** Band-passed noise with a rounded envelope, optionally sweeping in pitch. */
  hiss(at: number, len: number, hz: number, amp: number, o: { to?: number; q?: number; peak?: number } = {}) {
    const s = Math.floor(at * RATE), n = Math.min(this.data.length - s, Math.ceil(len * RATE)), q = 1 / (o.q ?? 0.9), pk = o.peak ?? 0.55; let lo = 0, bp = 0;
    for (let i = 0; i < n; i++) { const x = i / n, f = 2 * Math.sin((Math.PI * Math.min(9000, hz + ((o.to ?? hz) - hz) * x)) / (RATE * 2)); for (let k = 0; k < 2; k++) { const hi = this.rnd() - lo - q * bp; bp += f * hi; lo += f * bp; } const env = x < pk ? Math.sin((x / pk) * Math.PI / 2) ** 2 : Math.cos(((x - pk) / (1 - pk)) * Math.PI / 2) ** 2; this.data[s + i] += bp * env * amp; }
  }
  strike(at: number, m: Mat, amp: number, pitch = 1, damp = 1) { for (const [r, a, d] of m.parts) this.tone(at, m.body * pitch * r, a * amp * 0.5, d * damp, m === MAT.arcade ? { square: true, to: m.body * pitch * r * 0.7 } : {}); this.hiss(at, 0.006, m.clickHz, m.click * amp, { q: 0.7, peak: 0.1 }); }
  slide(at: number, len: number, m: Mat, amp = 1) { this.hiss(at, len, m.slideHz * 0.75, m.slide * amp, { to: m.slideHz * 1.15, q: 0.8, peak: 0.6 }); this.hiss(at, len, m.slideHz * 0.22, m.slide * amp * 0.55, { q: 0.8, peak: 0.5 }); }
  /** Marimba-like bar, used for the musical cues so they belong with the wooden moves. */
  bar(at: number, hz: number, amp: number, m: Mat, ring = 1) { if (m === MAT.arcade) { this.tone(at, hz, amp * 0.5, 0.09 * ring, { square: true }); return; } this.tone(at, hz, amp * 0.75, 0.16 * ring); this.tone(at, hz * 3.93, amp * 0.2, 0.045 * ring); this.tone(at, hz * 9.2, amp * 0.07, 0.014); this.hiss(at, 0.004, m.clickHz, amp * 0.12, { peak: 0.1 }); }
  /** Soft limit, short fade at the end, and level to a chosen peak. */
  done(peak: number) { let mx = 1e-6; for (const v of this.data) mx = Math.max(mx, Math.abs(v)); const g = 1.15 / mx, f = Math.min(this.data.length, Math.floor(0.008 * RATE)); let m2 = 1e-6; for (let i = 0; i < this.data.length; i++) { this.data[i] = Math.tanh(this.data[i] * g); m2 = Math.max(m2, Math.abs(this.data[i])); } for (let i = 0; i < this.data.length; i++) this.data[i] *= (peak / m2) * Math.min(1, (this.data.length - 1 - i) / f); return this.data; }
}
const C4 = 261.63, st = (n: number) => C4 * 2 ** (n / 12);
/** name -> [what it is for, renderer]. `x` is 0 to 1: slide distance for moves, streak length for streaks. */
export const KIT: Record<string, [string, (m: Mat, x: number) => Float32Array]> = {
  move: ['Your move', (m, x) => { const s = 0.035 + 0.1 * x, t = new Tape(s + 0.32); t.slide(0, s + 0.012, m, 0.7 + x * 0.6); t.strike(s, m, 1); return t.done(0.62); }],
  drop: ['Piece dropped in place', m => { const t = new Tape(0.3); t.strike(0.002, m, 1, 0.96); t.strike(0.034, m, 0.16, 1.2, 0.6); return t.done(0.62); }],
  reply: ["Opponent's move", (m, x) => { const s = 0.04 + 0.1 * x, t = new Tape(s + 0.32); t.slide(0, s + 0.012, m, 0.7 + x * 0.6); t.strike(s, m, 1, 0.84, 1.1); return t.done(0.6); }],
  capture: ['Capture', (m, x) => { const s = 0.02 + 0.06 * x, t = new Tape(s + 0.4); t.slide(0, s + 0.01, m, 0.7); t.strike(s, m, 0.75, 1.75, 0.8); t.strike(s + 0.036, m, 1.1, 0.8, 1.15); t.slide(s + 0.05, 0.075, m, 0.55); return t.done(0.74); }],
  castle: ['Castling', m => { const t = new Tape(0.55); t.slide(0, 0.075, m); t.strike(0.065, m, 1); t.slide(0.13, 0.085, m); t.strike(0.2, m, 0.95, 0.86); return t.done(0.62); }],
  check: ['Check', m => { const t = new Tape(0.6); t.slide(0, 0.045, m); t.strike(0.035, m, 1.1, 1.1); t.bar(0.045, st(19), 0.42, m, 0.8); t.bar(0.115, st(24), 0.4, m, 0.9); return t.done(0.68); }],
  promote: ['Promotion', m => { const t = new Tape(1); t.strike(0.01, m, 0.9); [12, 16, 19, 24].forEach((n, i) => t.bar(0.05 + i * 0.062, st(n), 0.5, m, 1.1)); return t.done(0.62); }],
  mate: ['Checkmate', m => { const t = new Tape(1.5); t.slide(0, 0.05, m); t.strike(0.04, m, 1.4, 0.7, 1.4); t.tone(0.04, 65, 0.7, 0.28); [0, 7, 12, 16].forEach((n, i) => t.bar(0.14 + i * 0.012, st(n), 0.42, m, 2.4)); return t.done(0.78); }],
  premove: ['Premove set', m => { const t = new Tape(0.12); t.strike(0.001, m, 0.6, 1.9, 0.45); return t.done(0.3); }],
  illegal: ['Illegal move', m => { const t = new Tape(0.32); t.strike(0.001, m, 0.9, 0.52, 0.7); t.strike(0.085, m, 0.8, 0.47, 0.7); return t.done(0.5); }],
  start: ['Game start', m => { const t = new Tape(1); t.strike(0.005, m, 0.7, 0.9); t.strike(0.12, m, 0.8, 1.15); [7, 12].forEach((n, i) => t.bar(0.24 + i * 0.09, st(n), 0.5, m, 1.6)); return t.done(0.6); }],
  win: ['You won', m => { const t = new Tape(1.7); [0, 4, 7, 12].forEach((n, i) => t.bar(i * 0.095, st(n), 0.5, m, 1.3)); [4, 7, 12, 16].forEach(n => t.bar(0.42, st(n), 0.36, m, 2.6)); return t.done(0.72); }],
  lose: ['You lost', m => { const t = new Tape(1.6); [7, 3, 0].forEach((n, i) => t.bar(i * 0.17, st(n - 12), 0.6, m, 1.8)); t.strike(0.56, m, 0.8, 0.5, 1.5); return t.done(0.62); }],
  draw: ['Draw', m => { const t = new Tape(1.2); t.bar(0, st(0), 0.5, m, 1.5); t.bar(0, st(7), 0.4, m, 1.5); t.bar(0.22, st(0), 0.5, m, 2); t.bar(0.22, st(7), 0.4, m, 2); return t.done(0.58); }],
  low: ['Ten seconds left', m => { const t = new Tape(0.62); for (let i = 0; i < 4; i++) t.strike(i * 0.125, m, i % 2 ? 0.75 : 1, i % 2 ? 2.2 : 2.7, 0.75); return t.done(0.62); }],
  tick: ['Final seconds', m => { const t = new Tape(0.12); t.strike(0.001, m, 0.7, 2.5, 0.5); return t.done(0.34); }],
  notify: ['Draw offer or takeback', m => { const t = new Tape(1); t.bar(0, st(12), 0.5, m, 1.3); t.bar(0.13, st(17), 0.5, m, 1.7); return t.done(0.56); }],
  join: ['Friend connected', m => { const t = new Tape(1); [0, 7, 12].forEach((n, i) => t.bar(i * 0.08, st(n), 0.5, m, 1.4)); t.strike(0.24, m, 0.5, 1.2); return t.done(0.58); }],
  gone: ['Friend disconnected', m => { const t = new Tape(0.9); [12, 5].forEach((n, i) => t.bar(i * 0.13, st(n), 0.5, m, 1.2)); return t.done(0.46); }],
  chat: ['Chat message', () => { const t = new Tape(0.2); t.tone(0, 420, 0.8, 0.028, { to: 980, attack: 0.004 }); t.tone(0.055, 620, 0.5, 0.022, { to: 1300, attack: 0.004 }); return t.done(0.42); }],
  right: ['Good move in a puzzle', m => { const t = new Tape(0.7); t.bar(0, st(12), 0.5, m); t.bar(0.075, st(16), 0.5, m, 1.2); return t.done(0.54); }],
  solved: ['Puzzle solved', m => { const t = new Tape(1.1); [12, 16, 19].forEach((n, i) => t.bar(i * 0.075, st(n), 0.5, m, 1.3)); t.bar(0.235, st(24), 0.55, m, 1.8); return t.done(0.62); }],
  streak: ['Streak, rising each time', (m, x) => { const t = new Tape(1.1), k = Math.round(x * 9); [12, 16, 19, 24].forEach((n, i) => t.bar(i * 0.06, st(n + k), 0.5, m, 1.3)); return t.done(0.62); }],
  wrong: ['Wrong move', m => { const t = new Tape(0.5); t.strike(0, m, 0.6, 0.6); t.bar(0.01, st(-5), 0.6, m, 0.7); t.bar(0.11, st(-6), 0.6, m, 0.9); return t.done(0.56); }],
  hint: ['Hint', m => { const t = new Tape(0.8); t.bar(0, st(19), 0.4, m, 1.4); t.bar(0.05, st(26), 0.3, m, 1.6); return t.done(0.42); }],
  brilliant: ['Brilliant move', m => { const t = new Tape(1.6); [12, 16, 19, 23, 26, 31].forEach((n, i) => t.bar(i * 0.048, st(n), 0.42, m, 1.6)); t.hiss(0.1, 0.7, 7600, 0.035, { q: 2, peak: 0.25 }); return t.done(0.6); }],
  blunder: ['Blunder', m => { const t = new Tape(0.95); [[0, 311], [0.17, 294], [0.34, 277]].forEach(([a, f], i) => t.tone(a, f, 0.5, i === 2 ? 0.16 : 0.04, { square: true, to: i === 2 ? f * 0.72 : f * 0.97, hold: i === 2 ? 0.2 : 0.07, attack: 0.012 })); t.strike(0, m, 0.4, 0.5); return t.done(0.46); }],
  badge: ['Personal best', m => { const t = new Tape(1.7); [12, 12, 12, 19].forEach((n, i) => t.bar([0, 0.09, 0.18, 0.29][i], st(n), 0.5, m, i === 3 ? 2.2 : 0.8)); [7, 16].forEach(n => t.bar(0.29, st(n), 0.35, m, 2.2)); return t.done(0.66); }],
  boom: ['Atomic explosion', () => { const t = new Tape(1); t.hiss(0, 0.55, 900, 0.9, { to: 160, q: 0.6, peak: 0.04 }); t.tone(0, 120, 1, 0.16, { to: 38 }); return t.done(0.78); }],
};
export const render = (name: string, pack: Pack, x = 0) => KIT[name][1](MAT[pack], Math.max(0, Math.min(1, x)));
