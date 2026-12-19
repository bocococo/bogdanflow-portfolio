/* The awards, read by scrolling: the list runs down one side and the row at the middle of the screen is the one being
   read. Beside it stands a cup drawn in pixels that keeps the count: every award pours a little more into it, a band
   of colour for each project, and sends a star up into the arc above. With all twelve in, the cup turns gold, a light
   runs over it and it throws confetti. A click on the cup throws some more. */
import { fit, hash2, reduced } from './util';

const CUP = [
  '..ooooooooooooooooo..',
  'hhoiiiiiiiiiiiiiiiohh',
  'h.oiiiiiiiiiiiiiiio.h',
  'h.oiiiiiiiiiiiiiiio.h',
  'h.oiiiiiiiiiiiiiiio.h',
  'hhoiiiiiiiiiiiiiiiohh',
  '..oiiiiiiiiiiiiiiio..',
  '...oiiiiiiiiiiiiio...',
  '...oiiiiiiiiiiiiio...',
  '....oiiiiiiiiiiio....',
  '.....oiiiiiiiiio.....',
  '......oiiiiiiio......',
  '.......ooooooo.......',
  '.........sss.........',
  '.........sss.........',
  '.........sss.........',
  '........sssss........',
  '......bbbbbbbbb......',
  '.....bbbbbbbbbbb.....',
  '.....bbbbbbbbbbb.....',
];
const SW = 31, SH = 35, CX = 5, CY = 14; /* the scene in cells, and where the cup stands in it */
const COLORS = ['#146ef5', '#7b5cff', '#d97757'], LIGHT = ['#6aa5ff', '#a892ff', '#ef9d7c'];
const SHELL = { a: '#f2eeff', b: '#b9aee6', gold: '#ffc04d', goldB: '#e08a1e' }, GLASS = '#1a1136', DIM = '#2a2052';

type Bit = { x: number; y: number; vx: number; vy: number; c: string; t: number; life: number; to?: [number, number] };

