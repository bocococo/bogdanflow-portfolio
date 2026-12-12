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

/* the project grid on the page's pixel grid: its top on a grid line and every row a whole number of cells tall,
   so the card edges fall on grid lines (widths and gaps are whole cells in global.css) */
const pg = document.querySelector<HTMLElement>('.pgrid');
if (pg) {
  const snap = () => {
    pg.style.gridAutoRows = ''; pg.style.marginTop = '';
    const h = Math.max(...[...pg.children].map((s) => (s as HTMLElement).offsetHeight));
    pg.style.gridAutoRows = `${Math.ceil(h / CELL) * CELL}px`;
    const y = pg.getBoundingClientRect().top + scrollY; /* fractional, so the top lands exactly on a grid line */
    pg.style.marginTop = `${((CELL - (y % CELL)) % CELL).toFixed(2)}px`;
  };
  snap(); document.fonts?.ready.then(snap); addEventListener('load', snap); addEventListener('resize', snap);
}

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
