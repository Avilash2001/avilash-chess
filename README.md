# Open File (Avilash's Chess)

**Live at https://avilash-chess.vercel.app**

A chess site for playing, training and learning, with nothing behind a paywall. No accounts, no server, no daily limits. Everything runs in the browser.

## What is in it

- **Play**: 16 bots from 250 to 3200, any custom strength, clocks, premoves, takebacks, hints, draw offers, ratings per time control
- **Coach**: a full game with a comment on every move, blunder warnings and hints, optionally read aloud
- **Friends**: send a link and play, with clocks, chat, takebacks, draw offers and rematches
- **Variants**: Chess960, Crazyhouse, Three-check, King of the Hill, Atomic, Antichess, Horde, Fog of War (bot, friend or same device)
- **Puzzles**: 36,889 rated puzzles, 40+ themes, daily puzzle, Rush, Battle by link, last piece standing, and a deck made from your own mistakes
- **Learn**: 26 interactive lessons, 13 endgame drills, board vision, guess-the-move with classic games
- **Openings**: explorer, 3,865 named openings, repertoire trainer with spaced repetition, your own saved lines
- **Analysis**: Stockfish 19 with up to five lines, variations, notes, threats, board editor, PGN and FEN
- **Game review**: accuracy, move labels, explanations, evaluation graph, estimated strength, retry your mistakes
- **Import**: Chess.com, Lichess or PGN
- **Insights and progress**: accuracy by phase, openings, time pressure, goal tracking, streaks, milestones

- **Sound**: 29 original effects in three packs (wood, marble, arcade), all synthesised in the browser, with a soundboard in Settings
- **Attitude**: bots that talk back and a website with opinions. There is an off switch in Settings

## Run it

    npm install
    npm run dev

Then open http://localhost:5173.

## Deploying

The Vercel project is connected to this repository, so every push to `main` goes live on its own. Pushes to other branches get their own preview link. To add a domain, open the project in Vercel and go to Settings, Domains.

## Good to know

- Progress is stored in the browser (localStorage and IndexedDB). Use Settings, Download backup to move devices.
- Friend games connect the two browsers directly through [PeerJS](https://peerjs.com). Its free public broker makes the introduction, so there is no server to run. A few strict company or mobile networks block this kind of connection. Moves are checked by both browsers, but nothing stops a friend from using an engine.
- Bot ratings are approximate.

## Checks

    npm run check:sounds    # level, length and distinctness of every sound effect
    npm run build           # types and production build
    npm run check:lessons   # every lesson solution against Stockfish
    npm run check:drills    # every endgame drill against a tablebase
    npm run check:lines     # opening lines and classic games are legal
    node scripts/check-variants.mjs 0   # 0 to 5: rules against published move counts

`npm run data:puzzles` and `npm run data:openings` rebuild the data files from Lichess's open database.

## Licences

Stockfish is GPL-3.0 (licence in `public/engine/COPYING.txt`, source at https://github.com/nmrugg/stockfish.js). Puzzles, opening names and game statistics are Lichess open data (CC0). Piece sets: cburnett and merida (GPLv2+), chessnut (Apache 2.0), fantasy and celtic (MIT), rhosgfx (CC0). Not affiliated with Chess.com or Lichess.
