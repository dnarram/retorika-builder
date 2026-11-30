import { describe, expect, it } from "vitest";
import { autoScrollStep, sectionDropIndex, sectionGapAt } from "../src/editor/sectionDrop.ts";

/** Five sections of 400 px, a cover first and a footer last — which no longer closes a gap. */
const boxes = ["cover", "a", "b", "c", "footer"].map((id, at) => ({
  id,
  top: at * 400,
  bottom: at * 400 + 400,
}));

describe("sectionGapAt", () => {
  it("finds the nearest gap between the sections", () => {
    expect(sectionGapAt(boxes, 790)).toEqual({ index: 2, y: 800 });
    expect(sectionGapAt(boxes, 1250)).toEqual({ index: 3, y: 1200 });
  });

  it("offers the gap above the cover and the one below the footer, like «Subir» and «Bajar» (sprint 42 día 3)", () => {
    // Día 11 closed the two ends; David's answer 6 opened them: the line is drawn above the cover
    // and below the footer, and letting go there puts a section first or last.
    expect(sectionGapAt(boxes, -50)).toEqual({ index: 0, y: 0 });
    expect(sectionGapAt(boxes, 150)).toEqual({ index: 0, y: 0 });
    expect(sectionGapAt(boxes, 5000)).toEqual({ index: 5, y: 2000 });
  });

  it("has n + 1 gaps for n sections, and none for none", () => {
    expect(sectionGapAt([], 100)).toBeNull();
    const one = boxes.slice(0, 1);
    expect(sectionGapAt(one, 100)).toEqual({ index: 0, y: 0 });
    expect(sectionGapAt(one, 300)).toEqual({ index: 1, y: 400 });
  });
});

describe("sectionDropIndex", () => {
  it("counts the carried section out below itself", () => {
    // «a» (1) let go above «c» (gap 3) ends third — index 2 — two places down is one gap further.
    expect(sectionDropIndex(1, { index: 3, y: 0 })).toBe(2);
    expect(sectionDropIndex(1, { index: 4, y: 0 })).toBe(3);
    // Upwards nothing is counted out.
    expect(sectionDropIndex(3, { index: 1, y: 0 })).toBe(1);
  });

  it("writes nothing at its own two gaps", () => {
    expect(sectionDropIndex(2, { index: 2, y: 0 })).toBeNull();
    expect(sectionDropIndex(2, { index: 3, y: 0 })).toBeNull();
  });
});

describe("autoScrollStep", () => {
  it("is still outside the bands, and faster the deeper the hand goes into one", () => {
    expect(autoScrollStep(400, 800, 60, 24)).toBe(0);
    expect(autoScrollStep(30, 800, 60, 24)).toBe(-12);
    expect(autoScrollStep(0, 800, 60, 24)).toBe(-24);
    expect(autoScrollStep(770, 800, 60, 24)).toBe(12);
    expect(autoScrollStep(900, 800, 60, 24)).toBe(24);
  });

  it("does nothing with no band or no viewport", () => {
    expect(autoScrollStep(0, 800, 0, 24)).toBe(0);
    expect(autoScrollStep(0, 0, 60, 24)).toBe(0);
  });
});
