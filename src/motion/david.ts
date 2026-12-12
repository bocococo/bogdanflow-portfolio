/* About section: Michelangelo's David (david-data.ts) carved out of a block as the page scrolls. On wide screens the
   block and the text beside it stay pinned in the middle of the screen (.abtrack is tall, .ab sticks) and the scroll
   through the track drives the carving, the paragraphs arriving one by one as it goes; on narrow screens the carving
   follows the block's way up the screen. The canvas starts as a plain slab of stone on the pixel grid. The stone
   around the figure fades away from the outside in, until only the outline of the head is left; then the surface is
   worked from the top down, first in a rough form of three tones, then in its six real tones, every step in single
   pixels with no blocks. Nothing flips: every cell blends from
   one state to the next, and the grid of the pinned block stays put. Scrolling back puts the stone back. The cursor
   works as on the paintings: a clear hole, the picture pushed outward, a ring of pixels turning round it. */
import { fit, hash2, reduced, lens, smooth, isLight, lensTarget, SPIN } from './util';
import { CELL } from './grid';
import { DAVIDS, type Sprite } from './david-data';

/* white marble on the dark page; on the light page the same figure in blues, so it stands off the paper */
const MARBLE = isLight() ? ['', '#0f1445', '#1d2f8f', '#2c50cf', '#5a82ea', '#93b0f5', '#c9d8fb'] : ['', '#2e2654', '#544a80', '#7c72a8', '#a69dcb', '#cec7e8', '#f4f0ff'];
const STONE = isLight() ? ['#8493d2', '#909dd8', '#9da9df'] : ['#4d4377', '#5a4f88', '#685c98'];

