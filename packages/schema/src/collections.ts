import { MAX_PAGES } from "./conversion.ts";
import type {
  Collection,
  ContentElement,
  EntryField,
  ImageValue,
  Page,
  RetorikaDocument,
  Section,
} from "./document.ts";
import { collectionSchema, entryText, isEntryPhoto } from "./document.ts";
import type { ElementAddress } from "./fields.ts";
// `flattenElements` lives beside the invariants, because that is what first needed to walk every
// element including a list's. Imported in this direction only: the invariants do their own walk
// rather than reaching back here, which is what keeps the two files from forming a cycle.
// `PresetLookup` is declared there too, and deliberately once: `preset.ts` would be its natural home
// but it already imports `Violation` from `invariants.ts`, so putting it there would make a cycle.
import { flattenElements, type PresetLookup } from "./invariants.ts";
import { parseDocument } from "./parse.ts";
import { mintElementId, mintSectionId } from "./sections.ts";
import { mintSlug } from "./slug.ts";

/**
 * The verbs for «el contenido reutilizable» — a collection, its entries, and an element's binding to
 * one (ADR 0033).
 *
 * **Three verbs are deliberately not here**: `bindList`, `unbindList` and `collectionFromList`, the
 * ones that change a *section* rather than a collection. They arrive with the editor that calls them,
 * because each of them is only safe alongside the warning the ADR requires — and a verb that drops a
 * card has no business existing a sprint before the interface that says so first.
 *
 * Every verb here follows the rule `setElementStyle` and `setPlacement` already set: **the identical
 * document back when nothing changes**, so a control pressed twice opens one history step and not two.
 * And every refusal is a `throw` whose message names the thing the caller has to act on — a section,
 * a field, a number — because a refusal a caller cannot act on is a refusal that gets worked around.
 */

/** Where a collection is used: every section with a list bound to it, and the field names those
 * bindings read. The reader behind both the refusals below and the editor's «aparece en N sitios». */
export interface CollectionUse {
  pageId: string;
  sectionId: string;
  catalogId: string;
  /**
   * `list`: a bound list in this section draws one card per entry. `page`: the section sits on the
   * collection's page per entry (ADR 0040) and its leaves read the entry the page is drawn for.
   * A section on that page can be both at once — a bound list of «other entries» under a title
   * that reads this entry's — and then it is reported twice, once per kind.
   */
  kind: "list" | "page";
  /** The fields the leaves read from each entry, in document order, without repeats. */
  fields: string[];
}

/** Every place this collection is bound, in the order a person reads the site. */
export function usesOfCollection(doc: RetorikaDocument, collectionId: string): CollectionUse[] {
  const out: CollectionUse[] = [];
  for (const page of doc.pages) {
    const onItsPage = page.binding?.collectionId === collectionId;
    for (const section of page.sections) {
      const elements = flattenElements(section.content);
      const container = elements.find(
        (element) =>
          element.role === "list" &&
          element.binding?.collectionId === collectionId &&
          element.binding.field === undefined,
      );
      const insideList = new Set(
        (container?.items ?? []).flatMap((item) =>
          flattenElements(item.elements).map((element) => element.id),
        ),
      );
      const listFields: string[] = [];
      const pageFields: string[] = [];
      for (const element of elements) {
        const field = element.binding?.field;
        if (element.binding?.collectionId !== collectionId || field === undefined) continue;
        const bucket = insideList.has(element.id) ? listFields : pageFields;
        if (!bucket.includes(field)) bucket.push(field);
      }
      const base = { pageId: page.id, sectionId: section.id, catalogId: section.preset.catalogId };
      if (container) out.push({ ...base, kind: "list", fields: listFields });
      if (onItsPage && pageFields.length > 0)
        out.push({ ...base, kind: "page", fields: pageFields });
    }
  }
  return out;
}

/** The page drawn once per entry of this collection, if it has one (ADR 0040). */
export function entryPageOf(doc: RetorikaDocument, collectionId: string): Page | undefined {
  return doc.pages.find((page) => page.binding?.collectionId === collectionId);
}

/** Every slug a page or an entry already answers to, which is what a new one must not repeat. */
function slugsTaken(doc: RetorikaDocument): Set<string> {
  const taken = new Set(doc.pages.map((page) => page.slug));
  for (const collection of doc.collections) {
    for (const entry of collection.entries) if (entry.slug !== undefined) taken.add(entry.slug);
  }
  return taken;
}

/** Every field of words any binding anywhere reads from this collection — the set an entry has to
 * carry in full, because a card drawing words the entry does not have is a hole on the page. **A
 * photograph is not in it** (ADR 0093): an entry may have none, and its card shows the hole or nothing,
 * never the template's. */
function fieldsRead(doc: RetorikaDocument, collectionId: string): string[] {
  const photos = photoFieldsRead(doc, collectionId);
  const fields = new Set<string>();
  for (const use of usesOfCollection(doc, collectionId)) {
    for (const field of use.fields) if (!photos.has(field)) fields.add(field);
  }
  // The page per entry reads its title field even where no leaf does: it names the file.
  const page = entryPageOf(doc, collectionId);
  if (page?.binding) fields.add(page.binding.titleField);
  return [...fields].sort();
}

/** The fields of this collection a photograph reads, anywhere: a card's, or a page per entry's cover. */
function photoFieldsRead(doc: RetorikaDocument, collectionId: string): Set<string> {
  const fields = new Set<string>();
  for (const page of doc.pages) {
    for (const section of page.sections) {
      for (const element of flattenElements(section.content)) {
        const binding = element.binding;
        if (binding?.collectionId !== collectionId || binding.field === undefined) continue;
        if (element.role === "image") fields.add(binding.field);
      }
    }
  }
  return fields;
}

function findCollection(doc: RetorikaDocument, collectionId: string, verb: string): Collection {
  const found = doc.collections.find((collection) => collection.id === collectionId);
  if (!found) throw new Error(`${verb}: no collection "${collectionId}"`);
  return found;
}

function withCollections(doc: RetorikaDocument, collections: Collection[]): RetorikaDocument {
  return { ...doc, collections };
}

function replaceCollection(
  doc: RetorikaDocument,
  collectionId: string,
  next: (collection: Collection) => Collection,
): RetorikaDocument {
  return withCollections(
    doc,
    doc.collections.map((collection) =>
      collection.id === collectionId ? next(collection) : collection,
    ),
  );
}

