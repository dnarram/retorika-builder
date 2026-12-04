import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  composeDestination,
  destinationKind,
  destinationText,
  fixDestinations,
  hideLinks,
  listAnchorsTo,
  listDeadDestinations,
  listLinksTo,
  normaliseDestination,
} from "../src/destinations.ts";
import type { ContentElement, RetorikaDocument, Section } from "../src/document.ts";
import { parseDocument } from "../src/parse.ts";
import { type Theme, TOKEN_KEYS } from "../src/tokens.ts";

const theme = Object.fromEntries(TOKEN_KEYS.map((key) => [key, `value-${key}`])) as Theme;

function action(id: string, href: string, hidden = false): ContentElement {
  return {
    id,
    role: "button",
    hidden,
    slot: "primaryAction",
    value: { kind: "link", text: "Reserva tu cita", href },
  };
}

/** A document whose contact section holds `content`, plus a cover an anchor can resolve to. */
function documentWithCover(content: ContentElement[]): RetorikaDocument {
  const doc = documentWith(content);
  const page = doc.pages[0];
  if (!page) throw new Error("no page");
  const contact = page.sections[0];
  if (!contact) throw new Error("no section");
  const cover: Section = {
    id: "sec-cover",
    preset: { catalogId: "cover", variantId: "image-right" },
    source: "catalog",
    layout: null,
    content: [],
  };
  return { ...doc, pages: [{ ...page, sections: [cover, contact] }] };
}

function documentWith(content: ContentElement[]): RetorikaDocument {
  const section: Section = {
    id: "sec-contact",
    preset: { catalogId: "contact", variantId: "stacked" },
    source: "catalog",
    layout: null,
    content,
  };
  return {
    schemaVersion: "1.0.0",
    id: "doc-1",
    siteName: "Barbería El Corte",
    theme,
    pages: [{ id: "home", slug: "index", title: "Inicio", sections: [section] }],
    collections: [],
  };
}

describe("listDeadDestinations", () => {
  it("finds a link whose href is empty", () => {
    const dead = listDeadDestinations(documentWith([action("el-cta", "")]));
    expect(dead).toHaveLength(1);
    expect(dead[0]).toMatchObject({
      pageId: "home",
      sectionId: "sec-contact",
      elementId: "el-cta",
      slot: "primaryAction",
      role: "button",
      text: "Reserva tu cita",
    });
  });

  it("finds a link whose href is a bare #", () => {
    // What a hand-written placeholder usually is, and what safeUrl neutralises a dangerous
    // scheme down to. Either way the visitor presses it and nothing happens.
    expect(listDeadDestinations(documentWith([action("el-cta", "#")]))).toHaveLength(1);
  });

  it("finds a link that is nothing but whitespace", () => {
    expect(listDeadDestinations(documentWith([action("el-cta", "   ")]))).toHaveLength(1);
  });

  it("is empty for the destinations the questionnaire actually produces", () => {
    const doc = documentWith([
      action("el-cta", "tel:+34600112233"),
      { ...action("el-wa", "https://wa.me/34600112233"), role: "link", slot: "secondaryAction" },
      { ...action("el-mail", "mailto:hola@example.com"), role: "link", slot: "secondaryAction" },
      {
        ...action("el-book", "https://reservas.example.com/x"),
        role: "link",
        slot: "secondaryAction",
      },
    ]);
    expect(listDeadDestinations(doc)).toEqual([]);
  });

  it("ignores a hidden link, which the renderer never puts on the page", () => {
    // Rule 3 keeps a hidden element so the place to fill it in survives; refusing to publish
    // over one would be refusing over something no visitor can press.
    expect(listDeadDestinations(documentWith([action("el-cta", "", true)]))).toEqual([]);
  });

  it("ignores text, images and every other value kind", () => {
    const doc = documentWith([
      {
        id: "el-headline",
        role: "heading",
        hidden: false,
        slot: "headline",
        value: { kind: "text", text: "" },
      },
      {
        id: "el-image",
        role: "image",
        hidden: false,
        slot: "image",
        value: { kind: "image", src: "", alt: "" },
      },
    ]);
    expect(listDeadDestinations(doc)).toEqual([]);
  });

  it("looks inside list items too, where a card's own link would live", () => {
    const doc = documentWith([
      {
        id: "el-services",
        role: "list",
        hidden: false,
        slot: "services",
        items: [{ id: "item-1", elements: [action("el-item-1-cta", "#")] }],
      },
    ]);
    expect(listDeadDestinations(doc).map((entry) => entry.elementId)).toEqual(["el-item-1-cta"]);
  });

  it("reports every dead link, not just the first", () => {
    const doc = documentWith([
      action("el-cta", ""),
      { ...action("el-second", "#"), role: "link", slot: "secondaryAction" },
    ]);
    expect(listDeadDestinations(doc)).toHaveLength(2);
  });
});

