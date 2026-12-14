import { readFileSync } from "node:fs";
import { join } from "node:path";
import { blankSection, GALLERY_ID, teaserSection } from "@retorika/catalog";
import {
  EMPTY_ANSWERS,
  GALLERY_SAMPLE_COUNT,
  generateVariants,
  SECTOR_IDS,
} from "@retorika/generator";
import { hasSamplePhotos } from "@retorika/photobank";
import {
  insertSection,
  parseDocument,
  type RetorikaDocument,
  sectionToPage,
  setElementImageSrc,
  setHeader,
  setImageFocus,
} from "@retorika/schema";
import { describe, expect, it } from "vitest";
import { countPhotos, listCrops, listPhotos } from "../src/editor/photoInventory.ts";

/**
 * The inventory the «Fotos» panel and the pre-download warning both read.
 *
 * Tested against documents built the way the product builds them — generated, converted, inserted
 * — rather than hand-written ones, because the thing most likely to go wrong is not the counting
 * but *where it looks*: a gallery's photographs live inside list items, and a converted page's
 * live on a page that is not the first.
 */

const ANSWERS = {
  ...EMPTY_ANSWERS,
  businessName: "Taberna Santo Domingo",
  sector: "restaurante-bar" as const,
  services: ["comidas", "tapas"],
  address: "Cta. de Santo Domingo, 2, Ronda",
  mainAction: "book" as const,
  bookingLink: "https://reservas.example.com/taberna",
};

/** A sector whose owner still gets the marker rather than a photograph, found rather than named,
 * so this stops compiling a vacuous case the day the last sector fills. */
const SECTOR_WITHOUT_BANK = (() => {
  const found = SECTOR_IDS.find((sector) => !hasSamplePhotos(sector));
  if (!found) throw new Error("every sector has photographs — the empty case no longer exists");
  return found;
})();

function generated(): RetorikaDocument {
  const [first] = generateVariants(ANSWERS);
  if (!first) throw new Error("the generator produced no variant");
  return first.document;
}

/** The same site for a sector the bank has nothing for. */
function generatedWithoutBank(): RetorikaDocument {
  const [first] = generateVariants({ ...ANSWERS, sector: SECTOR_WITHOUT_BANK });
  if (!first) throw new Error("the generator produced no variant");
  return first.document;
}

/**
 * The same document with a blank gallery added to the home page, as the pill would.
 *
 * `sec-gallery-2`, because since ADR 0039 a generated restaurante site already carries
 * `sec-gallery` — the bank's own four photographs — and `insertSection` refuses a taken id.
 */
function withGallery(doc: RetorikaDocument): RetorikaDocument {
  const page = doc.pages[0];
  if (!page) throw new Error("no page");
  return insertSection(
    doc,
    page.id,
    page.sections.length,
    blankSection(GALLERY_ID, "stacked", "sec-gallery-2"),
  );
}

