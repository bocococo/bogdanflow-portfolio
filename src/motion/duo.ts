/* The two tools on a stage of their own: a filled panel beside the heading with its own pixel grid and a floor,
   the two marks standing on it, drawn in cells as large as the panel allows. The Webflow mark is sampled from the
   logo itself, with a pair of eyes; Claude's Claw'd is drawn by hand. Each comes in two sizes, and both are lit from
   above: a lighter row along the top edges, a darker one along the bottom.
   The stage is alive: a little square of pixels is thrown from one mark to the other and back ("used together"),
   the cells under the cursor light up and fade (blue on Webflow's side, orange on Claude's), a click or a tap sends
   a ring across the floor and makes both jump, and a few cells twinkle on their own.
   Both marks follow the cursor, both have an idle habit, and both react to a hover (or a tap on touch):
   - Webflow: the pupils move toward the cursor, the eyes blink, a shine sweeps across the mark now and then, and on
     hover it hops and rebuilds itself column by column.
   - Claw'd: the eyes move toward the cursor and blink, the legs shuffle every few seconds, and on hover it raises its
     arms, hops and throws sparks. */
import { finePointer, reduced, hash2 } from './util';
import { CELL } from './grid';

const NS = 'http://www.w3.org/2000/svg';
const BLUE = { base: '#146ef5', top: '#4a90ff', low: '#0b55cc' }, SHINE = '#9cc4ff';
const ORANGE = { base: '#d97757', top: '#ec9a75', low: '#b45a3c' };
const INK = '#0b0b0f';
/* the stage: its fill, the cells of its grid, the floor and the floor's lit edge */
const STAGE = { bg: '#1f1458', cell: '#281b6b', floor: '#35258a', edge: '#5b47cf', lit: '#4a3aa8' }, FLOOR = 3;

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
const span = (s: Size) => s.flow[0].length + s.code[0].length + s.plus + 2 * s.gap; /* in cells */
const tall = (s: Size) => s.flow.length;

type Bot = {
  sv: SVGSVGElement; kind: string; pix: SVGRectElement[]; whites: SVGRectElement[]; pupils: SVGRectElement[];
  eyes: SVGGElement | null; lids: SVGRectElement[]; arms: SVGRectElement[]; feet: SVGRectElement[][]; busy: boolean;
};

