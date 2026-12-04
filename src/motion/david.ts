/* About section: Michelangelo's David (david-data.ts) carved out of a block as the page scrolls. On wide screens the
   block and the text beside it stay pinned (.abtrack is tall, .ab sticks) and the scroll through the track drives the
   carving, the paragraphs arriving one by one as it goes; on narrow screens the carving follows the block's way up
   the screen. The canvas starts as a plain slab of stone on the page's 9px grid. Scrolling chips the stone away from the outside in, in small
   chunks that fall as loose pixels, until only the outline of the head is left; then the surface is worked from the
   top down, first in rough planes, then in its six real tones. Scrolling back puts the stone back. The cursor works
   as on the paintings: a clear hole, the picture pushed outward, a ring of pixels turning round it. */
import { fit, hash2, reduced, lens, SPIN } from './util';
import { DAVID as S } from './david-data';

const MARBLE = ['', '#2e2654', '#544a80', '#7c72a8', '#a69dcb', '#cec7e8', '#f4f0ff'];
const STONE = ['#4d4377', '#5a4f88', '#685c98'];
type Chip = { x: number; y: number; vx: number; vy: number; col: string; life: number };

export function initDavid() {
  const cv = document.getElementById('david') as HTMLCanvasElement | null;
  if (!cv) return;
  const st = fit(cv), ctx = st.ctx, C = 9, still = reduced();
  let pp = still ? 1 : 0, pmx = 0, pmy = 0, pstr = 0, ptgt = 0, gone = new Uint8Array(0), gcols = 0;
  const chips: Chip[] = [];

  /* how far each bit of air is from the figure, in sprite pixels: the stone furthest from it goes first */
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

  cv.addEventListener('pointermove', (e) => { const r = cv.getBoundingClientRect(); pmx = e.clientX - r.left; pmy = e.clientY - r.top; ptgt = 1; }, { passive: true });
  cv.addEventListener('pointerleave', () => { ptgt = 0; });
  const pagePos = () => { let x = 0, y = 0; for (let e: HTMLElement | null = cv; e; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; } return [x, y]; };

  /* 0 before the work starts, 1 when it is finished */
  const track = cv.closest<HTMLElement>('.abtrack'), pin = cv.closest<HTMLElement>('.ab');
  const words = pin ? [...pin.querySelectorAll<HTMLElement>('.abt > *')] : [];
  const wide = matchMedia('(min-width: 901px)');
  const target = () => {
    if (track && pin && wide.matches) {
      /* pinned: from the moment it sticks to shortly before it lets go */
      const t = track.getBoundingClientRect(), room = t.height - pin.offsetHeight, top = parseFloat(getComputedStyle(pin).top) || 0;
      return Math.max(0, Math.min(1, (top - t.top) / Math.max(1, room * 0.86)));
    }
    const r = cv.getBoundingClientRect(), from = innerHeight * 0.7, to = Math.max(innerHeight * 0.06, (innerHeight - r.height) / 2 - innerHeight * 0.12);
    return Math.max(0, Math.min(1, (from - r.top) / Math.max(1, from - to)));
  };
  /* the paragraphs come in as the carving passes these points */
  const showWords = (p: number) => words.forEach((w, n) => w.classList.toggle('on', still || !wide.matches || p >= [0.06, 0.34, 0.6, 0.82][Math.min(n, 3)]));
  showWords(still ? 1 : 0);

  function frame() {
    const [px0, py0] = pagePos(), ox = (C - (px0 % C)) % C, oy = (C - (py0 % C)) % C;
    const W = st.w, H = st.h, cols = Math.floor((W - ox) / C), rows = Math.floor((H - oy) / C);
    if (cols !== gcols || gone.length !== cols * rows) { gone = new Uint8Array(cols * rows); gcols = cols; }
    ctx.clearRect(0, 0, W, H);
    const tg = still ? 1 : target(), rising = tg > pp + 0.0005;
    pp += (tg - pp) * 0.1; showWords(tg); pstr += (ptgt - pstr) * 0.09;
    const sc = Math.min(cols / S.w, rows / S.h), c0 = Math.floor((cols - S.w * sc) / 2), r0 = rows - Math.round(S.h * sc);
    const R = Math.max(120, Math.min(210, innerHeight * 0.22)), sw = still ? 0 : (performance.now() / 1000) * SPIN;
    const tick = Math.floor(performance.now() / 160);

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
      const i = sy * S.w + sx, tone = S.px[i], id = r * cols + c, plain = fc === c && fr === r;
      /* the uncut stone: three close tones with a slow vein through them */
      const vein = Math.sin(fc * 0.21 + fr * 0.33 + Math.sin(fr * 0.11) * 2) > 0.86;
      const stone = vein ? STONE[2] : STONE[hash2(fc * 1.3, fr * 0.7) < 0.5 ? 0 : 1];
      let col = '';
      if (!tone) {
        /* air: the stone here is chipped away, far from the figure first, in chunks of two cells */
        const th = 0.04 + 0.52 * (1 - dist[i] / dmax) ** 0.75 + hash2((fc >> 1) + 5.1, (fr >> 1) + 1.7) * 0.1;
        if (pp < th) { col = stone; if (plain) gone[id] = 0; }
        else if (plain && !gone[id]) {
          gone[id] = 1;
          if (rising && !still && chips.length < 160 && hash2(c + 0.3, r + tick) < 0.3)
            chips.push({ x: ox + c * C, y: oy + r * C, vx: (hash2(c, r) - 0.5) * 2.4, vy: -hash2(r, c) * 1.6, col: stone, life: 1 });
        }
      } else {
        /* the figure: worked from the crown down, rough planes first, then the real tones */
        const th = 0.5 + 0.38 * (sy / S.h) + hash2(fc + 2.4, fr + 9.1) * 0.08;
        if (pp < th - 0.2) col = stone;
        else if (pp < th) {
          const k = S.px[(sy & ~3) * S.w + (sx & ~3)] || tone;
          col = MARBLE[k < 3 ? 2 : k < 5 ? 3 : 5];
        } else {
          let k = tone;
          if (k === 6 && !still && hash2(fc + tick * 0.13, fr * 1.7) < 0.03) k = 5; /* light moving on the polish */
          col = MARBLE[k];
        }
      }
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(ox + c * C, oy + r * C, C - 1, C - 1);
    }

    /* the chips fall in whole cells and fade out */
    for (let n = chips.length - 1; n >= 0; n--) {
      const p = chips[n];
      p.vy += 0.32; p.x += p.vx; p.y += p.vy; p.life -= 0.018;
      if (p.life <= 0 || p.y > H) { chips.splice(n, 1); continue; }
      ctx.globalAlpha = Math.min(1, p.life * 1.6);
      ctx.fillStyle = p.col;
      ctx.fillRect(ox + Math.round((p.x - ox) / C) * C, oy + Math.round((p.y - oy) / C) * C, C - 1, C - 1);
    }
    ctx.globalAlpha = 1;
  }

  if (still) { const once = () => st.w && frame(); once(); new ResizeObserver(once).observe(cv); return; }
  const loop = () => { if (st.on && st.w && !document.hidden) frame(); else showWords(target()); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
