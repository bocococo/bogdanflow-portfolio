/* The whole page in letters. The pixel version still runs underneath (its field, paintings, buttons, drawing board,
   trail), unseen; every frame this reads what is on screen (the canvases, the photos and videos, the icons, the boxes
   and every line) into a small picture with one pixel per letter cell, and writes that picture in letters on one canvas
   over the page: all letters the same size, on one grid that scrolls with the page. Text stays real HTML: the cells
   under it are left empty.

   How a cell is written (the tone of the pixel under it):
   - which word: each tone is a real word from the site, repeated along the row (content.ts); words are measured in the
     face and the light ones go to the dark tones, the dense ones (capitals) to the bright ones;
   - colour: the pixel's own hue, at full strength; brightness: the letter's opacity;
   - a cell is only rewritten when its tone, colour or brightness changes, so still parts stay still.
   Behind everything a faint field of the lightest word moves in slow waves where the page is empty.
   Under the cursor the letters part around it, go to capitals and light up, and settle back into their words.
   A dialog (a project panel) gets a layer of its own inside it. */
import { Atlas, FACE, MATERIAL, fontReady, pointer, reducedMotion, scrolling, small } from './engine';
import { TONE_WORDS } from './content';
import { Ring } from './shape';

/* ---------- the settings ---------- */
export const CELL = { fs: 9, lh: 1, weight: 560 }; /* one letter size for every graphic: px, line height, weight */
const BANDS = 7; /* tones, each a word */
const TONE = { from: 0.045, to: 0.62, gamma: 0.85 }; /* the brightness (luminance) that is the darkest and the brightest tone */
const ALPHA = { min: 0.42, max: 1, levels: 6 }; /* the letters' opacity from dark to bright tones */
const FIELD = { on: true, color: '#2a2052', alpha: 0.42, speed: 0.42, cut: 1.5 }; /* the waving field behind */
const CURSOR = { R: 110, push: 7, swirl: 0.7, spin: 1.3, hole: 0.16 }; /* px, px, rad, rad/s, share of R */
const SMOOTH: ImageSmoothingQuality = 'high'; /* how the graphics are averaged into cells */
/* between sections: when a section comes into view its letters arrive scattered (and scrambled) and gather into place */
const SCATTER = { dur: 0.65, spread: 0.55, lag: 0.3, far: [16, 48], scramble: 0.75, margin: 64 }; /* s, s, s, px, share, px */
const SHAPE_KEY = 1_000_000; /* keys from here on are the ring's own letters */

