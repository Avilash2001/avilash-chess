# Design: Black Sleeve, enchanted

A matte black record sleeve with fine white lines and one yellow, in which the chess pieces are alive. The frame is severe so the magic can be strange. Tokens live at the top of `src/styles.css`.

- **Yellow is a promise.** `--accent` fills only what can be acted on; `--mark` (its readable twin in the light theme) draws what is alive or current. Nothing decorative is yellow.
- **Lines, not boxes.** Sections are ruled with a hairline above. Tiles share borders. No shadows, no rounded cards; corners are 2px at most.
- **Type.** Michroma for headings and large numbers, sentence case. Archivo (slightly widened) for everything else. Nothing below 12px outside the board.
- **Notation colours** (`--c-*`) always mean the same thing: blue piece, red takes, yellow square, green promotion, white check, grey origin.
- **The magic.** `src/lib/magic.ts` (board effects, sparks, page curtain), `src/components/Statue.tsx` (the line statue, one piece per section, reacting through `src/lib/omen.ts`).
  - Effects sit in front of the page and never mask it, delay input or catch clicks. A clip on real controls makes them unpressable while it runs.
  - Everything stops with Settings, Enchantment, with piece animation off, or with reduced motion.
- **Layout.** Rail above 1180px, icons to 760px, bottom bar below. Pages with a board drop the phone header so the board stays in view. Boards are a multiple of 8px wide so squares stay crisp.
- **Themes.** Dark is the sleeve; light is its negative. Text meets WCAG AA in both.
