# 0093 — An entry of a list keeps a photograph

**Status:** proposed · **Date:** 2026-12-13 · **Decided by:** David, 12 de diciembre de 2026, approving the
sprint 44 plan «La lista lleva fotos, y el móvil se mira antes de descargar»: his answer 4a (*the model,
«Equipo» and «Galería» as lists, the photograph in the ficha, and an optional photograph in «Servicios» and
«Precios»*), his adjustment 3 (*say what happens to the photographs the cards already carry, the owner's and
the bank's, and assert it*), his adjustment 4 (*counting and listing are two functions*) and his note 2 on
approving (*the test that ties counting to listing names its exception, and the exception expires by
itself*). Defaults *a*, *b*, *d*, *e* and *h* of the plan approved with it. · **Recorded by development, with
the standing note that development does not sign.** · **Relates to:** [ADR 0033](0033-reusable-content-and-the-template-that-is-one-item.md)
(a list's entries and the template that is one item, whose §5 made a field «a text and its marks»),
[ADR 0040](0040-a-page-per-entry-is-drawn-not-stored.md) (the page per entry, whose cover drew the
template's photograph under every entry), [ADR 0011](0011-sample-photos-per-sector.md)
(`sample`, which says a photograph is not the owner's), [ADR 0084](0084-a-photograph-has-a-shape-and-a-point-its-crop-keeps.md)
(the point a crop keeps, which lives on the value), [ADR 0059](0059-the-logo-travels-like-a-photograph.md) (one
walk for every image a document names) · **Touches:** `packages/schema` (**1.28.0**, migration `0029`),
`packages/renderer`, `packages/catalog` (the page per entry's cover), `packages/publisher`, `apps/editor`
(only to keep reading an entry's words; nothing in the editor can make an entry's photograph until día 7).

## Context

A «Galería» is four to eight photographs with a caption each; an «Equipo» is people with a photograph, a
name and a job. Both are lists of cards, and both are exactly what ADR 0033's reusable lists exist for: the
same people on the home page and on «Quiénes somos», the same dishes in two places, one change reaching every
section that shows them. **Neither could become a list.** A field of an entry was a text and its marks, so
`collectionFromList` refused any card carrying a photograph — rightly: kept as the template's, the one
photograph would have been drawn under every entry, the same face N times. And `boundValue` promised that a
bound photograph «draws its own value», which in practice would have been the template's.

## The decision

### 1. A field of an entry is a text or a photograph (default *a*)

`entryFieldSchema` is a union: the text arm it always was — `{ text, marks? }`, unchanged, so every stored
entry parses as it did — or **the photograph of an element, whole**: `{ kind: "image", src, alt, sample?,
focus? }`. The same value, not a narrower one, so everything that already knows a photograph knows this one:
`sample` still says it is the bank's or the grey marker (ADR 0011), `focus` still says which point the crop
keeps (ADR 0084), and replacing it will remove both, as it does on an element.

### 2. A bound photograph draws the entry's, and the template's own is drawn nowhere

A leaf whose value is a photograph and whose binding names a field draws **that entry's** photograph
(`boundValue`), with the entry's `focus`. The template's own value is never published — the same as a bound
text's own words.

**`imageSourcesOf` names every photograph the document holds, drawn or not**, as it always has: a hidden
element's photograph is in it, because rule 3 keeps the element to come back. So the template's own value
stays in it, and **each entry's photograph joins it as its own kind, `entry`**, after the pages' images —
every collection's, including one no section shows today. Measured against the other reading («only what is
drawn»): the account's reconciliation deletes from the bucket what the walk does not name, and «Deshacer», a
re-bound list or an unbound card can draw any of these again with no upload. A photograph sent and bundled
without being drawn costs a few hundred kilobytes; one deleted from the bucket costs the owner their photo.

**A leaf and its field agree on their kind**, and `checkInvariants` refuses a document where they do not: a
photograph bound to a text field, a text or a link bound to a photograph, a page per entry titled by a
photograph. `boundValue` throws on the same, explicitly, rather than drawing an empty box that gets published.

### 3. Converting a list hands each card's photograph over as it is (default *b*, adjustment 3)

`collectionFromList` admits a photograph. The field is named after the slot it came from (`photo`), like
every other field, and each entry gets **its own card's photograph, unchanged**:

| What the card carried | What the entry carries |
|---|---|
| The owner's photograph | The same `src`, still the owner's: nothing to upload again |
| A bank photograph | The same `src` **and its `sample`**: still «de ejemplo», still counted and warned about as one |
| The grey marker | The marker, `sample: "marcador"`: still a hole |

A card with no photograph where another card has one is **refused, and named**, today. It cannot happen in
«Galería» or «Equipo», whose photograph is required; it will be possible in «Servicios» and «Precios» the day
their cards gain an optional photograph (sprint 44 día 9), which decides what an entry with no photograph
holds. Inventing that answer here would decide día 9 by accident.

`unbindList`, the exit, gives each card back **its entry's photograph**, as it gives back its words. Binding
an existing list to an existing collection binds a photograph leaf only when the collection carries that field
as a photograph; against a collection of words alone the leaf stays the template's, as it always did.

### 4. The shape is the card's; the point is the entry's (default *d*)

How a card's photograph is cropped — the gallery's 4:3, the team's square, a shape given by hand — belongs to
the card and is the same for every entry. **Which point the crop keeps belongs to each photograph**, so it is
on the entry's value (ADR 0084: «on the value and not on the placement, because it is a fact about the
photograph»).

### 5. The page per entry shows the entry's photograph (default *e*)

ADR 0040's page per entry is born with a cover whose photograph was the catalog's marker, «the same on every
drawn page». When the collection carries a photograph, the cover's photograph is **bound to it**, so each
entry's page shows its own. A page per entry created before today belongs to a collection of words and does not
change.

### 6. Counted today; listed in «Fotos» the day one can exist (adjustment 4, note 2)

`imageSourcesOf` and `uploadSourcesOf` gain the entries' photographs **today**, before anything in the editor
can make one: the download counts them against `MAX_PHOTOS` and sends their bytes, and the account keeps them,
so no saved site can ever hold a photograph the count does not know. `listPhotos`, the «Fotos» panel's walk,
**does not list them yet** — not until the editor can make one (día 7, when «Equipo» and «Galería» become lists
and the panel gains a row per entry's photograph).

**That is an exception, and it is named where the difference is held.** `photoCountAndList.test.ts` asserts
that what is sent and not listed is the backgrounds **and, while the editor cannot convert a list with
photographs, the entries' photographs** — and asserts in the same test whether the editor can. The day
`collectionCandidates` offers a «Galería», the exception no longer applies and the test demands the rows. Until
then the offer stays hidden **explicitly**: it used to be hidden by the verb's refusal, which this ADR removes.

### 7. 1.28.0, and the way back loses the photographs (default *h*)

Migration `0029`. **`up` seals and moves nothing**: no entry carried a photograph before. **`down` is lossy and
says so**: 1.27.0 has nowhere to keep one, so every photograph field leaves every entry, and every leaf bound to
one — in a card, or on a page per entry's cover — loses its binding and draws its own value again: **each card
goes back to the template's photograph**, the state ADR 0033 had.

## What this does not decide

- **What an entry with no photograph holds** where the photograph is optional, and whether the hole is drawn
  or warned about there (sprint 44 día 9; the plan's rule: only a required photograph warns).
- **A link per card** (N8): a field may become a link the same way, and that is its own decision (sprint 45).
- **The editor**: the conversion's offer, the panel's rows, the photograph in «Listas» and its point (días 7
  and 8). Today nothing in the editor can make an entry's photograph.

## What changes in a saved site, counted

The renderer draws three new things, and each of them needs what no saved site can hold before 1.28.0:

1. **A bound photograph draws its entry's** (`boundValue`). It needs a photograph leaf with a binding to a
   field — which nothing in the editor wrote before today: `bindFor` bound only words, `collectionFromList`
   refused a card with a photograph, the page per entry's cover photograph was born unbound.
2. **That photograph's point, inline on its `<img>`.** The same condition.
3. **The stylesheet keys no point to a bound photograph's own value** (`photoShapeCss`). The same condition.

- **Corpus: 0 of 33.** The 33 goldens are identical, byte for byte; the only new golden is `lista-con-fotos`.
- **Accounts: 0 of 3.** The read-only query in the pull request (sites with a bound photograph; sites with a
  photograph in an entry), run by David in Supabase on 13 December 2026: 3 sites, **0** with a bound photograph,
  **0** with a photograph in an entry — what the construction above said.
- **David's written decision:** *pending — asked for in the pull request of sprint 44 día 6, before it merges.*

## Consequences

- **`SCHEMA_VERSION` is 1.28.0.** Every stored document opens through `migrateToCurrent` unchanged.
- **No saved site changes by a byte.** The 33 goldens of the corpus are identical; the renderer draws something
  new only for an entry that carries a photograph, and no entry can carry one before 1.28.0. Counted in the
  accounts the same way: zero, by construction.
- **A new fixture, `lista-con-fotos`**, with the owner's photograph, a bank photograph and the marker in one
  list shown in two sections, and its golden.
