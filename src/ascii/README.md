# ASCII verzija sajta

Zasebna verzija na `/ascii/`. Sve što je u glavnoj verziji nacrtano pikselima ovdje se crta slovima i ciframa.
Glavna verzija (`/`) se ne dira: ASCII ima svoj layout (`src/layouts/AsciiBase.astro`), stranicu
(`src/pages/ascii/index.astro`), stilove (`src/styles/ascii.css`) i kod (`src/ascii/`).

## Gdje se šta podešava

| Šta | Gdje |
| --- | --- |
| Veličina slova u heroju | `src/ascii/hero.ts`, `MAIN.fs` (sad širina slike / 118, između 10 i 14 px) i `MAIN.lh` (prored) |
| Sloj koda iza slike | `BACK` (veličina, debljina, providnost) |
| Riječi na zvijezdama | `FRONT` (debljina, providnost) |
| Brzina toka neba | `FLOW.speed` (px u sekundi), `FLOW.spread` (razlika među redovima) |
| Kursor | `PUSH` (`push` razmicanje, `swirl` okretanje, `hole` rupa u sredini) |
| Paralaksa slojeva | `PARALLAX` |
| Boje | `NIGHT` = boje slike iz pikselne verzije (`STARRY_COLORS`), `UP` = boja pod kursorom, `ALPHA` = jačina po boji |
| Ton (debljina slova) | `WEIGHTS` i `CUT`: koja klasa slike ide kojom debljinom (300 tamno, 500 srednje, 800 svijetlo) |
| Koliko često se red osvježava | `REFRESH` (sekunde; treperenje zvijezda i tok boja) |
| Skup znakova | `src/ascii/engine.ts`: `LETTERS`, `DIGITS`, `SYMBOLS` |
| Tekstovi u grafikama | `src/ascii/content.ts` (samo stvarni tekstovi sa sajta) |

## Popis grafika i status

| Grafika | Gdje | Status |
| --- | --- | --- |
| Starry Night (hero) | `#hero` | Gotovo: tri sloja (kod, slika od hero teksta, riječi na zvijezdama), tok neba, treperenje, kursor |
| Mreža 7 px preko stranice | `#field` | Čeka potvrdu (postaće valovito polje slova) |
| Trag kursora | field.ts | Čeka potvrdu |
| Vatromet na klik, FLOW pečat | field.ts | Čeka potvrdu |
| Okvir selekcije (404) | field.ts | Čeka potvrdu |
| Zvijezda u Awards | `#awards` | Čeka potvrdu |
| Tajne poruke i peeks | secrets.ts | Čeka potvrdu |
| Veliki talas | `#process` | Čeka potvrdu |
| Suncokreti | `#contact` | Čeka potvrdu |
| David | `#about` | Čeka potvrdu |
| Božuri | `#about` | Čeka potvrdu |
| Webflow i Clawd maskote | `#build` | Čeka potvrdu |
| Tabla za crtanje | footer | Čeka potvrdu |
| Talas na dugmadima | `.btn`, `.toplink` | Čeka potvrdu |
| Kartice preporuka | lane.ts | Čeka potvrdu |
| Slike projekata (dither maska) | `.pxg` | Čeka potvrdu (slike od imena i podataka projekta, izoštravanje na hover) |
| Rotirajući 3D oblik | novo | Čeka potvrdu (tunel od slova, osvijetljen) |
| Prelazi između sekcija | novo | Čeka potvrdu (slova se rasipaju i slažu) |
| Stepenasti uglovi, tačkaste linije, ikone usluga, strelice, `.spark` | CSS/SVG | Čeka potvrdu |

Dok se ne potvrdi hero, ostale sekcije u ASCII verziji koriste pikselne module glavne verzije.
Mreža preko cijele stranice i trag kursora tamo još nisu uključeni.
