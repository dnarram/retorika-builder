# 0087 — A section changes page, and is dragged where both show

**Status:** proposed · **Date:** 2026-11-26 · **Decided by:** David, 25 de noviembre de 2026, planning
sprint 41 «Estirar, agrandar y mover»: among what also enters the sprint he chose *«Secciones
arrastradas»* and, asked where, *«En los dos»* — «Páginas» and the canvas — with «a una página
existente», which until now did not exist. · **Recorded by development, with the standing note that
development does not sign.** · **Relates to:** [ADR 0022](0022-a-page-is-born-by-converting-a-section.md)
(a page is born by converting a section), [ADR 0040](0040-a-page-per-entry-is-drawn-not-stored.md) (a page drawn once per
entry), [ADR 0043](0043-the-menu-splits-in-two-and-the-owner-chooses.md) and [ADR 0057](0057-the-header-is-the-owners.md)
(the menu and the header's button follow a section) · **Touches:** `packages/schema` (a verb, no schema
change), `apps/editor`. A saved site does not change by a byte; a moved section is published where it
now is.

This ADR is written in parts. **Día 9** (this section) is the verb and the canvas's list; **días 10a and
11** add the drag in «Páginas» and on the canvas, as amendments below.

## Context

A section could leave its page in one way only: by becoming a page of its own (`sectionToPage`, ADR
0022), which leaves an avance behind. To put «Galería» on the page «Qué ponemos» already had, the owner
had to make a third page and fold it back — which lands the section where the avance was, on the wrong
page. `moveSection` moved a section within its page and nowhere else.

## Decision

1. **`moveSectionToPage(doc, sectionId, pageId, index?)`**, in `conversion.ts` beside the two verbs it
   lives between. The section keeps its id, its layout and its content and lands on the other page — at
   `index`, or last and before a footer that closes the page. One document, so **one step** and one
   «Deshacer». It leaves **no avance**: the owner chose where it goes, and the menu follows it.
2. **Refused rather than guessed**, as `sectionToPage` refuses: the cover, the footer and an avance stay
   on their page (the same three, for the same reasons); a page drawn once per entry, on either side, keeps
   its sections (they read an entry, ADR 0040); and the page it is on and a page that does not exist are
   errors. `pagesToMoveTo` asks the same questions, so the editor offers exactly what the verb accepts.
3. **Every link keeps going where it promised, both ways.** On the old page `#sec-x` becomes
   `./destino.html#sec-x`; on the new page `./origen.html#sec-x` becomes `#sec-x`; on any third page
   `./origen.html#sec-x` becomes `./destino.html#sec-x`; and inside the moved section an anchor to a
   section it left behind becomes `./origen.html#…`, while a link into its new page becomes a plain
   anchor. `listDeadDestinations` finds nothing the move did not find before. The header's button
   needs no rewriting: it names its destination by section id and the renderer builds the href.
4. **«A página» on the canvas.** While the site has no other page the section may go to, there is
   nothing to choose: the button makes a page as it always has, with its old name. Once there is, its
   name is «Llevar esta sección a otra página» and it opens a list — «A una página nueva» while the site
   has fewer than five pages, then «A «{page}»» for each page `pagesToMoveTo` returns. The list is the
   composition menu's chrome and keyboard: it opens on its first choice, the arrows walk it, Escape
   closes it on the button and writes nothing.

## Consequences

- A section can be carried to any ordinary page and back with the same verb, its links following.
- The button changes its name with the state of the site, and says the truth in both: it makes a page
  where that is the only thing it can do, and asks where it is otherwise. A list with one choice would
  have been one press more for every first conversion and the same answer.
- What is **not** here, by name: moving a section to a page per entry, or from one (refused by design,
  ADR 0040); the drag (días 10a and 11).

## Measured

`conversion.test.ts`: placement before the footer and at a clamped index; the three link rewrites and the
untouched link, with no dead destination; the six refusals; the offer equal to what the verb accepts;
there and back. `documentHistory.test.ts`: one step, one «Deshacer». A walk at 1280: «Qué ponemos»
converted with one press; on the gallery the button's name is the list's, Enter opens it on «A una
página nueva» beside «A «Qué ponemos»», Escape closes it on the button and nothing moves; choosing «A
«Qué ponemos»» keeps two tabs, takes the gallery off the home page and its menu entry, and the gallery is
on the other page; one «Deshacer» puts it back in both. **Sabotaged**: the old page's links not rewritten
and the moved section's own anchors not rewritten (two red each); the existing page's choice making a new
page (the walk red at the tab count).

