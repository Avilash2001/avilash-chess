// The site's attitude lives here. Every quip has a plain fallback, used when the setting is off.
import { height, STEPS } from './daily';
import type { Climb } from './daily';
import { get } from './store';
const hash = (s: string) => { let h = 5381; for (const c of s) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h; };
/** Same seed, same line, so text never flickers between renders. */
export const sass = (pool: readonly string[], seed: string | number, plain = '') => (get().settings.sass ? pool[hash(String(seed)) % pool.length] : plain);
export const QUOTES: readonly [string, string][] = [
  ['Chess should be a right, not a subscription.', 'Me, probably'],
  ['The game is fifteen centuries old. The paywall is not.', 'Me, again'],
  ['I built a whole website instead of paying for one. Very responsible.', 'Me, to my bank'],
  ['One free review a day is not a feature. It is a hostage situation.', 'Me, after a loss'],
  ['My rating is low, but my principles are high.', 'Me, defensively'],
  ['Hints are free here. Using them well is still extra work.', 'Me, wisely'],
  ['Pawns cannot go backwards. Neither can my subscription, because I do not have one.', 'Me, obviously'],
  ['Gold, Platinum, Diamond. I came to play chess, not to go mining.', 'Me, on Chess.com’s membership page'],
  ['Paying to find out how badly I played felt like being charged for the insult.', 'Me, before building game review'],
  ['Chess.com has bots you pay to meet. Mine are desperate for company.', 'Me, about my seventeen friends'],
  ['On Chess.com, unlimited puzzles are a membership perk. Here they are a Tuesday.', 'Me, on a Tuesday'],
  ['I have nothing against Chess.com. My wallet does.', 'Me, diplomatically'],
  ['Behind every great blunder is a pop-up offering to explain it for a monthly fee.', 'Me, closing the pop-up'],
  ['They put the lesson behind a wall. I brought a rook.', 'Me, dramatically'],
];
/** For somebody who has never been here: what this is, in one breath. */
export const PITCH = ['Play bots or a friend, solve puzzles, take lessons and have every game reviewed. It is all free, and none of it wants your email address.'];
/** Lines for places where another site would show a price. Each one is about something Chess.com really does sell. */
export const TOLL = {
  puzzle: ['This is usually where a pop-up asks for your card.', 'On Chess.com, you might be out of free ones by now.', 'You may have noticed that nothing has locked. That is the feature.', 'Next one is free. So is the one after that. I could go on. So can you.', 'No crown icon appeared. Take your time.'],
  review: ['On Chess.com, unlimited reviews come with a membership. Here they come with judgement.', 'That would have been somebody’s free review for the day. Have another.', 'Full review, every move, no padlock. The pain is included.', 'Your blunders have been analysed at no extra charge.'],
} as const;
export const PREMIUM = [
  ['There is no premium', 'You already have everything. That was the whole point of building this.'],
  ['Still no premium', 'I appreciate the enthusiasm. Please put the card away.'],
  ['Okay, fine. You are premium now', 'Congratulations. Absolutely nothing has changed.'],
  ['You are double premium', 'The benefits include this message, and a mild sense of superiority.'],
  ['Please go and play chess', 'You could have solved three puzzles in the time you spent on this button.'],
  ['Fine. Choose your plan', 'Gold is free. Platinum is free. Diamond is also free. They are all the same plan. There is no plan.'],
  ['Your card was declined', 'By me, on principle. Keep it. Buy a sandwich.'],
  ['Limited time offer', 'Everything is free until the sun burns out. Hurry.'],
  ['You must be from Chess.com', 'It is all right. You are safe here. Nothing is locked. You can stop looking for the padlock.'],
] as const;
export const REVIEWING = ['Counting your blunders…', 'Asking the engine to be gentle…', 'The engine declined to be gentle…', 'Checking whether that sacrifice was on purpose…', 'Finding the exact moment it went wrong…', 'Replaying the bit you would rather skip…', 'Preparing the speech about hanging pieces…'];
export const RIGHT = ['Clean.', 'Look at you.', 'Too easy, apparently.', 'The engine nods slowly.', 'Somebody has been practising.', 'Yes. That one.', 'Ruthless.', 'I would have clapped, but I am a website.'];
export const WRONG = ['Bold. Wrong, but bold.', 'Your opponent says thank you.', 'So close. Well, not that close.', 'That is certainly a legal move.', 'Interesting choice. Try a different one.', 'The knight is disappointed in you.'];
export const WON = ['Frame it.', 'They will be telling people the board was tilted.', 'Rating well spent.', 'Act like you have been here before.', 'Quick, stop while you are ahead. Or do not. It is free.'];
export const LOST = ['It happens. To you, today.', 'A learning experience. Mostly for me, watching.', 'The good news: rematches are unlimited.', 'We can blame the mouse if you like.', 'Review it. That is where the rating points are hiding.'];
export const DREW = ['Everyone goes home equally annoyed.', 'Half a point each. How civilised.', 'A handshake and nobody learned anything. Review it anyway.'];
export const streakLine = (n: number) => (!get().settings.sass ? (n ? `${n} ${n === 1 ? 'day' : 'days'} in a row.` : 'Start a streak today.') : n === 0 ? 'No streak yet. Today is a perfectly good day to start one.' : n === 1 ? 'One day in a row. Technically a streak.' : n < 7 ? `${n} days in a row. It is becoming a habit.` : n < 30 ? `${n} days in a row. Your friends are starting to notice.` : `${n} days in a row. Do you need to talk to someone?`);
export const verdict = (acc: number) => (!get().settings.sass ? '' : acc >= 95 ? 'Suspiciously good. I am not saying anything. I am just looking at you.' : acc >= 88 ? 'Proper chess. Somebody has been doing their puzzles.' : acc >= 78 ? 'Solid, with a couple of moments we do not need to discuss.' : acc >= 65 ? 'Some chess happened. Some other things happened too.' : 'The good news is that there is so much room to improve.');
export const rushLine = (n: number) => (!get().settings.sass ? '' : n === 0 ? 'A bold strategy. Let us call that the warm-up.' : n < 8 ? 'The clock won that one. It usually does.' : n < 16 ? 'Respectable. Your pattern memory is waking up.' : n < 26 ? 'Fast and mostly correct. Dangerous combination.' : 'Alright, show-off.');
/** One short line about a day's climb. `mine` puts it in the player's mouth, for sending. */
export function climbLine(c: Climb, mine = false): string {
  const n = height(c), top = n === STEPS, clean = top && c.steps.every(s => s.tries === 1 && !s.hints), I = mine ? 'I' : 'You'; if (!get().settings.sass) return top ? `${I} climbed all ${STEPS} steps${clean ? ' at the first try' : ''}.` : `${I} climbed ${n} of ${STEPS} steps.`;
  return clean ? 'All the way up, and never looked down.' : top ? 'All the way up. Nobody needs to know how.' : n === 0 ? `${I} fell off the ground floor.` : n === 1 ? 'One step up. The view is fine from here.' : n < 4 ? `${I} came off at step ${n + 1}. It was slippery.` : `One step short. ${mine ? 'I am' : 'You are'} not going to talk about it.`;
}
