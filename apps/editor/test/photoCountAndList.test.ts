import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { EMPTY_ANSWERS, generate } from "@retorika/generator";
import { imageSourcesOf, parseDocument, uploadSourcesOf } from "@retorika/schema";
import { describe, expect, it } from "vitest";
import { collectionCandidates } from "../src/editor/collectionCandidates.ts";
import { listPhotos } from "../src/editor/photoInventory.ts";

/**
 * **Counting is not listing** (sprint 44 día 2, David's adjustment 4). `uploadSourcesOf` counts the
 * files a download sends — what `/api/download` reads and the gate holds against `MAX_PHOTOS`.
 * `listPhotos` lists what the «Fotos» panel shows, with each row's page, section and crop. Two
 * functions over one walk, and this holds the difference between them to exactly what it is meant to
 * be, over every document in the corpus:
 *
 * - every file the panel lists is one the download sends (a `data:` marker is no file);
 * - what the download sends and the panel does not list is **the backgrounds**, which are changed in
 *   «Estilo» and «Fondo» and not in «Fotos»;
 * - **a ficha's photograph is listed** (sprint 44 día 7, ADR 0093 §6). On día 6 it was counted and not
 *   listed, under a named exception that held only while «Listas» could not make one; the day the offer
 *   opened — a «Galería» offered to a restaurant, asserted below — the exception expired and the rows
 *   arrived. Nothing a download sends is unlisted but the backgrounds.
 */
const corpus = join(import.meta.dirname, "..", "..", "..", "fixtures", "documents");
const documents = readdirSync(corpus)
  .filter((name) => name.endsWith(".json"))
  .map((name) => ({
    name,
    doc: parseDocument(JSON.parse(readFileSync(join(corpus, name), "utf8"))),
  }));

describe("the count and the list", () => {
  it("reads more than a handful of documents, with backgrounds, logos and a list's photographs among them", () => {
    expect(documents.length).toBeGreaterThan(30);
    const kinds = new Set(documents.flatMap(({ doc }) => imageSourcesOf(doc).map((s) => s.kind)));
    expect([...kinds].sort()).toEqual(["background", "element", "entry", "logo"]);
  });

  it("offers to make a list of a restaurant's «Galería», so a ficha's photograph can exist — and is listed", () => {
    // A restaurant is born with a «Galería» (ADR 0039): its cards carry photographs.
    const restaurant = generate({
      ...EMPTY_ANSWERS,
      businessName: "Taberna del Puerto",
      sector: "restaurante-bar",
    }).document;
    const gallery = restaurant.pages
      .flatMap((page) => page.sections)
      .find((section) => section.preset.catalogId === "gallery");
    if (!gallery) throw new Error("a restaurant is born with a gallery");
    const offered = collectionCandidates(restaurant).some((each) => each.sectionId === gallery.id);
    expect(offered).toBe(true);
  });

  /**
   * **What is never drawn is not counted** (David's decision of 13 December 2026, ADR 0093): a card's
   * bound photograph keeps no photograph of its own, so nothing of the template's is sent, listed or
   * carried. `lista-con-fotos` sends its cover, its entries' photographs and its fichas' cover — the hole
   * and the ficha with nothing send nothing.
   */
  it("counts nothing of a card's template: it keeps no photograph of its own", () => {
    for (const { name, doc } of documents) {
      for (const page of doc.pages) {
        for (const section of page.sections) {
          for (const list of section.content) {
            if (!list.binding || list.binding.field !== undefined) continue;
            for (const item of list.items ?? []) {
              for (const leaf of item.elements) {
                if (leaf.role === "image" && leaf.binding?.field !== undefined) {
                  expect(leaf.value, `${name}: ${leaf.id}`).toBeUndefined();
                }
              }
            }
          }
        }
      }
    }
    const list = documents.find(({ name }) => name === "lista-con-fotos.json")?.doc;
    if (!list) throw new Error("missing lista-con-fotos");
    expect(uploadSourcesOf(list).sort()).toEqual(
      [
        "assets/clinica.svg",
        "assets/gallery-square.svg",
        "assets/portada.png",
        "assets/rosario.svg",
      ].sort(),
    );
  });

  for (const { name, doc } of documents) {
    it(`${name}: every listed file is sent, and only the backgrounds are sent unlisted`, () => {
      const sent = new Set(uploadSourcesOf(doc));
      const listed = new Set(
        listPhotos(doc)
          .map((photo) => photo.src)
          .filter((src) => !src.startsWith("data:")),
      );
      for (const src of listed) expect(sent.has(src), src).toBe(true);
      const allowedUnlisted = new Set(
        imageSourcesOf(doc)
          .filter((source) => source.kind === "background")
          .map((source) => source.src),
      );
      const unlisted = [...sent].filter((src) => !listed.has(src));
      expect(unlisted.sort()).toEqual(
        [...allowedUnlisted].filter((src) => sent.has(src) && !listed.has(src)).sort(),
      );
    });
  }
});
