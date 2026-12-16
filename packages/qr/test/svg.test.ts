import { describe, expect, it } from "vitest";
import { encodeQr, QUIET_ZONE, qrSvg } from "../src/index.ts";

/** **The QR as a page to print** (ADR 0095): the ground, the modules, the quiet zone and the two lines. */
const matrix = encodeQr("https://tabernasantodomingo.es");
const colours = { modules: "#7F1D1D", background: "#FFF8F6", text: "#1C1917" };

describe("qrSvg", () => {
  it("draws the ground, the modules in one path, and the name in bold over the address", () => {
    const svg = qrSvg(matrix, {
      ...colours,
      lines: ["Taberna Santo Domingo", "tabernasantodomingo.es"],
    });
    const side = matrix.size + 2 * QUIET_ZONE;
    expect(svg).toMatch(
      new RegExp(`^<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} `),
    );
    expect(svg).toContain(`<rect width="${side}"`);
    expect(svg).toContain('fill="#FFF8F6"');
    expect(svg.match(/<path /g)).toHaveLength(1);
    expect(svg).toContain('<path fill="#7F1D1D" shape-rendering="crispEdges"');
    expect(svg).toMatch(/font-weight="700"[^>]*>Taberna Santo Domingo<\/text>/);
    expect(svg).toContain(">tabernasantodomingo.es</text>");
    // In millimetres, so a print comes out at its size: 1.2 mm a module.
    expect(svg).toContain(`width="${Math.round(side * 1.2 * 100) / 100}mm"`);
  });

  it("keeps the quiet zone clear: no module within four of the edge, no word inside it", () => {
    const svg = qrSvg(matrix, { ...colours, lines: ["Taberna", "x.es"] });
    const side = matrix.size + 2 * QUIET_ZONE;
    const moves = [...svg.matchAll(/M(\d+) (\d+)h(\d+)/g)].map((m) => m.slice(1).map(Number));
    for (const [x, y, length] of moves) {
      expect(x).toBeGreaterThanOrEqual(QUIET_ZONE);
      expect(y).toBeGreaterThanOrEqual(QUIET_ZONE);
      expect((x as number) + (length as number)).toBeLessThanOrEqual(side - QUIET_ZONE);
      expect(y).toBeLessThan(side - QUIET_ZONE);
    }
    const baselines = [...svg.matchAll(/<text x="[\d.]+" y="([\d.]+)" font-size="([\d.]+)"/g)].map(
      (m) => [Number(m[1]), Number(m[2])],
    );
    // The first line's top, a baseline less its size, is below the zone under the code.
    expect((baselines[0]?.[0] as number) - (baselines[0]?.[1] as number)).toBeGreaterThanOrEqual(
      side,
    );
  });

  it("fits a line too long for the card instead of cutting it", () => {
    const long = `https://${"a".repeat(80)}.es`;
    const svg = qrSvg(matrix, { ...colours, lines: ["Taberna", long] });
    expect(svg).toContain(`>${long}</text>`);
    expect(svg).toMatch(/textLength="[\d.]+" lengthAdjust="spacingAndGlyphs">https:/);
    expect(qrSvg(matrix, { ...colours, lines: ["Taberna", "x.es"] })).not.toContain("textLength");
  });

  it("writes the words as text, never as markup", () => {
    const svg = qrSvg(matrix, { ...colours, lines: ['Bar <b>"Pepe" & Co\'s</b>'] });
    expect(svg).toContain(">Bar &lt;b&gt;&quot;Pepe&quot; &amp; Co&apos;s&lt;/b&gt;</text>");
    expect(svg).not.toContain("<b>");
  });

  it("refuses a colour that is not #rrggbb, which would be written into the file", () => {
    expect(() => qrSvg(matrix, { ...colours, modules: "red", lines: [] })).toThrow(
      /modules is not/,
    );
    expect(() => qrSvg(matrix, { ...colours, background: '#FFF"/><script>', lines: [] })).toThrow(
      /background is not/,
    );
  });
});