describe("listDeadDestinations, in-page anchors", () => {
  it("lets through an anchor that names a section of the document", () => {
    const doc = documentWithCover([action("el-cta", "#sec-cover")]);
    expect(listDeadDestinations(doc)).toEqual([]);
  });

  it("finds an anchor that names no section — the case deleting a section creates", () => {
    // The href is neither empty nor "#", so the two original checks waved it through. A browser
    // given an unresolvable fragment does nothing at all, which on a page with no error state is
    // indistinguishable from a broken site.
    const doc = documentWithCover([action("el-cta", "#sec-opiniones")]);
    expect(listDeadDestinations(doc).map((entry) => entry.elementId)).toEqual(["el-cta"]);
  });

  it("finds an anchor to the very section that was holding it", () => {
    const doc = documentWith([action("el-cta", "#sec-contact")]);
    expect(listDeadDestinations(doc)).toEqual([]);
  });

  it("does not try to resolve a link to somewhere else entirely", () => {
    // Not ours to resolve: an external URL with a fragment is the other site's business.
    const doc = documentWithCover([action("el-cta", "https://example.com/#sec-nope")]);
    expect(listDeadDestinations(doc)).toEqual([]);
  });

  it("ignores whitespace around an anchor, as it does around every other href", () => {
    expect(listDeadDestinations(documentWithCover([action("el-cta", "  #sec-cover  ")]))).toEqual(
      [],
    );
  });

  it("still treats a bare # as dead, which names no section at all", () => {
    expect(listDeadDestinations(documentWithCover([action("el-cta", "#")]))).toHaveLength(1);
  });
});

/**
 * Two pages, so that "the same page" is a question with two possible answers. Every test above
 * this point runs on a single-page document, where "on this page" and "in this document" cannot be
 * told apart — which is exactly why both of the defects below survived four sprints.
 */
function twoPageDocument(
  homeContent: ContentElement[],
  awayContent: ContentElement[] = [],
): RetorikaDocument {
  const section = (id: string, content: ContentElement[]): Section => ({
    id,
    preset: { catalogId: "prices", variantId: "stacked" },
    source: "catalog",
    layout: null,
    content,
  });
  return {
    schemaVersion: "1.0.0",
    id: "doc-1",
    siteName: "Taberna Santo Domingo",
    theme,
    collections: [],
    pages: [
      { id: "home", slug: "index", title: "Inicio", sections: [section("sec-home", homeContent)] },
      {
        id: "p2",
        slug: "nuestra-carta",
        title: "Nuestra carta",
        sections: [section("sec-carta", awayContent)],
      },
    ],
  };
}

describe("listDeadDestinations, an anchor is only alive on its own page", () => {
  it("kills an anchor naming a section that lives on another page", () => {
    // The defect this sprint creates by the dozen: convert «Nuestra carta» into a page and every
    // button that said `#sec-carta` on the home page now does nothing at all. It passed before
    // because the check asked whether the section existed *anywhere* in the document — the same
    // question while there is one page, and the wrong one the moment there are two.
    const doc = twoPageDocument([action("el-cta", "#sec-carta")]);
    expect(listDeadDestinations(doc).map((entry) => entry.elementId)).toEqual(["el-cta"]);
  });

  it("keeps an anchor naming a section on the page it is written on", () => {
    const doc = twoPageDocument([action("el-cta", "#sec-home")]);
    expect(listDeadDestinations(doc)).toEqual([]);
  });

  it("judges each page by its own sections, not by the first page's", () => {
    const doc = twoPageDocument([], [action("el-cta", "#sec-carta")]);
    expect(listDeadDestinations(doc)).toEqual([]);
  });
});

