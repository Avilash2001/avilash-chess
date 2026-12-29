import { get } from './store';
import { KIT, RATE, render } from './synth';
import { omen } from './omen';
let ctx: AudioContext | null = null; const cache = new Map<string, AudioBuffer>(); let dropped = 0;
function buffer(name: string, x: number): AudioBuffer { const pack = get().settings.pack, step = Math.round(x * 9), k = `${pack}:${name}:${step}`; let b = cache.get(k); if (!b) { const d = render(name, pack, step / 9); b = ctx!.createBuffer(1, d.length, RATE); b.getChannelData(0).set(d); cache.set(k, b); } return b; }
/** Plays a named effect. A little random pitch and level keeps repeated moves from sounding like a machine. */
export function play(name: string, x = 0, opts: { human?: boolean; force?: boolean } = {}) {
  if (!opts.force) omen(name); const s = get().settings; if ((!s.sound && !opts.force) || !KIT[name]) return;
  try { ctx ??= new AudioContext(); const go = () => { const n = ctx!.createBufferSource(), g = ctx!.createGain(); n.buffer = buffer(name, x); if (opts.human) n.playbackRate.value = 0.965 + Math.random() * 0.07; g.gain.value = s.volume * (opts.human ? 0.9 + Math.random() * 0.1 : 1); n.connect(g).connect(ctx!.destination); n.start(); }; if (ctx.state === 'suspended') { const t = performance.now(); void ctx.resume().then(() => { if (performance.now() - t < 400) go(); }, () => {}); } else go(); } catch { /* audio unavailable */ }
}
/** The board calls this when a piece is let go by hand: it has already travelled, so it lands without a slide. */
export const markDrop = () => { dropped = performance.now(); };
export function moveSound(san: string, o: { from?: string; to?: string; mine?: boolean; quiet?: boolean; boom?: boolean } = {}) {
  const hand = o.mine !== false && performance.now() - dropped < 120; dropped = 0;
  const d = o.from && o.to ? Math.min(1, (Math.hypot(o.from.charCodeAt(0) - o.to.charCodeAt(0), +o.from[1] - +o.to[1]) - 1) / 6) : 0.25;
  const n = san.includes('#') ? 'mate' : o.boom ? 'boom' : san.includes('+') ? 'check' : san.includes('=') ? 'promote' : san.startsWith('O-O') ? 'castle' : san.includes('x') ? 'capture' : hand || san.includes('@') ? 'drop' : o.mine === false ? 'reply' : 'move';
  play(n, hand ? 0 : d, { human: true });
}
export const endSound = (score: number | null) => play(score === null || score === 0.5 ? 'draw' : score > 0.5 ? 'win' : 'lose');
// Whether the coach is speaking right now, for anything that listens and should not hear it.
let saying: SpeechSynthesisUtterance | null = null, hush = 0; const talkers = new Set<() => void>(); export const talking = () => !!saying; export const onTalk = (f: () => void) => { talkers.add(f); return () => { talkers.delete(f); }; };
const talk = (u: SpeechSynthesisUtterance | null) => { saying = u; talkers.forEach(f => f()); };
export function speak(t: string) { if (!get().settings.voice || !('speechSynthesis' in window)) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t.replace(/([KQRBN])?([a-h])?x?([a-h][1-8])/g, (_, p, f, s) => `${p ? { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight' }[p as string] : ''} ${f ?? ''} ${s}`)); u.rate = 1.05; const done = () => { if (saying === u) talk(null); }; u.onend = u.onerror = done; clearTimeout(hush); hush = window.setTimeout(done, 3000 + t.length * 120); /* some browsers forget to say it ended */ talk(u); speechSynthesis.speak(u); }
export const buzz = (ms: number | number[]) => { if (get().settings.haptics) try { navigator.vibrate?.(ms); } catch { /* unsupported */ } };
