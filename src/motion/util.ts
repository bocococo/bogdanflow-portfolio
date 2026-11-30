/* colours come from the CSS tokens, so a theme only has to be defined once (in global.css) */
const css = getComputedStyle(document.documentElement);
const tok = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
export const PAL = {
  paper: tok('--paper', '#faf9f6'), grid: tok('--grid', '#f2f0eb'), ink: tok('--ink', '#0b0b0f'),
  c1: tok('--c1', '#17132b'), c2: tok('--c2', '#5a3bff'), c3: tok('--c3', '#ff4d8d'), c4: tok('--c4', '#ff6600'), sig: tok('--sig', '#ffd21f'),
  onSig: tok('--on-sig', '#fff'), foam: tok('--foam', '#e6e1d5'), gold: tok('--gold', '#ffb400'), tree: tok('--tree', '#17332d'),
};
export const RAMP = [PAL.c1, PAL.c2, PAL.c3, PAL.c4, PAL.sig];

/** Heat value -> one of five flat colours (nothing below 0.30). */
export function colorOf(v: number): string {
  if (v < 0.3) return '';
  if (v < 0.46) return PAL.c1;
  if (v < 0.62) return PAL.c2;
  if (v < 0.78) return PAL.c3;
  if (v < 0.9) return PAL.c4;
  return PAL.sig;
}
export function hash2(a: number, b: number) { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); }
export function hash1(a: number) { const n = Math.sin(a * 12.9898) * 43758.5453; return n - Math.floor(n); }
export function smooth(x: number) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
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
