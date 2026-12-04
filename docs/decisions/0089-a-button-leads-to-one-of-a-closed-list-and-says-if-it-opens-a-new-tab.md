# 0089 — A button leads to one of a closed list, and says if it opens a new tab

**Status:** proposed · **Date:** 2026-12-01 · **Decided by:** David, 28 de noviembre de 2026, planning
sprint 42 «Todo lo que se pulsa lleva a algún sitio»: answer 3, *«el vocabulario de destinos (WhatsApp,
SMS, fichero, pestaña nueva)»* as the day-6 feature, and his adjustment 3 approving the plan — the file
moves to sprint 43 because it needs a bucket of its own, and *the new-tab link tells screen readers*.
Defaults *k* (new tab only for an outward link, with words for a screen reader) approved with the plan.
· **Recorded by development, with the standing note that development does not sign.** · **Relates to:**
[ADR 0079](0079-a-link-in-the-canvas-is-edited-first-and-followed-on-purpose.md) (what a link leads to,
and the closed list of what is dead, which gains a note), [ADR 0027](0027-a-mark-moves-with-the-text-under-it.md) (a
link's words carry marks) · **Touches:** `packages/schema` (**1.25.0**, migration `0026`),
`packages/renderer`, `apps/editor` («Campos»). A saved site does not change by a byte.

## Context

«A dónde lleva» was one free box since sprint 3. Sprint 42 día 1 made it understand three shapes typed
without their scheme (a phone, an address, a domain) and judge the rest; but a button could not lead to
a WhatsApp chat or an SMS without the owner knowing their URLs, and nothing could open in a new tab —
which a reservations system, a menu on another web or a shop elsewhere is usually expected to do.

## Decision

1. **Five things a button can lead to outside the site, each with its box.** «Campos» offers «Lleva a»:
   «Teléfono», «WhatsApp», «SMS», «Correo», «Un enlace de fuera». Each option has its own box, label
   and example; what is typed is composed into the href (`composeDestination`): `tel:`, `sms:`,
   `mailto:`, `https://wa.me/<digits>`, `https://`. A section or a page of the site is «Otro sitio» and
   keeps the free box — the canvas's bar chooses those (ADR 0079). A saved href opens on its own option
   (`destinationKind`, `destinationText`, pure, in the schema).
2. **WhatsApp needs a country, and a bare nine-digit number is Spanish.** `wa.me` takes nothing else; this
   product is for businesses in Spain, so «612 345 678» → `https://wa.me/34612345678`. `+` or `00` before
   a number says its own country. A call and an SMS keep the number as written — no country is invented
   where none is needed, as day 1 does.
3. **What does not fit the option is kept as typed, never dressed as it.** «#nada» in the phone's box is
   not `tel:#nada` — which ADR 0079's closed list would call alive, a scheme with something after it —
   but «#nada», which that list calls dead and the download stops. A phone or an address typed in the
   web's box is read as day 1 reads it, and the select moves to what was written; choosing an option
   carries the box over when it fits and empties it otherwise.
4. **A new tab only for a link that leads outside the site** (default *k*). `linkValue.target?:
   "blank"`, refused by `parseDocument` beside anything but an `http(s)` href: a section, a page of the
   site, a call or an e-mail opened in a new tab is the known mistake. «Campos» offers «Abrir en una
   pestaña nueva» under «Un enlace de fuera» only, and drops it when the destination changes to
   anything else.
5. **And the visitor is told.** The renderer writes `target="_blank" rel="noopener"` and an
   **`aria-label` that begins with the visible words** and adds «(se abre en una pestaña nueva)»
   (`packages/renderer/src/locales/es.json`). **Not the hidden `<span>` default *k* named**, for the
   reason the avance's link already gives in `build.ts`: the canvas edits a link by its `textContent`,
   and a hidden child would be swallowed into the stored words on the first click. WCAG 2.5.3 holds
   because the name begins with what is seen. Absent `target`, not a byte of a link changes.
6. **Schema 1.25.0, migration `0026`.** `up` seals. **`down` is lossy, and says so**: 1.24.0 has nowhere
   to keep a new tab, so every `target` goes, in a card too.

## What this does not decide, by name

- **A file to download** (a PDF menu): its format, its ceiling, what is sniffed, the account's `archivos`
  bucket with its row-level policies (`packages/db`, its own migration), `fileStorage.ts`, and the
  download's door for «ficheros sin subir». Costed at 1.5 days and moved to sprint 43 (David's
  adjustment 3), because the account's `fotos` bucket admits only JPEG and PNG.
- A new tab for the header's button, whose href the renderer derives.
- The canvas's bar: it keeps its own select of sections and pages, and its «fuera» door to «Campos».

## Measured

`destinations.test.ts`: the kind of every saved href, the five compositions and back, WhatsApp's
country (+351, 0033, a bare nine), and what does not fit kept as typed. `migrations.test.ts`: up seals,
down drops every target, a round trip, and a new tab refused beside `#sec`, `./carta.html`, `tel:`,
`mailto:` and empty. `sectionFields.test.ts`: a new tab alone is a write, and is dropped beside a call.
`new-tab.test.ts`: `target`, `rel` and the words together on the two links of the new fixture
`destinos`; nothing of it on the rest of that fixture nor anywhere else in the corpus; the same in the
canvas. The 34 earlier goldens are byte-identical; `destinos` is new. A walk at 1280: the reservations
button opens on «Un enlace de fuera», «Abrir en una pestaña nueva» writes `target`/`rel` on the canvas;
a secondary link chosen as «WhatsApp» with «612 345 678» writes `https://wa.me/34612345678`; the ZIP
carries both, the tab with its words; reopened, «Campos» shows «WhatsApp» with «+34612345678» and the box
ticked. **Sabotaged:** `target` without `rel` (three red); without the words (two red); the rule taken
out of the schema (red at `#sec`).

## Note — the file arrives, and the new tab gains a scheme (4 December 2026, sprint 43 día 6, ADR 0091)

The kind this ADR moved to sprint 43 is here: «Un fichero (PDF)», `href: "archivo:<id>"`, the bytes in the
ZIP at `archivos/<name>.pdf` ([ADR 0091](0091-a-button-leads-to-a-file-of-the-site-and-the-file-travels-with-it.md)).
**The new tab is no longer for `http(s)` alone**: `NEW_TAB_HREF` admits `archivo:` too, because a PDF opened
in the same tab leaves the site with no way back on a phone, and answer 6a makes it the default for a file.
The words for a screen reader are the same. A file link is not «de fuera»; it is the second kind, after the
outward link, that may open a tab — and still the only two.
