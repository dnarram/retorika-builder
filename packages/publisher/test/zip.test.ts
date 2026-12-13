import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { crc32, inflateRawSync } from "node:zlib";
import {
  imageSourcesOf,
  invariantTestName,
  parseDocument,
  type RetorikaDocument,
} from "@retorika/schema";
import { describe, expect, it } from "vitest";
import { buildSite, bundleToZip, type SiteBundle } from "../src/index.ts";
import { fixtureFileBundle, fixtureFontBundle } from "./fixtureFonts.ts";

const FIXTURES_DIR = join(import.meta.dirname, "..", "..", "..", "fixtures");
const DOCUMENTS_DIR = join(FIXTURES_DIR, "documents");

function loadCorpus(): { name: string; document: RetorikaDocument }[] {
  return readdirSync(DOCUMENTS_DIR)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map((file) => ({
      name: file.replace(/\.json$/, ""),
      document: parseDocument(JSON.parse(readFileSync(join(DOCUMENTS_DIR, file), "utf8"))),
    }));
}

/** Async since sprint 11 day 6: a site whose type pair names a face owes the ZIP those bytes and the
 * licence beside them, and reading them is I/O. `buildSite` refuses to build without them, which is
 * the point — a ZIP is complete or it is not. */
async function bundleFor(name: string, document: RetorikaDocument): Promise<SiteBundle> {
  const assets = new Map<string, Uint8Array>();
  // A `data:` URI is a complete image inline in the HTML, not a file the bundle needs — the same
  // skip `buildSite`'s own `toBundle` makes. Reached the day a fixture arrived carrying the
  // catalog's placeholder photograph. `imageSourcesOf` is the schema's one walk (ADR 0059), so the
  // header's logo is resolved from `fixtures/assets/` exactly as a photograph is.
  for (const source of imageSourcesOf(document)) {
    if (source.src.startsWith("data:")) continue;
    assets.set(source.src, new Uint8Array(readFileSync(join(FIXTURES_DIR, source.src))));
  }
  return buildSite(document, {
    siteId: name,
    baseUrl: "https://example.test",
    assets,
    fonts: fixtureFontBundle(document),
    files: fixtureFileBundle(document),
  });
}

interface ParsedEntry {
  name: string;
  method: number;
  versionMadeBy: number;
  externalAttributes: number;
  dosTime: number;
  dosDate: number;
  extraLength: number;
  contents: Uint8Array;
}

/**
 * A deliberately independent reader: it walks the archive from the end, the way unzip
 * does, and cross-checks every central-directory record against its local header.
 */
function parseZip(bytes: Uint8Array): ParsedEntry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocd = bytes.length - 22;
  expect(view.getUint32(eocd, true), "EOCD signature").toBe(0x06054b50);
  expect(view.getUint16(eocd + 20, true), "no archive comment").toBe(0);

  const count = view.getUint16(eocd + 10, true);
  const cdSize = view.getUint32(eocd + 12, true);
  const cdOffset = view.getUint32(eocd + 16, true);
  expect(cdOffset + cdSize, "central directory ends where EOCD begins").toBe(eocd);

  const decoder = new TextDecoder();
  const entries: ParsedEntry[] = [];
  let at = cdOffset;
  for (let i = 0; i < count; i += 1) {
    expect(view.getUint32(at, true), "central header signature").toBe(0x02014b50);
    const method = view.getUint16(at + 10, true);
    const crc = view.getUint32(at + 16, true);
    const compressedSize = view.getUint32(at + 20, true);
    const size = view.getUint32(at + 24, true);
    const nameLength = view.getUint16(at + 28, true);
    const extraLength = view.getUint16(at + 30, true);
    const commentLength = view.getUint16(at + 32, true);
    const localOffset = view.getUint32(at + 42, true);
    const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength));

    expect(view.getUint32(localOffset, true), `${name}: local header signature`).toBe(0x04034b50);
    expect(view.getUint16(localOffset + 8, true), `${name}: local method`).toBe(method);
    expect(view.getUint32(localOffset + 14, true), `${name}: local crc`).toBe(crc);
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    expect(
      decoder.decode(bytes.subarray(localOffset + 30, localOffset + 30 + localNameLength)),
      `${name}: local name`,
    ).toBe(name);

    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const raw = bytes.subarray(dataStart, dataStart + compressedSize);
    const contents = method === 8 ? new Uint8Array(inflateRawSync(raw)) : raw;
    expect(contents.length, `${name}: size`).toBe(size);
    expect(crc32(contents), `${name}: crc`).toBe(crc);

    entries.push({
      name,
      method,
      versionMadeBy: view.getUint16(at + 4, true),
      externalAttributes: view.getUint32(at + 38, true),
      dosTime: view.getUint16(at + 12, true),
      dosDate: view.getUint16(at + 14, true),
      extraLength: extraLength + localExtraLength + commentLength,
      contents,
    });
    at += 46 + nameLength + extraLength + commentLength;
  }
  expect(at, "central directory size").toBe(eocd);
  return entries;
}

