import { describe, expect, it } from "vitest";
import { entryPageSection } from "../src/index.ts";

/**
 * **The cover a page per entry is born with** (ADR 0040 §6), and since 1.28.0 its photograph (ADR 0093
 * §5): bound to the entries' first photograph when they carry one, so each entry's page shows its own;
 * the catalog's marker, the same on every page, for a list of words alone — as before.
 */
describe("entryPageSection", () => {
  const base = { sectionId: "sec-ficha", collectionId: "col-galeria", titleField: "caption" };
  const photoOf = (section: ReturnType<typeof entryPageSection>) =>
    section.content.find((element) => element.value?.kind === "image");

  it("binds the cover's photograph to the entries' first photograph", () => {
    const section = entryPageSection({
      ...base,
      fields: ["caption"],
      photoFields: ["photo", "zz"],
    });
    expect(photoOf(section)?.binding).toEqual({ collectionId: "col-galeria", field: "photo" });
    // The headline reads the title field, and no body is drawn when no other field of words exists.
    const headline = section.content.find((element) => element.slot === "headline");
    expect(headline?.binding).toEqual({ collectionId: "col-galeria", field: "caption" });
    expect(section.content.some((element) => element.slot === "body")).toBe(false);
  });

  it("keeps the marker, unbound, for a list of words alone", () => {
    const section = entryPageSection({ ...base, fields: ["caption", "detalle"], photoFields: [] });
    expect(photoOf(section)?.binding).toBeUndefined();
    const body = section.content.find((element) => element.slot === "body");
    expect(body?.binding).toEqual({ collectionId: "col-galeria", field: "detalle" });
  });
});