export function initAwards() {
  const cv = document.getElementById('trophy') as HTMLCanvasElement | null;
  const rows = [...document.querySelectorAll<HTMLElement>('.aw li[data-aw]')];
  if (!cv || !rows.length) return;
  const view = cv.parentElement!, num = view.querySelector('.awcount b'), who = view.querySelector('.awcount em');
  const groups = (cv.dataset.groups || '').split(',').map(Number).filter(Boolean), N = rows.length, still = reduced();
  const groupOf = (i: number) => { let a = 0; for (let g = 0; g < groups.length; g++) { a += groups[g]; if (i < a) return g; } return groups.length - 1; };
  const st = fit(cv), ctx = st.ctx;

  /* the inside of the cup, from the bottom up; within a row in a scattered order, so the surface bubbles */
  const inside: [number, number][] = [];
  CUP.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'i') inside.push([x, y]); }));
  inside.sort((p, q) => q[1] - p[1] || hash2(p[0] + 1.7, p[1]) - hash2(q[0] + 1.7, q[1]));
  /* the stars: an arc over the cup, left to right */
  const stars = Array.from({ length: N }, (_, i) => {
    const a = (160 - (140 * i) / Math.max(1, N - 1)) * (Math.PI / 180);
    return [Math.round(15 + 13 * Math.cos(a)), Math.round(12.5 - 10.5 * Math.sin(a))];
  });
  const litAt = new Float64Array(N).fill(1e18);
  let n = 0, shown = 0, bits: Bit[] = [], goldAt = 1e18;

  const burst = (now: number, count: number, cols: string[]) => {
    for (let i = 0; i < count; i++) bits.push({ x: 15 + (Math.random() - 0.5) * 12, y: CY, vx: (Math.random() - 0.5) * 16, vy: -9 - Math.random() * 13, c: cols[i % cols.length], t: now, life: 900 + Math.random() * 500 });
  };

  function draw(now: number) {
    const W = st.w, H = st.h;
    if (!W) return;
    const u = Math.max(3, Math.floor(Math.min(W / SW, H / SH))), ox = Math.floor((W - SW * u) / 2), oy = Math.floor((H - SH * u) / 2);
    const cell = (x: number, y: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(ox + x * u, oy + y * u, u - 1, u - 1); };
    ctx.clearRect(0, 0, W, H);
    const total = inside.length, target = Math.round((total * n) / N);
    shown = still ? target : shown + (target - shown) * 0.08;
    if (Math.abs(target - shown) < 0.5) shown = target;
    const full = Math.round(shown), gold = now >= goldAt, tick = Math.floor(now / 260);

    /* the ground it stands on */
    for (let x = 3; x < SW - 3; x++) cell(x, CY + CUP.length, x % 2 ? DIM : '#1e1641');
    /* what is in the cup */
    const wet = new Set<number>();
    for (let k = 0; k < full; k++) wet.add(inside[k][1] * 64 + inside[k][0]);
    inside.forEach(([x, y], k) => {
      if (k >= full) { cell(CX + x, CY + y, GLASS); return; }
      const g = groupOf(Math.min(N - 1, Math.floor((k / total) * N)));
      const top = !wet.has((y - 1) * 64 + x); /* the surface: nothing poured above it yet */
      cell(CX + x, CY + y, top || (!still && hash2(x + tick * 0.31, y * 1.9) < 0.05) ? LIGHT[g % 3] : COLORS[g % 3]);
    });
    /* the cup itself: lit from the left; gold once it is full, with a light running over it */
    const sweep = gold && !still ? ((now - goldAt) / 55) % 90 : -99;
    CUP.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === '.' || ch === 'i') return;
      const shade = x > 12 || (ch === 'b' && y === CUP.length - 1);
      let c = gold ? (shade ? SHELL.goldB : SHELL.gold) : shade ? SHELL.b : SHELL.a;
      if (Math.abs(x + y * 0.7 - sweep) < 1.6) c = '#ffffff';
      cell(CX + x, CY + y, c);
    }));
    /* the stars */
    stars.forEach(([x, y], i) => {
      const age = now - litAt[i];
      if (age < 0) { cell(x, y, DIM); return; }
      const g = groupOf(i), big = (!still && age < 260) || (i === n - 1 && !still && Math.floor(now / 520) % 2 === 0);
      const c = gold ? SHELL.gold : COLORS[g % 3];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) cell(x + dx, y + dy, c);
      if (big) for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) cell(x + dx, y + dy, gold ? SHELL.goldB : LIGHT[g % 3]);
      cell(x, y, !still && hash2(i * 3.1 + tick * 0.53, 7.7) < 0.3 ? c : '#ffffff');
    });
    /* sparks on their way up to a star, and confetti falling back */
    bits = bits.filter((b) => now - b.t < b.life);
    for (const b of bits) {
      const age = now - b.t;
      if (age < 0) continue;
      if (b.to) { const p = age / b.life, e = 1 - (1 - p) ** 2; cell(Math.round(b.x + (b.to[0] - b.x) * e), Math.round(b.y + (b.to[1] - b.y) * e - Math.sin(p * Math.PI) * 3), b.c); }
      else { const s = age / 1000; cell(Math.round(b.x + b.vx * s), Math.round(b.y + b.vy * s + 26 * s * s), b.c); }
    }
  }

  /* how many awards have been read: the rows whose top has passed the reading line */
  const set = (m: number) => {
    if (m === n) return;
    const now = performance.now(), was = n;
    n = m;
    rows.forEach((li, i) => { li.classList.toggle('on', i === n - 1); li.classList.toggle('past', i < n - 1); });
    if (num) num.textContent = String(n).padStart(2, '0');
    if (who) who.textContent = n ? rows[n - 1].closest('.awc')?.querySelector('.awn em')?.textContent || '' : '';
    for (let i = 0; i < N; i++) {
      if (i >= n) litAt[i] = 1e18;
      else if (i >= was) {
        const wait = still ? 0 : (i - was) * 70, fly = still ? 0 : 420; /* a spark leaves the cup and lights the star when it gets there */
        litAt[i] = now + wait + fly;
        if (!still) bits.push({ x: 15, y: CY - 1, vx: 0, vy: 0, c: LIGHT[groupOf(i) % 3], t: now + wait, life: fly, to: stars[i] as [number, number] });
      }
    }
    if (n > was && !still) burst(now, 6, [COLORS[groupOf(n - 1) % 3], LIGHT[groupOf(n - 1) % 3], '#ffffff']);
    if (n === N) { goldAt = now + (still ? 0 : 500); if (!still) setTimeout(() => n === N && burst(performance.now(), 46, [...COLORS, SHELL.gold, '#ffffff']), 500); }
    else goldAt = 1e18;
    if (still) draw(now);
  };
  /* the reading line. On a wide screen the cup stays beside the list for as long as the list is taller than it, so
     the line travels down the cup's height as the list goes by: the first row is read near the top, the last near the
     bottom, and the cup is whole in view for all of them. On a narrow screen the cup sits above and the line is a
     little under it. */
  const narrow = matchMedia('(max-width: 900px)'), list = rows[0].closest<HTMLElement>('.aw')!;
  const read = () => {
    const vr = view.getBoundingClientRect(), lr = list.getBoundingClientRect(), rh = rows[0].offsetHeight;
    const t = Math.max(0, Math.min(1, (vr.top - lr.top) / Math.max(1, lr.height - vr.height)));
    const line = narrow.matches ? vr.bottom + (innerHeight - vr.bottom) * 0.42 : Math.min(innerHeight * 0.82, vr.top + rh * 1.6 + (vr.height - rh * 1.6) * t);
    let m = 0;
    /* nothing is poured before the whole cup is on the screen to be seen */
    if (narrow.matches || vr.bottom <= innerHeight + 4) for (let i = 0; i < N; i++) if (rows[i].getBoundingClientRect().top <= line) m = i + 1;
    set(m);
  };
  let queued = 0;
  const soon = () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; read(); }); };
  addEventListener('scroll', soon, { passive: true }); addEventListener('resize', soon);
  read();
  cv.addEventListener('pointerdown', () => { if (!still) burst(performance.now(), 24, [...COLORS, '#ffffff', SHELL.gold]); });

  if (still) { new ResizeObserver(() => draw(performance.now())).observe(cv); return; }
  const loop = (now: number) => { if (st.on && st.w && !document.hidden) draw(now); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
