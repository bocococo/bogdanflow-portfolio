/* Drag carousels with momentum, rubber-band ends and grid-snapped rest positions. */
import { finePointer } from './util';

const ARROW = (left: boolean) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${left ? '<path d="M19 12H5"/><path d="m11 18-6-6 6-6"/>' : '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>'}</svg>`;

export function initCarousels() {
  document.querySelectorAll<HTMLElement>('[data-slider]').forEach((sl) => {
    const track = sl.firstElementChild as HTMLElement;
    const coarse = matchMedia('(pointer: coarse)').matches;
    let x = 0, vel = 0, maxX = 0, step = 0, raf = 0, target: number | null = null;
    let dragging = false, moved = false, startX = 0, lastX = 0, lastT = 0;
    let prev: HTMLButtonElement | null = null, next: HTMLButtonElement | null = null;

    const bounds = () => {
      maxX = Math.min(0, sl.clientWidth - track.scrollWidth);
      const c = track.children;
      step = c.length > 1 ? Math.abs(c[1].getBoundingClientRect().left - c[0].getBoundingClientRect().left) : sl.clientWidth;
      const m = track.querySelector<HTMLElement>('.csm') || (track.firstElementChild as HTMLElement);
      if (m) sl.style.setProperty('--ay', `${m.offsetHeight / 2}px`);
    };
    const clamp = (v: number) => Math.max(maxX, Math.min(0, v));
    /* snap points: each slide's left edge (slides can differ in width) */
    const points = () => {
      const pad = parseFloat(getComputedStyle(track).paddingLeft) || 0;
      return [...track.children].map((ch) => clamp(-((ch as HTMLElement).offsetLeft - pad)));
    };
    const snap = (v: number) => points().reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a), 0);
    const stepTo = (sign: number) => {
      const p = points();
      return sign < 0 ? (p.find((q) => q < x - 1) ?? maxX) : ([...p].reverse().find((q) => q > x + 1) ?? 0);
    };
    const apply = () => {
      track.style.transform = `translate3d(${x}px,0,0)`;
      if (prev && next) { prev.disabled = x >= -0.5; next.disabled = x <= maxX + 0.5; }
    };
    const run = () => {
      raf = 0;
      if (dragging) return;
      if (target !== null) {
        x += (target - x) * 0.18;
        if (Math.abs(target - x) < 0.3) { x = target; target = null; apply(); return; }
      } else {
        x += vel; vel *= 0.94;
        if (x > 0) { x += (0 - x) * 0.18; vel *= 0.5; } else if (x < maxX) { x += (maxX - x) * 0.18; vel *= 0.5; }
        if (Math.abs(vel) <= 0.06 && x <= 0.5 && x >= maxX - 0.5) { x = clamp(Math.round(x / 14) * 14); vel = 0; apply(); return; }
      }
      apply(); raf = requestAnimationFrame(run);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(run); };

    const move = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX, now = performance.now(), dt = now - lastT || 16;
      if (Math.abs(e.clientX - startX) > 5) { moved = true; sl.classList.add('drag'); }
      x += x + dx > 0 || x + dx < maxX ? dx * 0.35 : dx; /* resistance past the ends */
      vel = (dx / dt) * 16; lastX = e.clientX; lastT = now; apply();
    };
    const up = () => {
      if (!dragging) return;
      dragging = false; sl.classList.remove('drag');
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      if (coarse) { target = snap(x + vel * 8); vel = 0; }
      kick();
    };
    sl.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if ((e.target as Element).closest('.sl-arrow')) return;
      if (e.pointerType === 'mouse') e.preventDefault(); /* no text selection / native link drag */
      dragging = true; moved = false; cancelAnimationFrame(raf); raf = 0; vel = 0; target = null;
      startX = lastX = e.clientX; lastT = performance.now();
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
    /* a drag must not also fire the link underneath */
    sl.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    sl.addEventListener('dragstart', (e) => e.preventDefault());
    sl.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaX) < Math.abs(e.deltaY)) return;
      vel = 0; target = null; x = clamp(x - e.deltaX); apply(); e.preventDefault();
    }, { passive: false });
    /* keyboard: bring the focused slide into view (and undo the browser's own scroll of the clipped wrapper) */
    sl.addEventListener('scroll', () => { if (sl.scrollLeft) sl.scrollLeft = 0; });
    track.addEventListener('focusin', (e) => {
      sl.scrollLeft = 0;
      const el = (e.target as HTMLElement).closest<HTMLElement>('.slide');
      if (!el) return;
      target = clamp(-(el.offsetLeft - parseFloat(getComputedStyle(track).paddingLeft))); kick();
    });

    if (finePointer()) {
      const mk = (cls: string, label: string, left: boolean, sign: number) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = `sl-arrow ${cls}`; b.setAttribute('aria-label', label); b.innerHTML = ARROW(left);
        b.addEventListener('click', () => { target = stepTo(sign); kick(); });
        sl.appendChild(b); return b;
      };
      prev = mk('prev', 'Previous', true, 1); next = mk('next', 'Next', false, -1);
    }
    /* "view project" tell that steps up inside the media on hover */
    const label = sl.dataset.label;
    if (label) track.querySelectorAll('a.slide .csm').forEach((m) => {
      const g = document.createElement('span'); g.className = 'reveal-cta';
      const clip = document.createElement('span'); clip.className = 'rc-clip';
      const inner = document.createElement('span'); inner.className = 'rc-i'; inner.textContent = label;
      clip.appendChild(inner); m.append(g, clip);
    });

    const refresh = () => { bounds(); x = clamp(x); apply(); };
    refresh();
    addEventListener('resize', refresh);
    (document.fonts?.ready ?? Promise.resolve()).then(refresh);
  });
}
