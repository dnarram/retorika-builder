import type { QrMatrix } from "./encode.ts";

/**
 * **The QR as a page to print** (ADR 0095): the modules on their ground, the quiet zone the standard asks for
 * — four modules, which no word enters — and **the site's name and its address written underneath**, so a
 * card on a table says where it leads to somebody who does not scan it (David's note 3). Sized in
 * millimetres, so printed from the browser it comes out the size it was drawn: 1.2 mm a module, 44 mm across
 * for an address of thirty characters.
 *
 * Deterministic, as the matrix is: the same matrix and the same words are the same bytes.
 */

export interface QrSvgOptions {
  modules: string;
  background: string;
  text: string;
  /** The name, then the address: each a line under the code, the first in bold. */
  lines: readonly string[];
  /** The letter of the words. A printed card has no web fonts, so a system stack. */
  fontFamily?: string;
}

/** The standard's quiet zone, in modules. */
export const QUIET_ZONE = 4;
/** The printed size of a module. */
const MODULE_MM = 1.2;
const FIRST_LINE = 3.2;
const OTHER_LINE = 2.4;
const LEADING = 1.35;
/** The average advance of a sans-serif letter, in em: enough to tell when a line would not fit. */
const AVERAGE_ADVANCE = 0.56;
const SYSTEM_STACK = "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** A number written short and the same every time. */
function n(value: number): string {
  return String(Math.round(value * 100) / 100);
}

const HEX = /^#[0-9A-F]{6}$/i;

export function qrSvg(matrix: QrMatrix, options: QrSvgOptions): string {
  for (const [name, colour] of [
    ["modules", options.modules],
    ["background", options.background],
    ["text", options.text],
  ] as const) {
    if (!HEX.test(colour)) throw new Error(`qrSvg: ${name} is not a #rrggbb colour: ${colour}`);
  }
  const lines = options.lines.map((line) => line.trim()).filter((line) => line !== "");
  const side = matrix.size + 2 * QUIET_ZONE;
  // One horizontal run of dark modules at a time: a path of rows, the same for the same matrix.
  const runs: string[] = [];
  matrix.modules.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (!row[x]) {
        x += 1;
        continue;
      }
      let end = x;
      while (end < row.length && row[end]) end += 1;
      runs.push(`M${x + QUIET_ZONE} ${y + QUIET_ZONE}h${end - x}v1h-${end - x}z`);
      x = end;
    }
  });

  const font = options.fontFamily ?? SYSTEM_STACK;
  const words: string[] = [];
  let baseline = side;
  lines.forEach((line, index) => {
    const size = index === 0 ? FIRST_LINE : OTHER_LINE;
    baseline += size * (index === 0 ? 1 : LEADING);
    const room = side - 2;
    const estimate = [...line].length * size * AVERAGE_ADVANCE;
    // A line that would run past the card is fitted to it, never cut: an address has to be read whole.
    const fit = estimate > room ? ` textLength="${n(room)}" lengthAdjust="spacingAndGlyphs"` : "";
    words.push(
      `<text x="${n(side / 2)}" y="${n(baseline)}" font-size="${n(size)}"${index === 0 ? ' font-weight="700"' : ""} text-anchor="middle"${fit}>${escapeXml(line)}</text>`,
    );
  });
  const height = lines.length > 0 ? baseline + 2 : side;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${n(height)}" width="${n(side * MODULE_MM)}mm" height="${n(height * MODULE_MM)}mm">`,
    `<rect width="${side}" height="${n(height)}" fill="${options.background.toUpperCase()}"/>`,
    `<path fill="${options.modules.toUpperCase()}" shape-rendering="crispEdges" d="${runs.join("")}"/>`,
    ...(words.length > 0
      ? [
          `<g fill="${options.text.toUpperCase()}" font-family="${escapeXml(font)}">`,
          ...words,
          "</g>",
        ]
      : []),
    "</svg>",
    "",
  ].join("\n");
}
