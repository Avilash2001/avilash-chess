# Helping with Queenfall

Thank you for being here. Queenfall is a chess site with nothing behind a paywall, and it gets better when people who use it change it. You do not need to be good at chess. You do not need to be an expert at code either.

## Ways to help

- **Star the repository.** It costs nothing and it helps other people find the site.
- **Report a problem.** [Open an issue](https://github.com/Avilash2001/avilash-chess/issues/new/choose) and fill in the short form.
- **Suggest something.** There is a form for ideas too.
- **Fix the chess.** A lesson that confuses, a puzzle hint that misleads, a bot line that is not funny. These are the most useful reports of all.
- **Send code.** Read on.

## Getting it running

You need Node 22.18 or newer.

    git clone https://github.com/Avilash2001/avilash-chess.git
    cd avilash-chess
    npm install
    npm run dev

Open http://localhost:5173. That is all. There is no database to set up and there are no keys to ask for: everything except accounts runs in the browser.

**Please do not create test accounts on the live service while developing.** To work on accounts, make a free [Supabase](https://supabase.com) project, run the files in `supabase/migrations` in its SQL editor, and put its address and publishable key in a `.env.local` file as `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY`.

## Finding your way around

| Where | What |
| --- | --- |
| `src/pages` | One file per section of the site |
| `src/components` | The board, the statue, portraits, shared controls |
| `src/content` | Lessons, drills, openings, the notation school, and what each page says about itself |
| `src/lib` | The engine, reviews, variants, sounds, sync, enchantments, sass |
| `scripts` | Checks, and the tools that make data, pieces and preview pictures |
| `api` | Preview pictures for shared puzzles and positions |
| `PRODUCT.md`, `DESIGN.md` | What the site is for, and the rules its look follows |

## Before you send a pull request

1. For anything bigger than a small fix, open an issue first, so nobody's evening is wasted.
2. Keep one pull request to one change.
3. Run the checks that touch your change:

       npm run build           # types, production build, search and preview tags
       npm run check:sync      # account syncing
       npm run check:relay     # friend games when the networks are in the way
       npm run check:friends   # friends and challenges (needs a local Supabase)
       npm run check:daily     # the daily climb
       npm run check:notation  # notation school and the plain-English translator
       npm run check:voice     # spoken moves
       npm run check:share     # shared links and their previews (build first)
       npm run check:lines     # openings and classic games are legal
       npm run check:lessons   # lesson solutions against Stockfish (slower)
       npm run check:drills    # endgame drills against a tablebase (needs a connection)

4. Look at your change on a narrow phone screen and in the light theme.
5. If you added a page, add it to `src/content/pages.ts` and run `node scripts/build-cards.mjs <card>` to draw its link preview.

## The few things that will not change

- Nothing goes behind a paywall, a limit or a compulsory account.
- No ads and no trackers. The site may count what happens on it, never who did it: see "Good to know" in the README.
- The site keeps working when the account service does not.
- The board comes first. Effects never delay a move or block a click, and they can always be switched off.
- Jokes about paywalls stay truthful. Jokes about people are not welcome.

## Licence

By contributing you agree that your work is shared under the project's [GPL-3.0 licence](LICENSE). Only add pieces, sounds, puzzles or text that you made or that may be shared under a compatible licence, and say where they came from.

Please also read the [code of conduct](CODE_OF_CONDUCT.md). It is short.
