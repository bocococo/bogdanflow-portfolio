/* The footer drawing board: draw on the page's own 9px grid in the site's colours, with three brush sizes, an
   eraser, undo and clear. The drawing goes out as a PNG with the visitor's email or phone (send.ts). */
import { PAL } from './util';
import { send, validContact, dropsAt } from './send';

const INKS = ['#146ef5', '#7b5cff', '#d97757', '#ff9a2e', '#f2eeff', '#8fb6ff']; /* the same order as the swatches in Base.astro */

export function initBoard() {
  const host = document.querySelector<HTMLElement>('[data-board]');
  const cv = host?.querySelector('canvas');
  if (!host || !cv) return;
  const ctx = cv.getContext('2d')!, C = 9, DPR = Math.min(devicePixelRatio || 1, 2);
  let cols = 0, rows = 0, ox = 0, oy = 0, grid: Uint8Array = new Uint8Array(0);
  let ink = 1, size = 1, erase = false, drawing = false, lx = 0, ly = 0;
  const undo: Uint8Array[] = [];

  /* the canvas fills the board; its cells start on a grid line of the page, and only whole cells are used */
  function layout() {
    const r = host!.getBoundingClientRect(), L = r.left + scrollX, T = r.top + scrollY;
    ox = (C - (L % C)) % C; oy = (C - (T % C)) % C;
    const nc = Math.max(1, Math.floor((r.width - ox) / C)), nr = Math.max(1, Math.floor((r.height - oy) / C));
    if (nc !== cols || nr !== rows) {
      const g = new Uint8Array(nc * nr); /* keep what is drawn when the board changes size */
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
      ctx.fillStyle = INKS[v - 1]; ctx.fillRect(ox + x * C, oy + y * C, C - 1, C - 1);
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
  document.querySelectorAll<HTMLElement>('[data-color]').forEach((b) => b.addEventListener('click', () => {
    ink = +b.dataset.color!; erase = false; eraser?.setAttribute('aria-pressed', 'false'); pressed('[data-color]', b);
  }));
  document.querySelectorAll<HTMLElement>('[data-size]').forEach((b) => b.addEventListener('click', () => { size = +b.dataset.size!; pressed('[data-size]', b); }));
  eraser?.addEventListener('click', () => { erase = !erase; eraser.setAttribute('aria-pressed', String(erase)); });
  document.querySelector('[data-act="undo"]')?.addEventListener('click', () => { const g = undo.pop(); if (g && g.length === grid.length) { grid = g; refresh(); } });
  document.querySelector('[data-act="clear"]')?.addEventListener('click', () => { if (empty()) return; snapshot(); grid.fill(0); refresh(); });

  /* the drawing as a PNG: just the drawn part with a margin, each cell a 16px square on the page colour */
  const png = () => new Promise<Blob>((ok, no) => {
    let x0 = cols, y0 = rows, x1 = -1, y1 = -1;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (grid[y * cols + x]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    x0 = Math.max(0, x0 - 3); y0 = Math.max(0, y0 - 3); x1 = Math.min(cols - 1, x1 + 3); y1 = Math.min(rows - 1, y1 + 3);
    const S = 18, out = document.createElement('canvas'), o = out.getContext('2d')!;
    out.width = (x1 - x0 + 1) * S; out.height = (y1 - y0 + 1) * S;
    o.fillStyle = PAL.paper; o.fillRect(0, 0, out.width, out.height);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const v = grid[y * cols + x];
      if (v) { o.fillStyle = INKS[v - 1]; o.fillRect((x - x0) * S, (y - y0) * S, S - 2, S - 2); }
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
        const r = await send('A drawing for bogdanflow.com', { contact, message: 'Drawn on the board at the bottom of bogdanflow.com.' }, await png());
        if (r === 'sent') { state.textContent = 'Got it, thank you! Keep an eye on the top of the site.'; dropsAt(btn, 9); }
        else state.textContent = 'Your mail app has opened, and the drawing has downloaded. Attach it and press send.';
      } catch {
        state.textContent = 'That didn’t go through. Please try again in a moment.';
      } finally {
        btn.disabled = false; label().textContent = 'Send drawing';
      }
    });
  }

  layout();
  /* later shifts above the board (fonts, the project grid lining up) move it: line it up again after them */
  const later = () => requestAnimationFrame(() => requestAnimationFrame(layout));
  document.fonts?.ready.then(later); addEventListener('load', later);
  new ResizeObserver(layout).observe(host);
}
