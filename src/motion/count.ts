/* The numbers under the work roll up to their value when they come into view, like the wheels of a counter. Each
   place of the figure is a wheel in the figure's own type that rolls up from below. The last place drives: it turns
   one calm lap and on to its digit, and every place before it steps only as the last one does, so the wheels move
   together in one rhythm and the figure always reads as a number on its way up (9, 10, 11, 12; 199, 200), the leading
   places rolling in from blank. The pace eases in, stays unhurried and settles slowly; the suffix rises in as the
   wheels land. The figure's text stays in the page (transparent while the wheels turn) and is shown again once they
   stop, so the settled figure is the text itself. */
import { reduced } from './util';

const STAG = 0.2;   /* seconds between figures that arrive together, left to right */
const D = 3.2;      /* seconds the wheels turn */
const FADE = 0.14;  /* the soft band above and below each wheel, in em; the settled digit sits clear of it */

/* a soft start, the pace at its quickest about a third of the way in and a long, gentle landing:
   cubic-bezier(0.35, 0.15, 0.3, 1) */
function ease(u: number) {
  const x1 = 0.35, y1 = 0.15, x2 = 0.3, y2 = 1;
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  const B = (t: number, a: number, b: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  let lo = 0, hi = 1, t = u;
  for (let i = 0; i < 24; i++) { t = (lo + hi) / 2; if (B(t, x1, x2) < u) lo = t; else hi = t; }
  return B(t, y1, y2);
}

type Wheel = { win: HTMLElement; g: [HTMLElement, HTMLElement]; s: [string, string]; j: number; fin: string; at: number[] };
type Fig = {
  el: HTMLElement; k: number; v: string; suf: string; t0: number; done: boolean; Q: number;
  odo: HTMLElement | null; wh: Wheel[]; S: number; wd: Record<string, number>;
};

export function initCount() {
  const els = [...document.querySelectorAll<HTMLElement>('.nums .cnt')];
  if (!els.length || reduced()) return;
  const meas = document.createElement('canvas').getContext('2d')!;
  let raf = 0;

  const figs: Fig[] = els.map((el, k) => {
    const v = el.dataset.v || '', suf = el.dataset.suf || '';
    /* the steps the last place turns: one lap and on to its digit */
    return { el, k, v, suf, t0: -1, done: false, Q: 10 + +(v.slice(-1) || 0), odo: null, wh: [], S: 0, wd: {} };
  });

  /* lays the wheels over the text: each sits on its character's place, its window a little taller than the digits */
  function build(f: Fig) {
    f.odo?.remove();
    const el = f.el, cs = getComputedStyle(el), fs = parseFloat(cs.fontSize);
    meas.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    let asc = 0, dsc = 0;
    for (const ch of '0123456789' + f.suf) {
      const m = meas.measureText(ch);
      f.wd[ch] = m.width; asc = Math.max(asc, m.actualBoundingBoxAscent); dsc = Math.max(dsc, m.actualBoundingBoxDescent);
    }
    const er = el.getBoundingClientRect(), probe = document.createElement('span');
    probe.style.cssText = 'display:inline-block;width:0;height:0';
    el.appendChild(probe);
    const base = probe.getBoundingClientRect().top - er.top; /* the baseline, from the top of the line */
    probe.remove();
    /* whole pixels, so a wheel's digit lands exactly where the text's does */
    const pad = Math.round(FADE * fs + 2), top = Math.round(base - asc) - pad, wx = Math.round(0.2 * fs);
    f.S = Math.ceil(base + dsc - top) + pad;
    const node = el.firstChild as Text, rg = document.createRange(), text = f.v + f.suf;
    const odo = document.createElement('span');
    odo.className = 'odo'; odo.setAttribute('aria-hidden', 'true');
    f.wh = [...text].map((fin, i) => {
      rg.setStart(node, i); rg.setEnd(node, i + 1);
      const left = rg.getBoundingClientRect().left - er.left, win = document.createElement('span');
      win.className = 'wh';
      win.style.cssText = `left:${left - wx}px;top:${top}px;width:${f.wd[fin] + 2 * wx}px;height:${f.S}px`;
      const g = [0, 1].map(() => {
        const s = document.createElement('span');
        s.style.cssText = `left:${wx}px;top:${-top}px`;
        win.appendChild(s);
        return s;
      }) as [HTMLElement, HTMLElement];
      odo.appendChild(win);
      /* which of the last place's steps each wheel turns with. The last place turns with all of them. A place before it
         rolls from blank to its digit (a 0 one lap round): where the count is small enough to be counted for real it
         carries the way a counter does, as the place to its right rolls from 9 to 0; otherwise its steps are spread
         evenly over the last place's, ending on the last one, so every wheel lands together */
      const j = i < f.v.length ? f.v.length - 1 - i : -1, d = +fin, P = j <= 0 ? 0 : d || 10, Q = f.Q;
      const at = j === 0 ? [...Array(Q)].map((_, n) => n + 1) : [...Array(P)].map((_, n) =>
        P * 10 ** j <= Q ? (n + 1) * 10 ** j : Math.round(((n + 1) * Q) / P));
      return { win, g, s: ['', ''] as [string, string], j, fin, at };
    });
    el.appendChild(odo);
    f.odo = odo;
  }

  function draw(f: Fig, now: number) {
    if (f.done || !f.odo) return;
    const t = f.t0 < 0 ? 0 : now - f.t0;
    if (t >= D) { f.done = true; f.odo.remove(); f.odo = null; f.el.classList.remove('on'); return; }
    const q = f.Q * ease(t / D); /* where the last place stands, in steps */
    for (const w of f.wh) {
      /* a wheel's position: the steps of the last place it turns with that are done, and the one in progress; the
         suffix rises over the last 45% of the run */
      let p = 0;
      if (w.j < 0) p = ease(Math.min(1, Math.max(0, (t / D - 0.55) / 0.45)));
      else for (const s of w.at) p += Math.min(1, Math.max(0, q - (s - 1)));
      const k = Math.floor(p), fr = p - k;
      for (let i = 0; i < 2; i++) {
        const kk = k + i;
        const sym = w.j < 0 ? (kk >= 1 ? w.fin : '') : w.j > 0 && kk === 0 ? '' : String(kk % 10);
        if (w.s[i] !== sym) { w.s[i] = sym; w.g[i].textContent = sym; }
        const dx = sym ? (f.wd[w.fin] - (f.wd[sym] ?? f.wd[w.fin])) / 2 : 0;
        const dy = (i - fr) * f.S;
        w.g[i].style.transform = Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01 ? '' : `translate(${dx}px,${dy}px)`;
      }
    }
  }

  const loop = () => {
    const now = performance.now() / 1000;
    figs.forEach((f) => draw(f, now));
    raf = figs.some((f) => f.t0 >= 0 && !f.done) ? requestAnimationFrame(loop) : 0;
  };

  document.fonts.ready.then(() => {
    figs.forEach((f) => { build(f); f.el.classList.add('on'); draw(f, 0); });
    /* each figure starts as it comes into view; figures that arrive together (a row on a wide screen) follow one
       another from left to right */
    const io = new IntersectionObserver((es) => {
      const now = performance.now() / 1000;
      es.filter((e) => e.isIntersecting).map((e) => figs.find((f) => f.el === e.target)!).sort((p, q) => p.k - q.k)
        .forEach((f, i) => { f.t0 = now + i * STAG; io.unobserve(f.el); });
      if (!raf) raf = requestAnimationFrame(loop);
    }, { threshold: 0.6 });
    figs.forEach((f) => io.observe(f.el));
  });
  /* a resize lays the wheels again where the text now is, mid-roll or waiting */
  addEventListener('resize', () => requestAnimationFrame(() => figs.forEach((f) => {
    if (f.done) return;
    build(f); draw(f, performance.now() / 1000);
  })));
}
