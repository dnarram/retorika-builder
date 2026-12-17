# Backlog — what is owed, and where each thing actually lives

**This is not a task specification.** Every other file in this directory is one: an objective,
the steps, and a definition of done, written *before* the work. This one is the list of what is
waiting, and it exists because the repository had nowhere to keep it — the list used to live in a
planning file outside the repository, on one machine, which meant it survived for exactly as long
as that machine did.

**It is a router, not a record.** Each item says where the real thing is written, and nothing
here is the authoritative copy of anything. That is deliberate: two places holding the same fact
drift, and the facilitator's script already says findings go to the decision they touch «not into
a separate document nobody reads again». So an item with an ADR points at the ADR; an item with
an issue points at the issue; and only the things with no other home are described here at all.

**Sprint 45 día 5 (16 December 2026) — a card's chrome over a long title: measured, and cut by the day's
rule.** The cross, the two arrows and the grip stand at the top-right of a card, 2 px under its edge, and appear
under the pointer. Measured in the editor on a «Qué ponemos» card whose title wraps to two lines («Menú del día
con primer plato, segundo plato, postre y bebida»): the group spans **185 frame px at 1024** (zoom 0.6) and 141
at 1280, 40 and 30 tall, from 4 px down; the title starts at 9 px; **it covers 2,282 px² of the title's painted
words at 1024 and 1,492 at 1280**. Two places tried with the same probe, by stylesheet alone:

| Where | Its own title | Any words |
|---|---|---|
| Today, inside the top-right corner | 2,282 / 1,492 px² | the same |
| Centred on the card's top edge | 1,304 / 514 | the same |
| Wholly above the card's top edge | **0 / 0** | **2,140 / 824** — the intro above the first row, or the last line of the card above |

No place keeps every word clear without moving the group off the card, which is the plan's cut («se corta el
cromo si exige mover el grupo entero»). **David's, costed:** (a) above the edge — the card's title always
clear, the words above it covered while the pointer is there, 0.25 day; (b) one «…» button of 24 px that opens
the four in a small menu — 40 frame px of the first line's end at 1024 instead of 185, 0.75 day; (c) the
editor's canvas gives each row of cards the chrome's height as extra gap — nothing covered, but the canvas no
longer lays out exactly as the published page, 0.5 day and an ADR. Nothing changed today.

**Sprint 44 close (15 December 2026) — a ficha page whose one stop is the link back.** The close's audit of the
published corpus from `file://` (REVIEW, sprint 44 close) found, on the ficha pages of `lista-con-fotos` as on
those of `una-pagina-por-ficha`, two classes it said were «en el backlog»: the 21 px brand links (item 5 of the
sprint 42 block below) and **a page whose only Tab stop is that link** — a ficha of a site with no header, whose
minimal bar (ADR 0088) is the one thing to press. Only the first was here; this is the second, added on sprint 45
día 3. Read on the page, it is not a failure of WCAG — the link back is reachable and named — and the script that
classified it lived in that day's job folder and is gone, so what the class asserts is not re-derivable from the
repository. It stays a question for David, with N8 (a link per card, sprint 46) as the thing that would give a
ficha a second stop.

**Sprint 44 día 1 (12 December 2026) — the arrival's frame on CI, costed, and the frame walk decided.** The
sprint 39 día 6 walk is judged since today by the median of its five openings (none) and no opening over two
(`apps/editor/e2e/frames.ts`, David's answer 1a). Read from the logs of its six red runs (#408, #423, #426, #435,
#442, #443): the control opening — the same panel with the arrival held still — dropped no frame in thirty
measurements; the arrival dropped eight, each one interval of about 33 ms. So **the arrival costs a frame now and
then on CI's runner with the CPU four times slower**, in 6 of 60 pull-request runs from 19 November to 11
December 2026, and never on the development Mac. The walk measures the CSS animation that replays when «Fotos»
shows again (the panel is hidden, not unmounted, so `load` does not fire twice).

- **The cause, found on sprint 45 día 3: compositing thirteen animated layers at once, not the decode and not the
  blur.** A Chromium trace of the walk's ten warm openings on CI's runner (the workflow «Traza de fotogramas», run
  49577492512; read by `apps/editor/audit/frame-trace.mts`): per opening, the arrival adds 36.8 ms of the display
  compositor drawing in software (53.0 against 16.2), 17.9 ms of layerisation and 9.8 ms of style on the main thread,
  and 12.2 ms on the GPU process releasing the layers' images; decoding the thumbnails costs 0.3 ms. On this Mac the
  same arrival **without its blur** (the keyframes at opacity alone) added the same 13.8 ms of compositing as with it.
  So the plan's stop — «if it is the blur, David decides» — does not apply, and nothing changes: the walk's median
  rule already holds what the runner does. **The lever, if David ever wants fewer layers at once**, is to stagger the
  thirteen arrivals (his «llegada enfocándose», sprint 39 P5); not proposed.
- **The sabotage it never had, now kept in the record**: a 60 ms task on the arrival's `animationstart` drops one
  frame in each opening and is red five runs of five under the new rule; a 30 ms one drops in one to four of five
  and is red under the old rule only — what the new rule tolerates on purpose.

Last reviewed: 17 December 2026, **closing sprint 45 — «Ningún bug conocido, y la web cambia de época»**. Fifteen
days in sixteen PRs: #457 to #471 (#458 apart on día 1) and the close. What it leaves, for sprint 46 (the costed table is REVIEW's
close of sprint 45; each row points at where it is written):

1. **N8, a link per card — the first day of 46, by David's word on día 5** (ADR 0040's note of 16 December): 2 days
   and its notes.
2. **The ideas page's recommendation, David's to choose** (`docs/design/review/2026-12-ideas/`): «Sorpréndeme»
   1.5, three alternatives per section 2, seasons with the accent's ribbon 2.5; dark mode after (3.5), and the
   separators' tint derived as the veil before any of that idea ships (it read 4.48:1).
3. **A card's chrome over its title**, David's option a, b or c (the first row of this file).
4. **What día 8 and día 12 decided for his veto**: the veil holding the ornaments at 3:1 and the primary where the
   accent does not clear it (ADR 0094); the report opened from the top bar, not a menu (ADR 0096).
5. **The rest of the sprint 45 plan's list, still costed there**: A5 the 21 px links (0.5), A6 the keyboard from a
   card to a list (0.25), A7 the finger's and side grips (0.5), A8 the backgrounds in «Fotos» (0.5), B4 the
   sprint 14 intermittent (0.25), B5 Lighthouse's sample with the carta (0.25), B6 `test:db` in CI (0.5), B7 the 84
   lint warnings (0.25), the download read by parts (1.5, if Render asks), and N4–N7, N9, N11 and F19.

Last reviewed: 15 December 2026, **sprint 45 día 3**, after the closes of sprint 43 — «Lo que se ve, y lo que se
adjunta», 8 December — and sprint 44 — «La lista lleva fotos, y el móvil se mira antes de descargar», 15
December. Their records are REVIEW's sections of those sprints, each ending with what it leaves to David; the
costed list sprint 44 left is the table at the end of its close, and sprint 45's plan (15 December) took its first
five days from it: Safari's Tab (día 2, done), the CI's two thin walks (día 3, done), the ficha pages' names and
«Quitar esos enlaces» (día 4, done), a card's chrome over its title (día 5, measured and cut: the row above), the walks file in two (día 6). **N8, a
link per card, moves to sprint 46 as its first day**, in writing on día 5. The rows above this paragraph are what
the days since found; the sprint 42 block below is kept as it was written.

Last reviewed: 2 December 2026, **closing sprint 42 — «Todo lo que se pulsa lleva a algún sitio».** David
asked for an inventory first — every link and button of the editor and of the published site, in a real browser
at 1280, 1024 and 390 — then costed questions, then the plan. Eight days in nine PRs: #422–#425, #427–#429 and
the close, with #426 — the nine photographs' exemption moved to 5 December, David's decision of 1 December —
merged between días 4 and 5. What changed for somebody visiting a site: **every page after the first of a site
with no header has a way back, and the phone's «Menú» is 24 px tall**
([ADR 0088](../decisions/0088-every-downloaded-page-has-a-way-back-and-what-a-phone-presses-is-24-px.md), the
one written decision by which saved sites change: 7 of the 29 corpus sites, 30 files, every other byte the
same); a button can lead to WhatsApp or an SMS and a link can open a new tab that a screen reader announces
([ADR 0089](../decisions/0089-a-button-leads-to-one-of-a-closed-list-and-says-if-it-opens-a-new-tab.md),
schema 1.25.0). For the owner:
- a phone typed without its scheme calls, and the download names the button that leads nowhere and fixes what
  it can in one press, «Arreglarlos» (note in ADR 0079, day 1)
- «Mover sección» and «Mover barra»; the cover and the footer move like the rest; Escape wherever the keyboard
  is, and in the fixed rail; the help line says where to let go (notes in ADR 0087 and 0071, day 3)
- a card's buttons are a finger's size and seen without touching; «Fotos» goes to its photograph; a field
  emptied and typed again comes back (note in ADR 0053, day 4)
- a delete names the buttons that led there, and «Quitar esos enlaces» hides them in one step (day 5)
- «Lleva a»: a call, WhatsApp, an SMS, an e-mail or a web elsewhere, each with its box (ADR 0089, day 6)
- the texts that said what was not true — the map, the fichas counted, «Compartir», the download hint, the
  accent — and a photograph that did not reach the download sent to «Fotos» (day 7 and the close)

The record is `docs/design/REVIEW.md`, sprint 42.

**What sprint 42 leaves open** — the full text is the last section of REVIEW's sprint 42:

1. **Forty-seven signatures**: 0042, 0043, 0045–0089, all `proposed`; the pack gains batch G (0088, 0089) and
   the sprint's notes in 0053, 0071, 0079 and 0087, [`docs/decisions/signing-2026-11.md`](../decisions/signing-2026-11.md).
   Development's calls for David's veto are named in 0087 (día 3), 0088 and 0089.
2. **The nine photographs**: the exemption fails on **5 December 2026**, in 3 days (ADR 0035's amendment of
   1 December). [`docs/tasks/las-nueve-fotos.md`](las-nueve-fotos.md) and `pnpm photos:replace`.
3. **The frame walk of sprint 39 día 6 against CI's CPU×4**: two more false reds this sprint (#423 and #426,
   one opening of five losing one or two frames each; green on rerun). Proposed: zero frames lost on the median
   of the five openings rather than on each — David's, since it is a criterion he accepted. **Decided on sprint
   44 día 1**: the median and no opening over two, after the six logs were read; they were not false alarms
   (see the top of this file).
4. **A card's chrome covers 111 px of its first line** at 24 px a button (95 at 20); a long title in a narrow
   card sits under it while the mouse is over the card (day 4). David's.
5. **Three brand links 21 px tall on a phone** — `capas`, `logo-amarillo` and the new minimal bar of the fichas:
   under the inventory audit's 24 × 24, and inside WCAG 2.5.8's spacing exception, measured (nothing within
   84 px). Growing the brand to 24 is half a day with the bar's estimates; David's.
6. **Cut in the sprint, and not built**: «Quitar esos enlaces» in «Páginas»' delete dialog (day 5; the section
   delete's notice carries it).
7. **Sprint 43, costed in the inventory** (`~/.claude/plans/…-sprint-42-noble-cat.md`, part 2): the attached
   PDF with its own `archivos` bucket, policies, `test:db` and «ficheros sin subir» (1.5 d, David's adjustment
   3); the header's exact letter capped on a phone (F12, 0.5–1); a page with no sections (F13, 0.25); the logo in
   one step and the account's photographs (F14, 0.5); the page tab at 1024 and the radial rail's Escape (F15,
   0.5); `KNOWN_ORPHANS`, `Chip` and `accent`'s use (F17, 0.5); the palette button with its own fill (F18, 0.5); a
   tablet bucket (F19, 1.5 + ADR); a photograph per entry (N3, 2 + ADR); the map as an image (N4, 2–3 + ADR); an
   element to another section (N5, 1.5 + ADR); the veil's gradient (N7, 1); a link per card (N8, 1); Shift+↑↓
   for the stack (N9, 0.5); «volver a lo automático» on a phone (N10, 1); an overflow sweep before the download
   (N12, 1); the card's inside as a template (N6, 3–4 + ADR) and snapshots with a ceiling (N11, 1.5 + ADR) for 44.
8. ~~**The editor has still not been seen outside Chromium**; the published site has, in three engines.~~ Seen since sprint 44 día 10: the engines tour (`apps/editor/audit/engines-tour.mts`) in WebKit and Firefox.
9. **Sprint 43, unplanned.**

The review before that: 27 November 2026, **closing sprint 41 — «Estirar, agrandar y mover».** David asked for
«las opciones para estirar, agrandar, empequeñecer y mover todos los elementos textuales y no textuales dentro
de las secciones». Twelve days in fifteen PRs: #407–#420 — #409 being the e2e split in two, at David's
request — and the close. What
changed for somebody visiting a site: **nothing for the 26 corpus sites — byte-identical to the sprint's
start** (149 files, the 26 ZIPs the same hash); an element's exact letter above the heading comes down to it on
a phone ([ADR 0083](../decisions/0083-an-exact-letter-above-the-heading-comes-down-to-it-on-a-phone.md), the
one written decision by which a saved site changes). For the owner:
- the sides stretch the box and the corners scale the letter, the photograph or the box
  ([ADR 0082](../decisions/0082-the-sides-stretch-the-box-and-the-corners-scale-what-is-inside.md), day 2), and
  `+`, `−` and `E` do the same from the keyboard (day 6)
- in a catalog section the gesture asks, and on «sí» it stays where the hand left it (notes in ADR 0048 §7 and
  0025 §7, day 3)
- a photograph takes the height it is given, as a shape, and a point its crop keeps — on the canvas and, with
  no design tools, from «Fotos» for a card's photographs too
  ([ADR 0084](../decisions/0084-a-photograph-has-a-shape-and-a-point-its-crop-keeps.md), schema 1.23.0, days 4, 5 and the close)
- «Traer al frente» and «Enviar atrás», under the section's own ceiling, and what a photograph covers warned
  before the download by what it is ([ADR 0085](../decisions/0085-an-element-has-a-place-in-the-stack-under-a-ceiling.md), schema 1.24.0, day 7)
- a list is taken by any card, a card changes order by its grip or its arrows, and a bound list says in how
  many sections it moves ([ADR 0086](../decisions/0086-a-list-is-taken-by-its-cards-and-a-card-by-its-grip.md), days 1b and 8)
- a section goes to a page that already exists, is carried in «Páginas» and on the canvas, the canvas
  scrolling under the hand ([ADR 0087](../decisions/0087-a-section-changes-page-and-is-dragged-where-both-show.md), days 9–11)
- the business's name stretched by its edge through its three words (note in ADR 0069, day 10b)

The record is `docs/design/REVIEW.md`, sprint 41.

**What sprint 41 leaves open** — the full text is the last section of REVIEW's sprint 41:

1. **Forty-five signatures**: 0042, 0043, 0045–0087, all `proposed`; the pack gains batch F (0082–0087) and the
   sprint's notes in 0048, 0050 and 0069, [`docs/decisions/signing-2026-11.md`](../decisions/signing-2026-11.md).
   In 0087, three calls development made are named for David's veto.
2. **The nine photographs**: the exemption fails on **1 December 2026**, in 4 days.
   [`docs/tasks/las-nueve-fotos.md`](las-nueve-fotos.md) and `pnpm photos:replace`.
3. **The arrival of the panels (`ui-blur-in`) against CI's CPU×4**: PR #408's first attempt went red on sprint
   39 día 6's frame walk (2 of 5 warm openings missed one frame, 33.4 ms); the rerun was green, and the twelve
   PRs after the split all passed. Keep it with a written tolerance, or drop the arrival — David's.
4. **The header's own exact letter on a phone, measured**: the logo site with its brand at 200 px exact draws
   a 318 px bar on a 390 phone (98 px without; 214 at 120 px), no horizontal scroll, the name ellipsised.
   ADR 0083's cap does not reach the header. Proposed for sprint 42: the same cap for the header's parts on a
   phone, with the bar's estimates and a menu audit — 0.5–1 day.
5. **Cut in the sprint, and not built**: a finger's handles in a catalog section (día 3: mouse and keyboard
   only there); side handles on short boxes for a finger (0.25 day, día 2); a keyboard path from a card's text
   to its list (día 1b).
6. **Outside the sprint, by name in its plan**: moving an element to another section; the inside of a card as
   a template (3–4 days, ADR); moving without the switch; a photograph per list entry (ADR 0033); the map as an
   image; a tablet breakpoint; sprint 39's leftovers (item 5 of sprint 40's list below, still open).
7. ~~**The editor has still not been seen outside Chromium**; the published site has, in three engines.~~ Seen since sprint 44 día 10: the engines tour (`apps/editor/audit/engines-tour.mts`) in WebKit and Firefox.
8. **Sprint 42, unplanned.**

The review before that: 22 November 2026, **closing sprint 40 — «El logo entero, el enlace que se edita y el
mapa».** David brought six things: four defects (a logo's second colour lost, links that left the canvas
instead of being written, a lists offer that ended in «Algo ha fallado», and no way to stretch or move what
he expected to), and two features (a map, a background with motifs). Seven days in seven PRs (#400–#405
and the close). What changed for somebody visiting a site: **nothing for the 24 corpus sites —
byte-identical to the sprint's start** (140 files, the header's script the same hash); a new site with an
address is born with «Cómo llegar», and a site can now carry a background. For the owner:
- «Listas» offers only the lists it can make: a Galería's cards carry a photograph and are no longer offered (day 1)
- a link inside a section is written like any text and followed on purpose — «A dónde lleva», «Ir», Ctrl/Cmd+Intro;
  the bar's button and the brand choose the header ([ADR 0079](../decisions/0079-a-link-in-the-canvas-is-edited-first-and-followed-on-purpose.md), day 2)
- a logo's second ink is read by families of hue, so DNR's orange is found (`#944C23`; note in ADR 0076, day 3)
- «Cómo llegar» leads to Google Maps with the address as it is when the page is drawn
  ([ADR 0080](../decisions/0080-the-map-is-a-link-to-the-address-and-is-born-with-the-site.md), schema 1.21.0, day 4)
- a background with motifs for the site or a section, under a veil measured from its darkest and lightest
  pixels, seen veiled before it is saved, with a note in plain words from 70, the section's own behind the
  verb «Fondo» ([ADR 0081](../decisions/0081-a-background-with-motifs-carries-its-measured-veil.md), schema 1.22.0, days 5–7)