describe("listDeadDestinations, a link to another page", () => {
  it("lets through a link to a page that exists", () => {
    const doc = twoPageDocument([action("el-cta", "./nuestra-carta.html")]);
    expect(listDeadDestinations(doc)).toEqual([]);
  });

  it("kills a link to a page that does not — what deleting a teaser's page leaves behind", () => {
    // Before today this returned `false` for anything not starting with `#`, so a link to a page
    // that was never created, or was deleted afterwards, went straight past the download gate and
    // into somebody's ZIP.
    const doc = twoPageDocument([action("el-cta", "./precios.html")]);
    expect(listDeadDestinations(doc).map((entry) => entry.elementId)).toEqual(["el-cta"]);
  });

  it("lets through a link into a section of that page", () => {
    const doc = twoPageDocument([action("el-cta", "./nuestra-carta.html#sec-carta")]);
    expect(listDeadDestinations(doc)).toEqual([]);
  });

  it("kills a link to a real page naming a section that is not on it", () => {
    // Judged twice over: the page has to exist and the section has to be on *that* page.
    const doc = twoPageDocument([action("el-cta", "./nuestra-carta.html#sec-home")]);
    expect(listDeadDestinations(doc).map((entry) => entry.elementId)).toEqual(["el-cta"]);
  });

  it("kills a link to a real page with an empty fragment, which names no section", () => {
    const doc = twoPageDocument([action("el-cta", "./nuestra-carta.html#")]);
    expect(listDeadDestinations(doc)).toHaveLength(1);
  });

  it("kills a page link whose slug could never be a page, rather than searching for it", () => {
    const doc = twoPageDocument([action("el-cta", "./../fuera.html")]);
    expect(listDeadDestinations(doc)).toHaveLength(1);
  });

  it("still leaves an external address alone, fragment and all", () => {
    const doc = twoPageDocument([action("el-cta", "https://example.com/carta.html#nope")]);
    expect(listDeadDestinations(doc)).toEqual([]);
  });

  it("kills a bare relative path, which «Campos» writes whenever the owner types one", () => {
    // This test said the opposite for seventeen sprints — «nothing in this repository emits one» —
    // while `FieldsPanel` stored whatever was typed into «A dónde lleva». From `file://` the
    // visitor lands on `…/nuestra-carta.html`, which the bundle never holds.
    const doc = twoPageDocument([action("el-cta", "nuestra-carta.html")]);
    expect(listDeadDestinations(doc)).toHaveLength(1);
  });
});

