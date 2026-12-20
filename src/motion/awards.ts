/* The awards' picture: a laurel wreath, the crown the ancient games gave their winners, drawn in the page's own
   cells (one cell of the wreath is one cell of the grid behind it). It has a leaf for each award, in the colour of
   its project, and it grows with the scroll: as an award in the list comes up the screen its leaf grows out of the
   branch, from the bottom of the wreath to the top, left and right in turn. Before that the leaf is only a shadow.
   With the last leaf the wreath is tied at the bottom and a light runs over it once. The number of leaves grown is
   in the middle. Where the picture sits above the list (narrow screens) it grows as it comes up the screen itself.
   Resting the cursor on an award lights its leaf. */
import { fit, reduced, finePointer } from './util';
import { CELL } from './grid';

const R = 14, HALF = 21, PER = 6; /* the ring's radius, half the picture's side, leaves on a branch */
const COLORS = ['#146ef5', '#7b5cff', '#d97757'], SOFT = ['#3f89f7', '#917aff', '#e08e72'], LIT = ['#9cc4ff', '#c9bcff', '#f5c1a8'];
const GHOST = '#1b1438', BRANCH = '#a69cca', INK = '#f2eeff';
const rad = (d: number) => (d * Math.PI) / 180;

type Cell = { x: number; y: number; t: number; up: boolean };
/* a leaf: a pointed oval that leaves the branch at an angle, leaning outward; t runs from its foot to its tip */
function leaf(side: number, k: number): Cell[] {
  const f = rad(20 + k * 26), bx = Math.sin(f) * R, by = Math.cos(f) * R;
  const tx = Math.cos(f), ty = -Math.sin(f), nx = Math.sin(f), ny = Math.cos(f), a = rad(30);
  const ax = Math.cos(a) * tx + Math.sin(a) * nx, ay = Math.cos(a) * ty + Math.sin(a) * ny, L = 9.6;
  const out: Cell[] = [];
  for (let y = -HALF; y <= HALF; y++) for (let x = -HALF; x <= HALF; x++) {
    const dx = x - bx, dy = y - by, t = (dx * ax + dy * ay) / L, o = dx * -ay + dy * ax;
    if (t < 0 || t > 1) continue;
    if (Math.abs(o) <= 2.1 * Math.sin(Math.PI * t) ** 0.8 + 0.2) out.push({ x: side * x, y, t, up: side * -ay * o + ax * o * 0.6 < 0 });
  }
  return out;
}
/* a branch: an arc of the ring from just past the bottom to near the top */
function branch(side: number): [number, number][] {
  const out: [number, number][] = [], seen = new Set<string>();
  for (let d = -7; d <= 158; d += 0.5) {
    const x = side * Math.round(Math.sin(rad(d)) * R), y = Math.round(Math.cos(rad(d)) * R), key = x + ',' + y;
    if (!seen.has(key)) { seen.add(key); out.push([x, y]); }
  }
  return out;
}
const TIE: [number, number][] = [[0, R], [0, R + 1], [-1, R + 2], [1, R + 2], [-2, R + 3], [2, R + 3], [-3, R + 4], [3, R + 4]];

