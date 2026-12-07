# 0083 — An exact letter above the heading comes down to it on a phone

**Status:** proposed · **Date:** 2026-11-25 · **Decided by:** David, 25 de noviembre de 2026,
approving the sprint 41 plan «Estirar, agrandar y mover», which carried this as decision *e* of the
defaults he could veto — *«En el móvil, una letra exacta mayor que el titular del tema baja al
titular»* — and as día 1a, a blocking advisory in its own pull request, merged before día 2 turns an
exact letter into a gesture. · **Recorded by development, with the standing note that development does
not sign.** · **Relates to:** [ADR 0026](0026-the-switch-is-the-line-between-references-and-exact-values.md)
(an exact value is a marked exception), [ADR 0030](0030-one-breakpoint-bucket-and-the-width-the-gate-measures.md)
(one bucket, under 720 px), [ADR 0069](0069-the-brand-has-a-size-in-the-systems-words.md) (the brand's
name already steps down on a phone) · **Touches:** `packages/renderer` only. **One golden is new —
`letra-exacta-grande`; the other 26 are byte-identical.**

## Context

**Nothing in the stylesheet ever made an exact letter smaller on a phone.** The three size tokens are
flat rem (`packages/tokens/src/scales.ts`), `styleDeclarations` writes an exact length as it is, and the
shared block under 720 px reflows the grid and never touches `font-size`. So a letter typed into
«Tamaño» → «Exacto» was the same number of pixels on every screen, and the toolbar admits up to 200.

**Measured in Chromium on the new fixture, a 96 px headline on a 390 phone:** four lines, 441 px of
headline, and «Reformamos» hyphenated over three of them — «Refor- / ma- / mos / tu casa». The same
document with the cap: two lines, 92 px, no word broken. On a computer the 96 px are what the owner
wrote and nothing changes there.

It was a defect before this sprint, and sprint 41 is about to make it common: día 2 turns the corner
of a text into a gesture that writes exactly this kind of value with a hand rather than a keyboard. So
the cap lands first and alone, as a blocking advisory gets its own pull request.

## Decision

### 1. Above the theme's heading, the heading; at it or below it, nothing

For every element whose `style.fontSize` is exact and **larger than the theme's `size.heading`**, the
stylesheet adds, under `@media (max-width: 720px)`, the same `(0,3,0)` selector with `font-size:
var(--size-heading)`. Equal to the heading is not above it, and a letter under it is the owner's to
keep on every screen. A reference is never touched: the three tokens are the system's own sizes and
already the same on a phone.

**The heading and not a fraction of the exact value**: the heading is the largest letter the system
draws at every width, the brand's name answers the same phone the same way (`brandSizeToken`, ADR
0069), and a proportional rule (say 60 %) would still let a 200 px letter be 120 on a 390 phone. The
heading is read from the theme each time the page is drawn — compact 32, default 40, generous 48 — so a
theme change moves the cap with it, which is rule 6's own promise.

### 2. After the rules it patches, with no `!important`

A media query adds no specificity, so the same selector wins only by coming later. The block follows
the per-element rules, under its own comment, inside `elementStyleCss`. Nothing in it carries
`!important`, which is the promise the per-element block has made since sprint 9.

### 3. Only for the documents that carry one

A document with no exact letter above its heading publishes exactly the bytes it did: the block, its
comment and the call to `tokenPx` are absent. The corpus holds no exact letter at all — the one exact
length in it, 28 px in `estilo-por-elemento`, is a corner's radius — so all 26 goldens are
byte-identical and `letra-exacta-grande` is the new fixture: an exact 96 px headline and 56 px card
title (above), a 40 px services headline (equal) and a 28 px body (below).

## What changes for a saved site

**A saved site whose owner wrote a letter above the heading changes on a phone**, at its next download
or publication: that letter comes down to the heading there. This ADR is the written decision that
sprint's rule asks for when a saved site changes appearance. The canvas shows it in «Ver en móvil»,
because it draws with the same stylesheet.

## What is preserved

- **Rule 6**: an exact value is still written as it was, and still published as it was above 720 px.
- **Rule 7**: the per-element style block stays disjoint from `display`, `order`, `width` and the grid.
- **INV_5**: the cap is a function of the document and its theme, in document order.
- **Every corpus site, byte for byte.**

## What is lost, and it is named

- **A deliberately huge letter on a phone.** An owner who wanted a 96 px word on a 390 screen no
  longer gets it. That word broke in three; there was no version of it worth keeping.
- **The download gate's commonest overflow.** «Algo se sale en el móvil» was most easily reached with a
  200 px letter; it is now reached with spacing (`padding`) and the two walks that used the letter use
  the spacing. The gate itself does not change.

## What this does not decide

- A letter that scales between widths (`clamp()`), or a mobile size of the owner's own — rule 7 admits
  hide, reorder and narrow, and a fourth adjustment would need its own ADR.
- Whether «Exacto» in the toolbar should say what happens on a phone. Nothing on screen claims
  otherwise, and «Ver en móvil» shows it.