describe("listDeadDestinations, the closed list of what is dead (sprint 42 día 1)", () => {
  const dead = (href: string) => listDeadDestinations(documentWith([action("el-cta", href)]));

  it.each([
    "javascript:alert(1)",
    "JavaScript:void(0)",
    "data:text/html,hi",
    "vbscript:x",
    "file:///C:/x",
  ])("kills %s, a scheme the renderer neutralises or the visitor's own disk", (href) => {
    expect(dead(href)).toHaveLength(1);
  });

  it.each(["tel:", "mailto:", "sms:", "geo:"])("kills %s with nothing after the colon", (href) => {
    expect(dead(href)).toHaveLength(1);
  });

  it.each([
    "tel:+34612345678",
    "mailto:hola@bar.es",
    "sms:612345678",
    "https://wa.me/34612345678",
    "geo:36.7419,-5.1673",
    "whatsapp://send?phone=34612345678",
    "tg://resolve?domain=bar",
    "facetime:612345678",
    "http://example.com",
  ])("lets %s through — a scheme not on the list, with something behind it", (href) => {
    expect(dead(href)).toEqual([]);
  });

  it.each(["612 345 678", "hola@bar.es", "www.bar.es", "precios.html", "//example.com"])(
    "kills «%s», a relative path the bundle never holds",
    (href) => {
      expect(dead(href)).toHaveLength(1);
    },
  );

  it("does not count a hidden link whose href is dead — «Quitar esos enlaces» rests on this", () => {
    const doc = documentWith([action("el-cta", "612 345 678", true)]);
    expect(listDeadDestinations(doc)).toEqual([]);
  });

  it("carries the href it judged, so a dialog can show it beside the button's words", () => {
    expect(dead("  612 345 678 ")[0]).toMatchObject({
      text: "Reserva tu cita",
      href: "612 345 678",
    });
  });

  it("offers a fix for the three shapes people type, and none for what it cannot read", () => {
    expect(dead("612 345 678")[0]?.fix).toBe("tel:612345678");
    expect(dead("hola@bar.es")[0]?.fix).toBe("mailto:hola@bar.es");
    expect(dead("www.bar.es/carta")[0]?.fix).toBe("https://www.bar.es/carta");
    expect(dead("precios.html")[0]?.fix).toBeUndefined();
    expect(dead("javascript:alert(1)")[0]?.fix).toBeUndefined();
    expect(dead("#")[0]?.fix).toBeUndefined();
  });

  it("changes the verdict of nothing in the corpus but xss-attempt's two javascript: buttons", () => {
    // David's adjustment 1a asked for the count: a stricter gate blocks saved sites, so the
    // sites it would newly block are named. Read from the fixtures the goldens are built from.
    const dir = fileURLToPath(new URL("../../../fixtures/documents/", import.meta.url));
    const counts = new Map<string, number>();
    for (const file of readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .sort()) {
      const doc = parseDocument(JSON.parse(readFileSync(join(dir, file), "utf8")));
      const n = listDeadDestinations(doc).length;
      if (n > 0) counts.set(file.replace(/\.json$/, ""), n);
    }
    expect(Object.fromEntries(counts)).toEqual({
      "barbershop-cover": 1,
      "cover-and-services": 1,
      "enlace-compartido": 1,
      "estilo-por-elemento": 1,
      "fondo-con-motivos": 3,
      "image-background-full": 3,
      "letra-propia": 1,
      "marcas-en-el-texto": 1,
      "tokens-quoted-fonts": 1,
      "xss-attempt": 2,
    });
  });
});

describe("normaliseDestination", () => {
  it.each([
    ["612 345 678", "tel:612345678"],
    ["+34 612 34 56 78", "tel:+34612345678"],
    ["(91) 123-45-67", "tel:911234567"],
    ["hola@bar.es", "mailto:hola@bar.es"],
    ["  Hola.Reservas@la-taberna.com ", "mailto:Hola.Reservas@la-taberna.com"],
    ["www.bar.es", "https://www.bar.es"],
    ["bar.es/carta?dia=hoy", "https://bar.es/carta?dia=hoy"],
    ["reservas.la-taberna.com", "https://reservas.la-taberna.com"],
  ])("reads «%s» as %s", (raw, href) => {
    expect(normaliseDestination(raw)).toBe(href);
  });

  it.each([
    "",
    "   ",
    "#sec-contact",
    "./carta.html",
    "/carta",
    "tel:612345678",
    "https://bar.es",
    "geo:36.7,-5.1",
    "precios.html",
    "carta.pdf",
    "612",
    "hola@bar",
    "hola bar.es",
    "Reservar mesa",
    "javascript:alert(1)",
  ])(
    "leaves «%s» alone: a scheme, an anchor, a bundle path, or something it does not read",
    (raw) => {
      expect(normaliseDestination(raw)).toBeNull();
    },
  );
});

