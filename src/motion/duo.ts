/* The two tools, drawn as pixel characters in SVG rects: the Webflow mark with a pair of eyes, and Claude's Claw'd.
   Both follow the cursor, both have an idle habit, and both react to a hover (or a tap on touch):
   - Webflow: the pupils jump a whole pixel toward the cursor, the eyes blink, a shine sweeps across the mark now
     and then, and on hover it hops and rebuilds itself column by column.
   - Claw'd: the eyes follow the cursor and blink, the legs shuffle every few seconds, and on
     hover it raises its arms, hops and throws sparks. */
import { finePointer, reduced } from './util';
import { CELL } from './grid';

const NS = 'http://www.w3.org/2000/svg';
const WF_BLUE = '#146ef5', WF_SHINE = '#6aa6ff', CLAUDE = '#d97757', INK = '#0b0b0f';

/* Webflow mark, sampled from the logo onto a 19x12 grid */
const WMARK = [
  '#####..####..######',
  '#####..####..#####.',
  '#####.#####.######.',
  '#################..',
  '#################..',
  '....############...',
  '...#############...',
  '###############....',
  '########.######....',
  '#######..#####.....',
  '######..######.....',
  '###....######......',
];
/* Claw'd: 12x8. E = eye, A = arm, L = leg */
const CLAWD = [
  '..########..',
  '..#E####E#..',
  'AA########AA',
  'AA########AA',
  '..########..',
  '..########..',
  '..L.L..L.L..',
  '..L.L..L.L..',
];

type Bot = {
  sv: SVGSVGElement; kind: string; look: SVGGElement; lx: number; ly: number; whites: SVGRectElement[]; pupils: SVGRectElement[];
  pix: SVGRectElement[]; eyes: SVGRectElement[]; arms: SVGRectElement[]; legs: SVGRectElement[][];
  busy: boolean;
};

