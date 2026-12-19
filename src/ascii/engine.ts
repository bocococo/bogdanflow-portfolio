/* The shared renderer of the ASCII version. Every graphic is drawn in one monospace face (Geist Mono) from a glyph
   atlas: each glyph of a size is painted once per colour into an offscreen canvas and copied from there, so a frame
   never calls fillText. The atlas also measures how much ink each glyph puts in its cell (its density), so a picture
   can keep an even tone with fixed text (a dense letter is drawn a little dimmer, a light one brighter) and the free
   parts can pick the glyph whose density matches the tone.

   Settings per graphic live with the graphic (hero.ts and the rest): cell size (font size and line height), the
   characters, colours, speed, number of layers and the cursor's strength. Shared here: the face, the atlas, the
   pointer (mouse, pen and touch, never blocking the scroll), the cursor push that every grid uses, and one frame loop
   that only runs the graphics on screen and stops while the tab is hidden. */

export const FACE = '"Geist Mono Variable", ui-monospace, monospace';

/* the material: letters (with the Bosnian, Croatian and Serbian ones) and digits, equal partners; the symbols that mean
   something in code or text are a seasoning, at most about 5% of what a graphic shows */
export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzČĆŠŽĐčćšžđ';
export const DIGITS = '0123456789';
export const SYMBOLS = '/.:+=<>{}()';
export const MATERIAL = LETTERS + DIGITS;

export const dprOf = () => Math.min(devicePixelRatio || 1, 2);
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/* a phone or a tablet: bigger cells and fewer layers */
export const small = () => matchMedia('(max-width: 720px)').matches;

let fontP: Promise<void> | null = null;
/** Resolves once the face is loaded in the weights the graphics use, so the atlas is never built from a fallback. */
export function fontReady() {
  fontP ??= Promise.all([300, 400, 500, 600].map((w) => document.fonts.load(`${w} 16px ${FACE}`, 'AaČčĐđ09')))
    .then(() => document.fonts.ready).then(() => undefined).catch(() => undefined);
  return fontP;
}

const hash = (n: number) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };

/** One size of the face: its cell, its glyphs painted once per colour, and each glyph's measured density. */
export class Atlas {
  readonly cw: number; readonly ch: number; /* the cell in CSS px: the face's advance and the line height */
  readonly gw: number; readonly gh: number; /* the same in device px */
  readonly chars: string[];
  readonly idx = new Map<string, number>();
  readonly cov: Float32Array; /* ink per cell, 0..1, measured */
  readonly mean: number; /* the mean density of the material */
  readonly byDensity: number[]; /* the material's glyphs, lightest first */
  readonly rank: Int16Array; /* a glyph's place in byDensity, or -1 */
  cv = document.createElement('canvas');
  private x: CanvasRenderingContext2D;
  private rows = new Map<string, number>();
  private base: number;
  private font: string;

  constructor(readonly fs: number, readonly dpr: number, charset: string, readonly weight = 400, lh = 1.3) {
    this.chars = [...new Set([...charset + MATERIAL])].filter((c) => c !== ' ');
    this.chars.forEach((c, i) => this.idx.set(c, i));
    const m = document.createElement('canvas').getContext('2d')!;
    this.font = `${weight} ${fs * dpr}px ${FACE}`;
    m.font = this.font;
    const mm = m.measureText('M');
    this.cw = mm.width / dpr; this.ch = Math.round(fs * lh * 100) / 100;
    this.gw = Math.ceil(this.cw * dpr); this.gh = Math.ceil(this.ch * dpr);
    const fa = mm.fontBoundingBoxAscent, fd = mm.fontBoundingBoxDescent;
    this.base = Math.round((this.gh - (fa + fd)) / 2 + fa);
    /* density: each glyph alone in a cell, its alpha summed */
    const t = document.createElement('canvas'); t.width = this.gw; t.height = this.gh;
    const tx = t.getContext('2d', { willReadFrequently: true })!;
    tx.font = this.font; tx.fillStyle = '#fff'; tx.textBaseline = 'alphabetic';
    this.cov = new Float32Array(this.chars.length);
    this.chars.forEach((c, i) => {
      tx.clearRect(0, 0, this.gw, this.gh); tx.fillText(c, 0, this.base);
      const d = tx.getImageData(0, 0, this.gw, this.gh).data;
      let s = 0; for (let k = 3; k < d.length; k += 4) s += d[k];
      this.cov[i] = s / (255 * this.gw * this.gh);
    });
    const mat = [...MATERIAL].map((c) => this.idx.get(c)!);
    this.mean = mat.reduce((a, i) => a + this.cov[i], 0) / mat.length;
    this.byDensity = mat.sort((a, b) => this.cov[a] - this.cov[b]);
    this.rank = new Int16Array(this.chars.length).fill(-1);
    this.byDensity.forEach((g, r) => (this.rank[g] = r));
    this.cv.width = this.chars.length * this.gw; this.cv.height = 16 * this.gh;
    this.x = this.cv.getContext('2d')!;
  }

