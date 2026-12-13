/**
 * An entry of a list keeps a photograph (ADR 0093, sprint 44 día 6): a field of an entry is a text, as
 * before, or the photograph of an element, whole — `{ kind: "image", src, alt, sample?, focus? }`.
 *
 * **`up` seals and moves nothing.** No entry carried a photograph before.
 *
 * **`down` is lossy and says so** (the plan's default *h*). 1.27.0 has nowhere to keep one: every
 * photograph field leaves every entry, and every leaf bound to one — a card's photograph, or the cover's
 * on a page per entry — **loses its binding and draws its own value again**. Each card goes back to the
 * template's photograph, the state ADR 0033 had; left bound, the leaf would read a field no entry carries,
 * which 1.27.0's invariants refuse.
 */

type Json = Record<string, unknown>;

const isPhoto = (field: unknown): boolean =>
  typeof field === "object" && field !== null && (field as Json).kind === "image";

/** `collectionId → field names` that were photographs in any entry of that collection. */
function photoFieldsOf(collections: unknown): Map<string, Set<string>> {
  const found = new Map<string, Set<string>>();
  if (!Array.isArray(collections)) return found;
  for (const raw of collections) {
    const collection = raw as Json;
    const names = new Set<string>();
    for (const entry of (collection.entries as Json[] | undefined) ?? []) {
      for (const [name, field] of Object.entries((entry.fields as Json | undefined) ?? {})) {
        if (isPhoto(field)) names.add(name);
      }
    }
    if (names.size > 0) found.set(collection.id as string, names);
  }
  return found;
}

function elementDown(element: Json, photos: Map<string, Set<string>>): Json {
  let next = element;
  const binding = element.binding as { collectionId?: string; field?: string } | undefined;
  if (
    binding?.field !== undefined &&
    binding.collectionId !== undefined &&
    photos.get(binding.collectionId)?.has(binding.field)
  ) {
    const { binding: _gone, ...rest } = next;
    next = rest;
  }
  const items = element.items;
  if (Array.isArray(items)) {
    next = {
      ...next,
      items: items.map((item) => ({
        ...(item as Json),
        elements: (((item as Json).elements as unknown[] | undefined) ?? []).map((child) =>
          elementDown(child as Json, photos),
        ),
      })),
    };
  }
  return next;
}

const migration = {
  version: "1.28.0",
  description:
    "An entry of a list keeps a photograph: a field is a text or a photograph (ADR 0093, sprint 44 día 6).",

  up(input: Record<string, unknown>): Record<string, unknown> {
    return { ...input, schemaVersion: "1.28.0" };
  },

  down(input: Record<string, unknown>): Record<string, unknown> {
    const photos = photoFieldsOf(input.collections);
    const collections = Array.isArray(input.collections)
      ? input.collections.map((raw) => {
          const collection = raw as Json;
          return {
            ...collection,
            entries: ((collection.entries as Json[] | undefined) ?? []).map((entry) => ({
              ...entry,
              fields: Object.fromEntries(
                Object.entries((entry.fields as Json | undefined) ?? {}).filter(
                  ([, field]) => !isPhoto(field),
                ),
              ),
            })),
          };
        })
      : input.collections;
    const pages = Array.isArray(input.pages)
      ? input.pages.map((page) => ({
          ...(page as Json),
          sections: ((page as Json).sections as unknown[] | undefined)?.map((raw) => {
            const section = raw as Json;
            const content = section.content;
            if (!Array.isArray(content)) return section;
            return {
              ...section,
              content: content.map((element) => elementDown(element as Json, photos)),
            };
          }),
        }))
      : input.pages;
    return { ...input, collections, pages, schemaVersion: "1.27.0" };
  },
} as const;

export default migration;
