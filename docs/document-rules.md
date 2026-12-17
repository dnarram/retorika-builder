# The document rules

This restates the technical annex of the advanced dossier ("Anexo técnico. Las siete reglas del
documento") in English, with the amendments approved in ADRs 0002, 0003 and 0004.

The `.docx` dossiers in `docs/dossiers/` stay untouched: they are the board-approved artefacts
and remain the source of truth for the product. **This file is the source of truth for the
document model**, and where the two disagree, the disagreement is recorded in an ADR — never
left implicit.

---

## The seven rules

1. **Layout never owns content: it holds references only.** No removal of layout can drag text
   or photos with it.

2. **Every element carries a role from a closed vocabulary.** The simple view builds its form by
   walking roles, so it always knows how to offer "change the title", wherever the element sits.

3. **Within a section, a role hides — it is never deleted.** The client always finds where to
   edit, including what is hidden.

   > *Amended by ADR 0003.* The original annex said "roles hide, never delete" without scope,
   > which contradicted the Phase-1 ability to delete a section. The rule governs what happens
   > *inside* a section — reverting to a preset, dropping a layout, an element that no longer
   > fits. Deleting a whole section deletes its content, and there is no hidden trash inside the
   > document. The safety net is undo and named version history.

   > *And a hidden link leads nowhere because it is not there, 2 December 2026 (sprint 42).* **A
   > hidden link is not a dead link**: it never reaches the published page, so the download's door
   > does not count it (ADR 0079's note, asserted on sprint 42 día 1), and **hiding is how a link is
   > taken away without being lost** — «Quitar esos enlaces» after a delete hides the buttons that
   > led to it, in one step «Deshacer» gives back with their words (sprint 42 día 5), and a field
   > emptied in «Campos» and typed again shows itself again rather than staying hidden (día 4). The
   > rule is not amended; these are three places it is read.

4. **Positions are relative to the section's grid, never absolute on the page.** There is a
   deterministic reading order, which is what the simple view and the mobile derivation need.

   > *Tested against a real owner, 27 September 2026 — and it held.* Asked what the site lacked,
   > Conchi wanted «la posibilidad de mover libremente las imágenes […] por donde quiera»
   > (`docs/sessions/2026-09-27-conchi.md`). That is this rule, refused in as many words, by the
   > first person outside the team to use the tool unaided.
   >
   > **The rule is not amended and nothing here proposes amending it.** One owner asking is not a
   > case for moving a foundation, and rule 5 below already names exactly what she asked for —
   > "the hole free placement would otherwise open" — so this was foreseen rather than
   > discovered. What free positioning would cost is still what it always was: the deterministic
   > reading order, the mobile derivation of rule 7, and the promise that a site cannot be
   > arranged into something unpublishable.
   >
   > It is recorded because the cost of this rule now has a face, and because the next person to
   > hear the request should hear it as the second time rather than the first. Acting on it would
   > need an ADR before any code, which `CLAUDE.md` already requires.

   > *And it is now the second time, 30 September 2026 — and it still held.* The third session's
   > owner named «más libertad en la posición» among seven things he wanted and could not find
   > (`docs/sessions/2026-09-30-taller.md`). **Two owners out of three have now asked.**
   >
   > **The rule is still not amended.** What changed is the shape of the request, and that is the
   > part worth having: by 30 September the grid *existed* — sprint 8 built placement inside the
   > section's grid (ADR 0025 §7) — and he had the design tools switched on, so both doors were
   > open to him. What he was refused was never placement; it was placement off the grid. Whether
   > he ever opened the `Diseño` panel is not recorded.
   >
   > So the second asking does not say the grid is missing. It says the grid as built did not read
   > as the answer to "I want to move this", which is a question about the control and not about
   > this rule. Two owners is still not a case for moving a foundation, and rule 5 below still
   > names exactly what both of them asked for.

   > *And the third time, 20 October 2026, it was the owner of the product — and it still held,
   > by getting finer.* Opening sprint 25, David asked for exactly what the two owners had: an
   > element that «se quede en la posición donde se deja», boxes that stretch by their edges, the
   > gestures of Canva and Word. This is the request the two notes above said would need an ADR
   > before any code, and it got one: [ADR 0050](decisions/0050-a-hand-designed-section-is-a-fine-grid-and-the-hand-decides-where.md).
   >
   > **The rule is not amended.** Put in front of the fixed canvas those applications have — a
   > page that breaks at every width the canvas was not — he chose the grid, and the answer to the
   > jump both owners had felt was the *step*, not the model: a hand-designed section is drawn on
   > ninety-six units, eight to a catalog column, so that snapping is 7–10 px where somebody
   > drags and below what a person notices. A placement is still a column, a span and a row on the
   > section's grid, there is still no `x` and no `y`, the published page is still a grid that
   > reflows, and rule 7 still derives the phone from it. What the three askings had in common was
   > never the grid; it was a grid too coarse to feel like the hand.
   >
   > *And a photograph's height, 25 November 2026 (sprint 41 día 4, ADR 0084).* «La foto toma el
   > alto que le des» is answered without a pixel of height: a placement may carry a photograph's
   > **shape** — width to height in whole numbers — which the page draws as `aspect-ratio` at every
   > width, cropped around a **point** stored on the photograph. A height in pixels would crop
   > differently at every width the page is drawn at; a shape is the same everywhere, and on a
   > phone it is held between 3:4 and 3:1. Still no `x`, no `y`, no width or height in pixels.
   >
   > *And the whole of sprint 41, 27 November 2026 — David asked again, «estirar, agrandar,
   > empequeñecer y mover todos los elementos», and it still held.* Twelve days of gestures, and every
   > one of them writes a word the grid already had or one more of the same kind: a corner scales a
   > letter into a size (rule 6's reference or marked exception, ADR 0082) and the box into spans; a side
   > gives a photograph a shape, not a height (above); «Traer al frente» writes a **rank** among the
   > section's own elements, not a `z` on the page (ADR 0085), drawn in the section's own stacking
   > context so nothing climbs out of it; a card and a section change **order** — in their list, in
   > their page, or to another page (ADR 0086, 0087) — never position. The gesture lands where the hand
   > lets go by finding the nearest unit and row, and stores those. Still no `x`, no `y`, and the
   > phone still derives from the grid.

5. **There are no orphan elements: every element belongs to a section, every section to a
   page.** This closes the hole free placement would otherwise open — there is no floating layer
   above the site.

6. **Style is references to the system; an exact value is stored as a marked exception.**
   Changing the palette keeps working across the whole site, hand-designed sections included.

7. **Mobile is a patch over the automatic derivation, not a parallel tree.** If the desktop
   changes, the patch is reapplied and there are never two sites to maintain.

---

### Rule 5 and the header (28 October 2026, ADR 0057)

Rule 5 leaves nowhere for a site-wide *element* to live, and ADR 0023 drew the right conclusion:
the menu is derived chrome. Since 1.15.0 the document carries a `header` — which menus are drawn, how
the bar is laid out, a brand, and **one destination by id** drawn as a button — and a `menuLabel` on a
section or a page. None of it is an element: it holds references, as a placement holds an element's
id, and preferences, as the theme holds tokens. The destination is checked like every other reference
(the invariants refuse a button at a place the document does not hold), and the verbs that remove or
move a destination act on the button first. The rule is not amended; this is the reading
[ADR 0057](decisions/0057-the-header-is-the-owners.md) gives it, written here so the next reader
does not have to derive it.

**What the rest of sprint 30 added to that reading (closing it, 30 October 2026).**

- **The logo is the one file the header names**, and it is still no element
  ([ADR 0059](decisions/0059-the-logo-travels-like-a-photograph.md)): no role, no section, no place
  on a grid. `header.brand.logo` is a file name, as an image element's `src` is, and since 1.16.0 the
  size it was kept at — two numbers about that file, both or neither, never a position. Its words are
  not stored at all: the `alt` is derived from `siteName` at every render. So nothing with content of
  its own floats above the site, which is what the rule exists to forbid; what floats is a set of
  references to things the document already holds.
- **Rule 6 holds for the header by parts, not by entries.** Its look is a closed set of choices that
  resolve to tokens (`header.look`); an exact colour or size is stored per **part** — bar, brand,
  page links, section links, button — as a marked exception in `header.style`, listed in «Fuera del
  sistema» and reviewed for contrast before a download, exactly as an element's are. There is no
  exception per entry: a part is what the contrast review can prove.
- **Rule 7 does not reach the header.** Its phone layout is its own derivation — the pages fold into
  a `<details>`, the sections become a row or hide — with no patch and no `breakpoints`; ADR 0057
  names it among what it does not decide.

**What sprint 31 added (closing it, 3 November 2026): a menu has a place, and a place is a zone.**

- **Rule 4 reads the same for a menu as for an element: a reference, never a coordinate.** Since
  1.17.0 each menu has a `position` from a closed vocabulary — the pages `bar`, `left`, `right`; the
  sections those and `row` and `fold` — and **every word is a zone of the page** where a future drag
  will drop a menu, with no position that has no zone and no zone that has no position
  ([ADR 0060](decisions/0060-each-menu-has-its-place-and-the-places-are-the-zones.md) §1). There is
  no `x` and no `y`; the gesture, when it comes, chooses among the places and never makes one. This is
  the fourth time rule 4 has been asked for a coordinate, in a new shape — a menu belongs to the whole
  site and to no section — and the answer is the one the three times above gave it: a finer set of
  places, not freedom off them. **The rule is not amended.**
- **Rule 5 keeps the reading above.** A rail is a copy of a menu inside the header, after the bar
  and before `<main>`, and the bar keeps every copy it had; nothing floats above the site that the
  document does not already hold as a reference.
- **Rule 7 still does not reach the header, and the header has widths of its own.** A column stands
  from 1024 px and two on opposite sides from 1248 (`RAIL_FOLD_WIDTH`, `TWO_RAILS_FOLD_WIDTH`), and
  the phone is the header's 720 as before. All three are the header's own `@media` blocks, never
  `breakpoints`: the document keeps its one breakpoint, and an owner's patch never moves a menu.
  Under 1024 a page in columns is the phone header ADR 0057 drew, measured on sprint 31 día 6.

**What sprint 32 added (closing it, 4 November 2026): every site changed its look, and no document
changed.**

- **Rule 6 is about what the owner chooses, not about what the engine knows.** The published page now
  carries numbers no document holds: the motion's curve and durations (`--rb-ease`, `--rb-fast`
  200 ms, `--rb-base` 400 ms, [ADR 0062](decisions/0062-the-published-site-moves-just-enough-without-a-byte-of-script.md)),
  the glass's mix (`GLASS_MIX = 0.88`, [ADR 0063](decisions/0063-the-bar-is-of-2026-and-it-is-the-same-for-every-site.md)),
  the measure of 1200 px and the reading lines at 1.6 and 1.15
  ([ADR 0064](decisions/0064-the-page-has-a-measure-and-a-rhythm.md)). **An engine constant is not an
  exact value of the document**: nobody chose it for one site, it is the same for every site, it lives
  in the renderer like `--rb-header-h`, and nothing in the document refers to it or can override it.
  An exact value is still what it was — a value an owner put on one element or one part, stored and
  marked. **And a `color-mix` of references is a reference**: the hairline is `ink` at a tenth, the
  glass is `surface` or `ink` at 88 %; a palette change carries through both, which is what the rule
  exists to protect. The ten glass mixes clear AA over black and over white in all five palettes
  (lowest 6.72, `forest-emerald`), proved in `glass.test.ts`.
- **Which is why David's first decision cost no migration.** He chose that the new look replaces the
  old in every site, saved or new. A document is references to the system, so changing the system
  changed every site and not one byte of any document: the schema stayed at 1.17.0, `schema:guard`
  over the sprint says the shape is unchanged, and all twenty-two goldens moved.
- **Rule 7 still does not reach the header.** The phone's sheet — «Menú» and «Ir a…» as a full-height
  panel with what is behind it hidden — is the header's own phone derivation, inside its 720 px
  `@media`, like the fold before it; never `breakpoints`, and an owner's patch never moves it.
- **And motion is not a second tree.** The reveal, the cover's entrance and the transition between
  pages are the stylesheet's, over the same markup, under `prefers-reduced-motion: no-preference`; the
  canvas runs none of it (ADR 0062 §5), so what the owner edits is the page at rest that a visitor who
  asked for less movement sees.

**What sprint 33 added (closing it, 5 November 2026): a menu is carried to its place, and the phone's
sheet holds the page still.**

- **Rule 4: the gesture chooses among the places and makes none**
  ([ADR 0066](decisions/0066-a-menu-is-dragged-to-its-zone.md)). A menu is now dragged in the canvas,
  and what a drop writes is one of the words of ADR 0060 — the very patch the panel's card for that
  place writes —, never a coordinate: the zones are drawn from the renderer's constants, the ghost
  moves and the menu does not, and a drop off every zone writes nothing. It is the fifth time rule 4
  has been asked for a position — a menu's, by the gesture an element has had since sprint 25 —, and
  the answer is the same closed set of places. **The rule
  is not amended.** Since día 6 the gesture also starts on an entry, past the threshold — a menu of one
  entry had no ground to hold — and under it the entry is still a link.
- **Rule 5 keeps its reading.** The zones and the ghost are the editor's chrome in the frame's
  `<body>`, never in the document and never published; a menu is still references inside the header.
- **Rule 6: the bar's height is derived from the document, never stored.** The estimate a transparent
  cover makes room with is now a sum per form (ADR 0063's note of día 6) — a logo, a button, a stacked
  brand, the sections' row —, all read off choices the document already holds. No field was added,
  and a palette or scale change carries through it like every other token.
- **Rule 7 still does not reach the header, and the phone's sheet now holds the page still**
  ([ADR 0065](decisions/0065-the-phones-sheet-holds-the-page-still-without-a-byte-of-script.md)): the
  lock is `overflow: hidden` on the root while a sheet is open, inside the header's own 720 px
  `@media` — part of the header's phone derivation, like the sheet itself, with no patch, no
  `breakpoints` and no byte of script. The phone's bar is close-set there too (día 6). The schema
  stayed at 1.17.0 the whole sprint.

**What sprint 34 added (closing it, 8 November 2026): the bar folds where its words do not fit, and a
fixed bar can say how much has been read.**

- **Rule 7: the fold is still the header's own phone derivation, now under a width of each
  document's** ([ADR 0067](decisions/0067-the-bar-folds-where-its-words-do-not-fit.md)). The phone's
  whole header — «Menú», the sheet, the sections' phone choice — is drawn below a width read off the
  words the bar draws (`headerWidths(doc)`: the advance of every glyph per family and weight, gaps,
  brand, logo, button, a scrollbar's lane), 720 when they fit as before, more when they do not, and
  `always` — the phone block with no `@media` at all — where they never fit the measure. **That width
  is derived and never stored**: no field holds it, and it moves when a label, a family or the brand
  does. It is still the header's own `@media`, never `breakpoints`: the document keeps its one
  breakpoint at 720 for the sections, an owner's patch never moves a menu, and the rails stand from
  `max(1024, N + 1)` (ADR 0060 §3, amended). In the canvas the header's fold is not the phone view:
  the zones of a drag exist at every desktop width (ADR 0066's note of día 5).
- **Rule 6: `header.progress` is an owner's choice, not an exact value**
  ([ADR 0068](decisions/0068-the-fixed-bar-can-say-how-much-has-been-read.md)). Since 1.18.0 (migration
  `0019`) the header may carry `progress: true`, refused without `sticky: true` so the state nobody
  can see cannot be saved; the generator never writes it. It is a preference, like `sticky` itself:
  its colour is a reference (`primary`, or `surface` over a coloured bar), and its two pixels and its
  timeline, `scroll(root)`, are engine constants in the renderer, the same for every site that turns
  it on.
- **Rule 5 keeps its reading.** The line is the bar's own pseudo-element, with no text, no role and no
  place on any grid; nothing with content floats above the site.
- **What it moved, counted.** The schema once (1.17.0 → 1.18.0, `up` seals and moves nothing: no saved
  site carries the key). The corpus's ZIP against the sprint's start (`5f6ab71`): three files of 123,
  the three pages of `cabecera-con-marca`, by three `@media` lines — its fold at 801 instead of 720 —
  and nothing else; the script byte for byte the same.

**What sprint 35 added (closing it, 11 November 2026): the brand has a size and a place, and it is
carried and stretched in the canvas.**

- **Rule 6: three more of the owner's words, never a pixel**
  ([ADR 0069](decisions/0069-the-brand-has-a-size-in-the-systems-words.md),
  [ADR 0070](decisions/0070-the-brand-has-its-place-in-its-line.md)). Since 1.19.0 (migration `0020`)
  the brand may carry `logoSize` (`sm` | `md` | `lg`), `nameSize` (`body` | `subheading` | `heading` —
  the scale's own tokens) and `place` (`start` | `center` | `end`). The logo's heights, 28, 40 and 56,
  are engine constants in the renderer (`LOGO_HEIGHTS`), the same for every site; a name at the
  heading's size is as big as the page's headings on every scale. A size for a thing nobody sees —
  `logoSize` without a logo, `nameSize` without the name — is refused, and the editor takes it away in
  the same patch that takes the logo or the name. The exact pixel on the brand's letter is still the
  design tools' marked exception, and still wins by order; the logo gets none.
- **Rule 7: the phone derives the brand, by the token.** The large logo is drawn on a phone at
  `min(56px, calc(71px - 2 * var(--space-sm)))` — 56, 55 or 47 by the scale —, the heading-sized name at
  the subheading's size, a wide mark whole rather than deforming the line, the brand at the end with
  «Menú» first, and «en medio» at the start. All of it inside the header's own phone `@media`, never
  `breakpoints`, and never an owner's patch.
- **Rule 4 is asked for a position a sixth time, and answers the same.** The brand is now dragged in
  the canvas, and a drop writes one of the three words, the zones being the bar in thirds; the logo's
  edge steps through the three sizes. No coordinate reaches the document. **«En medio» on a one-line bar
  is a matter of order, not of geometry**: the pages' menu is drawn bare before the brand, so the order
  a keyboard walks is the order the eye reads.
- **Rule 2 keeps its vocabulary.** The brand was already the header's `brand` part; being a grip is the
  editor's behaviour on it, like a menu's since sprint 33, not a new role.
- **What it moved, counted.** The schema once (1.18.0 → 1.19.0, `up` seals and moves nothing). The
  corpus's ZIP against the sprint's start (`22b7f84`): ten pages of 123 — every page of the four sites
  with a header — by one identical block of sixteen lines, the brand's rules, which the sheet carries
  whatever the document says so that the editor can preview a word by its attribute; one new corpus
  site (`marca-grande`, nine files); no markup changed; the script byte for byte the same.

### Rule 5 read the other way: a page keeps a section (2 December 2026, sprint 43 día 2, F13)

Rule 5 says every element belongs to a section and every section to a page. Since sprint 43 día 2 the
editor holds the converse too: **no page is left without a section by an edit.** `deleteSection` refuses
a page's last section (`canDeleteSection`), and the verb «Borrar» is not drawn on it; carrying a page's
only section to another page takes the page with it in the same step (`pageLeftEmptyBy`), and «Deshacer»
brings both back. The schema still admits a page with no section — a document saved before that day may
carry one — and the editor draws one pill on it, «Añadir sección aquí», rather than an empty page.
Prevented rather than repaired.

## The role vocabulary, v1

Nine roles and one container:

| Role | Notes |
|---|---|
| `heading` | |
| `subheading` | |
| `body` | |
| `image` | |
| `embed` | The opaque block: custom code, third-party widgets, embedded video. The simple view shows it labelled and not editable there. Stripped when a third-party template is extracted. |
| `button` | |
| `link` | |
| `field` | |
| `map` | Published as a static image plus a link to the maps application. An interactive map is optional and counts against the JavaScript budget. |
| `list` | **The container.** A repeater: the preset declares which roles each item carries and how many items are allowed. The same piece the Phase-3 collections will use. |

Icons are **not** a role. They are a selectable property of the preset or the variant.

### The asymmetry that makes this safe to extend

**Adding** a role is backward-compatible and bumps the **minor** version. **Removing or
renaming** one is what breaks, and bumps the **major** version. "Closed" means closed *for this
schema version*, not closed forever — so there is no reason to hoard roles defensively, and no
reason to fear the migration of a later addition.

---

## The token namespace, v1

Style references are validated against a closed list. With an open namespace a typo becomes a
dead reference discovered on a client's published site; with a closed one it is a validation
error at write time. Rule 6 is not checkable without this.

```
color.primary   color.secondary   color.accent
color.surface   color.ink         color.muted
font.heading    font.body
size.heading    size.subheading   size.body
space.xs   space.sm   space.md   space.lg   space.xl
radius.sm  radius.md  radius.lg
```

Extending this list is additive and bumps the minor version, exactly like the roles.

A document's `theme` is a **complete map** from this namespace to values, validated in both
directions: an unknown key is an error, and a missing key is an error too. Totality is what lets
one click restyle the whole site, and what lets the renderer emit the theme as CSS custom
properties in alphabetical order — which is what the determinism of `INV_5` rests on.

The Retorika brand palette does not live here. A document's theme is the client's, not ours.

### An época is a choice, and the theme stays the theme (16 December 2026, sprint 45, schema 1.29.0, ADR 0094)

`epoch?: { id }` sits beside the theme, from a closed list of three (`moderna`, `clasica`, `retro`); **absent is
«Sin época»**, the state of every site saved before 1.29.0 and of every site the generator makes. The id is the
only thing the document keeps of an época:

- **What it writes into the theme is ordinary tokens.** Choosing an época writes its palette, its letter and its
  scale into this namespace in the same step as the id, so one undo takes both; afterwards they are the theme's
  values like any other, and a palette chosen over them keeps the época (rule 6 is untouched: an época adds no key).
- **What it draws beyond the theme is derived from the id when the page is drawn** — its shapes and ornaments,
  in the renderer — and stored nowhere (ADR 0022's principle again). «Sin época» takes the id, so the drawing goes
  and the theme stays.
- **No rule of the seven moves for it.** An ornament is a pseudo-element with no words, so no role is added and
  rule 2 holds; it places nothing, so rule 4 holds; and a document without an época publishes exactly the bytes it
  did.

---

## The five style properties

Sprint 9, schema 1.2.0; the fifth joined in sprint 13, schema 1.7.0. The namespace above says which
*values* exist; this says which **properties an element may set**, and it is the other half of making
rule 6 checkable.

An element's `style` used to be an open map: `{"wobble": {ref: "color.primary"}}` parsed. Closing
the key to a flat list of property names would not have been enough either, because
`{color: {ref: "space.md"}}` publishes `color: 16px` — a dead reference of a different kind, and one
nobody discovers until it is on a client's site. So each property is bound to its own family:

| Property | References it admits | An exact value? |
|---|---|---|
| `color` | `color.primary`, `color.secondary`, `color.surface`, `color.ink`, `color.muted` | a hex triple |
| `fontSize` | `size.heading`, `size.subheading`, `size.body` | a length in pixels |
| `fontFamily` | `font.heading`, `font.body` | **no — and that is the decision** |
| `padding` | `space.xs` … `space.xl` | a length in pixels |
| `borderRadius` | `radius.sm`, `radius.md`, `radius.lg` | a length in pixels |

### The asymmetry in the last column

**Four properties have both of rule 6's arms; `fontFamily` has only the first** (ADR 0032, sprint 13).
A reference here resolves through the type pair the site is on, to a family the ZIP either ships or
degrades from honestly. An **exact** family would be a name somebody types: a face that does not
travel, and a letterform the visitor may never receive — which is the one promise this product has
refused since mockup 17 drew the control struck through.

So the refusal is **not a rule anybody has to remember.** `EXACT_PATTERNS` in `tokens.ts` is partial
over the property list rather than total, and the schema for this one property is built from the
reference arm alone, so there is no shape an exact family could take. Writing one is a **compile
error** as well as a rejected parse — the second half arrived a day after the first and `style.test.ts`
holds it with a `@ts-expect-error` that fails the build if the arm ever comes back.

Two deliberate absences remain:

- **`color.accent` is admitted nowhere.** No rule the renderer emits reads `var(--color-accent)`, a
  test asserts that no document in the corpus does either, and it is the one colour whose contrast is
  asserted in no palette — 3.19:1 on surface in `classic-blue`, under AA.
- **No third family**, and no family of the owner's own. The two in the table are the two the theme
  already carries, so an element chooses between the faces that are already in the ZIP and costs it
  nothing.

  > **This entry said the opposite until 2 October 2026, and both corrections are worth keeping.**
  > It first said «`font.heading` and `font.body` are not here at all», on the stated grounds that
  > ADR 0001 forbids downloading the stacks. **Corrected 1 October 2026:** that ground was false —
  > ADR 0028 self-hosts `modern-sans` and `classic-display`'s faces inside the ZIP, which is shipping
  > bytes the owner already has, not a published page calling out to a third party. The entry then
  > kept refusing the *per-element* typeface, on the grounds that it «could name a face nobody has
  > shipped». **Corrected again 2 October 2026 (ADR 0032):** it cannot, because it cannot name a face
  > at all. A reference is all there is, both references already travel, and the exact arm the
  > objection assumed does not exist. What stays refused is only «tipografías propias» — a family the
  > owner writes — and that reason has not expired.
- **The list is disjoint from `display`, `order`, `width` and the grid columns**, and that is rule 7
  rather than tidiness. **A media query adds no specificity**, so a per-element rule outranks a
  mobile patch: if `display` were here, an element hidden by its own patch would reappear on the
  phone and rule 7 would lose in silence. Those properties belong to rules 4 and 7, and stay there.

An exact value is narrower still: **a colour is a hex triple, and a measurement is a length in
pixels and in no other unit.** The schema is the gate a *stored* document passes, so admitting
`rgb(0 0 0)` would let somebody save a site the renderer cannot publish — an invalid state whose only
repair would be an interface for it. See ADR 0026.

> **Narrowed to pixels on 2 October 2026 (schema 1.6.0), and counted before it was narrowed.** It
> admitted `rem`, `em` and `%`, and **nothing in the product could ever write one**: the floating
> toolbar is the only producer of an exact length and it reads and writes `px`, so a stored `2rem`
> came back as an empty field highlighted as though it held an exception — visible on the page,
> unreadable in the control, and only clearable. Three exact values exist across the corpus and the
> prototype documents, all of them `px` or hex, so the narrowing moved no data. `0` keeps its place
> without a unit, because `0` is a length and the one value for which a unit is noise.

> **An exact letter above the heading comes down to it on a phone** (25 November 2026, ADR 0083). An
> exact `fontSize` larger than the theme's `size.heading` is published as written above 720 px and as
> `var(--size-heading)` under it, by the same selector in a query after it — no `!important`, and only
> for the documents that carry one. Rule 6 is unchanged: the exception is still stored and still
> published as written where there is room for it. Measured before: a 96 px headline was four lines and
> 441 px on a 390 phone, with a word hyphenated over three of them.
>
> **And the header's own letter** (4 December 2026, sprint 43 día 7, note in ADR 0083, decided by David on
> 7 December 2026): an exact `fontSize` on a part of `header.style` above its ceiling —
> the subheading for the brand, the reading size for links and the button — comes down to it under the
> header's own phone width, and the fold is measured at the letter the owner wrote. Rule 6 is unchanged
> here too.

---

## The two marks

Sprint 10, schema 1.3.0. A text value may carry **runs of emphasis over its own characters** — the
first thing in this model that is smaller than an element.

```
{ kind: "text", text: "Solomillo al whisky", marks: [{ from: 0, to: 9, mark: "strong" }] }
```

**The field stays a plain string**, and that is the decision rather than the implementation. A mark
is a pair of offsets *beside* the text, never markup *inside* it: no `execCommand`, no editable
HTML, no second serialisation format. Applying one reads the character offsets of a selection and
dispatches an action like every other edit; the renderer splits the string at those offsets, escapes
each piece separately, and wraps only the marked ones. See ADR 0024.

**There are two and there is no third.** `strong` and `em` are the ones that mean *emphasis* rather
than decoration, and that a screen reader conveys. **Underline is refused permanently** — on the web
an underline means a link, and a word underlined that goes nowhere is the same promise-with-nothing-
behind-it this product refuses everywhere else. Two owners out of three have now asked for it; the
answer has not moved.

Four rules the schema enforces, each refused rather than repaired:

| Rule | Why it is not merely tidiness |
|---|---|
| A run points inside its own text | An offset past the end publishes nothing the owner wrote |
| `from < to` | A mark over nothing is not a mark, and would be a second document meaning the same as one without it |
| **No two runs of the same mark touch or cross** | One meaning, one document. Otherwise the bytes depend on which word somebody marked first, and `removeMark` stops being expressible |
| A boundary may not split a surrogate pair | An emoji is two code units; the renderer escapes each piece separately and the file is written as UTF-8, so a cut between them publishes `Café 🍷 tinto` as `Café �� tinto` |

**Two runs of *different* marks may cover the same characters**, which is the one clause of ADR 0024
that ADR 0027 amends. Read literally, «a run may not overlap another» made bold *and* italic on the
same words impossible — and that is the first thing the third session's owner named. Two runs of the
*same* mark that touch or overlap merge into one; two separated by any unmarked text, **one space
included**, stay two and publish different bytes.

**Offsets are UTF-16 code units** — the units `String.prototype.slice` takes and the units a DOM
`Range` reports inside a text node. The same units at both ends, with no conversion anywhere, is
what keeps a mark from drifting the first time somebody bolds a word after an emoji.

Two deliberate absences, named for the same reason the style table names its three:

- **A mark is a property of the value, not of the role.** ADR 0004's closed vocabulary is untouched:
  a `strong` run inside a body text is still a body text. The schema accepts marks on **any** text
  value, a link's label included, so the renderer splits every text by one code path — one path is
  the safety argument for the only place in this product that escapes a string in pieces. The editor
  draws `B` and `I` only where they mean something, which is an interface choice and reversible.
- **What happens to a mark when the text beneath it changes is not here**, because it is behaviour
  rather than shape: ADR 0027 holds the word processors' convention — inside grows, at the end
  continues, at the start does not, deleting part shrinks, deleting all removes — and the finding
  that those five rows are one offset rule.

---

## The three breakpoint adjustments, in the one bucket there is

**`breakpoints` holds exactly one key, `mobile`** (ADR 0030, schema 1.4.0). It held a `tablet` one
until sprint 12, and nothing could ever publish it: no verb wrote a tablet patch, and the renderer
threw on one from sprint 8 onwards — so a document carrying it was valid, storable and autosavable,
and refused at the one moment that mattered. The schema refuses it now, which is the difference
between an invalid state the product prevents and one it repairs. The advanced dossier §4's
«Escritorio, tablet y móvil, editables» is **not** kept, and ADR 0030 says so rather than letting
the omission be discovered.

A breakpoint patch may do exactly three things, and the type says so rather than accepting a
free-form patch:

1. **hide** the element,
2. change its **order**,
3. change its **size**.

There is no fourth. These are the three the concept dossier promises on screen 5 ("Ocultar en
móvil, cambiar el orden y reducir una foto. Nada más"). `checkInvariants` rejects a patch
carrying any other property, which is what stops the mobile view from quietly growing into the
second design rule 7 exists to prevent.

---

## Reusable content: a list, and a section that shows it

Sprint 14, schema 1.8.0, [ADR 0033](decisions/0033-reusable-content-and-the-template-that-is-one-item.md).
The fourth and last pillar of «el modo estudio», and the interface the advanced dossier §11 made the
document carry from day one — «**referencias a colecciones** … aunque la interfaz de la fase 1 no
exponga ninguna de esas cuatro cosas. **Decidirlo después obliga a reescribir el editor.**»

A **collection** is a named list of entries; an entry has fields; a field is a text and the marks over
it — or, since 1.28.0, a photograph (below). A section that holds a `list` can be **bound** to one, and then its cards come from the entries.
Editing an entry changes every card that shows it, on every page. That is the function, not a side
effect of it.

```
collections: [{ id: "col-servicios", name: "Servicios",
                entries: [{ id: "entry-1", fields: { title: {text: "Chapa"}, … } }] }]
```

### One template item, drawn N times

**A bound list stores exactly one item and the renderer draws one card per entry**, and this is forced
rather than chosen. A binding is `{collectionId, field?}` with **no entry id**, so it can say «this
leaf reads `title`» and can never say «of entry 3». The elements inside a card are therefore **one
shared template**, which is also what the dossier means by «plantilla de ficha».

Three things follow, and each is checked rather than trusted:

- **A container's binding names no field; a leaf's does.** `field` is optional for exactly that
  reason — it was required until 1.8.0, which is what made a container's binding meaningless.
- **A bound list with two stored items is a violation.** Is the second a second template, or a card
  that was there before the binding? An ambiguity the schema admits is an invalid state waiting.
- **A bound leaf must sit inside a list bound to the same collection.** Otherwise there is no entry to
  read from, and the renderer would have to throw on a document the schema had accepted — which is the
  failure ADR 0030 closed for the tablet bucket.

### Rule 5's other half

A binding must name a collection that exists **and a field every entry carries.** The first half has
been checked since phase 0 and had never had a real case to judge; the second was legal until
sprint 14, and it is exactly the dead reference rule 5 exists to forbid — a card drawing a field that
is not there is a hole on a published page.

### Cardinality holds in both directions

A bound section's card count *is* the entry count, and the catalog declares how many a section may
hold («Qué hago» is 1..6, [ADR 0013](decisions/0013-services-cardinality.md)). So:

- a collection that does not fit **cannot be bound**, and
- an entry **cannot be added or removed** if it would push a bound section outside its range.

Both are refusals and neither is a repair. **This is the first thing in the repository to validate
`itemRange`**: five presets declared it and only the editor's own «añadir línea» gate ever read it,
and that gate cannot reach this case, because entries are added in a panel that does not know which
sections are bound. It runs in `checkInvariants` when a caller hands the presets in — `packages/schema`
may not import `packages/catalog` — and `checkAgainstPreset` says why the rule is not there instead.

### A field is words or a photograph (14 December 2026, sprint 44, schema 1.28.0, ADR 0093)

Since 1.28.0 an entry's field is **a text and the marks over it, or a photograph** — the same value an
element's photograph is (`src`, `alt`, `sample`, `focus`). The rules above hold, read as follows:

- **Rule 5, for words only.** Every entry carries every field of words a leaf reads, as before. **A
  photograph may be absent**: «una ficha sin foto» is a state, not a hole in the document. Where an entry
  carries the field, the kinds agree — words where a leaf draws words, a photograph where it draws one.
- **Rule 1, in the template.** A card's bound photograph **keeps no value of its own**: the template is a
  reference to the entry's field and nothing else, and `checkInvariants` refuses a card's bound photograph
  that keeps one. What is never drawn is not stored, counted, uploaded or carried in the ZIP.
- **An entry without a photograph never shows another's.** A card shows the catalog's answer for its slot
  — the hole where the card requires a photograph («Galería», «Equipo»), nothing where it takes it or
  leaves it («Servicios», «Precios») — and a ficha's page shows the cover its owner put there. The
  frontier is the ficha: putting a photograph on one changes the page of no other.
- **The places a photograph is drawn come with it.** `putEntryPhoto` sets the field and, in the same step,
  gives every card that takes a photograph in that slot the bound leaf that draws it — so a list of words
  gains photographs one ficha at a time — and binds the ficha page's photograph if nothing there reads the
  list yet.
- **The point is the photograph's, the shape is the card's** (ADR 0084): a card drawn from an entry has no
  identity a stylesheet can reach, so the point is drawn inline on its `<img>`.

### What a published page knows about it: nothing

Resolution happens **when the page is rendered**, so what ships is the same static HTML and CSS it
always was: no collection id, no collection name, no entry id. The editor's canvas needs to know which
card is which entry — every card shares the template's `data-id` — and gets it from a `data-entry`
attribute emitted **only** under a render option that is off by default. `buildSite` does not pass it,
the golden corpus is generated without it, and a test reads the published bytes to say so.

### Leaving

**«Desenlazar esta sección» is the exit, and it is the section's and never a card's.** The entries
become ordinary cards, each carrying its own words and its own emphasis: what was on screen becomes
what the document holds. Per card it could not work — the card is a shared template, so unbinding one
would change them all, which is the surprise the warning before the edit exists to prevent.

### A page per entry: one stored page, drawn once per entry

Sprint 19, schema 1.9.0, [ADR 0040](decisions/0040-a-page-per-entry-is-drawn-not-stored.md). The
two promises of §7 that ADR 0033 left out — «su página se crea y se enlaza sola» and «los enlaces
internos se mantienen solos» — built on the same shape as the list above, one level up.

```
pages: [ …, { id: "page-ficha-servicios", slug: "ficha", title: "Ficha de servicio",
              binding: { collectionId: "col-servicios", titleField: "nombre" },
              sections: [ one section whose leaves read the entry ] } ]
collections[].entries[]: { id, fields, slug: "chapa-y-pintura" }
```

- **One page per collection, stored once, never emitted as itself.** The publisher draws it once
  per entry, as `<slug>.html` beside `index.html`; no file is ever written under the template's own
  slug, and a link to it is dead. It counts as one of the five pages. It is never the first page.
- **Its leaves may read the entry**, with the same `{collectionId, field}` binding a card's leaves
  carry — the amendment to «a bound leaf must sit inside a list bound to the same collection»: or on
  a page bound to it, where «which entry?» has an answer.
- **Every entry under a page has a slug, minted once and held still**, unique across every page
  slug and entry slug. A slug outlives the page: unused is not invalid, and re-creating the page
  gives the same files back.
- **The title field names the pages** and must be carried by every entry (rule 5); `addEntry`
  requires it once a page exists, even where no leaf reads it.
- **What a drawn page knows about the collection: nothing** — the same bytes a hand-written page
  would have, which is how it stays inside ADR 0001.
- **A section of such a page cannot become a page**, and the page cannot be folded: it came from
  no section and no avance points at it. The exit is `deletePage`.

## What a shared link reads

Two optional fields on the document itself, and the only two that describe the site rather than a
page of it (ADR 0029).

| | |
|---|---|
| `siteDescription` | The sentence a shared link shows. **Starts empty and usually stays empty**: the renderer falls back to the cover's subheadline, so this holds a sentence only when somebody chose a different one |
| `siteUrl` | The `https` origin the owner says their site will live at. An origin and nothing else — no path, no query, no trailing slash |

**Derived, never copied**, which is ADR 0022's principle applied a second time. A field born
pre-filled with the subheadline would be stale the first day somebody edited the cover, and then
there would be two sentences and neither in charge. Deriving at the moment of publishing cannot go
stale, and nothing has to be kept in step.

**The chain may end at nothing, and that is an answer.** A cover's `subheadline` is `0..1`, so a
document can have neither — and no description is better than one invented from the business name,
which is a sentence nobody reviewed.

**`siteUrl` is not `buildSite`'s `baseUrl`.** That one says where *this build* is being served from
and is omitted for a download; this says where the owner is going to put the files. Reading one as
the other would put a sitemap in a ZIP. It exists because a preview image must be an absolute URL —
every scraper refuses a relative one — and a ZIP does not know what domain it will be opened under.

## A font the owner brought

*Since schema 1.14.0 ([ADR 0056](decisions/0056-an-own-font-travels-like-a-photograph.md)).* An
optional `fonts` array on the document, at most two records, each the shape of a face that travels
in the ZIP beside the page the way a photograph does.

| | |
|---|---|
| `id` | Eight lower-case hex digits, minted by the editor. The published file is named from it and from the face's role — `fonts/propia-<id>-<role>.<format>` — and never from anything the owner typed |
| `family` | The name the stack names first, read from the file's own `name` table and sanitised to the pattern every family must have. Not a gallery row's name and not another own font's, case-insensitively; not a CSS keyword |
| `kind` | Its species: `sans`, `serif`, `slab` or `display` |
| `faces` | `[regular]`, `[regular, bold]` or `[variable]`, each with the `format` the server sniffed (`woff2`, `woff`, `ttf`, `otf`); a variable face carries `wght: [min, max]` from `fvar` |
| `licence` | `{ declared: true, at }`: the owner's declaration that they hold a licence to publish it, and when. A literal `true` — the shape with `false` is refused, not stored |
| `licenceFile` | `txt` or `pdf` when the owner attached the licence text, which travels beside the font |

**It is a record, not bytes.** The faces live in the browser and with the account, as a photo's do.
A theme selects an own font exactly as it selects a gallery row — by the first family of a stack,
matched whole — and a font no stack names is allowed and ships nothing. The responsibility for the
right to publish the font is the owner's: the product carries their declaration and the text they
attach, and judges neither.

**Removing a font rewrites the stacks that named it** (`removeOwnFont`, sprint 29 día 5). The schema
cannot tell a stack that names a removed font from one that names a system family nobody sends, so
the verb that removes the record is what keeps a stack from naming a font nobody ships — the state
ADR 0028 prevents: every stack whose first family was
that font loses it and keeps the fallback chain it carried — the same rule as migration `0015`'s
`down`. Adding one (`addOwnFont`) is checked as the parser would check it, and the editor writes the
record and the stack in one step, so one «Deshacer» takes back both.

**A template leaves without the owner's fonts.** The advanced dossier §9's third-party templates are
phase 3 and nothing extracts one yet; when something does, the `fonts` record and the bytes stay with
the owner, because the declaration in it is theirs and covers their web and no other. Written here,
beside the field, so that the extraction finds the obligation where the field is.

## What never enters the document

These keys are rejected by the schema, not ignored. A test asserts the rejection of each one.

| Key | Where it belongs instead |
|---|---|
| `designTools` | The account. Depth is a property of the person looking, never of the site — that is the Wix trap the advanced dossier §2 exists to avoid. |
| `ownerId` | The database. |
| `locked` | The database. |
| `paymentStatus` | The database. |
| `subscription` | The database. |

The document describes a website. It does not describe who paid for it, who owns it, or what
they are allowed to do with it.

**Since sprint 15 that right-hand column names somewhere that exists** (ADR 0034). `ownerId` is a
real column — `public.sites.owner_id` — and it is what the row-level security policies compare
against the signed-in person, so «solo ves tus propias webs» is enforced in the database rather
than in a route handler. `designTools` has its own column on `public.accounts`, as below.
**`locked`, `paymentStatus` and `subscription` are deliberately still only destinations**: ADR 0034
§6 refuses to create a column with no verb, because an unused column is an invalid state waiting
for somebody to write to it. Locking and the transfer of ownership are the advanced dossier §8 and
get their own sprint; charging is ADR 0021's and stays deferred.

---

## Embeds are off by default

The renderer takes `allowEmbeds`, defaulting to `false`. With it off, an `embed` emits a marker
comment and its payload never reaches the output.

**Turning embeds on requires its own ADR.** It is the only surface on which we publish HTML we
cannot escape, and every other guarantee in this file assumes escaped output.

---

## The invariants

These identifiers and names are transcribed from `packages/schema/src/invariants-catalog.ts`,
which is the single source. A test reads this file and fails if any identifier or name below
has drifted from the constant.

| Id | Name |
|---|---|
| `INV_1` | Simple view opens every document and exposes every content field |
| `INV_2` | Removing a section layout yields content equivalent to the preset |
| `INV_3A` | Pure round-trip: revert(escalate(d)) equals d |
| `INV_3B` | No content loss across intermediate content edits |
| `INV_4` | Toggling the design-tools switch 100x leaves the document identical |
| `INV_5` | Publishing produces identical output with tools on or off |

### On `INV_3A` and `INV_3B`

*Amended by ADR 0002.* The original annex stated a single invariant — "escalating and reverting
returns a document identical to the starting one" — which could not hold: §5 of the same dossier
says surplus content is hidden and mobile-only adjustments disappear. Both cannot be true once
any edit happens in between.

So it is two invariants, and their scope is **content**:

- `INV_3A` is the pure case. Escalate and revert with no edits in between, and the document is
  equal on structure and content, ignoring timestamps.
- `INV_3B` is the real case. Across any sequence of content edits, no content id present before
  the revert is absent after it, except ids the user explicitly marked for deletion. What does
  not fit the preset is present with `hidden: true` — never missing.

Layout and breakpoint patches belong to the layout object, and losing them on revert is correct
by rule 1, not a defect.

The guarantee lives in the shape of the API rather than in a dialog: `planRevert` returns the
list of elements that do not fit, and `applyRevert` **rejects the operation** if any element on
that list arrives without an explicit decision. The interface's default for that decision is
"hide".

### On `INV_4`, and where its two halves are proven

*Completed in sprint 8. This section said the opposite for seven sprints, and the reason it could is
worth keeping: the sync test below checks that the identifiers and names match the catalog, never
that the prose around them is still true.*

The design-tools switch exists (ADR 0025). It lives in the browser's `localStorage` under a key of
its own, `retorika.designTools.v1`, separate from the autosaved session.

**Accounts arrived in sprint 15 (ADR 0034), so the row above now points at something real** — and
at two things rather than one. With an account the switch is a column on `public.accounts`, which
is where the dossier always put it, «del mismo rango que el idioma de la interfaz»; with no account
it is still that `localStorage` key, because ADR 0034 §2 kept the anonymous journey and somebody
who never signs in still gets a switch that remembers. ADR 0025 predicted that
`apps/editor/src/editor/designTools.ts` would be «the single file that moves»; it did not move, it
gained `apps/editor/src/account/designTools.ts` beside it. What has not changed is anything the
invariant is about: the switch is not in the document, not in the session, and still reached by no
save of either.

The invariant has two halves and they are proven in two places, because no one place can reach both:

- **The document has nowhere to store it.** Every fixture in the golden corpus is offered a
  `designTools` key and the schema refuses it — `packages/renderer/test/invariants.test.ts`. This is
  the half that belongs beside the corpus.
- **A hundred flips write nothing.** The real switch is flipped a hundred times over a real saved
  session and the stored bytes are compared — `apps/editor/test/designTools.test.ts`. A package may
  not import an app, so this half cannot live with the other one.

Both register under the canonical name, so `pnpm test:invariants` runs both and neither can be
dropped without the count changing.

What makes this hold by construction rather than by vigilance: the switch is deliberately **not** a
field of `StoredSession`. Autosave runs when the answers, the histories, the open variant or the page
change; the switch is none of those, so flipping it does not even reach a save. Were it a session
field, every flip would rewrite the document's serialisation — which is exactly the failure the
advanced dossier §4 names: «Si encender las herramientas escribe algo en el proyecto, hemos
reconstruido el problema de Wix.»

It also means `clearSession()` — «Volver a empezar» — throws away the draft and keeps the
preference. Restarting a site is a decision about the site; being someone who lays out pages by hand
is not.

`PROVISIONAL_INVARIANTS` in `packages/schema/src/invariants-catalog.ts` is consequently **empty**.
Adding an entry back is allowed and sometimes right; leaving one there after its gap closes is what
went wrong here.

---

## How this is enforced

Validation happens **on write, not on paint** (protocol Part 8.1). Every mutation goes through
`parseDocument`, so the editor cannot produce a broken document and the renderer does not have
to defend itself against impossible cases.
