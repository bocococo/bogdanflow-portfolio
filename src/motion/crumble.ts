/* Hovered media crumbles into chunky pixels at its corners: a fixed overlay canvas samples the video itself. */
import { finePointer, reduced, hash1 } from './util';

export function initCrumble() {
  if (!finePointer() || reduced()) return;
  const media = [...document.querySelectorAll<HTMLVideoElement | HTMLImageElement>('.csm video, .csm img')].filter((m) => !m.closest('.grid3'));
  if (!media.length) return;
  const cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:5;pointer-events:none;';
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d')!, DPR = Math.min(devicePixelRatio || 1, 2), BL = 14;
  const off = document.createElement('canvas'), offc = off.getContext('2d', { willReadFrequently: true })!;
  let W = 0, H = 0, target: HTMLVideoElement | HTMLImageElement | null = null, running = false;
  const size = () => { W = innerWidth; H = innerHeight; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); };
  size(); addEventListener('resize', size);

  const loop = (ts: number) => {
    ctx.clearRect(0, 0, W, H);
    if (!target) { running = false; return; }
    const host = target.closest('.csm')!, r = host.getBoundingClientRect();
    const mw = (target as HTMLVideoElement).videoWidth || (target as HTMLImageElement).naturalWidth, mh = (target as HTMLVideoElement).videoHeight || (target as HTMLImageElement).naturalHeight;
    const cols = Math.floor(r.width / BL), rows = Math.floor(r.height / BL);
    if (mw && mh && cols > 1 && rows > 1 && r.bottom > 0 && r.top < H) {
      if (off.width !== cols || off.height !== rows) { off.width = cols; off.height = rows; }
      const sc = Math.max(r.width / mw, r.height / mh), cw = r.width / sc, ch = r.height / sc;
      try {
        offc.drawImage(target, (mw - cw) / 2, 0, cw, ch, 0, 0, cols, rows); /* cover-fit, anchored to the top like the CSS */
        const data = offc.getImageData(0, 0, cols, rows).data, tick = Math.floor(ts / 90), reach = Math.min(cols, rows) * 0.62;
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
          const d = Math.hypot(Math.min(i, cols - 1 - i), Math.min(j, rows - 1 - j));
          let p = 1 - d / reach;
          if (p <= 0) continue;
          p *= p;
          if (hash1(i * 12.9 + j * 78.2 + tick * 3.1) > p) continue;
          const k = (j * cols + i) * 4;
          ctx.fillStyle = `rgb(${data[k]},${data[k + 1]},${data[k + 2]})`;
          ctx.fillRect(Math.round(r.left) + i * BL, Math.round(r.top) + j * BL, BL - 1, BL - 1);
        }
      } catch { /* frame not readable yet */ }
    }
    requestAnimationFrame(loop);
  };
  media.forEach((m) => {
    const host = m.closest('.csm')!;
    host.addEventListener('mouseenter', () => { target = m; if (!running) { running = true; requestAnimationFrame(loop); } });
    host.addEventListener('mouseleave', () => { if (target === m) target = null; });
  });
}
