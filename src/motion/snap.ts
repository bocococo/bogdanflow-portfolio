/* Pixel pictures set in the text (the services' icons) are moved by under a cell so that their cells land on the
   page's grid, the way the paintings and the two marks do. Measured to the fraction of a pixel, less
   whatever a reveal or a hover has moved them by for the moment.
   The hero's button is fitted to the grid as well: sized to whole cells less a small gap and set that gap in from a
   grid line, so the white line of cells field.ts draws round it on hover sits the same distance from it on every
   side. Its height stays as designed: 38px is six cells less the gap. Sideways the whole hero text moves with it,
   by under half a cell, so the button keeps its edge in line with the text above. */
import { CELL } from './grid';

const GAP = 2.5; /* px between the button and the ring of cells round it */

/* where an element is laid out on the page, to the fraction of a pixel, less any slide it or its parents are in the
   middle of (a reveal, an entrance, a hover) */
function pagePos(el: HTMLElement) {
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
  const hb = document.querySelector<HTMLElement>('.hbtn'), row = hb?.closest<HTMLElement>('.hcta') ?? null;
  const block = hb?.closest<HTMLElement>('.hhead') ?? row;
  if (!els.length && !row) return;
  const snap = (v: number) => Math.round(v / CELL) * CELL - v;
  /* the shortest move that puts v at `GAP - 1` past a grid line: a cell's square ends 1px before the next line */
  const toGap = (v: number) => { const d = (((v - (GAP - 1)) % CELL) + CELL) % CELL; return d > CELL / 2 ? CELL - d : -d; };
  const place = () => {
    els.forEach((el) => {
      el.style.transform = '';
      const p = pagePos(el);
      el.style.transform = `translate(${snap(p.x).toFixed(2)}px, ${snap(p.y).toFixed(2)}px)`;
    });
    if (hb && row && block) {
      block.style.translate = ''; row.style.translate = ''; hb.style.width = ''; hb.style.height = '';
      const p = pagePos(hb);
      /* the width grows to fit the label, the height keeps to the nearest fit */
      hb.style.width = `${Math.ceil((p.w + 2 * GAP - 1) / CELL) * CELL - (2 * GAP - 1)}px`;
      hb.style.height = `${Math.round((p.h + 2 * GAP - 1) / CELL) * CELL - (2 * GAP - 1)}px`;
      block.style.translate = `${toGap(p.x).toFixed(2)}px 0px`;
      row.style.translate = `0px ${toGap(p.y).toFixed(2)}px`;
    }
  };
  let queued = 0;
  const soon = () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; place(); }); };
  place();
  addEventListener('resize', soon);
  new ResizeObserver(soon).observe(document.body);
  document.fonts?.ready.then(soon);
}