const corpus = loadCorpus();

/**
 * **A list's photographs travel once** (ADR 0093, sprint 44 día 6): `lista-con-fotos` shows one list of
 * three in two galleries and on a page per entry, and the bundle carries each photograph's bytes once —
 * the walk names a file once however many places draw it — with each entry's page pointing at its own.
 */
describe("a list's photographs in the bundle", () => {
  const entry = corpus.find((candidate) => candidate.name === "lista-con-fotos");
  if (!entry) throw new Error("missing fixture lista-con-fotos");

  it("carries each photograph once, however many sections and pages draw it", async () => {
    const bundle = await bundleFor(entry.name, entry.document);
    const assets = bundle.files
      .map((file) => file.path)
      .filter((path) => path.startsWith("assets/"));
    expect(assets.filter((path) => path.includes("rosario"))).toHaveLength(1);
    expect(assets.filter((path) => path.includes("gallery-square"))).toHaveLength(1);
    // The marker is inline, a `data:` URI, and never a file.
    expect(assets.some((path) => path.startsWith("assets/data"))).toBe(false);
  });

  it("writes a page per entry, each pointing at its own photograph", async () => {
    const bundle = await bundleFor(entry.name, entry.document);
    const page = (path: string) =>
      new TextDecoder().decode(bundle.files.find((file) => file.path === path)?.contents);
    expect(page("el-comedor.html")).toMatch(/<img [^>]*src="assets\/[^"]*gallery-square[^"]*"/);
    expect(page("el-comedor.html")).not.toMatch(/rosario/);
    expect(page("la-barra.html")).toMatch(/<img [^>]*src="assets\/[^"]*rosario[^"]*"/);
    // The ficha with no photograph: the cover its owner put on the page (David's decision of 13 December).
    expect(page("la-cocina.html")).toMatch(/<img [^>]*src="assets\/[^"]*clinica[^"]*"/);
  });
});

