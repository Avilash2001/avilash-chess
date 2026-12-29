// Verifies all teaching content. Parts: node scripts/check-lessons.mjs lessons|drills|lines
import { Chess } from 'chess.js';
import { LESSONS } from '../src/content/lessons.ts'; import { DRILLS } from '../src/content/drills.ts'; import { COURSES } from '../src/content/openings.ts'; import { CLASSICS } from '../src/content/classics.ts';
import { sf } from './sf.mjs'; import { parseInfo, winPct } from '../src/lib/engine.ts';
const part = process.argv[2]; let bad = 0, n = 0; const fail = (...a) => { bad++; console.log('FAIL', ...a); };
const mv = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
if (part === 'lessons') {
  const e = sf(); await e.ask('uci', 'uciok');
  const ev = async (fen, only) => { e.send('position fen ' + fen); const o = await e.ask('go depth 15' + (only ? ' searchmoves ' + only : ''), 'bestmove'); const l = o.map(x => parseInfo(x, true)).filter(Boolean).pop(); return { w: l ? winPct(l.line) : 50, best: o.at(-1).split(' ')[1] }; };
  for (const L of LESSONS) for (const [i, s] of L.steps.entries()) {
    n++; const tag = `${L.id}#${i + 1}`; let c; try { c = new Chess(s.fen); } catch (x) { fail(tag, 'bad position', x.message); continue; }
    if (s.options && !(s.answer < s.options.length && s.why)) fail(tag, 'quiz is incomplete');
    if (!s.moves) continue;
    for (const a of s.accept ?? []) { try { new Chess(s.fen).move(mv(a)); } catch { fail(tag, 'accepted move is illegal', a); continue; } if (!s.style) { const b = await ev(s.fen), g = await ev(s.fen, a); if (b.w - g.w > 6) fail(tag, 'accepted move is weak', a, (b.w - g.w).toFixed(1), 'best', b.best); } }
    for (const [k, u] of s.moves.entries()) { const fen = c.fen(); if (k % 2 === 0) { const b = await ev(fen), g = await ev(fen, u); if (b.w - g.w > (s.style ? 7 : 5)) fail(tag, `move ${k + 1} ${u} loses ${(b.w - g.w).toFixed(1)}% vs ${b.best}`); } try { c.move(mv(u)); } catch { fail(tag, 'illegal move', u, fen); break; } }
  }
  e.quit();
} else if (part === 'drills') {
  await Promise.all(DRILLS.map(async d => { n++; try { new Chess(d.fen); } catch (x) { return fail(d.id, x.message); } const q = await (await fetch('https://tablebase.lichess.ovh/standard?fen=' + encodeURIComponent(d.fen))).text(); let r; try { r = JSON.parse(q); } catch { return fail(d.id, q); } const btm = d.fen.split(' ')[1] === 'b'; const heroWhite = d.goal === 'win' ? true : !btm; const mine = btm === !heroWhite ? r.category : { win: 'loss', loss: 'win', draw: 'draw' }[r.category] ?? r.category; if (mine !== d.goal) fail(d.id, 'tablebase says', r.category, 'to move', btm ? 'black' : 'white'); }));
} else {
  for (const c of COURSES) for (const l of c.lines) { n++; const g = new Chess(); for (const s of l.sans.split(' ')) try { g.move(s); } catch { fail(c.id, l.name, 'illegal', s); break; } }
  for (const c of CLASSICS) { n++; const g = new Chess(); try { g.loadPgn(c.pgn); } catch (x) { fail(c.id, x.message); continue; } if (c.pgn.endsWith('#') && !g.isCheckmate()) fail(c.id, 'should end in mate'); }
}
console.log(part, 'checked', n, 'problems', bad); process.exit(bad ? 1 : 0);
