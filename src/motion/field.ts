/* The page-wide pixel field: a fixed canvas behind the content.
   - a beach under the hero, seen from above: the sea, waves breaking and running up the sand, the sand fading into the page;
     hovering it parts the scene around the cursor, like the process visual
   - a heat trail that follows the cursor and changes behaviour by context
   - a design-tool selection frame (with live dimensions) around the headline you are near
   - an idle cursor that turns into a terminal caret and types
   - shockwaves on press-and-hold / double click, a pixel marquee above the CTA */
import { stamp, columns, textCols, GLYPH_W, GLYPH_H } from './font';
import { PAL, colorOf, hash2, smooth, isDark } from './util';

const CELL = 9;
const BRUSH = 10;
const IDLE_LINES = ['HELLO.', 'BUILT TO THE PIXEL', 'SEND THE FIGMA FILE', '12 AWARDS', 'KEEP SCROLLING', 'HOLD TO CHARGE'];
const STAR = ['....#....', '....#....', '...###...', '#########', '.#######.', '..#####..', '..##.##..', '.##...##.', '.#.....#.'];

type Wave = { x: number; y: number; t0: number; pow: number };
type Spark = { x: number; y: number; vx: number; vy: number; life: number };

export function initField() {
  const cv = document.getElementById('field') as HTMLCanvasElement | null;
  const ctx = cv?.getContext('2d');
  if (!cv || !ctx) return;

  const hero = document.getElementById('hero');
  const hhead = hero?.querySelector<HTMLElement>('.hhead') ?? null;
  const gap = document.querySelector<HTMLElement>('.cta .gap');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = !matchMedia('(hover: hover) and (pointer: fine)').matches;
  const DPR = Math.min(devicePixelRatio || 1, 2);
  const SEED = Math.random() * 1000;

  let W = 0, H = 0, cols = 0, rows = 0, heat = new Float32Array(0);
  let t = 0, introT = reduce ? 9 : 0, shake = 0, last = 0;
  let mx = -1, my = -1, pmx = -1, pmy = -1, hov = false, lastMove = -9, zone = '', wasStar = false;
  let hoverEl: Element | null = null;
  let charging = false, chT0 = 0, chx = 0, chy = 0;
  let idleLine = 0, idleFrom = 0, wasIdle = false;
  let wordUntil = 0;
  const waves: Wave[] = [];
  const sparks: Spark[] = [];
  let frames: HTMLElement[] = [];
  let framed: DOMRect | null = null;

  const marqueeText = (document.body.dataset.marquee || 'send the figma file') + '   ';
  const marquee = columns(marqueeText);
  let mScroll = 0;

  function size() {
    W = innerWidth; H = innerHeight;
    cv!.width = Math.round(W * DPR); cv!.height = Math.round(H * DPR);
    cols = Math.ceil(W / CELL) + 1; rows = Math.ceil(H / CELL) + 1;
    heat = new Float32Array(cols * rows);
    frames = [...document.querySelectorAll<HTMLElement>('[data-frame]')];
  }
  let lastW = innerWidth;
  size();
  addEventListener('resize', () => { if (innerWidth !== lastW || !touch) { lastW = innerWidth; size(); if (reduce) draw(0); } });

  /* ---------- writing into the heat grid ---------- */
  const put = (c: number, r: number, v: number) => {
    if (c < 0 || r < 0 || c >= cols || r >= rows) return;
    const i = r * cols + c;
    if (v > heat[i]) heat[i] = v;
  };
  function splat(x: number, y: number, amt: number, radius: number) {
    const cc = x / CELL, cr = y / CELL, rad = Math.ceil(radius * 1.6), k = 1 / (2 * radius * radius * 0.18);
    for (let dr = -rad; dr <= rad; dr++) for (let dc = -rad; dc <= rad; dc++) {
      const c = (cc + dc) | 0, r = (cr + dr) | 0;
      if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
      const dx = c + 0.5 - cc, dy = r + 0.5 - cr, w = Math.exp(-(dx * dx + dy * dy) * k);
      if (w < 0.02) continue;
      const i = r * cols + c;
      heat[i] = Math.min(1, heat[i] + amt * w);
    }
  }
  /* stamp along the path so a fast flick leaves a continuous trail */
  function follow(x: number, y: number, radius: number) {
    if (pmx < 0) { pmx = x; pmy = y; }
    const dx = x - pmx, dy = y - pmy, n = Math.max(1, Math.min(48, Math.round(Math.hypot(dx, dy) / (CELL * 0.8))));
    for (let s = 1; s <= n; s++) splat(pmx + (dx * s) / n, pmy + (dy * s) / n, 0.16, radius);
    pmx = x; pmy = y;
  }
  function stampShape(shape: string[], x: number, y: number, scale: number) {
    const w = shape[0].length, h = shape.length, c0 = Math.round(x / CELL) - ((w * scale) >> 1), r0 = Math.round(y / CELL) - ((h * scale) >> 1);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (shape[j][i] !== '#') continue;
      for (let b = 0; b < scale; b++) for (let a = 0; a < scale; a++) {
        const C = c0 + i * scale + a, R = r0 + j * scale + b;
        put(C, R, 0.82 + 0.14 * Math.sin((C + R) * 0.6 - t * 0.006));
      }
    }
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
    const c0 = Math.floor(r.left / CELL) - 2, c1 = Math.ceil(r.right / CELL) + 1, r0 = Math.floor(r.top / CELL) - 2, r1 = Math.ceil(r.bottom / CELL) + 1;
    const arm = 4, v = (k: number) => 0.8 + 0.08 * Math.sin(k * 0.9 - t * 0.008);
    for (let k = 0; k < arm; k++) {
      put(c0 + k, r0, v(k)); put(c0, r0 + k, v(k));
      put(c1 - k, r0, v(k)); put(c1, r0 + k, v(k));
      put(c0 + k, r1, v(k)); put(c0, r1 - k, v(k));
      put(c1 - k, r1, v(k)); put(c1, r1 - k, v(k));
    }
    framed = r;
  }
  /* the dimension badge, like a design tool's: drawn small and crisp, straight to the canvas */
  function drawBadge(r: DOMRect) {
    const P = 2, text = `${Math.round(r.width)} X ${Math.round(r.height)}`, tw = textCols(text) * P, bw = tw + 10, bh = GLYPH_H * P + 8;
    const x = (Math.floor(r.left / CELL) - 2) * CELL, y = (Math.floor(r.top / CELL) - 2) * CELL - bh - 5;
    if (y < 4) return;
    ctx!.fillStyle = PAL.c4; ctx!.fillRect(x, y, bw, bh);
    ctx!.fillStyle = '#fff';
    stamp(text, 0, 0, 1, (c, rr) => ctx!.fillRect(x + 5 + c * P, y + 4 + rr * P, P, P));
  }

  /* ---------- idle: the blob becomes a terminal caret and types ---------- */
  function typeIdle(x: number, y: number, ns: number) {
    if (!wasIdle) { idleFrom = ns; wasIdle = true; }
    const line = IDLE_LINES[idleLine % IDLE_LINES.length], el = ns - idleFrom;
    const typed = Math.min(line.length, Math.floor(el * 11));
    const hold = line.length / 11 + 2.4;
    const erased = el > hold ? Math.floor((el - hold) * 30) : 0;
    const n = Math.max(0, typed - erased);
    if (el > hold && n === 0) { idleLine++; idleFrom = ns + 0.35; }
    const width = textCols(line) + GLYPH_W + 2;
    const c0 = Math.max(1, Math.min(cols - width - 1, Math.round(x / CELL) + 2));
    const r0 = Math.max(1, Math.min(rows - GLYPH_H - 1, Math.round(y / CELL) - 2));
    if (n > 0) stamp(line.slice(0, n), c0, r0, 1, (c, r) => put(c, r, 0.52));
    if (Math.floor(ns * 2.4) % 2 === 0 || el < 0) {
      const cc = c0 + n * GLYPH_W;
      for (let j = 0; j < GLYPH_H; j++) for (let i = 0; i < 3; i++) put(cc + i, r0 + j, 0.84);
    }
  }

  function burst(n: number, pow: number) {
    const now = performance.now() / 1000;
    for (let i = 0; i < n; i++) waves.push({ x: Math.random() * W, y: Math.random() * H, t0: now, pow: pow * (0.6 + Math.random()) });
    shake = Math.max(shake, 1.4);
  }

  /* ---------- input ---------- */
  const zoneOf = (el: Element | null) => (el?.closest?.('[data-zone]') as HTMLElement | null)?.dataset.zone || '';
  if (!touch && !reduce) {
    addEventListener('pointermove', (e) => {
      lastMove = performance.now() / 1000; wasIdle = false;
      mx = e.clientX; my = e.clientY; hov = true; zone = zoneOf(e.target as Element);
    }, { passive: true });
    addEventListener('scroll', () => {
      if (!hov || mx < 0) return;
      lastMove = performance.now() / 1000; wasIdle = false;
      zone = zoneOf(document.elementFromPoint(mx, my));
    }, { passive: true });
    document.documentElement.addEventListener('mouseleave', () => { hov = false; pmx = -1; });
    document.querySelectorAll('.csm, .btn:not(.hint), .slide.q').forEach((m) => {
      m.addEventListener('mouseenter', () => { hoverEl = m; });
      m.addEventListener('mouseleave', () => { if (hoverEl === m) hoverEl = null; });
    });
    const inert = 'a,button,input,.track-wrap,.life,.steps';
    addEventListener('pointerdown', (e) => {
      if ((e.target as Element).closest(inert)) return;
      charging = true; chT0 = performance.now() / 1000; chx = e.clientX; chy = e.clientY;
    });
    const release = () => {
      if (!charging) return;
      charging = false;
      const now = performance.now() / 1000, ch = Math.min((now - chT0) / 2.2, 1);
      waves.push({ x: chx, y: chy, t0: now, pow: 0.35 + ch * 2.1 });
      splat(chx, chy, 1, BRUSH * (2.5 + ch * 18));
      shake = 0.45 + ch * 1.9;
    };
    addEventListener('pointerup', release);
    addEventListener('pointercancel', release);
    addEventListener('dblclick', (e) => {
      if ((e.target as Element).closest(inert)) return;
      waves.push({ x: e.clientX, y: e.clientY, t0: performance.now() / 1000, pow: 2.8 });
      splat(e.clientX, e.clientY, 1, BRUSH * 22);
      shake = 2.4;
    });
    /* type "flow" (or the Konami code) anywhere */
    const KON = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
    let ki = 0, typed = '';
    addEventListener('keydown', (e) => {
      ki = e.key === KON[ki] ? ki + 1 : e.key === KON[0] ? 1 : 0;
      if (e.key.length === 1) typed = (typed + e.key.toLowerCase()).slice(-4);
      if (ki === KON.length || typed === 'flow') { ki = 0; typed = ''; wordUntil = performance.now() / 1000 + 3.2; burst(10, 1); }
    });
  }

  /* ---------- simulation step ---------- */
  function step(ns: number) {
    const decay = touch ? 0.85 : 0.878;
    for (let i = 0; i < heat.length; i++) { const v = heat[i] * decay; heat[i] = v < 0.004 ? 0 : v; }

    const heroBottom = hero ? hero.getBoundingClientRect().bottom : 0;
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
      const idle = ns - lastMove;
      const fr = nearFrame(mx, my, 90);
      if (fr) stampFrame(fr);
      if (zone === 'star') {
        if (!wasStar) for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.2832, s = BRUSH * (0.7 + hash2(i, mx) * 0.7); sparks.push({ x: mx, y: my, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1 }); }
        stampShape(STAR, mx, my, 2); pmx = mx; pmy = my;
      } else if (idle > 1.6) { typeIdle(mx, my, ns); pmx = mx; pmy = my; }
      else if (overBeach()) { pmx = mx; pmy = my; } /* no trail on the beach: it parts instead */
      else follow(mx, my, my > heroBottom ? BRUSH * 0.5 : BRUSH);
      wasStar = zone === 'star';
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx; s.y += s.vy; s.vx *= 0.88; s.vy *= 0.88; s.life -= 0.06;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      splat(s.x, s.y, 0.45 + 0.45 * s.life, 1.6);
    }

    /* marquee: always on, pinned to the space above the CTA button */
    if (gap) {
      const g = gap.getBoundingClientRect();
      if (g.bottom > 0 && g.top < H) {
        const sc = W < 700 ? 2 : 3, total = marquee.length * sc, br = Math.round((g.top + g.height / 2) / CELL) - ((GLYPH_H * sc) >> 1);
        if (!reduce) mScroll += 0.36;
        const so = Math.floor(mScroll);
        for (let c = 0; c < cols; c++) {
          const m = marquee[((((so + c) % total) + total) % total / sc) | 0];
          if (!m) continue;
          for (let y = 0; y < GLYPH_H; y++) {
            if (!(m & (1 << y))) continue;
            const v = 0.52 + 0.44 * (0.5 + 0.5 * Math.sin(c * 0.09 + y * 0.5 - t * 0.0022));
            for (let s = 0; s < sc; s++) put(c, br + y * sc + s, v);
          }
        }
      }
    }

    if (ns < wordUntil) {
      const word = 'FLOW', sc = Math.max(2, Math.floor(Math.min((W * 0.7) / (textCols(word) * CELL), (H * 0.42) / (GLYPH_H * CELL))));
      const c0 = Math.round((cols - textCols(word) * sc) / 2), r0 = Math.round((rows - GLYPH_H * sc) / 2);
      stamp(word, c0, r0, sc, (c, r) => put(c, r, 0.8 + 0.18 * Math.sin((c + r) * 0.5 - t * 0.012)));
    }

    if (charging) {
      lastMove = ns; wasIdle = false; /* holding is not idling */
      const ch = Math.min((ns - chT0) / 2.2, 1);
      splat(chx, chy, 0.45 + ch * 0.5, BRUSH * (2 + ch * 8));
      shake = Math.max(shake, 0.12 + ch * 0.35);
    }

    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i], age = ns - w.t0;
      if (age > 1.5) { waves.splice(i, 1); continue; }
      const R = age * Math.hypot(W, H) * 1.6, sig = CELL * 5.5 * w.pow, amp = Math.max(0, 1 - age / 1.5) * 1.2 * w.pow, inv = 1 / (2 * sig * sig);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const d = Math.hypot((c + 0.5) * CELL - w.x, (r + 0.5) * CELL - w.y) - R, g = amp * Math.exp(-d * d * inv);
        if (g > 0.02) put(c, r, Math.min(1, g));
      }
    }
  }

  /* ---------- the beach under the hero: the sea seen from above, breaking on sand ---------- */
  /* colours taken from the reference photo, pushed a little brighter */
  const SEA = ['#0f3f48', '#14505a', '#1a6066'], MID = ['#1f6f78', '#26838a'], SHALLOW = ['#2b9bb0', '#46b8cf'];
  const FOAM = ['#ffffff', '#dcf3fd', '#9ad6f5'], SWASH = ['#86c3d6', '#b4e0ee'];
  const WET = ['#6a4a39', '#7d5a45', '#93705a'], SAND = ['#c98552', '#dc9a66', '#e9ad7a', '#f5c495'];
  const SHADE = '#b37848', UMB = '#fff4e6';
  const T = 6.4; /* seconds per wave; two waves are always on their way in */
  const frac = (x: number) => x - Math.floor(x);
  const shore = (u: number) => 0.5 + 0.035 * Math.sin(u * 4.1 + SEED) + 0.016 * Math.sin(u * 11.3 + SEED * 2);
  const runUp = (u: number, k: number) => 0.055 + 0.035 * (0.5 + 0.5 * Math.sin(u * 5.3 + k * 2.1 + SEED));
  /* things on the sand: two umbrellas (Claude orange, Webflow blue) and a towel */
  const ITEMS: { u: number; d: number; kind: 'umb' | 'towel'; col: string }[] = [
    { u: 0.76, d: 0.215, kind: 'umb', col: '' }, { u: 0.8, d: 0.235, kind: 'towel', col: '' }, { u: 0.21, d: 0.25, kind: 'umb', col: '' },
  ];
  let bS = new Float32Array(0), bF = [new Float32Array(0), new Float32Array(0)], bP = [new Float32Array(0), new Float32Array(0)];
  let isWater = false, night = false;
  /* hover on the beach: like the process visual, the scene parts around the cursor, leaving a clear hole */
  let rep = 0, bTopV = -1e9, bBotV = -1e9;
  const overBeach = () => !touch && hov && mx >= 0 && my >= bTopV && my < bBotV;
  /* per frame, per column: where the shore is, and where each wave's front has got to */
  function beachColumns(n: number, tt: number) {
    if (bS.length !== n) { bS = new Float32Array(n); bF = [new Float32Array(n), new Float32Array(n)]; bP = [new Float32Array(n), new Float32Array(n)]; }
    for (let c = 0; c < n; c++) {
      const u = c / n, s = shore(u); bS[c] = s;
      for (let k = 0; k < 2; k++) {
        /* the slight lag across the width brings the waves in at an angle, as in the photo */
        const p = frac(tt / T + k * 0.5 + u * 0.09 + 0.025 * Math.sin(u * 3 + k));
        bP[k][c] = p;
        if (p < 0.62) bF[k][c] = 0.03 + (s - 0.06) * Math.pow(p / 0.62, 1.3) + 0.012 * Math.sin(u * 9 + k * 3 + tt * 0.8);
        else bF[k][c] = s - 0.03 + runUp(u, k) * Math.sin((Math.PI * (p - 0.62)) / 0.38); /* run up the sand, then back */
      }
    }
  }
  function beachAt(c: number, n: number, v: number, dAbs: number, cf: number, tt: number, tick: number): string {
    const s = bS[c];
    let col = '';
    isWater = v < s - 0.03;
    if (isWater) {
      const dpt = v / (s - 0.03);
      const rip = 0.5 + 0.5 * Math.sin(c * 0.55 + dAbs * 0.9 + Math.sin(dAbs * 0.31 - tt * 0.9) * 2.2 - tt * 1.6);
      if (dpt < 0.5) col = SEA[rip > 0.86 ? 2 : rip < 0.25 ? 0 : 1];
      else if (dpt < 0.82) col = MID[rip > 0.6 ? 1 : 0];
      else col = SHALLOW[rip > 0.55 ? 1 : 0];
      /* lace in the surf: broken, drifting streaks rather than a pattern */
      if (dpt > 0.5 && Math.sin(c * (0.31 + 0.12 * Math.sin(dAbs * 0.17)) + dAbs * 0.73 - tt * 1.4) > 0.9 && hash2((c >> 2) + tick * 0.05, dAbs >> 1) < 0.4) col = FOAM[2];
      if (hash2(c + tick * 0.13, dAbs) < 0.005) col = FOAM[1]; /* a glint of sun */
    } else {
      /* at night (dark theme) the beach is narrower, so the lead text below sits on the dark page */
      const d = v - s, k = night ? 0.62 : 1;
      if (d < 0.17 * k) col = WET[hash2(c, dAbs >> 2) < 0.2 ? 0 : d < 0.08 * k ? 1 : 2]; /* wet sand, with drainage streaks */
      else if (d < 0.28 * k) col = SAND[d < 0.22 * k ? 0 : 1];
      else if (d < 0.38 * k) col = SAND[2];
      else { const f = (d - 0.38 * k) / (0.1 * k); if (f >= 1 || hash2(c + 3.3, dAbs) < f) return ''; col = SAND[3]; } /* dry sand thins out into the page */
      if (d >= 0.17 * k && hash2(c * 1.7, dAbs * 2.3) < 0.05) col = SAND[Math.max(0, SAND.indexOf(col) - 1)];
      if (d >= 0.17 * k) {
        for (const it of ITEMS) {
          const dx = c - Math.round(it.u * n), dy = Math.round((d - it.d * k) / cf);
          if (it.kind === 'umb') {
            const r = Math.hypot(dx, dy);
            if (r <= 2.3) { const seg = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI)) * 6); return seg % 2 ? UMB : it.u > 0.5 ? PAL.c4 : PAL.c2; }
            if (Math.hypot(dx - 1, dy - 1) <= 2.3) col = SHADE;
          } else if (dx >= 0 && dx < 2 && dy >= -2 && dy < 2) return dy === 0 ? UMB : PAL.c2;
        }
      }
    }
    /* the waves */
    for (let k = 0; k < 2; k++) {
      const p = bP[k][c], f = bF[k][c];
      if (p < 0.62) {
        if (!isWater) continue;
        const dc = (v - f) / cf, br = smooth((f - 0.2) / 0.16); /* br: how far the wave has broken */
        if (br < 0.05) { if (dc > -2 && dc < 0.6) col = SHALLOW[0]; continue; } /* still a swell */
        const ft = 1 + br * 4.5, wl = br * 7;
        if (dc <= 0.5 && dc > -ft) { if (hash2(c + tick * 0.7, dAbs * 1.3) < 0.92 - (-dc / ft) * 0.35) col = dc > -1.2 ? FOAM[0] : FOAM[1]; }
        else if (dc <= -ft && dc > -ft - wl) col = hash2(c * 1.3 + tick * 0.4, dAbs) < (1 - (-dc - ft) / wl) * 0.6 ? FOAM[2] : SHALLOW[1];
      } else {
        /* the broken wave's whitewater doesn't vanish when it reaches the shore: it thins out over a moment */
        const q = 1 - (p - 0.62) / 0.24;
        if (isWater && q > 0) {
          const dc = (v - (s - 0.03)) / cf, ft = 5.5 * q + 1;
          if (dc <= 0.5 && dc > -ft && hash2(c + tick * 0.7, dAbs * 1.3) < 0.9 * q + 0.05) col = dc > -1.2 ? FOAM[0] : FOAM[1];
          else if (dc <= -ft && dc > -ft - 7 * q && hash2(c * 1.3 + tick * 0.4, dAbs) < 0.35 * q) col = FOAM[2];
        }
      }
      if (p >= 0.62 && v >= s - 0.03 && v < f) {
        const dc = (f - v) / cf;
        col = dc < 1 ? (hash2(c + tick, dAbs) < 0.75 ? FOAM[0] : FOAM[1]) : hash2(c * 2.1 + tick * 0.3, dAbs) < 0.07 ? FOAM[1] : SWASH[dc < 3 ? 1 : 0];
        isWater = true;
      }
    }
    return col;
  }

  /* ---------- draw ---------- */
  function draw(ns: number) {
    const tt = t * 0.001, sy = touch ? 0 : scrollY;
    ctx!.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx!.save();
    if (shake > 0.01) { shake *= 0.9; ctx!.translate((Math.random() - 0.5) * shake * 20, (Math.random() - 0.5) * shake * 20); } else shake = 0;
    ctx!.fillStyle = PAL.paper; ctx!.fillRect(-40, -40, W + 80, H + 80);

    const off = sy - Math.floor(sy / CELL) * CELL;
    ctx!.strokeStyle = PAL.grid; ctx!.lineWidth = 1; ctx!.beginPath();
    for (let x = 0; x <= W; x += CELL) { ctx!.moveTo(x + 0.5, 0); ctx!.lineTo(x + 0.5, H); }
    for (let y = -off; y <= H; y += CELL) { ctx!.moveTo(0, y + 0.5); ctx!.lineTo(W, y + 0.5); }
    ctx!.stroke();

    /* the beach fills the hero under the header, in document space */
    const realSy = scrollY, hr = hero?.getBoundingClientRect();
    const heroTop = hr ? hr.top + realSy : 0, heroH = hr ? hr.height : H;
    const top = hhead ? hhead.getBoundingClientRect().bottom + realSy : heroTop + heroH * 0.4;
    const bh = Math.max(CELL * 8, heroTop + heroH - top), cf = CELL / bh;
    const shift = touch ? realSy : 0; /* on touch the grid is viewport-locked, so offset the field by scroll */
    const beachOn = !!hero && top + bh > realSy;
    const intro = introT / 1.6, s = CELL - 1, tick = Math.floor(t / 110);
    bTopV = top - realSy; bBotV = top + bh - realSy;
    rep += ((overBeach() ? 1 : 0) - rep) * (reduce ? 1 : 0.09);
    const RR = Math.max(120, Math.min(210, H * 0.22));
    night = isDark();
    if (beachOn) beachColumns(cols, tt);

    let lastCol = '';
    const r0 = Math.floor(sy / CELL) - 1, r1 = Math.floor((sy + H) / CELL) + 1;
    for (let dr = r0; dr <= r1; dr++) {
      const vy = dr * CELL - sy, vr = Math.floor((vy + CELL * 0.5) / CELL), inRow = vr >= 0 && vr < rows;
      const docY = dr * CELL + shift, rowBeach = beachOn && docY >= top && docY < top + bh;
      if (!inRow && !rowBeach) continue;
      const dAbs = Math.floor(docY / CELL), bv = (docY - top) / bh;
      for (let c = 0; c < cols; c++) {
        const v = inRow ? heat[vr * cols + c] * 0.92 : 0;
        let bc = '';
        if (rowBeach) {
          let sc = c, sDoc = docY, hole = false;
          if (rep > 0.01) {
            const dx = (c + 0.5) * CELL - mx, dy = vy + CELL * 0.5 - my, d = Math.hypot(dx, dy) + 0.001;
            if (d < RR) {
              if (d < RR * 0.2 * rep) hole = true;
              else {
                /* sample from nearer the cursor, so the water and sand are pushed outward */
                const f = (1 - d / RR) ** 2 * rep * RR * 0.5;
                sc = Math.round(c - ((dx / d) * f) / CELL); sDoc = docY - Math.round(((dy / d) * f) / CELL) * CELL;
              }
            }
          }
          if (!hole && sc >= 0 && sc < cols && sDoc >= top && sDoc < top + bh) bc = beachAt(sc, cols, (sDoc - top) / bh, Math.floor(sDoc / CELL), cf, tt, tick);
        }
        if (bc && hash2(c * 1.7 + 11.3, dAbs * 1.3 + 5.1) >= intro) bc = ''; /* the scene scatters in on load */
        /* the cursor leaves foam on the water and darker, wet marks in the sand */
        const col = v >= 0.3 && bc ? (isWater ? FOAM[v > 0.62 ? 0 : 1] : WET[v > 0.62 ? 0 : 1]) : colorOf(v) || bc;
        if (!col) continue;
        if (col !== lastCol) { ctx!.fillStyle = col; lastCol = col; }
        ctx!.fillRect(c * CELL, vy, s, s);
      }
    }

    /* hovered card / button: a one-cell line of travelling colour around it */
    if (hoverEl) {
      const r = hoverEl.getBoundingClientRect();
      if (r.width > 2 && r.bottom > 0 && r.top < H) {
        const o = sy % CELL, c0 = Math.floor(r.left / CELL) - 1, c1 = Math.ceil(r.right / CELL), y0 = Math.floor((r.top + o) / CELL) - 1, y1 = Math.ceil((r.bottom + o) / CELL);
        const edge = (c: number, y: number) => {
          const w = 0.5 + 0.5 * Math.sin((c + y) * 0.8 - t * 0.006);
          ctx!.fillStyle = colorOf(0.34 + w * 0.6 + (hash2(c, y) - 0.5) * 0.12) || PAL.c1;
          ctx!.fillRect(c * CELL, y * CELL - o, s, s);
        };
        for (let c = c0; c <= c1; c++) { edge(c, y0); edge(c, y1); }
        for (let y = y0 + 1; y < y1; y++) { edge(c0, y); edge(c1, y); }
      }
    }
    if (framed) drawBadge(framed);
    ctx!.restore();
    void ns;
  }

  if (reduce) {
    /* static: no loop, no cursor effects; redraw only when the page moves */
    const once = () => { for (let i = 0; i < heat.length; i++) heat[i] = 0; step(0); draw(0); };
    once();
    addEventListener('scroll', once, { passive: true });
    document.fonts?.ready.then(once);
    return;
  }

  function loop(now: number) {
    const dt = Math.min(50, now - (last || now)); last = now;
    if (!document.hidden) { t += dt; introT += dt / 1000; const ns = now / 1000; step(ns); draw(ns); }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
