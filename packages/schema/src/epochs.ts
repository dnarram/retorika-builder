import { z } from "zod";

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
