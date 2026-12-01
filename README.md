# Bogdan Flow — portfolio

Static portfolio built with [Astro](https://astro.build). No UI framework and no animation libraries:
every animation is hand-written TypeScript on Canvas 2D.

## Run it

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # static site in dist/
```

## Edit content

Everything you would normally change lives in one file: `src/data/site.ts`
(contact details, projects, awards, testimonials, process steps, toolbox).

- A new project: add an entry to `projects` and put its media in `public/media/<slug>/`
  (`card.mp4` + `card.webp` for the carousel, `01.mp4`/`01.webp` … for the project page; `clips` is how many).
- Page copy that is not data (hero, about, section headings) is in `src/pages/index.astro`.
- The contact block and footer are in `src/layouts/Base.astro`.

## Themes

Dark is the default; the pixel sun/moon button (bottom-left) switches to light and the choice is remembered. A link can force one: `?theme=light` or `?theme=dark`. Both themes are one block of tokens each in `src/styles/global.css` (`:root` and `:root[data-theme='dark']`).

## Design system

`src/styles/global.css` — tokens at the top. Layout spacing is in multiples of a 14px cell,
canvases draw on a 9px pixel. The five signal colours (`--c1` … `--sig`) are only used in pixels,
buttons and tags; change them there; the canvases read the same tokens through `PAL` in `src/motion/util.ts`.

## Motion modules (`src/motion`)

| File | What it does |
|---|---|
| `field.ts` | Fixed full-page canvas: an aerial beach under the hero (waves roll in, break and run up the sand; hovering parts the scene around the cursor, like the process visual), cursor heat trail, selection frame + size badge on headlines, idle terminal caret, press-and-hold shockwave, pixel marquee above the CTA, star in the awards section. Type `flow` anywhere. |
| `reveal.ts` | Stepped scroll reveals, line-by-line lead paragraph, award count-up. |
| `carousel.ts` | Drag carousels with momentum, rubber-band ends, arrows, keyboard focus. |
| `crumble.ts` | Hovered video crumbles into pixels at the corners. |
| `flow.ts` | Process visual: Van Gogh's Starry Night (`starry-data.ts`) in its own colours. Each step frames a different part of the painting, the cursor parts the pixels, and a click adds a star. |
| `duo.ts` | The two pixel characters. |
| `life.ts` | Footer: Conway's Game of Life you can draw into. |
| `buttons.ts` | Pixel flicker on button hover. |
| `font.ts` | The 3x5 pixel font used by the canvases. |

All of it respects `prefers-reduced-motion`, pauses off-screen, and the page is fully readable without JavaScript.
