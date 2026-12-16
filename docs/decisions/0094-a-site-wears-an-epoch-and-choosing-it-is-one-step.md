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

- **How each ornament is drawn**, and the motion per época (ADR 0062's list): día 8, with fixtures and goldens.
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
