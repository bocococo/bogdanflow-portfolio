/* Process visual: Hokusai's Great Wave, rebuilt on the page's 9px grid from a seven-class sprite (wave-data.ts).
   The sea heaves, foam flickers, spray falls under the claw. The cursor pushes the pixels apart;
   hovering a step below keeps its quarter of the picture lit while the rest recede. */
import { fit, hash2, smooth, reduced } from './util';
import { WAVE_WIDE, WAVE_TALL } from './wave-data';

/* the print's classes in the site colours: navy, Webflow blue, light blue, foam, Claude-orange boats, a purple dusk */
const INK = ['', '#16246b', '#146ef5', '#8fb6ff', '#eef1ff', '#d97757', '#7b5cff'];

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
    const W = st.w, H = st.h, cols = Math.ceil(W / C), rows = Math.ceil(H / C);
    const sp = W / H < 1.62 ? WAVE_TALL : WAVE_WIDE;
    ctx.clearRect(0, 0, W, H);
    pstr += (ptgt - pstr) * 0.09;
    for (let e = 0; e < 4; e++) EM[e] += ((ST < 0 || ST === e ? 1 : 0.16) - EM[e]) * 0.07;
    const t = clk * 0.02, tick = Math.floor(clk / 8), fall = Math.floor(clk / 5), R = H * 0.3;
    /* on the light page the foam needs a tint to show, and the dusk is kept faint */
    const light = document.documentElement.dataset.theme === 'light';
    const colors = light ? ['', INK[1], INK[2], INK[3], '#c3d1ff', INK[5], INK[6]] : INK;

    for (let c = 0; c < cols; c++) {
      const u = c / cols, a = emph(u), heave = Math.sin(c * 0.075 - t * 1.4) * 1.25 + Math.sin(c * 0.021 + t * 0.6) * 0.8;
      for (let r = 0; r < rows; r++) {
        let fc = c, fr = r + heave;
        if (pstr > 0.01) {
          const dx = (c + 0.5) * C - pmx, dy = (r + 0.5) * C - pmy, d = Math.hypot(dx, dy) + 0.001;
          if (d < R) {
            if (d < R * 0.22 * pstr) continue; /* clear hole under the cursor */
            const f = (1 - d / R) ** 2 * pstr * R * 0.55;
            fc = c - ((dx / d) * f) / C; fr = r + heave - ((dy / d) * f) / C;
          }
        }
        const sx = Math.floor((fc / cols) * sp.w), sy = Math.round((fr / rows) * sp.h);
        if (sx < 0 || sx >= sp.w || sy < 0 || sy >= sp.h) continue;
        let k = sp.rows[sy].charCodeAt(sx) - 48, al = 1;
        if (k === 0) {
          /* spray drifting down through the air beneath the crest */
          const v = sy / sp.h, h = sx / sp.w;
          if (h > 0.3 && h < 0.72 && v > 0.12 && v < 0.72 && hash2(c * 3.7, r - fall + c * 0.31) < 0.014) { k = 4; al = 0.75; } else continue;
        } else if (k === 4) { if (hash2(c + tick * 0.37, r * 1.3) < 0.05) k = 3; }
        else if (k === 1) { if (hash2(c * 1.9 - tick * 0.21, r * 2.3) < 0.02) k = 4; }
        else if (k === 6) al = light ? 0.22 : 0.45;
        ctx.globalAlpha = a * al; ctx.fillStyle = colors[k];
        ctx.fillRect(c * C, r * C, C - 1, C - 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  if (still) { clk = 120; const once = () => st.w && frame(); once(); new ResizeObserver(once).observe(cv); return; }
  const loop = () => { if (st.on && st.w && !document.hidden) { clk++; frame(); } requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