  /** The atlas row of a colour, painting it the first time it is asked for. */
  row(color: string): number {
    let r = this.rows.get(color);
    if (r !== undefined) return r;
    r = this.rows.size;
    if ((r + 1) * this.gh > this.cv.height) { /* grow, keeping the rows already painted */
      const nc = document.createElement('canvas'); nc.width = this.cv.width; nc.height = this.cv.height * 2;
      nc.getContext('2d')!.drawImage(this.cv, 0, 0);
      this.cv = nc; this.x = nc.getContext('2d')!;
    }
    const x = this.x;
    x.font = this.font; x.fillStyle = color; x.textBaseline = 'alphabetic';
    this.chars.forEach((c, i) => x.fillText(c, i * this.gw, r! * this.gh + this.base));
    this.rows.set(color, r);
    return r;
  }

  /** Copies glyph g in colour row r to (x, y) in device px. */
  blit(ctx: CanvasRenderingContext2D, g: number, r: number, x: number, y: number) {
    ctx.drawImage(this.cv, g * this.gw, r * this.gh, this.gw, this.gh, Math.round(x), Math.round(y), this.gw, this.gh);
  }

  /** The glyph for a character (spaces and unknown characters: -1). */
  g(ch: string) { return this.idx.get(ch) ?? -1; }

  /** For a tone 0..1, the glyph of the material whose density matches it; `salt` picks among near neighbours, so a
      flat tone is not one letter repeated. */
  forTone(v: number, salt = 0) {
    const n = this.byDensity.length, r = Math.min(n - 1, Math.max(0, Math.round(v * (n - 1))));
    const k = Math.min(n - 1, Math.max(0, r + Math.round((hash(salt) - 0.5) * 6)));
    return this.byDensity[k];
  }

  /** A glyph of about the same density as g, `step` places along: what a letter turns into under the cursor. */
  near(g: number, step: number) {
    const r = this.rank[g];
    if (r < 0 || !step) return g;
    const n = this.byDensity.length;
    return this.byDensity[(((r + step * 3) % n) + n) % n];
  }

  /** The same letter in capitals (digits and capitals stay): how a word lights up under the cursor and stays the word. */
  upper(g: number) {
    const c = this.chars[g], u = c.toUpperCase();
    return u === c ? g : this.idx.get(u) ?? g;
  }

  /** The alpha that gives fixed text an even tone: a dense glyph is dimmed toward the mean, a light one lifted. */
  even(g: number, a: number) {
    const k = this.mean / Math.max(0.02, this.cov[g]);
    return Math.min(1, a * Math.min(1.35, Math.max(0.6, k ** 0.6)));
  }
}

/* ---------- the pointer: mouse, pen and touch; touch never blocks the scroll ---------- */
export const pointer = { x: -1e4, y: -1e4, on: false, touch: false, moved: 0 };
let lastScroll = -1e9;
if (typeof window !== 'undefined') {
  const set = (x: number, y: number, touch: boolean) => { pointer.x = x; pointer.y = y; pointer.on = true; pointer.touch = touch; pointer.moved = performance.now(); };
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') set(e.clientX, e.clientY, false); }, { passive: true });
  addEventListener('touchstart', (e) => { const t = e.touches[0]; if (t) set(t.clientX, t.clientY, true); }, { passive: true });
  addEventListener('touchmove', (e) => { const t = e.touches[0]; if (t) set(t.clientX, t.clientY, true); }, { passive: true });
  addEventListener('touchend', () => (pointer.on = false), { passive: true });
  addEventListener('touchcancel', () => (pointer.on = false), { passive: true });
  document.documentElement.addEventListener('mouseleave', () => (pointer.on = false));
  addEventListener('scroll', () => (lastScroll = performance.now()), { passive: true });
}
/** True while the page is being scrolled with a mouse: the cursor's push rests, so nothing shakes under a still cursor. */
export const scrolling = () => performance.now() - lastScroll < 220;

/* ---------- the cursor's push on a grid of cells ----------
   Cells near the pointer are pushed outward (with a turn, like the lens of the pixel version), take on energy that
   changes their glyph to a neighbour of the same density and lifts their colour, and drift back softly when it
   leaves. The grid owns ox, oy (px) and e (0..1) per cell, and for each row the first and last cell that is moved
   (lo > hi: none), so a graphic can draw the rest of the row from a cache. */
