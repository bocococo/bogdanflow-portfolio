/* colours come from the CSS tokens in global.css, so the palette is defined in one place */
export const PAL = { paper: '#07040f', grid: '#120b23', ink: '#f2eeff', c1: '#1d2f8f', c2: '#146ef5', c3: '#7b5cff', c4: '#d97757', sig: '#ff9a2e' };
export const RAMP: string[] = [];
/** Reads the colour tokens from the CSS, so the palette is defined in one place. */
export function refreshPal() {
  const css = getComputedStyle(document.documentElement);
  for (const k of Object.keys(PAL) as (keyof typeof PAL)[]) PAL[k] = css.getPropertyValue(`--${k}`).trim() || PAL[k];
  RAMP.splice(0, RAMP.length, PAL.c1, PAL.c2, PAL.c3, PAL.c4, PAL.sig);
}
refreshPal();

/** Heat value -> one of five flat colours (nothing below 0.30). */
export function colorOf(v: number): string {
  if (v < 0.3) return '';
  if (v < 0.46) return PAL.c1;
  if (v < 0.62) return PAL.c2;
  if (v < 0.78) return PAL.c3;
  if (v < 0.9) return PAL.c4;
  return PAL.sig;
}
/** The cursor lens over the paintings: a clear round hole that is the cursor, the picture pushed outward around it,
    and a ring of pixels right around the hole that keeps turning, `spin` radians (from SPIN times the clock) at a steady
    pace while the cursor is on the painting. Returns the offset from the cursor to sample the picture at, or null inside
    the hole. */
export const SPIN = 1.3; /* radians a second: one turn in about five seconds */
export function lens(dx: number, dy: number, d: number, R: number, k: number, spin: number): [number, number] | null {
  const hole = R * 0.14 * k;
  if (d < hole) return null;
  const s = 1 - ((1 - d / R) ** 2 * k * R * 0.5) / d;
  const qx = dx * s, qy = dy * s;
  if (!spin || d > hole + R * 0.2 * k) return [qx, qy];
  const co = Math.cos(spin), si = Math.sin(spin);
  return [qx * co + qy * si, qy * co - qx * si];
}
export function hash2(a: number, b: number) { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); }
export function hash1(a: number) { const n = Math.sin(a * 12.9898) * 43758.5453; return n - Math.floor(n); }
export function smooth(x: number) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
/** The light version of the site (html[data-theme=light], set in the head from ?theme=light). */
export const isLight = () => document.documentElement.dataset.theme === 'light';
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const finePointer = () => matchMedia('(hover: hover) and (pointer: fine)').matches;

/** Sizes a canvas to its CSS box (DPR capped at 2) and reports visibility, so loops can pause off-screen. */
export function fit(cv: HTMLCanvasElement, onSize?: (w: number, h: number) => void) {
  const ctx = cv.getContext('2d')!;
  const st = { w: 0, h: 0, on: true, ctx };
  const DPR = Math.min(devicePixelRatio || 1, 2);
  const size = () => {
    const r = cv.getBoundingClientRect();
    if (r.width < 2) return;
    st.w = r.width; st.h = r.height;
    cv.width = Math.round(r.width * DPR); cv.height = Math.round(r.height * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    onSize?.(st.w, st.h);
  };
  size();
  new ResizeObserver(size).observe(cv);
  new IntersectionObserver((es) => es.forEach((e) => (st.on = e.isIntersecting))).observe(cv);
  return st;
}
