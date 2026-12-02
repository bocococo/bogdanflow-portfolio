/* Process visual: Hokusai's Great Wave on the page's 9px grid (wave-data.ts), the full width of the screen.
   The sea heaves, foam flickers, spray falls under the claw and through the grey sky, the sky darkens towards
   the horizon as in the print, and the cursor pushes the pixels apart. Each step below frames its own part of
   the print: hover (or tap) a step and the view glides in on it, like a loupe over the woodblock. On wide screens
   the steps stand in a column over the right end of the print, and the wave breaks up into pixels before them;
   its bottom edge breaks up too, like the hero painting's. */
import { fit, hash2, reduced, lens, whirl } from './util';
import { WAVE } from './wave-data';
import type { Sprite } from './wave-data';

/* the print's classes: navy, Webflow blue, a greyer pale blue, the print's cream foam, Claude-orange boats,
   and the grey of the sky behind Fuji */
const INK = ['', '#16246b', '#146ef5', '#9cc2ea', '#f3eddf', '#d97757', '#8a83a6'];

/* centre x across the print (0..1), centre y down its height (0..1) and zoom, for each step */
const VIEWS = [
  [0.4, 0.25, 2.6],  /* Read: the crest, where the motion starts */
  [0.14, 0.7, 2.6],  /* Build: the boat and its crew under the wave */
  [0.55, 0.38, 2.6], /* Animate: the claws and the falling spray */
  [0.7, 0.72, 2.4],  /* Hand over: Fuji and the far boat, calm in the middle of it all */
];

