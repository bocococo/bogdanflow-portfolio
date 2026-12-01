import { initField } from './field';
import { initReveal } from './reveal';
import { initCarousels } from './carousel';
import { initButtons } from './buttons';
import { initCrumble } from './crumble';
import { initFlow } from './flow';
import { initDuo } from './duo';
import { initLife } from './life';
import { reduced, refreshPal } from './util';

initField();
initReveal();
initCarousels();
initButtons();
initCrumble();
initFlow();
initDuo();
initLife();

/* light / dark switch: remembered per visitor */
const themeBtn = document.getElementById('theme');
themeBtn?.addEventListener('click', () => {
  const d = document.documentElement, next = d.dataset.theme === 'dark' ? 'light' : 'dark';
  d.dataset.theme = next;
  try { localStorage.setItem('theme', next); } catch { /* private mode */ }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'light' ? '#EEF1FB' : '#070B24');
  refreshPal();
});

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
