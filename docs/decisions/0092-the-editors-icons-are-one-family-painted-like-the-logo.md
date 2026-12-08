# 0092 — The editor's icons are one family, painted like the logo

**Status:** proposed · **Date:** 2026-12-08 · **Decided by:** David, 3 de diciembre de 2026, on sprint 43 día 3's
proposals page (`docs/design/review/2026-12-los-iconos/index.html`): having read directions A, B and C and
the icons of today, *«quiero iconos más realistas sin importar que el tamaño de estos sea un poco más grande.
Pero iconos que se asemejen a la imagen del logotipo»*; on the fourth, D, *«hazlos más elaborados»*; and in
writing, **«D vale»**, the verbs' white disc included. · **Recorded by development, with the standing note that
development does not sign.** · **Relates to:** [ADR 0015](0015-interface-tokens-are-not-the-sites.md) (the interface's tokens),
David's decision of 26 October 2026 in `globals.css` («the two deep colours are for text, the two bright ones
for everything else», icons included — which this replaces for the editor's pictograms),
[ADR 0053](0053-chrome-is-drawn-in-screen-pixels-and-an-element-too-small-on-screen-keeps-its-corners.md)
(the canvas's chrome measured in screen pixels), [ADR 0072](0072-the-rail-has-two-layouts-and-the-layout-is-the-owners-in-this-browser.md)
(the rail's two layouts) · **Touches:** `apps/editor` only. A saved site does not change by a byte.

## Context

Sprint 43's inventory counted **41 hand-written `<svg>` in 14 files** and no rule about them: nine stroke widths
from 1.6 to 3.5, one grid serving «Diseño» and «A mano», «Mover barra» drawn two ways, three ticks, three
chevrons, five copies of the close cross. They followed the Feather/Lucide convention — round-capped strokes on
a 24 grid — which is what David called «los típicos de IA». Nothing of the mark's own language (the blocks, the
hammer, the cyan and the rose) had reached the chrome.

## Decision

### 1. Direction D: the blocks of the mark, as they are painted

Every pictogram is a small object built like the blocks of the «R»: a **gradient** in one of the logo's three
colours — sky `#04c8fc → #1e82fe`, blue `#167dfc → #388bfb`, rose `#ed2c68 → #f21a57` — or the **deep blue of the
hammer's trunk** `#1b4fd1 → #0b2f8f` for what holds; a **rim of 1.2** in the colour's own shade (`#0a74d8`,
`#0e5fd6`, `#c4164a`, `#082468`); and a **white shine** along its top. **No shadow**: the mark has none, and on the
proposals page its halo was the worst-contrasted edge. The same object in every state: the chosen rail item is
said by the tint, the deep-blue word and the rule, the three cues it had.

### 2. One meaning, one drawing — and the list is closed

`apps/editor/src/editor/icons.tsx` holds every pictogram by name: the rail's eight (`sections`, `style`, `photos`,
`pages`, `menu`, `share`, `design`, `collections`), `tools` (the radial menu's way back), `desktop` and `phone`, and
the section's ten verbs (`moveSection`, `up`, `down`, `look`, `byHand`, `duplicate`, `toPage`, `fields`,
`background`, `delete`). **No two names share a drawing**: «Diseño» is the mark's hammer and «A mano» is a grid
of four blocks with the rose one taken off it.

### 3. Larger, as David asked

26 px in the rail's 46 tile (22 in the phone's 28-high tile), 24 on the radial hub's disc of 44, 22 in a fan's
pill, 18 in the device switch, and **20 in the verbs' disc of 32** (`VERB_SCALE.icon`, which was 16). The tiles,
discs and pills keep their sizes.

### 4. The verbs stand on a white disc

A coloured object on the brand blue or the danger red does not read. The verbs' disc is now the surface with the
chrome's strong border (`CHROME_SCALE.surface`, `borderStrong`), the same for every verb; «Borrar»'s red is
carried by its own bin. A verb that cannot act fades to 0.4, by opacity alone: a `filter` in the canvas is the
arrival's and the words' (`motionBudget.test.ts`).

### 5. The icons carry the logo's colours

The chrome's rule of 26 October 2026 (`globals.css`) — the deep tones for words, **the bright ones for fills,
borders, outlines and icons** — no longer holds for the editor's pictograms: they carry the logo's own four. It
still holds for the chrome's words, fills, borders and signs; `globals.css` says so beside it.

### 6. Every instance paints with its own gradients

