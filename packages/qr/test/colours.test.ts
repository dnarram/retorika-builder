import { contrastRatio, type Theme } from "@retorika/schema";
import { buildTheme, PALETTES, withPalette } from "@retorika/tokens";
import { describe, expect, it } from "vitest";
import { contrast, QR_MIN_CONTRAST, QR_TEXT_CONTRAST, qrColours } from "../src/index.ts";

/**
 * **The colours of a QR** (ADR 0095, David's note 3): the brand's fill where a reader still sees it at 4:1,
 * a dark ink where it does not, always dark on light, and the words at 4.5.
 */
const base = buildTheme({ paletteId: "neutral", typePairId: "modern-sans" });
const themeOf = (theme: Theme) => ({
  surface: theme["color.surface"],
  ink: theme["color.ink"],
  primary: theme["color.primary"],
  fill: theme["color.fill"],
});

describe("qrColours", () => {
  it("measures contrast as the schema does, over every colour of every palette", () => {
    for (const palette of PALETTES) {
      const colours = Object.values(palette.colors) as string[];
      for (const a of colours) {
        for (const b of colours) expect(contrast(a, b)).toBeCloseTo(contrastRatio(a, b), 10);
      }
    }
  });

  it("paints every palette dark on light, the modules at 4:1 and the words at 4.5", () => {
    for (const palette of PALETTES) {
      const chosen = qrColours(themeOf(withPalette(base, palette.id)));
      expect(contrast(chosen.modules, chosen.background), palette.id).toBeGreaterThanOrEqual(
        QR_MIN_CONTRAST,
      );
      expect(contrast(chosen.text, chosen.background), palette.id).toBeGreaterThanOrEqual(
        QR_TEXT_CONTRAST,
      );
    }
  });

  it("takes the brand's colour where it reads — the light palettes' primary — and says so", () => {
    const wine = qrColours(themeOf(withPalette(base, "deep-wine")));
    expect(wine).toEqual({
      background: "#FFF8F6",
      modules: "#7F1D1D",
      text: "#1C1917",
      modulesFrom: "fill",
    });
  });

  it("paints a dark palette's QR on white in its dark surface, not inverted", () => {
    const graphite = qrColours(themeOf(withPalette(base, "graphite")));
    expect(graphite).toEqual({
      background: "#FFFFFF",
      modules: "#18181B",
      text: "#18181B",
      modulesFrom: "surface",
    });
  });

  it("falls to the ink when the fill does not reach 4:1 — a yellow logo's exact colour", () => {
    // The yellow logo's fill (ADR 0074): 1.50:1 on white.
    const yellow = qrColours({
      surface: "#FFFFFF",
      ink: "#0F172A",
      primary: "#8A6D00",
      fill: "#FFCD00",
    });
    expect(contrast("#FFCD00", "#FFFFFF")).toBeLessThan(QR_MIN_CONTRAST);
    expect(yellow.modulesFrom).toBe("ink");
    expect(yellow.modules).toBe("#0F172A");
  });
});
