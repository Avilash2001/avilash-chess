// The preview picture for a shared position: /api/card?kind=puzzle&fen=...
import { Resvg } from '@resvg/resvg-js';
import { GROUND, PIECE } from './_art.js';
import { card, position, refused, SITE } from './_position.js';
const KINDS = ['puzzle', 'position', 'game'], S = 64, X = 644, Y = 59, png = b => `data:image/png;base64,${b}`;
export function draw(p, kind) {
  const flip = p.turn === 'b', out = [`<image href="${png(GROUND[kind] ?? GROUND[`${kind}-${p.turn}`])}" width="1200" height="630"/>`, `<rect x="${X - 1}" y="${Y - 1}" width="514" height="514" fill="#595b62"/>`];
  p.fen.split(' ')[0].split('/').forEach((row, r) => { let f = 0; for (const ch of row) for (let n = +ch || 1; n--; f++) { const x = X + (flip ? 7 - f : f) * S, y = Y + (flip ? 7 - r : r) * S; out.push(`<rect x="${x}" y="${y}" width="${S}" height="${S}" fill="${(f + r) % 2 ? '#55595e' : '#c9cccf'}"/>`); if (!+ch) out.push(`<image href="${png(PIECE[(ch < 'a' ? 'w' : 'b') + ch.toUpperCase()])}" x="${x}" y="${y}" width="${S}" height="${S}"/>`); } });
  return new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">${out.join('')}</svg>`, { font: { loadSystemFonts: false } }).render().asPng();
}
export default function handler(req, res) {
  if (refused(req, res)) return; const q = req.query, go = to => { res.statusCode = 302; res.setHeader('Location', to); res.setHeader('Cache-Control', 'public, s-maxage=86400'); res.end(); }, p = position(q.fen); if (!p) return go(`${SITE}/og/analysis.png`);
  // Drawing is the expensive part, so it is only done for the one address each picture has. Anything else is sent there.
  const kind = KINDS.includes(q.kind) ? q.kind : 'position', home = card(kind, p.fen); if (q.kind !== kind || Object.keys(q).length !== 2 || q.fen !== new URL(home).searchParams.get('fen')) return go(home);
  res.setHeader('Content-Type', 'image/png'); res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=31536000, immutable'); if (req.method === 'HEAD') return res.end(); res.end(draw(p, kind));
}
