import { readFileSync } from "node:fs";
import { join } from "node:path";
import { GALLERY_PHOTOS } from "@retorika/catalog";
import { EMPTY_ANSWERS, GALLERY_SAMPLE_COUNT, generate } from "@retorika/generator";
import { BAR_MEASURE, type HeaderWidths, headerWidths } from "@retorika/renderer";
import {
  FINE_COLUMNS,
  fixDestinations,
  MAX_PAGES,
  type OwnFont,
  parseDocument,
  type RetorikaDocument,
  SCHEMA_VERSION,
  type Section,
  type StyleValue,
  setElementStyle,
  setHeader,
  setPlacement,
  type Theme,
  TOKEN_KEYS,
} from "@retorika/schema";
import { derivePalette, PALETTES } from "@retorika/tokens";
import { describe, expect, it } from "vitest";
import {
  type AcceptedWarning,
  DIALOG_KINDS,
  downloadGateFor,
  EVERY_KIND_HAS_A_DIALOG,
  MAX_PHOTOS,
} from "../src/editor/downloadGate.ts";
import { NEARLY_PAST_THE_MEASURE } from "../src/editor/headerState.ts";
import { countPhotos, type PhotoCounts } from "../src/editor/photoInventory.ts";
import { headerOverPhoto, reviewTheme } from "../src/editor/styleReview.ts";

/**
 * `downloadGateFor` — what pressing «Descargar» does, and `MAX_PHOTOS` — the number that used to
 * be a leftover `10`, tested against the two named cases sprint 6 day 5 exists to fix.
 */

function counts(overrides: Partial<PhotoCounts>): PhotoCounts {
  const base: PhotoCounts = { empty: 0, sample: 0, own: 0, total: 0 };
  return { ...base, ...overrides };
}

/**
 * Every link pointed at its own section, so a test about something else is not stopped at the
 * dead-destinations gate (sprint 42 día 1, which judges links before anything the tests below are
 * about). `image-background-full` carries three dead anchors on purpose, for the download route.
 */
function withLiveLinks(doc: RetorikaDocument): RetorikaDocument {
  return parseDocument({
    ...doc,
    pages: doc.pages.map((page) => ({
      ...page,
      sections: page.sections.map((section) => ({
        ...section,
        content: section.content.map((element) =>
          element.value?.kind === "link"
            ? { ...element, value: { ...element.value, href: `#${section.id}` } }
            : element,
        ),
      })),
    })),
  });
}

/** A real palette rather than placeholder strings: the review measures the theme's own colours, so
 * a theme of `value-color.surface` would make every ratio a thrown error rather than a number. */
const classicBlue = PALETTES.find((palette) => palette.id === "classic-blue");
if (!classicBlue) throw new Error("no classic-blue palette");
const theme = {
  ...(Object.fromEntries(TOKEN_KEYS.map((key) => [key, "1rem"])) as Theme),
  ...classicBlue.colors,
  // **And the spacing in pixels, because it is read and not only emitted.** Since ADR 0050
  // escalating a section asks the theme how tall one gap is, in order to turn the catalog's rows
  // into eight-pixel ones (`gapRowsFor`), and it refuses anything that is not a pixel length
  // rather than guessing. Every theme this product makes is pixels — migration 0007 converted the
  // stored ones and `buildTheme` has produced them since — so `1rem` was a fixture nothing could
  // have produced, which is why it only showed up the day a verb needed to read it.
  "space.md": "16px",
} as Theme;

const section: Section = {
  id: "sec-cover",
  preset: { catalogId: "cover", variantId: "image-right" },
  source: "catalog",
  layout: null,
  content: [
    {
      id: "el-headline",
      role: "heading",
      hidden: false,
      slot: "headline",
      value: { kind: "text", text: "Barbería El Corte" },
    },
    {
      id: "el-cta",
      role: "button",
      hidden: false,
      slot: "primaryAction",
      value: { kind: "link", text: "Llamar", href: "tel:+34600111222" },
    },
    {
      id: "el-oculto",
      role: "body",
      hidden: true,
      slot: "body",
      value: { kind: "text", text: "Oculto" },
    },
  ],
};

function docWith(...styles: [elementId: string, value: StyleValue][]): RetorikaDocument {
  let doc = parseDocument({
    schemaVersion: SCHEMA_VERSION,
    id: "doc-1",
    siteName: "Barbería El Corte",
    theme,
    pages: [{ id: "home", slug: "index", title: "Inicio", sections: [section] }],
    collections: [],
  });
  for (const [elementId, value] of styles) {
    doc = setElementStyle(doc, { sectionId: "sec-cover", elementId }, "color", value);
  }
  return doc;
}

/** No exceptions at all, which is what every document this product has ever produced looks like. */
const plain = docWith();

/**
 * `doc` with `count` more photographs in its cover, each its own file unless `src` names them
 * (sprint 44 día 2): since that day the cap counts the document's files, as `/api/download` does,
 * and no longer the counts it is handed — so a test about the cap has to build the files.
 */
function withPhotoFiles(
  doc: RetorikaDocument,
  count: number,
  src: (index: number) => string = (index) => `foto-${index}.jpg`,
  sample?: string,
): RetorikaDocument {
  const [page] = doc.pages;
  const [cover] = page?.sections ?? [];
  if (!page || !cover) throw new Error("withPhotoFiles: the document has no cover");
  return parseDocument({
    ...doc,
    pages: [
      {
        ...page,
        sections: [
          {
            ...cover,
            content: [
              ...cover.content,
              ...Array.from({ length: count }, (_, index) => ({
                id: `el-${sample === undefined ? "foto" : "muestra"}-${index}`,
                role: "image",
                hidden: false,
                slot: "image",
                value: {
                  kind: "image",
                  src: src(index),
                  alt: "",
                  ...(sample === undefined ? {} : { sample }),
                },
              })),
            ],
          },
          ...(page.sections.slice(1) ?? []),
        ],
      },
      ...doc.pages.slice(1),
    ],
  });
}

describe("MAX_PHOTOS", () => {
  it("is derived from MAX_PAGES and the gallery's own item range, not a round number picked by feel", () => {
    expect(MAX_PHOTOS).toBe(MAX_PAGES * (GALLERY_PHOTOS.max + 1));
  });

  it("comfortably covers two galleries — the case the sprint 6 plan named as already broken", () => {
    // "Dos galerías — trivial desde que hay páginas — son 17 y la descarga se niega con un 413."
    // The old cap was 10; a single gallery alone already needed 8.
    expect(MAX_PHOTOS).toBeGreaterThan(2 * GALLERY_PHOTOS.max);
  });

  it("is well above the old value of 10 — the number this replaced", () => {
    expect(MAX_PHOTOS).toBeGreaterThan(10);
  });
});

