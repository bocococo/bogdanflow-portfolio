/* Pixel pictures set in the text (the services' icons) are moved by under a cell so that their cells land on the
   page's grid, the way the paintings and the two marks do. Measured to the fraction of a pixel, less
   whatever a reveal or a hover has moved them by for the moment. */
import { CELL } from './grid';

export function initSnap() {
  const els = [...document.querySelectorAll<HTMLElement>('.pxw')];
  if (!els.length) return;
  const snap = (v: number) => Math.round(v / CELL) * CELL - v;
  // the box's own place on the page to the fraction of a pixel, less any slide its parents are in the middle of
  const place = () => els.forEach((el) => {
    el.style.transform = '';
    const r = el.getBoundingClientRect();
    let x = r.left + scrollX, y = r.top + scrollY;
    for (let e = el.parentElement; e; e = e.parentElement) {
      const t = getComputedStyle(e).transform;
      if (t && t !== 'none') { const m = new DOMMatrixReadOnly(t); x -= m.m41; y -= m.m42; }
    }
    el.style.transform = `translate(${snap(x).toFixed(2)}px, ${snap(y).toFixed(2)}px)`;
  });
  let queued = 0;
  const soon = () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; place(); }); };
  place();
  addEventListener('resize', soon);
  new ResizeObserver(soon).observe(document.body);
  document.fonts?.ready.then(soon);
}
