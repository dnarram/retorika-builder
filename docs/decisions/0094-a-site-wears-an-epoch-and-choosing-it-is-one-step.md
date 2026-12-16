# 0094 — A site wears an época, and choosing it is one step

**Status:** proposed · **Date:** 2026-12-16 · **Decided by:** David, 15 de diciembre de 2026, planning sprint
45 from the CEO's brief («diseños modernos, clásicos, retros»): his answer 5 (*three épocas — moderna,
clásica y retro; lo de hoy es «Sin época»*), his answer 8 (*el acento: las épocas, sus ornamentos*), his
answer 9 (*«sin morado» en las definiciones de las épocas; Lavanda se queda*), his notes 1 and 2 on approving
(*cada época dibujada dos veces y en versión atrevida, costada; la decisión b abierta hasta elegir; «Moderna»
no se mueve menos que hoy sin su decisión*) and defaults *a* to *g* of the plan; **and his written choice of
16 de diciembre de 2026**, made after the page of día 1 (`docs/design/review/2026-12-las-epocas/`): *the three;
the prudent versions with the bold ones' free pieces; decision b1 with the sentence; Moderna in «Grafito»*.
· **Recorded by development, with the standing note that development does not sign.** · **Relates to:**
[ADR 0075](0075-the-palette-keeps-its-origin-and-the-label-is-computed.md) (the origin, and a label computed
rather than stored), [ADR 0074](0074-the-fill-keeps-the-brands-colour-and-the-text-takes-its-sibling.md) (the
accent, which no rule read; its note of today), [ADR 0062](0062-the-published-site-moves-just-enough-without-a-byte-of-script.md)
(the closed list of what a page moves, which día 8 widens per época), [ADR 0046](0046-the-gallery-ships-the-faces-so-the-letter-can-be-named.md)
(the gallery's families, two of which Retro wears) · **Touches:** `packages/schema` (**1.29.0**, migration
`0030`), `packages/tokens`, `packages/generator` (a test only); the renderer's half is día 8 and the panel's
día 9. **No published byte moves**: the 35 goldens pass unregenerated.

## Context

The CEO asked for designs «modernos, clásicos, retros». Until today a site's look was its 19 tokens —
colours, letters, sizes, spaces, radii — chosen one family at a time in «Estilo», and nothing drew anything a
token could not say: no ornament, and the same motion and shapes on every site. Día 1 drew three épocas on two
real sites, each twice (its palette and the logo's), each prudent and bold, with every pair and every ornament
measured, and set out three ways an época could relate to the colours and the letter (*b1*, *b2*, *b3*). David
chose on 16 December 2026.

## The decision

### 1. An época is an id in the document, from a closed list

`epoch?: { id: "moderna" | "clasica" | "retro" }`, beside the theme (`packages/schema/src/epochs.ts`). **Absent
is «Sin época»**, the ordinary state. An id the list does not have is refused at parse: a document never names
an época no code can draw. (The plan said «invariantes: una id conocida»; a closed enum in the schema is that
rule at the gate every document passes, so no invariant is added beside it.)

### 2. Choosing one is one step, and brings colours, letter and scale (decision *b1*)

`setEpoch(doc, id, theme, origin)` writes the id and the theme the época brings together, so one «Deshacer»
takes both back. The theme is built by `withEpoch` (`packages/tokens/src/epochs.ts`) — the época's palette, its
type pair or gallery families, its scale, as ordinary tokens — and goes through `setTheme`, which refuses an
incomplete one. The palette's origin is written too (`epochOrigin`), so the panel names where the colours came
from. What each writes:

| Época | Palette | Letter | Scale | Accent on its surface |
|---|---|---|---|---|
| Moderna | «Grafito» (dark) | «Moderna y neutra» (Inter) | «Compacta y nítida» | 8.25:1 |
| Clásica | «Vino tinto» | «Clásica y seria» (EB Garamond) | «Equilibrada y suave» | 4.78:1 |
| Retro | «Terracota cálida» | Rokkitt over Karla, from the gallery | «Amplia y redondeada» | 4.96:1 |

Each clears what every palette clears — the eight `CONTRAST_PAIRS` at 4.5:1 and the glass bar's four; the lowest
text pair is Moderna's muted at 6.91 — and **no colour of any is purple** (answer 9): the test reads every hue,
and holds Lavanda, which stays in the panel, purple by the same rule.

### 3. «Sin época» takes the ornaments and keeps the colours and the letter

`clearEpoch` removes the id. The theme stays as the época left it — it is the site's tokens now — and what the id
alone drew goes: the shape, the ornaments, the motion. **The panel says so under the card** (David's «con la
frase»), on día 9. Restoring the colours from before (*b2*) was costed at half a day and not chosen.

### 4. The época stays when the palette or the letter change (decision *c*)

`setTheme` leaves `epoch` alone, so choosing «Mostaza» on a Clásica site keeps the Clásica's shapes and ornaments
over Mostaza's colours. The label is computed, never stored (`epochLabel`, on `paletteLabel` — ADR 0075's rule):
«Sin época», or the época with what its colours are now and whether its tokens are still its own
(`identifyEpoch`), which día 9 words as «Época clásica · paleta Mostaza».

