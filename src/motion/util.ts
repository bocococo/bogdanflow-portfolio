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
    and a whirl of the pixels around the hole by `swirl` radians (strongest at the hole, none at the rim).
    Returns the offset from the cursor to sample the picture at, or null inside the hole. */
export function lens(dx: number, dy: number, d: number, R: number, k: number, swirl: number): [number, number] | null {
  if (d < R * 0.14 * k) return null;
  const s = 1 - ((1 - d / R) ** 2 * k * R * 0.5) / d;
  const qx = dx * s, qy = dy * s;
  if (!swirl) return [qx, qy];
  const a = swirl * (1 - d / R) ** 1.5, co = Math.cos(a), si = Math.sin(a);
  return [qx * co + qy * si, qy * co - qx * si];
}
/** A whirl that slowly winds up while the cursor rests and lets go quickly when it moves (times in seconds). */
export function whirl() {
  let w = 0, a = 0, prev = 0;
  return (now: number, lastMove: number) => {
    const dt = prev ? Math.min(0.05, now - prev) : 0, rest = now - lastMove > 0.35;
    prev = now;
    w += ((rest ? 1 : 0) - w) * (rest ? 0.025 : 0.16);
    a += dt * 0.8 * w;
    if (!rest && w < 0.01) a = 0;
    return a * w;
  };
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