describe("downloadGateFor", () => {
  it("is ready when nothing needs saying — an empty document", () => {
    expect(downloadGateFor(counts({}), plain)).toEqual({ kind: "ready" });
  });

  it("is ready when every photograph is already the owner's", () => {
    expect(downloadGateFor(counts({ own: 5, total: 5 }), plain)).toEqual({ kind: "ready" });
  });

  it("warns about the five a generated restaurante site carries, one row each (ADR 0039)", () => {
    // Counted from a real generated site rather than written as a number: the cover and the
    // bank's gallery of four, every one a sample, and the gate warns — it does not block — because
    // the page works and the choice is the owner's.
    const site = generate({
      ...EMPTY_ANSWERS,
      businessName: "Taberna del Puerto",
      sector: "restaurante-bar",
      services: ["Comidas"],
    });
    const gate = downloadGateFor(countPhotos(site.document), site.document);
    expect(gate).toEqual({ kind: "warn", sample: 1 + GALLERY_SAMPLE_COUNT, empty: 0 });
  });

  it("warns about sample photographs alone", () => {
    expect(downloadGateFor(counts({ sample: 3, total: 3 }), plain)).toEqual({
      kind: "warn",
      sample: 3,
      empty: 0,
    });
  });

  it("warns about unfilled markers alone", () => {
    expect(downloadGateFor(counts({ empty: 2, total: 2 }), plain)).toEqual({
      kind: "warn",
      sample: 0,
      empty: 2,
    });
  });

  it("warns about both at once, and reports both counts — the case a mixed site produces", () => {
    expect(downloadGateFor(counts({ sample: 1, empty: 1, own: 1, total: 3 }), plain)).toEqual({
      kind: "warn",
      sample: 1,
      empty: 1,
    });
  });

  it("does not warn about photographs already the owner's, mixed in with the rest", () => {
    const gate = downloadGateFor(counts({ own: 10, sample: 1, total: 11 }), plain);
    expect(gate.kind).toBe("warn");
    expect(gate).not.toHaveProperty("own");
  });

  it("blocks once the real files exceed MAX_PHOTOS, regardless of state", () => {
    const over = withPhotoFiles(plain, MAX_PHOTOS + 1);
    const gate = downloadGateFor(countPhotos(over), over);
    expect(gate).toEqual({ kind: "tooManyPhotos", count: MAX_PHOTOS + 1, max: MAX_PHOTOS });
  });

  it("blocking wins over warning: over the cap and carrying sample photographs still blocks", () => {
    const over = withPhotoFiles(
      withPhotoFiles(plain, MAX_PHOTOS),
      2,
      (index) => `muestra-${index}.webp`,
      "restaurante-bar.01",
    );
    expect(countPhotos(over).sample).toBe(2);
    expect(downloadGateFor(countPhotos(over), over).kind).toBe("tooManyPhotos");
  });

  it("is ready at exactly the cap — the boundary is inclusive, not exclusive", () => {
    const full = withPhotoFiles(plain, MAX_PHOTOS);
    expect(downloadGateFor(countPhotos(full), full).kind).not.toBe("tooManyPhotos");
  });

  it("never counts empty markers toward the cap — a marker needs no file", () => {
    // A document with more placeholder holes than MAX_PHOTOS is unusual but not a real bound
    // violation: nothing about an unfilled marker makes a request larger. A marker is a data: URI.
    const holes = withPhotoFiles(
      plain,
      MAX_PHOTOS + 5,
      () => "data:image/svg+xml,%3Csvg%2F%3E",
      "marcador",
    );
    expect(countPhotos(holes).empty).toBe(MAX_PHOTOS + 5);
    expect(downloadGateFor(countPhotos(holes), holes).kind).not.toBe("tooManyPhotos");
  });

  it("reproduces the case the sprint 6 plan named: two full galleries, no longer blocked", () => {
    const twoGalleries = withPhotoFiles(plain, 2 * GALLERY_PHOTOS.max); // 17 with a cover
    expect(downloadGateFor(countPhotos(twoGalleries), twoGalleries).kind).not.toBe("tooManyPhotos");
  });

  /**
   * **The count is the route's** (sprint 44 día 2): the files `/api/download` will read, which is
   * `uploadSourcesOf` — the logo and the backgrounds in, one file once. Until this day the gate counted
   * the «Fotos» panel's rows, and the three cases below each went the other way.
   */
  it("counts a background: 45 photographs and a background are 46 files, and blocked", () => {
    const full = withPhotoFiles(plain, MAX_PHOTOS);
    const withBackground = parseDocument({
      ...full,
      background: {
        src: "fondo.png",
        width: 160,
        height: 160,
        paint: "tile",
        extremes: { darkest: "#1A2949", lightest: "#B45309" },
      },
    });
    // The panel's rows leave the background out — it is changed in «Estilo» — and still say 45.
    expect(countPhotos(withBackground).own).toBe(MAX_PHOTOS);
    expect(downloadGateFor(countPhotos(withBackground), withBackground)).toEqual({
      kind: "tooManyPhotos",
      count: MAX_PHOTOS + 1,
      max: MAX_PHOTOS,
    });
  });

  it("counts the logo as one of the files", () => {
    const full = setHeader(withPhotoFiles(plain, MAX_PHOTOS), {
      brand: { name: true, logo: { src: "logo.png", width: 96, height: 96 } },
    });
    expect(downloadGateFor(countPhotos(full), full).kind).toBe("tooManyPhotos");
  });

  it("counts a photograph drawn twice once, because it is sent once", () => {
    // 46 elements, two of them the same file: 45 files, which the route takes.
    const repeated = withPhotoFiles(plain, MAX_PHOTOS + 1, (index) =>
      index === MAX_PHOTOS ? "foto-0.jpg" : `foto-${index}.jpg`,
    );
    expect(countPhotos(repeated).own).toBe(MAX_PHOTOS + 1);
    expect(downloadGateFor(countPhotos(repeated), repeated).kind).not.toBe("tooManyPhotos");
  });
});

/**
 * The contrast review's place in the gate (sprint 9 day 6).
 *
 * The order is the claim worth testing: which of two true things a person is told first is a
 * decision, and this is where it is recorded as one.
 */