export type Push = { R: number; push: number; swirl: number; hole?: number };
export class Field {
  ox: Float32Array; oy: Float32Array; e: Float32Array; n = 0;
  lo = new Int32Array(0); hi = new Int32Array(0);
  constructor(n = 0) { this.ox = new Float32Array(n); this.oy = new Float32Array(n); this.e = new Float32Array(n); this.n = n; }
  size(n: number) { if (n !== this.n) { this.ox = new Float32Array(n); this.oy = new Float32Array(n); this.e = new Float32Array(n); this.n = n; } }
  /** One frame: (px, py) is the pointer in the grid's own px, `on` whether it acts; cx(c), cy(r) give a cell's centre. */
  step(cols: number, rows: number, cx: (c: number) => number, cy: (r: number) => number, px: number, py: number, on: boolean, p: Push, dt: number, spin: number) {
    const { ox, oy, e } = this, R = p.R, k = Math.min(1, dt * 9), back = Math.exp(-dt * 3.2);
    if (this.lo.length !== rows) { this.lo = new Int32Array(rows); this.hi = new Int32Array(rows); }
    const { lo, hi } = this;
    for (let r = 0; r < rows; r++) {
      const y = cy(r), dyp = y - py, near = on && Math.abs(dyp) < R;
      lo[r] = cols; hi[r] = -1;
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (near) {
          const dx = cx(c) - px, d = Math.hypot(dx, dyp);
          if (d < R) {
            const f = 1 - d / R, u = d > 0.01 ? 1 / d : 0, hole = (p.hole ?? 0.14) * R;
            /* outward: a clear hole at the pointer, the push fading toward the rim; the turn is strongest mid-ring */
            const m = p.push * f * f + (d < hole ? hole - d : 0), s = p.swirl * f * (1 - f) * 4 * (0.6 + 0.4 * Math.sin(spin));
            const tx = dx * u * m - dyp * u * s * R * 0.12, ty = dyp * u * m + dx * u * s * R * 0.12;
            ox[i] += (tx - ox[i]) * k; oy[i] += (ty - oy[i]) * k;
            e[i] = Math.max(e[i] * back, f);
            if (c < lo[r]) lo[r] = c;
            hi[r] = c;
            continue;
          }
        }
        if (e[i] > 0.001 || ox[i] !== 0 || oy[i] !== 0) {
          ox[i] *= back; oy[i] *= back; e[i] *= back;
          if (Math.abs(ox[i]) < 0.05 && Math.abs(oy[i]) < 0.05 && e[i] < 0.002) { ox[i] = 0; oy[i] = 0; e[i] = 0; }
          else { if (c < lo[r]) lo[r] = c; hi[r] = c; }
        }
      }
    }
  }
}

/* ---------- one frame loop for every graphic: only those on screen, never while the tab is hidden ---------- */
type Job = { el: Element; frame: (t: number, dt: number) => void; vis: boolean };
const jobs: Job[] = [];
let raf = 0, last = 0;
const io = typeof window !== 'undefined' ? new IntersectionObserver((es) => {
  es.forEach((en) => { const j = jobs.find((q) => q.el === en.target); if (j) j.vis = en.isIntersecting; });
  kick();
}, { rootMargin: '80px 0px' }) : null;
function tick(now: number) {
  raf = 0;
  if (document.hidden) return;
  const t = now / 1000, dt = last ? Math.min(0.05, t - last) : 1 / 60;
  last = t;
  let any = false;
  for (const j of jobs) if (j.vis) { j.frame(t, dt); any = true; }
  if (any) raf = requestAnimationFrame(tick); else last = 0;
}
function kick() { if (!raf && !document.hidden && jobs.some((j) => j.vis)) { last = 0; raf = requestAnimationFrame(tick); } }
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else kick(); });
/** Runs frame(t, dt) every frame while el is on screen and the tab is visible. */
export function animate(el: Element, frame: (t: number, dt: number) => void) {
  jobs.push({ el, frame, vis: false });
  io?.observe(el);
}

/** A canvas over a host element, sized to it in device px (DPR at most 2), resized with it; aria-hidden. */
export function surface(host: HTMLElement, cls: string, onSize: () => void) {
  const cv = document.createElement('canvas');
  cv.className = cls; cv.setAttribute('aria-hidden', 'true');
  host.prepend(cv);
  const ctx = cv.getContext('2d')!;
  const st = { cv, ctx, w: 0, h: 0, dpr: 1 };
  const size = () => {
    const r = host.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const dpr = dprOf(), w = Math.round(r.width), h = Math.round(r.height);
    if (w === st.w && h === st.h && dpr === st.dpr) return;
    st.w = w; st.h = h; st.dpr = dpr;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    onSize();
  };
  new ResizeObserver(size).observe(host); /* its first call comes right after, once the caller holds the surface */
  return st;
}
