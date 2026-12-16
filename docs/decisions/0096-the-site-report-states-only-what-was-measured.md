# 0096 — The «Informe de la web» states only what was measured

**Status:** proposed · **Date:** 2026-12-16 · **Decided by:** David, 15 de diciembre de 2026, planning sprint 45:
his answer 6 (*un certificado honesto, un día*), defaults *j* (*el informe dice lo que se midió de esa web y lo que el
motor puntuó en CI, leído de un resultado de CI guardado en el repo con su fecha; si ese fichero no existe, la frase
no lleva número; nunca un Lighthouse de esa web*) and *k* (*una hoja del editor, `@media print` del cromo, tras la
descarga; no un fichero del ZIP*), and his note 5 on approving (*se llama «Informe de la web», nunca «certificado»;
la cifra del motor se lee de un resultado de CI guardado*). · **Recorded by development, with the standing note that
development does not sign.** · **Relates to:** [ADR 0001](0001-static-published-sites.md) (a site with no script but
the header's), [ADR 0058](0058-a-published-page-carries-one-script-and-it-is-constant.md) (that script), [ADR 0067](0067-the-bar-folds-where-its-words-do-not-fit.md)
(the widths' words) · **Touches:** `apps/editor` only. **No published byte moves.**

## Context

The CEO asked for a «certificado» of each site. A certificate is a promise, and the only numbers anybody could put in
one honestly are those somebody measured. The editor measures some things of each site before handing it over; CI
measures the engine with Lighthouse over its sample sites; nobody runs Lighthouse over an owner's site. The sheet has
to say which is which.

## The decision

### 1. Its name is «Informe de la web»

Everywhere, and «certificado» nowhere in the interface: a test reads every string of `es.json`.

### 2. Two voices, kept apart

**«Lo que medimos de esta web»** — read from the very ZIP the owner just downloaded, in the browser, after it is handed
over and never delaying it (`siteReport.ts`):

- **the pages** and, for each, **its weight gzipped**, as a server sends it — the ZIP's own bytes, inflated and gzipped
  by the browser (the walk checks each against zlib in Node, byte for byte);
- **the scripts**: none, or the header's menu and its size (ADR 0058) — what the pages carry, counted;
- **the overflow at the three widths** the editor measured before the download (`measureOverflow`), with the screen
  each width is, said from the project's thresholds (a phone up to 720, a tablet under 1024, a desktop from it) —
  and, when the owner downloaded past an overflow warning, the width and the element;
- **the theme's contrast pairs** (`CONTRAST_PAIRS`) and the tightest of them;
- **the photographs** — the owner's, the samples, the empty holes, only those the site has;
- **the letters** whose faces travel in `fonts/`, the owner's own included.

**«Lo que medimos del motor que la hace»** — the result the `lighthouse` job saves and a close commits
(`docs/design/lighthouse-ci.json`), read when the editor loads: its date, how many sample sites, the range of their
medians over the four categories, and its version (the commit). Said to be the engine's and not this site's. **A
result that did not pass, or that lacks its date, its commit or a median, carries no number**: the sentence says only
that the engine is measured on every change. Deleting the file is a build error, not a silent fallback.

**Every number arrives through a placeholder from one of the two**: the templates carry no digit of their own — a test
holds it — save the 100 Lighthouse scores out of, named as the one exception.

### 3. A sheet of the editor, printed alone

After a download the editor says so to a screen reader («Tu web se ha descargado.»), and **«Ver el informe de la
web» stands in the top bar's status row**, beside where the site is saved, for as long as this download is the last.
It opens the sheet, a dialog with «Imprimir». The first build put the entry in a notice floating at the bottom of the
window: the full e2e measured it covering the canvas — a walk that downloads and goes on editing could not press the
section menu under it — so it moved where it covers nothing a hand presses. Printing prints the sheet and nothing else: it is portalled to `body` as `#rb-site-report`, and the
editor's one `@media print` rule hides every other child of `body` while it is open. It is never a file of the ZIP.

**Different from the plan, development's call for David's veto:** the plan said «tras la descarga y desde el menú de
«Descargar»». «Descargar» has no menu — it is one button — and a menu added to it would put a second press where the
ten-minute criterion is measured. The sheet is reached from the notice after the download, and only then: it is the
report of a download, and there is none to report before one. The entry is in the top bar after one.

## What this does not decide

- **A Lighthouse run of the owner's site**: refused by default *j*.
- **The sheet as a file in the ZIP**, or a PDF: refused by default *k*.
- **Keeping past reports**: the sheet is of the last download in this session.

## What changes in a saved site, counted

**Nothing.** No schema, no renderer, no byte of the ZIP: the 42 goldens pass unregenerated.

## Consequences

- `apps/editor`: `editor/siteReport.ts` (`readZipEntries`, `measureBundle`, `ciSummaryOf`, `screenOf`, `siteReport`),
  `questionnaire/SiteReport.tsx` (the notice and the sheet), the download's `reportOn` in `Editor.tsx`, the print rule
  in `globals.css`, the strings `report.*`; the walk «sprint 45 día 12».
