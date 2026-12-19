/* The one 3D object of the ASCII version: a ring (a torus, in the spirit of donut.c) that turns slowly in the awards,
   written in letters like everything else, but free in its glyphs: each cell takes the letter whose ink matches how much
   light falls on the ring there, and its colour runs from the site's deep blue in the shade through blue and violet to
   orange and the signal colour where the light hits. The cursor tips it toward itself; it keeps turning on its own,
   an endless loop with no start. page.ts asks it for the cells over its box every frame and writes them. */
import { PAL } from '../motion/util';

/* ---------- the settings ---------- */
export const RING = {
  R: 2, r: 0.82, /* the ring's radius and its tube's */
  K2: 5.2, /* distance of the viewer */
  fill: 0.47, /* the ring's radius on screen, as a share of the box's smaller side */
  spin: [0.33, 0.21], /* radians a second around the two axes */
  tilt: 0.45, /* how far the cursor tips it (radians) */
  light: [0.3, 0.75, -0.6], /* where the light comes from (up, a little to the right, toward the viewer) */
};

const hex = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

export class Ring {
  lum = new Float32Array(0); /* light per cell 0..1, -1 where the ring is not */
  rgb = new Uint8Array(0); /* colour per cell */
  z = new Float32Array(0);
  nc = 0; nr = 0;
  private tx = 0; private ty = 0;
  private ramp: number[][];
  private ct: Float32Array; private st: Float32Array; private cp: Float32Array; private sp: Float32Array;
  constructor(readonly el: HTMLElement) {
    this.ramp = [PAL.c1, PAL.c2, PAL.c3, PAL.c4, PAL.sig].map(hex);
    const NT = 150, NP = 460; /* samples around the tube and around the ring: enough that every cell is reached */
    this.ct = new Float32Array(NT); this.st = new Float32Array(NT); this.cp = new Float32Array(NP); this.sp = new Float32Array(NP);
    for (let i = 0; i < NT; i++) { this.ct[i] = Math.cos((i / NT) * Math.PI * 2); this.st[i] = Math.sin((i / NT) * Math.PI * 2); }
    for (let i = 0; i < NP; i++) { this.cp[i] = Math.cos((i / NP) * Math.PI * 2); this.sp[i] = Math.sin((i / NP) * Math.PI * 2); }
  }

  /** Renders the cells over the box: nc by nr cells of cw by ch px, the first cell's corner at (offX, offY) from the
      box's corner; (w, h) the box; (px, py) the pointer over the box (0..1), or null. */
  render(t: number, dt: number, nc: number, nr: number, offX: number, offY: number, cw: number, ch: number, w: number, h: number, p: [number, number] | null) {
    const n = nc * nr;
    if (this.lum.length !== n) { this.lum = new Float32Array(n); this.rgb = new Uint8Array(n * 3); this.z = new Float32Array(n); }
    this.nc = nc; this.nr = nr;
    const { lum, rgb, z } = this;
    lum.fill(-1); z.fill(0);
    const k = Math.min(1, dt * 2.5);
    this.tx += ((p ? (p[1] - 0.5) * 2 * RING.tilt : 0) - this.tx) * k;
    this.ty += ((p ? (p[0] - 0.5) * 2 * RING.tilt : 0) - this.ty) * k;
    const A = t * RING.spin[0] + this.tx, B = t * RING.spin[1] + this.ty;
    const cA = Math.cos(A), sA = Math.sin(A), cB = Math.cos(B), sB = Math.sin(B);
    const { R, r, K2 } = RING, K1 = (Math.min(w, h) * RING.fill * K2) / (R + r);
    const [lx0, ly0, lz0] = RING.light, ll = Math.hypot(lx0, ly0, lz0), lx = lx0 / ll, ly = ly0 / ll, lz = lz0 / ll;
    const cx = w / 2, cy = h / 2;
    for (let i = 0; i < this.ct.length; i++) {
      const ct = this.ct[i], st = this.st[i], hx = R + r * ct, hy = r * st;
      for (let j = 0; j < this.cp.length; j++) {
        const cp = this.cp[j], sp = this.sp[j];
        /* the point and its normal on the ring, turned by A about x and B about z (as donut.c does) */
        const x = hx * (cB * cp + sA * sB * sp) - hy * cA * sB;
        const y = hx * (sB * cp - sA * cB * sp) + hy * cA * cB;
        const zz = K2 + cA * hx * sp + hy * sA;
        const ooz = 1 / zz;
        const sx = cx + K1 * ooz * x, sy = cy - K1 * ooz * y;
        const c = Math.floor((sx - offX) / cw), rr = Math.floor((sy - offY) / ch);
        if (c < 0 || rr < 0 || c >= nc || rr >= nr) continue;
        const q = rr * nc + c;
        if (ooz <= z[q]) continue;
        z[q] = ooz;
        const nx = ct * (cB * cp + sA * sB * sp) - st * cA * sB, ny = ct * (sB * cp - sA * cB * sp) + st * cA * cB, nz = cA * ct * sp + st * sA;
        const L = nx * lx + ny * ly + nz * lz;
        const v = Math.max(0, Math.min(1, 0.08 + 0.92 * (L * 0.5 + 0.5) ** 1.6));
        lum[q] = v;
        const f = v * (this.ramp.length - 1), a = Math.min(this.ramp.length - 2, Math.floor(f)), u = f - a, c0 = this.ramp[a], c1 = this.ramp[a + 1];
        rgb[q * 3] = c0[0] + (c1[0] - c0[0]) * u; rgb[q * 3 + 1] = c0[1] + (c1[1] - c0[1]) * u; rgb[q * 3 + 2] = c0[2] + (c1[2] - c0[2]) * u;
      }
    }
  }
}
