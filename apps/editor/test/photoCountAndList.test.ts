import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { imageSourcesOf, parseDocument, uploadSourcesOf } from "@retorika/schema";
import { describe, expect, it } from "vitest";
import { listPhotos } from "../src/editor/photoInventory.ts";

/**
 * **Counting is not listing** (sprint 44 día 2, David's adjustment 4). `uploadSourcesOf` counts the
 * files a download sends — what `/api/download` reads and the gate holds against `MAX_PHOTOS`.
 * `listPhotos` lists what the «Fotos» panel shows, with each row's page, section and crop. Two
 * functions over one walk, and this holds the difference between them to exactly what it is meant to
 * be, over every document in the corpus:
 *
 * - every file the panel lists is one the download sends (a `data:` marker is no file);
 * - what the download sends and the panel does not list is **exactly the backgrounds**, which are
 *   changed in «Estilo» and «Fondo» and not in «Fotos».
 *
 * The day an entry of a list carries a photograph (sprint 44 día 6) it is counted here before the panel
 * can list it; that exception is named in this file that day, and ends the day the editor can make one.
 */
const corpus = join(import.meta.dirname, "..", "..", "..", "fixtures", "documents");
const documents = readdirSync(corpus)
  .filter((name) => name.endsWith(".json"))
  .map((name) => ({
    name,
    doc: parseDocument(JSON.parse(readFileSync(join(corpus, name), "utf8"))),
  }));

describe("the count and the list", () => {
  it("reads more than a handful of documents, with backgrounds and logos among them", () => {
    expect(documents.length).toBeGreaterThan(30);
    const kinds = new Set(documents.flatMap(({ doc }) => imageSourcesOf(doc).map((s) => s.kind)));
    expect([...kinds].sort()).toEqual(["background", "element", "logo"]);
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
      const backgrounds = new Set(
        imageSourcesOf(doc)
          .filter((source) => source.kind === "background")
          .map((source) => source.src),
      );
      const unlisted = [...sent].filter((src) => !listed.has(src));
      expect(unlisted.sort()).toEqual([...backgrounds].filter((src) => !listed.has(src)).sort());
    });
  }
});