describe("fixDestinations", () => {
  it("writes every fixable href and nothing else, and leaves the words and marks of the link", () => {
    const marked: ContentElement = {
      ...action("el-cta", "612 345 678"),
      value: {
        kind: "link",
        text: "Llámanos",
        href: "612 345 678",
        marks: [{ mark: "strong", from: 0, to: 3 }],
      },
    };
    const doc = documentWith([
      marked,
      action("el-two", "precios.html"),
      action("el-ok", "#sec-contact"),
    ]);
    const fixed = fixDestinations(doc);
    const [cta, two, ok] = fixed.pages[0]?.sections[0]?.content ?? [];
    expect(cta?.value).toEqual({
      kind: "link",
      text: "Llámanos",
      href: "tel:612345678",
      marks: [{ mark: "strong", from: 0, to: 3 }],
    });
    expect(two?.value).toMatchObject({ href: "precios.html" });
    expect(ok?.value).toMatchObject({ href: "#sec-contact" });
    expect(listDeadDestinations(fixed).map((entry) => entry.elementId)).toEqual(["el-two"]);
  });

  it("returns the very same document when there is nothing to fix", () => {
    const doc = documentWith([action("el-cta", "#sec-contact"), action("el-two", "precios.html")]);
    expect(fixDestinations(doc)).toBe(doc);
  });

  it("reaches a card's own link inside a list item", () => {
    const list: ContentElement = {
      id: "el-list",
      role: "list",
      hidden: false,
      slot: "items",
      items: [{ id: "item-1", elements: [action("el-card", "hola@bar.es")] }],
    };
    const fixed = fixDestinations(documentWith([list]));
    expect(fixed.pages[0]?.sections[0]?.content[0]?.items?.[0]?.elements[0]?.value).toMatchObject({
      href: "mailto:hola@bar.es",
    });
  });
});

describe("listLinksTo", () => {
  it("counts what points at a page, before the page is deleted", () => {
    const doc = twoPageDocument([action("el-cta", "./nuestra-carta.html")]);
    const pointing = listLinksTo(doc, "p2");
    expect(pointing).toHaveLength(1);
    expect(pointing[0]).toMatchObject({ elementId: "el-cta", sectionId: "sec-home" });
  });

  it("counts a link into a section of that page too, which dies with it just the same", () => {
    const doc = twoPageDocument([action("el-cta", "./nuestra-carta.html#sec-carta")]);
    expect(listLinksTo(doc, "p2")).toHaveLength(1);
  });

  it("is empty for a page nothing points at", () => {
    const doc = twoPageDocument([action("el-cta", "tel:+34600112233")]);
    expect(listLinksTo(doc, "p2")).toEqual([]);
  });

  it("does not count a link to a different page that happens to share a prefix", () => {
    const doc = twoPageDocument([action("el-cta", "./nuestra-carta-2.html")]);
    expect(listLinksTo(doc, "p2")).toEqual([]);
  });

  it("does not count a hidden link, which never reaches the published page", () => {
    const doc = twoPageDocument([action("el-cta", "./nuestra-carta.html", true)]);
    expect(listLinksTo(doc, "p2")).toEqual([]);
  });

  it("throws for a page the document does not have, rather than answering zero", () => {
    // Zero would read as "nothing points there", when the truth is that nobody knows what page
    // this is — the same distinction `deleteSection` refuses to blur.
    expect(() => listLinksTo(twoPageDocument([]), "no-such-page")).toThrow(/no page/);
  });
});

