// The browser's own speech recognition, kept going between sentences. Nothing is recorded or stored here.
import { get } from './store';
import { onTalk, talking } from './sound';
interface Rec { lang: string; interimResults: boolean; maxAlternatives: number; continuous: boolean; start(): void; abort(): void; onstart: (() => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null }
const SR = (): (new () => Rec) | undefined => { const w = window as unknown as Record<string, new () => Rec>; return w.SpeechRecognition ?? w.webkitSpeechRecognition; };
export const canListen = () => !!SR();
export const ACCENTS: [string, string][] = [['', 'Automatic'], ['en-IN', 'India'], ['en-GB', 'United Kingdom'], ['en-US', 'United States'], ['en-AU', 'Australia']];
const accent = () => get().settings.accent || (/^Asia\/(Kolkata|Calcutta)$/.test(Intl.DateTimeFormat().resolvedOptions().timeZone) ? 'en-IN' : navigator.languages.find(l => /^en-/.test(l)) ?? 'en-US');
export interface Ears { /** Every guess at a finished sentence, best first. */ heard: (guesses: string[]) => void; /** The sentence so far. */ hearing: (text: string) => void; ready: (on: boolean) => void; /** It has given up. */ failed: (why: string) => void }
const WHY: Record<string, string> = { 'not-allowed': 'The microphone is blocked. Allow it for this site in your browser, then try again.', 'service-not-allowed': 'This browser does not allow speech recognition here.', 'audio-capture': 'No microphone was found.', network: 'The browser’s speech service cannot be reached. The board still works.', 'language-not-supported': 'This browser does not know that accent. Pick another in Settings.' };
let freed = 0; // when the microphone was last let go: browsers refuse a new start on its heels
/** Listens until the returned function is called. Pauses while the tab is hidden or the coach is talking, so it never hears itself. */
export function listen(on: Ears): () => void {
  const Make = SR(); let rec: Rec | null = null, over = false, timer = 0, fails = 0; if (!Make) { on.failed('This browser has no speech recognition.'); return () => {}; }
  const drop = () => { clearTimeout(timer); const r = rec; rec = null; if (r) { r.onstart = r.onend = r.onerror = r.onresult = null; freed = performance.now(); try { r.abort(); } catch { /* already stopped */ } on.ready(false); } };
  const stop = () => { if (over) return; over = true; drop(); off(); document.removeEventListener('visibilitychange', turn); };
  const fail = (why: string) => { stop(); on.failed(why); };
  const again = (ms: number) => { clearTimeout(timer); timer = window.setTimeout(start, ms); };
  function start() {
    if (over || rec || document.hidden || talking()) return; const r = (rec = new Make!()); let err = '', got = false; const t0 = performance.now(); r.lang = accent(); r.interimResults = true; r.maxAlternatives = 5; r.continuous = false;
    r.onstart = () => on.ready(true);
    r.onresult = e => { if (rec !== r) return; const x = e.results[e.results.length - 1], g = Array.from(x, a => a.transcript.trim()).filter(Boolean); if (!g.length) return; fails = 0; got = true; if (x.isFinal) on.heard(g); else on.hearing(g[0]); };
    r.onerror = e => { err = e.error; };
    // Browsers stop after each sentence, or after a few silent seconds. That is not a failure.
    r.onend = () => { if (rec !== r) return; rec = null; if ((!err || err === 'no-speech') && (got || performance.now() - t0 > 400)) { fails = 0; return again(60); } on.ready(false); if (err && !['no-speech', 'aborted', 'network'].includes(err)) return fail(WHY[err] ?? 'Listening stopped working in this browser.'); if (++fails > 3) return fail(WHY[err] ?? 'Listening keeps stopping. Something else may be using the microphone. Close it, then try again.'); again(500 * fails); };
    try { r.start(); } catch { rec = null; if (++fails > 3) fail('Listening could not start in this browser.'); else again(300); }
  }
  const turn = () => (document.hidden || talking() ? drop() : again(150)), off = onTalk(turn); document.addEventListener('visibilitychange', turn); again(Math.max(0, 120 - (performance.now() - freed))); return stop;
}
