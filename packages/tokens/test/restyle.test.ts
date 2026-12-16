import { type OwnFont, type Theme, TOKEN_KEYS } from "@retorika/schema";
import { describe, expect, it } from "vitest";
import {
  buildTheme,
  contrastRatio,
  DEFAULT_SCALE_ID,
  EPOCHS,
  GALLERY_FAMILIES,
  identifyFamily,
  identifyOwnFont,
  identifyPalette,
  identifyScale,
  identifyTypePair,
  PALETTES,
  RENDERED_COLOR_KEYS,
  SCALES,
  TYPE_PAIRS,
  withFamily,
  withFill,
  withOwnFont,
  withoutFill,
  withPalette,
  withScale,
  withTypePair,
} from "../src/index.ts";
import es from "../src/locales/es.json" with { type: "json" };

/**
 * What the Estilo panel stands on: editing a theme in place, and asking which palette a set of
 * values came from — because a theme keeps values and not identities.
 */

const start = buildTheme({ paletteId: "classic-blue", typePairId: "modern-sans" });

describe("withPalette", () => {
  it("replaces the colours and nothing else", () => {
    const next = withPalette(start, "forest-emerald");
    for (const key of TOKEN_KEYS) {
      const expected = key.startsWith("color.")
        ? PALETTES.find((p) => p.id === "forest-emerald")?.colors[
            key as keyof (typeof PALETTES)[number]["colors"]
          ]
        : start[key];
      expect(next[key], key).toBe(expected);
    }
  });

  it("keeps the scale, which is what using buildTheme here would have thrown away", () => {
    // The whole reason this verb exists rather than a second call to buildTheme: sizes, spaces
    // and radii belong to the document, not to the palette, and a palette change must not snap
    // them back to the default scale.
    const scaled: Theme = {
      ...start,
      "size.heading": "3.5rem",
      "space.lg": "2.75rem",
      "radius.md": "0.75rem",
    };
    const next = withPalette(scaled, "dark-slate");
    expect(next["size.heading"]).toBe("3.5rem");
    expect(next["space.lg"]).toBe("2.75rem");
    expect(next["radius.md"]).toBe("0.75rem");
  });

  it("is a complete theme, still, whichever palette is asked for", () => {
    for (const palette of PALETTES) {
      const next = withPalette(start, palette.id);
      expect(Object.keys(next).sort(), palette.id).toEqual([...TOKEN_KEYS].sort());
    }
  });

  it("refuses an unknown palette rather than leaving the theme as it was", () => {
    expect(() => withPalette(start, "coral-cercano")).toThrow(/Unknown paletteId/);
  });

  // ADR 0074: a fill left over from a logo would keep its yellow on every button of a site that just
  // chose a palette — and the palette fills with its own primary.
  it("drops a fill of the theme's own, so the palette fills with its primary again", () => {
    const yellow = withFill(start, "#FFCD00", "#000000");
    const next = withPalette(yellow, "warm-terracotta");
    expect(Object.hasOwn(next, "color.fill")).toBe(false);
    expect(Object.hasOwn(next, "color.onFill")).toBe(false);
    expect(Object.keys(next).sort()).toEqual([...TOKEN_KEYS].sort());
  });
});

describe("withFill and withoutFill", () => {
  it("writes the pair together and takes it away together, touching nothing else", () => {
    const yellow = withFill(start, "#FFCD00", "#000000");
    expect(yellow["color.fill"]).toBe("#FFCD00");
    expect(yellow["color.onFill"]).toBe("#000000");
    expect(withoutFill(yellow)).toEqual(start);
    expect(withoutFill(start)).toEqual(start);
  });
});

