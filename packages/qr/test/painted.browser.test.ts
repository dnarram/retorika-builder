import { readFileSync } from "node:fs";
import { join } from "node:path";
import { type Browser, chromium } from "@playwright/test";
import { parseDocument, type Theme } from "@retorika/schema";
import { buildTheme, PALETTES, withPalette } from "@retorika/tokens";
import jsQR from "jsqr";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  contrast,
  encodeQr,
  QR_MIN_CONTRAST,
  type QrColours,
  QUIET_ZONE,
  qrColours,
  qrSvg,
} from "../src/index.ts";

/**
 * **The QR painted with its colour, and read from the pixels** (ADR 0095; David's note 3 approving sprint
 * 45): not the matrix — the SVG an owner downloads, rasterised by Chromium as a browser prints it, for every
 * palette and for the yellow logo whose fill cannot be read. A decoder this repository did not write reads
 * the address back from those pixels, and the contrast between a painted module and the painted ground is
 * measured there, at 4:1 or more. The case the rule exists for is in it: the yellow fill painted as it is
 * reads at 1.5:1, which is why the QR takes the ink.
 */

const ADDRESS = "https://tabernasantodomingo.es";
/** Pixels a module, as a phone's camera sees a card held at arm's length — and enough to sample one. */
const SCALE = 6;

const base = buildTheme({ paletteId: "neutral", typePairId: "modern-sans" });
const coloursOf = (theme: Theme) =>
  qrColours({
    surface: theme["color.surface"],
    ink: theme["color.ink"],
    primary: theme["color.primary"],
    fill: theme["color.fill"],
  });
const yellowTheme = parseDocument(
  JSON.parse(
    readFileSync(
      join(import.meta.dirname, "..", "..", "..", "fixtures", "documents", "logo-amarillo.json"),
      "utf8",
    ),
  ),
).theme;

const CASES: [string, QrColours][] = [
  ...PALETTES.map(
    (palette) => [palette.id, coloursOf(withPalette(base, palette.id))] as [string, QrColours],
  ),
  ["logo-amarillo", coloursOf(yellowTheme)],
];

interface Painted {
  width: number;
  height: number;
  pixels: number[];
}

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser?.close();
});

/** The SVG drawn by Chromium on a canvas at `SCALE` pixels a module, and its pixels handed back. */
async function paint(svg: string): Promise<Painted> {
  const page = await browser.newPage();
  try {
    return await page.evaluate(
      async ({ svg, scale }) => {
        const box = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
        if (!box) throw new Error("no viewBox");
        const width = Math.round(Number(box[1]) * scale);
        const height = Math.round(Number(box[2]) * scale);
        const img = new Image();
        img.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("no 2d context");
        context.drawImage(img, 0, 0, width, height);
        return {
          width,
          height,
          pixels: Array.from(context.getImageData(0, 0, width, height).data),
        };
      },
      { svg, scale: SCALE },
    );
  } finally {
    await page.close();
  }
}

/** The painted colour at the middle of a module, as `#RRGGBB`. */
function colourAt(painted: Painted, moduleX: number, moduleY: number): string {
  const x = Math.round((moduleX + 0.5) * SCALE);
  const y = Math.round((moduleY + 0.5) * SCALE);
  const at = (y * painted.width + x) * 4;
  return `#${[0, 1, 2]
    .map((i) => (painted.pixels[at + i] as number).toString(16).padStart(2, "0"))
    .join("")}`.toUpperCase();
}

function read(painted: Painted): string | null {
  const found = jsQR(Uint8ClampedArray.from(painted.pixels), painted.width, painted.height, {
    inversionAttempts: "dontInvert",
  });
  return found ? new TextDecoder().decode(Uint8Array.from(found.binaryData)) : null;
}

/** The painted contrast: the middle of the top-left finder's centre — always dark — against the quiet zone. */
function paintedContrast(painted: Painted): number {
  return contrast(colourAt(painted, QUIET_ZONE + 3, QUIET_ZONE + 3), colourAt(painted, 1, 1));
}

describe("the QR, painted and read back", () => {
  for (const [id, colours] of CASES) {
    it(`${id}: read from the pixels, the modules at 4:1 or more on the ground`, async () => {
      const svg = qrSvg(encodeQr(ADDRESS), {
        ...colours,
        lines: ["Taberna Santo Domingo", "tabernasantodomingo.es"],
      });
      const painted = await paint(svg);
      // Both asked whatever the first answers: a QR the decoder cannot read is also measured, so a
      // contrast that fell short says so in its own words.
      expect.soft(read(painted), `${id}: read back`).toBe(ADDRESS);
      expect(paintedContrast(painted), `${id}: painted contrast`).toBeGreaterThanOrEqual(
        QR_MIN_CONTRAST,
      );
    });
  }

  it("takes the ink for the yellow logo, whose fill painted as it is reads at 1.5:1", async () => {
    const yellow = CASES.find(([id]) => id === "logo-amarillo")?.[1];
    expect(yellow?.modulesFrom).toBe("ink");
    const fill = yellowTheme["color.fill"];
    if (!fill || !yellow) throw new Error("logo-amarillo has no fill");
    const asItIs = await paint(
      qrSvg(encodeQr(ADDRESS), { ...yellow, modules: fill, lines: ["Correos de barrio"] }),
    );
    expect(paintedContrast(asItIs)).toBeLessThan(QR_MIN_CONTRAST);
  });
});