describe("listAnchorsTo", () => {
  it("finds the buttons pointing at a section, before it is deleted", () => {
    const doc = documentWithCover([action("el-cta", "#sec-cover")]);
    const pointing = listAnchorsTo(doc, "sec-cover");
    expect(pointing).toHaveLength(1);
    expect(pointing[0]).toMatchObject({ elementId: "el-cta", text: "Reserva tu cita" });
  });

  it("is empty for a section nothing links to", () => {
    const doc = documentWithCover([action("el-cta", "tel:+34600112233")]);
    expect(listAnchorsTo(doc, "sec-cover")).toEqual([]);
  });

  it("does not count a hidden link, which is not on the page to be broken", () => {
    const doc = documentWithCover([action("el-cta", "#sec-cover", true)]);
    expect(listAnchorsTo(doc, "sec-cover")).toEqual([]);
  });

  it("counts a link into another page's section by its file, and the first page's by index.html (sprint 42 día 5)", () => {
    // «Qué ponemos» is the second page; a home button points at its section by `./slug.html#id`.
    const doc = twoPageDocument([action("el-cta", "./nuestra-carta.html#sec-carta")]);
    const pointing = listAnchorsTo(doc, "sec-carta");
    expect(pointing.map((p) => [p.pageId, p.elementId])).toEqual([["home", "el-cta"]]);
    // And from the second page into the first one's section, by the file the publisher gives it.
    const back = twoPageDocument([], [action("el-back", "./index.html#sec-home")]);
    expect(listAnchorsTo(back, "sec-home").map((p) => p.elementId)).toEqual(["el-back"]);
  });

  it("does not count a bare #id on another page, which never reached the section (sprint 42 día 5)", () => {
    const doc = twoPageDocument([action("el-cta", "#sec-carta")]);
    expect(listAnchorsTo(doc, "sec-carta")).toEqual([]);
  });

  it("counts the header's button that names the section, from any page (sprint 42 día 5)", () => {
    const doc = {
      ...twoPageDocument([]),
      header: { action: { kind: "section" as const, sectionId: "sec-carta" } },
    };
    expect(listAnchorsTo(doc, "sec-carta").map((p) => p.sectionId)).toEqual(["header"]);
  });

  it("is empty for a section the document does not have", () => {
    expect(listAnchorsTo(documentWithCover([action("el-cta", "#nowhere")]), "nowhere")).toEqual([]);
  });

  it("counts every button pointing there, not just the first", () => {
    const doc = documentWithCover([
      action("el-cta", "#sec-cover"),
      { ...action("el-second", "#sec-cover"), role: "link", slot: "secondaryAction" },
    ]);
    expect(listAnchorsTo(doc, "sec-cover")).toHaveLength(2);
  });
});

describe("hideLinks — «Quitar esos enlaces» (sprint 42 día 5)", () => {
  it("hides the named buttons, inside a section and inside a card, in one document", () => {
    const doc = twoPageDocument([action("el-cta", "./nuestra-carta.html#sec-carta")]);
    const after = hideLinks(doc, [{ sectionId: "sec-home", elementId: "el-cta" }]);
    const el = after.pages[0]?.sections[0]?.content.find((e) => e.id === "el-cta");
    expect(el?.hidden).toBe(true);
    // Hidden, never removed (rule 3): its words are still there for «Deshacer» or a field.
    expect(el?.value).toMatchObject({ kind: "link", text: "Reserva tu cita" });
  });

  it("gives the same document back when there is nothing to hide", () => {
    const doc = twoPageDocument([action("el-cta", "#x", true)]);
    expect(hideLinks(doc, [{ sectionId: "sec-home", elementId: "el-cta" }])).toBe(doc);
    expect(hideLinks(doc, [])).toBe(doc);
  });
});

describe("a page per entry (ADR 0040)", () => {
  /** A home page with a button, a collection whose entries carry slugs, and the page drawn once
   * per entry. The button's href is the subject. */
  function withEntryPage(href: string): RetorikaDocument {
    const doc = documentWith([action("el-cta", href)]);
    const home = doc.pages[0];
    if (!home) throw new Error("no page");
    return {
      ...doc,
      collections: [
        {
          id: "col-servicios",
          name: "Servicios",
          entries: [
            {
              id: "entry-1",
              slug: "chapa-y-pintura",
              fields: { nombre: { text: "Chapa y pintura" } },
            },
            { id: "entry-2", slug: "mecanica", fields: { nombre: { text: "Mecánica" } } },
          ],
        },
      ],
      pages: [
        home,
        {
          id: "page-ficha-servicios",
          slug: "ficha",
          title: "Ficha",
          binding: { collectionId: "col-servicios", titleField: "nombre" },
          sections: [
            {
              id: "sec-ficha",
              preset: { catalogId: "cover", variantId: "image-right" },
              source: "catalog",
              layout: null,
              content: [],
            },
          ],
        },
      ],
    };
  }

  it("counts a link to an entry's file as live, with or without a fragment into the template", () => {
    expect(listDeadDestinations(withEntryPage("./chapa-y-pintura.html"))).toEqual([]);
    expect(listDeadDestinations(withEntryPage("./mecanica.html#sec-ficha"))).toEqual([]);
  });

  it("counts a link to the template's own slug as dead, because no file is ever written under it", () => {
    // The template page is never emitted as itself; `./ficha.html` would be a 404 on disk.
    expect(listDeadDestinations(withEntryPage("./ficha.html"))).toHaveLength(1);
    // And a fragment into a section the template does not have is dead like on any page.
    expect(listDeadDestinations(withEntryPage("./mecanica.html#sec-nada"))).toHaveLength(1);
  });

  it("lists links into any of its entries as links to the page, before it is deleted", () => {
    expect(listLinksTo(withEntryPage("./mecanica.html"), "page-ficha-servicios")).toHaveLength(1);
    expect(listLinksTo(withEntryPage("./otra.html"), "page-ficha-servicios")).toHaveLength(0);
  });
});

