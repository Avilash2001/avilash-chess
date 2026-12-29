// What a chat app sees when somebody pastes one of the site's links. vercel.json only sends link preview robots here, but anybody can ask, so nothing in the request is trusted.
import { DARES } from './_bots.js';
import { card, position, puzzle, refused, SITE } from './_position.js';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** The same rule as src/lib/name.ts: only what belongs in a name survives. */
const plain = s => String(s ?? '').replace(/[^\p{L}\p{M}\p{N} .'’-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24).trim();
/** Which button the link came from (src/lib/via.ts). It stays in the address a chat app opens, so that the visit can still be counted. */
const tagged = (url, via) => (/^[a-z-]{1,20}$/.test(via ?? '') ? `${url}${url.includes('?') ? '&' : '?'}via=${via}` : url);
const INVITE = { friend: { path: '/friend/', card: 'friend-invite', title: n => `${n} wants to play you at chess`, about: 'Open the link and the game begins. No account, nothing to install, no excuses.' }, battle: { path: '/puzzles/battle/', card: 'puzzles-battle-invite', title: n => `${n} challenges you to a puzzle battle`, about: 'Same puzzles, three minutes, most solved wins. Open the link to join. No account needed.' } };
export default async function handler(req, res) {
  if (refused(req, res)) return; const q = req.query, asked = Object.hasOwn(INVITE, q.page ?? '') ? INVITE[q.page] : null, name = plain(q.from); if (asked) return send(res, { title: name ? asked.title(name) : 'You have been challenged', about: asked.about, url: tagged(SITE + asked.path + encodeURIComponent(q.code ?? '') + (name ? `?from=${encodeURIComponent(name)}` : ''), q.via), img: `${SITE}/og/${asked.card}.png`, alt: 'You have been challenged' });
  if (q.page === 'bot') { const known = Object.hasOwn(DARES, q.bot ?? '') && DARES[q.bot], [who, shown, line] = known || []; return send(res, { title: known ? `Can you beat ${who}? (${shown})` : 'Pick someone to beat', about: `${known ? `${line} ` : ''}Open the link and you are playing. No account, nothing to install.`, url: tagged(`${SITE}/play${known ? `?bot=${q.bot}` : ''}`, q.via), img: `${SITE}/og/${known ? `bot-${q.bot}` : 'play'}.png`, alt: known ? `${who}, a chess bot` : 'Kingside' }); }
  const solve = q.page === 'puzzle', p = solve ? await puzzle(q.id, q.r) : position(q.fen), who = p && (p.turn === 'w' ? 'White' : 'Black');
  const url = tagged(SITE + (solve ? `/puzzles/train?id=${encodeURIComponent(q.id ?? '')}&r=${encodeURIComponent(q.r ?? '')}` : `/analysis?fen=${encodeURIComponent(q.fen ?? '')}`), q.via);
  const title = solve ? (p ? `Can you solve this? ${who} to move` : 'Can you solve this chess puzzle?') : p ? `What would you play? ${who} to move` : 'Free chess analysis board with Stockfish', about = solve ? `${p ? `A chess puzzle rated ${p.rating}. ` : ''}Open it and play the best move. No account, no daily limit.` : 'Open this position on a free analysis board with Stockfish 19. No account needed.';
  const img = p ? card(solve ? 'puzzle' : 'position', p.fen) : `${SITE}/og/${solve ? 'puzzles-train' : 'analysis'}.png`;
  send(res, { title, about, url, img, alt: p ? `A chess position with ${who} to move` : 'Kingside' });
}
function send(res, { title, about, url, img, alt }) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Cache-Control', 'public, s-maxage=86400'); res.setHeader('Vary', 'User-Agent');
  res.end(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)} | Kingside</title><meta name="description" content="${esc(about)}"><meta name="robots" content="noindex"><meta property="og:site_name" content="Kingside"><meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(about)}"><meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(img)}"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(alt)}"><meta name="twitter:card" content="summary_large_image"></head><body><h1>${esc(title)}</h1><p>${esc(about)}</p><p><a href="${SITE}/">Kingside</a></p></body></html>`);
}
