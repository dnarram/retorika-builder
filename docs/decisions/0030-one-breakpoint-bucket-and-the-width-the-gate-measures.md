# 0030 — One breakpoint bucket, and the canvas shows the width the gate measures

**Status:** **accepted** · **Date:** 2026-10-02 ·
**Decided by:** David, 2 October 2026, approving the sprint 12 plan — asked which of three things to
do with the tablet hole, and chose «el esquema lo rechaza» ·
**Accepted by:** **David, 2 October 2026 — not direction** ·
**Touches:** the advanced dossier §4 (which it **does not keep**),
[ADR 0004](0004-role-vocabulary-v1.md) (the minor/major asymmetry this reads against),
[ADR 0026](0026-the-switch-is-the-line-between-references-and-exact-values.md) §2 (whose overflow
check is the gate below), document rule 7, protocolo Part 14's Fase 3 — «control por dispositivo»

> **Signed the day after it was written, and «accepted» means David, not direction** — the same as
> ADRs 0026, 0027, 0028 and 0029. It went up `proposed` with the day 4 pull request because the
> decision was his and the file was not; he read it and accepted it with the day 5 branch.
>
> **Direction has not looked at it, and this one touches a dossier.** The advanced dossier §4 is an
> approved document and §4's promise is the thing this ADR declines to keep. That is said here, in
> the header, because an accepted ADR gets cited afterwards by people who were not in the room.
>
> **Two things in one ADR, and they are one decision.** Both are the same sentence said twice: *the
> editor must not hold a state it cannot publish, and must not measure one width while showing
> another.* The tablet bucket was a shape the schema accepted and the renderer refused; the mobile
> canvas was a width the gate measured and the canvas did not show. Separating them would file the
> same reasoning twice.

## Context

### A document the product could build and could not publish

Measured, not recalled:

| | |
|---|---|
| `packages/schema/src/document.ts` | accepted `breakpoints.tablet` as an optional array of patches |
| `packages/renderer/src/build.ts` | **threw** on a non-empty one, since sprint 8 |

So a document carrying a tablet patch was valid, storable and autosavable, and was refused at the
one moment that mattered — the download. That is an invalid state the schema held open and the
renderer repaired, which is the wrong way round: the cheap place to refuse a shape is where shapes
are decided.

**Nothing could produce one.** The editor writes mobile patches only (`setMobilePatch`); the
questionnaire and the catalogue never touch breakpoints. So the hole was reachable only by hand.

**But the key was everywhere.** `packages/catalog/src/layout.ts` wrote `breakpoints: { tablet: [], mobile: [] }`
into **every section layout it ever built**, so nine stored documents carry the key — three fixtures
and six prototype documents — and every single one holds `[]`. The key present, never a patch.

### A warning that sent the owner where the problem is not

Three widths, and the owner never saw the one they were told about:

| Where | Width |
|---|---|
| `overflowCheck.NARROWEST_WIDTH` — what the pre-download gate measures | **320** |
| `EditorShell` — the canvas in the mobile device view | **400** |
| `build.ts` — where rule 7's patch takes over | **720** |

The gate's own words are «A 320 píxeles de ancho —el móvil más estrecho— … **Míralo en la vista de
móvil**». The mobile view was 400 pixels wide, where what it had just measured does not happen.

**The 400 has no recorded reason.** It arrives in one commit, `900804d`, whose message says only
that the canvas narrows «and the renderer's own responsive CSS takes over» — which 720 already
decides, so any width below it would have done. And **mockup 14 draws the phone at 330px with 12px
of padding**, about 304 of page: the approved drawing was never 400 either.

## The decision

### 1. The schema refuses a tablet bucket

`breakpoints` holds one key, `mobile`. Migration `0005` strips `tablet` where it is present, and the
renderer's throw is **removed** rather than kept.

**Why removed, against the sprint plan's own expectation.** The plan said the guard should stay as a
dead one that documents the rule. Once the schema refuses the shape, keeping it means casting past a
type that states the bucket cannot exist in order to look for it — and the renderer re-validates
nothing else the schema guarantees: not the role vocabulary, not that a placement names a real
element. One place knows the shape, and it is the one whose job that is. The refusal moved; it did
not disappear, and the test moved with it.

### 2. It is a minor, 1.3.0 → 1.4.0, and migration `0003` is why

ADR 0004's asymmetry says removing breaks and bumps the **major**. It says that of the role
vocabulary and the token namespace, not of a structural key, so it does not settle this on its own.

**Migration `0003` does, and it is the closest precedent in the repository.** It closed the style
vocabulary — a *narrowing*, where `{"wobble": …}` parsed yesterday and does not today — and took a
**minor**, on one argument: «the set of affected documents is empty». The same is true here and was
counted rather than assumed: no producer writes a tablet patch, no stored document carries one, and
the renderer refused one anyway.

