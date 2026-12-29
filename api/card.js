// The preview picture for a shared position: /api/card?kind=puzzle&fen=...
import { Resvg } from '@resvg/resvg-js';
import { GROUND, PIECE } from './_art.js';
import { position, SITE } from './_position.js';
const S = 64, X = 644, Y = 59, png = b => `data:image/png;base64,${b}`;
export function draw(p, kind) {
  const flip = p.turn === 'b', out = [`<image href="${png(GROUND[`${kind}-${p.turn}`])}" width="1200" height="630"/>`, `<rect x="${X - 1}" y="${Y - 1}" width="514" height="514" fill="#595b62"/>`];
  p.fen.split(' ')[0].split('/').forEach((row, r) => { let f = 0; for (const ch of row) for (let n = +ch || 1; n--; f++) { const x = X + (flip ? 7 - f : f) * S, y = Y + (flip ? 7 - r : r) * S; out.push(`<rect x="${x}" y="${y}" width="${S}" height="${S}" fill="${(f + r) % 2 ? '#55595e' : '#c9cccf'}"/>`); if (!+ch) out.push(`<image href="${png(PIECE[(ch < 'a' ? 'w' : 'b') + ch.toUpperCase()])}" x="${x}" y="${y}" width="${S}" height="${S}"/>`); } });
  return new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">${out.join('')}</svg>`, { font: { loadSystemFonts: false } }).render().asPng();
}
export default function handler(req, res) {
  const p = position(req.query.fen); if (!p) { res.statusCode = 302; res.setHeader('Location', `${SITE}/og/analysis.png`); return res.end(); }
  res.setHeader('Content-Type', 'image/png'); res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=31536000, immutable'); res.end(draw(p, req.query.kind === 'puzzle' ? 'puzzle' : 'position'));
}
