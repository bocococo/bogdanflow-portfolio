/* About, second half: Nadežda Petrović's Kosovo Peonies (peonies-data.ts) on the page's pixel grid, beside the words
   about me, painted as the page scrolls. It comes in like water, as the other paintings do, but as the start of a
   painting: a few outlines of the large shapes over an underpainting of muted colours, the field one quiet green.
   The scroll then brings the colours in, a pixel at a time, the way a painter works: the sky first, then the
   mountains and the hills, then the village and the church, the broad patches of each before its details; the field
   comes last, from the front to the far edge, and with it the red of the peonies. On wide screens the block stays
   pinned while its track scrolls by, as David's does; on narrow ones the painting follows the block's way up the
   screen. Scrolling back takes the colour off again. The cursor works as on the other paintings: a clear hole, the
   picture pushed outward, a ring of pixels turning round it. */
import { fit, hash2, reduced, lens, smooth, lensTarget, entrance, floodT, floodU, floodA, foamA, FOAM, SPIN } from './util';
import { CELL } from './grid';
import { PEONIES as S } from './peonies-data';

/* the field before it is painted, three close and quiet greens; the charcoal of the outlines */
const MEADOW = ['#4d5944', '#55614a', '#5d6950'];
const LINE = '#2a2622';

/* the picture laid out on this block's cells: each cell's colour and underpainting, whether an outline runs through
   it, and when in the scroll it is painted */
type Plan = { cols: number; rows: number; ink: Int8Array; base: Int8Array; line: Uint8Array; th: Float32Array };

const rgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const apart = (a: string, b: string) => { const p = rgb(a), q = rgb(b); return Math.min(1, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / 220); };

export function initPeonies() {
  const cv = document.getElementById('peonies') as HTMLCanvasElement | null;
  if (!cv) return;
  const el: HTMLCanvasElement = cv; /* for the closures below */
  const st = fit(el), ctx = st.ctx, C = CELL, still = reduced();
  let pp = still ? 1 : 0, pmx = 0, pmy = 0, pstr = 0, ptgt = 0;
  const flood = entrance(el, 2.2); /* the sketch runs in from the top */
  const NB = S.baseInk.length;

  let plan: Plan | null = null;
  const planFor = (cols: number, rows: number): Plan => {
    if (plan && plan.cols === cols && plan.rows === rows) return plan;
    /* the painting fits the canvas, standing on its bottom edge; each cell takes the colour most of its nine samples
       fall on */
    const sc = Math.min(cols / S.w, rows / S.h), c0 = (cols - S.w * sc) / 2, r0 = rows - S.h * sc, step = 1 / sc / 3;
    const n = cols * rows, ink = new Int8Array(n).fill(-1), base = new Int8Array(n).fill(-1), line = new Uint8Array(n), th = new Float32Array(n);
    const vk = new Float32Array(S.ink.length), vb = new Float32Array(NB + 1);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x0 = (c - c0) / sc, y0 = (r - r0) / sc;
      vk.fill(0); vb.fill(0);
      let m = 0;
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
        const sx = Math.floor(x0 + (i + 0.5) * step), sy = Math.floor(y0 + (j + 0.5) * step);
        if (sx < 0 || sx >= S.w || sy < 0 || sy >= S.h) continue;
        vk[S.px[sy * S.w + sx]]++; vb[S.base[sy * S.w + sx]]++; m++;
      }
      if (!m) continue;
      let k = 0, b = 0;
      for (let q = 1; q < vk.length; q++) if (vk[q] > vk[k]) k = q;
      for (let q = 1; q < vb.length; q++) if (vb[q] > vb[b]) b = q;
      const i = r * cols + c;
      ink[i] = k; base[i] = b;
      /* when it is painted: top to bottom down to the village, broad patches before details; then the field, the
         front first, the ground a moment before the flowers */
      const mx = Math.max(0, Math.min(S.w - 1, Math.floor(x0 + 0.5 / sc))), my = y0 + 0.5 / sc, top = S.top[mx];
      const detail = apart(S.ink[k], b < NB ? S.baseInk[b] : MEADOW[1]), h = hash2(c * 1.31 + 0.7, r * 0.83 + 4.1);
      if (my < top) th[i] = 0.03 + 0.4 * (my / top) + 0.14 * detail + 0.14 * h;
      else {
        const depth = Math.min(1, (my - top) / Math.max(1, S.h - top));
        th[i] = 0.46 + 0.26 * (1 - depth) + 0.08 * detail + 0.1 * h + (S.flower[k] ? 0.05 : 0);
      }
    }
    /* the outlines: where the underpainting changes from one patch to the next */
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c, b = base[i];
      if (b < 0) continue;
      const rt = c + 1 < cols ? base[i + 1] : -1, dn = r + 1 < rows ? base[i + cols] : -1;
      if ((rt >= 0 && rt !== b) || (dn >= 0 && dn !== b)) line[i] = 1;
    }
    return (plan = { cols, rows, ink, base, line, th });
  };

  const pagePos = () => { let x = 0, y = 0; for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; } return [x, y]; };

  /* 0 with the sketch alone, 1 with every colour on */
  const track = el.closest<HTMLElement>('.abtrack'), pin = el.closest<HTMLElement>('.ab');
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
    pp += (tg - pp) * 0.07; showWords(tg);
    [pmx, pmy, ptgt] = lensTarget(el);
    pstr += (ptgt - pstr) * 0.09;
    const T = floodT(flood);
    if (T < 0 || cols < 1 || rows < 1) return;
    const P = planFor(cols, rows);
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
      if (fc < 0 || fc >= cols || fr < 0 || fr >= rows) continue;
      const i = fr * cols + fc, k = P.ink[i];
      if (k < 0) continue;
      /* the underpainting and its outlines until this pixel's colour goes on over them */
      const b = P.base[i], a = smooth((pp - P.th[i]) / 0.05);
      if (a < 0.99) {
        put(c, r, b < NB ? S.baseInk[b] : MEADOW[Math.floor(hash2(fc * 0.7 + 1.3, fr * 1.9 + 0.2) * 3)], fa);
        if (P.line[i]) put(c, r, LINE, fa * (1 - a));
      }
      put(c, r, S.ink[k], a * fa);
      if (fa < 1) put(c, r, FOAM, foamA(fa));
    }
    ctx.globalAlpha = 1;
  }

  if (still) { const once = () => st.w && frame(); once(); new ResizeObserver(once).observe(el); return; }
  const loop = () => { if (st.on && st.w && !document.hidden) frame(); else showWords(target()); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