/**
 * **The cardinality rule, in both directions** (ADR 0033 §8).
 *
 * A bound section shows one card per entry, so the entry count *is* the card count. The catalog
 * declares how many a section may hold — «Qué hago» is 1..6, ADR 0013 — and this is what stops a
 * collection and a section from disagreeing.
 *
 * **It is the first thing in this repository to validate `itemRange`, and that is on purpose rather
 * than by accident.** Until today the field was declared by five presets and read in one place, the
 * editor's own `canAdd` (`Editor.tsx:282`), which gates the «añadir línea» control. That gate cannot
 * reach this case: entries are added in the collections panel, which does not know which sections are
 * bound. So for a bound list the rule has to live where the document is judged rather than where a
 * button is drawn.
 *
 * An unbound list's item count is still not checked here, and that is unchanged by this sprint —
 * worth saying rather than leaving for somebody to discover as an inconsistency.
 */
/**
 * Why a collection could not have this many entries, as data rather than as a sentence.
 *
 * **Structured because the panel has to say it in Spanish** and a verb has to say it in an error, and
 * those are two renderings of one fact. A reader that returned a sentence would have forced the panel
 * to parse English back apart, or forced a second copy of the rule to exist for the interface — which
 * is how a message and a refusal end up disagreeing.
 */
export interface CardinalityBlock {
  sectionId: string;
  catalogId: string;
  /** Which end is in the way, so a caller can say «ya es el mínimo» rather than quoting both. */
  bound: "min" | "max";
  limit: number;
  /** What the entry count would become. */
  would: number;
}

/**
 * **The cardinality rule, in both directions** (ADR 0033 §8), asked as a question.
 *
 * A bound section shows one card per entry, so the entry count *is* the card count. The catalog
 * declares how many a section may hold — «Qué hago» is 1..6, ADR 0013 — and this is what stops a
 * collection and a section from disagreeing.
 *
 * **It is the first thing in this repository to validate `itemRange`, and that is on purpose rather
 * than by accident.** Until sprint 14 the field was declared by five presets and read in one place,
 * the editor's own `canAdd`, which gates the «añadir línea» control. That gate cannot reach this
 * case: entries are added in the collections panel, which does not know which sections are bound. So
 * for a bound list the rule has to live where the document is judged rather than where a button is
 * drawn.
 *
 * An unbound list's item count is still not checked here, and that is unchanged by this sprint —
 * worth saying rather than leaving for somebody to discover as an inconsistency.
 *
 * The first section in reading order that objects is the one returned: a panel showing «and two
 * others» would be a sentence nobody acts on differently.
 */
export function entryCountBlock(
  doc: RetorikaDocument,
  collectionId: string,
  would: number,
  lookup: PresetLookup,
): CardinalityBlock | undefined {
  for (const use of usesOfCollection(doc, collectionId)) {
    const range = lookup(use.catalogId)?.itemRange;
    if (!range) continue;
    if (would < range.min) {
      return {
        sectionId: use.sectionId,
        catalogId: use.catalogId,
        bound: "min",
        limit: range.min,
        would,
      };
    }
    if (would > range.max) {
      return {
        sectionId: use.sectionId,
        catalogId: use.catalogId,
        bound: "max",
        limit: range.max,
        would,
      };
    }
  }
  return undefined;
}

/** The same fact as a sentence, for a verb's refusal. English, like every other error in this
 * package; the Spanish the owner reads is composed in the panel from its own locale file. */
function cardinalityIssue(
  doc: RetorikaDocument,
  collectionId: string,
  would: number,
  lookup: PresetLookup,
): string | undefined {
  const block = entryCountBlock(doc, collectionId, would, lookup);
  if (!block) return undefined;
  return block.bound === "min"
    ? `section "${block.sectionId}" shows at least ${block.limit} and this would leave ${block.would}`
    : `section "${block.sectionId}" shows at most ${block.limit} and this would make ${block.would}`;
}

/** An id nothing else in this document is using, from a name. */
export function mintCollectionId(doc: RetorikaDocument, base: string): string {
  const used = new Set(doc.collections.map((collection) => collection.id));
  const root =
    `col-${base
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")}`.replace(/-+$/, "") || "col-lista";
  if (!used.has(root)) return root;
  let suffix = 2;
  while (used.has(`${root}-${suffix}`)) suffix += 1;
  return `${root}-${suffix}`;
}

/** A new, empty collection. Empty is a real state: a collection with no entries yet cannot be bound
 * to anything (`cardinalityIssue` refuses a count under the minimum), so there is nothing to guard. */
export function addCollection(doc: RetorikaDocument, name: string, id?: string): RetorikaDocument {
  const trimmed = name.trim();
  if (trimmed === "") throw new Error("addCollection: a collection needs a name");
  const minted = id ?? mintCollectionId(doc, trimmed);
  if (doc.collections.some((collection) => collection.id === minted)) {
    throw new Error(`addCollection: a collection "${minted}" already exists`);
  }
  return withCollections(doc, [
    ...doc.collections,
    collectionSchema.parse({ id: minted, name: trimmed, entries: [] }),
  ]);
}

export function renameCollection(
  doc: RetorikaDocument,
  collectionId: string,
  name: string,
): RetorikaDocument {
  const collection = findCollection(doc, collectionId, "renameCollection");
  const trimmed = name.trim();
  if (trimmed === "") throw new Error("renameCollection: a collection needs a name");
  if (trimmed === collection.name) return doc;
  return replaceCollection(doc, collectionId, (found) => ({ ...found, name: trimmed }));
}

/**
 * A collection gone — **and refused while anything is still bound to it.**
 *
 * **This is the clause ADR 0033 did not take, and building this is what found it missing.** The ADR
 * was signed with the question open; it is answered here and recorded in that file as an amendment,
 * because the alternative was a verb improvising a decision about somebody's content.
 *
 * It **refuses** rather than unbinding for the caller, and names what points at it. Unbinding is not a
 * neutral tidy-up: ADR 0033 §7's exit turns the entries into ordinary cards carrying their own text
 * and marks, which is a change to the *page* and belongs to a deliberate act with a warning in front
 * of it. Doing that silently, as a side effect of deleting a list the owner was thinking about rather
 * than the sections showing it, is how content disappears without anybody deciding it should.
 *
 * So the path is the honest one: unbind the sections that use it — keeping what they show — and then
 * the collection has nothing to take with it.
 */
