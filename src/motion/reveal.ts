/* Stepped scroll reveals, and line-by-line reveal of the lead paragraph. */
import { reduced } from './util';

export function initReveal() {
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in'); io.unobserve(e.target);
  }), { threshold: 0.1, rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll<HTMLElement>('.reveal').forEach((el) => {
    /* stagger siblings so the headline leads and the content follows */
    let i = 0, s = el.previousElementSibling;
    while (s) { if (s.classList.contains('reveal')) i++; s = s.previousElementSibling; }
    if (i) {
      el.style.transitionDelay = `${i * 0.12}s`;
      el.addEventListener('transitionend', () => { el.style.transitionDelay = ''; }, { once: true });
    }
    io.observe(el);
  });

  document.querySelectorAll<HTMLElement>('.lead').forEach((lead) => {
    if (reduced()) { lead.classList.add('ready'); return; }
    const text = lead.textContent!.trim().replace(/\s+/g, ' ');
    let shown = false;
    const split = () => {
      if (!lead.clientWidth) return false;
      lead.textContent = '';
      const words = text.split(' ').map((w) => { const s = document.createElement('span'); s.textContent = w + ' '; lead.appendChild(s); return s; });
      const lines: HTMLElement[][] = [];
      let top = -1e9; /* far from any real offset, so the first word always opens the first line */
      words.forEach((s) => { if (Math.abs(s.offsetTop - top) > 2) { lines.push([]); top = s.offsetTop; } lines[lines.length - 1].push(s); });
      lead.textContent = '';
      lines.forEach((arr, i) => {
        const ln = document.createElement('span'); ln.className = 'ln';
        const inner = document.createElement('span'); inner.style.transitionDelay = `${i * 0.1}s`;
        inner.textContent = arr.map((s) => s.textContent).join('');
        ln.appendChild(inner); lead.appendChild(ln);
      });
      lead.setAttribute('aria-label', text);
      lead.classList.add('ready');
      if (shown) lead.classList.add('in');
      return true;
    };
    const start = () => {
      if (!split()) { requestAnimationFrame(start); return; }
      new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { shown = true; requestAnimationFrame(() => lead.classList.add('in')); } })).observe(lead);
      let rt = 0, lw = lead.clientWidth;
      addEventListener('resize', () => { clearTimeout(rt); rt = window.setTimeout(() => { if (lead.clientWidth !== lw) { lw = lead.clientWidth; split(); } }, 200); });
    };
    (document.fonts?.ready ?? Promise.resolve()).then(start);
  });

  /* stepped count-up for the big award number */
  document.querySelectorAll<HTMLElement>('[data-count]').forEach((el) => {
    const n = +el.dataset.count!;
    if (reduced() || !n) return;
    el.textContent = '00';
    new IntersectionObserver((es, o) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      o.disconnect();
      let i = 0;
      const id = setInterval(() => { i++; el.textContent = String(i).padStart(2, '0'); if (i >= n) clearInterval(id); }, 70);
    }), { threshold: 0.6 }).observe(el);
  });
}