describe("withTypePair", () => {
  it("replaces the two font stacks and nothing else", () => {
    const next = withTypePair(start, "classic-display");
    expect(next["font.heading"]).toMatch(/^'EB Garamond'/);
    for (const key of TOKEN_KEYS) {
      if (!key.startsWith("font.")) expect(next[key], key).toBe(start[key]);
    }
  });

  it("composes with a palette change, so both choices survive", () => {
    const next = withTypePair(withPalette(start, "warm-terracotta"), "classic-display");
    expect(next["color.primary"]).toBe("#9A3412");
    expect(next["font.heading"]).toMatch(/^'EB Garamond'/);
  });

  it("refuses an unknown pair", () => {
    expect(() => withTypePair(start, "poppins")).toThrow(/Unknown typePairId/);
  });
});

describe("withFamily", () => {
  it("replaces one font stack and leaves the other, which is the point of two choices", () => {
    const next = withFamily(start, "font.heading", "Spectral");
    expect(next["font.heading"]).toMatch(/^Spectral,/);
    for (const key of TOKEN_KEYS) {
      if (key !== "font.heading") expect(next[key], key).toBe(start[key]);
    }
  });

  it("sets the text face without touching the headings", () => {
    const next = withFamily(start, "font.body", "Figtree");
    expect(next["font.body"]).toMatch(/^Figtree,/);
    expect(next["font.heading"]).toBe(start["font.heading"]);
  });

  it("composes: a pair, then a family over one half of it", () => {
    const next = withFamily(withTypePair(start, "classic-display"), "font.body", "Work Sans");
    expect(next["font.heading"]).toMatch(/^'EB Garamond'/);
    expect(next["font.body"]).toMatch(/^'Work Sans',/);
  });

  it("refuses a family the gallery does not ship", () => {
    // A silent fallback would write a stack whose first family no renderer row matches, and the
    // site would publish naming a face nobody sends.
    expect(() => withFamily(start, "font.heading", "Playfair Display")).toThrow(
      /Unknown gallery family/,
    );
    expect(() => withFamily(start, "font.heading", "inter")).toThrow(/Unknown gallery family/);
  });

  it("leaves a theme a type pair still recognises when the family is the one it already had", () => {
    // Choosing from the gallery the very family a document already has must not un-tick the pair
    // in the panel: the letter did not change, so neither does the token. This is what
    // `GalleryFamily.stack` reusing a pair's own stack buys, and it is asserted rather than hoped.
    const classic = withTypePair(start, "classic-display");
    expect(withFamily(classic, "font.heading", "EB Garamond")).toEqual(classic);
    const modern = withTypePair(start, "modern-sans");
    expect(withFamily(modern, "font.heading", "Inter")).toEqual(modern);
  });
});

describe("identifyFamily", () => {
  it("names the family a gallery choice wrote, for either key", () => {
    for (const row of GALLERY_FAMILIES) {
      expect(
        identifyFamily(withFamily(start, "font.heading", row.family), "font.heading")?.family,
      ).toBe(row.family);
      expect(identifyFamily(withFamily(start, "font.body", row.family), "font.body")?.family).toBe(
        row.family,
      );
    }
  });

  it("answers undefined for a stack whose first family this product does not send", () => {
    // `editorial-serif` heads in Georgia, which is nobody's shipped face. The honest answer is that
    // no gallery row is chosen, not the nearest one.
    const editorial = withTypePair(start, "editorial-serif");
    expect(identifyFamily(editorial, "font.heading")).toBeUndefined();
    expect(identifyFamily(editorial, "font.body")).toBeUndefined();
  });

  it("reads the first family only, never one further down the stack", () => {
    // Every serif stack in the gallery ends in Georgia and three of them pass through it; a theme
    // that merely falls back to a shipped family has not chosen it.
    expect(
      identifyFamily({ ...start, "font.heading": "Georgia, Spectral, serif" }, "font.heading"),
    ).toBeUndefined();
  });

  it("matches a quoted family, which is how a two-word one is written", () => {
    expect(identifyFamily(withFamily(start, "font.body", "DM Sans"), "font.body")?.family).toBe(
      "DM Sans",
    );
  });
});

