# 0095 — A QR of our own, printed in the brand's colour

**Status:** proposed · **Date:** 2026-12-16 · **Decided by:** David, 15 de diciembre de 2026, planning sprint 45 from
the CEO's brief: his answer 6 (*QR con la marca, 1,5 días*), defaults *h* (*el QR se descarga desde «Compartir», de la
web, de WhatsApp o de un PDF, como SVG con el color de relleno y el nombre debajo; no entra en el ZIP*) and *i* (*el
codificador es nuestro y determinista, sin dependencias: modo byte, corrección M, versiones 1–10, máscara por
penalización; probado contra un decodificador solo en sus pruebas, pintado con su color*), and his note 3 on approving
(*el QR pintado se prueba con su color: contraste mínimo medido contra el fondo y, si el relleno no llega, tinta
oscura; la dirección va escrita debajo del QR*). · **Recorded by development, with the standing note that development
does not sign.** · **Relates to:** [ADR 0054](0054-a-published-site-carries-its-own-icon.md) (the favicon: an SVG drawn
here with no dependency, the precedent), [ADR 0074](0074-the-fill-keeps-the-brands-colour-and-the-text-takes-its-sibling.md)
(the fill, the brand's colour exact), [ADR 0029](0029-what-a-published-page-says-about-itself.md) (the address the
owner writes in «Compartir»), [ADR 0091](0091-a-button-leads-to-a-file-of-the-site-and-the-file-travels-with-it.md) (the PDFs a site carries) ·
**Touches:** a new package, `packages/qr`; `apps/editor` («Compartir»). **No published byte moves**: the QR never
enters the ZIP, and the 38 goldens pass unregenerated.

## Context

A restaurant wants a card on its tables that takes a phone to its site, its menu or its WhatsApp. Nothing in the
repository drew a QR, and the rule for what is printed and handed to customers is the favicon's: drawn here, with no
library deciding the bytes. A QR that leads to the wrong place — or to none — is found out by a customer at a table,
not by anyone who could fix it.

## The decision

### 1. The encoder is ours, and deterministic (`packages/qr`)

ISO/IEC 18004 written out, with **no runtime dependency**: byte mode (the address as UTF-8), **error correction level
M** (about 15 % of the code can be lost to a stain or a fold), **versions 1 to 10** (the smallest that holds the text;
10 holds 213 bytes, far past any address), Reed–Solomon over the standard's field, the blocks interleaved, and **the
mask chosen by the standard's penalty** — the lowest of the eight, the lower index on a tie. No clock, no randomness:
the same address is the same matrix and the same SVG on every machine. An empty text is refused (a QR that leads
nowhere is not drawn), and so is one past 213 bytes.

### 2. Proved by a decoder it did not write, and painted with its colour

`jsqr` is a devDependency of the package's tests and nothing else. It reads back **two hundred addresses from 1 byte to
213** — every version from 1 to 10 among them — **under each of the eight masks**, and the versions match the
standard's capacity table written by hand. Three QRs are pinned by the SHA-256 of their SVG: a change to any byte is a
deliberate one. **And the QR is read painted** (David's note 3): the SVG an owner downloads, rasterised by Chromium for
every palette and for the yellow logo, is read back **from the pixels**, and the contrast between a painted module and
the painted ground is measured there (`qr-painted`, run by `pnpm test:a11y`).

### 3. Its colours: dark on light, the brand where a reader still sees it

- **The ground is light**: the palette's surface when it is light, white when it is dark. Dark modules on a light
  ground is the polarity every reader reads; inverted, many do not.
- **The modules are the fill** — the brand's colour exact (`color.fill`, or the primary without one) — **when it
  clears 4:1 on that ground**, what a reader needs with margin; else the ink; else the surface, which in a dark palette
  is the dark one; else black. Measured: the thirteen palettes and the yellow logo all clear it painted; the ten light
  palettes keep their own colour; the three dark ones print in their dark surface on white; the yellow logo, whose
  fill reads at **1.44:1** painted, takes its ink — and the panel says why.
- **The words** — the business's name in bold, and **where the code leads, written out** (David's note 3) — are the
  ink, the surface or black, the first that clears **4.5:1**, set in the system's letter (a printed card has no web
  fonts), and **outside the quiet zone** of four modules. A line too long for the card is fitted to it, never cut.

The contrast is WCAG's, written in the package so it has no dependency; a test holds it equal to the schema's over
every colour of every palette.

### 4. Downloaded from «Compartir», never in the ZIP (decision *h*)

«Compartir» gains **«QR para imprimir»**: the QR drawn as it will print, **«Descargar el QR»** (an SVG, sized in
millimetres — 1.2 mm a module — so the browser prints it at its size), and a line saying to open it and print it.
**It offers only what the site has** (`qrTargets`, read from the document each time): **the web**, and **each PDF the
site's visible buttons lead to** at its published path (`archivos/<name>.pdf`, ADR 0091) — both only once the owner has
written the site's address, and the panel says so when it has not — and **a WhatsApp chat** for each number a visible
button leads to (`https://wa.me/…`). With none of them, the panel says what is missing. Which target is shown is the
panel's own state, not the site's: no step of history. **The QR never enters the ZIP**: a file there would change what
every saved site with an address publishes.

## What this does not decide

- **A QR on the published page** or in its bundle: not asked, and refused by decision *h*.
- **Printing on a sheet** (several codes, a table card with a fold): the browser prints the SVG; a layout of our own is
  not planned.
- **An address with no `https://`**: `siteUrl` is an https origin by the schema (ADR 0029), so a QR of it always is.

## What changes in a saved site, counted

**Nothing.** No schema change, no renderer change, no byte in the ZIP: the 38 goldens pass unregenerated and
`schema:guard` finds the document's shape unchanged.

## Consequences

- `packages/qr`: `encodeQr`, `qrCapacity`, `penalty`, `masked`; `qrSvg`; `qrColours`, `contrast`, `luminance`;
  devDependencies `jsqr`, `@retorika/schema` and `@retorika/tokens` for its tests; the `qr` and `qr-painted` projects.
- `apps/editor`: `qrTargets` and `qrFor` (`editor/qrTargets.ts`), the «QR para imprimir» block in `SharePanel.tsx`,
  twelve strings in `es.json`; the walk «sprint 45 día 11».
- `packages/qr` joins the zones only Claude touches (protocol Part 2 and `CLAUDE.md`), as the sprint's plan named it.