export function deleteCollection(doc: RetorikaDocument, collectionId: string): RetorikaDocument {
  findCollection(doc, collectionId, "deleteCollection");
  const page = entryPageOf(doc, collectionId);
  if (page) {
    throw new Error(
      `deleteCollection: page "${page.id}" is drawn once per entry of "${collectionId}". ` +
        "Remove that page first (deletePage); the entries stay until then.",
    );
  }
  const uses = usesOfCollection(doc, collectionId);
  if (uses.length > 0) {
    const named = uses.map((use) => `"${use.sectionId}"`).join(", ");
    throw new Error(
      `deleteCollection: ${uses.length} section(s) still show "${collectionId}" — ${named}. ` +
        "Unbind them first, which keeps the cards they are showing.",
    );
  }
  return withCollections(
    doc,
    doc.collections.filter((collection) => collection.id !== collectionId),
  );
}

/**
 * One entry added at the end.
 *
 * Two refusals, and both are the invalid state made unreachable rather than repaired later:
 *
 * - **Every field any binding reads has to be here.** An entry missing one would draw a card with a
 *   hole in it, and the message names the fields rather than saying the shape is wrong.
 * - **It may not push a bound section past its maximum** (§8).
 */
export function addEntry(
  doc: RetorikaDocument,
  collectionId: string,
  fields: Record<string, EntryField>,
  lookup?: PresetLookup,
  id?: string,
): RetorikaDocument {
  const collection = findCollection(doc, collectionId, "addEntry");

  const required = fieldsRead(doc, collectionId);
  const missing = required.filter((field) => fields[field] === undefined);
  if (missing.length > 0) {
    throw new Error(
      `addEntry: "${collectionId}" is read for ${required.map((f) => `"${f}"`).join(", ")}, ` +
        `and this entry has no ${missing.map((f) => `"${f}"`).join(", ")}`,
    );
  }

  if (lookup) {
    const issue = cardinalityIssue(doc, collectionId, collection.entries.length + 1, lookup);
    if (issue) throw new Error(`addEntry: ${issue}`);
  }

  const used = new Set(collection.entries.map((entry) => entry.id));
  let minted = id ?? `entry-${collection.entries.length + 1}`;
  let suffix = collection.entries.length + 1;
  while (used.has(minted)) {
    suffix += 1;
    minted = `entry-${suffix}`;
  }

  // «Al añadir una ficha, su página se crea y se enlaza sola» (ADR 0040): with a page per entry,
  // the entry is born with the file name the page will be drawn under. The title field is in
  // `required` above, so `fields[titleField]` is here by the time this runs.
  const page = entryPageOf(doc, collectionId);
  const slug =
    page?.binding === undefined
      ? undefined
      : mintSlug(entryText(fields[page.binding.titleField]) ?? "", slugsTaken(doc));

  return replaceCollection(doc, collectionId, (found) =>
    collectionSchema.parse({
      ...found,
      entries: [...found.entries, { id: minted, fields, ...(slug ? { slug } : {}) }],
    }),
  );
}

/**
 * What the caller must build: the one section the page per entry is born with. From the catalog,
 * for the reason `TeaserFactory` gives — what a valid section looks like is the catalog's business
 * and the arrow runs catalog → schema. The factory receives the fields it may bind leaves to, and
 * the one that gives the page its title.
 */
export type EntryPageSectionFactory = (args: {
  sectionId: string;
  collectionId: string;
  titleField: string;
  /** Every field of words the entries carry, sorted. */
  fields: string[];
  /** Every field that is a photograph (ADR 0093), sorted: the cover's photograph reads the first, so
   * each entry's page shows its own. Empty for a collection of words, whose cover keeps the marker. */
  photoFields: string[];
}) => Section;

/**
 * **A page per entry, created** (ADR 0040): one stored page, bound to the collection, that the
 * publisher draws once per entry.
 *
 * Born here rather than by conversion, and still never empty: it arrives with one section from the
 * factory, whose leaves read the entry's fields. Every entry that has no slug yet gets one, minted
 * from its title field's words and then held still, so the files the page is drawn under exist
 * from this moment and do not move when an entry is renamed.
 *
 * Refuses, naming the thing to act on: a collection that already has its page; a title field some
 * entry does not carry (a page titled by a hole is a hole); and the page cap, because the template
 * is a stored page and counts as one of the five however many files it becomes.
 */
export function addEntryPage(
  doc: RetorikaDocument,
  collectionId: string,
  titleField: string,
  title: string,
  makeSection: EntryPageSectionFactory,
): RetorikaDocument {
  const collection = findCollection(doc, collectionId, "addEntryPage");
  const existing = entryPageOf(doc, collectionId);
  if (existing) {
    throw new Error(
      `addEntryPage: "${collectionId}" already has its page per entry, "${existing.id}"`,
    );
  }
  const field = titleField.trim();
  if (field === "") throw new Error("addEntryPage: the title field needs a name");
  const without = collection.entries.filter(
    (entry) => entryText(entry.fields[field]) === undefined,
  );
  if (without.length > 0) {
    throw new Error(
      `addEntryPage: "${field}" would title the pages and ${without.length} of ${collection.entries.length} ` +
        `entries of "${collectionId}" do not carry it`,
    );
  }
  if (doc.pages.length >= MAX_PAGES) {
    throw new Error(`addEntryPage: a site may have ${MAX_PAGES} pages, and this one already does`);
  }
  const pageTitle = title.trim();
  if (pageTitle === "") throw new Error("addEntryPage: the page needs a title");

  const taken = slugsTaken(doc);
  const entries = collection.entries.map((entry) => {
    if (entry.slug !== undefined) return entry;
    const slug = mintSlug(entryText(entry.fields[field]) ?? "", taken);
    taken.add(slug);
    return { ...entry, slug };
  });

  const slug = mintSlug(pageTitle, taken);
  const usedIds = new Set(doc.pages.map((page) => page.id));
  const root = `page-ficha-${collectionId.replace(/^col-/, "")}`;
  let pageId = root;
  for (let suffix = 2; usedIds.has(pageId); suffix += 1) pageId = `${root}-${suffix}`;

  const carried = [
    ...new Set(collection.entries.flatMap((entry) => Object.keys(entry.fields))),
  ].sort();
  // A field is a photograph when some entry holds one there and none holds words: an entry may have
  // no photograph (ADR 0093), and `checkInvariants` holds the kinds together wherever a leaf reads them.
  const photoFields = carried.filter(
    (name) =>
      collection.entries.some((entry) => isEntryPhoto(entry.fields[name])) &&
      collection.entries.every(
        (entry) => entry.fields[name] === undefined || isEntryPhoto(entry.fields[name]),
      ),
  );
  const section = makeSection({
    sectionId: mintSectionId(doc, "sec-ficha"),
    collectionId,
    titleField: field,
    fields: carried.filter((name) => !photoFields.includes(name)),
    photoFields,
  });
  const page: Page = {
    id: pageId,
    slug,
    title: pageTitle,
    sections: [section],
    binding: { collectionId, titleField: field },
  };

  return parseDocument({
    ...replaceCollection(doc, collectionId, (found) => ({ ...found, entries })),
    pages: [...doc.pages, page],
  });
}

