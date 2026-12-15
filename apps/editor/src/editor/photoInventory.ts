import {
  COVER_ID,
  cardHole,
  GALLERY_ID,
  PLACEHOLDER_SAMPLE_ID,
  PRICES_ID,
  presetFor,
  SERVICES_ID,
  TEAM_ID,
} from "@retorika/catalog";
import catalogEs from "@retorika/catalog/locales/es" with { type: "json" };
import {
  type ElementAddress,
  type EntryField,
  entryPageOf,
  entryText,
  findSection,
  flattenElements,
  type ImageValue,
  isEntryPhoto,
  type PhotoLeafPlace,
  type RetorikaDocument,
  usesOfCollection,
} from "@retorika/schema";
import es from "../locales/es.json" with { type: "json" };

/**
 * Every photograph in the site, and which of them are not the owner's yet.
 *
 * **A separate module rather than logic inside `PhotosPanel`, and the reason is the test
 * environment.** `vitest.config.ts` gives `apps/editor` a node project with no DOM, so a component
 * cannot be unit-tested here at all — the same split `sectionFields.ts` already makes for
 * `FieldsPanel`. Everything worth asserting lives here, where it can be; the panel that draws it is
 * covered by the browser walk and the e2e.
 *
 * The other reason is that two surfaces ask the same question. The panel lists the photographs and
 * the warning before a download counts them, and if each counted for itself they could disagree —
 * which, for a warning whose whole job is to be believed, is the one defect worth designing out.
 */

/**
 * Where a photograph stands.
 *
 * Three states rather than two, and the third is what the empty bank makes necessary. «Foto de
 * ejemplo» over the grey rectangle that already reads «Tu foto aquí» would be a label on a label,
 * and telling an owner that a visitor «puede pensar que sí» about a photograph that is visibly a
 * placeholder is simply false. So the marker is its own state, and the panel and the warning say
 * different things about it.
 */
export type PhotoState = "empty" | "sample" | "own";

export interface PhotoEntry extends ElementAddress {
  /**
   * An image element, or the header's logo (ADR 0059). The logo is listed here because this is
   * the one place that sees every image of the site at once, and it is an image of the site; its
   * «address» is the header and not an element — `sectionId: "header"`, `elementId: "logo"` —
   * which no verb that takes an `ElementAddress` is ever handed. The panel branches on `kind`.
   */
  kind: "element" | "logo" | "entry";
  /**
   * **A ficha's photograph** (ADR 0093, sprint 44 día 7): which list, which ficha and which field. Its
   * «address» is the first section that shows the list — where the canvas scrolls to — and the
   * template's photograph leaf; a list no section shows is addressed as `collection:<id>`, and the
   * panel opens «Listas» for it. The panel branches on `kind`, as it does for the logo.
   */
  entry?: { collectionId: string; entryId: string; field: string };
  /** The ficha's own words, for the row to say which ficha this is: its first field of words. */
  entryName?: string;
  pageId: string;
  /** The page's own title, which is what the owner sees in the tabs. */
  pageTitle: string;
  /** The catalog's Spanish name for the section — «Portada», «Fotos de trabajos». */
  sectionName: string;
  /** Which photograph of a list it is, one-based, for a section that holds several. */
  itemNumber?: number;
  src: string;
  alt: string;
  state: PhotoState;
  /**
   * **The page crops it**, so the point that crop keeps means something (ADR 0084's close note,
   * sprint 41): the catalog's own crops — the cover's 4:3, a gallery's 4:3, a team's square — and a
   * shape given by hand. Never the logo, which is shown whole, nor the grey marker, which is not a
   * photograph yet. A point offered where nothing is cropped would move nothing anybody sees.
   */
  crops: boolean;
  /** The point the crop keeps, as stored; absent is the middle. */
  focus?: { readonly x: number; readonly y: number };
}

/** The catalog's sections that draw their photographs cropped (`build.ts`: `.rb-cover img`,
 * `.rb-gallery .rb-item img`, `.rb-team .rb-item img`, each `object-fit: cover`). */