describe("the gate with the contrast review in it", () => {
  const unreadable = "#FDFDFD";
  const justLegible = "#949494";

  it("blocks an unreadable colour, with no way past", () => {
    const gate = downloadGateFor(
      counts({}),
      docWith(["el-headline", { exact: unreadable, exception: true }]),
    );
    expect(gate.kind).toBe("unreadable");
    if (gate.kind === "unreadable") {
      expect(gate.findings).toHaveLength(1);
      expect(gate.findings[0]?.level).toBe("block");
    }
  });

  it("puts the unreadable colour before the photo warning", () => {
    // A site whose text nobody can read is not in a state where "some of your photographs are
    // still ours" is the useful thing to say. Both are true; this is which one is said first.
    const gate = downloadGateFor(
      counts({ sample: 2, total: 2 }),
      docWith(["el-headline", { exact: unreadable, exception: true }]),
    );
    expect(gate.kind).toBe("unreadable");
  });

  it("puts the photo warning before the low-contrast warning", () => {
    // The other way round, and for the mirror reason: the photo warning is about the whole site,
    // the contrast one about a single element somebody deliberately painted.
    const gate = downloadGateFor(
      counts({ sample: 2, total: 2 }),
      docWith(["el-headline", { exact: justLegible, exception: true }]),
    );
    expect(gate.kind).toBe("warn");
  });

  it("still puts too-many-photos first of all, which fails on the server regardless", () => {
    const over = withPhotoFiles(
      docWith(["el-headline", { exact: unreadable, exception: true }]),
      MAX_PHOTOS + 1,
    );
    const gate = downloadGateFor(countPhotos(over), over);
    expect(gate.kind).toBe("tooManyPhotos");
  });

  it("warns about a colour between the two thresholds when nothing else has anything to say", () => {
    const gate = downloadGateFor(
      counts({ own: 1, total: 1 }),
      docWith(["el-headline", { exact: justLegible, exception: true }]),
    );
    expect(gate.kind).toBe("lowContrast");
    if (gate.kind === "lowContrast") expect(gate.findings[0]?.level).toBe("warn");
  });

  it("is ready for a document that uses only references, which is every document today", () => {
    expect(
      downloadGateFor(counts({ own: 1, total: 1 }), docWith(["el-headline", { ref: "color.ink" }])),
    ).toEqual({
      kind: "ready",
    });
  });
});

/**
 * Going past one warning is going past **that** warning.
 *
 * Found by walking the download: a site with an unfilled photo marker *and* a hard-to-read colour
 * showed the photo warning, and «Descargar igualmente» downloaded — so the second warning was never
 * said at all. Both were true; the owner was told one of them.
 */
/**
 * **The theme itself, and a reference on a filled button** (sprint 38 día 3). Every palette the editor
 * offers is proved, so a theme that fails a pair is a document edited by hand or a defect — and still
 * blocked, said pair by pair. A colour reference on a button, proved when the button was the primary,
 * is judged again when the theme gains a fill of its own.
 */
describe("the gate with the theme in it (sprint 38 día 3)", () => {
  it("blocks a theme that fails a pair, before anything else about colour, and names the pair", () => {
    // The grey text moved onto the page's own white: every pair it is part of fails.
    const broken = parseDocument({ ...plain, theme: { ...plain.theme, "color.muted": "#FFFFFF" } });
    const gate = downloadGateFor(counts({ sample: 2, total: 2 }), broken);
    expect(gate.kind).toBe("theme");
    if (gate.kind === "theme") {
      expect(gate.pairs.map((pair) => [pair.fg, pair.bg])).toEqual([
        ["color.muted", "color.surface"],
      ]);
      expect(gate.pairs[0]?.ratio).toBe(1);
    }
    // And an exact colour that would also block waits behind it: the theme is what it is judged on.
    const both = parseDocument({
      ...docWith(["el-headline", { exact: "#FDFDFD", exception: true }]),
      theme: { ...plain.theme, "color.muted": "#FFFFFF" },
    });
    expect(downloadGateFor(counts({}), both).kind).toBe("theme");
  });

  it("passes every predefined palette and a palette derived from a logo", () => {
    for (const palette of PALETTES) {
      const doc = parseDocument({ ...plain, theme: { ...plain.theme, ...palette.colors } });
      expect(downloadGateFor(counts({}), doc).kind, palette.id).toBe("ready");
    }
    const yellow = parseDocument({
      ...plain,
      theme: { ...plain.theme, ...derivePalette({ brand: "#FFCD00" }).colors },
    });
    expect(downloadGateFor(counts({}), yellow).kind).toBe("ready");
  });

  it("judges a colour reference on a button against a theme's own fill, with the exact colours' fix", () => {
    const yellow = derivePalette({ brand: "#FFCD00" }).colors;
    // `color.surface` on the button: what the text bar offered when the button was the primary.
    const referenced = docWith(["el-cta", { ref: "color.surface" }]);
    expect(downloadGateFor(counts({}), referenced).kind).toBe("ready");
    const filled = parseDocument({ ...referenced, theme: { ...referenced.theme, ...yellow } });
    const gate = downloadGateFor(counts({}), filled);
    expect(gate.kind).toBe("unreadable");
    if (gate.kind === "unreadable") {
      expect(gate.findings.map((f) => [f.exception.elementId, f.exception.exact])).toEqual([
        ["el-cta", yellow["color.surface"]],
      ]);
      expect(gate.findings[0]?.exception.label).toBe("Llamar");
    }
    // The reference that reads on the fill passes: the ink is the fill's own here.
    const inked = parseDocument({
      ...docWith(["el-cta", { ref: "color.ink" }]),
      theme: { ...plain.theme, ...yellow },
    });
    expect(downloadGateFor(counts({}), inked).kind).toBe("ready");
  });
});

