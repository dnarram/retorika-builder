import { blankItem } from "@retorika/catalog";
import {
  type Collection,
  type EntryField,
  isEntryPhoto,
  type RetorikaDocument,
} from "@retorika/schema";
import { listPhotoSlots } from "./photoInventory.ts";

/**
 * **What a ficha is made of, for «Listas»** — moved out of the panel on sprint 44's close so it can be
 * tested: a component has no DOM in the unit project, and a rule that lives only in one cannot be
 * sabotaged. The panel draws what these answer.
 */

/**
 * What a new ficha would be filled with, or `undefined` when this panel cannot know.
 *
 * Every field the entries carry has to be covered, because `addEntry` refuses an entry short of a
 * field some binding reads — and that refusal must never reach the owner. `blankItem` is the catalog's
 * own answer for «a new card of this kind», so the marker text here is the same text a new line gets
 * anywhere else in this editor.
 */
export function addableFields(
  collection: Collection,
  uses: readonly { catalogId: string }[],
): Record<string, EntryField> | undefined {
  const catalogId = uses[0]?.catalogId;
  if (!catalogId) return undefined;
  const wanted = new Set(collection.entries.flatMap((entry) => Object.keys(entry.fields)));
  if (wanted.size === 0) return undefined;

  let markers: { slot: string; text: string }[];
  try {
    markers = blankItem(catalogId)
      .elements.filter((element) => element.value && "text" in element.value)
      .map((element) => ({
        slot: element.slot,
        text: element.value && "text" in element.value ? element.value.text : "",
      }));
  } catch {
    // `blankItem` throws for a preset with no marker text for a slot, which is a catalog gap rather
    // than something to paper over here.
    return undefined;
  }

  /**
   * **A field `blankItem` has nothing for gets an empty text, not a refusal**, and that is right
   * rather than lenient — found by a test that went looking for a button that was not there.
   *
   * `blankItem` fills the preset's item slots, and `elementsForSlot` leaves out the ones whose `min`
   * is 0. So `description` on a «Qué hago» card has no marker, because a card with no description is
   * a card the preset already allows. An empty text renders as nothing — which is exactly what that
   * card looks like today — so the new ficha arrives with its required words marked and its optional
   * ones blank, and the owner fills in whichever they want.
   *
   * The only case left where this panel genuinely cannot know is a list nothing is bound to, which is
   * the `catalogId` check above.
   */
  const bySlot = new Map(markers.map((marker) => [marker.slot, marker.text]));
  const photos = photoFieldsOf(collection);
  const fields: Record<string, EntryField> = {};
  // **A new ficha has no photograph** (ADR 0093): its card shows the hole where one is required, and
  // «Poner foto» is the way to give it one. An empty text in a photograph's field would be words
  // where a photograph goes, which the kinds' agreement refuses.
  for (const field of wanted) {
    if (!photos.includes(field)) fields[field] = { text: bySlot.get(field) ?? "" };
  }
  return fields;
}

/**
 * **The photograph rows of a ficha** (sprint 44 día 9): the fields the list carries as photographs, and
 * the photographs the cards that show it take — so a carta made a list, with no photograph yet, offers
 * «Poner foto» on each dish. Sorted, so the rows do not move between fichas.
 */
export function photoRowsOf(doc: RetorikaDocument, collection: Collection): string[] {
  return [...new Set([...photoFieldsOf(collection), ...listPhotoSlots(doc, collection.id)])].sort();
}

/** The fields this list carries as photographs, in any ficha — the rows every ficha gets, with or
 * without one of its own (ADR 0093). Sorted, so the rows do not move between fichas. */
export function photoFieldsOf(collection: Collection): string[] {
  return [
    ...new Set(
      collection.entries.flatMap((entry) =>
        Object.entries(entry.fields)
          .filter(([, value]) => isEntryPhoto(value))
          .map(([name]) => name),
      ),
    ),
  ].sort();
}
