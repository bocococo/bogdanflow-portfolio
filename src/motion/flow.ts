/* Process visual: Hokusai's Great Wave on the page's pixel grid (wave-data.ts), the full width of the screen.
   The sea heaves, foam flickers, spray falls under the claw and through the grey sky, the grey sky behind Fuji
   is a flat field of mixed pixels, and the cursor pushes the pixels apart. Each step below frames its own part of
   the print: hover (or tap) a step and the view glides in on it, like a loupe over the woodblock. On wide screens
   the steps stand in a column over the right end of the print, and the wave breaks up into pixels before them;
   its bottom edge breaks up too, like the hero painting's. */
import { fit, hash2, reduced, lens, SPIN, lensTarget, entrance, floodT, floodU, floodA, foamA, FOAM } from './util';
import { CELL } from './grid';
import { WAVE } from './wave-data';

/* the print's classes: navy, Webflow blue, a greyer pale blue, the print's cream foam, Claude-orange boats,
   and the grey of the sky behind Fuji */
const INK = ['', '#16246b', '#146ef5', '#9cc2ea', '#f3eddf', '#d97757', '#8a83a6'];
/* the grey sky behind Fuji: every cell one of three close greys, scattered evenly, so it reads as pixels like
   the rest of the print, with no fade from top to bottom */
