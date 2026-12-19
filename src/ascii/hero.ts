/* The hero of the ASCII version: Van Gogh's Starry Night (the same ten classes as the pixel version, in the same site
   colours) written in text. Three layers over the whole hero give it depth:
   - behind, small and dim: the site's own code, tinted by the painting and fading out behind the title;
   - the painting itself in the hero text (name, line, services, process, figures), letters in reading order, the image
     made only by the colour and brightness of each letter. The sky flows: its rows of words drift along slowly at
     their own speeds, through a sky that keeps the pixel version's slow crossing waves; the land stays still; the stars
     and the moon pulse and the village windows flicker, as before;
   - in front, large and faint: a word on every star (the figures and tools the site names) and the monogram on the moon.
   The layers move apart a little with the cursor. Under the cursor the letters part around it, turning (as the pixel
   lens did), go to capitals and light up, and settle back into their words when it leaves.
   On a phone the code layer is left out and the cells are bigger relative to the screen. */
import { STARRY, STARRY_COLORS } from '../motion/starry-data';
import { Atlas, Field, animate, fontReady, pointer, reducedMotion, scrolling, small, surface } from './engine';
import { HERO_TEXT, CODE_TEXT, STAR_WORDS, MOON_WORD } from './content';

const NIGHT = STARRY_COLORS; /* 0 navy sky, 1 deep blue, 2 Webflow blue, 3 light blue, 4 pale swirl, 5 star gold, 6 cypress dark, 7 cypress light, 8 hills, 9 roofs */
const UP = [1, 2, 3, 4, 4, 5, 7, 8, 3, 5]; /* the class one step brighter: what a letter under the cursor lights up to */
const ALPHA = [0.85, 0.95, 1, 1, 1, 1, 0.8, 1, 0.95, 1]; /* text covers a fraction of its cell, so the colours are kept at full strength */
/* and the weight carries the tone too: the dark sky and the cypress in a light cut, the swirls, stars and lights heavy */
const WEIGHTS = [300, 500, 800];
const CUT = [0, 1, 1, 2, 2, 2, 0, 1, 1, 2];
const BRIGHT = [1, 2, 4, 6, 8, 9, 0, 5, 3, 7]; /* how bright a class reads, to keep a star that a cell only half covers */
const SPIN = 1.3; /* the turn of the ring around the cursor, radians a second (as in the pixel version) */

const MAIN = { lh: 1.02, fs: (w: number) => Math.min(14, Math.max(10, w / 118)) };
const BACK = { lh: 1.1, weight: 500, fs: 8, alpha: 0.42 };
const FRONT = { weight: 700, alpha: 0.62 };
const FLOW = { speed: 7, spread: 4 }; /* px a second the sky's words drift, and how much the rows differ */
const PUSH = { R: 0, push: 0.32, swirl: 0.5, hole: 0.14 }; /* R is set from the window height, as before */
const PARALLAX = { back: -5, main: 3, front: 11 }; /* px the layers move apart with the cursor */

/* the stars of the painting, found once: every patch of star gold, its centre and size in painting pixels */
function findStars() {
  const { w, h, rows } = STARRY, seen = new Uint8Array(w * h), out: { x: number; y: number; n: number }[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (rows[y].charCodeAt(x) !== 53 || seen[y * w + x]) continue;
    const st = [x, y]; let n = 0, sx = 0, sy = 0; seen[y * w + x] = 1;
    while (st.length) {
      const b = st.pop()!, a = st.pop()!; n++; sx += a; sy += b;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const u = a + dx, v = b + dy;
        if (u >= 0 && v >= 0 && u < w && v < h && !seen[v * w + u] && rows[v].charCodeAt(u) === 53) { seen[v * w + u] = 1; st.push(u, v); }
      }
    }
    if (n >= 12) out.push({ x: sx / n + 0.5, y: sy / n + 0.5, n });
  }
  return out.sort((p, q) => q.n - p.n);
}

const hash = (a: number, b: number) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };

