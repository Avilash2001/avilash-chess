// The bot game somebody left in the middle. Kept apart from the board, so the home page can ask about it without loading one.
import { local } from './keep';
export interface Setup { bot: string; elo?: number; color: 'w' | 'b'; tc: string; coach: boolean; help: { takeback: boolean; hints: boolean; bar: boolean; threats: boolean }; fen?: string; sans?: string[]; clock?: { w: number; b: number } }
const SAVE = 'of-active';
export const activeGame = (): Setup | null => { try { return JSON.parse(local.getItem(SAVE) || 'null'); } catch { return null; } };
export const keepGame = (s: Setup) => { local.setItem(SAVE, JSON.stringify(s)); }, dropGame = () => local.removeItem(SAVE);
/** A game that needs no choices: you have White, there is no clock, and it counts. */
export const straight = (bot: string): Setup => ({ bot, color: 'w', tc: '0+0', coach: false, help: { takeback: false, hints: false, bar: false, threats: false } });
