/* A 3x5 pixel font. Every glyph is five rows of three bits; the canvas modules stamp it straight into the grid. */
const G: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
  E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
  I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100',
  Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111',
  '0': '111101101101111', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110',
  '4': '101101111001001', '5': '111100110001110', '6': '011100111101111', '7': '111001010010010',
  '8': '111101111101111', '9': '111101111001110',
  '.': '000000000000010', ',': '000000000010100', '!': '010010010000010', '?': '110001010000010',
  '-': '000000111000000', _: '000000000000111', '>': '100010001010100', '/': '001001010100100',
  ':': '000010000010000', ' ': '000000000000000',
  '<': '001010100010001', '(': '010100100100010', ')': '010001001001010', '{': '011010110010011', '}': '110010011010110',
  ';': '000010000010100', '#': '101111101111101', '=': '000111000111000', '+': '000010111010000', '*': '000101010101000',
  "'": '010010000000000',
};

export const GLYPH_W = 4; // 3 px + 1 px spacing
export const GLYPH_H = 5;

/** One 5-bit column mask per text column (bit 0 = top row). */
export function columns(text: string): Uint8Array {
  const s = text.toUpperCase();
  const out = new Uint8Array(s.length * GLYPH_W);
  for (let i = 0; i < s.length; i++) {
    const g = G[s[i]] || G[' '];
    for (let x = 0; x < 3; x++) {
      let m = 0;
      for (let y = 0; y < GLYPH_H; y++) if (g[y * 3 + x] === '1') m |= 1 << y;
      out[i * GLYPH_W + x] = m;
    }
  }
  return out;
}

/** Calls put(col,row) for every lit pixel of `text`, scaled by `scale` cells per font pixel. */
export function stamp(text: string, col0: number, row0: number, scale: number, put: (c: number, r: number, i: number) => void) {
  const cols = columns(text);
  for (let x = 0; x < cols.length; x++) {
    const m = cols[x];
    if (!m) continue;
    for (let y = 0; y < GLYPH_H; y++) {
      if (!(m & (1 << y))) continue;
      for (let sy = 0; sy < scale; sy++) for (let sx = 0; sx < scale; sx++) put(col0 + x * scale + sx, row0 + y * scale + sy, x);
    }
  }
}

export const textCols = (text: string) => text.length * GLYPH_W - 1;
