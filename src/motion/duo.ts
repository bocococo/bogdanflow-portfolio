/* The two tools, drawn on the page's own pixel grid: one cell of a mark is one cell of the page, 7px with a 6px square
   in it, lined up with the grid behind. The Webflow mark is sampled from the logo itself, with a pair of eyes;
   Claude's Claw'd is drawn by hand. Each comes in two sizes, the larger where it fits beside the heading and the
   smaller on narrow screens, and both are lit from above: a lighter row along the top edges, a darker one along the
   bottom. Both follow the cursor, both have an idle habit, and both react to a hover (or a tap on touch):
   - Webflow: the pupils move toward the cursor, the eyes blink, a shine sweeps across the mark now and then, and on
     hover it hops and rebuilds itself column by column.
   - Claw'd: the eyes move toward the cursor and blink, the legs shuffle every few seconds, and on hover it raises its
     arms, hops and throws sparks. */
import { finePointer, reduced } from './util';
import { CELL } from './grid';

const NS = 'http://www.w3.org/2000/svg';
const SQ = (CELL - 1) / CELL; /* the square drawn in a cell, in cells */
const BLUE = { base: '#146ef5', top: '#4a90ff', low: '#0b55cc' }, SHINE = '#9cc4ff';
const ORANGE = { base: '#d97757', top: '#ec9a75', low: '#b45a3c' };
const INK = '#0b0b0f';

/* the Webflow mark, sampled from the logo at two sizes */
const WF_L = [
  '#########...#######...##########',
  '#########..########...#########.',
  '#########..########..##########.',
  '#########.#########..#########..',
  '#########.#########.##########..',
  '###################.#########...',
  '#############################...',
  '############################....',
  '############################....',
  '.......####################.....',
  '.....######################.....',
  '..########################......',
  '##########################......',
  '###############.#########.......',
  '##############.##########.......',
  '############...#########........',
  '###########...##########........',
  '#########....##########.........',
  '#######......##########.........',
  '###.........##########..........',
];
const WF_S = [
  '######...#####...#######',
  '######..######..#######.',
  '######..######..#######.',
  '######.#######.#######..',
  '######################..',
  '#####################...',
  '.....################...',
  '....################....',
  '..##################....',
  '###################.....',
  '###################.....',
  '##########.#######......',
  '########..########......',
  '######....#######.......',
  '###......########.......',
];
/* Claw'd at two sizes: A = arm, L = leg */
const rows = (n: number, s: string) => Array<string>(n).fill(s);
const CL_L = [...rows(4, '....################....'), ...rows(4, 'AAAA################AAAA'), ...rows(4, '....################....'), ...rows(4, '....LL..LL....LL..LL....')];
const CL_S = [...rows(3, '...############...'), ...rows(3, 'AAA############AAA'), ...rows(3, '...############...'), ...rows(3, '...LL.LL..LL.LL...')];

/* everything that changes with the size, in cells: the sprites; the Webflow eyes (where, the white and the pupil);
   Claw'd's eyes (where, width and height) and how far its arms go up; the plus, the gaps beside it and how high
   its bottom sits */
type Size = {
  flow: string[]; code: string[]; wEyes: number[][]; white: number; pupil: number;
  cEyes: number[][]; ew: number; eh: number; lift: number; plus: number; gap: number; plusLow: number;
};
const BIG: Size = { flow: WF_L, code: CL_L, wEyes: [[3, 1], [13, 1]], white: 4, pupil: 2, cEyes: [[6, 2], [16, 2]], ew: 2, eh: 3, lift: 2, plus: 5, gap: 3, plusLow: 8 };
const SMALL: Size = { flow: WF_S, code: CL_S, wEyes: [[2, 1], [10, 1]], white: 3, pupil: 1, cEyes: [[5, 2], [11, 2]], ew: 2, eh: 2, lift: 1, plus: 3, gap: 2, plusLow: 6 };
const span = (s: Size) => (s.flow[0].length + s.code[0].length + s.plus + 2 * s.gap) * CELL;

type Bot = {
  sv: SVGSVGElement; kind: string; pix: SVGRectElement[]; whites: SVGRectElement[]; pupils: SVGRectElement[];
  eyes: SVGGElement | null; lids: SVGRectElement[]; arms: SVGRectElement[]; feet: SVGRectElement[][]; busy: boolean;
};

