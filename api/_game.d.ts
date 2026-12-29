export interface Sent { sans: string[]; fen?: string; result: '1-0' | '0-1' | '1/2-1/2' | '*'; end: string; me: 'w' | 'b' | null; we?: number; be?: number; /** The position the game stopped in. */ last: string }
export declare const LONGEST: number;
export declare function pack(g: { sans: string[]; fen?: string; result: string; end: string; me: 'w' | 'b' | null; we?: number; be?: number }): string | null;
export declare function unpack(text: string): Sent;