**And, exactly as `0003` warned of itself, that window was open once.** The day somebody writes a
real tablet patch, `up` has to choose between dropping it silently and locking them out of their own
site. There is a test named after that case so the choice is visible rather than discovered.

### 3. The mobile canvas is the width the gate measures

`NARROWEST_WIDTH`, **imported** from `overflowCheck.ts` rather than written a second time. One
number: the width the warning names, the width it measures, and the width the owner is sent to look
at are now the same 320.

## What this does not decide

**It does not keep the advanced dossier §4's promise**, which reads «Escritorio, tablet y móvil,
editables», and it does not pretend to. A tablet breakpoint is a third stylesheet width, a third
device in the toggle and a third patch target; it belongs with «control por dispositivo» in the
protocol's Fase 3, and nobody has asked for it. **What changes today is only that the document can
no longer hold a half of it that never worked.**

It also decides nothing about what «mobile» should look like beyond its width, and nothing about the
three adjustments rule 7 allows, which are unchanged.

## Consequences

- **`SCHEMA_VERSION` is 1.4.0.** A stored session or a prototype document written before it opens
  through `migrateToCurrent`, which strips the key — including the six session records under
  `docs/design/prototype/`, which are left exactly as the sessions produced them.
- **The golden corpus does not move**, and that is the check rather than the hope: an empty array
  drew nothing, so removing it changes no published byte. Verified, with no diff.
- **The mobile preview is narrower than most phones**, deliberately. It is the narrowest one, which
  is what the gate promises to protect and what the dossier's own «avisa» is about.

## Amendment — the check before a download measures at three widths (sprint 44 día 3, 12 December 2026)

> **Approved by David with the sprint 44 plan** (his answer 3a: «a 320, 768 y 1280 como aviso, con
> «Verlo a 768 px»»). What this amends is the gate's width, not this ADR's decision: there is still
> one breakpoint bucket, and the mobile canvas is still the width the gate measures first.

**What changed.** `measureOverflow` measures every page at **320, 768 and 1280** — `SWEEP_WIDTHS`, written
once in `packages/renderer/src/widths.ts` and read by both the corpus's overflow suite in CI and the editor's
check. Until today the suite held the corpus to the three widths and the owner's own document was held to
320 alone. Each finding carries its width; the dialog groups them under the device and the pixels, and every
sentence of it is built from the widths found (`overflowWords.ts`): «Algo se sale en una tableta» only when
something runs out at 768.

**Why it was not enough before, measured.** Every case built before writing this ran out at 320 whenever it
ran out at 768: a letter never overflows (the renderer breaks a long word, and since ADR 0083 an exact
letter comes down on a phone), and a box wide enough for 768 is wider than 320. **The exception is the
mobile patch**: an element hidden on the phone in a section designed by hand — rule 7 — is not drawn at 320,
and with 300 px of exact spacing it runs out at 768 and at no other width. With 400 it runs out at 768 and
1280. That is the document the 320-only check let through. **No document runs out at 1280 alone**: every box
at 1280 is at least as wide as at 768, and the header folds instead of running out.

**What it costs.** Each page loads once and the frame is resized to each width; the page's media queries
follow it, as a window's do. The press-to-answer of «Descargar», seven times each on `next start` on this
Mac, medians before → after: 40 → 37 ms (`una-pagina-por-ficha`), 86 → 77 ms (`marca-grande`, three pages),
80 → 79 ms (five pages). The sweep is inside the noise; the plan's cut rule (768 and 1280 only on pages
with a hand-made section or an exact value, if the wait tripled) did not apply. A frame whose viewport did
not take the width is loaded again at it; in Chromium that never happens, and day 10 measures the other two
engines.

**What it does not change.** A warning, never a block (§ «What this does not decide», and the dossier's
«avisa»). **768 is a width to measure, not a bucket**: no tablet patch, no third device in the toggle;
«Verlo a 768 px» (sprint 44 día 4) is a width to look at, not a device either.

> **Note — «Verlo a 768 px» (sprint 44 día 4).** The warning's tablet group offers the canvas at 768. It is
> **a width to look at, not a bucket and not a device**: `lookAt` is a state beside `device`, and
> `canvasLayoutWidth(device, room, look)` is the one rule, with its table. Counted before writing it, the
> editor compares `device` ten times in three files (`EditorShell.tsx` seven, `headerState.ts` two,
> `MenuPanel.tsx` one); the look changes none of them, because it never changes `device` — at 768 the
> toggle still says «Ver en ordenador», and the header and the «Menú» panel read the desktop rule, which
> is the one the page at 768 is drawn with. It is offered only where the canvas-and-panel row is at least
> 461 px (768 at the 0,6 floor); on a phone the group says why instead. It hides the tools, and ending it
> — «Volver», either device button, or a room under 461 px — brings them back only if it hid them.