describe("the gate with the logo in it (ADR 0059)", () => {
  const withLogo = setHeader(plain, { brand: { logo: { src: "logo-3f9a7c21.png" } } });

  it("warns, never blocks, about a white logo on the surface bar, through the contrast dialog", () => {
    const gate = downloadGateFor(
      counts({ own: 1, total: 1 }),
      withLogo,
      new Set(),
      [],
      [],
      new Map(),
      1,
    );
    expect(gate.kind).toBe("lowContrast");
    if (gate.kind === "lowContrast") {
      expect(gate.findings).toEqual([]);
      expect(gate.logo).toMatchObject({ src: "logo-3f9a7c21.png" });
    }
  });

  it("is ready for a dark logo, and for a logo whose bytes have not been read", () => {
    expect(
      downloadGateFor(counts({ own: 1, total: 1 }), withLogo, new Set(), [], [], new Map(), 0).kind,
    ).toBe("ready");
    expect(
      downloadGateFor(counts({ own: 1, total: 1 }), withLogo, new Set(), [], [], new Map(), null)
        .kind,
    ).toBe("ready");
  });

  it("goes past it with the contrast acceptance, which is the dialog it was shown in", () => {
    const gate = downloadGateFor(
      counts({ own: 1, total: 1 }),
      withLogo,
      new Set(["contrast"]),
      [],
      [],
      new Map(),
      1,
    );
    expect(gate.kind).toBe("ready");
  });

  it("rides beside a low-contrast text in the one dialog rather than opening a second", () => {
    const both = setElementStyle(
      withLogo,
      { sectionId: "sec-cover", elementId: "el-headline" },
      "color",
      { exact: "#949494", exception: true },
    );
    const gate = downloadGateFor(
      counts({ own: 1, total: 1 }),
      both,
      new Set(),
      [],
      [],
      new Map(),
      1,
    );
    expect(gate.kind).toBe("lowContrast");
    if (gate.kind === "lowContrast") {
      expect(gate.findings).toHaveLength(1);
      expect(gate.logo).toBeDefined();
    }
  });
});

/**
 * **A transparent bar over a cover photograph** (sprint 30 día 6, `headerOverPhoto`): the one pair the
 * palettes cannot prove, so a warning in the contrast dialog and never a block — and only where the
 * bar really lies over a photograph.
 */
describe("the gate with a transparent bar over a photograph", () => {
  const overCover = withLiveLinks(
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
            "image-background-full.json",
          ),
          "utf8",
        ),
      ),
    ),
  );
  const transparent = { brand: { name: true }, look: { background: "transparent" as const } };
  const gateOf = (doc: RetorikaDocument, accepted: ReadonlySet<AcceptedWarning> = new Set()) =>
    downloadGateFor(counts({ own: 1, total: 1 }), doc, accepted);

  it("warns, naming the page, over an `image-background` cover", () => {
    const gate = gateOf(setHeader(overCover, transparent));
    expect(gate.kind).toBe("lowContrast");
    if (gate.kind === "lowContrast") {
      expect(gate.findings).toEqual([]);
      expect(gate.overPhoto).toEqual([overCover.pages[0]?.title]);
    }
  });

  it("says nothing when the cover stands second, and warns again the moment it is first (sprint 42 día 3)", () => {
    // `portada-segunda`: «Qué hacemos» first, the cover with its photograph second, the footer in
    // the middle — the order «Subir» and «Bajar» allowed and the carry is about to allow. The bar
    // lies over the services' surface, a pair every palette is proved on, so there is nothing to
    // warn about; the same document with the cover put back first warns, so the gate follows the
    // order and not the page.
    const second = withLiveLinks(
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
              "portada-segunda.json",
            ),
            "utf8",
          ),
        ),
      ),
    );
    expect(second.header?.look?.background).toBe("transparent");
    expect(headerOverPhoto(second)).toEqual([]);
    expect(reviewTheme(second)).toEqual([]);
    const gate = gateOf(second);
    expect(gate.kind).not.toBe("lowContrast");
    const [services, cover, ...rest] = second.pages[0]?.sections ?? [];
    if (!services || !cover) throw new Error("the fixture lost its first two sections");
    const coverFirst = parseDocument({
      ...second,
      pages: [{ ...second.pages[0], sections: [cover, services, ...rest] }],
    });
    expect(headerOverPhoto(coverFirst)).toEqual([second.pages[0]?.title]);
  });

  it("says nothing over an `image-right` cover, whose photograph is beside the words", () => {
    // The same cover, the same photograph, only the variant changed — so what is asked is the
    // variant and nothing else.
    const beside = parseDocument({
      ...overCover,
      pages: overCover.pages.map((page) => ({
        ...page,
        sections: page.sections.map((section) => ({
          ...section,
          preset: { ...section.preset, variantId: "image-right" },
        })),
      })),
    });
    expect(beside.pages[0]?.sections[0]?.content.some((element) => element.role === "image")).toBe(
      true,
    );
    expect(gateOf(setHeader(beside, transparent)).kind).toBe("ready");
  });

  it("says nothing over the same cover with its photograph hidden, or under an opaque bar", () => {
    const hidden = parseDocument({
      ...overCover,
      pages: overCover.pages.map((page) => ({
        ...page,
        sections: page.sections.map((section) => ({
          ...section,
          content: section.content.map((element) =>
            element.role === "image" ? { ...element, hidden: true } : element,
          ),
        })),
      })),
    });
    expect(gateOf(setHeader(hidden, transparent)).kind).toBe("ready");
    expect(
      gateOf(setHeader(overCover, { ...transparent, look: { background: "primary" } })).kind,
    ).toBe("ready");
  });

  it("goes past it with the contrast acceptance, which is the dialog it is shown in", () => {
    expect(gateOf(setHeader(overCover, transparent), new Set(["contrast"])).kind).toBe("ready");
  });
});

describe("two warnings are two warnings", () => {
  const justLegible = "#808080";

  it("says the photo warning first, then the contrast one, then downloads", () => {
    const doc = docWith(["el-headline", { exact: justLegible, exception: true }]);
    const photos = counts({ empty: 1, total: 1 });

    expect(downloadGateFor(photos, doc).kind).toBe("warn");
    expect(downloadGateFor(photos, doc, new Set(["photos"])).kind).toBe("lowContrast");
    expect(downloadGateFor(photos, doc, new Set(["photos", "contrast"]))).toEqual({
      kind: "ready",
    });
  });

  it("does not let a block be accepted, which is what a block means", () => {
    const doc = docWith(["el-headline", { exact: "#FDFDFD", exception: true }]);
    // Every combination a caller could pass, including ones the interface never produces.
    for (const accepted of [[], ["photos"], ["contrast"], ["photos", "contrast"]] as const) {
      expect(
        downloadGateFor(counts({ empty: 1, total: 1 }), doc, new Set(accepted)).kind,
        accepted.join("+") || "none",
      ).toBe("unreadable");
    }
  });

  it("accepting a warning that was never raised changes nothing", () => {
    expect(downloadGateFor(counts({ own: 1, total: 1 }), plain, new Set(["contrast"]))).toEqual({
      kind: "ready",
    });
  });
});

