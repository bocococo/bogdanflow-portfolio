/* The gallery: paintings redrawn on the page's 9px grid in their own colours.
   - the painting loads only when it comes near the screen, and is carved in cell by cell when it arrives
   - each one has a small habit: Vermeer's pearl catches the light, the sunflowers sway, the roosters fight
   - a loupe follows the cursor (or a tap) and shows the original brushwork at 2x through a stepped lens
   Palettes are picked offline (k-means in Lab, vivid colours weighted up) so every cell uses the
   painting's own colours. */
import { PAL, fit, hash2, smooth, reduced, finePointer } from './util';

type Fx = 'pearl' | 'sway' | 'fight';
type Spec = { pal: string[]; fx: Fx; at?: [number, number]; box?: [number, number, number, number, number] };

const SPECS: Record<string, Spec> = {
  vermeer: {
    fx: 'pearl', at: [0.586, 0.55],
    pal: ['#202029', '#212029', '#222128', '#242220', '#313335', '#464037', '#434e62', '#705a41', '#6c799b', '#9c7d5d', '#b69567', '#9ba7c1', '#d6aa62', '#e1c3aa'],
  },
  sunflowers: {
    fx: 'sway',
    pal: ['#6f743b', '#8b7023', '#987a16', '#9a8831', '#859938', '#a99221', '#b19d1a', '#bba618', '#c0a73b', '#c3b569', '#c7bc60', '#d7d181', '#e0d577', '#f0e687'],
  },
  cockfight: {
    /* x0, y0, x1, y1 of the two roosters, and the x where one ends and the other begins */
    fx: 'fight', box: [0.53, 0.76, 0.79, 0.99, 0.645],
    pal: ['#211c1a', '#302219', '#432917', '#5c2317', '#593717', '#4d4337', '#7e3315', '#655337', '#705725', '#855132', '#b0522b', '#7f705a', '#a66733', '#927b37', '#8e7950', '#b89455', '#cd8867', '#b4a882'],
  },
};

const C = 9;
const hex = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
/* sRGB -> CIELAB, so "nearest colour" matches what the eye sees */
function lab(r: number, g: number, b: number) {
  const f = (v: number) => { v /= 255; return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92; };
  const R = f(r), G = f(g), B = f(b);
  const x = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.9505, y = 0.2126 * R + 0.7152 * G + 0.0722 * B, z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.089;
  const t = (v: number) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
  return [116 * t(y) - 16, 500 * (t(x) - t(y)), 200 * (t(y) - t(z))];
}

export function initPaintings() {
  document.querySelectorAll<HTMLCanvasElement>('canvas[data-painting]').forEach((cv) => {
    const spec = SPECS[cv.dataset.painting || ''];
    if (spec) paint(cv, spec);
  });
}

