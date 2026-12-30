// What goes along with a shared link. Written to be sent by the player, so it is in their voice, names nobody, and gives no solutions away.
// Each one says once what the site is called, somewhere a person would say it: people find a place like this by hearing its name. npm run check:share holds them to it.
import { numberOf, row, utcDay } from './daily';
import type { Climb } from './daily';
import { NAME } from './links';
import { climbLine, verdict } from './sass';
import { get } from './store';
import type { Game } from './store';
import type { Review } from './review';
const dry = () => get().settings.sass, lines = (...l: (string | false | undefined)[]) => l.filter(Boolean).join('\n');
const inMoves = (n: number) => `in ${n} ${n === 1 ? 'move' : 'moves'}`;
/** A run of marks, ten to a line, so it keeps its shape in a chat. */
export const marks = (log: { ok: boolean }[]) => log.map(l => (l.ok ? '✅' : '❌')).join('').replace(/(?:✅|❌){10}(?=.)/gu, '$&\n');
export const beat = (bot: string, rating: string | number, moves: number, said: string, helped = false) => lines(`I beat ${bot} (${rating}) on ${NAME} ${inMoves(moves)}${helped ? ', with a little help' : ''}.`, dry() && !!said && `“${said}”`, 'Your turn:');
/** For the one bot people are proud to lose to. */
export const wilted = (bot: string, shown: string, moves: number, said: string) => lines(`I lost to a houseplant ${inMoves(moves)}.`, dry() && !!said && `“${said}”`, `${bot} is ${shown} tall and lives on ${NAME}. Your turn:`);
export const rushed = (mode: string, log: { ok: boolean }[]) => { const n = log.filter(l => l.ok).length; return lines(`${n} ${n === 1 ? 'puzzle' : 'puzzles'} on ${NAME} in ${{ '3': 'three minutes', '5': 'five minutes' }[mode] ?? 'one run, no clock'}.`, marks(log), dry() ? 'Go on, make me look slow:' : 'Can you beat it?'); };
export const battled = (mine: number, theirs: number) => lines(mine === theirs ? `A puzzle battle on ${NAME}, and a tie at ${mine}.` : `${mine > theirs ? 'I won' : 'I lost'} a puzzle battle on ${NAME}, ${mine} to ${theirs}.`, 'Three minutes, three misses. Try it yourself:');
export const played = (result: 'won' | 'lost' | 'drew', how: string, moves: number, variant: string) => lines(`I ${result} a game${variant ? ` of ${variant}` : ''} against a friend ${inMoves(moves)}, ${how === 'time' ? 'on time' : how === 'draw agreed' ? 'by agreement' : `by ${how}`}.`, variant ? `It is an odd kind of chess. Try it on ${NAME}:` : dry() ? `${NAME} has opinions about every move:` : `${NAME} explains every move:`);
export const climbed = (day: string, c: Climb) => lines(`The daily chess climb on ${NAME}, no. ${numberOf(day)}`, row(c), climbLine(c, true), day === utcDay() ? 'The same five puzzles for everybody today:' : 'There are five new ones today:');
export const puzzle = (side: string, rating: number) => lines(`${NAME} gave me this one, rated ${rating}. ${side} to move. Can you see it?`);
export const position = (side: string) => lines(`I have a position open on ${NAME}. ${side} to move. What would you play?`);
/** The numbers are the ones on the page, and the verdict too when the site is allowed an opinion. */
export const reviewed = (g: Game, r: Review) => (g.me ? lines(`${g.result === '1/2-1/2' ? 'A draw' : (g.result === '1-0') === (g.me === 'w') ? 'I won' : g.result === '*' ? 'A game of mine' : 'I lost'}, with ${r[g.me].acc.toFixed(1)}% accuracy. ${NAME} says I played roughly like ${r[g.me].est}.`, !!verdict(r[g.me].acc) && `“${verdict(r[g.me].acc)}”`, 'Every move, explained:') : lines(`A game with ${r.w.acc.toFixed(1)}% accuracy for White and ${r.b.acc.toFixed(1)}% for Black.`, `${NAME} explains every move:`));
export const dare = (what: string) => lines(dry() ? `Chess? ${what}. I have a board ready on ${NAME}. Open the link and we are playing.` : `Would you like a game of chess on ${NAME}? ${what}. Open the link to start.`);
export const befriend = () => lines(dry() ? `I am on ${NAME} now. Add me as a friend, and losing to you takes one tap instead of a link.` : `Add me as a friend on ${NAME}, and we can challenge each other without sending links:`);
export const profile = () => lines(dry() ? `My ratings and all my games are on ${NAME}, including the ones I would rather not discuss:` : `My chess profile on ${NAME}, with my ratings and games:`);
export const race = () => lines(dry() ? `Puzzle battle on ${NAME}. Same puzzles, three minutes, one of us is wrong about who is faster.` : `Puzzle battle on ${NAME}: the same puzzles, three minutes, most solved wins.`);
