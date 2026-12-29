// Move-count (perft) checks against published figures. Run one group with: node scripts/check-variants.mjs <n>
import { parse, initial, perft, search, commit, result, moves, backRank960, toFen } from '../src/lib/variant.ts';
const S = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const groups = [
  [['standard', S, [20, 400, 8902, 197281]]],
  [['standard', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862]], ['standard', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238]]],
  [['crazyhouse', '2k5/8/8/8/8/8/8/4K3[QRBNPqrbnp] w - - 0 1', [301, 75353]], ['antichess', S.replace('KQkq', '-'), [20, 400, 8067, 153299]]],
  [['atomic', S, [20, 400, 8902, 197326]], ['horde', 'rnbqkbnr/pppppppp/8/1PP2PP1/PPPPPPPP/PPPPPPPP/PPPPPPPP/PPPPPPPP w kq - 0 1', [8, 128, 1274, 23310]]],
  [['chess960', 'bqnb1rkr/pp3ppp/3ppn2/2p5/5P2/P2P4/NPP1P1PP/BQ1BNRKR w HFhf - 2 9', [21, 528, 12189]], ['chess960', '2nnrbkr/p1qppppp/8/1ppb4/6PP/3PP3/PPP2P2/BQNNRBKR w HEhe - 1 9', [21, 807, 18002]]],
];
const g = +process.argv[2]; let bad = 0;
if (g < groups.length) for (const [v, fen, exp] of groups[g]) exp.forEach((e, i) => { const n = perft(parse(fen, v), i + 1); if (n !== e) bad++; console.log(n === e ? 'ok  ' : 'FAIL', v, 'depth', i + 1, n, n === e ? '' : 'expected ' + e); });
else {
  if (new Set(Array.from({ length: 960 }, (_, i) => backRank960(i))).size !== 960 || backRank960(518) !== 'rnbqkbnr') { bad++; console.log('FAIL chess960 numbering'); } else console.log('ok   960 distinct setups, #518 is the normal one');
  for (const v of ['chess960', 'crazyhouse', 'koth', 'threecheck', 'atomic', 'antichess', 'horde', 'fog']) { let s = initial(v), n = 0; while (!result(s) && n < 160) { const m = search(s, 15, 2); if (!m) { bad++; console.log('FAIL no move', toFen(s)); break; } s = commit(s, m); n++; } console.log('ok   self-play', v, n, 'plies', JSON.stringify(result(s))); }
}
process.exit(bad ? 1 : 0);