/**
 * The other half of the advanced dossier §4, from sprint 10 day 6.
 *
 * The measurement itself needs a browser and lives in `overflowCheck.ts`; **the decision does not**,
 * and that separation is the reason the gate takes the findings as data rather than becoming
 * `async`. Every case below runs with no layout engine anywhere.
 */
describe("overflow at 320 pixels", () => {
  const overflowing = [
    { pageId: "home", width: 320 as const, sectionId: "sec-cover", label: "Solomillo", over: 14.2 },
  ];

  it("says nothing when the measurement came back empty", () => {
    expect(downloadGateFor(counts({}), plain, new Set(), [])).toEqual({ kind: "ready" });
  });

  it("is the default, so a caller that passes nothing is a caller that measured nothing", () => {
    expect(downloadGateFor(counts({}), plain)).toEqual({ kind: "ready" });
  });

  it("warns, and does not block", () => {
    const gate = downloadGateFor(counts({}), plain, new Set(), overflowing);
    expect(gate.kind).toBe("overflows");
    // The distinction that matters: `tooManyPhotos` and `unreadable` have no way past them. This
    // one does, which is what makes it a warning — the dossier's own word is «avisa», the owner can
    // see it in the mobile view, and the commonest cause is a word they typed.
    expect(downloadGateFor(counts({}), plain, new Set(["overflow"]), overflowing)).toEqual({
      kind: "ready",
    });
  });

  it("carries the findings through, so the dialog can name the section", () => {
    const gate = downloadGateFor(counts({}), plain, new Set(), overflowing);
    expect(gate).toEqual({ kind: "overflows", findings: overflowing });
  });

  it("comes after the photo warning, which is about the whole site", () => {
    const gate = downloadGateFor(counts({ sample: 1, total: 1 }), plain, new Set(), overflowing);
    expect(gate.kind).toBe("warn");
    // And going past that one surfaces this one rather than downloading — the «two warnings are two
    // warnings» contract sprint 9 day 7 paid for.
    expect(
      downloadGateFor(counts({ sample: 1, total: 1 }), plain, new Set(["photos"]), overflowing)
        .kind,
    ).toBe("overflows");
  });

  it("never comes before a block, however much overflows", () => {
    const over = withPhotoFiles(plain, MAX_PHOTOS + 1);
    expect(downloadGateFor(countPhotos(over), over, new Set(), overflowing).kind).toBe(
      "tooManyPhotos",
    );
  });

  it("does not let accepting it wave through a different warning", () => {
    expect(
      downloadGateFor(counts({ empty: 1, total: 1 }), plain, new Set(["overflow"]), overflowing)
        .kind,
    ).toBe("warn");
  });
});

/**
 * **A button longer than the phone's bar holds** (sprint 33 día 6, David's decision on the menu
 * audit's finding 2): a warning beside the overflow, never a block — «Menú» on a second line is a
 * bar that looks worse, not a site that does not work.
 */
describe("a button longer than the phone's bar holds", () => {
  const withButton = (title: string) =>
    parseDocument({
      ...plain,
      header: { action: { kind: "page", pageId: "p2" } },
      pages: [...plain.pages, { id: "p2", slug: "donde", title, sections: [] }],
    });

  it("warns past twelve letters, with the button's words, and lets the download go past it", () => {
    const doc = withButton("Dónde estamos");
    expect(downloadGateFor(counts({}), doc)).toEqual({
      kind: "overflows",
      findings: [],
      longButton: "Dónde estamos",
    });
    expect(downloadGateFor(counts({}), doc, new Set(["overflow"]))).toEqual({ kind: "ready" });
  });

  it("says nothing at twelve, the longest the bar holds with a logo", () => {
    expect(downloadGateFor(counts({}), withButton("Reserva mesa"))).toEqual({ kind: "ready" });
  });

  it("is said with what overflows when both are there, in one dialog", () => {
    const overflowing = [
      { pageId: "home", width: 320 as const, sectionId: "sec-cover", label: "Solomillo", over: 3 },
    ];
    expect(
      downloadGateFor(counts({}), withButton("Pide tu cita online"), new Set(), overflowing),
    ).toEqual({
      kind: "overflows",
      findings: overflowing,
      longButton: "Pide tu cita online",
    });
  });
});

describe("a bank photograph that did not load", () => {
  /**
   * The sprint-14 sweep's fourth finding, which was the only one of the four that was a dead end
   * rather than a missing control: «Una foto de muestra que falla es silenciosa y deja la web
   * imposible de descargar, para siempre.»
   */
  it("blocks, because the download cannot succeed rather than should not", () => {
    expect(
      downloadGateFor(
        counts({ sample: 3, total: 3 }),
        plain,
        new Set(["photos"]),
        [],
        ["assets/barbershop.svg"],
      ),
    ).toEqual({ kind: "photosFailed", srcs: ["assets/barbershop.svg"] });
  });

  it("comes before every other case, including the other block", () => {
    // Nothing else is worth saying while the request is impossible: /api/download will refuse with
    // «which was not sent» whatever the owner decides about the rest.
    const everythingWrong = downloadGateFor(
      counts({ sample: 2, own: MAX_PHOTOS + 5, total: MAX_PHOTOS + 7 }),
      plain,
      new Set(),
      [{ pageId: "home", width: 320, sectionId: "sec-cover", label: "Barbería", over: 40 }],
      ["assets/one.svg", "assets/two.svg"],
    );
    expect(everythingWrong.kind).toBe("photosFailed");
  });

  it("cannot be accepted away, because there is no warning to accept", () => {
    // `AcceptedWarning` has no member for this on purpose: «Descargar igualmente» past a request
    // that is going to 400 is a button that lies.
    const accepted = new Set(["photos", "contrast", "overflow"] as const);
    expect(downloadGateFor(counts({}), plain, accepted, [], ["assets/x.svg"]).kind).toBe(
      "photosFailed",
    );
  });

  it("is out of the way the moment nothing is missing", () => {
    expect(downloadGateFor(counts({}), plain, new Set(), [], [])).toEqual({ kind: "ready" });
    // And the default keeps every existing caller behaving exactly as before.
    expect(downloadGateFor(counts({}), plain)).toEqual({ kind: "ready" });
  });

  it("names every photograph that failed, not just the first", () => {
    const gate = downloadGateFor(counts({}), plain, new Set(), [], ["a.svg", "b.svg", "c.svg"]);
    expect(gate.kind === "photosFailed" && gate.srcs).toEqual(["a.svg", "b.svg", "c.svg"]);
  });

  it("hands back a copy, so a caller cannot mutate the gate's answer", () => {
    const failed = ["a.svg"];
    const gate = downloadGateFor(counts({}), plain, new Set(), [], failed);
    failed.push("b.svg");
    expect(gate.kind === "photosFailed" && gate.srcs).toEqual(["a.svg"]);
  });
});

