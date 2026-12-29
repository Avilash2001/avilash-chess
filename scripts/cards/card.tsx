// Draws one 1200 by 630 preview picture. Opened by scripts/build-cards.mjs, never shipped.
import { createRoot } from 'react-dom/client';
import '@fontsource/michroma/latin.css'; import '@fontsource-variable/archivo/wdth.css'; import '../../src/styles.css'; import './card.css';
import Board from '../../src/components/Board';
import Statue from '../../src/components/Statue';
import { LOST, PAGES, SHARED } from '../../src/content/pages';
import { BOTS } from '../../src/content/bots';
import { NAME } from '../../src/lib/links';
import { Avatar } from '../../src/components/Portrait';
const q = new URLSearchParams(location.search), id = q.get('card') ?? 'home'; document.body.dataset.board = 'sleeve';
/** Pictures of a shared position are finished on the server, which drops the board into the empty square on the right. */
const BLANK: Record<string, [string, string]> = { 'puzzle-w': ['Can you solve this?', 'White to move. No sign-up, no daily limit.'], 'puzzle-b': ['Can you solve this?', 'Black to move. No sign-up, no daily limit.'], 'position-w': ['What would you play?', 'White to move. Open it with Stockfish 19.'], 'position-b': ['What would you play?', 'Black to move. Open it with Stockfish 19.'], game: ['Every move, explained', 'The whole game, reviewed. Open it and see where it went wrong.'] };
const bot = BOTS.find(b => `bot-${b.id}` === id), p = [...PAGES, ...SHARED, LOST].find(x => x.card === id), [head, sub] = bot ? [`Can you beat ${bot.name}?`, `${bot.shown ?? bot.elo}. ${bot.line}`] : BLANK[id] ?? [p!.head, p!.sub], long = Math.max(...head.split(/\s+/).map(w => w.length)), size = Math.min(head.length < 22 ? 62 : head.length < 34 ? 52 : 44, Math.floor(620 / long));
createRoot(document.getElementById('root')!).render(<div className="card"><div className="say"><div className="brand"><img src="/icon.svg" alt="" /><span>{NAME}</span></div><div><h1 style={{ fontSize: size }}>{head}</h1><p>{sub}</p></div><div className="strip"><i /><i /><i /><i /><i /><span>chess.avilash.org</span></div></div>{bot ? <div className="face"><Avatar name={bot.name} /></div> : BLANK[id] ? <div /> : p!.fen ? <div className="at"><Board fen={p!.fen} flip={p!.flip} coords={false} /></div> : <Statue piece={p!.piece ?? 'K'} rows={58} fill={0.96} />}</div>);
