// Carves the "Statues" piece set out of Celtic by Maurizio Monge (MIT). Usage: node scripts/build-statues.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
mkdirSync('public/pieces/statue', { recursive: true });
const LOOK = { w: { from: '#ffffff', to: '#c4c7cb', edge: '#0a0a0b', line: '#0a0a0b', halo: '#0a0a0b' }, b: { from: '#3b3c42', to: '#08080a', edge: '#f1f1f0', line: '#f1f1f0', halo: '#0a0a0b' } };
for (const c of 'wb') for (const p of 'KQRBNP') {
  const k = LOOK[c]; let s = readFileSync(`public/pieces/celtic/${c}${p}.svg`, 'utf8');
  s = s.replace('<svg ', '<svg width="186" height="186" ').replace(/stop-color="#[0-9a-f]+"/, `stop-color="${k.from}"`).replace(/(id="stop1"[^>]*)stop-color="#[0-9a-f]+"/, `$1stop-color="${k.to}"`);
  s = s.replace('</style>', `#boundary{stroke:${k.halo};stroke-width:44}#main{stroke:${k.edge};stroke-width:${c === 'w' ? 18 : 13}}[id^=deco],#eyebrow,#nose,#cheek{stroke:${k.line};stroke-width:12}#eye{stroke:#e9c22e;stroke-width:26}</style>`);
  writeFileSync(`public/pieces/statue/${c}${p}.svg`, s);
}
