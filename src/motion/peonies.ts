/* About, second half: Nadežda Petrović's Kosovo Peonies (peonies-data.ts) on the page's pixel grid, beside the words
   about me. The picture comes in like water, as the other paintings do, with its field still green: a meadow of grass
   in the painting's own greens, darker where the ground between the flowers is dark. The scroll then opens the
   peonies. On wide screens the block stays pinned while its track scrolls by, as David's does; on narrow ones the
   opening follows the block's way up the screen. Every pixel of the field opens on its own, the front of the field
   first and the far edge by the church last: a flower through a dark red bud to its colour, the ground between the
   flowers from grass to the painting's earth. Single pixels only, nothing in blocks. Scrolling back closes them again.
   The cursor works as on the other paintings: a clear hole, the picture pushed outward, a ring of pixels round it. */
import { fit, hash2, reduced, lens, smooth, lensTarget, entrance, floodT, floodU, floodA, foamA, FOAM, SPIN } from './util';
import { CELL } from './grid';
import { PEONIES as S } from './peonies-data';

/* grass from dark to light, and the colour of a bud just before it opens */
const GRASS = ['#1c2a16', '#29401d', '#385a25', '#4f772e', '#6d9638', '#8bb043'];
const BUD = '#6a1424';

export function initPeonies() {
  const cv = document.getElementById('peonies') as HTMLCanvasElement | null;
  if (!cv) return;
  const el: HTMLCanvasElement = cv; /* for the closures below */
  const st = fit(el), ctx = st.ctx, C = CELL, still = reduced();
  let pb = still ? 1 : 0, pmx = 0, pmy = 0, pstr = 0, ptgt = 0;
  const flood = entrance(cv, 2.2); /* the colour runs in from the top */
  const votes = new Float32Array(S.ink.length);
  const lum = S.ink.map((h) => { const n = parseInt(h.slice(1), 16); return (0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255; });

  const pagePos = () => { let x = 0, y = 0; for (let e: HTMLElement | null = cv; e; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; } return [x, y]; };

  /* 0 with the field green, 1 with every peony open */
  const track = cv.closest<HTMLElement>('.abtrack'), pin = cv.closest<HTMLElement>('.ab');
  const words = pin ? [...pin.querySelectorAll<HTMLElement>('.abt > *')] : [];
  const wide = matchMedia('(min-width: 901px)');
  const target = () => {
    if (track && pin && wide.matches) {
      const t = track.getBoundingClientRect(), room = t.height - pin.offsetHeight, top = parseFloat(getComputedStyle(pin).top) || 0;
      return Math.max(0, Math.min(1, (top - t.top) / Math.max(1, room * 0.9)));
    }
    const r = el.getBoundingClientRect(), from = innerHeight * 0.7, to = Math.max(innerHeight * 0.06, (innerHeight - r.height) / 2 - innerHeight * 0.12);
    return Math.max(0, Math.min(1, (from - r.top) / Math.max(1, from - to)));
  };
  const showWords = (p: number) => words.forEach((w, n) => w.classList.toggle('on', still || !wide.matches || p >= [0.02, 0.22, 0.44, 0.64][Math.min(n, 3)]));
  showWords(still ? 1 : 0);

  function frame() {
    /* as with David: the pinned block takes its grid offset from the track, which does not move */
    const pinned = !!(track && pin && wide.matches), [px0, py0] = pagePos();
    const ox = (C - (px0 % C)) % C, oy = pinned ? 0 : (C - (py0 % C)) % C;
    const W = st.w, H = st.h, cols = Math.floor((W - ox) / C), rows = Math.floor((H - oy) / C);
    ctx.clearRect(0, 0, W, H);
    const tg = still ? 1 : target();
    pb += (tg - pb) * 0.07; showWords(tg);
    [pmx, pmy, ptgt] = lensTarget(el);
    pstr += (ptgt - pstr) * 0.09;
    const T = floodT(flood);
    if (T < 0) return;
    /* the painting fits the canvas, standing on its bottom edge */
    const sc = Math.min(cols / S.w, rows / S.h), c0 = (cols - S.w * sc) / 2, r0 = rows - S.h * sc, step = 1 / sc / 3;
    const R = Math.max(120, Math.min(210, innerHeight * 0.22)), sw = still ? 0 : (performance.now() / 1000) * SPIN;
    const put = (c: number, r: number, col: string, a: number) => {
      if (a <= 0.01) return;
      ctx.globalAlpha = a; ctx.fillStyle = col; ctx.fillRect(ox + c * C, oy + r * C, C - 1, C - 1);
    };

    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      /* the edges break up into loose pixels, as on the other paintings */
      const edgeD = Math.min(c + 1, cols - c, r + 1, rows - r), band = 2 + 2 * (0.5 + 0.5 * Math.sin((c + r) * 0.37 + 2.1)) + hash2((c >> 1) + 3.3, r >> 2) * 2;
      if (edgeD < band && hash2(c + 2.2, r + 0.5) < 1 - edgeD / band) continue;
      const fa = T > 8 ? 1 : floodA(T, floodU(r / rows, c / cols, c, r));
      if (fa <= 0) continue;
      let fc = c, fr = r;
      if (pstr > 0.01) {
        const dx = ox + (c + 0.5) * C - pmx, dy = oy + (r + 0.5) * C - pmy, d = Math.hypot(dx, dy) + 0.001;
        if (d < R) {
          const q = lens(dx, dy, d, R, pstr, sw);
          if (!q) continue;
          fc = c + Math.round((q[0] - dx) / C); fr = r + Math.round((q[1] - dy) / C);
        }
      }
      /* the colour most of the cell's nine samples fall on */
      const x0 = (fc - c0) / sc, y0 = (fr - r0) / sc;
      votes.fill(0);
      let n = 0;
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
        const sx = Math.floor(x0 + (i + 0.5) * step), sy = Math.floor(y0 + (j + 0.5) * step);
        if (sx < 0 || sx >= S.w || sy < 0 || sy >= S.h) continue;
        votes[S.px[sy * S.w + sx]]++; n++;
      }
      if (!n) continue;
      let k = 0;
      for (let q = 1; q < votes.length; q++) if (votes[q] > votes[k]) k = q;
      const ink = S.ink[k];
      const mx = Math.max(0, Math.min(S.w - 1, Math.floor(x0 + 0.5 / sc))), my = y0 + 0.5 / sc, top = S.top[mx];
      if (my < top) { put(c, r, ink, fa); if (fa < 1) put(c, r, FOAM, foamA(fa)); continue; }

      /* the field: grass first, the front opening before the far edge, each pixel at its own moment */
      const depth = Math.min(1, (my - top) / Math.max(1, S.h - top));
      const th = 0.04 + 0.5 * (1 - depth) + 0.34 * hash2(fc * 1.31 + 0.7, fr * 0.83 + 4.1);
      const g = Math.max(0, Math.min(GRASS.length - 1, Math.floor(lum[k] * 7 + (hash2(fc + 6.1, fr * 1.7) - 0.5) * 2.2 - 0.6)));
      const a1 = S.flower[k] ? smooth((pb - th) / 0.05) : 0, a2 = smooth((pb - th - 0.05) / 0.06);
      if (a2 < 0.99) {
        put(c, r, GRASS[g], fa);
        put(c, r, BUD, a1 * fa);
      }
      put(c, r, ink, a2 * fa);
      if (fa < 1) put(c, r, FOAM, foamA(fa));
    }
    ctx.globalAlpha = 1;
  }

  if (still) { const once = () => st.w && frame(); once(); new ResizeObserver(once).observe(cv); return; }
  const loop = () => { if (st.on && st.w && !document.hidden) frame(); else showWords(target()); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