/** One field of one entry. The value is parsed rather than trusted, for the reason
 * `setElementStyle` parses its own: a `marks` array that arrived as JSON from a browser's storage
 * carries no guarantee that its offsets fit the text beside it. */
export function setEntryField(
  doc: RetorikaDocument,
  collectionId: string,
  entryId: string,
  field: string,
  value: EntryField,
): RetorikaDocument {
  const collection = findCollection(doc, collectionId, "setEntryField");
  const entry = collection.entries.find((candidate) => candidate.id === entryId);
  if (!entry) throw new Error(`setEntryField: no entry "${entryId}" in "${collectionId}"`);
  if (field.trim() === "") throw new Error("setEntryField: a field needs a name");
  const current = entry.fields[field];
  if (JSON.stringify(current) === JSON.stringify(value)) return doc;
  // A field keeps its kind (ADR 0093 §2): the leaves that read it draw words or a photograph, and a
  // field that changed kind under them would be a document `checkInvariants` refuses.
  if (current !== undefined && isEntryPhoto(current) !== isEntryPhoto(value)) {
    throw new Error(
      `setEntryField: "${field}" of "${collectionId}" holds ${isEntryPhoto(current) ? "a photograph" : "words"}, ` +
        `and a field keeps its kind`,
    );
  }

  return replaceCollection(doc, collectionId, (found) =>
    collectionSchema.parse({
      ...found,
      entries: found.entries.map((candidate) =>
        candidate.id === entryId
          ? { ...candidate, fields: { ...candidate.fields, [field]: value } }
          : candidate,
      ),
    }),
  );
}

/**
 * Where a ficha's photograph is drawn once it has one: each section showing the list whose cards take a
 * photograph in that slot, with the order of a card's slots — the catalog's facts, which the caller
 * reads, for the reason `EntryPageSectionFactory` gives: the arrow runs catalog → schema.
 */
export interface PhotoLeafPlace {
  sectionId: string;
  slotOrder: readonly string[];
}

/**
 * **A ficha's photograph put, wherever the list is drawn** (sprint 44 día 9, ADR 0093). The field set as
 * `setEntryField` sets it, and in the same step the places it is drawn, so a list that had no
 * photograph — a carta made a list — draws the first one the owner puts:
 *
 * - **each card that takes one** (`places`): its template gains the leaf reading the field, bound and
 *   with no value of its own (`bindLeaf`), by the card's own slot order; a template that already reads
 *   it is left as it is. Every other ficha's card draws what a card without one draws — nothing where
 *   the photograph is optional, the hole where it is required — never this one's.
 * - **the page per ficha**, if the list has one and no photograph on it reads the list yet: its first
 *   photograph is bound to the field and keeps its own value, which is what a ficha without a
 *   photograph shows there (David's frontier at the ficha, 13 December 2026) — as `addEntryPage` binds
 *   it when the photographs are there before the page.
 *
 * Refused by name where the field holds words.
 */
export function putEntryPhoto(
  doc: RetorikaDocument,
  collectionId: string,
  entryId: string,
  field: string,
  value: ImageValue,
  places: readonly PhotoLeafPlace[],
): RetorikaDocument {
  const withField = setEntryField(doc, collectionId, entryId, field, value);
  const leafFor = (section: Section) => ({
    id: mintElementId(section, field),
    role: "image" as const,
    hidden: false,
    slot: field,
    binding: { collectionId, field },
  });
  const entryPage = entryPageOf(withField, collectionId);
  const pageReads =
    entryPage?.sections.some((section) =>
      flattenElements(section.content).some(
        (element) => element.role === "image" && element.binding?.collectionId === collectionId,
      ),
    ) ?? true;
  let pageBound = pageReads;

  const pages = withField.pages.map((page) => ({
    ...page,
    sections: page.sections.map((section) => {
      if (page.id === entryPage?.id && !pageBound) {
        const first = flattenElements(section.content).find(
          (element) => element.role === "image" && element.binding === undefined,
        );
        if (first) {
          pageBound = true;
          const bind = (elements: readonly ContentElement[]): ContentElement[] =>
            elements.map((element) =>
              element.id === first.id
                ? { ...element, binding: { collectionId, field } }
                : element.items
                  ? {
                      ...element,
                      items: element.items.map((item) => ({
                        ...item,
                        elements: bind(item.elements),
                      })),
                    }
                  : element,
            );
          return { ...section, content: bind(section.content) };
        }
      }
      const place = places.find((candidate) => candidate.sectionId === section.id);
      if (!place) return section;
      return {
        ...section,
        content: section.content.map((element) => {
          const template = element.items?.[0];
          if (
            element.role !== "list" ||
            element.binding?.collectionId !== collectionId ||
            element.binding.field !== undefined ||
            !template ||
            template.elements.some((leaf) => leaf.slot === field)
          ) {
            return element;
          }
          const rank = (slot: string) => {
            const index = place.slotOrder.indexOf(slot);
            return index === -1 ? place.slotOrder.length : index;
          };
          const next = [...template.elements];
          const before = next.findIndex((leaf) => rank(leaf.slot) > rank(field));
          next.splice(before === -1 ? next.length : before, 0, leafFor(section));
          return { ...element, items: [{ ...template, elements: next }] };
        }),
      };
    }),
  }));
  return parseDocument({ ...withField, pages });
}

