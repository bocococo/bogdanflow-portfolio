/* Project grid: hovering one card pixelates all the others, like a blur made of pixels.
   The SVG filters px1..px4 (Base.astro) step the block size up from 6 to 20px, and back down on leave. */
import { finePointer, reduced } from './util';

export function initProjects() {
  const cards = [...document.querySelectorAll<HTMLElement>('.grid2 .slide')];
  if (cards.length < 2 || !finePointer()) return;
  const still = reduced();
  let level = 0, target = 0, active: HTMLElement | null = null, timer = 0;
  const apply = () => cards.forEach((c) => {
    c.classList.remove('px1', 'px2', 'px3', 'px4');
    if (c !== active && level > 0) c.classList.add(`px${level}`);
  });
  const step = () => {
    if (level === target) { timer = 0; if (!level) active = null; apply(); return; }
    level += level < target ? 1 : -1; apply();
    timer = window.setTimeout(step, 55);
  };
  const go = (t: number) => {
    target = t;
    if (still) { level = t; if (!t) active = null; apply(); return; }
    if (!timer) step();
  };
  cards.forEach((c) => {
    c.addEventListener('mouseenter', () => { active = c; apply(); go(4); });
    c.addEventListener('mouseleave', () => { if (active === c) go(0); });
    c.addEventListener('focus', () => { active = c; apply(); go(4); });
    c.addEventListener('blur', () => { if (active === c) go(0); });
  });
}