export function initDavid() {
  const cv = document.getElementById('david') as HTMLCanvasElement | null;
  if (!cv) return;
  const st = fit(cv), ctx = st.ctx, C = CELL, still = reduced();
  let pp = still ? 1 : 0, pmx = 0, pmy = 0, pstr = 0, ptgt = 0;

  /* the head laid out on this block's cells: the largest sprite that fits, one sprite pixel to one cell, centred and
     standing on the bottom, with air round it out to the block's edges, so the uncut slab fills the whole block; and how
     far each bit of air is from the figure, in cells, so the stone furthest from it goes first */
  type Plan = { S: Sprite; sc: number; c0: number; r0: number; rough: Uint8Array; dist: Int16Array; dmax: number };
  let plan: Plan | null = null, planKey = '';
  const planFor = (cols: number, rows: number): Plan => {
    if (plan && planKey === cols + 'x' + rows) return plan;
    let F = DAVIDS[0];
    for (const d of DAVIDS) if (d.w <= cols && d.h <= rows) F = d;
    /* only a block smaller than the smallest sprite scales it down */
    let S = F, sc = Math.min(1, cols / F.w, rows / F.h), c0 = Math.floor((cols - F.w * sc) / 2), r0 = rows - Math.round(F.h * sc);
    if (sc === 1) {
      const px = new Uint8Array(cols * rows);
      for (let y = 0; y < F.h; y++) px.set(F.px.subarray(y * F.w, (y + 1) * F.w), (r0 + y) * cols + c0);
      S = { w: cols, h: rows, px }; c0 = r0 = 0;
    }
    const dist = new Int16Array(S.w * S.h).fill(-1), q: number[] = [];
    for (let i = 0; i < S.px.length; i++) if (S.px[i]) { dist[i] = 0; q.push(i); }
    let dmax = 1;
    for (let h = 0; h < q.length; h++) {
      const i = q[h], x = i % S.w, d = dist[i] + 1;
      for (const j of [x > 0 ? i - 1 : -1, x < S.w - 1 ? i + 1 : -1, i - S.w, i + S.w]) {
        if (j < 0 || j >= dist.length || dist[j] >= 0) continue;
        dist[j] = d; if (d > dmax) dmax = d; q.push(j);
      }
    }
    /* the rough form: each pixel's tone softened with its neighbours and broken up with a little grain, in three tones,
       so the roughing-out is all small pixels with no blocks or straight edges in it */
    const rough = new Uint8Array(S.w * S.h);
    for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) {
      const i = y * S.w + x;
      if (!S.px[i]) continue;
      let sum = 0, n = 0;
      for (let v = Math.max(0, y - 2); v <= Math.min(S.h - 1, y + 2); v++) for (let u = Math.max(0, x - 2); u <= Math.min(S.w - 1, x + 2); u++) {
        const t = S.px[v * S.w + u];
        if (t) { sum += t; n++; }
      }
      const k = sum / n + (hash2(x * 1.7 + 3.3, y * 1.1 + 8.2) - 0.5) * 1.6;
      rough[i] = k < 3 ? 2 : k < 5 ? 3 : 5;
    }
    planKey = cols + 'x' + rows;
    return plan = { S, sc, c0, r0, rough, dist, dmax };
  };

  const pagePos = () => { let x = 0, y = 0; for (let e: HTMLElement | null = cv; e; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; } return [x, y]; };

  /* 0 before the work starts, 1 when it is finished */
  const track = cv.closest<HTMLElement>('.abtrack'), pin = cv.closest<HTMLElement>('.ab');
  const words = pin ? [...pin.querySelectorAll<HTMLElement>('.abt > *')] : [];
  const wide = matchMedia('(min-width: 901px)');
  const target = () => {
    if (track && pin && wide.matches) {
      /* pinned: from the moment it sticks to shortly before it lets go */
      const t = track.getBoundingClientRect(), room = t.height - pin.offsetHeight, top = parseFloat(getComputedStyle(pin).top) || 0;
      return Math.max(0, Math.min(1, (top - t.top) / Math.max(1, room * 0.9)));
    }
    const r = cv.getBoundingClientRect(), from = innerHeight * 0.7, to = Math.max(innerHeight * 0.06, (innerHeight - r.height) / 2 - innerHeight * 0.12);
    return Math.max(0, Math.min(1, (from - r.top) / Math.max(1, from - to)));
  };
  /* the paragraphs come in as the carving passes these points */
  const showWords = (p: number) => words.forEach((w, n) => w.classList.toggle('on', still || !wide.matches || p >= [0.06, 0.34, 0.6, 0.82][Math.min(n, 3)]));
  showWords(still ? 1 : 0);

  function frame() {
    /* the grid offset comes from the track, which does not move, so the pinned block's pixels stay where they are */
    const pinned = !!(track && pin && wide.matches), [px0, py0] = pagePos();
    const ox = (C - (px0 % C)) % C, oy = pinned ? 0 : (C - (py0 % C)) % C;
    const W = st.w, H = st.h, cols = Math.floor((W - ox) / C), rows = Math.floor((H - oy) / C);
    ctx.clearRect(0, 0, W, H);
    const tg = still ? 1 : target();
    pp += (tg - pp) * 0.07; showWords(tg);
    [pmx, pmy, ptgt] = lensTarget(cv);
    pstr += (ptgt - pstr) * 0.09;
    const { S, sc, c0, r0, rough, dist, dmax } = planFor(cols, rows);
    const R = Math.max(120, Math.min(210, innerHeight * 0.22)), sw = still ? 0 : (performance.now() / 1000) * SPIN;
    const put = (c: number, r: number, col: string, a: number) => { ctx.globalAlpha = a; ctx.fillStyle = col; ctx.fillRect(ox + c * C, oy + r * C, C - 1, C - 1); };

    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      let fc = c, fr = r;
      if (pstr > 0.01) {
        const dx = ox + (c + 0.5) * C - pmx, dy = oy + (r + 0.5) * C - pmy, d = Math.hypot(dx, dy) + 0.001;
        if (d < R) {
          const p = lens(dx, dy, d, R, pstr, sw);
          if (!p) continue;
          fc = c + Math.round((p[0] - dx) / C); fr = r + Math.round((p[1] - dy) / C);
        }
      }
      const sx = Math.floor((fc - c0 + 0.5) / sc), sy = Math.floor((fr - r0 + 0.5) / sc);
      if (sx < 0 || sx >= S.w || sy < 0 || sy >= S.h) continue;
      const i = sy * S.w + sx, tone = S.px[i];
      /* the uncut stone: three close tones with a slow vein through them */
      const vein = Math.sin(fc * 0.21 + fr * 0.33 + Math.sin(fr * 0.11) * 2) > 0.86;
      const stone = vein ? STONE[2] : STONE[hash2(fc * 1.3, fr * 0.7) < 0.5 ? 0 : 1];
      if (!tone) {
        /* air: the stone here melts away, far from the figure first */
        const th = 0.03 + 0.5 * (1 - dist[i] / dmax) ** 0.75 + hash2((fc >> 1) + 5.1, (fr >> 1) + 1.7) * 0.08;
        const a = 1 - smooth((pp - th) / 0.07);
        if (a > 0.01) put(c, r, stone, a);
      } else {
        /* the figure: worked from the crown down, the rough form first, then the real tones */
        const th = 0.56 + 0.34 * (sy / S.h) + hash2(fc + 2.4, fr + 9.1) * 0.06;
        const w1 = smooth((pp - (th - 0.26)) / 0.12), w2 = smooth((pp - (th - 0.08)) / 0.12);
        if (w2 < 0.99) {
          if (w1 < 0.99) put(c, r, stone, 1);
          if (w1 > 0.01) put(c, r, MARBLE[rough[i]], w1);
        }
        if (w2 > 0.01) put(c, r, MARBLE[tone], w2);
      }
    }
    ctx.globalAlpha = 1;
  }

  if (still) { const once = () => st.w && frame(); once(); new ResizeObserver(once).observe(cv); return; }
  const loop = () => { if (st.on && st.w && !document.hidden) frame(); else showWords(target()); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