describe("the five destinations of «Campos» (sprint 42 día 6, ADR 0089)", () => {
  it("reads which option a saved href is", () => {
    expect(destinationKind("tel:+34612345678")).toBe("phone");
    expect(destinationKind("https://wa.me/34612345678")).toBe("whatsapp");
    expect(destinationKind("sms:612345678")).toBe("sms");
    expect(destinationKind("mailto:hola@ejemplo.es")).toBe("email");
    expect(destinationKind("https://reservas.example.com")).toBe("external");
    expect(destinationKind("http://reservas.example.com")).toBe("external");
    for (const other of ["#sec-contact", "./carta.html", "", "612 345 678", "geo:36.7,-5.1"]) {
      expect(destinationKind(other), other).toBe("other");
    }
  });

  it("composes each from what is typed in its box, and back", () => {
    expect(composeDestination("phone", "612 345 678")).toBe("tel:612345678");
    expect(composeDestination("sms", "+34 612-345-678")).toBe("sms:+34612345678");
    expect(composeDestination("email", "hola@ejemplo.es")).toBe("mailto:hola@ejemplo.es");
    expect(composeDestination("external", "reservas.example.com")).toBe(
      "https://reservas.example.com",
    );
    expect(composeDestination("external", "http://x.example")).toBe("http://x.example");
    expect(composeDestination("phone", "  ")).toBe("");
    // What does not fit is kept as typed — dead, and stopped by the download — never dressed as it.
    expect(composeDestination("phone", "#nada")).toBe("#nada");
    expect(composeDestination("whatsapp", "mi número")).toBe("mi número");
    expect(composeDestination("email", "hola")).toBe("hola");
    // A web box given a phone or an address reads it as day 1 does.
    expect(composeDestination("external", "612 345 678")).toBe("tel:612345678");
    expect(composeDestination("external", "hola@ejemplo.es")).toBe("mailto:hola@ejemplo.es");
    expect(composeDestination("external", "no es nada")).toBe("no es nada");
    for (const href of ["tel:612345678", "sms:+34612345678", "mailto:hola@ejemplo.es"]) {
      const kind = destinationKind(href);
      if (kind === "other" || kind === "file") throw new Error(href);
      expect(composeDestination(kind, destinationText(href)), href).toBe(href);
    }
  });

  it("gives WhatsApp its country: a bare nine-digit number is Spanish, + and 00 say their own", () => {
    expect(composeDestination("whatsapp", "612 345 678")).toBe("https://wa.me/34612345678");
    expect(composeDestination("whatsapp", "+351 912 345 678")).toBe("https://wa.me/351912345678");
    expect(composeDestination("whatsapp", "0033 6 12 34 56 78")).toBe("https://wa.me/33612345678");
    expect(destinationText("https://wa.me/34612345678")).toBe("+34612345678");
    expect(composeDestination("whatsapp", destinationText("https://wa.me/34612345678"))).toBe(
      "https://wa.me/34612345678",
    );
  });
});