/**
 * **«Quitar» on a ficha's photograph** (sprint 44 día 7, ADR 0093): the field goes, and every card of
 * the ficha shows what a card without one shows — the hole where the card requires a photograph, nothing
 * where it is optional — never the template's; its page shows the cover its owner put there. Only a
 * photograph: words are required of every entry (rule 5), so a field of words is refused by name. The
 * identical document when the entry carries no such field.
 */
export function removeEntryPhoto(
  doc: RetorikaDocument,
  collectionId: string,
  entryId: string,
  field: string,
): RetorikaDocument {
  const collection = findCollection(doc, collectionId, "removeEntryPhoto");
  const entry = collection.entries.find((candidate) => candidate.id === entryId);
  if (!entry) throw new Error(`removeEntryPhoto: no entry "${entryId}" in "${collectionId}"`);
  const value = entry.fields[field];
  if (value === undefined) return doc;
  if (!isEntryPhoto(value)) {
    throw new Error(
      `removeEntryPhoto: "${field}" of entry "${entryId}" holds words, which every entry must carry`,
    );
  }
  return replaceCollection(doc, collectionId, (found) =>
    collectionSchema.parse({
      ...found,
      entries: found.entries.map((candidate) =>
        candidate.id !== entryId
          ? candidate
          : {
              ...candidate,
              fields: Object.fromEntries(
                Object.entries(candidate.fields).filter(([name]) => name !== field),
              ),
            },
      ),
    }),
  );
}

/**
 * **The point a ficha's photograph keeps when it is cropped** (sprint 44 día 8, ADR 0093 §4, ADR 0084):
 * on the photograph, as on an element's — the crop itself is the card's. Clamped to whole percent, and
 * the middle stored as absent, as `setImageFocus` stores it, so «nobody chose» and «somebody chose the
 * middle» are one state. The identical document when nothing moves; refused by name for a ficha with no
 * photograph there, which has nothing to keep a point of.
 */
export function setEntryPhotoFocus(
  doc: RetorikaDocument,
  collectionId: string,
  entryId: string,
  field: string,
  focus: { readonly x: number; readonly y: number } | undefined,
): RetorikaDocument {
  const collection = findCollection(doc, collectionId, "setEntryPhotoFocus");
  const entry = collection.entries.find((candidate) => candidate.id === entryId);
  if (!entry) throw new Error(`setEntryPhotoFocus: no entry "${entryId}" in "${collectionId}"`);
  const photo = entry.fields[field];
  if (!isEntryPhoto(photo)) {
    throw new Error(`setEntryPhotoFocus: entry "${entryId}" has no photograph in "${field}"`);
  }
  const clamp = (value: number) => Math.min(100, Math.max(0, Math.round(value)));
  const point = focus === undefined ? undefined : { x: clamp(focus.x), y: clamp(focus.y) };
  const stored = point === undefined || (point.x === 50 && point.y === 50) ? undefined : point;
  const { focus: _was, ...rest } = photo;
  return setEntryField(
    doc,
    collectionId,
    entryId,
    field,
    stored === undefined ? rest : { ...rest, focus: stored },
  );
}

/** One entry gone — refused if it would leave a bound section under its minimum (§8). */
export function removeEntry(
  doc: RetorikaDocument,
  collectionId: string,
  entryId: string,
  lookup?: PresetLookup,
): RetorikaDocument {
  const collection = findCollection(doc, collectionId, "removeEntry");
  if (!collection.entries.some((entry) => entry.id === entryId)) {
    throw new Error(`removeEntry: no entry "${entryId}" in "${collectionId}"`);
  }
  if (lookup) {
    const issue = cardinalityIssue(doc, collectionId, collection.entries.length - 1, lookup);
    if (issue) throw new Error(`removeEntry: ${issue}`);
  }
  return replaceCollection(doc, collectionId, (found) => ({
    ...found,
    entries: found.entries.filter((entry) => entry.id !== entryId),
  }));
}

/** An entry at a new index. Entries draw in stored order and this is the only thing that changes it
 * — ADR 0033 decides there is no sorting by a field. */
export function moveEntry(
  doc: RetorikaDocument,
  collectionId: string,
  entryId: string,
  toIndex: number,
): RetorikaDocument {
  const collection = findCollection(doc, collectionId, "moveEntry");
  const from = collection.entries.findIndex((entry) => entry.id === entryId);
  if (from === -1) throw new Error(`moveEntry: no entry "${entryId}" in "${collectionId}"`);
  const to = Math.max(0, Math.min(toIndex, collection.entries.length - 1));
  if (to === from) return doc;

  const entries = [...collection.entries];
  const [moved] = entries.splice(from, 1);
  if (!moved) throw new Error(`moveEntry: entry "${entryId}" vanished between two reads`);
  entries.splice(to, 0, moved);
  return replaceCollection(doc, collectionId, (found) => ({ ...found, entries }));
}

function replaceElement(
  doc: RetorikaDocument,
  address: ElementAddress,
  verb: string,
  next: (element: ContentElement) => ContentElement,
): RetorikaDocument {
  // Two flags rather than one, the shape `setElementStyle` established: "nothing is there" throws
  // and "nothing changed" hands back the identical document, and collapsing them would make a typo
  // in an id look like a control that quietly did nothing.
  let found = false;
  let changed = false;
  const walk = (elements: readonly ContentElement[]): ContentElement[] =>
    elements.map((element) => {
      if (element.id === address.elementId) {
        found = true;
        const replaced = next(element);
        if (replaced !== element) changed = true;
        return replaced;
      }
      if (!element.items) return element;
      return {
        ...element,
        items: element.items.map((item) => ({ ...item, elements: walk(item.elements) })),
      };
    });

  const pages = doc.pages.map((page) => ({
    ...page,
    sections: page.sections.map((section) =>
      section.id === address.sectionId ? { ...section, content: walk(section.content) } : section,
    ),
  }));
  if (!found) {
    throw new Error(`${verb}: no element "${address.elementId}" in section "${address.sectionId}"`);
  }
  return changed ? { ...doc, pages } : doc;
}