/**
 * **Text over text** — the warning David's own condition asked for when he allowed overlapping
 * (ADR 0050 §6, sprint 25 día 5): «avisa […] no un bloqueo».
 */
describe("two texts on top of each other", () => {
  /**
   * A cover designed by hand with its two texts on top of each other — which is exactly what a
   * mouse can produce since día 3, and what the shared fixture cannot: it carries one visible text
   * (the headline), a link, and a hidden body, and every one of those three is deliberately not
   * what this warning is about.
   */
  function stacked(): RetorikaDocument {
    const headline = section.content[0];
    if (!headline) throw new Error("the fixture section has no headline");
    return parseDocument({
      schemaVersion: SCHEMA_VERSION,
      id: "doc-1",
      siteName: "Barbería El Corte",
      theme,
      collections: [],
      pages: [
        {
          id: "home",
          slug: "index",
          title: "Inicio",
          sections: [
            {
              ...section,
              source: "free",
              content: [
                headline,
                {
                  id: "el-body",
                  role: "body",
                  hidden: false,
                  slot: "body",
                  value: { kind: "text", text: "Cortes y afeitados de toda la vida" },
                },
              ],
              layout: {
                grid: { columns: FINE_COLUMNS },
                placements: [
                  { elementId: "el-headline", column: 1, columnSpan: 48, row: 1, rowSpan: 7 },
                  { elementId: "el-body", column: 25, columnSpan: 48, row: 4, rowSpan: 7 },
                ],
                breakpoints: { mobile: [] },
              },
            },
          ],
        },
      ],
    });
  }

  it("warns, naming the words of both texts", () => {
    const gate = downloadGateFor(counts({}), stacked());
    expect(gate.kind).toBe("textOverText");
    const findings = gate.kind === "textOverText" ? gate.findings : [];
    expect(findings).toHaveLength(1);
    expect(findings[0]?.sectionId).toBe("sec-cover");
    expect(findings[0]?.first.words.length, "la primera frase llega vacía").toBeGreaterThan(0);
    expect(findings[0]?.second.words.length, "la segunda frase llega vacía").toBeGreaterThan(0);
  });

  it("never blocks: going past it downloads", () => {
    expect(downloadGateFor(counts({}), stacked(), new Set(["layout"]))).toEqual({ kind: "ready" });
  });

  /**
   * **And anything a photograph paints over** (ADR 0085, sprint 41 día 7, David's adjustment 2): a
   * button sent under a photograph keeps the keyboard's focus and cannot be seen, so the same
   * warning names it — by its kind and its words — even with no two texts crossing.
   */
  it("warns about a button under a photograph, naming it, and never blocks", () => {
    const headline = section.content[0];
    if (!headline) throw new Error("the fixture section has no headline");
    const covered = parseDocument({
      schemaVersion: SCHEMA_VERSION,
      id: "doc-1",
      siteName: "Barbería El Corte",
      theme,
      collections: [],
      pages: [
        {
          id: "home",
          slug: "index",
          title: "Inicio",
          sections: [
            {
              ...section,
              source: "free",
              content: [
                headline,
                {
                  id: "el-image",
                  role: "image",
                  hidden: false,
                  slot: "image",
                  value: { kind: "image", src: "foto.jpg", alt: "El local" },
                },
                {
                  id: "el-cta",
                  role: "button",
                  hidden: false,
                  slot: "primaryAction",
                  value: { kind: "link", text: "Reservar", href: "#sec-cover" },
                },
              ],
              layout: {
                grid: { columns: FINE_COLUMNS },
                placements: [
                  {
                    elementId: "el-headline",
                    column: 49,
                    columnSpan: 48,
                    row: 1,
                    rowSpan: 7,
                    layer: 3,
                  },
                  {
                    elementId: "el-image",
                    column: 1,
                    columnSpan: 48,
                    row: 1,
                    rowSpan: 30,
                    layer: 2,
                  },
                  { elementId: "el-cta", column: 9, columnSpan: 24, row: 10, rowSpan: 4, layer: 1 },
                ],
                breakpoints: { mobile: [] },
              },
            },
          ],
        },
      ],
    });
    const gate = downloadGateFor(counts({}), covered);
    expect(gate.kind).toBe("textOverText");
    if (gate.kind !== "textOverText") return;
    expect(gate.findings).toEqual([]);
    expect(gate.covered.map((c) => [c.elementId, c.role, c.words, c.photo.alt])).toEqual([
      ["el-cta", "button", "Reservar", "El local"],
    ]);
    expect(downloadGateFor(counts({}), covered, new Set(["layout"]))).toEqual({ kind: "ready" });
  });

  it("says nothing about the same site laid out by the catalog", () => {
    expect(downloadGateFor(counts({}), plain)).toEqual({ kind: "ready" });
  });

  it("comes after the overflow warning, which is about the whole site", () => {
    const overflow = [{ pageId: "home", width: 320 as const, over: 12 }];
    const first = downloadGateFor(counts({}), stacked(), new Set(), overflow);
    expect(first.kind).toBe("overflows");
    const second = downloadGateFor(counts({}), stacked(), new Set(["overflow"]), overflow);
    expect(second.kind).toBe("textOverText");
  });

  it("and after every block, because a block is not something to warn about", () => {
    const illegible = setElementStyle(
      stacked(),
      { sectionId: "sec-cover", elementId: "el-headline" },
      "color",
      { exact: "#FDFDFD", exception: true },
    );
    expect(downloadGateFor(counts({}), illegible).kind).toBe("unreadable");
  });
});

