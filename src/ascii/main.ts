/* The ASCII version's entry. For now it keeps the page's other modules from the pixel version (src/motion/main.ts)
   and replaces the hero: the layout has no #field canvas, so the pixel field (Starry Night, grid, trail) stays off.
   The other graphics move over to text one by one, each replacing its pixel module here. */
import '../motion/main';
import { initHero } from './hero';

initHero();