One module draws a name both ways: `<Icon>` in the application's React chrome, and `iconString` for the chrome
the editor writes into the canvas's frame. **Each instance defines its gradients under ids of its own.** A shared
sprite fails the moment the `<svg>` that defines it is `display: none` — a rail item hidden on a phone, a folded
panel — and every icon pointing at it stops painting.

### 7. Contrast: the rim carries the 3:1

WCAG 1.4.11 asks 3:1 of what identifies a control, and a gradient has no one tone to name. The rim does, in the
colour's own shade, and it clears 3:1 on every ground the rail draws on, measured on the pixels on día 3 and held
as arithmetic in `icons.test.ts`:

| Rim | On white (rest) | On `#f5f7fa` (pointer) | On `#e8f1fe` (chosen, hub) |
|---|---|---|---|
| sky `#0a74d8` | 4.66 | 4.35 | 4.10 |
| blue `#0e5fd6` | 5.79 | 5.40 | 5.09 |
| rose `#c4164a` | 5.90 | 5.50 | 5.18 |
| navy `#082468` | 14.36 | 13.38 | 12.61 |

The sky fill and the shine are under 3:1 by design — the sky of the logo starts at 1.97 on white — and the
antialiased edge of every icon, today's included, is under 3:1: neither is the criterion.

## What this does not decide — día 9's

- **The signs**: the close cross, the tick, the chevron, the arrowheads, Undo and Redo. A sign is a stroke, not an
  object; in D they are strokes of 2.2 in the deep blue.
- **«Mover barra»** in the verbs' row and on the text bar (four arrows, one drawing in both places).
- **The 11 px chrome**: a line's «antes», «después», «Quitar», a card's grip, «Añadir sección aquí»'s plus and
  the «Diseñada a mano» badge's pencil. A gradient at 11 px is a blur; they take the signs' rule.
- The questionnaire's and the panels' small glyphs.

## Consequences

- `apps/editor/src/editor/icons.tsx` (new): the table, `Icon`, `iconString`, `ICON_TONES`, `ICON_RIM`.
- `EditorShell.tsx` loses `RAIL_ICONS` and `TOOLS_ICON`; the device switch draws `desktop` and `phone`.
- `Editor.tsx`: the ten verbs read `iconString`; `.rb-action` is a white disc with the strong border; the blue and
  red disc rules are gone.
- `chromeScale.ts`: `VERB_SCALE.icon` 16 → 20.
- `apps/editor/test/icons.test.ts` (new); `chromeContrast.test.ts` asserts the white disc. Sabotaged: a drawing
  shared by two names, a rim under 3:1, ids shared by two instances — each red.
- Captures after, beside the proposals: `docs/design/review/2026-12-los-iconos/despues-*.png`.

## Note — the signs of the same family (sprint 43 día 9)

What §«What this does not decide» left to día 9, done. **A sign is one stroke on the 24 grid, round ends,
in `currentColor`**, so the place keeps its tone — the save's green, a checkbox's white, the badge's amber,
the line's ink — and **its width is set by its size alone**: 2.2 from 14 px, 2.6 at 13 and under, where a
thinner stroke paints no solid pixel (`signStroke`). The same module draws them: `<Sign>` and
`signString`, beside `<Icon>` and `iconString`.

One drawing per meaning, counted: **one cross** where there were five (the help line's two, the panels',
the download's dialogs', a line's «Quitar»); **one tick** where there were three («Guardado», «Menú»'s boxes,
the questionnaire's choice), drawn once by `ui-draw` where it was; **one chevron**, turned for «antes» and
open; **one arrow**, turned, for a line's «antes» and «después»; Undo and Redo; **«Mover barra» the same
drawing in the section's row and on the text bar** (sprint 42's decision *f*, applied to its second place);
**the six dots** for what changes an order («Páginas»' rows, a card); the plus of «Añadir sección aquí»; the
pencil of «Diseñada a mano»; the tools' switch, one drawing for «Mostrar las herramientas» on the bar and on
the phone's round button; and the questionnaire's search, information and alert. Its logo placeholder is the
family's `photos`.

**A guard** (`icons.test.ts`): no `<svg>` is written by hand in `apps/editor/src` outside a closed list with
its reasons — the family itself, the building mark, the radial hub's dots, «Menú»'s two 64 × 32 drawings, a
sniffed markup opening and a comment. The list may shrink; a new glyph typed beside its button is red.
Captured: `docs/design/review/2026-12-los-iconos/despues-signos-1280.png`.