describe("the gate with the dead destinations in it (sprint 42 día 1)", () => {
  const withHref = (href: string, hidden = false) =>
    parseDocument({
      ...docWith(),
      pages: [
        {
          ...docWith().pages[0],
          sections: [
            {
              ...section,
              content: section.content.map((element) =>
                element.id === "el-cta"
                  ? { ...element, hidden, value: { kind: "link", text: "Llamar", href } }
                  : element,
              ),
            },
          ],
        },
      ],
    });

  it("blocks a link the schema cannot read, before the photo warning, naming it with its href", () => {
    const gate = downloadGateFor(counts({ sample: 2, total: 2 }), withHref("precios.html"));
    expect(gate).toEqual({
      kind: "deadDestinations",
      fixable: [],
      unfixable: [
        expect.objectContaining({ elementId: "el-cta", text: "Llamar", href: "precios.html" }),
      ],
    });
  });

  it("offers the fix for a phone typed without its scheme, and «Descargar igualmente» cannot pass it", () => {
    const gate = downloadGateFor(
      counts({ sample: 2, total: 2 }),
      withHref("612 345 678"),
      new Set(["photos", "contrast", "overflow", "layout", "fonts"]),
    );
    if (gate.kind !== "deadDestinations") throw new Error(JSON.stringify(gate));
    expect(gate.fixable.map((entry) => entry.fix)).toEqual(["tel:612345678"]);
    expect(gate.unfixable).toEqual([]);
  });

  it("comes after a font whose files are missing, which the route refuses first", () => {
    // `fontsMissing` needs a named own font; the order is asserted where that fixture lives
    // (below), and here only that a dead link is not reached past the photo cap: the cap is after.
    const gate = downloadGateFor(
      counts({ own: MAX_PHOTOS + 1, total: MAX_PHOTOS + 1 }),
      withHref("#"),
    );
    expect(gate.kind).toBe("deadDestinations");
  });

  it("does not count a hidden link whose href is dead — «Quitar esos enlaces» rests on this", () => {
    expect(downloadGateFor(counts({}), withHref("612 345 678", true)).kind).toBe("ready");
  });

  it("is ready once the fixes are written", () => {
    const fixed = fixDestinations(withHref("612 345 678"));
    expect(downloadGateFor(counts({}), fixed).kind).toBe("ready");
  });
});

describe("every gate kind has a dialog", () => {
  /**
   * The guard that exists because `tsc` was happy to let a new gate kind render nothing at all.
   * `Editor.tsx` dispatches with a chain of `kind === "…"` checks and no exhaustiveness, so the
   * type system had nothing to say about the «Descargar» button that would have opened no dialog.
   */
  it("is asserted at compile time", () => {
    expect(EVERY_KIND_HAS_A_DIALOG).toBe(true);
  });

  it("lists exactly the kinds Editor.tsx renders a dialog for", () => {
    // Read from the source rather than trusted: the list is only useful if it matches what is
    // actually rendered, and a list that drifted would make the compile-time guard a lie.
    const editor = readFileSync(
      join(import.meta.dirname, "..", "src", "questionnaire", "Editor.tsx"),
      "utf8",
    );
    for (const kind of DIALOG_KINDS) {
      expect(editor, `Editor.tsx renders no dialog for "${kind}"`).toContain(
        `downloadDialog?.kind === "${kind}"`,
      );
    }
  });
});

describe("the gate with the owner's own fonts in it (sprint 29 día 5)", () => {
  const CASA: OwnFont = {
    id: "3f9a7c21",
    family: "Casa Trufa",
    kind: "serif",
    faces: [
      { role: "regular", format: "ttf" },
      { role: "bold", format: "woff2" },
    ],
    licence: { declared: true, at: "2026-10-28T09:00:00.000Z" },
    licenceFile: "pdf",
  };
  const named: RetorikaDocument = {
    ...plain,
    fonts: [CASA],
    theme: { ...plain.theme, "font.heading": "'Casa Trufa', Georgia, serif" },
  };
  const files = (regular: number, bold = 40_000) =>
    new Map([
      ["propia-3f9a7c21-regular.ttf", { size: regular }],
      ["propia-3f9a7c21-bold.woff2", { size: bold }],
      ["LICENCIA-propia-3f9a7c21.pdf", { size: 90_000 }],
    ]);

  it("lets a font whose files are all here through", () => {
    expect(downloadGateFor(counts({}), named, new Set(), [], [], files(40_000))).toEqual({
      kind: "ready",
    });
  });

  it("blocks when a file of a named font is gone — a face, or the licence the record names", () => {
    for (const gone of ["propia-3f9a7c21-bold.woff2", "LICENCIA-propia-3f9a7c21.pdf"]) {
      const held = files(40_000);
      held.delete(gone);
      expect(downloadGateFor(counts({}), named, new Set(), [], [], held), gone).toEqual({
        kind: "fontsMissing",
        families: ["Casa Trufa"],
      });
    }
    // Before every warning, and «Descargar igualmente» cannot pass it: the route would refuse.
    const gate = downloadGateFor(
      counts({ sample: 2, total: 2 }),
      named,
      new Set(["photos", "contrast", "overflow", "layout", "fonts"]),
      [],
      [],
      new Map(),
    );
    expect(gate.kind).toBe("fontsMissing");
  });

  it("asks nothing about a font no stack names, which travels nowhere", () => {
    const unnamed = { ...plain, fonts: [CASA] };
    expect(downloadGateFor(counts({}), unnamed, new Set(), [], [], new Map())).toEqual({
      kind: "ready",
    });
  });

  it("warns above 300 KB per face and not at it, last of the warnings, and goes past once accepted", () => {
    expect(downloadGateFor(counts({}), named, new Set(), [], [], files(300 * 1024)).kind).toBe(
      "ready",
    );
    expect(downloadGateFor(counts({}), named, new Set(), [], [], files(400 * 1024))).toEqual({
      kind: "heavyFonts",
      files: [{ family: "Casa Trufa", kb: 400, woff2: false }],
    });
    const photosFirst = downloadGateFor(
      counts({ sample: 1, total: 1 }),
      named,
      new Set(),
      [],
      [],
      files(400 * 1024),
    );
    expect(photosFirst.kind).toBe("warn");
    expect(
      downloadGateFor(counts({}), named, new Set(["fonts"]), [], [], files(400 * 1024)).kind,
    ).toBe("ready");
  });
});

/**
 * **A bar whose words fold it past the phone** (sprint 34 día 4, ADR 0067; David's decision 2 of the
 * sprint and his adjustment 2): said in the dialog of what is wrong on a phone, with the same
 * acceptance — a warning and never a block — by its weight: under 1024 a tablet's, from 1024 the
 * desktop site carrying the phone's menu, with the characters over 1247 when it folds past it, and
 * for a bar that never fits, «por muy poco» under 5 % past the measure (David's condition of día 3).
 * The documents are the generated taberna with three more pages, their titles grown a letter at a
 * time until the bar folds where each case needs it.
 */