// «Servicios» and «Precios» since sprint 44 día 9: a service's photograph at 4:3, a dish's square.
const CROPPING: ReadonlySet<string> = new Set([
  COVER_ID,
  GALLERY_ID,
  TEAM_ID,
  SERVICES_ID,
  PRICES_ID,
]);

/**
 * Whether a section shows this list with its cards' photographs cropped (sprint 44 día 8) — a
 * «Galería»'s 4:3, an «Equipo»'s square — so the point a ficha's photograph keeps means something.
 * «Fotos» and «Listas» both ask here, so the two doors never disagree about where «Punto» is.
 */
export function listCrops(doc: RetorikaDocument, collectionId: string): boolean {
  return usesOfCollection(doc, collectionId).some(
    (use) => use.kind === "list" && CROPPING.has(use.catalogId),
  );
}

/**
 * **The photographs a list's cards take, by the sections that show it** (sprint 44 día 9): the image
 * slots the catalog declares on those sections' cards — a «Galería»'s and an «Equipo»'s, required; a
 * «Servicios»'s and a «Precios»'s, optional. What «Listas» offers a ficha even before any ficha has one.
 */
export function listPhotoSlots(doc: RetorikaDocument, collectionId: string): string[] {
  const slots = new Set<string>();
  for (const use of usesOfCollection(doc, collectionId)) {
    if (use.kind !== "list") continue;
    for (const slot of presetFor(use.catalogId).itemSlots ?? []) {
      if (slot.role === "image") slots.add(slot.slot);
    }
  }
  return [...slots].sort();
}

/**
 * Where a ficha's photograph in `field` is drawn once it has one (`putEntryPhoto`): every section
 * showing the list whose cards take a photograph in that slot, with the card's slot order.
 */
export function photoLeafPlaces(
  doc: RetorikaDocument,
  collectionId: string,
  field: string,
): PhotoLeafPlace[] {
  return usesOfCollection(doc, collectionId).flatMap((use) => {
    if (use.kind !== "list") return [];
    const slots = presetFor(use.catalogId).itemSlots ?? [];
    return slots.some((slot) => slot.slot === field && slot.role === "image")
      ? [{ sectionId: use.sectionId, slotOrder: slots.map((slot) => slot.slot) }]
      : [];
  });
}

/**
 * **Whether a ficha's photograph is offered «Punto»** — one rule for «Listas» and «Fotos» (sprint 44
 * día 8, moved here on the close so both doors read it): a photograph that is there, that is not the
 * hole, in a list some section shows cropped.
 */
export function pointOffered(value: EntryField | undefined, crops: boolean): boolean {
  return isEntryPhoto(value) && stateOf(value.sample) !== "empty" && crops;
}

export function stateOf(sample: string | undefined): PhotoState {
  if (sample === undefined) return "own";
  return sample === PLACEHOLDER_SAMPLE_ID ? "empty" : "sample";
}

export function sectionNameOf(catalogId: string): string {
  const key = `section.${catalogId}.name` as keyof typeof catalogEs;
  return catalogEs[key] ?? catalogId;
}

/**
 * Every image the document holds, in the order the owner scrolls past them: page order, then
 * section order, then element order.
 *
 * `flattenElements` rather than a walk over `section.content`, because a gallery's photographs live
 * inside list items — and every walk in this repository that forgot to look there has been a
 * defect, three of them in one day of sprint 5 alone.
 *
 * Hidden elements are included. Rule 3 keeps a hidden element so the place to fill it in survives,
 * and a photograph the owner has hidden is still a photograph they may want to change; leaving it
 * out would make the panel quietly incomplete, which is the one thing it exists not to be.
 */
