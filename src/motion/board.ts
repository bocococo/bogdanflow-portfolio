/* The drawing board that closes the page: draw on the page's own pixel grid in the site's colours or in any colour
   from the full palette (the last swatch), with three brush sizes, an eraser, undo and clear. A drawing is only cells and colours, so it goes out in the background (send.ts) inside the
   email itself: as a picture made of coloured square emoji, and as a short code in a link that opens the exact
   drawing on this board, where it can be downloaded as a PNG. */
import { PAL } from './util';
import { CELL } from './grid';
import { send, validContact, dropsAt, failText } from './send';

/* the six ready colours of the first boards; a link from an old email still names them by letter */
const INKS = ['#146ef5', '#7b5cff', '#d97757', '#ff9a2e', '#f2eeff', '#8fb6ff'];
/* a cell holds its colour as a number: 0 is empty, anything else is the colour with one bit above it (so black is not empty) */
const pack = (hex: string) => (parseInt(hex.slice(1), 16) & 0xffffff) | 0x1000000;
const hexOf = (v: number) => (v & 0xffffff).toString(16).padStart(6, '0');
const SYM = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'; /* a = empty, then one letter a colour */
const rgb = (v: number) => [(v >> 16) & 255, (v >> 8) & 255, v & 255];
const near = (v: number, among: number[][]) => {
  const [r, g, b] = rgb(v); let best = 0, bd = 1e9;
  among.forEach((c, i) => { const d = (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2; if (d < bd) { bd = d; best = i; } });
  return best;
};

export function initBoard() {
  const host = document.querySelector<HTMLElement>('[data-board]');
  const cv = host?.querySelector('canvas');
  if (!host || !cv) return;
  const ctx = cv.getContext('2d')!, C = CELL, DPR = Math.min(devicePixelRatio || 1, 2);
  let cols = 0, rows = 0, ox = 0, oy = 0, grid: Uint32Array = new Uint32Array(0);
  let ink = pack(INKS[0]), size = 1, erase = false, drawing = false, lx = 0, ly = 0;
  const undo: Uint32Array[] = [];

  /* the canvas fills the board; its cells start on a grid line of the page, and only whole cells are used */
  function layout() {
    const r = host!.getBoundingClientRect(), L = r.left + scrollX, T = r.top + scrollY;
    ox = (C - (L % C)) % C; oy = (C - (T % C)) % C;
    const nc = Math.max(1, Math.floor((r.width - ox) / C)), nr = Math.max(1, Math.floor((r.height - oy) / C));
    if (nc !== cols || nr !== rows) {
      const g = new Uint32Array(nc * nr); /* keep what is drawn when the board changes size */
      for (let y = 0; y < Math.min(rows, nr); y++) for (let x = 0; x < Math.min(cols, nc); x++) g[y * nc + x] = grid[y * cols + x];
      cols = nc; rows = nr; grid = g; undo.length = 0;
    }
    cv!.width = Math.round(r.width * DPR); cv!.height = Math.round(r.height * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    draw();
  }

  function draw() {
    ctx.clearRect(0, 0, cv!.width, cv!.height);
    /* corner marks: where the board begins and ends */
    ctx.fillStyle = '#3a2d6e';
    const arm = 3, X1 = cols - 1, Y1 = rows - 1;
    for (let k = 0; k < arm; k++) for (const [x, y] of [[k, 0], [0, k], [X1 - k, 0], [X1, k], [k, Y1], [0, Y1 - k], [X1 - k, Y1], [X1, Y1 - k]]) ctx.fillRect(ox + x * C, oy + y * C, C - 1, C - 1);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const v = grid[y * cols + x];
      if (!v) continue;
      ctx.fillStyle = `#${hexOf(v)}`; ctx.fillRect(ox + x * C, oy + y * C, C - 1, C - 1);
    }
  }

  /* a square brush of size x size cells, centred on the cell under the pointer */
  const dab = (cx: number, cy: number) => {
    const o = (size - 1) >> 1;
    for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) {
      const x = cx - o + dx, y = cy - o + dy;
      if (x >= 0 && y >= 0 && x < cols && y < rows) grid[y * cols + x] = erase ? 0 : ink;
    }
  };
  /* every cell on the way between two pointer events, so a fast stroke stays unbroken */
  const stroke = (x0: number, y0: number, x1: number, y1: number) => {
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      dab(x0, y0);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  };
  const cellOf = (e: PointerEvent) => { const r = cv!.getBoundingClientRect(); return [Math.floor((e.clientX - r.left - ox) / C), Math.floor((e.clientY - r.top - oy) / C)]; };
  const snapshot = () => { undo.push(grid.slice()); if (undo.length > 40) undo.shift(); };
  const empty = () => !grid.some((v) => v);
  const refresh = () => { host!.classList.toggle('drawn', !empty()); draw(); };

  cv.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    snapshot(); drawing = true;
    [lx, ly] = cellOf(e); dab(lx, ly); refresh();
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const [x, y] = cellOf(e);
    if (x === lx && y === ly) return;
    stroke(lx, ly, x, y); lx = x; ly = y; draw();
  });
  const end = () => { drawing = false; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

  /* tools */
  const pressed = (sel: string, el: Element) => document.querySelectorAll(sel).forEach((b) => b.setAttribute('aria-pressed', String(b === el)));
  const eraser = document.querySelector<HTMLElement>('[data-tool="erase"]');
  const choose = (hex: string, el: Element) => { ink = pack(hex); erase = false; eraser?.setAttribute('aria-pressed', 'false'); pressed('[data-color], [data-pick]', el); };
  document.querySelectorAll<HTMLElement>('[data-color]').forEach((b) => b.addEventListener('click', () => choose(b.dataset.color!, b)));
  /* the last swatch opens the browser's own palette: any colour at all */
  const pick = document.querySelector<HTMLElement>('[data-pick]'), any = pick?.querySelector<HTMLInputElement>('input');
  if (pick && any) {
    const take = () => { pick.style.setProperty('--c', any.value); choose(any.value, pick); };
    any.addEventListener('input', take); any.addEventListener('change', take); any.addEventListener('click', take);
  }
  document.querySelectorAll<HTMLElement>('[data-size]').forEach((b) => b.addEventListener('click', () => { size = +b.dataset.size!; pressed('[data-size]', b); }));
  eraser?.addEventListener('click', () => { erase = !erase; eraser.setAttribute('aria-pressed', String(erase)); });
  document.querySelector('[data-act="undo"]')?.addEventListener('click', () => { const g = undo.pop(); if (g && g.length === grid.length) { grid = g; refresh(); } });
  document.querySelector('[data-act="clear"]')?.addEventListener('click', () => { if (empty()) return; snapshot(); grid.fill(0); refresh(); });

  /* the drawn part of the board */
  const bbox = () => {
    let x0 = cols, y0 = rows, x1 = -1, y1 = -1;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (grid[y * cols + x]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    return { x0, y0, x1, y1 };
  };
  /* the drawing as a short code: width.height.colours.runs. The colours used are listed once (hex, joined with
     dashes); a run is a letter (a = empty, b = the first colour, ...) and its length. */
  const encode = () => {
    const { x0, y0, x1, y1 } = bbox(), pal: number[] = [], cs: number[][] = [];
    const idx = (v: number) => {
      if (!v) return 0;
      let i = pal.indexOf(v);
      if (i < 0) { if (pal.length < SYM.length - 1) { pal.push(v); cs.push(rgb(v)); i = pal.length - 1; } else i = near(v, cs); } /* past 51 colours, the nearest one already listed */
      return i + 1;
    };
    let runs = '', k = -1, n = 0;
    const flush = () => { if (n) runs += SYM[k] + (n > 1 ? n : ''); };
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const v = idx(grid[y * cols + x]);
      if (v === k) n++; else { flush(); k = v; n = 1; }
    }
    flush();
    return `${x1 - x0 + 1}.${y1 - y0 + 1}.${pal.map(hexOf).join('-')}.${runs}`;
  };
  const decode = (code: string) => {
    const m = /^(\d+)\.(\d+)\.(?:([0-9a-f]{6}(?:-[0-9a-f]{6})*)\.)?([a-zA-Z0-9]+)$/.exec(code);
    if (!m) return null;
    const w = +m[1], h = +m[2], px = new Uint32Array(w * h);
    if (w * h > 400000) return null;
    const pal = (m[3] ? m[3].split('-').map((x) => `#${x}`) : INKS).map(pack);
    let i = 0;
    for (const r of m[4].matchAll(/([a-zA-Z])(\d*)/g)) { const n = r[2] ? +r[2] : 1, k = SYM.indexOf(r[1]); px.fill(k ? pal[k - 1] ?? 0 : 0, i, i + n); i += n; }
    return i === w * h ? { w, h, px } : null;
  };
  /* the drawing as coloured square emoji, a line per row, scaled down to at most maxW squares across; every colour
     becomes the nearest of the nine squares there are */
  const SQUARES: [string, number[]][] = [['🟥', [221, 46, 68]], ['🟧', [244, 144, 12]], ['🟨', [253, 203, 88]], ['🟩', [120, 177, 89]], ['🟦', [60, 130, 240]], ['🟪', [150, 110, 230]], ['🟫', [193, 105, 79]], ['⬜', [236, 236, 244]], ['⬛', [30, 30, 36]]];
  const SQC = SQUARES.map((q) => q[1]);
  const emoji = (maxW: number) => {
    const { x0, y0, x1, y1 } = bbox(), w = x1 - x0 + 1, h = y1 - y0 + 1, f = Math.max(1, Math.ceil(w / maxW), Math.ceil(h / (maxW * 0.6)));
    const lines: string[] = [];
    for (let by = y0; by <= y1; by += f) {
      let line = '';
      for (let bx = x0; bx <= x1; bx += f) {
        const count = new Map<number, number>(); /* the most common colour in the block wins; empty only when it is all empty */
        for (let y = by; y < Math.min(by + f, y1 + 1); y++) for (let x = bx; x < Math.min(bx + f, x1 + 1); x++) { const v = grid[y * cols + x]; if (v) count.set(v, (count.get(v) || 0) + 1); }
        let best = 0, bn = 0; for (const [v, n] of count) if (n > bn) { bn = n; best = v; }
        line += best ? SQUARES[near(best, SQC)][0] : '⬛';
      }
      lines.push(line);
    }
    return lines.join('\n');
  };

  /* the drawing as a PNG: just the drawn part with a margin, each cell a 16px square on the page colour */
  const png = () => new Promise<Blob>((ok, no) => {
    let { x0, y0, x1, y1 } = bbox();
    x0 = Math.max(0, x0 - 3); y0 = Math.max(0, y0 - 3); x1 = Math.min(cols - 1, x1 + 3); y1 = Math.min(rows - 1, y1 + 3);
    const S = 18, out = document.createElement('canvas'), o = out.getContext('2d')!;
    out.width = (x1 - x0 + 1) * S; out.height = (y1 - y0 + 1) * S;
    o.fillStyle = PAL.paper; o.fillRect(0, 0, out.width, out.height);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const v = grid[y * cols + x];
      if (v) { o.fillStyle = `#${hexOf(v)}`; o.fillRect((x - x0) * S, (y - y0) * S, S - 2, S - 2); }
    }
    out.toBlob((b) => (b ? ok(b) : no(new Error('no image'))), 'image/png');
  });

  const f = document.querySelector<HTMLFormElement>('[data-form="drawing"]');
  if (f) {
    const btn = f.querySelector<HTMLButtonElement>('button[type="submit"]')!, state = f.querySelector<HTMLElement>('.fstate')!;
    const label = () => btn.querySelector('.lbl') || btn, fld = f.querySelector('.fld')!;
    f.addEventListener('input', () => { fld.classList.remove('bad'); state.textContent = ''; });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const contact = String(new FormData(f).get('contact') || '').trim();
      if (empty()) { state.textContent = 'Draw something first.'; host.classList.add('nudge'); setTimeout(() => host.classList.remove('nudge'), 600); return; }
      if (!validContact(contact)) { fld.classList.add('bad'); state.textContent = 'Add an email address or a phone number, so I know who drew it.'; return; }
      btn.disabled = true; label().textContent = 'Sending…'; state.textContent = '';
      try {
        /* the picture goes inside the email: emoji squares, and a link that opens the exact drawing on the site */
        const link = `${location.origin}${location.pathname}#draw=${encode()}`;
        await send('A drawing for bogdanflow.com', { 'Email or phone': contact, Drawing: emoji(40), 'Open it on the site': link }, contact);
        state.textContent = 'Got it, thank you! Keep an eye on the top of the site.'; dropsAt(btn, 9);
      } catch (err) {
        state.textContent = failText(err);
      } finally {
        btn.disabled = false; label().textContent = 'Send drawing';
      }
    });
  }

  /* opened from a link in an email (#draw=…): the drawing appears on the board, with a download button */
  const shared = decodeURIComponent(location.hash).match(/^#draw=(.+)$/);
  const dl = document.querySelector<HTMLButtonElement>('[data-act="download"]');
  dl?.addEventListener('click', async () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(await png()); a.download = 'drawing.png';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });

  layout();
  if (shared) {
    const d = decode(shared[1]);
    if (d) {
      const ox0 = Math.max(0, (cols - d.w) >> 1), oy0 = Math.max(0, (rows - d.h) >> 1);
      for (let y = 0; y < Math.min(d.h, rows); y++) for (let x = 0; x < Math.min(d.w, cols); x++) grid[(oy0 + y) * cols + ox0 + x] = d.px[y * d.w + x];
      refresh();
      if (dl) dl.hidden = false;
      requestAnimationFrame(() => host.scrollIntoView({ block: 'center' }));
    }
  }
  /* later shifts above the board (fonts, the project grid lining up) move it: line it up again after them */
  const later = () => requestAnimationFrame(() => requestAnimationFrame(layout));
  document.fonts?.ready.then(later); addEventListener('load', later);
  new ResizeObserver(layout).observe(host);
}