## Amendment — the sections in «Páginas» (sprint 41 día 10a, 27 November 2026)

**Where both show.** «Páginas» lists every page, so it is the one place a section and the page it may
go to are in sight together. Each page now has «Secciones (n)», folded until asked so the panel stays
a list of pages; unfolded, each section is a row with its name — the owner's own word or the short name
of its kind — six dots, «Subir», «Bajar» and, where `pagesToMoveTo` offers any, «A otra página».

**Carried by its dots.** The dots take the `grab` cursor (and `grabbing` while carried) and
`touch-action: none`, meant to let a finger on the phone's sheet carry the row rather than scroll —
measured only with a mouse in a phone-sized window, so the finger is the close's tour on the iPad. While
carried the row is dimmed and a line marks the gap it would land in — the gap nearest the hand,
above any row or below a page's last (`gapAt`). Let go, it writes one step: `moveSection` within its
page, **the carried row counted out** below itself (the gap under the next row is one place down,
since `moveSection` takes the index the section ends at), or `moveSectionToPage` at that gap on
another page, held above a footer that closes it (`dropOf`). A gap on a page it may not go to draws
no line and writes nothing. Escape lets go writing nothing.

**The keyboard has the same answers** — the dots are a pointer's convenience and hidden from the
accessibility tree, as the alternative WCAG 2.5.7 asks for is the three buttons beside them, named
for their row («Subir «Galería»»). After a move the keyboard goes back to the row: to the verb
pressed while it still applies, otherwise to the row's first verb that does; a row sent to another
page unfolds that page and the keyboard lands there. The cover and the footer have no «A otra
página» (absent, not disabled), as the canvas has none for them.

**Also**: `editor.help.keys.grip` said «↑ ↓ mover la sección» on the grip that moves the text bar
(`textGripKeyAction`); it says «↑ ↓ mover esta barra · Esc: volver al texto». And the help line for
«Páginas» adds that sections are moved by their dots.

**Measured.** At 1280 with «Qué ponemos» made a page: «Secciones» folded on both pages; the home's
rows read in the canvas's order; the second row let go above the fifth ends fourth, in the panel and
the canvas; Escape while carrying draws no line and moves nothing; «Subir «…»» from the keyboard moves
it one up with the keyboard still on «Subir»; the cover offers no other page and the gallery does;
the gallery carried above «Qué ponemos» is first on that page and gone from the home's canvas; one
«Deshacer» brings it home; «Bajar» keeps the keyboard; «A otra página» → «A «Qué ponemos»» from the
keyboard lands the row on the other page with the keyboard on it. In a 390 × 844 window, the panel a
sheet, the third row carried by the mouse above the second is second. **Sabotaged**: the carried row not counted
out (the unit test and the walk red); Escape ignored (red); the keyboard not given back — green for
«Subir» and «Bajar», because React keeps a focused row in the document when it reorders a list, and
red once the walk sent a row to another page, where it is a new element.

## Amendment — the section carried on the canvas (sprint 41 día 11, 27 November 2026)

**Its own grip** (decision i): six dots on a verb's disc, beside «Subir» and «Bajar» — the order's two
buttons — and not the bar's «Mover», which moves the bar: one meaning per grip. Its word under the hand
is «Arrastrar». It is a pointer's convenience: `tabindex="-1"` and `aria-hidden`, so every Tab count in
the walks is what it was, and the alternative WCAG 2.5.7 asks for is the two buttons it stands beside.
**Absent** on the cover and the footer, which keep their places, and where the page has no other gap
to go to.

**The section does not travel.** It is taller than the screen more often than not, so the gesture
means «change the order», as on a phone (ADR 0049 §7): past the threshold the section dims where it is
and a line marks the gap it would land in — the gap nearest the hand (`sectionGapAt`), **none above a
cover that opens the page and none below a footer that closes it**. At either of its own two gaps the
line is not drawn and letting go writes nothing.

