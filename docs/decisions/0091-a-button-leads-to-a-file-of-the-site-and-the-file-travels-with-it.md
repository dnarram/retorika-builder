# 0091 — A button leads to a file of the site, and the file travels with it

**Status:** proposed · **Date:** 2026-12-04 · **Decided by:** David, 2 de diciembre de 2026, planning
sprint 43 «Lo que se ve, y lo que se adjunta»: his answer 6a (*PDF only, sniffed in the browser and again in
the route, 5 MiB a file, three a site, opening a new tab by default*), the file moved here from sprint 42 by
his adjustment 3 to that plan because it needs a bucket of its own, and his request to **measure the memory
of `/api/download` on Render with three PDFs of 5 MiB**. Defaults *h* (the document lists the file, the href
is `archivo:<id>`), *i* (cap, sniff and the MIME from the sniff), *j* (a blocking gate that names the file)
and *k* (the account's bucket, día 5) approved with the plan. · **Recorded by development, with the standing
note that development does not sign.** · **Relates to:** [ADR 0089](0089-a-button-leads-to-one-of-a-closed-list-and-says-if-it-opens-a-new-tab.md)
(the closed list of destinations, which gains a kind, and the new tab, which gains a scheme),
[ADR 0079](0079-a-link-in-the-canvas-is-edited-first-and-followed-on-purpose.md) (what is dead, which gains a
line), [ADR 0056](0056-an-own-font-travels-like-a-photograph.md) (the owner's own font: the same path for bytes the
owner brought — the browser holds them, the account keeps them, the route re-sniffs them, the publisher
writes them), [ADR 0001](0001-static-published-sites.md) (a downloaded site works from a double click) · **Touches:**
`packages/schema` (**1.27.0**, migration `0028`), `packages/renderer`, `packages/publisher`,
`apps/editor` («Campos», the download gate, the route). `packages/db` migration `0006` (the `archivos`
bucket) shipped on día 5 and was applied by hand before this day. A saved site does not change by a byte.

## Context

A bar's carta, a physiotherapist's price list, a hairdresser's tariff: the owner has it as a PDF and wants
a button that opens it. Until today a button could lead to a section, a page, a phone, an email, WhatsApp,
SMS or a web outside (ADR 0089); a PDF had to be uploaded somewhere else first and linked as «Un enlace de
fuera», which is a second service the owner must keep alive for their own site to stay whole — the opposite
of ADR 0001.

The site is static and must open from a double click with no network. So the file cannot be a link to us:
it has to be **in the ZIP**, beside the pages, and the button has to point at it by a relative path that
works from `file://`.

## Decision

### 1. The document lists the file; the button names it by id

`doc.files?: { id, name, bytes }[]` — at most three, ids unique — after `fonts`. A link that leads to a file
has `href: "archivo:<id>"`, a closed scheme as `local:` is for photographs: the bytes are never in the
document (rule 1: layout holds references), and the owner's file name is kept only to say it back to them.
`addFile` keeps a file while any link names it, hidden ones included (rule 3: a hidden button comes back
with its file), replaces the same id, and refuses a fourth.

`archivo:<id>` is **alive only if the id is listed** (`isDead`, one line more in the closed list of
ADR 0079), and «Lleva a» knows the kind «Un fichero (PDF)».

### 2. The published path is derived from the owner's name, never stored

The publisher writes the bytes at `archivos/<name>.pdf` — the owner's name without accents, lower case,
hyphens, at most 80 characters, `-2` on a clash, `archivo` when nothing is left — and the renderer draws the
href as `./archivos/<name>.pdf` in both targets. Derived at render (`publishedFilePaths`), so renaming the
file renames the path, and nothing in the document can disagree with the ZIP. The page never carries the
scheme `archivo:`; an id the document does not list is left as written, where the gate catches it (§4).

Only the files a **visible** link leads to travel. A file only a hidden button names stays in the document
and in the account, and is not written to the ZIP.

### 3. The bytes: PDF only, 5 MiB, three a site, sniffed twice

The browser reads at most the first bytes before anything else: over 5 MiB is refused with its words
(«Ese PDF pasa de 5 MB…»), and anything whose first five bytes are not `%PDF-` is refused as «no es un
PDF» — the MIME comes from the sniff, never from `File.type` or the extension. Nothing is parsed, so there
is no expansion to cap. The route reads one `file` part per file a visible link leads to, named
`archivo-<id>.pdf`, and refuses again what the browser refused: a part no link names (400), a fourth (413),
over 5 MiB (413), not `%PDF-` (400). A file the document names and the request did not carry is refused by
name, `X-Retorika-Refusal: missing-file`, and the help line says to pick it again in «Campos».
`MAX_BODY_BYTES` rises by exactly 15 MiB, to 37.

A file link opens **a new tab by default** (answer 6a): `NEW_TAB_HREF` admits `archivo:` beside `http(s)`,
and the box «Abrir en una pestaña nueva» is ticked when the file is picked, with the words for a screen
reader of ADR 0089.

### 4. The download gate names a file this browser does not hold, and blocks

`filesMissing`, after `fontsMissing` and before the dead buttons, for each file a visible link leads to whose
bytes are in neither this browser nor the account. It **blocks** — a ZIP with a button to nothing is never
written, and «Descargar igualmente» does not pass it, because the route would refuse — names the file by
the owner's name, and offers two ways out in one step each: «Elegir otra vez «Carta.pdf»» (a file input; the
download goes on once the new bytes are held) and «Quitar los botones que llevan a «Carta.pdf»» (hides
them, rule 3, one «Deshacer»).