- under a palette whose texts barely read on its surface — the neutral start — «Dar más contraste a los
  textos» gives them 7:1 and keeps the colour exactly on the buttons (day 7, under David's delegation)

The record is `docs/design/REVIEW.md`, sprint 40.

**What sprint 40 leaves open** — the full text is the last section of REVIEW's sprint 40:

1. **Thirty-nine signatures**: 0042, 0043, 0045–0081, all `proposed`, with their pack up to date,
   [`docs/decisions/signing-2026-11.md`](../decisions/signing-2026-11.md). In 0081, development's day-7 call
   under David's delegation — the texts' margin offered, never applied on its own — is named for his veto,
   with the alternative costed (0.25 day: applied on its own on the untouched start, as a late logo's colours are).
2. **The nine photographs**: the exemption fails on **1 December 2026**, in 9 days.
   [`docs/tasks/las-nueve-fotos.md`](las-nueve-fotos.md) and `pnpm photos:replace`.
3. ~~**The CI e2e step at 34.6–37.5 of its 45 minutes** over the sprint's seven PRs, every one green on the
   first attempt: seven and a half minutes of margin, under the 40 the plan set for proposing `--shard`.
   Shard or raise stays David's.~~ **Sharded on 25 November 2026, by David's decision**: PR #408 ran the
   step at 36m58s and 39m32s. Two jobs, `e2e 1/2` and `e2e 2/2`, each half of the walks by top-level
   `describe` with the shared journey kept together (`apps/editor/e2e/shard.ts`, `RETORIKA_E2E_SHARD`);
   1182 s and 1129 s of #408's 2311. The step's limit 30, the job's 40.
4. **Sprint 41, costed in sprint 40's plan** (David's decision of 20 November moved the first three here):
   - sections dragged to reorder, and «a una página existente» — 1.5 days, ADR
   - the photo's focal point, and the list block grabbable by its cards — 1.5 days, schema
   - the business's name stretched by a gesture, and resizing from the keyboard in the canvas — 1 day (ADR 0050 left it open)
   - a photo per list entry (ADR 0033 left it open) — 2 days, ADR
   - the map as a static image (the other half of «Cómo llegar») — 2–3 days, a geocoder and tiles with a key
     from our own server, OSM's attribution, ADR
   - **David's question**: the first attempt to drag or stretch in a section from the catalogue offering «a
     mano» where the hand is — **A, 0.5 day (recommended)**: the edge exists on the chosen element of a
     catalogue section and a pull past the threshold opens the same anchored offer, nothing moves on accepting;
     **B, 1 day** + a note in ADR 0048 §7: A, and the gesture continues from where the hand is once accepted;
     **C, 0.25 day**: no gesture, the help line says the section is from the catalogue and where «Diseñar a mano» is
5. **Sprint 39's leftovers, still open**: Escape in the fixed rail does not close the panel; the widths in px;
   «Campos» → «Textos» if David asks; `Chip`; the orphan keys of `KNOWN_ORPHANS`; WebKit's reading-line test
   waits a fixed 300 ms; the page tab shrinks to a dot at 1024 with a panel open; the questionnaire's screen
   transition took a press once in a full e2e run.
6. **Found during sprint 40, said and not changed**:
   - DNR's exported logos carry the orange at `#944C23`, ΔE 18.8 from the `#B95319` the brand states: the
     site takes what the file holds (ADR 0076's note). Whether the brand's exports change is DNR's.
   - a motif with near-black parts stays mostly veiled on a light page even with the texts' margin (navy
     lines 98 → 78): the guarantee working, and the note says the motif is the cause.
7. ~~**The editor has still not been seen outside Chromium**; the published site has, in three engines.~~ Seen since sprint 44 día 10: the engines tour (`apps/editor/audit/engines-tour.mts`) in WebKit and Firefox.
8. **Sprint 41 — «Estirar, agrandar y mover» — planned 25 November 2026**, twelve days; the plan and David's
   decisions are in `docs/design/REVIEW.md`, sprint 41. Found on its way, and not decided yet:
   - **The header's own exact letter on a phone.** `header.style` admits an exact `fontSize` per part
     (up to 200 px in «Menú») and ADR 0083's cap, which brings an element's exact letter above the
     heading down to it under 720 px, does not reach the header: it is outside rule 7 and has its own
     phone derivations and fold (ADR 0067). What a 200 px brand name does to a phone's bar is not
     measured. For sprint 41's close.

The review before that: 19 November 2026, **closing sprint 39 — «los paneles, ordenados».** No new feature: David
asked for the eight right-hand panels to be put in order — an inventory control by control before any
code, a verdict for each, every word of the trade said plainly, and the 2026 pieces of sprint 38 applied
where they answer the hand. Seven days in seven PRs (#392–#397 and the close). What changed for somebody
visiting a site: **nothing — the 24 corpus sites are byte-identical to the sprint's start** (140 files).
For the owner:
- the menu's switch lives in «Menú» alone, and «Páginas» and «Campos» read it with a door that always lands
  on something ([ADR 0078](../decisions/0078-the-menu-switch-lives-in-menu-and-the-other-two-panels-read-it-with-a-door.md), day 1)
- what is horizontal in the bar sits together under «Cómo se coloca»; the rail reads Estilo · Fotos ·
  Páginas · Menú · Compartir, the radial menu too; «Listas» closes with the cross (day 2)
- one note at the foot of «Menú» says what only the downloaded site does, composed from what applies; the
  gestures and the panels' instructions moved to the help line (day 3)
- the words of the trade in plain Spanish, and «{w} px» true for every width (day 4)
- the checkbox draws its tick and a changed note fades in (day 5)
- the segment under the mouse shows the mark's shadow and previews only on a move; a card's face rises while
  the box pressed stays still; the thumbnails arrive in focus, measured first (day 6)

The record is `docs/design/REVIEW.md`, sprint 39.

**What sprint 39 leaves open** — the full text is the last section of REVIEW's sprint 39:

1. **Thirty-six signatures**: 0042, 0043, 0045–0078, all `proposed`, with their pack up to date,
   [`docs/decisions/signing-2026-11.md`](../decisions/signing-2026-11.md). In 0071, one call development
   made on day 4 — the logo's colours before an open panel's instruction — is named for David's veto.
2. **The nine photographs**: the exemption fails on **1 December 2026**, in 12 days.
   [`docs/tasks/las-nueve-fotos.md`](las-nueve-fotos.md) and `pnpm photos:replace`.
3. **The CI e2e step at 34–37 of its 45 minutes**: eight minutes of margin. Shard or raise — David's.
4. **«Principal» and «Secundario» on the bar's background cards** still carry the old names of the colours;
   they paint a background, so «Titulares y enlaces» does not fit. Naming them is David's.
5. **Named by the plan for the backlog**: Escape in the fixed rail still does not close the panel (item
   below, sprint 37); the widths in px stay unless David wants them gone; «Campos» → «Textos» if he asks;
   `Chip` still does not exist; the orphan keys of `KNOWN_ORPHANS` (item below, sprint 39 día 1).
6. **Found during the sprint, not fixed**:
   - the WebKit test of the reading line (`packages/publisher/test/engines.browser.test.ts`) waits a fixed
     300 ms after `scrollTo` instead of waiting for the scale; it failed once in 32 runs on 19 November
   - the page tab shrinks to a dot at 1024 with a panel open — the same at the sprint's start
   - the questionnaire's screen transition took a press in one full e2e run of day 4, and the ten walks that
     share its page failed after it; they passed alone and in the next full run
   - one Lighthouse audit took 497 s once; in the next two runs each took 5 s
7. ~~**The editor has still not been seen outside Chromium**; the published site has, in three engines.~~ Seen since sprint 44 día 10: the engines tour (`apps/editor/audit/engines-tour.mts`) in WebKit and Firefox.
8. **Sprint 40 unplanned.**

The review before that: 18 November 2026, **closing sprint 38 — «los colores del logo son los de la web, y la
paleta es del dueño».** David asked for five things by priority. First and alone, a defect of concept: a
logo only *chose* one of four palettes if its colour was near enough, and otherwise the site came out in
Retorika's blue while question 1 promised «los de tu sector»; «los colores del logo SON los colores de
marca del usuario». Then more palettes, a palette of one's own without a logo, a predefined palette
retouched without losing the rest, and a 2026 redesign of the right-hand panels. Eight answers before
planning, one of them his own fourth option: **the brand's colour keeps its value and changes its role**,
exact as a fill with black or white ink on it, and a minimally darkened sibling only where it is read as
text. Eight days in nine PRs (#382–#390, two of them security advisories, #385 and #389) and the close.
What changed for somebody visiting a site: **the 23 corpus sites are byte-identical to the sprint's start**
(132 files), and a site generated with a logo now wears the logo's colours. For the owner:
- the brand's colour keeps its value and changes its role ([ADR 0074](../decisions/0074-the-fill-keeps-the-brands-colour-and-the-text-takes-its-sibling.md), day 1, schema 1.20.0)
- the palette keeps its origin and the label is computed ([ADR 0075](../decisions/0075-the-palette-keeps-its-origin-and-the-label-is-computed.md), day 1)
- a palette is derived from one or two colours, every pair proved (day 2)
- a logo's colours are the site's ([ADR 0076](../decisions/0076-the-logos-colours-are-the-sites.md), day 3)
- thirteen palettes (day 4)
- the eight panels share their head, groups, notes and frame (day 5)
- the palettes are cards, and one under the mouse paints the site without writing (day 6)
- the palette is the owner's: a colour field that cannot reach the unreadable, and «Tu paleta» from one colour ([ADR 0077](../decisions/0077-the-palette-is-the-owners-behind-the-same-arithmetic.md), day 7)

The record is `docs/design/REVIEW.md`, sprint 38.

**What sprint 38 leaves open** — the full text is the last section of REVIEW's sprint 38:

1. **Thirty-five signatures**: 0042, 0043, 0045–0077, all `proposed`, with their pack up to date,
   [`docs/decisions/signing-2026-11.md`](../decisions/signing-2026-11.md). 0074–0077 are batch E.
2. **The nine photographs**: the exemption fails on **1 December 2026**, in 13 days. Their sheet,
   [`docs/tasks/las-nueve-fotos.md`](las-nueve-fotos.md), and `pnpm photos:replace`.
3. **The CI e2e step at 32–36 of its 45 minutes**: nine minutes of margin. Split the walks into two
   `--shard` jobs or raise the limit when it runs out — David's, because Actions minutes are his
   (protocol, part 9.2).
4. **The eight new palettes' names are the plan's proposal**; renaming them is David's, one line each in
   `packages/tokens/src/locales/es.json`.
5. **How many saved sites carry a logo**: they are not repainted, only offered the colours once. Counting
   them is a read-only Supabase query, David's: `select count(*) from documents where
   document->'header'->'brand'->'logo' is not null`.
6. **Named by the plan, not built**:
   - a button of a palette with its own fill offers no colours in the text toolbar (`STYLE_REFS` has no
     `fill`)
   - `accent` still has no guarantee and no use
   - a logo's second tint is used only as the secondary and the accent
   - the colour wheel previews nothing, and a colour's chroma is its own (ADR 0077's limits)
7. **Found during the sprint, not fixed**:
   - the page tab's mark slides in late (sprint 38 día 1; item 7 of sprint 37's list below)
   - «Fotos» breaks each photograph's name word by word (sprint 38 día 5; item 8 below)
   - «Menú»'s segments preview on the pointer's *entry*, as the palette cards did until día 7, when a card
     rising under a still mouse painted the site; whether anything rises under the mouse in «Menú» is **not
     measured**
8. **From sprints 37 to 34, untouched**, under their own reviews below. The editor has still not been seen
   outside Chromium; the published site has, in three engines.
9. **Sprint 39 unplanned.**

The review before that: 16 November 2026, **closing sprint 37 — «el raíl se vuelve radial, y el móvil vuelve a
su tamaño».** David asked for two things. First, the defect of a small screen: going back to «Ver en
móvil» from «Ver en ordenador» left the buttons and sections oversized; it was fixed on day 1, alone
and first. Second, a choice of how the editor's rail is shown: fixed on the left, still the default,
or a radial menu whose central image never disappears and which leaves practically all of the editor
in view. Asked which bar, he changed the decision: the whole rail becomes radial, with a model that
hides nothing. The hub is the open tool, in a 56 px strip, ringed by one still dot per tool. Opening
it fans out the tools; with «Secciones» as the hub it fans out the page's sections, eight on one arc
and up to sixteen on two, with «Herramientas» as the way back. The two rings never share the fan, and
changing ring is a third named scene. Intent of 100 ms and grace of 150 ms, both named. His adjustment
approving: the box that is pressed never travels, only what is seen. Seven days in seven PRs
(#375–#380 and the close). What changed for somebody visiting a site: **nothing**. The corpus's 132
files are byte-identical to the sprint's start, and no package that travels was touched, which is why
the menu audit did not run. For the owner:
- the chrome keeps its size across the device toggle (day 1, ADR 0053's notes)
- the rail has two layouts ([ADR 0072](../decisions/0072-the-rail-has-two-layouts-and-the-layout-is-the-owners-in-this-browser.md), day 2)
- the hub works with the keyboard and the finger (day 3)
- the sections are the second level ([ADR 0073](../decisions/0073-the-hub-is-the-open-tool-and-secciones-has-a-second-level.md), day 4)
- the rings move, with the ring change built as a CSS scene (day 5)
- the radial menu is offered once, in the help line (day 6)

The record is `docs/design/REVIEW.md`, sprint 37.

**What sprint 37 leaves open** — the full text is the last section of REVIEW's sprint 37:

1. **Thirty-one signatures**: 0042, 0043, 0045–0073, all `proposed`, with their pack up to date,
   [`docs/decisions/signing-2026-11.md`](../decisions/signing-2026-11.md). 0072 and 0073 are in batch A.
2. **The nine photographs**: the exemption fails on **1 December 2026**. Their sheet,
   [`docs/tasks/las-nueve-fotos.md`](las-nueve-fotos.md), and `pnpm photos:replace`.
3. **The CI e2e step at 34–35 of its 40 minutes.** Day 1 raised the limit from 35, and REVIEW's close
   has the table, PR by PR. David's decision, because Actions minutes are his (protocol, part 9.2):
   split the walks into two `--shard` jobs, or raise the limit again.
4. **The ring change is a CSS scene, not the document View Transition David named.** This was a
   measured deviation (PR #379): a document view transition leaves nothing in the editor pressable for
   its 400 ms. Vetoing it is still David's.
5. **What the radial rail leaves, named** (the rows under «the rail's height» below):
   - the offer as a header pill
   - no pill from the tools back to the sections
   - the keyboard entering the sections by the first one
   - the hub's keys said after a mouse press, because the focus stays on the hub
   - the account layer for the layout
   - the fixed rail's Escape and focus return
   - the fixed rail's extra 65 px
6. **Limits measured or seen, not investigated**: sprint 36's scene press limit was measured on the
   rail and only inferred for the other scenes (item 4 of sprint 36 below). At 1024 × 768 the
   header's page tab shows only its ellipsis.
7. **Found on sprint 38 día 1: the page tab's mark arrives seconds late, sliding in from the left.**
   Measured on 16 November at 1280: right after the editor opens and the bank's photograph lands, the
   2 px mark under the current tab starts its 180 ms slide (`ui-slide`, the spring) from the strip's
   left edge at opacity ~0 — `marker` was `null` until a later re-measure, so its first placing is a
   transition from nothing rather than an arrival in place. Something moving that no hand asked for.
   The walk that read the strip inside that slide went red once on CI and now waits for the strip to
   be still; the product is untouched, for David to decide (the natural fix is a first placing
   without transition, as `Segments` does for its mark). **Measured again on CI the same evening (PR
   #385):** mid-slide, the mark's box was at [205..385] in a strip of 377 px — an absolute, `transform`ed
   box a scroll container counts as overflow — so on a narrow strip the slide can flash the tabs'
   scrollbar for a frame or two. The same first-placing fix ends both; clipping the mark would hide the
   symptom only. The walk now waits for the mark to sit under its tab.
8. **Found on sprint 38 día 5: «Fotos» breaks each photograph's name word by word.** Seen in the
   captures of the eight panels (`docs/design/review/2026-11-los-paneles/fotos-*`), before and after the
   day alike: «Foto / 1 de / Fotos / de / trabajos», five lines for one label. The row gives the label
   what is left after the thumbnail, the «Foto de ejemplo» chip and «Cambiar», which is the width of
   its longest word. The fix is the row's layout — the chip and «Cambiar» stacked at the right, or on a
   second line — not a shared piece, so it stayed out of a day whose rule was «por las piezas, no panel
   a panel» (David's P8). Moving the chip into the row's button would change the button's name, which
   the walks find it by.
9. **From sprints 36, 35 and 34, untouched**, under their own reviews below. The editor, the radial
   rail included, has still not been seen outside Chromium.
10. **Sprint 38 unplanned** — planned and closed since: above.

The review before that: 13 November 2026, **closing sprint 36 — «el editor se encadena, y la ayuda tiene su
línea».** David asked for an editor whose animations and transitions look of their time, taking
`aymanelimam.com/frontend/` as the reference and «que no te dé miedo innovar», and for one rule: no
instruction text may cover the page being edited, on a desktop or on a phone. His four answers before
planning: a second named register of 400 ms for two scenes, which never start before their destination
is painted and only fade under reduced motion; the help line at the foot of the canvas area, 32 px and
one line; the popups' notes to the line with a two-character badge in the text bar; and a ripple on
every chrome button with the magnet on «Descargar» alone. His four adjustments approving: a live child
and a quiet one in the line; rhythm for what arrives, not for what changes; a scene's wait capped at
500 ms; and a pseudo-element never shared. Eight days in eight PRs (#367–#373 and the close). What
changed for somebody visiting a site: **nothing** — the corpus's 132 files are byte-identical to the
sprint's start and no package that travels was touched, which is why the menu audit did not run. For
the owner: every instruction lives in the help line ([ADR 0071](../decisions/0071-an-instruction-lives-in-the-help-line-and-never-over-the-page.md),
día 1); the questionnaire slides from question to question (día 3); the chosen proposal grows into the
canvas and the building screen says each real stage (día 4); the line speaks with rhythm (día 5); the
controls answer the hand (día 6); and the canvas responds — a page crosses over with the bar still,
popups arrive from a blur, what the hand carries leans (día 7). The record is `docs/design/REVIEW.md`,
sprint 36.

**What sprint 36 leaves open** — the full text is the last section of REVIEW's sprint 36:

1. **Twenty-nine signatures**: 0042, 0043, 0045–0071, all `proposed`, with their pack up to date,
   [`docs/decisions/signing-2026-11.md`](../decisions/signing-2026-11.md). 0071 is in batch A, with the
   two it amends (0042 and 0052).
2. **The nine photographs**: the exemption fails on **1 December 2026**. Their sheet,
   [`docs/tasks/las-nueve-fotos.md`](las-nueve-fotos.md), and `pnpm photos:replace`.
3. **David's decision, measured: the CI e2e step at 31–32 of its 35 minutes** (REVIEW's close has the
   table, PR by PR, from 25.4 at sprint 35's audit): split the walks into two jobs (`--shard`, the same
   billed minutes plus one start-up, half the wall-clock) or raise the limit again. Actions minutes are
   his (protocol, part 9.2).
4. **Limits of this sprint, named**: what carries a transition name takes no press while it runs (the
   canvas for the scene's 400 ms, the bar for a page crossing's 120 ms) — **wider than that, measured
   on sprint 37 día 5**: for the length of a view transition of a document, Chromium hit-tests the whole
   document to its root (measured on the radial rail's scene built as one: `<html>` at a pill and at
   «Descargar» in every frame). The canvas scene, a page crossing and a question handing over use the
   same mechanism, so the same is inferred — nothing in that document takes a press while they run —
   but they were not each measured. The radial rail's own scene was built in CSS for that reason
   (REVIEW, sprint 37 día 5); `.rb-announce` stays in the
   frame and the «≡» glyph is David's to veto; the ZIP's weight is not shown before the server builds
   it; and, seen and not investigated, going back to a site's first page leaves the canvas scrolled
   (207 px in the día 7 walk, with the crossing and without it — older than the sprint).
5. **What the plan left out by name**: a custom cursor; a spotlight or 3D tilt over the proposals or
   the page; a liquid fill; a cross-document transition from the landing to `/empezar`; any loop;
   anything in the published site.
6. **From sprints 35 and 34, untouched** — the items below, under their own reviews. The editor has
   still not been seen outside Chromium, and this sprint's screen transitions, scene, page crossing and
   ripple have not been seen in WebKit or Firefox either.
7. **Sprint 37 unplanned.**

The review before that: 11 November 2026, **closing sprint 35 — «el editor se mueve, y la marca tiene tamaño y
sitio».** David asked for two things: an editor that moves and answers the hand in the tools it already
has, and a logo and business name whose size and place the owner chooses in «Menú». His three answers
before planning: three named sizes (28, 40 and 56 px for the logo, the scale's tokens for the name),
three places in the brand's own line, and the gesture — the brand is a grip and the logo's edge
stretches. Three adjustments approving: sections slide with the document's View Transitions, the
leaving panel never pushes the canvas twice, and a segment previews on hover and chooses on press.
Eight days in eight PRs (#358–#364 and the close). What changed for somebody visiting a site: **a brand
with a size and a place** — nothing for any saved site, whose bytes move only by the brand's rules,
which match no attribute it carries ([ADR 0069](../decisions/0069-the-brand-has-a-size-in-the-systems-words.md),
[ADR 0070](../decisions/0070-the-brand-has-its-place-in-its-line.md), schema 1.19.0, día 4). For the
owner: panels, dialogs and the undo notice arrive and leave (día 2); the canvas's popups, drops and
sections move (día 3); three rows of the brand in «Menú» that preview on hover (día 5); the brand
dragged to its third of the bar and the logo stretched by its edge (día 6); and every control answering
the hand (día 7). The motion budget of sprint 22 covers the editor since día 1. Of the corpus's ZIP, ten
pages changed by one identical block, and one site entered. The record is `docs/design/REVIEW.md`,
sprint 35.

**What sprint 35 leaves open** — the full text is the last section of REVIEW's sprint 35:

1. **Twenty-eight signatures**: 0042, 0043, 0045–0070, all `proposed`, **with their pack brought up to
   date**, [`docs/decisions/signing-2026-11.md`](../decisions/signing-2026-11.md). 0069 and 0070 join
   batch C; 0070 amends 0066, in batch A, so C is signed with A or after it.
2. **The nine photographs**: the exemption fails on **1 December 2026**. Their sheet,
   [`docs/tasks/las-nueve-fotos.md`](las-nueve-fotos.md), and `pnpm photos:replace`; David's two
   questions in it are unchanged.
3. **Three limits of this sprint, named, for David to say whether they are fixed**: the double click
   opens «Menú» at the brand only with the panel already open (ADR 0070's note of día 6); «en medio» on a
   one-line bar is not previewed on hover (ADR 0070's note of día 5); a transparent cover's room is not
   recomputed during a preview (REVIEW, día 5).
4. **What ADR 0069 and 0070 do not decide**: a free pixel size for the logo; an exact centring of the
   brand with a wrapper; «en medio» on a phone; a place for the button; a keyboard chord for the brand.
5. **From sprint 34, untouched**: the catalog's neutral entries at source (row «Sprint 34 día 4»); the
   button inside «Menú» on a phone; the zone «bajo la portada» (now schema 1.20.0) and the real editor in
   Firefox and WebKit — the sections' slide has not been seen outside Chromium; the iPhone list of PR
   #250, which gains the large logo on a phone.
6. **Noted, still not fixed**: the observer's `rootMargin` and the measure's cliff of ADR 0067.
7. ~~**Sprint 36 unplanned.**~~ Planned on 11 November 2026 and closed on 13 November (above).

The review before that: 8 November 2026, **closing sprint 34 — «la barra nunca se parte».** David decided what
sprint 33 had measured: a bar whose words do not fit one line **folds into the phone's header** under a
width of each document's own, estimated from the words it draws, with no upper bound — «always» where
it never fits; the owner is told in the panel and, from 1024, in the download review; «Menú» becomes a
grip; and two more things entered, a reading-progress line for the fixed bar and a day for signatures
and photographs. Eight days in eight PRs (#350–#356 and the close), six decisions of his before
planning, three adjustments approving, two decisions on día 3 and one on día 4. What changed for
somebody visiting a site: **the bar never wraps** — the audit, 306 documents × three engines at seven
widths and at each document's own N and N + 1, found no wrapped bar
([ADR 0067](../decisions/0067-the-bar-folds-where-its-words-do-not-fit.md), días 1–3); a fixed bar can
carry a two-pixel line that grows as the page is read, an owner's option, off
([ADR 0068](../decisions/0068-the-fixed-bar-can-say-how-much-has-been-read.md), schema 1.18.0, día 6).
For the owner: the panel and the download say until which width the bar folds and how many characters
are over (día 4); «Menú» is dragged like any other menu (día 5); the ADRs to sign have one document and
the nine photographs another, with a tool that puts each new one under the old one's id (día 7). Of
the corpus's ZIP, three files changed — the pages of `cabecera-con-marca`, by their fold. The record is
`docs/design/REVIEW.md`, sprint 34.

**What sprint 34 leaves open** — the full text, with every number, is the last section of REVIEW's
sprint 34:

1. **Twenty-six signatures**: 0042, 0043, 0045–0068, all `proposed`, **with their pack**,
   [`docs/decisions/signing-2026-11.md`](../decisions/signing-2026-11.md): what each decides, what was
   added after, what was decided by delegation, four batches and how a signature is recorded.
2. **The nine photographs**: the exemption fails on **1 December 2026**. Their sheet,
   [`docs/tasks/las-nueve-fotos.md`](las-nueve-fotos.md), and `pnpm photos:replace`, which writes each
   regenerated one under the old id so that saved sites still download (ADR 0035's note of sprint 34).
   Two questions of David's in the sheet: whether the bank may show a recognisable dish (`.04`, `.05`;
   ADR 0039's question, now with the cost of the old caption that saved sites keep), and what to do
   with the sixteen root PNGs (never deleted without his word).
3. **A decision of David's, measured** (row «Sprint 34 día 4» below): whether the catalog's neutral
   entries are shortened at source.
4. **The button inside «Menú» on a phone** (his decision 4; row «Sprint 33 día 6», item 2): a day, and
   it changes every saved site with a button.
5. **Opened, with their cost, unchanged**: a zone «bajo la portada» (now schema 1.19.0) and the real
   editor in Firefox and WebKit.
6. **The iPhone list of PR #250** gains the progress line (desktop WebKit 26.6 draws it; no iPhone has
   shown it); the sheet's lock stays first.
7. **Closed by this sprint**: the bar line that wrapped over a transparent cover (row «Sprint 33 día 6»,
   item 1: the bar folds now, and the audit finds none wrapped) and the reading-progress line (ADR 0068).
8. **Noted, still not fixed**: the observer's `rootMargin` (sprint 32, item 8 below), and the measure's
   cliff ADR 0067 names: a line estimated just over 1200 gives «always» though the real one fits by a
   few pixels — the download review says «por muy poco» there.
9. **Sprint 35 unplanned.**

The review before that: 5 November 2026, **closing sprint 33 — «los menús se ven bien y se arrastran».** David
asked for three things, by priority: a defect alone and first (in the canvas's phone view «Menú» opened
an endless dark sheet); a systematic audit of how the two menus look, by matrix, in the canvas and in the
ZIP, in three engines; and dragging the two menus to their place. Seven days in eight PRs (#342–#348,
día 1 split in two), four decisions of his before planning, four adjustments approving, three decisions
on día 6; no schema change. What changed for somebody visiting a site: the phone's sheet holds the page
still ([ADR 0065](../decisions/0065-the-phones-sheet-holds-the-page-still-without-a-byte-of-script.md),
día 1); the sheet hangs from the bar it has, and a fixed bar over the phone's row lets go into the flow
(día 3); a transparent cover makes room for the bar it really has — stacked, with the row — and the
phone's bar is close-set (día 6). For the owner: the canvas no longer runs the header's script and
closes its sheets with Escape and a press outside (#342); the «Menú» panel names what the canvas still
shows differently (día 3); a menu is dragged to its zone, also by an entry
([ADR 0066](../decisions/0066-a-menu-is-dragged-to-its-zone.md), días 4–6); a button too long for the
phone is said in the panel and in the download review (día 6). The audit is `pnpm audit:menus`. The
record is `docs/design/REVIEW.md`, sprint 33.

**What sprint 33 leaves open** — the full text, with every number, is the last section of REVIEW's
sprint 33:

1. **Twenty-four signatures**: 0042, 0043, 0045–0066, all `proposed`. 0065 and 0066 are new; 0063
   carries notes of días 1, 3 and 6, and 0066 of días 5 and 6 (condition 1 amended by David).
2. **The nine photographs**, unchanged: the exemption fails on **1 December 2026**.
3. **Two decisions for David, measured** (rows «Sprint 33 día 6» below): a bar line that wraps by its
   words covers a transparent cover at 768 (4.8 px with a logo, 50.1 at the generous scale; three ways
   out); and the button inside «Menú» on a phone (a day; it changes every saved site with a button).
4. **The iPhone list of PR #250**, with the sheet's lock **first** (item 5 of sprint 32's list below).
5. **Opened, with their cost** (the plan's «lo que este sprint deja fuera», David's decision 4):
   - **A zone «bajo la portada»** for a menu: a word more in `SECTIONS_POSITIONS` and its zone (ADR
     0060 §1: a word is a zone or it is nothing) — schema 1.18.0 and its migration, the renderer, its
     phone derivation and the matrices: **1–1.5 days**.
   - ~~**A reading-progress line in the fixed bar** (`animation-timeline: scroll(root)`, CSS only, under
     `prefers-reduced-motion: no-preference` and `@supports`): **half a day**, with the engines that
     lack scroll timelines drawing no line.~~ **Built on sprint 34 día 6**, an owner's option, off
     ([ADR 0068](../decisions/0068-the-fixed-bar-can-say-how-much-has-been-read.md), schema 1.18.0).
   - **The real editor in Firefox and WebKit** (the audit opens the canvas's document there, not the
     editor): a harness of its own, **a day**.
6. **Closed by this sprint**: locking the body's scroll under the sheet (día 1, struck below); the
   audit's three rows of día 3 and día 5's CI-blind finger test (día 6).
7. **The audit at the close**, the three engines over the code of día 6: 153 combinations each, **no
   failing state** (2 640 s). The only notes left are the allowed one: «Ir a…»'s `y` in the canvas at
   1280 against the published measure, now 0.5–1 px in every combination (2.2–3.2 px on día 3, and
   33.6 on a stacked bar).
8. **Still noted**: the observer's `rootMargin` (sprint 32, item 8 below).
9. **Sprint 34 unplanned.**

The review before that: 4 November 2026, **closing sprint 32 — «una web de 2026».** David found the published
site and its two menus «arcaicos» and asked for them «extremadamente modernos y actuales resaltando el
movimiento de las páginas del 2026». Eight days, four decisions of his before planning and seven
adjustments while approving; no schema change. What changed for somebody visiting a site: the bar is of
2026 — the words in ink, a rule that slides under the current entry, a pill button, and once scrolled
a bar that condenses and turns to glass where its colour allows it
([ADR 0063](../decisions/0063-the-bar-is-of-2026-and-it-is-the-same-for-every-site.md), día 1); the
sections rise as the visitor scrolls to them, the cover's words come in once, and the page fades into
the next with the bar still, all of it CSS and all of it off for a visitor who asked for less
([ADR 0062](../decisions/0062-the-published-site-moves-just-enough-without-a-byte-of-script.md), día 2,
the fade taken out on día 4); the content has a measure of 1200 px and a rhythm
([ADR 0064](../decisions/0064-the-page-has-a-measure-and-a-rhythm.md), día 3); the phone's menus are a
full-height sheet (día 4). For the owner: the «Menú» panel says what only the published page does, and
the review before a download judges an exact colour over the glass (día 5). The site measured in
Firefox and WebKit for the first time (día 6). **It replaced the look of every site, saved or new** —
David's first decision. The record is `docs/design/REVIEW.md`, sprint 32.

**What sprint 32 leaves open** — the full text, with every number, is the last section of REVIEW's
sprint 32:

1. **Twenty-two signatures**: 0042, 0043, 0045–0064, all `proposed`. 0062, 0063 and 0064 are new;
   0062 carries the día 4 note (the reveal rises and never fades, decided by development on David's
   explicit delegation and not signed for him) and the día 6 note (the three engines).
2. **The nine photographs**, unchanged: the exemption fails on **1 December 2026**.
3. **Design calls of the sprint, to confirm or reverse**: the reveal rises without a fade (by his
   delegation, above); a surface bar writes no word in the primary — entries, brand and «Menú» in
   ink, the primary kept for the indicator and the button — because the primary does not clear AA
   over a surface glass; `primary` and `secondary` bars condense opaque, without glass, for the same
   arithmetic; the burger is not drawn when «Ir a…» shares the phone's bar (its 26 px are the logo at
   320); the cover's entrance keeps its fade. Sprint 31's four, unchanged.
4. **Two fallbacks no installed engine takes**: the current entry's own rule where an engine cannot
   anchor, and the opaque bar where it cannot blur. Chromium 153, Firefox 155 and WebKit 26.6 all
   anchor and all blur; the stylesheet's tests hold both branches, no browser has drawn them. Firefox
   155 has no `view()`: there the sections do not rise and are whole.
5. **The iPhone list of PR #250** grows by two: the bar's glass over a photograph while scrolling, and
   the phone's sheet against Safari's own toolbar (`100dvh`). WebKit 26.6 in Playwright draws the
   glass; neither has been seen on a device. *Sprint 33 día 1 puts a third item **first** on the
   list (ADR 0065, David's condition): open «Menú» on the phone, drag the sheet, and see whether the
   page moved under it. The lock is `overflow: hidden` on the root, which Safari on an iPhone did not
   hold under a finger once its toolbar had collapsed — WebKit bug 240859, reproduced on iOS 18.7.8 and
   not on iOS 26.4.2. Playwright's WebKit is the desktop engine, measured with the wheel only.*
6. **Opened, with their reasons** (ADR 0063 and the plan's «lo que deja fuera»):
   - **Backgrounds per section** (tinted bands alternating down the page): it would be a choice per
     section under rule 6, with its contrast proof — another sprint, not a constant of the engine.
   - ~~**Locking the body's scroll under the phone's sheet**: it would cost the script a fifth write
     (`overflow: hidden` on `html`, against ADR 0058). Not needed today: what the sheet covers is
     `visibility: hidden`, out of sight and out of the Tab order, and that the page behind can still
     scroll is not seen.~~ **Closed on sprint 33 día 1, by ADR 0065, with no write at all.** It was
     seen: David found it in the editor's phone view opening sprint 33, and measured in Chromium and
     WebKit a wheel of 2000 px over the open sheet carried the page 2000 px — with a bar in the flow,
     the sheet with it, onto a blank page as long as the content. `html:has(<sheet>[open]) { overflow:
     hidden }` in the phone's block holds it, and `scrollbar-gutter: stable` keeps the content's width
     where a classic scrollbar is drawn (705 px open and closed at 720, measured). The script is the
     same 829 bytes.
7. **Closed by this sprint**: the page's maximum width and the reading text's CLS, both by ADR 0064
   on día 3 (rows below, struck through).
8. **Noted, still not fixed**: the observer's `rootMargin` is the bar's height at start, and a
   condensed bar is 16 px shorter (2 × (md − sm), measured on día 1), so the margin is 16 px more
   than the bar it stands for — the plan said 8. Whether that changes which section is marked has not
   been measured with the bar condensed; fixing it would mean re-creating the observer. Sprint 31's and 30's items as listed
   below.

**What this sprint found that nobody was looking for:**

1. **An anchor function in the frame's stylesheet, in rules that match nothing, breaks Chromium's
   scroll anchoring** when the frame re-lays out — bisected over eight runs (día 1). Anchors are
   written for the published page only, and the canvas's first paint swaps the sheet.
2. **axe weighs opacity into a text's colour**: a scroll fade over the fold read as 2.53:1 (días 2–3),
   which is how the reveal lost its fade.
3. **`line-height: 1.6` moved the edited section −205 px at 1024** where the browser's anchoring did
   nothing; the editor now keeps the reading point across a width change itself (día 3).
4. **A walk red twice in CI was its wait, not the editor**: `settled` answered before the device
   toggle had repainted, reproduced under a 4× CPU throttle (día 4).
5. **An owner's exact bar colour was replaced by the glass once scrolled** since día 1 (día 5).
6. **Chromium transitions between two pages opened from `file://`**, which ADR 0062 said it did not;
   **WebKit reports a missing font only on the console**; and **this repository's Vitest is silent by
   default**, so a skip's reason written with `console` would never have been read (día 6).

**Sprint 33 día 3 — what the menu audit leaves open, with its captures.** The audit's three engines
gave the same findings; día 3 fixed the four it could without a decision (REVIEW, sprint 33 día 3),
and the second pass over the fixed code left only the first row below. The other two were found that
day by a probe the audit had no check for. Captures in
[`docs/design/review/2026-11-los-menus/`](../design/review/2026-11-los-menus/), all Chromium 153:

| Gravity | Engine | Combination | Width | State | Measure | Cause | Capture |
|---|---|---|---|---|---|---|---|
| Covers content, published | all (Chromium probed) | `audit/left-row/transparent/fixed/row/stacked` | 768, 1024, 1280 | at rest | the header ends at 150.4 px, the cover's first words at 120: 30 px of the cover under the bar and its row | a transparent bar makes its room by `--rb-bar-h`, the estimate of **one** line (72); stacked it has two lines and the row under them (105.6 + 44.8) | `transparente-apilada-con-fila-1280-publicado.png` |
| Covers content, canvas only | all three (the audit's note) | the nine `stacked` with the sections behind «Ir a…» | 1280 | at rest | «Ir a…» at 88–124.8 under a bar whose foot is 105.6: over the stacked bar's second line and half its button | in the canvas «Ir a…» hangs from the estimate of one line; published, from the script's measure. The panel says so since día 3 | `ir-a-sobre-barra-apilada-1280-lienzo.png` |
| Overflows (vertical) | all three | all 153 (the teaser's button, «Dónde estamos», 13 letters) | 320 | at rest, published and canvas | the bar 81.6–83.6 px, over the 72 bound; «Menú» on a second line, at the left | brand + button + «Menú» need 276 px of the 272 a 320 phone leaves; and where they fit, a long button leaves the brand nothing (20 letters at 375: 5 px of it) | `boton-largo-320.png` |

**All three closed on sprint 33 día 6, by David's decisions of 5 November** (REVIEW, sprint 33 día 6;
ADR 0063's note of that day). The first two: **the estimate learnt the bar's form** — a sum per form,
held to the measured bar in three engines within −1 and +16 —, and the audit's check 8 now looks at the
header's foot against every word of the cover and is in `a11y` for the transparent stacked and row
forms. The third: **the phone's bar is close-set** (`space.sm` between its words, the button's sides
at `space.md`), its 72 px bound is in `a11y`, and a button past twelve letters is said in the «Menú»
panel and in the download review, as a warning. **And día 5's «a test that cannot fail in CI»** (the
finger over ADR 0065's sheet, synthesized by `Input.synthesizeScrollGesture`, which moved nothing on
CI's Linux): the finger is now the touchscreen's own, `Input.dispatchTouchEvent`, and it first moves the
page with the sheet closed — an instrument that moves nothing fails by name. Without the lock it moves
the page 508 px under the sheet; with it, 0.

**Sprint 34 día 4 — what that day measured and leaves open.**

1. **The labels a fresh site is born with fold a third of them at tablet widths** (David's condition
   of 6 November 2026, deciding that the download review warns of the fold only from 1024: «el aviso
   se calla; el dato se escribe»). Over 1 800 freshly generated sites — ten sectors × four business
   names × five main actions × three lists of services, with an address, hours and every contact
   filled — **588 fold the bar past 720, at N from 725 to 905: mean 803, median 805**; the e2e walks'
   «Taberna Santo Domingo» is one of them, at 805. By name, the brand's length weighs most: «Taberna
   Santo Domingo» folds in 240 of its 450, «Talleres Hermanos García López» in 252, «Barbería El
   Corte» in 96, «Fisio Ana» in none. Every one of the 588 carries «Dónde estamos» and 576 «Servicios»
   — **the catalog's neutral entries** (`section.*.menuLabel` in `packages/catalog/src/locales/es.json`),
   not the generator's sector words (`packages/generator/src/menuLabels.ts`) — beside the button
   («Contacto» 336, «Pedir cita» 168, «Reservar» 84). The panel says a tablet's fold under «Dónde va»
   and in «En el móvil y hasta N px»; the download review does not. **The open question, David's**:
   whether those entries should be shorter at source (his examples: «Dónde estamos», «Contacto y
   reservas»), which would leave more new sites with their strip from 721 — and would change the menu
   of every saved site that keeps the catalog's word, which is why it needs his written decision.
   Reproduced by generating the sites and reading `headerWidths`; the script of the day is in the
   REVIEW entry.

**Sprint 33 día 6 — what that day measured and leaves open.**

1. ~~**A bar whose words do not fit its line covers a transparent cover's first words, and no estimate
   can know it.**~~ **Closed on sprint 34 by David's first decision of 5 November 2026**: a bar whose
   words do not fit one line folds into the phone's header below a width estimated from its words
   ([ADR 0067](../decisions/0067-the-bar-folds-where-its-words-do-not-fit.md)), so no line of entries
   wraps — the audit at the sprint's close, 306 documents in three engines, found none. What follows is
   the record of what it measured. Measured in Chromium over the teaser's own labels (a logo, «Nuestra carta», «Fotos de
   la casa», «Contacto», «Dónde estamos»): a one-line bar wraps at 768 in every layout but the stacked
   one, and with a transparent bar and a logo the cover's first words lie 4.8 px under it (6.6 compact,
   **50.1 at the generous scale**, where the bar wraps at 1024 too); 548 of 4 320 measured states wrap,
   30 of them over a transparent cover. Not covering without a logo at the default scale (6.4 px clear),
   because the cover's `space.xl` absorbs a wrapped line of entries. Three ways out, each David's: (a) the
   cover's room is `max(--rb-bar-h, --rb-header-h)` — the script's measure where it runs, so a published
   page is right and the canvas keeps the estimate; costs a layout shift on load on exactly the pages
   that wrap, and amends adjustment 7 of sprint 32 (the measure drops 16 px when a fixed bar condenses);
   half a day with Lighthouse. (b) From 721 to 1023 the bar draws «Menú» instead of its strip when the
   site has more than some number of entries — a count the renderer knows, not a width it measures; a
   day, and the tablet loses the open strip on sites with many pages. (c) Leave it, with the panel
   saying so under a transparent bar with a logo. Captures, Chromium 153 at 768, the bar's foot against
   the headline's top: `barra-partida-768-por-defecto-publicado.png` (124.8 over 120) and
   `barra-partida-768-amplia-publicado.png` (216.2 over 166.1: «Dónde estamos» on the headline).
2. **The button inside «Menú» on a phone** (the audit's finding 2, option b, which David named the
   cleanest pattern and kept for later): the bar keeps the brand and the word, and the button is the
   sheet's first entry, a pill. **A day**: the renderer (the button's phone copy, the sheet's first
   place, the bar's rule), `a11y`'s copies check (one visible button per width), the goldens of every
   site with a button, and the e2e walks that press the button on a phone. **It changes every saved site
   with a button**, which is why it did not fit día 6 and needs David's written decision.

The review before that: 3 November 2026, **closing sprint 31 — «cada menú tiene su sitio».** David asked for the
pages menu and the section navigator to become two independent elements, each with its own place on the
page and not tied to one bar above it, and for the navigator to gain dispositions of its own with their
transitions. Seven days, four decisions of his before planning and four adjustments while approving.
What changed for somebody using it: the canvas lays the page out at 1280 and scales it, so a panel
makes it smaller and never different
([ADR 0061](../decisions/0061-the-canvas-lays-out-at-1280-and-scales.md), día 1); each menu has a
place from a closed vocabulary whose every word is a zone a future drag will drop it on — the bar, a
row, a column of 240 px at either side, or «Ir a…» — with the bar keeping every copy, since the bar is
where a column falls under 1024 px
([ADR 0060](../decisions/0060-each-menu-has-its-place-and-the-places-are-the-zones.md), schema 1.17.0,
día 2); «Ir a…» and the motion, all under `prefers-reduced-motion` (día 3); the columns and «Ir a…»
chosen in the canvas (día 4); «Dónde va» in the «Menú» panel, with a note read from the width the
canvas lays out at (día 5); the phone measured and Lighthouse with columns (día 6). The record is
`docs/design/REVIEW.md`, sprint 31.

**What sprint 31 leaves open** — the full text, with every number, is the last section of REVIEW's
sprint 31:

1. **Nineteen signatures**: 0042, 0043, 0045–0061, all `proposed`; 0060 and 0061 are new, and 0060
   carries notes §7–§11 and a correction to §9.
2. **The nine photographs**, unchanged: the exemption fails on **1 December 2026**.
3. **Four design calls of the sprint, to confirm or reverse**: a column marks the current entry by a
   bar at its edge instead of the rule under it; the panels of «Menú» and «Ir a…» wear the bar's
   scheme and not an exact colour painted on the bar (the review judges a link against both since
   día 5); only «Ir a…»'s panel animates; «La marca y el botón van con el menú de páginas» is offered
   only with the pages in a column, a narrower reading of his condition.
4. **The canvas carries no script**, so `--rb-header-h` there is the stylesheet's estimate and «Ir a…»
   stands under the bar by it; with a bar of one line the two agree, and a bar on two lines has not
   been measured in the canvas. *Sprint 33 día 1: this row was written as a fact and was not one
   until that day.* The canvas's first paint carried the published script since sprint 30 día 2 and
   ran it: measured, `--rb-header-h` was the script's 70 px in the canvas, not the estimate. It does
   not run there now (ADR 0058's note of sprint 33), so what the row says is true from that day, and
   the bar on two lines is still unmeasured. *Measured on sprint 33 día 3, by the menu audit in three
   engines: 2.2–3.2 px on a bar of one line, and 33.6 px on a stacked bar at 1280, where «Ir a…» lies
   over the bar's second line and half its button (the sprint 33 día 3 rows above). The phone's sheet
   no longer hangs from the estimate (ADR 0063's note of that day); the panel names the rest.*
5. **Opening the font chooser restarts «Estilo»'s entrance**, a fade from nothing behind the dialog's
   veil (found día 3, on `main` as on the branch). The walk now waits for it; the panel is unchanged.
6. **A phone carries the columns' stylesheet and never applies it**: Lighthouse marks unused and
   unminified CSS at 0.5 each, with every score at 100.
7. **The drag gesture**: another sprint, on the zones ADR 0060 fixes.
8. **The header in columns has not been seen in Safari or on an iPhone**: the PR #250 list grows by it.
9. **From sprint 30, untouched**: the logo's edge, logos saved without a size, the reading text's
   `line-height: normal`, the compositions at 99 / 98 / 98, the gated walk, the `rootMargin` taken at
   start; and sprint 29's and 28's items as listed below, less the panel's width when escalating,
   which ADR 0061 closed.

**What this sprint found that nobody was looking for:**

1. **The header's accessibility matrix had drawn no sections menu since sprint 30**: its button took
   the one section that lends an entry, and its «row» layouts had no row (día 3).
2. **A walk red only in the full suite was a race with the server's speed**: opening the font chooser
   restarts «Estilo»'s entrance and axe read the labels through it; a probe added before the read made
   it pass, a passive recorder caught it (día 3).
3. **An unkeyed column made morphdom's keys collide** — the brand in a column keyed like the bar's
   (día 4).
4. **The panels of «Menú» and «Ir a…» never wore the bar's exact colour, and the download's review
   never looked at them** (since sprint 30 día 6; día 5).
5. **A guard taken out because a walk stayed green without it was green by a side effect on one view**:
   a redraw closed «Ir a…» on the desktop canvas and not in the phone view (día 4, put back on día 6).
6. **A zoom under 1 had five defects nobody had walked**, since it was every laptop's case only once
   the canvas laid out at 1280 (día 1); and `overflow: hidden` is scrollable by script (día 1), and
   `+` matches a hidden sibling (día 2).

The review before that: 30 October 2026, **closing sprint 30 — «la cabecera es del dueño».** David asked for the
strip above the first section to become two menus — one of pages, one of the page's sections — each
optional, and for full control of both: what they show, how each entry reads, how they look and where
they sit. Seven days, four decisions of his before planning, six points a professional header has that
the request did not name, and six adjustments while approving. What changed for somebody using it: the
header is the owner's, with short labels and «Se lee como…», the pages in the order of «Páginas», a
brand, one button, three layouts, and its own phone layout
([ADR 0057](../decisions/0057-the-header-is-the-owners.md), día 1); the published page carries its
first script, one constant string, only where a header is drawn
([ADR 0058](../decisions/0058-a-published-page-carries-one-script-and-it-is-constant.md), día 2); the
header is chosen in the canvas (día 3) and shaped in the «Menú» panel (día 4); the logo of question 1
is kept, travels like a photograph and stands in the bar, and the generated site is born with a header
whose button says «Reservar» or «Pedir cita»
([ADR 0059](../decisions/0059-the-logo-travels-like-a-photograph.md), día 5); the bar's look is chosen
by tokens with exact values behind the switch and reviewed before a download (día 6); and the close
stored the logo's size (schema 1.16.0) and gave the bar's lines a number, which took Lighthouse's CLS
on the fixed header from 0.023 to 0.000–0.008 (día 7). The record is `docs/design/REVIEW.md`, sprint 30.

**What sprint 30 leaves open** — the full text, with every number, is the last section of REVIEW's
sprint 30:

1. **Seventeen signatures**: 0042, 0043, 0045–0059, all `proposed`; 0057, 0058 and 0059 carry notes from
   días 6 and 7.
2. **The nine photographs**, unchanged: the exemption fails on **1 December 2026**.
3. **The logo's edge**: kept at 512px on its long side and drawn 40px tall. Retorika's own mark comes out
   of the canvas at 53 KB; at three times the drawn height (120px) it would be 15 KB. David's call:
   cap by height, or leave it on the owner's line of the budget.
4. **Logos saved between día 5 and día 7 carry no size** until uploaded again; writing it on open would
   change a document nobody asked to change.
5. ~~**What is left of the CLS is the reading text's `line-height: normal`**~~ (0.009–0.011 on the
   compositions): giving all text a number changes every published paragraph — a design decision.
   **Closed 4 November 2026 by [ADR 0064](../decisions/0064-the-page-has-a-measure-and-a-rhythm.md)**
   (sprint 32 día 3): paragraphs at 1.6, headings at 1.15; CLS 0.003 on the three compositions.
6. **The compositions score 99 / 98 / 98 since día 5** (100 / 99 / 99 at sprint 29's close), LCP up
   about 0.15 s: the generated site's header and script. Above the floor.
7. **The gated walk against the real project** is now also the only proof of the logo «en otro
   ordenador» against Supabase itself, with migration `0005` applied.
8. **The header has not been seen in Safari or on an iPhone**: the fixed bar, Escape on the `<details>`,
   `ResizeObserver` with `box: 'border-box'`. The iPhone list of PR #250.
9. **Noted, not fixed:** the `IntersectionObserver`'s `rootMargin` takes the bar's height at start (3px
   measured on día 6, no effect on which section is marked).
10. **From sprint 29, untouched by this plan:** an own font's weight against Lighthouse; the inspection
    on Render; the client-address header order on Render; the CEO's approval of the checkbox sentence;
    the 320 px measurement's 404s and a WOFF under `.ttf` in `buildSite`. **From sprint 28:** the
    panel's width when escalating, Safari and the favicon, `lookAhead.ts` cold, the revert dialog below
    zoom 1, native Tab from a text being written in, outlines at scale.
11. **Out by the plan, named in it:** an SVG logo with its sanitiser; the favicon and `og:image` from the
    logo (ADR 0054's note); the section in view in the canvas; style per entry; a menu order other than
    the pages'; dropdowns; a phone patch for the header.

**What this sprint found that nobody was looking for:**

1. **Lighthouse's root-cause label blamed the logo for a shift the letter caused**, and día 5's record
   repeated it: holding each request back in turn found the bar's `line-height: normal` (día 7).
2. **`ResizeObserver` watches the content box by default**, which misses a change of padding; a test of
   it passed file by file on timing and failed only in the full a11y suite (día 6).
3. **«Arreglar» on a header part called `setElementStyle` with section «header»**, which throws: latent
   since día 2, reachable from día 6 (día 6).
4. **The published stylesheet and the canvas share a frame**: `.rb-action` resized the editor's verbs
   (día 1) and `scroll-behavior: smooth` moved its measurements (día 2).
5. **A `<details>` that is a flex item lays out its closed content**: a long page title stuck out 6px at
   320 without being seen (día 1).
6. **`justify-content: flex-end` in a horizontal scroller overflows at the start**, where no scroll
   reaches (día 2).
7. **A cold CI runner took more than 5 s on the publisher's corpus loops** (día 2; 30 s since).

The review before that: 28 October 2026, **closing sprint 29 — «la letra de la marca».** David's boss asked for
a very wide choice of letter for headings and text, a chooser that does not lengthen the right panel,
and a way for a client to bring the brand's own font. Seven days, four decisions of his before
planning and seven adjustments while approving, all of them about bytes from outside. What changed for
somebody using it: the letter is chosen in a dialog that is navigated rather than scrolled, drawn with
the business's own name (día 1); **forty families** in four species, each with its substitute written
down ([ADR 0055](../decisions/0055-the-gallery-is-navigated-one-table-and-each-familys-substitute.md), días 2–3); a
family that reserves its name is out, and Libre Baskerville, shipped since sprint 24, was retired for
Gelasio by migration `0014` (the separate PR before día 2); **the owner's own font** — uploaded,
inspected on the server, declared, drawn on the canvas and shipped in the ZIP
([ADR 0056](../decisions/0056-an-own-font-travels-like-a-photograph.md), días 4–5); and it **travels
with the account** in a `fuentes` bucket (día 6). The record is `docs/design/REVIEW.md`, sprint 29.

**What sprint 29 leaves open** — the full text, with every number, is the last section of REVIEW's
sprint 29:

1. **An own font's weight against the Lighthouse floor.** Measured on día 7: 53 KB of faces scores
   100, 194 KB 95, 294 KB 89, 594 KB 73 — two files of 297 KB that the per-file warning at 300 KB
   never names. David's condition 2 to revisit: warn on the site's total (near 190 KB), start lower per
   file (near 95 KB), or leave it, since the bytes are the owner's.
2. **The inspection route on Render** reads 463 and 379 ms for the first two requests after the
   instance wakes, then 36–54 ms; David's condition 3 says a `worker_thread` above 200 ms, measured
   and met on the development server. His call (ADR 0056 §10's dated note).
3. **The client-address header order on Render**, unmeasured: needs a second network (runbook §9).
4. **The checkbox sentence**: the día 5 PR waited for the CEO's approval and was merged; the approval
   is not on record.
5. **The gated walk against the real project**, now that migration `0004` is applied: steps 5c and 8
   of `docs/tasks/el-recorrido-de-la-cuenta.md` are the only proof of «otro ordenador» against
   Supabase itself.
6. **Fourteen signatures**: 0042, 0043, 0045–0056, all `proposed`.
7. **The nine photographs at 1600 × 1072**, unchanged: the exemption fails on **1 December 2026**.
8. **Noted, not fixed:** the 320 px measurement asks for bank photographs by their relative name and
   gets 404s (día 5); `buildSite` accepts a WOFF under a `.ttf` name — unreachable by an owner, since
   `/api/download` re-sniffs every face first, but the publisher trusts its caller's bytes.
9. **From sprint 28, out of this sprint by its plan:** escalating with a panel open still writes the
   panel's width; Safari and the favicon; `lookAhead.ts` on a cold Render instance (the URL is now in
   the runbook); the revert dialog below zoom 1; native Tab from a text being written in; outlines at
   scale.

**What this sprint found that nobody was looking for:**

1. **`@fontsource`'s LICENSE drops the Reserved Font Names the holders declare** (10 of 92), and Libre
   Baskerville, shipped since sprint 24, reserves its own (the separate PR before día 2). The licence
   that travels is now the holder's, kept in the repository with its commit.
2. **Montserrat, Poppins and Roboto reserve nothing** — the plan's draft line would have lied (día 2).
3. **A `fieldset` that scrolls does not clip what it paints** in Chromium: rows drew over «Hecho»
   past twenty-five families (día 2).
4. **`/api/download` has no session**, so the plan's adjustment 2 rested on something that is not so;
   David chose public with three conditions (día 5).
5. **A site saved from the session never reconciled its files with the account**: since ADR 0037 day
   4 a photograph added after the first save was never uploaded while the indicator said «Guardado en
   tu cuenta» (día 6).
6. **storage-js sends a `Blob`'s own type in the multipart part**, not the `contentType` option (día
   6).
7. **An `update` that reads the row checks the new row against the `select` policy too**, so the
   storage policies' `with check` is guarded twice and a sabotage of it alone stays green (día 6).
8. **The account pages check the session on the server**, so no mocked walk can open a saved site; a
   mock both the browser and `next dev` reach is how it was seen (días 6 and 7).
9. **Postgres.app refuses «trust» to a process it has not been told about**; `pnpm test:db` ran
   against a temporary Postgres with a password.
10. **Lighthouse's score falls with the faces' weight long before the warning speaks** (día 7, above).

The review before that: 27 October 2026, **closing sprint 28 — «lo que ya existe, sin bordes».** The first
sprint in four with a theme named by David: «reparar bugs… pulir lo que tenemos», no features. Eight
days, fourteen things in and seven left out by name, four decisions of his before planning and five
adjustments while approving. What changed for somebody using it: opening or closing a panel no longer
moves the page being edited (día 1); the bar and the verbs stay on screen while the canvas scrolls
(día 2); the sector search no longer jumps, Escape in an exact-pixel field restores before it blurs,
and text in brand and danger colours is darker (día 3); a published site has its own icon, with
[ADR 0054](../decisions/0054-a-published-site-carries-its-own-icon.md) (día 4); the suite waits for
what moves instead of for silence (día 5); the download-gate dialogs cover the window at every zoom
(día 6); and a row of a hand-designed section is a minimum its content pushes, by David's decision
over three repairs (día 7, [ADR 0050](../decisions/0050-a-hand-designed-section-is-a-fine-grid-and-the-hand-decides-where.md)'s
amendment). The record is `docs/design/REVIEW.md`, sprint 28.

**What sprint 28 leaves open** — the full text, with every number, is the last section of REVIEW's
sprint 28:

1. **Escalating with a panel open still writes the panel's width.** At 1280 with «Diseño» open the
   cover escalates with 13 rows for its two-line headline; closed, the headline is one line and the gap
   under it goes from 16 to 95 px. Día 7 removed the readjustment on a commit; escalation measures the
   live boxes (ADR 0050 día 2) and was not part of that decision. David's call, with two repairs and
   their price in the row on the fixed layout width below. **Closed on 31 October 2026, sprint 31
   día 1** ([ADR 0061](../decisions/0061-the-canvas-lays-out-at-1280-and-scales.md)): the canvas lays
   the page out at 1280 whatever panel is open, so escalating with one open measures the boxes a
   visitor at 1280 sees; a panel only lowers the zoom.
2. **Twelve signatures**: 0042, 0043, 0045–0054, all `proposed`.
3. **The nine photographs at 1600 × 1072**, unchanged this sprint: the bank's nine are 1024 × 1024 and
   one 866 × 942; the sixteen root PNGs are the 11 October ones, all 1024 wide. The exemption fails on
   **1 December 2026** (#293, merged 25 October).
4. **Safari and the favicon**, unverified on a device; joins PR #250's iPhone Safari checklist.
5. **`lookAhead.ts` on a cold Render instance**, unmeasured: needs the deployment's URL.
6. **The revert dialog** moved to `overlay` on día 6 and is not walked at a zoom below 1.
7. **Native Tab from a text being written in**, and **outlines at scale** (accepted, ADR 0053), as
   sprint 27 left them.

**What this sprint found that nobody was looking for:**

1. **The panel never moved the page by re-flowing it**: a lower zoom grows the frame's viewport and the
   browser clamps the scroll (día 1). Two repairs the backlog had ruled out were aimed at the wrong cause.
2. **CI's Linux lays the page out 15 px shorter at 788 than at 1008, where macOS lays it 10 px
   longer** (día 1): a document height across a re-flow is not assertable on one platform.
3. **The e2e file crossed Biome's 1 MiB `maxSize` on sprint 27 día 8 and was skipped with a warning**,
   so CI stayed green without reading it (día 1). `maxSize` is 2 MiB; the file is at 53 % of it.
4. **The sector search jumped up to 159.9 px, not 7.9**, and a chosen sector's label had been 4.37:1
   on its card since the mockups were transcribed on 24 September (día 3).
5. **`Control+z` is not Chromium's undo on macOS**: the sprint 26 walk's claim about the DOM was only
   ever true on CI's Linux (día 5).
6. **The six download-gate dialogs and the revert dialog lived inside the scaled canvas**: at any zoom
   below 1 the backdrop covered the card alone, the header stayed live behind an `aria-modal`, and the
   dialog drew at the canvas's scale (día 6).
7. **The row readjustment ate the gap under a text**: one more letter with the panel open took 48 px
   to 0 (día 7) — and escalation is the same defect through the other door (día 8).

The review before that: 25 October 2026, **closing sprint 27 — «el teclado llega a todo, y el cromo
mide lo que mide».** No theme named, so the inventory went first and David chose with four answers: the
editor's keyboard and focus for días 2 to 6, the chrome at scale keeping its size on screen with three
conditions of his own (día 7), the e2e limits accepted, and the nine photographs before 1 November with
a reserve PR. The canvas is now **one Tab stop** whose sections' insides are stops only while they hold
the keyboard; the floating text bar is a **whole toolbar** reached by Tab and Alt+F10 that acts on the
words the hand chose; the shell has **landmarks**; and the chrome inside the canvas is drawn **in the
screen's pixels**. The record is `docs/design/REVIEW.md`, sprint 27, and the decisions are
[ADR 0052](../decisions/0052-the-keyboard-enters-a-section-and-the-bar-acts-on-the-words-the-hand-chose.md)
and [ADR 0053](../decisions/0053-chrome-is-drawn-in-screen-pixels-and-an-element-too-small-on-screen-keeps-its-corners.md),
both `proposed`; the questions each left for David were decided by development on 25 October under his
delegation, and each ADR says so in a section of its own.

**What sprint 27 leaves open** — the list sprint 26's close did not have; the full text, with every
number, is the last section of REVIEW's sprint 27:

1. **Eleven signatures**: 0042, 0043, 0045–0053, all `proposed`. (0044 is `accepted`, by David — the
   lines here that said it needed the CEO's are corrected.)
2. **The nine photographs at 1600 × 1072.** None of the sixteen root PNGs reaches it (all 1024 wide,
   from 11 October). The bank's exemption fails from 1 November; **PR #293** moves it to 1 December and
   is green. Recommended: merge it now rather than on the 30th. **Merged on 25 October 2026.**
3. **Sprint 17's mouseless walk, intermittent in CI** at the same wait twice after día 4; passing in
   the runs of #299, #300 and #301. Cause not established. **Named on sprint 28 día 5 (26 October
   2026), not reproduced:** the two CI logs (attempt 1 of #297's and #298's runs) say only «waiting
   for locator('iframe').first()…sec-cover to be visible», 30 s. Alone, ten runs out of ten green
   with the CPU throttled twenty-fold (cover in 1.3–1.8 s throttled from «Crear mi web», 8.0–8.4 s
   throttled from the first question). The wait now names the canvas (`iframe:not([aria-hidden])`,
   the one frame that is not a card's thumbnail) and a red lists every frame with its title, size,
   readyState, wiring mark and section count, the heading, the focused element and the editor's
   probe. The next red in CI says what was there.
4. ~~**The panel close's 164 / 253 px**, untouched (row below).~~ **Closed on sprint 28 día 1 (26
   October 2026)**, and not by either repair the row named: the cause was never the re-flow. Row
   below.
5. **Outlines at scale** snap to whole device pixels, accepted (ADR 0053).
6. ~~**`ontoThePhone`** waits for one grid column, mid-transition; named, not changed.~~ **Closed on
   sprint 28 día 5 (26 October 2026)**: `deviceArrived` waits for the card's layout width to be the
   target in two consecutive frames, the shell's `ui-reflow` class gone (it leaves on `transitionend`
   of `width`) and the frame's own viewport at that width; `ontoThePhone` and the sprint 24 mobile
   reorder walk both take it, then the column and the fonts as before. Three runs out of three alone.
7. **Native Tab from a text being written in** never reaches the grip; the editor moves the focus
   itself; the cause in the browser is not established.
8. ~~**Scrolling with the bar open**, and the verbs' cluster with no visible band (día 3's row below).~~
   **Closed on sprint 28 día 2 (26 October 2026)**: one passive scroll listener places both against
   the band that is on screen, and `Bounds` carries the band for the cluster. The row below says what
   was measured.
9. ~~**Flow chrome grows in the frame at a lower zoom** (ADR 0053).~~ **Measured and decided «as built»
   on sprint 28 día 2** — the amendment of 26 October 2026 at the end of ADR 0053 has the numbers: the
   bar pushes 13.9 px of the frame more at 0.7379, the hole 47.2, the pill 14.2, and on screen each
   measures what it measures at zoom 1 within the pixel the font's rounding costs.

**What this sprint found that nobody was looking for:**

1. **The bar that died was drawn off the screen** (−31 px after choosing a section), and four
   ruled-out causes were all correctly ruled out (día 3).
2. **The browser's own Tab from a text being written in loses the focus** before it reaches the bar
   (día 4).
3. **Escalating was always one change**: what moved the boxes was the handmade bar's 180 ms arrival,
   the fonts, and the device toggle's 290 ms width transition — three things a 400 ms wait for silence
   had been covering by coincidence (día 5).
4. **«En la vista de móvil el mismo gesto reordena» was red alone on `main`**, measuring a box in the
   middle of that transition (día 5).
5. **Four dependency advisories in one morning**, one of them high in the schema's runtime `zod`
   (día 5, PR #299).
6. **The editor had no landmark at all**, and naming its `main` is required, not stylistic: the canvas
   holds a page with a `main` of its own (día 6).
7. **Chromium snaps outline widths to whole device pixels**, so dividing them by the zoom does not
   always reach the screen (día 7).
8. **A frame with a document and no root** crashed an effect and took the editor down on a phone (día
   7), and two older effects read the same mark the same way.
9. **Escape after a mark undid the canvas and not the document** — after a mouse press it showed the
   words from before the writing — because the revert's string predates the commit-before-mark (día 8).

## Sprint 27 día 1 — the old route is gone, and the two conditional rows resolved

- **`lookAhead.ts` stays, and the measurement that was to decide it measured the dev server.** The
  retirement list left it conditional: the module goes if the frame's `load` lands within one frame
  of the look-ahead's wiring. Run on its own, five times, the look-ahead wires first and wins
  **482-573 ms**. Run inside the full suite, after about two hundred walks, **`onload` wires first
  and the margin is −0.1 ms** — so the deletion condition is met. The half-second is Next compiling
  `fonts/[file]` on first use, which a filtered walk always pays for; it was read as the product's
  number anyway, which is this repository's own lesson being relearned
  (`project-kill-local-servers-after-smoke-tests` says exactly that). **Kept by judgement**: what it
  is worth is whatever the subresources cost (64.9 ms on 2 October with the fonts 404ing, 1.5 s with
  them held, nothing when they are instant), it cannot be worth less than nothing, and it costs one
  property read per frame for two seconds. **The measurement that would settle it is the deployed
  editor on a cold Render instance** — the only one of these conditions a real owner meets, and
  nobody has taken it.
- **`wireReadingPosition` went** with the restore, because the 164 px width re-anchor is not built
  this sprint. Nothing records where the page is being read any more, and nothing needs to: a patched
  page keeps its scroll by doing nothing. The row below is unchanged by that.
- **A third measurement of the panel close**, taken off a comment in `Editor.tsx` before it was
  deleted and kept here so it is not lost: **closing «Campos» at 1024 moved the section being read
  253 px, from 151 to 404.** That is larger than the 164 px this file records, and it was measured at
  a different moment (sprint 24 día 3, against the section rather than the scroll offset). Both are
  the same defect seen from two instruments.

The review before that: 22 October 2026, **closing sprint 26 — «el lienzo que no reconstruye».** One open
request — «busco mejoras sustanciales de las herramientas ya existentes en el editor» — and one
decision, David's, over four candidates with their cost: the one that improves every tool at once.
The editor's canvas rebuilt its document on every edit since sprint 15 (`srcDoc` replaced, chrome
re-attached, a keystroke lost in a 5.8 ms window, two documents alive per edit, seventy pieces of
machinery in `Editor.tsx` to survive it); since this sprint it **keeps one document per session and
every edit is a patch** built from the renderer's own `dom` target, morphed in by morphdom under four
rules, with the listeners delegated to the document and the chrome redrawn after every patch. The
record is `docs/design/REVIEW.md`, sprint 26, and the decision is
[ADR 0051](../decisions/0051-the-canvas-keeps-its-document-and-an-edit-is-a-patch.md), with seven
amendments of its own — one per day. `patch` is the default since día 5; `swap` stays under
`localStorage["rb.canvas"]` until sprint 27 día 1, when it was retired — `swap-route-retirement.md`
is the list it left by, and `Editor.tsx` came down 536 lines with it.

**What this sprint found that nobody was looking for:**

1. **The published page never moved by a byte**, and the parity test that proves `dom ≡ html` found
   the one structural difference between the two targets (a text node for `""`) and closed it.
2. **morphdom pushes keyed chrome**: a `.rb-actions` cluster went from first child to third on the
   first patch, so the chrome is parked around the walk, never keyed.
3. **The menu's links were keyed by `href` alone** and the renderer draws every link twice in two
   navs, so a dropped link stayed; **the toolbar's own mark was deferred by rule 3**; **`keepWriting`
   had no listener** — the three real defects of the route, all found by CI's second e2e job.
4. **A single stylesheet rewritten on a palette change re-declares every `@font-face`** — one
   `loadingdone` per rewrite, ten in ten, no request behind any. Two sheets: 0.
5. **`applyPatch` read the photo URLs from the render's closure**, and a pending patch applied at
   wiring used the render that queued it: the bank's photographs never replaced their sample names
   on the keyboard walk. Refs, like everything a handler reads.
6. **Escalating a section is two changes 200 ms apart** (free, then measured rows), racing a hand
   that drags at once — in both routes; `swap`'s slow rebuilds hid it, `patch` showed it in CI.
7. **Tab into the frame cannot reach a section once a text was touched** (both routes, since the
   roving tabindex): every text is a Tab stop whose `focusin` moves the stop to its section.
8. **A job-level CI limit measures apt plus the suite**: `playwright install-deps` took eleven
   minutes once and killed 178 green walks. The limit is on the suite's step now.

The review before that: 21 October 2026, **closing sprint 25 — «se queda donde se suelta».** One request, and
it corrected the drag sprint 24 had just shipped: «quiero que al arrastrar un elemento visual este se
quede en la posición donde se deja… y que las cajas que limitan el tamaño sea ajustable al arrastrar
los bordes». It was the **third** time an owner asked for freer placement and the first time the
asker was the product's owner, so document rule 4 got the ADR it demands — and **the answer was to
refine the grid, not to abandon it**: a hand-designed section is ninety-six units and eight-pixel
rows, so the adjustment on release is seven to ten pixels where a hand actually drags, measured in
Chromium rather than calculated. The element follows the hand with no ghost, its borders stretch it,
guides snap it to its neighbours, overlapping is allowed with the document's own stacking order, text
over text **warns** and never blocks, the arrows count in units with `Shift` worth eight, a run of
presses is one movement and one undo, and in touch the chosen element gets handles a finger can take.
The record is `docs/design/REVIEW.md`, sprint 25, and the decision is
[ADR 0050](../decisions/0050-a-hand-designed-section-is-a-fine-grid-and-the-hand-decides-where.md),
with six amendments of its own — one per day.

**What this sprint found that nobody was looking for:**

1. **The whole sprint has no door on a phone, and that is a decision nobody had written down.**
   `designToolsFor` returns `undefined` below `MIN_STUDIO_WIDTH`, so at 390 the design-tools switch
   is **not in the DOM** — measured, zero at 390 and one at 1024. No switch, no hand-designed
   section; no hand-designed section, no fine grid, no stretching borders, no guides, no handles. It
   is ADR 0025 §5 and ADR 0042 working as decided, but the closing day's own plan had asked for «axe
   at 390 over a chosen element with its handles», which cannot exist. The pass moved to 1024 with a
   finger — the narrowest window the thing lives in — and 390 got a walk that asserts the zero.
2. **Escalating from the mobile view undid the desktop layout.** Escalating measures the live page
   from day 2, and the mobile view's live page is 320px wide, so the boxes are a stack. The columns
   survived (the ×8 is exact and is not measured) and the rows came out in the phone's order: the
   generated cover's headline landed on **row 29 instead of 4**, two hundred pixels down and under a
   photograph whose area came out **26 rows where the desktop measures 50**. Silently, by a door the
   design tools leave open all the time. Fixed on day 8: `measurePlaced` hands back nothing when the
   section resolves to **one** track, and the rhythm conversion keeps the composition.
3. **The touch handles did not follow their element when the page reflowed under them.** They are
   absolute boxes placed at the corner the element had *when it was chosen*, repainted only on
   `markChosen`: opening «Diseño» at a 1024 window took the page from 752px to 721 and left the
   bottom-right handle **15.5px** past its corner; widening the window to 1280 left it **18px**
   short. Permanent, measured stable from 150ms to 3850, with the dots drawn the whole time. A
   `ResizeObserver` per section, and not a window `resize` listener, because opening a panel resizes
   no window.
4. **An `expect.poll` for «this is fine now» passes before the thing that would break it happens.**
   The first version of that handle assertion was **green with the defect in place**: poll is
   satisfied by its first sample, and the first sample after pressing «Diseño» arrives before React
   has redone the row, when the page is still 752 wide and the drift is zero. The walk now waits for
   the reflow to have happened — the box's width is no longer what it was — and only then looks at
   the handle. The sabotage rule applied to the assertion that looked like it derived nothing.
5. **The mouseless walk was a gesture short and nobody noticed for two days.** This sprint added
   resizing, and both its doors are pointers; its keyboard path is «Colocación»'s four steppers
   (ADR 0050 §6, WCAG 2.5.7) and no keyboard-only walk pressed one. It does now, and it asserts that
   a stepper moves **one** number.
6. **A span of N units is not a fixed width** (day 5): it is N units plus the gutters it crosses, so
   the same 24-unit button is 256px at unit 1 and 272 at unit 38. The direct consequence of keeping
   the catalog's eleven gutters to the pixel, and it moved day 3's own walk from «the hand» to «the
   hand or the nearest guide».
7. **Two documents are live during an edit**, so nothing may be keyed to «the frame wired last». A
   single ref holding the latest painter drew the touch handles into the **buffered** document while
   the person looked at the visible one — zero handles on the element just chosen, permanent until
   the next choice. CI caught it; this machine never could, because the swap always won the race
   here.

**What sprint 25 leaves open**, each with the number it was measured with:

1. **Nine signatures.** ADR 0050 is new and `proposed`; 0042, 0043, 0045, 0046, 0047, 0048 and 0049
   are still `proposed`; and ~~**0044 still needs the CEO's**, not David's~~ — **corrected on 25 October
   2026, closing sprint 27: the 0044 is `accepted`, by David on 18 October, not by the CEO**, as its own
   header says; the CEO has not seen it. Nothing waits on a signature there.
2. **Whether the chrome the editor draws inside the canvas should keep its size when the canvas is
   scaled.** Measured at 1024 with «Diseño» open, where the zoom is **0.7379**: a touch handle is
   44 × 44 in the document and **32.5 × 32.5** on screen, a section verb 32 → **23.6**, the floating
   bar's grip 24 × 26 → **17.7 × 19.2**. The handle is the only one whose number comes from WCAG
   (44 is 2.5.5) and it is the one that fares **best** — 32.5 still clears the 24 × 24 that WCAG
   2.2's 2.5.8 asks. The verb and the grip fall **below** that 24, and the grip has been there since
   sprint 20 under a comment citing that very clause. The gesture's thresholds are divided by the
   zoom (David's adjustment 3); the drawn things never have been. The fix is his adjustment applied
   to what is drawn, and its cost is that on a scaled canvas a small element would lose its four
   edge handles, because «two targets across» would start counting in screen pixels — which is what
   his condition 6 meant. Nobody touches it until he answers.
3. **The vertical holds within 4px only where the boxes were measured.** A layout converted by the
   rhythm — migration 0013, or a document escalated before day 2 — does move: `center → start` raises
   a centred headline 27px on `cover-and-services`, and a spanning photograph's spare height spreads
   over the gap rows. Named in ADR 0050 §3, pre-launch, and it moved the two goldens.
4. **Everything sprint 24 left**, which has not moved except where this sprint touched it.

Two reviews back: 19 October 2026, **closing sprint 24 — «la letra se elige, el elemento se arrastra y el
panel no tapa».** David's five requests, all five delivered: the owner's-identity warning is gone with
an ADR naming the LSSI-CE article whose risk now passes to the client; «Campos» sits beside the canvas
like the other six panels and the edited section stays in view; the landing's two columns share a top
and fit in one screen at three sizes, with a measured legibility floor and a ±24 px tolerance he fixed
before the work began; **the letter is chosen by its real name** from a closed gallery of eight
families whose faces travel with the site; and **any visual element is dragged without handles**, with
a magnet to the section's own grid, a ghost that shows the result before the hand lets go, one history
step per drag, the arrows as its keyboard equal and an announcement that lives outside the canvas
because every arrow replaces it.

Five ADRs came out of it (0045–0049) and all five are `proposed`. Two things were found by measuring
rather than by supposing, and both changed what shipped: **Playfair Display's reserved name was
travelling with a face we had modified** — the latin slice in woff2 is a Modified Version twice over —
and **a fourteen-sprint-old contrast defect** in the canvas chrome, `#94A3B8` on white at 2.8:1, in
two strings nobody had measured because the mockup's greys had been copied as text colours.

The review before that: 17 October 2026, **closing sprint 23 — «el héroe cabe y el menú lo decides tú».**
Two defects David reported and one question of judgement he asked. The landing's hero now sits beside
the text from 1024 by grid placement, shows the sample's cover **with its button** — the window was
800 pixels of page in both states against a cover that is 939 tall with its button ending at 891 —
and the frame can no longer stand enlarged and empty, because its height and its drawing now come
from the same two numbers and a zero-width measurement is no longer treated as a measurement. And
**the menu is the owner's**: `inMenu`, one optional boolean per destination, on sections and on
pages, with a switch in a section's fields and one per row in «Páginas», the count of what is left
said out loud beside both. The menu is **two** menus since this sprint — the pages of the site and
the sections of the page you are on — which was David's choice among four options with the costs in
front of him. The record is `docs/design/REVIEW.md`, sprint 23, and the decision is
[ADR 0043](../decisions/0043-the-menu-splits-in-two-and-the-owner-chooses.md).

**What this sprint found that nobody was looking for:**

1. **A `git checkout HEAD -- .` to check whether a lint failure predated the day's work reverted all
   of it.** Only the two untracked files survived; everything else had to be redone from the
   transcript. Never with uncommitted work — to compare against `main`, commit first.
2. **The mobile axe walk never opens the two panels this sprint changed.** It audits the editor and
   the «Estilo» sheet at 390, but a cover lends no menu entry so its fields drawer draws no switch,
   and a one-page document gives a «Páginas» row no checkbox. Both are audited now, inside the walk
   that has converted a section.
3. **axe measured a panel at 0.90 opacity and reported three serious contrast failures against
   colours that are in no stylesheet** — `#6a788d`, `#df3a3a`, `#2a7ce9`, which are `--ui-muted`,
   `--ui-danger` and `--ui-brand` blended with the white under them. The measurement was wrong; what
   it leaves behind is true and has its own row below. `axeSerious` now prints the ratio and the two
   colours, which the renderer's own matrix has done since sprint 4.
4. **Editing a file while `pnpm e2e` runs fails walks that have nothing to do with the edit.** It
   serves the app with `next dev`, so a one-word comment fix recompiled the editor mid-suite and two
   long journeys died on a navigation. Finish editing, then measure.
5. **The published site's SEO score on the landing is 0.54 by design.** `is-crawlable` fails because
   `layout.tsx` sets `noindex` on purpose — the deployment URL is public and shows a half-built
   product with Retorika's name on it. Worth knowing before somebody «fixes» it.

**What sprint 24 leaves open**, each with the number it was measured with:

1. **Five signatures** — ADR 0045, 0046, 0047, 0048 and 0049, all `proposed`. ~~**And the 0044 needs the
   CEO's**, not David's:~~ (corrected on 25 October 2026: the 0044 was accepted by David on 18 October,
   not by the CEO, and is `accepted` — the sentence below is the reason it was written needing the
   CEO's, which is not what happened) it amends an ADR the CEO signed, and it is the one that moves the LSSI-CE
   article 10 risk to the client. ADR 0042 (sprint 21) and 0043 (sprint 23) are still unsigned.
2. **A key press that arrives while the canvas is being rebuilt is lost**, ~~so holding an arrow down
   does not walk an element across the grid~~. Named in ADR 0049 §4 as the cost of ADR 0001's
   architecture rather than hidden: the fix is a canvas that does not lose its document on every
   edit, which is the same bigger change the undo row below has been pointing at since sprint 12.
   **The struck half was paid on sprint 25 day 6, and only that half.** A run of arrows now
   accumulates and writes once — on `keyup`, after 300ms of quiet, or on `blur` — so there is no
   rebuild to lose a press to until the hand stops, and holding an arrow does walk the element
   (ADR 0050's día 6 amendment says so in those words). What is left is the general cause, which no
   longer has the arrows as its visible symptom: a press that lands while the frame is rebuilding
   after **any other** edit is still lost, and that is the same bigger change. Narrower, not closed.
   **Closed for the default route on sprint 26 (22 October 2026), the bigger change itself**: the
   canvas keeps its document and an edit is a patch ([ADR 0051](../decisions/0051-the-canvas-keeps-its-document-and-an-edit-is-a-patch.md));
   the window in which a press had nowhere to land measures **0 ms**, and día 5's walk types thirty
   keystrokes at five milliseconds while a patch lands on the very text — thirty of thirty. Under
   `swap` the cost stood as written here, and **it retired with the route on sprint 27 día 1**. The
   window is 0 ms and there is nothing left behind the key, because there is no key.
3. **A section element cannot be reached by Tab once focus is inside it**, which is the roving
   `tabindex` being moved by `focusin` from the children: the moment a text or a photograph takes
   focus, its section becomes the one stop and Tab has already gone past it. `Shift+Tab` from inside
   reaches it. Measured on 19 October with the design tools on — `-1,-1,-1,-1,-1,0` before entering
   and `0,-1,-1,-1,-1,-1` the moment a child had focus — after sixty presses of `keyboardTo` found
   nothing. **It belongs to the open question below** about whether Tab should walk a section's
   insides at all before the section is chosen, which now carries one more stop per placed element.
   **Unchanged by sprint 25, and the walk it blocks is longer.** `Shift+Tab` from inside is still the
   only way forward to a section, and the fine grid gives a hand-designed section more placed
   elements to walk past: the day 8 mouseless walk reaches «Colocación» by Tab and needs a bound of
   **200** presses to do it, because the panel sits after the canvas in the document and the canvas
   with the tools on is the seventy-five stops the open question below measures. A bound of forty
   ended on the `IFRAME`. **Closed on sprint 27 día 2 (23 October 2026)**, by
   [ADR 0052](../decisions/0052-the-keyboard-enters-a-section-and-the-bar-acts-on-the-words-the-hand-chose.md)
   §2: a section's insides are stops only while that section holds the keyboard, so from the rail
   Tab stands on the touched section itself — measured, 20 presses from the top of the document, the
   first section it stands on — and the sprint 24 walk's two bounds of 200 are 60, measured at 36
   and 37. The walk stands on the section going forward; `Shift+Tab` is no longer the way.
4. **Asking Playfair Display's authors for the written permission OFL §3 provides for.** David
   declined it as the *remedy* — the family was replaced instead — and did not refuse it as a request.
   It costs no bytes and would bring the family back as one gallery row among eight.
5. **The landing's «Empezar» link text**, which Lighthouse's Spanish blocklist calls non-descriptive
   and which is a copy decision about the public front door; **the two brand colours that clear 4.5:1
   by a hair**; **the 164 px the page shifts when a panel closes** (two repairs measured worse than
   the shift); and **the 7,9 px the field moves when sectors are filtered**. None has moved.

The sprint before left: **two signatures**, because ADR 0043 diverges from dossier §6 and from ADR
0023 — and ADR 0042 from sprint 21 was already unsigned; the landing's «Empezar» link text; the two
brand colours that clear 4.5:1 by a hair; and everything the two sprints before that left, which has
not moved.

The review before that was 16 October 2026, **closing sprint 22 — «se mueve lo justo».** The three screens
before the editor — the landing, the five questions and the three proposals — had no transition and
no animation at all, and now have a named vocabulary of five: a surface arriving, a control lifting
a pixel under the pointer, one ring that sounds once per screen, two discs of brand colour drifting
behind the landing, and one stagger token that paces every queue in the application. The landing's
hero is the product's own output — «Taberna del Puerto», generated and rendered at build time —
inside a frame that travels from a desktop viewport to a phone's and back, once, with the page
inside genuinely re-laying-out on the way. The budget is a test: one loop on the landing, none in
the questionnaire, none on the proposals, one pulse per screen at most and never while somebody is
answering, nothing animating layout, every screen at rest inside 600ms, and
`prefers-reduced-motion` taking away the movement and never the content. The record is
`docs/design/REVIEW.md`, sprint 22.

**What this sprint found that nobody was looking for:**

1. **The focus ring in the five questions was two pixels around one pixel.** A sector card is a
   `<label>` with a visually hidden radio inside, and the ring was drawn on the radio — measured
   with Tab in Chromium as a box of **1 × 1**, behind a `clip` that hides it anyway. Somebody
   walking the eleven sectors by keyboard could not see where they were. WCAG 2.4.7, older than
   this sprint, and invisible to axe, which does not evaluate what a ring looks like.
   `.ui-choice:has(:focus-visible)` puts it on the card; the test measures the box as well as the
   ring, because «there is an outline» was true before too.
2. **An entrance that fills forwards makes the thing it revealed refuse to move.** A filling
   animation keeps its properties under animation control after it ends and outranks every ordinary
   declaration, so a card with `ui-reveal` written as `both` would reveal correctly and then ignore
   its own hover, silently. Everything this sprint added fills `backwards`.
3. **An element carries one `animation`, so two utilities on one element is one too many.** The
   recommended proposal wore `ui-reveal` and `ui-ring-once` and performed only the ring: it
   appeared instantly while its two neighbours slid in. The ring moved to a `::after`.
4. **An inline style beats the rule that was supposed to change it**, twice: «Volver»/«Saltar»
   could not repaint their colour on hover, and the thumbnail's edge never lit up because its
   `border` was inline. Both are now classes.
5. **A gradient that stops fading is an edge.** The landing's discs faded linearly to
   `transparent 70%` and drew a perfectly circular ring across the headline — Mach banding, seen in
   a screenshot at four times size, not deduced. Four stops now, easing to nothing.
6. **The field you are typing in moves 7.9px while you filter the sectors** — its own row below,
   measured and not fixed.
7. **A 1px border cost the hero's page four of its own pixels.** Every box is `border-box`, so the
   frame's content box was 2px narrower and the page inside laid out at 1276 instead of 1280, and
   386 instead of 390. Found by an e2e asking for exactly 1280. The edge is an inset shadow now.

**What this sprint leaves open:** **the hero's automatic demonstration costs 0.145 of CLS and some
seven points of Lighthouse performance on the landing** — dropping it and keeping the toggle
recovers both, with the travel intact on a press, and that is David's decision with the four
measurements in REVIEW.md; the 7.9px row below; and everything sprint 21 left, which has not moved.

The review before that was 15 October 2026, **closing sprint 21 — «la aplicación cabe en un móvil».** The
application's own chrome — not the published site, which has fitted a phone since sprint 2 — now
answers to three width classes written down in ADR 0042 with the two numbers that already existed:
phone ≤ 720 (the renderer's breakpoint), studio ≥ 1024 (`MIN_STUDIO_WIDTH`), tablet between. The
five questions are fluid with no breakpoint; the three proposals are a carousel on a phone with the
thumbnail scaled to the card it has; the editor's header is three rows on a phone and two on a
tablet, its rail a bottom bar, its six panels and the fields drawer sheets from the bottom, and its
canvas opens in the mobile view at zoom 1. Every field is 16px on a phone, so Safari does not zoom.
The guard is a walk, «nada sobresale en un móvil», at 320, 390 and 768 under `isMobile`, green on
all three with axe at 390.

**What this sprint found that nobody was looking for:**

1. **The header's 673px group opened the page at 822px on a 390 phone**, «Descargar» off-screen,
   and nobody had decided the editor was desktop-only — a test comment had, citing an ADR that
   decides something else. ADR 0042 is the decision that was missing.
2. **A `<input>` will not shrink below its intrinsic width**, so the own-service row of step 3
   opened the whole page at 370px on a 320 phone. `minWidth: 0`, and the row wraps.
3. **`SharePanel`'s close button announced «Cerrar los campos»**, the fields drawer's label, copied
   and never corrected; found putting five hand-drawn close buttons side by side to extract one.
4. **`minHeight: 60vh` on the preview wrapper clipped 146px of the live page** at a 320 window,
   silently, behind the card's own `overflow-hidden` — a desktop-era floor that never bound until
   the editor opened its mobile view at a window narrower than 336.
5. **Three things the harness itself did not know**: that a `position: fixed` box escapes a
   non-transformed ancestor's clip; that the device toggle animates width and transform but not
   height; that a panel's own 180ms arrival moves nothing the canvas check can see. Each was
   measured as a false alarm against a screenshot before the walk was taught it.
6. **`next dev`'s badge sits where the bottom bar's first item now is**, and took the walk's taps
   on «Secciones»; off only under `RETORIKA_E2E=1`.
7. **The landing had never met axe**: its hint under «Empezar» was 4.43:1 and «Ya tengo cuenta»
   4.39:1 on the page's grey, found the first time axe ran on it (day 5, at 390). Now 5.06 and 6.14.
   The proposals screen had three of the same kind — subtitle, «Elegida» pill, «Volver a empezar» —
   fixed with the same two colours.

**What this sprint leaves open:** ADR 0042 is `proposed` — David has not signed it; the
real-iPhone Safari checklist in PR #250 (zoom on focus, the bottom bar and the home indicator,
`dvh` against the browser's bar, the carousel, the ZIP download), whose findings come here with
their measurement; ~~the five download-gate dialogs, fixed by reading and not walked live~~ —
**walked on sprint 28 día 6 (26 October 2026)**, all six at 320, 390 and 1024 with «Estilo» open,
and they were not fine: drawn inside the scaled canvas card, so at any zoom below 1 the backdrop
covered the card alone and the dialog drew at the canvas's scale (REVIEW's sprint 28 día 6); and the
canvas texts below 16px, which are the site's own type scale and may zoom an iPhone when tapped
(ADR 0042 §7 names it).

The review before that was 15 October 2026, **closing sprint 20 — «las barras se mueven, los verbos hablan y la
marca es vector».** The two floating bars over the canvas can be moved out of the way of whatever
they are covering, by hand or by keyboard, remembering where they were put for as long as the
session lasts and writing nothing into the document for it. The eight section verbs are 32px with a
word each, where they were 26px of silent glyph. The brand is served as the vectors traced from the
delivered PNGs, 137 KB down to 21 on the wire, with the favicon left as pixels on purpose.

**What this sprint found that nobody was looking for:**

1. **Two dead controls at 320px**, and dead before the sprint touched them: the verbs cluster and the
   «Foto de ejemplo» badge overlap by 74px on a cover, the badge carried `z-index: 6` and the cluster
   none, so it took «Subir» and «Bajar»'s clicks. Fixed on day 1, and the walk asks `elementFromPoint`
   rather than asking which layer wins.
2. **The floating text bar had never been reachable by a keyboard** — not the handle, none of its
   fourteen controls, since sprint 9. It sat after everything in its section and closed as soon as
   focus left the words. Fixed on day 3 by moving it beside them and leaving one Tab stop, which is
   the first half of what `role="toolbar"` has promised all along.
3. **The swap dropped the keyboard it was asked to carry**, three CI reds across three weeks, now
   measured with the CPU throttled twenty-fold and fixed in its own PR. Its row below carries the
   three wrong questions.
4. **A word hidden by opacity is still the page's text**: `innerText` of a cover came back with all
   seven verb words in front of the business name, and a reader's Ctrl+F would have found «Duplicar»
   inside their restaurant.
5. **The floating text bar closes and does nothing** if a section was chosen before the text was —
   older than this sprint, found by the touch walk, measured, not fixed. Its row is below.

The review before that was 13 October 2026, **closing sprint 19 — «una página por ficha, y tres cosas que ya
tienen respuesta».** The collections are five promises of five: a collection may have a page
stored once and drawn once per entry (ADR 0040, accepted the same day), the cards' titles link to those pages,
and the publisher writes a file per ficha — twelve at most, by ADR 0033's own cardinality, not the
forty that ADR deferred on. Sentry reports since day 1, with a notice written against what code
and project together hold; the ZIP carries a sitemap on the address the owner declares; and the
photo bank's circuit is two commands, so the nine photographs of 25 October cost minutes each.

**What was owed and is now paid:**

1. **ADR 0033's first «does not decide» bullet** — a page per entry and the links that follow it —
   is built, days 2 to 5, and the studio pillars row below says five of five.
2. **Sentry is on**, and what it found on the way: `sendDefaultPii` had been a dead option since
   the SDK's major, and the notice now names the browser too (runbook §8).
3. **The sitemap**, one line in the download route after the amendment to ADR 0029 was signed.
4. **The intake circuit as a tool**, with the prompt read off the PNG's XMP and never a sheet.

**What this sprint found that nobody was looking for:**

- **`pnpm size` weighed the home page only**, so no second page had ever been seen by the page
  budget; it weighs every emitted file now, and the bundle budget scales by a measured 4 KB.
- **An anchor inside a `contentEditable` is a caret trap**: `End` does not collapse a selection
  covering it, and typing replaced the words. Found by the day-5 walk, measured in the DOM, fixed
  by unwrapping the title link in the canvas.
- **A deploy with the same silent-start shape as 29 September**, cleared by a redeploy — the
  instance, twice — and a gap closed: no gate had ever started the server with a DSN.
- **Four older walks fail when run by name without the first flows**: they share the module-level
  `page` those flows prepare (the row below already says so). With the flows, all nine pass.

**What this sprint found about the record itself:** the photobank README and this file's own
image checklist said «longest side 1600 px» and nothing of the 1344 × 896 floor for four days after
ADR 0035; and the runbook's header said «six cases» for four days after §7 arrived. Both corrected
with the dates. Nothing in CI reads prose, still.

The review before that was 13 October 2026, **closing sprint 18 — «casi comercial, sin cobrar».** The product
can say when it breaks (and today tells nobody, by direction's silence rather than by accident),
Lighthouse is a number instead of a sentence, a generated restaurant site carries five photographs
that each say they are not yours, the intermittent this file has carried since sprint 7 has a
mechanism read off the editor's own clock, and what stands between the product and the first euro
is one file with every row sourced. Six rows changed state in this file: three added (Lighthouse,
ADR 0039, the Tab walk), one found (the intermittent), two closed as stale (the fonts, `tsconfig.json`).

**What was owed and is now paid:**

1. **Error reporting exists** (Part 17), wired and inert; activating it is a question to direction
   that the sprint asked on day 1 and had not been answered by day 7.
2. **Lighthouse is measured**, 100 / 99 / 99 with five photographs; the 96 in best practices is the
   favicon the bundle does not carry.
3. **The bank fills a gallery of four** (ADR 0039, signed), with the risk David named treated in its
   §2, and verified where the owner meets it.
4. **Photographs below the first section load lazily**, a renderer attribute that moved three images
   on two golden pages, reviewed.
5. **The sprint-13 intermittent has its mechanism and its fix** — see its row below, which now ends
   with the account instead of a hypothesis.
6. **`docs/tasks/lo-que-falta-para-el-primer-euro.md`** exists, for David, without judgement.

**What this sprint found that nobody was looking for:**

- **`next start` could not load `next.config.ts`** with a project import, and no gate had ever
  started the built server; production fell on the day-1 deploy. CI starts it now.
- **The pill minted `sec-<catalogId>`** and would have thrown on «Fotos de trabajos» for every
  restaurant site the day the generated gallery existed.
- **`Variants.tsx` replaced the preview's document once per photograph**, five in a row with the
  gallery; twenty walks fell and came back when a card writes its photographs once.
- **Tab walks the whole canvas, text by text, with the design tools on** — about 75 stops on a
  restaurant site; filed as a keyboard question, not changed.
- **The development machine no longer gives a clean full `e2e` with any regularity**: four runs on
  day 4 and five on day 5 hung on nine and ten different walks under a load average of 5 to 18,
  with a `next start` of this project's own left running for eleven hours among the causes. Part
  18's number is 16 GB and it is being spent on other things; that is David's, not the product's.

**What this sprint found about the record itself — the eleventh, twelfth and thirteenth instances
of the pattern this file names at its own head, and one correction of its own dates.** The fonts
row said «not fixed» ten days after `362a93d` fixed it; the `tsconfig.json` row stood eleven days
after `f4ec0c5` closed it; `el-recorrido-de-la-cuenta.md` said the handles and the verbs were open
two sprints after sprint 17 closed both. And every record written on day 4 said «13 October» where
`git` says the day's three PRs merged on the 12th — corrected on day 5 in the ADR 0039 signature,
this file, a renderer fixture and two memories. Nothing in CI reads prose, still.

The review before that was 11 October 2026, **closing sprint 17 — «el editor sin ratón».** The whole editor can
now be driven from the keyboard, end to end: a walk builds a site, edits it, styles it and downloads
a ZIP without a single pointer gesture, and a source-level test fails if anybody adds one to it.
Eight things changed state in this file.

**What was owed and is now paid:**

1. **The six `aria-modal` dialogs** take focus, cycle Tab, close on Escape and give focus back —
   eight of them at the time, not the five this file said, and nine since sprint 25 día 5. A guard
   fails if the next one is written without it, and names every record that carries the number.
2. **The four inert corner handles** are withdrawn, with the refusal and its four reasons in
   `docs/design/REVIEW.md`. That closes one of sprint 14's two remaining appendix findings.
3. **The six mouse-only section verbs** are reachable, pressable and survive being pressed: the
   canvas is one Tab stop with a roving `tabindex`, each section carries `role="group"` with its
   Spanish name, and the keyboard comes back to the same verb after the document is rebuilt. That
   closes the other one.
4. **What the verbs open** answers the keyboard too: the composition menu, the hand-design offer and
   «Campos de esta sección», the last of those across the frame boundary.
5. **«+ Añadir sección aquí»** opens with the caret in its search field and gives the keyboard back
   on the way out.
6. **The three variant cards** pick their photographs as one draw without replacement — 787 of 2000
   business names repeated before, 0 of 2000 after (ADR 0036).
7. **axe has looked at the editor**, twice: with a section chosen and with each of two dialogs open.
   «a11y en verde» had never meant this application's own chrome, because `pnpm test:a11y`'s root is
   `packages/renderer`.
8. **The material for the Fase 1 acceptance ADR exists**:
   [`fase-1-lo-que-prometimos.md`](fase-1-lo-que-prometimos.md), with no judgement in it, because
   ADR 0031 made the judgement David's.

**What this sprint found that nobody was looking for:**

- **A realm trap, three times, already written up twice.** A handler on the preview frame's document
  runs in the parent window's realm, so an element from inside the frame fails `instanceof`. It broke
  «writing wins» on day 3 before shipping, and turned out to have left the composition menu's
  outside-click guard dead since it was written.
- **A verb that changes the section count produces two documents**, and the first is discarded — so
  anything remembering something across a rebuild has to survive two wirings.
- **The golden corpus never exercised `aria-current="page"`**, because every document renders its
  home page and the menu omits the entry for the page you are on.
- **A second `e2e` walk shows the known intermittent's signature**, which moves the subject from one
  walk to something about a full run.

**What this sprint found about the record itself, which is the tenth instance of the pattern this
file names at its own head.** The dialog row said **five** and there were six: `PhotosFailedDialog`
was committed on 4 October 2026, the same day as the focus-trap hook, in a different commit — so the
count was taken before the last dialog existed and was stale by that evening. The same slip had this
file saying «the four in `DownloadGateDialogs`» where there are five, and the account walk described
as thirteen steps where its table has sixteen rows. Four records repeated «at least eight per sector,
so the three variants do not repeat themselves», a reason ADR 0036 then showed had never held.
Nothing in CI reads prose, and that is now ten times — which is why the dialog count is asserted by a
test and the keyboard walk's own honesty is asserted by another.

The review before that was 9 October 2026, **a sweep against the photo bank, which stopped being
empty on 8 October.** `restaurante-bar` entered with nine approved photographs (PR #197), and the day after,
the repository still said the bank was empty in fourteen places: this file twice, `README.md`
twice, nine code comments and one test name across `packages/photobank`, `packages/generator`,
`packages/catalog` and the `e2e` — and this file also said the nine photographs were all
1024 × 1024, which one of them never was. The pull request that filled the bank updated the package's own
README and the editor's sentences, and nothing else — which is the sixth instance of the pattern
named below, and the same shape as the other five: **found by re-reading the record against the
code, never by the record itself.** Corrected in place; the dated rows keep their history.

The review before that was 4 October 2026, **closing sprint 14 — «el contenido reutilizable», the
last pillar of the studio that had no code at all.** A list can now be made out of the cards a section already has,
shown in several sections at once, edited in one place, and left again with its cards intact; the
preview is finally set in the letter the ZIP ships; and the **second-undo race this file has carried
since sprint 12 is closed by measurement** — it turned out to be the same defect as the `e2e` flake
row above it, seen from the other end, and the fix for that one closed this one a sprint before
anybody connected them.

**And a correction about this file itself, which is the fifth time.** Closing sprint 14 it still did
not mention **ADR 0030 or ADR 0032 anywhere** — both accepted on 2 October, both shipped — so the
«tipografías propias» row below spent two sprints describing a question those ADRs had answered. The
pattern this file names at its own §«the third time» has now happened five times, and the thing worth
saying is no longer «it happened again»: it is that **every instance has been found by somebody
re-reading the file against the code, and never by the file itself**. Nothing in CI reads it.

The review before that was 2 October 2026, **closing sprint 13 — the editor's half-drawn controls, and a defect
that had been hiding as a flaky test.** Six toolbar controls that had been drawn and unusable since
sprint 9 work with a mouse; three states that only reported now change something; an element may
choose between the two typefaces the ZIP already ships; the two approved screens that had shipped
half-built or not at all are settled; and two silent failures — a rejected session, a switch that
could not be remembered — now say so. The **intermittent `e2e`** turned out to be a product defect
with a measured mechanism, not a test defect, and its row below is closed. One row was closed by a
sweep rather than by work: the four inline Spanish strings were fixed on day 3 and nothing said so.

The review before that was 2 October 2026, **sprint 13 day 1 — the usability sessions are cancelled**
([ADR 0031](../decisions/0031-usability-is-judged-by-david-and-the-sessions-are-cancelled.md)).
David judges usability, and the Fase 1 acceptance criterion becomes his written judgement. **This is
the single event that has moved the most rows in this file**: fourteen places waited on a session,
and every one of them now points at that ADR instead of at a date that will never arrive.

**Three of them could not simply be re-pointed, and are worth naming here because the ADR names them
as what cancellation cannot route around:** the price, which two owners put at 50 € and which «two
people are still not»; «¿publicarías esto tal y como está?», three noes out of three and the live
gate on charging (ADR 0021); and whether what is behind the design-tools switch is findable, which
ADR 0025 §5 says must be *watched* and which the person who placed the control cannot judge.
**Nothing replaces those. The ADR says so rather than implying judgement covers them.**

One row got *smaller* rather than closing: ADR 0023's menu threshold asked for «a session that ends
with three pages», and the cheap half of it — recording the page count — never needed a stranger.
It is owed to whoever next builds a site with three pages, David included.

The review before it was 2 October 2026, **closing sprint 12**. The editor reached the parts of the document
it did not reach, and phase 2's last code point shipped. Seven things changed state: the two
unreachable line slots (#133), the fields panel's unanchored `<input>`, the keyboard undo that seven
places claimed, the tablet bucket the schema accepted and nothing could publish, the three different
mobile widths, the minimum SEO, and «tipografías propias» — which is **not** built and whose row is
only re-pointed, because ADR 0029 is about a shared link and not about letterforms.

**What this sweep found is the usual shape — older rot, not this sprint's.** `README.md` said the
catalog had four sections, which stopped being true in sprint 7, and listed the whole editor chrome
as unbuilt although every item of it shipped between sprints 2 and 10. It also said «nine check
names» over a table of ten. That is the **third** time this file has been caught describing a
product two sprints younger than itself, after `INV_4` and after the `e2e` job, and the pattern is
worth more than any one correction.

Two things are new and had no home: **an approved mockup has diverged since sprint 10 and nobody
wrote it down** (mockup 18's first state — `REVIEW.md` carries it now), and **`e2e` failed once in
CI and passed on a re-run**, after twenty-four green runs, in a test this sprint did not touch.
Both are rows below. ~~**Two things end this sprint waiting on somebody**, and both are direction's:
the fourth usability session, still, and the word on mockup 18.~~ **One of the two was answered the
day after this was written**: the fourth session is cancelled with every other
([ADR 0031](../decisions/0031-usability-is-judged-by-david-and-the-sessions-are-cancelled.md)), and
mockup 18 was decided in the same breath — the code follows the drawing, and sprint 13 day 3 builds
it. **Neither ends up waiting on direction; both were David's.**

The review before it was 1 October 2026, **closing sprint 10**. Bold and italic shipped — schema, renderer,
toolbar and a walk through a download — so the rows about them are records rather than debts now.
What this review mostly found was **older rot, not this sprint's**: the README said `INV_4` was
provisional and that there was no `e2e` job, both true when written and both false for sprints, and
`docs/document-rules.md` had no section for marks at all although it has carried one for the style
vocabulary since sprint 9. **Three things end this sprint waiting on somebody**, each on its own row
below and each saying what it waits on rather than being summarised twice here: **ADR 0028**'s four
typography options, **ADR 0025**'s proposed amendment about its own switch, and **a fourth usability
session** — which the record now asks for by name, because the observation table has come back blank
three times and #51 is still owed by a hostelería session that has not happened.

> **One of those three was answered the same day, after this entry was written: ADR 0028.** David
> asked development to decide it as an expert; the answer is **option A — ship the faces — with
> option C first**, and the row below carries the three measurements it was decided on. **Two end
> this sprint still waiting**, and both are direction's: ADR 0025's amendment, and the fourth
> session. ADR 0028 is now waiting on nothing but the work.

The review before it was 1 October 2026, **sprint 10 day 2 — the three decisions the session
forced**. Two
new ADRs and one proposed amendment, all `proposed` and all waiting on a word: **ADR 0027** answers
what happens to a mark when the text changes and amends one clause of ADR 0024; **ADR 0028** puts
typography's four costed options in front of direction and does not choose; and **ADR 0025 gains a
proposed amendment** about its own switch. No code. Three rows below point at them instead of
carrying a second copy.

The review before it was 1 October 2026, **sprint 10 day 1 — the third usability session ran**, on 30
September, and it is the single event that has moved the most rows at once. Five decisions were
waiting on it; **two moved, two came back unanswered, and one could not be asked.** The rows that
changed: ADR 0024's wait is over, ADR 0022 has evidence for the first time, phase 1 has a second
timing, #9 has a real owner asking for it, and #51 is still owed because the session was not
hostelería. Two entries are new and had no home: **the design-tools switch sorted wrong** — it was
found and pressed by somebody who does not build sites for others — and **the observation table came
back blank for the third time**, which is a finding about the sessions rather than the product.

The review before it was 1 October 2026, closing sprint 9. The style system shipped, so two rows
changed meaning rather than wording: «el modo estudio» is now three pillars of four, and the
exact-colour row stopped waiting on a gate and started saying **who accepted it** — David, not
direction, which is a fact about the record rather than about the code. One entry was new and had no
home: **the other half of the §4 pre-publish check**, the overflow below 320 pixels, which sprint 9
did not build and which is the reason an exact `fontSize` is still refused.

The review before it was 30 September 2026, sprint 9 day 1. Sprints 7 and 8 closed between it and
the one before. The row about the seven unbanked sectors closed with the seven signings, and is
struck rather than deleted. Two entries were new then: **issue #9 became a gate** rather than a
nuisance — it is what keeps typography out of the style work — and **there is no keyboard undo**,
which nobody had written down anywhere and which seven places in the repository contradict. Both are
still open.

The one before that was 29 September 2026, sprint 7 day 1. Sprint 6 closed between it and the one
before. Three rows had gone stale — the photo bank's future tense, mockup 13's palettes and the
editor's top bar — and were corrected in place rather than deleted, so the record of what was once
open survives.

---

## What this sprint leaves open, and on whom

- **`e2e` failed once in CI, on a test this sprint did not touch, and passed on a re-run.** «sprint 7
  día 3 — deshacer una conversión» timed out for 30 seconds waiting for the «Convertir esta sección
  en página» button after clicking its section. **What is known:** twenty-four consecutive CI runs
  were green before it, including six of this sprint's own; the re-run of the identical commit went
  green; the test passes three times out of three locally in isolation and in the full suite; and
  this sprint grew the `e2e` job from about 1m46 to 2m30 by adding a walk.
  **What was checked and rules out this sprint's code:** `canConvert` is a pure function of a freshly
  generated document and nothing touched `conversion.ts`; the test opens its own browser context, so
  no earlier test's state reaches it; and neither of day 7's two source changes is reachable from its
  path — the fields panel is never opened and `editText` is never called before the failure.
  **What was guessed and is false:** that a bank photograph arriving reloads the frame and loses the
  selection. The frame *does* reload — `srcDoc` depends on `photoUrls` — but `wireInteractions`
  puts the selection back from `selectedSection.current`. So there is no proven mechanism, and this
  row says so rather than offering one.
  ~~Whose call: nobody's yet. It is recorded so the next person who sees it has the history instead of
  an empty hunch, and so a second occurrence is evidence rather than a surprise.~~

  **It happened again on 2 October 2026, in PR #146 (sprint 13 day 5), and the second occurrence is
  worth more than the first because of what the two have in common.** A different test —
  «sprint 7 día 7 … la tira de pestañas nunca se solapa», not «deshacer una conversión» — and the
  **identical two statements**, character for character:

  ```ts
  await frame.locator('[data-section="sec-services"]').click();
  await frame
    .locator('[data-section="sec-services"] .rb-action[aria-label="Convertir esta sección en página"]')
    .click();
  ```

  Same section id, same button, same 30-second timeout on the **second** click.

  **And then it failed a third time, in the same session, on something else — which corrected the
  conclusion this row had already reached.** The paragraph above was written claiming the evidence
  pointed at *that pair of gestures*. The next re-run of the same commit failed in
  «sprint 7 día 7 — el recorrido completo», with no timeout at all: two captions typed into the
  gallery came back reading «Escribe aquí de qué es esta foto», the placeholder. A
  click-and-type that never committed, not a button that never appeared. The fourth run went green,
  all 43.

  So the honest common factor is wider than one gesture pair and still narrower than «flaky»:
  **three failures, three different tests, two different symptoms, every one of them an interaction
  with the inside of the preview frame that did not take effect.** Twice a click that produced
  nothing; once a typed string that was never committed. That is the whole of what is shared, and the
  sentence above is left standing, struck through in effect, because a row that quietly tightens its
  own story is worth less than one that shows where it was wrong.

  **Fourth occurrence, 21 October 2026, closing sprint 25 (PR #282) — and this one hands the row
  what it has never had: a mechanism you can reproduce on demand.** The failing test was «sprint 25
  día 4 … agranda el área de una foto por su borde inferior sin estirar la foto», and the symptom
  fits the common factor above exactly: `expect.poll(() => cursorOn(photo)).toBe("ns-resize")` timed
  out at 5 s — an interaction with the inside of the preview frame that did not take effect, the
  cursor the editor paints on a `pointermove` never arriving. The re-run of the identical commit went
  green, and all eleven checks with it.

  **What is new is that it is no longer only a CI ghost.** Run that one walk **alone**
  (`RETORIKA_E2E=1 pnpm vitest run --project e2e -t "agranda el área de una foto"`) and it fails
  **three times out of three** — and it fails three out of three on `main` too, with none of that
  day's changes present, while passing in the full suite on both. So it is not the branch that
  found it and it is not new; it is a race the walk loses whenever its setup is slow, and running it
  filtered is the cheapest way to be slow (a filtered walk pays the cold compile, which this file
  already records elsewhere). A probe repeating the same steps with longer waits gets `ns-resize`
  every time, with the hover point measured 2 px above the live box's bottom edge and the zoom at 1
  — so **the product is right and the instrument is fragile**, which is the half the three earlier
  occurrences could never separate.

  **Fifth entry, 24 October 2026, sprint 27 día 5 — the mechanism, and it was not the one named
  below.** Waiting only for the escalation's one change (fonts loaded first), the walk fails alone
  three times out of three at the pull; waiting for the «Diseñada a mano» bar's 180 ms arrival, it passes alone three
  times out of three with its `boundingBox()` untouched. The arrival pushes the cover 44 px down
  while it plays, and the press decides the edge on the section as drawn — so the section moves
  under the hand that is pulling. On 21 October nothing waited after escalating; from sprint 26 día
  5 `canvasQuiet`'s 400 ms covered the arrival by being longer than it (green alone 3 of 3 on `main`
  on 23 October). The paragraph below is the hypothesis as it stood, and the measurement says it was
  not the cause.

  **What it would cost to fix, for whoever takes it:** the walk reads the photo's box with
  `boundingBox()` immediately after `focus()`, and this file's own sprint 25 notes say a canvas
  element is measured with `boxesInSection`/`boxOf` and never with `boundingBox()`, because focus
  scrolls the preview and a face arriving moves everything under it. Nobody has done it, because the
  walk belongs to a merged day and CI is green; it is written down here so the fifth occurrence costs
  one command instead of an afternoon.

  **What is ruled out about PR #146 specifically**, since three failures on one branch against
  twenty-odd green runs on `main` is a correlation that deserves an answer rather than a shrug: its
  three new `e2e` tests are **appended at the end of the file**, and with `--maxWorkers 1` on a single
  file that is also the end of the execution order — so they run *after* both victims and cannot have
  loaded the runner for them. Its one source change to the toolbar is behind the design-tools switch,
  and both failing tests run with the switch off, where the bar's DOM is unchanged. Its schema change
  is type-level only, which `schema-guard` confirms independently. **No mechanism connects them, and
  the correlation is left unexplained rather than explained away.**

  **A fourth run settled the question of whether this branch is involved, and the answer is no.** The
  commit that carried the paragraphs above changes **one markdown file and nothing else**, and its
  `e2e` job failed where the run before it — identical application code, identical tests — had gone
  green. Two tests that time, «día 7 — dos conversiones desde el editor» and «regression — a section
  is added to the page you are looking at», neither of them touched this sprint. Identical code, green
  then red: whatever this is, it is not in the diff.

  **The tally for 2 October 2026, so a fifth occurrence has numbers to sit beside.** Four `e2e` runs on
  one branch inside about forty minutes: one failure, one failure, zero, two. Five distinct victim
  tests across them, every one an interaction with the inside of the preview frame that did not take
  effect. Before today: twenty-four consecutive green runs and a single occurrence. **Playwright and
  its Chromium are pinned by the lockfile and cached by version**, so a browser that changed under us
  is ruled out too — checked, not assumed.

  **What this costs right now, said plainly:** `e2e` is failing roughly one run in two, so a pull
  request may need its job re-run before it can be merged. That is a tax on every day until it is
  found.

  **The hypothesis worth measuring on day 7, unmeasured and labelled as a hypothesis.** The frame
  re-renders on interaction — this repository already knows that makes what is inside it unstable
  while it remounts — so an event landing inside that window may be **lost entirely** rather than
  delayed. The shape fits all three: a lost click times out instead of passing late, and keystrokes
  delivered to a node that is about to be replaced land nowhere. **If it is true it is a product
  defect and not a test defect**, which is why it is worth a day: a person who clicks or types at that
  instant gets nothing back, clicks again, and never mentions it. A test does not click again.
  ~~Whose call: day 7's colchón, this sprint.~~

  ---

  **Found, measured and fixed on 2 October 2026, sprint 13 day 7. The hypothesis was right in its
  conclusion and wrong about the mechanism, and both halves are worth keeping.**

  It is a **product defect**, exactly as the paragraph above suspected: a lost event, not a delayed
  one. But the window is not a re-render. It is the gap between the preview being **parsed** and the
  preview being **wired**:

  | Moment | When |
  |---|---|
  | `[data-section]` queryable, `readyState: "interactive"` | **0.2 ms** |
  | `wireInteractions` attaches the chrome, on the frame's `load` | **64.9 ms** |

  For the whole of those 64.7 ms the preview is fully drawn, looks exactly as it does a moment later,
  and **nothing is listening**. Instrumented over a real press delivered inside the window:
  `{"wiredAtClick":false,"selected":0,"actions":0}` — two and a half seconds later the section had
  never been selected and the action cluster had never been drawn. That is the thirty-second timeout CI
  kept printing, and a keystroke is lost the same way, because `wireEditing` is what makes anything
  `contenteditable` in the first place — which is the second symptom, the gallery captions that came
  back as placeholders.

  **Why the window exists, and why a loaded runner widens it.** `wireInteractions` runs on the
  iframe's `load`, and `load` waits for subresources. The rendered page's `@font-face` rules name
  `fonts/*.woff2` **relative**, so inside a `srcDoc` iframe they resolve against the editor's own
  origin — **eight requests, and nothing there to answer them.** `load` waits for the last of them, so
  the window is as wide as the slowest. That is the correlation the row above could not explain:
  nothing about the failing branches mattered, only how long eight dead requests took on the day.

  **The fix** attaches the chrome as soon as the document is parsed — a look-ahead keyed on the
  rendered string that watches for a `contentDocument` the chrome is not yet attached to — with
  `onLoad` kept as the backstop and the attach made idempotent by document identity. Three `e2e` tests
  hold it, and they are **deterministic rather than a second flake**: the font requests are delayed to
  1.5 s with `page.route`, which is the same cause slowed down, so the race becomes a fact. Each one
  fails against the old wiring; the third fails if the chrome is ever attached twice.

  **Four consecutive green `e2e` jobs on CI over the fix**, re-run on the identical commit, against
  three failures in four runs the day before. That is evidence and not proof — the failure was always
  intermittent, so a fifth run could still be red and would mean the mechanism above is not the only
  one. What makes it more than a lucky streak is that the mechanism was measured directly rather than
  inferred from the streak, and that the three tests holding it fail against the old wiring on demand.

  **What the row got wrong is kept above, unedited.** The earlier falsification — «a bank photograph
  arriving reloads the frame and loses the selection… `wireInteractions` puts the selection back» —
  was correct about what it tested and tested the wrong step: it showed that a reload after a
  *successful* selection keeps it, and said nothing about a click that was never registered at all.
  There is nothing to put back when nothing was recorded.

  **And the guess became true on 8 October 2026, measured on 9 October.** The bank filled for
  `restaurante-bar` — the sector 33 of the e2e's walks generate — and since then a photograph *can*
  arrive after the editor opens: `Variants.tsx` fetches the three cards' photographs from
  `/api/muestras/<id>`, and whether they are back before «Ver a tamaño real» is pressed depends on
  how warm that route is. Logged with `framenavigated`: on a cold `next dev` the three responses
  land about 500 ms after the editor opens and the frame is replaced once, at the same millisecond;
  for «Peluquería y barbería», with no photographs, the frame is never replaced. Two tests died of
  it on 9 October — «asks for every face it names and is refused none of them» four times out of
  four on its own, one of them on `main` (`Execution context was destroyed`, evaluating `document.fonts.ready` in the
  document that was about to go) and «selects a section clicked before the frame has finished
  loading» once in a full run — and both passed inside a warm suite, which is why CI never saw it.
  Both `openedVariant` helpers now wait for an `<img>` with a `blob:` src in the cover before
  handing the frame over, so every walk that starts there acts on the document that will stay.
  **The other 31 walks that choose «Restaurante y bar» inline their own steps and do not wait**;
  nothing has failed there yet, and it is written here so the next intermittent red in one of them
  is read against this mechanism first.

  **It happened the same day, in one of the 31, and the row above is why it took ten minutes instead
  of an afternoon.** «sprint 6 día 7 — fotos subidas desde el panel y desde el aviso» went red in a
  full run on `.rb-menu-choice` «element(s) not found» and passed twice out of two on its own: the
  photograph arrived while the «Añadir sección aquí» menu was open and took the whole document with
  it. Third occurrence, so the wait became a function — `waitForBankPhoto`, with the measurement in
  one place and three call sites — and it carries the warning that it only applies to a sector whose
  bank has photographs, because for an empty one there is no `blob:` src and the wait would hang.
  **The remaining ones were done on 9 October 2026, sprint 16 day 6 — and there were 19, not 30.**
  Counted properly this time: 38 places in the suite wait for a cover, of which 22 come after
  «Restaurante y bar» was chosen, three of those already waited further down their own body and one
  is inside a helper. The first count came from searching each `it()` body for the string
  «Restaurante y bar», which marked fifteen — **including one that picks «Peluquería y barbería»**,
  whose bank is empty, so the wait could never be satisfied and the walk timed out after 30
  seconds. The string had come from the *next* test, because the body delimiter ran past its end.
  A count by what a walk mentions is not a count by what a walk does.

  **And measuring that third occurrence turned up something bigger, which is not a test problem.**
  The two walks of «sprint 13 día 7» — the block that exists to click and type *inside* the window
  where the preview looks ready and is inert — fail about one isolated run in three, and the rates
  do not distinguish between the three places it was measured on 9 October 2026:

  | Where | Isolated runs of the block |
  |---|---|
  | Before PR #203 (`c6750da`) | **2 of 4 failed** |
  | `main` with #203 | **3 of 4 failed** |
  | This branch, with the wait extracted | **1 of 3 failed** |

  So it predates the chrome fix and is not caused by the wait, and four runs cannot tell those rates
  apart. **What it is not is a flaky test.** Those two walks fail far more often alone than inside
  the full suite, and the difference between the two is exactly the thing the mechanism above turns
  on: alone, `next dev` compiles `/api/muestras` cold and the photograph always arrives late; in the
  suite the route is warm. A photograph arriving late is a real owner on a cold instance, and what
  the walks assert is that a click and a keystroke in that moment are not lost.

  **The mechanism this row proposed is now falsified, measured on 9 October 2026 (sprint 16 day
  6).** It said: «the look-ahead of sprint 13 closes that window with one document in flight; since
  the bank filled there can be two, and one run in three says it does not close it then.» A probe
  reproduced the walk with `/api/muestras` held back 0, 300 and 800 ms and the fonts held 1.5 s and
  404ed, then read the clicked document's own state:

  | Photograph held | Before the click | After the click |
  |---|---|---|
  | +0 ms | `interactive`, `rb-wired=1`, 6 gaps | selected 1, 7 actions |
  | +300 ms | `interactive`, `rb-wired=1`, 6 gaps | selected 1, 7 actions |
  | +800 ms | `interactive`, `rb-wired=1`, 6 gaps | selected 1, 7 actions |

  **The document that gets clicked is already wired, at every delay.** So a late photograph is not
  what reopens the window, and the proposed mechanism is wrong rather than unproven. What is left is
  a red that appears under load in a full suite and not in isolation — **four full runs on day 6
  went green, red, green, red** — and nothing yet separates «a slower machine widens some other
  window» from «a different walk's state leaks». Whose call: nobody's. The next step is instrumenting
  the walk *inside a full run* rather than on its own, which is the one condition no measurement so
  far has reproduced.

  **It fired again on 11 October 2026, sprint 17 day 5, and the run was clean enough to be worth
  recording.** One walk red out of 133 in a full suite that took 278 seconds, on a machine with
  nothing else on it — not one of the overloaded runs where three unrelated walks timed out after
  seventeen minutes because several monitors had been left running beside the suite. The same walk
  then passed **four times out of four** on its own, immediately afterwards.

  **And a second walk now shows the same signature, 11 October 2026 (sprint 17 day 6).** «folds the
  page back into the section it came from, and offers that on no other page» timed out in a full
  suite waiting 30 seconds for `[data-section="sec-services"] .rb-action[aria-label="Convertir esta
  sección en página"]` — the action cluster never appeared, which is the same shape as the other
  one: a click that produced no selection. Measured straight afterwards, **three runs of three
  passed on the branch and three of three passed on `main`**, so it is neither new nor caused by
  that day's work.

  What that adds is that the subject is probably not one walk. Two different walks, in two different
  blocks, both failing only inside a full run and both on «the cluster was never drawn», is more
  consistent with «something about a full run» than with either walk's own setup. It does not say
  what, and the next step is unchanged: instrument *inside* a full run.

  **A third walk of the same block, 12 October 2026 (sprint 18 day 1):** «takes a text edit typed
  before the frame has finished loading» went red once in a clean full run (295 s, nothing else on
  the machine) — the typed text never replaced the headline, with the element first seen without
  `contenteditable` and then with it. Not a count of zero this time but the same family: an
  interaction landing in the window where the preview looks ready and is not yet wired. Three
  walks now, all in the block that exists to exercise that window; sprint 18 day 5 instruments it.

  **The first walk again, in CI this time, 12 October 2026 (sprint 18 day 4, PR #223):** «selects
  a section clicked before the frame has finished loading» — `[data-section="sec-services"]
  .rb-selected` resolved to 0 elements fourteen times over five seconds, the original signature,
  on a GitHub runner with nothing else on it (430 s for the suite, 139 of 140 green). The same
  day, four full runs on the development machine hung nine *other* walks on timeouts under a load
  average of 5–9, which is a different thing (the machine) and is kept apart from this row. This
  row's count: four occurrences, three walks, one block, never in isolation, now seen on CI as
  well as locally. Day 5 is next and nothing here changes its plan — except that the gallery's
  one-batch photo write (PR #222) is now known **not** to be the whole mechanism, because this
  run had it.

  **Found — 12 to 13 October 2026 (sprint 18 day 5), read off the editor's own clock.** A probe
  (`apps/editor/src/editor/probe.ts`, inert unless a test sets `window.__rbProbe`) records every
  wiring with a serial, its trigger (look-ahead, promote, `load`), every `select` with the serial
  of the document it ran in, every `html` and buffer change, and every photo batch; the three
  walks put the account into their failure message. Six failures were caught — three in the
  probed block run alone (the machine was loaded that night, so «never in isolation» stopped
  being true) and three in full runs — and **all six accounts are the same account**:

  ```
  html   (first document)                                   t
  photos landed: 5                                          t + 13 ms
  html   (second document, with the blob: photographs)      t + 19 ms
  wire   serial 1  via lookahead  readyState complete       t + 19 ms   ← the FIRST document
  wire   serial 2  via onload                               t + 1550 ms ← the second, 1.5 s later
  at the press: wired null, serial null, readyState interactive
  ```

  The bank's photographs replaced `srcDoc` **before the first document had been wired** — its
  look-ahead was cancelled by the re-run 13 ms in. The look-ahead for the second `html` then found
  the *first* document still in the frame, parsed and unwired, wired it, and `return`ed. The second
  document — the one the press landed in — arrived unwired and waited for `load`: 1.5 s with the
  walks' held fonts, ~65 ms on a quiet machine. **H3 of the day's four**: the handler was never
  attached to the document the click reached. H1 (a buffered frame over the live one), H2 (select
  in N, replaced by N+1) and H4 (the click fell elsewhere) are each contradicted by the snapshots:
  no buffered frame, `elementFromPoint` on `sec-services` in the live frame, no `select` event at
  all. In the green runs the first document was wired 8–23 ms after its `html`, *before* the
  photographs, so the second look-ahead skipped it as already wired and waited for the new one.
  The race is «do the photographs land before the first wiring», which is why it took a warm
  `/api/muestras` (a full run) and a slow parse (load) — and why the gallery's one-batch write
  (#222) was never the whole of it: one batch is still one replacement, and it is the *first*
  wiring it races, not the count.

  **The fix is the decision, not the timing.** `lookAheadStep` (`apps/editor/src/editor/lookAhead.ts`,
  pure, unit-tested) says what one tick does, and the rule that changed is one word: a tick that
  wires a live document **keeps looking** until the deadline instead of stopping, so the document
  that follows is wired the moment it is parsed. The identity guard and the `data-rb-wired` mark
  make the extra ticks free, «attaches the chrome exactly once» stays green, and the deadline is
  two seconds where it was one. **Not forced into a deterministic walk, and said so**: three
  shapes were tried — CPU throttled 20× over CDP, the photo routes held until the editor's first
  `html`, the main thread held 300 ms as the frame appeared — and in none of them did a fetched
  batch land inside the ~10 ms the look-ahead needs to wire a parsed document. The test that did
  not reproduce was removed rather than kept as a claim. The evidence is the six accounts; the
  guard is the pure function; the walks keep the probe, so the next red of this family names its
  mechanism instead of inviting a guess.

  The night's numbers, for the table this row keeps: the probed block alone, 6 runs, 3 failures in
  2 of them; full runs, 5 of the 6 planned (the sixth was killed by the system for memory), 1 clean
  at 290 s and then 3, 4, 2, 4 failures at 715, 415, 1153 and 1283 s with the load average between
  3.7 and 18.7 — of those thirteen, three were this family with the account above (the other
  three of the six came from the block run alone), and the other ten were the machine:
  `ERR_NETWORK_IO_SUSPENDED` ×2, test timeouts ×4, a `dataset` of `null` in
  `replacingTheDocument` ×3 (**fixed on 14 October 2026**, sprint 20 day 2: the helper read
  `doc.documentElement.dataset` without asking whether there was a `documentElement`, which a frame
  caught between «replaced» and «parsed» has not — so the walk crashed instead of polling once more) and one keyboard walk whose section count came back short — the last
  four being a document replaced mid-read, the same window seen from the other side.

  **And one more red, of a different shape, the day the sprint closed (13 October 2026, CI on
  PR #226):** «insertar una sección deja el teclado en la que acaba de aparecer» — `focus fell to
  the body` after the insert rebuilt the document — on a runner, once, after passing in every full
  run of the two days before (three on the fix, five on the loop) and three times alone afterwards.
  Not this row's family on its face: the press was handled (the section appeared), and what was
  lost is the focus the rebuild should have put back. No mechanism is claimed; the walk carries the
  probe since that day, so the next red says which document was wired when and where `select`
  ran. If it recurs, that is a row of its own.

- **~~It recurred, and the probe said what it was asked to say.~~ Found and fixed on 15 October
  2026, after a third red (PR #242).** «Insertar una sección deja el teclado en la que acaba de
  aparecer», `focus fell to the body`, on PR #226, #240 and #242 — every time on a change that
  touches nothing on this path, and never once on a developer's machine.

  **Reproduced by throttling the CPU twenty-fold** and running the insertion in a loop: seven losses
  in ninety-two attempts. With the editor's own account switched on, the mechanism turned out to be
  three wrong questions in the swap, each hiding the next:

  1. `promote` runs from a closure that can be a render behind, so `buffer.pendingKey` still reads
     as pending after the commit and it runs **twice** for one arriving document. `wireOnce` made
     the wiring idempotent; `refocusAfterSwap.current = …` was not, and the second pass re-read the
     question and **turned the request off**. Every losing account had two `promote` records where
     every winning one had a single. It is a latch now: asked, never withdrawn.
  2. The question itself was «was the keyboard in the **live** frame», and by the time a swap
     commits the keyboard is in the **arriving** one — `wireOnce(frame, "promote")` wires the
     buffered document first and `placeAfterRebuild` puts the focus there. That frame is off screen
     and never takes the browser's real focus, so the parent reports its own body and the honest
     answer to the old question was «no». An unspent `focusTarget` is the form of the question that
     fires.
  3. The effect that puts the keyboard back then **took it away again**: its last resort,
     `frame.focus()`, was skipped only when the intent had been *spent*, and `takeCanvasFocus`
     declines to spend it while a swap is in flight — which is exactly when this runs. What matters
     is where the keyboard is, not whether a ref has been tidied.

  Forty throttled insertions passed with all three corrected, after seven losses in ninety-two
  before. The walk runs its insertion throttled now — about one in thirteen on the broken code, so a
  regression is found in days instead of weeks — and `record("swap", …)` and `record("focus", …)`
  say, in the next red, whether the swap was asked and whether the focus landed.


  **And a third shape, 13 October 2026, CI on PR #227 (sprint 19 day 1, a change that touches
  nothing on the path):** «sprint 17 día 7 — el recorrido entero sin tocar el ratón» reached
  «Descargar», pressed Enter, and saw no dialog within Playwright's 5 s; the same commit's twin
  PR #228 ran the identical walk green minutes later. This one has a candidate mechanism in the
  code rather than in the frame: `requestDownload` awaits `measureOverflow` before it opens any
  dialog, and that measurement resolves on the `load` of a hidden 320 px frame — which waits for
  the fonts and photographs the page names, served by `next dev`, on a runner six minutes into
  the suite. The two other waits on this same gate (the photo-that-fails walk) already allow
  30 s; the keyboard walk now does too, and if it still runs out it reports whether the
  measurement frame existed and its `readyState`. Not measured, and said so; the next red
  measures it.

  Two things that narrow it:

  - **The failure is `toHaveCount` resolving to 0, not a timeout.** The cluster was never drawn, so
    the click really was lost rather than merely late — which is the walk's own subject and rules
    out «the assertion looked too early».
  - **The direction of the rates has reversed since day 6.** That measurement had these two walks
    failing «far more often alone than inside the full suite», about one isolated run in three. Today
    it is the opposite: zero of four alone, one of one in the suite. Either the day-6 rates were
    four-run noise — which that entry already says they could not distinguish — or something between
    then and now changed which way it leans. Not resolved, and the figures are left side by side
    rather than averaged, because averaging two measurements that disagree hides the disagreement.
- **The rail is seven items, and the design-tools switch now sits in the bottom-left corner at 720px
  tall (3 October 2026, sprint 14 day 5).** The switch is placed directly under the rail's items
  rather than at the foot of the rail — deliberately, because sprint 8's walk found that `mt-auto` put
  it 600px from everything else, which «is not separation but concealment». So every new rail item
  pushes it down: six items put it at about y=598, and `Listas` makes seven and puts it at **y=658**,
  which at a 1280×720 viewport leaves **43 pixels** under it.

  **Two pre-existing `e2e` tests started failing on it**, which is how it was found rather than
  reasoned about: the click on the switch timed out because Next's dev overlay (`NEXTJS-PORTAL`) owns
  that corner. Both were given a taller viewport with the reason written beside them, and that fixes
  the tests and not the product.

  **`EditorShell`'s own comment predicted exactly this** when the switch was placed, and drew the line
  this row is about: «It is also the corner the dev overlay occupies, which is **only a nuisance for a
  test** — but browser chrome tends to gather there too, **and that is not**.» A download bar, an OS
  dock or a notification toast lands in the same 43 pixels, and `MIN_STUDIO_WIDTH` guards width only.
  Nothing guards height anywhere.

  Whose call: nobody's yet, and it is a design question rather than a bug — where the switch goes when
  the rail is seven items. `REVIEW.md` has flagged the rail's own length as an open question since
  `Compartir` made it six; this is the first time that length has cost something measurable.

  **Sprint 37 día 2 (13 November 2026) made it 65 px longer, and gave the owner a way out of it.** The
  rail is eight items since «Menú» (sprint 30), scrolls since PR #172, and now carries a second switch
  at its foot, «Menú radial» (ADR 0072): 51 px of switch and the rail's 14 px gap. Measured at 1280 ×
  720 with the design tools on, the rail's content went from 743 to 808 px in 662 of room — it scrolled
  81 px to reach its last control and now scrolls 146. The radial layout is the relief: its strip holds
  the hub in its middle and the two switches at its foot, and nothing else. Still nothing guards height.

  **Owed with it: the layout follows the browser, not the person.** «Menú radial» is kept in
  `retorika.rail.v1` and nowhere else (ADR 0072 §5), so on another computer the owner finds the fixed
  rail. The design-tools switch has the account half this lacks (`accounts.design_tools`, migration
  0001, `account/designTools.ts`); its twin would be a column, a sibling module and the same
  «browser refused / account refused» notice. Not built, and the switch says so in its `title`.

  **And the two layouts do not leave a panel the same way** (sprint 37 día 3). In the radial layout
  a rail panel closes on Escape and the keyboard comes back to the hub however the panel closes
  (ADR 0072's note of 14 November). The fixed rail kept what it had: Escape does nothing in a rail
  panel, and pressing a panel's cross drops the focus on the page's body. Giving the fixed rail the
  same — Escape closes, the focus returns to the rail item the panel belongs to — is one handler and
  one effect in `EditorShell`, already written for the radial case; it was not done because it
  changes a layout nobody asked to change this sprint.

  **What the radial rail leaves, named on sprint 37 día 6 (15 November 2026)**, each David's to take up
  or leave:
  - **The offer could be in the header.** «Prueba el menú radial» is the help line's quietest sentence
    (ADR 0072's note of 15 November): it covers nothing, and it is read only by someone who looks at
    the foot of the canvas. A pill beside the device toggle would also cover nothing and be seen
    sooner; the line was chosen because it already had a cross and a priority, and a spontaneous pill
    in the header would be the only one there.
  - **«Campos» is not a pill of the fan**, because it is not a tool of the rail: it is the drawer a
    section's own button opens from the canvas, in either layout, as it always was.
  - **From the tools there is no pill back to the sections.** ADR 0073 §5's model: choose «Secciones»
    and open the hub again. If owners get lost there, a last pill «Secciones de esta página» in the
    tools ring is the answer, and it is not built.
  - **The keyboard enters the sections ring by the first section**, not the chosen one (ADR 0073's
    «what this does not decide»): the shell does not know which section is chosen.
  - **After a mouse press in the fan, the line says the hub's keys.** Choosing a pill puts the focus on
    the hub, where the keyboard would want it, and the help line says the keys of the place the focus
    is in, whichever hand put it there (ADR 0072's note of día 3). Seen in día 6's screenshots at 1440,
    after «Páginas» was pressed with the mouse. The keys are switched on by the hub's own `onFocus`
    in `EditorShell`'s `RadialRail`, on any focus. Reading `:focus-visible` there, as the opening
    already does, would probably be the fix, but it is not tried. Whether a mouse user should read
    keys there is David's call.
  - **Seen in Chromium only.** The radial rail was looked at in a real browser at 768, 1024, 1280 and
    1440 and in an emulated iPad (gen 7) with reduced motion, all Chromium. The touch path Safari
    takes (the window's `blur`) is walked in Chromium too. Nothing of the editor has been seen in WebKit
    or Firefox, as sprint 36 already said.
  - **The header's page tab at 1024 shows only an ellipsis**, in both layouts — seen in día 6's
    screenshots at 1024 × 768, where the top row also holds «Guardado en este navegador» and «Guardar
    en mi cuenta». Older than the sprint, and not investigated.
- **The editor's preview never shows the typeface the ZIP ships, found on the way to the row above
  (2 October 2026) and not fixed.** The renderer emits `@font-face` with `fonts/*.woff2` relative,
  which is right for the ZIP and for `file://`. Inside the editor's `srcDoc` preview those eight
  requests resolve against the editor's own origin, where **nothing is served** — there is no
  `apps/editor/public/fonts` — so every one of them 404s and the canvas falls back to the stack.
  **The owner chooses a typeface, edits in the fallback, and downloads the real face.** The `Estilo`
  panel's own `Aa` specimen is honest about this by accident: the backlog row for #9 says it «renders
  in the real stack», which is the stack and not the shipped face.
  Not fixed here because it is not one line: the bytes live base64 in source (ADR 0028's own
  consequence, after «three ways of reading them from `node_modules` each passed every test and
  returned 500 from the real download route»), so serving them to the editor is a decision about where
  they come from, not a path to add. **It is recorded now because it was measured now**, and because
  the 404s it causes are what made the lost-click window as wide as it was.
  Whose call: nobody's yet. It costs nobody a published page — only the fidelity of the preview.
  **Fixed on 3 October 2026 (sprint 14 day 2, `362a93d`), and this row said «not fixed» for ten
  days after.** `apps/editor/src/app/fonts/[file]/route.ts` serves the four faces the renderer may
  name, where the `srcDoc`'s relative `fonts/…` resolves; the `e2e` asserts
  `document.fonts.check("Playfair Display")` inside the frame («sprint 14 día 2 — la vista previa
  enseña la letra que envía»). The 404s this row blamed for the lost-click window are gone too,
  which is part of why sprint 18 day 5 had to find that window somewhere else. Found while
  planning sprint 18 on 11 October, corrected here on day 6: the eleventh instance of the pattern
  the day-6 file names.
- ~~**Four Spanish strings still live in `.ts` files, and `brand.name` sits unused beside them.**
  `ui.tsx:67` renders «Retorika Builder» inline while `apps/editor/src/locales/es.json` holds exactly
  that string unread; `layout.tsx` carries the page description; and the whole `/motor` route is
  unlocalised. `REVIEW.md` has claimed since 26 September that «no Spanish user-facing literal lives
  in a `.ts` or `.tsx` file», which stopped being true without anybody noticing. Whose call: nobody's
  — it is a one-PR chore, left out of the closing sprint because a closeout changes no behaviour and
  a locale key is a behaviour change however small.~~
  **Closed in sprint 13 day 3, and this closeout is what noticed** — the row outlived the work by four
  days because nothing pointed at it. `ui.tsx` and `layout.tsx` both read `brand.name` and
  `brand.tagline` now, and `/motor` reads three keys of its own. **Verified against the code rather
  than against the commit message**: a sweep for a Spanish-looking literal across `apps/editor/src`
  returns only prose inside comments, which the rule has never been about. `REVIEW.md`'s claim is true
  again.
- **`next dev` rewrites `apps/editor/tsconfig.json` every time it starts**, reformatting it and
  adding a `.next/dev/dev/types/**/*.ts` include with a doubled `dev` segment, which Biome's hook
  then reformats back. ~~Seen on three days of this sprint and reverted each time; it has never been
  committed.~~ **Now seen across two sprints — three days of sprint 12 and days 5, 6 and 7 of sprint
  13 — and reverted every time; it has still never been committed.** Six occurrences is no longer a
  curiosity: it is a step that has to be remembered before every commit that ran the dev server, and
  the one kind of step that gets forgotten on the day somebody is in a hurry. Whose call: nobody's,
  until it is. A `.gitattributes` entry or an ignore rule would end it; working out which is a small
  task nobody is waiting on.
  **Measured on 13 October 2026 (sprint 18 day 6) and found closed since 2 October:** `f4ec0c5`
  committed the `include` with `.next/types/**/*.ts` in it, and a `next dev` started today for
  25 seconds leaves `git diff --exit-code apps/editor/tsconfig.json` clean. The row stood eleven
  days after the thing it describes stopped happening; the «six occurrences» were all before that
  commit. What `next dev` does still rewrite on every start is `apps/editor/next-env.d.ts` and the
  agent block in `apps/editor/AGENTS.md`, both reverted before each commit and neither of them
  this row's subject.

## Decided elsewhere, waiting on someone

| What | Where it is written | Waiting on |
|---|---|---|
| **The bank fills a gallery of four — built on 12 October 2026 (sprint 18 day 3) with the ADR still `proposed`**, the precedent being ADR 0036. A generated site of a sector whose bank is filled carries `sec-gallery` after services: four draws without replacement folded through `avoid`, no cover of the screen of three in any gallery (`generateVariants` is two passes now, and a test pins the covers against the one-pass fold over two hundred names), captions from the record's own `alt`, heading and introduction from two new bank entries. **The risk David named — a restaurateur publishing somebody else's dishes as their own — is treated in §2 of the ADR** by the badge on each, the panel, the warning that names each one, and a caption that describes a scene rather than claiming it. Two things the day found on the way: **the pill minted a new section's id as `sec-<catalogId>`** and would have thrown «already taken» on «Fotos de trabajos» for every restaurante site (it mints through `mintSectionId` now); and **`Variants.tsx` replaced the preview's document once per photograph** — five in a row with the gallery — which took twenty `e2e` walks down between the cover's arrival and the fourth photograph's, and is the mechanism this file has suspected since sprint 7. A card's photographs are fetched and written together now, and the twenty walks came back. The sprint-13 intermittent is not thereby explained: day 5 still instruments it. | [ADR 0039](../decisions/0039-the-bank-fills-a-gallery-of-four.md), amending [ADR 0036](../decisions/0036-the-three-cards-pick-their-photographs-together.md) and [ADR 0011](../decisions/0011-sample-photos-per-sector.md) | **David's signature**, and his reading of the two Spanish sentences in the pull request body («Un vistazo a {negocio}», «La mesa, la barra y la cocina: lo que te espera cuando vengas.»), which is ADR 0009's review. And one content question the ADR names and does not decide: whether the bank may hold a recognisable dish at all — two of the nine approved photographs are one |
| **The professional editor is a target of the product, and the advanced module starts now.** Decided by direction, 30 September 2026: the same editor must also serve someone who builds sites for other people. That schedules «el modo estudio» ahead of its place in the protocol's phases — a deliberate crossing, with ADR 0018 as the precedent — and it changes what «done» means for the editor. | [ADR 0025](../decisions/0025-studio-mode-starts-now-and-its-switch-is-not-in-the-document.md), and the advanced-module dossier | Nothing. Three of the four pillars are built: sprint 8 delivered **la colocación** and **los dispositivos** with the switch, sprint 9 **el sistema de estilo**. ~~The fourth — **el contenido reutilizable**, the §7 collections — is unscheduled, and nobody has asked for it~~ **The fourth is scheduled: sprint 14, under [ADR 0033](../decisions/0033-reusable-content-and-the-template-that-is-one-item.md), decided by David on 2 October 2026 when he chose what «closing the editor» would mean.** «Nobody has asked for it» stays true and is left standing, because it is the honest half of the row: this is the one pillar built because the product needs finishing rather than because an owner named it. What the ADR decides is **three of §7's five promises** — one template many entries, catalog sections fed from a collection, and the client adding entries without touching the design. ~~The two it leaves are one dependency: **a page per entry**, and the menu that would follow it~~ **Five of five since 13 October 2026, sprint 19, under [ADR 0040](../decisions/0040-a-page-per-entry-is-drawn-not-stored.md) (accepted by David the same day, by instruction): a page per entry drawn and not stored, out of the menu, with the cards' titles as the way in.** Of the protocol's five studio pillars, **interactions** is the one left, with no ADR for it yet |
| **Exact colour values, behind the switch, with a contrast review in front of them — built, and accepted by David rather than by direction.** Sprint 9 delivered it: the vocabulary closed (schema 1.2.0), the renderer emits rule 6 for the first time since phase 0, the floating toolbar offers references to everybody, and an exact colour exists only with the design tools on and only behind a review that blocks under 3:1 and warns between 3:1 and 4.5:1. What is *not* closed is who agreed to it. The ADR **amends a `REVIEW.md` entry** and reconciles two approved documents — concept dossier §§3 and 5 against the design review — and approved documents are direction's. The day-1 gate said the CEO would read it first; **David read it and accepted it himself on 1 October 2026**, and the ADR's own header says so in as many words. | [ADR 0026](../decisions/0026-the-switch-is-the-line-between-references-and-exact-values.md), and [mockup 17](../design/mockups/17-la-barra-y-el-sistema.html) | Direction, if it wants to look — which is direction's to decide, not development's to chase. Nothing in the code waits on it; this row exists so that "accepted" is never read as "direction agreed" |
| **A contact form.** Scoped, 28 September 2026: [ADR 0020](../decisions/0020-contact-stays-links-only-for-phase-1.md) accepted ADR 0016's phase 1 links-only scope and split the form off as its own, unscheduled phase 2 item. | [ADR 0020](../decisions/0020-contact-stays-links-only-for-phase-1.md), resolving [ADR 0016](../decisions/0016-contact-section-has-links-not-a-form.md) | A phase 2 ADR naming the service, its cost, what happens to a client's site the day that service stops, and the data processing agreement protocol Part 15 requires |
| **How a carta of several courses reads.** Three «Precios» sections one after another are three separate blocks: each has 48px of its own padding and the page puts 76px between them, so **172px of air separates the last dish of one course from the heading of the next**, and nothing frames them as one menu. Measured by building one on 28 September 2026. The cheap lever is a renderer rule making two adjacent sections of the same preset close up; whether that should happen at all is a general design decision, since it would apply to two «Opiniones» just as much. | [`docs/design/REVIEW.md`](../design/REVIEW.md) | Direction, on whether adjacent sections of one kind should read as one |
| **The hostelería text bank — resolved, 28 September 2026.** Both `packages/copybank/drafts/*.json` files were read and signed; the hostelería rewrite and the per-sector «Precios» headings are in `bank/` now. What the draft could not write — a sixth question, direction's to add — is still open. | [ADR 0009](../decisions/0009-generated-texts-from-a-reviewed-bank.md), and [ADR 0010](../decisions/0010-initial-questionnaire.md) | Nothing, for the bank itself. The sixth-question option in ADR 0010 is direction's whenever it wants it |
| **`packages/photobank` — the machinery shipped on sprint 6, and the first sector filled on 8 October 2026.** `restaurante-bar` holds nine approved photographs (PR #197); the other ten sector files hold zero, and a generated site of any of them opens on the grey marker. Of the three sentences the editor had to stop saying while the bank was empty (sprint 7 day 1), two came back with the first image and one waits for the launch sectors — the table is in `packages/photobank/README.md`. What the first sector left open is in "What the first filled sector left open" below. | [ADR 0011](../decisions/0011-sample-photos-per-sector.md), and "What an image has to satisfy" below | Licensed images for the other ten sectors, which is content production rather than code |
| **The text bank covers all ten launch sectors — resolved, 30 September 2026.** Sprint 7 days 4-5 wrote `estetica`, `fisioterapia`, `taller`, `reformas`, `academia`, `fotografia` and `asesoria` as drafts; sprint 8 signed the seven, one PR per sector, each merged by direction after reading the Spanish words in the PR body — the `git mv` ADR 0009 calls the review. `drafts/` is empty. `servesSector` now answers `true` for all ten launch sectors — checked directly, not assumed — and only «Otro sector» still falls through to `generico`. | [ADR 0009](../decisions/0009-generated-texts-from-a-reviewed-bank.md) | Nothing. Every launch sector has its own titulares, cuerpos and question-3 suggestions |
| **Hosted publishing.** | [ADR 0008](../decisions/0008-hosted-publishing-has-no-plan.md), and `serve.md` in this directory, which is dormant by that decision | Nothing. It is on hold with no plan, and that is the decision |

## Open questions, filed

| What | Where |
|---|---|
| **Should the chrome the editor draws inside the canvas keep its size when the canvas is scaled? Measured on 21 October 2026, closing sprint 25.** Every piece of it — the touch handles, the eight section verbs, the floating bar's grip, the «Añadir sección aquí» pills — is drawn in the preview page's own pixels, so the card's `transform: scale(zoom)` shrinks all of it. At a 1024 window with the «Diseño» panel open the zoom is **0.7379**, and there: a touch handle is 44 × 44 in the document and **32.5 × 32.5** on screen; a section verb 32 × 32 → **23.6 × 23.6**; the grip 24 × 26 → **17.7 × 19.2**. With no panel the zoom is 1 and all three measure what they say. **The handle is the only one whose number comes from WCAG** — 44 is 2.5.5 — **and it is the one that fares best**: 32.5 still clears the 24 × 24 that WCAG 2.2's 2.5.8 asks of a pointer target. The verb and the grip fall below that 24, and `VERB_SCALE.grip` has carried a comment citing 2.5.8 by name since sprint 20, which makes this a defect older than the handles that found it. The gesture's **thresholds** are divided by the zoom already — the drag's 3px, the border's ±6, the guide's 6, David's adjustment 3 of sprint 25 — and nothing **drawn** ever has been. So the question is whether that adjustment belongs to what is drawn too, and it is a question rather than a fix because the answer touches four controls and has a visible cost: with the targets counted in screen pixels, `handlesFor`'s «two targets across in both directions» would withdraw a small element's four edge handles on a scaled canvas, leaving the corners — which is what David's own condition 6 («por debajo de un tamaño, solo esquinas») meant, now that it would be measured where the finger is. Nobody touches it until he answers. **Answered by David on 23 October 2026 (yes, with three conditions) and built on sprint 27 día 7, 25 October** — [ADR 0053](../decisions/0053-chrome-is-drawn-in-screen-pixels-and-an-element-too-small-on-screen-keeps-its-corners.md): every length of the chrome is `calc(Npx / var(--rb-zoom, 1))`, the distances too, the handles' target is 44 on screen and a side keeps its midpoint from three targets along and two across. At 1024 with «Diseño», measured: a verb 32, the grip 24 × 26, the cluster's inset and the bar's gap 8, a guide 0.99; with a finger, opening «Campos» leaves the handles at 44. **Left open**: outlines, which Chromium snaps to whole device pixels (a 2 px selection outline is 1.48 on screen at 0.7379, before and after), with the options in the ADR for David. | `apps/editor/src/editor/handles.ts`, `apps/editor/src/editor/chromeScale.ts` (`VERB_SCALE`), `zoomOf` in `Editor.tsx`, and `docs/design/REVIEW.md`'s sprint 25 entry |
| **Tab walks the whole canvas, text by text, once the design tools are on.** Measured press by press on 12 October 2026, the day the generated gallery made the walk long enough to exceed the sprint 17 closing walk's bound of 80: from the design-tools switch, Tab enters the frame at its first menu link and stops on every pill, every editable text, every «Foto de ejemplo» badge, the floating toolbar's steps and each gallery card's three line verbs — about 75 stops on a generated restaurante site, 23 of them the gallery's — before it reaches the «Estilo» panel. Sprint 17 day 3's «el lienzo es una sola parada» holds for a frame entered with the tools off. The bound was raised to 160 with the measurement beside it; nothing in the product changed, because whether Tab should walk a section's insides before the section is chosen is a keyboard decision (ADR 0036's sibling in sprint 17, not this sprint's gallery) and nobody has asked for it yet. **Decided on 23 October 2026 and built on sprint 27 día 2** ([ADR 0052](../decisions/0052-the-keyboard-enters-a-section-and-the-bar-acts-on-the-words-the-hand-chose.md) §1 and §2): the canvas is one Tab stop and a section's insides are stops only while that section holds the keyboard. Measured the same day with the tools on, first stop to the rail: **22** — the page's three navigation links, a pill, the door, its five elements with the bar's grip after each text and the badge after the photograph, and six pills. What stays a stop between the sections is one pill per gap, because «añadir una sección aquí» has no other keyboard route. | [ADR 0052](../decisions/0052-the-keyboard-enters-a-section-and-the-bar-acts-on-the-words-the-hand-chose.md), `apps/editor/e2e/critical-flows.e2e.test.ts` (`sprint 27 día 2`) |
| **Lighthouse, measured for the first time on 12 October 2026 — «95 or more» has been in the protocol since sprint 2 and there was never a number until sprint 18 day 2.** `pnpm lighthouse` serves a generated «Taberna del Puerto» (`restaurante-bar`, the one filled sector) from memory and audits the three compositions on the mobile preset: **performance 100, accessibility 100, SEO 100, best practices 96** on all three, LCP 1.35–1.65 s, CLS ≤ 0.002, TBT 0 ms; three runs in a row, identical. **The 96 is one thing: the browser asks for `/favicon.ico`, the bundle has none, and the 404 counts as a console error.** A favicon in a generated site is `publisher.md`'s «phase 2» by its own words, and it would change the published HTML, so it is not this sprint's — but it is now the only weighted audit short of full marks and it is cheap, so whoever opens phase 2 of the publisher has the number. Four more audits sit at zero and **weigh zero**, said here so nobody reads them as findings: no compression and no cache headers are the test's own `node:http` server, not the site (a ZIP opened from disk has no server and a host that serves it compresses); the cover photograph is sent at 1600 px and drawn at 364 (ADR 0011's size, a content question, 64 KB of «savings» the insight would like); and `fetchpriority="high"` on the cover image, which is a renderer attribute, moves every golden page, and is unscheduled. **One oddity, recorded and not explained**: in one run of four the third audit sat for the whole two-minute timeout with its scores already measured; the report now prints how long the audit itself took so the next occurrence says which half hung. Sabotage of the gate: a 2.5-second blocking script in the served `<head>` — performance 56, red on all three, naming the composition. **Re-measured the same day with the bank's gallery (ADR 0039), five photographs instead of one: performance 97 / 96 / 96, LCP 2.55–2.86 s where it was 1.35–1.65.** Over simulated slow 4G the four gallery photographs compete with the cover for the wire, and the cover is the LCP. Still over the floor, by one to two points, which is a margin and not a cushion. The lever is `loading="lazy"` on images below the fold, a renderer attribute that moves every golden page — sprint 18 day 4 decides whether it is worth the diff. **Day 4 did it, 12 October 2026: every photograph outside the first section of its page carries `loading="lazy"`, the first section's never (it is where the LCP is). The golden diff was three images on two of seventeen pages — `equipo`'s two team photographs and one in `hidden-and-embed` — reviewed line by line, nothing else moved. Re-measured with the five photographs: performance 100 / 99 / 99, LCP 1.65–2.18 s.** The favicon 404 is still the whole of the 96 in best practices. **Gone on sprint 28 día 4 (26 October 2026, ADR 0054)**: every bundle carries `favicon.svg` and every page links it, and the four audits read best practices 100 — performance 100 / 99 / 99 / 100 — which the test now asserts; with the file renamed out of the bundle it is 96 again and red. | `packages/publisher/test/lighthouse.browser.test.ts`, the `lighthouse` job in `ci.yml`, and protocol Part 8.5 |
| **Formatting inside a text — the wait is over, and it is built in sprint 10.** [ADR 0024](../decisions/0024-formatting-inside-a-text-is-designed-and-waiting.md) settled the shape on 29 September 2026 (bold and italic over a run of characters; **underline refused**, because on the web it means a link) and made the code wait for the third session. **That session ran on 30 September and asked the question**, and the second owner named negrita and cursiva. **Neither waking condition was met at the letter** — Conchi's request was spontaneous and his was an answer to a question the ADR's own script required, and «the first thing they name» is not verifiable because the order and «¿Qué le falta?» are both blank. So the build was **authorised by David on 1 October 2026 in approving the sprint 10 plan**, on three things together: two requests in two different shapes, the texts already fixed and the request surviving them, and the professional audience ADR 0025 added after this ADR was written. **Underline was asked for a second time and is still refused.** **Shipped and closed on 1 October 2026**: the schema at 1.3.0 with migration `0004`, the renderer splitting and escaping piece by piece with `xss-attempt` green and untouched, `B` and `I` in the floating toolbar for everybody, and a composed walk that marks two words, edits around them, and opens the downloaded ZIP with the emphasis intact and nothing executing. **#52 closed with the day 7 pull request** — day 5 shipped the control but its body never said `Closes #52`, the same gap `CLAUDE.md` records for #19 and #25, caught on the last day rather than left open. | [#52](https://github.com/dnarram/retorika-builder/issues/52), [ADR 0024](../decisions/0024-formatting-inside-a-text-is-designed-and-waiting.md), and [the session](../sessions/2026-09-30-taller.md) |
| **What happens to a mark when the text beneath it changes — answered and accepted, 1 October 2026.** [ADR 0027](../decisions/0027-a-mark-moves-with-the-text-under-it.md) takes the word processors' convention (inside grows, at the end continues, at the start does not, deleting part shrinks, deleting all removes) and proves the five rows are **one** offset rule, which is what day 3 implements. It also **amends ADR 0024 in one clause**: «overlap another» becomes «overlap another of the same kind», because read literally it made bold *and* italic on the same words impossible — the first thing the third owner named. Different marks overlap, identical ones merge, and «no two runs of the same `mark` touch or cross» is the invariant the schema validates — **touching meaning touching**: two runs of the same mark separated by any unmarked text, one space included, stay two runs and publish different bytes from one. **Accepted by David on 1 October 2026, not by direction**, with one correction he found on review: the ADR's own merging example was `[0,9)` + `[10,19)`, which is the case that does *not* merge. The rule was right and the example showed its opposite; it is now a required test. **Built in the schema on 1 October 2026** (`packages/schema/src/marks.ts`, migration `0004`, SCHEMA_VERSION 1.3.0), with one rule the ADR had not foreseen: **a boundary may not cut a surrogate pair in half**, because the renderer escapes each piece separately and the file is written as UTF-8, so `Café 🍷 tinto` would publish as `Café �� tinto`. Measured, then refused in the schema. **The renderer emits them since 1 October 2026** (`packages/renderer/src/runs.ts`): the split happens in the node tree, where `nodeToHtml` has escaped every string child separately since sprint 1 — so «each piece escaped separately» needed no new escaping rule, and `xss-attempt` stayed green without being touched. What did need deciding was **whitespace**: pretty-printing between inline children renders «Solo millo» where the document says «Solomillo», so a node holding marks is laid end to end. | [ADR 0027](../decisions/0027-a-mark-moves-with-the-text-under-it.md), amending [ADR 0024](../decisions/0024-formatting-inside-a-text-is-designed-and-waiting.md) |
| **The design-tools switch was found, and it sorted wrong.** The first owner ever to meet it found a 34×19px switch with a 9px label at the foot of the rail, pressed it unprompted, read «¿Montas webs para otros?» and answered «Sí, enciéndelas» — while running a car workshop. **The discoverability half of ADR 0025 §5 holds on evidence it did not have; the sorting half does not.** And two of the seven things he then said he could not find — `color exacto` and `más libertad en la posición` — were already behind that switch, the first in the very toolbar he is recorded using. **Finding the switch is not the same as finding what is behind it**, and it is not fixed by building anything. **Answered 1 October 2026 as an amendment in ADR 0025 — accepted by David, not by direction, and built the same day**, with three parts: the gate *did* its job because §1 protects against controls arriving unasked and he asked by pressing; **the question's wording does no work** — it asks who somebody is and grants capability for the answer, so anyone who wants the capability says yes — and should describe the tools instead; and the real finding is that **one intention takes three places.** Verified: `DesignPanel.tsx:315` renders «Diséñala a mano **desde su cabecera**» as a plain `<p>` — a dead end naming its own exit and not offering it. The offer is now reachable from there, as a button beside that very sentence; §7's per-section escalation is **not** amended, and that is what makes a second door to the same offer safe — `escalate` copies the catalog's own layout in, so **no element moves**, measured in Chromium and Firefox as every element's box before and after. And it records what the evidence does **not** license: moving ADR 0026's exact-value line, because the tools were already on and the switch is not what stopped him. **Built 1 October 2026**: the question became «¿Quieres colocar tú cada elemento?», the panel's dead end became a paragraph that promises the return plus the «Diseñar a mano» button, and the panel's four states moved into `designPanelState` — which is where a second defect turned up, reachable and latent: the panel offered «Diseñar a mano» for a **section that had been deleted** while it was open, and `escalateSection` throws on a missing id, so it was a dead button that looked alive. **What is still open is unchanged**: whether the *rest* of what is behind the switch is findable, ~~which is a thing to watch in a fourth session rather than ask~~ — **and as of 2 October 2026 it is a question with no method at all ([ADR 0031](../decisions/0031-usability-is-judged-by-david-and-the-sessions-are-cancelled.md)): discoverability is measured by watching somebody naive to the control, and the person who placed it cannot be naive to it. Judgement substitutes for an opinion, not for an instrument.** | [ADR 0025](../decisions/0025-studio-mode-starts-now-and-its-switch-is-not-in-the-document.md), "Amendment" |
| ~~**The other half of the pre-publish check: overflow below 320 pixels.**~~ **Built 1 October 2026, sprint 10 day 6**, and with it the last entry of ADR 0026's table: `apps/editor/src/editor/overflowCheck.ts` loads each page into a hidden 320-pixel frame before a download, measures every element's right edge, and the gate **warns** naming the sections — a warning and not a block, because the dossier's own word is «avisa», the owner can see it in the mobile preview, and the commonest cause is a long word they typed. `fontSize` joined `EXACT_TODAY` in the same merge, which is the rule ADR 0026 §2 states. **What follows is what it was owed for, kept as written rather than deleted — the sentence about an exact `fontSize` being refused is the one that stopped being true.** The advanced dossier §4 promises one review covering two things — «contraste insuficiente **o de desbordes por debajo de 320 píxeles**» — and sprint 9 built the first half only. `a11y.md` has cited that same sentence since sprint 2 as the reason the browser harness exists, and the harness *does* measure overflow — over the corpus, in CI, at 320/768/1280. What does not exist is the same question asked of **this owner's document, before this download**, which is what the dossier promises and what a gate would need. It is also the reason an exact `fontSize` is refused: a size is the one value in rule 6's vocabulary that can cause an overflow, and offering it behind a gate that cannot see what it would cause is the shape of promise ADR 0026 exists to refuse. Costed at more than a day: it needs a rendered page measured at 320px somewhere the editor can reach, which is a second measurement path beside the contrast arithmetic. Unscheduled, and nobody is waiting on it. | [ADR 0026](../decisions/0026-the-switch-is-the-line-between-references-and-exact-values.md) §2's table, and [`a11y.md`](a11y.md) |
| **Type pairs falling back** on machines without Inter / Playfair Display. ~~Still open — the fallback itself is unchanged~~ — **closed 1 October 2026; the fallback was re-chosen and the faces now ship. The struck clause is left visible because it was the premise of this row for three sprints and the end of this row is what overturned it.** The interface half was handled first: the Estilo panel names typefaces by character («Moderna y neutra») and never by font, and its `Aa` specimen renders in the real stack, so what it shows is what that machine will give. **Sprint 9 makes this a gate rather than a nuisance:** it is what keeps «tipografías propias» and the toolbar's per-element `Aa` out of the style work, which is half of the advanced dossier §4's "On" column for the style panel. It needs a decision, and [ADR 0026](../decisions/0026-the-switch-is-the-line-between-references-and-exact-values.md) says so by name rather than leaving the omission to be noticed later. **An owner has now asked for it**: «fuente de letra» is one of the seven things the third session's owner named wanting and not finding, which turns this from a gate development chose to respect into a request from outside. **[ADR 0028](../decisions/0028-typography-needs-a-decision-from-direction.md) carries the four options with their costs** — ADR 0026 said «it is direction's and deserves its own ADR», and this is it. *It was written refusing to choose between them, and that refusal stood for exactly as long as the paragraph after this one; the options are left in it unchanged, so what the decision was made from is still readable.* What that ADR adds to #9: **option C is already half-built and undecided** — the editor stopped promising a font in sprint 4, and the three pairs were never re-chosen to survive not getting one. Re-measured 1 October: **two of the three lose their heading/body contrast entirely** on a machine without Inter or Playfair Display, so «leave it» is a choice with a cost rather than the absence of one. **Answered 1 October 2026: option A — ship the faces — with option C first.** Proposed by development at David's request; **accepted by David himself, not direction** — the same act ADR 0026 records, and this row exists for the same reason that ADR's does: «accepted» is never to be read as «direction agreed». Three things were measured before choosing, and two of them contradicted what the ADR had written from the issue: the 60 KB budget gzips **the page only** and the corpus sits at 1.6–2.5 KB of it, so a font shipped as a file costs none of it; a relative `@font-face` **loads and renders from `file://`** (385px against 411px with the file missing), so ADR 0001's double-click promise survives; and a font file would be **the first `url()` this renderer ever emits**, through an allowlist whose own comment says «no url() and no network» — not a blocker, but the narrowest exception in the most sensitive line of the renderer. **C is not an alternative but A's floor**: a missing file degrades to the stack, so the stack has to be worth it, and today two of three pairs lose their heading/body contrast. **B is refused permanently** (it contradicts ADR 0001) and **D is not built**. «Tipografías propias» still comes after, never before. **Built on 1 October 2026, and #9 closes with it.** C first: the three pairs each now *declare* how they survive getting no font, and the ADR's own premise was corrected on the way — heading and body also differ by weight (700/400) and size (2.5×), which no absent font can take, so what a pair loses is its **character** and not its pairing. `modern-sans` was left as one family **on purpose**; `classic-display` was the one that genuinely lost everything and now gives Didot over Charter where it gave Georgia over Georgia. Then A: the renderer emits `@font-face` through an exception written as narrowly as the rule it dents — the directory is written inside the escaping function, the file must end in `.woff2`, and a document may only *select* a row of a closed table and can never *name* a file; six sabotages, all caught. The publisher ships the latin `woff2` of the weights the stylesheet asks for, **exactly as `@fontsource` 5.2.8 ships them**, with the OFL text of each beside it — and refuses to build a bundle that has a face and no licence. **Both licences read and dated: OFL 1.1; Inter declares no Reserved Font Name, Playfair Display declares «Playfair Display»** — which is what makes shipping the file untouched the compliant path as well as the cheap one, since the OFL only lets a reserved name travel with an unmodified face. `pnpm size` gained a second number: 52.7 KB for a bundle with fonts against 1.8–2.5 KB without, under an 80 KB budget chosen from that measurement. **The bytes live in source**, base64 and generated, after three ways of reading them from `node_modules` each passed every test and returned 500 from the real download route. | [ADR 0028](../decisions/0028-typography-needs-a-decision-from-direction.md), [#9](https://github.com/dnarram/retorika-builder/issues/9), and [the session](../sessions/2026-09-30-taller.md) |

## Recorded against the thing it challenges

| What | Where |
|---|---|
| **Moving images freely — and now it is the second time.** Conchi asked for it; it collides with document rule 4, and rule 5 already named the hole it would open. This row existed so «the next person hears it as the second time», and **the next person asked on 30 September 2026**: «más libertad en la posición», one of his seven. It arrives in a different shape, which is the useful half — **the grid exists** (sprint 8, ADR 0025 §7) and he had the design tools on, so what he was refused was not placement but placement off the grid. **Rule 4 stands.** What two owners out of three now say is that the grid as built did not read as the answer, and whether he ever opened the `Diseño` panel is not recorded. | [`docs/document-rules.md`](../document-rules.md), the note under rule 4, and [the session](../sessions/2026-09-30-taller.md) |
| **The design review's own open list** — the third cover composition, `location`'s `split` gap, and the rest. *(Mockup 13's palettes were named here until sprint 7 day 1 and had been resolved since 28 September: the Estilo panel ships their names from `packages/tokens/src/locales/es.json`.)* | [`docs/design/REVIEW.md`](../design/REVIEW.md), "Still open" |
| **Dots like a slideshow, for the section navigator** — refused to this list by David on 30 October 2026, planning sprint 31, with the pill below, in his words: «los puntos no se entienden en táctil sin etiqueta visible». The sprint built the column and «Ir a…» instead. | [ADR 0060](../decisions/0060-each-menu-has-its-place-and-the-places-are-the-zones.md), «What this does not decide» |
| **A floating pill at the bottom, for the section navigator** — refused with the dots, in David's words: «la píldora choca con la barra inferior de Safari y con widgets de terceros, y su función ya la cubren la fila y el desplegable». A pages menu at the bottom of the page meets the same objection and nobody asked for it. | [ADR 0060](../decisions/0060-each-menu-has-its-place-and-the-places-are-the-zones.md), «What this does not decide» |
| **The price — still two answers, and still a coincidence.** Two sessions answered it and they overlap at 50 €. **The third session was the one that could have made that a price rather than a coincidence, and the answer was not recorded.** The question was the fifth of the five and it is blank. | [`docs/design/HANDOFF.md`](../design/HANDOFF.md), the open-questions table, and [the session](../sessions/2026-09-30-taller.md) |

## No home but this one

- **Three things sprint 26's patch route found in the editor, which belong to the editor and not
  to the route** (22 October 2026, días 5 and 6; the record is ADR 0051's día 5 amendment).

  ~~**A mark pressed on text that has not been committed marks the document's text, not the typed
  one.**~~ **Fixed on 23 October 2026, sprint 27 día 3** (ADR 0052 §4, David's adjustment 3). The
  commit the blur did is a function now — `commit` in `wireEditing`, reached by the bar through a
  ref, the way the redraw reaches `settleToolbar` — and the mark button calls it before it reads the
  range, so the DOM and the document say the same thing and one set of offsets names the same
  letters in both. A mark on words that were just committed turns *on* rather than asking the
  document, because words that were not in it a moment ago cannot have carried the mark. The walk
  «marca sin volcar» types without committing and asserts the bold **in the DOM with the focus
  still inside the text**, and again once the writing ends. *What follows is the row as it stood.*
  The floating toolbar reads the selection from the DOM and writes the mark into the
  document, and the document does not have the words being typed until the blur commits them. Under
  `swap` the rebuild then threw the typed words away; under `patch` the mark patch rewrites the
  focused text with the document's version. Both routes, since sprint 10; the mark walks never saw
  it because they commit before marking. The fix is the toolbar's: commit first, then mark.

  ~~**`End` does not collapse the selection a mark patch puts back; an arrow does.**~~ **Measured on
  23 October 2026, sprint 27 día 3, and it is not the editor's.** On Linux — CI's own run — `End`
  collapses at the first press. On a Mac the first `End` and the first `Home` do nothing in the
  canvas and the second `End` collapses, while **`Cmd+→`, the Mac's own end-of-line key, collapses at
  the first press**. What the measurement ruled out, in Chromium on the Mac: **the mark**, because a
  selection made with `Home` and seven `Shift+ArrowRight` with no mark at all behaves identically,
  and so does one set by script; **our code**, because `preventDefault` is never called — read at
  the capture, at the bubble and at the frame's own window — and because `removeAllRanges`,
  `addRange`, `setBaseAndExtent`, `collapse`, `extend`, `modify` and `empty`, wrapped on the frame's
  `Selection.prototype`, never ran; **our wiring**, because a brand-new `<h1 contenteditable>`
  appended to the same section behaves the same, as does the real headline with every stylesheet
  disabled and with the section's `tabindex` and `role` removed. The walk in
  `apps/editor/e2e/critical-flows.e2e.test.ts` asserts each platform's own end-of-line key at the
  first press; it was an `it.fails` until CI passed it, which is how the platform split was found.
  *The row as it stood:* «Observed on the día 5 keystroke walk in Chromium; not chased. Whether it
  is the restored `Range`'s direction or the key's handling is the first thing to measure.»

  ~~**Escalating a section is two changes of the document about 200 ms apart** — the section turns
  free, then its rows, measured on the live layout (ADR 0050 §3), are written — and a hand that
  escalates and drags at once measures a box the second step moves. Under `swap` two slow rebuilds
  hid it; under `patch` CI showed it (a drop 22 px high, a bottom-edge resize that never began).
  The walks wait for the canvas to go quiet; the editor still has the gap. Whether escalation
  should measure and write in one step is the question, and it is sprint 27's unless David pulls
  it forward.~~ **Measured on sprint 27 día 5 (24 October 2026) and the premise did not hold** —
  record in ADR 0051's last amendment and ADR 0052's día 5 section. Escalating is one change of the
  document, one patch and one entry of history, and has been since sprint 25 día 2. The symptoms
  were real and their cause was the «Diseñada a mano» bar's 180 ms arrival, which pushes a section
  at the top of the page 44 px down while a too-fast hand is already on it — a walk's hand, not a
  person's — plus the web fonts for a walk that escalates straight after opening. Nothing in the
  editor changed; the walks wait for those two things (`escalated`) and `canvasQuiet` is gone.
  **Left open, named rather than built:** an editor-side answer — a press finishing the arrival
  first — was tried and taken out because it breaks the bottom-edge resize inside the same 180 ms;
  if a real owner ever meets this window, the answer has to keep the press deciding on what was
  drawn and the gesture then following the section.
  **And the device toggle is a third wait the 400 ms covered**: «Ver en móvil» narrows the frame over
  about 290 ms, and sprint 24 día 9's mobile reorder walk read a box in the middle of it — red alone
  on `main`, red in día 5's first full run, now waiting for the phone's width. `ontoThePhone` waits
  for one grid column, which arrives at about 170 ms and 497 px, mid-transition; its walks pass, and
  it is the next one to fail the same way if anything before it gets faster. **Since sprint 28 día 5
  both waits are one, `deviceArrived`**: the target width still for two frames and the transition's
  class gone, before the column.

- **Three visual ideas this sprint measured and turned down, so the next one does not re-propose
  them from scratch** (16 October 2026, sprint 22).

  **A blurred gradient mesh behind the hero.** `filter: blur` is the most expensive thing CSS can
  ask of a phone — a 520px disc repainted sixty times a second — and the landing is the page with
  a cold start to apologise for already. The two drifting discs are radial gradients instead:
  rasterised once, composited after that, and measured at **zero layouts and 0.015s of CPU over
  ten idle seconds**.

  **Scaling a proposal's thumbnail on hover.** Each thumbnail is a live `<iframe>` of a generated
  site; a `transform` on its ancestor makes Chromium re-raster that frame's layer every frame,
  three documents at once, on the screen the dossier calls the most important in the product. The
  card lifts and the preview's edge lights instead, and the e2e pins the frame's transform as
  unchanged through the hover so this cannot come back by accident.

  **A thumbnail that scrolls itself under the pointer**, to show the page continues below the
  cover. David turned it down when it was put to him on 15 October; it would also have needed
  JavaScript driving a live frame, which is the same cost as the row above.

- **Playfair Display's Reserved Font Name travels with a face we have modified, and the decision
  between three exits is David's.** Found 18 October 2026 (sprint 24 día 4), checking a claim before
  building on it.

  **The facts, measured.** `@fontsource/playfair-display` declares four subsets, and the complete
  400-normal face is four files — cyrillic 11.2 KB, latin 21.3, latin-ext 12.0, vietnamese 5.5; the
  package's own `400.css` carries four `@font-face` rules with four `unicode-range`s. We ship the
  latin slice, in woff2. OFL 1.1 defines a «Modified Version» as «any derivative made by adding to,
  **deleting**, or substituting — in part or in whole — any of the components of the Original Version,
  **by changing formats** or by porting the Font Software to a new environment», and §3 says «No
  Modified Version of the Font Software may use the Reserved Font Name(s) **unless explicit written
  permission is granted** by the corresponding Copyright Holder. This restriction only applies to the
  primary font name as presented to the users.» The renderer presents `font-family: 'Playfair
  Display'`. **Inter is unaffected**: its copyright line declares no reserved name.

  **What `packages/publisher/src/fonts.ts` used to claim**, and it was the reason nobody looked:
  «the file is the package's file, unmodified… Shipping it whole is the cheap path *and* the compliant
  one.» The premise is about *our* not modifying the package's file. The licence's test is against the
  Original Version. The comment now carries the measurement instead, and three assertions in
  `packages/publisher/test/fonts.test.ts` pin the facts.

  **The three exits, costed:**

  | | cost |
  |---|---|
  | **Rename** the family we present | `SHIPPABLE_FAMILIES`, the theme stacks, the editor's specimen, **and every stored document whose theme names it first** — so a schema migration and the goldens move. Machines with Playfair installed stop using their own copy. |
  | **Ask for the written permission** §3 provides for | zero bytes; an email to the authors (`github.com/clauseggers/Playfair-Display`) and a wait. The licence names this exit itself. |
  | **Replace it** with a serif that declares no reserved name | fits the direction the gallery is going anyway; costs the `classic-display` pair its current letter. |

  **And the exit that looks obvious is not one.** Shipping «the whole face» — all four subsets per
  weight — costs **+58.9 KB** (107.4 against today's 48.5), which busts the 80 KB bundle budget on its
  own, **and is still a format conversion**, so it does not cure §3 at all. The only unmodified
  Original Version is the upstream TTF, which is not a web format this product uses.

  Whose call: **David's**, and nothing was changed while it waits — dropping the face today would
  break the `classic-display` pair on every site already using it, for a question not yet answered.

- **Opening or closing a side panel moves the page under the person editing it, and how much
  depends on the browser.** Measured 18 October 2026 (sprint 24 día 3) on the section being edited:

  | | macOS Chromium | Linux, on CI |
  |---|---|---|
  | **opening** «Campos» | 0 px | **174 px** |
  | **closing** it, at 1024 | 164 px | — |

  The preview re-flows at the new width: narrower and taller on open, wider and shorter on close,
  and a fixed scroll offset stops meaning the same place. On macOS the browser's own scroll
  anchoring (`overflow-anchor`, left at `auto`) absorbs the open entirely; on CI's Linux it does
  not. **That difference is the finding**: an assertion of «does not move» passed locally and
  failed CI, which is how it was found, and it is the same class of platform difference ADR 0028
  already recorded for typefaces.

  **Two repairs were written and both were deleted, which is why this row exists.** A
  `ResizeObserver` that re-anchored the reading position: once plainly, which the walk passed
  without, and once with the snapshot taken *before* the width change — so the browser's own scroll
  clamp could not overwrite it — plus a second pass on the next frame. **That version measured
  worse on close: 187 px against 164.** The e2e asserts only what holds on both machines: the
  section never leaves the view.

  Whose call: nobody's yet, and it is recorded so the next person sees the numbers instead of
  re-deriving them. If it is worth fixing, the shape that has not been tried is holding the
  *scroll fraction* rather than the anchor across the re-flow, or keeping the panel's width out of
  the preview's layout width altogether. **Whatever is tried has to be measured on both
  platforms**, because one of them hides the problem.

  **Closed on 26 October 2026, sprint 28 día 1 — and the premise above, «the preview re-flows at
  the new width», was not the cause.** Measured with a probe at 1024 × 800 and 1280 × 800, two
  sections («Qué hacemos», in the middle of the page, and «Dónde estamos», two from the end), «Estilo»
  and «Campos», before / open / closed, in the frame's own pixels:

  | | layout width | zoom | viewport (frame px) | greatest scroll | section's top |
  |---|---|---|---|---|---|
  | 1024, end section, before | 752 | 1 | 654 | 1984 | 0 |
  | 1024, end section, «Campos» open | 721 | 0,738 | **909** | **1754** | **166** |
  | 1024, end section, closed | 752 | 1 | 654 | 1984 | **155** |
  | 1024, middle section, any state | 752 / 721 | 1 / 0,738 | 654 / 909 | — | **0 / 0 / 0** |
  | 1280, either section, any state | 1008 / 788 | 1 | 654 | — | **0 / 0 / 0** |

  **The mechanism**: the card is `100 / zoom %` tall so the shrunk card fills the row, which makes the
  frame's viewport taller in the page's pixels when a panel lowers the zoom — 654 → 909 at 1024 —
  and the greatest `scrollTop` shrinks by the same amount, 1984 → 1754. A section at 1895 cannot stay
  at the top of a view whose bottom now meets the page's end, and the browser **clamps** the scroll to
  1754: the 166 (the 164 this row carried) is the clamp, to the pixel. The re-flow (752 → 721, which
  moved the section's offset 25 px) is absorbed by Chromium's own scroll anchoring, as it is at 1280
  and 1600 where a 220 px re-flow with no change of zoom moves **nothing**, open or closed. The 155 on
  closing «Campos» was the same clamped scroll seen afterwards: nothing put it back. Both repairs the
  row named re-anchored across a re-flow that was never the problem, which is why they measured worse.

  **The fix** gives the page exactly the room the viewport gains — `rowHeight × (1 / zoom − 1)` frame
  pixels, `overscrollFor` in `apps/editor/src/editor/overscroll.ts`, drawn as `.rb-overscroll` after
  the last gap in the editor's own grey, never in the published page — and gives it **before the
  browser lays the taller viewport out**: the shell's zoom notice is a layout effect now and the editor
  writes `--rb-overscroll` on the frame's root before it reads anything, because reading the frame
  forces the layout the clamp happens in. The greatest scroll then rises (1984 → 2008) instead of
  falling, nothing clamps, and anchoring does the rest: **0 / 0 / 0 in all twelve measurements**, 155
  → 0 on close. At zoom 1 the room is 0 and the preview ends where the page ends. The walk of sprint
  24 asserts ±8 px (one fine-grid row) on open and on close at 1024, 1280 and 1600, and asserts the
  mechanism first — the room at the end of the page measures what the viewport grew, ±2 px — so a red
  names it. **The first version of that assertion compared the greatest scroll before and after, and
  CI's Linux failed it at 1280 by 15 px with no clamp anywhere**: there the page re-laid out at 788
  comes out 15 px *shorter* than at 1008 (on macOS it comes out 10 px longer), so the greatest scroll
  fell by the re-flow alone. The same platform difference in metrics this row recorded on 18 October,
  measuring the re-flow instead of the clamp. The assertion now reads the room itself.

  **The walk had a flaw of its own, found by sabotaging the fix**: its «settled» poll kept the last
  width between calls, so the first sample after opening a panel matched the one before it and the
  poll was satisfied before the card had changed (the sprint 25 día 8 rule, a poll satisfied by its
  first sample). Sabotaged, it passed «on open» with the viewport still at 654 and failed «on close»
  with the open's own 155. It now waits for the width to be **other** than before the action, then
  for width and frame viewport to hold still — and the sabotaged run fails on open, naming the
  mechanism.

  **What David's adjustment 1 of the sprint 28 plan asked for is a different thing, and stays open
  as his question**: a fixed layout width (the width the window gives the canvas with no panel, the
  zoom alone changing when one opens) would stop a text re-flowing between panel states — the 8 px
  rows of a hand-designed section (ADR 0050) measured at one width and shown at another. Its price,
  measured: the zoom with a panel at 1024 would be **0,707** (today 0,738; his floor 0,6), at 1280
  **0,782** and at 1600 **0,834** where today the page is at 1 with a panel open. **Not built**, by
  his decision on 26 October: día 7 measures the *symptom* — a hand-designed section with «Diseño»
  open at 1280, a two-line text with an element placed just below, close the panel, how far the
  element moves from the text in screen pixels. ≤ 8 px: this stays a row with its three zooms,
  decided apart. More: a defect of ADR 0050, its own PR in the colchón, written as an amendment to
  sprint 24 día 3.

  **Measured on sprint 28 día 7 (26 October 2026): 52 px, and the defect was not the width.** The
  readjustment of sprint 25 día 6 wrote a two-line headline's rows (13 for 7) in the width the open
  panel made; closed, the headline fit one line and the subheadline sat 52 px under it. With the
  panel open, one more letter took the 48 px gap under the headline to 0. David chose, of three
  repairs, to remove the readjustment: `rowSpan` is a minimum and the row grows to its content, in
  the editor as on the published page (ADR 0050, amendment of sprint 28 día 7, with his condition
  that nothing reads «row × 8» verified first). **The fixed layout width stays unbuilt**, and this
  symptom no longer asks for it; its price is kept here for the day another one does — 0,707 at
  1024, 0,782 at 1280, 0,834 at 1600, against today's 0,738 / 1 / 1 with a panel open.

  **Built on 31 October 2026, sprint 31 día 1, and this row is closed** ([ADR 0061](../decisions/0061-the-canvas-lays-out-at-1280-and-scales.md)).
  Another one did ask: a column beside the content (ADR 0060) folds under 1024, and with the layout
  width following the room, an owner at 1280 with «Menú» open would never have seen the column they
  had just chosen. The canvas now lays the page out at **1280**, the width the published page is
  measured at, and scales it to the room, with David's legibility floor of **0,6**: under 768
  available pixels it lays out narrower and the card says «Vista a N px». Measured on the day: 0,79 at
  a 1280 window and 0,616 with a panel, 0,91 and 0,74 at 1440; 1024 with a panel lays out at 887. The
  walks that mixed the page's pixels with the screen's were rewritten (sixteen), and five real defects
  a zoom under 1 had always had were found and fixed — REVIEW, sprint 31 día 1.

  **And on the sprint 28 close (27 October 2026) another one does.** Escalation measures the live
  boxes (ADR 0050 día 2), so a section escalated with a panel open writes the panel's width into its
  rows: at 1280 with «Diseño» open the cover's headline is two lines and gets 13 rows; with the panel
  closed it is one line, and the gap to the subheadline goes from **16 px to 95**. Escalated with the
  panel closed, día 7 measured 52 and 48. Two repairs and their price: the fixed layout width, which
  ends every panel-width measurement in the editor at the price of the three zooms above; or
  escalation measuring at the width with no panel, which closes this door and leaves the canvas
  re-flowing. Whose call: David's — día 7's decision was the readjustment on a commit, not how a
  section is measured when it escalates.

- ~~**Two of the application's own colours clear 4.5:1 by a hair, so any opacity on them fails.**~~
  **Closed on sprint 28 día 3 (26 October 2026), by David's decision of the same day**: brand and
  danger *text* use `--ui-brand-deep` `#105cb1` and the new `--ui-danger-deep` `#b91c1c`; fills,
  borders, outlines and icons keep the bright two. Measured with `packages/tokens`: the deep pair is
  5.34 and 5.58 at 0.90 opacity on a panel, where the bright pair is 4.03 and 4.30.
  `test/chromeContrast.test.ts` asserts that and reads the components so no word goes back to the
  bright pair; three `text-ui-brand` stay, each an icon on its own tint. Found on the way: a chosen
  sector's label was brand blue on its own `#F1F7FE` card at **4.37:1**, under AA for 15 px text,
  since the questionnaire was transcribed from the mockups on 24 September — the same pair the top
  bar's tab was fixed for. axe never saw it because no axe pass selects a sector. It is deep blue now.

  *What follows is the row as it stood.* Measured 17 October 2026 (sprint 23 day 5) against the panel's white: `--ui-brand` `#156fe7` is
  **4.71:1** and `--ui-danger` `#dc2626` is **4.83:1**, both passing; at 0.90 opacity they are 4.03
  and 4.30 and both fail. `--ui-muted` `#5b6b82` has more room at 5.43. This is not a violation —
  a 180ms fade is not a rendered state, and axe only saw it because a test measured mid-animation —
  but it means **the panels' own entrance animation spends its duration below the threshold**, and
  that any future hover or disabled state that reaches for opacity on brand or danger text lands
  under it. Whose call: a design decision about two tokens, so David's. The cheap version is a
  darker brand and danger for *text* only, leaving the fills alone: `#105cb1` already exists as
  `--ui-brand-deep` and measures **6.59:1** on the panel's white (6.14 on the landing's grey, which
  is why sprint 21 day 5 reached for it there), and `#b91c1c` measures **6.47** on white. Both would
  still clear 4.5 at 0.90 opacity, which is the property the current two lack.

- ~~**The landing's «Empezar» is on Lighthouse's list of non-descriptive link texts**, in Spanish.~~
  **Closed on sprint 28 día 3 (26 October 2026)**: David chose «Crear mi web», the same words as the
  questionnaire's last button. One key changed, `landing.start`, which also titles `/empezar`.
  Lighthouse's `link-text` is for the close to confirm (día 8 runs it).

  *What follows is the row as it stood.* Measured 17 October 2026 (sprint 23 day 5): mobile Lighthouse on `/` scores SEO 0.54, and the two
  audits that fail are `is-crawlable` — which is the deliberate `noindex`, not a defect — and
  `link-text`, whose only item is `Empezar` → `/empezar` with `textLang: "es"`. It matters the day
  the page is indexed and not before. Whose call: David's, because it is the copy of the primary
  call to action on the public front door; «Empezar mi web» or an `aria-label` would satisfy it.

- ~~**The field you are typing in moves 7.9px while you filter the sectors.**~~ **Closed on sprint 28
  día 3 (26 October 2026), and 7.9 px was the smallest of it.** Measured first at six sizes with
  «rest»: 0 at 320 × 640 and 390 × 844 (the card is taller than the screen and not centred), 7.9 at
  1280 × 720, 31.9 at 1024 × 768, 97.9 at 1440 × 900 and **159.9 at 768 × 1024**; and «zzz» at
  390 × 844 let the card fit and moved it 5.5. Every sector is now always in the grid and the search
  hides, with `visibility: hidden` and `order`, the ones it leaves out, behind «Otro sector», so the
  grid keeps its full height at every width and every wrap without anyone computing it. 0 at all six,
  in a walk that asserts it with both searches; sabotaged, it fails with the 5.5. The cost, said:
  under a narrow search there is empty room between the cards and «Siguiente».

  *What follows is the row as it stood.* Measured 15 October
  2026 (sprint 22 day 3) at 1280 × 720: typing «rest» into step 2's search takes the grid from
  263px of height to 56, and because `Shell` centres the card vertically, everything above the
  grid rides down with it — **the search field itself goes from y 302.13 to 310.02 under the
  fingers that are typing into it.** Twelve labels become three; empty the field and it goes back.

  **It is not an animation and it is not new.** It is the vertical centring meeting a card that
  legitimately changes height, and it predates every animation this sprint added — measured with
  `document.getAnimations()` reporting zero running in all three states. Found because a sprint 22
  e2e asserted the grid did not move while typing, which is simply false; that assertion now
  checks what the motion budget actually promises (nothing animates) and this row holds what was
  found instead.

  **Why it is a row and not a fix.** The cause is `justifyContent: "center"` in `Shell`, which
  places every one of the five questions and the three sign-in screens. Changing it moves all of
  them, against mockups that draw them centred — a decision about the questionnaire's layout, not
  a correction to make in passing on a day about motion. The cheaper shapes, if it is taken up: a
  `min-height` on the grid that holds the tallest arrangement, or centring the card only when it
  is shorter than the window.

- ~~**Accounts and persistence with Supabase, and charging — deferred, not scheduled.**~~ **This
  row was one row and should have been two, which is exactly what let it sit untouched for a
  sprint.** Split on 4 October 2026, closing sprint 15.

  **Accounts and persistence: done.** [ADR 0034](../decisions/0034-the-account-arrives-at-the-end.md)
  released them without touching the charging decision, and the opening was in ADR 0021's own
  shape: that ADR argued charging at length — a Price object, an invoice template, a DPA, «there is
  no transaction to describe» — and swept accounts in through a **consequence** it never argued.
  Nothing in it claimed accounts had nothing to attach to. The README's «The account, piece by
  piece» says what exists and what does not.

  **Charging: still deferred, and nothing about it moved.**
  [ADR 0021](../decisions/0021-charging-waits-for-a-sellable-product.md), 28 September 2026: it
  waits until the product is judged professionally sellable, the same status ADR 0008 gives hosted
  publishing. The mechanism is decided — Stripe, single payment, Checkout, idempotent webhook,
  three stored states (protocol Part 15) — and the six open questions in
  [`docs/design/billing-questions.md`](../design/billing-questions.md) are not going to direction
  with a deadline; they wait for the same moment. One of the six is ours to raise when that moment
  comes: **once the ZIP is handed over there is nothing to switch off** (ADR 0001), so what a
  refund can even mean has to be decided before the terms of use are written, not after.

  **And one thing ADR 0021 left ambiguous that is still ambiguous:** who declares the product
  «profesionalmente vendible». That ADR says direction; ADR 0031 moved the sibling judgement — Fase
  1's acceptance — to David without saying whether this one moved too. It is a one-line decision
  and ADR 0034 deliberately did not make it.

- **Three decisions are waiting on David, each in its own file rather than in this list**, because
  each needs a number or a choice that is his and not development's:
  [`copias.md`](copias.md) — the free Supabase plan has **zero** backup retention and pauses after a
  week, so protocol Part 16 is not met; three ways out with their prices and nothing executed.
  [`arranque-en-frio.md`](arranque-en-frio.md) — whether to serve the landing as a separate Render
  static site, with the two cold-start measurements that need the deployment.
  [`el-recorrido-de-la-cuenta.md`](el-recorrido-de-la-cuenta.md) — the sixteen-step walk that needs
  a real project, including Google sign-in, which development could not verify. (Thirteen until
  sprint 16 added the photographs; counted again on 9 October 2026 rather than trusted.)

- ~~**The five existing `aria-modal` dialogs still take focus nowhere, trap nothing, return
  nothing and ignore Escape.**~~ **Done, sprint 17 day 1.** All eight now call
  `apps/editor/src/editor/useFocusTrap.ts`, and `apps/editor/test/modalTrap.test.ts` fails if a
  ninth is written without it.

  **The row said five and there were six**, which is worth keeping rather than quietly correcting:
  `PhotosFailedDialog` was committed on 4 October 2026, the same day as the hook, in a different
  commit — so the count was taken before the last dialog existed and was stale by that evening.
  Nobody was wrong at the time. The same slip had the sentence above saying «the four in
  `DownloadGateDialogs`» when there are five. This is the ninth instance of the pattern this file
  names in its own header, and the reason the new test asserts the **total** and not only the
  property: a number in prose has nothing that makes it fail.

- **A trap worth knowing about, found by falling into it on 10 October 2026: deleting a local
  binding called `close` does not fail the typechecker.** `SaveToAccountDialog`'s «Cerrar» button
  read `onClick={close}` against a local `close`; removing that local left the line pointing at
  **`window.close`**, which is typed `() => void`, so `pnpm typecheck` stayed green while the dialog
  stopped closing and its backdrop swallowed every click behind it. The `e2e` walk «escribe en la
  cuenta aunque la sesión empiece con el editor ya abierto» is what caught it, by failing on a
  switch something invisible was intercepting.

  The whole of `src` was then swept for the same shape — a bare `close`, `open`, `focus`, `blur`,
  `print`, `stop`, `scroll`, `confirm`, `alert`, `name`, `status`, `length`, `top`, `parent`, `self`,
  `origin`, `event`, `history`, `location`, `screen` or `closed` passed as a value — and the other
  three hits are destructured props that shadow the global on purpose. **No guard was added**, and
  that is a judgement rather than an omission: telling a legitimate `open` prop from `window.open`
  needs shadowing analysis, and `typescript` 7's npm package no longer ships a compiler API to do it
  with. The habit that catches it is cheaper: when a local binding goes, grep for its bare name.

- **One of sprint 14's four appendix findings is still open.** ~~The four corner handles that are
  drawn, styled and carry no listener at all~~ — **withdrawn in sprint 17 day 2, with the refusal and
  its four reasons in [`docs/design/REVIEW.md`](../design/REVIEW.md)**: a section has no width,
  height or span in the model, the mockup draws them around the selected *element*, grid resizing
  already exists with real buttons in `Colocación`, and wiring them would be the editor's first drag
  interaction with its own ADR. What remains is the six section verbs reachable only by mouse, in a
  `<section>` with a `click` and no `tabindex`, no `role` and no keyboard, with no sections panel in
  the rail: sprint 17's days 3 to 5. The other two were fixed in sprint 15: focus and Escape on the
  new screens, and the sample photograph that left a site permanently undownloadable.

- **axe looked at the editor for the first time on 10 October 2026, and «a11y en verde» never meant
  what it sounded like.** `pnpm test:a11y` has been green since sprint 2, and its project root is
  `packages/renderer` — so what it has been scanning all along is **published pages**. The chrome
  somebody edits with had never been scanned. The pass now lives in the `e2e` project, where there
  is a real `next dev` and a real Chromium, and it runs with a section chosen by the keyboard.

  **39 checks pass and there are no serious or critical violations.** Two things sit below that bar
  and are recorded with their selectors rather than left for the next person to re-find:

  - ~~**`region`, moderate, three nodes:** `.inline-flex`, `.pt-1\.5` and `.gap-3` — editor chrome
    outside any landmark.~~ **Closed on sprint 27 día 6 (25 October 2026)**, ADR 0052 §6: the shell
    has a `<header>`, a `<nav aria-label="Paneles del editor">` and a `<main aria-label="Área de
    edición">`; `region` went from two nodes that morning to **0**, and the axe pass now asserts it
    and every `landmark-*` rule at any impact. The sections were not named, as this row said they
    should not be. The paragraph as it stood: «All page content should be contained by landmarks», and the editor shell
    has no `<main>`. Worth knowing that **the answer is not to name the sections**: that is what
    David's `role="group"` correction refused, and for the right reason. It is the shell that wants
    landmarks, which is a shell change and a design question about what the editor's regions are.
  - **`color-contrast`, serious, one node axe could not measure:** `.rb-sample` — **answered on
    sprint 27 día 6 with the reason, which is a measurement**: over the lightest photograph there can
    be (pure white), the translucent pill's white words measure **8.86:1** at rest and **14.36:1**
    under the pointer, pinned in `chromeContrast.test.ts` from the stylesheet itself (ADR 0052, día 6).
    axe will keep listing the node as one it cannot measure. The paragraph as it stood:
    `.rb-sample`, the «Cambiar esta
    foto» button drawn on top of a photograph. axe cannot measure text over an image, and the
    honest version of the question is what that button does over a photograph nobody has seen yet.
    `packages/renderer`'s harness forces contrast to run and this pass deliberately does not, so
    that one failure cannot appear in two places with two owners.

- **The floating text bar kept half of `role="toolbar"` on 14 October 2026, and the other half is a
  day of its own.** Until that day the bar was `section.appendChild(bar)`, so Tab from a text walked
  every remaining text, the sample badge and the call to action before reaching it — and never did,
  because focus on the badge is focus off the words and the deferred blur closes the bar there,
  correctly. Measured while writing the walk for sprint 20 day 3: «la barra se cerró a las 3
  tabulaciones». **None** of its fourteen controls had been reachable by Tab since sprint 9.

  Sprint 20 day 3 moved the bar beside the words and took its controls out of the tab order, leaving
  the handle as the group's one stop: that is the first half of what the role promises, and it is
  what gives the drag the keyboard equivalent this repository requires. Leaving the controls in the
  order instead would have cost fifteen presses every time somebody Tabs past a paragraph — measured
  too: «el recorrido entero sin tocar el ratón» ran out of its eighty.

  ~~**What is still owed: arrows between the controls, and what they act on.** The arrows are the easy
  half. The hard one is that «B», the colour and the size need the words the person chose, and
  Tab-ing off a text collapses the selection that chose them — which is why this bar was born
  mouse-first and why it cannot be finished in passing. Whoever takes it should decide what a
  keyboard's «selection» is here before writing a single key handler.~~ **Built on 23 October 2026,
  sprint 27 día 4** (PR of `feat/las-flechas-de-la-barra`; the record is ADR 0052's día 4
  measurement). The keyboard's «selection» was decided first, as this row asked: a record taken as
  the focus crosses from the text into the bar — which text, whether it was being written in, and
  the selection as offsets, a caret included — never a `Range`. Then the keys: ← → Inicio Fin
  between the controls, Escape back to the words with the caret where it was, Tab and Alt+F10 from
  the text to the grip, and a press from the keyboard that goes back to the words, writing, and acts
  there. **The struck premise was half wrong**: in Chromium the words stayed selected in the DOM with
  the grip focused; what the record is needed for is the way back, which without it selected the
  whole text and bolded all of it.

  **Two things the day found that this row did not know.** The browser's own Tab from a text
  *being written in* never reached the grip — `focusout` toward it, no `focusin` on it, the focus
  on the body and the bar gone — a second way for the bar to die, gone now that the editor moves the
  focus itself. And the grip's own ← → and `Home`, which nudged and reset the bar since sprint 20,
  are the toolbar's now; ↑ ↓ still nudge, and two presses of the grip bring the bar home. That last
  one is development's reading of ADR 0052 §3 and is written there for David to confirm.

  **Left open:** what the keyboard does inside the colour picker the browser draws for «exacto»,
  which is the platform's and was not walked; and ~~Escape from an exact-pixel field, which does not
  undo what was typed in it, because that field commits on `change`, which a blur fires — read off
  the code, not walked~~ — walked and closed on sprint 28 día 3: red first («120» stayed in the
  field and reached the document), now the bar's Escape puts the field's `defaultValue` back before
  the focus moves, and one «Deshacer» after it reaches the size before, so no entry was added.

- **A finger works on both floating bars, and nobody had tried one.** Sprint 20 day 5, at David's
  asking. A tap on a handle sends its bar to the next corner; a finger drag moves it, exactly as far
  as the finger went, and the text bar keeps the words that were chosen. The line that makes it
  possible is `touch-action: none` on the two handles — without it the finger scrolls the page
  underneath instead of moving the bar — and there are now two walks that would notice if it went.

  Two things they do **not** cover, said rather than implied: a real device (this is Chromium's touch
  emulation through `Input.dispatchTouchEvent`, because `page.touchscreen` only taps), and two
  fingers at once, which nothing in this editor has an answer for.

- ~~**The floating text bar closes, and does nothing, if a section was chosen before the text was.**~~
  **Found and fixed on 23 October 2026, sprint 27 día 3** (PR of `fix/la-barra-que-muere`; the
  record is ADR 0052's día 3 measurement).

  **The cause was never the press: the bar was drawn off the top of what is on screen.** Its place
  was decided against the section it sits in, so «above the words» meant «above them *inside the
  section*» — and the canvas is a scrolling document inside an iframe. Choosing a section focuses
  it, focus scrolls, and the text clicked next can sit a few pixels below the frame's top edge with
  its whole section above it; the place above it is then outside the visible band. Measured at
  1440 × 900: `scrollY` 189, the bar's top at **−31**. A press there lands on the editor's own
  chrome *outside* the frame, so the words lose the focus, the deferred `focusout` closes the bar
  and «B» marks nothing — every one of the four things ruled out below was correctly ruled out,
  because none of them was ever it.

  `toolbarPoint` takes the band of the section that is on screen (`view`, the frame's `scrollY`
  minus the section's own offset, and its `innerHeight`) and decides against that — never above
  the section's own top, which stays the floor as it always was — falling to the visible edge when
  neither side fits; `Editor.tsx` reads the band on every placement, because the
  bar is placed again after every patch and the scroll is not what it was when the bar opened. The
  bar's top is **75** on the same walk now. The walk presses «B» with `page.mouse` at the bar's own
  coordinates rather than `locator.click()`, which would scroll the thing it is measuring into view
  and pass over a bar nobody could have pressed.

  **Two things this leaves untried, both the same question from a different side.** Scrolling the
  canvas *while* the bar is open moves the band under a bar that is already placed — nothing
  re-places it until the next patch. And the **section's own cluster of verbs** is placed by
  `cornerPoint` at a corner of its section, with no band at all: a section taller than the frame
  can have its top-right corner off screen. Nobody has reported it, and `select()` focuses the
  section — which scrolls it into view — so the corner is usually on screen by the time the verbs
  are drawn; it is the same arithmetic waiting for the same correction, and `clampToHost` is where
  it would go.

  **Both closed on 26 October 2026, sprint 28 día 2** (PR of `fix/el-cromo-sigue-a-la-vista`;
  REVIEW's sprint 28 día 2 has the account). Measured first, at 1440 × 900: the words scrolled by
  the wheel to twelve pixels under the frame's upper edge left the bar at **−34** — the defect above
  reached by the wheel instead of by focus — and the cover's cluster sat at **−192** with the cover's
  lower four hundred pixels in front of the person. It was not a section taller than the frame that
  did it, only a section whose top had been scrolled off, which is any section. `clampToHost` is
  where it went: `Bounds` carries the band like `ToolbarGeometry` does, the corners, the arrows and
  the drag answer inside it, and one passive scroll listener on the frame's window — coalesced by
  `requestAnimationFrame`, writing only when the place changed — puts the cluster and the open bar
  against the band that is current. The hand's displacement is clamped, never overwritten: scrolled
  back, the cluster is where the hand put it. The stylesheet's corner stays the default for a cluster
  nobody moved whose corner is on screen, so `style.left === ""` keeps meaning «never moved».

  *What follows is the row as it stood.* Found on 15 October 2026 while writing sprint 20's touch
  walk, which is the only reason anybody
  chained those two gestures in one page. Measured, reproduced, and **not fixed** — it is not that
  sprint's subject and the cause is not found.

  The sequence, every step with an ordinary mouse:

  1. Click a section (its verbs appear).
  2. Click a text in **another** section: the floating text bar opens, correctly, above the words.
  3. Press any button on that bar — «B», the colour, the handle, anything.

  On the `mousedown`, focus leaves the text for the document's `body`, the deferred blur then closes
  the bar, and the press does nothing: **«B» applies no bold and the bar vanishes under the
  pointer.** Without step 1 the same press keeps the focus on the text and works, which is why no
  walk had seen it: every walk that drives this bar clicks the text first.

  What was measured, and what it rules out:

  - **Not the handle and not sprint 20.** «B» fails identically, and so does the whole sequence
    against `apps/editor/src/questionnaire/Editor.tsx` as it stood **before** day 3 moved the bar
    (checked out at that commit and run).
  - **Not touch.** It reproduces with `page.mouse` alone; the finger was only how it was found.
  - **Not a rebuilt bar.** The element pressed is the same node that was opened — tagged with a
    `data-` attribute after opening and still carrying it at the press — and there is exactly one.
  - The bar's own delegated `mousedown` → `preventDefault()` on anything inside a `button` is the
    thing that should hold the focus, and it is present, duck-typed and matching. Why it does not
    hold in this sequence is the open question.

  Whoever takes it: the walk to write first is the three clicks above asserting the focus stays on
  the text, because that fails today in one line.

- **`let page` at module scope in the e2e file means a walk can poll the wrong tab and still
  compile.** Found on sprint 17 day 5: an assertion written as `focus(page)` inside a walk whose
  own tab is called `studio` typechecked cleanly, because line 323 declares a `let page: Page` that
  a different describe owns. It would have measured a tab that walk never opened.

  Caught by reading the walk, not by `tsc`, and there is nothing a type can do about it: both are
  `Page`. The habit that catches it is naming — a walk that calls its tab something other than
  `page` should be read for `page` before it is trusted — and the alternative, renaming the
  module-level one, is a change across every describe that uses it and is not this sprint's.

- **Under `swap`, a verb that changes how many sections a page has produces two documents, and the
  first one is discarded.** Found on sprint 17 day 4 and worth keeping, because it is the kind of thing that
  explains a future bug in one line. An edit changes `html`, so the live frame's `srcDoc` is replaced
  and that document is wired; if it also changes the **count**, `chromeKey` changes too — it is one
  character per section — so the buffered swap opens, parses a second document in the other frame,
  wires that, and promotes it. Moving a section changes neither the count nor any section's `source`,
  so it never swaps.

  The practical consequence, while it lasted: **anything that remembered something across a rebuild
  had to survive two wirings, and «the live frame's document» was not a test for «this one will
  stay».** Measured during the duplicate as `isLive=true buffered=1 frames=2`; the test that worked
  was the absence of an `iframe[data-buffered]`, asked of the DOM rather than of the buffer state,
  which a closure can be a render behind.

  **Closed on sprint 27 día 1 with the route.** The same verb is one structural patch on the one
  document and the selection is settled from the redraw, so there is nothing to survive and
  `data-rb-wired` on the document is the one guard (ADR 0051, día 2 amendment). The row stays
  because it explains the shape of four refs that are still in `Editor.tsx` — `focusTarget`,
  `pendingReturn`, `keepChosenFocus`, `keepWriting` — which hold **names** rather than nodes for
  exactly this reason.

- **A realm trap this repository has now fallen into three times, and had already written up twice.**
  A handler registered on the preview frame's document still runs in the **parent window's realm**,
  and the frame has its own: an element from inside it is not `instanceof` this window's
  `HTMLElement`. Measured in Chromium on 10 October 2026 — `false` from the parent, `true` against
  the frame's own constructor.

  Two notes in `wireEditing` already said so, two screens above where the third instance was being
  written. Sprint 17 day 3 added one (fixed before it shipped: it made `keepsItsOwnUndo` answer
  `false` for everything, so an arrow pressed mid-word moved the keyboard to another section, and
  the `e2e` walk «escribir gana» caught it) and **found one that had been dead since it was written**:
  the composition menu's outside-click guard tested `target instanceof Element`, so its early return
  never happened. Nothing depended on it, measured by running the full `e2e` with the guard working.

  **A diagnosis retracted, 12 October 2026 (sprint 18 day 1), and left here because the retraction
  is the lesson.** A walk failed three runs out of three with «Failed to execute 'getComputedStyle'
  on 'Window': parameter 1 is not of type 'Element'», and the first thing written down — here, in
  this entry — was «the realm trap, a fourth time». It was not. Measured with a probe in the walk:
  after a palette is picked the frame's `srcDoc` is replaced (under `swap`; under `patch` the page's
  sheet is rewritten in place and the document stays), and for one sample in two the live
  `contentDocument` is a document whose **`documentElement` is `null`**. `getComputedStyle(null)`
  throws that message; Chromium accepts a cross-realm element without complaint; and `expect.poll`
  does not retry when the sampled function throws — it fails with the thrown message. The fix is
  a `null` check that returns «no page» so the poll keeps polling. A trap that bit one run in four
  was never a realm, because a realm does not change between runs; that is the test the first
  diagnosis failed and the one to apply next time this message appears.

  **No lint rule exists for this** and the shape is hard to catch generically — `instanceof` is
  correct everywhere else in the application. What catches it is the habit: a handler that touches
  the frame describes what it finds by shape, and `FocusedElement` is a plain object for this exact
  reason.

- **The preview's `overflow-x: clip` can show a tidier page than the one that gets published, and
  the number came out of withdrawing the handles.** That rule was added in sprint 8 because the
  corner handles bled 4px past a full-bleed section; with them gone the walk «no dibuja tiradores en
  las esquinas, y el lienzo sigue sin desplazarse» was run once with the line deleted and **passed**,
  so nothing else in the chrome bleeds. It was kept as a guard for the next piece of chrome drawn
  past an edge — and that keeps a side effect nobody chose: a `clip` on the iframe's `html, body`
  also clips the **owner's own** content, so a page that will scroll sideways once published can
  look contained in the editor. `OverflowDialog` still reports it correctly, because `measureOverflow`
  builds its own frame; what is unresolved is whether the preview should ever look calmer than the
  page. Not sprint 17's: it touches what the preview promises, which is a design question and not a
  rule.
- ~~One catalog section still missing of the dossier's nine: «Quién soy / El equipo».~~ **Done**,
  29 September 2026: sprint 7 day 6 built `packages/catalog/src/team.ts`. The catalogue is 9 of 9.
  This was the one section with no evidence behind it — no session asked for it, it closed the
  catalogue rather than answering anybody's own words — and that stays true of it going forward:
  nothing here claims a usability finding it does not have.
- ~~The third session is unblocked, unscheduled, and five decisions are waiting on it.~~ **It ran
  on 30 September 2026**, sector `taller`, against an editor with sprint 9 complete:
  [`docs/sessions/2026-09-30-taller.md`](../sessions/2026-09-30-taller.md). Of the five decisions
  its own script named, **two moved, two came back unanswered, and one could not be asked:**
  - **ADR 0024 — moved.** Formatting survived the texts being fixed. The wait is over; see the row
    above for what it was authorised on, which is not a condition met at the letter.
  - **ADR 0022 — moved, and it holds.** He found «Convertir esta sección en página» unprompted, which
    is the first evidence that decision has ever had. The `+` is still not needed.
  - **ADR 0023 — unanswered.** The threshold question is asked only of somebody who ends with three
    pages, and **the page count is not recorded**. Still «a judgement with no evidence behind it».
  - **#51 — could not be asked.** The question is for a hostelero and this owner runs a taller. The
    issue stays closed with no evidence from the session that was supposed to test it, and the next
    hostelería session still owes it.
  - **Phase 1 — a second timing, and not the missing clause.** Six minutes to the ZIP, one and a
    half to the end of the questionnaire. See "What phase 1 is still waiting on" below.
  **And one thing the script could not have asked for**: it was the first session against the design
  tools, and the switch finding is its own row above.
- **The observation table came back blank for the third time, and so did the owner's own words.**
  The script calls that table «the point of this session», because the editor is where most of the
  clock goes and it has never had a direct observation behind it. Three sessions, three blank
  tables. **This one also has no verbatim quote for any of the five closing questions** — the first
  two quote all five — which is what limits the ADR 0024 comparison to a quote against a summary,
  and what left ADR 0009 with a reported «sí» instead of the owner's vocabulary. Nothing in the
  product causes this and nothing in the product fixes it: it is how the sessions are recorded.
  ~~**A fourth session should fix the recording before it adds anything else**, and the cheapest
  version of that is the script's own list filled in as it happens plus the five answers written
  down word for word. Whose call: direction's, as scheduling and facilitation always were.~~
  **Closed 2 October 2026, and not by being fixed —
  [ADR 0031](../decisions/0031-usability-is-judged-by-david-and-the-sessions-are-cancelled.md)
  cancels the sessions.** The table will never be filled. It is left struck rather than deleted
  because it is the clearest statement in this file of what three sessions failed to produce, and
  because the ADR's own «what is lost» section cites it: the editor is where most of the clock goes
  and it has never had a direct observation behind it, and now it never will.
- ~~**There is no keyboard undo, and seven places in this repository say there is.**~~ **Written on
  2 October 2026, sprint 12 day 3**, which is the half David chose of the two this row named.
  `Meta+Z` and `Control+Z` undo; `Meta+Shift+Z`, `Control+Shift+Z` and `Control+Y` redo. Not
  `Meta+Y`, which means something else on macOS in enough applications that claiming it would be
  taking a key this editor has no business taking, and nothing carrying Alt.
  **The rule that makes it safe is the half that matters**, and it was David's condition for writing
  it at all: nothing fires while the focus is in a `contentEditable`, an `<input>` or a `<textarea>`,
  where `Meta+Z` is the browser undoing the letters being typed right now. Two listeners, not one —
  a key pressed over the canvas is dispatched in the `<iframe>`'s own document and never reaches the
  editor's.
  **One limit, measured rather than left to be found:** undoing re-renders the canvas, which
  replaces the frame's document and the listener on it, so a second press sent with **no** gap is
  lost; with 400ms between them none is. Two deliberate presses are fine and holding the keys down
  may not be. Its own row is above. *What follows is the row as it stood.*
- **There is no keyboard undo, and seven places in this repository say there is.** Found by walking
  the editor on **sprint 9 day 1**, and not caused by that day's work — it has been true for as long
  as the editor has existed. `Meta+Z`, `Control+Z` and `Meta+Shift+Z` were each pressed against a
  real change, and **none of them did anything**, while the «Deshacer» button undid it correctly on
  the same state. There is no key handler in `apps/editor/src` at all: no `metaKey`, no `ctrlKey`,
  no `key === "z"`. Meanwhile [ADR 0022](../decisions/0022-a-page-is-born-by-converting-a-section.md)
  writes «deshacer» as a feature and not only as Ctrl+Z», `packages/schema/src/conversion.ts` repeats
  that sentence, `Editor.tsx` and `PagesPanel.tsx` each explain a behaviour in terms of it, and a
  test name, a test comment and an e2e comment all name it. **Either the shortcut is written or the
  seven claims are corrected**; what cannot stand is the repository describing an affordance the
  product does not have — which is the exact failure `CLAUDE.md` already records once, about the
  note that said `test:a11y` did not exist. Whose call: adding the binding is a small feature and
  direction's to schedule; correcting the prose is a one-PR chore.
- ~~**The minimum SEO: a published page's `<head>` carries no `description` and no Open Graph.**~~
  **Built 2 October 2026, sprint 12 days 5 and 6, under [ADR 0029](../decisions/0029-what-a-published-page-says-about-itself.md).**
  `description` and `og:title` on every page; `og:description` whenever there is a sentence;
  `og:image` and `og:url` only with an origin the owner typed, because a relative `og:image` is
  refused by every scraper and a ZIP does not know what domain it will be opened under. **The
  description is derived, not copied** — `siteDescription` starts empty and the renderer falls back
  to the cover's subheadline, so there is nothing to keep in step and no second sentence to go
  stale. `og:image` additionally refuses a `data:` URI, an SVG and the catalog's grey marker, and a
  publisher test proves the path it names **is a file in the bundle**. The corpus gained
  `enlace-compartido`, the first fixture with a bitmap, because every other asset is an SVG and so
  nothing proved the tag was ever emitted at all. What is **not** done is a preview image for a site
  with no domain yet: that is the honest half, and the `Compartir` panel says so.
  *What follows is the row as it stood, kept because the costing in it is what the work was planned
  from.*
- **The minimum SEO: a published page's `<head>` carries no `description` and no Open Graph.**
  Measured on the corpus closing sprint 11 — `pageToHtml` emits exactly `charset`, `viewport`,
  `<title>` and the inlined `<style>`, and nothing else. So a site shared on WhatsApp or Facebook,
  which is how a neighbourhood business is actually passed around, previews with no summary and no
  image. **Named in the sprint 11 plan as «el último punto de código de la fase 2» and it has no ADR
  yet**, which is the first thing it needs: a description has to come from somewhere the owner
  controls, and the obvious candidate — the cover's subheadline — is a sentence written to be read on
  the page rather than in a search result. Whose call: the copy question is direction's; emitting the
  tags once that is settled is a day.
- ~~**«Tipografías propias» — letting the owner choose a typeface — is still unbuilt, and now unblocked.**~~
  ADR 0028 put it after option A in as many words («Not «tipografías propias». Letting the owner pick a
  typeface comes after A, never before, and is its own decision»), and A shipped on 1 October 2026. So
  the reason it was refused — that offering a typeface while fonts fall back promises a letterform the
  visitor may never receive — no longer holds for the two faces this product ships. It does still hold
  for any other face: an owner picking Bodoni gets whatever their visitor's machine has, because
  nothing ships Bodoni. **That is the decision it needs**: whether «choose a typeface» means a third
  shipped pair, or a free field with the fallback honestly described. Recorded here rather than inside
  the resolved row above, where it was a clause nobody would find.

  **Half of this was answered on 2 October 2026 and this row did not hear about it for two sprints.**
  [ADR 0032](../decisions/0032-typography-per-element-with-the-faces-that-travel.md) decided the
  per-element choice — «Titular» and «Texto», the two faces the ZIP already carries — and built it in
  sprint 13. What is left is narrower than the sentence above: **a free field, and a third shipped
  pair.** And the free field is no longer a question with two answers, because ADR 0032 §2 made it
  **unexpressible**: `fontFamily` is the one style property with no exact arm, in the type as well as
  at runtime, so there is no shape a typed family could take. So the decision this row asks for is
  only «a third shipped pair?», which is ADR 0028's territory and costs bytes in every client's ZIP.
  `docs/document-rules.md` is the current authority and has said so since sprint 13's closeout.

  **Closed on 19 October 2026, sprint 24 — and the answer to «a third shipped pair?» turned out to be
  «eight shipped families, chosen by name».**

  David asked for «la fuente de letra exacta para la página y/o cualquier texto» and chose, among
  three ways of answering it, **a gallery of faces we send**
  ([ADR 0046](../decisions/0046-the-gallery-ships-the-faces-so-the-letter-can-be-named.md)). So the
  question this row had been holding — a third pair, or a free field — is answered by neither: the
  faces travel, so the family can be **named**, and the free field stays unexpressible exactly as ADR
  0032 §2 left it. Eight families, four filters read from each package's own `metadata.json`, two
  separate choices (headings and text), a specimen drawn in the very file the ZIP will carry, and the
  weight budget split in two with both numbers measured. The row's own premise — «an owner picking
  Bodoni gets whatever their visitor's machine has» — is still true and is still why the gallery is
  closed.

  **And the sentence this row carried about Playfair Display was wrong, which is how the day started.**
  It said shipping `@fontsource`'s file untouched made the reserved name compliant. The licence's test
  is against the **Original Version**, and the latin slice in woff2 is a Modified Version twice over
  ([ADR 0045](../decisions/0045-the-serif-this-product-ships-reserves-no-name.md)): the family is gone,
  EB Garamond took its place, and migration `0012` moved the documents that already named it.

  **And on sprint 29 (27–28 October 2026) the premise moved again**: forty families
  ([ADR 0055](../decisions/0055-the-gallery-is-navigated-one-table-and-each-familys-substitute.md)), and the owner's own
  font — uploaded, inspected, declared and shipped in the ZIP beside the page, travelling with the
  account ([ADR 0056](../decisions/0056-an-own-font-travels-like-a-photograph.md)). «Whatever the
  visitor's machine has» is now true only of a stack whose first family nobody sends.
- ~~**A second undo pressed immediately after the first can be lost, while the canvas re-renders.**
  Found by measuring the shortcut that sprint 12 day 3 built, not by supposing: undoing replaces the
  canvas `<iframe>`'s document, and with it the `keydown` listener `wireInteractions` installs on
  load. Between the new document existing and that listener arriving, a keystroke reaches neither
  document. **At machine speed a press sent with no gap is dropped; with 400ms between them none
  is**, so a person pressing twice deliberately is unaffected and a person holding the keys down may
  not be. The e2e test clicks the canvas between presses rather than sleeping, and says why. The fix
  is not another listener — it is the canvas not losing its document on every step, which is a
  bigger change than the shortcut was and has nobody waiting on it.~~

  **Closed on 3 October 2026, sprint 14 day 7 — re-measured, gone, and it was fixed a sprint before
  anybody connected the two.**

  Re-measured because this row predated sprint 13 day 7, which changed the one thing it names: the
  frame's `keydown` listener now installs when the document is **parsed**, not when it has **loaded**.
  **Five gapless presses, five undos, every time** — at 0ms between them, and again with 600ms of
  latency on every font request to widen the old window as far as it goes.

  **And the cause is established rather than assumed, by putting the old world back.** Four runs:

  | Parse-time wiring | `load` slowed | Presses landed |
  |---|---|---|
  | on | no | 5 of 5 |
  | on | yes (600ms) | 5 of 5 |
  | **off** | no | 5 of 5 |
  | **off** | **yes** | the *typing* was lost — five edits landed as two |

  Neither condition alone reproduces it; both together do. So the row's own diagnosis was right and
  its proposed fix was not needed: «the canvas not losing its document on every step» would have
  worked, and attaching the listener earlier was enough.

  **This row and the `e2e` flake row above it were one defect seen from two ends**, and nothing said
  so at the time: that one measured a lost *click* in the window, this one a lost *keystroke*. The
  fix for the first closed the second a sprint before anybody looked. The guard is now an `e2e` test
  that types five edits and presses five times with the window held as wide as it will go — and its
  first assertion is that the typing arrived at all, because that is what fails first.
- **An `e2e` flake, observed once and written down rather than waved past.** On 4 October 2026,
  sprint 15 day 7, the full suite failed on **«sprint 14 día 5 — el panel de listas → reorders the
  fichas, and the canvas follows»**. It passed in isolation and passed on the very next full run,
  88 of 88, with nothing changed in between — so it is **intermittent and not a regression**, and
  the day's own changes could not be the cause: they are in `Variants.tsx`'s bank-photograph fetch,
  which did nothing at all while `packages/photobank/bank` held zero photographs — true on that
  date; `restaurante-bar` filled on 8 October.
  **Measured on 5 October 2026, which is what this row was missing** — though not for this test,
  so it is a candidate cause rather than a diagnosis. CI failed the *sprint-7* gallery reorder the
  same way, and the measurement that came out of it is this: after a section is inserted, its text
  is **visible for about 14 milliseconds before `wireEditing` makes it `contenteditable`**, and a
  click inside that window is lost. Both failing tests are reorders that depend on an earlier edit
  having landed, so a lost edit surfaces as «the order is wrong» three steps later. What is still
  unproven is that this is the cause here: **10× CPU throttling did not reproduce either failure
  locally.** The sprint-7 test now waits for the real signals and asserts each edit where it
  happens, so if it recurs the message will name its own cause; this row's test does not, and
  doing the same to it is the obvious next step if it fails again. Recorded now because a flake
  seen once and not written down is a flake that gets blamed on the next sprint's work — which is
  exactly what happened to the two rows above, and they turned out to be one defect.

- ~~**The fields panel's own `<input>` is not anchored; an edit from it still falls back to the
  diff.**~~ **Built 1 October 2026, sprint 12 day 3.** The capture ADR 0027 §4b describes now runs
  on the panel's box too, through `fieldEditFor` — which is a second measurement rather than a reuse
  of the canvas's, because **`getTargetRanges()` returns an empty list for an `<input>`**: its value
  is not in the DOM, so there are no nodes to measure a range against. What an input reports instead
  is `selectionStart`/`selectionEnd`, already in the document's own coordinates. The two call sites
  share the input-type table and nothing else. Proved in a browser on the exact case the diff was
  measured getting wrong: «pan y pan y aceite» with the second «pan y » deleted **from the panel**,
  and the bold still on the first «pan». *What follows is the row as it stood.* ADR 0027 §4b's `beforeinput` capture lives in the canvas's `wireEditing`; the panel
  commits through the same `setElementText` chokepoint but without ever watching the keystroke
  happen, so a mark on a field edited from the panel moves by `textEditBetween`'s guess — the
  mechanism day 1 measured losing a mark whose own word was never touched. Named in sprint 11
  day 2's own cut line and not built: the panel's `<input>` is a real DOM element with its own
  `selectionStart`/`selectionEnd`, so the capture needs the same range-to-offset arithmetic
  `textEdits.ts` already carries, wired to a different event source. Small, and nobody has
  marked a word from inside the fields panel yet to hit it.
- ~~**A list item's optional slots cannot be reached.**~~ **Built 2 October 2026, sprint 12 days 1
  and 2, closing [#133](https://github.com/dnarram/retorika-builder/issues/133).** It was costed
  here as «either extending `SlotAddress` to name an item, or a second panel; neither is small», and
  it was the first of the two: `SlotAddress` gained an optional line address — the line named by
  its **id**, never its position, because a position read across a `moveItem` or a `removeItem`
  would quietly come to mean a different line. No migration, and that was checked rather than
  assumed: `SlotAddress` is an addressing type and is stored in no document.
  **Exactly two slots were unreachable and they were the only two** — `SERVICES_ITEM_SLOTS` and
  `PRICES_ITEM_SLOTS`, both `description`, both `0..1`. Every other item slot is `min: 1`, so it
  exists in a new line and the canvas already reached it. The panel now lists **every** editable slot
  of every line, which is what `INV_1` asks of a simple view; showing only the two that happened to
  be optional would have been a rule nobody could state. A line's group is headed by its own words —
  «Ensaladilla», not «Línea 7» — derived from the line rather than copied into it.
  *What follows is the row as it stood, kept because its costing is what the work was planned from.*
- **A list item's optional slots cannot be reached.** The fields panel is explicit that "a list
  holds items rather than a value", so its rows are the section's slots and never an item's. A
  card's `description` in «Qué hago» has been `0..1` and unreachable since sprint 1, and a price
  line's is the same. It has not bitten because the questionnaire fills the cards it generates,
  and because a carta line reads perfectly as a name and a price. The fix is either extending
  `SlotAddress` to name an item, or a second panel; neither is small.
- **The three findings of sprint 4 that nobody has acted on**, all of them measured rather than
  supposed, and each one already written up where it belongs:
  - Whether a hostelería owner recognises «Precios» in the menu ([#51](https://github.com/dnarram/retorika-builder/issues/51)). The question is written out, word for word, in [`docs/sessions/guion-tercera-sesion.md`](../sessions/guion-tercera-sesion.md) — and **it still has not been asked.** #51 closed on 28 September saying the search field is what holds the name, and asked for the next session to show the menu and ask; the third session's owner runs a taller, so it could not be put. Two hosteleros out of two asked for «la carta» and neither has been shown the menu. ~~**It needs a hostelería session, not just any session.**~~ **And that is now unsatisfiable, said plainly on 4 October 2026: [ADR 0031](../decisions/0031-usability-is-judged-by-david-and-the-sessions-are-cancelled.md) cancelled every session, so this row asks for an instrument that no longer exists.** It is the one row the header's claim about re-pointing all fourteen missed, because what it needs is not a session in general but a *hostelero* — and ADR 0031 names precisely this class of question as what judgement cannot substitute for: it is about what a word means to somebody who is not you. So it stays open with no method, like the other three the ADR lists, rather than being quietly re-pointed at a judgement that cannot answer it.
  - Whether two adjacent sections of the same preset should read as one (the 172px row above).
  - ~~The editor's top bar naming the variant where mockup 08 names the business.~~ **Done**,
    28 September 2026: direction settled it and the bar shows the business name
    ([`REVIEW.md`](../design/REVIEW.md), "Resolved"). Struck on sprint 7 day 1, having outlived the
    code by a sprint and a half.
- **One of the five critical Playwright flows is not written yet.** *Cambio de paleta* joined on
  sprint 4 day 3, once day 2 gave `Estilo` a live panel to drive it — CI now covers four of the
  five. *Pago de prueba y publicación* is on hold with no plan (ADR 0008) — there is no payment
  flow and no publish target, so writing it would test code that does not exist. Named in the doc
  comment at the top of `apps/editor/e2e/critical-flows.e2e.test.ts`, which is where it belongs
  when it arrives.
- **Filling a destination by hand is done** (sprint 3, day 4) — and **the code disagreed with this
  line until 4 October 2026, when the sprint-14 planning sweep found the two and read the code to see
  which was right.** `apps/editor/src/app/api/download/route.ts` said «Filling a destination in by
  hand does not exist yet; when it does, this is the rule it has to satisfy». It does exist:
  `FieldsPanel.tsx` draws the box, labelled «A dónde lleva», and routes it through `fillSlot`. The
  rule the comment names is live and the sentence was a sprint behind; the comment is corrected and
  this row stands. Listed here only so that the
  entry which sat in the old planning file as "pending" is visibly closed rather than lost.

---

## What phase 1 is still waiting on

> **The material for the acceptance ADR is written: [`fase-1-lo-que-prometimos.md`](fase-1-lo-que-prometimos.md)**
> (11 October 2026, sprint 17 day 6). It holds the nine things the protocol promised with where each
> one lives and what proves it, the measurements below, the three gaps that touch phase 1 with their
> sources, and five questions for David — and **no judgement**, because ADR 0031 made the judgement
> his written one. What is left here is the measurement, which is where it has always been.

The acceptance criterion **has been measured twice**, and both came in under ten minutes:

| Session | To the end of the questionnaire | To the ZIP |
|---|---|---|
| Conchi, 27 September 2026 | 2 minutes | **8 minutes** |
| A taller, 30 September 2026 | 1 minute 30 seconds | **6 minutes** |

Sources: `docs/sessions/2026-09-27-conchi.md` and `docs/sessions/2026-09-30-taller.md`, with the
Fase 1 note in `docs/protocolo.md`.

**The second measurement does not add the clause the first one carried.** The criterion is «sin
explicación previa y sin ayuda»; Conchi's write-up evidences that («El cliente no hizo preguntas y
usó correctamente la app») and the third session's does not — nothing records whether he asked
questions or needed help. So there are two timings and still **one** session's worth of
unaided-use evidence. The criterion also says «se cronometra **y se observa**», and the observation
table is blank for all three.

~~**Declaring phase 1 accepted is direction's, not development's.**~~ **Corrected 4 October 2026: [ADR 0031](../decisions/0031-usability-is-judged-by-david-and-the-sessions-are-cancelled.md) made it David's written judgement**, and the `README` has said so since the day that ADR was signed while this section went on saying the older thing.** Both sessions that produced a
number also said they would not publish the result as it stands — three owners out of three have
now said that, for three different sets of reasons. Every one of those facts is in its write-up.
What is recorded here is the measurement.

---

## What an image has to satisfy before it can enter the photo bank

Written on 29 September 2026, sprint 6 day 1, **before** the schema that enforces it, so that
licences can be checked with direction before any image is sourced. Every line comes from
[ADR 0011](../decisions/0011-sample-photos-per-sector.md); nothing here is new policy. The Zod
schema in `packages/photobank/src/schema.ts` refuses a file that breaks any of the checkable ones,
so these are not a checklist someone has to remember — they are a build failure.

**The licence is the part that cannot be fixed later.**

- **Commercial use allowed, *and* our clients may publish it.** A sample photo travels inside the
  client's ZIP and they put it on their own domain. A licence that covers only Retorika's own use
  fails the test, however generous it looks.
- **Never from a bank whose terms forbid compiling its photos into a similar service, or using
  them in digital templates.** ADR 0011 names two by name for exactly this: **Unsplash and
  Unsplash+ are both excluded.**
- **Preferably generated with a free generative-AI tool whose terms allow commercial use** — and
  the terms re-read for **the exact tool and the exact plan**. Free tiers routinely carry different
  terms from paid ones, and the plan is part of the answer.
- **The date the terms were read is recorded.** Terms change; the record keeps the version we
  relied on.

**What may not be in the picture.**

- **No recognisable person.** No face, and no tattoo or other feature that identifies somebody.
- **No brand, logo or lettering** — including the garbled pseudo-text generative tools draw on
  signs, labels and menus, which is the one people miss.
- **No visible artefacts:** extra fingers, warped tools, impossible objects.
- **Plausible for a small business in Spain.**

**The file.**

- **WebP**, longest side **1600 px**, quality around **75**, with EXIF and XMP removed — the origin
  belongs in the record, not in the file.
- **At least 1344 × 896, both numbers** (ADR 0035, 9 October 2026): the full-width cover box at a
  1440 px window on the default scale. This list went on saying only «longest side 1600 px» for
  four days after that ADR, found on 13 October 2026 when the intake tool was written against it.
  The nine of `restaurante-bar` are exempt by id, and `bank.test.ts` fails from **1 December 2026**
  while any of them is in the bank (moved from 1 November by ADR 0035's amendment of 23 October
  2026, David's, as a reserve while the regenerated nine were still being produced).
- **Since 13 October 2026 the circuit is a tool**: `pnpm photos:intake` writes the draft from the
  PNG's own XMP and `pnpm photos:approve` is the `git mv` — `packages/photobank/README.md`.
- **At most 200 KB.** Two separate checks, and worth stating separately because the first version of
  this note fused them: the file must weigh **exactly what its record declares**, and it must
  **not exceed 200 KB**. A record that misstates its own size is wrong even when it is small.

**What is recorded with each one** (`packages/photobank/bank/<sector>.json`):

- `id`, `sector`, `file`, `width`, `height`, `bytes`.
- **`alt`, in Spanish, describing what is really in the photograph** — it is a text that reaches a
  published page, so it is reviewed like any bank text.
- `origin`: the tool and model, the date, and **the prompt**.
- `licence`: name, URL, the date the terms were read, `commercialUse`, `clientsMayPublish`.
- `review`: who approved it and when. **A person, never the tool that made it.**

**How many.** ADR 0011 asks for **at least eight per sector**. Its stated reason was «so the three
variants do not repeat themselves», and that reason did not hold — the repetition came from three
independent draws, not from the bank's size, and ADR 0036 is what fixed it. Sprint 6 takes **three
to five for `restaurante-bar`** as the first real test of the path — it is the sector of both
usability sessions. A sector holds either none or at least eight, and the bank's tests say so.

**What the floor does buy, stated exactly, because it is easy to overclaim twice in a row:** a
sector with fewer than three photographs cannot show three different cards whatever the draw does,
because there is no third photograph to find. Eight is far above three, so the floor is a margin
rather than the mechanism.

### What the first filled sector left open — 8 October 2026

`restaurante-bar` was approved with nine photographs, the first sector with any. Two things were
measured on the way and neither is fixed, both deliberately out of that pull request's one concern.

**1. ~~«At least eight» does not stop the three cards repeating, and that was its stated
reason.~~ Fixed, sprint 17 day 2.** Measured with the nine approved: two of the three variant cards
showed the same photograph for **39.4% of business names** (787 of 2000, re-measured on 10 October
2026 before the change and reproducing the figure exactly). It was never a bad hash — about 31% is
the floor a perfect one gives with nine — it was that the three cards were three independent hashes
of three seeds rather than one draw without replacement. A larger bank makes it rarer and never
impossible, so raising the minimum was never the fix.

[ADR 0036](../decisions/0036-the-three-cards-pick-their-photographs-together.md) is the decision and
`avoid` is the mechanism: `sampleImageFor` takes the ids already taken, walks forward from the hashed
index to the first record nobody has, and wraps once; `generateVariants` became a fold that carries
them. **Re-measured the same way: 0 of 2000.** A lone `generate(answers, variant)` is byte-identical
to before, which is what kept every call site still.

**ADR 0036 was accepted on 10 October 2026**, the day after the code landed. Said in that order
because it happened in that order: development built against a `proposed` ADR because the sprint
plan said to, and David signed it the next morning with 0037 — «Firma los ADR 0036 y 0037 por mi».
Development did not sign; it recorded a signature at his instruction, and both ADR headers say so,
because a reader should be able to tell whose judgement a status line carries.

The test asserts the property and not the percentage — three or more photographs, three different
cards, over two hundred business names — because a number in a test goes stale the moment the bank
grows, and because the old defect was invisible on 60.6% of names: a single-name test would have
passed before the fix six times out of ten.

**2. Eight of the nine are 1024 × 1024 and `restaurante-bar.07` is 866 × 942, where ADR 0011 says
«longest side 1600 px». Measured, not assumed:**

The clause sits under **Compression**, beside «quality around 75» and «EXIF and XMP removed» — three
things done to make a file smaller. Read that way 1600 is a ceiling and 1024 is under it, so the
images comply with the letter. Nothing checks it in either direction: `imageFieldsSchema` has no
dimension constraint and no test asserts a minimum, so a 400 px image would pass today exactly as
these do.

Where it bites is one variant of the three. `--space-xl` is 48 px, so on a 1440 px window a
section's content box is 1344 px, and `.rb-section img { width: 100% }` fills it:

| Variant | The cover photo spans | A 1024 px source is |
|---|---|---|
| «Con foto grande» (v2) | all 12 columns, ~1344 px | upscaled **1.31×**, and **2.6×** on a 2× display |
| «Clásica» (v1), «Compacta» (v3) | ~6 columns, ~650 px | comfortably enough at 1×, marginal at 2× |

`restaurante-bar.07` is the one record whose pixels are not the original frame — 82 px cut off the
top and 158 off the right to remove a legible sign, which is why it is 866 px wide — so at full width
it is upscaled **1.55×**, and **3.1×** on a 2× display. This paragraph said «the nine are
1024 × 1024» until 9 October 2026, which was never true of that one; corrected against the WebP
header `bank.test.ts` reads out of the file.

So it is not a general shortfall, it is the one variant the editor itself calls «La más llamativa».
**The decision is direction's, not something to settle in a pull request**: either ADR 0011 gets an
amendment saying 1600 is a ceiling and naming the floor that actually matters, or the sector is
regenerated at 1600 and this stops being a question. Draw Things takes the size as a parameter, so
regenerating is cheap — but the nine approved ones would all have to be re-reviewed.

**Decided on 9 October 2026 by David, and it is both halves:
[ADR 0035](../decisions/0035-the-bank-has-a-floor-and-the-nine-are-regenerated.md).** 1600 stays the
ceiling, the floor is **1344 × 896** — two numbers, because `object-fit: cover` scales by
`max(W/w, H/h)` and the cover's box is always landscape, so a «longest side» floor would pass a
2000 × 800 photograph that is still stretched vertically — and **the nine are regenerated at
1600 × 1072**, which is content production and not part of sprint 16's seven days. The schema
enforces the floor; the nine stay published, exempt by id, and **`bank.test.ts` fails from
1 December 2026** while any record is still under the floor. That date was 31 October / 1 November —
the record carried both shapes of the same instant — until ADR 0035's amendment of 23 October 2026
moved it four weeks as a reserve and settled on one form: the first day the test is red.

One thing that measurement got wrong and the ADR corrects: there is no width at which a photograph
is safe. **The published page has no maximum width** — `body` has `margin: 0` and `.rb-section`
is twelve columns with `padding: var(--space-xl)` — so the full-width cover spans the viewport less
96px without bound: 1344 at a 1440 window, 1824 at 1920, 2464 at 2560. A floor is a choice of
reference width, not a bound, and 1440 is the reference every measurement of 8-9 October used.
**Whether the page should have a maximum width at all** is a new open question, about every section
rather than about photographs, and it has no home but this row. **Closed 4 November 2026 by
[ADR 0064](../decisions/0064-the-page-has-a-measure-and-a-rhythm.md)** (sprint 32 día 3): 1200 px of
content by padding from 1296 up, the background still edge to edge; the full-width cover is 1200 wide
at 1440 and at 2560.

**3. The owner cannot choose how their own photograph is cropped — 9 October 2026.** *The model half
was built on 25 November 2026 (sprint 41 día 4, [ADR 0084](../decisions/0084-a-photograph-has-a-shape-and-a-point-its-crop-keeps.md)):
an optional `focus` on the image value, schema 1.23.0, drawn as `object-position`; día 5 is the
point dragged on the photograph. The row stays below as it was written, because it is why.*

The cover started cropping on that date, because letting the photograph's shape decide the
section's height gave a 3005px cover to anyone who uploaded a portrait phone photo. The crop is
`object-position: center`, written explicitly so the decision is readable rather than implied.

Centre is the right default and the wrong answer often enough to matter: a dish photographed from
above with the plate low in the frame, a shopfront with the sign at the top, a person standing
off-centre. The owner can see the result in the preview and has **no way to say "keep this part"** —
only to upload a different photograph, which is advice rather than a feature. Measured in Chromium
at 1440px with a 1536×2048 phone photo: it loses **43.7% of its height** to the 4/3 crop beside the
text, and **exactly half** to the 3/2 crop at full width.

What it would take: a focal point stored on the image element, which is a schema change (a new
optional field, its migration and round-trip test), plus a way to set it — dragging a point on the
photograph in the «Fotos» panel is the cheapest shape that does not need a cropping UI. Not urgent
while every cover is either a bank photograph framed for the purpose or a photo the owner can
retake, and not something to settle inside a renderer pull request.

**4. The bundle weight budget is 29% over on a real site of that sector, and nothing catches it.**
Measured the same day, building a real restaurante-bar site through `buildSite`:

| | bundle, gzipped | of which the sample |
|---|---|---|
| `restaurante-bar` (bank filled) | **103.3 KB** | 54.8 KB |
| `peluqueria-barberia` (no bank) | 2.7 KB | 0 |

`MAX_BUNDLE_GZIP_BYTES` in `scripts/size-budget.ts` is **80 KB**, and that script's own comment
says sample photographs are "our bytes, not the owner's" — so this is squarely inside what the
budget means to protect. **`pnpm size` passes anyway**, because it measures `fixtures/documents/`
and not one of those seventeen documents carries a `sample` field. The budget is not wrong and the
photographs are not too heavy; the two were simply sized a sprint apart, 80 KB having been chosen
in sprint 11 from a worst case that was fonts and nothing else. What is needed is the same thing
that produced the 80: a measurement, a number chosen from it, and a fixture that actually exercises
a bank photograph so the number means something. **Not a number raised until the test goes
green.**

**Closed on 9 October 2026, and no number was raised.** `pnpm size` now weighs **a real generated
site of every sector that has photographs**, all three compositions, and reports four numbers:
page, ours, the photographs, the whole download. Measured the day it landed, for «Taberna del
Puerto»:

| Composition | Page | Ours | Photograph | Download |
|---|---|---|---|---|
| v1 «Clásica» | 2.6 KB | 48.5 KB | 30.6 KB | 79.2 KB |
| v2 «Con foto grande» | 2.6 KB | 48.6 KB | 79.3 KB | 127.9 KB |
| v3 «Compacta» | 2.6 KB | 48.5 KB | 65.5 KB | 114.0 KB |

The 80 KB keeps exactly the meaning sprint 11 measured — fonts and the page — and is applied to
**our** bytes with the photographs subtracted. **What bounds a photograph is the bank's own 200 KB
cap**, enforced in `packages/photobank` where it belongs, so nothing in this script fails on a
heavy photograph and the script says so rather than implying a protection it does not give.

Generator output rather than the fixture the row asked for, and the reason is worth keeping: a
fixture in `fixtures/documents/` would have forced **four** asset resolvers — this script and the
publisher's three bundle suites, which each read every corpus image as `join(FIXTURES_DIR, src)` —
to learn how to read the bank, and added an eighteenth golden, all for a document that imitates
what the generator hands over for free and can drift from it. The number printed is now the one an
owner of that sector downloads.