/**
 * One leaf inside a bound list's template reads one field of the entry being drawn.
 *
 * The collection has to exist and has to be the one the enclosing list is bound to — a leaf reading a
 * different collection than the cards it sits in is a shape the renderer could not resolve, and rule
 * 5 is what refuses a reference with nothing behind it. The field does not have to exist on the
 * entries *yet*, because the invariant is what judges a finished document; what this refuses is the
 * reference that could never resolve.
 */
export function bindElement(
  doc: RetorikaDocument,
  address: ElementAddress,
  collectionId: string,
  field: string,
): RetorikaDocument {
  findCollection(doc, collectionId, "bindElement");
  if (field.trim() === "") throw new Error("bindElement: a leaf's binding names a field");
  return replaceElement(doc, address, "bindElement", (element) => {
    if (element.binding?.collectionId === collectionId && element.binding.field === field) {
      return element;
    }
    return { ...element, binding: { collectionId, field } };
  });
}

/** The leaf keeps whatever text it was last drawn with — the caller writes that first if it wants
 * it kept, which is what ADR 0033 §7's section-level exit does for every card at once. */
export function unbindElement(doc: RetorikaDocument, address: ElementAddress): RetorikaDocument {
  return replaceElement(doc, address, "unbindElement", (element) => {
    if (!element.binding) return element;
    const { binding: _dropped, ...rest } = element;
    return rest;
  });
}

/**
 * The three verbs that change a **section** rather than a collection (ADR 0033 §2 and §7).
 *
 * They were deliberately held back from the day the others shipped, because each is only safe
 * alongside the warning the ADR requires: a verb that drops a card has no business existing a sprint
 * before the interface that says so first.
 */

/** The text-bearing leaves of one item: the ones a field of words can hold. */
function textLeaves(item: { elements: readonly ContentElement[] }): ContentElement[] {
  return item.elements.filter(
    (element) => element.value?.kind === "text" || element.value?.kind === "link",
  );
}

/** The photographs of one item: the ones a photograph field can hold (ADR 0093). By their role, and
 * not by their value: a card's bound photograph keeps no value of its own (`bindLeaf`). */
function photoLeaves(item: { elements: readonly ContentElement[] }): ContentElement[] {
  return item.elements.filter((element) => element.role === "image");
}

/**
 * A card's leaf bound to the field named after its slot. **A photograph keeps no photograph of its
 * own** (David's decision of 13 December 2026, ADR 0093): a card draws its entry's, or — when the entry
 * has none — the hole where the card requires one and nothing where it is optional, never the
 * template's. What is never drawn is not counted, not uploaded and not carried in the ZIP, so the value
 * goes; `checkInvariants` refuses a card's bound photograph that keeps one.
 */
function bindLeaf(element: ContentElement, collectionId: string): ContentElement {
  const bound = { ...element, binding: { collectionId, field: element.slot } };
  if (element.role !== "image") return bound;
  const { value: _own, ...withoutValue } = bound;
  return withoutValue;
}

/**
 * **What a card shows in a photograph's place when its entry has none**: the catalog's hole where the
 * card requires a photograph, `undefined` — nothing — where it is optional (ADR 0093, David's decision
 * of 13 December 2026). From the caller, because both the hole and which slots a card requires are the
 * catalog's, and the arrow runs catalog → schema: `cardHole` in `@retorika/catalog` is the one to pass.
 */
export type CardHole = (catalogId: string, slot: string) => ImageValue | undefined;

/** Whatever a leaf is showing, as an entry field: the words and the emphasis over them — or, for a
 * photograph, the photograph whole, `sample` and `focus` with it (ADR 0093 §3). */
function fieldOf(element: ContentElement): EntryField {
  const value = element.value;
  if (value?.kind === "image") return photoOf(value);
  const text = value && "text" in value ? value.text : "";
  const marks = value && "marks" in value ? value.marks : undefined;
  return { text, ...(marks && marks.length > 0 ? { marks } : {}) };
}

/** A photograph's value as a field carries it: the same keys, absent ones left out. */
function photoOf(value: ImageValue): ImageValue {
  return {
    kind: "image",
    src: value.src,
    alt: value.alt,
    ...(value.sample === undefined ? {} : { sample: value.sample }),
    ...(value.focus === undefined ? {} : { focus: value.focus }),
  };
}

function listIn(section: Section, slot: string, verb: string): ContentElement {
  const list = section.content.find((element) => element.slot === slot && element.role === "list");
  if (!list) throw new Error(`${verb}: section "${section.id}" has no list in slot "${slot}"`);
  return list;
}

function withList(
  doc: RetorikaDocument,
  sectionId: string,
  next: (list: ContentElement) => ContentElement,
): RetorikaDocument {
  return {
    ...doc,
    pages: doc.pages.map((page) => ({
      ...page,
      sections: page.sections.map((section) =>
        section.id !== sectionId
          ? section
          : {
              ...section,
              content: section.content.map((element) =>
                element.role === "list" && element.items ? next(element) : element,
              ),
            },
      ),
    })),
  };
}

/**
 * **The lossless way in**: the cards that are already there become a list, and the section goes on
 * showing exactly what it was showing.
 *
 * This is the verb the interface offers first, and the reason it exists rather than just `bindList`:
 * a generated «Qué hago» has three cards somebody may have written, and the obvious way to make a
 * reusable list out of them must not be the way that throws two of them away.
 *
 * **The fields are named after the slots they came from**, which is what lets the panel label them in
 * Spanish with the catalog's own words — `itemSlotLabel` reads `section.<catalog>.item.<slot>` and
 * the fields panel has shown those since sprint 3. A field named anything else would be a word this
 * product invented for a screen, which `sectionFields.ts` refuses to do.
 *
 * **A photograph is a field since 1.28.0** (ADR 0093 §3): each card hands its own over **as it is** —
 * the owner's stays the owner's with the same `src`, a bank photograph keeps its `sample` and is still
 * «de ejemplo», the grey marker is still a hole. Until then this verb refused any card with a
 * photograph, because the template's one photograph would have been drawn under every entry.
 *
 * **A card with no photograph gives its entry none** — the field is absent — and the card goes on
 * showing what a card without one shows: the hole where the photograph is required, nothing where it is
 * optional, **never the template's** (David's decision of 13 December 2026). «Galería» and «Equipo»
 * require theirs, so it happens the day a card's photograph is optional (sprint 44 día 9). The template
 * keeps no photograph of its own (`bindLeaf`). It still refuses a card carrying anything else a field
 * cannot hold — a map, an embed — as before.
 */
