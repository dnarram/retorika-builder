import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  type ContentElement,
  checkInvariants,
  parseDocument,
  type RetorikaDocument,
} from "@retorika/schema";
import { describe, expect, it } from "vitest";
import { render } from "../src/index.ts";
import { DOCUMENTS_DIR, loadCorpus } from "./corpus.ts";

/**
 * **The carta with photographs** (sprint 44 día 9, ADR 0093, David's adjustment 2): an optional `photo`
 * on a «Servicios» card and a «Precios» line. Where a card takes or leaves a photograph, one without is
 * not a gap: nothing is drawn — not the marker, not the hole — and the card is the card it always was.
 */

const carta = (): RetorikaDocument =>
  parseDocument(JSON.parse(readFileSync(join(DOCUMENTS_DIR, "carta-con-fotos.json"), "utf8")));

/** The same document with every photograph of a «Servicios» or «Precios» card taken out. */
function withoutCardPhotos(doc: RetorikaDocument, keep?: (el: ContentElement) => boolean) {
  return {
    ...doc,
    pages: doc.pages.map((page) => ({
      ...page,
      sections: page.sections.map((section) =>
        section.preset.catalogId !== "services" && section.preset.catalogId !== "prices"
          ? section
          : {
              ...section,
              content: section.content.map((el) =>
                el.role !== "list"
                  ? el
                  : {
                      ...el,
                      items: (el.items ?? []).map((item) => ({
                        ...item,
                        elements: item.elements.filter(
                          (child) => child.role !== "image" || (keep?.(child) ?? false),
                        ),
                      })),
                    },
              ),
            },
      ),
    })),
  };
}

const sectionHtml = (html: string, id: string) =>
  new RegExp(`<section[^>]*data-section="${id}"[\\s\\S]*?</section>`).exec(html)?.[0] ?? "";
const domHtml = (doc: RetorikaDocument) => {
  const host = document.createElement("div");
  host.append(render(doc, "dom", { document: document.implementation.createHTMLDocument("") }));
  return host.innerHTML;
};

describe("the carta's photographs", () => {
  it("is a valid document", () => {
    expect(checkInvariants(carta())).toEqual([]);
  });

  it("draws a service's photograph above its name, and a dish's first in its line", () => {
    const { html } = render(carta(), "html");
    for (const [section, alt, heading] of [
      ["sec-servicios", "Mesa puesta para la comida", "Comidas"],
      ["sec-carta", "Ensaladilla rusa en un plato hondo", "Ensaladilla"],
    ] as const) {
      const drawn = sectionHtml(html, section);
      expect(drawn.indexOf(`alt="${alt}"`), section).toBeGreaterThan(-1);
      expect(drawn.indexOf(`alt="${alt}"`)).toBeLessThan(drawn.indexOf(heading));
    }
    // The point a card's own photograph keeps, by the rule every element's point has.
    expect(html).toContain(
      '[data-section="sec-servicios"] [data-id="el-item-1-photo"][data-role] { object-position: 30% 40%; }',
    );
  });

  it("crops a service at 4:3 and sets a dish to the left of its line", () => {
    const { html } = render(carta(), "html");
    expect(html).toContain(".rb-services .rb-item img { aspect-ratio: 4 / 3; object-fit: cover; }");
    expect(html).toContain(".rb-prices .rb-item:has(> img) { display: grid;");
    expect(html).toContain(".rb-prices .rb-item > img { grid-row: 1 / span 3;");
  });

  /**
   * **Byte for byte as a card without a photograph**, in both targets: the stray marker in a slot the
   * card does not require draws exactly what no photograph at all draws.
   */
  it("draws the marker in an optional slot as nothing, byte for byte, in both targets", () => {
    // Keeps the owner's photographs and the bound leaves; takes out the two loose markers.
    const owners = (el: ContentElement) =>
      el.binding !== undefined || (el.value?.kind === "image" && el.value.sample === undefined);
    const withMarkers = carta();
    const withoutMarkers = withoutCardPhotos(withMarkers, owners);
    expect(render(withMarkers, "html").html).toBe(render(withoutMarkers, "html").html);
    expect(domHtml(withMarkers)).toBe(domHtml(withoutMarkers));
    expect(sectionHtml(render(withMarkers, "html").html, "sec-servicios")).not.toContain("data:");
    expect(sectionHtml(render(withMarkers, "html").html, "sec-carta")).not.toContain("data:");
  });

  it("publishes the carta's rules only for a document whose cards carry a photograph", () => {
    const bare = render(withoutCardPhotos(carta()), "html").html;
    expect(bare).not.toContain(".rb-services .rb-item img");
    expect(bare).not.toContain(".rb-prices .rb-item");
    // And no other site of the corpus gains a byte of them.
    for (const entry of loadCorpus()) {
      if (entry.name === "carta-con-fotos") continue;
      const { html } = render(entry.document, "html");
      expect(html, entry.name).not.toContain(".rb-services .rb-item img");
      expect(html, entry.name).not.toContain(".rb-prices .rb-item:has");
    }
  });
});

/**
 * **Decision *i*: the section that shows the list decides.** One «Equipo» list — a ficha with the
 * owner's photograph, one with the hole, one with none — shown in «Equipo», where the photograph is
 * required, and in «Servicios», where it is not.
 */
describe("a list's photographs where the section requires them, and where it does not", () => {
  const cards = (id: string) =>
    [
      ...sectionHtml(render(carta(), "html").html, id).matchAll(
        /<li class="rb-item"[\s\S]*?<\/li>/g,
      ),
    ].map((match) => match[0]);

  it("draws the hole for the two without the owner's photograph in «Equipo»", () => {
    const team = cards("sec-equipo");
    expect(team).toHaveLength(3);
    expect(team[0]).toContain('src="assets/pedro.svg"');
    expect(team[1]).toContain('alt="Marcador de foto: aquí irá tu foto"');
    expect(team[2]).toContain('alt="Marcador de foto: aquí irá tu foto"');
  });

  it("draws neither the hole nor anything in «Servicios»: a card with the words alone", () => {
    const services = cards("sec-equipo-servicios");
    expect(services).toHaveLength(3);
    expect(services[0]).toContain('src="assets/pedro.svg"');
    expect(services[0]).toContain('style="object-position:50% 20%"');
    expect(services[1]).not.toContain("<img");
    expect(services[2]).not.toContain("<img");
    expect(services[1]).toContain("Andrés");
  });
});
