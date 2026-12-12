/* Buttons: on hover the button turns a light purple (the CSS), and inside it cells of the page's pixel grid sparkle in
   strong colours: many at once, some flashing white as they light, all going out again quickly, never under the label.
   Whole cells only, lined up with the grid behind the page; colours too close to the hover colour are left out. */
import { reduced } from './util';
import { CELL } from './grid';

const rgb = (s: string) => {
  if (s.startsWith('#')) { const n = parseInt(s.length === 4 ? s.replace(/./g, (c, i) => (i ? c + c : '')) : s.slice(1, 7), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  const m = s.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0]; return m.slice(0, 3);
};
const far = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 90;
/* the site's colours at full strength: Webflow blue, two violets, Claude orange, a hot orange, navy */
const SPARK = ['#146ef5', '#5b2eff', '#e0643c', '#ff8a00', '#1d2f8f', '#8f3dff'];

export function initButtons() {
  const C = CELL, D = C - 1; /* a cell, and the square drawn in it */
  document.querySelectorAll<HTMLElement>('.btn, .toplink').forEach((b) => {
    const lbl = document.createElement('span'); lbl.className = 'lbl';
    while (b.firstChild) lbl.appendChild(b.firstChild);
    const fx = document.createElement('span'); fx.className = 'pxfx'; fx.setAttribute('aria-hidden', 'true');
    b.append(fx, lbl);
    if (reduced()) return;
    let cells: HTMLElement[] = [], inks: string[] = [], timer = 0;
    const build = () => {
      fx.textContent = ''; cells = [];
      const r = fx.getBoundingClientRect(), t = lbl.getBoundingClientRect(); /* the cells' own box, inside any border */
      const bg = rgb(getComputedStyle(b).getPropertyValue('--hov').trim() || '#d2c6ff');
      inks = SPARK.filter((c) => far(rgb(c), bg));
      /* cells sit at multiples of the cell on the page; keep 2px clear of the edges (the pixel corners) and 2px of the label */
      const ox = (((-r.left) % C) + C) % C, oy = (((-(r.top + scrollY)) % C) + C) % C, m = 2;
      for (let y = oy; y + D <= r.height - 2; y += C) for (let x = ox; x + D <= r.width - 2; x += C) {
        if (x < 2 || y < 2) continue;
        const X = r.left + x, Y = r.top + y;
        if (X + D > t.left - m && X < t.right + m && Y + D > t.top - m && Y < t.bottom + m) continue;
        const i = document.createElement('i'); i.style.left = `${x}px`; i.style.top = `${y}px`;
        fx.appendChild(i); cells.push(i);
      }
    };
    const tick = () => cells.forEach((c) => {
      if (c.classList.contains('on')) { if (Math.random() < 0.42) c.classList.remove('on', 'gl'); }
      else if (Math.random() < 0.38) {
        c.style.background = inks[(Math.random() * inks.length) | 0]; c.classList.add('on');
        c.classList.toggle('gl', Math.random() < 0.3);
      }
    });
    b.addEventListener('mouseenter', () => {
      if (timer) return;
      if (!cells.some((c) => c.classList.contains('on'))) build();
      tick(); timer = window.setInterval(tick, 80);
    });
    b.addEventListener('mouseleave', () => { clearInterval(timer); timer = 0; cells.forEach((c) => c.classList.remove('on')); });
  });
}
