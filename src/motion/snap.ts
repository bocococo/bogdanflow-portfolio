/* Pixel pictures set in the text (the services' icons) are moved by under a cell so that their cells land on the
   page's grid, the way the paintings and the two marks do. Measured to the fraction of a pixel, less
   whatever a reveal or a hover has moved them by for the moment. */
import { CELL } from './grid';

/* where an element is laid out on the page, to the fraction of a pixel, less any slide it or its parents are in the
   middle of (a reveal, an entrance, a hover) */
export function pagePos(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  let x = r.left + scrollX, y = r.top + scrollY;
  for (let e: HTMLElement | null = el; e; e = e.parentElement) {
    const t = getComputedStyle(e).transform;
    if (t && t !== 'none') { const m = new DOMMatrixReadOnly(t); x -= m.m41; y -= m.m42; }
  }
  return { x, y, w: r.width, h: r.height };
}

export function initSnap() {
  const els = [...document.querySelectorAll<HTMLElement>('.pxw')];
  if (!els.length) return;
  const snap = (v: number) => Math.round(v / CELL) * CELL - v;
  const place = () => {
    els.forEach((el) => {
      el.style.transform = '';
      const p = pagePos(el);
      el.style.transform = `translate(${snap(p.x).toFixed(2)}px, ${snap(p.y).toFixed(2)}px)`;
    });
  };
  let queued = 0;
  const soon = () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; place(); }); };
  place();
  addEventListener('resize', soon);
  new ResizeObserver(soon).observe(document.body);
  document.fonts?.ready.then(soon);
}
