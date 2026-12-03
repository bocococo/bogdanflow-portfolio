/* The testimonials lane: it drifts left on its own, stops while the cursor is over it, and can be dragged either way
   (with a little momentum when let go). Four copies of the quotes make it endless: the position wraps by one copy. */
import { reduced } from './util';

export function initLane() {
  const box = document.querySelector<HTMLElement>('.tmarq'), lane = box?.querySelector<HTMLElement>('.tlane');
  if (!box || !lane) return;
  const DRIFT = reduced() ? 0 : -26; /* px a second */
  let x = 0, v = 0, set = 0, hover = false, drag = false, px = 0, pt = 0, moved = 0, last = 0;
  const measure = () => { set = lane.scrollWidth / 4; };
  const wrap = () => { if (set) { x %= set; if (x > 0) x -= set; } };

  const tick = (now: number) => {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
    if (!drag) {
      if (Math.abs(v) > 4) { x += v * dt; v *= Math.pow(0.05, dt); } /* momentum after a drag, easing out */
      else { v = 0; if (!hover) x += DRIFT * dt; }
    }
    wrap();
    lane.style.transform = `translate3d(${x}px,0,0)`;
    requestAnimationFrame(tick);
  };

  box.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hover = true; });
  box.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hover = false; });
  box.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    drag = true; moved = 0; v = 0; px = e.clientX; pt = performance.now();
    box.setPointerCapture(e.pointerId); box.classList.add('drag');
  });
  box.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const now = performance.now(), dx = e.clientX - px;
    x += dx; moved += Math.abs(dx); v = (dx / Math.max(1, now - pt)) * 1000; px = e.clientX; pt = now;
  });
  const up = () => { if (!drag) return; drag = false; box.classList.remove('drag'); if (performance.now() - pt > 80) v = 0; };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('dragstart', (e) => e.preventDefault());

  measure(); addEventListener('resize', measure); document.fonts?.ready.then(measure);
  requestAnimationFrame(tick);
}
