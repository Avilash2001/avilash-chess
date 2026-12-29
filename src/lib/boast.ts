// What goes along with a shared link. Written to be sent by the player, so it is in their voice, names nobody, and gives no solutions away.
import { get } from './store';
const dry = () => get().settings.sass, lines = (...l: (string | false | undefined)[]) => l.filter(Boolean).join('\n');
/** A run of marks, ten to a line, so it keeps its shape in a chat. */
export const marks = (log: { ok: boolean }[]) => log.map(l => (l.ok ? '✅' : '❌')).join('').replace(/(?:✅|❌){10}(?=.)/gu, '$&\n');
export const beat = (bot: string, rating: string | number, moves: number, said: string, helped = false) => lines(`I beat ${bot} (${rating}) in ${moves} moves${helped ? ', with a little help' : ''}.`, dry() && !!said && `“${said}”`, 'Your turn:');
export const rushed = (mode: string, log: { ok: boolean }[]) => lines(`${log.filter(l => l.ok).length} puzzles in ${{ '3': 'three minutes', '5': 'five minutes' }[mode] ?? 'one run, no clock'}.`, marks(log), dry() ? 'Go on, make me look slow:' : 'Can you beat it?');
export const battled = (mine: number, theirs: number) => lines(mine === theirs ? `A puzzle battle, and a tie at ${mine}.` : `${mine > theirs ? 'I won' : 'I lost'} a puzzle battle, ${mine} to ${theirs}.`, 'Three minutes, three misses. Try it yourself:');
export const played = (result: 'won' | 'lost' | 'drew', how: string, moves: number, variant: string) => lines(`I ${result} a game${variant ? ` of ${variant}` : ''} against a friend in ${moves} moves, by ${how}.`, variant ? 'It is an odd kind of chess. Try it:' : 'Here is every move, with opinions:');
export const puzzle = (side: string, rating: number) => lines(`${side} to move. Can you see it? It is rated ${rating}.`);
export const position = (side: string) => lines(`${side} to move. What would you play?`);
export const dare = (what: string) => lines(dry() ? `Chess? ${what}. Open the link and we are playing.` : `Would you like a game of chess? ${what}. Open the link to start.`);
export const race = () => lines(dry() ? 'Puzzle battle. Same puzzles, three minutes, one of us is wrong about who is faster.' : 'Puzzle battle: the same puzzles, three minutes, most solved wins.');
