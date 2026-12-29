// Samples puzzles from the Lichess puzzle database (CC0) into rating bands of 100.
import { writeFileSync } from 'node:fs';
import { lines } from './stream.mjs';
const PER_BAND = 1500, MIN = 400, MAX = 2900;
const bands = new Map(); for (let r = MIN; r < MAX; r += 100) bands.set(r, []);
let n = 0;
for await (const l of lines('https://database.lichess.org/lichess_db_puzzle.csv.zst', 90e6)) {
  if (n++ === 0) continue;
  const [id, fen, moves, rating, rd, pop, plays, themes, url] = l.split(',');
  if (!url || +rd > 100 || +pop < 85 || +plays < 200) continue;
  const b = Math.floor(Math.max(MIN, +rating) / 100) * 100;
  const arr = bands.get(b); if (!arr || arr.length >= PER_BAND) continue;
  arr.push([id, fen, moves, +rating, themes]);
}
const index = {}, themeCount = {};
for (const [b, arr] of bands) { index[b] = arr.length; for (const p of arr) for (const t of p[4].split(' ')) themeCount[t] = (themeCount[t] || 0) + 1; writeFileSync(`public/data/puzzles/${b}.json`, JSON.stringify(arr)); }
writeFileSync('public/data/puzzles/index.json', JSON.stringify({ bands: index, themes: themeCount }));
console.log('rows read', n, index); console.log(themeCount);
