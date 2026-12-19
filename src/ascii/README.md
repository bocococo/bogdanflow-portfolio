# ASCII verzija (/ascii)

Ista stranica i isti tekstovi kao glavna verzija, ali je sve osim teksta ispisano slovima: grafike, slike projekata,
videi, ikone, dugmad i linije. Sva slova su iste veličine i stoje na jednoj mreži koja se skrola sa stranicom.

## Kako radi
- Pikselna verzija (`src/motion`) radi ispod, nevidljiva.
- `page.ts` svaki frejm smanji sve što je na ekranu u malu sliku: jedan piksel je jedna ćelija slova.
- Svaku ćeliju piše riječju sa sajta, po tonu:
  - tamni tonovi dobijaju lagane riječi (`craft`, `pixel`, `read`);
  - svijetli tonovi dobijaju guste riječi (`WEBFLOW`, `BOGDAN`).
- Boja je boja grafike, a svjetlina je providnost slova.
- Ćelija se mijenja samo kad joj se promijeni ton.
- Ćelije ispod teksta ostaju prazne, pa se tekst uvijek čita.
- Pod kursorom se slova razmaknu, pređu u velika slova i posvijetle, pa se vrate.
- Fotografija ili video projekta pod kursorom se izoštri u pravu sliku.

## Gdje se podešava (vrh `src/ascii/page.ts`)
| Šta | Konstanta |
|---|---|
| veličina slova, prored, debljina | `CELL` (fs 9 px, lh 1, weight 560) |
| broj tonova (riječi) | `BANDS` |
| koja svjetlina je najtamniji/najsvjetliji ton | `TONE` |
| providnost slova od tamnog do svijetlog | `ALPHA` |
| talasasto polje u pozadini | `FIELD` (boja, jačina, brzina, gustina) |
| kursor (radijus, razmak, okret) | `CURSOR` |
| riječi za tonove | `TONE_WORDS` u `src/ascii/content.ts` |
| prelazi između sekcija (trajanje, rasipanje, daljina, miješanje slova) | `SCATTER` |
| 3D prsten (veličina, brzina okretanja, nagib prema kursoru, svjetlo) | `RING` u `src/ascii/shape.ts` |

## Popis i status
| Grafika | Status |
|---|---|
| Starry Night u heroju, mreža stranice, trag kursora (#field) | slova |
| Kartice projekata (videi) | slova, izoštravanje na hover |
| David, Kosovski božuri, Hokusaijev talas, Suncokreti | slova |
| Webflow i Claude maskote, ikone usluga, logo | slova |
| Dugmad i hover talas na njima | slova |
| Linije između redova, polja forme, footer | linije od slova |
| Brojači | tekst (HTML), kao i ostali tekst |
| Svjedočanstva (kartice i avatari) | slova |
| Ploča za crtanje | slova |
| Paneli projekata (dialog) | poseban sloj slova unutar panela |
| 3D prsten u sekciji Recognition | novo: slova po gustini i svjetlu, boje sajta |
| Prelazi između sekcija | novo: slova se raspu i skupe kad sekcija uđe u ekran |
