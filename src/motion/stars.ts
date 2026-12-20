/* The awards' stars, on a canvas of their own that lies over the list's rules and under its words.
   - Small stars are scattered over the section on the page's grid. Each twinkles in its own time: a point, a small
     cross, a larger one and back. Near the cursor they light up in the site's colours.
   - The cursor is a five-pointed star that glides after it; every 2.4s the next colour sweeps across it.
   - A handful of small stars follow the big one, each with its own lag and its own slow circle around it. */
import { fit, hash2, reduced, finePointer, PAL } from './util';
import { CELL } from './grid';

/* a regular five-pointed star on the grid, 17 cells wide and 15 high */
const STAR = [
  '........#........', '........#........', '.......###.......', '.......###.......', '......#####......',
  '.###############.', '..#############..', '...###########...', '....#########....', '.....#######.....',
  '.....#######.....', '....#########....', '....###...###....', '...###.....###...', '...##.......##...',
];
/* a small star at three sizes: the cells it fills, around its middle */
const TW: [number, number][][] = [
  [[0, 0]],
  [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]],
  [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]],
];
const LAT = 11, DIM = ['#241a52', '#2f2370', '#3d2f8f']; /* one star at most in every LAT x LAT cells; its tones at rest */

export function initStars() {
  const cv = document.getElementById('awstars') as HTMLCanvasElement | null, sec = document.getElementById('awards');
  if (!cv || !sec) return;
  const st = fit(cv), ctx = st.ctx, C = CELL, S = C - 1, still = reduced(), fine = finePointer();
  const HOT = [PAL.c2, PAL.c3, PAL.c4, PAL.sig, '#8fb6ff', PAL.ink];
  const wreath = document.getElementById('trophy');
  let mx = -1, my = -1, has = false, bx = -1, by = 0, a = 0;
  if (fine) {
    addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; has = e.pointerType !== 'touch'; }, { passive: true });
    document.addEventListener('pointerleave', () => (has = false));
  }
  /* the followers: where each is now (viewport x, page y) */
  const F = Array.from({ length: 12 }, (_, i) => ({ x: 0, y: 0, k: 0.035 + hash2(i, 3) * 0.09, r: 46 + hash2(i, 7) * 120, w: (0.25 + hash2(i, 11) * 0.5) * (i % 2 ? 1 : -1), p: hash2(i, 5) * 6.28, c: i % HOT.length }));

  function paint(now: number) {
    const W = st.w, H = st.h, t = now / 1000;
    ctx.clearRect(0, 0, W, H);
    if (!W) return;
    const r = cv!.getBoundingClientRect(), px = r.left + scrollX, py = r.top + scrollY; /* the canvas's corner on the page */
    const sr = sec!.getBoundingClientRect(), over = fine && has && mx >= sr.left && mx <= sr.right && my >= sr.top && my <= sr.bottom;
    const cell = (cx: number, cy: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(cx * C - px, cy * C - py, S, S); };
    const mcx = (mx + scrollX) / C, mcy = (my + scrollY) / C;
    /* none behind the wreath: a round patch around its middle is left clear */
    const wr = wreath?.getBoundingClientRect(), wx = wr ? (wr.left + wr.width / 2 + scrollX) / C : -999, wy = wr ? (wr.top + scrollY) / C + 22 : -999;
    /* the scattered stars */
    const x0 = Math.floor(px / C / LAT), x1 = Math.floor((px + W) / C / LAT), y0 = Math.floor(py / C / LAT), y1 = Math.floor((py + H) / C / LAT);
    for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
      const h = hash2(gx * 1.3 + 9, gy * 2.1 + 4);
      if (h > 0.46) continue;
      const cx = gx * LAT + 2 + Math.floor(hash2(gx, gy) * (LAT - 4)), cy = gy * LAT + 2 + Math.floor(hash2(gy + 31, gx) * (LAT - 4));
      /* its own slow beat: mostly a point, now and then it opens and closes */
      const ph = still ? 0.2 : (t * (0.22 + h * 0.5) + h * 40) % 1, beat = ph < 0.16 ? 1 : ph < 0.3 ? 2 : ph < 0.44 ? 1 : 0;
      if (Math.hypot(cx - wx, cy - wy) < 25) continue;
      const d = over ? Math.hypot(cx - mcx, cy - mcy) : 99, near = d < 26 ? 1 - d / 26 : 0;
      const size = Math.min(2, beat + (near > 0.55 ? 1 : 0)), tone = near > 0.12 ? HOT[Math.floor(h * 97) % HOT.length] : DIM[Math.min(2, beat)];
      ctx.globalAlpha = near > 0.12 ? 0.45 + near * 0.55 : 1;
      for (const [ox, oy] of TW[size]) cell(cx + ox, cy + oy, tone);
    }
    ctx.globalAlpha = 1;
    if (!fine || still) return;
    /* the big star glides after the cursor and fades in and out */
    if (over) { if (bx < 0) { bx = mx; by = my + scrollY; F.forEach((f) => { f.x = bx; f.y = by; }); } bx += (mx - bx) * 0.2; by += (my + scrollY - by) * 0.2; }
    a += ((over ? 1 : 0) - a) * 0.12;
    if (a < 0.02 || bx < 0) { if (!over) bx = -1; return; }
    /* the followers, behind the big one */
    for (const f of F) {
      const ang = f.p + t * f.w, tx = bx + Math.cos(ang) * f.r, ty = by + Math.sin(ang) * f.r * 0.7;
      f.x += (tx - f.x) * f.k; f.y += (ty - f.y) * f.k;
      const ph = (t * (0.5 + f.k * 6) + f.p) % 1, size = ph < 0.25 ? 2 : ph < 0.6 ? 1 : 0;
      const cx = Math.round((f.x + scrollX) / C), cy = Math.round(f.y / C);
      ctx.globalAlpha = a * (size ? 1 : 0.7);
      for (const [ox, oy] of TW[size]) cell(cx + ox, cy + oy, HOT[(f.c + Math.floor(t * 0.4 + f.p)) % HOT.length]);
    }
    const P = 2.4, k = Math.floor(t / P), sweep = Math.max(0, Math.min(1, (t % P) - (P - 1))), dir = k % 4, sw = STAR[0].length - 1, sh = STAR.length - 1;
    const from = HOT[k % HOT.length], to = HOT[(k + 1) % HOT.length];
    const c0 = Math.round((bx + scrollX) / C - (sw + 1) / 2), r0 = Math.round(by / C - (sh + 1) / 2);
    for (let j = 0; j <= sh; j++) for (let i = 0; i <= sw; i++) {
      if (STAR[j][i] !== '#') continue;
      const x = i / sw, y = j / sh, p = (dir === 0 ? x : dir === 1 ? y : dir === 2 ? 1 - x : (x + y) / 2) + (hash2(i + k, j) - 0.5) * 0.14;
      const q = Math.max(0, Math.min(1, (sweep * 1.3 - 0.15 - p) / 0.12));
      if (q < 1) { ctx.globalAlpha = a; cell(c0 + i, r0 + j, from); }
      if (q > 0) { ctx.globalAlpha = a * q; cell(c0 + i, r0 + j, to); }
    }
    ctx.globalAlpha = 1;
  }

  if (still) { const once = () => paint(0); new ResizeObserver(once).observe(cv); addEventListener('scroll', once, { passive: true }); once(); return; }
  const loop = (now: number) => { if (st.on && st.w && !document.hidden) paint(now); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
