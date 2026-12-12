/* Contact section: Van Gogh's Sunflowers on the page's pixel grid (sunflowers-data.ts), beside the form. The flower
   heads sway a little above the still vase, petals and seeds flicker, and the cursor works as on the other two
   paintings: a clear hole, the picture pushed outward in whole cells, and a ring of pixels turning round the hole.
   Whole cells only, lined up with the grid behind, and the edges break up into loose pixels like the others. */
import { fit, hash2, reduced, lens, isLight, lensTarget, entrance, floodT, floodU, floodA, foamA, FOAM, SPIN } from './util';
import { CELL } from './grid';
import { SUNFLOWERS as S } from './sunflowers-data';

/* yellow and orange petals, ochre seed heads, rust, dark centres, two greens, lime centres and the cream vase; the
   table (10) is left out, so the vase stands on the page */
const INK = isLight()
  ? ['', '#eaa41c', '#f47a12', '#c06a2a', '#9a4a2a', '#4a2a22', '#5f9038', '#2f5f30', '#a3bd35', '#ffffff', '']
  : ['', '#f2c14e', '#ff9a2e', '#c97a3d', '#9a4a2a', '#4a2a22', '#6f9a4a', '#3d6a3a', '#b9cc58', '#f3eddf', ''];
const WT = [1, 1, 1, 1, 1.3, 1.6, 1.1, 1.3, 1.3, 1, 0.9];

export function initSunflowers() {
  const cv = document.getElementById('sunflowers') as HTMLCanvasElement | null;
  if (!cv) return;
  const st = fit(cv), ctx = st.ctx, C = CELL, still = reduced();
  let clk = 0, pmx = 0, pmy = 0, pstr = 0, ptgt = 0;
  const votes = new Float32Array(INK.length);
  const flood = entrance(cv, 2.2); /* the colour runs in from the top */

  const pagePos = () => { let x = 0, y = 0; for (let e: HTMLElement | null = cv; e; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; } return [x, y]; };

  function frame() {
    const [px0, py0] = pagePos(), ox = (C - (px0 % C)) % C, oy = (C - (py0 % C)) % C;
    const W = st.w, H = st.h, cols = Math.floor((W - ox) / C), rows = Math.floor((H - oy) / C);
    ctx.clearRect(0, 0, W, H);
    [pmx, pmy, ptgt] = lensTarget(cv);
    pstr += (ptgt - pstr) * 0.09;
    /* the painting fits the canvas, standing on its bottom edge */
    const sc = Math.min(cols / S.w, rows / S.h), c0 = (cols - S.w * sc) / 2, r0 = rows - S.h * sc, step = 1 / sc / 3;
    const t = clk * 0.02, tick = Math.floor(clk / 9), swayTo = S.vaseTop - 14;
    const R = Math.max(120, Math.min(210, innerHeight * 0.22)), sw = still ? 0 : (performance.now() / 1000) * SPIN;
    const T = floodT(flood);
    if (T < 0) return;

    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      /* the edges break up into loose pixels, as under the hero painting */
      const edgeD = Math.min(c + 1, cols - c, rows - r), band = 3 + 3 * (0.5 + 0.5 * Math.sin((c + r) * 0.37 + 2.1)) + hash2((c >> 1) + 3.3, r >> 2) * 3;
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
      /* sprite position of the cell's corner; the flowers above the vase sway, more towards the top */
      const y0 = (fr - r0) / sc, k0 = Math.max(0, Math.min(1, (swayTo - y0) / 40));
      const sway = (Math.sin(t * 0.9 + y0 * 0.05) * 1.3 + Math.sin(t * 1.7 + y0 * 0.13) * 0.4) * k0;
      const x0 = (fc - c0) / sc + sway;
      votes.fill(0);
      let n = 0;
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
        const sx = Math.floor(x0 + (i + 0.5) * step), sy = Math.floor(y0 + (j + 0.5) * step);
        if (sx < 0 || sx >= S.w || sy < 0 || sy >= S.h) continue;
        const v = S.px[sy * S.w + sx]; votes[v] += WT[v]; n++;
      }
      if (!n) continue;
      let k = 0;
      for (let q = 1; q < INK.length; q++) if (votes[q] > votes[k]) k = q;
      if (!k || k === 10) continue;
      /* petals catch the light now and then, seeds glow */
      if (k === 1 && hash2(c + tick * 0.37, r * 1.3) < 0.04) k = 2;
      else if (k === 3 && hash2(c * 1.7 - tick * 0.29, r) < 0.05) k = 2;
      ctx.fillStyle = INK[k];
      if (fa < 1) {
        ctx.globalAlpha = fa; ctx.fillRect(ox + c * C, oy + r * C, C - 1, C - 1);
        ctx.globalAlpha = foamA(fa); ctx.fillStyle = FOAM; ctx.fillRect(ox + c * C, oy + r * C, C - 1, C - 1);
        ctx.globalAlpha = 1;
      } else ctx.fillRect(ox + c * C, oy + r * C, C - 1, C - 1);
    }
  }

  if (still) { clk = 120; const once = () => st.w && frame(); once(); new ResizeObserver(once).observe(cv); return; }
  const loop = () => { if (st.on && st.w && !document.hidden) { clk++; frame(); } requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
