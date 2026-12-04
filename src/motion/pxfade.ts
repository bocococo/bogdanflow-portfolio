/* The way into the light section and out of it: a band of the page's 9px grid in which the cells turn from the dark
   page to the light one. Every cell has its own moment; the share of light cells grows down the band (up it, on the
   way out) and the whole band tips toward light as it travels up the screen, so the scroll itself does the
   dissolve. The row that meets the light section is always fully light, the far edge almost fully dark. The light
   section's own faint grid is lined up with the page grid here too. */
import { fit, hash2, reduced } from './util';

const LIGHT = '#f2eeff', LINE = '#e8e2f8', C = 9;

export function initPxFade() {
  const pagePos = (el: HTMLElement) => { let x = 0, y = 0; for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; } return [x, y]; };

  /* the light section's grid lines continue the page's */
  const lights = [...document.querySelectorAll<HTMLElement>('.light')];
  const align = () => lights.forEach((el) => { const [x, y] = pagePos(el); el.style.backgroundPosition = `${(8 - (x % C) + C) % C}px ${(8 - (y % C) + C) % C}px`; });
  align(); addEventListener('resize', align); addEventListener('load', align); document.fonts?.ready.then(align);

  document.querySelectorAll<HTMLCanvasElement>('canvas.pxfade').forEach((cv) => {
    let last = -1;
    const out = cv.dataset.dir === 'out', st = fit(cv, () => (last = -1)), ctx = st.ctx, still = reduced();
    function draw() {
      const r = cv.getBoundingClientRect();
      /* how far the band has come up the screen */
      const p = still ? 0.5 : Math.max(0, Math.min(1, (innerHeight - r.top) / (innerHeight * 0.75 + r.height)));
      const key = Math.round(p * 400);
      if (key === last) return;
      last = key;
      const [px0, py0] = pagePos(cv), ox = (C - (px0 % C)) % C, oy = (C - (py0 % C)) % C;
      const cols = Math.ceil((st.w - ox) / C) + 1, rows = Math.ceil((st.h - oy) / C) + 1;
      ctx.clearRect(0, 0, st.w, st.h);
      /* on the way in the band gets lighter as it rises; on the way out it starts light and darkens */
      const e = out ? 0.5 + 2.3 * p : 2.8 - 2.3 * p;
      for (let rr = -1; rr < rows; rr++) {
        const f = (rr + 0.5) / (rows - 1), x = out ? 1 - f : f;
        const k = x <= 0 ? 0 : Math.min(1, x ** e * 1.1);
        for (let c = -1; c < cols; c++) {
          /* loose single cells and small clumps */
          const h = hash2(c + 0.7, rr + 3.1) * 0.6 + hash2((c >> 1) + 11.3, (rr >> 1) + 5.9) * 0.4;
          if (h >= k) continue;
          const X = ox + c * C, Y = oy + rr * C;
          ctx.fillStyle = LINE; ctx.fillRect(X, Y, C, C);
          ctx.fillStyle = LIGHT; ctx.fillRect(X, Y, C - 1, C - 1);
        }
      }
    }
    const loop = () => { if (st.on && st.w && !document.hidden) draw(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  });
}