**The canvas scrolls under the hand.** Near its top or bottom — a band of 56 screen pixels, divided
by the zoom so it is the same under the hand at every zoom — the canvas scrolls on its own, faster the
deeper the hand is, up to 18 screen pixels a frame (`autoScrollStep`); the wheel scrolls it too, and
the gap follows the scroll rather than waiting for the hand to move.

**Escape**, a cancelled pointer or a lost capture let go writing nothing; letting go writes **one**
`moveSection`, the carried section counted out below itself (`sectionDropIndex`).

**Measured** at 1280 on the restaurant: the cover has no grip, «Qué ponemos» has one right after
«Bajar», `grab` and out of the Tab order; carried a little and Escape, it dims, the line is drawn,
nothing is written; carried up over the cover, with nothing but its own gap up there, no line, and
letting go writes nothing; held at the canvas's bottom the canvas scrolls over 200 px on its own; the
wheel, a notch at a time, brings the section three below under the hand, and the line is there, at its
top; let go, «Qué ponemos» is two places down, one step; one «Deshacer» puts it back. **Sabotaged**:
the section not counted out (two unit tests and the walk red); a gap above the cover (red: the line
drawn over the cover); no autoscroll (red at the scroll — first at the Escape step, which leaned on the
canvas scrolling, and was made a short carry well inside the canvas); Escape ignored (red).

The menu audit (`pnpm audit:menus`) reads the header and never the section's cluster (no
`.rb-actions` in `apps/editor/audit/`); it is run anyway, as the plan says, and its line is in the PR.

## Note — the cover and the footer are not fixed: the grip allows what «Subir» and «Bajar» allow (sprint 42 día 3, 30 November 2026)

**Decided by David on 28 November 2026**, planning sprint 42 (answer 6 to the costed question «Subir/Bajar
frente al asa»): *«el asa permite lo que los botones permiten»*. Día 11 above kept two gaps closed — none
above a cover that opens the page, none below a footer that closes it — while the two buttons beside the
grip had always moved a section past them (`moveSection` clamps to `[0, n]` and nothing else). Two
rules for one order; this note makes them one. **A note and not a new ADR**: the decision of día 11 is
amended in its own file, as this ADR's own amendments are.

**Measured before it was freed** (David's adjustment 2 approving the sprint): the fixture
`portada-segunda` — «Qué hacemos» first, the cover with its photograph behind the words second, the
footer third and «Cómo llegar» last, under a sticky transparent bar with the sections' menu — proves
what rested on the cover's place and the footer's. The one `h1` stays on the cover wherever it stands
(`h1SectionIds`) and the section before it is an `h2`; the outline opens with that `h2` and the `h1` comes
fifth, climbing by one at most, and axe passes it at every impact (`heading-order` included) at 1280,
390 and 320; the sections' menu lists the document's order; the footer is drawn once, where it is, and the
page does not repeat it at the end (`borrowedFooter` only where a page has none); the room under the
transparent bar goes to whichever section is first (`main > .rb-section:first-child`), so the bar lies
over the services' `surface` in ink — the pair every palette is proved on — and covers no word; fixed, it
condenses to glass and the page moves exactly the scroll; and the download gate's warning about a bar
over a photograph follows the order, not the page (`headerOverPhoto` reads the first section). **One
consequence named and not changed**: the cover's photograph loads lazily once another section is above
the fold (`aboveTheFold` is the first section's alone) — recorded here for a decision of its own if a
cover second ever matters for the first paint.

**What changes.** `sectionGapAt` offers every gap, 0 to n; the grip appears on the cover and the footer,
on any page with two sections or more (decision *e*); the line is drawn above the cover and below the
footer, and letting go there puts the section first or last. The two grips say what they move: «Mover
sección» on the section's cluster and «Mover barra» on the text bar, whose icon is four arrows — the
six dots stay for what changes an order (decision *f*). While a section or a card is carried, Escape is
heard on the editor's own window as well as in the canvas: the inventory found it failing with the
keyboard in a panel.

**Measured** at 1280 on the restaurant: the cover has the grip and it says «Mover sección»; held, the
help line says where to let go; carried under «Qué ponemos», the line stands on the next section's top,
letting go makes the cover second in one step and the line says «Sección movida» once; «Deshacer» puts it
back; with the keyboard on «Páginas», Escape half-way lets go writing nothing. The día 11 walk now
carries «Qué ponemos» above the cover and back. `portada-segunda`'s golden is the witness; the 28
others are byte-identical.
