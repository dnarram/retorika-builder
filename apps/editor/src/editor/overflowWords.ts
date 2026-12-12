import { SWEEP_WIDTHS, type SweepWidth } from "@retorika/renderer";
import es from "../locales/es.json" with { type: "json" };
import type { OverflowFinding } from "./overflowCheck.ts";

/**
 * **What the overflow warning says, for whichever widths it found something at** (sprint 44 día 3).
 * Until that day the check measured at 320 alone and the dialog said «Algo se sale en el móvil»; it
 * measures at the three widths of `SWEEP_WIDTHS` now, so every sentence is built from the widths it
 * actually found — a title that says «en una tableta» when only the phone overflowed would be a
 * number in a sentence that is false for one of its values.
 *
 * The words for each width are in `es.json` under the width's own number, and
 * `test/overflowWords.test.ts` fails if a width of `SWEEP_WIDTHS` has none.
 */

/** The widths present in the findings, narrowest first, each once. */
export function widthsOf(findings: readonly OverflowFinding[]): SweepWidth[] {
  return SWEEP_WIDTHS.filter((width) => findings.some((finding) => finding.width === width));
}

function words(key: string): string {
  const said = (es as Record<string, string>)[key];
  if (said === undefined) throw new Error(`overflowWords: no text for «${key}»`);
  return said;
}

/** «en el móvil», «en el móvil y en una tableta», «en el móvil, en una tableta y en un ordenador». */
function joined(parts: readonly string[]): string {
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")}${words("editor.download.overflow.and")}${parts.at(-1)}`;
}

export function overflowTitle(widths: readonly SweepWidth[]): string {
  return words("editor.download.overflow.title").replace(
    "{where}",
    joined(widths.map((width) => words(`editor.download.overflow.where.${width}`))),
  );
}

/** How many parts of the site: one section that runs out at two widths is one part. */
export function overflowBody(findings: readonly OverflowFinding[]): string {
  const parts = new Set(
    findings.map((finding) => `${finding.pageId}/${finding.sectionId ?? finding.label ?? ""}`),
  ).size;
  return parts === 1
    ? words("editor.download.overflow.body.one")
    : words("editor.download.overflow.body.many").replace("{n}", String(parts));
}

/** The heading over one width's rows: the device and the width in pixels. */
export function overflowGroupHeading(width: SweepWidth): string {
  return words(`editor.download.overflow.group.${width}`);
}

/** The usual causes, then where the owner can see it today: the device views the canvas has. */
export function overflowFoot(widths: readonly SweepWidth[]): string {
  const look = widths
    .map((width) => (es as Record<string, string>)[`editor.download.overflow.look.${width}`])
    .filter((said): said is string => said !== undefined);
  return [words("editor.download.overflow.foot"), ...look].join(" ");
}
