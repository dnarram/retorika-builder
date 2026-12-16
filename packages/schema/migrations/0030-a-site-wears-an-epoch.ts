/**
 * A site wears an época (ADR 0094, sprint 45 día 7): an optional `epoch: { id }` beside the theme —
 * Moderna, Clásica or Retro.
 *
 * **`up` seals and moves nothing.** Absent is «Sin época», which is what every site saved before today
 * is, and nothing here can tell which época a site would have wanted: the generator never picks one,
 * and no saved site changes by a byte. The proof is the golden corpus, migrated to 1.29.0 and rendered
 * as before.
 *
 * **`down` is lossy and says so.** 1.28.0 has nowhere to keep an época: the id goes. **The colours, the
 * letter and the scale stay** — the época wrote them into the theme as ordinary tokens when it was
 * chosen, so they are the site's — and what the id alone drew is lost: the shape, the ornaments and the
 * motion of the época. Exactly what «Sin época» does in the editor (decision *b1*).
 */

const migration = {
  version: "1.29.0",
  description:
    "A site wears an época: an optional epoch { id } — moderna, clasica or retro — beside the theme (ADR 0094, sprint 45 día 7).",

  up(input: Record<string, unknown>): Record<string, unknown> {
    return { ...input, schemaVersion: "1.29.0" };
  },

  down(input: Record<string, unknown>): Record<string, unknown> {
    const { epoch: _gone, ...rest } = input;
    return { ...rest, schemaVersion: "1.28.0" };
  },
} as const;

export default migration;
