// Runs Stockfish as a child process for the content checks.
import { spawn } from 'node:child_process';
export function sf() {
  const p = spawn(process.execPath, ['node_modules/stockfish/bin/stockfish-19-lite-single.js']); let buf = ''; const ls = new Set();
  p.stdout.on('data', d => { buf += d; const a = buf.split('\n'); buf = a.pop(); for (const l of a) for (const f of [...ls]) f(l.trim()); });
  const ask = (c, u) => new Promise(r => { const out = []; const f = l => { out.push(l); if (l.startsWith(u)) { ls.delete(f); r(out); } }; ls.add(f); p.stdin.write(c + '\n'); });
  return { ask, send: c => p.stdin.write(c + '\n'), quit: () => p.kill() };
}