export function listPhotos(doc: RetorikaDocument): PhotoEntry[] {
  const photos: PhotoEntry[] = [];

  // The logo first: the first image a visitor meets on every page, drawn above `<main>`, and
  // always the owner's — nobody else can put one there. Its page is the first, which is where the
  // header is edited from and the only page every site has.
  const logo = doc.header?.brand?.logo;
  const home = doc.pages[0];
  if (logo && home) {
    photos.push({
      kind: "logo",
      pageId: home.id,
      pageTitle: home.title,
      sectionId: "header",
      sectionName: es["editor.photos.logo"],
      elementId: "logo",
      src: logo.src,
      alt: doc.siteName,
      state: "own",
      crops: false,
    });
  }

  for (const page of doc.pages) {
    for (const section of page.sections) {
      let sectionName: string;
      try {
        sectionName = sectionNameOf(presetFor(section.preset.catalogId).catalogId);
      } catch {
        // A free section, or one the catalog does not know. Its own id is the honest answer.
        sectionName = section.id;
      }

      // Item numbers are counted per list, so a gallery reads «Foto 1», «Foto 2» and not the
      // element's position among everything in the section.
      const itemOf = new Map<string, number>();
      for (const element of section.content) {
        element.items?.forEach((item, index) => {
          for (const nested of flattenElements(item.elements)) itemOf.set(nested.id, index + 1);
        });
      }

      for (const element of flattenElements(section.content)) {
        if (element.value?.kind !== "image") continue;
        const itemNumber = itemOf.get(element.id);
        const state = stateOf(element.value.sample);
        // **The marker in a slot the card takes or leaves is not a gap** (sprint 44 día 9, David's
        // adjustment 2): the page draws nothing there, so nothing lists it and nothing warns.
        if (
          state === "empty" &&
          itemNumber !== undefined &&
          cardHole(section.preset.catalogId, element.slot) === undefined
        ) {
          continue;
        }
        const shaped =
          section.layout?.placements.some(
            (placement) => placement.elementId === element.id && placement.ratio !== undefined,
          ) ?? false;
        const focus = element.value.focus;
        photos.push({
          kind: "element",
          pageId: page.id,
          pageTitle: page.title,
          sectionId: section.id,
          sectionName,
          elementId: element.id,
          ...(itemNumber === undefined ? {} : { itemNumber }),
          src: element.value.src,
          alt: element.value.alt,
          state,
          crops: state !== "empty" && (CROPPING.has(section.preset.catalogId) || shaped),
          ...(focus === undefined ? {} : { focus }),
        });
      }
    }
  }

  /**
   * **The fichas' photographs, after the pages'** (ADR 0093 §6, sprint 44 día 7 — the day the editor
   * can make one, and the day `photoCountAndList.test.ts` demands these rows): every collection's, in
   * stored order, each ficha's photograph fields by name. A ficha with no photograph has no row; the
   * hole is one, counted as «Sin foto», as an element's is. The crop's point is día 8's.
   */
  for (const collection of doc.collections) {
    const shownIn = usesOfCollection(doc, collection.id).find((use) => use.kind === "list");
    const page = doc.pages.find((candidate) => candidate.id === shownIn?.pageId) ?? doc.pages[0];
    const template = shownIn
      ? findSection(doc, shownIn.sectionId)?.section.content.find(
          (element) => element.role === "list" && element.binding?.collectionId === collection.id,
        )
      : undefined;
    /**
     * **A ficha's hole is a gap where a section showing the list requires the photograph** (sprint 44
     * día 9, David's decision of 13 December and decision *i*): there the card draws the hole — for the
     * marker and for a ficha with no photograph at all — so «Fotos» lists it and the download warns.
     * Where every section showing it takes the photograph or leaves it (a «Servicios», a «Precios»),
     * nothing is drawn, listed or warned about.
     */
    const holes = new Map<string, ImageValue>();
    for (const use of usesOfCollection(doc, collection.id)) {
      if (use.kind !== "list") continue;
      const list = findSection(doc, use.sectionId)?.section.content.find(
        (element) => element.role === "list" && element.binding?.collectionId === collection.id,
      );
      if (!list || list.hidden) continue;
      for (const leaf of list.items?.[0]?.elements ?? []) {
        const field = leaf.binding?.field;
        if (leaf.role !== "image" || leaf.hidden || field === undefined || holes.has(field))
          continue;
        const hole = cardHole(use.catalogId, leaf.slot);
        if (hole) holes.set(field, hole);
      }
    }
    // The page per ficha draws a ficha's marker too, where its photograph reads the field (David's
    // frontier, 13 December: «con el hueco, enseña el hueco y la descarga avisa»). A ficha with no
    // photograph shows the cover its owner put there, which is no gap.
    const pageReads = new Set(
      (entryPageOf(doc, collection.id)?.sections ?? []).flatMap((section) =>
        flattenElements(section.content).flatMap((element) =>
          element.role === "image" &&
          !element.hidden &&
          element.binding?.collectionId === collection.id &&
          element.binding.field !== undefined
            ? [element.binding.field]
            : [],
        ),
      ),
    );
    collection.entries.forEach((entry, index) => {
      const entryName = Object.values(entry.fields)
        .map((field) => entryText(field)?.trim() ?? "")
        .find((text) => text !== "");
      const fields = [...new Set([...Object.keys(entry.fields), ...holes.keys()])].sort();
      for (const field of fields) {
        const value = entry.fields[field] ?? holes.get(field);
        if (!isEntryPhoto(value)) continue;
        if (stateOf(value.sample) === "empty" && !holes.has(field) && !pageReads.has(field)) {
          continue;
        }
        const leaf = template?.items?.[0]?.elements.find(
          (element) => element.role === "image" && element.binding?.field === field,
        );
        photos.push({
          kind: "entry",
          entry: { collectionId: collection.id, entryId: entry.id, field },
          ...(entryName === undefined ? {} : { entryName }),
          pageId: page?.id ?? "",
          pageTitle: page?.title ?? "",
          sectionId: shownIn?.sectionId ?? `collection:${collection.id}`,
          sectionName: collection.name,
          elementId: leaf?.id ?? field,
          itemNumber: index + 1,
          src: value.src,
          alt: value.alt,
          state: stateOf(value.sample),
          // Cropped where the list is shown in a section that crops its cards' photographs — a
          // «Galería»'s 4:3, an «Equipo»'s square — so the point the crop keeps means something
          // (sprint 44 día 8). Never the hole, which is not a photograph yet.
          crops: pointOffered(value, listCrops(doc, collection.id)),
          ...(value.focus === undefined ? {} : { focus: value.focus }),
        });
      }
    });
  }

  return photos;
}