describe("a bar whose words fold it past the phone", () => {
  const base = generate({
    ...EMPTY_ANSWERS,
    businessName: "Taberna Santo Domingo",
    sector: "restaurante-bar",
  }).document;
  const withPages = (title: string) =>
    parseDocument({
      ...base,
      pages: [
        ...base.pages,
        ...[1, 2, 3].map((i) => ({
          id: `p${i}`,
          slug: `p${i}`,
          title: `${title} ${i}`,
          sections: [],
        })),
      ],
    });
  const text = "Reservas para grupos de empresa y familias ".repeat(6);
  /** The first document, title grown a letter at a time, whose widths `wanted` accepts. */
  const first = (wanted: (w: HeaderWidths) => boolean): RetorikaDocument => {
    for (let n = 1; n <= text.length; n += 1) {
      const doc = withPages(text.slice(0, n).trim());
      if (wanted(headerWidths(doc))) return doc;
    }
    throw new Error("no title length gives the widths wanted");
  };
  const gate = (doc: RetorikaDocument) => downloadGateFor(counts({}), doc);

  it("says nothing where the bar folds only on a phone", () => {
    expect(headerWidths(base).phone).toBe(720);
    expect(gate(base)).toEqual({ kind: "ready" });
  });

  it("says nothing of a tablet's fold, which the panel says (David, día 4)", () => {
    const doc = first((w) => w.phone !== "always" && w.phone > 720);
    const width = headerWidths(doc).phone;
    if (width === "always" || width >= 1024) throw new Error(`${width} is not a tablet's fold`);
    expect(gate(doc)).toEqual({ kind: "ready" });
  });

  it("speaks of the desktop site from 1024, with no count while the line fits at 1248", () => {
    const doc = first((w) => w.phone !== "always" && w.phone >= 1024);
    const width = headerWidths(doc).phone;
    if (width === "always" || width > 1247) throw new Error(`${width} is past 1247`);
    expect(gate(doc)).toEqual({
      kind: "overflows",
      findings: [],
      fold: { weight: "desktop", width, over: 0 },
    });
    expect(downloadGateFor(counts({}), doc, new Set(["overflow"]))).toEqual({ kind: "ready" });
  });

  it("counts the characters over 1248 when it folds past 1247", () => {
    const doc = first((w) => w.phone !== "always" && w.phone > 1247);
    const result = gate(doc);
    if (result.kind !== "overflows" || result.fold?.weight !== "desktop") {
      throw new Error(JSON.stringify(result));
    }
    expect(result.fold.over).toBeGreaterThan(0);
    expect(result.fold.over).toBe(headerWidths(doc).over);
  });

  it("says «por muy poco» just past the measure, and «a ningún ancho» far past it", () => {
    const near = first((w) => w.phone === "always");
    const nearly = gate(near);
    if (nearly.kind !== "overflows" || nearly.fold?.weight !== "always") {
      throw new Error(JSON.stringify(nearly));
    }
    expect(nearly.fold.nearly).toBe(true);
    const far = first(
      (w) => w.phone === "always" && w.beyond >= NEARLY_PAST_THE_MEASURE * BAR_MEASURE,
    );
    const never = gate(far);
    if (never.kind !== "overflows" || never.fold?.weight !== "always") {
      throw new Error(JSON.stringify(never));
    }
    expect(never.fold.nearly).toBe(false);
    expect(never.fold.over).toBeGreaterThan(nearly.fold.over);
  });

  it("is said with the long button in one dialog", () => {
    // The button's page leaves the menu (its destination is not repeated), so the titles grow
    // further before the bar folds past 1024 with the button in place.
    const withButton = (title: string) =>
      parseDocument({ ...withPages(title), header: { action: { kind: "page", pageId: "p1" } } });
    let doc: RetorikaDocument | undefined;
    for (let n = 1; n <= text.length && doc === undefined; n += 1) {
      const candidate = withButton(text.slice(0, n).trim());
      const w = headerWidths(candidate);
      if (w.phone !== "always" && w.phone >= 1024) doc = candidate;
    }
    if (doc === undefined) throw new Error("no title length folds past 1024 with the button");
    const result = gate(doc);
    if (result.kind !== "overflows") throw new Error(JSON.stringify(result));
    expect(result.longButton).toBeDefined();
    expect(result.fold?.weight).toBe("desktop");
  });
});

/**
 * **A PDF a visible button leads to, whose bytes this browser does not have** (ADR 0091, sprint 43 día
 * 6): a block, after the fonts and before the dead buttons, naming each file by the owner's name. A file
 * only a hidden button names travels nowhere and blocks nothing.
 */
describe("downloadGateFor — the PDFs a button leads to (sprint 43 día 6)", () => {
  const adjunto = parseDocument(
    JSON.parse(
      readFileSync(
        join(import.meta.dirname, "../../../fixtures/documents/archivo-adjunto.json"),
        "utf8",
      ),
    ),
  );
  const both = new Set(["archivo-3f9a7c21.pdf", "archivo-0c4e9b17.pdf"]);

  it("is not blocked when the browser holds every PDF a visible button leads to", () => {
    const gate = downloadGateFor(counts({}), adjunto, new Set(), [], [], new Map(), null, both);
    expect(gate.kind).not.toBe("filesMissing");
  });

  it("blocks, naming the file by the owner's name, when one is not held — before the dead buttons", () => {
    const gate = downloadGateFor(
      counts({ sample: 2, total: 2 }),
      adjunto,
      new Set(["photos", "contrast", "overflow", "layout", "fonts"]),
      [],
      [],
      new Map(),
      null,
      new Set(["archivo-3f9a7c21.pdf"]),
    );
    expect(gate).toEqual({
      kind: "filesMissing",
      files: [{ id: "0c4e9b17", name: "Lista de precios.pdf" }],
    });
  });

  it("asks nothing about a PDF only a hidden button leads to", () => {
    const hidden = structuredClone(adjunto);
    for (const section of hidden.pages[0]?.sections ?? []) {
      for (const element of section.content) {
        if (element.value?.kind === "link" && element.value.href === "archivo:0c4e9b17") {
          element.hidden = true;
        }
      }
    }
    const gate = downloadGateFor(
      counts({}),
      hidden,
      new Set(),
      [],
      [],
      new Map(),
      null,
      new Set(["archivo-3f9a7c21.pdf"]),
    );
    expect(gate.kind).not.toBe("filesMissing");
  });
});