### 5. Attaching is one step

«Campos» → «Lleva a» → «Un fichero (PDF)» → «Elegir un PDF». The file's record and the button pointed at it
are **one** history step (`attachFile`), so one «Deshacer» takes back both and no state exists where a
button names a file the document does not list. The row then says «Carta de otoño.pdf · 1,2 MB» and the
input becomes «Cambiar el PDF».

### 6. The memory of the route, measured

The route reads the whole body (`request.formData()`) and every part into memory. Requested by David:
three PDFs of 5 MiB, on the free plan's 512 MB.

**What was measured, and where** (4 December 2026, this Mac, Node 24.21.0, `next build` and `next start` —
the server Render runs — with the requests sent from another process, the server's RSS sampled every 20 ms;
the PDFs random bytes, as a real PDF's compressed streams are):

| Case | Idle | One download | Eight in a row | Four pairs at once |
|---|---|---|---|---|
| 3 × 5 MiB, before the two fixes below | 154 MB | 343 MB | — | 404–415 MB (one pair) |
| 3 × 5 MiB, after them | 154 MB | 317–328 MB | 489 MB | 511 MB |
| 3 × 5 MiB, after them, heap capped at 256 MB (what Node sets in a 512 MB container) | 154 MB | 308 MB | 397–417 MB | 502 MB |
| 3 × 3 MiB (the plan's fallback cap), after them | 154 MB | 260 MB | 357 MB | 500 MB |
| 10 MiB of photos, possible before today, heap 256 | — | — | 286 MB | 345 MB |
| 10 MiB of PDFs, heap 256 | — | 245 MB | 351 MB | 355 MB |

What the numbers say:

- **A megabyte of PDF costs what a megabyte of photograph costs.** The PDF adds no new kind of cost; it
  raises the ceiling of the body from 22 MiB (photos and fonts, before today) to 37.
- One download of three 5 MiB PDFs adds about 160–190 MB to the process for 15 MiB of body: the body, the
  parts, the bundle, the archive and the response each hold a copy, and Next buffers the request on its
  own. Most of what stays after it is memory the process keeps, not memory in use: the RSS plateaus.
- **Lowering the cap to 3 MiB does not answer concurrency**: four pairs at once reach 500 MB at 3 MiB as
  at 5. The plan's fallback (*el tope baja o la ruta pasa a leer por partes*) is therefore the second half.

**Two fixes made today**, measured above: the ZIP **stores** a PDF of the site whole instead of deflating
it at level 9 (a PDF's pages are already compressed; deflate cost zlib's working memory and a copy for a few
per cent), and the route sends the ZIP as a **view** over the bytes `bundleToZip` wrote rather than a copy.
No other archive changes a byte (`archivos/*.pdf` is the only path the rule names; a font's licence PDF is
deflated as before). The view keeps the offset and length of the buffer it looks at; with archives above
4 KB the offset is always zero, so no test can tell that line from one that ignores it.

**What was not measured: Render.** This Mac's allocator is not Linux's, and no preview service exists for a
branch. The plan allows it «en el propio servicio tras el despliegue, si David lo prefiere».
`scripts/download-memory.mjs <origin>` sends exactly the case above, three in a row and two pairs, and the
memory is read in the service's «Metrics» → «Memory». The threshold the plan set is a peak under 350 MB.

**Until Render answers, the risk is written down**: the local peaks under sustained concurrency (≈ 500 MB)
are at the free plan's edge. An instance past 512 MB is restarted by Render; the download in flight fails
with «No se ha podido descargar. Vuelve a intentarlo.», and the owner downloads again. If Render's peak passes
350 MB, the next step is the route reading the body by parts (a streamed multipart reader, writing each file
straight into the bundle) — about one day — and not a lower cap.

> **Sprint 44 día 2 (12 December 2026) — the case David asked for, measured here, and the steps for
> Render.** `scripts/download-memory.mjs <origin> --fotos 45` sends the heaviest site without fonts: 45
> photographs filling the 12 MiB share (11.9 MiB, about 265 KB each, in «Equipo» sections of six) and the
> three PDFs of 5 MiB — 27 MiB of body. On this Mac, `next start` with the heap capped at 256 MB, three in
> a row and two pairs, the RSS sampled every 20 ms, two rounds each:
>
> | Case | Idle | Peak |
> |---|---|---|
> | Three PDFs of 5 MiB, the script without `--fotos` | 153–154 MB | 399 and 489 MB |
> | 45 photographs and the three PDFs, `--fotos 45` | 153–154 MB | 430 and 384 MB |
>
> The photographs add nothing the PDFs did not already cost: the peaks fall in the same band, and the
> round-to-round spread (90 MB) is larger than the difference between the cases. **The threshold above
> stands, and so does what is not measured: Render.** David measures it after merging day 2; the steps
> are in that pull request, and the number comes here. Under 350 MB, nothing more; over it, David
> decides between reading by parts within sprint 44 (1,5 days) or in 45 with the risk written.
>
> **The body's cap is one number, read by both sides since that day** (`editor/downloadLimits.ts`):
> the route checks `Content-Length` against it, and the editor adds up the parts before sending and
> blocks with the heaviest named (`"tooHeavy"`). The three shares are how it was reasoned; the route
> has never capped the photographs at 12 MiB on their own.

## What this does not decide, by name

- Other formats (an image, a Word document, a spreadsheet). A PDF opens in every browser on every phone
  without a plugin; the others do not.
- A viewer inside the page. The PDF opens in the browser's own, in a new tab.
- A file per card of a list (ADR 0040's rule on cards stands).
- Reading the body by parts, which §6 names as the next step if Render says so.

## Consequences

- Schema **1.27.0**, migration `0028`: `up` seals; `down` removes `files` and, for every link with
  `archivo:`, **hides it and empties its href**, drops `target`, items included — a 1.26.0 reader has no
  file to lead to, and a hidden button is the honest state (rule 3). With loss, said.
- `buildSite` refuses a document whose visible links lead to a file it was not handed the bytes of:
  `buildSite: missing the bytes of the file "archivo-<id>.pdf"`. Every corpus walk hands them from
  `fixtures/files/`, as `fixtures/fonts/` stands in for the owner's fonts.
- The `file://` guard accepts a second relative form, `./archivos/<name>.pdf`, judged as strictly as a page:
  the file must be in the bundle.
- `pnpm size` weighs the PDFs on their own line, never against our ceiling: they are the owner's bytes.
- New fixture `archivo-adjunto` (two synthetic PDFs of about 600 bytes, generated, never a file of David's);
  the 35 other goldens are identical.

## Measured on the day (4 December 2026)

- `pnpm test` 4 919 green before the memory fixes, plus the ZIP test after; `test:invariants`, `test:golden`
  (36: 35 identical and one new), `test:a11y` (2 411), `lighthouse`, `size`, `secrets:scope` green.
- The walk «sprint 43 día 6»: «Un fichero (PDF)» with a PNG renamed `.pdf` refused in words and the button
  unchanged; the PDF picked, the button at `./archivos/carta-de-otono.pdf` with `target="_blank"`, the ZIP
  carrying the file byte for byte, opened from `file://` the button opens another tab; with the browser's
  store deleted, the gate names «Carta de otoño.pdf», «Elegir otra vez» resumes the download, and «Quitar los
  botones» hides the button in one «Deshacer».
- Sabotages, each red once: the renderer leaving `archivo:` as written; an unlisted id alive; the route not
  sniffing; the gate counting a hidden button's file; `attachFile` dropping the button; `down` not hiding; no
  new tab for a file; the download not resuming after the pick; the ZIP deflating a PDF of the site.