export function initDuo() {
  const duo = document.querySelector<HTMLElement>('.duo'), castEl = duo?.querySelector<HTMLElement>('.cast'), bg = duo?.querySelector<HTMLCanvasElement>('canvas.dbg');
  const svgs = duo ? [...duo.querySelectorAll<SVGSVGElement>('svg[data-bot]')] : [];
  const plusSv = duo?.querySelector<SVGSVGElement>('svg.plus');
  if (!duo || !castEl || !bg || svgs.length < 2 || !plusSv) return;
  const stage: HTMLElement = duo, box: HTMLElement = castEl, cv: HTMLCanvasElement = bg, plus: SVGSVGElement = plusSv; /* for the closures below */
  let U = CELL, SQ = (U - 1) / U; /* a cell of the stage in px, and the square drawn in it, in cells */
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
    sv.style.width = `${w * U}px`; sv.style.height = `${h * U}px`;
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
    plus.style.margin = `0 ${s.gap * U}px ${s.plusLow * U}px`;
    look(true);
  };

  /* ----- the stage behind them ----- */
  const ctx = cv.getContext('2d')!, DPR = Math.min(devicePixelRatio || 1, 2);
  const back = document.createElement('canvas'), bctx = back.getContext('2d')!;
  let W = 0, H = 0, cols = 0, rows = 0, heat = new Float32Array(0), hue = new Uint8Array(0), seen = true;
  const HUES = [BLUE.top, ORANGE.top, '#ffffff'];
  const rings: { x: number; y: number; t: number }[] = [];
  /* the thing they pass between them: where it is thrown from and to (cells), when, and which way */
  const toss = { on: false, t0: 0, dir: 1, x0: 0, y0: 0, x1: 0, y1: 0, next: 1e18 };
  const rowY = (r: number) => H - (r + 1) * U; /* rows count up from the floor */
  const paintBack = () => {
    back.width = cv.width; back.height = cv.height;
    bctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    bctx.fillStyle = STAGE.bg; bctx.fillRect(0, 0, W, H);
    for (let r = 0; r < rows; r++) {
      bctx.fillStyle = r < FLOOR - 1 ? STAGE.floor : r === FLOOR - 1 ? STAGE.edge : STAGE.cell;
      for (let c = 0; c < cols; c++) bctx.fillRect(c * U, rowY(r), U - 1, U - 1);
    }
  };
  const paint = (now: number) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(back, 0, 0);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const tick = Math.floor(now / 420);
    /* rings from a click run outward over the cells */
    for (let i = rings.length - 1; i >= 0; i--) {
      const g = rings[i], age = (now - g.t) / 1000, rad = age * 26;
      if (age > 1.1) { rings.splice(i, 1); continue; }
      const x0 = Math.max(0, Math.floor(g.x - rad - 2)), x1 = Math.min(cols - 1, Math.ceil(g.x + rad + 2));
      const y0 = Math.max(0, Math.floor(g.y - rad - 2)), y1 = Math.min(rows - 1, Math.ceil(g.y + rad + 2));
      for (let r = y0; r <= y1; r++) for (let c = x0; c <= x1; c++) {
        if (Math.abs(Math.hypot(c - g.x, r - g.y) - rad) < 0.75) { ctx.globalAlpha = 0.85 * (1 - age / 1.1); ctx.fillStyle = c < cols / 2 ? HUES[0] : HUES[1]; ctx.fillRect(c * U, rowY(r), U - 1, U - 1); }
      }
    }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const k = r * cols + c, v = heat[k];
      if (v > 0.03) {
        ctx.globalAlpha = Math.min(1, v); ctx.fillStyle = HUES[hue[k]]; ctx.fillRect(c * U, rowY(r), U - 1, U - 1);
        heat[k] = v * 0.93;
      } else if (r >= FLOOR && !still && hash2(c * 1.3 + tick * 0.17, r * 2.1 + tick) < 0.006) {
        ctx.globalAlpha = 1; ctx.fillStyle = STAGE.lit; ctx.fillRect(c * U, rowY(r), U - 1, U - 1);
      }
    }
    ctx.globalAlpha = 1;
    /* the square in the air: two cells by two, in the thrower's colour with a white corner */
    if (toss.on) {
      const p = Math.min(1, (now - toss.t0) / 1050), x = toss.x0 + (toss.x1 - toss.x0) * p;
      const lift = Math.max(1, Math.min(rows - FLOOR - 4 - Math.max(toss.y0, toss.y1) + FLOOR, Math.abs(toss.x1 - toss.x0) * 0.32)), y = toss.y0 + (toss.y1 - toss.y0) * p + lift * 4 * p * (1 - p);
      const cx = Math.round(x), cy = Math.round(y), col = toss.dir > 0 ? BLUE : ORANGE;
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
        ctx.fillStyle = i === 0 && j === 1 ? '#fff' : j === 1 ? col.top : col.base;
        ctx.fillRect((cx + i) * U, rowY(cy + j), U - 1, U - 1);
      }
      const k = cy * cols + cx; if (cy >= 0 && cy < rows && cx >= 0 && cx < cols) { heat[k] = 0.55; hue[k] = toss.dir > 0 ? 0 : 1; }
      if (p >= 1) { toss.on = false; toss.next = now + 1500 + Math.random() * 1400; caught(toss.dir > 0 ? 1 : 0); }
    } else if (!still && now > toss.next && size) {
      /* thrown from the top of one mark to the top of the other */
      const sr = stage.getBoundingClientRect(), top = (i: number) => { const r = svgs[i].getBoundingClientRect(); return [(r.left + r.width / 2 - sr.left) / U - 1, (sr.bottom - r.top) / U + 1]; };
      const a = top(toss.dir > 0 ? 1 : 0), b = top(toss.dir > 0 ? 0 : 1); /* the last catcher throws */
      toss.dir = -toss.dir; toss.x0 = a[0]; toss.y0 = a[1]; toss.x1 = b[0]; toss.y1 = b[1]; toss.t0 = now; toss.on = true;
    }
  };
  let caught: (i: number) => void = () => {};

  /* the marks as large as the stage allows, in whole pixels a cell; the larger drawing where it still gets a good cell */
  const place = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (w < 40 || h < 40) return;
    const unit = (s: Size) => Math.floor(Math.min(13, (w * 0.9) / span(s), (h * 0.62) / tall(s)));
    let s = BIG, u = unit(BIG);
    if (u < 6) { s = SMALL; u = Math.max(4, unit(SMALL)); }
    const sized = Math.round(w * DPR) !== cv.width || Math.round(h * DPR) !== cv.height;
    if (s !== size || u !== U) { U = u; SQ = (U - 1) / U; build(s); }
    if (sized || cols !== Math.ceil(w / U)) {
      W = w; H = h; cols = Math.ceil(W / U); rows = Math.ceil(H / U);
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
      heat = new Float32Array(cols * rows); hue = new Uint8Array(cols * rows);
      paintBack(); paint(performance.now());
    }
    /* standing on the floor, on the stage's own cells */
    box.style.left = `${Math.max(0, Math.round((w - span(s) * U) / 2 / U)) * U}px`;
    box.style.bottom = `${FLOOR * U}px`;
  };
  let queued = 0;
  const soon = () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; place(); }); };
  place();
  addEventListener('resize', soon);
  new ResizeObserver(soon).observe(stage);
  document.fonts?.ready.then(soon);
  new IntersectionObserver((es) => es.forEach((e) => (seen = e.isIntersecting))).observe(stage);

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
  (function follow(now: number) { if (seen && !document.hidden && cols) { if (fine) look(); paint(now); } requestAnimationFrame(follow); })(performance.now());
  toss.next = performance.now() + 1800;

  /* the cursor lights the cells it crosses; a press sends a ring out from where it landed */
  const cellAt = (e: PointerEvent) => { const r = stage.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / U), Math.floor((r.bottom - e.clientY) / U)]; };
  stage.addEventListener('pointermove', (e) => {
    const [c, r] = cellAt(e);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const x = c + i, y = r + j;
      if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
      const k = y * cols + x, v = i || j ? 0.45 : 1;
      if (v > heat[k]) { heat[k] = v; hue[k] = x < cols / 2 ? 0 : 1; }
    }
  }, { passive: true });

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
      s.style.width = s.style.height = `${U - 1}px`;
      s.style.left = `${Math.round(host.offsetWidth / 2 / U) * U}px`; s.style.top = `${U * 2}px`;
      s.style.setProperty('--dx', `${Math.round((Math.cos(ang) * dist) / U) * U}px`);
      s.style.setProperty('--dy', `${Math.round((Math.sin(ang) * dist) / U) * U}px`);
      host.appendChild(s); setTimeout(() => s.remove(), 900);
    }
  };
  const hop = (sv: SVGSVGElement) => { sv.classList.remove('hop'); void sv.getBoundingClientRect(); sv.classList.add('hop'); };

  const reacts: (() => void)[] = [];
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
    reacts.push(react);
    if (fine) b.sv.addEventListener('mouseenter', react);
  }
  /* a catch: Webflow flashes, Claw'd lifts its arms for a moment */
  caught = (i) => {
    const b = bots[i];
    if (b.busy || !size) return;
    if (b.kind === 'flow') { b.pix.forEach((p) => p.setAttribute('fill', SHINE)); setTimeout(() => b.pix.forEach((p) => p.setAttribute('fill', p.dataset.c!)), 140); }
    else {
      b.busy = true; const up = size.lift;
      b.arms.forEach((a) => a.setAttribute('y', String(+a.getAttribute('y')! - up)));
      setTimeout(() => { b.arms.forEach((a) => a.setAttribute('y', String(+a.getAttribute('y')! + up))); b.busy = false; }, 260);
    }
  };
  stage.addEventListener('pointerdown', (e) => {
    const [c, r] = cellAt(e);
    rings.push({ x: c, y: r, t: performance.now() }); if (rings.length > 4) rings.shift();
    reacts.forEach((f) => f());
  });
}
