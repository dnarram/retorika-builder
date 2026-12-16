import { buildTheme, epochOrigin, withEpoch, withPalette, withTypePair } from "@retorika/tokens";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EpochSection, epochCards } from "../src/questionnaire/EpochCards.tsx";

/**
 * **«Época» in «Estilo»** (ADR 0094, sprint 45 día 9): four cards, the one the site wears read from the
 * document, what it says about it computed (decision *c*), and David's sentence under them while the
 * site wears one.
 */
const neutral = buildTheme({ paletteId: "neutral", typePairId: "modern-sans" });
const clasica = withEpoch(neutral, "clasica");

describe("epochCards", () => {
  it("are «Sin época» and the three, and «Sin época» is chosen on a site without one", () => {
    const cards = epochCards(neutral, undefined, undefined);
    expect(cards.map((card) => card.name)).toEqual(["Sin época", "Moderna", "Clásica", "Retro"]);
    expect(cards.filter((card) => card.selected).map((card) => card.id)).toEqual(["none"]);
  });

  it("show what each would bring, and on «Sin época» the colours and letter the site keeps", () => {
    const cards = epochCards(neutral, undefined, undefined);
    const retro = cards.find((card) => card.id === "retro");
    expect(retro?.colors["color.primary"]).toBe("#9A3412");
    expect(retro?.heading).toMatch(/^Rokkitt/);
    expect(cards[0]?.colors["color.primary"]).toBe(neutral["color.primary"]);
    expect(cards[0]?.heading).toBe(neutral["font.heading"]);
  });

  it("say nothing more of an época worn as it came", () => {
    const cards = epochCards(clasica, { id: "clasica" }, epochOrigin("clasica"));
    const chosen = cards.find((card) => card.selected);
    expect(chosen?.id).toBe("clasica");
    expect(chosen?.aside).toBeUndefined();
  });

  it("name the palette an época wears now, and «con tus cambios» when only the letter moved", () => {
    const mostaza = withPalette(clasica, "mustard");
    const repainted = epochCards(mostaza, { id: "clasica" }, { kind: "palette", id: "mustard" });
    expect(repainted.find((card) => card.selected)?.aside).toBe("paleta Mostaza");
    expect(repainted.find((card) => card.selected)?.colors["color.primary"]).toBe(
      mostaza["color.primary"],
    );
    const relettered = withTypePair(clasica, "modern-sans");
    const changed = epochCards(relettered, { id: "clasica" }, epochOrigin("clasica"));
    expect(changed.find((card) => card.selected)?.aside).toBe("con tus cambios");
  });
});

describe("EpochSection", () => {
  const html = (epoch: { id: "clasica" } | undefined) =>
    renderToStaticMarkup(
      createElement(EpochSection, {
        theme: epoch ? clasica : neutral,
        epoch,
        origin: epoch ? epochOrigin("clasica") : undefined,
        previewer: undefined,
        onPick: () => {},
      }),
    );

  it("is a radiogroup of four with one Tab stop, on the card the site wears", () => {
    const out = html({ id: "clasica" });
    expect(out).toContain('role="radiogroup" aria-label="Épocas"');
    expect(out.match(/role="radio"/g)).toHaveLength(4);
    expect(out.match(/tabindex="0"/g)).toHaveLength(1);
    expect(out).toMatch(/aria-checked="true"[^>]*tabindex="0"[^>]*aria-label="Clásica"/);
  });

  it("says David's sentence under the cards while the site wears an época, and not before", () => {
    const sentence =
      "Sin época quita los adornos; los colores y la letra se quedan como están: cámbialos aquí.";
    expect(html({ id: "clasica" })).toContain(sentence);
    expect(html(undefined)).not.toContain(sentence);
  });

  it("declares the faces its «Aa» are drawn in", () => {
    const out = html(undefined);
    for (const family of ["EB Garamond", "Inter", "Rokkitt"])
      expect(out).toContain(`font-family:'${family}'`);
  });
});
