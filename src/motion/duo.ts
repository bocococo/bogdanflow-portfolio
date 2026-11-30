/* Two pixel characters built from SVG rects on a 13x13 grid. Their faces follow the cursor, they blink,
   and each reacts differently on hover: one hops and throws sparks, the other tilts its head. */
import { PAL, RAMP, finePointer, reduced } from './util';

const NS = 'http://www.w3.org/2000/svg';

export function initDuo() {
  const svgs = [...document.querySelectorAll<SVGSVGElement>('svg[data-bot]')];
  if (!svgs.length) return;
  const fine = finePointer(), still = reduced();
  const ptr = { x: -1, y: -1 };
  addEventListener('pointermove', (e) => { ptr.x = e.clientX; ptr.y = e.clientY; }, { passive: true });

  const bots = svgs.map((sv) => {
    const kind = sv.dataset.bot!;
    const rect = (parent: Element, x: number, y: number, fill: string, w = 1, h = 1) => {
      const e = document.createElementNS(NS, 'rect');
      e.setAttribute('x', String(x)); e.setAttribute('y', String(y)); e.setAttribute('width', String(w + 0.02)); e.setAttribute('height', String(h + 0.02)); e.setAttribute('fill', fill);
      parent.appendChild(e); return e;
    };
    const top = kind === 'flow' ? 2 : 3, body = kind === 'flow' ? PAL.c2 : PAL.c4;
    for (let y = top; y <= 11; y++) {
      const edge = y === top || y === 11;
      rect(sv, edge ? 2 : 1, y, kind === 'flow' && y <= 4 ? PAL.c1 : body, edge ? 9 : 11);
    }
    if (kind === 'flow') [3, 5, 7].forEach((x, i) => rect(sv, x, 3, [PAL.c4, PAL.sig, PAL.c3][i])); /* browser dots */
    else { rect(sv, 6, 1, PAL.c1, 1, 2); rect(sv, 5, 0, PAL.sig, 3, 1); rect(sv, 0, 6, PAL.c1, 1, 3); rect(sv, 12, 6, PAL.c1, 1, 3); } /* antenna + ears */

    const face = document.createElementNS(NS, 'g'); sv.appendChild(face);
    const ey = 6, eh = kind === 'flow' ? 1 : 2, ink = kind === 'flow' ? '#fff' : '#0b0b0f';
    const eyes = [rect(face, 4, ey, ink, 1, eh), rect(face, 8, ey, ink, 1, eh)];
    const mouth = kind === 'flow'
      ? [rect(face, 4, 8, ink), rect(face, 8, 8, ink), rect(face, 5, 9, ink, 3, 1)]
      : [rect(face, 5, 9, ink, 3, 1)];
    return { sv, kind, face, eyes, ey, eh, mouth, lx: 0, ly: 0, away: false };
  });

  if (still) return;

  if (fine) (function look() {
    for (const b of bots) {
      const r = b.sv.getBoundingClientRect();
      if (r.width > 1 && ptr.x >= 0 && r.bottom > -100 && r.top < innerHeight + 100) {
        const dx = ptr.x - (r.left + r.width / 2), dy = ptr.y - (r.top + r.height / 2), d = Math.hypot(dx, dy) || 1;
        const m = Math.min(1, d / 420) * 0.5 * (b.away ? -1.2 : 1);
        b.lx += ((dx / d) * m - b.lx) * 0.15; b.ly += ((dy / d) * m - b.ly) * 0.15;
        b.face.setAttribute('transform', `translate(${b.lx.toFixed(3)},${b.ly.toFixed(3)})`);
      }
    }
    requestAnimationFrame(look);
  })();

  const blink = (b: (typeof bots)[number]) => {
    b.eyes.forEach((e) => { e.setAttribute('height', '0.3'); e.setAttribute('y', String(b.ey + b.eh - 0.4)); });
    setTimeout(() => b.eyes.forEach((e) => { e.setAttribute('height', String(b.eh + 0.02)); e.setAttribute('y', String(b.ey)); }), 110);
  };
  bots.forEach((b) => { const again = () => setTimeout(() => { blink(b); again(); }, 2200 + Math.random() * 4200); again(); });

  if (!fine) return;
  bots.forEach((b) => {
    if (b.kind === 'flow') {
      let busy = false;
      b.sv.addEventListener('mouseenter', () => {
        if (busy) return;
        busy = true; setTimeout(() => (busy = false), 640);
        b.sv.classList.remove('hop'); void b.sv.getBoundingClientRect(); b.sv.classList.add('hop');
        const host = b.sv.parentElement!;
        for (let i = 0; i < 10; i++) {
          const s = document.createElement('i'), ang = -Math.PI * (0.15 + 0.7 * Math.random()), dist = 46 + Math.random() * 50;
          s.className = 'spark'; s.style.background = RAMP[1 + (i % 4)];
          s.style.left = `calc(50% - 4px)`; s.style.top = '40px';
          s.style.setProperty('--dx', `${Math.round((Math.cos(ang) * dist) / 9) * 9}px`); s.style.setProperty('--dy', `${Math.round((Math.sin(ang) * dist) / 9) * 9}px`);
          host.appendChild(s); setTimeout(() => s.remove(), 900);
        }
      });
    } else {
      /* thinks about it: tilts, looks away, mouth goes round */
      b.sv.addEventListener('mouseenter', () => { b.away = true; b.sv.classList.add('tilt'); b.mouth[0].setAttribute('x', '6'); b.mouth[0].setAttribute('width', '1.02'); b.mouth[0].setAttribute('height', '2.02'); b.mouth[0].setAttribute('y', '8.5'); });
      b.sv.addEventListener('mouseleave', () => { b.away = false; b.sv.classList.remove('tilt'); b.mouth[0].setAttribute('x', '5'); b.mouth[0].setAttribute('width', '3.02'); b.mouth[0].setAttribute('height', '1.02'); b.mouth[0].setAttribute('y', '9'); });
    }
  });
}
