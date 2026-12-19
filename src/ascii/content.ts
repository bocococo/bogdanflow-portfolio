/* What the graphics are written in: real words from the site, so a picture read up close says something. Every word
   here comes from the site's own copy and data (site.ts and the page); nothing is invented. A tone of a picture is
   written as one of these words repeated along the row, so an even area reads as a word and the image is made by which
   word (how much ink its letters carry), its colour and its brightness. page.ts measures the words in the face and
   picks the ones that step most evenly from light to dense. */
import { site } from '../data/site';

export const TONE_WORDS = [
  ...site.name.split(' '), 'pixel', 'flow', 'built', 'Webflow', 'Claude', 'Astro', 'Xano', 'Spline', 'Figma', 'code',
  'web', 'apps', 'design', 'senior', 'developer', 'clients', 'awards', 'years', 'read', 'build', 'animate', 'hand',
  'over', 'Muko', 'OGGO', 'Dima', 'Agro', 'Drony', 'craft', 'sites', 'motion',
  'BOGDAN', 'FLOW', 'PIXEL', 'BUILT', 'WEBFLOW', 'CLAUDE', 'BUILD', 'MUKO', 'AWARDS', '200', '10', '12',
];

/** The share of symbols among the visible characters of a string (the brief allows about 5%). */
export const symbolShare = (s: string) => {
  const vis = [...s].filter((c) => c !== ' ');
  return vis.filter((c) => '/.:+=<>{}()'.includes(c)).length / vis.length;
};
