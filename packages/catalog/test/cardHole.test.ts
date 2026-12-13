import { describe, expect, it } from "vitest";
import { HOLE_AT_1_28 } from "../../schema/migrations/0029-an-entry-keeps-a-photograph.ts";
import { cardHole } from "../src/index.ts";

/**
 * **What a card shows when its entry has no photograph** (ADR 0093, David's decision of 13 December 2026):
 * the hole where the card requires one, nothing where it is optional — never the template's.
 */
describe("cardHole", () => {
  it("gives the hole where a card requires its photograph: «Galería» and «Equipo»", () => {
    for (const catalogId of ["gallery", "team"]) {
      expect(cardHole(catalogId, "photo")).toMatchObject({
        kind: "image",
        sample: "marcador",
        alt: "Marcador de foto: aquí irá tu foto",
      });
      expect(cardHole(catalogId, "photo")?.src.startsWith("data:image/svg+xml,")).toBe(true);
    }
  });

  it("gives nothing where the card does not require one, or does not declare the slot", () => {
    expect(cardHole("services", "photo")).toBeUndefined();
    expect(cardHole("prices", "photo")).toBeUndefined();
    expect(cardHole("gallery", "caption")).toBeUndefined();
    expect(cardHole("no-existe", "photo")).toBeUndefined();
  });

  /**
   * The migration down to 1.27.0 keeps a frozen copy of this hole, because the schema cannot import the
   * catalog. Equal on the day it was written; the day the catalog's hole changes, this is where it says
   * so, and the migration goes on drawing the hole it was written with — still a hole.
   */
  it("is the hole the migration down to 1.27.0 keeps a copy of", () => {
    expect(cardHole("gallery", "photo")).toEqual(HOLE_AT_1_28);
  });
});
