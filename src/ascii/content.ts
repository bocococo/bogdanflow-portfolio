/* What the graphics are written in: real words from the site, so a picture read up close says something. Every string
   here comes from the site's own copy and data (site.ts, the page, the code); nothing is invented. Commas, dashes and
   other marks the character set leaves out are dropped or turned into full stops, and each stream keeps its symbols
   under about 5% of its visible characters. */
import { site, projects } from '../data/site';

/* the hero: who, and what he does (the hero line, the subline, the services and the process) */
export const HERO_TEXT = [
  site.name, 'Built to the pixel.',
  'Senior web developer.', 'Ten years in the craft and over 200 clients.',
  'I build websites in Webflow and apps in code with Claude.', 'Delivered exactly as designed.',
  'Webflow development', 'Vibe coding with Claude', 'Web apps', 'Design when needed',
  'Read', 'Build', 'Animate', 'Hand over',
  '10+ years', '200+ clients', '12 awards',
].join('  ') + '  ';

/* behind it, small: the site's own code, as written in src/motion (identifiers and the constants the pictures are built on) */
export const CODE_TEXT = [
  'export const CELL = 7', 'function initField', 'const SPIN = 1.3', 'requestAnimationFrame', 'getContext 2d',
  'const BRUSH = 13', 'IntersectionObserver', 'devicePixelRatio', 'fillRect', 'hello world', 'while true paint',
  '200 ok', 'git commit', 'initReveal', 'initButtons', 'initFlow', 'initSunflowers', 'initDavid', 'initPeonies',
  'initProjects', 'initCount', 'ResizeObserver', 'drawImage', 'document fonts ready',
].join('  ') + '  ';

/* the big words on the stars: the figures and tools the site names, and the monogram on the moon */
export const STAR_WORDS = ['10+', '200+', '12', 'Webflow', 'Claude', 'Astro', ...projects.map((p) => p.year), 'Xano', 'Spline', 'Figma'];
export const MOON_WORD = 'BF';

/** The share of symbols among the visible characters of a string (the brief allows about 5%). */
export const symbolShare = (s: string) => {
  const vis = [...s].filter((c) => c !== ' ');
  return vis.filter((c) => '/.:+=<>{}()'.includes(c)).length / vis.length;
};
