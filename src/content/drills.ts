export interface Drill { id: string; name: string; fen: string; goal: 'win' | 'draw'; tip: string; level: 1 | 2 | 3 | 4 }
export const DRILLS: Drill[] = [
  { id: 'ladder', name: 'Two rooks', fen: '8/8/3k4/8/8/8/8/R3K2R w - - 0 1', goal: 'win', level: 1, tip: 'One rook holds a rank while the other gives check. Climb like a ladder.' },
  { id: 'kqk', name: 'King and queen', fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', goal: 'win', level: 1, tip: 'Keep the queen a knight’s move away from the king, and beware of stalemate at the edge.' },
  { id: 'krk', name: 'King and rook', fen: '8/8/8/4k3/8/8/8/3RK3 w - - 0 1', goal: 'win', level: 1, tip: 'Shrink the box. Check when the kings face each other.' },
  { id: 'kpk', name: 'King and pawn: win it', fen: '4k3/8/8/8/4K3/8/4P3/8 w - - 0 1', goal: 'win', level: 2, tip: 'King in front of the pawn, then take the opposition.' },
  { id: 'kpkd', name: 'King and pawn: hold it', fen: '8/8/8/4k3/8/4P3/4K3/8 b - - 0 1', goal: 'draw', level: 2, tip: 'Step straight back, and meet the king face to face.' },
  { id: 'qp7', name: 'Queen against a pawn on the seventh', fen: '8/8/8/8/3K4/8/1p6/1k1Q4 b - - 0 1', goal: 'win', level: 3, tip: 'Check until the king must block its own pawn, then bring your king one step closer.' },
  { id: 'lucena', name: 'Lucena: build the bridge', fen: '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1', goal: 'win', level: 3, tip: 'Rook to the fourth rank, king out, block the last check.' },
  { id: 'philidor', name: 'Philidor: hold the draw', fen: '4k3/R7/8/4K3/4P3/8/8/1r6 b - - 0 1', goal: 'draw', level: 3, tip: 'Rook on the sixth rank until the pawn advances, then check from behind.' },
  { id: 'wrongbishop', name: 'Wrong-coloured bishop', fen: '8/8/8/4k3/7P/3B2K1/8/8 b - - 0 1', goal: 'draw', level: 3, tip: 'The bishop does not control the queening square. Run to the corner.' },
  { id: 'twobishops', name: 'Two bishops', fen: '8/8/3k4/8/8/8/8/2B1KB2 w - - 0 1', goal: 'win', level: 3, tip: 'Side by side, the bishops make a wall. Drive the king to a corner.' },
  { id: 'outside', name: 'Two extra pawns', fen: '8/5k2/6p1/8/1P4P1/5K2/7P/8 w - - 0 1', goal: 'win', level: 2, tip: 'Use the far pawn as bait and collect the other side with your king.' },
  { id: 'qvr', name: 'Queen against rook', fen: '8/8/8/3k4/3r4/8/8/3QK3 w - - 0 1', goal: 'win', level: 4, tip: 'Force the rook away from its king, then win it with a fork.' },
  { id: 'kbnk', name: 'Bishop and knight', fen: '8/8/3k4/8/8/8/8/2B1K1N1 w - - 0 1', goal: 'win', level: 4, tip: 'Mate only works in a corner the bishop controls. The hardest basic mate.' },
];
