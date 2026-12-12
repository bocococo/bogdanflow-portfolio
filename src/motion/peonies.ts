/* About, second half: Nadežda Petrović's Kosovo Peonies (peonies-data.ts) on the page's pixel grid, beside the words
   about me, finished as the page scrolls. It comes in like water, as the other paintings do, and is already most of
   the way there: the same picture in the same colours, with about a tenth of it still to do, the touches that stand
   out from what is around them (a light on a cloud, a white peony, a dark stroke in the hills), each one painted
   over with its surroundings for now; and the peonies are a weaker red. The scroll then puts the touches in, here
   and there, and brings the red of the field up to full strength, from the front to the far edge. On wide screens
   the block stays pinned while its track scrolls by, as David's does; on narrow ones the painting follows the
   block's way up the screen. Scrolling back takes the touches off again. The cursor works as on the other
   paintings: a clear hole, the picture pushed outward, a ring of pixels turning round it. */
import { fit, hash2, reduced, lens, smooth, lensTarget, entrance, floodT, floodU, floodA, foamA, FOAM, SPIN } from './util';
import { CELL } from './grid';
import { PEONIES as S } from './peonies-data';

const SHARE = 0.1; /* how much of the picture is left to the scroll */
const MUTE = 0.42; /* how far the peonies start toward a grey green */

const rgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const hex = (c: number[]) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const RGB = S.ink.map(rgb);
/* each peony colour as it is before the scroll: part of the way to a grey of its own lightness, a little green */
const WEAK = RGB.map((c, k) => {
  if (!S.flower[k]) return S.ink[k];
  const y = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11, g = [y * 0.95, y * 1.04, y * 0.9];
  return hex(c.map((v, j) => v * (1 - MUTE) + g[j] * MUTE));
});
const apart = (a: number, b: number) => Math.hypot(RGB[a][0] - RGB[b][0], RGB[a][1] - RGB[b][1], RGB[a][2] - RGB[b][2]);

/* the picture laid out on this block's cells: each cell's colour and the colour it starts as, whether it is a
   peony, and when in the scroll its touch goes on (th, -1 when it has none) and its red comes up (tf) */
type Plan = { cols: number; rows: number; ink: Int8Array; start: Int8Array; peony: Uint8Array; th: Float32Array; tf: Float32Array };

export function initPeonies() {
  const cv = document.getElementById('peonies') as HTMLCanvasElement | null;
  if (!cv) return;
  const el: HTMLCanvasElement = cv; /* for the closures below */
  const st = fit(el), ctx = st.ctx, C = CELL, still = reduced();
  let pp = still ? 1 : 0, pmx = 0, pmy = 0, pstr = 0, ptgt = 0;
  const flood = entrance(el, 2.2);

  let plan: Plan | null = null;
  const planFor = (cols: number, rows: number): Plan => {
    if (plan && plan.cols === cols && plan.rows === rows) return plan;
    /* the painting fits the canvas, standing on its bottom edge; each cell takes the colour most of its nine samples
       fall on */
    const sc = Math.min(cols / S.w, rows / S.h), c0 = (cols - S.w * sc) / 2, r0 = rows - S.h * sc, step = 1 / sc / 3;
    const n = cols * rows, ink = new Int8Array(n).fill(-1), start = new Int8Array(n).fill(-1), peony = new Uint8Array(n);
    const th = new Float32Array(n).fill(-1), tf = new Float32Array(n), score = new Float32Array(n), v = new Float32Array(S.ink.length);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x0 = (c - c0) / sc, y0 = (r - r0) / sc;
      v.fill(0);
      let m = 0;
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
        const sx = Math.floor(x0 + (i + 0.5) * step), sy = Math.floor(y0 + (j + 0.5) * step);
        if (sx < 0 || sx >= S.w || sy < 0 || sy >= S.h) continue;
        v[S.px[sy * S.w + sx]]++; m++;
      }
      if (!m) continue;
      let k = 0;
      for (let q = 1; q < v.length; q++) if (v[q] > v[k]) k = q;
      const i = r * cols + c;
      ink[i] = k;
      /* a peony when its colour is one and it lies in the field; its red comes up from the front to the far edge */
      const mx = Math.max(0, Math.min(S.w - 1, Math.floor(x0 + 0.5 / sc))), my = y0 + 0.5 / sc, top = S.top[mx];
      if (S.flower[k] && my >= top) {
        peony[i] = 1;
        tf[i] = 0.06 + 0.22 * (1 - Math.min(1, (my - top) / Math.max(1, S.h - top))) + 0.4 * hash2(c * 0.91 + 5.1, r * 1.37 + 0.4);
      }
    }
    /* what the cell would be without its own touch: the colour its neighbours mostly have, the nearest ones counting
       double; how far it stands out from that is how much of a detail it is */
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      if (ink[i] < 0) continue;
      v.fill(0);
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
        const rr = r + dr, cc = c + dc;
        if ((!dr && !dc) || rr < 0 || rr >= rows || cc < 0 || cc >= cols) continue;
        const k = ink[rr * cols + cc];
        if (k >= 0) v[k] += Math.max(Math.abs(dr), Math.abs(dc)) === 1 ? 2 : 1;
      }
      let m = 0;
      for (let q = 1; q < v.length; q++) if (v[q] > v[m]) m = q;
      start[i] = m; score[i] = v[m] ? apart(ink[i], m) : 0;
    }
    /* the tenth that stands out most is left to the scroll, put on here and there, a few at a time */
    const ranked = Array.from(score.filter((_, i) => ink[i] >= 0)).sort((a, b) => a - b);
    const cut = Math.max(1, ranked[Math.floor(ranked.length * (1 - SHARE))] ?? 1);
    for (let i = 0; i < n; i++) {
      if (ink[i] < 0) continue;
      if (score[i] < cut) { start[i] = ink[i]; continue; }
      const c = i % cols, r = (i - c) / cols;
      th[i] = 0.04 + 0.55 * hash2(c * 1.31 + 0.7, r * 0.83 + 4.1) + 0.25 * hash2((c >> 2) + 9.7, (r >> 2) + 2.3);
    }
    return (plan = { cols, rows, ink, start, peony, th, tf });
  };

  const pagePos = () => { let x = 0, y = 0; for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; } return [x, y]; };

  /* 0 with the touches still to come, 1 with the painting finished */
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
      /* the colour it starts as, its own touch over that, and a peony's full red over the weaker one */
      const pe = P.peony[i], a = P.th[i] < 0 ? 1 : smooth((pp - P.th[i]) / 0.06), own = pe ? WEAK[k] : S.ink[k];
      put(c, r, a >= 0.99 ? own : pe ? WEAK[P.start[i]] : S.ink[P.start[i]], fa);
      if (a > 0.01 && a < 0.99) put(c, r, own, a * fa);
      if (pe) put(c, r, S.ink[k], a * smooth((pp - P.tf[i]) / 0.25) * fa);
      if (fa < 1) put(c, r, FOAM, foamA(fa));
    }
    ctx.globalAlpha = 1;
  }

  if (still) { const once = () => st.w && frame(); once(); new ResizeObserver(once).observe(el); return; }
  const loop = () => { if (st.on && st.w && !document.hidden) frame(); else showWords(target()); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
