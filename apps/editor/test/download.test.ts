import { readFileSync, renameSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateRawSync } from "node:zlib";
import { EMPTY_ANSWERS, generate, VARIANTS } from "@retorika/generator";
import { bankFileSchema } from "@retorika/photobank";
import { readSampleBytes } from "@retorika/photobank/server";
import {
  addOwnFont,
  flattenElements,
  type OwnFont,
  type RetorikaDocument,
  type Section,
  uploadSourcesOf,
} from "@retorika/schema";
import { withFamily, withOwnFont } from "@retorika/tokens";
import { beforeEach, describe, expect, it } from "vitest";
import { bankCopyWithDraft, DRAFT_BYTES } from "../../../packages/photobank/test/bank-copy.ts";
import { replace } from "../../../packages/photobank/tools/replace.ts";
import { POST } from "../src/app/api/download/route.ts";
import { PUBLIC_BYTES_LIMIT } from "../src/app/api/publicGuard.ts";

/**
 * Just enough of a ZIP reader to pull one file back out by name — not an independent
 * validator of the format itself, which is `packages/publisher/test/zip.test.ts`'s job.
 * Walks the central directory from the end, same as unzip does.
 */
function extractBytes(bytes: Uint8Array, path: string): Uint8Array {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocd = bytes.length - 22;
  const count = view.getUint16(eocd + 10, true);
  const decoder = new TextDecoder();
  let at = view.getUint32(eocd + 16, true);
  for (let i = 0; i < count; i += 1) {
    const method = view.getUint16(at + 10, true);
    const compressedSize = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const extraLength = view.getUint16(at + 30, true);
    const commentLength = view.getUint16(at + 32, true);
    const localOffset = view.getUint32(at + 42, true);
    const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength));
    if (name === path) {
      const localNameLength = view.getUint16(localOffset + 26, true);
      const localExtraLength = view.getUint16(localOffset + 28, true);
      const dataStart = localOffset + 30 + localNameLength + localExtraLength;
      const raw = bytes.subarray(dataStart, dataStart + compressedSize);
      return method === 8 ? new Uint8Array(inflateRawSync(raw)) : raw;
    }
    at += 46 + nameLength + extraLength + commentLength;
  }
  throw new Error(`"${path}" not found in the ZIP`);
}

function extractFile(bytes: Uint8Array, path: string): string {
  return new TextDecoder().decode(extractBytes(bytes, path));
}

// Every request here comes from no address at all, so they share the «unknown» bucket — and this
// file posts more than the twenty a minute the route allows one caller (sprint 29 día 5). The limit
// has its own tests in `publicGuard.test.ts`; here each test starts with a full bucket.
beforeEach(() => PUBLIC_BYTES_LIMIT.reset());

/** The exact shape a real walk through the questionnaire produces. */
const REAL_DOCUMENT: RetorikaDocument = generate({
  ...EMPTY_ANSWERS,
  businessName: "Taberna Santo Domingo",
  sector: "restaurante-bar",
  services: ["Comidas", "Cenas", "Tapas", "Terraza"],
  address: "Cta. de Santo Domingo, 2, Ronda",
  hours: "De martes a domingo, de 13:00 a 16:00 y de 20:00 a 23:30",
  mainAction: "book",
  bookingLink: "https://reservas.example.com/taberna",
}).document;

/**
 * The route takes multipart since ADR 0018: the document as a field, the owner's photos as
 * files whose name is the `src` the document carries. One shape rather than two, so there is no
 * "with photos" path that only the photo tests exercise.
 */
function request(body: unknown, photos: { src: string; bytes: Uint8Array }[] = []): Request {
  const form = new FormData();
  const document = (body as { document?: unknown } | null)?.document;
  if (document !== undefined) form.set("document", JSON.stringify(document));
  for (const photo of bankPhotosIn(document)) {
    if (photos.some((explicit) => explicit.src === photo.src)) continue;
    const buffer = new ArrayBuffer(photo.bytes.byteLength);
    new Uint8Array(buffer).set(photo.bytes);
    form.append("photo", new File([buffer], photo.src, { type: "image/webp" }));
  }
  for (const photo of photos) {
    // A concrete ArrayBuffer: a Uint8Array is typed over ArrayBufferLike, which BlobPart does
    // not accept, and the route copies the ZIP the same way for the same reason.
    const buffer = new ArrayBuffer(photo.bytes.byteLength);
    new Uint8Array(buffer).set(photo.bytes);
    form.append("photo", new File([buffer], photo.src, { type: "image/jpeg" }));
  }
  return new Request("http://localhost/api/download", { method: "POST", body: form });
}

/**
 * The bank photographs a document references, with their bytes — attached by `request` above the
 * way the editor attaches them.
 *
 * **This is what the editor really does**, and it has to happen here or these tests would be
 * testing a request the product never sends. `Variants.tsx` fetches every bank photograph the
 * document names through `/api/muestras/[id]` into `photoUrls`, and `Editor.tsx`'s
 * `referencedPhotos()` then puts each one in the multipart body beside the owner's uploads: one
 * shape, as the comment above says. The route has no idea a sample is any different from an
 * upload, and that is the design — it refuses anything the document names and the body lacks.
 *
 * Needed from 8 October 2026, when restaurante-bar became the first sector whose generated cover
 * is a real file rather than the catalog's inline data: URI. Before that this walk found nothing
 * and every fixture downloaded with an empty body.
 */