export function initFlow() {
  const cv = document.getElementById('flow') as HTMLCanvasElement | null;
  if (!cv) return;
  const st = fit(cv), ctx = st.ctx, C = 9, still = reduced();
  let clk = 0, pmx = 0, pmy = 0, pstr = 0, ptgt = 0, ST = -1, lastMove = 0;
  const waveWhirl = whirl();
  const view = [0, 0, 0]; /* current view: left, top and width in WAVE cells (height follows the canvas shape) */
  const settle = () => { if (st.w) frame(); };
  const panel = document.querySelector<HTMLElement>('#process .steps');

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
      if ((best === 4 || best === 0) && v[1] >= 3) best = 1;      /* a printed outline crossing the cell */
      else if ((best === 1 || best === 2) && v[4] >= 2) best = 4; /* a white fleck on the dark water */
      px[Y * w + X] = best;
    }
    rest = { w, h: rows, x0: WAVE.x0 * s, w0: WAVE.w0 * s, px, s };
  }

  cv.addEventListener('pointermove', (e) => { const r = cv.getBoundingClientRect(); pmx = e.clientX - r.left; pmy = e.clientY - r.top; ptgt = 1; lastMove = performance.now() / 1000; }, { passive: true });
  cv.addEventListener('pointerleave', () => { ptgt = 0; });
  /* the column's pixel line follows the cursor up and down on the 9px grid; CSS eases it between positions */
  panel?.addEventListener('pointermove', (e) => {
    const r = panel.getBoundingClientRect(), y = Math.max(0, Math.min(r.height - 62, e.clientY - r.top - 31));
    panel.style.setProperty('--ry', `${Math.round(y / 9) * 9}px`);
  }, { passive: true });
  document.querySelectorAll<HTMLElement>('#process .step').forEach((el, i) => {
    el.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') { ST = i; if (still) requestAnimationFrame(settle); } });
    el.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch' && ST === i) { ST = -1; if (still) requestAnimationFrame(settle); } });
    el.addEventListener('click', () => { if (!matchMedia('(hover: hover)').matches) { ST = ST === i ? -1 : i; if (still) requestAnimationFrame(settle); } });
    el.addEventListener('pointermove', (e) => {
      /* in a row, the pixel line under the step tracks the cursor on the 9px grid */
      const r = el.getBoundingClientRect(), x = Math.max(0, Math.min(r.width - 62, e.clientX - r.left - 31));
      el.style.setProperty('--lx', `${Math.round(x / 9) * 9}px`);
    }, { passive: true });
  });

  /* where the view should be: the whole height with the extra sea split two parts left to one part right,
     or a step's close-up; always inside the strip */
  function target(cols: number, rows: number, vis: number) {
    const { w: EW, h: EH, x0, w0 } = WAVE, asp = cols / rows;
    if (ST < 0) {
      /* at rest the print spans the whole canvas; where the steps sit over its right end it is simply not drawn */
      const vw = Math.min(EW, EH * asp), vx = vw >= w0 ? x0 - ((vw - w0) * 2) / 3 : x0 + (w0 - vw) * 0.3;
      return [Math.max(0, Math.min(EW - vw, vx)), 0, vw];
    }
    /* a close-up is framed on the part of the canvas that is drawn (the first vis columns) */
    const [cx, cy, z] = VIEWS[ST], vh = EH / z, seen = (vh * vis) / rows;
    const vx = Math.max(0, Math.min(EW - seen, x0 + cx * w0 - seen / 2)), vy = Math.max(0, Math.min(EH - vh, cy * EH - vh / 2));
    return [vx, vy, (vh * cols) / rows];
  }

  /* the canvas's position on the page, without transforms, so its cells can sit on the page's 9px grid */
  const pagePos = () => { let x = 0, y = 0; for (let e: HTMLElement | null = cv!; e; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; } return [x, y]; };

  function frame() {
    const [px0, py0] = pagePos(), ox = (C - (px0 % C)) % C, oy = (C - (py0 % C)) % C;
    /* only whole cells, lined up with the grid behind */
    const W = st.w, H = st.h, cols = Math.floor((W - ox) / C), rows = Math.floor((H - oy) / C);
    ctx.clearRect(0, 0, W, H);
    pstr += (ptgt - pstr) * 0.09;
    /* on wide screens the steps stand over the right end of the canvas: the wave stops short of them and its edge
       breaks up into loose pixels, like the bottom of the hero painting */
    const cr = cv!.getBoundingClientRect(), pr = panel && getComputedStyle(panel).position === 'absolute' ? panel.getBoundingClientRect() : null;
    const vis = pr ? Math.max(8, Math.min(cols, Math.floor((pr.left - cr.left - 18 - ox) / C))) : cols;
    const tv = target(cols, rows, vis), ease = still || view[2] === 0 ? 1 : 0.075;
    for (let i = 0; i < 3; i++) view[i] += (tv[i] - view[i]) * ease;
    const [vx, vy, vw] = view, vh = (vw * rows) / cols;
    /* full detail once a canvas cell covers less than about two cells of the print, the resampled strip otherwise */
    if (rest.h !== rows) resample(rows);
    const fine = rows / vh > 0.6, sp = fine ? WAVE : rest, f = fine ? 1 : rest.s;
    const t = clk * 0.02, tick = Math.floor(clk / 8), fall = Math.floor(clk / 5);
    const R = Math.max(120, Math.min(210, innerHeight * 0.22)), sw = still ? 0 : waveWhirl(performance.now() / 1000, lastMove); /* the same lens as the hero painting */

    for (let c = 0; c < cols; c++) {
      const heave = Math.sin(c * 0.075 - t * 1.4) * 0.45 + Math.sin(c * 0.021 + t * 0.6) * 0.3; /* a gentle swell, so the print keeps its lines */
      for (let r = 0; r < rows; r++) {
        if (pr) {
          const left = vis - c, edge = 3 + 4 * (0.5 + 0.5 * Math.sin(r * 0.37 + 1.3)) + hash2((r >> 1) + 3.3, c >> 2) * 4;
          if (left <= 0 || (left < edge && hash2(r + 2.2, c) < 1 - left / edge)) continue;
        }
        /* the bottom edge breaks up the same way, as under the hero painting */
        const below = rows - r, bedge = 3 + 4 * (0.5 + 0.5 * Math.sin(c * 0.37 + 0.7)) + hash2((c >> 1) + 3.3, r >> 2) * 4;
        if (below < bedge && hash2(c + 2.2, r + 0.5) < 1 - below / bedge) continue;
        let fc = c, fr = r + heave;
        if (pstr > 0.01) {
          const dx = ox + (c + 0.5) * C - pmx, dy = oy + (r + 0.5) * C - pmy, d = Math.hypot(dx, dy) + 0.001;
          if (d < R) {
            /* as on the hero: the hole is the cursor, the water is pushed outward in whole cells and whirls while it rests */
            const q = lens(dx, dy, d, R, pstr, sw);
            if (!q) continue;
            fc = c + Math.round((q[0] - dx) / C); fr = r + heave + Math.round((q[1] - dy) / C);
          }
        }
        const px = vx + (fc / cols) * vw, py = vy + (fr / rows) * vh; /* in WAVE cells */
        const sx = Math.floor(px * f), sy = Math.floor(py * f);
        if (sx < 0 || sx >= sp.w || sy < 0 || sy >= sp.h) continue;
        let k = sp.px[sy * sp.w + sx], al = 1;
        const h = (px - WAVE.x0) / WAVE.w0, v = py / WAVE.h;
        const spray = h > 0.36 && h < 0.64 && v > 0.12 && v < 0.8 && hash2(c * 3.7, r - fall + c * 0.31) < 0.012; /* under the claw only, as in the print */
        if (k === 0) {
          /* spray drifting down through the air beneath the crest */
          if (spray) { k = 4; al = 0.75; } else continue;
        } else if (k === 4) { if (hash2(c + tick * 0.37, r * 1.3) < 0.05) k = 3; }
        else if (k === 1) { if (hash2(c * 1.9 - tick * 0.21, r * 2.3) < 0.02) k = 4; }
        else if (k === 6) {
          /* the grey sky deepens towards the horizon, and the spray falls through it */
          if (spray) k = 4; else al = 0.08 + 0.74 * Math.min(1, Math.max(0, (v - 0.66) / 0.28));
        }
        ctx.globalAlpha = al; ctx.fillStyle = INK[k];
        ctx.fillRect(ox + c * C, oy + r * C, C - 1, C - 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  if (still) { clk = 120; settle(); new ResizeObserver(settle).observe(cv); return; }
  const loop = () => { if (st.on && st.w && !document.hidden) { clk++; frame(); } requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
