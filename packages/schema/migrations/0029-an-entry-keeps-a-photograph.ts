/**
 * An entry of a list keeps a photograph (ADR 0093, sprint 44 día 6): a field of an entry is a text, as
 * before, or the photograph of an element, whole — `{ kind: "image", src, alt, sample?, focus? }`. An
 * entry may have none, and a card's bound photograph keeps no photograph of its own.
 *
 * **`up` seals and moves nothing.** No entry carried a photograph before.
 *
 * **`down` is lossy and says so**, as David decided on 13 December 2026: 1.27.0 has nowhere to keep an
 * entry's photograph, so **every photograph leaves every entry**, and each becomes what its ficha would
 * show without it. **The list stays** — its words, its sections, its page per entry and the links to it;
 * only the photographs go:
 *
 * - a card whose photograph is required («Galería», «Equipo») shows **the hole** in every card;
 * - a card whose photograph is optional shows **nothing** — the photograph is hidden (rule 3);
 * - a page per entry's cover shows **the cover its owner put there**, its binding dropped.
 *
 * **No ficha inherits another's photograph**, and none the template's: a card's bound photograph keeps
 * none of its own at 1.28.0, so there is nothing of the template's to fall back on. The photographs
 * themselves are the loss.
 */

type Json = Record<string, unknown>;

/**
 * The catalog's hole as it was on 13 December 2026 — `cardHole` in `@retorika/catalog` — copied because
 * the schema cannot import the catalog (the arrow runs catalog → schema), and **frozen with this
 * migration**: a 1.27.0 document keeps whatever hole it was given, as every stored marker does. The
 * catalog's `test/cardHole.test.ts` holds this copy to the catalog's own.
 */
export const HOLE_AT_1_28 = {
  kind: "image",
  src: "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%201600%201200%22%20role%3D%22img%22%20aria-label%3D%22Tu%20foto%20aqu%C3%AD%22%3E%0A%20%20%3Crect%20width%3D%221600%22%20height%3D%221200%22%20rx%3D%2212%22%20fill%3D%22%23E7EDF6%22%2F%3E%0A%20%20%3Cg%20transform%3D%22translate(0%20266)%22%3E%0A%20%20%20%20%3Cg%20fill%3D%22none%22%20stroke%3D%22%2394A3B8%22%20stroke-width%3D%226%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%0A%20%20%20%20%20%20%3Crect%20x%3D%22712%22%20y%3D%22212%22%20width%3D%22176%22%20height%3D%22130%22%20rx%3D%2212%22%2F%3E%0A%20%20%20%20%20%20%3Ccircle%20cx%3D%22759%22%20cy%3D%22252%22%20r%3D%2215%22%2F%3E%0A%20%20%20%20%20%20%3Cpath%20d%3D%22M719%20330l54-49%2046%2041%2030-26%2032%2027%22%2F%3E%0A%20%20%20%20%3C%2Fg%3E%0A%20%20%20%20%3Ctext%20x%3D%22800%22%20y%3D%22410%22%20text-anchor%3D%22middle%22%20font-family%3D%22system-ui%2C%20sans-serif%22%20font-size%3D%2230%22%20fill%3D%22%2364748B%22%3ETu%20foto%20aqu%C3%AD%3C%2Ftext%3E%0A%20%20%20%20%3Ctext%20x%3D%22800%22%20y%3D%22452%22%20text-anchor%3D%22middle%22%20font-family%3D%22system-ui%2C%20sans-serif%22%20font-size%3D%2220%22%20fill%3D%22%2364748B%22%3ECuando%20subas%20la%20tuya%2C%20ocupar%C3%A1%20este%20espacio%3C%2Ftext%3E%0A%20%20%3C%2Fg%3E%0A%3C%2Fsvg%3E%0A",
  alt: "Marcador de foto: aquí irá tu foto",
  sample: "marcador",
} as const;

/** The cards that require their photograph at 1.28.0: «Galería» and «Equipo» (`itemSlots`, `min: 1`).
 * Any other card's photograph is optional, and a card with none shows nothing. */
const REQUIRED_CARD_PHOTOS = new Set(["gallery:photo", "team:photo"]);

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

function elementDown(
  element: Json,
  photos: Map<string, Set<string>>,
  catalogId: string,
  inCard: boolean,
): Json {
  let next = element;
  const binding = element.binding as { collectionId?: string; field?: string } | undefined;
  if (
    binding?.field !== undefined &&
    binding.collectionId !== undefined &&
    photos.get(binding.collectionId)?.has(binding.field)
  ) {
    const { binding: _gone, ...unbound } = next;
    if (!inCard) {
      // A page per entry's cover: the one its owner put there, which it keeps.
      next = unbound;
    } else if (REQUIRED_CARD_PHOTOS.has(`${catalogId}:${String(element.slot)}`)) {
      next = { ...unbound, value: { ...HOLE_AT_1_28 } };
    } else {
      const { value: _none, ...valueless } = unbound;
      next = { ...valueless, hidden: true };
    }
  }
  const items = element.items;
  if (Array.isArray(items)) {
    next = {
      ...next,
      items: items.map((item) => ({
        ...(item as Json),
        elements: (((item as Json).elements as unknown[] | undefined) ?? []).map((child) =>
          elementDown(child as Json, photos, catalogId, true),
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
            const catalogId = String((section.preset as Json | undefined)?.catalogId ?? "");
            return {
              ...section,
              content: content.map((element) =>
                elementDown(element as Json, photos, catalogId, false),
              ),
            };
          }),
        }))
      : input.pages;
    return { ...input, collections, pages, schemaVersion: "1.27.0" };
  },
} as const;

export default migration;