function bankPhotosIn(document: unknown): { src: string; bytes: Uint8Array }[] {
  const doc = document as RetorikaDocument | undefined;
  if (!doc?.pages) return [];
  const found = new Map<string, Uint8Array>();
  for (const page of doc.pages) {
    for (const section of page.sections) {
      for (const element of flattenElements(section.content)) {
        const value = element.value;
        if (value?.kind !== "image" || !value.src.startsWith("muestra-")) continue;
        // A `muestra-` src without a `sample` cannot be produced by the bank, and would be a
        // document somebody hand-wrote. Skipped rather than asserted: this helper exists to mirror
        // what the editor sends, and the editor has nothing to send for it either.
        if (!value.sample) continue;
        found.set(value.src, readSampleBytes(value.sample));
      }
    }
  }
  return [...found].map(([src, bytes]) => ({ src, bytes }));
}

/** A JPEG as far as every check in this codebase is concerned: the first three bytes are the
 * signature, and nothing decodes it after that. */
function jpegBytes(size = 64): Uint8Array {
  const bytes = new Uint8Array(size);
  bytes.set([0xff, 0xd8, 0xff], 0);
  return bytes;
}

/** Every path in the ZIP, from the central directory `extractFile` already walks. */
function fileNames(bytes: Uint8Array): string[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocd = bytes.length - 22;
  const count = view.getUint16(eocd + 10, true);
  const decoder = new TextDecoder();
  const names: string[] = [];
  let at = view.getUint32(eocd + 16, true);
  for (let i = 0; i < count; i += 1) {
    const nameLength = view.getUint16(at + 28, true);
    names.push(decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength)));
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return names;
}

function findSection(doc: RetorikaDocument, catalogId: string): Section {
  const section = doc.pages[0]?.sections.find((s) => s.preset.catalogId === catalogId);
  if (!section) throw new Error(`no "${catalogId}" section in the fixture`);
  return section;
}

