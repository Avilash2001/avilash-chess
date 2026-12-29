import { asked, COUNTER, COUNTING } from '../lib/stats';
import { REPO } from '../lib/links';
const out = { target: '_blank', rel: 'noreferrer' };
/** What is counted, in plain words. Every line here has to stay true to src/lib/stats.ts. */
function Counting() {
  if (!COUNTING) return <section className="panel stack" id="counting"><h2>What I count</h2><p>Nothing. This copy of the site has no counter in it.</p><p className="mute">Your games, ratings and name stay in this browser, unless you make an account.</p></section>;
  return <section className="panel stack" id="counting"><h2>What I count</h2>
    <p>I count what happens here, not who does it. There are no cookies, and nothing is kept in your browser to recognise you by. A random number is made up when you open the page, so I can tell that a visit went from a link to a game, and it is forgotten when you close it.</p>
    <table className="table"><tbody>
      <tr><td>Pages</td><td className="mute">Which part of the site was opened, on roughly what size of screen, and the name of the site you came from.</td></tr>
      <tr><td>Chess</td><td className="mute">That a game, puzzle, review or import began or ended, and how it went.</td></tr>
      <tr><td>Sharing</td><td className="mute">Which share buttons are used, and whether an invitation reached the other player.</td></tr>
      <tr><td>Trouble</td><td className="mute">When something breaks, what broke.</td></tr>
      <tr><td>Regulars</td><td className="mute">Whether this browser has played here before: today, this week, this month or longer ago. Your own saved progress answers that, and only the answer is sent.</td></tr>
    </tbody></table>
    <p><b>Never sent:</b> your name, usernames, email, messages, invitation codes, moves, games, or anything else you typed.</p>
    <p className="mute">The counting is done by {COUNTER}. Like every site you visit, it has to see your network address to receive anything, and it is told not to work out where you are from it. {asked() ? 'Your browser asks not to be tracked, so none of this is happening right now.' : 'If your browser asks not to be tracked, through Do Not Track or Global Privacy Control, none of this happens at all.'} The <a href={`${REPO}/blob/main/src/lib/stats.ts`} {...out}>code that does it</a> is short, and open.</p></section>;
}
export default function FinePrint() {
  return <div className="page" style={{ maxWidth: 820 }}><div className="head"><div><h1>The fine print</h1><p>Such as it is. Other sites hide theirs. This is all of mine.</p></div></div><Counting /></div>;
}
