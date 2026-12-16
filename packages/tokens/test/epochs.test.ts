import { readFileSync } from "node:fs";
import { join } from "node:path";
import { EPOCH_IDS, ornamentKey, parseDocument, type Theme } from "@retorika/schema";
import { describe, expect, it } from "vitest";
import {
  buildTheme,
  contrastRatio,
  EPOCHS,
  epochById,
  epochLabel,
  epochOrigin,
  hexToOklch,
  identifyEpoch,
  identifyFamily,
  identifyPalette,
  identifyScale,
  identifyTypePair,
  PALETTES,
  validateTheme,
  withEpoch,
  withPalette,
} from "../src/index.ts";
import es from "../src/locales/es.json" with { type: "json" };

/**
 * **What each época writes into the theme** (ADR 0094, sprint 45 día 7, David's choice of 16 December
 * 2026): the three, their palettes, letters and scales, measured at every floor a palette is held to.
 */
const start: Theme = buildTheme({ paletteId: "neutral", typePairId: "editorial-serif" });

/** Purple, as David's answer 9 means it: a colour whose hue is violet and whose chroma shows it. Lavanda's
 * primary, #6D28D9, is hue 293 at chroma 0.24. */
const isPurple = (hex: string) => {
  const { C, h } = hexToOklch(hex);
  return C > 0.04 && h >= 270 && h <= 330;
};

describe("the épocas", () => {
  it("are the schema's three, each named in Spanish", () => {
    expect(EPOCHS.map((e) => e.id)).toEqual([...EPOCH_IDS]);
    expect(EPOCHS.map((e) => es[e.nameKey as keyof typeof es])).toEqual([
      "Moderna",
      "Clásica",
      "Retro",
    ]);
  });

  it("are what David chose: Moderna in Grafito, Clásica in Vino tinto, Retro in Terracota with Rokkitt and Karla", () => {
    const moderna = withEpoch(start, "moderna");
    expect(identifyPalette(moderna)?.id).toBe("graphite");
    expect(identifyTypePair(moderna)?.id).toBe("modern-sans");
    expect(identifyScale(moderna)?.id).toBe("compact");
    const clasica = withEpoch(start, "clasica");
    expect(identifyPalette(clasica)?.id).toBe("deep-wine");
    expect(identifyTypePair(clasica)?.id).toBe("classic-display");
    expect(identifyScale(clasica)?.id).toBe("default");
    const retro = withEpoch(start, "retro");
    expect(identifyPalette(retro)?.id).toBe("warm-terracotta");
    expect(identifyScale(retro)?.id).toBe("generous");
    expect(identifyFamily(retro, "font.heading")?.family).toBe("Rokkitt");
    expect(identifyFamily(retro, "font.body")?.family).toBe("Karla");
  });

  it("clear the eight pairs and the glass at the floors every palette is held to", () => {
    for (const epoch of EPOCHS) {
      expect(validateTheme(withEpoch(start, epoch.id)), epoch.id).toEqual([]);
    }
  });

  it("draw their accent at 3:1 or more on their surface, which their ornaments read", () => {
    const measured = Object.fromEntries(
      EPOCHS.map((epoch) => {
        const theme = withEpoch(start, epoch.id);
        return [epoch.id, contrastRatio(theme["color.accent"], theme["color.surface"])];
      }),
    );
    for (const [id, ratio] of Object.entries(measured)) expect(ratio, id).toBeGreaterThanOrEqual(3);
    expect(measured["moderna"]).toBeCloseTo(8.25, 1);
  });

  it("are never purple — no colour of any of them (David's answer 9)", () => {
    for (const epoch of EPOCHS) {
      const theme = withEpoch(start, epoch.id);
      for (const key of [
        "color.primary",
        "color.secondary",
        "color.accent",
        "color.surface",
        "color.ink",
        "color.muted",
      ] as const) {
        expect(isPurple(theme[key]), `${epoch.id} ${key} ${theme[key]}`).toBe(false);
      }
    }
    // And the rule is a rule: Lavanda, which stays in the panel, is purple by it.
    const lavender = PALETTES.find((p) => p.id === "lavender");
    expect(lavender && isPurple(lavender.colors["color.primary"])).toBe(true);
  });

  it("refuse an id the schema does not have", () => {
    expect(() => epochById("barroca" as never)).toThrow(/Unknown época/);
  });
});

describe("identifyEpoch and epochLabel", () => {
  it("know a theme that is still an época as it came, and one that is not any more", () => {
    const clasica = withEpoch(start, "clasica");
    expect(identifyEpoch(clasica)?.id).toBe("clasica");
    expect(identifyEpoch(start)).toBeUndefined();
    expect(identifyEpoch(withPalette(clasica, "mustard"))).toBeUndefined();
  });

  it("say «Sin época» with none, and the época with what its colours are now (decision c)", () => {
    expect(epochLabel(undefined, start, undefined)).toEqual({ kind: "none" });
    const clasica = withEpoch(start, "clasica");
    const label = epochLabel({ id: "clasica" }, clasica, epochOrigin("clasica"));
    expect(label).toMatchObject({ kind: "epoch", intact: true });
    expect(label.kind === "epoch" && label.palette).toMatchObject({
      kind: "palette",
      customised: false,
    });
    const mostaza = withPalette(clasica, "mustard");
    const repainted = epochLabel({ id: "clasica" }, mostaza, { kind: "palette", id: "mustard" });
    expect(repainted).toMatchObject({ kind: "epoch", intact: false });
    expect(
      repainted.kind === "epoch" &&
        repainted.palette.kind === "palette" &&
        repainted.palette.palette.id,
    ).toBe("mustard");
  });

  it("give an época's colours the origin of its palette", () => {
    expect(epochOrigin("moderna")).toEqual({ kind: "palette", id: "graphite" });
  });
});

/**
 * **The three fixtures are this function's witnesses** (sprint 45 día 8): `epoca-*` are `capas` on one page,
 * with each id and the theme `withEpoch` writes over `capas`'s own, byte for byte — never typed by hand.
 */
describe("the épocas' fixtures", () => {
  const fixture = (name: string) =>
    parseDocument(
      JSON.parse(
        readFileSync(
          join(import.meta.dirname, "..", "..", "..", "fixtures", "documents", `${name}.json`),
          "utf8",
        ),
      ),
    );
  it("carry exactly the theme withEpoch writes over capas's", () => {
    const capas = fixture("capas");
    for (const id of EPOCH_IDS) {
      const dressed = fixture(`epoca-${id}`);
      expect(dressed.epoch, id).toEqual({ id });
      expect(dressed.theme, id).toEqual(withEpoch(capas.theme, id));
    }
  });
});

/**
 * **The ornaments under every palette** (sprint 45 día 8; decision *c*: the época stays when the palette
 * changes). The accent where it clears 3:1 on the surface; the primary under the three palettes whose accent
 * does not — written here by hand, so a palette whose accent moves is a deliberate change to this list.
 */
describe("the épocas' ornaments under every palette", () => {
  it("are drawn in the primary under «Coral y arena», «Mostaza» and «Océano», and in the accent under the rest", () => {
    const clasica = withEpoch(start, "clasica");
    const toPrimary = PALETTES.filter(
      (palette) => ornamentKey(withPalette(clasica, palette.id)) === "color.primary",
    ).map((palette) => palette.id);
    expect(toPrimary.sort()).toEqual(["coral-sand", "mustard", "ocean"]);
    for (const id of EPOCH_IDS) {
      expect(ornamentKey(withEpoch(start, id)), id).toBe("color.accent");
    }
  });
});
