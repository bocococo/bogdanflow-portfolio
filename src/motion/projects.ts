/* Projects open in a panel over the landing page instead of on a page of their own. The panel covers part of the
   screen and the page behind it turns black and white (html.pm-open in global.css). It closes on the cross, on a
   click beside it, on Escape and on the browser's back button; each project has its own address (#work-<slug>), so
   a link to one opens it. Inside, the screen recordings run as a strip from left to right: drag it, swipe it or
   use the arrows, and only the recordings in view play. */
import { reduced } from './util';
import { CELL } from './grid';

export function initProjects() {
  const dlgs = [...document.querySelectorAll<HTMLDialogElement>('dialog.pm')];
  if (!dlgs.length || typeof HTMLDialogElement !== 'function') return;
  const root = document.documentElement;
  const find = (hash: string) => dlgs.find((d) => `#${d.id}` === hash) ?? null;
  const OUT = reduced() ? 0 : 520; /* ms the panel takes to leave */

  let cur: HTMLDialogElement | null = null, pushed = false, skipPop = false, opener: HTMLElement | null = null;
  const timers = new WeakMap<HTMLDialogElement, number>();

  /* ---- the strip of recordings in each panel ---- */
  const strips = new Map<HTMLDialogElement, { sync: () => void; stop: () => void; reset: () => void }>();
  dlgs.forEach((d) => {
    const strip = d.querySelector<HTMLElement>('.strip')!, shots = [...strip.querySelectorAll<HTMLElement>('.shot')];
    const vids = shots.map((s) => s.querySelector('video')!);
    const [bPrev, bNext] = [...d.querySelectorAll<HTMLButtonElement>('.sbtn')];
    const num = d.querySelector<HTMLElement>('.snum b')!, rail = d.querySelector<HTMLElement>('.srail')!, fill = rail.querySelector('i')!;
    if (reduced()) vids.forEach((v) => (v.controls = true));
    const step = () => (shots[1] ? shots[1].offsetLeft - shots[0].offsetLeft : strip.clientWidth);
    const at = () => Math.min(shots.length - 1, Math.max(0, Math.round(strip.scrollLeft / step())));
    const sync = () => {
      const max = strip.scrollWidth - strip.clientWidth, k = at();
      num.textContent = String(k + 1).padStart(2, '0');
      bPrev.disabled = strip.scrollLeft < 4; bNext.disabled = strip.scrollLeft > max - 4;
      /* the rail fills in whole cells */
      const W = rail.clientWidth, cells = Math.floor((W + 1) / CELL), on = Math.max(1, Math.round(((k + 1) / shots.length) * cells));
      fill.style.width = `${on * CELL - 1}px`;
    };
    let raf = 0;
    strip.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; sync(); }); }, { passive: true });
    const go = (dir: number) => strip.scrollTo({ left: (at() + dir) * step(), behavior: reduced() ? 'auto' : 'smooth' });
    bPrev.addEventListener('click', () => go(-1)); bNext.addEventListener('click', () => go(1));

    /* drag with the mouse; touch and trackpads scroll it natively */
    let down = false, moved = false, x0 = 0, s0 = 0;
    strip.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; moved = false; x0 = e.clientX; s0 = strip.scrollLeft;
    });
    addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - x0;
      if (!moved && Math.abs(dx) > 5) { moved = true; strip.classList.add('drag'); strip.setPointerCapture?.(e.pointerId); }
      if (moved) strip.scrollLeft = s0 - dx;
    });
    const up = (e: PointerEvent) => {
      if (!down) return; down = false;
      if (!moved) return;
      strip.classList.remove('drag'); strip.releasePointerCapture?.(e.pointerId);
      /* settle on the nearest recording, leaning the way it was thrown */
      const dx = e.clientX - x0, k = Math.round(strip.scrollLeft / step() + (dx < 0 ? 0.18 : dx > 0 ? -0.18 : 0));
      strip.scrollTo({ left: Math.min(shots.length - 1, Math.max(0, k)) * step(), behavior: 'smooth' });
    };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    strip.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    strip.addEventListener('dragstart', (e) => e.preventDefault());

    /* only what is in view plays, and only while the panel is open */
    let io: IntersectionObserver | null = null;
    const stop = () => { io?.disconnect(); io = null; vids.forEach((v) => v.pause()); };
    const start = () => {
      if (reduced() || io) return;
      io = new IntersectionObserver((es) => es.forEach((e) => {
        const v = e.target as HTMLVideoElement;
        if (e.isIntersecting && e.intersectionRatio > 0.5) v.play().catch(() => {}); else v.pause();
      }), { root: strip, threshold: [0, 0.5, 1] });
      vids.forEach((v) => io!.observe(v));
    };
    strips.set(d, { sync: () => { start(); sync(); }, stop, reset: () => { strip.scrollLeft = 0; } });
    addEventListener('resize', () => { if (cur === d) sync(); });
  });

  /* ---- opening and closing ---- */
  const show = (d: HTMLDialogElement) => {
    clearTimeout(timers.get(d));
    if (d.open) d.close();
    strips.get(d)!.reset();
    d.showModal();
    d.scrollTop = 0;
    (d.querySelector<HTMLElement>('.pmx'))?.focus({ preventScroll: true });
    requestAnimationFrame(() => requestAnimationFrame(() => { d.classList.add('on'); strips.get(d)!.sync(); }));
  };
  const hide = (d: HTMLDialogElement, now = false) => {
    d.classList.remove('on');
    strips.get(d)!.stop();
    if (now || !OUT) { d.close(); return; }
    timers.set(d, window.setTimeout(() => { if (!d.classList.contains('on')) d.close(); }, OUT));
  };

  function open(d: HTMLDialogElement, how: 'push' | 'replace' | 'none') {
    if (cur === d) return;
    if (cur) hide(cur, true);
    else root.classList.add('pm-open');
    cur = d;
    show(d);
    if (how === 'push') { history.pushState({ pm: d.id }, '', `#${d.id}`); pushed = true; }
    else if (how === 'replace') history.replaceState({ pm: d.id }, '', `#${d.id}`);
  }

  function close(fromHistory = false, then?: () => void) {
    if (!cur) return;
    const d = cur; cur = null;
    hide(d);
    root.classList.remove('pm-open');
    if (!fromHistory) {
      if (pushed) { skipPop = true; history.back(); }
      else history.replaceState(null, '', location.pathname + location.search);
    }
    pushed = false;
    if (then) then();
    else opener?.focus({ preventScroll: true });
    opener = null;
  }

  dlgs.forEach((d) => {
    /* if the browser closes a panel on its own, tidy up as if the cross was pressed */
    d.addEventListener('close', () => {
      if (cur !== d) return;
      cur = null; strips.get(d)!.stop(); d.classList.remove('on'); root.classList.remove('pm-open');
      if (pushed) { skipPop = true; history.back(); }
      pushed = false;
    });
    /* Escape: close with the same animation as the cross */
    d.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    /* a click beside the panel (on the black and white page) closes it; a drag that only ends there does not */
    let outside = false;
    const beside = (e: MouseEvent) => {
      const r = d.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    d.addEventListener('pointerdown', (e) => { outside = e.target === d && beside(e); });
    d.addEventListener('click', (e) => {
      if (outside && e.target === d && beside(e)) close();
      outside = false;
      const a = (e.target as HTMLElement).closest<HTMLElement>('[data-close]');
      if (!a) return;
      e.preventDefault();
      const href = a.getAttribute('href');
      const target = href?.startsWith('#') && href.length > 1 ? document.querySelector<HTMLElement>(href) : null;
      /* "Start a similar project" closes the panel and then takes the page to the form */
      close(false, target ? () => setTimeout(() => target.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth' }), 60) : undefined);
    });
  });

  /* any link to #work-<slug>, on the page or inside a panel, opens that project */
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#work-"]');
    if (!a) return;
    const d = find(a.getAttribute('href')!);
    if (!d) return;
    e.preventDefault();
    if (!cur) opener = a;
    open(d, cur ? 'replace' : 'push');
  });

  addEventListener('popstate', () => {
    if (skipPop) { skipPop = false; return; }
    const d = find(location.hash);
    if (d) { if (!cur) pushed = false; open(d, 'none'); }
    else close(true);
  });

  /* a shared link straight to a project */
  const first = find(location.hash);
  if (first) requestAnimationFrame(() => open(first, 'none'));
}
