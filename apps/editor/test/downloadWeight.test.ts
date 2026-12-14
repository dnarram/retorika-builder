import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseDocument, uploadSourcesOf } from "@retorika/schema";
import { describe, expect, it } from "vitest";
import { downloadGateFor, MAX_PHOTOS } from "../src/editor/downloadGate.ts";
import { MAX_DOWNLOAD_BODY_BYTES } from "../src/editor/downloadLimits.ts";
import {
  downloadWeight,
  heaviestParts,
  PART_OVERHEAD,
  photoLabels,
  type SentPart,
  tooHeavy,
} from "../src/editor/downloadWeight.ts";
import { countPhotos } from "../src/editor/photoInventory.ts";

/**
 * **What a download weighs, judged before it is sent** (sprint 44 día 2). `/api/download` refuses a body
 * over 37 MiB before reading it; until this day the editor met that as a bare 413.
 */
const KB = 1024;
const MB = 1024 * 1024;

const corpus = join(import.meta.dirname, "..", "..", "..", "fixtures", "documents");
const fixture = (name: string) =>
  parseDocument(JSON.parse(readFileSync(join(corpus, `${name}.json`), "utf8")));

const photos = (count: number, bytes: number): SentPart[] =>
  Array.from({ length: count }, (_, index) => ({
    kind: "photo",
    label: `Foto ${index + 1}`,
    bytes,
  }));

/** Two own families at their caps: two faces of 2 MiB each and a licence of 1 MiB beside each. */
const FONTS_AT_THEIR_CAPS: SentPart[] = [
  ...Array.from({ length: 4 }, () => ({ kind: "font" as const, label: "Mi letra", bytes: 2 * MB })),
  ...Array.from({ length: 2 }, () => ({ kind: "font" as const, label: "Mi letra", bytes: 1 * MB })),
];
const THREE_PDFS: SentPart[] = ["Carta", "Menú del día", "Alérgenos"].map((label) => ({
  kind: "file",
  label,
  bytes: 5 * MB,
}));

describe("the body cap", () => {
  it("is 37 MiB: 12 for the document and photographs, 10 for fonts, 15 for PDFs — one total", () => {
    expect(MAX_DOWNLOAD_BODY_BYTES).toBe(37 * MB);
  });

  it("is the number the route checks, read from the one module", () => {
    const route = readFileSync(
      join(import.meta.dirname, "..", "src", "app", "api", "download", "route.ts"),
      "utf8",
    );
    expect(route).toContain("contentLength > MAX_DOWNLOAD_BODY_BYTES");
    expect(route).not.toMatch(/\(12 \+ 10 \+ 15\)/);
  });
});

describe("downloadWeight", () => {
  it("adds every part and its headers to the document, never short", () => {
    const weight = downloadWeight(10 * KB, photos(3, 100 * KB));
    expect(weight.total).toBe(10 * KB + 300 * KB + 4 * PART_OVERHEAD);
  });

  it("lets through 45 photographs of 300 KB alone: 13 MiB of a 37 MiB body", () => {
    expect(tooHeavy(downloadWeight(200 * KB, photos(MAX_PHOTOS, 300 * KB)))).toBe(false);
  });

  it("stops the same 45 with three PDFs and two own fonts at their caps — 38 MiB", () => {
    const weight = downloadWeight(200 * KB, [
      ...photos(MAX_PHOTOS, 300 * KB),
      ...THREE_PDFS,
      ...FONTS_AT_THEIR_CAPS,
    ]);
    expect(weight.total).toBeGreaterThan(MAX_DOWNLOAD_BODY_BYTES);
    expect(tooHeavy(weight)).toBe(true);
  });

  it("names the heaviest five, heaviest first", () => {
    const weight = downloadWeight(0, [
      { kind: "photo", label: "Portada", bytes: 900 * KB },
      ...photos(10, 200 * KB),
      { kind: "file", label: "Carta", bytes: 4 * MB },
      { kind: "font", label: "Mi letra", bytes: 2 * MB },
    ]);
    expect(heaviestParts(weight).map((part) => part.label)).toEqual([
      "Carta",
      "Mi letra",
      "Portada",
      "Foto 1",
      "Foto 2",
    ]);
  });
});

describe("the gate weighs what it sends", () => {
  const doc = fixture("equipo");

  it("blocks a body over the cap, with the heaviest parts, after the count", () => {
    const heavy = downloadWeight(200 * KB, [
      ...photos(MAX_PHOTOS, 300 * KB),
      ...THREE_PDFS,
      ...FONTS_AT_THEIR_CAPS,
    ]);
    const gate = downloadGateFor(
      countPhotos(doc),
      doc,
      new Set(),
      [],
      [],
      new Map(),
      null,
      new Set(),
      heavy,
    );
    expect(gate).toMatchObject({ kind: "tooHeavy", total: heavy.total, max: 37 * MB });
    if (gate.kind === "tooHeavy") {
      expect(gate.heaviest.map((part) => part.label)).toEqual([
        "Carta",
        "Menú del día",
        "Alérgenos",
        "Mi letra",
        "Mi letra",
      ]);
    }
  });

  it("lets a light body through, and skips the check when nothing was weighed", () => {
    const light = downloadWeight(200 * KB, photos(3, 300 * KB));
    const judge = (weight: ReturnType<typeof downloadWeight> | null) =>
      downloadGateFor(countPhotos(doc), doc, new Set(), [], [], new Map(), null, new Set(), weight);
    expect(judge(light).kind).not.toBe("tooHeavy");
    expect(judge(null).kind).not.toBe("tooHeavy");
  });
});

describe("photoLabels", () => {
  it("names every file the download sends, in the panel's words and the background's", () => {
    for (const name of readdirSync(corpus).filter((file) => file.endsWith(".json"))) {
      const doc = fixture(name.replace(/\.json$/, ""));
      const labels = photoLabels(doc);
      for (const src of uploadSourcesOf(doc)) {
        expect(labels.get(src), `${name}: ${src}`).toBeTruthy();
      }
    }
  });

  it("names a ficha's photograph as its «Fotos» row does, with its page (ADR 0093)", () => {
    const labels = photoLabels(fixture("lista-con-fotos"));
    // Its ficha's words, as the row says them — until sprint 44 día 8 the warning said the card's
    // («Foto 2 de Galería»), which no row in «Fotos» showed.
    expect(labels.get("assets/gallery-square.svg")).toBe(
      "El comedor · lista «Galería» · Taberna del Puerto",
    );
  });

  it("calls a background what it is", () => {
    const labels = photoLabels(fixture("fondo-con-motivos"));
    expect(labels.get("assets/motivo.png")).toBe("Fondo de la web");
  });
});
