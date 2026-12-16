import { z } from "zod";
import { AA_NON_TEXT, contrastRatio } from "./colour.ts";
import type { Theme } from "./tokens.ts";

/**
 * **The épocas a site may be dressed in** (ADR 0094, schema 1.29.0, sprint 45 día 7): a closed list,
 * as every vocabulary of this document is. David chose the three on 16 December 2026, after the page
 * that drew them on two real sites (`docs/design/review/2026-12-las-epocas/`): Moderna, Clásica and Retro.
 * «Sin época» is not an id: it is the field being absent, which is every site saved before 1.29.0 and
 * every site generated since — the generator never picks one.
 *
 * **What an época is, split by who can read it.** The id is the document's, and only the id. What it
 * writes into the theme when it is chosen — a palette, a letter, a scale — is `packages/tokens`'s
 * (`EPOCHS`, `withEpoch`), and stays in the theme as ordinary tokens; what it draws beyond the theme —
 * its shape, its ornaments, its motion — is the renderer's, read from this id (sprint 45 día 8). Neither
 * of those packages can be read by the other, which is why the one thing both share lives here.
 */
export const EPOCH_IDS = ["moderna", "clasica", "retro"] as const;
export type EpochId = (typeof EPOCH_IDS)[number];

/**
 * The época a site wears: an id from the closed list, and nothing else. A record rather than a bare
 * string so that what an época may one day carry of its own has a place without a new top-level key.
 * An id the list does not have is refused at parse — a document never names an época no code can draw.
 */
export const epochSchema = z.strictObject({ id: z.enum(EPOCH_IDS) });
export type Epoch = z.infer<typeof epochSchema>;

/**
 * **The colour an época's ornaments are drawn in** (sprint 45 día 8): the accent — ADR 0074's note gives it to
 * them — **where it clears 3:1 on the surface**, and the primary, which every theme proves at 4.5 there,
 * where it does not. Decision *c* keeps an época when the palette changes, and three palettes' accents do not
 * clear it: «Coral y arena» at 2.64, «Mostaza» at 2.84 — ADR 0094's own example, a Clásica site over
 * Mostaza — and «Océano» at 2.01. Derived when the page is drawn, never stored, so a palette change is a new
 * answer; read by the renderer, which draws with it, and by the veil (`veilFor`), which holds it over a motif.
 */
export function ornamentKey(theme: Theme): "color.accent" | "color.primary" {
  return contrastRatio(theme["color.accent"], theme["color.surface"]) >= AA_NON_TEXT
    ? "color.accent"
    : "color.primary";
}

/** The ornaments' colour on a site that wears an época, for the veil to hold; none on one that does not. */
export function ornamentColour(theme: Theme, epoch: Epoch | undefined): string | undefined {
  return epoch === undefined ? undefined : theme[ornamentKey(theme)];
}
