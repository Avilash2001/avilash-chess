// The board's enchantments. Everything here is drawn over the board and clears itself up: play never waits for it.
import { get } from './store';
const still = window.matchMedia('(prefers-reduced-motion: reduce)');
export const awake = (on: boolean, anim: number) => on && anim > 0 && !still.matches;
/** How long to leave the board uncovered at the end of a game, so the king is seen to fall. */
export const curtain = (end: string) => { const s = get().settings; return end === 'checkmate' && awake(s.magic, s.anim) ? 1500 : 0; };
const el = (layer: HTMLElement, css: string, frames: Keyframe[], o: KeyframeAnimationOptions) => { const d = document.createElement('i'); d.style.cssText = css; layer.append(d); const a = d.animate(frames, { fill: 'both', ...o }); a.onfinish = a.oncancel = () => d.remove(); };
const rnd = (a: number, b: number) => a + Math.random() * (b - a), box = (x: number, y: number) => `left:${x * 12.5}%;top:${y * 12.5}%;width:12.5%;height:12.5%;`;
/** Breaks a piece into stone. x and y are squares from the top left; (dx, dy) is where the blow came from. */
export function shatter(layer: HTMLElement, url: string, x: number, y: number, dx: number, dy: number, delay: number) {
  const n = 4, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  const pts = Array.from({ length: (n + 1) ** 2 }, (_, i) => { const c = i % (n + 1), r = Math.floor(i / (n + 1)), j = (v: number) => (v === 0 || v === n ? 0 : rnd(-9, 9)); return [(c * 100) / n + j(c), (r * 100) / n + j(r)]; });
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) for (const t of [[0, 1, n + 1], [1, n + 2, n + 1]]) {
    const v = t.map(k => pts[r * (n + 1) + c + k]), cx = (v[0][0] + v[1][0] + v[2][0]) / 3, cy = (v[0][1] + v[1][1] + v[2][1]) / 3, out = rnd(0.5, 1.25), tx = (cx - 50) * out + ux * rnd(25, 95), ty = (cy - 50) * out + uy * rnd(15, 70) - rnd(5, 40), turn = rnd(-220, 220);
    el(layer, `${box(x, y)}background:url(${url}) 0 0/100% 100%;clip-path:polygon(${v.map(q => q.map(m => m.toFixed(1) + '%').join(' ')).join(',')});transform-origin:${cx}% ${cy}%`, [{ transform: 'none', opacity: 1 }, { transform: `translate(${tx * 0.75}%,${ty}%) rotate(${turn * 0.5}deg)`, opacity: 1, offset: 0.4, easing: 'cubic-bezier(.4,0,.9,.6)' }, { transform: `translate(${tx}%,${ty + 130}%) rotate(${turn}deg) scale(.7)`, opacity: 0 }], { duration: rnd(560, 820), delay, easing: 'cubic-bezier(.1,.8,.3,1)' });
  }
  rays(layer, x, y, 9, delay, 'var(--spark)');
}
/** Fine lines thrown out from a square. */
export function rays(layer: HTMLElement, x: number, y: number, count: number, delay: number, color: string, reach = 1) {
  for (let i = 0; i < count; i++) { const a = (i / count) * 360 + rnd(-14, 14), len = rnd(35, 85) * reach; el(layer, `left:${x * 12.5 + 6.25}%;top:${y * 12.5 + 6.25}%;width:${(len * 12.5) / 100}%;height:1.5px;background:${color};transform-origin:0 50%`, [{ transform: `rotate(${a}deg) translateX(20%) scaleX(0)`, opacity: 1 }, { transform: `rotate(${a}deg) translateX(45%) scaleX(1)`, opacity: 1, offset: 0.35 }, { transform: `rotate(${a}deg) translateX(135%) scaleX(.1)`, opacity: 0 }], { duration: rnd(380, 560), delay, easing: 'cubic-bezier(.16,1,.3,1)' }); }
}
/** A pawn turning into something greater: lines fall into the square from above. */
export function ascend(layer: HTMLElement, x: number, y: number, delay: number) { for (let i = 0; i < 11; i++) el(layer, `left:${x * 12.5 + rnd(1, 11.5)}%;top:${y * 12.5}%;width:1.5px;height:12.5%;background:var(--accent);transform-origin:50% 100%`, [{ transform: 'translateY(-90%) scaleY(0)', opacity: 0 }, { transform: 'translateY(-20%) scaleY(1.1)', opacity: 1, offset: 0.5 }, { transform: 'scaleY(0)', opacity: 0 }], { duration: 620, delay: delay + i * 28, easing: 'cubic-bezier(.16,1,.3,1)' }); }
/** How a piece carries itself from one square to the next. */
export function stride(piece: HTMLElement, type: string, dx: number, ms: number, dropped: boolean) {
  const land = { transform: 'translateY(2%) scale(1.05,.94)', offset: 0.86 }, lean = Math.sign(dx) * 7;
  if (dropped) piece.animate([{ transform: 'translateY(-7%) scale(1.1)' }, { transform: 'translateY(2%) scale(1.06,.93)', offset: 0.5 }, { transform: 'none' }], { duration: 230, easing: 'ease-out' });
  else if (type === 'n') piece.animate([{ transform: 'none' }, { transform: `translateY(-52%) scale(1.24) rotate(${lean * 1.6}deg)`, offset: 0.45 }, land, { transform: 'none' }], { duration: Math.max(260, ms * 1.45), easing: 'ease-in-out' });
  else piece.animate([{ transform: 'none' }, { transform: `translateY(-7%) scale(1.07) rotate(${lean}deg)`, offset: 0.4 }, land, { transform: 'none' }], { duration: Math.max(220, ms * 1.3), easing: 'ease-in-out' });
}
export const shudder = (piece: HTMLElement, delay: number) => { piece.animate([0, -7, 6, -5, 4, -2, 0].map((r, i) => ({ transform: `translateX(${r * 0.6}%) rotate(${r}deg) scale(${i && i < 6 ? 1.06 : 1})` })), { duration: 460, delay, easing: 'linear' }); };
// ---- beyond the board ----
let veil: HTMLElement | null = null;
const over = () => { if (!veil?.isConnected) { veil = document.createElement('div'); veil.className = 'veil'; veil.setAttribute('aria-hidden', 'true'); veil.popover = 'manual'; document.body.append(veil); } try { veil.hidePopover(); } catch { /* not open yet */ } veil.showPopover?.(); return veil; };
const spark = (x: number, y: number, count: number, reach: number, ms: number) => { const v = over(); for (let i = 0; i < count; i++) { const a = (i / count) * 360 + rnd(-12, 12), len = rnd(0.5, 1) * reach; el(v, `left:${x}px;top:${y}px;width:${len}px;height:1.5px;background:var(--mark);transform-origin:0 50%`, [{ transform: `rotate(${a}deg) translateX(8px) scaleX(0)`, opacity: 1 }, { transform: `rotate(${a}deg) translateX(${reach * 0.35}px) scaleX(1)`, opacity: 1, offset: 0.35 }, { transform: `rotate(${a}deg) translateX(${reach * 1.3}px) scaleX(.1)`, opacity: 0 }], { duration: rnd(ms * 0.75, ms), easing: 'cubic-bezier(.16,1,.3,1)' }); } };
/** Every press throws a few fine sparks. Nothing waits for them. */
export const cast = (x: number, y: number) => { if (!still.matches) spark(x, y, 8, 22, 420); };
export const triumph = () => { if (!still.matches) spark(innerWidth / 2, innerHeight * 0.42, 40, Math.min(innerWidth, 760) * 0.34, 1100); };
/** Draws a page in from the top, behind a travelling line. It is a curtain in front of the page, never a mask on it, so everything can be pressed from the first moment. */
export function conjure(main: HTMLElement) {
  if (still.matches) return; const r = main.getBoundingClientRect(), nav = document.querySelector<HTMLElement>('.side'), low = nav && getComputedStyle(nav).position === 'fixed' ? nav.getBoundingClientRect().top : innerHeight, top = Math.max(0, r.top), h = low - top, o = { duration: 460, easing: 'cubic-bezier(.22,1,.36,1)' }, v = over();
  el(v, `left:${r.left}px;top:${top}px;width:${r.width}px;height:${h}px;background:var(--bg);transform-origin:0 100%`, [{ transform: 'scaleY(.95)' }, { transform: 'scaleY(0)' }], o);
  el(v, `left:${r.left}px;top:${top}px;width:${r.width}px;height:1.5px;background:var(--mark)`, [{ transform: `translateY(${h * 0.05}px)`, opacity: 1 }, { opacity: 1, offset: 0.75 }, { transform: `translateY(${h}px)`, opacity: 0 }], o);
}
