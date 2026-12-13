/* The page-wide pixel field: a fixed canvas behind the content.
   - Van Gogh's Starry Night under the hero (starry-data.ts), drifting and twinkling;
     hovering it parts the scene around the cursor, like the process visual
   - a heat trail that follows the cursor and changes behaviour by context
   - a design-tool selection frame (with live dimensions) around the headline you are near
   - a click sets off a little firework going up: a fan of cells thrown upward that slow down and fade, one colour family a click
   - a single-colour star for a cursor in the awards that glides after it; its colour changes on its own, sweeping across it pixel by pixel
   - the hero's button: on hover the trail rests and a line of white pixels draws itself around the button
   - secrets: small pixel notes about painting, the web and code, hidden in the grid near the corners of the sections,
     that show only around the cursor, and little things that peek in when the cursor rests in a corner of the screen */
import { stamp, textCols, GLYPH_H } from './font';
import { SECRETS, PEEKS, bitmapOf } from './secrets';
import { PAL, colorOf, hash2, lens, scrolling, entrance, floodT, floodU, floodA, foamA, FOAM, SPIN } from './util';
import { STARRY, STARRY_COLORS } from './starry-data';
import { CELL } from './grid';

/* the cursor trail in deep blues and violets, dark enough that text over it stays readable */
const DARK = ['#141a4a', '#1b1f5e', '#251f6e', '#2f2379', '#392884'];
const darkOf = (v: number) => (v < 0.3 ? '' : v < 0.46 ? DARK[0] : v < 0.62 ? DARK[1] : v < 0.78 ? DARK[2] : v < 0.9 ? DARK[3] : DARK[4]);
const BRUSH = 13; /* the trail's radius in cells, about 90px */
/* a regular five-pointed star on the grid, 17 cells wide and 15 high */
const STAR = [
  '........#........',
  '........#........',
  '.......###.......',
  '.......###.......',
  '......#####......',
  '.###############.',
  '..#############..',
  '...###########...',
  '....#########....',
  '.....#######.....',
  '.....#######.....',
  '....#########....',
  '....###...###....',
  '...###.....###...',
  '...##.......##...',
];

/* a click: where it was (x in the viewport, y on the page) and when */
type Drop = { x: number; y: number; t0: number; k: number };

