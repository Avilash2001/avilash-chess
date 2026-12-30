# Queenfall

**Live at [chess.avilash.org](https://chess.avilash.org)**

[![Queenfall: chess, with nothing locked](public/og/home.png)](https://chess.avilash.org)

A chess site for playing, training and learning, with nothing behind a paywall and no daily limits. Everything runs in the browser and works without an account. An optional account keeps progress safe and in step across devices.

This site was called Kingside until December 2026.

## What is in it

- **Play**: 17 bots from 250 to 3200 (one of them is a houseplant), any custom strength, clocks, premoves, takebacks, hints, draw offers, ratings per time control
- **Voice moves**: press the microphone in any game and say "knight to f3". Off until you turn it on
- **Coach**: a full game with a comment on every move, blunder warnings and hints, optionally read aloud
- **Friends**: send a link and play, with clocks, chat, takebacks, draw offers and rematches. With an account you can also add friends by username, see who is online and challenge them on the site. Turn on a public profile and anybody with your link can see your ratings and games, and friends can watch when you play a friend of theirs
- **Variants**: Chess960, Crazyhouse, Three-check, King of the Hill, Atomic, Antichess, Horde, Fog of War (bot, friend or same device)
- **Puzzles**: 36,889 rated puzzles, 40+ themes, a daily climb of five that is the same for everybody, Rush, Battle by link, last piece standing, and a deck made from your own mistakes
- **Notation school**: ten hands-on chapters that teach how to read moves like Nxe5+, a decoder, a cheat sheet and endless practice. Moves are also explained in words under every move list
- **Learn**: 26 interactive lessons, 13 endgame drills, board vision, guess-the-move with classic games
- **Openings**: explorer, 3,865 named openings, repertoire trainer with spaced repetition, your own saved lines
- **Analysis**: Stockfish 19 with up to five lines, variations, notes, threats, board editor, PGN and FEN
- **Game review**: accuracy, move labels, explanations, evaluation graph, estimated strength, retry your mistakes
- **Import**: Chess.com, Lichess or PGN
- **Insights and progress**: accuracy by phase, openings, time pressure, goal tracking, streaks, milestones

- **Sound**: 29 original effects in three packs (wood, marble, arcade), all synthesised in the browser, with a soundboard in Settings
- **Enchantment**: knights leap, captured pieces shatter, beaten kings fall, and a statue made of lines lives on every page. There is an off switch in Settings
- **Attitude**: bots that talk back and a website with opinions. There is an off switch in Settings

## Run it

    npm install
    npm run dev

Then open http://localhost:5173.

## Deploying

The Vercel project is connected to this repository, so every push to `main` goes live on its own. Pushes to other branches get their own preview link. To add a domain, open the project in Vercel and go to Settings, Domains.

## Good to know

- **Counting is off** until you turn it on, and then it counts what happens, not who did it: pages opened, games, puzzles and reviews started and finished, whether shared links and invitations work, and what breaks. No cookies, nothing stored to recognise a visitor by, and never a name, code, message, move or game. Browsers that send Do Not Track or Global Privacy Control are not counted at all. `src/lib/stats.ts` does it, `src/lib/scrub.ts` keeps anything personal out, and the site says all of this to visitors at `/fine-print`.
  - To turn it on, make a free [PostHog](https://posthog.com) project, choose the EU region, and check that Settings, Project, "IP data capture" is set to discard. Then add two environment variables in Vercel, `VITE_STATS_URL` (`https://eu.i.posthog.com`) and `VITE_STATS_KEY` (the project key, which starts with `phc_` and is meant to be public), and deploy again. Set them for Production only, so preview deploys are not counted. To turn it off, delete them.
  - To use another service, write a file like `src/lib/posthog.ts` for it.
- Every link the site shares ends in `via=` and the button it came from (`src/lib/via.ts`), because chat apps do not say where a visitor came from. Links you post yourself can carry one too, such as `?via=reddit`.
- Guests' progress is stored in the browser (localStorage and IndexedDB), and nothing contacts the account server until someone signs in or plays a friend. The site has been renamed twice, and storage keys, the games database, the tab lock and the rooms friends meet in still carry its older names: `open-file` (also `openfile-` and `of-`), then `kingside-`. Please do not tidy them. Whatever is saved under a key is only found under that key, so a new one loses somebody's rating, signs them out or keeps two friends apart. Backups marked with either older name can still be restored.
- Accounts live in Supabase. `supabase/migrations` holds the whole schema, `src/lib/sync.ts` the syncing rules. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` to use another project; the key is the publishable one and is meant to be public.
- Friends, who is online and challenges are in `supabase/migrations/20261230000000_friends.sql`. Players cannot read those tables: they call functions that decide what may be seen, and `src/lib/friends.ts` is the only place that calls them. A page says "I am here" every 50 seconds, and a private Realtime channel tells it when to look again. A challenge carries the same code as the link to the game, so either way in opens the same board. Public profiles and watching are in `20261231000000_profiles.sql` and `20261231000001_public_profiles.sql`: one switch, off by default. On, `/player/<username>` is open to anybody, account or not, but strangers are not told who is online or which friends somebody played. Watching a live game is only for friends of both players. Both players need it on for a game to be watched, and until then the moves are never stored. Spectators can only say a few fixed words, and Fog of War cannot be watched, so nobody can be helped. Apply migrations before deploying; until then the Friends page says that friends cannot be reached, and everything else works.
- "Confirm email" is off in Supabase, so sign-up is instant. Resetting a forgotten password by email needs an SMTP service connected first.
- Free Supabase projects pause after about a week of low activity. The site keeps working and says it is waiting to save; restore the project from the Supabase dashboard.
- Friend games connect the two browsers directly through [PeerJS](https://peerjs.com). Its free public broker makes the introduction. Many networks do not allow a direct connection, and PeerJS's own free relay cannot be counted on (its addresses had stopped resolving in December 2026), so there is a second way: `src/lib/relay.ts` passes the same messages through a public Supabase Realtime channel named after the room, for guests as well, and nothing is stored. The host listens on both, and the guest tries it after two and a half seconds. This needs "Allow public access" in the project's Realtime settings, which is on by default. To use your own, set `VITE_PEER_HOST` (and, when they differ from the usual, `VITE_PEER_PORT`, `VITE_PEER_PATH`, `VITE_PEER_KEY` and `VITE_PEER_SECURE=false`) and `VITE_ICE_SERVERS`, a JSON list such as `[{"urls":"stun:stun.example.com:3478"},{"urls":"turn:turn.example.com:3478","username":"u","credential":"p"}]`. These are read when the site is built and can be seen by visitors. Everybody playing has to be on the same broker. Moves are checked by both browsers, but nothing stops a friend from using an engine.
- Voice moves use the browser's own speech recognition, which may send the sound to the browser maker's service. It is off by default, and Queenfall never receives any sound. Browsers without it do not show the button.
- Bot ratings are approximate. Twig is shown as "11 cm", because it is a houseplant, but plays at about 2900, and that is the number your rating is worked out against. `/play?bot=twig` opens straight onto a game with it, and the same works for every bot.

## Link previews and search

`src/content/pages.ts` lists every address with its title, description and picture. The build writes each one its own HTML file, plus `sitemap.xml` and `robots.txt`. `npm run cards` draws the pictures with Chrome. Shared puzzles, positions and reviewed games get a picture of the actual board from `api/`, invitations say who they are from, and a link to a bot (`/play?bot=meridian`) shows its portrait. `vercel.json` only sends link preview robots there. A new bot needs its picture drawn with `node scripts/build-cards.mjs bot-<id>` and a line in `api/_bots.js`, and `npm run check:pages` says so if either is missing.

A shared review (`/review/shared?g=…`) carries the whole game in its address, one byte a move (`api/_game.js`). Nothing is stored anywhere, and names are only in it when the player ticks the box.

## Checks

    npm run check:sync      # account syncing between two devices and a bad connection
    npm run check:relay     # the second way between two friends, over a line that loses, repeats and shuffles messages
    npm run check:friends   # who may see what, and who may challenge whom (needs a local Supabase, see the top of the script)
    npm run check:daily     # the daily climb: same puzzles for everybody, results that merge, nothing given away
    npm run check:notation  # every move in the notation school, and the plain-English translator
    npm run check:voice     # spoken moves, including real mishearings
    npm run check:share     # shared links: what they say (add -- --say to read it all), their tags, their previews, and that nothing personal is counted (build first)
    npm run check:sounds    # level, length and distinctness of every sound effect
    npm run build           # types and production build
    npm run check:lessons   # every lesson solution against Stockfish
    npm run check:drills    # every endgame drill against a tablebase
    npm run check:lines     # opening lines and classic games are legal
    node scripts/check-variants.mjs 0   # 0 to 5: rules against published move counts

`npm run data:puzzles` and `npm run data:openings` rebuild the data files from Lichess's open database.

## Contributing

If the site saved you a subscription, a star is a lovely way to say so. Reports, ideas and pull requests are all welcome: start with [CONTRIBUTING.md](CONTRIBUTING.md), or [open an issue](https://github.com/Avilash2001/avilash-chess/issues/new/choose). You can also [buy me a coffee](https://buymeacoffee.com/avilashghop). It unlocks nothing, because nothing is locked.

## Licences

Queenfall is free software under the [GPL-3.0](LICENSE), like the engine it ships with.

Stockfish is GPL-3.0 (licence in `public/engine/COPYING.txt`, source at https://github.com/nmrugg/stockfish.js). Puzzles, opening names and game statistics are Lichess open data (CC0). Piece sets: statue (carved from celtic by `scripts/build-statues.mjs`, MIT), cburnett and merida (GPLv2+), chessnut (Apache 2.0), fantasy and celtic (MIT), rhosgfx (CC0). Not affiliated with Chess.com or Lichess.
