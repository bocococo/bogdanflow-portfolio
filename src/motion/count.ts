/* The numbers under the work count up like a mechanical counter when they come into view. Each place of the figure is
   a wheel in the figure's own type that rolls up from below. The count runs from nothing to the value quickly at first
   and slows as it nears it, the more so the bigger the number, so 200 races through its lower places and lands one
   step at a time. A place turns only while the one to its right rolls over from 9 to 0, as a real counter carries; the
   leading places roll in from blank and the suffix rises in as the count lands. The figure's text stays in the page
   (transparent while the wheels turn) and is shown again once they stop, so the settled figure is the text itself. */
import { reduced } from './util';

const STAG = 0.16; /* seconds between figures that arrive together, left to right */
const FADE = 0.14; /* the soft band above and below each wheel, in em; the settled digit sits clear of it */

type Wheel = { win: HTMLElement; g: [HTMLElement, HTMLElement]; s: [string, string]; j: number; fin: string };
type Fig = {
  el: HTMLElement; k: number; v: string; suf: string; V: number; pw: number; D: number; t0: number; done: boolean;
  odo: HTMLElement | null; wh: Wheel[]; S: number; wd: Record<string, number>;
};

/* where wheel j stands when the count is at n: the units follow the count, every place to the left moves only during
   the last step before it carries */
function pos(n: number, j: number) {
  if (j === 0) return n;
  const q = 10 ** j, I = Math.floor(n / q), r = n - I * q;
  return I + Math.min(1, Math.max(0, r - (q - 1)));
}

export function initCount() {
  const els = [...document.querySelectorAll<HTMLElement>('.nums .cnt')];
  if (!els.length || reduced()) return;
  const meas = document.createElement('canvas').getContext('2d')!;
  let raf = 0;

  const figs: Fig[] = els.map((el, k) => {
    const v = el.dataset.v || '', suf = el.dataset.suf || '', V = +v, L = Math.log10(Math.max(V, 1));
    /* a steeper ease and a longer run for a bigger number: fast out of the gate, a slow last step */
    return { el, k, v, suf, V, pw: 2.5 + L, D: 1.8 + 0.4 * L, t0: -1, done: false, odo: null, wh: [], S: 0, wd: {} };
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
      return { win, g, s: ['', ''] as [string, string], j: i < f.v.length ? f.v.length - 1 - i : -1, fin };
    });
    el.appendChild(odo);
    f.odo = odo;
  }

  function draw(f: Fig, now: number) {
    if (f.done || !f.odo) return;
    const u = f.t0 < 0 ? 0 : Math.min(1, Math.max(0, (now - f.t0) / f.D));
    if (u >= 1) { f.done = true; f.odo.remove(); f.odo = null; f.el.classList.remove('on'); return; }
    const n = f.V * (1 - (1 - u) ** f.pw);
    for (const w of f.wh) {
      let p: number;
      if (w.j < 0) { const q = Math.min(1, Math.max(0, (u - 0.5) / 0.5)); p = 1 - (1 - q) ** 3; }
      else p = pos(n, w.j);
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