### 5. The generator never picks one (decision *d*)

Every site is born «Sin época»; a test walks the eleven sectors and the three compositions. A new site does not
change its look without somebody choosing.

### 6. What an época draws beyond the theme is the renderer's (development's call, for David's veto)

The plan listed `shape`, `ornament` and `motion` as fields of `EPOCHS` in `packages/tokens`. They are not there:
the renderer draws them and **cannot import that package** (its dependency allowlist stops at the schema and the
catalog), and what it draws is CSS. So the id is the one thing the schema holds, `packages/tokens` holds the theme
half, and the renderer will hold the drawing half keyed by the same id (día 8). The versions David chose: **the
prudent ones with the bold ones' free pieces** — Moderna's corners at 2 px, its rule under the headings and its
headings in capitals with tracking, and today's motion whole; Clásica's small radius, its fleuron between
sections in place of the double line, its rule under the cover's headline, its italic line and its small capitals;
Retro's large radius, its band under the cover and its dotted separators. No diagonal bands, no textures, no motion
of its own, no flat shadow.

## What this does not decide

- **How each ornament is drawn**, and the motion per época (ADR 0062's list): día 8, with fixtures and goldens —
  the note below.
- **The cards in «Estilo»**, their preview and the sentence under «Sin época»: día 9.
- **Épocas beyond three**, or an época the owner makes: not asked.

## What changes in a saved site, counted

**Nothing, by construction.** The field is optional and new; `up` seals and moves nothing; the generator never
writes it; and no code before 1.29.0 could. **Corpus: 0 of 35** — the 35 goldens pass without being regenerated.
**Accounts: must be 0**, by a read-only query David runs in Supabase:

```sql
select count(*) from public.sites where document ? 'epoch';
```

`down` to 1.28.0 drops the id and keeps the theme: lossy, and only of what the id drew.

## Consequences

- `packages/schema`: `EPOCH_IDS` and `epochSchema` (`epochs.ts`), the optional `epoch` on the document,
  `setEpoch` and `clearEpoch` (`setEpoch.ts`), version 1.29.0, migration `0030` with its round-trip, the snapshot.
- `packages/tokens`: `EPOCHS`, `epochById`, `withEpoch`, `epochOrigin`, `identifyEpoch`, `epochLabel`, the three
  names in `es.json`; the tests of each época's theme, its pairs, its accent and its hues.
- `packages/generator`: a test that it never writes an época.
- A note in ADR 0074 (the accent).

## Note — sprint 45 día 8: how each ornament is drawn, measured where it is drawn (16 December 2026)

The renderer draws the half only the id says (`packages/renderer/src/epochs.ts`, `epochCss`), placed in `buildCss`
after the rules it reshapes and before every rule an owner wrote on one element — so a radius set by hand on one
photograph still wins. **`[]` for a document without an época**: the 35 goldens of before pass unregenerated, and a
test asserts that no document without one gains a byte. The same block in both targets, because nothing in it moves.

| Época | Shape | Letter | Ornaments |
|---|---|---|---|
| Moderna | 2 px corners on the button, the header's button, the photographs and the panel | headings in capitals, tracked 0.08 em; the cover's at 88 % so its capitals keep their line | a 48 × 2 px rule under every heading |
| Clásica | the scale's small radius on the same | the cover's line in italic; small capitals on the titles | a 72 × 1 px fillet under the cover's headline; a 28 px four-pointed flower opening every section after the first |
| Retro | the generous scale's own radii and the pill | no negative tracking on the headings | a 12 px band under the first cover; a 4 px dotted line, up to 320 px, opening every section but the one after the cover |

Every ornament is a pseudo-element with `content: ""` — a shape, never a word — and a section's is its `::after`,
because its `::before` is a motif's veil (ADR 0081). **No motion of its own**: ADR 0062's list does not grow (its note
of today). `radius.md`, which the plan expected «por fin leído», stays unread: the drawings David chose use 2 px, the
small radius and the scale's own, and none was invented to read it.

**Measured in Chromium** (`epochs.browser.test.ts`) on three fixtures — `capas` on one page, dressed in each: a
hand-designed cover over a background with motifs, its headline on a layer over the photograph, then two catalog
sections, so every ornament is drawn once at least. At 320 and 1280: axe, no sideways scroll, and every ornament
found in the browser by the DevTools protocol's box model of the pseudo-element itself — **counted** (written by hand
per época), **clear** of every line of text and every control, and **legible at 3:1** (WCAG's floor for what is not
text) on what lies under it: the surface, a layer's panel, or the veil composited over the motif's darkest and
lightest pixels. The words over the motif, which axe cannot measure, are measured by the same arithmetic at 4.5. Two
findings, and **two calls of development's, for David's veto**:

