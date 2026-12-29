// Opening names from lichess-org/chess-openings (CC0) and move statistics from a Lichess rated-game dump (CC0).
// Frames of the dump are independent, so several workers each download and parse their own share.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { zstdDecompressSync } from 'node:zlib';
import { Chess } from 'chess.js';
const URL_ = 'https://database.lichess.org/standard/lichess_db_standard_rated_2017-04.pgn.zst', PLY = 20, MINELO = 1800, WORKERS = 6, MAX = +(process.argv[2] ?? 240) * 1e6;
const epd = f => f.split(' ').slice(0, 4).join(' ');
const range = async (a, n) => { for (let i = 0; ; i++) try { const r = await fetch(URL_, { headers: { Range: `bytes=${a}-${a + n - 1}` } }); if (r.status !== 206) throw new Error('HTTP ' + r.status); return Buffer.from(await r.arrayBuffer()); } catch (e) { if (i >= 3) throw e; await new Promise(s => setTimeout(s, 1500 * (i + 1))); } };
if (isMainThread) {
  const names = {}, list = [];
  await Promise.all([...'abcde'].map(async f => { const t = await (await fetch(`https://raw.githubusercontent.com/lichess-org/chess-openings/master/${f}.tsv`)).text(); for (const row of t.trim().split('\n').slice(1)) { const [eco, name, pgn] = row.split('\t'); const c = new Chess(); c.loadPgn(pgn); names[epd(c.fen())] = [eco, name]; list.push([eco, name, c.history().join(' ')]); } }));
  list.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1])); writeFileSync('public/data/openings.json', JSON.stringify({ names, list }));
  const frames = []; let at = 0; while (at < MAX) { const h = await range(at, 12); if (h.readUInt32LE(0) !== 0x184d2a50) throw new Error('unexpected file layout ' + h.toString('hex')); const n = h.readUInt32LE(8); frames.push([at + 12, n]); at += 12 + n; }
  console.log('frames', frames.length, 'MB', (at / 1e6) | 0);
  const tree = {}; let games = 0;
  await Promise.all(Array.from({ length: WORKERS }, (_, i) => new Promise((res, rej) => { const w = new Worker(new URL(import.meta.url), { workerData: frames.filter((_, k) => k % WORKERS === i) }); w.on('message', m => { games += m.games; for (const k in m.tree) { const t = (tree[k] ||= {}); for (const s in m.tree[k]) { const v = (t[s] ||= [0, 0, 0]); m.tree[k][s].forEach((x, j) => (v[j] += x)); } } res(); }); w.on('error', rej); })));
  const sum = v => v[0] + v[1] + v[2], out = {}; let pos = 0;
  for (const k in tree) { const e = Object.entries(tree[k]).filter(([, v]) => sum(v) >= 3).sort((a, b) => sum(b[1]) - sum(a[1])).slice(0, 12); if (e.length) { out[k] = e.map(([s, v]) => [s, ...v]); pos++; } }
  writeFileSync('public/data/explorer.json', JSON.stringify({ games, positions: out })); console.log({ openings: list.length, games, positions: pos });
} else {
  const tree = {}; let games = 0; const root = { fen: new Chess().fen(), next: new Map() };
  for (const [a, n] of workerData) {
    let h = {};
    for (const l of zstdDecompressSync(await range(a, n)).toString('utf8').split('\n')) {
      if (l[0] === '[') { const m = l.match(/^\[(Event|WhiteElo|BlackElo|Result) "(.*)"\]/); if (m) h[m[1]] = m[2]; continue; }
      if (!l.trim()) continue; const g = h; h = {};
      if (!(+g.WhiteElo >= MINELO && +g.BlackElo >= MINELO) || /Bullet/i.test(g.Event || '')) continue;
      const r = g.Result === '1-0' ? 0 : g.Result === '0-1' ? 2 : 1; let node = root;
      for (const t of l.replace(/\{[^}]*\}/g, '').replace(/\d+\.+/g, '').split(/\s+/).filter(Boolean).slice(0, PLY)) {
        const s = t.replace(/[?!]+$/, ''); let nx = node.next.get(s);
        if (!nx) { const c = new Chess(node.fen); let m; try { m = c.move(s); } catch { break; } nx = { fen: c.fen(), san: m.san, next: new Map() }; node.next.set(s, nx); }
        const k = (tree[epd(node.fen)] ||= {}); (k[nx.san] ||= [0, 0, 0])[r]++; node = nx;
      }
      games++;
    }
  }
  parentPort.postMessage({ tree, games });
}
