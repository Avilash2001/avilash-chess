import { san, sqName } from './variant.ts';
import type { VMove, VState } from './variant.ts';
import type { Option } from './voice.ts';
/** The moves of a variant game that can be said out loud. Pieces from the pocket are still placed by hand. */
export const spoken = (s: VState, legal: VMove[], to: (m: VMove) => string): Option[] => legal.filter(m => !m.drop).map(m => ({ san: san(s, m), piece: s.board[m.from].toLowerCase().replace('~', ''), from: sqName(m.from), to: to(m), captured: m.castle ? undefined : m.ep ? 'p' : s.board[m.to]?.toLowerCase().replace('~', '') || undefined, promotion: m.promo }));
