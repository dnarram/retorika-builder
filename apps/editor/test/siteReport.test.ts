import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync, inflateRawSync } from "node:zlib";
import { buildSite, bundleToZip, readFontBundle } from "@retorika/publisher";
import { parseDocument, type RetorikaDocument } from "@retorika/schema";
import { describe, expect, it } from "vitest";
import {
  ciSummaryOf,
  measureBundle,
  readZipEntries,
  screenOf,
  siteReport,
} from "../src/editor/siteReport.ts";
import es from "../src/locales/es.json" with { type: "json" };

/**
 * **The «Informe de la web»** (ADR 0096, sprint 45 día 12): what was measured of that web, read from its very
 * ZIP, and what the engine scored, read from the saved CI result — every number from one of the two, and no
 * number at all for the engine when the result is not there.
 */
const ROOT = join(import.meta.dirname, "..", "..", "..");
const fixture = (name: string): RetorikaDocument =>
  parseDocument(JSON.parse(readFileSync(join(ROOT, "fixtures/documents", `${name}.json`), "utf8")));
const savedCi = JSON.parse(readFileSync(join(ROOT, "docs/design/lighthouse-ci.json"), "utf8"));

// Three pages, the header's script, and the gallery's letters.
const doc = fixture("menu-y-paginas");
const zip = bundleToZip(
  buildSite(doc, { siteId: "informe", assets: new Map(), fonts: readFontBundle(doc) }),
);
const AT = new Date("2026-12-16T12:00:00Z");
const PHOTOS = { own: 2, sample: 3, empty: 1, total: 6 };

describe("measureBundle", () => {
  it("reads every page out of the ZIP, the first first, each weighed as gzip weighs it", async () => {
    const bundle = await measureBundle(zip, doc);
    expect(bundle.zipBytes).toBe(zip.length);
    expect(bundle.pages.map((page) => page.path)).toEqual(
      doc.pages.map((page, i) => (i === 0 ? "index.html" : `${page.slug}.html`)),
    );
    const entries = readZipEntries(zip);
    for (const page of bundle.pages) {
      const entry = entries.find((candidate) => candidate.path === page.path);
      if (!entry) throw new Error(`${page.path} is not in the ZIP`);
      // The page's own bytes, gzipped by zlib, weigh what the browser's gzip said they weigh.
      expect(page.gzipBytes, page.path).toBe(gzipSync(inflateRawSync(entry.data)).length);
    }
  });

  it("finds the header's one script on every page that draws the header, and the letters in fonts/", async () => {
    const bundle = await measureBundle(zip, doc);
    for (const page of bundle.pages) {
      expect(page.header, page.path).toBe(true);
      expect(page.scripts, page.path).toHaveLength(1);
    }
    const shipped = readZipEntries(zip)
      .filter((entry) => entry.path.startsWith("fonts/"))
      .map((entry) => entry.path);
    expect(shipped.length).toBeGreaterThan(0);
    expect(bundle.families.length).toBeGreaterThan(0);
  });
});

describe("ciSummaryOf", () => {
  it("reads the saved result: its date, its commit, its samples and the range of their medians", () => {
    const summary = ciSummaryOf(savedCi);
    expect(summary?.measuredAt.toISOString()).toBe(savedCi.measuredAt);
    expect(summary?.commit).toBe(savedCi.commit);
    expect(summary?.subjects).toBe(savedCi.subjects.length);
    const medians = savedCi.subjects.flatMap((subject: { median: Record<string, number> }) =>
      Object.values(subject.median).map((value) => Math.round(value * 100)),
    );
    expect(summary?.min).toBe(Math.min(...medians));
    expect(summary?.max).toBe(Math.max(...medians));
  });

  it("quotes nothing that did not pass, or that lacks its date, its commit or a median", () => {
    expect(ciSummaryOf({ ...savedCi, passed: false })).toBeUndefined();
    expect(ciSummaryOf({ ...savedCi, measuredAt: undefined })).toBeUndefined();
    expect(ciSummaryOf({ ...savedCi, commit: "main" })).toBeUndefined();
    expect(ciSummaryOf({ ...savedCi, subjects: [] })).toBeUndefined();
    expect(ciSummaryOf(undefined)).toBeUndefined();
  });
});

describe("screenOf", () => {
  it("says the screen a width is from the project's thresholds, at both sides of each", () => {
    expect([320, 720, 721, 768, 1023, 1024, 1280].map(screenOf)).toEqual([
      "un móvil",
      "un móvil",
      "una tableta",
      "una tableta",
      "una tableta",
      "un ordenador",
      "un ordenador",
    ]);
  });
});

