import type { Collection, ContentElement, RetorikaDocument } from "./document.ts";
import { isEntryPhoto } from "./document.ts";
import { flattenElements } from "./invariants.ts";

/**
 * Every image a document names, in one list (ADR 0059).
 *
 * **Until the logo, an image was an element and nothing else**, and twelve places in this
 * repository walked `pages → sections → flattenElements` to find them: the renderer's
 * `collectAssets`, the publisher's rewrite, the download route's two readers, the editor's five
 * lists and the account's reconciliation among them. Twelve copies of one walk were already one
 * defect each time a photograph moved into a list item (sprint 5 found three in a day). The logo is
 * the first `src` that lives outside `sections[].content` — on `header.brand.logo` — and twelve
 * walks that each had to learn it would have been twelve chances to forget: the one that forgets
 * in `listOwnPhotoSrcs` makes the account's reconciliation **delete the logo from the bucket** on
 * the next save, because the plan removes what the document does not name.
 *
 * So the walk is written once, here, and every reader calls it. The third use is what makes the
 * abstraction worth having; there are thirteen.
 *
 * **The logo comes first**: it is the first image a visitor meets on every page. The elements
 * follow in reading order — page, section, element, items included — which is the order every
 * list in the editor already shows them in.
 *
 * **Then the photographs of the lists' entries** (ADR 0093, sprint 44 día 6): every collection's, in the
 * order the collections, their entries and their field names are stored — after the pages, because a
 * list has no one place in the reading order, it is shown wherever a section binds it. **Every one the
 * document names, as for an element**: a hidden element's photograph has always been here (rule 3 keeps
 * it to come back), and so is an entry's in a list no section shows today, and the template's own
 * photograph a bound card does not draw — the account keeps their bytes, because the document can draw
 * them again without anybody uploading them.
 */

export type ImageSource =
  /** An image element, wherever it sits. `sample` is the photobank's id when the bytes are ours. */
  | {
      kind: "element";
      src: string;
      alt: string;
      sample?: string;
      pageId: string;
      sectionId: string;
      elementId: string;
    }
  /** The header's logo: the owner's bytes, never a sample, its `alt` derived from the site name
   * at render time (ADR 0057 §6) and reported here as that name. */
  | { kind: "logo"; src: string; alt: string }
  /** A background with motifs (ADR 0081): the site's, or one section's. Decoration, so no `alt`. */
  | {
      kind: "background";
      src: string;
      scope: { kind: "site" } | { kind: "section"; pageId: string; sectionId: string };
    }
  /** A photograph a list's entry carries (ADR 0093). `sample` as on an element: the bank's or the
   * marker, when it is not the owner's. */
  | {
      kind: "entry";
      src: string;
      alt: string;
      sample?: string;
      collectionId: string;
      entryId: string;
      field: string;
    };

export function imageSourcesOf(doc: RetorikaDocument): ImageSource[] {
  const sources: ImageSource[] = [];
  const logo = doc.header?.brand?.logo;
  if (logo) sources.push({ kind: "logo", src: logo.src, alt: doc.siteName });
  // The site's background after the logo and before the pages: under everything the visitor meets.
  if (doc.background) {
    sources.push({ kind: "background", src: doc.background.src, scope: { kind: "site" } });
  }
  for (const page of doc.pages) {
    for (const section of page.sections) {
      if (section.background) {
        sources.push({
          kind: "background",
          src: section.background.src,
          scope: { kind: "section", pageId: page.id, sectionId: section.id },
        });
      }
      for (const element of flattenElements(section.content)) {
        const value = element.value;
        if (value?.kind !== "image") continue;
        sources.push({
          kind: "element",
          src: value.src,
          alt: value.alt,
          ...(value.sample === undefined ? {} : { sample: value.sample }),
          pageId: page.id,
          sectionId: section.id,
          elementId: element.id,
        });
      }
    }
  }
  for (const collection of doc.collections) sources.push(...entryPhotosOf(collection));
  return sources;
}

/** A collection's photographs, entry by entry, each entry's fields by name: stored order for the
 * entries, which is the order the cards are drawn in, and sorted names so the walk is deterministic. */