export function collectionFromList(
  doc: RetorikaDocument,
  sectionId: string,
  slot: string,
  name: string,
): RetorikaDocument {
  const found = findSectionIn(doc, sectionId, "collectionFromList");
  const list = listIn(found, slot, "collectionFromList");
  if (list.binding) {
    throw new Error(`collectionFromList: the list in "${slot}" is already bound`);
  }
  const items = list.items ?? [];
  if (items.length === 0) {
    throw new Error(`collectionFromList: the list in "${slot}" has no cards to make a list from`);
  }

  const template = items[0];
  if (!template) throw new Error("collectionFromList: the list lost its first card between reads");

  // Everything in a card that a field cannot be. Checked across every card rather than just the
  // template, because a later card's map would vanish just as silently.
  const unholdable = new Set<string>();
  for (const item of items) {
    for (const element of item.elements) {
      const kind = element.value?.kind;
      if (kind !== undefined && kind !== "text" && kind !== "link" && kind !== "image") {
        unholdable.add(kind);
      }
    }
  }
  if (unholdable.size > 0) {
    throw new Error(
      `collectionFromList: a card here carries ${[...unholdable].sort().join(", ")}, which a ` +
        "list entry cannot hold — only words, the emphasis over them, and a photograph",
    );
  }

  /**
   * **The fields are the union of every card's words, not the first card's.**
   *
   * Taking them from the template alone is what the first version did, and the e2e caught it on a
   * generated site within a minute: a «Qué hago» whose first card has no description and whose third
   * does would have lost the third one's words — in the verb whose entire promise is that nothing is
   * lost. The copybank fills descriptions sparsely, so this is the ordinary case rather than an edge.
   *
   * A field the template has no leaf for means the template gains one, **copied from the first card
   * that does have it**. Its id comes with it, which is free: that card is about to be dropped, so
   * the id is no longer taken. An entry with nothing for that field carries an empty text, and an
   * empty text renders as nothing — which is exactly how an optional slot already behaves and
   * exactly what the card looked like before.
   */
  const fields: string[] = [];
  const photoFields = new Set<string>();
  const donors = new Map<string, ContentElement>();
  for (const item of items) {
    for (const leaf of [...textLeaves(item), ...photoLeaves(item)]) {
      if (fields.includes(leaf.slot)) continue;
      fields.push(leaf.slot);
      donors.set(leaf.slot, leaf);
      if (leaf.value?.kind === "image") photoFields.add(leaf.slot);
    }
  }
  if (fields.every((field) => photoFields.has(field))) {
    throw new Error(`collectionFromList: the cards in "${slot}" have no words to reuse`);
  }
  const templateSlots = new Set(template.elements.map((element) => element.slot));
  const adopted = fields
    .filter((field) => !templateSlots.has(field))
    .map((field) => donors.get(field))
    .filter((element): element is ContentElement => element !== undefined);

  const collectionId = mintCollectionId(doc, name.trim() === "" ? slot : name);
  const entries = items.map((item, index) => {
    const bySlot = new Map(
      [...textLeaves(item), ...photoLeaves(item)].map((leaf) => [leaf.slot, fieldOf(leaf)]),
    );
    return {
      id: `entry-${index + 1}`,
      // Every field of words the template reads, for every entry — which is the invariant rule 5
      // enforces. A card that happened to be missing its optional description contributes an empty
      // one rather than no key at all, so no entry is short of a field some leaf draws. **A photograph
      // a card lacks is absent** (ADR 0093): «una ficha sin foto», which is not an empty photograph.
      fields: Object.fromEntries(
        fields.flatMap((field) => {
          const value = bySlot.get(field);
          if (value !== undefined) return [[field, value]];
          return photoFields.has(field) ? [] : [[field, { text: "" }]];
        }),
      ),
    };
  });

  const withCollection: RetorikaDocument = {
    ...doc,
    collections: [
      ...doc.collections,
      collectionSchema.parse({ id: collectionId, name: name.trim() || slot, entries }),
    ],
  };

  return withList(withCollection, sectionId, (candidate) =>
    candidate.slot !== slot
      ? candidate
      : {
          ...candidate,
          binding: { collectionId },
          // One template item, which is ADR 0033 §2. The first card keeps its own ids, so a style or
          // a placement that named them still names something.
          items: [
            {
              ...template,
              elements: [...template.elements, ...adopted].map((element) =>
                fields.includes(element.slot) ? bindLeaf(element, collectionId) : element,
              ),
            },
          ],
        },
  );
}

/**
 * An existing list bound to an existing collection — which is what makes «cambiarla cambia las
 * cuarenta páginas» true across sections rather than within one.
 *
 * **It refuses unless the collection carries every field this section's cards would read**, naming
 * what is missing. The alternative is worse than a refusal: an unmatched leaf would go on showing the
 * template's own words under every entry, so a card would be half the collection's and half a
 * sentence nobody meant to repeat three times.
 *
 * **It keeps the first card as the template and drops the rest, and that is a loss.** ADR 0014's net
 * covers it — one «Deshacer» and they are back — but the interface must say so before the press, not
 * after. That is the caller's obligation and it is written here because this is where somebody will
 * look for it.
 */
