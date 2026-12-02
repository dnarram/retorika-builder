# 0090 — The tools hide, and the page takes the room

**Status:** proposed · **Date:** 2026-12-02 · **Decided by:** David, 2 de diciembre de 2026, planning
sprint 43 «Lo que se ve, y lo que se adjunta»: his brief *«el usuario debe poder esconder las herramientas
del panel lateral del editor para ver la página que está construyendo a pantalla completa, y volver a
desplegarlo cuando quiera»*, his answers 1a (the rail and the open panel hide; the bar and the help line
stay; the control is a button in the bar), 2a (the shortcut, **conditioned on a hand verification in a real
browser**, his adjustment 1), 4a (the same gesture in both rail layouts; a state of the session, not
remembered), and his adjustment 3 (**a state of its own, never `railLayout`'s `undefined`**). Defaults *a*
to *f* approved with the plan. · **Recorded by development, with the standing note that development does
not sign.** · **Relates to:** [ADR 0072](0072-the-rail-has-two-layouts-and-the-layout-is-the-owners-in-this-browser.md)
(the rail's two layouts, which gains a note), [ADR 0061](0061-the-canvas-lays-out-at-1280-and-scales.md) (the
canvas lays out at 1280 and scales to the room), [ADR 0053](0053-the-chrome-is-measured-in-screen-pixels.md)
§5 (the zoom changes without an edit), [ADR 0071](0071-an-instruction-lives-in-the-help-line-and-never-over-the-page.md)
(the line, which gains a note), [ADR 0042](0042-the-application-fits-a-phone.md) (the phone's bar, which
día 2 decides for) · **Touches:** `apps/editor` only. A saved site does not change by a byte.

## Context

The editor's shell is a column: the bar, and under it a row with the rail (80 px fixed, 56 radial) and
the canvas with its open panel (340 px). The canvas lays the page out at 1280 and scales it to the room
(ADR 0061): at a 1280 window the page is drawn at 0,79 with no panel and 0,62 with one; at 1024, at the
0,6 floor. An owner correcting a photograph's crop or reading their own headline sees it at two thirds.
Figma hides its UI with a key; Squarespace and Wix fold their panels with an arrow. Here nothing existed:
no «vista previa», no «pantalla completa», and the one state in which the rail was not reachable was the
building screen's `inert`.

The inventory of 2 December measured where the room goes. The 96 px gutters the canvas keeps on each side
when no panel is open weigh more than the rail itself: hiding the rail alone at 1280 gives 0,85; hiding the
rail and narrowing the gutters to the panel's 24 gives 0,96; at 1440, 1,00. The numbers measured on the
day are in §8.

## Decision

### 1. What hides: the rail, the hub and the open panel; what stays: the bar and the line

«Ocultar las herramientas» takes the rail (in either layout, strip and hub included) and whatever panel is
open — a rail panel or the fields drawer — off the page. The bar stays, with the page tabs, Deshacer,
Rehacer, the device toggle, «Descargar» and the account; the help line stays under the canvas (ADR 0071).
Editing goes on: a section is chosen, a text is written, a verb pressed, exactly as before. **Nothing is
closed**: the rail item and the drawer keep their values, so showing the tools again draws the same panel
that was open, as Figma and Wix return what there was.

### 2. One control, in the bar, that does not travel

A 30 × 30 button beside the device toggle, named «Ocultar las herramientas», `aria-pressed` while the tools
are hidden; its drawing is the page's frame with the rail's edge inside it and an arrow that folds it away
or brings it back. The same button in both states and in both layouts, so the way back is always where the
way out was (the box that is pressed does not travel). Not a tab on the rail's edge (Squarespace): a strip
left behind is not «the page at its size», and it would add a child to the row the walks read. Not a
floating control over the page on a desktop: ADR 0071 keeps the page clear, and the bar is there.

### 3. The page takes the room: the gutters go with the rail

With the tools hidden the `<main>` keeps the panel's 24 px gutters instead of the 96 of an open canvas.
The zoom is not a number of this decision: it is what `desktopLayoutWidth(available)` gives for the room
the shell measures (ADR 0061), and the shell already tells the canvas each time it changes (ADR 0053 §5).
Hiding is one more cause of the same notice; `--rb-zoom` follows and the chrome inside the frame keeps its
screen size.

### 4. The keyboard never falls on the body

Hiding by the shortcut with the keyboard in the rail or in a panel takes the nodes from under it. The focus
lands on the button of §2 — the one control that brings the tools back. Showing by the shortcut returns it
to where a closed panel would have left it (`focusAfterPanelClose`: the tool's rail button, or the hub,
quietly, so no fan opens) **only when the hide had taken it**; a hand that pressed the button keeps the
button. Escape does not show the tools: on the canvas Escape already lets go of what is chosen and closes
panels, and a third meaning is the superset mistake `shortcutFor` refuses.

### 5. The shortcut: one letter with Ctrl or ⌘ and Shift, chosen with the Spanish keyboard in front, verified by hand

`Ctrl/⌘ + Mayús + E`, a third verb of `shortcutFor` beside undo and redo: Shift is the binding, Alt
disqualifies, and no field keeps it (hiding is not an edit). Heard in the editor's document and in the
frame's, like undo. What it is not, and why:

- not `⌘\` (Figma): on a Spanish keyboard `\`, `[`, `]`, `{`, `}` and `|` need Option or AltGr, and Alt
  disqualifies every binding;
- not `⌘⇧H` (the first plan): Chrome for Mac opens the home page with it (its official list), and a walk
  could never have found that — `page.keyboard` delivers the event inside the page, and what the browser
  keeps for itself never arrives;
- `Ctrl/⌘ + Mayús + .` by `code: "Period"` is the second candidate if the first is kept by a browser.

**Verification by hand**, system by system, before this ADR is accepted (David's adjustment 1):

| Browser | Reaches the page? | Who, when |
|---|---|---|
| Chrome, macOS | **Yes.** Pressed with the editor open: the tools hid and came back | David, 2 December 2026, after PR #431 was deployed |
| Chrome, Windows | **Not verified** — no Windows machine at hand. Chrome's official list binds `Ctrl+Shift+E` to nothing; Edge neither | — |

Known from the lists: not in Chrome's for either platform; not in Edge's (`Ctrl+Shift+E` is unbound); not
in Safari's; in Firefox `Ctrl+Shift+E` opens the Network panel of the developer tools, for whoever uses them.

### 6. A state of the session, of its own

`toolsHidden` is a state of the open editor: not a word of the document, not a field of the stored session,
not a preference of this browser. An editor that opened with its tools hidden would look broken to whoever
opens it next, and ADR 0072 §5 remembers a *layout*, which this is not. **And not `railLayout`'s
`undefined`**: that value already means «a phone» to `railLayoutFor`, the layout switch, the offer and the
place Escape leaves the keyboard; a second meaning on it is the superset mistake. `toolsFor(layout, hidden)`
is the one function that reads both and says what the shell draws: `"fixed" | "radial" | "none"`.

### 7. The line says how to come back, and makes no offer

While the tools are hidden the quiet child of the help line says «Herramientas ocultas · ⌘⇧E para
mostrarlas» (the key by the machine, ADR 0052 §3; «el botón de arriba las muestra» on a touched screen),
where it would otherwise say the idle hint or make an offer. Nothing in the live voice: the owner did it.
The radial menu's offer is not made: its sentence points at a switch «al pie de la barra», and there is no
bar; the logo's offer waits too, its panel being out of sight.

### 8. Measured on the day (2 December 2026, Chromium)

Read from the walk «mide el zoom a 1024, 1280 y 1440» (`canvasZoom`: the frame's box on screen against
its own width), Chromium, a 900 px tall window:

| Window | Shown, no panel | Shown, «Estilo» open | Hidden |
|---|---|---|---|
| 1024 × 900 | 0,600 (at the floor, laid out at 1253) | 0,600 (at the floor, laid out narrower) | **0,762** |
| 1280 × 900 | 0,787 | 0,616 | **0,963** |
| 1440 × 900 | 0,912 | 0,741 | **1,000** |

The plan's arithmetic from the 30 October measurements (0,76 · 0,96 · 1,00) holds to the second decimal.

## What this does not decide

- ~~**The phone**~~ — decided on sprint 43 día 2; see the note below.
- **Whether the state is ever remembered** (David's answer 4a: no, for now).
- **Escape as a way back.** Refused here (§4); a later decision may revisit it with the canvas's Escape.
- **The icon's drawing**, which sprint 43's icon family (ADR 0092, if David chooses a direction) will redraw.

## Consequences

- One button in the bar, one chord, one state; the rail that goes is seen to leave, as the switched-away
  layout is (ADR 0072 §6).
- The walks that read the row's shape are untouched: with the tools hidden the row's one child is the
  canvas, which is the shape they already read for «no panel».
- `shortcutFor`'s table has three rows; its test says which chords are nobody's.

## Note — the phone: the bars go too, and a round button under the thumb (2 December 2026, sprint 43 día 2)

David's answer 3a, as built. On a phone (≤ 720) the rail is the bar along the foot and the bar above is
three rows (ADR 0042): neither takes width, and «the page at its size» means **both go**. With the tools
hidden the editor's `<header>` is `phone:hidden`, the bottom bar is not drawn, and the row gives back the
56 px it kept for it; the help line stays above the canvas (ADR 0071). Measured at 390 × 844: the card is
over 90 % of the screen's height.

**The way back is a button of its own**, since the bar that held «Ocultar las herramientas» is gone:
«Mostrar las herramientas», 44 × 44, round, bottom right over the safe area, only on a phone and only
while the tools are hidden. **Its ceiling is written**: `z-index: 19`, over the canvas's layers (a panel
11, the radial strip 12) and under every sheet, dialog and the building screen (20, later in the
document) — nothing that opens can be under it. A press on it gives the keyboard to the bar's button when
the bar is back. A press of the bar's button that hides the bar hands the keyboard to the round one.
Found on the day: a `fixed` element has no `offsetParent`, so «is it drawn» is read from
`getClientRects()`.

**On a touched screen the line names no key** and says «Herramientas ocultas · su botón las vuelve a
mostrar» — on an iPad the button is the bar's, on a phone the round one, and the sentence is true of both.
