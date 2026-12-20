import { initField } from './field';
import { initReveal } from './reveal';
import { initButtons } from './buttons';
import { initCrumble } from './crumble';
import { initFlow } from './flow';
import { initSunflowers } from './sunflowers';
import { initDavid } from './david';
import { initPeonies } from './peonies';
import { initRules } from './rules';
import { initDuo } from './duo';
import { initSnap } from './snap';
import { initContact } from './contact';
import { initBoard } from './board';
import { initLane } from './lane';
import { initProjects } from './projects';
import { initCount } from './count';
import { initAwards } from './awards';
import { initStars } from './stars';
import { reduced } from './util';
import { CELL } from './grid';

initField();
initReveal();
initButtons();
initCrumble();
initFlow();
initSunflowers();
initDavid();
initPeonies();
initRules();
initDuo();
initSnap();
initContact();
initBoard();
initLane();
initProjects();
initCount();
initAwards();
initStars();

/* the project grid on the page's pixel grid: its top on a grid line and every row a whole number of cells tall,
   so the card edges fall on grid lines (widths and gaps are whole cells in global.css) */
const pg = document.querySelector<HTMLElement>('.pgrid');
if (pg) {
  const snap = () => {
    /* the name and the sector and year line share a row, inside the media (16px in from each side) and under it on hover:
       where both would not fit, the sector fades and the year stands alone (.tight0 inside, .tight under) */
    pg.querySelectorAll<HTMLElement>('.slide').forEach((sl) => {
      const t = sl.querySelector('.t'), m = sl.querySelector<HTMLElement>('.cmeta');
      if (!t || !m) return;
      const rg = document.createRange(); rg.selectNodeContents(t);
      const need = rg.getBoundingClientRect().width + m.offsetWidth + 12;
      sl.classList.toggle('tight', need > sl.clientWidth);
      sl.classList.toggle('tight0', need + 32 > sl.clientWidth);
    });
    pg.style.gridAutoRows = ''; pg.style.marginTop = '';
    const h = Math.max(...[...pg.children].map((s) => (s as HTMLElement).offsetHeight));
    pg.style.gridAutoRows = `${Math.ceil(h / CELL) * CELL}px`;
    const y = pg.getBoundingClientRect().top + scrollY; /* fractional, so the top lands exactly on a grid line */
    pg.style.marginTop = `${((CELL - (y % CELL)) % CELL).toFixed(2)}px`;
  };
  snap(); document.fonts?.ready.then(snap); addEventListener('load', snap); addEventListener('resize', snap);
}

/* "See the work" glides down to the projects instead of jumping; a wheel, touch or key stops the glide */
const more = document.querySelector<HTMLAnchorElement>('.hmore');
const goal = more && document.querySelector<HTMLElement>(more.hash);
if (more && goal) more.addEventListener('click', (e) => {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  const y0 = scrollY, d = goal.getBoundingClientRect().top;
  if (reduced() || Math.abs(d) < 2) { scrollTo(0, y0 + d); return; }
  const dur = Math.min(1700, 800 + Math.abs(d) * 0.6), t0 = performance.now();
  const ease = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
  let on = true;
  const stop = () => { on = false; ['wheel', 'touchstart', 'keydown'].forEach((n) => removeEventListener(n, stop)); };
  ['wheel', 'touchstart', 'keydown'].forEach((n) => addEventListener(n, stop, { passive: true }));
  const glide = (now: number) => {
    if (!on) return;
    const k = Math.min(1, (now - t0) / dur);
    scrollTo(0, y0 + d * ease(k));
    if (k < 1) requestAnimationFrame(glide); else stop();
  };
  requestAnimationFrame(glide);
});

/* for whoever opens the console */
console.log('%c Built to the pixel. %c\nEvery animation on this site is hand-written canvas code, no libraries.\nTry typing "flow" anywhere, or rest the cursor in a corner of the screen.',
  'background:#146ef5;color:#fff;font:600 14px monospace;padding:4px 8px', 'color:#d97757;font:12px monospace');

/* contact tab slides in once the hero header has scrolled away */
const tab = document.getElementById('toplink'), hero = document.getElementById('hero');
if (tab && hero) {
  const upd = () => tab.classList.toggle('show', scrollY > hero.offsetHeight * 0.55);
  addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); upd();
}

/* the monogram does a choppy flip every ten seconds */
const mark = document.querySelector('.mark');
if (mark && !reduced()) setInterval(() => { mark.classList.add('spin'); setTimeout(() => mark.classList.remove('spin'), 900); }, 10000);

/* videos only load and play while on screen */
const vids = [...document.querySelectorAll<HTMLVideoElement>('video[autoplay]')];
if (vids.length) {
  vids.forEach((v) => { v.muted = true; v.playsInline = true; v.removeAttribute('autoplay'); });
  if (!reduced()) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      const v = e.target as HTMLVideoElement;
      if (e.isIntersecting) v.play().catch(() => {}); else v.pause();
    }), { threshold: 0.15, rootMargin: '120px 0px' });
    vids.forEach((v) => io.observe(v));
  }
}
