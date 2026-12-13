/* The numbers under the work, drawn in the page's pixels: each figure is the display face laid onto the 7px grid in
   near-white, cell by cell. When the row comes into view every digit rolls up from below like an odometer to its
   value, the lower places turning more laps, a cell at a time, all of them settling together; the figures follow
   one another from left to right. The text stays in the page for reading aids and is only made transparent. */
import { fit, reduced } from './util';
import { CELL } from './grid';
import { pagePos } from './snap';

const INK = '#f2eeff', K = 4, GAP = 2, GAPX = 2, DUR = 2.2, STAG = 0.18;

/* each character of the face as cells, cropped to its ink; a little heavier than the type so every stroke is at
   least two cells wide. The digits' flat cap height is stretched by a few percent to whole cells, so flat tops and
   the baseline fall on cell edges and the round digits' overshoot is cut off: every figure starts and ends on the
   same rows */
type Glyph = { w: number; bm: Uint8Array };
type Face = { H: number; dw: number; g: Record<string, Glyph>; top: number };
function raster(cs: CSSStyleDeclaration): Face {
  const C = CELL, font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const fs = parseFloat(cs.fontSize), lh = parseFloat(cs.lineHeight) || fs, sw = Math.max(fs * 0.022, 16 - fs * 0.09); /* stems of about 16px or more */
  const m = document.createElement('canvas').getContext('2d')!;
  m.font = font;
  const all = m.measureText('0123456789'), a = m.measureText('7').actualBoundingBoxAscent; /* the 7's flat top is the cap height */
  const H = Math.max(5, Math.round(a / C)), sy = (H * C) / a;
  const g: Record<string, Glyph> = {};
  for (const ch of '0123456789') {
    const cw = Math.ceil(m.measureText(ch).width / C) + 6, cv = document.createElement('canvas');
    cv.width = cw * K; cv.height = H * K;
    const x = cv.getContext('2d', { willReadFrequently: true })!;
    x.scale(K / C, (K / C) * sy); x.font = font; x.fillStyle = x.strokeStyle = '#fff'; x.lineWidth = sw; x.lineJoin = 'round';
    x.fillText(ch, 3 * C, a); x.strokeText(ch, 3 * C, a);
    const px = x.getImageData(0, 0, cw * K, H * K).data, full = new Uint8Array(cw * H);
    let c0 = cw, c1 = -1;
    for (let r = 0; r < H; r++) for (let c = 0; c < cw; c++) {
      let s = 0;
      for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) s += px[((r * K + j) * cw * K + c * K + i) * 4 + 3];
      if (s > K * K * 255 * 0.5) { full[r * cw + c] = 1; c0 = Math.min(c0, c); c1 = Math.max(c1, c); }
    }
    const w = Math.max(1, c1 - c0 + 1), bm = new Uint8Array(w * H);
    for (let r = 0; r < H; r++) for (let c = 0; c < w; c++) bm[r * w + c] = full[r * cw + c0 + c];
    g[ch] = { w, bm };
  }
  /* the plus drawn as a clean cross of two-cell bars, centred on the digits, rather than traced from the face */
  {
    let w = Math.max(6, Math.round(H * 0.45)); if (w % 2) w++;
    const bm = new Uint8Array(w * H), y0 = Math.round(H / 2) - 1, x0 = w / 2 - 1, top = y0 - (w / 2 - 1);
    for (let r = 0; r < H; r++) for (let c = 0; c < w; c++) {
      if ((r === y0 || r === y0 + 1) || ((c === x0 || c === x0 + 1) && r >= top && r < top + w)) bm[r * w + c] = 1;
    }
    g['+'] = { w, bm };
  }
  /* where the figures' tops fall in the line box, so their baseline sits on the text's */
  const fa = all.fontBoundingBoxAscent, fd = all.fontBoundingBoxDescent;
  return { H, dw: Math.max(...[...'0123456789'].map((ch) => g[ch].w)), g, top: (lh - fa - fd) / 2 + fa - H * C };
}