export function initAwards() {
  const cv = document.getElementById('trophy') as HTMLCanvasElement | null;
  const rows = [...document.querySelectorAll<HTMLElement>('.aw li[data-aw]')];
  if (!cv || !rows.length) return;
  const view = cv.parentElement!, num = view.querySelector('.awcount b'), who = view.querySelector('.awcount em');
  const groups = (cv.dataset.groups || '').split(',').map(Number).filter(Boolean), N = rows.length, still = reduced(), C = CELL;
  const groupOf = (i: number) => { let a = 0; for (let g = 0; g < groups.length; g++) { a += groups[g]; if (i < a) return g % 3; } return 0; };
  const nameOf = (i: number) => rows[i].closest('.awc')?.querySelector('.awn em')?.textContent || '';
  /* award i: left and right in turn, climbing */
  const leaves = rows.map((_, i) => leaf(i % 2 ? 1 : -1, Math.min(PER - 1, i >> 1)));
  const arcs = [branch(-1), branch(1)];
  const st = fit(cv), ctx = st.ctx;
  const cur = new Float32Array(N).fill(still ? 1 : 0), want = new Float32Array(N).fill(still ? 1 : 0);
  let hot = -1, glow = 0, fin = still ? 1 : 0, tDone = -1e9, shown = -2;
  const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

  /* how far each leaf should have grown, from where the page is */
  function measure() {
    if (still) return;
    const vh = innerHeight;
    if (getComputedStyle(view).position === 'sticky') {
      for (let i = 0; i < N; i++) { const r = rows[i].getBoundingClientRect(); want[i] = clamp((vh * 0.72 - (r.top + r.height / 2)) / (vh * 0.2)); }
    } else {
      const r = cv!.getBoundingClientRect(), p = clamp((vh * 0.8 - r.top) / (vh * 0.62));
      for (let i = 0; i < N; i++) want[i] = clamp((p * (N + 2) - i) / 2.5);
    }
  }
  function label() {
    let n = 0;
    for (let i = 0; i < N; i++) if (cur[i] > 0.5) n = i + 1;
    const key = hot >= 0 ? 100 + hot : n;
    if (key === shown) return;
    shown = key;
    if (num) num.textContent = String(hot >= 0 ? hot + 1 : n).padStart(2, '0');
    if (who) who.textContent = hot >= 0 ? nameOf(hot) : n ? nameOf(n - 1) : '';
  }

  function paint(now: number) {
    const W = st.w, H = st.h;
    ctx.clearRect(0, 0, W, H);
    if (!W) return;
    /* on the page's grid: the canvas's own cells start on a grid line, wherever the page has scrolled to */
    const r = cv!.getBoundingClientRect(), ox = (C - ((r.left + scrollX) % C)) % C, oy = (C - ((r.top + scrollY) % C)) % C;
    const cx = Math.floor((W - ox) / C / 2), cy = Math.min(Math.floor((H - oy) / C / 2), Math.floor((H - oy) / C) - R - 6);
    const cell = (x: number, y: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(ox + (cx + x) * C, oy + (cy + y) * C, C - 1, C - 1); };
    let all = true;
    for (let i = 0; i < N; i++) { cur[i] += (want[i] - cur[i]) * 0.14; if (cur[i] < 0.97) all = false; }
    if (all && fin < 0.01 && !still) tDone = now;
    fin += ((all ? 1 : 0) - fin) * 0.06;
    glow += ((hot >= 0 ? 1 : 0) - glow) * 0.08;
    const band = (now - tDone) / 14 - HALF * 2; /* the light: a slanted band that crosses the wreath once */
    /* the branches, then the leaves over them */
    for (const arc of arcs) for (const [x, y] of arc) cell(x, y, BRANCH);
    for (let i = 0; i < N; i++) {
      const g = groupOf(i), p = cur[i], on = i === hot && glow > 0.4;
      for (const c of leaves[i]) {
        if (c.t > p * 1.04) { cell(c.x, c.y, GHOST); continue; }
        const edge = p < 0.97 && c.t > p - 0.14, shine = Math.abs(c.x + c.y - band) < 2.5;
        ctx.globalAlpha = hot >= 0 && i !== hot ? 1 - 0.45 * glow : 1;
        cell(c.x, c.y, on || edge || shine ? LIT[g] : c.up ? SOFT[g] : COLORS[g]);
        ctx.globalAlpha = 1;
      }
    }
    /* the tie, once the wreath is whole */
    if (fin > 0.02) { ctx.globalAlpha = fin; for (const [x, y] of TIE) cell(x, y, INK); ctx.globalAlpha = 1; }
    label();
  }

  if (finePointer()) {
    const list = rows[0].closest('.aw')!;
    const set = (i: number) => { hot = i; if (still) { glow = i < 0 ? 0 : 1; paint(performance.now()); } };
    rows.forEach((li, i) => { li.addEventListener('mouseenter', () => set(i)); li.addEventListener('focusin', () => set(i)); });
    list.addEventListener('mouseleave', () => set(-1)); list.addEventListener('focusout', () => set(-1));
  }

  if (still) { new ResizeObserver(() => paint(performance.now())).observe(cv); addEventListener('scroll', () => paint(performance.now()), { passive: true }); return; }
  const loop = (now: number) => { if (st.on && st.w && !document.hidden) { measure(); paint(now); } requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