describe("withScale", () => {
  it("replaces the eleven sizes, spaces and radii and nothing else", () => {
    const next = withScale(start, "generous");
    const generous = SCALES.find((s) => s.id === "generous");
    if (!generous) throw new Error("no generous scale");
    for (const key of TOKEN_KEYS) {
      if (key.startsWith("size.")) {
        expect(next[key], key).toBe(generous.sizes[key as keyof typeof generous.sizes]);
      } else if (key.startsWith("space.")) {
        expect(next[key], key).toBe(generous.spaces[key as keyof typeof generous.spaces]);
      } else if (key.startsWith("radius.")) {
        expect(next[key], key).toBe(generous.radii[key as keyof typeof generous.radii]);
      } else {
        expect(next[key], key).toBe(start[key]);
      }
    }
  });

  it("composes with both other choices, so all three survive", () => {
    // The property the panel's three groups rest on: pick a palette, a typeface and a scale in any
    // order and none of them undoes another. `buildTheme` cannot promise this — it assembles from
    // ids, so whichever choice is not passed snaps back to a default.
    const next = withScale(
      withTypePair(withPalette(start, "warm-terracotta"), "classic-display"),
      "compact",
    );
    expect(next["color.primary"]).toBe("#9A3412");
    expect(next["font.heading"]).toMatch(/^'EB Garamond'/);
    expect(next["size.heading"]).toBe("2rem");
  });

  it("is a complete theme, still, whichever scale is asked for", () => {
    for (const scale of SCALES) {
      const next = withScale(start, scale.id);
      expect(Object.keys(next).sort(), scale.id).toEqual([...TOKEN_KEYS].sort());
    }
  });

  it("refuses an unknown scale rather than leaving the theme as it was", () => {
    expect(() => withScale(start, "enorme")).toThrow(/Unknown scaleId/);
  });
});

describe("identifyScale", () => {
  it("names the scale a theme was built from", () => {
    for (const scale of SCALES) {
      const theme = buildTheme({
        paletteId: "classic-blue",
        typePairId: "modern-sans",
        scaleId: scale.id,
      });
      expect(identifyScale(theme)?.id).toBe(scale.id);
    }
  });

  it("says default for a theme built without asking for a scale", () => {
    // Which is every document the generator has ever produced, and the whole golden corpus.
    expect(identifyScale(start)?.id).toBe(DEFAULT_SCALE_ID);
  });

  it("follows withScale, which is what makes the panel's tick honest after a click", () => {
    expect(identifyScale(withScale(start, "generous"))?.id).toBe("generous");
  });

  it("answers undefined when a single one of the eleven has been edited by hand", () => {
    // Ten of eleven is not "this scale wrote these values". The panel shows nothing ticked, which
    // is the honest answer for a theme somebody has been editing outside the system — and it is
    // the state rule 6's «excepción marcada» will produce on purpose later in this sprint.
    expect(identifyScale({ ...start, "radius.sm": "3px" })).toBeUndefined();
  });

  it("is not fooled by a theme that mixes two scales", () => {
    expect(identifyScale({ ...withScale(start, "compact"), "space.xl": "72px" })).toBeUndefined();
  });
});

describe("identifyPalette", () => {
  it("names the palette a theme was built from", () => {
    for (const palette of PALETTES) {
      const theme = buildTheme({ paletteId: palette.id, typePairId: "modern-sans" });
      expect(identifyPalette(theme)?.id).toBe(palette.id);
    }
  });

  it("follows withPalette, which is what makes the panel's tick honest after a click", () => {
    expect(identifyPalette(withPalette(start, "dark-slate"))?.id).toBe("dark-slate");
  });

  it("answers undefined for colours no palette produced", () => {
    // A real case, not a contrived one: the renderer's own fixtures carry the Retorika brand
    // blue, and a document restored from a browser after a palette's values changed would land
    // here too. The panel shows nothing selected and says so.
    expect(identifyPalette({ ...start, "color.primary": "#123456" })).toBeUndefined();
  });

  it("is not fooled by a theme that matches on every colour but the accent", () => {
    // Five of six is not "this palette wrote these values". Nothing renders accent, but the
    // question being asked is about provenance, not about what shows.
    expect(identifyPalette({ ...start, "color.accent": "#123456" })).toBeUndefined();
  });
});

