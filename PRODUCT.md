# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Anyone who wants to play, train at or learn chess, from people who do not yet know how the pieces move to strong club players. They arrive on phones, tablets and desktops, often through a friend's invite link. The site must feel like it belongs to whoever opened it, not to its maker.

## Product Purpose
Queenfall is a complete chess site for playing, training and learning with nothing behind a paywall and no daily limits. Success is a visitor starting a game, puzzle, lesson or review within seconds, without signing up.

## Positioning
Everything that other chess sites sell as a subscription (unlimited reviews, puzzles, coach, insights) is free here, because the engine and training run on the visitor's own device.

## Operating Context
Short daily sessions (the daily climb, a review, a lesson), longer sit-down games against bots or a friend by link, and post-game analysis. The board is the working object on most screens.

## Capabilities and Constraints
- Play (17 bots, custom strength, coach, friends by link, 8 variants, same device), puzzles, lessons, drills, openings, analysis, game review, import, insights, progress. No existing feature may be removed.
- Moves can be spoken in any game. This is off by default, uses the browser's own speech recognition, and says plainly that the browser may send the sound to its maker.
- A notation school teaches newcomers to read moves, and moves are explained in words wherever a move list appears. Beginners are a primary audience.
- Every feature works without an account, except the friends list, which needs to know who is who. Guests' progress is stored in their own browser.
- An account is optional (email and password). It adds safe storage and sync across devices, and friends: requests by username, who is online, notifications and direct challenges. A public profile, off by default, opens ratings and games to anybody with the link, and lets friends of both players watch a live game. Playing a friend by link never needs one. Prompts appear only where something is worth saving and can always be dismissed.
- Static React app on Vercel; accounts and synced progress live in Supabase. The site must keep working when Supabase is unreachable.
- Friend games connect browsers directly through PeerJS. When their networks do not allow it, the site's Supabase project passes the messages on, for guests as well.

## Brand Commitments
- Name: Queenfall, one word, capital Q only. Giving up your queen to win is the most famous move in chess, and here the beaten pieces really do fall.
- The user asked for a clean, modern, elegant and luxurious feel, and chose a black record-sleeve look with living, enchanted pieces across the whole site. The magic is original: no names, characters or imagery from existing franchises.
- Voice: dry, warm, first-person jokes with an off switch in Settings ("Attitude").
- No greeting, title or default may name the maker.

## Evidence on Hand
Stockfish 19, 36,889 Lichess puzzles, 3,865 named openings, 26 lessons, 13 drills, 29 synthesised sounds, six open-licensed piece sets in `public/pieces`. No testimonials, user counts or press exist; do not invent any.

## Product Principles
1. The board comes first; everything else serves it.
2. Never block play with an account, a prompt or a wait.
3. Say plainly where progress is stored.
4. Any viewport, any input: nothing is desktop-only.

## Accessibility & Inclusion
Keyboard and screen-reader labels already present must be kept. Respect reduced motion. Text and controls meet WCAG AA in both themes.
