/* Pixel rules in place of hairlines: where the page used to draw a thin line (between list rows, under a form field,
   above the footer) it now fills a row of cells of the page's pixel grid, in a low tone that says how much the line
   matters: sections a little brighter, list rows quieter, form fields quieter still. The row is worked out from the
   element's place in the layout (not its animated place), so once an element has faded in, its rule sits exactly on
   the grid; the CSS draws it (global.css, [data-rt] and [data-rb]). */
import { CELL } from './grid';

const RULES: [string, 'sec' | 'row' | 'field', 't' | 'b'][] = [
  ['.fcontact', 'sec', 't'], ['.fbar', 'sec', 't'],
  ['.svc li', 'row', 't'], ['.svc li:last-child', 'row', 'b'],
  ['.aw li', 'row', 't'], ['.pts li', 'row', 't'], ['.pts li:last-child', 'row', 'b'],
  ['.proc .pw .step:not(:first-of-type)', 'row', 't'], ['.next a', 'row', 't'],
  ['.fld', 'field', 'b'],
];

export function initRules() {
  const C = CELL, D = C - 1; /* a cell, and the square drawn in it */
  const pagePos = (el: HTMLElement) => { let x = 0, y = 0; for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; } return [x, y]; };
  const place = () => {
    for (const [sel, tier, at] of RULES) document.querySelectorAll<HTMLElement>(sel).forEach((el) => {
      if (!el.offsetWidth) { el.removeAttribute(`data-r${at}`); return; }
      const [x, y] = pagePos(el), w = el.offsetWidth, edge = at === 't' ? y : y + el.offsetHeight;
      /* whole cells across the element; the row just above its top edge, or just below its bottom edge */
      const c0 = Math.ceil(x / C), c1 = Math.floor((x + w - D) / C), k = at === 't' ? Math.floor((edge + 2 - D) / C) : Math.ceil((edge - 2) / C);
      el.dataset[`r${at}`] = tier;
      el.style.setProperty(`--r${at}x`, `${c0 * C - x}px`);
      el.style.setProperty(`--r${at}y`, `${k * C - y}px`);
      el.style.setProperty(`--r${at}w`, `${Math.max(0, (c1 - c0 + 1) * C - 1)}px`);
    });
  };
  let raf = 0;
  const soon = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(place); };
  place(); document.fonts?.ready.then(soon); addEventListener('load', soon); addEventListener('resize', soon);
  new ResizeObserver(soon).observe(document.body);
}
