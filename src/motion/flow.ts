/* Process visual: Hokusai's Great Wave on the page's 9px grid (wave-data.ts), at the print's own proportions.
   The sea heaves, foam flickers, spray falls under the claw, and the cursor pushes the pixels apart. Each step
   beside it frames its own part of the print: hover (or tap) a step and the view glides in on it, like a loupe
   over the woodblock. A wider canvas would show the synthesized sea around the print, more of it on the left. */
import { fit, hash2, reduced } from './util';
import { WAVE } from './wave-data';
import type { Sprite } from './wave-data';

/* the print's classes in the site colours: navy, Webflow blue, light blue, foam, Claude-orange boats, a purple dusk */
const INK = ['', '#16246b', '#146ef5', '#8fb6ff', '#eef1ff', '#d97757', '#7b5cff'];

/* centre x across the print (0..1), centre y down its height (0..1) and zoom, for each step */
const VIEWS = [
  [0.42, 0.24, 2.6], /* Read: the crest, where the motion starts */
  [0.45, 0.8, 2.4],  /* Build: the boat and its crew under the wave */
  [0.56, 0.4, 2.6],  /* Animate: the claws and the falling spray */
  [0.65, 0.66, 2.4], /* Hand over: Fuji, calm in the middle of it all */
];

export function initFlow() {
  const cv = document.getElementById('flow') as HTMLCanvasElement | null;
  if (!cv) return;
  const st = fit(cv), ctx = st.ctx, C = 9, still = reduced();
  let clk = 0, pmx = 0, pmy = 0, pstr = 0, ptgt = 0, ST = -1;
  const view = [0, 0, 0]; /* current view: left, top and width in WAVE cells (height follows the canvas shape) */
  const settle = () => { if (st.w) frame(); };

  /* the strip resampled to the canvas's own row count, so at rest each canvas cell is one cell of the print.
     Each cell takes the weighted majority of nine samples, which keeps thin lines and the boats from dropping out. */
  const WT = [1, 1, 1, 1.25, 1, 1.6, 0.8];
  let rest: Sprite & { s: number } = { w: 0, h: 0, x0: 0, w0: 0, px: new Uint8Array(0), s: 0 };
  function resample(rows: number) {
    const s = rows / WAVE.h, w = Math.ceil(WAVE.w * s), px = new Uint8Array(w * rows), v = new Float32Array(7);
    for (let Y = 0; Y < rows; Y++) for (let X = 0; X < w; X++) {
      v.fill(0);
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
        const u = Math.min(WAVE.w - 1, Math.floor((X + (i + 0.5) / 3) / s)), q = Math.min(WAVE.h - 1, Math.floor((Y + (j + 0.5) / 3) / s));
        const k = WAVE.px[q * WAVE.w + u]; v[k] += WT[k];
      }
      let best = 0; for (let k = 1; k < 7; k++) if (v[k] > v[best]) best = k;
      px[Y * w + X] = best;
    }
    rest = { w, h: rows, x0: WAVE.x0 * s, w0: WAVE.w0 * s, px, s };
  }

  cv.addEventListener('pointermove', (e) => { const r = cv.getBoundingClientRect(); pmx = e.clientX - r.left; pmy = e.clientY - r.top; ptgt = 1; }, { passive: true });
  cv.addEventListener('pointerleave', () => { ptgt = 0; });
  document.querySelectorAll<HTMLElement>('#process .step').forEach((el, i) => {
    el.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') { ST = i; if (still) requestAnimationFrame(settle); } });
    el.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch' && ST === i) { ST = -1; if (still) requestAnimationFrame(settle); } });
    el.addEventListener('click', () => { if (!matchMedia('(hover: hover)').matches) { ST = ST === i ? -1 : i; if (still) requestAnimationFrame(settle); } });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect(), x = Math.max(0, Math.min(r.width - 62, e.clientX - r.left - 31));
      el.style.setProperty('--lx', `${Math.round(x / 9) * 9}px`); /* the pixel line under the step tracks the cursor on the 9px grid */
    }, { passive: true });
  });

  /* where the view should be: the whole height with the extra sea split two parts left to one part right,
     or a step's close-up; always inside the strip */
  function target(cols: number, rows: number) {
    const { w: EW, h: EH, x0, w0 } = WAVE, asp = cols / rows;
    let vw: number, vx: number, vy: number;
    if (ST < 0) {
      vw = Math.min(EW, EH * asp);
      vx = vw >= w0 ? x0 - ((vw - w0) * 2) / 3 : x0 + (w0 - vw) * 0.3; /* narrow screens keep the great wave in view */
      vy = 0;
    } else {
      const [cx, cy, z] = VIEWS[ST];
      vw = (EH / z) * asp;
      vx = x0 + cx * w0 - vw / 2;
      vy = cy * EH - EH / z / 2;
    }
    const vh = vw / asp;
    return [Math.max(0, Math.min(EW - vw, vx)), Math.max(0, Math.min(EH - vh, vy)), vw];
  }

  function frame() {
    const W = st.w, H = st.h, cols = Math.ceil(W / C), rows = Math.ceil(H / C);
    ctx.clearRect(0, 0, W, H);
    pstr += (ptgt - pstr) * 0.09;
    const tv = target(cols, rows), ease = still || view[2] === 0 ? 1 : 0.075;
    for (let i = 0; i < 3; i++) view[i] += (tv[i] - view[i]) * ease;
    const [vx, vy, vw] = view, vh = (vw * rows) / cols;
    /* full detail once a canvas cell covers less than about two cells of the print, the resampled strip otherwise */
    if (rest.h !== rows) resample(rows);
    const fine = rows / vh > 0.6, sp = fine ? WAVE : rest, f = fine ? 1 : rest.s;
    const t = clk * 0.02, tick = Math.floor(clk / 8), fall = Math.floor(clk / 5), R = H * 0.3;

    for (let c = 0; c < cols; c++) {
      const heave = Math.sin(c * 0.075 - t * 1.4) * 1.25 + Math.sin(c * 0.021 + t * 0.6) * 0.8;
      for (let r = 0; r < rows; r++) {
        let fc = c, fr = r + heave;
        if (pstr > 0.01) {
          const dx = (c + 0.5) * C - pmx, dy = (r + 0.5) * C - pmy, d = Math.hypot(dx, dy) + 0.001;
          if (d < R) {
            if (d < R * 0.22 * pstr) continue; /* clear hole under the cursor */
            const k = (1 - d / R) ** 2 * pstr * R * 0.55;
            fc = c - ((dx / d) * k) / C; fr = r + heave - ((dy / d) * k) / C;
          }
        }
        const px = vx + (fc / cols) * vw, py = vy + (fr / rows) * vh; /* in WAVE cells */
        const sx = Math.floor(px * f), sy = Math.floor(py * f);
        if (sx < 0 || sx >= sp.w || sy < 0 || sy >= sp.h) continue;
        let k = sp.px[sy * sp.w + sx], al = 1;
        if (k === 0) {
          /* spray drifting down through the air beneath the crest */
          const h = (px - WAVE.x0) / WAVE.w0, v = py / WAVE.h;
          if (h > 0.3 && h < 0.72 && v > 0.12 && v < 0.72 && hash2(c * 3.7, r - fall + c * 0.31) < 0.014) { k = 4; al = 0.75; } else continue;
        } else if (k === 4) { if (hash2(c + tick * 0.37, r * 1.3) < 0.05) k = 3; }
        else if (k === 1) { if (hash2(c * 1.9 - tick * 0.21, r * 2.3) < 0.02) k = 4; }
        else if (k === 6) al = 0.45;
        ctx.globalAlpha = al; ctx.fillStyle = INK[k];
        ctx.fillRect(c * C, r * C, C - 1, C - 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  if (still) { clk = 120; settle(); new ResizeObserver(settle).observe(cv); return; }
  const loop = () => { if (st.on && st.w && !document.hidden) { clk++; frame(); } requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
