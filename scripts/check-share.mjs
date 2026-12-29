// Shared links: the tag that says which button they came from, what a chat app is shown for each of them, and what is never counted. Run after a build.
import assert from 'node:assert/strict'; import { existsSync, readFileSync } from 'node:fs';
import share from '../api/share.js'; import picture from '../api/card.js';
import { arrival, SURFACES, tag, untag } from '../src/lib/via.ts';
import { acquainted, origin, scrub } from '../src/lib/scrub.ts';
const { rewrites } = JSON.parse(readFileSync('vercel.json', 'utf8')), ROBOT = 'WhatsApp/2.24.1 A', PERSON = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Safari/605.1', SITE = 'https://chess.avilash.org';
/** What Vercel does with an address: a file if there is one, then the first rewrite that fits. */
export function route(address, agent) {
  const u = new URL(address, SITE), file = u.pathname === '/' ? 'index.html' : `${u.pathname.slice(1)}/index.html`; if (existsSync(`dist/${file}`)) return { to: '/' + file, query: {} };
  for (const r of rewrites) {
    const names = [], m = new RegExp('^' + r.source.replace(/:(\w+)/g, (_, n) => { names.push(n); return '([^/]+)'; }) + '$').exec(u.pathname); if (!m) continue;
    if (!(r.has ?? []).every(h => (h.type === 'header' ? new RegExp(`^${h.value}$`).test(agent) : h.value ? new RegExp(`^${h.value}$`).test(u.searchParams.get(h.key) ?? '') : u.searchParams.has(h.key)))) continue;
    const d = new URL(r.destination, SITE); return { to: d.pathname, query: { ...Object.fromEntries(u.searchParams), ...Object.fromEntries(names.map((n, i) => [n, decodeURIComponent(m[i + 1])])), ...Object.fromEntries(d.searchParams) } };
  }
  return { to: '/404.html', query: {} };
}
const ask = async (handler, query, method = 'GET') => { const res = { statusCode: 200, headers: {}, body: '', setHeader(k, v) { this.headers[k.toLowerCase()] = String(v); }, end(b = '') { this.body = b; } }; await handler({ query, method, headers: {} }, res); return res; };
const meta = (h, p) => new RegExp(`<meta (?:property|name)="${p}" content="([^"]*)"`).exec(h)?.[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const seen = async address => { const { to, query } = route(address, ROBOT); assert.equal(to, '/api/share', `${address} is not shown to robots by api/share.js`); return ask(share, query); };
const puzzles = JSON.parse(readFileSync('public/data/puzzles/1500.json', 'utf8')), one = puzzles[0]; globalThis.fetch = async u => { const f = 'public' + new URL(u).pathname; return { ok: existsSync(f), json: async () => JSON.parse(readFileSync(f, 'utf8')) }; };
const FEN = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3', LINKS = {
  friend: ['/friend/abcdefgh2345?from=Ada', /^Ada wants to play you/, '/_pages/friend.html'],
  battle: ['/puzzles/battle/abcdefgh2345?from=Ada', /^Ada challenges you/, '/_pages/battle.html'],
  puzzle: [`/puzzles/train?id=${one[0]}&r=${one[3]}`, /^Can you solve this\? (White|Black) to move/, '/_pages/train.html'],
  position: [`/analysis?fen=${encodeURIComponent(FEN)}`, /^What would you play\? Black to move/, '/_pages/analysis.html'],
  bot: ['/play?bot=meridian', /^Can you beat Meridian\? \(3200\)/, '/_pages/play.html'],
};
const tests = {
  'a tag goes on and comes off again': () => { for (const s of SURFACES) for (const p of ['/play', '/friend/abc?from=Ada%20B', '/a?x=1&y=2#z']) { const t = tag(p, s), u = new URL(t, SITE); assert.equal(arrival(u.search), s); assert.equal(u.pathname + untag(u.search) + u.hash, p); } assert.equal(untag('?via=x'), ''); assert.equal(untag('?a=1&via&b=2'), '?a=1&b=2'); assert.equal(untag('?viaduct=1'), '?viaduct=1'); },
  'a tag nobody knows is only ever "other"': () => { assert.equal(arrival('?via=my%20name%20is%20Ada'), 'other'); assert.equal(arrival('?via=reddit'), 'reddit'); assert.equal(arrival(''), ''); },
  'previews survive the tag, and people get the page': async () => { for (const [s, [path, title, page]] of Object.entries(LINKS)) { const t = tag(path, s); const r = await seen(t); assert.match(meta(r.body, 'og:title'), title); assert.equal(meta(r.body, 'og:url'), SITE + t, s); assert.match(r.headers['cache-control'], /s-maxage/); assert.equal(route(t, PERSON).to, page); assert(existsSync('dist' + page)); } },
  'a tag cannot carry anything else into a preview': async () => { const r = await seen('/friend/abcdefgh2345?from=Ada&via=%22%3E%3Cscript%3E'); assert(!r.body.includes('<script')); assert(!meta(r.body, 'og:url').includes('via=')); },
  'each picture is drawn at one address only': async () => {
    const at = async (u, m) => { const x = new URL(u, SITE); return ask(picture, Object.fromEntries(x.searchParams), m); }, r = await seen(tag(LINKS.position[0], 'position')), img = meta(r.body, 'og:image'), ok = await at(img); assert.equal(ok.statusCode, 200); assert.equal(ok.headers['content-type'], 'image/png'); assert(ok.body.length > 20000); assert.match(ok.headers['cache-control'], /immutable/);
    for (const u of [`/api/card?kind=position&fen=${encodeURIComponent(FEN)}`, img + '&x=1', img.replace('kind=position', 'kind=nonsense')]) { const x = await at(u); assert.equal(x.statusCode, 302, u); assert.equal(x.headers.location, img); } assert.equal((await at(img, 'HEAD')).body, '');
    for (const u of ['/api/card', '/api/card?fen=nonsense', '/api/card?kind=puzzle&fen=8/8/8/8/8/8/8/8%20w%20-%20-%200%201']) { const x = await at(u); assert.equal(x.statusCode, 302); assert.match(x.headers.location, /\/og\/analysis\.png$/); }
  },
  'nothing but a real link is answered': async () => { for (const h of [share, picture]) { assert.equal((await ask(h, { fen: FEN }, 'POST')).statusCode, 405); assert.equal((await ask(h, { fen: 'x'.repeat(5000) })).statusCode, 400); assert.equal((await ask(h, { fen: ['a', 'b'] })).statusCode, 400); assert.equal((await ask(h, Object.fromEntries(Array.from({ length: 20 }, (_, i) => ['k' + i, 'v'])))).statusCode, 400); } assert.equal((await ask(share, { page: 'constructor' })).statusCode, 200); },
  'errors say what broke, not who or what was typed': () => {
    for (const [i, no] of [['No player called "ada_lovelace" was found', 'ada'], ['Unexpected token \'h\', "hello Ada" is not valid JSON', 'Ada'], ['Invalid move: {"from":"e2","to":"e9"}', 'e2'], ['Invalid move: Qxe5', 'Qxe5'], ['Failed to fetch https://chess.avilash.org/friend/abcdefgh2345?from=Ada', 'Ada'], ['mail ada@example.com now', 'example'], ['at /puzzles/battle/abcdefgh2345', 'abcdefgh']]) assert(!scrub(i).includes(no), scrub(i));
    assert.equal(scrub("Cannot read properties of undefined (reading 'pv')", 'https://chess.avilash.org/assets/index-x1.js', 7), "Cannot read properties of undefined (reading 'pv') (index-x1.js:7)"); assert.match(scrub('Failed to fetch dynamically imported module: https://chess.avilash.org/assets/Play-abc.js'), /assets\/Play-abc\.js/); assert(scrub('x'.repeat(900)).length <= 200); assert.equal(scrub(undefined), 'No message');
  },
  'regulars are only told apart in wide steps': () => { const t = '2027-03-10'; assert.deepEqual(acquainted({}, t), { returning: false, since: 'today' }); assert.deepEqual(acquainted({ [t]: 4 }, t), { returning: false, since: 'today' }); assert.equal(acquainted({ '2027-03-08': 1, [t]: 1 }, t).since, 'this week'); assert.equal(acquainted({ '2027-02-20': 1 }, t).since, 'this month'); assert.equal(acquainted({ '2026-02-20': 1 }, t).since, 'longer ago'); assert.equal(origin('https://www.reddit.com/r/chess/comments/x?user=ada', 'chess.avilash.org'), 'www.reddit.com'); assert.equal(origin('https://chess.avilash.org/play', 'chess.avilash.org'), ''); assert.equal(origin('', 'x'), ''); },
};
let bad = 0; for (const [n, f] of Object.entries(tests)) try { await f(); console.log('ok   ' + n); } catch (e) { bad++; console.log('FAIL ' + n + '\n' + e.stack); } process.exit(bad ? 1 : 0);