1. **The veil holds the ornaments too.** Clásica's fillet read **2.97** on `capas`'s motif under the veil the words
   alone asked for. `veilFor` now takes, on a site that wears an época, the ornaments' colour, held at 3:1: Clásica's
   veil there goes from 76 to 77 hundredths; Moderna's and Retro's accents already cleared, so theirs stay. The editor's
   preview of a background and its note ask the same question (`veilColoursOf(theme, epoch)`), so the panel shows the
   page's veil. A site without an época passes no ornament and keeps the veil it had.
2. **The ornaments take the primary where the accent cannot be seen.** Decision *c* keeps an época over any palette,
   and three palettes' accents do not clear 3:1 on their own surface: «Coral y arena» 2.64, «Mostaza» 2.84 — this ADR's
   own example — and «Océano» 2.01. `ornamentKey` (in the schema, where the renderer and the editor both read it) draws
   them in the accent where it clears 3:1 and in the primary, which every theme proves at 4.5 there, where it does not.

**What it costs.** Of our own bytes, gzipped, the época adds 71 B (Moderna), 307 B (Clásica, the flower's mask) and
100 B (Retro) to the fixtures' page; `size` puts each fixture at 6.6–6.9 KB of ours against 20. Lighthouse over the
sample site, the median of three: undressed 99 · 100 · 100 · 100 with LCP 1.80 s; **the same site in Retro** — the
heaviest in faces, 60.7 KB against 52.3 — 99 · 100 · 100 · 100 with LCP 1.80 s.

**What changes in a saved site, counted.** Nothing: an época is drawn only for a document that wears one, the 35
goldens of before are identical, and the accounts must count 0 by the query above, which no editor path could yet
change — the cards in «Estilo» are día 9.

## Note — sprint 45 día 9: the cards in «Estilo», and a selector the canvas broke (16 December 2026)

**«Época» stands first in «Estilo», above the palettes** (`EpochCards.tsx`): four cards — «Sin época», Moderna,
Clásica, Retro — each the stripe of the colours it brings, its letter's «Aa» drawn in the shipped face and its
ornament in miniature, in the palettes' keyboard pattern (a `radiogroup` of buttons, one Tab stop, the arrows move
and never choose). Choosing one is **one step**, `setEpoch` in the history: one «Deshacer» takes colours, letter,
scale and ornaments back at once. While the site wears one, David's sentence stands under the cards: «Sin época
quita los adornos; los colores y la letra se quedan como están: cámbialos aquí.» The chosen card's name is computed
(`epochLabel`, §4): «Retro, paleta Mostaza» after a palette is chosen over it, «con tus cambios» after the letter or
the scale moved, nothing more while it is worn as it came.

**Under the mouse a card dresses the canvas and writes nothing** (`sheetPreviewer`): an época changes no markup, only
the stylesheet, so the preview is `buildCss` of the document dressed in it, written into the canvas's two sheets as
chrome and put back on leaving; a press keeps it for the patch, which then rewrites nothing. The plan named this
the piece to cut; it was not cut.

**A defect of día 8, found by the walk.** «In both targets» was asserted by the stylesheet containing the block, not
by the block matching the canvas: the editor puts a `div.rb-gap` before and between the sections, so Clásica's
fleuron and Retro's dots (`.rb-section + .rb-section`) and band (`.rb-cover:first-child`) matched nothing there. The
selectors are now `.rb-section ~ .rb-section` and `:first-of-type` — the same sections on the published page, where
`main` holds sections only — and a test refuses `+`, `:first-child`, `:last-child` and `:nth-child` in the block. The
three fixtures gained a footer, as every generated site has one: the fleuron and the dots open it too, on the
surface, at 4.78 and 4.96. The three goldens moved by those lines and the footer; the other 35 are identical.

## Note — sprint 45 día 10: the three engines (16 December 2026)

Every ornament is painted in Chromium 153, WebKit 26.6 and Firefox 155, measured in the pixels of its region
against the same region without the época (`engines.browser.test.ts`). Clásica's flower — a `mask` with its
`-webkit-` twin — inks 127–128 px of its 28 px square in the three, under a ceiling that a square without its mask
(784 px) breaks; Retro's dots are round in Chromium and Firefox and square in WebKit, the same `dotted` drawn as each
engine draws it. The editor's engine tour chooses Clásica under the mouse, presses it and undoes it in the three.
David asked for no adjustment when he chose, and no veto of día 8's two calls is recorded.