function paint(cv: HTMLCanvasElement, spec: Spec) {
  const still = reduced(), fine = finePointer();
  const palLab = spec.pal.map((h) => lab(...(hex(h) as [number, number, number])));
  const img = new Image();
  img.decoding = 'async';
  let ready = false, cols = 0, rows = 0, base = new Uint8Array(0), frame = new Uint8Array(0);
  let revealAt = -1, clk = 0, last = 0;
  let lx = -1, ly = -1, lens = 0, lensTo = 0, lensUntil = 0, near = 0;
  const feathers: { x: number; y: number; vx: number; vy: number; k: number; life: number }[] = [];

  /* the painting, averaged down to one colour per cell, then snapped to its palette */
  const build = () => {
    if (!ready || st.w < 2) return;
    cols = Math.max(4, Math.floor(st.w / C)); rows = Math.max(4, Math.floor(st.h / C));
    const mid = document.createElement('canvas'), mc = mid.getContext('2d')!;
    mid.width = cols * 4; mid.height = rows * 4; mc.imageSmoothingQuality = 'high';
    mc.drawImage(img, 0, 0, mid.width, mid.height);
    const sm = document.createElement('canvas'), sc = sm.getContext('2d', { willReadFrequently: true })!;
    sm.width = cols; sm.height = rows; sc.imageSmoothingQuality = 'high';
    sc.drawImage(mid, 0, 0, cols, rows);
    const d = sc.getImageData(0, 0, cols, rows).data;
    base = new Uint8Array(cols * rows); frame = new Uint8Array(cols * rows);
    for (let i = 0; i < cols * rows; i++) {
      const L = lab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
      let best = 0, bd = 1e9;
      for (let k = 0; k < palLab.length; k++) {
        const p = palLab[k], dd = (L[0] - p[0]) ** 2 + (L[1] - p[1]) ** 2 + (L[2] - p[2]) ** 2;
        if (dd < bd) { bd = dd; best = k; }
      }
      base[i] = best;
    }
    if (still) draw();
  };
  const st = fit(cv, build);
  const ctx = st.ctx;

  /* load the picture only when the canvas is about to be seen */
  const io = new IntersectionObserver((es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    io.disconnect();
    img.onload = () => { ready = true; build(); };
    img.src = cv.dataset.src || '';
  }, { rootMargin: '700px 0px' });
  io.observe(cv);

  /* loupe: follows the mouse; on touch it opens where you tap and closes after a moment */
  const at = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); lx = e.clientX - r.left; ly = e.clientY - r.top; };
  if (fine) {
    cv.addEventListener('pointermove', (e) => { at(e); lensTo = 1; }, { passive: true });
    cv.addEventListener('pointerleave', () => { lensTo = 0; });
  } else {
    cv.addEventListener('pointerdown', (e) => { at(e); lensTo = 1; lensUntil = performance.now() + 1800; });
  }

  function draw() {
    if (!cols) return;
    const W = st.w, H = st.h, ox = Math.floor((W - cols * C) / 2), oy = Math.floor((H - rows * C) / 2);
    const now = performance.now(), t = clk / 60;
    if (revealAt < 0) revealAt = still ? -1e9 : now;
    const rv = (now - revealAt) / 1000;
    lens += (lensTo - lens) * 0.25;
    if (!fine && lensUntil && now > lensUntil) { lensTo = 0; lensUntil = 0; }
    near += (((lensTo && spec.box && lx / W > spec.box[0] - 0.05 && lx / W < spec.box[2] + 0.05 && ly / H > spec.box[1] - 0.1) ? 1 : 0) - near) * 0.1;

    /* the frame buffer: 255 = not carved yet */
    for (let r = 0; r < rows; r++) {
      const v = r / rows;
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c, u = c / cols;
        if (rv < (u * 0.45 + v * 0.55) * 1.05 + hash2(c, r) * 0.3) { frame[i] = 255; continue; }
        let sc = c, sr = r;
        if (spec.fx === 'sway' && !still) {
          /* the flowers sway; the vase and the table stay put */
          const amp = smooth((0.68 - v) / 0.5) * (1.4 + lens * 1.2);
          sc = c - Math.round(Math.sin(t * 1.15 + v * 5.5 + u * 1.3) * amp);
        } else if (spec.fx === 'fight' && !still) {
          const [x0, y0, x1, y1, xm] = spec.box!;
          if (u >= x0 && u <= x1 && v >= y0 && v <= y1) {
            /* two roosters, bobbing out of step; hovering them starts the fight */
            const speed = 2.6 + near * 6, left = u < xm;
            const ph = Math.sin(t * speed + (left ? 0 : Math.PI));
            sr = r + (ph > 0.55 ? 1 : 0);
            if (near > 0.3) sc = c + (left ? (ph > 0.2 ? -1 : 0) : (ph > 0.2 ? 1 : 0));
          }
        }
        sc = Math.max(0, Math.min(cols - 1, sc)); sr = Math.max(0, Math.min(rows - 1, sr));
        frame[i] = base[sr * cols + sc];
      }
    }

    ctx.clearRect(0, 0, W, H);
    /* one fillStyle per colour */
    for (let k = 0; k < spec.pal.length; k++) {
      ctx.fillStyle = spec.pal[k];
      for (let i = 0; i < frame.length; i++) if (frame[i] === k) ctx.fillRect(ox + (i % cols) * C, oy + Math.floor(i / cols) * C, C - 1, C - 1);
    }

    /* habits */
    if (spec.fx === 'pearl' && spec.at && rv > 1.4) {
      /* the pearl catches the light every few seconds, and stays lit while the loupe is near it */
      const pc = Math.round(spec.at[0] * cols), pr = Math.round(spec.at[1] * rows);
      const close = lens > 0.3 && Math.hypot(lx - pc * C, ly - pr * C) < 90;
      const cyc = (t % 3.6) / 3.6, on = close || still || cyc < 0.16;
      if (on) {
        const arm = close || still ? 2 : cyc < 0.08 ? 2 : 1;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ox + pc * C, oy + pr * C, C - 1, C - 1);
        ctx.fillStyle = '#f3efe6';
        for (let a = 1; a <= arm; a++) for (const [dx, dy] of [[a, 0], [-a, 0], [0, a], [0, -a]]) ctx.fillRect(ox + (pc + dx) * C, oy + (pr + dy) * C, C - 1, C - 1);
      }
    }
    if (spec.fx === 'fight' && spec.box && !still) {
      const [x0, y0, x1] = spec.box;
      if (near > 0.4 && Math.random() < 0.35 * near) {
        const fc = Math.round(((x0 + x1) / 2 + (Math.random() - 0.5) * 0.08) * cols), fr = Math.round((y0 + 0.06) * rows);
        const k = base[Math.min(rows - 1, fr + 2) * cols + Math.min(cols - 1, fc)];
        feathers.push({ x: fc, y: fr, vx: (Math.random() - 0.5) * 0.9, vy: -0.6 - Math.random() * 0.8, k, life: 1 });
      }
      for (let i = feathers.length - 1; i >= 0; i--) {
        const f = feathers[i];
        f.x += f.vx; f.y += f.vy; f.vy += 0.06; f.vx *= 0.97; f.life -= 0.02;
        if (f.life <= 0) { feathers.splice(i, 1); continue; }
        ctx.fillStyle = spec.pal[f.k]; ctx.fillRect(ox + Math.round(f.x) * C, oy + Math.round(f.y) * C, C - 1, C - 1);
      }
    }

    /* the loupe: the original painting at 2x, through a lens drawn on the grid */
    if (lens > 0.05 && img.naturalWidth) {
      const R = Math.round((W < 420 ? 5 : 7) * lens), Z = 2;
      const cc = Math.floor((lx - ox) / C), cr = Math.floor((ly - oy) / C);
      ctx.save(); ctx.beginPath();
      for (let dr = -R; dr <= R; dr++) for (let dc = -R; dc <= R; dc++) {
        if (dc * dc + dr * dr > R * R) continue;
        ctx.rect(ox + (cc + dc) * C, oy + (cr + dr) * C, C, C);
      }
      ctx.clip();
      const nw = img.naturalWidth, nh = img.naturalHeight, RR = (R + 1) * C;
      const sw = ((2 * RR) / (W * Z)) * nw, sh = ((2 * RR) / (H * Z)) * nh;
      ctx.drawImage(img, (lx / W) * nw - sw / 2, (ly / H) * nh - sh / 2, sw, sh, lx - RR, ly - RR, 2 * RR, 2 * RR);
      ctx.restore();
      /* a one-cell ring around the lens */
      ctx.fillStyle = PAL.c4;
      for (let dr = -R - 1; dr <= R + 1; dr++) for (let dc = -R - 1; dc <= R + 1; dc++) {
        const d2 = dc * dc + dr * dr;
        if (d2 > R * R && d2 <= (R + 1) * (R + 1) && (dc + dr) % 2 === 0) ctx.fillRect(ox + (cc + dc) * C + 2, oy + (cr + dr) * C + 2, C - 5, C - 5);
      }
    }
  }

  if (still) return;
  const loop = (now: number) => {
    const dt = now - (last || now); last = now;
    if (ready && st.on && !document.hidden) { clk += dt / 16.7; draw(); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
