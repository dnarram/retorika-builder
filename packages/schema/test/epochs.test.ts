import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AA_NON_TEXT, contrastRatio, mixHex } from "../src/colour.ts";
import { type RetorikaDocument, SCHEMA_VERSION } from "../src/document.ts";
import { EPOCH_IDS, ornamentColour, ornamentKey } from "../src/epochs.ts";
import { parseDocument } from "../src/parse.ts";
import { clearEpoch, setEpoch } from "../src/setEpoch.ts";
import { setTheme } from "../src/theme.ts";
import { VEIL_TEXT_KEYS, type VeilColours, veilFor } from "../src/veil.ts";

/**
 * **An época is a choice** (ADR 0094, sprint 45 día 7): one id from a closed list, chosen with the theme
 * it brings in one step, and taken away keeping that theme (decision *b1*, David, 16 December 2026).
 */
const fixture = (name: string): RetorikaDocument =>
  parseDocument(
    JSON.parse(
      readFileSync(
        join(import.meta.dirname, "..", "..", "..", "fixtures", "documents", `${name}.json`),
        "utf8",
      ),
    ),
  );

describe("the épocas", () => {
  it("are the three David chose, and «Sin época» is not one of them", () => {
    expect(EPOCH_IDS).toEqual(["moderna", "clasica", "retro"]);
    expect(SCHEMA_VERSION).toBe("1.29.0");
  });

  it("are absent from every document of the corpus, which is «Sin época»", () => {
    const doc = fixture("cabecera-con-marca");
    expect(doc.epoch).toBeUndefined();
  });
});

describe("setEpoch", () => {
  const doc = fixture("cabecera-con-marca");
  const other = { ...doc.theme, "color.primary": "#7F1D1D" };

  it("writes the id and the theme in one document, with the palette's origin", () => {
    const next = setEpoch(doc, "clasica", other, { kind: "palette", id: "deep-wine" });
    expect(next.epoch).toEqual({ id: "clasica" });
    expect(next.theme["color.primary"]).toBe("#7F1D1D");
    expect(next.palette).toEqual({ kind: "palette", id: "deep-wine" });
  });

  it("gives the same document back for the same id and the same theme — no step", () => {
    const once = setEpoch(doc, "retro", other);
    expect(setEpoch(once, "retro", other)).toBe(once);
  });

  it("is a change when only the id changes", () => {
    const once = setEpoch(doc, "retro", other);
    const twice = setEpoch(once, "moderna", other);
    expect(twice).not.toBe(once);
    expect(twice.epoch).toEqual({ id: "moderna" });
  });

  it("refuses an id the list does not have, and an incomplete theme", () => {
    expect(() => setEpoch(doc, "barroca" as never, other)).toThrow(/no época/);
    const { "color.ink": _ink, ...missing } = other;
    expect(() => setEpoch(doc, "retro", missing as never)).toThrow(/complete theme/);
  });
});

describe("clearEpoch — «Sin época»", () => {
  const doc = fixture("cabecera-con-marca");
  const chosen = setEpoch(doc, "clasica", { ...doc.theme, "color.primary": "#7F1D1D" });

  it("takes the id away and keeps the colours and the letter the época left (decision b1)", () => {
    const none = clearEpoch(chosen);
    expect(none).not.toHaveProperty("epoch");
    expect(none.theme).toEqual(chosen.theme);
  });

  it("gives a document with no época back unchanged", () => {
    expect(clearEpoch(doc)).toBe(doc);
  });

  it("keeps the época when the palette or the letter change afterwards (decision c)", () => {
    const repainted = setTheme(
      chosen,
      { ...chosen.theme, "color.primary": "#854D0E" },
      {
        kind: "palette",
        id: "mustard",
      },
    );
    expect(repainted.epoch).toEqual({ id: "clasica" });
  });
});

/**
 * **The ornaments' colour, and the veil that holds it** (sprint 45 día 8): measured in Chromium on `capas`'s
 * motif, Clásica's fillet read 2.97 under the veil the words alone asked for; and three palettes' accents do not
 * clear 3:1 on their own surface, which decision *c* lets an época wear.
 */
describe("the épocas' ornaments", () => {
  const clasica = fixture("epoca-clasica");

  it("are drawn in the accent where it clears 3:1 on the surface, and in the primary where it does not", () => {
    expect(
      contrastRatio(clasica.theme["color.accent"], clasica.theme["color.surface"]),
    ).toBeGreaterThan(AA_NON_TEXT);
    expect(ornamentKey(clasica.theme)).toBe("color.accent");
    // «Mostaza»'s accent on «Mostaza»'s surface, 2.84.
    const mustard = { ...clasica.theme, "color.accent": "#CA8A04", "color.surface": "#FEFCE8" };
    expect(ornamentKey(mustard)).toBe("color.primary");
  });

  it("have a colour only on a site that wears an época", () => {
    expect(ornamentColour(clasica.theme, undefined)).toBeUndefined();
    expect(ornamentColour(clasica.theme, { id: "clasica" })).toBe(clasica.theme["color.accent"]);
  });

  it("join the veil at 3:1 over a motif — the least opacity that holds them — and a site without one keeps its veil", () => {
    const background = clasica.pages[0]?.sections[0]?.background;
    if (!background) throw new Error("epoca-clasica's cover has no background");
    const { extremes } = background;
    const words = Object.fromEntries(
      ["color.surface", ...VEIL_TEXT_KEYS].map((key) => [key, clasica.theme[key as "color.ink"]]),
    ) as VeilColours;
    const ornament = ornamentColour(clasica.theme, clasica.epoch);
    if (!ornament) throw new Error("no ornament");
    const plain = veilFor(words, extremes);
    const dressed = veilFor({ ...words, ornament }, extremes);
    // The words alone: the 76 of the first golden of día 8.
    expect(plain).toBe(76);
    expect(dressed).toBeGreaterThan(plain);
    const clears = (alpha: number) =>
      [extremes.darkest, extremes.lightest].every(
        (under) =>
          contrastRatio(ornament, mixHex(clasica.theme["color.surface"], under, alpha / 100)) >=
          AA_NON_TEXT,
      );
    expect(clears(dressed)).toBe(true);
    expect(clears(dressed - 1)).toBe(false);
  });
});
