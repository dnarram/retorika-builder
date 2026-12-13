import { SWEEP_WIDTHS, type SweepWidth } from "@retorika/renderer";
import { describe, expect, it } from "vitest";
import {
  DESKTOP_LAYOUT_WIDTH,
  NARROWEST_WIDTH,
  type OverflowFinding,
} from "../src/editor/overflowCheck.ts";
import {
  overflowBody,
  overflowFoot,
  overflowGroupHeading,
  overflowTitle,
  widthsOf,
} from "../src/editor/overflowWords.ts";
import es from "../src/locales/es.json" with { type: "json" };

/**
 * **The overflow warning says the widths it found, and only those** (sprint 44 día 3). The check
 * measures at the three widths of `SWEEP_WIDTHS`; each of the seven combinations a document can
 * overflow at is said here, so a sentence can never name a device where nothing ran out.
 */
const DEVICE: Record<SweepWidth, string> = {
  320: "en el móvil",
  768: "en una tableta",
  1280: "en un ordenador",
};

const finding = (width: SweepWidth, sectionId = "sec-cover"): OverflowFinding => ({
  pageId: "home",
  width,
  sectionId,
  over: 12,
});

/** Every non-empty subset of the three widths, narrowest first. */
const COMBINATIONS: SweepWidth[][] = [1, 2, 3, 4, 5, 6, 7].map((mask) =>
  SWEEP_WIDTHS.filter((_, index) => mask & (1 << index)),
);

describe("the widths", () => {
  it("are the narrowest phone, a tablet and the desktop the canvas lays out at", () => {
    expect([...SWEEP_WIDTHS]).toEqual([320, 768, 1280]);
    expect(NARROWEST_WIDTH).toBe(SWEEP_WIDTHS[0]);
    expect(DESKTOP_LAYOUT_WIDTH).toBe(SWEEP_WIDTHS.at(-1));
  });

  it("each have their words", () => {
    const strings = es as Record<string, string>;
    for (const width of SWEEP_WIDTHS) {
      expect(strings[`editor.download.overflow.where.${width}`], `where.${width}`).toBeTruthy();
      expect(overflowGroupHeading(width)).toContain(String(width));
    }
  });
});

describe("the overflow warning's words", () => {
  for (const widths of COMBINATIONS) {
    it(`names ${widths.join(" + ")} and no other width`, () => {
      const findings = widths.map((width) => finding(width));
      expect(widthsOf(findings)).toEqual(widths);
      const title = overflowTitle(widthsOf(findings));
      for (const width of SWEEP_WIDTHS) {
        expect(title.includes(DEVICE[width]), `${title} / ${width}`).toBe(widths.includes(width));
      }
      for (const canLook of [true, false]) {
        const foot = overflowFoot(widthsOf(findings), canLook);
        expect(foot.includes("«Ver en móvil»")).toBe(widths.includes(320));
        expect(foot.includes("«Ver en ordenador»")).toBe(widths.includes(1280));
        // The button is named only where the warning offers it (sprint 44 día 4).
        expect(foot.includes("«Verlo a 768 px»")).toBe(canLook && widths.includes(768));
        expect(foot.endsWith("También puedes descargarla igual.")).toBe(true);
      }
    });
  }

  it("joins two with «y» and three with a comma and «y»", () => {
    expect(overflowTitle([320])).toBe("Algo se sale en el móvil");
    expect(overflowTitle([320, 768])).toBe("Algo se sale en el móvil y en una tableta");
    expect(overflowTitle([320, 768, 1280])).toBe(
      "Algo se sale en el móvil, en una tableta y en un ordenador",
    );
  });

  it("counts one section that runs out at two widths as one part", () => {
    expect(overflowBody([finding(320), finding(768)])).toMatch(/^Hay una parte/);
    expect(overflowBody([finding(320), finding(768, "sec-otra")])).toMatch(/^Hay 2 partes/);
  });
});