function entryPhotosOf(collection: Collection): ImageSource[] {
  return collection.entries.flatMap((entry) =>
    Object.keys(entry.fields)
      .sort()
      .flatMap((field): ImageSource[] => {
        const value = entry.fields[field];
        if (!isEntryPhoto(value)) return [];
        return [
          {
            kind: "entry",
            src: value.src,
            alt: value.alt,
            ...(value.sample === undefined ? {} : { sample: value.sample }),
            collectionId: collection.id,
            entryId: entry.id,
            field,
          },
        ];
      }),
  );
}

/**
 * **The image files a download sends, each once** (sprint 44 día 2): every `src` the document names —
 * the logo, the backgrounds, the photographs of the elements, items included — but a `data:` URI, which
 * is inline and is no file, and **one entry per distinct `src`**, since one file is sent once however
 * many places draw it. In the order of `imageSourcesOf`.
 *
 * **This counts; it does not list.** `/api/download` reads exactly these parts and the editor's gate
 * counts exactly these against `MAX_PHOTOS`, so the two cannot disagree about what is too many. The
 * «Fotos» panel lists what the owner changes there (`listPhotos`, its own walk), which is not the same
 * set: it leaves out the backgrounds, changed in «Estilo» and «Fondo», and lists a photograph once per
 * place it is drawn. `photoCountAndList.test.ts` holds the difference to exactly that.
 */
export function uploadSourcesOf(doc: RetorikaDocument): string[] {
  const seen = new Set<string>();
  for (const source of imageSourcesOf(doc)) {
    if (source.src.startsWith("data:")) continue;
    seen.add(source.src);
  }
  return [...seen];
}

/**
 * A copy of the document with every image `src` passed through `map` — the logo's as well as the
 * elements'. What the publisher does to point a page at `assets/<name>`, and what the editor's
 * preview does to point it at the object URL of the bytes in memory; two rewrites that used to be
 * two walks, each of which would have had to learn the logo on its own.
 *
 * Returns **the same document** when `map` changes nothing, so a caller that keys a render on
 * identity (the editor's canvas) sees no change where there is none. Links are never touched.
 */
export function rewriteImageSources(
  doc: RetorikaDocument,
  map: (src: string) => string,
): RetorikaDocument {
  let changed = false;
  const swap = (element: ContentElement): ContentElement => {
    let next = element;
    if (element.value?.kind === "image") {
      const src = map(element.value.src);
      if (src !== element.value.src) {
        changed = true;
        next = { ...element, value: { ...element.value, src } };
      }
    }
    if (element.items) {
      const items = element.items.map((item) => ({
        ...item,
        elements: item.elements.map(swap),
      }));
      next = { ...next, items };
    }
    return next;
  };

  /** A background record with its `src` through `map`, or the same record when nothing moved. */
  const swapBackground = <T extends { src: string }>(background: T): T => {
    const src = map(background.src);
    if (src === background.src) return background;
    changed = true;
    return { ...background, src };
  };

  const pages = doc.pages.map((page) => ({
    ...page,
    sections: page.sections.map((section) => ({
      ...section,
      content: section.content.map(swap),
      ...(section.background ? { background: swapBackground(section.background) } : {}),
    })),
  }));

  // The lists' photographs (ADR 0093): the same `map`, so the published page and the canvas point an
  // entry's photograph where they point an element's.
  const collections = doc.collections.map((collection) => ({
    ...collection,
    entries: collection.entries.map((entry) => {
      let fields = entry.fields;
      for (const [name, value] of Object.entries(entry.fields)) {
        if (!isEntryPhoto(value)) continue;
        const src = map(value.src);
        if (src === value.src) continue;
        changed = true;
        fields = { ...fields, [name]: { ...value, src } };
      }
      return fields === entry.fields ? entry : { ...entry, fields };
    }),
  }));

  const logo = doc.header?.brand?.logo;
  let header = doc.header;
  if (header && logo) {
    const src = map(logo.src);
    if (src !== logo.src) {
      changed = true;
      header = { ...header, brand: { ...header.brand, logo: { ...logo, src } } };
    }
  }
  const background = doc.background ? swapBackground(doc.background) : undefined;

  if (!changed) return doc;
  return {
    ...doc,
    pages,
    collections,
    ...(header === undefined ? {} : { header }),
    ...(background === undefined ? {} : { background }),
  };
}
