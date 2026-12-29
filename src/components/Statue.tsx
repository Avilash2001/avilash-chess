import { useEffect, useRef } from 'react';
import { onOmen } from '../lib/omen';
import { useStore } from '../lib/store';
const COLS = 110, FIELD = 128, cache = new Map<string, Promise<Float32Array>>();
/** Turns a piece into a height map: how far each point of the drawing should lift the lines. */
const relief = (piece: string) => { let f = cache.get(piece); if (!f) cache.set(piece, (f = (async () => {
  const img = new Image(); img.src = `/pieces/statue/w${piece}.svg`; await img.decode(); const c = document.createElement('canvas'); c.width = c.height = FIELD; const x = c.getContext('2d', { willReadFrequently: true })!, out = new Float32Array(FIELD * FIELD);
  if (piece === 'K') { x.drawImage(img, 0, 47, 186, 139, 0, 34, FIELD, FIELD - 34); x.clearRect(0, 0, FIELD, 34); x.fillRect(57, 1, 14, 48); x.fillRect(43, 10, 42, 12); } else x.drawImage(img, 0, 0, FIELD, FIELD); // a bolder cross, or the lines smooth it away
  const px = x.getImageData(0, 0, FIELD, FIELD).data; let a = new Float32Array(FIELD * FIELD); for (let i = 0; i < a.length; i++) a[i] = px[i * 4 + 3] > 100 ? 1 : 0;
  // Averaging ever softer copies makes a rounded body that still has a crisp edge.
  for (const [r, w] of [[1, 0.42], [3, 0.24], [6, 0.19], [10, 0.15]]) { const h = new Float32Array(a.length), v = new Float32Array(a.length); for (let y = 0; y < FIELD; y++) for (let k = 0; k < FIELD; k++) { let s = 0, n = 0; for (let d = -r; d <= r; d++) if (k + d >= 0 && k + d < FIELD) { s += a[y * FIELD + k + d]; n++; } h[y * FIELD + k] = s / n; } for (let y = 0; y < FIELD; y++) for (let k = 0; k < FIELD; k++) { let s = 0, n = 0; for (let d = -r; d <= r; d++) if (y + d >= 0 && y + d < FIELD) { s += h[(y + d) * FIELD + k]; n++; } v[y * FIELD + k] = s / n; } for (let i = 0; i < out.length; i++) out[i] += v[i] * w; if (r < 10) a = a.map((q, i) => Math.min(q, v[i] * 1.4)) as Float32Array<ArrayBuffer>; }
  return out;
})())); return f; };
const HAPPY = new Set(['right', 'solved', 'streak', 'brilliant', 'join', 'start']), PROUD = new Set(['win', 'badge', 'mate', 'promote']), HURT = new Set(['wrong', 'blunder', 'illegal', 'gone']);
/** A chess piece raised out of fine lines. It breathes, follows the pointer, and minds what happens on the site. */
export default function Statue({ piece, rows = 40, fill = 0.92, className = '' }: { piece: string; rows?: number; fill?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null), want = useRef(piece), magic = useStore(s => s.settings.magic), look = useStore(s => s.settings.appearance), poke = useRef(() => {}); want.current = piece;
  useEffect(() => { poke.current(); }, [piece]);
  useEffect(() => {
    const cv = ref.current!, g = cv.getContext('2d')!, still = !magic || window.matchMedia('(prefers-reduced-motion: reduce)').matches; let raf = 0, seen = false, dead = false, shown = '', from: Float32Array | null = null, to: Float32Array | null = null, t0 = 0, lastT = 0, W = 0, H = 0, ptr = { x: -9, y: -9, on: 0 }, wave = -1e9, glow = -1e9, hurt = -1e9, fallen = -1e9;
    // Read again now and then: the theme is applied just after this first runs, and can change at any time.
    let ink = '', dim = '', bg = '', gold = '', dyed = -1e9; const dye = (now: number) => { if (now - dyed < 400) return; dyed = now; const css = getComputedStyle(cv); [ink, dim, bg, gold] = ['--ink', '--ridge', '--bg', '--mark'].map(v => css.getPropertyValue(v)); };
    const size = () => { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = Math.round(W * d); cv.height = Math.round(H * d); g.setTransform(d, 0, 0, d, 0, 0); };
    const change = async () => { const p = want.current; if (p === shown) return; const f = await relief(p).catch(() => null); if (dead || !f || want.current !== p) return; from = to ?? new Float32Array(FIELD * FIELD); to = f; shown = p; t0 = performance.now(); if (still) t0 = -1e9; go(); };
    const draw = (now: number) => {
      if (!to || !W || !H) return; dye(now); const s = Math.min(W, H) * fill, top = (H - s) / 2 + s * 0.05, gap = H / rows, amp = Math.max(gap * 2.1, s * 0.055) * (1 + 0.5 * Math.exp(-((now - glow) / 700))), t = now / 1000, down = Math.min(1, Math.max(0, (now - fallen) / 2600)), rise = fallen < 0 ? 1 : down < 0.25 ? 1 - down * 4 : (down - 0.25) / 0.75, jig = now - hurt < 520 ? Math.sin((now - hurt) / 22) * 5 * (1 - (now - hurt) / 520) : 0, ring = (now - wave) / 900, wand = still ? Math.floor(rows * 0.62) : ptr.on > 0.3 ? Math.round((ptr.y * H) / gap) : Math.floor((t * 2.6) % (rows + 8)), hot = now - glow < 900;
      g.clearRect(0, 0, W, H); g.lineJoin = 'round';
      for (let r = 1; r < rows + 1; r++) {
        const y = r * gap, fy = Math.floor(((y - top) / s) * FIELD), m = Math.min(1, Math.max(0, (now - t0) / 1100 - (r / rows) * 0.55) / 0.45), e = 1 - (1 - m) ** 3, line = new Path2D(), hi = new Path2D(); let up = false;
        for (let k = 0; k <= COLS; k++) {
          const x = (k / COLS) * W, fx = Math.floor(((x - (W - s) / 2) / s) * FIELD), i = fy * FIELD + fx, inn = fx >= 0 && fx < FIELD && fy >= 0 && fy < FIELD; let h = inn ? from![i] * (1 - e) + to[i] * e : 0; h *= rise; const body = h > 0.16;
          h += still ? 0 : 0.035 * Math.sin(k * 0.31 + r * 1.7 + t * 1.3) * Math.sin(k * 0.13 - t * 0.7 + r) + (body ? 0.05 * Math.sin(t * 1.6 + r * 0.22) : 0);
          if (ptr.on > 0.01) { const d = Math.hypot(x / W - ptr.x, (y / H - ptr.y) * (H / W)); h += ptr.on * 0.5 * Math.exp(-((d / 0.09) ** 2)); } if (ring < 1.4) { const d = Math.hypot(x - W / 2, y - H / 2) / Math.max(W, H); h += 0.55 * (1 - ring / 1.4) * Math.exp(-(((d - ring * 0.6) / 0.05) ** 2)); }
          const px = x + (body ? jig : 0), py = y - h * amp; if (k) line.lineTo(px, py); else line.moveTo(px, py); if (body) { if (up) hi.lineTo(px, py); else hi.moveTo(px, py); } up = body;
        }
        const under = new Path2D(line); under.lineTo(W, y + gap); under.lineTo(0, y + gap); under.closePath(); g.fillStyle = bg; g.fill(under); g.strokeStyle = dim; g.lineWidth = 1; g.stroke(line); const gild = hot || r === wand; g.strokeStyle = gild ? gold : ink; g.lineWidth = gild ? 1.8 : 1.15; g.stroke(hi); if (r === wand && !hot) { g.globalAlpha = 0.55; g.lineWidth = 1; g.stroke(line); g.globalAlpha = 1; }
      }
    };
    const loop = (now: number) => { raf = 0; if (dead || !seen || document.hidden) return; if (now - lastT > 30) { lastT = now; ptr.on *= 0.965; draw(now); } if (!still) raf = requestAnimationFrame(loop); };
    const go = () => { if (still) requestAnimationFrame(() => !dead && draw(performance.now())); else if (!raf && seen) raf = requestAnimationFrame(loop); };
    const eye = new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; if (seen) { size(); void change(); go(); } }), fit = new ResizeObserver(() => { size(); go(); });
    const near = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); ptr = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, on: 1 }; };
    const off = onOmen(n => { const now = performance.now(); if (HAPPY.has(n)) wave = now; else if (PROUD.has(n)) { glow = now; wave = now; } else if (HURT.has(n)) hurt = now; else if (n === 'lose') fallen = now; else if (n === 'capture' || n === 'check' || n === 'boom') wave = now - 200; });
    poke.current = () => { if (seen) void change(); }; const vis = () => go(); size(); eye.observe(cv); fit.observe(cv); document.addEventListener('visibilitychange', vis); if (!still) cv.addEventListener('pointermove', near);
    return () => { dead = true; cancelAnimationFrame(raf); eye.disconnect(); fit.disconnect(); off(); document.removeEventListener('visibilitychange', vis); cv.removeEventListener('pointermove', near); };
  }, [magic, look, rows, fill]);
  return <canvas ref={ref} className={`statue ${className}`} aria-hidden="true" />;
}
