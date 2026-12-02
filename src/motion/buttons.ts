/* Buttons: random pixel flicker across the face while hovered. */
import { RAMP, reduced } from './util';

export function initButtons() {
  const CELL = 9;
  document.querySelectorAll<HTMLElement>('.btn').forEach((b) => {
    const lbl = document.createElement('span'); lbl.className = 'lbl';
    while (b.firstChild) lbl.appendChild(b.firstChild);
    const fx = document.createElement('span'); fx.className = 'pxfx'; fx.setAttribute('aria-hidden', 'true');
    b.append(fx, lbl);
    if (reduced()) return;
    let cells: HTMLElement[] = [], timer = 0;
    const build = () => {
      fx.textContent = ''; cells = [];
      const cols = Math.floor(b.offsetWidth / CELL), rows = Math.floor(b.offsetHeight / CELL); /* only whole cells, centred (global.css) */
      fx.style.gridTemplateColumns = `repeat(${cols},${CELL}px)`; fx.style.gridAutoRows = `${CELL}px`;
      for (let i = 0; i < cols * rows; i++) cells.push(fx.appendChild(document.createElement('i')));
    };
    const tick = () => cells.forEach((c) => (c.style.background = Math.random() < 0.14 ? RAMP[1 + ((Math.random() * 4) | 0)] : 'transparent'));
    b.addEventListener('mouseenter', () => { if (timer) return; if (!cells.length) build(); tick(); timer = window.setInterval(tick, 130); });
    b.addEventListener('mouseleave', () => { clearInterval(timer); timer = 0; cells.forEach((c) => (c.style.background = 'transparent')); });
    new ResizeObserver(() => { if (cells.length) build(); }).observe(b);
  });
}