describe("what a generated site has", () => {
  it("has exactly one photograph, and nobody has put it there", () => {
    // The number this whole sprint is about. A site the generator produces carries one image, and
    // that is its entire visual content — one, whether the bank fills it or not.
    const photos = listPhotos(generatedWithoutBank());
    expect(photos).toHaveLength(1);
    expect(photos[0]?.state).toBe("empty");
    expect(countPhotos(generatedWithoutBank())).toEqual({ empty: 1, sample: 0, own: 0, total: 1 });
  });

  it("counts that photograph as a sample when the sector has a bank", () => {
    // `"sample"` was written on 29 September 2026 and could not be produced by anything until
    // restaurante-bar was approved on 8 October: with every sector empty, `sampleImageFor` always
    // answered the catalog marker, so the whole «Foto de ejemplo» half of the editor — this state,
    // the canvas badge, the chip in «Fotos», the ADR 0011 wording in the pre-download warning —
    // was reachable only from a hand-written document. This is the first assertion that reaches it
    // the way an owner does.
    expect(hasSamplePhotos("restaurante-bar"), "the fixture sector lost its bank").toBe(true);
    // Five since ADR 0039 (12 October 2026): the cover and the bank's gallery of four. Every one
    // is a sample, and the warning before a download names each of them.
    const photos = listPhotos(generated());
    expect(photos).toHaveLength(1 + GALLERY_SAMPLE_COUNT);
    expect(photos.every((photo) => photo.state === "sample")).toBe(true);
    expect(countPhotos(generated())).toEqual({
      empty: 0,
      sample: 1 + GALLERY_SAMPLE_COUNT,
      own: 0,
      total: 1 + GALLERY_SAMPLE_COUNT,
    });
  });

  it("lists the header's logo first, as «Logo», the owner's, on the first page (ADR 0059)", () => {
    const doc = setHeader(generated(), { brand: { logo: { src: "logo-3f9a7c21.png" } } });
    const [logo, ...rest] = listPhotos(doc);
    expect(logo).toMatchObject({
      kind: "logo",
      sectionId: "header",
      elementId: "logo",
      sectionName: "Logo",
      src: "logo-3f9a7c21.png",
      alt: "Taberna Santo Domingo",
      state: "own",
      pageId: doc.pages[0]?.id,
    });
    expect(rest.every((photo) => photo.kind === "element")).toBe(true);
    // Counted as the owner's: it is one more file the download carries, so it counts against
    // `MAX_PHOTOS` exactly as the route will count the part it arrives in.
    expect(countPhotos(doc).own).toBe(1);
    expect(countPhotos(doc).total).toBe(1 + 1 + GALLERY_SAMPLE_COUNT);
  });

  it("says where that photograph is, in words the owner would recognise", () => {
    const [photo] = listPhotos(generated());
    expect(photo?.pageTitle).toBe("Taberna Santo Domingo");
    expect(photo?.sectionName).toBe("Portada");
    expect(photo?.itemNumber).toBeUndefined();
  });
});

describe("photographs inside a list", () => {
  it("finds a gallery's own, which live inside list items", () => {
    // The walk every other one in this repository has forgotten at least once — three defects in a
    // single day of sprint 5 came from stopping at `section.content`.
    // The cover, the generated gallery's four, and the blank gallery's one.
    const photos = listPhotos(withGallery(generated()));
    expect(photos).toHaveLength(2 + GALLERY_SAMPLE_COUNT);
    expect(photos[1]?.sectionName).toBe("Fotos de trabajos");
  });

  it("numbers them within their own list, not among everything in the section", () => {
    const doc = withGallery(generated());
    const gallery = doc.pages[0]?.sections.find((s) => s.id === "sec-gallery-2");
    const list = gallery?.content.find((el) => el.role === "list");
    if (!gallery || !list?.items) throw new Error("no gallery list");

    // Two more photographs, so the numbering has something to get wrong.
    const grown = parseDocument({
      ...doc,
      pages: doc.pages.map((page, index) =>
        index !== 0
          ? page
          : {
              ...page,
              sections: page.sections.map((section) =>
                section.id !== gallery.id
                  ? section
                  : {
                      ...section,
                      content: section.content.map((el) =>
                        el.id !== list.id
                          ? el
                          : {
                              ...el,
                              items: [
                                ...(el.items ?? []),
                                {
                                  id: "item-2",
                                  elements: (el.items?.[0]?.elements ?? []).map((nested) => ({
                                    ...nested,
                                    id: `${nested.id}-2`,
                                  })),
                                },
                              ],
                            },
                      ),
                    },
              ),
            },
      ),
    });

    const inGallery = listPhotos(grown).filter((p) => p.sectionId === "sec-gallery-2");
    expect(inGallery.map((p) => p.itemNumber)).toEqual([1, 2]);
  });
});

