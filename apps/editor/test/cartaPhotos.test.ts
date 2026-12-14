import { readFileSync } from "node:fs";
import { join } from "node:path";
import { entryPageSection } from "@retorika/catalog";
import { addEntryPage, parseDocument, type RetorikaDocument } from "@retorika/schema";
import { describe, expect, it } from "vitest";
import { historiesReducer, initHistories } from "../src/editor/documentHistory.ts";
import {
  countPhotos,
  listPhotoSlots,
  listPhotos,
  photoLeafPlaces,
} from "../src/editor/photoInventory.ts";

/**
 * **The carta with photographs, and what warns** (sprint 44 día 9, David's adjustment 2 and decision
 * *i*): a hole is a gap only where a section showing it requires the photograph. `carta-con-fotos` has a
 * service and a dish with the owner's photograph and one each with a stray marker, and an «Equipo» list —
 * Lola with her photograph, Andrés with the hole, Marta with none — shown in «Equipo» and in «Servicios».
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
const without = (doc: RetorikaDocument, sectionIds: readonly string[]): RetorikaDocument => ({
  ...doc,
  pages: doc.pages.map((page) => ({
    ...page,
    sections: page.sections.filter((section) => !sectionIds.includes(section.id)),
  })),
});

describe("what a carta's photographs count", () => {
  it("warns of the two holes «Equipo» draws, and never of the carta's or the service's marker", () => {
    const doc = fixture("carta-con-fotos");
    const empty = listPhotos(doc).filter((photo) => photo.state === "empty");
    expect(empty.map((photo) => photo.entryName)).toEqual(["Andrés", "Marta"]);
    // The two loose markers, in slots the card takes or leaves, are not listed at all.
    expect(
      listPhotos(doc).filter(
        (photo) => photo.sectionId === "sec-servicios" || photo.sectionId === "sec-carta",
      ),
    ).toHaveLength(2);
    expect(countPhotos(doc).empty).toBe(2);
  });

  it("decision i: the same list shown only where the photograph is optional warns of nothing", () => {
    const doc = without(fixture("carta-con-fotos"), ["sec-equipo"]);
    expect(countPhotos(doc).empty).toBe(0);
    // Lola's photograph is still hers and still listed.
    expect(listPhotos(doc).filter((photo) => photo.kind === "entry")).toHaveLength(1);
  });

  it("decision i, with a page per ficha: the page draws Andrés's hole, so that one warns", () => {
    const shownInServices = without(fixture("carta-con-fotos"), ["sec-equipo"]);
    const withPage = addEntryPage(shownInServices, "col-equipo", "name", "Ficha", entryPageSection);
    const empty = listPhotos(withPage).filter((photo) => photo.state === "empty");
    // Andrés's marker, which his page draws; and the page's own cover, which the catalog's page is born
    // with as the marker — what Marta's page shows, having no photograph — counted once, as itself.
    expect(empty.filter((photo) => photo.kind === "entry").map((photo) => photo.entryName)).toEqual(
      ["Andrés"],
    );
    expect(empty.filter((photo) => photo.kind === "element").map((photo) => photo.pageId)).toEqual([
      withPage.pages[1]?.id,
    ]);
  });

  it("a carta without a single photograph warns of nothing", () => {
    const doc = without(fixture("carta-con-fotos"), ["sec-equipo", "sec-equipo-servicios"]);
    const bare: RetorikaDocument = {
      ...doc,
      collections: [],
      pages: doc.pages.map((page) => ({
        ...page,
        sections: page.sections.map((section) => ({
          ...section,
          content: section.content.map((el) =>
            el.role !== "list"
              ? el
              : {
                  ...el,
                  items: (el.items ?? []).map((item) => ({
                    ...item,
                    elements: item.elements.filter(
                      (child) =>
                        child.role !== "image" ||
                        (child.value?.kind === "image" && child.value.sample !== undefined),
                    ),
                  })),
                },
          ),
        })),
      })),
    };
    // Only the two stray markers are left on the carta's cards, and they say nothing.
    expect(countPhotos(bare).empty).toBe(0);
  });
});

describe("the doors to a list's first photograph", () => {
  it("offers the photograph a carta's lines take, before any dish has one", () => {
    const doc = fixture("una-pagina-por-ficha");
    expect(listPhotoSlots(doc, "col-carta")).toEqual(["photo"]);
    expect(photoLeafPlaces(doc, "col-carta", "photo")).toEqual([
      { sectionId: "sec-prices", slotOrder: ["photo", "name", "description", "price"] },
    ]);
    expect(photoLeafPlaces(doc, "col-carta", "nombre")).toEqual([]);
  });

  it("puts a dish's photograph in one step that «Deshacer» takes back whole", () => {
    const start = initHistories([fixture("una-pagina-por-ficha")]);
    const before = start[0]?.present.document;
    const value = {
      kind: "image" as const,
      src: "foto-ficha-col-carta-entry-2-photo.jpg",
      alt: "x",
    };
    const after = historiesReducer(start, {
      type: "putEntryPhoto",
      variant: 0,
      collectionId: "col-carta",
      entryId: "entry-2",
      field: "photo",
      value,
    });
    const doc = after[0]?.present.document;
    expect(doc?.collections[0]?.entries[1]?.fields["photo"]).toEqual(value);
    const template = doc?.pages[0]?.sections[1]?.content.find((el) => el.role === "list")
      ?.items?.[0];
    expect(template?.elements[0]).toMatchObject({ role: "image", slot: "photo" });
    expect(after[0]?.past).toHaveLength(1);
    expect(historiesReducer(after, { type: "undo", variant: 0 })[0]?.present.document).toEqual(
      before,
    );
  });

  it("puts a service's own photograph first in its card, and nowhere when the card is gone", () => {
    const start = initHistories([fixture("carta-con-fotos")]);
    const put = (itemId: string) =>
      historiesReducer(start, {
        type: "putCardPhoto",
        variant: 0,
        sectionId: "sec-servicios",
        item: { list: "services", id: itemId },
        slot: "photo",
        value: { kind: "image", src: "foto-sec-servicios-item-2-photo.jpg", alt: "Cenas" },
        slotOrder: ["photo", "title", "description"],
      });
    const card = put("item-2")[0]?.present.document.pages[0]?.sections[1]?.content.find(
      (el) => el.role === "list",
    )?.items?.[1];
    expect(card?.elements.map((el) => el.slot)).toEqual(["photo", "title"]);
    expect(card?.elements[0]?.value).toMatchObject({ src: "foto-sec-servicios-item-2-photo.jpg" });
    // A card taken away while the photograph was being prepared: nothing happens.
    expect(put("item-9")).toBe(start);
  });
});
