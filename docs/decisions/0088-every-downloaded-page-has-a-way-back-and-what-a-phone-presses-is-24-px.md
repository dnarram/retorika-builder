# 0088 — Every downloaded page has a way back, and what a phone presses is 24 px

**Status:** proposed · **Date:** 2026-11-30 · **Decided by:** David, 28 de noviembre de 2026, planning
sprint 42 «Todo lo que se pulsa lleva a algún sitio»: to the first of his eight answers, *«Bytes
publicados: sí a los dos, con ADR 0088»* — the ficha with a way back and the phone's «Menú» at 24 px —,
and approving the plan's defaults *c* and *d*. · **Recorded by development, with the standing note that
development does not sign.** · **Relates to:** [ADR 0040](0040-a-page-per-entry-is-drawn-not-stored.md)
(a page drawn once per entry, which gains a note), [ADR 0057](0057-the-header-is-the-owners.md) (the
header is the owner's), [ADR 0023](0023-the-menu-and-the-footer-are-derived-chrome.md) (derived chrome, and
the phone's disclosure that costs no script) and
[ADR 0058](0058-a-published-page-carries-one-script-and-it-is-constant.md) (the one script, which stays
as it was) · **Touches:** `packages/renderer` (`header.ts`), `apps/editor` (two selectors). **The
one decision of sprint 42 by which a saved site's published bytes change.**

## Context

The sprint's inventory opened every corpus site from disk at 1280, 1024 and 390 and pressed what can be
pressed. Two things were short, and both are on the published page, where no editor can repair them:

1. **A page per entry had no way back.** `una-pagina-por-ficha` draws twelve dishes as twelve files and
   no header — its home page is under the menu's threshold, and the owner chose no brand and no button —
   so each ficha was a page with nothing above its cover: the browser's back button, and nothing at all
   for a visitor who arrived from a search or a shared link. `headerDrawn` is one answer for the whole
   site, and that answer was «no».
2. **The phone's «Menú» was 20.8 px tall** on all 17 pages that draw it — the line of a 16 px word at
   `line-height: 1.3` — under the 24 px of WCAG 2.5.8 (target size, minimum). Its width (63–67 px) was
   never the problem.

## Decision

1. **On a site that draws no header, every page after the first draws a minimal bar**
   (`minimalHeaderDrawn`, `minimalHeaderNodes`): `<header class="rb-header" data-minimal>` holding the
   business name as a link to `./index.html` — what the brand of a full header already is away from
   home. Nothing on the first page, where the link would reload the page it is on. **The same bar**: its
   rules are the header's own bar and brand lines (`BAR_RULE`, `BRAND_RULES`), shared rather than
   copied, and on a phone it is close-set like any bar (`PHONE_BAR_RULE`) so the name lines up with the
   section's words at every width. No skip link — a link that jumps one link is a second Tab stop to get
   past the first — and no script, since it is never fixed. The rules travel in the site's one
   stylesheet, so the first page carries them too (eight lines it does not use).

   **Wider than default *c* as the plan wrote it — for your veto.** *c* said «the ficha»; this draws the
   bar on every page after the first of a site with no header. A ficha is the case the corpus has, but
   the same island is any second page of a site whose owner silenced every menu and chose no brand
   (`pages.shown: false`), and the title of this ADR is the rule. It changes no other corpus byte: every
   other multi-page site in the corpus draws a header.

2. **«Menú» is 24 px tall, and the bar is not one pixel taller.** `.rb-nav-narrow > summary` gains
   `min-height: 24px` and `margin-block: min(0px, calc((1.3em - 24px) / 2))`: the box grows to 24 and
   gives back what it grew by as a negative margin, taken out of the bar's own padding (8 px on a phone),
   which nothing else stands in. So the bar keeps its height and every estimate of it (`barEstimate`,
   `--rb-bar-h`) stays true; `min()` keeps the margin at zero for a letter whose line is already 24 or
   more. **Default *d* said «the summary receives the vertical padding»**; a padding grows the bar by
   3.2 px where «Menú» is the tallest thing on it (measured below), and the negative margin is the same
   box at no height. The rule is written only on a site that draws «Menú» somewhere (`narrowDrawn`), so
   the three corpus sites with a header and no pages to fold publish the bytes they did.

3. **In the editor, the minimal bar's name is not the brand's grip.** The brand's drag, its name's
   stretch and the double click to «Menú»'s brand block (ADR 0069, 0070) skip `header[data-minimal]`:
   its name is no brand the owner placed or sized. A press on the bar's ground still chooses the header
   and opens «Menú», where the owner turns the full bar on.

## Consequences

- **Corpus ZIP against `main` d992d2a: 7 sites, 30 files**, and nothing else — the 17 pages with
  «Menú» (6 sites: `cabecera-con-marca`, `capas`, `logo-amarillo`, `marca-grande`, `menu-curado`,
  `menu-y-paginas`) by the same two lines, and the 13 HTML files of `una-pagina-por-ficha`: the 12 fichas
  gain the bar and its rules, `index.html` the rules alone. **The plan counted 29 pages in 7 sites**;
  measured, the «Menú» is in 6 sites, and the ficha site's first page changes too, because the
  stylesheet is the site's. Corrected here rather than carried to the close.
- The header's script is untouched (ADR 0058): 829 B as before, and none on a site whose only bar is
  the minimal one.
- A site that later turns its header on loses the minimal bar for the full one; nothing about it is
  stored.
- **Not decided here, by name:** the minimal bar's letter on a phone (it is the brand's, `size.body`);
  a page per entry linking to its neighbours («anterior», «siguiente»); a link back to the list that
  holds the entry rather than to the first page.

## Measured

Before writing (Chromium, the corpus built from `main` and opened from disk at 390 × 844): «Menú»
20.8 px tall in its 21.19 px line on all 17 pages, bars of 38.19 to 112.8 px; no `<header>` on any of
the 13 files of `una-pagina-por-ficha`.

After: «Menú» 24 px on all 17 pages, every bar within 0.02 px of its height before (rounding); the
fichas' bar 37.8 px at 390 with the name at x = 24, the section's own left padding. `header.test.ts`:
the minimal bar on a later page of a silenced multi-page site, never on a one-page site nor beside a
header, its rules without a skip link, a nav or `--rb-bar-h`; the 24 px rule only where «Menú» is drawn.
`entry-pages.test.ts`: all twelve entries carry the bar before `<main>`, with no skip link and no script;
the first page none. `pages.test.ts` reads the page's words from `<main>`, where the name above it is
now the way back. `header.browser.test.ts`: on the six sites at 320 and 390, «Menú» ≥ 24 px and the bar
within 0.5 px of the same page with the rule undone; at 1280 the ficha's first Tab is «Taberna del
Puerto» to `./index.html`; at 1280 and 390 the name lines up with the section's words and axe finds
nothing serious. A walk opens the ficha site from a saved session: no header on the home page, the name
on the ficha linking home, no open hand over it, a pull on its name's edge writing nothing.

**Sabotaged:** the minimal bar drawn only where a header is (six red: three render, three browser);
`min-height` removed (twelve red); the negative margin removed (six red — the bar 2.81 px taller where
«Menú» is its tallest thing); the 24 px rule on every header (one red); the editor's grip back on the
minimal name (the walk red at «a pull on the minimal bar's name is no edit» — with the grip live the
stretch left the canvas with no document).
