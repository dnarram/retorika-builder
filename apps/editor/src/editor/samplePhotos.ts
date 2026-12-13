import { PLACEHOLDER_SAMPLE_ID } from "@retorika/catalog";
import { type ImageRecord, recordById } from "@retorika/photobank";
import { imageSourcesOf, type RetorikaDocument } from "@retorika/schema";

/**
 * Which bank photographs a document names, so the app can go and fetch their bytes.
 *
 * A generated document can only *name* the photograph the bank chose: `generateVariants` runs in
 * the browser, so it cannot read a file. The bytes are fetched from `/api/muestras/<id>` and then
 * stored exactly like a photograph the owner uploaded — same IndexedDB store, same object URL map,
 * same multipart field on the way to `/api/download`. **A bank photograph is an upload the app made
 * on the owner's behalf**, and being literally that is what keeps the preview, the ZIP and the size
 * bounds from each needing a second case.
 *
 * A separate module rather than logic inside `Variants`, for the reason `photoInventory.ts` gives
 * at more length: `vitest.config.ts` gives `apps/editor` a node project with no DOM, so a component
 * cannot be unit-tested here at all. What can be tested lives here.
 */

/**
 * Where the editor asks for a bank photograph's bytes: the route, the id, and a version the record
 * names.
 *
 * `/api/muestras/<id>` answers as immutable for a year, and **an id's bytes change once**: when
 * `pnpm photos:replace` puts a regenerated photograph under the old id, so that every document that
 * names it still downloads (sprint 34 día 7). The version is the record's review date and byte
 * count, which a replacement always writes anew, so a browser holding the old bytes asks for a new
 * address rather than showing them for the rest of the year. The route reads the id and never the
 * version. An id the bank does not know gets no version, and the route's 404.
 */
export function sampleUrl(
  id: string,
  lookup: (id: string) => ImageRecord | undefined = recordById,
): string {
  const path = `/api/muestras/${encodeURIComponent(id)}`;
  const record = lookup(id);
  return record ? `${path}?v=${record.review.date}-${record.bytes}` : path;
}

export interface SampleRef {
  /** The bank id — what `/api/muestras/<id>` takes, and what the document's `sample` field says. */
  id: string;
  /** The name the file takes in the bundle, which is the document's `src` and the key everything
   * downstream is already keyed by. */
  src: string;
}

/**
 * Every bank photograph the document references, deduplicated and in document order.
 *
 * Three kinds of image exist and only one of them belongs here. An image with no `sample` is the
 * owner's own and its bytes are already stored. An image whose `sample` is the catalog's marker is
 * a `data:` URI, self-contained, needing no file. What is left — a `sample` naming a bank id — is
 * the one kind whose bytes live on the server and have to be fetched.
 *
 * Deduplicated by src because the same photograph may legitimately appear twice (a sector with
 * eight images and a gallery of eight will not repeat, but nothing guarantees that for a smaller
 * bank), and fetching it twice would store the same bytes under the same key twice.
 *
 * `flattenElements`, because a gallery's photographs live inside list items — the omission that
 * caused three separate defects in one day of sprint 5.
 */
export function listSampleRefs(doc: RetorikaDocument): SampleRef[] {
  const refs: SampleRef[] = [];
  const seen = new Set<string>();

  // The schema's one walk (ADR 0059), so a list's entry carrying a bank photograph (ADR 0093) is
  // fetched like a card's: its bytes are what the download sends for it.
  for (const source of imageSourcesOf(doc)) {
    if (source.kind !== "element" && source.kind !== "entry") continue;
    const id = source.sample;
    if (id === undefined || id === PLACEHOLDER_SAMPLE_ID) continue;
    if (seen.has(source.src)) continue;
    seen.add(source.src);
    refs.push({ id, src: source.src });
  }

  return refs;
}
