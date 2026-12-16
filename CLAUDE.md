# Retorika Builder

A tool for a small business to build its own website in under ten minutes without coding,
and for the Retorika team to build client sites and hand them over. The user answers five
questions, gets a finished site back, and only corrects what they do not like — they do not
build a site, they correct one. The same editor serves both audiences; what changes is who
builds and who maintains.

Source of truth: `docs/dossiers/` (approved, and they win over the code), `docs/document-rules.md`
(the document model), `docs/decisions/` (ADRs, which win over the dossiers where they say so).
For the interface, `docs/design/` is the phase 1 specification — the screens, their Spanish copy
and their interaction patterns — read together with `docs/design/REVIEW.md`, which is where the
ADRs overrule them.

## The architecture constraint — read this first

**The published site is static HTML and CSS.** No React, no runtime framework, no dependency
on any API of ours. A downloaded site must work when opened by double-clicking it, with no
server and no network. JavaScript appears only in sections that genuinely need one.

This is the constraint that is easiest to forget while writing code, and the one everything
else rests on: the download promise, the single price, and the cost per site. If a solution
requires the client's site to call our API, the solution is wrong. See ADR 0001.

One renderer, two targets — `render(doc, "dom")` and `render(doc, "html")` — from one shared
node tree. Two renderers diverge, and then the user sees one thing while editing and another
once published.

## The seven document rules

Full text and amendments in `docs/document-rules.md`.

1. Layout never owns content: it holds references only.
2. Every element carries a role from a closed vocabulary.
3. **Within a section**, a role hides — it is never deleted. (Deleting a whole section deletes
   its content; there is no trash inside the document. ADR 0003.)
4. Positions are relative to the section's grid, never absolute on the page.
5. No orphan elements: every element belongs to a section, every section to a page.
6. Style is references to the system; an exact value is a marked exception.
7. Mobile is a patch over the automatic derivation, not a parallel tree.

If a task seems to require breaking one, the task is wrong. Write an ADR before touching code.

## Zones only Claude touches

`packages/schema`, `packages/renderer`, `packages/catalog`, `packages/publisher`, `packages/qr`,
`apps/serve`, `packages/db`, database migrations, anything that touches money, and anything that touches
permissions or ownership. Never delegated to OpenCode, regardless of how mechanical the change
looks.

`packages/qr` joined on sprint 45 día 11 (ADR 0095), in Part 2 and here on the same day: what it draws is
printed and handed to customers, and the sprint's plan named it among the packages that are not delegated.

`packages/db` is named explicitly since sprint 15 rather than left to "database migrations": it
holds the row-level security policies, which are where ownership is actually enforced, so it is
covered twice over by the two clauses that follow the list.

This list used to name three packages. `docs/protocolo.md` Part 2 — the actual source of truth
for the split — has named five since before `packages/publisher` and `apps/serve` existed in
code; both task files declare themselves exclusive in their own header, in the protocol's own
words. This copy simply never caught up, found closing sprint 11. If a list like this starts
sounding like it predates something, check it against Part 2 rather than against memory.

## Commands

| Command | What it does |
|---|---|
| `pnpm test` | Everything |
| `pnpm test:invariants` | The five invariants of Part 8.2, by canonical name |
| `pnpm test:golden` | Generated HTML against the stored corpus (`UPDATE_GOLDEN=1 pnpm test:golden` regenerates) |
| `pnpm typecheck` | `tsc --build` across the packages, then `apps/editor` on its own — Next's tsconfig is not a project reference, so the workspace build does not see it |
| `pnpm lint` / `pnpm format` | Biome |
| `pnpm size` | Published-page weight budget |
| `pnpm schema:guard` | Migration guard; takes an optional diff range |
| `pnpm renderer:deps` | Renderer dependency allowlist |
| `pnpm test:a11y` | axe + overflow in real Chromium (`RETORIKA_A11Y=1`, gated because it launches a browser) |
| `pnpm e2e` | The critical flows against the real running app (`RETORIKA_E2E=1`, gated for the same reason) |
| `pnpm lighthouse` | Protocol Part 8.5: Lighthouse performance and accessibility ≥ 95 over a generated sample site served from memory, three compositions, mobile preset (`RETORIKA_LIGHTHOUSE=1`, gated for the same reason). Prints the four scores per composition and what fell short of full marks |
| `pnpm test:db` | The database's row-level security policies and the deletion sweep, against a real Postgres (`RETORIKA_DB=1`, gated for the same reason as `e2e` — and **no Docker**, which protocol Part 18 forbids on this machine) |
| `pnpm brand:assets` | Copies the traced vectors into `apps/editor/public/brand/` and writes the favicon from the delivered PNG, whose opaque white background it removes. The only writer of `public/` |
| `pnpm brand:vector` | Traces the two delivered PNGs in `docs/design/brand/` into the SVGs beside them and into the building screen's animated mark, and measures both against the pixels in Chromium |
| `pnpm accounts:purge` | Ends the accounts whose 30-day window has run out. **Deletes nothing without `--confirm`**, needs only `DATABASE_URL`, and nothing schedules it — see `docs/runbook.md` §6 |
| `pnpm secrets:scope` | Protocol Part 15: walks `apps/editor`'s import graph and fails if a `"use client"` module can reach the database service key. In Next a module becomes client code by being imported from one, possibly four files away and silently |
| `pnpm --filter @retorika/editor dev` | The editor's own dev server. No bare `pnpm dev` at the root — the editor is the only app that has one |

Both `test:a11y` and `e2e` exist since sprint 2/3; this note used to say they did not, which stopped
being true and stayed in the file regardless. If a claim like that starts sounding stale, check it
before repeating it in the next PR — the gap here was a comment nobody had reason to re-read.

## Language

Code, comments, commits and documentation in **English**. Interface text in **Spanish**, and
always in a translation file (`packages/*/src/locales/es.json`), never inline in a `.ts` file.

Note that `docs/protocolo.md` and the dossiers are in Spanish. They are the user's own
documents; do not translate them.

## Style

- No class where a function does.
- No abstraction at two uses; wait for the third.
- Explicit errors, never silent fallbacks. An unknown section or variant throws rather than
  rendering an empty box, because the empty box gets published.
- **No new dependency in `packages/renderer` without discussing it.** Everything there travels
  to the client's site, and the allowlist hook will reject it anyway.
- The renderer is deterministic: no clock, no randomness, sorted output. The golden tests and
  `INV_5` depend on it.

## Before calling something done

- [ ] New tests that failed before and pass now
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test` green
- [ ] `pnpm test:invariants` green
- [ ] If the published output changed: golden regenerated and **the diff reviewed**
- [ ] If the schema changed: migration and round-trip test
- [ ] Interface text in Spanish and in the translation file
- [ ] No keys and no real client data in the code
- [ ] **If it resolves an issue: the pull request body says `Closes #N`.** Not a mention, the
      keyword — it is what closes the issue on merge. #19 and #25 were both finished and merged
      and still sat open, because no pull request said so.

Commit from the Terminal, not from an editor's source-control panel: macOS desktop apps do not
read the shell configuration, so the hooks would run without the pinned Node.
