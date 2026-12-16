import {
  type EpochId,
  ornamentKey,
  type RetorikaDocument,
  tokenToCssVariable,
} from "@retorika/schema";

/**
 * **What an época draws beyond its theme** (ADR 0094, sprint 45 día 8): its shapes and its ornaments, as
 * the page of día 1 drew them and David chose on 16 December 2026 — **the prudent versions with the bold
 * ones' free pieces**. The theme half — palette, letter, scale — is already in the document's tokens,
 * written by `withEpoch` when the época was chosen; this is the half only the id says.
 *
 * - **For the document that wears one, and for no other**: `[]` without an `epoch`, so every site saved
 *   before 1.29.0, and every site the generator makes, publishes exactly the bytes it did.
 * - **The ornaments are pseudo-elements with no words** — `content: ""` on every one — so they reach no
 *   reader and are no text pair; they are the first rules to read `--color-accent` (ADR 0074's note),
 *   **where it clears 3:1 on the surface**, and the primary where it does not (`ornamentKey`): an época
 *   stays when the palette changes (decision *c*), and three palettes' accents fall short. Over a motif the
 *   veil holds that colour at 3:1 too (`veilFor`, día 8's measure).
 * - **A section's ornament is its `::after`**: its `::before` is the veil of a background with motifs
 *   (ADR 0081), and the two never share a pseudo-element. Absolutely placed, so a hand-designed section's
 *   fine grid gives it no cell, and `pointer-events: none`, so it is never what a press lands on.
 * - **Weighed below what an owner wrote**: the shapes reach the button and the photographs through
 *   selectors lighter than an element's own style (`[data-section] [data-id]`), so a radius the owner
 *   set by hand on one photograph still wins; `buildCss` places this block before every per-element
 *   rule for the same reason.
 * - **No motion of its own** (David's choice: no bold movement), so ADR 0062's closed list does not grow:
 *   every época moves exactly as the page moves today, Moderna included.
 * - **In both targets.** Nothing here moves, so the canvas draws the época as the published page does —
 *   and **no selector counts on sections being adjacent** (sprint 45 día 9): the canvas puts its own
 *   `div.rb-gap` before and between them, so «every section after the first» is `.rb-section ~
 *   .rb-section` and «the first» is `:first-of-type`, never `+` or `:first-child`, which on the
 *   published page mean the same and in the canvas matched nothing.
 */

/** Clásica's ornament between sections: a four-pointed flower, as a mask — a shape, never a glyph. */
const FLEURON =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 1.5c1.6 4.6 4.4 7.4 9 9-4.6 1.6-7.4 4.4-9 9-1.6-4.6-4.4-7.4-9-9 4.6-1.6 7.4-4.4 9-9z'/%3E%3C/svg%3E\")";

/** The button, the header's button, the photographs and the cover's panel: the shapes an época sets. */
const SHAPED = ".rb-section img, .rb-panel, .rb-section [role=button], .rb-header .rb-nav-action";

/** Each época's rules, drawn with `ink` — the custom property of the ornaments' colour. */
const EPOCH_CSS: Readonly<Record<EpochId, (ink: string) => readonly string[]>> = {
  moderna: (ink) => [
    // Sharp corners, capitals with tracking — the bold version's one free piece — the cover's headline a
    // step smaller so its capitals keep the line they had, and a fine rule of the accent under each title.
    `${SHAPED} { border-radius: 2px; }`,
    ".rb-section :is(h1, h2) { text-transform: uppercase; letter-spacing: 0.08em; }",
    ".rb-section h1 { font-size: calc(0.88 * var(--size-heading)); }",
    '.rb-section :is(h1, h2)::after { content: ""; display: block; width: 48px; height: 2px;',
    `  margin-top: var(--space-sm); background: var(${ink}); }`,
  ],
  clasica: (ink) => [
    // The scale's small radius, the cover's line in italic, small capitals on the titles — a free piece —
    // a fillet of the accent under the cover's headline, and a flower between sections in place of the
    // prudent version's double line.
    `${SHAPED} { border-radius: var(--radius-sm); }`,
    ".rb-section p.rb-subtitle { font-style: italic; }",
    ".rb-section h2 { font-variant-caps: small-caps; letter-spacing: 0.04em; }",
    'main > .rb-cover h1::after { content: ""; display: block; width: 72px; height: 1px;',
    `  margin-top: var(--space-sm); background: var(${ink}); }`,
    "main > .rb-section ~ .rb-section { position: relative; }",
    'main > .rb-section ~ .rb-section::after { content: ""; position: absolute; top: -14px; left: 50%;',
    `  width: 28px; height: 28px; transform: translateX(-50%); background: var(${ink});`,
    `  pointer-events: none; -webkit-mask: ${FLEURON} center / contain no-repeat;`,
    `  mask: ${FLEURON} center / contain no-repeat; }`,
  ],
  retro: (ink) => [
    // The generous scale's large radius and the pill are already the theme's; a band of the accent under
    // the first cover, and a dotted line opening every section after the one that follows it.
    ".rb-section :is(h1, h2) { letter-spacing: 0; }",
    "main > .rb-section { position: relative; }",
    'main > .rb-cover:first-of-type::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0;',
    `  height: 12px; background: var(${ink}); pointer-events: none; }`,
    'main > .rb-section ~ .rb-section::after { content: ""; position: absolute; top: 0; left: 50%;',
    `  width: min(320px, 70%); transform: translateX(-50%); border-top: 4px dotted var(${ink});`,
    "  pointer-events: none; }",
    "main > .rb-cover:first-of-type ~ section:nth-of-type(2)::after { content: none; }",
  ],
};

/** The época's own rules, or none: `[]` for a document that wears no época. */
export function epochCss(doc: RetorikaDocument): string[] {
  if (doc.epoch === undefined) return [];
  const rules = EPOCH_CSS[doc.epoch.id];
  if (!rules) throw new Error(`epochCss: no rules for the época "${doc.epoch.id}"`);
  return [...rules(tokenToCssVariable(ornamentKey(doc.theme))), ""];
}