/**
 * **What a «Fotos» row is called** (sprint 44 día 8): the words the panel shows and the words the
 * download's weight warning and its refusal use for the same photograph — one function, so the three
 * cannot name one photograph three ways. A ficha's: its words and its list («La barra · lista
 * «Galería»»); a card's: its number in its section («Foto 2 de Galería»); anything else, its section.
 */
export function photoRowWords(
  photo: Pick<PhotoEntry, "kind" | "entry" | "entryName" | "itemNumber" | "sectionName">,
): string {
  if (photo.kind === "logo") return es["editor.photos.logo"];
  const inList = (n: number) =>
    es["editor.photos.whereInList"]
      .replace("{n}", String(n))
      .replace("{section}", photo.sectionName);
  if (photo.entry) {
    return es["editor.photos.ofEntry"]
      .replace("{name}", photo.entryName ?? inList(photo.itemNumber ?? 1))
      .replace("{list}", photo.sectionName);
  }
  return photo.itemNumber ? inList(photo.itemNumber) : photo.sectionName;
}

export interface PhotoCounts {
  /** Still the catalog's grey marker: no photograph at all yet. */
  empty: number;
  /** A real photograph from the bank, which is not this business's. */
  sample: number;
  /** The owner's own. */
  own: number;
  total: number;
}

/** The same list, counted. The panel's header and the warning before a download both read this,
 * so the two can never disagree about how many photographs are still not the owner's. */
export function countPhotos(doc: RetorikaDocument): PhotoCounts {
  const counts: PhotoCounts = { empty: 0, sample: 0, own: 0, total: 0 };
  for (const photo of listPhotos(doc)) {
    counts[photo.state] += 1;
    counts.total += 1;
  }
  return counts;
}
