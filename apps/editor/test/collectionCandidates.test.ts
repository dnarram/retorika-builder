import { blankSection } from "@retorika/catalog";
import { EMPTY_ANSWERS, generate } from "@retorika/generator";
import { collectionFromList, insertSection, type RetorikaDocument } from "@retorika/schema";
import { describe, expect, it } from "vitest";
import {
  collectionCandidates,
  looseListOf,
  sectionDisplayName,
} from "../src/editor/collectionCandidates.ts";

/**
 * «Listas» offers only what the verb can do (sprint 40 día 1): the offer is asked by trying
 * `collectionFromList`, so a section whose cards carry a photograph — a Galería, an Equipo — is not
 * offered rather than offered and then refused with «Algo ha fallado».
 */

/** A restaurant: the one sector whose photo bank is filled, so it is born with a Galería (ADR 0039). */
function restaurant(): RetorikaDocument {
  return generate({
    ...EMPTY_ANSWERS,
    businessName: "Taberna del Puerto",
    sector: "restaurante-bar",
    services: ["Comidas"],
    address: "Muelle 3, Ronda",
    mainAction: "call",
    phone: "600111222",
  }).document;
}

function sectionOf(doc: RetorikaDocument, catalogId: string) {
  const section = doc.pages
    .flatMap((page) => page.sections)
    .find((candidate) => candidate.preset.catalogId === catalogId);
  if (!section) throw new Error(`no ${catalogId} section in this document`);
  return section;
}

describe("collectionCandidates", () => {
  it("offers «Qué hago» and the Galería on a restaurant: a ficha keeps a photograph since 1.28.0", () => {
    const doc = restaurant();
    const gallery = sectionOf(doc, "gallery");
    expect(looseListOf(doc, gallery.id)).toBeDefined();
    // Until sprint 44 día 7 the Galería was not here: the verb refused a card with a photograph, and
    // then the offer was hidden by name while nothing could list a ficha's photograph (ADR 0093 §6).
    expect(collectionCandidates(doc)).toEqual([
      { sectionId: sectionOf(doc, "services").id, slot: "services", suggestedName: "Qué hago" },
      { sectionId: gallery.id, slot: "photos", suggestedName: "Fotos de trabajos" },
    ]);
  });

  it("offers an Equipo too, under the catalog's name", () => {
    const doc = restaurant();
    const page = doc.pages[0];
    if (!page) throw new Error("a generated site has a page");
    const withTeam = insertSection(doc, page.id, 1, blankSection("team", "stacked", "sec-team"));
    expect(looseListOf(withTeam, "sec-team")).toBeDefined();
    expect(collectionCandidates(withTeam).map((candidate) => candidate.sectionId)).toContain(
      "sec-team",
    );
    expect(
      collectionCandidates(withTeam).find((candidate) => candidate.sectionId === "sec-team")
        ?.suggestedName,
    ).toBe("Equipo");
  });

  it("stops offering a list once it is bound", () => {
    const doc = restaurant();
    const services = sectionOf(doc, "services");
    const bound = collectionFromList(doc, services.id, "services", "Qué hago");
    expect(collectionCandidates(bound).map((candidate) => candidate.slot)).toEqual(["photos"]);
    const both = collectionFromList(bound, sectionOf(doc, "gallery").id, "photos", "Fotos");
    expect(collectionCandidates(both)).toEqual([]);
  });

  it("names the list after the catalog's name for the section", () => {
    const doc = restaurant();
    expect(sectionDisplayName(doc, sectionOf(doc, "services").id)).toBe("Qué hago");
    expect(sectionDisplayName(doc, "sec-nowhere")).toBe("sec-nowhere");
  });
});
