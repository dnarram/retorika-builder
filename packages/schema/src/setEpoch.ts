import type { RetorikaDocument } from "./document.ts";
import { type EpochId, epochSchema } from "./epochs.ts";
import { setTheme } from "./theme.ts";
import type { PaletteOrigin, Theme } from "./tokens.ts";

/**
 * **Choosing an época is one step** (ADR 0094, sprint 45 día 7; decision *b1*, David, 16 December
 * 2026): the id, and the theme it brings — its palette, its letter, its scale — written together, so one
 * «Deshacer» takes both back. The theme is built by the caller (`withEpoch` in `packages/tokens`, which
 * this package cannot read) and goes through `setTheme`, which refuses an incomplete one; `origin` is the
 * palette's, so the panel still names where the colours came from («Época clásica · paleta Vino tinto»).
 *
 * The same rule every verb here keeps: **the same id with the same theme is not a change**, and the
 * caller gets the very same document back, so a history built on reference equality opens no step.
 */
export function setEpoch(
  doc: RetorikaDocument,
  id: EpochId,
  theme: Theme,
  origin?: PaletteOrigin,
): RetorikaDocument {
  const checked = epochSchema.safeParse({ id });
  if (!checked.success) throw new Error(`setEpoch: no época "${String(id)}"`);
  const themed = setTheme(doc, theme, origin);
  if (themed === doc && doc.epoch?.id === id) return doc;
  return { ...themed, epoch: checked.data };
}

/**
 * **«Sin época»** (decision *b1*): the id goes, and with it what the renderer draws from it — the shape,
 * the ornaments, the motion. **The colours and the letter stay** as the época left them: they are the
 * theme's now, and the panel says so under the card. A document with no época comes back unchanged.
 */
export function clearEpoch(doc: RetorikaDocument): RetorikaDocument {
  if (doc.epoch === undefined) return doc;
  const { epoch: _gone, ...rest } = doc;
  return rest;
}