export function initDuo() {
  const svgs = [...document.querySelectorAll<SVGSVGElement>('svg[data-bot]')];
  if (!svgs.length) return;
  const fine = finePointer(), still = reduced();
  const ptr = { x: -1, y: -1 };
  addEventListener('pointermove', (e) => { ptr.x = e.clientX; ptr.y = e.clientY; }, { passive: true });

  const rect = (parent: Element, x: number, y: number, fill: string, w = 1, h = 1) => {
    const e = document.createElementNS(NS, 'rect');
    e.setAttribute('x', String(x)); e.setAttribute('y', String(y));
    e.setAttribute('width', String(w + 0.03)); e.setAttribute('height', String(h + 0.03)); e.setAttribute('fill', fill);
    parent.appendChild(e); return e;
  };
  const group = (parent: Element) => { const g = document.createElementNS(NS, 'g'); parent.appendChild(g); return g; };

  const bots: Bot[] = svgs.map((sv) => {
    const kind = sv.dataset.bot!;
    const b: Bot = { sv, kind, look: null as unknown as SVGGElement, lx: 0, ly: 0, pix: [], eyes: [], arms: [], legs: [[], []], busy: false, whites: [], pupils: [] };
    if (kind === 'flow') {
      sv.setAttribute('viewBox', '0 0 21 16');
      b.look = group(sv);
      WMARK.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') b.pix.push(rect(b.look, x + 1, y + 2, WF_BLUE)); }));
      /* two eyes on the first two strokes: a white 2x2 with a pupil that sits in one of its four cells */
      for (const ex of [2, 8]) { b.whites.push(rect(sv, ex + 1, 3, '#fff', 2, 2)); b.pupils.push(rect(sv, ex + 1, 3, INK)); }
    } else {
      sv.setAttribute('viewBox', '0 0 14 14');
      const body = group(sv);
      b.look = group(sv);
      CLAWD.forEach((row, y) => [...row].forEach((ch, x) => {
        const X = x + 1, Y = y + 3;
        if (ch === '.') return;
        if (ch === 'A') { b.arms.push(rect(body, X, Y, CLAUDE)); return; }
        if (ch === 'L') { b.legs[x === 2 || x === 7 ? 0 : 1].push(rect(body, X, Y, CLAUDE)); return; }
        rect(body, X, Y, CLAUDE);
        if (ch === 'E') b.eyes.push(rect(b.look, X, Y, INK));
      }));
    }
    return b;
  });

  if (still) return;

  /* both lean toward the cursor */
  if (fine) (function look() {
    for (const b of bots) {
      const r = b.sv.getBoundingClientRect();
      if (r.width > 1 && ptr.x >= 0 && r.bottom > -100 && r.top < innerHeight + 100) {
        const dx = ptr.x - (r.left + r.width / 2), dy = ptr.y - (r.top + r.height / 2), d = Math.hypot(dx, dy) || 1;
        if (b.kind === 'flow') {
          b.pupils.forEach((p, n) => { p.setAttribute('x', String([3, 9][n] + (dx > 0 ? 1 : 0))); p.setAttribute('y', String(3 + (dy > 0 ? 1 : 0))); });
          continue;
        }
        const m = Math.min(1, d / 420) * 0.32;
        b.lx += ((dx / d) * m - b.lx) * 0.15; b.ly += ((dy / d) * m - b.ly) * 0.15;
        b.look.setAttribute('transform', `translate(${b.lx.toFixed(3)},${b.ly.toFixed(3)})`);
      }
    }
    requestAnimationFrame(look);
  })();

  const later = (fn: () => void, min: number, spread: number) => { const go = () => setTimeout(() => { fn(); go(); }, min + Math.random() * spread); go(); };
  const steps = (n: number, ms: number, fn: (i: number) => void, done?: () => void) => {
    let i = 0; const id = setInterval(() => { fn(i++); if (i >= n) { clearInterval(id); done?.(); } }, ms);
  };

  /* idle habits: Webflow's shine, Claw'd's blink and shuffle */
  for (const b of bots) {
    if (b.kind === 'flow') {
      later(() => {
        if (b.busy) return;
        steps(14, 45, (i) => b.pix.forEach((p) => {
          const k = +p.getAttribute('x')! - 1 + (+p.getAttribute('y')! - 2) * 0.6 - i * 2 + 3;
          p.setAttribute('fill', k > -2 && k < 1.5 ? WF_SHINE : WF_BLUE);
        }), () => b.pix.forEach((p) => p.setAttribute('fill', WF_BLUE)));
      }, 3200, 3600);
      later(() => {
        [...b.whites, ...b.pupils].forEach((e) => e.setAttribute('opacity', '0'));
        setTimeout(() => [...b.whites, ...b.pupils].forEach((e) => e.setAttribute('opacity', '1')), 130);
      }, 2600, 4200);
    } else {
      later(() => {
        b.eyes.forEach((e) => { e.setAttribute('height', '0.35'); e.setAttribute('y', '4.6'); });
        setTimeout(() => b.eyes.forEach((e) => { e.setAttribute('height', '1.03'); e.setAttribute('y', '4'); }), 120);
      }, 2400, 4000);
      later(() => {
        if (b.busy) return;
        steps(8, 140, (i) => b.legs.forEach((pair, k) => pair.forEach((l) => {
          const up = (i + k) % 2 === 0 && i < 7;
          if (+l.getAttribute('y')! >= 10) l.setAttribute('height', up ? '0.03' : '1.03');
        })));
      }, 3000, 4000);
    }
  }

  /* reactions: hover on a mouse, tap on touch */
  const spark = (host: HTMLElement, colors: string[]) => {
    for (let i = 0; i < 10; i++) {
      const s = document.createElement('i'), ang = -Math.PI * (0.15 + 0.7 * Math.random()), dist = 46 + Math.random() * 50;
      s.className = 'spark'; s.style.background = colors[i % colors.length];
      s.style.left = `calc(50% - ${CELL >> 1}px)`; s.style.top = '40px';
      s.style.setProperty('--dx', `${Math.round((Math.cos(ang) * dist) / CELL) * CELL}px`);
      s.style.setProperty('--dy', `${Math.round((Math.sin(ang) * dist) / CELL) * CELL}px`);
      host.appendChild(s); setTimeout(() => s.remove(), 900);
    }
  };
  const hop = (sv: SVGSVGElement) => { sv.classList.remove('hop'); void sv.getBoundingClientRect(); sv.classList.add('hop'); };

  for (const b of bots) {
    const react = () => {
      if (b.busy) return;
      b.busy = true;
      hop(b.sv);
      if (b.kind === 'flow') {
        spark(b.sv.parentElement!, [WF_BLUE, '#fff', WF_SHINE]);
        /* the W rebuilds itself, one column at a time */
        b.pix.forEach((p) => p.setAttribute('opacity', '0'));
        steps(20, 32, (i) => b.pix.forEach((p) => { if (+p.getAttribute('x')! - 1 <= i) p.setAttribute('opacity', '1'); }), () => setTimeout(() => (b.busy = false), 150));
      } else {
        spark(b.sv.parentElement!, [CLAUDE, '#f5b57a', INK]);
        /* arms up, then down */
        b.arms.forEach((a) => a.setAttribute('y', String(+a.getAttribute('y')! - 1)));
        setTimeout(() => { b.arms.forEach((a) => a.setAttribute('y', String(+a.getAttribute('y')! + 1))); b.busy = false; }, 700);
      }
    };
    if (fine) b.sv.addEventListener('mouseenter', react);
    else b.sv.addEventListener('click', react);
  }
}