describe("siteReport", () => {
  it("says what was measured of that web: pages, weights, the one script, the widths, contrast, photos, letters", async () => {
    const bundle = await measureBundle(zip, doc);
    const report = siteReport({
      doc,
      bundle,
      overflow: [],
      photos: PHOTOS,
      ci: ciSummaryOf(savedCi),
      at: AT,
    });
    expect(report.title).toBe("Informe de la web");
    expect(report.subtitle).toContain(
      `${doc.siteName} · descargada el 16 de diciembre de 2026 a las `,
    );
    expect(report.pages).toHaveLength(3);
    expect(report.site[0]).toMatch(/^3 páginas\. El ZIP entero pesa \d+,\d KB\.$/);
    expect(report.site[1]).toMatch(
      /^El único script es el del menú de la barra de arriba, de \d+ B, en todas las páginas\.$/,
    );
    expect(report.site[2]).toBe(
      "Cabe sin moverse de lado a 320, 768 y 1280 píxeles de ancho: un móvil, una tableta y un ordenador.",
    );
    expect(report.site[3]).toMatch(
      /^Los \d+ pares de colores que van uno sobre otro, comprobados: el más justo se lee a \d+,\d\d:1\.$/,
    );
    expect(report.site[4]).toBe("Fotos: 2 tuyas, 3 de ejemplo y 1 hueco sin foto.");
    expect(report.site[5]).toMatch(/^Letras que viajan con la web: .+\.$/);
  });

  it("names only the photographs the site has, each counted, and says when it has none", async () => {
    const bundle = await measureBundle(zip, doc);
    const photosLine = (photos: typeof PHOTOS) =>
      siteReport({ doc, bundle, overflow: [], photos, ci: undefined, at: AT }).site[4];
    expect(photosLine({ own: 1, sample: 0, empty: 2, total: 3 })).toBe(
      "Fotos: 1 tuya y 2 huecos sin foto.",
    );
    expect(photosLine({ own: 0, sample: 5, empty: 0, total: 5 })).toBe("Fotos: 5 de ejemplo.");
    expect(photosLine({ own: 0, sample: 0, empty: 0, total: 0 })).toBe("No lleva fotos.");
  });

  it("names the width and the element when something ran past the edge and the owner downloaded anyway", async () => {
    const bundle = await measureBundle(zip, doc);
    const report = siteReport({
      doc,
      bundle,
      overflow: [{ pageId: "p1", width: 320, label: "Reservar mesa", over: 12 }],
      photos: PHOTOS,
      ci: undefined,
      at: AT,
    });
    expect(report.site).toContain("A 320 píxeles de ancho se sale de lado: «Reservar mesa».");
  });

  it("quotes the engine's range, date and version from the saved result — and says it is not this web's", async () => {
    const bundle = await measureBundle(zip, doc);
    const ci = ciSummaryOf(savedCi);
    const report = siteReport({ doc, bundle, overflow: [], photos: PHOTOS, ci, at: AT });
    expect(report.engine[0]).toContain(`sacó entre ${ci?.min} y ${ci?.max} de 100`);
    expect(report.engine[0]).toContain(`(versión ${savedCi.commit.slice(0, 7)})`);
    expect(report.engine[1]).toBe(es["report.engine.notYours"]);
  });

  it("carries no number for the engine without a saved result", async () => {
    const bundle = await measureBundle(zip, doc);
    const report = siteReport({ doc, bundle, overflow: [], photos: PHOTOS, ci: undefined, at: AT });
    expect(report.engine).toEqual([
      "El motor que genera las webs se mide con Lighthouse en cada cambio.",
    ]);
    expect(report.engine.join(" ")).not.toMatch(/\d/);
  });
});

describe("the sheet's words", () => {
  it("carry no number of their own: every one arrives through a placeholder from a measure", () => {
    const templates = Object.entries(es).filter(([key]) => key.startsWith("report."));
    expect(templates.length).toBeGreaterThan(10);
    for (const [key, text] of templates) {
      // The one exception, named: the 100 Lighthouse scores out of, which is its scale and not a measure.
      const own = text
        .replace(/\{\w+\}/g, "")
        .replace(key === "report.engine.measured" ? "de 100" : "", "");
      expect(own, key).not.toMatch(/\d/);
    }
  });

  it("never say «certificado»", () => {
    for (const [key, text] of Object.entries(es))
      expect(text.toLowerCase(), key).not.toContain("certificad");
  });
});
