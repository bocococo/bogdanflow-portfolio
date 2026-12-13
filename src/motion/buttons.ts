/* Buttons: on hover (or keyboard focus) a button changes colour in the page's own pixels. Cells of the 7px grid,
   lined up with the grid behind the page, turn dark purple in a soft wave that spreads from where the pointer came
   in; each cell grows from a dot to a full square as it fades in, so the colour settles into one even fill. Leaving
   runs the wave back out from where the pointer left. The label turns white part way through. The button's own
   colour stays underneath; the purple is drawn on a canvas between it and the label.
   A button that sets --hov-in and --hov-out (the hero's) settles into a gradient of cells instead of one colour:
   darker in the middle, lighter toward its edges, each cell one shade. */
import { hash2, reduced } from './util';
import { CELL } from './grid';

const SPREAD = 260; /* ms from the first cell to the farthest one */
const JITTER = 70; /* ms of unevenness in the wave, so it reads as pixels rather than a circle */
const DUR = 260; /* ms one cell takes */

/* '#rrggbb' as [r, g, b], or null */
const hex = (v: string) => { const m = /^#([0-9a-f]{6})$/i.exec(v.trim()); return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : null; };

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

    let W = 0, H = 0, ox = 0, oy = 0, cols = 0, rows = 0, ink = '#3b21a3', shade: string[] = [];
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
      const cs = getComputedStyle(b);
      ink = cs.getPropertyValue('--hov').trim() || ink;
      const inn = hex(cs.getPropertyValue('--hov-in')), out = hex(cs.getPropertyValue('--hov-out'));
      shade = inn && out ? cellShades(inn, out) : [];
    };
    /* the gradient: an oval, darkest at the middle of the button and lighter out to its edges, in five shades.
       Where one shade gives way to the next the two alternate cell by cell (an ordered dither), so the steps break
       up into pixels instead of drawing lines */
    const BAYER = [0, 0.5, 0.75, 0.25];
    const cellShades = (inn: number[], out: number[]) => {
      const list: string[] = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x0 = Math.max(0, ox + c * C), x1 = Math.min(W, ox + (c + 1) * C), y0 = Math.max(0, oy + r * C), y1 = Math.min(H, oy + (r + 1) * C);
        const u = Math.abs((x0 + x1) / 2 - W / 2) / (W / 2), w = Math.abs((y0 + y1) / 2 - H / 2) / (H / 2);
        const d = Math.min(1, Math.hypot(u, w) / 1.1), t = 1 - d * d * (3 - 2 * d);
        const q = Math.min(4, Math.floor(t * 4 + BAYER[(c & 1) + (r & 1) * 2])) / 4;
        list.push(`rgb(${out.map((o, j) => Math.round(o + (inn[j] - o) * q)).join(',')})`);
      }
      return list;
    };

    const draw = (t: number) => {
      raf = 0;
      let busy = false;
      ctx.clearRect(0, 0, W, H); ctx.fillStyle = ink;
      const grad = shade.length === rows * cols;
      for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) {
        const k = still ? 1 : Math.max(0, Math.min(1, (t - t0 - wait[i]) / DUR));
        if (k < 1) busy = true;
        v[i] = from[i] + (goal - from[i]) * (1 - (1 - k) ** 3);
        if (v[i] < 0.01) continue;
        /* a dot that grows to the whole cell, whole pixels at every step; a full cell reaches a pixel into the next,
           so no seam shows between them */
        const s = v[i] > 0.995 ? C + 1 : Math.max(1, Math.round(C * (0.25 + 0.75 * v[i]))), d = Math.floor((C - Math.min(C, s)) / 2);
        ctx.globalAlpha = Math.min(1, v[i] * 1.4);
        if (grad) ctx.fillStyle = shade[i];
        ctx.fillRect(ox + c * C + d, oy + r * C + d, s, s);
      }
      ctx.globalAlpha = 1;
      if (busy) raf = requestAnimationFrame(draw);
      else if (goal === 1 && !grad) ctx.fillRect(0, 0, W, H); /* settled: one even fill (a gradient keeps its cells) */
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