describe("bundleToZip", () => {
  it("produces an archive whose headers, central directory and EOCD line up", async () => {
    for (const { name, document } of corpus) {
      const entries = parseZip(bundleToZip(await bundleFor(name, document)));
      expect(entries.length, name).toBeGreaterThan(0);
    }
  });

  it("contains exactly bundle.files, in sorted order, and never the manifest", async () => {
    for (const { name, document } of corpus) {
      const bundle = await bundleFor(name, document);
      const names = parseZip(bundleToZip(bundle)).map((e) => e.name);
      expect(names, name).toEqual(bundle.files.map((f) => f.path).sort());
      expect(
        names.some((n) => /manifest|\.json$/i.test(n)),
        name,
      ).toBe(false);
    }
  });

  // Every document of the corpus, zipped and unzipped: the loop's time is the corpus's size times a
  // deflate of the fonts two of its documents ship — 0.5 s on the laptop on 29 October 2026, and the
  // 5 s default hit on a cold CI runner that morning with no change to the corpus. The bound below
  // is the loop's, and the same one is on the two INV_5 loops beside it.
  it("decompresses every entry to the original contents", async () => {
    for (const { name, document } of corpus) {
      const bundle = await bundleFor(name, document);
      const byName = new Map(parseZip(bundleToZip(bundle)).map((e) => [e.name, e.contents]));
      for (const file of bundle.files) {
        expect(byName.get(file.path), `${name}: ${file.path}`).toEqual(file.contents);
      }
    }
  }, 30_000);

  it(`${invariantTestName("INV_5")} (ZIP bytes)`, async () => {
    for (const { name, document } of corpus) {
      expect(bundleToZip(await bundleFor(name, document)), name).toEqual(
        bundleToZip(await bundleFor(name, document)),
      );
    }
  }, 30_000);

  it("uses a fixed timestamp and no extra fields", async () => {
    for (const { name, document } of corpus) {
      for (const entry of parseZip(bundleToZip(await bundleFor(name, document)))) {
        expect(entry.dosDate, `${name}: ${entry.name}`).toBe(0x0021); // 1980-01-01
        expect(entry.dosTime, `${name}: ${entry.name}`).toBe(0);
        expect(entry.extraLength, `${name}: ${entry.name}`).toBe(0);
      }
    }
  });

  it("marks every entry as a Unix regular file with mode 0644, never mode 000", async () => {
    for (const { name, document } of corpus) {
      for (const entry of parseZip(bundleToZip(await bundleFor(name, document)))) {
        // High byte 3 means the external attributes carry a Unix mode. With that host
        // byte, attributes of 0 would extract as an unreadable file.
        expect(entry.versionMadeBy >> 8, `${name}: ${entry.name}`).toBe(3);
        expect(entry.externalAttributes >>> 16, `${name}: ${entry.name}`).toBe(0o100644);
      }
    }
  });

  it("stores an entry that deflate would not shrink", () => {
    const incompressible = new Uint8Array([0x9f]);
    const text = new TextEncoder().encode("a".repeat(1000));
    const bundle: SiteBundle = {
      files: [
        { path: "a.txt", contents: text, contentType: "text/plain; charset=utf-8" },
        { path: "b.bin", contents: incompressible, contentType: "application/octet-stream" },
      ],
      manifest: {
        siteId: "s",
        schemaVersion: "1.0.0",
        entry: "index.html",
        pages: [],
        assets: [],
        fonts: [],
      },
    };
    const [a, b] = parseZip(bundleToZip(bundle));
    expect(a?.method).toBe(8);
    expect(b?.method).toBe(0);
    expect(b?.contents).toEqual(incompressible);
  });

  it("stores a PDF of the site whole, even one deflate would shrink, and decides every other path as before (ADR 0091)", () => {
    // Compressible on purpose: a run of one letter deflates to almost nothing, so a STORED entry here
    // is the rule for `archivos/*.pdf` and not deflate losing — the memory a request takes, measured.
    const pdf = new TextEncoder().encode(`%PDF-1.4\n${"a".repeat(4000)}`);
    const same = new TextEncoder().encode("a".repeat(4000));
    const bundle: SiteBundle = {
      files: [
        { path: "archivos/carta.pdf", contents: pdf, contentType: "application/pdf" },
        {
          path: "fonts/LICENCIA-propia-3f9a7c21.pdf",
          contents: pdf,
          contentType: "application/pdf",
        },
        { path: "index.html", contents: same, contentType: "text/html; charset=utf-8" },
      ],
      manifest: {
        siteId: "s",
        schemaVersion: "1.0.0",
        entry: "index.html",
        pages: [],
        assets: [],
        fonts: [],
      },
    };
    const [carta, licence, index] = parseZip(bundleToZip(bundle));
    expect(carta?.name).toBe("archivos/carta.pdf");
    expect(carta?.method).toBe(0);
    expect(carta?.contents).toEqual(pdf);
    // A licence PDF is the font's, not a file of the site: deflated as it always was.
    expect(licence?.method).toBe(8);
    expect(index?.method).toBe(8);
  });

  it.each([
    ["an absolute path", "/index.html"],
    ["a parent path", "../index.html"],
    ["a backslash", "assets\\x.svg"],
    ["a non-ASCII name", "página.html"],
  ])("refuses %s rather than writing a zip-slip entry", (_label, path) => {
    const bundle: SiteBundle = {
      files: [{ path, contents: new Uint8Array([1]), contentType: "text/html" }],
      manifest: {
        siteId: "s",
        schemaVersion: "1.0.0",
        entry: "index.html",
        pages: [],
        assets: [],
        fonts: [],
      },
    };
    expect(() => bundleToZip(bundle)).toThrow(/unsafe path/);
  });

  it("refuses duplicate paths", () => {
    const file = { path: "index.html", contents: new Uint8Array([1]), contentType: "text/html" };
    const bundle: SiteBundle = {
      files: [file, file],
      manifest: {
        siteId: "s",
        schemaVersion: "1.0.0",
        entry: "index.html",
        pages: [],
        assets: [],
        fonts: [],
      },
    };
    expect(() => bundleToZip(bundle)).toThrow(/duplicate path/);
  });
});