export function bindList(
  doc: RetorikaDocument,
  sectionId: string,
  slot: string,
  collectionId: string,
  lookup?: PresetLookup,
): RetorikaDocument {
  const found = findSectionIn(doc, sectionId, "bindList");
  const list = listIn(found, slot, "bindList");
  const collection = findCollection(doc, collectionId, "bindList");
  if (list.binding?.collectionId === collectionId) return doc;
  if (list.binding) {
    throw new Error(`bindList: the list in "${slot}" is already bound to another list`);
  }

  const template = (list.items ?? [])[0];
  if (!template)
    throw new Error(`bindList: the list in "${slot}" has no card to use as a template`);

  const fields = textLeaves(template).map((leaf) => leaf.slot);
  const carried = new Set(collection.entries.flatMap((entry) => Object.keys(entry.fields)));
  const missing = fields.filter((field) => !carried.has(field));
  if (missing.length > 0) {
    throw new Error(
      `bindList: "${collectionId}" has no ${missing.map((f) => `"${f}"`).join(", ")}, ` +
        `which this section's cards read`,
    );
  }
  /**
   * **The kinds agree where an entry carries the field** (ADR 0093 §2): words for a card's words, a
   * photograph for its photograph. **An entry with no photograph is allowed** — a list of words alone
   * shown in a «Galería» is one — and its card shows the hole where the photograph is required and
   * nothing where it is optional, **never the template's** (David's decision of 13 December 2026).
   */
  const wrongKind = [
    ...fields.filter((field) =>
      collection.entries.some((entry) => isEntryPhoto(entry.fields[field])),
    ),
    ...photoLeaves(template)
      .map((leaf) => leaf.slot)
      .filter((field) =>
        collection.entries.some(
          (entry) => entry.fields[field] !== undefined && !isEntryPhoto(entry.fields[field]),
        ),
      ),
  ];
  if (wrongKind.length > 0) {
    throw new Error(
      `bindList: in "${collectionId}", ${wrongKind.map((f) => `"${f}"`).join(", ")} is not the kind ` +
        "this section's cards draw there — words where they show a photograph, or the other way",
    );
  }

  if (lookup) {
    const issue = cardinalityIssue(doc, collectionId, collection.entries.length, lookup);
    // Asked against the document as it will be, not as it is: this section is about to become a use.
    const after = cardinalityIssue(
      { ...doc, pages: bindFor(doc, sectionId, slot, collectionId).pages },
      collectionId,
      collection.entries.length,
      lookup,
    );
    const blocking = after ?? issue;
    if (blocking) throw new Error(`bindList: ${blocking}`);
  }

  return bindFor(doc, sectionId, slot, collectionId);
}

/**
 * The binding written, with the first card kept as the template and the others dropped. **Every leaf is
 * bound, words and photograph**, and the photograph keeps no value of its own (`bindLeaf`): a card draws
 * its entry's, or the hole or nothing, never the template's (ADR 0093, David's decision of 13 December
 * 2026).
 */
function bindFor(
  doc: RetorikaDocument,
  sectionId: string,
  slot: string,
  collectionId: string,
): RetorikaDocument {
  return withList(doc, sectionId, (candidate) => {
    if (candidate.slot !== slot) return candidate;
    const template = (candidate.items ?? [])[0];
    if (!template) return candidate;
    const fields = new Set(
      [...textLeaves(template), ...photoLeaves(template)].map((leaf) => leaf.slot),
    );
    return {
      ...candidate,
      binding: { collectionId },
      items: [
        {
          ...template,
          elements: template.elements.map((element) =>
            fields.has(element.slot) ? bindLeaf(element, collectionId) : element,
          ),
        },
      ],
    };
  });
}

/**
 * **The exit** (ADR 0033 §7): the entries become ordinary cards, each carrying its own words and its
 * own emphasis. What was on screen becomes what the document holds.
 *
 * **Per section and never per card**, which is the decision David corrected the plan into. The
 * elements inside a card are one shared template, so unbinding one card's text would unbind the
 * template and change every card — the exact surprise §6's warning exists to prevent, arriving
 * through the control meant to avoid it.
 *
 * **Every expanded card gets fresh element ids except the first**, because duplicate element ids
 * within a section are a violation this schema already reports. The first card keeps the template's
 * own ids so that a style or a placement naming them still names something; the rest are suffixed.
 * Each card carries its own copy of the template's `style`, so the cards go on looking identical —
 * before, one rule styled them all because they were one element.
 *
 * **Each card gets its entry's photograph back, or what a card without one shows** (ADR 0093, David's
 * decision of 13 December 2026): `hole` answers for an entry with none — the catalog's hole where the
 * card requires a photograph, and then the card keeps it; nothing where it is optional, and then the
 * card's photograph is hidden (rule 3). Never the template's, which a bound card does not keep. Needed
 * only when some entry has no photograph, and refused by name when that is the case and none was given.
 */
export function unbindList(
  doc: RetorikaDocument,
  sectionId: string,
  slot: string,
  hole?: CardHole,
): RetorikaDocument {
  const found = findSectionIn(doc, sectionId, "unbindList");
  const list = listIn(found, slot, "unbindList");
  const binding = list.binding;
  if (!binding) return doc;
  const collection = findCollection(doc, binding.collectionId, "unbindList");
  const template = (list.items ?? [])[0];
  if (!template) throw new Error(`unbindList: the bound list in "${slot}" has no template card`);

  const expanded = collection.entries.map((entry, index) => ({
    id: index === 0 ? template.id : `${template.id}-${index + 1}`,
    elements: template.elements.map((element) => {
      const field = element.binding?.field;
      const resolved = field === undefined ? undefined : entry.fields[field];
      const id = index === 0 ? element.id : `${element.id}-${index + 1}`;
      const { binding: _dropped, ...rest } = element;
      if (element.role === "image" && field !== undefined) {
        // The entry's photograph, as the entry carried it (ADR 0093 §3).
        if (isEntryPhoto(resolved)) return { ...rest, id, value: photoOf(resolved) };
        if (resolved !== undefined) {
          throw new Error(
            `unbindList: "${field}" of entry "${entry.id}" holds words, not a photograph`,
          );
        }
        if (!hole) {
          throw new Error(
            `unbindList: entry "${entry.id}" has no photograph for "${field}", and nothing says what ` +
              "its card shows in its place — pass the catalog's cardHole",
          );
        }
        const shown = hole(found.preset.catalogId, element.slot);
        const { value: _none, ...valueless } = rest;
        return shown ? { ...valueless, id, value: shown } : { ...valueless, id, hidden: true };
      }
      if (!resolved || isEntryPhoto(resolved) || !element.value || !("text" in element.value)) {
        return { ...rest, id };
      }
      return {
        ...rest,
        id,
        value: {
          ...element.value,
          text: resolved.text,
          ...(resolved.marks && resolved.marks.length > 0 ? { marks: resolved.marks } : {}),
        },
      };
    }),
  }));

  const { binding: _gone, ...bare } = list;
  return withList(doc, sectionId, (candidate) =>
    candidate.slot !== slot ? candidate : { ...bare, items: expanded },
  );
}

function findSectionIn(doc: RetorikaDocument, sectionId: string, verb: string): Section {
  for (const page of doc.pages) {
    for (const section of page.sections) if (section.id === sectionId) return section;
  }
  throw new Error(`${verb}: no section "${sectionId}"`);
}
