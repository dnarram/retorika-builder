import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cardHole } from "@retorika/catalog";
import { parseDocument, type RetorikaDocument } from "@retorika/schema";
import { describe, expect, it } from "vitest";
import { addableFields, photoRowsOf } from "../src/editor/fichaFields.ts";
import { pointOffered } from "../src/editor/photoInventory.ts";

/**
 * **The two rules of «Listas» that sprint 44 left without a test of their own** (días 7 and 8, named in
 * REVIEW), moved out of the panel at the close so they can be held: a new ficha is born without a
 * photograph, and «Punto» is never offered on the hole.
 */

const fixture = (name: string): RetorikaDocument =>
  parseDocument(
    JSON.parse(
      readFileSync(
        join(import.meta.dirname, "..", "..", "..", "fixtures", "documents", `${name}.json`),
        "utf8",
      ),
    ),
  );

describe("a new ficha (sprint 44 día 7)", () => {
  it("is born with the card's words and no photograph, even where every ficha has one", () => {
    const doc = fixture("lista-con-fotos");
    const collection = doc.collections[0];
    if (!collection) throw new Error("no list");
    const fields = addableFields(collection, [{ catalogId: "gallery" }]);
    expect(fields).toBeDefined();
    expect(fields).not.toHaveProperty("photo");
    expect(fields?.["caption"]).toEqual({ text: "Escribe aquí de qué es esta foto" });
  });

  it("still offers the photograph's row on it, from the sections that show the list", () => {
    const doc = fixture("una-pagina-por-ficha");
    const collection = doc.collections[0];
    if (!collection) throw new Error("no list");
    // A carta of words alone: no ficha carries a photograph, and «Precios» takes one.
    expect(photoRowsOf(doc, collection)).toEqual(["photo"]);
  });
});

describe("«Punto» (sprint 44 día 8)", () => {
  const own = { kind: "image" as const, src: "a.jpg", alt: "a" };
  const hole = cardHole("gallery", "photo");

  it("is offered on a photograph of a list shown cropped", () => {
    expect(pointOffered(own, true)).toBe(true);
    expect(pointOffered({ ...own, sample: "restaurante-bar.03" }, true)).toBe(true);
  });

  it("is never offered on the hole, on a ficha with none, on words, or where nothing crops", () => {
    expect(pointOffered(hole, true)).toBe(false);
    expect(pointOffered(undefined, true)).toBe(false);
    expect(pointOffered({ text: "La barra" }, true)).toBe(false);
    expect(pointOffered(own, false)).toBe(false);
  });
});
