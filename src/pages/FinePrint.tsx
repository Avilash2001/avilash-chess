import { asked, COUNTER, COUNTING } from '../lib/stats';
import { REPO, STOCKFISH } from '../lib/links';
import { sass } from '../lib/sass';
import type { ReactNode } from 'react';
import { useEffect } from 'react';
const out = { target: '_blank', rel: 'noreferrer' };
/** What is counted, in plain words. Every line here has to stay true to src/lib/stats.ts. */
function Counting() {
  if (!COUNTING) return <section className="panel stack" id="counting"><h2>What I count</h2><p>Nothing. This copy of the site has no counter in it.</p><p className="mute">Your games, ratings and name stay in this browser, unless you make an account.</p></section>;
  return <section className="panel stack" id="counting"><h2>What I count</h2>
    <p>I count what happens here, not who does it. There are no cookies, and nothing is kept in your browser to recognise you by. A random number is made up when you open the page, so I can tell that a visit went from a link to a game, and it is forgotten when you close it.</p>
    <table className="table"><tbody>
      <tr><td>Pages</td><td className="mute">Which part of the site was opened, on roughly what size of screen, and the name of the site you came from.</td></tr>
      <tr><td>Chess</td><td className="mute">That a game, puzzle, review or import began or ended, how it went, and how long a review took.</td></tr>
      <tr><td>Sharing</td><td className="mute">Which share buttons are used, whether an invitation reached the other player, and that a friend request or a challenge was sent or answered, a profile was opened, or a game was watched.</td></tr>
      <tr><td>Buttons</td><td className="mute">That an account was made or signed in to, that a support link was followed, and how often “Upgrade to Premium” gets pressed.{sass([' I could not resist that one.'], 0)}</td></tr>
      <tr><td>Trouble</td><td className="mute">When something breaks, what broke. And how many seconds the engine needed to start.</td></tr>
      <tr><td>Regulars</td><td className="mute">Whether this browser has played here before: today, this week, this month or longer ago. Your own saved progress answers that, and only the answer is sent.</td></tr>
    </tbody></table>
    <p><b>Never sent:</b> your name, usernames, email, messages, invitation codes, moves, games, or anything else you typed.</p>
    <p className="mute">The counting is done by {COUNTER}. Like every site you visit, it has to see your network address to receive anything, and it is told not to work out where you are from it. {asked() ? 'Your browser asks not to be tracked, so none of this is happening right now.' : 'If your browser asks not to be tracked, through Do Not Track or Global Privacy Control, none of this happens at all.'} The <a href={`${REPO}/blob/main/src/lib/stats.ts`} {...out}>code that does it</a> is short, and open.</p></section>;
}
/** What the server lets other players see. Every line here has to stay true to supabase/migrations/*_friends.sql. */
const Seen = () => <section className="panel stack" id="friends"><h2>Playing with friends</h2><p>With an account you have a username, made from your name. You can change it on the Friends page. Anybody signed in who types it exactly can send you a request, and there is no list to browse.</p><p>Friends see your name, your username and whether you have the site open. For that, the server keeps the time you were last here. It only ever tells them online or offline, never when. A declined request looks the same as one you have not answered.</p><p>Your profile is private until you turn on “Public profile”. Then anybody with the link to it, account or not, sees your name, your ratings, your record and every game in your history. Search engines are asked to leave it out. Strangers are not told whether you are online, and the friends you played are called “A friend” there. If the friend you are playing has it on as well, people who are friends with you both can watch, and you see who they are. While a game may be watched, its moves are on the server, and they are cleared when the player who set it up leaves the board, or after a day at most. Turn it off and all of that stops at once.</p><p><b>Never shown to anybody:</b> your email, your goals and the mistakes you saved to practise. Without an account, none of this exists.</p><p>In a game with a friend, moves and chat go straight from one browser to the other when your networks allow it. When they do not, the site’s server passes them on, account or not. It does not keep them.</p></section>;
const A = ({ to, children }: { to: string; children: ReactNode }) => <a href={to} {...out}>{children}</a>;
/** The engine's licence asks for directions to its source next to the engine itself, so they are here and not only in the repository. */
function MadeOf() {
  const rows: [string, ReactNode, ReactNode][] = [
    ['The engine', <>Stockfish 19, as Stockfish.js {STOCKFISH.version}, the lite single-threaded build, unchanged. By the Stockfish developers and Nathan Rugg. The exact source is <A to={STOCKFISH.source}>Stockfish.js v{STOCKFISH.version}</A>, built from <A to={STOCKFISH.upstream}>Stockfish</A>.</>, <><A to="/engine/COPYING.txt">GPL-3.0</A></>],
    ['This site', <>All of its own code, in <A to={REPO}>one public repository</A>. You may read it, change it and run your own.</>, <A to={`${REPO}/blob/main/LICENSE`}>GPL-3.0</A>],
    ['Puzzles, openings', <>Puzzles, opening names and game statistics from the <A to="https://database.lichess.org">Lichess open database</A>. Thank you, Lichess.</>, 'CC0'],
    ['Piece sets', <>Cburnett by Colin M.L. Burnett and Merida by Armando Hernandez Marroquin.</>, 'GPL-2.0 or later'],
    ['', <>Chessnut by Alexis Luengas.</>, 'Apache 2.0'],
    ['', <>Fantasy and Celtic by Maurizio Monge. Statue, the set you start with, is carved from Celtic.</>, 'MIT'],
    ['', <>RhosGFX by RhosGFX.</>, 'CC0'],
    ['Letters', <>Archivo by Omnibus-Type and Michroma by The Michroma Project Authors.</>, 'OFL 1.1'],
    ['Plumbing', <>React, React Router, PeerJS and Supabase’s client (MIT), and chess.js (BSD 2-Clause).</>, ''],
    ['Sounds', <>All 29 are made by the site itself, in your browser.</>, ''],
  ];
  return <section className="panel stack" id="made-of"><h2>What this is made of</h2><p>Mostly other people’s generosity. Everything here may be copied under these terms.</p><table className="table"><tbody>{rows.map(([a, b, c], i) => <tr key={i}><td>{a}</td><td className="mute">{b}</td><td className="mute small">{c}</td></tr>)}</tbody></table></section>;
}
export default function FinePrint() {
  useEffect(() => { const id = location.hash.slice(1); if (id) document.getElementById(id)?.scrollIntoView(); }, []);
  return <div className="page" style={{ maxWidth: 820 }}><div className="head"><div><h1>The fine print</h1><p>{sass(['Such as it is. Other sites hide theirs. This is all of mine.'], 0, 'What this site counts, and what it is made of.')}</p></div></div><section className="panel stack" id="not-them"><h2>Who this is not</h2><p>This is an independent project. It is not affiliated with, endorsed by or paid for by Chess.com or Lichess. Their names belong to them, and are used here to say whose games you can bring along and whose prices I am complaining about.</p><p>It is not somebody new, either. This site was called Kingside until December 2026, and nothing you saved here has moved.</p></section><Counting /><Seen /><MadeOf /></div>;
}
