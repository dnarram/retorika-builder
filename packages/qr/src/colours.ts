/**
 * **The colours a QR is painted in** (ADR 0095; David's note 3 approving sprint 45): the brand's colour where a
 * reader can still see it, and a dark ink where it cannot. A QR is read by a camera from a printed card, so
 * what is measured is what a reader needs with margin: **4:1 between the modules and the ground** — and the
 * words under it, which a person reads, at the 4.5 of text.
 *
 * - **The ground is light**: the palette's surface when it is light, white when it is dark. Dark modules on a
 *   light ground is the polarity every reader reads; the inverted one many do not.
 * - **The modules are the fill** (the brand's colour, exact: `color.fill`, or the primary without one) when it
 *   clears 4:1 on that ground; else the ink; else the surface — which is the dark one in a dark palette; else
 *   black. A yellow logo's fill, 1.5:1 on white, is the case this exists for.
 * - **The words** are the ink, or the surface, or black: the first that clears 4.5:1.
 *
 * The contrast is WCAG's, written here so this package has no dependency; `colours.test.ts` holds it equal to
 * the schema's over every palette.
 */

/** What a reader needs between the modules and the ground, with margin. */
export const QR_MIN_CONTRAST = 4;
/** What the words under the code need: the AA of text. */
export const QR_TEXT_CONTRAST = 4.5;

export interface QrThemeColours {
  surface: string;
  ink: string;
  primary: string;
  /** The brand's colour exact, when the theme carries one (ADR 0074). */
  fill?: string | undefined;
}

export interface QrColours {
  background: string;
  modules: string;
  text: string;
  /** Which colour the modules took, so the panel can say why a QR is not in the brand's colour. */
  modulesFrom: "fill" | "ink" | "surface" | "black";
}

const WHITE = "#FFFFFF";
const BLACK = "#000000";

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance of a `#rrggbb`. */
export function luminance(hex: string): number {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) throw new Error(`qr: not a #rrggbb colour: ${hex}`);
  const [r, g, b] = [match[1], match[2], match[3]].map((part) =>
    channel(Number.parseInt(part as string, 16)),
  );
  return 0.2126 * (r as number) + 0.7152 * (g as number) + 0.0722 * (b as number);
}

/** WCAG contrast ratio of two `#rrggbb`. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

export function qrColours(theme: QrThemeColours): QrColours {
  const background = luminance(theme.surface) >= 0.5 ? theme.surface.toUpperCase() : WHITE;
  const candidates: [QrColours["modulesFrom"], string][] = [
    ["fill", theme.fill ?? theme.primary],
    ["ink", theme.ink],
    ["surface", theme.surface],
    ["black", BLACK],
  ];
  const [modulesFrom, modules] = candidates.find(
    ([, colour]) => contrast(colour, background) >= QR_MIN_CONTRAST,
  ) as [QrColours["modulesFrom"], string];
  const text =
    [theme.ink, theme.surface, BLACK].find(
      (colour) => contrast(colour, background) >= QR_TEXT_CONTRAST,
    ) ?? BLACK;
  return { background, modules: modules.toUpperCase(), text: text.toUpperCase(), modulesFrom };
}