- **The header's own letter.** `header.style` admits an exact `fontSize` per part since sprint 32, and
  «Menú» lets the owner write up to 200 px there (`MenuPanel.tsx`). The header is outside rule 7 and
  has its own phone derivations and fold (ADR 0067), so this cap does not reach it, and nothing
  measured today says what a 200 px brand name does to a phone's bar. Named in the backlog for
  sprint 41's close rather than decided here.

## Consequences

- `packages/renderer/src/build.ts`: `elementStyleCss` collects the caps and emits them after its rules.
- `packages/renderer/test/element-style.test.ts`: the block's contents, per scale written out, never a
  reference or another property, never a hidden element, absent from every other corpus document, no
  `!important` and after the rules. Three sabotages, each red: `>=` for `>`, no threshold, the block
  before the rules.
- `packages/renderer/test/element-style.browser.test.ts`: 40 px at 390 and the written sizes at 1280,
  with no word broken at 390.
- `fixtures/documents/letra-exacta-grande.json` and its golden.
- `apps/editor/e2e/critical-flows.e2e.test.ts`: the sprint 10 walk and the download gates' document
  overflow by spacing; the sprint 10 walk asserts that the 200 px letter alone no longer opens the gate.
- `docs/document-rules.md`: a note under rule 6's five properties.
- The record is `docs/design/REVIEW.md`, sprint 41 día 1a.

## Note — the header's own letter comes down too (4 December 2026, sprint 43 día 7, F12)

**Status of this note: decided by David on 7 December 2026, in his words below.** The change alters what
saved sites publish, so it was his decision, and the pull request waited for it (his adjustment 2 to the sprint 43
plan: *«F12 cambia el aspecto en el teléfono (y quizá el ancho de pliegue en escritorio) de webs guardadas con
letra exacta en la cabecera… tráelo como decisión escrita mía en la nota de la ADR 0083»*).

**What was wrong, measured in Chromium before anything changed.** `cabecera-letra-exacta` is `marca-grande`
with the name at 200 px exact and the pages' links at 28 px — the most «Menú» admits — and the name at its
default size. The bar was **318 px tall at 320, 390 and 768**, the name cut with an ellipsis, and **451 px at
1280**, where the bar's estimate (`--rb-bar-h`, what a transparent bar's cover makes room with and «Ir a…»
hangs from) said 113 and 134. With the name at 40 px exact the bar wrapped to two lines at 900 (187 px tall,
estimate 134): the fold was computed as if the name were at its token, and stayed at 817 whatever the owner
wrote.

**What changes, exactly.**

1. **On a phone** — under the header's own phone width (`headerWidths`), never a fixed 720 — an exact letter
   above its part's ceiling comes down to it: the brand's name to the subheading (the largest name a phone's
   bar draws, `brandSizeToken`), the pages' and sections' links and the button to the reading size. At or
   under the ceiling it is the owner's to keep. The same rule as this ADR's, carried to the header; the rules
   come after the exact ones, of the same weight, no `!important`.
2. **The fold reads the exact letter.** The wide line is measured with the name, the links and the button at
   the letters the owner wrote, so the bar folds where those words stop fitting. For this fixture's site with
   the name at 20, 32, 40 and 56 px the fold is 866, 997, 1078 and 1248 (it was 817 for all of them); at 200 px
   the name is wider than any screen and **the bar is the phone's at every width**, the name at the subheading.
3. **The bar's height estimate reads it**, on the wide bar at the exact letter and on the phone's at its
   ceiling; and where an exact letter makes the strip's links taller than the button, the line is the taller.

**In which saved sites.** Only those with an exact size in `header.style`:

- **The corpus: 0 of 32** documents carried one before today (a test fixes it); the new fixture is the 33rd.
  The 36 other goldens are identical, byte for byte.
- **The accounts: 0 of 3** saved sites carry an exact size on any part of the header — brand, pages' links,
  sections' links or button — so 0 owners. Read-only query run by David in Supabase's SQL editor on
  7 December 2026; the list of the sizes written came back empty. **Today this changes no saved site**; it
  changes what a site gets from the day its owner writes an exact size in «Menú».

**What an owner of such a site sees after this ships.** On a phone, a name, link or button written larger than
its ceiling is drawn at the ceiling, and the bar is as tall as it is with no exact letter (113 px with the row
for this fixture, where it was 318). On a computer, between the old fold and the new one the bar is now the
phone's — «Menú» and the name at the subheading — where it used to wrap onto two lines or run its name out
under an ellipsis; above the new fold nothing changes. A name wider than any screen is at the subheading
everywhere. «Menú» says so in one sentence once an exact size is written.

**Measured after** (Chromium, the same fixture): 113 px at 320, 390, 768 and 1280, the estimate equal to the
bar; with 40 px, the phone's bar to 1078 and the wide one with the name at 40 from 1079, one line, as the same
site draws it with no exact letter.

**David's decision, 7 December 2026, with the count above in front of him (0 of 32 in the corpus, 0 of 3 in
the accounts):** *«Apruebo que la letra exacta de la cabecera baje en el móvil y que el pliegue la tenga en
cuenta.»* Recorded by development, which does not sign: the row in the signing pack is his.
