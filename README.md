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

## Heading font

Headings use Cabinet Grotesk (Indian Type Foundry), loaded from Fontshare under the ITF Free Font License;
body text is Geist. To try another face, build with `PUBLIC_DISPLAY=clash` (Clash Display), `PUBLIC_DISPLAY=geist`
(no separate heading face), or add a self-hosted WOFF2 to `public/fonts/` and an entry in `src/layouts/Base.astro`.

## Design system

`src/styles/global.css` — tokens at the top. Layout spacing is in multiples of a 14px cell,
canvases draw on a 9px pixel. The five signal colours (`--c1` … `--sig`) are only used in pixels,
buttons and tags; change them there; the canvases read the same tokens through `PAL` in `src/motion/util.ts`.

## Motion modules (`src/motion`)

| File | What it does |
|---|---|
| `field.ts` | Fixed full-page canvas: Van Gogh's Starry Night under the hero, in the site colours (the sky drifts, stars pulse, hovering parts the scene around the cursor), cursor heat trail, selection frame + size badge on headlines, idle terminal caret, press-and-hold shockwave, pixel marquee above the CTA, star in the awards section. Type `flow` anywhere. |
| `reveal.ts` | Stepped scroll reveals, line-by-line lead paragraph, award count-up. |
| `carousel.ts` | Drag carousels with momentum, rubber-band ends, arrows, keyboard focus. |
| `crumble.ts` | Hovered video crumbles into pixels at the corners. |
| `flow.ts` | Process visual: Hokusai's Great Wave (`wave-data.ts`) in the site colours. The sea heaves, the cursor parts the pixels, and hovering a step keeps its quarter lit. |
| `duo.ts` | The two pixel characters. |
| `projects.ts` | Project grid hover: the other cards pixelate in steps through SVG filters (`#px1`-`#px4` in `Base.astro`). |
| `life.ts` | Footer: Conway's Game of Life you can draw into. |
| `buttons.ts` | Pixel flicker on button hover. |
| `font.ts` | The 3x5 pixel font used by the canvases. |

All of it respects `prefers-reduced-motion`, pauses off-screen, and the page is fully readable without JavaScript.
