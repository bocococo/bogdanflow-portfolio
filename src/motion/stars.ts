/* The awards' cursor: a small flock of stars, on a canvas of their own that lies over the list's rules and under
   its words. Each star follows the cursor with its own lag and its own slow circle around it, on the page's grid,
   and twinkles in its own time: a point, a small cross, a larger one and back, in the site's colours. Away from the
   awards, and on touch screens, there is nothing. */
import { fit, hash2, reduced, finePointer, PAL } from './util';
import { CELL } from './grid';

/* a small star at three sizes: the cells it fills, around its middle */
const TW: [number, number][][] = [
  [[0, 0]],
  [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]],
  [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]],
];

export function initStars() {
  const cv = document.getElementById('awstars') as HTMLCanvasElement | null, sec = document.getElementById('awards');
  if (!cv || !sec || reduced() || !finePointer()) return;
  const st = fit(cv), ctx = st.ctx, C = CELL, S = C - 1;
  const HOT = [PAL.c2, PAL.c3, PAL.c4, PAL.sig, '#8fb6ff', PAL.ink];
  let mx = -1, my = -1, has = false, bx = -1, by = 0, a = 0;
  addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; has = e.pointerType !== 'touch'; }, { passive: true });
  document.addEventListener('pointerleave', () => (has = false));
  /* the flock: where each star is now (viewport x, page y); a few stay close to the cursor, the rest range wider */
  const F = Array.from({ length: 20 }, (_, i) => ({ x: 0, y: 0, k: 0.04 + hash2(i, 3) * 0.12, r: i < 6 ? 6 + hash2(i, 7) * 30 : 44 + hash2(i, 7) * 110, w: (0.25 + hash2(i, 11) * 0.55) * (i % 2 ? 1 : -1), p: hash2(i, 5) * 6.28, c: i % HOT.length }));

  function paint(now: number) {
    const W = st.w, H = st.h, t = now / 1000;
    ctx.clearRect(0, 0, W, H);
    if (!W) return;
    const r = cv!.getBoundingClientRect(), px = r.left + scrollX, py = r.top + scrollY; /* the canvas's corner on the page */
    const sr = sec!.getBoundingClientRect(), over = has && mx >= sr.left && mx <= sr.right && my >= sr.top && my <= sr.bottom;
    if (over) { if (bx < 0) { bx = mx; by = my + scrollY; F.forEach((f) => { f.x = bx; f.y = by; }); } bx += (mx - bx) * 0.25; by += (my + scrollY - by) * 0.25; }
    a += ((over ? 1 : 0) - a) * 0.12;
    if (a < 0.02 || bx < 0) { if (!over) bx = -1; return; }
    for (const f of F) {
      const ang = f.p + t * f.w, tx = bx + Math.cos(ang) * f.r, ty = by + Math.sin(ang) * f.r * 0.75;
      f.x += (tx - f.x) * f.k; f.y += (ty - f.y) * f.k;
      const ph = (t * (0.45 + f.k * 5) + f.p) % 1, size = ph < 0.22 ? 2 : ph < 0.55 ? 1 : 0;
      const cx = Math.round((f.x + scrollX) / C), cy = Math.round(f.y / C);
      ctx.globalAlpha = a * (size ? 1 : 0.7);
      ctx.fillStyle = HOT[(f.c + Math.floor(t * 0.4 + f.p)) % HOT.length];
      for (const [ox, oy] of TW[size]) ctx.fillRect((cx + ox) * C - px, (cy + oy) * C - py, S, S);
    }
    ctx.globalAlpha = 1;
  }
  const loop = (now: number) => { if (st.on && st.w && !document.hidden) paint(now); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