const parseCache = new Map<string, [number, number, number, number]>();
const probe = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d', { willReadFrequently: true })! : null;
/** Any CSS colour as r, g, b (0..255) and alpha (0..1). */
function rgba(s: string): [number, number, number, number] {
  let v = parseCache.get(s);
  if (v) return v;
  const m = s.match(/^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)$/);
  if (m) v = [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]];
  else if (probe) { probe.clearRect(0, 0, 1, 1); probe.fillStyle = '#000'; probe.fillStyle = s; probe.fillRect(0, 0, 1, 1); const d = probe.getImageData(0, 0, 1, 1).data; v = [d[0], d[1], d[2], d[3] / 255]; }
  else v = [0, 0, 0, 0];
  parseCache.set(s, v);
  return v;
}
const css = (c: [number, number, number, number], a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${(c[3] * a).toFixed(3)})`;

/* ---------- what is drawn: a snapshot of the page's pictures, boxes and lines ---------- */
type Paint = {
  bg?: string; /* background colour */
  grad?: { color: string; alpha: number }; /* a gradient background, as its colour and how much of the box it covers */
  mask?: boolean; /* the dissolving dither at the foot of a card */
  b?: [number, string][]; /* borders top, right, bottom, left: width and colour */
  clipInset?: boolean; /* drawn through its clip-path inset (a rule that fills in) */
  fit?: string; /* object-fit of a photo or video */
  top?: boolean; /* inside something fixed or sticky: drawn after the rest */
};
const paints = new WeakMap<Element, Paint>();
const byClass = new Map<string, Paint>();
let rules: Record<string, string> = {};

const hsh = (a: number, b: number) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };
const isPic = (el: Element) => el instanceof HTMLCanvasElement || el instanceof HTMLImageElement || el instanceof HTMLVideoElement || el instanceof SVGSVGElement;

/** Reads the colours and lines of every element once, before the page hides them for its letters. */
function snapshot() {
  const root = getComputedStyle(document.documentElement);
  rules = { sec: root.getPropertyValue('--rule-sec').trim(), row: root.getPropertyValue('--rule-row').trim(), field: root.getPropertyValue('--rule-field').trim() };
  const ink = root.getPropertyValue('--ink').trim() || '#f2eeff';
  const all = document.body.querySelectorAll('*');
  all.forEach((el) => {
    if (el instanceof SVGElement && !(el instanceof SVGSVGElement)) return;
    if (el.closest('script,style,template,noscript')) return;
    const s = getComputedStyle(el), p: Paint = {};
    const bg = rgba(s.backgroundColor);
    if (bg[3] > 0.02) p.bg = s.backgroundColor;
    const bi = s.backgroundImage;
    if (bi && bi !== 'none' && bi.includes('gradient')) {
      const m = bi.match(/rgba?\([^)]*\)|#[0-9a-f]{3,8}/i);
      if (m) p.grad = { color: m[0], alpha: bi.startsWith('repeating') ? 0.72 : /1px/.test(bi) ? 0.28 : 1 };
    }
    const mk = s.maskImage || (s as unknown as { webkitMaskImage?: string }).webkitMaskImage;
    if (mk && mk !== 'none' && mk.includes('svg') && p.bg) p.mask = true;
    const sides = ['Top', 'Right', 'Bottom', 'Left'] as const;
    const b = sides.map((sd) => {
      const w = parseFloat(s.getPropertyValue(`border-${sd.toLowerCase()}-width`));
      const st = s.getPropertyValue(`border-${sd.toLowerCase()}-style`), c = s.getPropertyValue(`border-${sd.toLowerCase()}-color`);
      return w > 0 && st !== 'none' && rgba(c)[3] > 0.02 ? ([w, c] as [number, string]) : ([0, ''] as [number, string]);
    });
    if (b.some((x) => x[0] > 0)) p.b = b;
    if (s.clipPath.startsWith('inset')) p.clipInset = true;
    if (el instanceof HTMLImageElement || el instanceof HTMLVideoElement) p.fit = s.objectFit;
    /* text that was dark on a fill stays readable once the fill is letters on the dark page */
    if (p.bg && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) {
      const c = rgba(s.color), l = (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255;
      if (l < 0.45) (el as HTMLElement).style.setProperty('color', ink, 'important');
    }
    for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) {
      const ps = e === el ? s : getComputedStyle(e);
      if ((ps.position === 'fixed' || ps.position === 'sticky') && e.id !== 'field') { p.top = true; break; }
    }
    /* sticky bars keep their own opaque fill, so what scrolls under them stays hidden */
    if (s.position === 'sticky' && bg[3] > 0.9) el.classList.add('ax-keep');
    if (p.bg || p.grad || p.b || p.clipInset || p.fit || p.top || isPic(el)) {
      paints.set(el, p);
      const k = el.tagName + '.' + (typeof el.className === 'string' ? el.className : '');
      if (!byClass.has(k)) byClass.set(k, p);
    }
  });
}
const paintOf = (el: Element) => paints.get(el) ?? byClass.get(el.tagName + '.' + (typeof el.className === 'string' ? el.className : ''));

/* ---------- the tones: words, measured ---------- */
function pickWords(at: Atlas) {
  const dens = (w: string) => [...w].reduce((a, c) => a + (at.g(c) >= 0 ? at.cov[at.g(c)] : 0), 0) / w.length;
  const pool = [...new Set(TONE_WORDS)].filter((w) => w.length >= 4 && [...w].every((c) => at.g(c) >= 0)).map((w) => ({ w, d: dens(w) })).sort((a, b) => a.d - b.d);
  const lo = pool[0].d, hi = pool[pool.length - 1].d, out: string[] = [], used = new Set<string>();
  for (let b = 0; b < BANDS; b++) {
    const target = lo + ((hi - lo) * b) / (BANDS - 1);
    let best = pool[0], bd = 1e9;
    for (const q of pool) if (!used.has(q.w) && Math.abs(q.d - target) < bd) { bd = Math.abs(q.d - target); best = q; }
    used.add(best.w); out.push(best.w);
  }
  return out;
}

/* ---------- one layer of letters: the page, or an open dialog ---------- */
type Scope = { host: HTMLElement | null; dialog: HTMLDialogElement | null };

class Layer {
  cv = document.createElement('canvas');
  ctx = this.cv.getContext('2d')!;
  comp = document.createElement('canvas'); /* the small picture, one pixel per cell (stays on the GPU) */
  cx = this.comp.getContext('2d')!;
  read = document.createElement('canvas'); /* a copy of it to read back */
  rx = this.read.getContext('2d', { willReadFrequently: true })!;
  items: Element[] = [];
  texts: Text[] = [];
  fields: HTMLElement[] = [];
  dpr = 1; W = 0; H = 0; cols = 0; NR = 0; S0 = NaN;
  keys = new Int32Array(0); band = new Int8Array(0); rowTag = new Int32Array(0);
  E = new Float32Array(0); box = [0, 0, -1, -1]; lastP = [0, 0];
  mask = new Uint8Array(0);
  range = document.createRange();
  op = new Map<Element, number>();
  sharp = new WeakMap<Element, number>();
  posters = new Map<string, HTMLImageElement>();
  alive = true;
  rings: Ring[] = [];
  trans: { top: number; bot: number; t0: number }[] = [];
  seen = new WeakSet<Element>();
  io: IntersectionObserver | null = null;
  clock = 0;

  constructor(readonly scope: Scope, public A: Atlas, readonly words: string[]) {
    this.cv.className = 'asc'; this.cv.setAttribute('aria-hidden', 'true');
    if (scope.dialog) scope.dialog.prepend(this.cv); else document.body.append(this.cv);
    this.collect();
  }

  /** The elements this layer draws, in paint order (fixed and sticky ones last), and its text. */
  collect() {
    const inScope = (el: Element) => (this.scope.dialog ? this.scope.dialog.contains(el) : !el.closest('dialog'));
    const list: Element[] = [], tops: Element[] = [];
    (this.scope.dialog ?? document.body).querySelectorAll('*').forEach((el) => {
      if (el === this.cv || el.classList.contains('asc') || el.id === 'field' || !inScope(el)) return;
      if (el instanceof SVGElement && !(el instanceof SVGSVGElement)) return;
      if (el.closest('svg') && !(el instanceof SVGSVGElement)) return;
      const p = paintOf(el);
      if (!p && !isPic(el) && !(el as HTMLElement).dataset?.rt && !(el as HTMLElement).dataset?.rb) return;
      (p?.top ? tops : list).push(el);
    });
    this.items = [...list, ...tops];
    const tw = document.createTreeWalker(this.scope.dialog ?? document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.textContent!.trim() && inScope(n.parentElement!) && !n.parentElement!.closest('script,style,svg,noscript') ? 1 : 2),
    });
    this.texts = [];
    for (let n = tw.nextNode(); n; n = tw.nextNode()) this.texts.push(n as Text);
    this.fields = [...(this.scope.dialog ?? document.body).querySelectorAll<HTMLElement>('input:not([type=hidden]),textarea,select')].filter(inScope);
    if (!this.scope.dialog) {
      this.rings = [...document.querySelectorAll<HTMLElement>('.ax3d')].map((el) => this.rings.find((q) => q.el === el) ?? new Ring(el));
      /* the sections: each one that scrolls into view (not the ones on screen at the start) gathers its letters once */
      if (!this.io && !reducedMotion()) {
        let first = true;
        this.io = new IntersectionObserver((es) => {
          for (const e of es) {
            if (this.seen.has(e.target)) continue;
            if (e.isIntersecting) {
              this.seen.add(e.target);
              if (!first) { const r = e.target.getBoundingClientRect(); this.trans.push({ top: r.top + scrollY, bot: r.bottom + scrollY, t0: this.clock }); }
            }
          }
          first = false;
        }, { rootMargin: '0px 0px -12% 0px' });
        document.querySelectorAll('main > section, main > .sheet > section, footer').forEach((el) => this.io!.observe(el));
      }
    }
  }

  /** The visible area of the layer in the viewport, and how far its content is scrolled. */
  view() {
    if (this.scope.dialog) {
      const d = this.scope.dialog, r = d.getBoundingClientRect();
      return { x: r.left + d.clientLeft, y: r.top + d.clientTop, w: d.clientWidth, h: d.clientHeight, s: d.scrollTop };
    }
    return { x: 0, y: 0, w: document.documentElement.clientWidth, h: innerHeight, s: scrollY };
  }

  /** How opaque an element shows, through its ancestors (worked out once a frame). */
  opacity(el: Element | null): number {
    if (!el || el === document.body) return 1;
    let v = this.op.get(el);
    if (v !== undefined) return v;
    const s = getComputedStyle(el);
    v = s.display === 'none' || s.visibility === 'hidden' ? 0 : +s.opacity * this.opacity(el.parentElement);
    this.op.set(el, v);
    return v;
  }

  size(v: { w: number; h: number }) {
    const dpr = this.A.dpr, A = this.A;
    if (v.w === this.W && v.h === this.H && dpr === this.dpr) return false;
    this.W = v.w; this.H = v.h; this.dpr = dpr;
    this.cv.width = Math.round(v.w * dpr); this.cv.height = Math.round(v.h * dpr);
    this.cv.style.width = v.w + 'px'; this.cv.style.height = v.h + 'px';
    this.cols = Math.ceil(v.w / A.cw); this.NR = Math.ceil(v.h / A.ch) + 2;
    const n = this.cols * this.NR;
    this.keys = new Int32Array(n); this.band = new Int8Array(n).fill(-1); this.rowTag = new Int32Array(this.NR).fill(-2147483647);
    this.E = new Float32Array(n); this.mask = new Uint8Array(n);
    this.comp.width = this.cols; this.comp.height = this.NR; this.read.width = this.cols; this.read.height = this.NR;
    this.S0 = NaN; this.box = [0, 0, -1, -1];
    return true;
  }

  /* ---------- drawing the page into the small picture ---------- */
  drawItems(v: { x: number; y: number; w: number; h: number }, t: number) {
    const c = this.cx, A = this.A, vx = v.x, vy = v.y;
    /* viewport px -> cells: x / cw, y / ch, offset so the first row starts at a whole row of the content */
    const line = (x: number, y: number, w: number, h: number, color: string, horiz: boolean) => {
      c.fillStyle = color;
      /* a line fills one whole row (or column) of cells, so it is written as one even line of letters */
      if (horiz) { const r = Math.floor((y + h / 2) / A.ch); c.fillRect(x, r * A.ch, Math.max(A.cw, w), A.ch); }
      else { const k = Math.floor((x + w / 2) / A.cw); c.fillRect(k * A.cw, y, A.cw, Math.max(A.ch, h)); }
    };
    for (const el of this.items) {
      const r = el.getBoundingClientRect();
      if (r.width < 0.5 || r.height < 0.5 || r.bottom < vy || r.top > vy + v.h || r.right < vx || r.left > vx + v.w) continue;
      const o = this.opacity(el);
      if (o < 0.02) continue;
      const p = paintOf(el) ?? {};
      c.globalAlpha = o;
      /* the element's place in the picture's own px (before the cell scaling the transform does) */
      const x = r.left - vx, y = r.top - this.y0, w = r.width, h = r.height;
      if (p.bg || p.grad) {
        let cx0 = x, cy0 = y, cw0 = w, ch0 = h;
        if (p.clipInset) {
          const m = getComputedStyle(el).clipPath.match(/inset\(([^)]*)\)/);
          if (m) { const q = m[1].split(/\s+/).map((u) => (u.endsWith('%') ? parseFloat(u) / 100 : NaN)); const [ti, ri, bi2, li] = [q[0], q[1] ?? q[0], q[2] ?? q[0], q[3] ?? q[1] ?? q[0]].map((z) => (isNaN(z) ? 0 : z)); cx0 = x + w * li; cw0 = w * (1 - li - ri); cy0 = y + h * ti; ch0 = h * (1 - ti - bi2); }
          if (cw0 < 0.5 || ch0 < 0.5) continue;
        }
        if (p.mask && p.bg) {
          const g = c.createLinearGradient(0, cy0, 0, cy0 + ch0), col = rgba(p.bg);
          g.addColorStop(0, css(col, 0)); g.addColorStop(0.45, css(col, 0.22)); g.addColorStop(1, css(col, 0.98));
          c.fillStyle = g; c.fillRect(cx0, cy0, cw0, ch0);
        } else {
          const color = p.bg ?? p.grad!.color, a = p.bg ? 1 : p.grad!.alpha;
          c.globalAlpha = o * a;
          if (ch0 < A.ch * 1.2) line(cx0, cy0, cw0, ch0, color, true);
          else if (cw0 < A.cw * 1.2) line(cx0, cy0, cw0, ch0, color, false);
          else { c.fillStyle = color; c.fillRect(cx0, cy0, cw0, ch0); }
          c.globalAlpha = o;
        }
      }
      if (p.b) {
        const [bt, br, bb, bl] = p.b;
        if (bt[0]) line(x, y, w, 1, bt[1], true);
        if (bb[0]) line(x, y + h - 1, w, 1, bb[1], true);
        if (bl[0]) line(x, y, 1, h, bl[1], false);
        if (br[0]) line(x + w - 1, y, 1, h, br[1], false);
      }
      const ds = (el as HTMLElement).dataset;
      if (ds?.rt || ds?.rb) {
        const st = (el as HTMLElement).style;
        for (const at of ['t', 'b'] as const) {
          const tier = ds[`r${at}`];
          if (!tier) continue;
          const rx = parseFloat(st.getPropertyValue(`--r${at}x`)) || 0, ry = parseFloat(st.getPropertyValue(`--r${at}y`)) || 0, rw = parseFloat(st.getPropertyValue(`--r${at}w`)) || 0;
          if (rw > 0) line(x + rx, y + ry, rw, 6, rules[tier] || rules.row, true);
        }
      }
      if (isPic(el)) this.drawPic(el, x, y, w, h, p, o, t);
    }
    c.globalAlpha = 1;
  }

  drawPic(el: Element, x: number, y: number, w: number, h: number, p: Paint, o: number, t: number) {
    const c = this.cx;
    /* a photo or a case video sharpens under the cursor: the letters give way to the real picture */
    if (el instanceof HTMLImageElement || el instanceof HTMLVideoElement) {
      const hov = !!el.closest('.slide:hover, .sv:hover, .slide:focus-visible');
      const k0 = this.sharp.get(el) ?? 0, k = k0 + ((hov ? 1 : 0) - k0) * 0.12;
      this.sharp.set(el, k < 0.002 ? 0 : k);
      el.classList.toggle('ax-sharp', k > 0.02);
      (el as HTMLElement).style.setProperty('--axs', k.toFixed(3));
      o *= 1 - k * 0.92;
      if (o < 0.02) return;
    }
    c.globalAlpha = o;
    c.save();
    const cl = el.closest('.csm, .sv, .tq, .pm, .slide, .tmarq, .sculpt, .meadow, .sunf, .flow, .board, .btn, .toplink, .pmx, .sbtn') as HTMLElement | null;
    if (cl && cl !== el) { const q = cl.getBoundingClientRect(); c.beginPath(); c.rect(q.left - this.vx, q.top - this.y0, q.width, q.height); c.clip(); }
    try {
      if (el instanceof HTMLCanvasElement) { if (el.width && el.height) c.drawImage(el, x, y, w, h); }
      else if (el instanceof HTMLImageElement) { if (el.complete && el.naturalWidth) this.fitDraw(el, el.naturalWidth, el.naturalHeight, x, y, w, h, p.fit); }
      else if (el instanceof HTMLVideoElement) {
        if (el.readyState >= 2 && el.videoWidth) this.fitDraw(el, el.videoWidth, el.videoHeight, x, y, w, h, p.fit);
        else if (el.poster) {
          let im = this.posters.get(el.poster);
          if (!im) { im = new Image(); im.src = el.poster; this.posters.set(el.poster, im); }
          if (im.complete && im.naturalWidth) this.fitDraw(im, im.naturalWidth, im.naturalHeight, x, y, w, h, p.fit);
        }
      } else if (el instanceof SVGSVGElement) this.drawSvg(el, x, y, w, h);
    } catch { /* a picture that cannot be drawn yet */ }
    c.restore();
    void t;
  }

  fitDraw(src: CanvasImageSource, nw: number, nh: number, x: number, y: number, w: number, h: number, fit = 'fill') {
    if (fit === 'cover' || fit === 'contain') {
      const s = fit === 'cover' ? Math.max(w / nw, h / nh) : Math.min(w / nw, h / nh);
      const dw = nw * s, dh = nh * s;
      this.cx.drawImage(src, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    } else this.cx.drawImage(src, x, y, w, h);
  }

  /** The site's pixel icons and marks: their rects and paths, in their own colours. */
  drawSvg(sv: SVGSVGElement, x: number, y: number, w: number, h: number) {
    const vb = sv.viewBox.baseVal, c = this.cx;
    const vw = vb && vb.width ? vb.width : w, vh = vb && vb.height ? vb.height : h;
    const s = Math.min(w / vw, h / vh), ox = x + (w - vw * s) / 2 - (vb?.x ?? 0) * s, oy = y + (h - vh * s) / 2 - (vb?.y ?? 0) * s;
    const cur = getComputedStyle(sv).color;
    const fillOf = (e: Element) => {
      let f: string | null = null;
      for (let q: Element | null = e; q && q !== sv.parentElement; q = q.parentElement) { f = q.getAttribute('fill'); if (f) break; }
      return !f || f === 'currentColor' ? cur : f;
    };
    const shift = (e: Element) => {
      let tx = 0, ty = 0, a = 1;
      for (let q: Element | null = e; q && q !== sv; q = q.parentElement) {
        const tr = q.getAttribute('transform'), m = tr && tr.match(/translate\(\s*([-\d.]+)[ ,]+([-\d.]+)/);
        if (m) { tx += +m[1]; ty += +m[2]; }
        const op = q.getAttribute('opacity'); if (op !== null) a *= +op;
      }
      return [tx, ty, a];
    };
    const base = c.globalAlpha;
    sv.querySelectorAll('rect, path, polygon').forEach((e) => {
      const [tx, ty, a] = shift(e);
      if (a < 0.02) return;
      c.globalAlpha = base * a;
      c.fillStyle = fillOf(e);
      if (e.tagName === 'rect') {
        const g = (k: string) => parseFloat(e.getAttribute(k) || '0');
        c.fillRect(ox + (g('x') + tx) * s, oy + (g('y') + ty) * s, g('width') * s, g('height') * s);
      } else {
        const d = e.tagName === 'path' ? e.getAttribute('d') : 'M' + (e.getAttribute('points') || '') + 'Z';
        if (!d) return;
        c.save(); c.translate(ox + tx * s, oy + ty * s); c.scale(s, s); c.fill(new Path2D(d)); c.restore();
      }
    });
    c.globalAlpha = base;
  }

  y0 = 0; vx = 0; tAt = 0; tTop = new Float32Array(0); tBot = new Float32Array(0);

  /** The cells under text (and form fields) stay empty, so every word of the page reads on the dark ground. */
  textMask(v: { x: number; y: number; w: number; h: number; s: number }, r0: number, nr: number) {
    const A = this.A, m = this.mask, cols = this.cols;
    m.fill(0);
    const mark = (L: number, T: number, R: number, B: number) => {
      const c0 = Math.max(0, Math.floor((L - v.x) / A.cw)), c1 = Math.min(cols - 1, Math.floor((R - v.x - 0.01) / A.cw));
      const a0 = Math.max(0, Math.floor((T - this.y0) / A.ch)), a1 = Math.min(nr - 1, Math.floor((B - this.y0 - 0.01) / A.ch));
      for (let r = a0; r <= a1; r++) for (let c = c0; c <= c1; c++) m[r * cols + c] = 1;
    };
    /* where each text sits on the page is measured now and then; each frame only the text near the screen is measured exactly */
    const now = performance.now(), sc = v.s - v.y;
    if (now - this.tAt > 500 || this.tTop.length !== this.texts.length) {
      this.tAt = now; this.tTop = new Float32Array(this.texts.length); this.tBot = new Float32Array(this.texts.length);
      this.texts.forEach((n, j) => { if (!n.parentElement) { this.tTop[j] = 1e9; this.tBot[j] = -1e9; return; } const q = n.parentElement.getBoundingClientRect(); this.tTop[j] = q.width ? q.top + sc : 1e9; this.tBot[j] = q.width ? q.bottom + sc : -1e9; });
    }
    for (let j = 0; j < this.texts.length; j++) {
      if (this.tBot[j] + 80 < v.s || this.tTop[j] - 80 > v.s + v.h) continue;
      const n = this.texts[j], pe = n.parentElement;
      if (!pe) continue;
      if (this.opacity(pe) < 0.05) continue;
      this.range.selectNodeContents(n);
      for (const q of this.range.getClientRects()) if (q.width > 0 && q.bottom > v.y && q.top < v.y + v.h) mark(q.left, q.top + q.height * 0.12, q.right, q.bottom - q.height * 0.1);
    }
    for (const f of this.fields) {
      const q = f.getBoundingClientRect();
      if (q.width && q.bottom > v.y && q.top < v.y + v.h) mark(q.left, q.top, q.right, q.bottom - 4);
    }
  }

  frame(t: number, dt: number, still: boolean) {
    if (this.scope.dialog && !this.scope.dialog.open) return;
    const v = this.view(), A = this.A;
    if (v.w < 2 || v.h < 2) return;
    if (this.scope.dialog) { this.cv.style.top = v.s + 'px'; }
    this.size(v);
    const dpr = this.dpr, cols = this.cols, NR = this.NR, ctx = this.ctx;
    const S = Math.round(v.s * dpr), r0 = Math.floor(v.s / A.ch), nr = Math.min(NR, Math.ceil((v.h + (v.s - r0 * A.ch)) / A.ch) + 1);
    /* scrolled: the letters already written move with the page; only the rows that come in are new */
    if (S !== this.S0) {
      if (isNaN(this.S0) || Math.abs(S - this.S0) >= this.cv.height) ctx.clearRect(0, 0, this.cv.width, this.cv.height);
      else { ctx.globalCompositeOperation = 'copy'; ctx.globalAlpha = 1; ctx.drawImage(this.cv, 0, this.S0 - S); ctx.globalCompositeOperation = 'source-over'; }
      this.S0 = S;
    }
    this.vx = v.x; this.y0 = v.y - (v.s - r0 * A.ch);
    this.op.clear();
    /* the small picture: everything on screen, one pixel per cell */
    const c = this.cx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, cols, NR);
    c.setTransform(1 / A.cw, 0, 0, 1 / A.ch, 0, 0);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = SMOOTH;
    if (!this.scope.dialog) { /* the page's own field (grid, painting, trail) first, under everything */
      const f = document.getElementById('field') as HTMLCanvasElement | null;
      if (f && f.width) { const q = f.getBoundingClientRect(); c.globalAlpha = 1; c.drawImage(f, q.left - this.vx, q.top - this.y0, q.width, q.height); }
    }
    this.drawItems(v, t);
    c.setTransform(1, 0, 0, 1, 0, 0);
    this.rx.clearRect(0, 0, cols, NR);
    this.rx.drawImage(this.comp, 0, 0);
    const px = this.rx.getImageData(0, 0, cols, nr).data;
    this.textMask(v, r0, nr);

    /* the cursor: energy in the cells near it, which parts them, lifts them to capitals and brightens them */
    const E = this.E, back = Math.exp(-dt * 3.2);
    const pxl = pointer.x - v.x, pyl = pointer.y - this.y0;
    const over = !still && pointer.on && pxl >= 0 && pyl >= v.y - this.y0 && pxl <= v.w && pointer.y <= v.y + v.h && (pointer.touch || !scrolling());
    const R = CURSOR.R * (pointer.touch ? 0.85 : 1);
    if (over) { this.lastP[0] = pxl; this.lastP[1] = pyl; }
    let b0 = cols, b1 = -1, a0 = nr, a1 = -1;
    if (this.box[2] >= 0 || over) {
      const pc = Math.floor(pxl / A.cw), pr = Math.floor(pyl / A.ch), rc = Math.ceil(R / A.cw) + 1, rr = Math.ceil(R / A.ch) + 1;
      const [c0, rA, c1, rB] = this.box;
      const lo = over ? Math.min(c0, pc - rc) : c0, hi = over ? Math.max(c1, pc + rc) : c1;
      const tlo = over ? Math.min(rA, pr - rr) : rA, thi = over ? Math.max(rB, pr + rr) : rB;
      for (let r = Math.max(0, tlo); r <= Math.min(nr - 1, thi); r++) for (let cc = Math.max(0, lo); cc <= Math.min(cols - 1, hi); cc++) {
        const i = r * cols + cc;
        let e = E[i] * back;
        if (over) { const d = Math.hypot((cc + 0.5) * A.cw - pxl, (r + 0.5) * A.ch - pyl); if (d < R) e = Math.max(e, 1 - d / R); }
        E[i] = e < 0.004 ? 0 : e;
        if (E[i] > 0) { if (cc < b0) b0 = cc; if (cc > b1) b1 = cc; if (r < a0) a0 = r; if (r > a1) a1 = r; }
      }
    }
    const old = this.box; /* last frame's moved area is rewritten too, so letters that moved away leave nothing behind */
    this.box = b1 >= 0 ? [b0 - 2, a0 - 2, b1 + 2, a1 + 2] : [0, 0, -1, -1];
    const fx0 = Math.max(0, Math.min(old[2] >= 0 ? old[0] : cols, this.box[2] >= 0 ? this.box[0] : cols)), fx1 = Math.min(cols - 1, Math.max(old[2], this.box[2]));
    const fy0 = Math.max(0, Math.min(old[2] >= 0 ? old[1] : nr, this.box[2] >= 0 ? this.box[1] : nr)), fy1 = Math.min(nr - 1, Math.max(old[2] >= 0 ? old[3] : -1, this.box[2] >= 0 ? this.box[3] : -1));

    /* the ring: its own cells over its box */
    const rb: [number, number, number, number, Ring][] = [];
    for (const ring of this.rings) {
      const q = ring.el.getBoundingClientRect();
      if (!q.width || q.bottom < v.y || q.top > v.y + v.h) continue;
      const sc0 = Math.max(0, Math.floor((q.left - v.x) / A.cw)), sc1 = Math.min(cols - 1, Math.floor((q.right - v.x) / A.cw));
      const sr0 = Math.max(0, Math.floor((q.top - this.y0) / A.ch)), sr1 = Math.min(nr - 1, Math.floor((q.bottom - this.y0) / A.ch));
      if (sc1 < sc0 || sr1 < sr0) continue;
      const inside = pointer.on && pointer.x >= q.left && pointer.x <= q.right && pointer.y >= q.top - 120 && pointer.y <= q.bottom + 120;
      ring.render(t, still ? 0 : dt, sc1 - sc0 + 1, sr1 - sr0 + 1, sc0 * A.cw - (q.left - v.x), sr0 * A.ch - (q.top - this.y0), A.cw, A.ch, q.width, q.height,
        !still && inside ? [(pointer.x - q.left) / q.width, (pointer.y - q.top) / q.height] : null);
      rb.push([sc0, sr0, sc1, sr1, ring]);
    }
    /* the sections gathering their letters: those rows are written whole every frame */
    this.clock = t;
    this.trans = this.trans.filter((q) => t - q.t0 < SCATTER.dur + SCATTER.spread + SCATTER.lag + 0.15);
    const tRow = new Int16Array(nr).fill(-1);
    this.trans.forEach((q, j) => {
      for (let r = 0; r < nr; r++) { const yd = (r0 + r + 0.5) * A.ch; if (yd > q.top - SCATTER.margin && yd < q.bot + SCATTER.margin) tRow[r] = j; }
    });
    for (let r = 0; r < nr; r++) if (tRow[r] >= 0) { const y = Math.round((r0 + r) * A.ch * dpr) - S; ctx.clearRect(0, y, this.cv.width, Math.round((r0 + r + 1) * A.ch * dpr) - S - y); }

    /* the cells */
    const keys = this.keys, band = this.band, words = this.words, gray = !this.scope.dialog && document.documentElement.classList.contains('pm-open');
    const gw = A.gw, gh = A.gh, cwD = A.cw * dpr, chD = A.ch * dpr;
    const ft = still ? 0 : t * FIELD.speed, spin = t * CURSOR.spin;
    const [lpx, lpy] = this.lastP;
    if (fx1 >= fx0 && fy1 >= fy0) { /* the moved area is cleared once and written whole */
      const yA = Math.round((r0 + fy0) * chD) - S, yB = Math.round((r0 + fy1 + 1) * chD) - S, xA = Math.round(fx0 * cwD);
      ctx.clearRect(xA, yA, Math.round((fx1 + 1) * cwD) - xA, yB - yA);
    }
    for (let r = 0; r < nr; r++) {
      const dr = r0 + r, slot = ((dr % NR) + NR) % NR, y = Math.round(dr * chD) - S;
      if (this.rowTag[slot] !== dr) {
        this.rowTag[slot] = dr;
        keys.fill(0, slot * cols, slot * cols + cols); band.fill(-1, slot * cols, slot * cols + cols);
        ctx.clearRect(0, y, this.cv.width, Math.round((dr + 1) * chD) - S - y);
      }
      const fr = r >= fy0 && r <= fy1, tr = tRow[r];
      for (let cc = 0; cc < cols; cc++) {
        const forced = tr >= 0 || (fr && cc >= fx0 && cc <= fx1);
        const i = r * cols + cc, k = slot * cols + cc, q = i * 4;
        let key = 0, bd = -1, lum = 0, R0 = px[q], G0 = px[q + 1], B0 = px[q + 2];
        let ring: Ring | null = null, rq = 0;
        for (const b of rb) if (cc >= b[0] && cc <= b[2] && r >= b[1] && r <= b[3]) { rq = (r - b[1]) * b[4].nc + (cc - b[0]); if (b[4].lum[rq] >= 0) ring = b[4]; break; }
        if (ring && !this.mask[i]) {
          /* the ring: the letter whose ink matches the light, in the colour of the light */
          const L = ring.lum[rq], gq = A.forTone(0.06 + L * 0.94, cc * 7.13 + dr * 3.31);
          const R1 = ring.rgb[rq * 3], G1 = ring.rgb[rq * 3 + 1], B1 = ring.rgb[rq * 3 + 2], m2 = Math.max(1, R1, G1, B1);
          const col = (Math.round((R1 / m2) * 7) * 8 + Math.round((G1 / m2) * 7)) * 8 + Math.round((B1 / m2) * 7);
          key = SHAPE_KEY + gq * 4096 + col * 8 + Math.round(L * (ALPHA.levels - 1));
        } else if (!this.mask[i]) {
          const mx = Math.max(R0, G0, B0);
          lum = ((0.2126 * R0 + 0.7152 * G0 + 0.0722 * B0) / 255) * (px[q + 3] / 255);
          if (gray) { const g = 0.3 * R0 + 0.59 * G0 + 0.11 * B0; R0 = G0 = B0 = g; lum *= 0.6; }
          if (lum >= TONE.from) {
            const u = Math.min(1, (lum - TONE.from) / (TONE.to - TONE.from));
            let f = Math.pow(u, TONE.gamma) * BANDS;
            bd = Math.min(BANDS - 1, Math.floor(f));
            const pb = band[k]; /* a tone near the edge of the one it had keeps it, so nothing flickers */
            if (pb >= 0 && Math.abs(pb - bd) === 1 && Math.abs(f - Math.max(pb, bd)) < 0.22) bd = pb;
            const al = Math.round(u * (ALPHA.levels - 1));
            const m2 = Math.max(1, mx), qr = Math.round((R0 / m2) * 7), qg = Math.round((G0 / m2) * 7), qb = Math.round((B0 / m2) * 7);
            key = 1 + bd + BANDS * (((qr * 8 + qg) * 8 + qb) + 512 * al);
          } else if (FIELD.on) {
            const w = Math.sin(cc * 0.071 + dr * 0.113 + ft) + Math.sin(cc * 0.043 - dr * 0.067 - ft * 0.73) + 0.6 * Math.sin((cc + dr * 1.7) * 0.021 + ft * 0.41);
            if (w > FIELD.cut) key = -1 - (w > FIELD.cut + 0.45 ? 1 : 0);
          }
        }
        const en = E[i];
        if (!forced && key === keys[k] && en === 0) continue;
        keys[k] = key; band[k] = bd;
        const x = Math.round(cc * cwD);
        if (!forced) ctx.clearRect(x, y, Math.round((cc + 1) * cwD) - x, Math.round((dr + 1) * chD) - S - y);
        if (key === 0) continue;
        let g: number, row: number, a: number, ox = 0, oy = 0;
        if (key >= SHAPE_KEY) {
          const z = key - SHAPE_KEY, col = (z % 4096) >> 3, al = z & 7;
          g = Math.floor(z / 4096);
          a = ALPHA.min + ((ALPHA.max - ALPHA.min) * al) / (ALPHA.levels - 1);
          let rr = ((col >> 6) & 7) * 255 / 7, gg = ((col >> 3) & 7) * 255 / 7, bb = (col & 7) * 255 / 7;
          if (en > 0) { const u = en * 0.55; rr += (255 - rr) * u; gg += (255 - gg) * u; bb += (255 - bb) * u; }
          row = A.row(`rgb(${Math.round(rr / 32) * 32 | 0},${Math.round(gg / 32) * 32 | 0},${Math.round(bb / 32) * 32 | 0})`);
        } else if (key < 0) {
          const wd = words[0];
          g = A.g(wd[(cc + dr * 5) % wd.length]); row = A.row(FIELD.color); a = FIELD.alpha * (key === -2 ? 1 : 0.6);
        } else {
          const wd = words[bd], z = (key - 1 - bd) / BANDS, al = Math.floor(z / 512), col = z % 512;
          g = A.g(wd[(cc + dr * 5 + bd * 3) % wd.length]);
          a = ALPHA.min + ((ALPHA.max - ALPHA.min) * al) / (ALPHA.levels - 1);
          let rr = ((col >> 6) & 7) * 255 / 7, gg = ((col >> 3) & 7) * 255 / 7, bb = (col & 7) * 255 / 7;
          if (en > 0) { const u = en * 0.55; rr += (255 - rr) * u; gg += (255 - gg) * u; bb += (255 - bb) * u; }
          row = A.row(`rgb(${Math.round(rr / 32) * 32 | 0},${Math.round(gg / 32) * 32 | 0},${Math.round(bb / 32) * 32 | 0})`);
        }
        if (en > 0) {
          if (en > 1 - CURSOR.hole) continue; /* a clear hole where the cursor is */
          if (en > 0.3) g = A.upper(g);
          a += (1 - a) * en * 0.75;
          const dx = (cc + 0.5) * A.cw - lpx, dy = (r + 0.5) * A.ch - lpy, d = Math.hypot(dx, dy) || 1;
          const m = CURSOR.push * en * en, sw = CURSOR.swirl * en * (1 - en) * 4 * Math.sin(spin);
          ox = ((dx / d) * m - (dy / d) * m * sw) * dpr; oy = ((dy / d) * m + (dx / d) * m * sw) * dpr;
        }
        if (tr >= 0) {
          /* scattered: each letter flies in from its own place, scrambled until it is nearly home */
          const q = this.trans[tr], yd = (dr + 0.5) * A.ch;
          if (yd >= q.top && yd <= q.bot) {
            const h1 = hsh(cc * 1.7 + 0.3, dr * 0.9 + 1.1), h2 = hsh(cc * 0.37 + 5.1, dr * 1.3 + 2.7), h3 = hsh(cc + 9.2, dr * 2.1);
            const T = t - q.t0 - SCATTER.spread * h1 - SCATTER.lag * Math.min(1, Math.max(0, (yd - q.top) / innerHeight));
            const pz = Math.max(0, Math.min(1, T / SCATTER.dur)), e = 1 - (1 - pz) ** 3;
            const far = (SCATTER.far[0] + (SCATTER.far[1] - SCATTER.far[0]) * h3) * (1 - e), ang = h2 * Math.PI * 2;
            ox += Math.cos(ang) * far * dpr; oy += Math.sin(ang) * far * dpr * 0.7;
            if (pz < SCATTER.scramble && g >= 0 && hsh(cc + Math.floor(T * 14), dr) < 0.75 * (1 - pz)) g = A.near(g, 1 + Math.floor(h3 * 5));
            a *= 0.12 + 0.88 * e;
          }
        }
        if (g < 0) continue;
        ctx.globalAlpha = Math.min(1, a);
        ctx.drawImage(A.cv, g * gw, row * gh, gw, gh, x + Math.round(ox), y + Math.round(oy), gw, gh);
      }
    }
    ctx.globalAlpha = 1;
  }
}

/* ---------- start: one layer for the page, one for each project panel while it is open ---------- */
export async function initPage() {
  await fontReady();
  await document.fonts.load(`${CELL.weight} ${CELL.fs}px ${FACE}`, MATERIAL).catch(() => undefined);
  const still = reducedMotion();
  snapshot();
  const html = document.documentElement;
  html.classList.add('ax-switch'); html.classList.add('ax'); void html.offsetHeight; html.classList.remove('ax-switch');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const A = new Atlas(CELL.fs, dpr, TONE_WORDS.join('') + FIELD.color, CELL.weight, CELL.lh);
  const words = pickWords(A);
  (window as unknown as { __ascii?: unknown }).__ascii = { words, cell: [A.cw, A.ch] };
  let atlas = A;
  const page = new Layer({ host: null, dialog: null }, atlas, words);
  const panels = new Map<HTMLDialogElement, Layer>();
  document.querySelectorAll<HTMLDialogElement>('dialog.pm').forEach((d) => panels.set(d, new Layer({ host: d, dialog: d }, atlas, words)));
  let dirty = false;
  const recollect = () => { dirty = true; };
  new MutationObserver(recollect).observe(document.body, { childList: true, subtree: true });
  addEventListener('resize', () => {
    const d2 = Math.min(devicePixelRatio || 1, 2);
    if (d2 !== atlas.dpr) {
      atlas = new Atlas(CELL.fs, d2, TONE_WORDS.join('') + FIELD.color, CELL.weight, CELL.lh);
      page.A = atlas; panels.forEach((l) => (l.A = atlas));
    }
    recollect();
  });
  let last = 0, lastCollect = 0;
  const tick = (now: number) => {
    requestAnimationFrame(tick);
    if (document.hidden) { last = 0; return; }
    const t = now / 1000, dt = last ? Math.min(0.05, t - last) : 1 / 60;
    last = t;
    if (dirty && now - lastCollect > 300) { dirty = false; lastCollect = now; page.collect(); panels.forEach((l) => l.collect()); }
    const a0 = performance.now();
    page.frame(still ? 0 : t, dt, still);
    panels.forEach((l) => l.frame(still ? 0 : t, dt, still));
    (window as unknown as { __asT?: number[] }).__asT?.push(performance.now() - a0);
  };
  requestAnimationFrame(tick);
  void small;
}