export async function initHero() {
  const hero = document.getElementById('hero'), art = hero?.querySelector<HTMLElement>('[data-art]');
  if (!hero || !art) return;
  await fontReady();
  const still = reducedMotion();
  const SEED = 7.3;
  const stars = findStars();
  const words = [...new Set(STAR_WORDS)];
  const T = [...HERO_TEXT], L = T.length, CT = [...CODE_TEXT], CL = CT.length;

  let cuts: Atlas[] = [], main: Atlas, front: Atlas, back: Atlas | null = null;
  let ax = 0, ay = 0, aw = 0, ah = 0; /* the painting's box in the hero, px */
  let S = 1, X0 = 0, Y0 = 0; /* painting pixel size and origin, px */
  let cols = 0, rows = 0, phase = new Int32Array(0), speed = new Float32Array(0);
  let backCv: HTMLCanvasElement | null = null;
  const field = new Field();
  let nx = 0, ny = 0; /* the cursor's place over the hero, -1..1, eased: the layers' parallax */
  const words2: { x: number; y: number; w: string; i: number }[] = [];
  /* the painting's rows are cached: each row is written into a strip (a small canvas of its own) a few times a second (the
     rows take turns, so a frame rewrites only a few), and slides smoothly between; only the letters the cursor moves
     are drawn live */
  const REFRESH = 0.2; /* s between rewrites of a row: the pulse of the stars and windows, the sky's slow drift */
  let strips: HTMLCanvasElement[] = [], sxs: CanvasRenderingContext2D[] = [], W = 0;
  let rowKk = new Int32Array(0), rowTq = new Int32Array(0), skyR = new Float32Array(0), stag = new Float32Array(0);

  const sf = surface(hero, 'ascii-hero', () => { layout(); if (still) draw(0, 0); });

  /* the painting's class at a point of the hero (px), at rest; -1 outside the painting */
  function classAt(x: number, y: number) {
    const sx = Math.floor((x - X0) / S), sy = Math.floor((y - Y0) / S);
    if (sx < 0 || sx >= STARRY.w || sy < 0 || sy >= STARRY.h) return -1;
    return STARRY.rows[sy].charCodeAt(sx) - 48;
  }

  /* the class at a painting pixel, with the stars and the moon pulsing and the windows flickering */
  function pick(sx: number, sy: number, tick: number) {
    let k = STARRY.rows[sy].charCodeAt(sx) - 48;
    if (still) return k;
    if (k === 5) { if (hash(sx + tick * 0.41, sy * 1.7) < 0.16) k = 4; }
    else if (k === 4) { if (hash(sx * 1.3 - tick * 0.29, sy) < 0.05) k = 5; }
    else if (k === 3) { if (hash(sx - tick * 0.23, sy * 2.1) < 0.025) k = 4; }
    else if (k === 9) { if (hash(sx + tick * 0.7, sy) < 0.3) k = 5; }
    return k;
  }

  function layout() {
    const dpr = sf.dpr, phone = small();
    const hr = hero!.getBoundingClientRect(), r = art!.getBoundingClientRect();
    ax = r.left - hr.left; ay = r.top - hr.top; aw = r.width; ah = r.height;
    /* cover-fitted as before: at most 18% of the height cropped, the original painting never cut at the sides */
    S = Math.min(ah / (STARRY.h * 0.82), aw / STARRY.w0);
    const ph = STARRY.h * S;
    X0 = ax + aw / 2 - (STARRY.x0 + STARRY.w0 / 2) * S; Y0 = ay + (ah - ph) * (ph > ah ? 0.35 : 0.5);
    cuts = WEIGHTS.map((w) => new Atlas(MAIN.fs(aw), dpr, HERO_TEXT, w, MAIN.lh));
    main = cuts[1];
    front = new Atlas(Math.min(42, Math.max(18, S * 6.5)), dpr, words.join('') + MOON_WORD, FRONT.weight, 1);
    NIGHT.forEach((c) => { cuts.forEach((a) => a.row(c)); front.row(c); });
    cols = Math.ceil(aw / main.cw) + 2; rows = Math.floor(ah / main.ch);
    field.size(cols * rows);
    phase = new Int32Array(rows); speed = new Float32Array(rows);
    for (let i = 0; i < rows; i++) {
      phase[i] = Math.floor(hash(i, SEED) * L);
      speed[i] = FLOW.speed + FLOW.spread * Math.sin(i * 0.61 + SEED);
    }
    skyR = new Float32Array(rows); stag = new Float32Array(rows);
    for (let i = 0; i < rows; i++) {
      skyR[i] = Math.max(0, Math.min(1, 1 - ((ay + (i + 0.5) * main.ch - Y0) / S / STARRY.h) / 0.62));
      stag[i] = (i * 0.618034) % 1;
    }
    W = Math.ceil((cols + 2) * main.cw * dpr);
    strips = Array.from({ length: rows }, () => { const c = document.createElement('canvas'); c.width = W; c.height = main.gh; return c; });
    sxs = strips.map((c) => c.getContext('2d')!);
    rowKk = new Int32Array(rows).fill(-1); rowTq = new Int32Array(rows).fill(-1);
    PUSH.R = Math.max(120, Math.min(210, innerHeight * 0.22));
    /* the words on the stars that fall inside the box: the moon gets the monogram, the others the figures in turn */
    words2.length = 0;
    let n = 0;
    stars.forEach((s, i) => {
      const x = X0 + s.x * S, y = Y0 + s.y * S;
      if (x < ax + 20 || x > ax + aw - 20 || y < ay + 10 || y > ay + ah * 0.8) return;
      words2.push({ x, y, w: i === 0 ? MOON_WORD : words[n++ % words.length], i });
    });
    /* behind: the code, drawn once into its own canvas (it only moves as a whole) */
    backCv = null;
    if (!phone) {
      back = new Atlas(BACK.fs, dpr, CODE_TEXT, BACK.weight, BACK.lh);
      const bc = document.createElement('canvas'); bc.width = sf.cv.width; bc.height = sf.cv.height;
      const bx = bc.getContext('2d')!, head = hero!.querySelector('.hhead')?.getBoundingClientRect();
      const bcols = Math.ceil(sf.w / back.cw) + 1, brows = Math.ceil(sf.h / back.ch), aBot = ay + ah;
      for (let rr = 0; rr < brows; rr++) {
        const y = rr * back.ch, yc = y + back.ch / 2, ph0 = Math.floor(hash(rr + 3, SEED) * CL);
        for (let c = 0; c < bcols; c++) {
          const g = back.g(CT[(ph0 + c) % CL]);
          if (g < 0) continue;
          const x = c * back.cw, xc = x + back.cw / 2;
          let k = yc < aBot ? classAt(xc, yc) : 1, a = BACK.alpha;
          if (k < 0) k = 1;
          if (yc >= aBot) a *= Math.max(0, 1 - ((yc - aBot) / Math.max(1, sf.h - aBot)) * 1.25); /* fades out down the hero */
          if (head && yc + hr.top >= head.top - 8 && yc + hr.top <= head.bottom + 8 && xc + hr.left <= head.right + 24) a *= 0.35; /* quiet behind the title */
          if (a < 0.02) continue;
          bx.globalAlpha = back.even(g, a);
          back.blit(bx, g, back.row(NIGHT[k]), x * dpr, y * dpr);
        }
      }
      backCv = bc;
    } else back = null;
  }

  /* the class under the letter of row r, column c, standing at x (px, its left edge), at time tt: the painting with the
     sky's drift worked out once; a star that the cell only half covers still shows (the brightest of three samples
     down the cell wins); -1 where the bottom edge breaks up into loose letters, or outside the painting */
  function classOf(x: number, r: number, c: number, tt: number, tick: number) {
    const left = rows - r;
    if (left < 4) { const edge = 2 + 2 * (0.5 + 0.5 * Math.sin(c * 0.37 + SEED)); if (left < edge && hash(c + 2.2, r) < 1 - left / edge) return -1; }
    let ppx = (x + main.cw / 2 - X0) / S / STARRY.w, ppy = (ay + (r + 0.5) * main.ch - Y0) / S / STARRY.h;
    if (!still) {
      const skyc = 1 - ppy / 0.62;
      if (skyc > 0) {
        ppx += (Math.sin(ppy * 34 + tt * 1.3) * 0.006 + Math.sin(ppy * 13 - tt * 0.7 + ppx * 9) * 0.005) * skyc;
        ppy += Math.cos(ppx * 27 - tt * 1.1) * 0.005 * skyc;
      }
    }
    const sx = Math.floor(ppx * STARRY.w), sy = Math.floor(ppy * STARRY.h);
    if (sx < 0 || sx >= STARRY.w || sy < 0 || sy >= STARRY.h) return -1;
    const dv = (main.ch * 0.33) / S / STARRY.h;
    let cls = pick(sx, sy, tick);
    const su = Math.floor((ppy - dv) * STARRY.h), sd = Math.floor((ppy + dv) * STARRY.h);
    if (su >= 0) { const u = pick(sx, su, tick); if (BRIGHT[u] >= 8 && BRIGHT[u] > BRIGHT[cls]) cls = u; }
    if (sd < STARRY.h) { const u = pick(sx, sd, tick); if (BRIGHT[u] >= 8 && BRIGHT[u] > BRIGHT[cls]) cls = u; }
    return cls;
  }

  /* writes row r into its strip: the letters at rest, with the row shifted by kk whole letters and f px */
  function paintRow(r: number, kk: number, f: number, tq: number) {
    const dpr = sf.dpr, tt = tq * REFRESH, sx2 = sxs[r];
    sx2.clearRect(0, 0, W, main.gh);
    for (let c = 0; c < cols; c++) {
      const ch = T[(phase[r] + c + kk) % L];
      if (ch === ' ') continue;
      const cls = classOf(ax + c * main.cw - f, r, c, tt, tq);
      if (cls < 0) continue;
      const at = cuts[CUT[cls]], g = at.g(ch);
      if (g < 0) continue;
      sx2.globalAlpha = at.even(g, ALPHA[cls]);
      at.blit(sx2, g, at.row(NIGHT[cls]), (c + 1) * main.cw * dpr, 0);
    }
  }

  function draw(t: number, dt: number) {
    const { ctx, cv, dpr } = sf;
    if (!main) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    const hr = cv.getBoundingClientRect();
    /* the cursor over the hero: parallax, and the push on the painting's letters */
    const px = pointer.x - hr.left, py = pointer.y - hr.top;
    const over = pointer.on && px >= 0 && py >= 0 && px <= sf.w && py <= sf.h;
    const k = Math.min(1, dt * 3);
    nx += ((over ? (px / sf.w) * 2 - 1 : 0) - nx) * k; ny += ((over ? (py / sf.h) * 2 - 1 : 0) - ny) * k;
    if (backCv) { ctx.globalAlpha = 1; ctx.drawImage(backCv, Math.round(nx * PARALLAX.back * dpr), Math.round(ny * PARALLAX.back * 0.5 * dpr)); }

    const acts = !still && over && py <= ay + ah + PUSH.R * 0.5 && (pointer.touch || !scrolling());
    const mx = nx * PARALLAX.main, my = ny * PARALLAX.main * 0.5;
    if (!still) field.step(cols, rows, (c) => ax + mx + c * main.cw + main.cw / 2, (r) => ay + my + r * main.ch + main.ch / 2, px, py, acts, PUSH, dt, t * SPIN);
    ctx.save();
    ctx.beginPath(); ctx.rect(ax * dpr, ay * dpr, aw * dpr, ah * dpr); ctx.clip();
    ctx.globalAlpha = 1;
    const { ox, oy, e, lo, hi } = field, gh = main.gh;
    for (let r = 0; r < rows; r++) {
      const y = ay + my + r * main.ch;
      const shift = still ? 0 : t * speed[r] * skyR[r], kk = Math.floor(shift / main.cw), f = shift - kk * main.cw;
      const tq = still ? 0 : Math.floor(t / REFRESH + stag[r]);
      if (kk !== rowKk[r] || tq !== rowTq[r]) { paintRow(r, kk, f, tq); rowKk[r] = kk; rowTq[r] = tq; }
      const bx = Math.round((ax + mx - main.cw - f) * dpr), by = Math.round(y * dpr), strip = strips[r];
      const l = still ? cols : lo[r], h = still ? -1 : hi[r];
      if (h < l) { ctx.drawImage(strip, bx, by); continue; }
      /* the cursor is on this row: the strip on either side, the moved letters live */
      const a0 = Math.round((l + 1) * main.cw * dpr), b0 = Math.min(W, Math.round((h + 2) * main.cw * dpr));
      if (a0 > 0) ctx.drawImage(strip, 0, 0, a0, gh, bx, by, a0, gh);
      if (b0 < W) ctx.drawImage(strip, b0, 0, W - b0, gh, bx + b0, by, W - b0, gh);
      for (let c = l; c <= h; c++) {
        const ch = T[(phase[r] + c + kk) % L];
        if (ch === ' ') continue;
        const x = ax + mx + c * main.cw - f;
        const cls = classOf(x - mx, r, c, rowTq[r] * REFRESH, rowTq[r]);
        if (cls < 0) continue;
        const i = r * cols + c, en = e[i], at = cuts[CUT[cls]];
        let g = at.g(ch);
        if (g < 0) continue;
        if (en > 0.35) g = at.upper(g); /* under the cursor a word turns to capitals: changed, brighter, still the word */
        let a = at.even(g, ALPHA[cls]);
        a += (1 - a) * en * 0.7;
        ctx.globalAlpha = a;
        at.blit(ctx, g, at.row(NIGHT[en > 0.5 ? UP[cls] : cls]), (x + ox[i]) * dpr, (y + oy[i]) * dpr);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    /* in front: the words on the stars, pulsing slowly; the moon's monogram */
    const fx = nx * PARALLAX.front, fy = ny * PARALLAX.front * 0.5;
    for (const wd of words2) {
      const chars = [...wd.w], w = chars.length * front.cw;
      const pulse = still ? 0.75 : 0.62 + 0.38 * Math.sin(t * 1.1 + wd.i * 1.7);
      const gold = still || hash(wd.i, Math.floor(t / 0.11) * 0.37) > 0.04 ? 5 : 4; /* a star blinks pale now and then */
      ctx.globalAlpha = FRONT.alpha * pulse * (wd.i === 0 ? 1.2 : 1);
      const row = front.row(NIGHT[gold]);
      chars.forEach((chh, j) => {
        const g = front.g(chh);
        if (g >= 0) front.blit(ctx, g, row, (wd.x + fx - w / 2 + j * front.cw) * dpr, (wd.y + fy - front.ch / 2) * dpr);
      });
    }
    ctx.globalAlpha = 1;
  }

  if (still) { draw(0, 0); return; }
  animate(hero, draw);
}
