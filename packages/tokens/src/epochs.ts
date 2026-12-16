import {
  EPOCH_IDS,
  type Epoch,
  type EpochId,
  FILL_KEYS,
  type PaletteOrigin,
  type Theme,
  TOKEN_KEYS,
} from "@retorika/schema";
import { type PaletteColors, type PaletteLabel, paletteLabel } from "./derive.ts";
import { withFamily, withPalette, withScale, withTypePair } from "./restyle.ts";

/**
 * **What an época writes into the theme** (ADR 0094, sprint 45 día 7). David chose on 16 December 2026,
 * after the page that drew the three on two real sites (`docs/design/review/2026-12-las-epocas/`): all
 * three, in their prudent versions with the bold ones' free pieces, **decision *b1*** — an época brings its
 * colours, its letter and its scale, in one step — and **Moderna in «Grafito»**, the dark one.
 *
 * This is the theme half of an época and nothing else: a palette, a type pair (or the gallery's families,
 * for Retro) and a scale, written as ordinary tokens by `withEpoch`. **What an época draws beyond the
 * theme** — the radius of a button, the rule under a heading, the fleuron between sections, its motion —
 * is the renderer's, read from the document's `epoch.id`: the renderer cannot import this package (its
 * dependency allowlist stops at the schema and the catalog), and what it draws is CSS, which is its trade.
 *
 * **Measured before it was written**, every pair of each época at the floors every palette is held to:
 * the eight `CONTRAST_PAIRS` at 4.5:1 and the glass bar's four (`validateTheme`), and the accent — which the
 * épocas' ornaments are the first rules to read (ADR 0074's note of today) — at 3:1 on its surface: 8.25 in
 * Grafito, 4.78 in Vino tinto, 4.96 in Terracota cálida. **No época is purple** (David's answer 9): the
 * test reads every colour's hue.
 */
export interface EpochDefinition {
  id: EpochId;
  /** Shown in «Estilo»; Spanish in the locale file. */
  nameKey: string;
  paletteId: string;
  typePairId: string;
  scaleId: string;
  /** Gallery families laid over the pair, for an época whose letter is not one of the three pairs. */
  families?: { heading?: string; body?: string };
}

export const EPOCHS: readonly EpochDefinition[] = [
  {
    // Inter over the system's sans, compact, in carbon, zinc and amber.
    id: "moderna",
    nameKey: "epoch.moderna",
    paletteId: "graphite",
    typePairId: "modern-sans",
    scaleId: "compact",
  },
  {
    // EB Garamond over Charter, the default scale, in burgundy with an amber accent.
    id: "clasica",
    nameKey: "epoch.clasica",
    paletteId: "deep-wine",
    typePairId: "classic-display",
    scaleId: "default",
  },
  {
    // A slab for the headings and a humanist grotesque for the text, generous, in terracotta. Mustard
    // was the plan's other warm palette and lost on its accent: 2.85:1 on its surface.
    id: "retro",
    nameKey: "epoch.retro",
    paletteId: "warm-terracotta",
    typePairId: "modern-sans",
    scaleId: "generous",
    families: { heading: "Rokkitt", body: "Karla" },
  },
];

/** The definition of an id, or a throw: the schema's list and this one cannot part. */
export function epochById(id: EpochId): EpochDefinition {
  const found = EPOCHS.find((epoch) => epoch.id === id);
  if (!found) throw new Error(`Unknown época "${id}". Known: ${EPOCH_IDS.join(", ")}`);
  return found;
}

/**
 * The theme with the época's palette, letter and scale written over it (decision *b1*). A fill of the
 * theme's own goes, as with any palette chosen (`withPalette`); a font the owner brought stays in the
 * document's `fonts` and in the panel, and is not the época's letter until they choose it again.
 */
export function withEpoch(theme: Theme, id: EpochId): Theme {
  const epoch = epochById(id);
  let next = withScale(
    withTypePair(withPalette(theme, epoch.paletteId), epoch.typePairId),
    epoch.scaleId,
  );
  if (epoch.families?.heading) next = withFamily(next, "font.heading", epoch.families.heading);
  if (epoch.families?.body) next = withFamily(next, "font.body", epoch.families.body);
  return next;
}

/** The palette origin an época's colours carry, so the panel still names where they came from. */
export function epochOrigin(id: EpochId): PaletteOrigin {
  return { kind: "palette", id: epochById(id).paletteId };
}

const sameTheme = (a: Theme, b: Theme) =>
  [...TOKEN_KEYS, ...FILL_KEYS].every((key) => a[key] === b[key]);

/**
 * The época whose colours, letter and scale this theme is exactly — or `undefined`. Not what the site
 * wears (that is the document's `epoch`): whether it is still wearing the época as it came, which is what
 * the panel needs to say «Época clásica» or «Época clásica · paleta Mostaza».
 */
export function identifyEpoch(theme: Theme): EpochDefinition | undefined {
  return EPOCHS.find((epoch) => sameTheme(withEpoch(theme, epoch.id), theme));
}

export type EpochLabel =
  | { kind: "none" }
  | {
      kind: "epoch";
      epoch: EpochDefinition;
      /** The colours, letter and scale are still the época's own. */
      intact: boolean;
      /** What the colours are, said as «Estilo» says them for any palette (ADR 0075). */
      palette: PaletteLabel;
    };

/**
 * **What the panel says a site wears, computed and never stored** (decision *c*): «Sin época», or the
 * época with what its colours are now — the label `paletteLabel` gives — so changing the palette or the
 * letter afterwards keeps the época and says so («Época clásica · paleta Mostaza»).
 */
export function epochLabel(
  epoch: Epoch | undefined,
  theme: Theme,
  origin: PaletteOrigin | undefined,
  fromLogo?: PaletteColors | null,
): EpochLabel {
  if (epoch === undefined) return { kind: "none" };
  const definition = epochById(epoch.id);
  return {
    kind: "epoch",
    epoch: definition,
    intact: identifyEpoch(theme)?.id === definition.id,
    palette: paletteLabel(theme, origin, fromLogo),
  };
}