export function initCount() {
  const els = [...document.querySelectorAll<HTMLElement>('.nums .pxn')];
  if (!els.length) return;
  const still = reduced();
  let raf = 0;

  const figs = els.map((el, k) => {
    const v = el.dataset.v || '', suf = el.dataset.suf || '';
    /* the symbols each place rolls through: blank, then digits. The leftmost place and the suffix rise straight in
       from blank, so they keep their own width and the figure starts flush with the text under it; every place to the
       right turns one more lap than the one before and sits in a slot as wide as the widest digit */
    const slots = [...v].map((ch, j) => ({ ch, F: j ? 1 + +ch + 10 * j : 1, roll: j > 0 })).concat(suf ? [{ ch: suf, F: 1, roll: false }] : []);
    const cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    el.appendChild(cv);
    const f = { el, cv, k, slots, t0: -1, face: null as Face | null, st: null as ReturnType<typeof fit> | null, ox: 0, oy: 0, R0: 0, c0: 0 };
    f.st = fit(cv, () => { if (f.st) { lay(f); draw(f, performance.now() / 1000); } });
    return f;
  });
  type Fig = (typeof figs)[number];

  function lay(f: Fig) {
    const C = CELL, p = pagePos(f.cv);
    f.face = raster(getComputedStyle(f.el));
    f.ox = (C - (((p.x % C) + C) % C)) % C; f.oy = (C - (((p.y % C) + C) % C)) % C;
    /* the canvas reaches a cell past the figure on every side */
    f.R0 = Math.round((C + f.face.top - f.oy) / C); f.c0 = Math.round((C - f.ox) / C);
  }

  function draw(f: Fig, now: number) {
    const st = f.st!, ctx = st.ctx, F = f.face, C = CELL;
    if (!F || !st.w) return;
    ctx.clearRect(0, 0, st.w, st.h); ctx.fillStyle = INK;
    const u = still ? 1 : f.t0 < 0 ? 0 : Math.min(1, Math.max(0, (now - f.t0) / DUR)), e = 1 - (1 - u) ** 4, P = F.H + GAP;
    let col = f.c0;
    for (const s of f.slots) {
      const W = s.roll ? F.dw : F.g[s.ch].w;
      const off = Math.round(s.F * e * P), i = Math.floor(off / P), o = off - i * P;
      for (let r = 0; r < F.H; r++) {
        let k = i, rr = r + o;
        if (rr >= P) { k++; rr -= P; }
        if (rr >= F.H || k === 0) continue; /* the gap between two symbols, or the blank before the first */
        const gl = F.g[s.roll ? String((k - 1) % 10) : s.ch];
        if (!gl) continue;
        const x0 = col + ((W - gl.w) >> 1);
        for (let c = 0; c < gl.w; c++) if (gl.bm[rr * gl.w + c]) ctx.fillRect(f.ox + (x0 + c) * C, f.oy + (f.R0 + r) * C, C - 1, C - 1);
      }
      col += W + GAPX;
    }
  }

  const loop = () => {
    const now = performance.now() / 1000;
    figs.forEach((f) => draw(f, now));
    raf = figs.some((f) => f.t0 >= 0 && now < f.t0 + DUR + 0.1) ? requestAnimationFrame(loop) : 0;
  };

  document.fonts.ready.then(() => {
    figs.forEach((f) => { lay(f); f.el.classList.add('on'); draw(f, performance.now() / 1000); });
    if (still) return;
    /* each figure starts as it comes into view; figures that arrive together (a row on a wide screen) follow one
       another from left to right */
    const io = new IntersectionObserver((es) => {
      const now = performance.now() / 1000;
      es.filter((e) => e.isIntersecting).map((e) => figs.find((f) => f.el === e.target)!).sort((p, q) => p.k - q.k)
        .forEach((f, n) => { f.t0 = now + n * STAG; io.unobserve(f.el); });
      if (!raf) raf = requestAnimationFrame(loop);
    }, { threshold: 0.6 });
    figs.forEach((f) => io.observe(f.el));
  });
  /* a resize redraws the figures where they are now, mid-roll or settled */
  addEventListener('resize', () => requestAnimationFrame(() => figs.forEach((f) => { lay(f); draw(f, performance.now() / 1000); })));
}
