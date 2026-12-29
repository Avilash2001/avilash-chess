// Who there is to play against. Only facts live here, so that the build and the checks can read them too. How they think is in src/lib/bots.ts.
export interface Bot { id: string; name: string; elo: number; line: string; book: number; /** What it says next to its name, when that is not its strength. Ratings are always worked out from `elo`. */ shown?: string; style?: 'attack' | 'trade' | 'pawn' | 'squeeze' }
export const BOTS: Bot[] = [
  { id: 'pip', name: 'Pip', elo: 250, line: 'Just learned how the horse moves. Very excited about it.', book: 0 },
  { id: 'juno', name: 'Juno', elo: 400, line: 'Grabs anything that is not nailed down.', book: 0, style: 'trade' },
  { id: 'moss', name: 'Moss', elo: 550, line: 'Pushes pawns and hopes for the best.', book: 0, style: 'pawn' },
  { id: 'teodor', name: 'Teodor', elo: 700, line: 'Knows one trap. Will try it every game.', book: 2, style: 'attack' },
  { id: 'wren', name: 'Wren', elo: 850, line: 'Careful in the opening, dizzy in the middlegame.', book: 6 },
  { id: 'bao', name: 'Bao', elo: 1000, line: 'Plays in the park on Sundays and rarely hangs a queen.', book: 6 },
  { id: 'ines', name: 'Inés', elo: 1150, line: 'Throws everything at your king.', book: 8, style: 'attack' },
  { id: 'halvard', name: 'Halvard', elo: 1300, line: 'Solid, patient, happy to trade into an endgame.', book: 8, style: 'trade' },
  { id: 'saffi', name: 'Saffi', elo: 1450, line: 'Club regular. Punishes loose pieces.', book: 10 },
  { id: 'okoro', name: 'Okoro', elo: 1600, line: 'Sees two moves further than you would like.', book: 12 },
  { id: 'marguerite', name: 'Marguerite', elo: 1800, line: 'Has a reply prepared for that opening.', book: 14 },
  { id: 'dmitar', name: 'Dmitar', elo: 2000, line: 'Turns small advantages into long afternoons.', book: 16 },
  { id: 'yuki', name: 'Yuki', elo: 2200, line: 'Master strength. Calm until it is too late.', book: 18 },
  { id: 'castellan', name: 'The Castellan', elo: 2500, line: 'Nothing gets through.', book: 20 },
  { id: 'vesper', name: 'Vesper', elo: 2800, line: 'Plays as if the answer key were open.', book: 20 },
  { id: 'meridian', name: 'Meridian', elo: 3200, line: 'The engine with the limiter off. Good luck.', book: 0 },
  { id: 'twig', name: 'Twig', elo: 2900, shown: '11 cm', line: 'A houseplant. It is not in any hurry.', book: 0, style: 'squeeze' },
];
