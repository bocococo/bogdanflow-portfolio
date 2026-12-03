/* Easter eggs for the pixel field (field.ts).
   Secrets: small notes about painting, the web and code, hidden in the grid near a corner of a section. They show only
   within reach of the cursor, like paint found under the grid. `at` is the corner of the element they sit in (t/b, l/r),
   dx and dy how many cells in from it.
   Peeks: little pixel things that slide in when the cursor rests in a corner of the screen. */
import { columns, GLYPH_H } from './font';

type Thing = { text?: string; art?: string[] };
export type Secret = Thing & { sel: string; at: 'tl' | 'tr' | 'bl' | 'br'; dx: number; dy: number };
export type Peek = Thing & { at: 'tl' | 'tr' | 'bl' | 'br' };

/* a little bug: every program has one */
const BUG = ['.#...#.', '..###..', '.#####.', '#.###.#', '.#####.', '#.###.#', '..#.#..'];
/* a painter's palette with its thumb hole */
const PALETTE = ['..####..', '.#....#.', '#.#..#.#', '#......#', '#.#..##.', '.#...#..', '..###...'];
/* a brush, bristles down */
const BRUSH = ['......##', '.....###', '....###.', '...###..', '..##....', '.###....', '####....', '###.....'];
/* the save icon */
const FLOPPY = ['#######', '#.###.#', '#.###.#', '#######', '#.....#', '#.....#', '#######'];
/* the arrow everyone points with */
const ARROW = ['#.....', '##....', '###...', '####..', '#####.', '###...', '#.##..', '...##.'];

export const SECRETS: Secret[] = [
  { sel: '#hero', at: 'br', dx: 3, dy: 3, text: 'hello, world!' },
  { sel: '#work', at: 'tr', dx: 0, dy: 2, text: 'ctrl+s' },
  { sel: '#about', at: 'br', dx: 0, dy: 2, text: 'while(true) paint();' },
  { sel: '#awards', at: 'tr', dx: 0, dy: 3, text: '200 ok' },
  { sel: '#process', at: 'tr', dx: 3, dy: 3, art: ARROW },
  { sel: '#build', at: 'br', dx: 0, dy: 2, text: '</>' },
  { sel: '#words', at: 'tr', dx: 3, dy: 3, text: "git commit -m 'art'" },
  { sel: '#contact', at: 'bl', dx: 3, dy: 2, text: 'vincent' },
  { sel: '.drawz', at: 'tr', dx: 3, dy: 2, art: BRUSH },
  { sel: '.fbar', at: 'tr', dx: 3, dy: -6, text: '#146ef5' },
];

export const PEEKS: Peek[] = [
  { at: 'tl', art: BUG },
  { at: 'bl', art: PALETTE },
  { at: 'br', art: FLOPPY },
];

/** The lit cells of a secret or peek as [column, row] pairs, with its size in cells. */
export function bitmapOf(t: Thing): { px: [number, number][]; w: number; h: number } {
  const px: [number, number][] = [];
  if (t.art) {
    t.art.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') px.push([i, j]); }));
    return { px, w: t.art[0].length, h: t.art.length };
  }
  const cols = columns(t.text || '');
  cols.forEach((m, i) => { for (let j = 0; j < GLYPH_H; j++) if (m & (1 << j)) px.push([i, j]); });
  return { px, w: cols.length, h: GLYPH_H };
}
