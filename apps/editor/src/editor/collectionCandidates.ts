import catalogEs from "@retorika/catalog/locales/es" with { type: "json" };
import {
  collectionFromList,
  type DeadDestination,
  findSection,
  type RetorikaDocument,
  type Section,
} from "@retorika/schema";
import es from "../locales/es.json" with { type: "json" };

/**
 * **What «Listas» may offer to turn into a list, asked by trying it** (sprint 40 día 1).
 *
 * The panel drew «Hacer una lista con las tarjetas de «X»» for every section holding a list that was
 * not bound and had at least one card — and nothing looked at what the cards carried. The verb,
 * `collectionFromList`, refuses a card with a photograph (a list entry holds words and the emphasis
 * over them, and whether it may hold a photograph is a decision ADR 0033 did not take). Nothing caught
 * the refusal, so a Galería or an Equipo answered the press with «Algo ha fallado» — the dead button
 * that looked alive, which ADR 0025 §5 refused by name: below what can be done the control is
 * **absent**, not disabled. A restaurant is born with a Galería (ADR 0039), so that was the owner's
 * first day.
 *
 * **Pure, and it asks the verb rather than restating its conditions**: `canBind` has kept its own
 * answer honest since sprint 14 by calling `bindList` inside a try, so that the panel's offer and the
 * verb's refusal are two renderings of one fact rather than two rules that agree today. This does the
 * same for the other offer. The verb builds a collection and parses the document, which is a few
 * milliseconds per candidate section and happens only while «Listas» is drawn.
 */

export interface CollectionCandidate {
  sectionId: string;
  slot: string;
  /** The catalog's Spanish name for the section — what the new list is called unless renamed. */
  suggestedName: string;
}

/** A list this section has that is **not** bound — the subject of «Hacer una lista». */
export function looseListOf(doc: RetorikaDocument, sectionId: string): string | undefined {
  const found = findSection(doc, sectionId);
  if (!found) return undefined;
  return found.section.content.find(
    (element) => element.role === "list" && !element.binding && (element.items ?? []).length > 0,
  )?.slot;
}

/** The catalog's Spanish name for a section, or its id for one the catalog does not name. */
export function sectionDisplayName(doc: RetorikaDocument, sectionId: string): string {
  const found = findSection(doc, sectionId);
  if (!found) return sectionId;
  const key = `section.${found.section.preset.catalogId}.name` as keyof typeof catalogEs;
  return catalogEs[key] ?? sectionId;
}

/**
 * **Whether «Listas» offers a list whose cards carry photographs** (sprint 44 día 6, ADR 0093 §6). The
 * verb admits them since 1.28.0; the editor does not yet hold an entry's photograph — no row in «Fotos»,
 * none in «Listas» — so the offer stays hidden **by name** rather than by the verb's refusal, which is
 * gone. `photoCountAndList.test.ts` reads this: while it is `false` an entry's photograph may be counted
 * and not listed, and the day it is `true` the test demands the rows (sprint 44 día 7).
 */
export const ENTRY_PHOTOS_OFFERED = false;

function cardsCarryAPhotograph(section: Section, slot: string): boolean {
  const list = section.content.find((element) => element.slot === slot && element.role === "list");
  return (list?.items ?? []).some((item) =>
    item.elements.some((element) => element.value?.kind === "image"),
  );
}

/**
 * Every section whose cards the verb would actually turn into a list, in page and reading order.
 * A section the verb refuses — a bound list, no cards, a card with a photograph — is simply not
 * here, and the panel draws nothing for it.
 */
export function collectionCandidates(doc: RetorikaDocument): CollectionCandidate[] {
  return doc.pages.flatMap((page) =>
    page.sections.flatMap((section): CollectionCandidate[] => {
      const slot = looseListOf(doc, section.id);
      if (slot === undefined) return [];
      if (!ENTRY_PHOTOS_OFFERED && cardsCarryAPhotograph(section, slot)) return [];
      const suggestedName = sectionDisplayName(doc, section.id);
      try {
        collectionFromList(doc, section.id, slot, suggestedName);
      } catch {
        return [];
      }
      return [{ sectionId: section.id, slot, suggestedName }];
    }),
  );
}

/**
 * A button as the delete notice names it (sprint 42 día 5): its words and its section — and its page,
 * when the site has more than one — the same pieces the download's door uses for a dead button.
 */
export function linkWhere(doc: RetorikaDocument, entry: DeadDestination): string {
  const section = sectionDisplayName(doc, entry.sectionId);
  const page = doc.pages.find((candidate) => candidate.id === entry.pageId)?.title ?? "";
  return (
    doc.pages.length > 1
      ? es["editor.toast.namedLinkPage"].replace("{page}", page)
      : es["editor.toast.namedLink"]
  )
    .replace("{button}", entry.text)
    .replace("{section}", section);
}
