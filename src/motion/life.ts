/* Footer: Conway's Game of Life on the page's 9px grid. It runs on its own; move the cursor through it to draw. */
import { RAMP, fit, reduced, finePointer } from './util';

export function initLife() {
  const host = document.getElementById('life'), cv = host?.querySelector('canvas');
  if (!host || !cv) return;
  const C = 9, still = reduced();
  let cols = 0, rows = 0, a = new Uint8Array(0), b = new Uint8Array(0), quiet = 0, lastPop = -1, dirty = true;

  const seed = (p: number) => { for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (Math.random() < p * (0.35 + (0.9 * r) / rows)) a[r * cols + c] = 1 + ((Math.random() * 30) | 0); dirty = true; };
  const st = fit(cv, (w, h) => { cols = Math.floor(w / C); rows = Math.floor(h / C); /* only whole cells */ a = new Uint8Array(cols * rows); b = new Uint8Array(cols * rows); seed(0.34); });
  const ctx = st.ctx;

  function step() {
    let pop = 0;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      let n = 0;
      for (let dr = -1; dr <= 1; dr++) {
        const rr = r + dr;
        if (rr < 0 || rr >= rows) continue;
        for (let dc = -1; dc <= 1; dc++) { if (!dr && !dc) continue; if (a[rr * cols + ((c + dc + cols) % cols)]) n++; }
      }
      const i = r * cols + c, age = a[i];
      const alive = age ? n === 2 || n === 3 : n === 3;
      b[i] = alive ? Math.min(60, age + 1) : 0;
      if (alive) pop++;
    }
    [a, b] = [b, a];
    quiet = pop === lastPop ? quiet + 1 : 0; lastPop = pop;
    if (pop < cols * rows * 0.03 || quiet > 30) { seed(0.14); quiet = 0; }
    dirty = true;
  }
  function draw() {
    ctx.clearRect(0, 0, st.w, st.h);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const age = a[r * cols + c];
      if (!age) continue;
      ctx.fillStyle = age < 3 ? RAMP[4] : age < 7 ? RAMP[3] : age < 15 ? RAMP[2] : age < 32 ? RAMP[1] : RAMP[0];
      ctx.fillRect(c * C, r * C, C - 1, C - 1);
    }
    dirty = false;
  }
  const paint = (e: PointerEvent) => {
    const r = cv.getBoundingClientRect(), cc = Math.floor((e.clientX - r.left) / C), cr = Math.floor((e.clientY - r.top) / C);
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const x = (cc + dc + cols) % cols, y = cr + dr;
      if (y >= 0 && y < rows && Math.random() < 0.8) a[y * cols + x] = 1;
    }
    host.classList.add('drawn'); dirty = true;
  };
  host.addEventListener(finePointer() ? 'pointermove' : 'pointerdown', paint, { passive: true });

  if (still) { draw(); new ResizeObserver(() => draw()).observe(cv); return; }
  let acc = 0, last = 0;
  const loop = (ts: number) => {
    const dt = Math.min(100, ts - (last || ts)); last = ts;
    if (st.on && cols && !document.hidden) { acc += dt; if (acc > 120) { acc = 0; step(); } if (dirty) draw(); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