describe("identifyTypePair", () => {
  it("names the pair a theme was built from", () => {
    for (const pair of TYPE_PAIRS) {
      const theme = buildTheme({ paletteId: "classic-blue", typePairId: pair.id });
      expect(identifyTypePair(theme)?.id).toBe(pair.id);
    }
  });

  it("answers undefined for a font stack no pair declares", () => {
    expect(identifyTypePair({ ...start, "font.body": "Comic Sans MS" })).toBeUndefined();
  });
});

describe("RENDERED_COLOR_KEYS", () => {
  it("is the five the palette swatches show, and excludes the accent", () => {
    expect([...RENDERED_COLOR_KEYS]).toEqual([
      "color.primary",
      "color.secondary",
      "color.muted",
      "color.surface",
      "color.ink",
    ]);
  });

  it("holds only colours whose contrast against the surface is asserted for every palette", () => {
    // The reason accent is out, restated as an assertion rather than a comment: every key shown
    // as a swatch clears AA against its own palette's surface, or is the surface. If a future
    // palette breaks that, this fails before anyone sees the swatch.
    for (const palette of PALETTES) {
      for (const key of RENDERED_COLOR_KEYS) {
        if (key === "color.surface") continue;
        const ratio = contrastRatio(palette.colors[key], palette.colors["color.surface"]);
        expect(ratio, `${palette.id} ${key}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("would not hold the accent, which is the fact the exclusion rests on", () => {
    // Asserted rather than asserted-about: at least one palette's accent is under AA on its own
    // surface, so there is no version of this list that could include it honestly.
    const failing = PALETTES.filter(
      (p) => contrastRatio(p.colors["color.accent"], p.colors["color.surface"]) < 4.5,
    );
    expect(failing.map((p) => p.id)).toContain("classic-blue");
  });
});

describe("the Spanish names", () => {
  it("exist for every palette, every type pair and every scale", () => {
    // They are declared as `nameKey` on each entry and, until today, resolved to nothing at all:
    // this package had no locale file, and nothing had ever shown them.
    for (const palette of PALETTES) {
      expect(es, palette.id).toHaveProperty([palette.nameKey]);
      expect(es[palette.nameKey as keyof typeof es]).toBeTruthy();
    }
    for (const pair of TYPE_PAIRS) {
      expect(es, pair.id).toHaveProperty([pair.nameKey]);
      expect(es[pair.nameKey as keyof typeof es]).toBeTruthy();
    }
    for (const scale of SCALES) {
      expect(es, scale.id).toHaveProperty([scale.nameKey]);
      expect(es[scale.nameKey as keyof typeof es]).toBeTruthy();
    }
  });

  it("has no key that names nothing", () => {
    const declared = new Set([
      ...PALETTES.map((p) => p.nameKey),
      ...TYPE_PAIRS.map((t) => t.nameKey),
      ...SCALES.map((s) => s.nameKey),
      ...EPOCHS.map((e) => e.nameKey),
    ]);
    for (const key of Object.keys(es)) expect(declared, key).toContain(key);
  });

  it("names a scale by its character and never by a number", () => {
    // Same rule the typefaces follow, for the same reason. "Compacta" says what the owner will
    // see; "0,875x" or "Pequeña" says what a developer chose — and "pequeña / mediana / grande"
    // reads as a quality ladder when none of the three is better than the others.
    for (const scale of SCALES) {
      const name = es[scale.nameKey as keyof typeof es];
      expect(name, scale.id).not.toMatch(/\d/);
      for (const forbidden of ["Pequeña", "Mediana", "Grande", "rem", "px"]) {
        expect(name, `${scale.id} / ${forbidden}`).not.toContain(forbidden);
      }
    }
  });

  it("names a typeface by its character and never by a font that may not arrive", () => {
    // Issue #9: Inter and EB Garamond fall back on machines without them, and ADR 0001
    // forbids downloading either. "Inter" as a label would be a promise the page cannot keep;
    // "Moderna y neutra" is true whichever font resolves.
    const names = TYPE_PAIRS.map((t) => es[t.nameKey as keyof typeof es]);
    for (const forbidden of ["Inter", "Garamond", "Georgia", "Poppins", "Source Serif"]) {
      for (const name of names) expect(name, forbidden).not.toContain(forbidden);
    }
  });

  it("says out loud that the dark palette is dark", () => {
    // Mockup 13 calls it «Neutro elegante». It is a white-on-near-black theme, and a name that
    // does not say so hides the one thing an owner most needs to know before clicking it.
    expect(es["palette.darkSlate"]).toContain("scura");
  });
});

/** A font the owner brought (ADR 0056): chosen for one half like a gallery family, found like one. */
describe("withOwnFont and identifyOwnFont", () => {
  const casa: OwnFont = {
    id: "3f9a7c21",
    family: "Casa Trufa",
    kind: "sans",
    faces: [{ role: "regular", format: "woff2" }],
    licence: { declared: true, at: "2026-10-27T18:00:00Z" },
  };
  const abuela: OwnFont = {
    id: "0a1b2c3d",
    family: "Abuela",
    kind: "slab",
    faces: [{ role: "variable", format: "ttf", wght: [300, 800] }],
    licence: { declared: true, at: "2026-10-27T18:00:00Z" },
  };

  it("writes the family first and its species' fallback behind, for one half only", () => {
    const next = withOwnFont(start, "font.heading", casa);
    expect(next["font.heading"]).toBe(
      "'Casa Trufa', system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    );
    for (const key of TOKEN_KEYS) {
      if (key !== "font.heading") expect(next[key], key).toBe(start[key]);
    }
  });

  it("ends a slab's and a serif's stack in serif, a sans' and a headline family's in sans-serif", () => {
    // The same two chains the gallery uses, which is what keeps a visitor with no face on a serif
    // where a serif was chosen — from the table or from the owner's disk alike.
    expect(withOwnFont(start, "font.body", abuela)["font.body"]).toBe(
      "Abuela, Georgia, Cambria, 'Times New Roman', Times, serif",
    );
    const sansRow = GALLERY_FAMILIES.find((row) => row.kind === "sans" && row.family !== "Inter");
    if (!sansRow) throw new Error("no sans row to compare with");
    const tail = (stack: string) => stack.slice(stack.indexOf(","));
    expect(tail(withOwnFont(start, "font.heading", casa)["font.heading"])).toBe(
      tail(sansRow.stack),
    );
  });

  it("is found again by the first family, and only among the fonts handed in", () => {
    const theme = withOwnFont(start, "font.heading", casa);
    expect(identifyOwnFont(theme, "font.heading", [abuela, casa])).toBe(casa);
    expect(identifyOwnFont(theme, "font.heading", [abuela])).toBeUndefined();
    expect(identifyOwnFont(theme, "font.heading", undefined)).toBeUndefined();
    expect(identifyOwnFont(theme, "font.body", [casa])).toBeUndefined();
    // A gallery choice is not an own font, and an own choice is not a gallery family.
    expect(identifyFamily(theme, "font.heading")).toBeUndefined();
    expect(
      identifyOwnFont(withFamily(start, "font.heading", "Spectral"), "font.heading", [casa]),
    ).toBeUndefined();
  });
});