export function initField() {
  const cv = document.getElementById('field') as HTMLCanvasElement | null;
  const ctx = cv?.getContext('2d');
  if (!cv || !ctx) return;

  const hero = document.getElementById('hero');
  const artEl = hero?.querySelector<HTMLElement>('[data-art]') ?? null; /* the painting's box, at the top of the hero */
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = !matchMedia('(hover: hover) and (pointer: fine)').matches;
  const DPR = Math.min(devicePixelRatio || 1, 2);
  const SEED = Math.random() * 1000;

  let W = 0, H = 0, cols = 0, rows = 0, heat = new Float32Array(0), trail = new Float32Array(0); /* trail: the cursor's own, drawn in dark tones */
  /* both live on the page: their row 0 is page row `base`, so the trail scrolls with the page and its cells stay on the
     grid, instead of hanging in the window while the grid slides under it */
  let base = 0;
  const ysh = () => (touch ? 0 : scrollY); /* on touch the grid stays with the window */
  const rowAt = (y: number) => (y + ysh()) / CELL - base; /* a y in the window as a (fractional) row of the trail */
  let t = 0, last = 0;
  let mx = -1, my = -1, pmx = -1, pmy = -1, hov = false, zone = '';
  let hoverEl: Element | null = null;
  let wordUntil = 0;
  const drops: Drop[] = [];
  let dropK = 0, stX = -1, stY = 0, stA = 0; /* the awards star: position (x in the viewport, y on the page) and fade */
  let frames: HTMLElement[] = [];
  /* the secrets that have a place on this page, their pixels worked out once */
  const INKS = ['#146ef5', '#7b5cff', '#d97757', '#ff9a2e'];
  const secrets = SECRETS.flatMap((sc, n) => {
    const el = document.querySelector<HTMLElement>(sc.sel);
    if (!el) return [];
    const b = bitmapOf(sc);
    return [{ ...sc, el, ...b, color: INKS[n % INKS.length] }];
  });
  const peeks = PEEKS.map((pk, n) => ({ ...pk, ...bitmapOf(pk), color: INKS[(n + 1) % INKS.length], v: 0 }));
  let framed: DOMRect | null = null;
  /* the click firework's colour families: an accent, a lighter tone of it, and the ink */
  const FAMS = [[PAL.c2, '#8fb6ff', PAL.ink], [PAL.c4, '#f5b57a', PAL.ink], [PAL.c3, '#b6a4ff', PAL.ink], [PAL.sig, '#ffd08a', PAL.ink]];
  const heroIn = entrance(artEl, 2.6, 0.15); /* the night sky runs in from the left */


  /* the hero's button and its ring of white cells, one cell out: rv is how far in each cell of the ring is */
  const hb = document.querySelector<HTMLElement>('.hbtn');
  let onHb = false, rv = new Float32Array(0), rFrom = new Float32Array(0), rWait = new Float32Array(0), rGoal = 0, rT0 = 0;
  let redraw: (() => void) | null = null; /* with reduced motion nothing loops: the ring is drawn on demand */

  /* the width the canvas is laid out at: the window less any scrollbar. Drawn to that, its cells stay exactly 7px
     where a scrollbar takes room (Windows, some Linux) instead of being squeezed to fit */
  const vw = () => cv!.clientWidth || innerWidth;

  function size() {
    W = vw(); H = innerHeight;
    cv!.width = Math.round(W * DPR); cv!.height = Math.round(H * DPR);
    cols = Math.ceil(W / CELL) + 1; rows = Math.ceil(H / CELL) + 3;
    heat = new Float32Array(cols * rows); trail = new Float32Array(cols * rows);
    base = Math.floor(ysh() / CELL) - 1;
    frames = [...document.querySelectorAll<HTMLElement>('[data-frame]')];
  }
  let lastW = vw();
  size();
  addEventListener('resize', () => { if (vw() !== lastW || !touch) { lastW = vw(); size(); if (reduce) draw(0); } });

  /* ---------- writing into the heat grid ---------- */
  /* when the page has moved by whole cells, the rows move along with it */
  function rebase() {
    const nb = Math.floor(ysh() / CELL) - 1, d = nb - base;
    if (!d) return;
    base = nb;
    for (const buf of [heat, trail]) {
      if (Math.abs(d) >= rows) { buf.fill(0); continue; }
      if (d > 0) { buf.copyWithin(0, d * cols); buf.fill(0, (rows - d) * cols); }
      else { buf.copyWithin(-d * cols, 0, (rows + d) * cols); buf.fill(0, 0, -d * cols); }
    }
  }
  const put = (c: number, r: number, v: number) => {
    if (c < 0 || r < 0 || c >= cols || r >= rows) return;
    const i = r * cols + c;
    if (v > heat[i]) heat[i] = v;
  };
  function splat(x: number, y: number, amt: number, radius: number, buf = heat) {
    const cc = x / CELL, cr = rowAt(y), rad = Math.ceil(radius * 1.6), k = 1 / (2 * radius * radius * 0.18);
    for (let dr = -rad; dr <= rad; dr++) for (let dc = -rad; dc <= rad; dc++) {
      const c = (cc + dc) | 0, r = (cr + dr) | 0;
      if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
      const dx = c + 0.5 - cc, dy = r + 0.5 - cr, w = Math.exp(-(dx * dx + dy * dy) * k);
      if (w < 0.02) continue;
      const i = r * cols + c;
      buf[i] = Math.min(1, buf[i] + amt * w);
    }
  }
  /* stamp along the path so a fast flick leaves a continuous trail */
  function follow(x: number, y: number, radius: number, buf = heat) {
    if (pmx < 0) { pmx = x; pmy = y; }
    const dx = x - pmx, dy = y - pmy, n = Math.max(1, Math.min(48, Math.round(Math.hypot(dx, dy) / (CELL * 0.8))));
    for (let s = 1; s <= n; s++) splat(pmx + (dx * s) / n, pmy + (dy * s) / n, 0.123, radius, buf); /* a wider brush in smaller cells: less heat each, so the trail keeps its strength */
    pmx = x; pmy = y;
  }

  /* ---------- selection frame around the nearest headline ---------- */
  function nearFrame(x: number, y: number, margin: number): DOMRect | null {
    let best: DOMRect | null = null, bd = 1e9;
    for (const el of frames) {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.bottom < -40 || r.top > H + 40) continue;
      if (x < r.left - margin || x > r.right + margin || y < r.top - margin || y > r.bottom + margin) continue;
      const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
      if (d < bd) { bd = d; best = r; }
    }
    return best;
  }
  function stampFrame(r: DOMRect) {
    const c0 = Math.floor(r.left / CELL) - 2, c1 = Math.ceil(r.right / CELL) + 1, r0 = Math.floor(rowAt(r.top)) - 2, r1 = Math.ceil(rowAt(r.bottom)) + 1;
    const arm = 4, v = (k: number) => 0.8 + 0.08 * Math.sin(k * 0.9 - t * 0.008);
    for (let k = 0; k < arm; k++) {
      put(c0 + k, r0, v(k)); put(c0, r0 + k, v(k));
      put(c1 - k, r0, v(k)); put(c1, r0 + k, v(k));
      put(c0 + k, r1, v(k)); put(c0, r1 - k, v(k));
      put(c1 - k, r1, v(k)); put(c1, r1 - k, v(k));
    }
    framed = r;
  }
  /* the dimension badge, like a design tool's: drawn small and crisp, straight to the canvas, over the frame's
     top-right corner so it stays clear of the tagline above a heading's left end */
  function drawBadge(r: DOMRect) {
    const P = 2, text = `${Math.round(r.width)} X ${Math.round(r.height)}`, tw = textCols(text) * P, bw = tw + 10, bh = GLYPH_H * P + 8;
    const x = (Math.ceil(r.right / CELL) + 2) * CELL - bw, y = (Math.floor(rowAt(r.top)) - 2 + base) * CELL - ysh() - bh - 5;
    if (y < 4) return;
    ctx!.fillStyle = PAL.c4; ctx!.fillRect(x, y, bw, bh);
    ctx!.fillStyle = '#fff';
    stamp(text, 0, 0, 1, (c, rr) => ctx!.fillRect(x + 5 + c * P, y + 4 + rr * P, P, P));
  }

  /* a shower of drops across the screen */
  function rain(n: number) {
    const now = performance.now() / 1000;
    for (let i = 0; i < n; i++) drops.push({ x: Math.random() * W, y: Math.random() * H + scrollY, t0: now + i * 0.09, k: dropK++ });
  }


  /* ---------- the hero button's ring ----------
     On hover a line of white cells draws itself around the hero's button, one cell out, from where the pointer came
     in, running both ways round to meet on the far side; leaving runs it back out from where the pointer left. The
     corner cells are left out, so the line turns each corner in a step, like the button's own corners. snap.ts sizes
     and sets the button so the line sits the same small gap from it on every side. */
  const R_SPREAD = 300, R_JIT = 40, R_DUR = 220; /* ms round to the far side, of unevenness, and one cell takes */
  /* the ring's cells as [column, page row], clockwise from the top left */
  function ringCells(): [number, number][] {
    if (!hb) return [];
    const r = hb.getBoundingClientRect(), py = ysh();
    if (r.width < 2) return [];
    const c0 = Math.floor(r.left / CELL) - 1, c1 = Math.ceil(r.right / CELL), r0 = Math.floor((r.top + py) / CELL) - 1, r1 = Math.ceil((r.bottom + py) / CELL);
    const out: [number, number][] = [];
    for (let c = c0 + 1; c < c1; c++) out.push([c, r0]);
    for (let y = r0 + 1; y < r1; y++) out.push([c1, y]);
    for (let c = c1 - 1; c > c0; c--) out.push([c, r1]);
    for (let y = r1 - 1; y > r0; y--) out.push([c0, y]);
    return out;
  }
  const fitRing = (n: number) => {
    if (rv.length === n) return;
    const keep = rv; rv = new Float32Array(n); rv.set(keep.subarray(0, Math.min(n, keep.length)));
    rFrom = new Float32Array(n); rWait = new Float32Array(n);
  };
  /* start the ring toward `to` from (x, y) in the window */
  function ringWave(x: number, y: number, to: number) {
    const cells = ringCells(), n = cells.length, py = ysh();
    if (!n) return;
    fitRing(n);
    let e = 0, bd = Infinity;
    cells.forEach(([c, pr], i) => { const d = Math.hypot((c + 0.5) * CELL - x, (pr + 0.5) * CELL - py - y); if (d < bd) { bd = d; e = i; } });
    for (let i = 0; i < n; i++) { const k = Math.abs(i - e), d = Math.min(k, n - k) / (n / 2); rWait[i] = d * R_SPREAD + hash2(i * 1.3 + 0.7, 4.1) * R_JIT; }
    rFrom.set(rv); rGoal = to; rT0 = performance.now();
    redraw?.();
  }
  function drawRing(sy: number) {
    if (!rv.length) return;
    const cells = ringCells(), now = performance.now(), s = CELL - 1;
    if (!cells.length) return;
    fitRing(cells.length);
    ctx!.fillStyle = '#fff';
    for (let i = 0; i < cells.length; i++) {
      const k = reduce ? 1 : Math.max(0, Math.min(1, (now - rT0 - rWait[i]) / R_DUR));
      const v = (rv[i] = rFrom[i] + (rGoal - rFrom[i]) * (1 - (1 - k) ** 3));
      if (v < 0.01) continue;
      /* each cell grows from a dot to the full square as it comes in, like the button's own colour */
      const [c, pr] = cells[i], z = v > 0.99 ? s : Math.max(2, Math.round(s * (0.3 + 0.7 * v))), d = (s - z) >> 1;
      ctx!.globalAlpha = Math.min(1, v * 1.5);
      ctx!.fillRect(c * CELL + d, pr * CELL - sy + d, z, z);
    }
    ctx!.globalAlpha = 1;
  }
  if (hb && !touch) {
    const mid = (): [number, number] => { const r = hb.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    hb.addEventListener('mouseenter', (e) => { onHb = true; ringWave(e.clientX, e.clientY, 1); });
    hb.addEventListener('mouseleave', (e) => { onHb = false; if (!hb.matches(':focus-visible')) ringWave(e.clientX, e.clientY, 0); });
    hb.addEventListener('focus', () => { if (hb.matches(':focus-visible') && !onHb) ringWave(...mid(), 1); });
    hb.addEventListener('blur', () => { if (!onHb && rGoal === 1) ringWave(...mid(), 0); });
  }

  /* ---------- input ---------- */
  const zoneOf = (el: Element | null) => (el?.closest?.('[data-zone]') as HTMLElement | null)?.dataset.zone || '';
  if (!touch && !reduce) {
    addEventListener('pointermove', (e) => {
      mx = e.clientX; my = e.clientY; hov = true; zone = zoneOf(e.target as Element);
    }, { passive: true });
    addEventListener('scroll', () => {
      if (!hov || mx < 0) return;
      zone = zoneOf(document.elementFromPoint(mx, my));
    }, { passive: true });
    document.documentElement.addEventListener('mouseleave', () => { hov = false; pmx = -1; });
    document.querySelectorAll('.csm').forEach((m) => {
      if (m.closest('.work')) return; /* project cards only shrink on hover (global.css) */
      m.addEventListener('mouseenter', () => { hoverEl = m; });
      m.addEventListener('mouseleave', () => { if (hoverEl === m) hoverEl = null; });
    });
    const inert = 'a,button,input,textarea,label,form,.steps,.tmarq,.board,.dtools';
    addEventListener('pointerdown', (e) => {
      if ((e.target as Element).closest(inert)) return;
      drops.push({ x: e.clientX, y: e.clientY + scrollY, t0: performance.now() / 1000, k: dropK++ });
    });
    /* a few drops on request, e.g. when a form has been sent (send.ts) */
    addEventListener('px:drops', (e) => {
      const { x, y, n } = (e as CustomEvent<{ x: number; y: number; n: number }>).detail, now = performance.now() / 1000;
      for (let i = 0; i < n; i++) drops.push({ x: x + (Math.random() - 0.5) * 260, y: y + scrollY + (Math.random() - 0.5) * 120, t0: now + i * 0.09, k: dropK++ });
    });
    /* type "flow" (or the Konami code) anywhere */
    const KON = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
    let ki = 0, typed = '';
    addEventListener('keydown', (e) => {
      ki = e.key === KON[ki] ? ki + 1 : e.key === KON[0] ? 1 : 0;
      if (e.key.length === 1) typed = (typed + e.key.toLowerCase()).slice(-4);
      if (ki === KON.length || typed === 'flow') { ki = 0; typed = ''; wordUntil = performance.now() / 1000 + 3.2; rain(24); }
    });
  }

  /* ---------- simulation step ---------- */
  function step(ns: number) {
    rebase();
    const decay = touch ? 0.85 : 0.878;
    for (let i = 0; i < heat.length; i++) { const v = heat[i] * decay; heat[i] = v < 0.004 ? 0 : v; const u = trail[i] * decay; trail[i] = u < 0.004 ? 0 : u; }

    const heroBottom = (artEl ?? hero)?.getBoundingClientRect().bottom ?? 0; /* below the painting the trail is the same as on the rest of the site */
    framed = null;

    if (touch && !reduce) {
      /* no cursor on touch: the blob eases along a path driven by scroll, and frames the headline crossing the middle */
      const sp = scrollY;
      let bx = W * 0.5 + Math.sin(sp * 0.0026 + 0.6) * W * 0.33, by = H * 0.5 + Math.sin(sp * 0.0052) * H * 0.2;
      const fr = nearFrame(W / 2, H * 0.42, H * 0.12);
      if (fr) { stampFrame(fr); bx = fr.right - 20; by = fr.bottom + 34; }
      if (mx < 0) { mx = bx; my = by; }
      mx += (bx - mx) * 0.11; my += (by - my) * 0.11;
      follow(mx, my, BRUSH * 0.55);
    } else if (hov && mx >= 0) {
      const fr = onHb ? null : nearFrame(mx, my, 90);
      if (fr) stampFrame(fr);
      if (onHb) { pmx = mx; pmy = my; } /* on the hero's button the trail rests and fades; the button gets its ring */
      else if (zone === 'star') { pmx = mx; pmy = my; } /* the star is the cursor here (drawn in draw) */
      else if (overBeach() || overWave() || overBoard()) { pmx = mx; pmy = my; } /* no trail on the paintings (they part instead) or on the drawing board */
      else if (scrolling()) { pmx = mx; pmy = my; } /* while the page moves the trail rests, and scrolls away with it */
      else follow(mx, my, my > heroBottom ? BRUSH * 0.5 : BRUSH, overSteps() ? trail : heat); /* over the steps the trail is dark, so their text reads */
    }

    if (ns < wordUntil) {
      const word = 'FLOW', sc = Math.max(2, Math.floor(Math.min((W * 0.7) / (textCols(word) * CELL), (H * 0.42) / (GLYPH_H * CELL))));
      const c0 = Math.round((cols - textCols(word) * sc) / 2), r0 = Math.round(rowAt((H - GLYPH_H * sc * CELL) / 2));
      stamp(word, c0, r0, sc, (c, r) => put(c, r, 0.8 + 0.18 * Math.sin((c + r) * 0.5 - t * 0.012)));
    }
  }

  /* ---------- the Starry Night under the hero ----------
     It runs full width across the top of the hero, above the title; the parts left and right of the original
     painting were synthesized from it. The sky drifts, the stars and the moon pulse,
     the village windows flicker, and the scene parts around the cursor. */
  const NIGHT = STARRY_COLORS;
  let rep = 0, bTopV = -1e9, bBotV = -1e9, bLeftV = 0;
  const overBeach = () => !touch && hov && mx >= bLeftV && my >= bTopV && my < bBotV;
  const waveEl = document.getElementById('flow');
  const wavePanel = document.querySelector<HTMLElement>('#process .steps');
  const inRect = (r: DOMRect) => mx >= r.left && mx <= r.right && my >= r.top && my <= r.bottom;
  /* over the wave (it parts instead), but not over the steps standing on it: they get the trail like the rest of the page */
  const overSteps = () => !!wavePanel && inRect(wavePanel.getBoundingClientRect());
  const boardEl = document.querySelector<HTMLElement>('[data-board]');
  const overBoard = () => !!boardEl && inRect(boardEl.getBoundingClientRect());
  const sunEl = document.getElementById('sunflowers');
  const davidEl = document.getElementById('david'), peonyEl = document.getElementById('peonies');
  const overWave = () => (!!waveEl && inRect(waveEl.getBoundingClientRect()) && !overSteps()) || (!!sunEl && inRect(sunEl.getBoundingClientRect())) || (!!davidEl && inRect(davidEl.getBoundingClientRect())) || (!!peonyEl && inRect(peonyEl.getBoundingClientRect()));
  let pScale = 1, pX0 = 0, pY0 = 0, pRows = 1, pC0 = 0, pC1 = 0, pW = 0, pFade = false;
  /* full width, cover-fitted; the crop keeps the moon and the top of the village */
  /* c0, n: the painting box's first column and width, in cells. The painting (with its synthesized sides) is
     scaled so at most 18% of its height is cropped, and never so large that the original painting is cut at the
     sides; it is centred on the original. If the extended picture is still narrower than the box, its outer
     edges break up into loose pixels. */
  function placePainting(c0: number, n: number, rowsInRegion: number) {
    pRows = rowsInRegion; pC0 = c0; pC1 = c0 + n;
    pScale = Math.min(rowsInRegion / (STARRY.h * 0.82), n / STARRY.w0);
    const pw = STARRY.w * pScale, ph = STARRY.h * pScale;
    pW = pw; pFade = pw < n - 2;
    pX0 = c0 + n / 2 - (STARRY.x0 + STARRY.w0 / 2) * pScale; pY0 = (rowsInRegion - ph) * (ph > rowsInRegion ? 0.35 : 0.5);
  }
  function starryAt(c: number, rr: number, dAbs: number, tt: number, tick: number): string {
    const left = pRows - rr;
    if (rr < 0 || left <= 0 || c < pC0 || c >= pC1) return '';
    if (pFade) {
      const d = Math.min(c - pX0, pX0 + pW - c), band = 6 + 6 * (0.5 + 0.5 * Math.sin(dAbs * 0.23 + (c > pX0 + pW / 2 ? 2.1 : 0) + SEED));
      if (d < 0 || (d < band && hash2(c + 5.5, dAbs * 1.7) < 1 - d / band)) return '';
    }
    /* the bottom edge breaks up into loose pixels above the title */
    const edge = 3 + 4 * (0.5 + 0.5 * Math.sin(c * 0.37 + SEED)) + hash2((c >> 1) + 3.3, dAbs >> 2) * 4;
    if (left < edge && hash2(c + 2.2, dAbs) < 1 - left / edge) return '';
    let px = (c - pX0) / pScale / STARRY.w, py = (rr - pY0) / pScale / STARRY.h;
    /* the sky drifts: brush strokes slide along slow crossing waves; the land stays still */
    const sky = reduce ? 0 : Math.max(0, 1 - py / 0.62);
    if (sky > 0) {
      px += (Math.sin(py * 34 + tt * 1.3) * 0.006 + Math.sin(py * 13 - tt * 0.7 + px * 9) * 0.005) * sky;
      py += Math.cos(px * 27 - tt * 1.1) * 0.005 * sky;
    }
    const sx = Math.floor(px * STARRY.w), sy = Math.floor(py * STARRY.h);
    if (sx < 0 || sx >= STARRY.w || sy < 0 || sy >= STARRY.h) return '';
    let k = STARRY.rows[sy].charCodeAt(sx) - 48;
    if (!reduce) {
      if (k === 5) { if (hash2(sx + tick * 0.41, sy * 1.7) < 0.16) k = 4; }       /* stars and moon pulse */
      else if (k === 4) { if (hash2(sx * 1.3 - tick * 0.29, sy) < 0.05) k = 5; }
      else if (k === 3) { if (hash2(sx - tick * 0.23, sy * 2.1) < 0.025) k = 4; }
      else if (k === 9) { if (hash2(sx + tick * 0.7, sy) < 0.3) k = 5; }        /* village windows flicker */
    }
    return NIGHT[k];
  }

  /* ---------- draw ---------- */
  function draw(ns: number) {
    const tt = t * 0.001, sy = touch ? 0 : scrollY;
    ctx!.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx!.save();
    ctx!.fillStyle = PAL.paper; ctx!.fillRect(-40, -40, W + 80, H + 80);

    const off = sy - Math.floor(sy / CELL) * CELL;
    ctx!.strokeStyle = PAL.grid; ctx!.lineWidth = 1; ctx!.beginPath();
    for (let x = 0; x <= W; x += CELL) { ctx!.moveTo(x + 0.5, 0); ctx!.lineTo(x + 0.5, H); }
    for (let y = -off; y <= H; y += CELL) { ctx!.moveTo(0, y + 0.5); ctx!.lineTo(W, y + 0.5); }
    ctx!.stroke();

    /* the painting fills its box at the top of the hero */
    const realSy = scrollY, hr = hero?.getBoundingClientRect();
    const heroTop = hr ? hr.top + realSy : 0, heroH = hr ? hr.height : H;
    const ar = artEl?.getBoundingClientRect();
    const top = ar ? ar.top + realSy : heroTop, bh = Math.max(CELL * 8, ar ? ar.height : heroH * 0.6);
    const shift = touch ? realSy : 0; /* on touch the grid is viewport-locked, so offset the field by scroll */
    const beachOn = !!artEl && top + bh > realSy;
    const s = CELL - 1, tick = Math.floor(t / 110), heroT = floodT(heroIn);
    bTopV = top - realSy; bBotV = top + bh - realSy; bLeftV = ar ? ar.left : 0;
    rep += ((overBeach() && !scrolling() ? 1 : 0) - rep) * (reduce ? 1 : 0.09);
    const RR = Math.max(120, Math.min(210, H * 0.22)), sw = ns * SPIN;
    if (beachOn) placePainting(ar ? Math.round(ar.left / CELL) : 0, ar ? Math.max(4, Math.round(ar.width / CELL)) : cols, bh / CELL);

    let lastCol = '';
    const fullC = Math.floor(W / CELL); /* only whole cells: none cut off at the right edge of the screen */
    const r0 = Math.floor(sy / CELL) - 1, r1 = Math.floor((sy + H) / CELL) + 1;
    for (let dr = r0; dr <= r1; dr++) {
      const vy = dr * CELL - sy, vr = dr - base, inRow = vr >= 0 && vr < rows;
      const docY = dr * CELL + shift, rowBeach = beachOn && docY >= top && docY < top + bh;
      if (!inRow && !rowBeach) continue;
      const dAbs = Math.floor(docY / CELL), bv = (docY - top) / bh;
      for (let c = 0; c < fullC; c++) {
        const v = inRow ? heat[vr * cols + c] * 0.92 : 0;
        let bc = '';
        if (rowBeach) {
          let sc = c, sDoc = docY, hole = false;
          if (rep > 0.01) {
            const dx = (c + 0.5) * CELL - mx, dy = vy + CELL * 0.5 - my, d = Math.hypot(dx, dy) + 0.001;
            if (d < RR) {
              /* the hole is the cursor; around it the sky is pushed outward, and the ring at its edge keeps turning */
              const q = lens(dx, dy, d, RR, rep, sw);
              if (!q) hole = true;
              else { sc = Math.round(c + (q[0] - dx) / CELL); sDoc = docY + Math.round((q[1] - dy) / CELL) * CELL; }
            }
          }
          if (!hole && sc >= 0 && sc < cols && sDoc >= top && sDoc < top + bh) bc = starryAt(sc, (sDoc - top) / CELL, Math.floor(sDoc / CELL), tt, tick);
        }
        let fa = 1;
        if (bc && heroT < 8) { fa = heroT < 0 ? 0 : floodA(heroT, floodU(c / fullC, bv, c, dAbs)); if (fa <= 0) bc = ''; } /* the sky runs in on load */
        /* the palette effects first, then the cursor's dark trail, then the painting */
        const col = colorOf(v) || darkOf(inRow ? trail[vr * cols + c] * 0.92 : 0) || bc;
        if (!col) continue;
        if (col !== lastCol) { ctx!.fillStyle = col; lastCol = col; }
        if (fa < 1 && col === bc) {
          ctx!.globalAlpha = fa; ctx!.fillRect(c * CELL, vy, s, s);
          ctx!.globalAlpha = foamA(fa); ctx!.fillStyle = FOAM; ctx!.fillRect(c * CELL, vy, s, s);
          ctx!.globalAlpha = 1; lastCol = FOAM;
        } else ctx!.fillRect(c * CELL, vy, s, s);
      }
    }

    /* a click: a little firework going up, like the sparks the two mascots used to throw. Ten cells fly out in an
       upward fan, fast at first and slowing, with a faint cell behind each; they droop a touch at the end and fade.
       The clicked cell glows for a moment. One colour family a click, in turn */
    const cellAt = (c: number, dr: number) => { if (c >= 0 && c < fullC) ctx!.fillRect(c * CELL, dr * CELL - sy, s, s); };
    const at = (x: number, y: number) => cellAt(Math.floor(x / CELL), Math.floor(y / CELL));
    for (let i = drops.length - 1; i >= 0; i--) {
      const dp = drops[i], age = ns - dp.t0;
      if (age < 0) continue;
      if (age > 1) { drops.splice(i, 1); continue; }
      const fam = FAMS[dp.k % FAMS.length];
      if (age < 0.18) { ctx!.globalAlpha = 1 - age / 0.18; ctx!.fillStyle = fam[0]; at(dp.x, dp.y); }
      const pos = (n: number, u: number): [number, number] => {
        const a = -Math.PI * (0.15 + 0.7 * hash2(dp.k + 0.37, n)), dist = 46 + 50 * hash2(n + 0.61, dp.k), e = 1 - (1 - u) ** 2.4;
        return [dp.x + Math.cos(a) * dist * e, dp.y + Math.sin(a) * dist * e + 14 * u * u];
      };
      for (let n = 0; n < 10; n++) {
        const u = age / (0.8 + 0.2 * hash2(n, dp.k + 5.1));
        if (u >= 1) continue;
        const al = 1 - u ** 1.6;
        ctx!.fillStyle = fam[n % 3];
        if (u > 0.08) { ctx!.globalAlpha = al * 0.35; at(...pos(n, u - 0.08)); }
        ctx!.globalAlpha = al; at(...pos(n, u));
      }
    }
    ctx!.globalAlpha = 1;

    /* secrets in the grid: each shows only within reach of the cursor, brightest right under it */
    if (!touch && hov && mx >= 0) {
      const REACH = 170;
      for (const sc of secrets) {
        const r = sc.el.getBoundingClientRect();
        if (r.bottom < -60 || r.top > H + 60) continue;
        const x = sc.at[1] === 'l' ? r.left + sc.dx * CELL : r.right - (sc.w + sc.dx) * CELL, y = sc.at[0] === 't' ? r.top + sc.dy * CELL : r.bottom - (sc.h + sc.dy) * CELL;
        if (mx < x - REACH || mx > x + sc.w * CELL + REACH || my < y - REACH || my > y + sc.h * CELL + REACH) continue;
        const c0 = Math.round(x / CELL), d0 = Math.round((y + sy) / CELL);
        ctx!.fillStyle = sc.color;
        for (const [i, j] of sc.px) {
          const cx = (c0 + i + 0.5) * CELL, cy = (d0 + j + 0.5) * CELL - sy, d = Math.hypot(cx - mx, cy - my);
          if (d > REACH) continue;
          ctx!.globalAlpha = d < REACH * 0.45 ? 0.9 : d < REACH * 0.72 ? 0.5 : 0.22; /* in steps, like the rest */
          cellAt(c0 + i, d0 + j);
        }
      }
      ctx!.globalAlpha = 1;
    }
    /* corner peeks: rest the cursor in a corner of the screen and something peeks in, cell by cell */
    if (!touch) {
      for (const pk of peeks) {
        const near = hov && mx >= 0 && (pk.at[1] === 'l' ? mx < 70 : mx > W - 70) && (pk.at[0] === 't' ? my < 70 : my > H - 70);
        pk.v += ((near ? 1 : 0) - pk.v) * (near ? 0.06 : 0.14);
        const show = Math.floor(pk.v * (pk.w + 1));
        if (show <= 0) continue;
        const fc = Math.floor(W / CELL), fr = Math.floor(H / CELL), off = sy - Math.floor(sy / CELL) * CELL;
        ctx!.fillStyle = pk.color;
        for (const [i, j] of pk.px) {
          /* it slides in from the edge: only the columns that have come in so far are drawn */
          const col = pk.at[1] === 'l' ? i - (pk.w - show) : fc - show + i, row = pk.at[0] === 't' ? 1 + j : fr - pk.h - 1 + j;
          if (col < 0 || col >= fc || (pk.at[1] === 'l' ? i < pk.w - show : i >= show)) continue;
          ctx!.fillRect(col * CELL, row * CELL - off, s, s);
        }
      }
    }

    /* the awards star: it glides after the cursor and fades in and out. One colour at a time: every 2.4s the next
       colour sweeps across it from one side to the other (left, top, right, corner in turn), each pixel fading over */
    const onStar = !touch && hov && zone === 'star' && mx >= 0;
    if (onStar) { if (stX < 0) { stX = mx; stY = my + sy; } stX += (mx - stX) * 0.2; stY += (my + sy - stY) * 0.2; }
    stA += ((onStar ? 1 : 0) - stA) * 0.12;
    if (stA > 0.02 && stX >= 0) {
      const STARS = [PAL.c2, PAL.c3, PAL.c4, PAL.sig, '#8fb6ff', PAL.ink], P = 2.4, k = Math.floor(ns / P);
      const sweep = Math.max(0, Math.min(1, ((ns % P) - (P - 1)) / 1)), dir = k % 4, sw = STAR[0].length - 1, sh = STAR.length - 1;
      const from = STARS[k % STARS.length], to = STARS[(k + 1) % STARS.length];
      const x0 = stX - ((sw + 1) * CELL) / 2, y0 = stY - sy - ((sh + 1) * CELL) / 2;
      for (let j = 0; j <= sh; j++) for (let i = 0; i <= sw; i++) {
        if (STAR[j][i] !== '#') continue;
        const x = i / sw, y = j / sh, p = (dir === 0 ? x : dir === 1 ? y : dir === 2 ? 1 - x : (x + y) / 2) + (hash2(i + k, j) - 0.5) * 0.14;
        const q = Math.max(0, Math.min(1, (sweep * 1.3 - 0.15 - p) / 0.12));
        if (q < 1) { ctx!.globalAlpha = stA; ctx!.fillStyle = from; ctx!.fillRect(x0 + i * CELL, y0 + j * CELL, s, s); }
        if (q > 0) { ctx!.globalAlpha = stA * q; ctx!.fillStyle = to; ctx!.fillRect(x0 + i * CELL, y0 + j * CELL, s, s); }
      }
      ctx!.globalAlpha = 1;
    } else if (!onStar) stX = -1;

    /* hovered card / button: a one-cell line of travelling colour around it */
    if (hoverEl) {
      const r = hoverEl.getBoundingClientRect();
      if (r.width > 2 && r.bottom > 0 && r.top < H) {
        const o = sy % CELL, c0 = Math.floor(r.left / CELL) - 1, c1 = Math.ceil(r.right / CELL), y0 = Math.floor((r.top + o) / CELL) - 1, y1 = Math.ceil((r.bottom + o) / CELL);
        const edge = (c: number, y: number) => {
          if (c < 0 || c >= Math.floor(W / CELL)) return;
          const w = 0.5 + 0.5 * Math.sin((c + y) * 0.8 - t * 0.006);
          ctx!.fillStyle = colorOf(0.34 + w * 0.6 + (hash2(c, y) - 0.5) * 0.12) || PAL.c1;
          ctx!.fillRect(c * CELL, y * CELL - o, s, s);
        };
        for (let c = c0; c <= c1; c++) { edge(c, y0); edge(c, y1); }
        for (let y = y0 + 1; y < y1; y++) { edge(c0, y); edge(c1, y); }
      }
    }
    drawRing(sy);
    if (framed && !touch) drawBadge(framed); /* on phones the badge would sit on the caption under the painting */
    ctx!.restore();
    void ns;
  }

  if (reduce) {
    /* static: no loop, no cursor effects; redraw only when the page moves */
    const once = () => { heat.fill(0); trail.fill(0); step(0); draw(0); };
    redraw = once;
    once();
    addEventListener('scroll', once, { passive: true });
    document.fonts?.ready.then(once);
    return;
  }

  function loop(now: number) {
    const dt = Math.min(50, now - (last || now)); last = now;
    if (!document.hidden) { t += dt; const ns = now / 1000; step(ns); draw(ns); }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
