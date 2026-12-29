// Portraits cut from the same cloth as the statue: a piece raised in fine lines, with eyes that say who it is.
type Piece = 'P' | 'B' | 'N' | 'R' | 'Q' | 'K' | 'plant'; type Look = 'tiny' | 'wide' | 'round' | 'greedy' | 'sleepy' | 'sly' | 'fierce' | 'dizzy' | 'narrow' | 'closed' | 'slit' | 'glow' | 'monocle';
// Where each piece begins and ends on fifteen lines, in 24ths of the picture. Traced from the Statues set.
const BUST: Record<Piece, number[][]> = {
  P: [[10.5, 13.4], [7.1, 16.7], [5.5, 18.2], [4.7, 19.1], [4.2, 19.6], [4.1, 19.5], [4.7, 18.9], [5.7, 17.9], [5.6, 18], [4.7, 19], [5.1, 18.5], [6.5, 16.9], [7.5, 15.7], [6.9, 16.4], [6, 17.4]],
  B: [[9, 15.3], [8.3, 15.9], [7, 16.2], [5.1, 15.8, 16.6, 18.9], [4, 15.1, 15.9, 20.1], [3.4, 14.4, 15.2, 20.9], [3, 13.8, 14.5, 21.3], [2.9, 13.1, 13.8, 21.3], [3.1, 21.1], [3.4, 20.8], [4.1, 20.1], [4.9, 19.3], [6.1, 18.1], [6.5, 17.4], [6.5, 17.4]],
  N: [[7.1, 8.9, 9.3, 11.5], [7, 13.3], [6.1, 16.4], [5.3, 17.8], [4.7, 19.5], [4.1, 20.1], [3.3, 21.3], [2.4, 21.5], [1.2, 21.6], [0.8, 8, 10.4, 21.8], [1.9, 5.7, 9.2, 21.9], [8.3, 22], [7.7, 21.9], [8, 21.5], [5.4, 23]],
  R: [[1, 6.5, 8.9, 15.3, 17.8, 23], [1, 23], [1.3, 22.9], [1.5, 22.8], [1.2, 22.9], [3.3, 21.3], [4.8, 19.7], [4.8, 19.5], [5, 19.4], [5.1, 19.2], [5.3, 19], [5.4, 19], [5.4, 19], [4.9, 19.6], [1.6, 22.9]],
  Q: [[6, 9.8, 13.8, 17.8], [0.6, 3.2, 5.7, 10.1, 13.6, 17.9, 20.5, 23.4], [0.6, 3.8, 7, 9.6, 13.9, 16.8, 20, 23.4], [0.6, 4, 7.1, 10, 13.4, 16.5, 19.6, 23.4], [1.5, 4.8, 7.3, 10.4, 12.8, 16.3, 18.6, 22], [2, 5.6, 7.3, 11, 12.2, 16.1, 17.7, 21.4], [2.4, 6.5, 7.2, 16.2, 16.6, 20.9], [2.8, 20.5], [3.1, 20.1], [3.5, 19.8], [5, 18.3], [5.4, 18.2], [4.8, 18.9], [2.1, 21.6], [1.9, 21.8]],
  K: [[9.7, 14.6], [6.8, 17.4], [6.7, 17.5], [9.7, 14.5], [0.8, 5.4, 9.7, 14.5, 19.2, 23.2], [0.6, 23.4], [0.6, 23.4], [0.8, 23.2], [1.4, 22.8], [2.5, 21.6], [3.1, 20.7], [3.3, 20.8], [4.9, 19.3], [5, 19.4], [4.5, 20.2]],
  plant: [[3.4, 7.4, 16.2, 20.2], [2.2, 9.4, 14.2, 21.4], [2.6, 10.6, 13, 21], [4.6, 11.2, 12.4, 19], [8.4, 15.2], [11, 12.8], [11, 12.8], [4, 19.8], [4, 19.8], [5.2, 18.6], [5.4, 18.4], [5.7, 18.1], [6, 17.8], [6.4, 17.4], [6.9, 16.9]],
};
/** Eye centres: left, right and height. The knight stands side on, so it only shows one. */
const FACE: Record<Piece, [number, number | null, number]> = { P: [8.9, 15, 8.4], B: [8.4, 15.9, 14.2], N: [9.3, null, 7.6], R: [8.7, 15.5, 11.8], Q: [8.4, 15.2, 14], K: [8.4, 15.8, 12.4], plant: [9.9, 13.9, 18.6] };
const WHO: Record<string, [Piece, Look]> = { Pip: ['P', 'wide'], Juno: ['P', 'greedy'], Moss: ['P', 'sleepy'], Teodor: ['B', 'sly'], Wren: ['N', 'dizzy'], Bao: ['R', 'round'], Inés: ['N', 'fierce'], Halvard: ['R', 'sleepy'], Saffi: ['B', 'narrow'], Okoro: ['Q', 'round'], Marguerite: ['Q', 'monocle'], Dmitar: ['R', 'narrow'], Yuki: ['B', 'closed'], 'The Castellan': ['R', 'slit'], Vesper: ['K', 'sly'], Meridian: ['K', 'glow'], Twig: ['plant', 'tiny'], Coach: ['K', 'monocle'] };
const PIECES: Piece[] = ['P', 'N', 'B', 'R', 'Q'], LOOKS: Look[] = ['round', 'sleepy', 'narrow', 'closed', 'wide'], VOID = '#0a0a0b';
function Eye({ look, x, y, right }: { look: Look; x: number; y: number; right: boolean }) {
  const s = right ? -1 : 1, ball = (r: number, px = 0, py = 0, p = r * 0.42) => <><circle cx={x} cy={y} r={r} fill="currentColor" /><circle cx={x + px} cy={y + py} r={p} fill={VOID} /></>, stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.15, strokeLinecap: 'round' as const };
  switch (look) {
    case 'tiny': return <circle cx={x} cy={y} r="1.05" fill="currentColor" />;
    case 'wide': return ball(2.5, 0.3, -0.5, 1.05);
    case 'round': return ball(1.9);
    case 'greedy': return ball(2.3, 1, 0.9, 0.95);
    case 'sleepy': return <><path d={`M${x - 2.1} ${y}h4.2a2.1 2.1 0 0 1-4.2 0z`} fill="currentColor" /><circle cx={x} cy={y + 0.8} r=".7" fill={VOID} /></>;
    case 'sly': return <><path d={`M${x - 2.2 * s} ${y - 0.9}L${x + 2.2 * s} ${y + 0.7}Q${x} ${y + 2.4} ${x - 2.2 * s} ${y - 0.9}z`} fill="currentColor" /><circle cx={x + 0.4 * s} cy={y + 0.75} r=".6" fill={VOID} /></>;
    case 'fierce': return <path d={`M${x - 2.4 * s} ${y - 1.7}L${x + 2.3 * s} ${y + 0.9}L${x - 1.4 * s} ${y + 1.5}z`} fill="currentColor" />;
    case 'dizzy': return <path d={`M${x} ${y}c.5-.7 1.5 0 1 .9c-.7 1.1-2.5.6-2.5-.9c0-1.9 2.2-2.7 3.6-1.5c1.5 1.3 1.1 3.5-.4 4.3`} {...stroke} strokeWidth={0.85} />;
    case 'narrow': return <path d={`M${x - 2.1} ${y}h4.2`} {...stroke} strokeWidth={1.5} />;
    case 'closed': return <path d={`M${x - 2} ${y - 0.4}q2 2 4 0`} {...stroke} />;
    case 'slit': return null;
    case 'glow': return <circle cx={x} cy={y} r="1.9" fill="currentColor" />;
    case 'monocle': return right ? <>{ball(1.5)}<circle cx={x} cy={y} r="3" {...stroke} strokeWidth={0.75} /><path d={`M${x + 2.4} ${y + 1.9}q1.2 2 .6 4.6`} {...stroke} strokeWidth={0.6} /></> : ball(1.5);
  }
}
/** Bots look back in yellow. People get plain white eyes, chosen by their name so they always keep the same face. */
export function Avatar({ name }: { name: string }) {
  let h = 7; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0; const known = WHO[name], bot = !!known || name.startsWith('Engine ') || name === 'Computer', [piece, look]: [Piece, Look] = known ?? (bot ? ['Q', 'glow'] : [PIECES[h % PIECES.length], LOOKS[(h >> 5) % LOOKS.length]]), [l, r, y] = FACE[piece], bed = look === 'slit' ? null : look === 'monocle' ? 3.1 : look === 'tiny' ? 1.9 : look === 'wide' || look === 'fierce' ? 3 : 2.7;
  return <svg className="avatar" viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" fill={VOID} />
    <path d={BUST[piece].map((_, i) => `M0 ${(2 + i * 1.55).toFixed(2)}h24`).join('')} stroke="#3a3b41" strokeWidth=".4" />
    <path d={BUST[piece].flatMap((row, i) => { const b = 2 + i * 1.55, t = b - 1.05, out: string[] = []; for (let k = 0; k < row.length; k += 2) { const [a, z] = [row[k], row[k + 1]]; out.push(`M${(a - 0.5).toFixed(1)} ${b.toFixed(2)}Q${a} ${b.toFixed(2)} ${(a + 0.5).toFixed(1)} ${t.toFixed(2)}H${(z - 0.5).toFixed(1)}Q${z} ${b.toFixed(2)} ${(z + 0.5).toFixed(1)} ${b.toFixed(2)}`); } return out; }).join('')} fill="none" stroke="#f1f1f0" strokeWidth=".62" />
    <g className="eyes" style={{ color: bot ? '#e9c22e' : '#f1f1f0', animationDelay: `${-(h % 70) / 10}s` }}>{bed && <><circle cx={l} cy={y} r={bed} fill={VOID} />{r !== null && <circle cx={r} cy={y} r={bed} fill={VOID} />}</>}{look === 'slit' ? <><rect x="5.6" y={y - 1.9} width="13" height="3.8" fill={VOID} /><rect x="6.8" y={y - 0.6} width="10.6" height="1.3" fill="currentColor" /></> : <><Eye look={look} x={l} y={y} right={false} />{r !== null && <Eye look={look} x={r} y={y} right />}</>}</g></svg>;
}
