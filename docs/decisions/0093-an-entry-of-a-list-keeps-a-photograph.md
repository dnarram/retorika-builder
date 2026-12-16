# 0093 — An entry of a list keeps a photograph

**Status:** proposed · **Date:** 2026-12-13 · **Decided by:** David, 12 de diciembre de 2026, approving the
sprint 44 plan «La lista lleva fotos, y el móvil se mira antes de descargar»: his answer 4a (*the model,
«Equipo» and «Galería» as lists, the photograph in the ficha, and an optional photograph in «Servicios» and
«Precios»*), his adjustment 3 (*say what happens to the photographs the cards already carry, the owner's and
the bank's, and assert it*), his adjustment 4 (*counting and listing are two functions*) and his note 2 on
approving (*the test that ties counting to listing names its exception, and the exception expires by
itself*). Defaults *a*, *b*, *d*, *e* and *h* of the plan approved with it; **and his written decision of 13 December
2026** (quoted in «What changes in a saved site, counted»), which corrects *b* and *h*: a ficha with no
photograph never shows the template's. · **Recorded by development, with the standing note that development
does not sign.** · **Relates to:** [ADR 0033](0033-reusable-content-and-the-template-that-is-one-item.md)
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

### 2. A bound photograph draws the entry's, and a card's keeps none of its own

A leaf whose role is a photograph and whose binding names a field draws **that entry's** photograph
(`boundValue`), with the entry's `focus` and `alt`. **A card's bound photograph keeps no photograph of its
own** (David, 13 December 2026: «lo que nunca se dibuja no se cuenta, no se sube y no viaja en el ZIP»):
`bindLeaf` drops the value when it binds, and rule 1 refuses a card's bound photograph that has one. A page
per entry's cover is not a card: its own photograph is what a ficha with none shows (§5), so it stays.

**An entry may have no photograph**, and its card never shows the template's: it shows what the catalog
says a card without one shows — `cardHole`: **the hole** where the card requires a photograph («Galería»,
«Equipo»), **nothing** where it is optional. Rule 5 lets a photograph be absent from an entry and never
words; `addEntry` requires only words.

**`imageSourcesOf` names every photograph the document holds, drawn or not**, as it always has: a hidden
element's photograph is in it, because rule 3 keeps the element to come back. **Each entry's photograph
joins it as its own kind, `entry`**, after the pages' images — every collection's, including one no section
shows today. A card's template has none to name.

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
| No photograph | **No field**: the card shows the hole where it requires one, nothing where it is optional (§2) |

The template's photograph leaf is bound and **keeps no value** (§2). It cannot lack a photograph in
«Galería» or «Equipo», whose photograph is required; it can the day «Servicios» and «Precios» gain an
optional one (sprint 44 día 9).

`unbindList`, the exit, gives each card back **its entry's photograph**, as it gives back its words — and a
card whose entry has none gets what the catalog's `cardHole` says: the hole, kept in the card, or nothing,
the card's photograph hidden (rule 3). Binding an existing list to an existing collection binds every leaf,
the photograph included: a list of words alone bound to a «Galería» shows the hole in every card, **never
the template's**. Until 13 December 2026 the leaf stayed the template's own there; David's decision ended
that.

### 4. The shape is the card's; the point is the entry's (default *d*)

How a card's photograph is cropped — the gallery's 4:3, the team's square, a shape given by hand — belongs to
the card and is the same for every entry. **Which point the crop keeps belongs to each photograph**, so it is
on the entry's value (ADR 0084: «on the value and not on the placement, because it is a fact about the
photograph»).

**Chosen, sprint 44 día 8.** `setEntryPhotoFocus` writes it on the entry, clamped to whole percent and with the
middle stored as nothing, as `setImageFocus` does for an element; refused by name on an entry with no
photograph there. Two doors, one control (`FocusPicker`): «Punto» on the entry's photograph row in «Listas»,
and the same «Punto» on its row in «Fotos». Both ask one function, `listCrops`, whether any section shows the
list with its cards' photographs cropped — a «Galería», an «Equipo» — so the point is offered nowhere it would
move nothing, and never on the hole.

### 5. The page per entry shows the entry's photograph (default *e*, corrected by David)