describe("photographs on a page that is not the first", () => {
  it("finds them, and names the page they are on", () => {
    const makeTeaser = ({ sectionId, href }: { sectionId: string; href: string }) =>
      teaserSection(sectionId, href, "Ver más");
    // The generated gallery itself, converted — the only gallery in the document, so the first
    // photograph found under its name is on the page it made.
    const doc = sectionToPage(generated(), "sec-gallery", makeTeaser);

    const photos = listPhotos(doc);
    const moved = photos.find((p) => p.sectionName === "Fotos de trabajos");
    expect(moved?.pageId).not.toBe(doc.pages[0]?.id);
    expect(moved?.pageTitle).toBe(doc.pages[1]?.title);
  });
});

describe("whose photograph it is", () => {
  it("counts one as the owner's the moment they replace it", () => {
    const doc = generated();
    const [photo] = listPhotos(doc);
    if (!photo) throw new Error("no photo");

    const after = setElementImageSrc(
      doc,
      { sectionId: photo.sectionId, elementId: photo.elementId },
      "foto-sec-cover-el-image.jpg",
    );
    expect(countPhotos(after)).toEqual({
      empty: 0,
      sample: GALLERY_SAMPLE_COUNT,
      own: 1,
      total: 1 + GALLERY_SAMPLE_COUNT,
    });
  });

  it("tells a bank photograph from the grey marker", () => {
    // Two different things to say to an owner: one is a photograph of somebody else's business,
    // the other is a hole. The warning before a download says different sentences for each.
    // Stamped onto a site whose sector has no bank, so the stamped cover is the only photograph
    // and the count below is about the stamp rather than about the generated gallery.
    const doc = generatedWithoutBank();
    const page = doc.pages[0];
    const section = page?.sections[0];
    const element = section?.content.find((el) => el.value?.kind === "image");
    if (!page || !section || !element || element.value?.kind !== "image") {
      throw new Error("no cover image");
    }

    const sampled = parseDocument({
      ...doc,
      pages: [
        {
          ...page,
          sections: page.sections.map((candidate) =>
            candidate.id !== section.id
              ? candidate
              : {
                  ...candidate,
                  content: candidate.content.map((el) =>
                    el.id !== element.id
                      ? el
                      : {
                          ...el,
                          value: {
                            ...el.value,
                            src: "muestra-restaurante-bar.03.webp",
                            sample: "restaurante-bar.03",
                          },
                        },
                  ),
                },
          ),
        },
        ...doc.pages.slice(1),
      ],
    });

    expect(countPhotos(sampled)).toEqual({ empty: 0, sample: 1, own: 0, total: 1 });
  });
});

describe("a site with no photographs at all", () => {
  it("answers an empty list rather than throwing", () => {
    // Reachable: a cover can be deleted, and nothing else a generated site of a sector with no
    // bank carries holds an image (a filled sector's site carries a gallery too, ADR 0039).
    const doc = generatedWithoutBank();
    const page = doc.pages[0];
    if (!page) throw new Error("no page");
    const withoutCover = parseDocument({
      ...doc,
      pages: [
        { ...page, sections: page.sections.filter((s) => s.preset.catalogId !== "cover") },
        ...doc.pages.slice(1),
      ],
    });

    expect(listPhotos(withoutCover)).toEqual([]);
    expect(countPhotos(withoutCover)).toEqual({ empty: 0, sample: 0, own: 0, total: 0 });
  });
});

describe("which photographs the page crops, and the point it keeps (sprint 41 close)", () => {
  it("crops the cover's and the gallery's, never the logo, never the grey marker", () => {
    const doc = setHeader(generated(), { brand: { logo: { src: "logo-3f9a7c21.png" } } });
    const photos = listPhotos(doc);
    expect(photos.find((photo) => photo.kind === "logo")?.crops).toBe(false);
    const elements = photos.filter((photo) => photo.kind === "element");
    expect(elements.length).toBeGreaterThan(1);
    expect(elements.every((photo) => photo.crops)).toBe(true);
    const empty = listPhotos(generatedWithoutBank()).filter((photo) => photo.state === "empty");
    expect(empty.length).toBeGreaterThan(0);
    expect(empty.every((photo) => !photo.crops)).toBe(true);
  });

  it("carries the stored point, and none where it is the middle", () => {
    const doc = generated();
    const gallery = listPhotos(doc).find((photo) => photo.itemNumber === 2);
    if (!gallery) throw new Error("no second gallery photograph");
    expect(gallery.focus).toBeUndefined();
    const address = { sectionId: gallery.sectionId, elementId: gallery.elementId };
    const moved = setImageFocus(doc, address, { x: 20, y: 80 });
    expect(listPhotos(moved).find((photo) => photo.elementId === gallery.elementId)?.focus).toEqual(
      {
        x: 20,
        y: 80,
      },
    );
  });
});

