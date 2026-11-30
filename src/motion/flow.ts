/* Process visual: a pixel sea after Hokusai's Great Wave. Ripples on the left (Read) build into a swell (Build),
   rise into one great breaking wave with foam claws (Animate), then settle into calm water under a rising sun
   (Hand over). The water follows the cursor; hovering a step keeps its quarter lit while the rest recede. */
import { PAL, fit, hash2, smooth, reduced } from './util';

export function initFlow() {
  const cv = document.getElementById('flow') as HTMLCanvasElement | null;
  if (!cv) return;
  const st = fit(cv), ctx = st.ctx, C = 9, still = reduced();
  let clk = 0, pmx = 0, pmy = 0, pstr = 0, ptgt = 0, ST = -1;
  const EM = [1, 1, 1, 1];

  cv.addEventListener('pointermove', (e) => { const r = cv.getBoundingClientRect(); pmx = e.clientX - r.left; pmy = e.clientY - r.top; ptgt = 1; }, { passive: true });
  cv.addEventListener('pointerleave', () => { ptgt = 0; });
  document.querySelectorAll<HTMLElement>('#process .step').forEach((el, i) => {
    el.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') ST = i; });
    el.addEventListener('pointerleave', () => { if (ST === i) ST = -1; });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect(), x = Math.max(0, Math.min(r.width - 62, e.clientX - r.left - 31));
      el.style.setProperty('--lx', `${Math.round(x / 9) * 9}px`); /* the pixel line under the step tracks the cursor on the 9px grid */
    }, { passive: true });
  });

  const emph = (u: number) => {
    const g = u * 4 - 0.5, q = Math.floor(g), f = smooth((g - q - 0.35) / 0.3), cl = (n: number) => Math.max(0, Math.min(3, n));
    return EM[cl(q)] + (EM[cl(q + 1)] - EM[cl(q)]) * f;
  };
  const cell = (c: number, r: number, col: string, a: number) => { ctx.globalAlpha = a; ctx.fillStyle = col; ctx.fillRect(c * C, r * C, C - 1, C - 1); };

  function frame() {
    const W = st.w, H = st.h, cols = Math.ceil(W / C), rows = Math.ceil(H / C);
    ctx.clearRect(0, 0, W, H);
    pstr += (ptgt - pstr) * 0.09;
    for (let e = 0; e < 4; e++) EM[e] += ((ST < 0 || ST === e ? 1 : 0.16) - EM[e]) * 0.07;
    const t = clk * 0.022, base = H * 0.8, lam = Math.max(150, W * 0.17), tick = Math.floor(clk / 7);

    /* sun over the calm water on the right */
    const sx = W * 0.9, sy = H * 0.3 + Math.sin(t * 0.5) * C * 0.6, sr = H * 0.13, aSun = emph(0.9);
    for (let r = Math.floor((sy - sr) / C); r <= Math.ceil((sy + sr) / C); r++) for (let c = Math.floor((sx - sr) / C); c <= Math.ceil((sx + sr) / C); c++) {
      const d = Math.hypot((c + 0.5) * C - sx, (r + 0.5) * C - sy);
      if (d <= sr) cell(c, r, d < sr * 0.5 ? PAL.sig : PAL.c4, aSun);
    }

    const surf = new Float32Array(cols), crest = new Float32Array(cols), amp = new Float32Array(cols);
    for (let c = 0; c < cols; c++) {
      const u = c / cols, x = c * C;
      const great = Math.exp(-((u - 0.6) ** 2) / (2 * 0.085 ** 2));
      const A = H * (0.035 + 0.11 * smooth((u - 0.16) / 0.3) + 0.4 * great) * (1 - 0.93 * smooth((u - 0.72) / 0.07)) + H * 0.012;
      const ph = (x / lam) * 6.2832 - t * 2.1, w = 0.5 + 0.5 * Math.sin(ph + 0.85 * Math.cos(ph)); /* skewed: steep leading face */
      let y = base - A * w - Math.sin(x * 0.045 + t * 3.1) * H * 0.008;
      if (pstr > 0.01) { const k = pstr * Math.exp(-((x - pmx) ** 2) / (2 * (H * 0.3) ** 2)) * 0.85; y += (Math.min(pmy, base) - y) * k; } /* the water reaches for the cursor */
      surf[c] = y; crest[c] = w; amp[c] = A;
    }

    for (let c = 0; c < cols; c++) {
      const u = c / cols, a = emph(u), top = Math.floor(surf[c] / C), big = amp[c] > H * 0.16;
      const foamRows = crest[c] > 0.7 && amp[c] > H * 0.07 ? 1 + Math.floor((crest[c] - 0.7) * (big ? 12 : 5)) : 0;
      for (let r = Math.max(0, top); r < rows; r++) {
        const d = r - top;
        let col: string, al = 1;
        if (d < foamRows) col = hash2(c + tick * 0.3, r) < 0.88 ? PAL.foam : PAL.c3;
        else if (d < foamRows + 2) col = PAL.c3;
        else {
          /* striped body that follows the contour, like the hollow of the print's wave */
          const stripe = Math.floor((d + Math.sin(c * 0.16 - t * 2) * 1.5) / 3) % 2 === 0;
          col = d < 9 ? (stripe ? PAL.c2 : PAL.c3) : stripe ? PAL.c1 : PAL.c2;
          al = Math.max(0.28, 1 - (d / rows) * 0.9);
          if (hash2(c * 1.3 - tick * 0.5, r * 2.1) < 0.012) { col = PAL.foam; al = 0.9; }
        }
        cell(c, r, col, a * al);
      }
      /* foam claws: fingers that hang forward off the crest, and spray thrown above it */
      if (big && crest[c] > 0.86) {
        const K = Math.round((amp[c] / C) * 0.42);
        for (let k = 1; k <= K; k++) {
          const cc = c + k, drop = Math.floor(k * k * 0.1), len = Math.max(1, Math.round(3 * (1 - k / K)));
          if (cc >= cols) break;
          for (let j = 0; j < len; j++) if (hash2(c * 7.1 + k + tick, j) < 0.78) cell(cc, top + drop + j, PAL.foam, a);
          if (k % 2 === 0 && hash2(c + tick, k * 3.3) < 0.5) cell(cc, top + drop + len + 1, PAL.foam, a);
        }
        for (let s = 0; s < 3; s++) {
          const dx = Math.round((hash2(c + s * 9.7, tick) - 0.3) * 9), dy = 2 + Math.round(hash2(c * 3.1 + s, tick + 5) * 7);
          if (hash2(c * 1.9 + s, tick * 1.7) < 0.5) cell(c + dx, top - dy, s === 0 ? PAL.sig : PAL.foam, a * 0.9);
        }
      }
      /* the sun's path on the calm water */
      if (u > 0.78 && Math.abs((c + 0.5) * C - sx) < sr * 0.9) for (let r = top + 1; r < rows; r += 2) if (hash2(c + tick * 0.2, r) < 0.55) cell(c, r, hash2(c, r) < 0.3 ? PAL.sig : PAL.c4, a * Math.max(0.3, 1 - (r - top) / 9));
    }
    ctx.globalAlpha = 1;
  }

  if (still) { clk = 120; const once = () => st.w && frame(); once(); new ResizeObserver(once).observe(cv); return; }
  const loop = () => { if (st.on && st.w && !document.hidden) { clk++; frame(); } requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
