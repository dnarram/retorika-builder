import { presetFor } from "@retorika/catalog";
import { imageSourcesOf, type RetorikaDocument } from "@retorika/schema";
import es from "../locales/es.json" with { type: "json" };
import { MAX_DOWNLOAD_BODY_BYTES } from "./downloadLimits.ts";
import { listPhotos, sectionNameOf } from "./photoInventory.ts";

/**
 * **What a download will weigh, judged before it is sent** (sprint 44 día 2). `/api/download` refuses a
 * body over `MAX_DOWNLOAD_BODY_BYTES` before reading it, and until this day the editor learned that as a
 * bare 413 — «No se ha podido descargar. Vuelve a intentarlo», a sentence about the network for a fact
 * about the site, after every photograph had been read off disk. The editor knows every part it is about
 * to send and its size, so it adds them up first, and the gate says which weigh most.
 *
 * Each part of a multipart body carries its own headers; `PART_OVERHEAD` counts them generously, so the
 * sum runs a little long and never short: a body judged light is light.
 */
export type HeavyKind = "photo" | "font" | "file";

export interface SentPart {
  readonly kind: HeavyKind;
  /** What the owner calls it: the section a photograph is in, a font's family, a PDF's own name. */
  readonly label: string;
  readonly bytes: number;
}

export interface DownloadWeight {
  /** The whole body, the document and every part with its headers. */
  readonly total: number;
  readonly parts: readonly SentPart[];
}

/** A part's boundary and headers, rounded up: the longest file name the editor sends is under 120. */
export const PART_OVERHEAD = 512;

export function downloadWeight(documentBytes: number, parts: readonly SentPart[]): DownloadWeight {
  const total =
    documentBytes +
    PART_OVERHEAD +
    parts.reduce((sum, part) => sum + part.bytes + PART_OVERHEAD, 0);
  return { total, parts };
}

/** Whether the route would refuse it. */
export function tooHeavy(weight: DownloadWeight): boolean {
  return weight.total > MAX_DOWNLOAD_BODY_BYTES;
}

/** The parts that weigh most, heaviest first — what the owner can act on. */
export function heaviestParts(weight: DownloadWeight, count = 5): SentPart[] {
  return [...weight.parts].sort((a, b) => b.bytes - a.bytes).slice(0, count);
}

/**
 * **Each image file's name for the owner**, by its `src`: the words the «Fotos» panel uses for the same
 * photograph — «Logo», the section's name, «Foto 2 de Galería» — and, for a site of several pages, the
 * page's title after it. A background, which the panel does not list, is «Fondo de la web» or «Fondo de
 * <the section>». A list's entry's photograph (ADR 0093), which the panel does not list yet either, is
 * «Foto 3 de la lista «Galería»». A file drawn in two places is named by the first.
 */
export function photoLabels(doc: RetorikaDocument): Map<string, string> {
  const labels = new Map<string, string>();
  const pages = doc.pages.length > 1;
  const onPage = (label: string, pageId: string) => {
    const title = doc.pages.find((page) => page.id === pageId)?.title;
    return pages && title ? `${label} · ${title}` : label;
  };
  for (const photo of listPhotos(doc)) {
    if (labels.has(photo.src)) continue;
    if (photo.kind === "logo") {
      labels.set(photo.src, es["editor.photos.logo"]);
      continue;
    }
    const where = photo.itemNumber
      ? es["editor.photos.whereInList"]
          .replace("{n}", String(photo.itemNumber))
          .replace("{section}", photo.sectionName)
      : photo.sectionName;
    labels.set(photo.src, onPage(where, photo.pageId));
  }
  for (const source of imageSourcesOf(doc)) {
    if (source.kind === "entry" && !labels.has(source.src)) {
      const collection = doc.collections.find((each) => each.id === source.collectionId);
      const n = (collection?.entries.findIndex((entry) => entry.id === source.entryId) ?? -1) + 1;
      labels.set(
        source.src,
        es["editor.download.tooHeavy.entryPhoto"]
          .replace("{n}", String(n))
          .replace("{list}", collection?.name ?? source.collectionId),
      );
      continue;
    }
    if (source.kind !== "background" || labels.has(source.src)) continue;
    if (source.scope.kind === "site") {
      labels.set(source.src, es["editor.download.tooHeavy.siteBackground"]);
      continue;
    }
    const { pageId, sectionId } = source.scope;
    const section = doc.pages
      .find((page) => page.id === pageId)
      ?.sections.find((each) => each.id === sectionId);
    let name = sectionId;
    try {
      if (section) name = sectionNameOf(presetFor(section.preset.catalogId).catalogId);
    } catch {
      // A section the catalog does not know: its own id is the honest answer, as the panel says.
    }
    labels.set(
      source.src,
      onPage(es["editor.download.tooHeavy.sectionBackground"].replace("{section}", name), pageId),
    );
  }
  return labels;
}
