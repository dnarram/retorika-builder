import { EMPTY_ANSWERS, generate } from "@retorika/generator";
import { render } from "@retorika/renderer";
import {
  collectionFromList,
  parseDocument,
  type RetorikaDocument,
  setElementImageSrc,
  setEntryField,
} from "@retorika/schema";
import { describe, expect, it } from "vitest";
import { historiesReducer, initHistories } from "../src/editor/documentHistory.ts";
import { downloadGateFor } from "../src/editor/downloadGate.ts";
import { countPhotos, listPhotos } from "../src/editor/photoInventory.ts";
import { entryPhotoSrcFor } from "../src/editor/photos.ts";

/**
 * **A «Galería» becomes a list, and each photograph is what it was** (sprint 44 día 7, David's
 * adjustment 3 and ADR 0093 §3): on a restaurant's generated gallery — four bank photographs — with one
 * made the owner's and one made the hole first, so the three kinds a card can carry are all there.
 */
const MARKER = "data:image/svg+xml,%3Csvg%2F%3E";

function restaurantGallery(): { doc: RetorikaDocument; sectionId: string } {
  const generated = generate({
    ...EMPTY_ANSWERS,
    businessName: "Taberna del Puerto",
    sector: "restaurante-bar",
  }).document;
  const section = generated.pages
    .flatMap((page) => page.sections)
    .find((candidate) => candidate.preset.catalogId === "gallery");
  if (!section) throw new Error("a restaurant is born with a gallery (ADR 0039)");
  const list = section.content.find((element) => element.role === "list");
  const photoIds = (list?.items ?? []).map(
    (item) => item.elements.find((element) => element.role === "image")?.id ?? "",
  );
  expect(photoIds).toHaveLength(4);
  // Card 2's photograph the owner's, as «Cambiar» writes it; card 3's the hole, as a card is born.
  let doc = setElementImageSrc(
    generated,
    { sectionId: section.id, elementId: photoIds[1] ?? "" },
    "foto-propia.jpg",
  );
  doc = parseDocument({
    ...doc,
    pages: doc.pages.map((page) => ({
      ...page,
      sections: page.sections.map((candidate) =>
        candidate.id !== section.id
          ? candidate
          : {
              ...candidate,
              content: candidate.content.map((element) =>
                element.role !== "list"
                  ? element
                  : {
                      ...element,
                      items: element.items?.map((item, index) =>
                        index !== 2
                          ? item
                          : {
                              ...item,
                              elements: item.elements.map((leaf) =>
                                leaf.role !== "image"
                                  ? leaf
                                  : {
                                      ...leaf,
                                      value: {
                                        kind: "image",
                                        src: MARKER,
                                        alt: "",
                                        sample: "marcador",
                                      },
                                    },
                              ),
                            },
                      ),
                    },
              ),
            },
      ),
    })),
  });
  return { doc, sectionId: section.id };
}

describe("a restaurant's gallery turned into a list", () => {
  const before = restaurantGallery();
  const after = collectionFromList(before.doc, before.sectionId, "photos", "Fotos de trabajos");
  const collection = after.collections.find((each) => each.name === "Fotos de trabajos");
  if (!collection) throw new Error("the list was not made");

  const cardPhotos = (doc: RetorikaDocument) =>
    doc.pages
      .flatMap((page) => page.sections)
      .find((section) => section.id === before.sectionId)
      ?.content.find((element) => element.role === "list")
      ?.items?.map((item) => item.elements.find((element) => element.role === "image")?.value);

  it("hands each card's photograph over as it was: the bank's with its mark, the owner's, the hole", () => {
    const was = cardPhotos(before.doc) ?? [];
    expect(collection.entries.map((entry) => entry.fields["photo"])).toEqual(was);
    const states = collection.entries.map((entry) => {
      const photo = entry.fields["photo"];
      return photo && "sample" in photo ? photo.sample : undefined;
    });
    expect(states).toEqual(["restaurante-bar.07", undefined, "marcador", "restaurante-bar.01"]);
  });

  it("the owner's photograph keeps its src, so the canvas draws it from the bytes it already holds", () => {
    const own = collection.entries[1]?.fields["photo"];
    expect(own).toMatchObject({ src: "foto-propia.jpg" });
    expect(render(after, "html").html).toContain('src="foto-propia.jpg"');
    // The template keeps none of its own: the bytes travel once, under the entry's name.
    const leaf = after.pages
      .flatMap((page) => page.sections)
      .find((section) => section.id === before.sectionId)
      ?.content.find((element) => element.role === "list")
      ?.items?.[0]?.elements.find((element) => element.role === "image");
    expect(leaf?.value).toBeUndefined();
  });

  it("«Fotos» counts the bank's as de ejemplo and the hole as sin foto, exactly as before the list", () => {
    expect(countPhotos(after)).toEqual(countPhotos(before.doc));
    const rows = listPhotos(after).filter((photo) => photo.kind === "entry");
    expect(rows.map((row) => row.state)).toEqual(["sample", "own", "empty", "sample"]);
    expect(rows.every((row) => row.sectionId === before.sectionId)).toBe(true);
  });

  it("the download still warns about the bank's photographs and the hole", () => {
    // Three of the bank's: the gallery's two and the generated cover's; one hole.
    const counts = countPhotos(after);
    expect(counts.sample).toBe(3);
    const gate = downloadGateFor(counts, after);
    expect(gate).toMatchObject({ kind: "warn", sample: counts.sample, empty: 1 });
  });

  it("replacing a bank photograph in a ficha makes it the owner's, in every section that shows the list", () => {
    const src = entryPhotoSrcFor(collection.id, "entry-1", "photo");
    const replaced = setEntryField(after, collection.id, "entry-1", "photo", {
      kind: "image",
      src,
      alt: "Foto de Taberna del Puerto",
    });
    const row = listPhotos(replaced).find((photo) => photo.entry?.entryId === "entry-1");
    expect(row?.state).toBe("own");
    expect(countPhotos(replaced).sample).toBe(countPhotos(after).sample - 1);
    expect(render(replaced, "html").html).toContain(`src="${src}"`);
  });

  it("«Deshacer» gives the section back exactly as it was, photographs included", () => {
    const start = initHistories([before.doc]);
    const made = historiesReducer(start, {
      type: "collectionFromList",
      variant: 0,
      sectionId: before.sectionId,
      slot: "photos",
      name: "Fotos de trabajos",
    });
    expect(made[0]?.present.document.collections).toHaveLength(1);
    const undone = historiesReducer(made, { type: "undo", variant: 0 });
    expect(undone[0]?.present.document).toEqual(before.doc);
    expect(cardPhotos(undone[0]?.present.document ?? before.doc)).toEqual(cardPhotos(before.doc));
  });
});
