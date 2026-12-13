import type { ImageValue } from "@retorika/schema";
import {
  PLACEHOLDER_IMAGE_ALT,
  PLACEHOLDER_SAMPLE_ID,
  placeholderImageSrc,
} from "./placeholder-image.ts";
import { CATALOG } from "./presets.ts";

/**
 * **What a card shows in a photograph's place when its entry has none** (ADR 0093, David's decision of
 * 13 December 2026: «una ficha sin foto nunca hereda la de la plantilla»): **the hole** — the catalog's
 * grey marker, which the download warns about — where the card requires a photograph, and **nothing**
 * (`undefined`) where it is optional. Never the template's photograph: a card drawn from an entry shows
 * that entry's, or the absence of one, and no other.
 *
 * Here because both halves are the catalog's — the marker, and which of a card's slots are required
 * (`itemSlots`, `min`) — and the arrow runs catalog → schema. The renderer asks it to draw a card, and
 * the editor hands it to `unbindList`, so the card on screen and the card the exit writes agree.
 *
 * A section the catalog does not know, or a slot its cards do not declare, has no hole to give: nothing.
 */
export function cardHole(catalogId: string, slot: string): ImageValue | undefined {
  const declared = CATALOG[catalogId]?.itemSlots?.find((each) => each.slot === slot);
  // A photograph's slot, and a required one: a slot of words has no hole to give, however required.
  if (!declared || declared.role !== "image" || declared.min < 1) return undefined;
  return {
    kind: "image",
    src: placeholderImageSrc(),
    alt: PLACEHOLDER_IMAGE_ALT,
    sample: PLACEHOLDER_SAMPLE_ID,
  };
}
