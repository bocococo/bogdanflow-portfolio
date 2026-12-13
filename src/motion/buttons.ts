/* Buttons: on hover (or keyboard focus) a button changes colour in the page's own pixels. Cells of the 7px grid,
   lined up with the grid behind the page, turn a deeper shade in a soft wave that spreads from where the pointer came
   in; each cell grows from a dot to a full square as it fades in, so the colour settles into one even fill. Leaving
   runs the wave back out from where the pointer left. The label turns white part way through. The button's own
   colour stays underneath; the deeper shade is drawn on a canvas between it and the label. */
import { hash2, reduced } from './util';
import { CELL } from './grid';

const SPREAD = 260; /* ms from the first cell to the farthest one */
const JITTER = 70; /* ms of unevenness in the wave, so it reads as pixels rather than a circle */
const DUR = 260; /* ms one cell takes */

export function initButtons() {
  const C = CELL, still = reduced();
  document.querySelectorAll<HTMLElement>('.btn, .toplink').forEach((b) => {
    const lbl = document.createElement('span'); lbl.className = 'lbl';
    while (b.firstChild) lbl.appendChild(b.firstChild);
    const fx = document.createElement('span'); fx.className = 'pxfx'; fx.setAttribute('aria-hidden', 'true');
    const cv = document.createElement('canvas'); fx.appendChild(cv);
    b.append(fx, lbl);
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    let W = 0, H = 0, ox = 0, oy = 0, cols = 0, rows = 0, ink = '#b4573b';
    let v = new Float32Array(0), from = new Float32Array(0), wait = new Float32Array(0);
    let goal = 0, t0 = 0, raf = 0, over = false;

    /* the cells over the button, at multiples of the cell on the page; only laid out while nothing is showing */
    const layout = () => {
      const r = fx.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
      W = r.width; H = r.height;
      cv.width = Math.ceil(W * dpr); cv.height = Math.ceil(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ox = -Math.round(((((r.left) % C) + C) % C) * dpr) / dpr; oy = -Math.round(((((r.top + scrollY) % C) + C) % C) * dpr) / dpr;
      cols = Math.ceil((W - ox) / C); rows = Math.ceil((H - oy) / C);
      const n = cols * rows;
      v = new Float32Array(n); from = new Float32Array(n); wait = new Float32Array(n);
      ink = getComputedStyle(b).getPropertyValue('--hov').trim() || ink;
    };

    const draw = (t: number) => {
      raf = 0;
      let busy = false;
      ctx.clearRect(0, 0, W, H); ctx.fillStyle = ink;
      for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) {
        const k = still ? 1 : Math.max(0, Math.min(1, (t - t0 - wait[i]) / DUR));
        if (k < 1) busy = true;
        v[i] = from[i] + (goal - from[i]) * (1 - (1 - k) ** 3);
        if (v[i] < 0.01) continue;
        /* a dot that grows to the whole cell, whole pixels at every step; a full cell reaches a pixel into the next,
           so no seam shows between them */
        const s = v[i] > 0.995 ? C + 1 : Math.max(1, Math.round(C * (0.25 + 0.75 * v[i]))), d = Math.floor((C - Math.min(C, s)) / 2);
        ctx.globalAlpha = Math.min(1, v[i] * 1.4);
        ctx.fillRect(ox + c * C + d, oy + r * C + d, s, s);
      }
      ctx.globalAlpha = 1;
      if (busy) raf = requestAnimationFrame(draw);
      else if (goal === 1) ctx.fillRect(0, 0, W, H); /* settled: one even fill */
    };

    /* start a wave toward `to` from (x, y) in the button's own coordinates */
    const wave = (x: number, y: number, to: number) => {
      if (to === 1 && !v.some((a) => a > 0)) layout();
      goal = to; t0 = performance.now(); from.set(v);
      let far = 1;
      for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) {
        wait[i] = Math.hypot(ox + (c + 0.5) * C - x, oy + (r + 0.5) * C - y); far = Math.max(far, wait[i]);
      }
      for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) wait[i] = (wait[i] / far) * SPREAD + hash2(c * 1.7 + 0.3, r * 2.3 + 1.1) * JITTER;
      b.classList.toggle('hov', to === 1);
      if (!raf) raf = requestAnimationFrame(draw);
    };
    const at = (e: MouseEvent) => { const r = b.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const middle = () => [b.offsetWidth / 2, b.offsetHeight / 2];

    b.addEventListener('mouseenter', (e) => { over = true; const [x, y] = at(e); wave(x, y, 1); });
    b.addEventListener('mouseleave', (e) => { over = false; if (b.matches(':focus-visible')) return; const [x, y] = at(e); wave(x, y, 0); });
    b.addEventListener('focus', () => { if (b.matches(':focus-visible') && !over) { const [x, y] = middle(); wave(x, y, 1); } });
    b.addEventListener('blur', () => { if (!over && goal === 1) { const [x, y] = middle(); wave(x, y, 0); } });
  });
}
