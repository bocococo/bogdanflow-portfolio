/* A short headline revealed by a wave of pixels: the grid cells over it flash through the palette and drop away,
   left to right with a ragged front, each time it comes into view. The cells sit on the page's 9px grid and are
   drawn like the page around them (paper with the grid lines), so before the wave the headline's place looks empty. */
import { PAL, hash2, reduced } from './util';

export function initPxReveal() {
  if (reduced()) return;
  document.querySelectorAll<HTMLElement>('[data-pxreveal]').forEach((el) => {
    const C = 9, DPR = Math.min(devicePixelRatio || 1, 2), cv = document.createElement('canvas'), ctx = cv.getContext('2d')!;
    cv.className = 'pxcover'; cv.setAttribute('aria-hidden', 'true'); el.appendChild(cv);
    let cols = 0, rows = 0, t0 = -1, raf = 0, done = false;

    const draw = (now: number) => {
      ctx.clearRect(0, 0, cols * C, rows * C);
      if (done) return;
      const t = t0 < 0 ? -1 : now - t0, FLASH = [PAL.c2, PAL.c3, PAL.c4, PAL.sig, PAL.ink, '#8fb6ff'];
      let left = 0;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const at = 0.1 + 1.05 * (c / cols) + 0.4 * hash2(c * 1.7, r * 2.3); /* when this cell drops away */
        if (t >= at) continue;
        left++;
        const x = c * C, y = r * C;
        ctx.fillStyle = PAL.paper; ctx.fillRect(x, y, C, C);
        ctx.fillStyle = PAL.grid; ctx.fillRect(x, y, C, 1); ctx.fillRect(x, y, 1, C);
        if (t >= at - 0.24) { ctx.fillStyle = FLASH[(hash2(r + 3.1, c) * FLASH.length) | 0]; ctx.fillRect(x, y, C - 1, C - 1); }
      }
      if (t0 >= 0 && !left) done = true;
    };
    const loop = (now: number) => { raf = 0; draw(now / 1000); if (!done) raf = requestAnimationFrame(loop); };

    /* cover the headline and a cell all round, starting on a grid line of the page */
    const size = () => {
      const r = el.getBoundingClientRect(), L = r.left + scrollX, T = r.top + scrollY;
      const gx = Math.floor((L - C) / C) * C, gy = Math.floor((T - C) / C) * C;
      cols = Math.ceil((L + r.width + C - gx) / C); rows = Math.ceil((T + r.height + C - gy) / C);
      Object.assign(cv.style, { left: `${gx - L}px`, top: `${gy - T}px`, width: `${cols * C}px`, height: `${rows * C}px` });
      cv.width = Math.round(cols * C * DPR); cv.height = Math.round(rows * C * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      draw(performance.now() / 1000);
    };
    size(); document.fonts?.ready.then(size); addEventListener('load', size); addEventListener('resize', size);

    /* play when half of it is on screen; cover it again once it has left, so it plays again next time */
    new IntersectionObserver(([e]) => {
      if (e.intersectionRatio >= 0.5 && t0 < 0) { t0 = performance.now() / 1000; done = false; if (!raf) raf = requestAnimationFrame(loop); }
      else if (!e.isIntersecting && t0 >= 0) { t0 = -1; done = false; cancelAnimationFrame(raf); raf = 0; draw(0); }
    }, { threshold: [0, 0.5] }).observe(el);
  });
}
