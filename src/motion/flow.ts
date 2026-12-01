/* Process visual: loose pixels on the left resolve into moving lines, ripple, then lock into solid bars.
   The four quarters map to Read / Build / Animate / Hand over. The cursor pushes the pixels apart;
   hovering a step below keeps its quarter lit while the rest recede. */
import { PAL, fit, hash1, hash2, smooth, reduced } from './util';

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

  function frame() {
    const W = st.w, H = st.h, cols = Math.ceil(W / C), rows = Math.ceil(H / C), mid = rows / 2;
    ctx.clearRect(0, 0, W, H);
    pstr += (ptgt - pstr) * 0.09;
    for (let e = 0; e < 4; e++) EM[e] += ((ST < 0 || ST === e ? 1 : 0.16) - EM[e]) * 0.07;
    const R = H * 0.55, drift = Math.floor(clk * 0.07);

    for (let c = 0; c < cols; c++) {
      const u = c / cols;
      const order = smooth((u - 0.2) / 0.2), ripple = smooth((u - 0.47) / 0.08) * (1 - smooth((u - 0.72) / 0.08)), solid = smooth((u - 0.73) / 0.08);
      const off = Math.round(Math.sin(c * 0.21 - clk * 0.06) * ripple * rows * 0.13);
      const half = rows * (0.49 - 0.17 * order + 0.05 * solid), a = emph(u);
      for (let r = 0; r < rows; r++) {
        let sc = c, sr = r;
        if (pstr > 0.01) {
          const dx = (c + 0.5) * C - pmx, dy = (r + 0.5) * C - pmy, d = Math.hypot(dx, dy) + 0.001;
          if (d < R) {
            if (d < R * 0.2 * pstr) continue; /* clear hole under the cursor */
            const f = (1 - d / R) ** 2 * pstr * R * 0.5;
            sc = Math.round(c - ((dx / d) * f) / C); sr = Math.round(r - ((dy / d) * f) / C);
          }
        }
        const rr = sr - off, dist = Math.abs(rr + 0.5 - mid);
        if (dist > half) continue;

        const loose = hash2(sc - drift + rr * 3.3, rr * 1.7) < 0.2 * (1 - order) * (1 - (dist / half) * 0.5);
        let line = false, hot = false;
        if (order > 0.02) {
          const lane = rr >> 1, speed = 0.09 + hash1(lane + 0.5) * 0.09, len = 5 + ((hash1(lane * 3.1 + 2) * 7) | 0);
          const seg = Math.floor((sc - Math.floor(clk * speed)) / len), hv = hash2(seg, lane);
          const on = hv < 0.36 + 0.42 * solid && hash2(sc * 0.7 + lane, seg) < order * 1.4;
          line = on && ((rr & 1) === 0 || (solid > 0.5 && lane % 3 !== 2));
          hot = hv < 0.07;
        }
        if (!loose && !line) continue;
        if (line) {
          ctx.globalAlpha = a;
          ctx.fillStyle = hot ? PAL.sig : solid > 0.5 ? PAL.c4 : ripple > 0.5 ? PAL.c3 : PAL.c2;
        } else {
          ctx.globalAlpha = a * (0.3 + 0.6 * hash2(sc * 2.1, rr * 0.9));
          ctx.fillStyle = hash2(sc, rr + 7) < 0.82 ? PAL.c2 : PAL.c3;
        }
        ctx.fillRect(c * C, r * C, C - 1, C - 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  if (still) { clk = 400; const once = () => st.w && frame(); once(); new ResizeObserver(once).observe(cv); return; }
  const loop = () => { if (st.on && st.w && !document.hidden) { clk++; frame(); } requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