export function initDuo() {
  const duo = document.querySelector<HTMLElement>('.duo');
  const svgs = duo ? [...duo.querySelectorAll<SVGSVGElement>('svg[data-bot]')] : [];
  const plusSv = duo?.querySelector<SVGSVGElement>('svg.plus');
  if (!duo || svgs.length < 2 || !plusSv) return;
  const box: HTMLElement = duo, plus: SVGSVGElement = plusSv; /* for the closures below */
  const fine = finePointer(), still = reduced();
  const ptr = { x: -1, y: -1 };
  addEventListener('pointermove', (e) => { ptr.x = e.clientX; ptr.y = e.clientY; }, { passive: true });

  const rect = (parent: Element, x: number, y: number, fill: string) => {
    const e = document.createElementNS(NS, 'rect');
    e.setAttribute('x', String(x)); e.setAttribute('y', String(y));
    e.setAttribute('width', String(SQ)); e.setAttribute('height', String(SQ)); e.setAttribute('fill', fill);
    parent.appendChild(e); return e;
  };
  const group = (parent: Element) => { const g = document.createElementNS(NS, 'g'); parent.appendChild(g); return g; };
  const frame = (sv: SVGSVGElement, w: number, h: number) => {
    sv.textContent = '';
    sv.setAttribute('viewBox', `0 0 ${w} ${h}`);
    sv.style.width = `${w * CELL}px`; sv.style.height = `${h * CELL}px`;
  };
  /* a cell's colour: lighter where nothing is above it, darker where nothing is below */
  const lit = (m: string[], x: number, y: number, c: typeof BLUE) => {
    const on = (Y: number) => Y >= 0 && Y < m.length && m[Y][x] !== '.';
    return !on(y - 1) ? c.top : !on(y + 1) ? c.low : c.base;
  };

  let size: Size | null = null;
  const bots: Bot[] = svgs.map((sv) => ({ sv, kind: sv.dataset.bot!, pix: [], whites: [], pupils: [], eyes: null, lids: [], arms: [], feet: [[], []], busy: false }));

  const build = (s: Size) => {
    size = s;
    for (const b of bots) {
      Object.assign(b, { pix: [], whites: [], pupils: [], eyes: null, lids: [], arms: [], feet: [[], []], busy: false });
      if (b.kind === 'flow') {
        const m = s.flow;
        frame(b.sv, m[0].length, m.length);
        const body = group(b.sv);
        m.forEach((row, y) => [...row].forEach((ch, x) => {
          if (ch !== '#') return;
          const p = rect(body, x, y, lit(m, x, y, BLUE)); p.dataset.c = p.getAttribute('fill')!; b.pix.push(p);
        }));
        /* two eyes on the first two strokes: a white square with a pupil that moves inside it */
        for (const [ex, ey] of s.wEyes) {
          for (let j = 0; j < s.white; j++) for (let i = 0; i < s.white; i++) b.whites.push(rect(b.sv, ex + i, ey + j, '#fff'));
          const pg = group(b.sv); pg.dataset.x = String(ex); pg.dataset.y = String(ey);
          for (let j = 0; j < s.pupil; j++) for (let i = 0; i < s.pupil; i++) b.pupils.push(rect(pg, i, j, INK));
        }
      } else {
        const m = s.code, legs: number[] = [];
        frame(b.sv, m[0].length, m.length);
        const body = group(b.sv);
        m.forEach((row, y) => [...row].forEach((ch, x) => {
          if (ch === '.') return;
          const p = rect(body, x, y, lit(m, x, y, ORANGE));
          if (ch === 'A') b.arms.push(p);
          if (ch === 'L') {
            /* legs counted from the left; the first and third step together, then the second and fourth */
            let n = legs.indexOf(x - 1);
            if (n < 0) n = legs.indexOf(x);
            if (n < 0) { legs.push(x); n = legs.length - 1; }
            if (y === m.length - 1) b.feet[n % 2].push(p);
          }
        }));
        /* the eyes: dark, with a white glint in the top corner; they move a cell toward the cursor */
        b.eyes = group(b.sv);
        for (const [ex, ey] of s.cEyes) for (let j = 0; j < s.eh; j++) for (let i = 0; i < s.ew; i++) {
          const e = rect(b.eyes, ex + i, ey + j, i === 0 && j === 0 ? '#fff' : INK);
          if (j < s.eh - 1) b.lids.push(e);
        }
      }
    }
    /* the plus between them, in the quiet ink of the small labels */
    frame(plus, s.plus, s.plus);
    const mid = (s.plus - 1) / 2;
    for (let k = 0; k < s.plus; k++) { rect(plus, k, mid, 'currentColor'); if (k !== mid) rect(plus, mid, k, 'currentColor'); }
    plus.style.margin = `0 ${s.gap * CELL}px ${s.plusLow * CELL}px`;
    look(true);
  };

  /* the larger size where it fits; the smaller one, made smaller still on the narrowest screens */
  const place = () => {
    const room = box.clientWidth;
    const s = room >= span(BIG) ? BIG : SMALL;
    if (s !== size) build(s);
    const k = Math.min(1, room / span(s));
    if (k < 1) { box.style.transform = `scale(${k})`; return; }
    /* on the page's grid: the top left of the first mark on a multiple of the cell */
    let x = 0, y = 0;
    for (let e: HTMLElement | null = svgs[0].parentElement; e; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; }
    const snap = (v: number) => Math.round(v / CELL) * CELL - v;
    box.style.transform = `translate(${snap(x)}px, ${snap(y)}px)`;
  };
  let queued = 0;
  const soon = () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; place(); }); };
  place();
  addEventListener('resize', soon);
  new ResizeObserver(soon).observe(document.body);
  document.fonts?.ready.then(soon);

  /* eyes toward the cursor, a whole cell at a time */
  function look(reset = false) {
    for (const b of bots) {
      const r = b.sv.getBoundingClientRect();
      const on = !reset && fine && r.width > 1 && ptr.x >= 0 && r.bottom > -100 && r.top < innerHeight + 100;
      const dx = on ? ptr.x - (r.left + r.width / 2) : 0, dy = on ? ptr.y - (r.top + r.height / 2) : 0;
      const step = (v: number, n: number) => (v < -40 ? 0 : v > 40 ? n : Math.round(n / 2));
      if (b.kind === 'flow') {
        if (!size) continue;
        const n = size.white - size.pupil;
        b.sv.querySelectorAll<SVGGElement>('g[data-x]').forEach((g) => {
          g.setAttribute('transform', `translate(${+g.dataset.x! + step(dx, n)},${+g.dataset.y! + step(dy, n)})`);
        });
      } else b.eyes?.setAttribute('transform', `translate(${step(dx, 2) - 1},${step(dy, 2) - 1})`);
    }
  }

  if (still) return;
  if (fine) (function follow() { look(); requestAnimationFrame(follow); })();

  const every = (fn: () => void, min: number, spread: number) => { const go = () => setTimeout(() => { fn(); go(); }, min + Math.random() * spread); go(); };
  const steps = (n: number, ms: number, fn: (i: number) => void, done?: () => void) => {
    let i = 0; const id = setInterval(() => { fn(i++); if (i >= n) { clearInterval(id); done?.(); } }, ms);
  };
  const show = (els: SVGElement[], on: boolean) => els.forEach((e) => e.setAttribute('opacity', on ? '1' : '0'));

  /* idle habits: Webflow's shine and blink, Claw'd's blink and shuffle */
  for (const b of bots) {
    if (b.kind === 'flow') {
      every(() => {
        if (b.busy || !size) return;
        steps(size.flow[0].length + 8, 32, (i) => b.pix.forEach((p) => {
          const k = +p.getAttribute('x')! + +p.getAttribute('y')! * 0.6 - i * 1.6 + 3;
          p.setAttribute('fill', k > -2.5 && k < 1.5 ? SHINE : p.dataset.c!);
        }), () => b.pix.forEach((p) => p.setAttribute('fill', p.dataset.c!)));
      }, 3200, 3600);
      every(() => { show([...b.whites, ...b.pupils], false); setTimeout(() => show([...b.whites, ...b.pupils], true), 130); }, 2600, 4200);
    } else {
      every(() => { show(b.lids, false); setTimeout(() => show(b.lids, true), 120); }, 2400, 4000);
      every(() => {
        if (b.busy) return;
        steps(8, 140, (i) => b.feet.forEach((pair, k) => show(pair, !((i + k) % 2 === 0 && i < 7))), () => b.feet.forEach((pair) => show(pair, true)));
      }, 3000, 4000);
    }
  }

  /* reactions: hover on a mouse, tap on touch */
  const spark = (host: HTMLElement, colors: string[]) => {
    for (let i = 0; i < 14; i++) {
      const s = document.createElement('i'), ang = -Math.PI * (0.1 + 0.8 * Math.random()), dist = 56 + Math.random() * 70;
      s.className = 'spark'; s.style.background = colors[i % colors.length];
      s.style.left = `${Math.round(host.offsetWidth / 2 / CELL) * CELL}px`; s.style.top = `${CELL * 2}px`;
      s.style.setProperty('--dx', `${Math.round((Math.cos(ang) * dist) / CELL) * CELL}px`);
      s.style.setProperty('--dy', `${Math.round((Math.sin(ang) * dist) / CELL) * CELL}px`);
      host.appendChild(s); setTimeout(() => s.remove(), 900);
    }
  };
  const hop = (sv: SVGSVGElement) => { sv.classList.remove('hop'); void sv.getBoundingClientRect(); sv.classList.add('hop'); };

  for (const b of bots) {
    const react = () => {
      if (b.busy || !size) return;
      b.busy = true;
      hop(b.sv);
      if (b.kind === 'flow') {
        spark(b.sv.parentElement!, [BLUE.base, '#fff', SHINE]);
        /* the mark rebuilds itself, one column at a time */
        show(b.pix, false);
        steps(size.flow[0].length + 1, 22, (i) => b.pix.forEach((p) => { if (+p.getAttribute('x')! <= i) p.setAttribute('opacity', '1'); }), () => setTimeout(() => (b.busy = false), 150));
      } else {
        spark(b.sv.parentElement!, [ORANGE.base, '#f5b57a', INK]);
        /* arms up, then down */
        const up = size.lift;
        b.arms.forEach((a) => a.setAttribute('y', String(+a.getAttribute('y')! - up)));
        setTimeout(() => { b.arms.forEach((a) => a.setAttribute('y', String(+a.getAttribute('y')! + up))); b.busy = false; }, 700);
      }
    };
    if (fine) b.sv.addEventListener('mouseenter', react);
    else b.sv.addEventListener('click', react);
  }
}