/**
 * **The fichas' photographs are rows of «Fotos»** (ADR 0093 §6, sprint 44 día 7): after the pages', one
 * per photograph a ficha carries, saying which ficha and which list, counted by state like a card's.
 */
describe("the fichas' photographs", () => {
  const listDoc = () =>
    parseDocument(
      JSON.parse(
        readFileSync(
          join(
            import.meta.dirname,
            "..",
            "..",
            "..",
            "fixtures",
            "documents",
            "lista-con-fotos.json",
          ),
          "utf8",
        ),
      ),
    );

  it("lists one row per ficha with a photograph, after the pages', addressed to the section that shows the list", () => {
    const rows = listPhotos(listDoc()).filter((photo) => photo.kind === "entry");
    expect(rows.map((row) => [row.entryName, row.state, row.itemNumber])).toEqual([
      ["La barra", "own", 1],
      ["El comedor", "sample", 2],
      ["La terraza", "empty", 3],
      // No photograph at all, in a «Galería», which requires one: its card draws the hole, so it is
      // listed as one (sprint 44 día 9, David's decision of 13 December: «se ve el hueco y la descarga
      // avisa»). Until today the hole was drawn and neither listed nor warned about.
      ["La cocina", "empty", 4],
    ]);
    expect(rows[3]?.src.startsWith("data:image/svg+xml,")).toBe(true);
    for (const row of rows) {
      expect(row.entry).toMatchObject({ collectionId: "col-galeria", field: "photo" });
      expect(row.sectionId).toBe("sec-galeria");
      expect(row.sectionName).toBe("Galería");
      expect(row.pageId).toBe("home");
      // A «Galería» crops its cards' photographs, so a point means something (sprint 44 día 8) —
      // except on the hole, which is not a photograph yet.
      expect(row.crops).toBe(row.state !== "empty");
    }
    const all = listPhotos(listDoc());
    expect(all.findIndex((photo) => photo.kind === "entry")).toBeGreaterThan(
      all.findLastIndex((photo) => photo.kind === "element"),
    );
  });

  it("offers no point where no section shows the list cropped (sprint 44 día 8)", () => {
    const doc = listDoc();
    expect(listCrops(doc, "col-galeria")).toBe(true);
    // Both «Galería»s gone: the fichas keep their photographs, and nothing crops them.
    const unshown = {
      ...doc,
      pages: doc.pages.map((page) => ({
        ...page,
        sections: page.sections.filter((section) => section.preset.catalogId !== "gallery"),
      })),
    };
    expect(listCrops(unshown, "col-galeria")).toBe(false);
    expect(
      listPhotos(unshown)
        .filter((photo) => photo.kind === "entry")
        .every((photo) => !photo.crops),
    ).toBe(true);
  });

  it("counts them with the cards': the bank's and the hole are still not the owner's", () => {
    const counts = countPhotos(listDoc());
    // The cover and the ficha page's own cover are the owner's; two fichas' photographs too. Two holes:
    // the marker, and the ficha with none, in a «Galería» that requires one (sprint 44 día 9).
    expect(counts).toEqual({ own: 3, sample: 1, empty: 2, total: 6 });
  });

  it("keeps a ficha's point on its row", () => {
    const second = listPhotos(listDoc()).find((photo) => photo.entryName === "El comedor");
    expect(second?.focus).toEqual({ x: 30, y: 70 });
  });
});