describe("POST /api/download", () => {
  it("builds a real ZIP in memory from a real document, for every variant composition", async () => {
    for (const variant of VARIANTS) {
      const { document } = generate(
        {
          ...EMPTY_ANSWERS,
          businessName: "Taberna Santo Domingo",
          sector: "restaurante-bar",
          services: ["Comidas"],
          mainAction: "book",
          bookingLink: "https://reservas.example.com",
        },
        variant,
      );
      const response = await POST(request({ document }));
      expect(response.status).toBe(200);
      expect(response.headers.get("Content-Type")).toBe("application/zip");
      expect(response.headers.get("Content-Disposition")).toMatch(
        /filename="doc-taberna-santo-domingo\.zip"/,
      );
      const bytes = new Uint8Array(await response.arrayBuffer());
      // ZIP local file header magic: "PK\x03\x04".
      expect([...bytes.slice(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
      expect(bytes.length).toBeGreaterThan(200);
    }
  });

  it("carries the document's real content, including an edit made client-side", async () => {
    const cover = findSection(REAL_DOCUMENT, "cover");
    const edited: RetorikaDocument = {
      ...REAL_DOCUMENT,
      pages: [
        {
          ...(REAL_DOCUMENT.pages[0] as RetorikaDocument["pages"][number]),
          sections:
            REAL_DOCUMENT.pages[0]?.sections.map((section) =>
              section.id === cover.id
                ? {
                    ...section,
                    content: section.content.map((el) =>
                      el.id === "el-headline" && el.value?.kind === "text"
                        ? { ...el, value: { ...el.value, text: "Edición Especial" } }
                        : el,
                    ),
                  }
                : section,
            ) ?? [],
        },
      ],
    };
    const response = await POST(request({ document: edited }));
    expect(response.status).toBe(200);
    const html = extractFile(new Uint8Array(await response.arrayBuffer()), "index.html");
    expect(html).toContain("Edición Especial");
  });

  describe("the sitemap, since the amendment to ADR 0029 (13 October 2026)", () => {
    it("carries sitemap.xml on the owner's declared origin, and robots.txt names it", async () => {
      const declared: RetorikaDocument = {
        ...REAL_DOCUMENT,
        siteUrl: "https://tabernadelpuerto.es",
      };
      const response = await POST(request({ document: declared }));
      expect(response.status).toBe(200);
      const bytes = new Uint8Array(await response.arrayBuffer());
      expect(fileNames(bytes)).toContain("sitemap.xml");
      const sitemap = extractFile(bytes, "sitemap.xml");
      expect(sitemap).toContain("<loc>https://tabernadelpuerto.es/index.html</loc>");
      // The origin and nothing else: no `/index.html` served from somewhere this build is not.
      expect(sitemap).not.toContain("localhost");
      expect(extractFile(bytes, "robots.txt")).toContain(
        "Sitemap: https://tabernadelpuerto.es/sitemap.xml",
      );
    });

    it("carries none, and a robots.txt that names none, when no address was declared", async () => {
      expect(REAL_DOCUMENT.siteUrl).toBeUndefined();
      const response = await POST(request({ document: REAL_DOCUMENT }));
      const bytes = new Uint8Array(await response.arrayBuffer());
      expect(fileNames(bytes)).not.toContain("sitemap.xml");
      expect(extractFile(bytes, "robots.txt")).not.toMatch(/sitemap/i);
    });
  });

  it("is deterministic: the same document produces byte-identical ZIPs", async () => {
    const first = await POST(request({ document: REAL_DOCUMENT }));
    const second = await POST(request({ document: REAL_DOCUMENT }));
    expect(new Uint8Array(await first.arrayBuffer())).toEqual(
      new Uint8Array(await second.arrayBuffer()),
    );
  });

  it("rejects a body that is not JSON", async () => {
    const response = await POST(
      new Request("http://localhost/api/download", { method: "POST", body: "not json" }),
    );
    expect(response.status).toBe(400);
  });

  it("rejects a missing document", async () => {
    const response = await POST(request({}));
    expect(response.status).toBe(400);
  });

  it("rejects a document that fails schema validation", async () => {
    const response = await POST(request({ document: { nonsense: true } }));
    expect(response.status).toBe(400);
  });

  it("rejects a request whose declared Content-Length is over the cap", async () => {
    // The cap rose from 256 KB to 12 MB when photos started travelling with the document
    // (ADR 0018), and to 22 MB when the owner's own fonts did (sprint 29 día 5: 10 MiB is their
    // exact worst case), and to 37 MB when the PDFs a button leads to did (sprint 43 día 6: three of
    // 5 MiB). It is still a cap: the header is read before a byte of the body is.
    const response = await POST(
      new Request("http://localhost/api/download", {
        method: "POST",
        headers: { "Content-Length": String(37 * 1024 * 1024 + 1) },
        body: JSON.stringify({ document: REAL_DOCUMENT }),
      }),
    );
    expect(response.status).toBe(413);
  });

  describe("a document a real client would never produce", () => {
    it("rejects an unknown catalog section id", async () => {
      const withBadSection: RetorikaDocument = {
        ...REAL_DOCUMENT,
        pages: [
          {
            ...(REAL_DOCUMENT.pages[0] as RetorikaDocument["pages"][number]),
            sections: [
              {
                ...findSection(REAL_DOCUMENT, "cover"),
                preset: { catalogId: "not-a-real-section", variantId: "x" },
              },
            ],
          },
        ],
      };
      const response = await POST(request({ document: withBadSection }));
      expect(response.status).toBe(400);
    });

    it("rejects a cover missing its required headline, which fails its own preset", async () => {
      // checkAgainstPreset judges top-level slots, not a list's item count (that guard lives in
      // the generator instead, per ADR 0013) — so this has to be a slot a preset actually
      // declares cardinality for. The cover's headline is required, 1..1.
      const cover = findSection(REAL_DOCUMENT, "cover");
      const stripped: Section = {
        ...cover,
        content: cover.content.filter((el) => el.slot !== "headline"),
      };
      const withoutHeadline: RetorikaDocument = {
        ...REAL_DOCUMENT,
        pages: [
          {
            ...(REAL_DOCUMENT.pages[0] as RetorikaDocument["pages"][number]),
            sections:
              REAL_DOCUMENT.pages[0]?.sections.map((s) => (s.id === cover.id ? stripped : s)) ?? [],
          },
        ],
      };
      const response = await POST(request({ document: withoutHeadline }));
      expect(response.status).toBe(400);
    });

    it("rejects a field exceeding the length cap", async () => {
      const cover = findSection(REAL_DOCUMENT, "cover");
      const overlong: RetorikaDocument = {
        ...REAL_DOCUMENT,
        pages: [
          {
            ...(REAL_DOCUMENT.pages[0] as RetorikaDocument["pages"][number]),
            sections:
              REAL_DOCUMENT.pages[0]?.sections.map((s) =>
                s.id === cover.id
                  ? {
                      ...s,
                      content: s.content.map((el) =>
                        el.id === "el-headline" && el.value?.kind === "text"
                          ? { ...el, value: { ...el.value, text: "x".repeat(5000) } }
                          : el,
                      ),
                    }
                  : s,
              ) ?? [],
          },
        ],
      };
      const response = await POST(request({ document: overlong }));
      expect(response.status).toBe(413);
    });

    it("rejects a document with far more sections than any real one has", async () => {
      const cover = findSection(REAL_DOCUMENT, "cover");
      const manySections = Array.from({ length: 41 }, (_, i) => ({
        ...cover,
        id: `${cover.id}-${i}`,
      }));
      // Without the header a generated site is born with (ADR 0059): its button points at the
      // contact section, which forty-one covers do not include, and the invariants would answer
      // 400 before the bound ever counted. This test is about the bound.
      const { header: _, ...withoutHeader } = REAL_DOCUMENT;
      const withTooMany: RetorikaDocument = {
        ...withoutHeader,
        pages: [
          {
            ...(REAL_DOCUMENT.pages[0] as RetorikaDocument["pages"][number]),
            sections: manySections,
          },
        ],
      };
      const response = await POST(request({ document: withTooMany }));
      expect(response.status).toBe(413);
    });
  });
  describe("a button that points nowhere", () => {
    /** The contact section's main action, with whatever href the test wants to try. */
    function withContactHref(href: string): RetorikaDocument {
      const page = REAL_DOCUMENT.pages[0];
      if (!page) throw new Error("no page in the fixture");
      return {
        ...REAL_DOCUMENT,
        pages: [
          {
            ...page,
            sections: page.sections.map((section) =>
              section.preset.catalogId !== "contact"
                ? section
                : {
                    ...section,
                    content: section.content.map((element) =>
                      element.value?.kind === "link" && element.slot === "primaryAction"
                        ? { ...element, value: { ...element.value, href } }
                        : element,
                    ),
                  },
            ),
          },
        ],
      };
    }

    it("lets a contact section with a real destination through", async () => {
      // The one the questionnaire actually produced, and the one inserting "Contacto y
      // reservas" from the editor re-uses: it carries question 5's own answer.
      const response = await POST(request({ document: REAL_DOCUMENT }));
      expect(response.status).toBe(200);
    });

    it("refuses a document whose main action has an empty destination", async () => {
      const response = await POST(request({ document: withContactHref("") }));
      expect(response.status).toBe(400);
    });

    it("refuses a bare # too, which navigates nowhere just the same", async () => {
      const response = await POST(request({ document: withContactHref("#") }));
      expect(response.status).toBe(400);
    });

    it("names the section and the label, so the refusal can be acted on", async () => {
      const response = await POST(request({ document: withContactHref("") }));
      const message = await response.text();
      expect(message).toContain("sec-contact");
      expect(message).toContain("primaryAction");
    });

    it("names the refusal in a header the editor can act on, and no other 400 does", async () => {
      // Sprint 42 día 1: the editor used to read every 400 as «vuelve a intentarlo». The code is
      // carried beside the sentence, not instead of it, so the body stays readable by a person.
      const dead = await POST(request({ document: withContactHref("") }));
      expect(dead.headers.get("X-Retorika-Refusal")).toBe("dead-destination");
    });

    it("refuses a phone typed without its scheme, which from file:// opens nothing", async () => {
      const response = await POST(request({ document: withContactHref("612 345 678") }));
      expect(response.status).toBe(400);
      expect(response.headers.get("X-Retorika-Refusal")).toBe("dead-destination");
    });

    it("lets a scheme it does not know through when something follows the colon", async () => {
      const response = await POST(request({ document: withContactHref("geo:36.7419,-5.1673") }));
      expect(response.status).toBe(200);
    });

    it("says how many more there are when several point nowhere", async () => {
      const dead = withContactHref("");
      const page = dead.pages[0];
      if (!page) throw new Error("no page in the fixture");
      const contact = page.sections.find((section) => section.preset.catalogId === "contact");
      if (!contact) throw new Error("no contact section in the fixture");
      const twice: RetorikaDocument = {
        ...dead,
        pages: [{ ...page, sections: [...page.sections, { ...contact, id: "sec-contact-2" }] }],
      };
      const message = await (await POST(request({ document: twice }))).text();
      expect(message).toContain("1 more");
    });

    it("says nothing about a dead link nobody can see", async () => {
      // Rule 3 parks a hidden element rather than deleting it; the renderer drops it, so it
      // never reaches the published page and cannot break anything there.
      const dead = withContactHref("");
      const page = dead.pages[0];
      if (!page) throw new Error("no page in the fixture");
      const hidden: RetorikaDocument = {
        ...dead,
        pages: [
          {
            ...page,
            sections: page.sections.map((section) =>
              section.preset.catalogId !== "contact"
                ? section
                : {
                    ...section,
                    content: section.content.map((element) =>
                      element.slot === "primaryAction" ? { ...element, hidden: true } : element,
                    ),
                  },
            ),
          },
        ],
      };
      // Hiding a 1..1 slot is legal (checkAgainstPreset counts hidden towards the minimum),
      // so what is left to judge is only the dead link, and it is not on the page.
      expect((await POST(request({ document: hidden }))).status).toBe(200);
    });
  });
  describe("a button pointing at a section that was deleted", () => {
    /** Exactly what the editor produces for "que vengan al local": a cover whose main button
     * anchors down the page to the address. Sprint 2 lets the owner delete that section. */
    const VISITING: RetorikaDocument = generate({
      ...EMPTY_ANSWERS,
      businessName: "Taberna Santo Domingo",
      sector: "restaurante-bar",
      services: ["Comidas"],
      address: "Cta. de Santo Domingo, 2, Ronda",
      mainAction: "visit",
    }).document;

    function without(doc: RetorikaDocument, catalogId: string): RetorikaDocument {
      const page = doc.pages[0];
      if (!page) throw new Error("no page in the fixture");
      return {
        ...doc,
        pages: [
          { ...page, sections: page.sections.filter((s) => s.preset.catalogId !== catalogId) },
        ],
      };
    }

    it("downloads fine while the section is still there", async () => {
      const response = await POST(request({ document: VISITING }));
      expect(response.status).toBe(200);
    });

    it("refuses once that section is deleted, though the href is neither empty nor #", async () => {
      // The whole point of widening the rule: `#sec-location` looks like a real destination to
      // every check that existed before anchors did.
      const response = await POST(request({ document: without(VISITING, "location") }));
      expect(response.status).toBe(400);
    });

    it("names the button, so the refusal can be acted on", async () => {
      const message = await (
        await POST(request({ document: without(VISITING, "location") }))
      ).text();
      expect(message).toContain("sec-cover");
      expect(message).toContain("Visítanos");
    });

    it("still refuses when the section is deleted and re-added under a different id", async () => {
      // Duplicating or re-inserting mints a fresh id (sprint 2, day 5 and day 6), so a section
      // that looks the same to a person does not resurrect the anchor.
      const gone = without(VISITING, "location");
      const page = VISITING.pages[0];
      const location = page?.sections.find((s) => s.preset.catalogId === "location");
      const gonePage = gone.pages[0];
      if (!page || !location || !gonePage) throw new Error("no fixture");
      const readded: RetorikaDocument = {
        ...gone,
        pages: [
          { ...gonePage, sections: [...gonePage.sections, { ...location, id: "sec-location-2" }] },
        ],
      };
      expect((await POST(request({ document: readded }))).status).toBe(400);
    });
  });
  describe("the owner's own photo", () => {
    /** The cover of a real document, pointed at a file rather than the inline placeholder. */
    /** The cover's photograph named `src` — and, for a bank photograph, its `sample` id too. */
    function withPhoto(src: string, sample?: string): RetorikaDocument {
      const page = REAL_DOCUMENT.pages[0];
      if (!page) throw new Error("no page in the fixture");
      return {
        ...REAL_DOCUMENT,
        pages: [
          {
            ...page,
            sections: page.sections.map((section) =>
              section.preset.catalogId !== "cover"
                ? section
                : {
                    ...section,
                    content: section.content.map((element) =>
                      element.value?.kind === "image"
                        ? {
                            ...element,
                            value: { ...element.value, src, ...(sample ? { sample } : {}) },
                          }
                        : element,
                    ),
                  },
            ),
          },
        ],
      };
    }

    it("bundles the photo and points the page at it", async () => {
      const response = await POST(
        request({ document: withPhoto("foto-sec-cover.jpg") }, [
          { src: "foto-sec-cover.jpg", bytes: jpegBytes() },
        ]),
      );
      expect(response.status).toBe(200);
      const zip = new Uint8Array(await response.arrayBuffer());
      expect(extractFile(zip, "index.html")).toContain('src="assets/foto-sec-cover.jpg"');
    });

    it("still works with nothing the owner uploaded, which is every untouched site", async () => {
      // An untouched site carries no photograph of the owner's. What it does carry depends on the
      // sector: the catalog's inline data: URI, which needs no file at all, or — since 8 October
      // 2026 for restaurante-bar — a bank photograph, which needs exactly the same multipart part
      // an upload would. Neither is the owner's, and the route must ask for neither any
      // differently.
      expect((await POST(request({ document: REAL_DOCUMENT }))).status).toBe(200);
    });

    it("carries a bank photograph into the ZIP as its own file", async () => {
      // ADR 0011's sample photographs, end to end, for the first time against a real one. Until
      // restaurante-bar was approved on 8 October 2026 this could only have been written against a
      // hand-stamped document, which would have proved the route and nothing about the bank.
      const [sample] = bankPhotosIn(REAL_DOCUMENT);
      expect(sample, "the fixture's sector no longer has a bank").toBeDefined();
      if (!sample) return;

      const response = await POST(request({ document: REAL_DOCUMENT }));
      expect(response.status).toBe(200);
      const zip = new Uint8Array(await response.arrayBuffer());

      // A real file in the bundle, under `assets/` where the publisher puts every photograph, and
      // the page pointing at it by a relative path — ADR 0001's promise that the ZIP opens by
      // double-click with no server to resolve anything. An absolute `/assets/…` would resolve
      // against the filesystem root under `file://` and the photograph would simply be missing, on
      // the owner's machine, after the download.
      const inBundle = `assets/${sample.src}`;
      expect(fileNames(zip)).toContain(inBundle);
      const html = extractFile(zip, "index.html");
      expect(html).toContain(inBundle);
      expect(html).not.toContain(`"/${inBundle}"`);
    });

    it("refuses a bank photograph the body does not carry, which is what the editor's gate exists for", async () => {
      // The 400 `Variants.tsx` describes: a sample whose fetch failed is a site that cannot be
      // downloaded, and the editor blocks with something the owner can act on rather than letting
      // them press a button that always fails. Built by hand because `request` attaches samples the
      // way the editor does, which is the whole point of it.
      const [sample] = bankPhotosIn(REAL_DOCUMENT);
      expect(sample).toBeDefined();
      if (!sample) return;
      const form = new FormData();
      form.set("document", JSON.stringify(REAL_DOCUMENT));
      const response = await POST(
        new Request("http://localhost/api/download", { method: "POST", body: form }),
      );
      expect(response.status).toBe(400);
      expect(await response.text()).toContain(sample.src);
    });

    it("still downloads a document saved with `muestra-restaurante-bar.03.webp` after `photos:replace` put a new photograph under that id", async () => {
      // Sprint 34 día 7, the plan's decision 8. A saved document names its photograph by file, and
      // the editor fetches the bytes by the `sample` id before every download — so the regenerated
      // photograph takes the old id, and this is the site that must not stop downloading. Run on a
      // copy of the real bank, with the real tool.
      const { root } = bankCopyWithDraft();
      replace({
        oldId: "restaurante-bar.03",
        draftId: "restaurante-bar.10",
        by: "dnr",
        today: "2026-11-06",
        root,
        move: renameSync,
      });
      const bank = bankFileSchema.parse(
        JSON.parse(readFileSync(join(root, "bank", "restaurante-bar.json"), "utf8")),
      ).images;
      // `/api/muestras/[id]`, step for step: the lookup, then the bytes the record names.
      const lookup = (id: string) => bank.find((image) => image.id === id);
      const bytes = readSampleBytes("restaurante-bar.03", join(root, "bank", "photos"), lookup);

      const saved = withPhoto("muestra-restaurante-bar.03.webp", "restaurante-bar.03");
      const response = await POST(
        request({ document: saved }, [{ src: "muestra-restaurante-bar.03.webp", bytes }]),
      );
      expect(response.status).toBe(200);
      const zip = new Uint8Array(await response.arrayBuffer());
      expect(Buffer.from(extractBytes(zip, "assets/muestra-restaurante-bar.03.webp"))).toEqual(
        DRAFT_BYTES,
      );
      expect(extractFile(zip, "index.html")).toContain(
        'src="assets/muestra-restaurante-bar.03.webp"',
      );
    });

    it("refuses a document that names a photo the request did not send, and names the refusal", async () => {
      const response = await POST(request({ document: withPhoto("foto-sec-cover.jpg") }));
      expect(response.status).toBe(400);
      expect(await response.text()).toContain("foto-sec-cover.jpg");
      // Sprint 42 cierre: named, so the editor sends the owner to «Fotos» instead of promising a
      // dialog «al volver a pulsar» that this refusal never opened.
      expect(response.headers.get("X-Retorika-Refusal")).toBe("missing-photo");
    });

    it("refuses a photo the document does not reference", async () => {
      // A malformed request answered with a ZIP would hide the difference between "you sent
      // something odd" and "your site is missing an image".
      const response = await POST(
        request({ document: REAL_DOCUMENT }, [{ src: "sorpresa.jpg", bytes: jpegBytes() }]),
      );
      expect(response.status).toBe(400);
      expect(await response.text()).toContain("sorpresa.jpg");
    });

    it("refuses an SVG renamed to .jpg, by its bytes rather than its name", async () => {
      // The whole point of sniffing: an SVG is a document that can carry script, and this one
      // would land in a stranger's ZIP opened by double-clicking.
      const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
      const response = await POST(
        request({ document: withPhoto("foto-sec-cover.jpg") }, [
          { src: "foto-sec-cover.jpg", bytes: svg },
        ]),
      );
      expect(response.status).toBe(400);
      expect(await response.text()).toContain("not a JPEG");
    });

    it("refuses a photo whose declared type lies about its bytes", async () => {
      const response = await POST(
        request({ document: withPhoto("foto-sec-cover.jpg") }, [
          { src: "foto-sec-cover.jpg", bytes: new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]) },
        ]),
      );
      expect(response.status).toBe(400);
    });

    it("refuses a photo over the per-photo cap", async () => {
      const response = await POST(
        request({ document: withPhoto("foto-sec-cover.jpg") }, [
          { src: "foto-sec-cover.jpg", bytes: jpegBytes(2 * 1024 * 1024 + 1) },
        ]),
      );
      expect(response.status).toBe(413);
    });

    it("accepts a PNG and a WebP, which are the other two the browser lets through", async () => {
      const png = new Uint8Array(64);
      png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
      const webp = new Uint8Array(64);
      webp.set([0x52, 0x49, 0x46, 0x46], 0);
      webp.set([0x57, 0x45, 0x42, 0x50], 8);
      for (const [name, bytes] of [
        ["foto-sec-cover.png", png],
        ["foto-sec-cover.webp", webp],
      ] as const) {
        const response = await POST(request({ document: withPhoto(name) }, [{ src: name, bytes }]));
        expect(response.status, name).toBe(200);
      }
    });

    it("neutralises a photo name that tries to climb out of the assets directory", async () => {
      // It is not refused, and it does not need to be: `buildSite` takes the basename and
      // rebuilds the path itself, so "../../etc/passwd.jpg" publishes as "assets/passwd.jpg" and
      // there is nowhere for it to go. Asserted as the property rather than as a rejection,
      // because the property is what matters — a later change that started refusing instead
      // would also pass this test, and a change that started honouring the path would not.
      const src = "../../etc/passwd.jpg";
      const response = await POST(
        request({ document: withPhoto(src) }, [{ src, bytes: jpegBytes() }]),
      );
      expect(response.status).toBe(200);
      const zip = new Uint8Array(await response.arrayBuffer());
      expect(extractFile(zip, "index.html")).toContain('src="assets/passwd.jpg"');
      expect(() => extractFile(zip, "../../etc/passwd.jpg")).toThrow();
    });
  });

  describe("the owner's logo (ADR 0059)", () => {
    /** The real document with a logo in its header, as question 1 leaves it since día 5. */
    const withLogo = (src: string): RetorikaDocument => ({
      ...REAL_DOCUMENT,
      header: { ...REAL_DOCUMENT.header, brand: { name: true, logo: { src } } },
    });
    const pngBytes = (size = 64): Uint8Array => {
      const bytes = new Uint8Array(size);
      bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
      return bytes;
    };

    it("bundles the logo under assets/ and points the header at it", async () => {
      const response = await POST(
        request({ document: withLogo("logo-3f9a7c21.png") }, [
          { src: "logo-3f9a7c21.png", bytes: pngBytes() },
        ]),
      );
      expect(response.status).toBe(200);
      const zip = new Uint8Array(await response.arrayBuffer());
      expect(extractFile(zip, "index.html")).toMatch(
        /<img [^>]*class="rb-logo"[^>]*src="assets\/logo-3f9a7c21\.png"/,
      );
      expect(fileNames(zip)).toContain("assets/logo-3f9a7c21.png");
    });

    it("refuses a document that names a logo the request did not send", async () => {
      const response = await POST(request({ document: withLogo("logo-3f9a7c21.png") }));
      expect(response.status).toBe(400);
      expect(await response.text()).toContain("logo-3f9a7c21.png");
    });

    it("refuses an SVG renamed .png as the logo, by its bytes", async () => {
      // The schema already refuses a `.svg` name; this is the file that lies about itself, which
      // only the sniff catches — and it is the sniff the route runs, not the browser's.
      const response = await POST(
        request({ document: withLogo("logo-3f9a7c21.png") }, [
          { src: "logo-3f9a7c21.png", bytes: new TextEncoder().encode("<svg onload=alert(1)/>") },
        ]),
      );
      expect(response.status).toBe(400);
      expect(await response.text()).toContain("not a JPEG");
    });

    it("refuses a logo the document does not name, like any other stray file", async () => {
      const response = await POST(
        request({ document: REAL_DOCUMENT }, [{ src: "logo-3f9a7c21.png", bytes: pngBytes() }]),
      );
      expect(response.status).toBe(400);
    });
  });

  /**
   * **The route reads what the gate counts** (sprint 44 día 2): both call `uploadSourcesOf`, so a
   * request carrying exactly those files — the logo and the background in, a photograph drawn twice
   * sent once — is taken, and one without the background is refused like one without a photograph.
   */
  describe("the files the gate counts", () => {
    const pngBytes = (): Uint8Array => {
      const bytes = new Uint8Array(64);
      bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
      return bytes;
    };
    const site: RetorikaDocument = {
      ...REAL_DOCUMENT,
      header: {
        ...REAL_DOCUMENT.header,
        brand: { name: true, logo: { src: "logo-3f9a7c21.png" } },
      },
      background: {
        src: "fondo-3f9a7c21.png",
        width: 160,
        height: 160,
        paint: "tile",
        extremes: { darkest: "#1A2949", lightest: "#B45309" },
      },
    };
    const sent = () =>
      uploadSourcesOf(site)
        .filter((src) => !bankPhotosIn(site).some((photo) => photo.src === src))
        .map((src) => ({ src, bytes: pngBytes() }));

    it("counts the logo and the background among them", () => {
      expect(uploadSourcesOf(site)).toEqual(
        expect.arrayContaining(["logo-3f9a7c21.png", "fondo-3f9a7c21.png"]),
      );
    });

    it("takes a request carrying exactly them", async () => {
      const response = await POST(request({ document: site }, sent()));
      expect(response.status).toBe(200);
      expect(fileNames(new Uint8Array(await response.arrayBuffer()))).toContain(
        "assets/fondo-3f9a7c21.png",
      );
    });

    it("refuses one without the background, as a missing photograph", async () => {
      const response = await POST(
        request(
          { document: site },
          sent().filter((photo) => photo.src !== "fondo-3f9a7c21.png"),
        ),
      );
      expect(response.status).toBe(400);
      expect(response.headers.get("X-Retorika-Refusal")).toBe("missing-photo");
    });
  });
});

describe("POST /api/download — the owner's own fonts (sprint 29 día 5)", () => {
  /** The corpus fixture's bytes: Karla's 400 woff2 and 700 woff, as «Karla 2», with its OFL. */
  const fixture = (file: string): Uint8Array =>
    new Uint8Array(
      readFileSync(fileURLToPath(new URL(`../../../fixtures/fonts/${file}`, import.meta.url))),
    );
  const REGULAR = fixture("propia-3f9a7c21-regular.woff2");
  const BOLD = fixture("propia-3f9a7c21-bold.woff");
  const LICENCE = fixture("LICENCIA-propia-3f9a7c21.txt");
  const KARLA_2: OwnFont = {
    id: "3f9a7c21",
    family: "Karla 2",
    kind: "sans",
    faces: [
      { role: "regular", format: "woff2" },
      { role: "bold", format: "woff" },
    ],
    licence: { declared: true, at: "2026-10-28T09:00:00.000Z" },
    licenceFile: "txt",
  };
  /** Karla 2 over the headings and Gelasio from the gallery under the text: one face of each kind. */
  const WITH_FONT: RetorikaDocument = {
    ...addOwnFont(REAL_DOCUMENT, KARLA_2),
    theme: withFamily(
      withOwnFont(REAL_DOCUMENT.theme, "font.heading", KARLA_2),
      "font.body",
      "Gelasio",
    ),
  };
  type Part = { field: "font" | "fontLicence"; name: string; bytes: Uint8Array };
  const ALL: Part[] = [
    { field: "font", name: "propia-3f9a7c21-regular.woff2", bytes: REGULAR },
    { field: "font", name: "propia-3f9a7c21-bold.woff", bytes: BOLD },
    { field: "fontLicence", name: "LICENCIA-propia-3f9a7c21.txt", bytes: LICENCE },
  ];

  async function post(doc: RetorikaDocument, parts: readonly Part[]): Promise<Response> {
    const base = request({ document: doc });
    const form = await base.formData();
    for (const part of parts) {
      const buffer = new ArrayBuffer(part.bytes.byteLength);
      new Uint8Array(buffer).set(part.bytes);
      form.append(part.field, new File([buffer], part.name));
    }
    return POST(new Request(base.url, { method: "POST", body: form }));
  }

  it("packs the owner's two faces and their licence beside the shipped face and its OFL", async () => {
    const response = await post(WITH_FONT, ALL);
    expect(response.status, await response.clone().text()).toBe(200);
    const fonts = fileNames(new Uint8Array(await response.arrayBuffer()))
      .filter((name) => name.startsWith("fonts/"))
      .sort();
    expect(fonts).toEqual([
      "fonts/LICENCIA-propia-3f9a7c21.txt",
      "fonts/OFL-Gelasio.txt",
      "fonts/gelasio-latin-400-normal.woff2",
      "fonts/gelasio-latin-700-normal.woff2",
      "fonts/propia-3f9a7c21-bold.woff",
      "fonts/propia-3f9a7c21-regular.woff2",
    ]);
  });

  it("refuses a part the document does not name, rather than dropping it", async () => {
    const stray: Part = { field: "font", name: "propia-ffffffff-regular.woff2", bytes: REGULAR };
    const response = await post(WITH_FONT, [...ALL, stray]);
    expect(response.status).toBe(400);
    expect(await response.text()).toMatch(/not named by the document/);
  });

  it("refuses bytes that are not the format the record declares — relabelled, never", async () => {
    const swapped: Part[] = [
      { field: "font", name: "propia-3f9a7c21-regular.woff2", bytes: BOLD },
      { field: "font", name: "propia-3f9a7c21-bold.woff", bytes: BOLD },
      ALL[2] as Part,
    ];
    const response = await post(WITH_FONT, swapped);
    expect(response.status).toBe(400);
    expect(await response.text()).toMatch(/is woff, not the woff2/);
  });

  it("refuses a collection and an SVG sent under a face's name", async () => {
    for (const bytes of [
      new TextEncoder().encode("ttcf\0\x02\0\0"),
      new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>'),
    ]) {
      const parts: Part[] = [
        { field: "font", name: "propia-3f9a7c21-regular.woff2", bytes },
        ...ALL.slice(1),
      ];
      expect((await post(WITH_FONT, parts)).status).toBe(400);
    }
  });

  it("refuses a document whose face was not sent", async () => {
    const response = await post(WITH_FONT, [ALL[0] as Part, ALL[2] as Part]);
    expect(response.status).toBe(400);
    expect(await response.text()).toMatch(/propia-3f9a7c21-bold\.woff", which was not sent/);
  });

  it("sniffs the licence through the same reader: a binary or a PDF is not the .txt declared", async () => {
    for (const bytes of [REGULAR, new TextEncoder().encode("%PDF-1.4\n")]) {
      const parts: Part[] = [
        ...ALL.slice(0, 2),
        { field: "fontLicence", name: "LICENCIA-propia-3f9a7c21.txt", bytes },
      ];
      const response = await post(WITH_FONT, parts);
      expect(response.status).toBe(400);
      expect(await response.text()).toMatch(/is not the txt declared/);
    }
  });

  it("refuses a face over 2 MB with a 413, before sniffing it", async () => {
    const big = new Uint8Array(2 * 1024 * 1024 + 1);
    big.set(REGULAR);
    const parts: Part[] = [
      { field: "font", name: "propia-3f9a7c21-regular.woff2", bytes: big },
      ...ALL.slice(1),
    ];
    expect((await post(WITH_FONT, parts)).status).toBe(413);
  });

  it("takes no part for a font no stack names, which travels nowhere", async () => {
    const unnamed = addOwnFont(REAL_DOCUMENT, KARLA_2);
    expect((await post(unnamed, [])).status).toBe(200);
    expect((await post(unnamed, [ALL[0] as Part])).status).toBe(400);
  });
});

/**
 * **A PDF a button leads to** (ADR 0091, sprint 43 día 6): a `file` part per PDF a visible link leads
 * to, named `archivo-<id>.pdf`, re-sniffed and capped; it ships as `archivos/<name>.pdf` and the page
 * links to it there. A missing one is named (`missing-file`), because the owner can pick it again.
 */
describe("POST /api/download — a PDF a button leads to (sprint 43 día 6)", () => {
  const PDF = new Uint8Array(
    readFileSync(
      fileURLToPath(new URL("../../../fixtures/files/archivo-3f9a7c21.pdf", import.meta.url)),
    ),
  );
  const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

  /** The real generated site with its cover button pointed at one file, opening a new tab. */
  function withFile(): RetorikaDocument {
    const doc = structuredClone(REAL_DOCUMENT);
    doc.files = [{ id: "3f9a7c21", name: "Carta de otoño.pdf", bytes: PDF.byteLength }];
    const cover = doc.pages[0]?.sections.find((section) => section.preset.catalogId === "cover");
    const cta = cover?.content.find((element) => element.value?.kind === "link");
    if (cta?.value?.kind !== "link") throw new Error("the generated cover has no button");
    cta.value = { ...cta.value, href: "archivo:3f9a7c21", target: "blank" };
    return doc;
  }

  function withParts(document: RetorikaDocument, files: { name: string; bytes: Uint8Array }[]) {
    const base = request({ document });
    return base.formData().then((form) => {
      for (const file of files) {
        const buffer = new ArrayBuffer(file.bytes.byteLength);
        new Uint8Array(buffer).set(file.bytes);
        form.append("file", new File([buffer], file.name, { type: "application/pdf" }));
      }
      return new Request("http://localhost/api/download", { method: "POST", body: form });
    });
  }

  it("ships the PDF as archivos/<name>.pdf, and the page links to it there in a new tab", async () => {
    const response = await POST(
      await withParts(withFile(), [{ name: "archivo-3f9a7c21.pdf", bytes: PDF }]),
    );
    expect(response.status).toBe(200);
    const zip = new Uint8Array(await response.arrayBuffer());
    expect(extractBytes(zip, "archivos/carta-de-otono.pdf")).toEqual(PDF);
    const index = extractFile(zip, "index.html");
    expect(index).toContain('href="./archivos/carta-de-otono.pdf"');
    expect(index).toContain('target="_blank"');
    expect(index).not.toContain("archivo:");
  });

  it("names a PDF the request did not send, so the editor can say where to pick it again", async () => {
    const response = await POST(await withParts(withFile(), []));
    expect(response.status).toBe(400);
    expect(response.headers.get("X-Retorika-Refusal")).toBe("missing-file");
  });

  it("refuses a PNG renamed .pdf, a part no visible link names, and one over 5 MiB", async () => {
    const png = await POST(
      await withParts(withFile(), [{ name: "archivo-3f9a7c21.pdf", bytes: PNG }]),
    );
    expect(png.status).toBe(400);
    expect(await png.text()).toMatch(/is not a PDF/);

    const stray = await POST(
      await withParts(withFile(), [
        { name: "archivo-3f9a7c21.pdf", bytes: PDF },
        { name: "archivo-0badc0de.pdf", bytes: PDF },
      ]),
    );
    expect(stray.status).toBe(400);
    expect(await stray.text()).toMatch(/not one a link of the document leads to/);

    const big = new Uint8Array(5 * 1024 * 1024 + 1);
    big.set(PDF.subarray(0, 5));
    const heavy = await POST(
      await withParts(withFile(), [{ name: "archivo-3f9a7c21.pdf", bytes: big }]),
    );
    expect(heavy.status).toBe(413);
  });
});
