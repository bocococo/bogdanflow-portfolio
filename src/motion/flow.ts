/* Process visual: Van Gogh's Starry Night on the page's 9px grid (starry-data.ts).
   The sky drifts and the stars pulse. Each step below frames a different part of the painting:
   hover (or tap) a step and the view glides in on it. The cursor pushes the pixels apart. */
import { fit, hash2, reduced } from './util';
import { STARRY, STARRY_S } from './starry-data';

/* the painting's own colours (with Webflow blue as its middle blue), the same in both themes */
const SKY = { deep: '#1b3a7a', mid: '#146ef5', pale: '#9fd0e8', cream: '#fff1cf', gold: '#ffd23f', tree: '#0f2a26' };

/* centre x, centre y and width of the view in the painting (0..1); the height follows the canvas shape.
   The last one is the resting view: the full width of the sky. */
const VIEWS = [
  [0.2, 0.2, 0.46],   /* Read: the stars and the cypress */
  [0.5, 0.42, 0.46],  /* Build: the great swirl */
  [0.8, 0.17, 0.42],  /* Animate: the moon */
  [0.6, 0.84, 0.46],  /* Hand over: the village asleep */
  [0.5, 0.34, 1],
];

export function initFlow() {
  const cv = document.getElementById('flow') as HTMLCanvasElement | null;
  if (!cv) return;
  const st = fit(cv), ctx = st.ctx, C = 9, still = reduced();
  let clk = 0, pmx = 0, pmy = 0, pstr = 0, ptgt = 0, ST = -1;
  const view = [0.5, 0.34, 1];
  const stars: { x: number; y: number; t0: number }[] = []; /* stars the visitor adds, in painting coordinates */
  let vx = 0, vy = 0, vw = 1, vh = 1;
  cv.addEventListener('click', (e) => {
    const r = cv.getBoundingClientRect();
    stars.push({ x: vx + ((e.clientX - r.left) / r.width) * vw, y: vy + ((e.clientY - r.top) / r.height) * vh, t0: clk });
    if (stars.length > 14) stars.shift();
    if (still) requestAnimationFrame(settle);
  });

  cv.addEventListener('pointermove', (e) => { const r = cv.getBoundingClientRect(); pmx = e.clientX - r.left; pmy = e.clientY - r.top; ptgt = 1; }, { passive: true });
  cv.addEventListener('pointerleave', () => { ptgt = 0; });
  document.querySelectorAll<HTMLElement>('#process .step').forEach((el, i) => {
    el.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') ST = i; });
    el.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch' && ST === i) ST = -1; });
    el.addEventListener('click', () => { if (!matchMedia('(hover: hover)').matches) { ST = ST === i ? -1 : i; if (still) requestAnimationFrame(settle); } });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect(), x = Math.max(0, Math.min(r.width - 62, e.clientX - r.left - 31));
      el.style.setProperty('--lx', `${Math.round(x / 9) * 9}px`); /* the pixel line under the step tracks the cursor on the 9px grid */
    }, { passive: true });
  });

  function frame() {
    const W = st.w, H = st.h, cols = Math.ceil(W / C), rows = Math.ceil(H / C);
    ctx.clearRect(0, 0, W, H);
    pstr += (ptgt - pstr) * 0.09;
    const tv = VIEWS[ST < 0 ? 4 : ST], ease = still ? 1 : 0.075;
    for (let i = 0; i < 3; i++) view[i] += (tv[i] - view[i]) * ease;
    /* pick the sprite whose resolution matches the current zoom */
    const sp = cols / view[2] > STARRY_S.w * 1.25 ? STARRY : STARRY_S;
    /* view rectangle from its centre, kept inside the painting */
    vw = view[2]; vh = Math.min(1, (vw * (sp.w / sp.h) * rows) / cols);
    vx = Math.max(0, Math.min(1 - vw, view[0] - vw / 2)); vy = Math.max(0, Math.min(1 - vh, view[1] - vh / 2));
    const t = clk * 0.02, tick = Math.floor(clk / 9), R = H * 0.26;
    const colors = ['', SKY.deep, SKY.mid, SKY.pale, SKY.cream, SKY.gold, SKY.tree];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let fc = c, fr = r;
        if (pstr > 0.01) {
          const dx = (c + 0.5) * C - pmx, dy = (r + 0.5) * C - pmy, d = Math.hypot(dx, dy) + 0.001;
          if (d < R) {
            if (d < R * 0.22 * pstr) continue; /* clear hole under the cursor */
            const f = (1 - d / R) ** 2 * pstr * R * 0.55;
            fc = c - ((dx / d) * f) / C; fr = r - ((dy / d) * f) / C;
          }
        }
        /* position in the painting, then let the sky drift: brush strokes slide along slow crossing waves */
        let px = vx + (fc / cols) * vw, py = vy + (fr / rows) * vh;
        const sky = Math.max(0, 1 - py / 0.62);
        if (sky > 0) {
          px += (Math.sin(py * 34 + t * 1.3) * 0.007 + Math.sin(py * 13 - t * 0.7 + px * 9) * 0.006) * sky;
          py += Math.cos(px * 27 - t * 1.1) * 0.006 * sky;
        }
        const sx = Math.floor(px * sp.w), sy = Math.floor(py * sp.h);
        if (sx < 0 || sx >= sp.w || sy < 0 || sy >= sp.h) continue;
        let k = sp.rows[sy].charCodeAt(sx) - 48;
        if (k === 5) { if (hash2(sx + tick * 0.41, sy * 1.7) < 0.14) k = 4; }       /* stars and moon pulse */
        else if (k === 4) { if (hash2(sx * 1.3 - tick * 0.29, sy) < 0.05) k = 5; }
        else if (k === 3) { if (hash2(sx - tick * 0.23, sy * 2.1) < 0.03) k = 4; }
        ctx.fillStyle = colors[k];
        ctx.fillRect(c * C, r * C, C - 1, C - 1);
      }
    }
    /* added stars: a gold core with a pale halo that breathes, like the ones in the painting; they fade after a while */
    for (let i = stars.length - 1; i >= 0; i--) {
      const s = stars[i], age = (clk - s.t0) / 60, life = still ? 1 : Math.max(0, Math.min(1, age * 4, (16 - age) / 3));
      if (age > 16 && !still) { stars.splice(i, 1); continue; }
      const cc = Math.round(((s.x - vx) / vw) * cols), cr = Math.round(((s.y - vy) / vh) * rows), zoom = 1 / vw;
      const rad = (2.2 + Math.sin(t * 2.2 + i * 1.7) * 0.7) * Math.min(2, zoom) * life;
      for (let dr = -6; dr <= 6; dr++) for (let dc = -6; dc <= 6; dc++) {
        const d = Math.hypot(dc, dr);
        if (d > rad + 1.6) continue;
        const ring = d <= rad * 0.55 ? SKY.gold : d <= rad ? (hash2(cc + dc + tick, cr + dr) < 0.75 ? SKY.cream : SKY.gold) : (dc + dr + tick) % 2 === 0 ? SKY.pale : '';
        if (!ring) continue;
        ctx.fillStyle = ring; ctx.fillRect((cc + dc) * C, (cr + dr) * C, C - 1, C - 1);
      }
    }
  }
  function settle() { if (st.w) frame(); }

  if (still) { clk = 120; settle(); new ResizeObserver(settle).observe(cv); return; }
  const loop = () => { if (st.on && st.w && !document.hidden) { clk++; frame(); } requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