ADR 0040's page per entry is born with a cover whose photograph was the catalog's marker, «the same on every
drawn page». When the collection carries a photograph, the cover's photograph is **bound to it**, so each
entry's page shows its own. **The frontier is the ficha, not the list** (David, 13 December 2026): a ficha
with a photograph of its own shows it; with the hole — which only exists where the photograph is required —
shows the hole, and the download warns; **with none, the page shows the cover its owner put on the
template, with no warning**, as it did before. Putting a photograph on one ficha changes no other ficha's
page, which `collections.test.ts` asserts on a list of three — one with its own, one with the hole, one with
nothing — and `una-pagina-por-ficha` draws every ficha as before. A page per entry created before today
belongs to a collection of words and does not change.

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

### 7. 1.28.0, and the way back loses the photographs (default *h*, corrected by David)

Migration `0029`. **`up` seals and moves nothing**: no entry carried a photograph before. **`down` is lossy and
says so**, as David decided on 13 December 2026: 1.27.0 has nowhere to keep an entry's photograph, so every
photograph leaves every entry, and each becomes **what its ficha would show without it**. The list stays —
its words, its sections, its page per entry and the links to it. A card whose photograph is required shows
the hole (a copy frozen with the migration, checked against the catalog's); a card whose photograph is
optional shows nothing, hidden; a page per entry's cover shows the one its owner put there. **No ficha
inherits another's photograph, and none the template's** — a card's bound photograph keeps none to fall
back on. The photographs themselves are the loss. Default *h* said «each card goes back to the template's
photograph»; that was the inheritance this decision forbids.

> **Note — sprint 44 día 7 (14 December 2026).** §6's exception expired: «Listas» offers a «Galería» and an
> «Equipo», `listPhotos` lists each ficha's photograph after the pages' (its words and its list; the first
> section that shows it as its address, «Listas» when none does), and `photoCountAndList.test.ts` holds
> «unlisted is exactly the backgrounds» again with nothing named beside it. In «Listas» a ficha's photograph
> is changed, put or quit through the editor's one picker — same sniff, cap and store as a card's, the bytes
> under `foto-ficha-<list>-<ficha>-<field>` — and a new ficha is born without one. `setEntryField` keeps a
> field's kind; `removeEntryPhoto` is the only way a field leaves an entry.

## What this does not decide

- **How a card's optional photograph is offered** — «Poner foto» on the card, and what «Servicios» and
  «Precios» draw with one (sprint 44 día 9). What an entry with none holds, and that it shows nothing where
  the photograph is optional, is decided above.
- **A link per card** (N8): a field may become a link the same way, and that is its own decision (sprint 45).
- **The editor**: the conversion's offer, the panel's rows, the photograph in «Listas» and its point (días 7
  and 8). *(When this was written nothing in the editor could make an entry's photograph; since días 7 and 8
  it can — «Listas» puts, changes and removes one, with its point. Corrected on sprint 45 día 5.)*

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
- **And every page of the corpus, rendered by #449's renderer and by this decision's:** 33 sites, 58 pages
  (every ficha of `una-pagina-por-ficha` and `contenido-reutilizable` among them), **0 differ**.

**The pull request that carried the model, #449, merged on 13 December 2026 before this decision arrived.**
The decision came the same day, and the pull request after it carries what it changed (§2, §3, §5, §7) and
this record.

**David's written decision, 13 December 2026, verbatim:**

> Apruebo que una foto ligada dibuje la de su ficha, en la tarjeta y en la página de la ficha, con su texto
> alternativo y con su punto en la propia foto. La forma es de la tarjeta; el punto viaja con la foto y vale para
> cada recorte, en cualquier sección que enseñe la lista.
>
> Una ficha sin foto nunca hereda la de la plantilla. Donde la foto es obligatoria, se ve el hueco y la descarga
> avisa. Donde es opcional, una ficha sin foto o con el hueco se dibuja sin foto, como hoy, y no avisa.
>
> La PR trae el recuento de webs guardadas, del corpus y de las cuentas, que cambian de aspecto. Si no es cero,
> para y vuelve.

And, asked where the frontier lies for a list of words alone with a page per entry, and about the way down:

> El resultado de la 1, pero con la frontera en la ficha y no en la lista, porque el día 9 una lista de palabras
> ganará fotos de una en una. Corrijo mi decisión: «nunca hereda la de la plantilla» es para las tarjetas. La
> página de una ficha: con foto propia, enseña la suya; con el hueco (que solo nace donde la foto es
> obligatoria), enseña el hueco y la descarga avisa; sin foto propia, se queda como hoy: la portada que el dueño
> puso en la plantilla, sin aviso. Poner la foto a una ficha no cambia la página de ninguna otra.
>
> Al bajar a 1.27.0, la lista se queda con sus palabras, sus secciones, sus páginas de ficha y los enlaces a
> ellas. Cada foto de ficha se convierte en lo que esa ficha enseñaría sin ella: el hueco donde la foto es
> obligatoria; donde es opcional, nada en la tarjeta y la portada que el dueño puso en su página. Ninguna ficha
> hereda la foto de otra. Además, en 1.28.0 la foto ligada de la plantilla de la tarjeta no guarda ninguna foto
> propia: lo que nunca se dibuja no se cuenta, no se sube y no viaja en el ZIP.

**Asserting the decision found two defects of the day before**, fixed with it: the ficha's cover wrote its grid
area over the photograph's inline point, so every ficha cropped at the middle; and `cardHole`'s first version
answered the hole for a required slot of words.

## Consequences

- **`SCHEMA_VERSION` is 1.28.0.** Every stored document opens through `migrateToCurrent` unchanged.
- **No saved site changes by a byte.** The 33 goldens of the corpus are identical; the renderer draws something
  new only for an entry that carries a photograph, and no entry can carry one before 1.28.0. Counted in the
  accounts the same way: zero, by construction.
- **A new fixture, `lista-con-fotos`**, with the owner's photograph, a bank photograph and the marker in one
  list shown in two sections, and its golden.

## Sprint 44 día 9 — the carta's photographs, counted (14 December 2026)

**What it adds.** An optional `photo` (`0..1`) first in a «Servicios» card and a «Precios» line
(`SERVICES_ITEM_SLOTS`, `PRICES_ITEM_SLOTS`): a card is born without one. Drawn above a service's name at 4:3,
to the left of a dish's line as a small square; a card without one is the card it always was.

**The doors.**
- **A card of its own**: «Poner foto en este servicio» / «… en esta línea» in the card's chrome, beside its
  arrows, by the editor's one picker; the photograph goes into the card's empty slot by `fillSlot`, first by
  the card's slot order, one step.
- **A list**: «Listas» offers a photograph row on every ficha wherever a section showing the list takes one —
  so a carta made a list, with no photograph yet, offers «Poner foto» on each dish. `putEntryPhoto` puts it,
  and in the same step gives every card template that takes it the bound leaf that draws it (no value of its
  own, §2), and binds the ficha page's first photograph if nothing there reads the list yet — keeping its own
  value, which is what a dish without a photograph shows there. «Una lista de palabras ganará fotos de una en
  una», as David's frontier anticipated.

**What warns** (David's adjustment 2 and decision *i*): a hole is a gap only where the card shows it.

- The marker in a card's optional slot **is drawn as nothing** — byte for byte a card without a photograph, in
  both targets — and «Fotos» neither lists it nor counts it.
- A ficha's hole — the marker, **and a ficha with no photograph at all** — is listed and warned about where a
  visible section showing the list requires the photograph («Galería», «Equipo»), and only there. **The second
  half is new today**: since día 7 a ficha with no photograph in a «Galería» drew the hole and neither «Fotos»
  nor the download said so, against «se ve el hueco y la descarga avisa».

### What changes in a saved site, counted

The renderer draws two new things, and a document can hold the first only from today:

1. **A photograph in a «Servicios» card or a «Precios» line**, and the two rules that draw it
   (`cardPhotoCss`) — **published only for a document whose such cards carry one**, so no other stylesheet
   gains a byte.
2. **The marker in a card's optional slot draws nothing.** Before today no card declared an optional
   photograph, so no saved card can hold one.

- **Corpus: 0 of 33.** The 33 goldens identical, byte for byte; the new golden is `carta-con-fotos`. The
  renderer's own test asserts that no other document of the corpus gains a byte of the new rules.
- **Accounts:** the read-only query in the pull request — sites with a photograph in a «Servicios» or
  «Precios» card (must be 0), and an upper bound of the sites whose «Galería» or «Equipo» list has a ficha with
  no photograph (they gain a warning in the editor, not a byte on the page). Checked against the corpus loaded
  into a Postgres: 35 sites, 1 and 2 — the two fixtures that hold each on purpose. **David runs it.**

**David's written decision:** pending — still, on 16 December 2026 (sprint 45 día 5). The day's pull request
was merged with the rest of sprint 44 before it arrived, so «a draft until it is here» no longer describes
anything; what is owed is the decision itself and the query's three numbers, and both are his.

