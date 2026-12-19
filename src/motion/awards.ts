/* The awards' picture: a prize amphora, the kind Athens filled with olive oil and gave to the winners of its games,
   drawn by hand in the page's own cells (one cell of the vase is one cell of the grid behind it) in the manner of the
   black-figure ones: a dark lip, handles and foot, tongues on the neck, a key pattern on the shoulder, Athena's owl
   on the belly and rays above the foot. It stands whole and the count under it reads all the awards. Resting the
   cursor on an award shows that award's number and project there, and a light runs once across the vase. */
import { fit, hash2, reduced, finePointer } from './util';
import { CELL } from './grid';

/* the outline: half the width of every row, top to bottom, in cells */
const HW = [8, 8, 6, 5, 5, 5, 5, 5, 5, 5, 8, 11, 13, 15, 16, 17, 18, 18, 18, 18, 18, 18, 18, 18, 18, 18, 18, 18, 17, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 4, 3, 3, 5, 7, 8, 8];
const ROWS = HW.length, MID = 20, COLS = MID * 2 + 1;
const HANDLE: Record<number, number[]> = { 3: [6, 7, 8, 9], 4: [10], 5: [11], 6: [11], 7: [11], 8: [11], 9: [11], 10: [10, 11] };
const KEY = ['#####.', '#...#.', '#.#.#.', '#.###.', '#.....'];
const OWL = ['#.....#', '#######', '#..#..#', '#..#..#', '#######', '.#####.', '.#.#.#.', '.#####.'];
const CLAY = { a: '#d97757', lit: '#ec9a75', low: '#b45a3c' }, GLAZE = { a: '#3a2748', lit: '#5d4673', low: '#2a1b36' }, SHINE = { 1: '#ffd9b8', 2: '#8a72a6' } as Record<number, string>;

/* what is painted on a cell: 0 nothing, 1 clay, 2 glaze */
function paintAt(x: number, y: number): number {
  const ax = Math.abs(x), h = HANDLE[y];
  if (h && h.includes(ax)) return 2;
  if (ax > HW[y]) return 0;
  if (y <= 1) return 2;                                   /* the lip */
  if (y >= 3 && y <= 8) return ax % 2 ? 1 : 2;            /* tongues on the neck */
  if (y >= 10 && y <= 12) return 2;                       /* the shoulder */
  if (y >= 14 && y <= 18) return KEY[y - 14][(((x + 18) % 6) + 6) % 6] === '#' ? 2 : 1; /* the key pattern */
  if (y >= 20 && y <= 35) { const c = Math.floor((x + 7) / 2), r = (y - 20) >> 1; return x >= -7 && x < 7 && OWL[r][c] === '#' ? 2 : 1; } /* the owl */
  if (y === 36) return ax === 2 || ax === 3 ? 2 : 1;      /* its feet */
  if (y === 37 || y === 38) return 2;
  if (y >= 39 && y <= 43) return ax % 2 ? 1 : 2;          /* rays */
  if (y >= 44) return 2;                                  /* the stem and the foot */
  return 1;
}

export function initAwards() {
  const cv = document.getElementById('trophy') as HTMLCanvasElement | null;
  const rows = [...document.querySelectorAll<HTMLElement>('.aw li[data-aw]')];
  if (!cv || !rows.length) return;
  const view = cv.parentElement!, num = view.querySelector('.awcount b'), who = view.querySelector('.awcount em');
  const N = rows.length, still = reduced(), C = CELL;
  const st = fit(cv), ctx = st.ctx;
  let lightAt = -1e9; /* when the light last set off across the vase */

  function draw(now: number) {
    const W = st.w, H = st.h;
    if (!W) return;
    /* on the page's grid: the canvas's own cells start on a grid line, wherever the page has scrolled to */
    const r = cv!.getBoundingClientRect(), ox = (C - ((r.left + scrollX) % C)) % C, oy = (C - ((r.top + scrollY) % C)) % C;
    const c0 = Math.max(0, Math.floor(((W - ox) / C - COLS) / 2)), r0 = Math.max(0, Math.floor((H - oy) / C) - ROWS);
    const tick = Math.floor(now / 300), sweep = (now - lightAt) / 9 - 30; /* the light's place along the diagonal, in cells */
    ctx.clearRect(0, 0, W, H);
    for (let y = 0; y < ROWS; y++) for (let x = -MID; x <= MID; x++) {
      const k = paintAt(x, y);
      if (!k) continue;
      const t = k === 1 ? CLAY : GLAZE, e = x / Math.max(1, HW[y]);
      let c = e < -0.5 ? t.lit : e > 0.45 ? t.low : t.a;
      if (k === 1 && !still && hash2(x + tick * 0.37, y * 1.3) < 0.02) c = CLAY.lit; /* the clay catches the light now and then */
      if (!still && Math.abs(x + MID + y * 0.6 - sweep) < 2.2) c = SHINE[k];
      ctx.fillStyle = c; ctx.fillRect(ox + (c0 + MID + x) * C, oy + (r0 + y) * C, C - 1, C - 1);
    }
  }

  const set = (m: number, name = '') => {
    if (num) num.textContent = String(m).padStart(2, '0');
    if (who) who.textContent = name;
    if (name) lightAt = performance.now();
  };
  if (finePointer()) {
    const list = rows[0].closest('.aw')!;
    rows.forEach((li, i) => {
      const on = () => set(i + 1, li.closest('.awc')?.querySelector('.awn em')?.textContent || '');
      li.addEventListener('mouseenter', on); li.addEventListener('focusin', on);
    });
    list.addEventListener('mouseleave', () => set(N)); list.addEventListener('focusout', () => set(N));
  }

  if (still) { new ResizeObserver(() => draw(performance.now())).observe(cv); addEventListener('scroll', () => draw(performance.now()), { passive: true }); return; }
  const loop = (now: number) => { if (st.on && st.w && !document.hidden) draw(now); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
