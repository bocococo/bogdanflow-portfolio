/* The awards' picture: a slender cup drawn as a thin line in the page's own cells (one cell of the cup is one cell
   of the grid behind it), with the awards stacked inside it, a layer for each, in the colour of its project: the
   first project at the bottom, the last on top. When the cup first comes into view the layers drop in one after
   another. After that it stands still. Resting the cursor on an award lights that award's layer and quiets the
   rest, and its number and project show under the cup. */
import { fit, reduced, finePointer } from './util';
import { CELL } from './grid';

/* the inside of the bowl: half its width on every row, top to bottom; the line of the cup runs one cell outside it */
const BOWL = [12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 11, 11, 11, 11, 10, 10, 10, 9, 9, 8, 8, 7, 5, 3];
const HANDLE: Record<number, number[]> = { 2: [14, 15, 16], 3: [17], 4: [17], 5: [17], 6: [17], 7: [17], 8: [17], 9: [16], 10: [15], 11: [14], 12: [13] };
const D = BOWL.length, STEM = 8, MID = 17, COLS = MID * 2 + 1, ROWS = D + 1 + STEM + 3, TOP = 6; /* a few rows of air above for the falling layers */
const COLORS = ['#146ef5', '#7b5cff', '#d97757'], SOFT = ['#3f89f7', '#917aff', '#e08e72'], LIT = ['#9cc4ff', '#c9bcff', '#f5c1a8'];
const LINE = { a: '#f2eeff', b: '#a69cca' };

/* the cup's line on a row, as the columns it covers */
function lineAt(y: number): number[] {
  const out: number[] = [];
  const both = (x: number) => { out.push(x); if (x) out.push(-x); };
  if (y < D) { both(BOWL[y] + 1); if (y > 0 && BOWL[y] < BOWL[y - 1]) for (let x = BOWL[y] + 2; x <= BOWL[y - 1]; x++) both(x); (HANDLE[y] || []).forEach(both); }
  else if (y === D) for (let x = 0; x <= BOWL[D - 1] + 1; x++) both(x);
  else if (y <= D + STEM) { both(0); if (y === D + 3 || y === D + 4) both(1); }
  else for (let x = 0; x <= [3, 6, 8][y - D - STEM - 1]; x++) both(x);
  return out;
}

export function initAwards() {
  const cv = document.getElementById('trophy') as HTMLCanvasElement | null;
  const rows = [...document.querySelectorAll<HTMLElement>('.aw li[data-aw]')];
  if (!cv || !rows.length) return;
  const view = cv.parentElement!, num = view.querySelector('.awcount b'), who = view.querySelector('.awcount em');
  const groups = (cv.dataset.groups || '').split(',').map(Number).filter(Boolean), N = rows.length, still = reduced(), C = CELL;
  const groupOf = (i: number) => { let a = 0; for (let g = 0; g < groups.length; g++) { a += groups[g]; if (i < a) return g % 3; } return 0; };
  const st = fit(cv), ctx = st.ctx, thick = D / N; /* rows of the bowl a layer takes */
  let hot = -1, glow = 0, t0 = still ? -1e9 : 1e18;
  if (!still) new IntersectionObserver((es, o) => { if (es.some((e) => e.isIntersecting)) { t0 = performance.now() + 250; o.disconnect(); } }, { threshold: 0.5 }).observe(cv);

  function draw(now: number) {
    const W = st.w, H = st.h;
    if (!W) return;
    /* on the page's grid: the canvas's own cells start on a grid line, wherever the page has scrolled to */
    const r = cv!.getBoundingClientRect(), ox = (C - ((r.left + scrollX) % C)) % C, oy = (C - ((r.top + scrollY) % C)) % C;
    const c0 = Math.max(0, Math.floor(((W - ox) / C - COLS) / 2)), r0 = Math.max(0, Math.floor((H - oy) / C) - ROWS - TOP);
    const cell = (x: number, y: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(ox + (c0 + MID + x) * C, oy + (r0 + y) * C, C - 1, C - 1); };
    glow += ((hot >= 0 ? 1 : 0) - glow) * 0.08;
    /* the layers, the first award at the bottom */
    for (let i = 0; i < N; i++) {
      const age = now - t0 - i * 130;
      if (age < 0) continue;
      const g = groupOf(i), p = Math.min(1, age / 420), y1 = D - 1 - Math.round(i * thick), y0 = D - Math.round((i + 1) * thick);
      const drop = -Math.round((1 - p) ** 2 * (y0 + TOP - 1)); /* it falls from above the rim */
      ctx.globalAlpha = i === hot ? 1 : 1 - 0.45 * glow;
      for (let y = y0; y <= y1; y++) for (let x = -BOWL[y]; x <= BOWL[y]; x++) {
        const yy = y + drop;
        if (yy < -TOP + 1) continue;
        cell(x, yy, i === hot && glow > 0.5 ? (y === y0 ? '#ffffff' : LIT[g]) : y === y0 ? SOFT[g] : COLORS[g]);
      }
    }
    ctx.globalAlpha = 1;
    /* the cup: a line lit from the left */
    for (let y = 0; y < ROWS; y++) for (const x of lineAt(y)) cell(x, y, x < 0 ? LINE.a : LINE.b);
  }
  /* everything is drawn TOP rows down, so the falling layers have room above the rim */
  const paint = (now: number) => { ctx.clearRect(0, 0, st.w, st.h); ctx.save(); ctx.translate(0, TOP * C); draw(now); ctx.restore(); };

  const set = (i: number) => {
    hot = i;
    if (num) num.textContent = String(i < 0 ? N : i + 1).padStart(2, '0');
    if (who) who.textContent = i < 0 ? '' : rows[i].closest('.awc')?.querySelector('.awn em')?.textContent || '';
    if (still) { glow = i < 0 ? 0 : 1; paint(performance.now()); }
  };
  if (finePointer()) {
    const list = rows[0].closest('.aw')!;
    rows.forEach((li, i) => { li.addEventListener('mouseenter', () => set(i)); li.addEventListener('focusin', () => set(i)); });
    list.addEventListener('mouseleave', () => set(-1)); list.addEventListener('focusout', () => set(-1));
  }

  if (still) { new ResizeObserver(() => paint(performance.now())).observe(cv); addEventListener('scroll', () => paint(performance.now()), { passive: true }); return; }
  const loop = (now: number) => { if (st.on && st.w && !document.hidden) paint(now); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