const SKY = ['#2a2640', '#38334f', '#48425f'];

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
  const st = fit(cv), ctx = st.ctx, C = CELL, still = reduced();
  let clk = 0, pmx = 0, pmy = 0, pstr = 0, ptgt = 0, ST = -1;
  /* the view: left, top and width in WAVE cells (height follows the canvas shape). It glides from one framing to the
     next in a fixed time with an ease in and out, so it starts gently and settles exactly, with no long creeping tail */
  let view = [0, 0, 0], from = [0, 0, 0], to = [0, 0, 0], t0 = 0;
  const DUR = 1.1, easeIO = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
  const settle = () => { if (st.w) frame(); };
  const panel = document.querySelector<HTMLElement>('#process .steps');
  const flood = entrance(cv, 2.4); /* the water runs in from the left */

  /* each canvas cell shows the weighted majority of nine samples of the print under it, at every zoom, so thin lines
     and the boats never drop out and nothing pops when the view changes scale */
  const WT = [1, 1, 1, 1.25, 1, 1.6, 0.8], votes = new Float32Array(7);

  /* the column's pixel line follows the cursor up and down on the pixel grid; CSS eases it between positions */
  panel?.addEventListener('pointermove', (e) => {
    const r = panel.getBoundingClientRect(), y = Math.max(0, Math.min(r.height - 7 * C, e.clientY - r.top - 3.5 * C));
    panel.style.setProperty('--ry', `${Math.round(y / C) * C}px`);
  }, { passive: true });
  document.querySelectorAll<HTMLElement>('#process .step').forEach((el, i) => {
    el.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') { ST = i; if (still) requestAnimationFrame(settle); } });
    el.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch' && ST === i) { ST = -1; if (still) requestAnimationFrame(settle); } });
    el.addEventListener('click', () => { if (!matchMedia('(hover: hover)').matches) { ST = ST === i ? -1 : i; if (still) requestAnimationFrame(settle); } });
    el.addEventListener('pointermove', (e) => {
      /* in a row, the pixel line under the step tracks the cursor on the pixel grid */
      const r = el.getBoundingClientRect(), x = Math.max(0, Math.min(r.width - 7 * C, e.clientX - r.left - 3.5 * C));
      el.style.setProperty('--lx', `${Math.round(x / C) * C}px`);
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

  /* the canvas's position on the page, without transforms, so its cells can sit on the page's pixel grid */
  const pagePos = () => { let x = 0, y = 0; for (let e: HTMLElement | null = cv!; e; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; } return [x, y]; };

  function frame() {
    const [px0, py0] = pagePos(), ox = (C - (px0 % C)) % C, oy = (C - (py0 % C)) % C;
    /* only whole cells, lined up with the grid behind */
    const W = st.w, H = st.h, cols = Math.floor((W - ox) / C), rows = Math.floor((H - oy) / C);
    ctx.clearRect(0, 0, W, H);
    [pmx, pmy, ptgt] = lensTarget(cv);
    if (panel && ptgt) { const r = panel.getBoundingClientRect(), cr = cv.getBoundingClientRect(); if (pmx + cr.left >= r.left && pmy + cr.top >= r.top && pmy + cr.top <= r.bottom) ptgt = 0; }
    pstr += (ptgt - pstr) * 0.09;
    /* on wide screens the steps stand over the right end of the canvas: the wave stops short of them and its edge
       breaks up into loose pixels, like the bottom of the hero painting */
    const cr = cv!.getBoundingClientRect(), pr = panel && getComputedStyle(panel).position === 'absolute' ? panel.getBoundingClientRect() : null;
    const vis = pr ? Math.max(8, Math.min(cols, Math.floor((pr.left - cr.left - 18 - ox) / C))) : cols;
    const tv = target(cols, rows, vis), now = performance.now() / 1000;
    if (still || view[2] === 0) { view = tv; from = tv; to = tv; }
    else if (tv.some((v, i) => Math.abs(v - to[i]) > 0.01)) { from = view; to = tv; t0 = now; }
    const u = Math.min(1, (now - t0) / DUR);
    if (u >= 1) view = to;
    else {
      /* centre moves, width scales in log space, both on the same ease */
      const e = easeIO(u), w = Math.exp(Math.log(from[2]) + (Math.log(to[2]) - Math.log(from[2])) * e), k = rows / cols;
      const cx = from[0] + from[2] / 2 + (to[0] + to[2] / 2 - from[0] - from[2] / 2) * e;
      const cy = from[1] + (from[2] * k) / 2 + (to[1] + (to[2] * k) / 2 - from[1] - (from[2] * k) / 2) * e;
      view = [cx - w / 2, cy - (w * k) / 2, w];
    }
    const [vx, vy, vw] = view, vh = (vw * rows) / cols, sx3 = vw / cols / 3, sy3 = vh / rows / 3;
    const t = clk * 0.02, tick = Math.floor(clk / 8), fall = Math.floor(clk / 5);
    const R = Math.max(120, Math.min(210, innerHeight * 0.22)), sw = still ? 0 : (performance.now() / 1000) * SPIN; /* the same lens as the hero painting */
    const T = floodT(flood);
    if (T < 0) return;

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
        const fa = T > 8 ? 1 : floodA(T, floodU(c / cols, r / rows, c, r));
        if (fa <= 0) continue;
        let fc = c, fr = r + heave;
        if (pstr > 0.01) {
          const dx = ox + (c + 0.5) * C - pmx, dy = oy + (r + 0.5) * C - pmy, d = Math.hypot(dx, dy) + 0.001;
          if (d < R) {
            /* as on the hero: the hole is the cursor, the water is pushed outward in whole cells, the ring round the hole turns */
            const q = lens(dx, dy, d, R, pstr, sw);
            if (!q) continue;
            fc = c + Math.round((q[0] - dx) / C); fr = r + heave + Math.round((q[1] - dy) / C);
          }
        }
        const x0 = vx + (fc / cols) * vw, y0 = vy + (fr / rows) * vh; /* the cell's corner in WAVE cells */
        votes.fill(0);
        let n = 0;
        for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
          const sx = Math.floor(x0 + (i + 0.5) * sx3), sy = Math.floor(y0 + (j + 0.5) * sy3);
          if (sx < 0 || sx >= WAVE.w || sy < 0 || sy >= WAVE.h) continue;
          const q = WAVE.px[sy * WAVE.w + sx]; votes[q] += WT[q]; n++;
        }
        if (!n) continue;
        let k = 0;
        for (let q = 1; q < 7; q++) if (votes[q] > votes[k]) k = q;
        if ((k === 4 || k === 0) && votes[1] >= 3) k = 1;           /* a printed outline crossing the cell */
        else if ((k === 1 || k === 2) && votes[4] >= 2) k = 4;      /* a white fleck on the dark water */
        const px = x0 + 1.5 * sx3, py = y0 + 1.5 * sy3;
        let al = 1;
        const h = (px - WAVE.x0) / WAVE.w0, v = py / WAVE.h;
        const spray = h > 0.36 && h < 0.64 && v > 0.12 && v < 0.8 && hash2(c * 3.7, r - fall + c * 0.31) < 0.012; /* under the claw only, as in the print */
        if (k === 0) {
          /* spray drifting down through the air beneath the crest */
          if (spray) { k = 4; al = 0.75; } else continue;
        } else if (k === 4) { if (hash2(c + tick * 0.37, r * 1.3) < 0.05) k = 3; }
        else if (k === 1) { if (hash2(c * 1.9 - tick * 0.21, r * 2.3) < 0.02) k = 4; }
        let ink = INK[k];
        if (k === 6) {
          /* the grey sky, with the spray falling through it */
          if (spray) ink = INK[4];
          else { const g = hash2(c * 1.31 + 7.7, r * 0.97 + 3.1); ink = SKY[g < 0.3 ? 0 : g < 0.75 ? 1 : 2]; }
        }
        ctx.globalAlpha = al * fa; ctx.fillStyle = ink;
        ctx.fillRect(ox + c * C, oy + r * C, C - 1, C - 1);
        if (fa < 1) { ctx.globalAlpha = foamA(fa); ctx.fillStyle = FOAM; ctx.fillRect(ox + c * C, oy + r * C, C - 1, C - 1); }
      }
    }
    ctx.globalAlpha = 1;
  }

  if (still) { clk = 120; settle(); new ResizeObserver(settle).observe(cv); return; }
  const loop = () => { if (st.on && st.w && !document.hidden) { clk++; frame(); } requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
