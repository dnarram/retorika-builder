import { teaserSection } from "@retorika/catalog";
import { type RetorikaDocument, type Section, type Theme, TOKEN_KEYS } from "@retorika/schema";
import { describe, expect, it } from "vitest";
import {
  actionEntry,
  headerDrawn,
  headerPlaces,
  headerSettings,
  LOGO_HEIGHTS,
  logoDrawnPx,
  minimalHeaderDrawn,
  RAIL_FOLD_WIDTH,
  RAIL_WIDTH,
  TWO_RAILS_FOLD_WIDTH,
} from "../src/header.ts";
import {
  BAR_MEASURE,
  buildCss,
  GLASS_BACKGROUNDS,
  GLASS_MIX,
  type HeaderWidths,
  headerWidths,
  render,
} from "../src/index.ts";
import { loadCorpus } from "./corpus.ts";

/**
 * The header is the owner's (ADR 0057): what `header.ts` draws from the document's `header` and the
 * two menus. `menu.test.ts` holds the lists; this file holds the bar — its defaults, its three
 * layouts, the brand, the button, the skip link, and the one rule that keeps a published site from
 * changing face: **a document with no `header` draws what it drew before the object existed.**
 */

// Placeholders, except the lengths the header's own estimate reads (`headerWidths`, sprint 34 día 2):
// a theme stores `size.*` in rem and `space.*` in px, and the estimate refuses anything else.
const theme = {
  ...(Object.fromEntries(TOKEN_KEYS.map((key) => [key, `value-${key}`])) as Theme),
  "size.body": "1rem",
  // The name's two other sizes (ADR 0069), which the estimate reads when the brand is given one.
  "size.subheading": "1.5rem",
  "size.heading": "2.5rem",
  // A shipped family, so the fold's numbers below are the table's and not a platform's fallback.
  "font.heading": "Inter, sans-serif",
  "font.body": "Inter, sans-serif",
  "space.xs": "4px",
  "space.sm": "8px",
  "space.md": "16px",
  "space.lg": "24px",
  "space.xl": "48px",
} as Theme;

function section(id: string, catalogId: string, title: string): Section {
  return {
    id,
    preset: { catalogId, variantId: catalogId === "cover" ? "image-right" : "stacked" },
    source: "catalog",
    layout: null,
    content: [
      {
        id: `el-${id}`,
        role: "heading",
        hidden: false,
        slot: "headline",
        value: { kind: "text", text: title },
      },
    ],
  };
}

/** A home page of a cover and `n` headed sections, plus the pages given. */
function site(
  n: number,
  pages: { id: string; slug: string; title: string }[] = [],
  header?: RetorikaDocument["header"],
): RetorikaDocument {
  const kinds = ["services", "location", "contact", "prices", "gallery"];
  return {
    schemaVersion: "1.15.0",
    id: "doc-cabecera",
    siteName: "Taberna Santo Domingo",
    theme,
    collections: [],
    ...(header === undefined ? {} : { header }),
    pages: [
      {
        id: "home",
        slug: "index",
        title: "Taberna Santo Domingo",
        sections: [
          section("sec-cover", "cover", "Taberna"),
          ...pages.map((page) =>
            teaserSection(`sec-avance-${page.id}`, `./${page.slug}.html`, "Ver más"),
          ),
          ...kinds.slice(0, n).map((kind) => section(`sec-${kind}`, kind, `Sobre ${kind}`)),
        ],
      },
      ...pages.map((page) => ({
        ...page,
        sections: [section(`sec-${page.slug}`, "prices", page.title)],
      })),
    ],
  };
}

function draw(doc: RetorikaDocument, pageId?: string): Document {
  const html = render(doc, "html", pageId === undefined ? {} : { pageId }).html;
  return new DOMParser().parseFromString(html, "text/html");
}

const texts = (nodes: Iterable<Element>) => [...nodes].map((el) => el.textContent?.trim());

describe("a document with no header draws what it always drew", () => {
  it("draws nothing above <main> for a one-page site under the threshold, and no header CSS", () => {
    const doc = site(2);
    expect(headerDrawn(doc)).toBe(false);
    const page = draw(doc);
    expect(page.querySelector("header")).toBeNull();
    expect(page.querySelector(".rb-skip")).toBeNull();
    expect(page.body.firstElementChild?.tagName).toBe("MAIN");
    expect(render(doc, "html").css).not.toContain(".rb-header");
    expect(render(doc, "html").css).not.toContain(".rb-nav");
  });

  it("draws the two menus, and nothing else, once the threshold is met", () => {
    const doc = site(3);
    const page = draw(doc);
    expect(page.querySelector("header.rb-header")).not.toBeNull();
    expect(page.querySelector(".rb-brand")).toBeNull();
    expect(page.querySelector(".rb-nav-action")).toBeNull();
    expect(texts(page.querySelectorAll(".rb-nav-wide nav[aria-label=Secciones] a"))).toEqual([
      "Servicios",
      "Dónde estamos",
      "Contacto",
    ]);
    const settings = headerSettings(doc);
    expect(settings).toMatchObject({
      pagesShown: true,
      sectionsShown: true,
      pagesPosition: "bar",
      sectionsPosition: "bar",
      sectionsMobile: "row",
      brandWithPages: false,
      layout: "brand-left",
      brandName: false,
      hairline: true,
      sticky: false,
      background: "surface",
    });
  });
});

describe("every page but the first has a way back (ADR 0088)", () => {
  const silenced = { sections: { shown: false }, pages: { shown: false } } as const;

  it("draws the minimal bar on a later page of a site whose owner silenced every menu", () => {
    // Not a page per entry: the rule is every page after the first, which is the ADR's own title.
    const doc = site(3, [{ id: "p2", slug: "carta", title: "La carta" }], silenced);
    expect(headerDrawn(doc)).toBe(false);
    expect(minimalHeaderDrawn(doc)).toBe(true);
    expect(draw(doc).querySelector("header")).toBeNull();
    const later = draw(doc, "p2");
    const bar = later.querySelector("header.rb-header[data-minimal]");
    expect(later.body.firstElementChild).toBe(bar);
    expect([...(bar?.children ?? [])].map((el) => el.outerHTML.replace(/\s+/g, " "))).toEqual([
      '<a class="rb-brand" href="./index.html"> <span class="rb-brand-name"> Taberna Santo Domingo </span> </a>',
    ]);
    expect(later.querySelector(".rb-skip")).toBeNull();
  });

  it("draws it on no one-page site, and never beside a header", () => {
    expect(minimalHeaderDrawn(site(2))).toBe(false);
    const drawn = site(3, [{ id: "p2", slug: "carta", title: "La carta" }]);
    expect(headerDrawn(drawn)).toBe(true);
    expect(minimalHeaderDrawn(drawn)).toBe(false);
    expect(draw(drawn, "p2").querySelector("[data-minimal]")).toBeNull();
  });

  it("writes the bar's and the brand's rules and the phone's close-set bar, and nothing of a menu", () => {
    const { css } = render(
      site(3, [{ id: "p2", slug: "carta", title: "La carta" }], silenced),
      "html",
    );
    expect(css).toContain(".rb-header { position: relative; z-index: 1; display: flex;");
    expect(css).toContain(".rb-brand { display: flex; align-items: center;");
    expect(css).toContain(
      "@media (max-width: 720px) {\n  .rb-header { gap: var(--space-sm); padding: var(--space-sm) var(--space-lg); }\n}",
    );
    for (const absent of [".rb-skip", ".rb-nav", ".rb-logo", "--rb-bar-h"]) {
      expect(css).not.toContain(absent);
    }
  });

  it("gives «Menú» its 24 px only on a site that folds pages somewhere", () => {
    const rule = ".rb-nav-narrow > summary { min-height: 24px;";
    // The sections' menu alone, on one page: a header, and no «Menú» anywhere.
    const sectionsOnly = site(3);
    expect(draw(sectionsOnly).querySelector(".rb-nav-narrow")).toBeNull();
    expect(render(sectionsOnly, "html").css).not.toContain(rule);
    const withPages = site(3, [{ id: "p2", slug: "carta", title: "La carta" }]);
    expect(draw(withPages).querySelector(".rb-nav-narrow")).not.toBeNull();
    expect(render(withPages, "html").css).toContain(rule);
  });
});

describe("the skip link and the main landmark", () => {
  it("is the first node of the body and points at <main>'s id", () => {
    const page = draw(site(3));
    const first = page.body.firstElementChild;
    expect(first?.className).toBe("rb-skip");
    expect(first?.getAttribute("href")).toBe("#rb-main");
    expect(first?.textContent?.trim()).toBe("Saltar al contenido");
    expect(page.querySelector("main")?.id).toBe("rb-main");
    expect(first?.nextElementSibling?.tagName).toBe("HEADER");
  });

  it("gives <main> its id even where no header is drawn, so the id is a rule and not an exception", () => {
    expect(draw(site(1)).querySelector("main")?.id).toBe("rb-main");
  });

  it("is on screen only when focused: the stylesheet moves it, never hides it from the tree", () => {
    const { css } = render(site(3), "html");
    expect(css).toContain(".rb-skip { position: absolute; left: var(--space-md); top: -100px;");
    expect(css).toContain(".rb-skip:focus-visible { top: var(--space-md); }");
    expect(css).not.toContain(".rb-skip { display: none");
  });
});

describe("the owner's word on each menu", () => {
  it("draws the sections below the threshold when the owner said «siempre»", () => {
    const doc = site(2, [], { sections: { shown: true } });
    expect(headerDrawn(doc)).toBe(true);
    expect(texts(draw(doc).querySelectorAll(".rb-nav-wide a"))).toEqual([
      "Servicios",
      "Dónde estamos",
    ]);
  });

  it("draws no menu above the threshold when the owner said «nunca», and then no header at all", () => {
    const doc = site(4, [], { sections: { shown: false }, pages: { shown: false } });
    expect(headerDrawn(doc)).toBe(false);
    expect(draw(doc).querySelector("header")).toBeNull();
  });

  it("silences one menu and keeps the other", () => {
    const doc = site(3, [{ id: "p2", slug: "carta", title: "La carta" }], {
      pages: { shown: false },
    });
    const page = draw(doc);
    expect(page.querySelector('nav[aria-label="Páginas"]')).toBeNull();
    expect(page.querySelector("details")).toBeNull();
    expect(page.querySelector('.rb-nav-wide nav[aria-label="Secciones"]')).not.toBeNull();
  });

  it("emits no nav for a menu the owner wants but that has nothing to hold", () => {
    // One page, «siempre» for the pages: there is no other page to offer, so no landmark is announced
    // for an empty strip (ADR 0043 §5's first bound, kept).
    const doc = site(3, [], { pages: { shown: true } });
    expect(draw(doc).querySelector('nav[aria-label="Páginas"]')).toBeNull();
  });
});

describe("the brand", () => {
  it("is a span on the home page and a link home everywhere else", () => {
    const doc = site(3, [{ id: "p2", slug: "carta", title: "La carta" }], {
      brand: { name: true },
    });
    const home = draw(doc).querySelector(".rb-brand");
    expect(home?.tagName).toBe("SPAN");
    expect(home?.textContent?.trim()).toBe("Taberna Santo Domingo");
    const away = draw(doc, "p2").querySelector(".rb-brand");
    expect(away?.tagName).toBe("A");
    expect(away?.getAttribute("href")).toBe("./index.html");
  });

  it("derives the logo's alt from the site name, and empties it when the name is written beside it", () => {
    const logo = { src: "assets/logo.png" };
    const alone = draw(site(3, [], { brand: { logo } })).querySelector("img.rb-logo");
    expect(alone?.getAttribute("alt")).toBe("Taberna Santo Domingo");
    expect(alone?.getAttribute("height")).toBe("40");
    const beside = draw(site(3, [], { brand: { logo, name: true } })).querySelector("img.rb-logo");
    expect(beside?.getAttribute("alt")).toBe("");
    // Renaming the business renames the alt, because nothing stored it.
    const renamed = { ...site(3, [], { brand: { logo } }), siteName: "Casa Trufa" };
    expect(draw(renamed).querySelector("img.rb-logo")?.getAttribute("alt")).toBe("Casa Trufa");
  });

  it("gives the logo its kept size as width and height, and only its height when it has none", () => {
    // Sprint 30 día 7: with both attributes the browser has the logo's ratio before its bytes, so
    // the name beside it is laid out where it stays (`.rb-logo` still draws it 40px tall).
    const sized = { src: "assets/logo.png", width: 512, height: 205 };
    const img = draw(site(3, [], { brand: { logo: sized, name: true } })).querySelector(
      "img.rb-logo",
    );
    expect(img?.getAttribute("width")).toBe("512");
    expect(img?.getAttribute("height")).toBe("205");
    // A logo kept before the size was stored publishes as día 5 did.
    const unsized = { src: "assets/logo.png" };
    const old = draw(site(3, [], { brand: { logo: unsized, name: true } })).querySelector(
      "img.rb-logo",
    );
    expect(old?.hasAttribute("width")).toBe(false);
    expect(old?.getAttribute("height")).toBe("40");
    // …and at the owner's size, the height the stylesheet draws it at (ADR 0069), so the two agree.
    const large = draw(
      site(3, [], { brand: { logo: unsized, name: true, logoSize: "lg" } }),
    ).querySelector("img.rb-logo");
    expect(large?.getAttribute("height")).toBe(String(LOGO_HEIGHTS.lg));
  });

  /**
   * **The brand's size and place** (ADR 0069 and 0070, sprint 35 día 4): three owner's words, each
   * an attribute the bar carries only when it is the owner's and not the default — a saved site's
   * markup is byte for byte what it was — and rules in the sheet whatever the document says, so the
   * editor can preview a word the document does not carry yet (David's adjustment 3).
   */
  describe("the brand's size and place", () => {
    const LOGO = { src: "assets/logo.png", width: 96, height: 96 };
    const PAGES = [{ id: "p2", slug: "carta", title: "La carta" }];
    const bar = (brand: NonNullable<RetorikaDocument["header"]>["brand"], layout?: "stacked") =>
      draw(site(3, PAGES, { brand, ...(layout ? { layout } : {}) })).querySelector(
        "header.rb-header",
      );

    it("writes no attribute for the defaults, and the owner's word when there is one", () => {
      const plain = bar({ name: true, logo: LOGO });
      for (const attribute of ["data-logo-size", "data-name-size", "data-brand-place"]) {
        expect(plain?.hasAttribute(attribute), attribute).toBe(false);
      }
      // «md», «body» and the layout's own place are the defaults, written as words or not at all.
      const explicit = bar({
        name: true,
        logo: LOGO,
        logoSize: "md",
        nameSize: "body",
        place: "start",
      });
      expect(explicit?.hasAttribute("data-logo-size")).toBe(false);
      expect(explicit?.hasAttribute("data-name-size")).toBe(false);
      expect(explicit?.getAttribute("data-brand-place")).toBe("start");
      const own = bar({
        name: true,
        logo: LOGO,
        logoSize: "lg",
        nameSize: "heading",
        place: "end",
      });
      expect(own?.getAttribute("data-logo-size")).toBe("lg");
      expect(own?.getAttribute("data-name-size")).toBe("heading");
      expect(own?.getAttribute("data-brand-place")).toBe("end");
    });

    it("keeps the rules in the sheet whatever the document carries, and a bar without the words matches none", () => {
      const { css } = render(site(3, PAGES, { brand: { name: true } }), "html");
      expect(css).toContain(
        `.rb-header[data-logo-size=lg] .rb-logo { height: ${LOGO_HEIGHTS.lg}px; }`,
      );
      expect(css).toContain(
        ".rb-header[data-name-size=heading] .rb-brand { font-size: var(--size-heading); }",
      );
      // The one rule the logo's height comes from without a word: 40 px, as it always was.
      expect(css).toContain(".rb-logo { height: 40px; width: auto; flex: none; }");
      expect(css).not.toMatch(/^\.rb-logo \{ height: (?!40px)/m);
      // The canvas's sheet carries them too: the preview writes the attribute before the document has it.
      expect(buildCss(site(3, PAGES, { brand: { name: true } }), "dom")).toContain(
        "[data-logo-size=lg]",
      );
    });

    it("puts the pages' menu bare before the brand for «en medio» on a one-line bar, and nowhere else", () => {
      const centred = bar({ name: true, logo: LOGO, place: "center" });
      const order = [...(centred?.children ?? [])].map((el) => el.className.split(" ")[0]);
      // The pages bare, the brand, then the strip with the sections alone.
      expect(order.slice(0, 3)).toEqual(["rb-nav", "rb-brand", "rb-nav-wide"]);
      expect(centred?.querySelector(".rb-nav-wide > [data-part=pagesLinks]")).toBeNull();
      expect(centred?.querySelector(".rb-nav-wide > [data-part=sectionsLinks]")).not.toBeNull();
      expect(centred?.querySelector(":scope > .rb-nav")?.getAttribute("data-part")).toBe(
        "pagesLinks",
      );
      // Stacked: the brand has its own line, so the pages stay in the strip.
      const stacked = bar({ name: true, logo: LOGO, place: "center" }, "stacked");
      expect(
        stacked?.querySelector(":scope > .rb-nav-wide > [data-part=pagesLinks]"),
      ).not.toBeNull();
      // At the end: the order is the document's, and the stylesheet's `order` moves the brand.
      const atEnd = bar({ name: true, logo: LOGO, place: "end" });
      expect([...(atEnd?.children ?? [])][0]?.className).toContain("rb-brand");
    });

    it("derives the absent place from the layout: the start, or the centre of the stacked brand's line", () => {
      expect(headerSettings(site(3, PAGES, { brand: { name: true } })).brandPlace).toBe("start");
      expect(
        headerSettings(site(3, PAGES, { brand: { name: true }, layout: "stacked" })).brandPlace,
      ).toBe("center");
      expect(
        headerSettings(site(3, PAGES, { brand: { name: true, place: "end" }, layout: "stacked" }))
          .brandPlace,
      ).toBe("end");
    });
  });

  it("draws a header for the brand alone, under the threshold", () => {
    const doc = site(1, [], { brand: { name: true } });
    expect(headerDrawn(doc)).toBe(true);
    const page = draw(doc);
    expect(page.querySelector("header .rb-brand")).not.toBeNull();
    expect(page.querySelector("nav")).toBeNull();
  });

  it("is never a heading, so the page's outline is untouched", () => {
    const page = draw(site(3, [], { brand: { name: true } }));
    expect(page.querySelector("header :is(h1,h2,h3,h4,h5,h6)")).toBeNull();
  });
});

describe("the button", () => {
  const withButton = (header: RetorikaDocument["header"]) =>
    site(3, [{ id: "p2", slug: "carta", title: "La carta" }], header);

  it("takes a section's words and a local anchor on its own page", () => {
    const doc = withButton({ action: { kind: "section", sectionId: "sec-contact" } });
    expect(actionEntry(doc, doc.pages[0] as NonNullable<(typeof doc.pages)[0]>)).toEqual({
      label: "Contacto",
      href: "#sec-contact",
      sectionId: "sec-contact",
    });
    const button = draw(doc).querySelector("a.rb-nav-action");
    expect(button?.getAttribute("href")).toBe("#sec-contact");
    expect(button?.textContent?.trim()).toBe("Contacto");
  });

  it("links into the page that holds its section from every other page", () => {
    const doc = withButton({ action: { kind: "section", sectionId: "sec-contact" } });
    expect(draw(doc, "p2").querySelector("a.rb-nav-action")?.getAttribute("href")).toBe(
      "./index.html#sec-contact",
    );
  });

  it("takes a page's words and its file", () => {
    const doc = withButton({ action: { kind: "page", pageId: "p2" } });
    expect(draw(doc).querySelector("a.rb-nav-action")?.getAttribute("href")).toBe("./carta.html");
    expect(draw(doc).querySelector("a.rb-nav-action")?.textContent?.trim()).toBe("La carta");
  });

  it("prefers the destination's own label", () => {
    const doc = withButton({ action: { kind: "section", sectionId: "sec-contact" } });
    const labelled = {
      ...doc,
      pages: doc.pages.map((page) => ({
        ...page,
        sections: page.sections.map((s) =>
          s.id === "sec-contact" ? { ...s, menuLabel: "Reservar" } : s,
        ),
      })),
    };
    expect(draw(labelled).querySelector("a.rb-nav-action")?.textContent?.trim()).toBe("Reservar");
  });

  it("takes its destination out of the menu: one destination, one place", () => {
    const atSection = withButton({ action: { kind: "section", sectionId: "sec-contact" } });
    expect(
      texts(draw(atSection).querySelectorAll('.rb-nav-wide nav[aria-label="Secciones"] a')),
    ).toEqual(["Servicios", "Dónde estamos"]);
    const atPage = withButton({ action: { kind: "page", pageId: "p2" } });
    expect(draw(atPage).querySelector('nav[aria-label="Páginas"]')).toBeNull();
    expect(draw(atPage).querySelector("details")).toBeNull();
  });

  it("draws a header for the button alone, under the threshold", () => {
    const doc = site(1, [], { action: { kind: "section", sectionId: "sec-services" } });
    expect(headerDrawn(doc)).toBe(true);
    expect(draw(doc).querySelector("header a.rb-nav-action")).not.toBeNull();
  });
});

describe("the three layouts and the sections' row", () => {
  it("writes the layout on the header for the stylesheet to read", () => {
    for (const layout of ["brand-left", "centered", "stacked"] as const) {
      const page = draw(site(3, [], { layout }));
      expect(page.querySelector("header")?.getAttribute("data-layout")).toBe(layout);
    }
    const { css } = render(site(3), "html");
    expect(css).toContain(".rb-header[data-layout=centered] { justify-content: center; }");
    expect(css).toContain(
      ".rb-header[data-layout=stacked] .rb-brand { flex-basis: 100%; justify-content: center; }",
    );
  });

  it("keeps the sections in the bar and gives the phone a row, by default", () => {
    const page = draw(site(3));
    expect(page.querySelector("header")?.getAttribute("data-sections")).toBe("bar");
    expect(page.querySelector("header")?.getAttribute("data-pages")).toBe("bar");
    expect(page.querySelector('.rb-nav-wide nav[aria-label="Secciones"]')).not.toBeNull();
    expect(page.querySelector("nav.rb-nav-row")?.getAttribute("data-mobile")).toBe("row");
  });

  it("takes the sections out of the bar when they have a row of their own", () => {
    const page = draw(
      site(3, [{ id: "p2", slug: "carta", title: "La carta" }], {
        sections: { position: "row" },
      }),
    );
    expect(page.querySelector("header")?.getAttribute("data-sections")).toBe("row");
    expect(page.querySelector('.rb-nav-wide nav[aria-label="Secciones"]')).toBeNull();
    expect(texts(page.querySelectorAll("nav.rb-nav-row a"))).toEqual([
      "Servicios",
      "Dónde estamos",
      "Contacto",
    ]);
  });

  it("draws no row at all when the sections share the bar and the phone hides them", () => {
    const page = draw(site(3, [], { sections: { mobile: "hidden" } }));
    expect(page.querySelector("nav.rb-nav-row")).toBeNull();
    expect(page.querySelector('.rb-nav-wide nav[aria-label="Secciones"]')).not.toBeNull();
  });

  it("marks a row the phone hides, when the row is the owner's at every other width", () => {
    const page = draw(site(3, [], { sections: { position: "row", mobile: "hidden" } }));
    expect(page.querySelector("nav.rb-nav-row")?.getAttribute("data-mobile")).toBe("hidden");
    // And a row that stands at every width still carries the phone's choice of «Ir a…», where the
    // row would have been announced beside the disclosure (sprint 32 día 1, found at 320).
    expect(render(site(3), "html").css).toContain(
      "  .rb-header[data-sections] .rb-nav-row:is([data-mobile=hidden], [data-mobile=fold]) { display: none; }",
    );
  });
});

describe("determinism and the two targets", () => {
  it("renders the same bytes twice", () => {
    const doc = site(3, [{ id: "p2", slug: "carta", title: "La carta" }], {
      brand: { name: true },
      action: { kind: "page", pageId: "p2" },
      layout: "stacked",
      sections: { position: "row" },
    });
    expect(render(doc, "html").html).toBe(render(doc, "html").html);
  });

  it("puts the same header in the dom target", () => {
    const doc = site(3, [], { brand: { name: true } });
    const fragment = render(doc, "dom");
    expect(fragment.firstElementChild?.className).toBe("rb-skip");
    expect(fragment.querySelector("header .rb-brand-name")?.textContent).toBe(
      "Taberna Santo Domingo",
    );
    expect(fragment.querySelector("main")?.id).toBe("rb-main");
  });
});

/**
 * **The look** (sprint 30 día 2): each option a data attribute the stylesheet reads, each value a
 * token, and the pairs the schemes write proved in `packages/tokens/test/contrast.test.ts`.
 */
describe("the look, as attributes and rules", () => {
  const header = (doc: RetorikaDocument) => draw(doc).querySelector("header");
  const css = (doc: RetorikaDocument) => render(doc, "html").css;

  it("writes the defaults: surface, links at the far side of a left brand, medium gap, body size", () => {
    const h = header(site(3));
    expect(h?.getAttribute("data-bg")).toBe("surface");
    expect(h?.getAttribute("data-align")).toBe("end");
    expect(h?.getAttribute("data-gap")).toBe("md");
    expect(h?.getAttribute("data-size")).toBe("body");
    for (const absent of ["data-uppercase", "data-hover", "data-sticky", "data-hairline"]) {
      expect(h?.hasAttribute(absent), absent).toBe(false);
    }
    // A centred or stacked bar centres its links unless told otherwise.
    expect(header(site(3, [], { layout: "centered" }))?.getAttribute("data-align")).toBe("center");
    expect(
      header(site(3, [], { layout: "stacked", look: { align: "end" } }))?.getAttribute(
        "data-align",
      ),
    ).toBe("end");
  });

  it("writes every option the owner chose", () => {
    const h = header(
      site(3, [], {
        sticky: true,
        hairline: false,
        look: {
          background: "ink",
          align: "start",
          gap: "lg",
          uppercase: true,
          hoverUnderline: true,
          size: "small",
        },
      }),
    );
    expect(h?.getAttribute("data-bg")).toBe("ink");
    expect(h?.getAttribute("data-align")).toBe("start");
    expect(h?.getAttribute("data-gap")).toBe("lg");
    expect(h?.getAttribute("data-size")).toBe("small");
    expect(h?.getAttribute("data-hairline")).toBe("none");
    for (const present of ["data-uppercase", "data-hover", "data-sticky"]) {
      expect(h?.hasAttribute(present), present).toBe(true);
    }
  });

  it("writes the coloured schemes in surface, with the button inverted", () => {
    const sheet = css(site(3));
    for (const bg of ["primary", "secondary", "ink"]) {
      expect(sheet).toContain(
        `.rb-header[data-bg=${bg}] { background: var(--color-${bg}); border-bottom: 0; }`,
      );
    }
    expect(sheet).toContain(
      ".rb-header:is([data-bg=primary], [data-bg=secondary], [data-bg=ink])\n  :is(.rb-brand, .rb-nav a, .rb-nav-narrow > summary) { color: var(--color-surface); }",
    );
    expect(sheet).toContain(
      ".rb-header:is([data-bg=primary], [data-bg=secondary], [data-bg=ink]) .rb-nav-action {\n  background: var(--color-surface); color: var(--color-primary); }",
    );
    // Never `ink` on `secondary`: measured 1.23 in dark-slate and refused.
    expect(sheet).not.toMatch(/data-bg=secondary\][^\n]*color: var\(--color-ink\)/);
  });

  it("lays a transparent bar over the cover and opens room under it (adjustment 1a)", () => {
    const sheet = css(site(3));
    expect(sheet).toContain(
      ".rb-header[data-bg=transparent] { position: absolute; left: 0; right: 0; top: 0; z-index: 2;",
    );
    // **The cover reads the estimate, never the measure** (David's adjustment 7 of sprint 32): the
    // measure drops when a fixed bar condenses, and room that followed it would pull the headline up.
    expect(sheet).toContain(
      ".rb-header[data-bg=transparent] + main > .rb-section:first-child {\n  padding-top: calc(var(--space-xl) + var(--rb-bar-h)); }",
    );
    expect(sheet).not.toContain(
      "first-child {\n  padding-top: calc(var(--space-xl) + var(--rb-header-h))",
    );
    // The estimate itself, by the bar's form: «the bar's estimate» below.
    expect(sheet).toMatch(
      /html \{ --rb-bar-h: calc\([^\n]*\);\n {2}--rb-header-h: var\(--rb-bar-h\); \}/,
    );
  });

  it("fixes the bar with sticky, and every section makes room for it when an anchor lands", () => {
    const sheet = css(site(3));
    expect(sheet).toContain(".rb-header[data-sticky] { position: sticky; top: 0; z-index: 2; }");
    expect(sheet).toContain(
      ".rb-header[data-sticky] ~ main [data-section] { scroll-margin-top: var(--rb-header-h); }",
    );
    expect(sheet).toContain(
      ".rb-header[data-sticky][data-scrolled] { box-shadow: 0 1px 0 color-mix(in srgb, var(--color-ink) 10%, transparent),",
    );
  });

  it("condenses a fixed bar once scrolled without changing its outer box (sprint 32, adjustment 1)", () => {
    // The padding it gives up goes to the margin under it, so the page does not move 16 px on the
    // first scroll; only above the phone, whose bar already has the small padding.
    const sheet = css(site(3));
    expect(sheet).toContain(
      "@media (min-width: 721px) {\n  .rb-header[data-sticky][data-scrolled] { padding-block: var(--space-sm);\n    margin-bottom: calc(2 * (var(--space-md) - var(--space-sm))); }\n}",
    );
  });

  it("turns a scrolled fixed bar to glass on surface, transparent and ink, and on no coloured scheme (ADR 0063)", () => {
    const sheet = css(site(3));
    const pct = `${Math.round(GLASS_MIX * 100)}%`;
    expect(pct).toBe("88%");
    const glass = sheet.slice(sheet.indexOf("@supports (backdrop-filter: blur(1px))"));
    expect(glass).toContain(
      `  .rb-header[data-sticky][data-scrolled]:is([data-bg=surface], [data-bg=transparent]) {\n    background: color-mix(in srgb, var(--color-surface) ${pct}, transparent);`,
    );
    expect(glass).toContain(
      `  .rb-header[data-sticky][data-scrolled][data-bg=ink] {\n    background: color-mix(in srgb, var(--color-ink) ${pct}, transparent);`,
    );
    for (const bg of ["primary", "secondary"]) {
      expect(sheet).not.toMatch(new RegExp(`color-mix\\(in srgb, var\\(--color-${bg}\\) ${pct}`));
    }
    // Every blur is inside the `@supports`, and the glass comes after the transparent bar's own
    // scrolled rule, which it has to win over at equal weight.
    expect(sheet.match(/backdrop-filter: blur\(12px\)/g)).toHaveLength(4);
    expect(sheet.indexOf("@supports (backdrop-filter")).toBeGreaterThan(
      sheet.indexOf(".rb-header[data-sticky][data-bg=transparent][data-scrolled] {"),
    );
    expect(Object.keys(GLASS_BACKGROUNDS)).toEqual(["surface", "ink"]);
  });

  it("writes the primary on no word of a surface bar: entries and brand in ink, the primary under them (ADR 0063)", () => {
    const sheet = css(site(3));
    expect(sheet).toContain(
      ".rb-nav a { color: var(--color-ink); font-family: var(--font-body); font-size: var(--size-body);",
    );
    expect(sheet).toContain(
      "  max-width: 100%; color: var(--color-ink); font-family: var(--font-heading);",
    );
    expect(sheet).toContain(
      "  color: var(--color-ink); font-family: var(--font-heading);\n  font-size: var(--size-body); cursor: pointer; list-style: none; }",
    );
    expect(sheet).toContain(
      ".rb-nav a[aria-current] { text-decoration-color: var(--color-primary); }",
    );
    expect(sheet).not.toMatch(/\.rb-nav a \{ color: var\(--color-primary\)/);
    // The ruled line between the two menus went with the look.
    expect(sheet).not.toContain(".rb-nav + .rb-nav { padding-left");
    // One hairline everywhere, a tenth of the ink.
    expect(sheet).toContain(
      "  background: var(--color-surface); border-bottom: 1px solid color-mix(in srgb, var(--color-ink) 10%, transparent); line-height: 1.3; }",
    );
    expect(sheet).not.toContain("border-bottom: 1px solid var(--color-muted)");
  });

  it("slides one indicator per strip with anchor positioning, inside @supports, and never in a rail or a disclosure", () => {
    const sheet = css(site(3));
    const at = sheet.indexOf("@supports (anchor-name: --rb-x) {");
    expect(at).toBeGreaterThan(0);
    const block = sheet.slice(at, sheet.indexOf("\n}\n", at));
    expect(block).toContain(
      ":is(.rb-nav-wide, .rb-header) > .rb-nav[data-part=pagesLinks] a[aria-current] { anchor-name: --rb-current-pages; }",
    );
    expect(block).toContain(
      ":is(.rb-nav-wide, .rb-header) > .rb-nav[data-part=sectionsLinks] a[aria-current] { anchor-name: --rb-current-sections; }",
    );
    // **Not a word of it for the canvas** (sprint 32 día 1, bisected over eight runs): the presence
    // of an anchor function in the frame's sheet, matched or not, broke Chromium's scroll anchoring
    // in the editor, and the section being edited moved 29 px when a panel closed.
    const canvas = buildCss(site(3), "dom");
    expect(canvas).not.toMatch(
      /anchor-name|position-anchor|anchor\(|anchor-size\(|@supports \(anchor/,
    );
    // And the two sheets differ in that block and in the page's motion alone (`motion.test.ts`).
    expect(block).toContain("left: anchor(left); width: anchor-size(width);");
    expect(block).toContain(":not(:has(a[aria-current]))::after { display: none; }");
    // Every anchor word of the sheet is inside that one block.
    const outside = sheet.slice(0, at) + sheet.slice(at + block.length);
    expect(outside).not.toMatch(/anchor-name|position-anchor|anchor\(|anchor-size\(/);
    // The button is a pill, in the heading letter, that lifts only under a pointer that can hover.
    expect(sheet).toContain("font-size: var(--size-body); font-weight: 700; border-radius: 999px;");
    expect(sheet).toContain(
      "@media (hover: hover) {\n  .rb-nav-action:hover { transform: translateY(-1px); box-shadow: 0 8px 24px -16px var(--color-ink); }\n}",
    );
  });

  it("never fixes a transparent bar without the script's mark, and turns it to surface once scrolled (adjustment 1b)", () => {
    const sheet = css(site(3));
    expect(sheet).toContain(".rb-header[data-sticky][data-bg=transparent] { position: absolute; }");
    expect(sheet).toContain(
      "html[data-rb-js] .rb-header[data-sticky][data-bg=transparent] { position: fixed; }",
    );
    expect(sheet).toContain(
      ".rb-header[data-sticky][data-bg=transparent][data-scrolled] { background: var(--color-surface);\n  border-bottom: 1px solid color-mix(in srgb, var(--color-ink) 10%, transparent); }",
    );
  });

  it("scrolls smoothly only for somebody who has not asked for less motion", () => {
    const sheet = css(site(3));
    expect(sheet).toContain(
      "@media (prefers-reduced-motion: no-preference) {\n  html { scroll-behavior: smooth; }",
    );
    expect(sheet.match(/scroll-behavior/g)).toHaveLength(1);
  });

  it("keeps the rule under every entry, in no colour, so the current one can fade in (sprint 31 día 3)", () => {
    const sheet = css(site(3));
    expect(sheet).toContain(
      "  padding: var(--space-xs) 0; text-decoration: underline transparent; text-underline-offset: 6px;\n  text-decoration-thickness: 2px; }",
    );
    // The current entry's rule and the hover rule give the colour back — half of it on hover.
    expect(sheet).toContain(
      ".rb-nav a[aria-current] { text-decoration-color: var(--color-primary); }",
    );
    expect(sheet).toContain(
      ".rb-header[data-hover] .rb-nav a:hover, .rb-header[data-hover] .rb-nav a:focus-visible {\n  text-decoration-color: color-mix(in srgb, var(--color-primary) 50%, transparent); }",
    );
  });

  it("lets a fixed bar go on a phone that shows the sections' row, and says so on the header", () => {
    const withRow = header(site(3, [], { sticky: true }));
    expect(withRow?.hasAttribute("data-phone-row")).toBe(true);
    const hidden = header(site(3, [], { sticky: true, sections: { mobile: "hidden" } }));
    expect(hidden?.hasAttribute("data-phone-row")).toBe(false);
    // Into the flow, never `static`, which took the phone's sheet's box with it; a transparent bar
    // over the cover, weighed over the script's `fixed` (sprint 33 día 3).
    expect(css(site(3))).toContain(
      "  .rb-header[data-sticky][data-phone-row] { position: relative; }\n" +
        "  html .rb-header[data-layout][data-sticky][data-phone-row][data-bg=transparent] { position: absolute; }",
    );
  });

  it("marks each part, so a rule of the owner's own can reach it", () => {
    const page = draw(
      site(3, [{ id: "p2", slug: "carta", title: "La carta" }], {
        brand: { name: true },
        action: { kind: "section", sectionId: "sec-contact" },
      }),
    );
    expect(page.querySelector(".rb-brand")?.getAttribute("data-part")).toBe("brand");
    expect(page.querySelector(".rb-nav-action")?.getAttribute("data-part")).toBe("action");
    expect(page.querySelector('nav[aria-label="Páginas"]')?.getAttribute("data-part")).toBe(
      "pagesLinks",
    );
    expect(page.querySelector('nav[aria-label="Secciones"]')?.getAttribute("data-part")).toBe(
      "sectionsLinks",
    );
  });
});

describe("rule 6 on the header's parts", () => {
  it("emits a reference as var() and an exact value literally, part by part, after every scheme rule", () => {
    const doc = site(3, [], {
      brand: { name: true },
      style: {
        bar: { color: { exact: "#123456", exception: true }, padding: { ref: "space.lg" } },
        pagesLinks: { color: { ref: "color.ink" } },
        sectionsLinks: { fontSize: { exact: "14px", exception: true } },
        brand: { fontFamily: { ref: "font.body" } },
      },
    });
    const { css } = render(doc, "html");
    expect(css).toContain("/* rule 6: the header's own style */");
    // The bar reads `color` as its background.
    expect(css).toContain(
      // And once scrolled, over the glass (sprint 32 día 5).
      ".rb-header[data-layout][data-bg], .rb-header[data-layout][data-bg][data-scrolled] { background: #123456; padding: var(--space-lg); }",
    );
    expect(css).toContain(
      ".rb-header[data-layout] [data-part=brand] { font-family: var(--font-body); }",
    );
    expect(css).toContain(
      ".rb-header[data-layout] [data-part=pagesLinks] a[href] { color: var(--color-ink); }",
    );
    expect(css).toContain(
      ".rb-header[data-layout] [data-part=sectionsLinks] a[href] { font-size: 14px; }",
    );
    expect(css.indexOf("/* rule 6: the header's own style */")).toBeGreaterThan(
      css.indexOf("[data-bg=ink] { background"),
    );
    // Parts in HEADER_PARTS order: bar, brand, pagesLinks, sectionsLinks.
    const at = (part: string) =>
      css.indexOf(`[data-part=${part}]`, css.indexOf("/* rule 6: the header's"));
    expect(at("brand")).toBeLessThan(at("pagesLinks"));
    expect(at("pagesLinks")).toBeLessThan(at("sectionsLinks"));
  });

  it("emits nothing for a header with no style, and the same bytes twice", () => {
    expect(render(site(3), "html").css).not.toContain("the header's own style");
    const doc = site(3, [], { style: { action: { borderRadius: { ref: "radius.lg" } } } });
    expect(render(doc, "html").css).toBe(render(doc, "html").css);
  });
});

/**
 * **Each menu has its place** (ADR 0060, sprint 31 día 2). A menu placed `left` or `right` gets a copy
 * in a rail; the bar keeps every copy it had, because the bar is where a rail falls on a narrower
 * screen; which copy is seen is the stylesheet's `display: none`, measured in a real browser since día 3
 * (`a11y.browser.test.ts`, «each menu is announced once, from wherever it stands»).
 * What is pinned here is the markup and the rules: where each menu's copies land, when the brand
 * goes with the pages, when the bar has nothing left, and that a site without a rail carries none of
 * it.
 */
describe("each menu has its place (ADR 0060)", () => {
  const PAGES = [{ id: "p2", slug: "carta", title: "La carta" }];
  const placed = (header: RetorikaDocument["header"]) => site(3, PAGES, header);
  const railOf = (page: Document, side: string) =>
    page.querySelector(`header > .rb-rail[data-side="${side}"]`);
  const labelsIn = (root: Element | null) =>
    [...(root?.querySelectorAll(":scope > nav") ?? [])].map((nav) =>
      nav.getAttribute("aria-label"),
    );

  it("puts each menu's copy where its place says, for every pair of places", () => {
    for (const pages of ["bar", "left", "right"] as const) {
      for (const sections of ["bar", "row", "left", "right", "fold"] as const) {
        const where = `pages ${pages}, sections ${sections}`;
        const page = draw(placed({ pages: { position: pages }, sections: { position: sections } }));
        const header = page.querySelector("header");
        expect(header?.getAttribute("data-pages"), where).toBe(pages);
        expect(header?.getAttribute("data-sections"), where).toBe(sections);
        // The bar always keeps the pages, and the sections unless their place is a row of their own
        // or the disclosure — places of their own at every wide width.
        expect(labelsIn(page.querySelector(".rb-nav-wide")), where).toEqual(
          sections === "row" || sections === "fold" ? ["Páginas"] : ["Páginas", "Secciones"],
        );
        expect(page.querySelector("nav.rb-nav-row") !== null, where).toBe(true);
        expect(labelsIn(page.querySelector("header > details.rb-nav-fold")), where).toEqual(
          sections === "fold" ? ["Secciones"] : [],
        );
        // A rail per side that holds something, pages before sections when they share one.
        const sides = (["left", "right"] as const).filter(
          (side) => pages === side || sections === side,
        );
        expect(header?.getAttribute("data-rails") ?? null, where).toBe(
          sides.length === 0 ? null : sides.join(" "),
        );
        for (const side of ["left", "right"] as const) {
          const expected = [
            ...(pages === side ? ["Páginas"] : []),
            ...(sections === side ? ["Secciones"] : []),
          ];
          if (expected.length === 0) expect(railOf(page, side), where).toBeNull();
          else expect(labelsIn(railOf(page, side)), `${where}, ${side}`).toEqual(expected);
        }
      }
    }
  });

  it("keeps the rails inside the header, so the header is still the sibling `~ main` reads", () => {
    const page = draw(placed({ pages: { position: "left" }, sections: { position: "right" } }));
    expect(page.querySelectorAll("header > .rb-rail")).toHaveLength(2);
    expect(page.querySelector("header ~ main#rb-main")).not.toBeNull();
    // One banner holds the whole of the site's navigation.
    expect(page.querySelectorAll("header")).toHaveLength(1);
    expect(page.querySelectorAll("body > nav, main nav")).toHaveLength(0);
  });

  it("sends the brand and the button to the pages' rail, and keeps the bar's copies to fall back on", () => {
    const page = draw(
      placed({
        pages: { position: "left" },
        brandWithPages: true,
        brand: { name: true },
        // A section and not the one page: a page in the button leaves the pages menu (one
        // destination, one place), and an empty pages menu has no rail to take the brand to.
        action: { kind: "section", sectionId: "sec-contact" },
      }),
    );
    const header = page.querySelector("header");
    expect(header?.getAttribute("data-brand")).toBe("pages");
    const rail = railOf(page, "left");
    expect([...(rail?.children ?? [])].map((child) => child.className)).toEqual([
      "rb-brand",
      "rb-nav",
      "rb-nav-action",
    ]);
    expect(header?.querySelector(":scope > .rb-brand")).not.toBeNull();
    expect(header?.querySelector(":scope > .rb-nav-action")).not.toBeNull();
  });

  it("leaves the brand in the bar where the pages are not drawn in a rail", () => {
    for (const header of [
      { pages: { position: "bar" as const }, brandWithPages: true, brand: { name: true } },
      {
        pages: { position: "left" as const, shown: false },
        brandWithPages: true,
        brand: { name: true },
      },
    ]) {
      const page = draw(placed(header));
      expect(page.querySelector("header")?.hasAttribute("data-brand")).toBe(false);
      expect(page.querySelector(".rb-rail .rb-brand")).toBeNull();
    }
  });

  it("collapses the bar only when everything it would draw stands in a rail", () => {
    const bar = (header: RetorikaDocument["header"]) =>
      draw(placed(header)).querySelector("header")?.getAttribute("data-bar") ?? null;
    const everything = {
      pages: { position: "left" as const },
      sections: { position: "right" as const },
      brandWithPages: true,
      brand: { name: true },
    };
    expect(bar(everything)).toBe("none");
    // The sections in the bar, in a row, or the brand left behind: the bar still has words.
    expect(bar({ ...everything, sections: { position: "bar" } })).toBeNull();
    expect(bar({ ...everything, sections: { position: "row" } })).toBeNull();
    expect(bar({ ...everything, brandWithPages: false })).toBeNull();
    // And with nothing in a rail there is no collapsing at all.
    expect(bar({ brand: { name: true } })).toBeNull();
  });

  it("writes the rail's stylesheet only for a site that has one, from the widths that hold it", () => {
    const without = render(site(3), "html").css;
    expect(without).not.toContain(".rb-rail");
    expect(without).not.toContain("data-rails");
    const { css } = render(
      placed({ pages: { position: "left" }, sections: { position: "right" } }),
      "html",
    );
    expect(css).toContain(
      ".rb-rail { display: none; position: fixed; top: 0; bottom: 0; z-index: 2;",
    );
    expect(css).toContain(`width: ${RAIL_WIDTH}px;`);
    // Scrolls down when its entries outgrow the window, never across: a sideways scroller would
    // exempt every entry from the overflow walk.
    expect(css).toContain("overflow: hidden auto;");
    expect(css).toContain(
      `@media (min-width: ${RAIL_FOLD_WIDTH}px) {\n  .rb-rail { display: flex; }`,
    );
    expect(css).toContain(
      `  .rb-header[data-rails~=left], .rb-header[data-rails~=left] ~ main { margin-left: ${RAIL_WIDTH}px;\n    --rb-rail-l: ${RAIL_WIDTH}px; }`,
    );
    expect(css).toContain(
      `@media (min-width: ${RAIL_FOLD_WIDTH}px) and (max-width: ${TWO_RAILS_FOLD_WIDTH - 1}px) {`,
    );
    expect(css).toContain(`@media (min-width: ${TWO_RAILS_FOLD_WIDTH}px) {`);
    // The pages' copy hidden in the bar, the sections that follow it draw no line beside nothing.
    expect(css).toContain(
      "  .rb-header[data-pages=right] .rb-nav-wide > .rb-nav + .rb-nav { padding-left: 0; border-left: 0; }",
    );
    // A collapsed bar leaves no room for itself in an anchor's landing.
    expect(css).toContain(
      '  .rb-header[data-layout][data-bar=none]:not([data-rails="left right"])[data-sticky] ~ main [data-section] { scroll-margin-top: 0; }',
    );
    expect(RAIL_FOLD_WIDTH - RAIL_WIDTH).toBeGreaterThanOrEqual(768);
    expect(TWO_RAILS_FOLD_WIDTH - 2 * RAIL_WIDTH).toBeGreaterThanOrEqual(768);
  });

  it("tells the editor where the menus stand from the header it draws (sprint 31 día 5)", () => {
    for (const pages of ["bar", "left", "right"] as const) {
      for (const sections of ["bar", "row", "left", "right", "fold"] as const) {
        for (const brandWithPages of [false, true]) {
          const doc = placed({
            pages: { position: pages },
            sections: { position: sections },
            brandWithPages,
            brand: { name: true },
          });
          const home = doc.pages[0];
          if (!home) throw new Error("no home page");
          const header = draw(doc).querySelector("header");
          const where = `${pages}/${sections}/${brandWithPages}`;
          const answer = headerPlaces(doc, home);
          expect(answer.rails.join(" "), where).toBe(header?.getAttribute("data-rails") ?? "");
          expect(answer.barEmpty, where).toBe(header?.getAttribute("data-bar") === "none");
        }
      }
    }
  });

  it("renders the same bytes twice for every pair of places", () => {
    for (const pages of ["bar", "left", "right"] as const) {
      for (const sections of ["bar", "row", "left", "right", "fold"] as const) {
        const doc = placed({
          pages: { position: pages },
          sections: { position: sections },
          brandWithPages: true,
          brand: { name: true },
        });
        const first = render(doc, "html");
        const second = render(doc, "html");
        expect(second.html, `${pages}/${sections}`).toBe(first.html);
        expect(second.css, `${pages}/${sections}`).toBe(first.css);
      }
    }
  });
});

/**
 * **«Ir a…»** (ADR 0060, sprint 31 día 3): the sections behind one `<summary>`, fixed under the bar on
 * a wide screen and a word beside «Menú» on a phone. One element for both places; which one shows is
 * the stylesheet's, read in a real browser by `header.browser.test.ts`. What is pinned here is the
 * markup, the one sum its distance from the top is, and that no site without it carries a byte of it.
 */
describe("«Ir a…», the sections' disclosure", () => {
  const PAGES = [{ id: "p2", slug: "carta", title: "La carta" }];
  const fold = (page: Document) => page.querySelector("header > details.rb-nav-fold");

  it("holds this page's sections behind «Ir a…», after the button and before «Menú»", () => {
    const page = draw(
      site(3, PAGES, {
        sections: { position: "fold" },
        // A section, so the pages menu keeps its one page and «Menú» is drawn; the button's own
        // section leaves the disclosure, as it leaves every menu (one destination, one place).
        action: { kind: "section", sectionId: "sec-contact" },
      }),
    );
    const disclosure = fold(page);
    expect(disclosure?.querySelector(":scope > summary")?.textContent?.trim()).toBe("Ir a…");
    expect(disclosure?.querySelector(":scope > nav")?.getAttribute("aria-label")).toBe("Secciones");
    expect(texts(disclosure?.querySelectorAll("nav a") ?? [])).toEqual([
      "Servicios",
      "Dónde estamos",
    ]);
    expect(disclosure?.getAttribute("data-mobile")).toBe("row");
    const order = [...(page.querySelector("header")?.children ?? [])].map((el) => el.className);
    expect(order.indexOf("rb-nav-fold")).toBe(order.indexOf("rb-nav-action") + 1);
    expect(order.indexOf("rb-nav-narrow")).toBe(order.indexOf("rb-nav-fold") + 1);
    // No copy of the sections in the strip, and the phone's row is still drawn for the phone.
    expect(page.querySelector('.rb-nav-wide nav[aria-label="Secciones"]')).toBeNull();
    expect(page.querySelector("nav.rb-nav-row")?.getAttribute("data-mobile")).toBe("row");
  });

  it("is the phone's place wherever the wide one is, and only the phone's", () => {
    for (const position of ["bar", "row", "left", "right", "fold"] as const) {
      const page = draw(site(3, PAGES, { sections: { position, mobile: "fold" } }));
      expect(fold(page)?.getAttribute("data-mobile"), position).toBe("fold");
      // The phone's row is the other answer to the same question, so it is not drawn.
      expect(page.querySelector("nav.rb-nav-row[data-mobile]"), position).toBe(
        position === "row" ? page.querySelector("nav.rb-nav-row") : null,
      );
    }
    // A fixed bar stays fixed on a phone that folds the sections: one line, not two.
    expect(
      draw(site(3, [], { sticky: true, sections: { mobile: "fold" } }))
        .querySelector("header")
        ?.hasAttribute("data-phone-row"),
    ).toBe(false);
  });

  it("is drawn only where it has something to hold", () => {
    expect(fold(draw(site(3, [], { sections: { position: "fold", mobile: "hidden" } })))).not.toBe(
      null,
    );
    expect(fold(draw(site(3, [], { sections: { position: "bar", mobile: "hidden" } })))).toBeNull();
    // A page with no headed section: no disclosure on it, as there is no row on it.
    const away = draw(site(3, PAGES, { sections: { position: "fold", mobile: "fold" } }), "p2");
    expect(fold(away)).toBeNull();
    expect(away.querySelector("nav.rb-nav-row")).toBeNull();
  });

  it("collapses a bar it leaves with nothing, with or without a rail", () => {
    const bar = (header: RetorikaDocument["header"]) =>
      draw(site(3, PAGES, header))
        .querySelector("header")
        ?.getAttribute("data-bar") ?? null;
    expect(bar({ pages: { shown: false }, sections: { position: "fold" } })).toBe("none");
    expect(
      bar({
        pages: { position: "left" },
        sections: { position: "fold" },
        brandWithPages: true,
        brand: { name: true },
      }),
    ).toBe("none");
    // The brand left behind, or the pages in the bar: the bar still has words.
    expect(
      bar({ pages: { shown: false }, sections: { position: "fold" }, brand: { name: true } }),
    ).toBeNull();
    expect(bar({ sections: { position: "fold" } })).toBeNull();
    // Folded on the phone only, the sections are still the bar's on a wide screen.
    expect(bar({ pages: { shown: false }, sections: { position: "bar", mobile: "fold" } })).toBe(
      null,
    );
  });

  it("hangs under the bar by the bar's height plus a space, never minus (David's erratum)", () => {
    const { css } = render(site(3, [], { sections: { position: "fold" } }), "html");
    expect(css).toContain(
      "    top: calc(var(--rb-header-h) + var(--space-md)); right: var(--space-md); }",
    );
    expect(css).not.toMatch(/--rb-header-h\)\s*-\s*var\(--space-md\)/);
    // A collapsed bar is zero on the header itself, which is what the disclosure inherits.
    expect(css).toContain(
      "  .rb-header[data-layout][data-bar=none]:not([data-rails]) { --rb-header-h: 0px;",
    );
  });

  it("takes the side a rail leaves free, by the header's attribute and only where rails stand", () => {
    const right = render(
      site(3, PAGES, { pages: { position: "right" }, sections: { position: "fold" } }),
      "html",
    ).css;
    expect(right).toContain(
      `@media (min-width: ${RAIL_FOLD_WIDTH}px) {\n  .rb-header[data-sections=fold][data-rails=right] .rb-nav-fold { right: auto; left: var(--space-md); }`,
    );
    // No rail, no rule for one.
    expect(render(site(3, [], { sections: { position: "fold" } }), "html").css).not.toContain(
      "data-rails=right] .rb-nav-fold",
    );
  });

  it("is close-set on the phone like every bar since sprint 33 día 6, with no rule of its own", () => {
    const { css } = render(site(3, [], { sections: { mobile: "fold" } }), "html");
    expect(css).toContain(
      "  .rb-header { gap: var(--space-sm); padding: var(--space-sm) var(--space-lg); }",
    );
    expect(css).not.toContain("column-gap");
    // The rule for the gap after a drawn disclosure names the drawn one: `+` matches a hidden one.
    expect(css).toContain("  .rb-nav-fold[data-mobile=fold] + .rb-nav-narrow { margin-left: 0; }");
  });

  it("writes its stylesheet only for a site that uses it", () => {
    const without = render(site(3, PAGES, { pages: { position: "left" } }), "html").css;
    expect(without).not.toContain("rb-nav-fold");
    expect(without).not.toContain("rb-fold-in");
  });
});

/**
 * **The bar's estimate, by its form** (sprint 33 día 6, David's decision on the menu audit): the sum
 * of the bar's lines, written from what the renderer knows the bar holds. What the browser makes of
 * it — never a pixel short of the bar it measures, never 16 over — is `header.browser.test.ts`'s, in
 * the three engines; this holds the shapes, so a form that loses its line shows here first.
 */
describe("the bar's estimate", () => {
  const PAGES = [{ id: "p2", slug: "carta", title: "La carta" }];
  const wide = (header: RetorikaDocument["header"]) => {
    const css = render(site(3, PAGES, header), "html").css;
    const found = css.match(/^html \{ --rb-bar-h: (calc\([^\n]*\));$/m);
    if (!found?.[1]) throw new Error("no estimate in the sheet");
    return { css, bar: found[1] };
  };
  const LOGO = { name: true, logo: { src: "assets/logo.png" } };
  const BUTTON = { kind: "page", pageId: "p2" } as const;

  it("is one line of the tallest thing on it: the logo against the button, with the hairline", () => {
    expect(wide({ brand: LOGO, action: BUTTON }).bar).toBe(
      "calc(2 * var(--space-md) + max(40px, 2 * var(--space-sm) + 1.3 * var(--size-body)) + 1px)",
    );
    // No logo and no button: the entries' line, which is shorter than a button's.
    expect(wide({ brand: { name: true } }).bar).toBe(
      "calc(2 * var(--space-md) + 2 * var(--space-xs) + 1.3 * var(--size-body) + 1px)",
    );
  });

  it("is two lines and their gap when the brand has a line of its own", () => {
    expect(wide({ layout: "stacked", brand: LOGO, action: BUTTON }).bar).toBe(
      "calc(2 * var(--space-md) + max(40px, 1.3 * var(--size-body)) + var(--space-md) + 2 * var(--space-sm) + 1.3 * var(--size-body) + 1px)",
    );
  });

  it("adds the row under :has, from 721 px, only for the sections in a row", () => {
    const row = wide({ brand: { name: true }, sections: { position: "row" } }).css;
    expect(row).toContain(
      "@media (min-width: 721px) {\n  html:has(.rb-header[data-sections=row] > .rb-nav-row) { --rb-bar-h: calc(2 * var(--space-md) + 2 * var(--space-xs) + 1.3 * var(--size-body) + var(--space-md) + 2 * var(--space-xs) + 1.3 * var(--size-body) + 1px); }\n}",
    );
    expect(wide({ brand: { name: true } }).css).not.toContain(
      "html:has(.rb-header[data-sections=row]",
    );
  });

  it("counts the small size, and no hairline on a transparent bar", () => {
    expect(
      wide({ brand: { name: true }, look: { size: "small", background: "transparent" } }).bar,
    ).toBe("calc(2 * var(--space-md) + 2 * var(--space-xs) + 1.3 * 0.875 * var(--size-body))");
  });

  it("takes out what goes with the pages to a rail, from 1024 px", () => {
    const { css, bar } = wide({
      brand: LOGO,
      action: BUTTON,
      pages: { position: "left" },
      brandWithPages: true,
    });
    // Under 1024 every rail is in the bar: the logo and the button with it.
    expect(bar).toBe(
      "calc(2 * var(--space-md) + max(40px, 2 * var(--space-sm) + 1.3 * var(--size-body)) + 1px)",
    );
    // From 1024 the bar keeps the sections' entries alone.
    expect(css).toContain(
      "@media (min-width: 1024px) {\n  html { --rb-bar-h: calc(2 * var(--space-md) + 2 * var(--space-xs) + 1.3 * var(--size-body) + 1px); }\n}",
    );
  });

  it("reads «Menú»'s line on a phone off the page's own letter, which no size makes smaller", () => {
    const { css } = wide({ look: { size: "small" } });
    expect(css).toContain(
      "  html { --rb-bar-h: calc(2 * var(--space-sm) + 1.3 * max(1rem, 0.875 * var(--size-body)) + 1px); }",
    );
  });

  /**
   * **The brand's own heights** (ADR 0069, sprint 35 día 4): the logo at its word and the name at
   * its token, in the same expressions the stylesheet draws them with — and with the defaults, every
   * string above is byte for byte what it was, which is what the cases above still prove.
   */
  it("counts the large logo, and the heading-sized name, as the stylesheet draws them", () => {
    const BIG = { ...LOGO, logoSize: "lg" as const };
    expect(wide({ brand: BIG, action: BUTTON }).bar).toBe(
      "calc(2 * var(--space-md) + max(56px, 2 * var(--space-sm) + 1.3 * var(--size-body)) + 1px)",
    );
    expect(wide({ brand: { name: true, nameSize: "heading" }, action: BUTTON }).bar).toBe(
      "calc(2 * var(--space-md) + max(1.3 * var(--size-heading), 2 * var(--space-sm) + 1.3 * var(--size-body)) + 1px)",
    );
    // The name alone at its size is the whole of the line.
    expect(wide({ brand: { name: true, nameSize: "subheading" } }).bar).toBe(
      "calc(2 * var(--space-md) + max(1.3 * var(--size-subheading), 2 * var(--space-xs) + 1.3 * var(--size-body)) + 1px)",
    );
    // Stacked: the brand's line is the logo against the name at its token.
    expect(
      wide({ layout: "stacked", brand: { ...BIG, nameSize: "subheading" }, action: BUTTON }).bar,
    ).toBe(
      "calc(2 * var(--space-md) + max(56px, 1.3 * var(--size-subheading)) + var(--space-md) + 2 * var(--space-sm) + 1.3 * var(--size-body) + 1px)",
    );
  });

  it("says in pixels what the stylesheet's expression draws: 56, 55 and 47 for the three paddings", () => {
    const withPad = (pad: string) => ({ ...theme, "space.sm": pad }) as Theme;
    expect([6, 8, 12].map((pad) => logoDrawnPx("lg", true, withPad(`${pad}px`)))).toEqual([
      56, 55, 47,
    ]);
    // `min(56px, calc(71px - 2 * var(--space-sm)))`, read by hand at the default padding.
    expect(logoDrawnPx("lg", true, withPad("8px"))).toBe(Math.min(56, 71 - 16));
    for (const size of ["sm", "md", "lg"] as const) {
      expect(logoDrawnPx(size, false, withPad("12px"))).toBe(LOGO_HEIGHTS[size]);
    }
    expect(logoDrawnPx("md", true, withPad("12px"))).toBe(40);
  });

  it("derives the phone's brand: the large logo cut to the bar's room, the heading at the subheading's size", () => {
    const BIG = { ...LOGO, logoSize: "lg" as const, nameSize: "heading" as const };
    const { css } = wide({ brand: BIG, action: BUTTON });
    expect(css).toContain(
      "  html { --rb-bar-h: calc(2 * var(--space-sm) + max(min(56px, calc(71px - 2 * var(--space-sm))), 1.3 * var(--size-subheading), 2 * var(--space-sm) + 1.3 * var(--size-body)) + 1px); }",
    );
    // The same expression the stylesheet draws the phone's logo with, so the estimate is the bar.
    expect(css).toContain(
      "  .rb-header[data-logo-size=lg] .rb-logo { height: min(56px, calc(71px - 2 * var(--space-sm)));",
    );
    expect(css).toContain(
      "  .rb-header[data-name-size=heading] .rb-brand { font-size: var(--size-subheading); }",
    );
  });
});

/**
 * **The fold counts the brand's size** (ADR 0069 with ADR 0067): a larger logo and a bigger name are
 * more of the line, so the bar folds into «Menú» at a wider screen. Held on a site whose line already
 * folds above 720, so the numbers move rather than sit at the floor.
 */
describe("the fold counts the brand's size", () => {
  const corpus = () => loadCorpus().find((entry) => entry.name === "cabecera-con-marca")?.document;
  const withBrand = (brand: Record<string, unknown>): RetorikaDocument => {
    const doc = corpus();
    if (!doc) throw new Error("no cabecera-con-marca in the corpus");
    return { ...doc, header: { ...doc.header, brand: { ...doc.header?.brand, ...brand } } };
  };
  const phone = (doc: RetorikaDocument) => {
    const w = headerWidths(doc);
    if (w.phone === "always") throw new Error("the line never fits");
    return w.phone;
  };

  it("adds the logo's extra width to the fold: 16 px for a square logo from 40 to 56", () => {
    expect(phone(withBrand({ logoSize: "lg" }))).toBe(phone(withBrand({})) + 16);
    expect(phone(withBrand({ logoSize: "sm" }))).toBe(phone(withBrand({})) - 12);
  });

  it("folds later with the name at the heading's size, and later than at the subheading's", () => {
    const body = phone(withBrand({}));
    const sub = phone(withBrand({ nameSize: "subheading" }));
    const head = phone(withBrand({ nameSize: "heading" }));
    expect(sub).toBeGreaterThan(body);
    expect(head).toBeGreaterThan(sub);
  });

  it("counts the pages' menu standing bare before the brand («en medio») as the strip it was", () => {
    expect(phone(withBrand({ place: "center" }))).toBe(phone(withBrand({})));
    expect(phone(withBrand({ place: "end" }))).toBe(phone(withBrand({})));
  });
});

describe("the phone's menu is a sheet (sprint 32 día 4)", () => {
  const css = (doc: RetorikaDocument) => render(doc, "html").css;
  const withFold = () =>
    site(3, [{ id: "p2", slug: "carta", title: "La carta" }], {
      sections: { position: "fold", mobile: "fold" },
    });

  it("fills the screen under the bar, scrolls down inside itself, and marks its entry by the edge", () => {
    const sheet = css(withFold());
    for (const disclosure of [".rb-nav-narrow", ".rb-nav-fold[data-mobile=fold]"]) {
      expect(sheet).toContain(
        `  ${disclosure} > .rb-nav { box-sizing: border-box; height: calc(100dvh - 100%);\n    overflow: hidden auto;`,
      );
      expect(sheet).toContain(
        `  ${disclosure} > .rb-nav a[aria-current] { text-decoration-color: transparent;`,
      );
    }
  });

  it("hides what it covers while open, on a phone only (adjustment 4)", () => {
    const sheet = css(withFold());
    expect(sheet).toContain("  body:has(.rb-nav-narrow[open]) main { visibility: hidden; }");
    expect(sheet).toContain(
      "  body:has(.rb-nav-fold[data-mobile=fold][open]) main { visibility: hidden; }",
    );
    // Never outside a phone's block: on a wide screen «Ir a…» floats over a page that stays.
    for (const at of [...sheet.matchAll(/body:has\(/g)].map((m) => m.index ?? 0)) {
      const before = sheet.slice(0, at);
      expect(before.lastIndexOf("@media (max-width: 720px) {")).toBeGreaterThan(
        before.lastIndexOf("\n}\n"),
      );
    }
  });

  // ADR 0065 (sprint 33 día 1): measured in Chromium and WebKit, a wheel over an open sheet carried
  // the page 2000 px behind it — with a bar in the flow, the sheet with it, onto a blank page.
  it("holds the page still while open, by the stylesheet, and keeps the scrollbar's room (ADR 0065)", () => {
    const sheet = css(withFold());
    expect(sheet).toContain("  html:has(.rb-nav-narrow[open]) { overflow: hidden; }");
    expect(sheet).toContain(
      "  html:has(.rb-nav-fold[data-mobile=fold][open]) { overflow: hidden; }",
    );
    expect(sheet.match(/scrollbar-gutter/g)).toEqual(["scrollbar-gutter"]);
    expect(sheet).toContain("  html { scrollbar-gutter: stable; }");
    // On a phone only: on a wide screen nothing covers the page, and the page scrolls.
    for (const pattern of [/html:has\(/g, /scrollbar-gutter/g]) {
      for (const at of [...sheet.matchAll(pattern)].map((m) => m.index ?? 0)) {
        const before = sheet.slice(0, at);
        expect(before.lastIndexOf("@media (max-width: 720px) {")).toBeGreaterThan(
          before.lastIndexOf("\n}\n"),
        );
      }
    }
    // And nothing of it is the script's: the same constant, four writes (ADR 0058).
    expect(render(withFold(), "html").html.match(/<script\b/g)).toHaveLength(1);
  });

  it("draws «Menú» with its two bars and its two words, and «Ir a…» with a chevron", () => {
    const page = draw(withFold());
    const summary = page.querySelector(".rb-nav-narrow > summary");
    expect([...(summary?.children ?? [])].map((c) => c.className)).toEqual([
      "rb-burger",
      "rb-when-closed",
      "rb-when-open",
    ]);
    expect(
      page.querySelector(".rb-nav-fold > summary > .rb-chevron")?.getAttribute("aria-hidden"),
    ).toBe("true");
    expect(page.querySelector(".rb-nav-fold > summary")?.textContent?.trim()).toBe("Ir a…");
  });

  it("brings the entries in one after another, 40 ms apart and capped at the seventh, under the motion query", () => {
    const sheet = css(withFold());
    expect(sheet).toContain(
      "    .rb-nav-narrow[open] > .rb-nav > a { animation: rb-rise var(--rb-base) var(--rb-ease) backwards;\n      animation-delay: calc(var(--rb-i, 0) * 40ms); }",
    );
    expect(sheet).toContain("    .rb-nav-narrow[open] > .rb-nav > a:nth-child(6) { --rb-i: 5; }");
    expect(sheet).toContain(
      "    .rb-nav-narrow[open] > .rb-nav > a:nth-child(n + 7) { --rb-i: 6; }",
    );
  });
});

/**
 * **The header's widths are a function of the document** (sprint 34 día 1): the phone layout's widest
 * screen and the narrowest a rail stands on, read by every `@media` of the header and by every check
 * and editor sentence that used to assume 720 and 1024. A model change with no change of behaviour:
 * every document answers what the literals said, and the goldens are byte for byte what they were.
 */
describe("the header's widths", () => {
  it("are 720 and 1024 for every corpus document whose bar's line holds its words, and the fold's for the one whose does not", () => {
    for (const entry of loadCorpus()) {
      const widths = headerWidths(entry.document);
      if (entry.name === "cabecera-con-marca") {
        // «Taberna Santo Domingo» in bold with its logo, two pages in Charter — a family the
        // product does not ship, counted at the fallback: the widest of macOS's and Linux's
        // letters, to the pixel — and the button: 81 px over 720 by the glyphs' sum, where the bar
        // itself breaks at 720 on this Mac and on CI's Linux (the bisection in
        // `header.browser.test.ts`). The one golden the fold moved: 797 on día 2, 801 since día 3,
        // when the brand's EB Garamond bold took the widest of the two machines' letters.
        expect(widths, entry.name).toEqual({ phone: 801, rails: 1024, over: 0 });
      } else if (entry.name === "marca-grande") {
        // The same site with its logo large and its name at the heading's size (ADR 0069, sprint 35
        // día 4): the brand alone is twice as wide, and the bar is the phone's up to 1078 — which is
        // what the «Menú» panel will tell its owner. The number is the glyphs' sum on this machine's
        // and CI's widest letters, as 801 is.
        expect(widths, entry.name).toEqual({ phone: 1078, rails: 1079, over: 0 });
      } else if (entry.name === "logo-amarillo") {
        // The same bar as `cabecera-con-marca` in a fill of its own (ADR 0074, sprint 38 día 1), with
        // «Correos de barrio» in bold and no logo, and its sections not on a row of their own but in
        // the bar's line: the words sum past 720, so the bar is the phone's up to 769. The fill
        // changes no width; the words do.
        expect(widths, entry.name).toEqual({ phone: 769, rails: 1024, over: 0 });
      } else if (entry.name === "cabecera-letra-exacta") {
        // `marca-grande` with the name at 200 px exact (F12, sprint 43 día 7): «Taberna Santo Domingo»
        // at 200 px is wider than the measure, so the bar is the phone's at every width — and on the
        // phone's bar the name comes down to the subheading. Before día 7 the estimate read the name
        // at its token and folded at 817; the bar the browser drew at 1280 was 451 px tall.
        expect(widths, entry.name).toMatchObject({ phone: "always", rails: "none" });
      } else {
        expect(widths, entry.name).toEqual({ phone: 720, rails: 1024, over: 0 });
      }
    }
  });

  const PAGES = [
    { id: "p2", slug: "carta", title: "La carta" },
    { id: "p3", slug: "fotos", title: "Fotos" },
  ];
  const withLabels = (labels: string[], header: RetorikaDocument["header"] = {}) =>
    site(
      3,
      labels.map((title, i) => ({ id: `p${i + 2}`, slug: `p${i + 2}`, title })),
      { brand: { name: true }, ...header },
    );

  it("folds later the longer the words, in capitals, and at a larger size; earlier at the small one", () => {
    const phone = (doc: RetorikaDocument) => {
      const w = headerWidths(doc);
      return w.phone === "always" ? Number.POSITIVE_INFINITY : w.phone;
    };
    const short = withLabels(["Carta", "Fotos"]);
    const long = withLabels(["Nuestra carta de temporada", "Fotos de la casa"]);
    expect(phone(long)).toBeGreaterThan(phone(short));
    expect(
      phone(withLabels(["Carta", "Fotos"], { look: { uppercase: true } })),
    ).toBeGreaterThanOrEqual(phone(short));
    expect(
      phone(withLabels(["Nuestra carta", "Fotos de la casa"], { look: { size: "small" } })),
    ).toBeLessThanOrEqual(phone(withLabels(["Nuestra carta", "Fotos de la casa"])));
    // A stacked bar keeps the brand on its own line: the strip has the line to itself.
    expect(
      phone(withLabels(["Nuestra carta", "Fotos de la casa"], { layout: "stacked" })),
    ).toBeLessThanOrEqual(phone(withLabels(["Nuestra carta", "Fotos de la casa"])));
  });

  it("counts a logo by its stored size, and one with none as four times as wide as tall", () => {
    const sized = withLabels(["Carta", "Fotos"], {
      brand: { name: true, logo: { src: "assets/logo.png", width: 40, height: 40 } },
    });
    const unsized = withLabels(["Carta", "Fotos"], {
      brand: { name: true, logo: { src: "assets/logo.png" } },
    });
    const a = headerWidths(sized);
    const b = headerWidths(unsized);
    if (a.phone === "always" || b.phone === "always") throw new Error("these fit");
    expect(b.phone - a.phone).toBe(120);
  });

  it("is the phone's at every width when the line is wider than the page's measure, and says so by name", () => {
    const never = withLabels(
      Array.from({ length: 8 }, (_, i) => `Reservas para grupos ${i + 1}`),
      {
        look: { uppercase: true },
      },
    );
    const widths = headerWidths(never);
    expect(widths).toMatchObject({ phone: "always", rails: "none" });
    expect(widths.over).toBeGreaterThan(0);
    const sheet = render(never, "html").css;
    // No `@media` of the header's: the phone block is written bare, the rails and the wide rules not
    // at all. The one `max-width` left is the sections' shared block, which is not the header's.
    expect(sheet.match(/@media \(max-width: \d+px\)/g)).toEqual(["@media (max-width: 720px)"]);
    expect(sheet).not.toMatch(/@media \(min-width: \d+px\)/);
    expect(sheet).toContain("\n  .rb-nav-wide { display: none; }\n");
    expect(sheet).not.toContain(".rb-rail { display: flex; }");
  });

  it("says how far past the measure a bar that never fits is, and that cutting what it says makes it fit", () => {
    // A label grown a letter at a time until the line first passes the measure, and then four letters
    // more (sprint 34 día 4, David's condition of día 3): the case the download review calls «por muy
    // poco», with a count that has to be right — cut what it says and the bar fits on a wide screen.
    const text = "Reservas para grupos de empresa y familia ".repeat(5);
    const labelled = (label: string) => headerWidths(withLabels([label, "Carta", "Fotos"]));
    let n = 20;
    while (labelled(text.slice(0, n)).phone !== "always") {
      n += 1;
      if (n > 200) throw new Error("no label length passes the measure");
    }
    const label = text.slice(0, n + 4);
    const near = labelled(label);
    if (near.phone !== "always") throw new Error("four letters past the threshold should not fit");
    expect(near.beyond).toBeGreaterThan(0);
    expect(near.beyond).toBeLessThan(0.05 * BAR_MEASURE);
    expect(near.over).toBeGreaterThanOrEqual(4);
    // «Quitando N caracteres cabe en pantallas anchas»: the label with that many fewer fits.
    expect(labelled(label.slice(0, label.length - near.over)).phone).not.toBe("always");
    // And far past the measure, far past 5 %.
    const far = labelled(text.slice(0, 3 * 42));
    if (far.phone !== "always") throw new Error("three times the label should never fit");
    expect(far.beyond).toBeGreaterThan(0.05 * BAR_MEASURE);
  });

  it("folds up to 1023 and not for ever when ten long entries have a column to go to", () => {
    const ten = Array.from({ length: 10 }, (_, i) => `Reservas para grupos ${i}`);
    const inBar = headerWidths(withLabels(ten));
    const inRail = headerWidths(withLabels(ten, { pages: { position: "left" } }));
    expect(inBar.phone).toBe("always");
    // Below 1024 the bar's copy would never fit; from 1024 the rail holds the entries.
    expect(inRail).toEqual({ phone: 1023, rails: 1024, over: 0 });
  });

  it("says how many characters the widest bar is over the line at 1247, for the download review", () => {
    // Labels grown a letter at a time until the bar folds past 1247 but still fits the measure:
    // the band is about 60 px wide, a letter about 9, so some length lands in it.
    let found: ReturnType<typeof headerWidths> | undefined;
    for (let n = 10; n <= 40 && found === undefined; n += 1) {
      const label = "Reservas para grupos de empresa y familia".slice(0, n);
      const widths = headerWidths(withLabels([label, label, label]));
      if (widths.phone !== "always" && widths.phone > 1247) found = widths;
    }
    if (found === undefined) throw new Error("no label length folds past 1247 and still fits");
    expect(found.over).toBeGreaterThan(0);
    expect(headerWidths(withLabels(["Carta", "Fotos"])).over).toBe(0);
  });
});

/**
 * **The line of how much has been read** (ADR 0068, sprint 34 día 6; David's decision 5 and his
 * adjustment 3): a fixed bar's option, drawn by the bar's own `::after` on the published page alone —
 * driven by `scroll(root)` written out, under `prefers-reduced-motion: no-preference` and a feature
 * query, empty before its animation, and nowhere the bar lets go or collapses. That it really grows is
 * the engines' business (`engines.browser.test.ts`); this holds the sheet and the markup.
 */
describe("the line of how much has been read", () => {
  const pages = [{ id: "p-carta", slug: "carta", title: "Carta" }];
  const lined = site(2, pages, { sticky: true, progress: true });
  const BLOCK = [
    "@media (prefers-reduced-motion: no-preference) {",
    "  @supports (animation-timeline: scroll(root)) {",
    '    .rb-header[data-sticky][data-progress]::after { content: ""; position: absolute; left: 0; right: 0;',
    "      bottom: 0; height: 2px; background: var(--color-primary); transform: scaleX(0);",
    "      transform-origin: left; pointer-events: none; animation: rb-progress auto linear both;",
    "      animation-timeline: scroll(root); }",
    "    .rb-header[data-progress]:is([data-bg=primary], [data-bg=secondary], [data-bg=ink])::after {",
    "      background: var(--color-surface); }",
    "    @keyframes rb-progress { from { transform: scaleX(0); } to { transform: scaleX(1); } }",
  ].join("\n");

  it("marks a fixed bar that carries it, and no other", () => {
    expect(draw(lined).querySelector("header")?.hasAttribute("data-progress")).toBe(true);
    const fixed = site(2, pages, { sticky: true });
    expect(draw(fixed).querySelector("header")?.hasAttribute("data-progress")).toBe(false);
    expect(render(fixed, "html").css).not.toContain("rb-progress");
    // The schema refuses the line without the fixed bar; the renderer would draw none anyway.
    const alone = site(2, pages, { progress: true } as RetorikaDocument["header"]);
    expect(draw(alone).querySelector("header")?.hasAttribute("data-progress")).toBe(false);
    expect(render(alone, "html").css).not.toContain("rb-progress");
  });

  it("is written for the published page, inside both queries, reading the root's scroll by name", () => {
    const css = render(lined, "html").css;
    expect(css).toContain(BLOCK);
    expect(css).not.toMatch(/animation-timeline:\s*scroll\(\)/);
    // In the primary over surface and the transparent bar, in surface over the coloured ones.
    expect(BLOCK).toContain("background: var(--color-primary)");
  });

  it("is not in the canvas's sheet at all", () => {
    const canvas = buildCss(lined, "dom");
    expect(canvas).not.toContain("rb-progress");
    expect(canvas).not.toContain("scroll(root)");
    expect(canvas).not.toContain("data-progress");
  });

  it("is not drawn where the fixed bar lets go over the phone's row, nor under a collapsed bar", () => {
    // The sections' row on a phone: the bar lets go there (sprint 31 día 6), and so does the line.
    const css = render(lined, "html").css;
    expect(css).toContain(
      "    @media (max-width: 720px) {\n      .rb-header[data-progress][data-phone-row]::after { display: none; }\n    }",
    );
    // A bar with nothing left, every menu and the brand in columns: no height, so no line.
    const columns = site(2, pages, {
      sticky: true,
      progress: true,
      pages: { shown: true, position: "left" },
      sections: { shown: true, position: "left" },
      brandWithPages: true,
    });
    expect(draw(columns).querySelector("header")?.getAttribute("data-bar")).toBe("none");
    expect(render(columns, "html").css).toContain(
      '  .rb-header[data-layout][data-bar=none]:not([data-rails="left right"])::after { display: none; }',
    );
    // Without the line, the collapse writes what it always wrote.
    const { progress: _, ...unlined } = columns.header ?? {};
    expect(render({ ...columns, header: unlined }, "html").css).not.toMatch(
      /data-bar=none[^{]*::after \{ display: none; \}/,
    );
  });

  it("adds no height to the bar, and no line of the bar's estimate", () => {
    const fixed = site(2, pages, { sticky: true });
    const strip = (css: string) => css.slice(0, css.indexOf("@media (prefers-reduced-motion"));
    // The estimate of the bar's lines (`--rb-bar-h`) is the same with the line and without it.
    const height = (css: string) => css.match(/--rb-bar-h: [^;]+;/g);
    expect(height(render(lined, "html").css)).toEqual(height(render(fixed, "html").css));
    expect(strip(render(lined, "html").css)).toBe(strip(render(fixed, "html").css));
  });
});

/**
 * **The owner's exact letter in the bar** (F12, sprint 43 día 7, note in ADR 0083 with David's decision).
 * Above its part's ceiling it comes down to it on a phone — the name to the subheading, the links and the
 * button to the reading size —, under the header's own phone width; and both estimates read it: the
 * fold, which measures the wide line at the exact letter, and the bar's height.
 */
describe("the owner's exact letter in the bar (F12)", () => {
  const base = () => {
    const entry = loadCorpus().find((each) => each.name === "cabecera-letra-exacta");
    if (!entry) throw new Error("no cabecera-letra-exacta in the corpus");
    return entry.document;
  };
  const withLetters = (letters: Partial<Record<"brand" | "pagesLinks" | "action", string>>) => {
    const doc = structuredClone(base());
    doc.header = {
      ...doc.header,
      style: Object.fromEntries(
        Object.entries(letters).map(([part, exact]) => [
          part,
          { fontSize: { exact, exception: true as const } },
        ]),
      ),
    };
    return doc;
  };
  /** The at-rules that enclose a place in a stylesheet, outermost first. */
  const enclosing = (css: string, at: number): string[] => {
    const stack: string[] = [];
    let since = 0;
    for (let i = 0; i < at; i++) {
      const c = css[i];
      if (c === "{") {
        stack.push(css.slice(since, i).trim());
        since = i + 1;
      } else if (c === "}") {
        stack.pop();
        since = i + 1;
      } else if (c === ";") since = i + 1;
    }
    return stack.filter((head) => head.startsWith("@"));
  };
  const phoneBlock = (css: string) => {
    const at = css.indexOf("/* rule 6 on a phone: an exact letter above its part's ceiling");
    return at < 0 ? "" : css.slice(at, css.indexOf("\n}", at));
  };

  it("is in no other document of the corpus, so every other site keeps its bytes", () => {
    for (const entry of loadCorpus()) {
      if (entry.name === "cabecera-letra-exacta") continue;
      expect(entry.document.header?.style, entry.name).toBeUndefined();
      expect(buildCss(entry.document, "html"), entry.name).not.toContain("its part's ceiling");
    }
  });

  it("brings a name above the subheading down to it, under the header's own phone width", () => {
    const doc = withLetters({ brand: "40px" });
    const css = buildCss(doc, "html");
    // 40 px folds this bar at 1078: the ceiling is in that query, not in a fixed 720.
    expect(headerWidths(doc)).toEqual({ phone: 1078, rails: 1079, over: 0 });
    const block = phoneBlock(css);
    expect(block).toContain(
      ".rb-header[data-layout] [data-part=brand] { font-size: var(--size-subheading); }",
    );
    expect(enclosing(css, css.indexOf("its part's ceiling"))).toEqual([
      "@media (max-width: 1078px)",
    ]);
    // After the exact rule, of the same weight: order decides, no `!important`.
    expect(css.indexOf("its part's ceiling")).toBeGreaterThan(
      css.indexOf(".rb-header[data-layout] [data-part=brand] { font-size: 40px; }"),
    );
    expect(block).not.toContain("!important");
  });

  it("brings links and a button above the reading size down to it", () => {
    const block = phoneBlock(buildCss(withLetters({ pagesLinks: "28px", action: "20px" }), "html"));
    expect(block).toContain(
      ".rb-header[data-layout] [data-part=pagesLinks] a[href] { font-size: var(--size-body); }",
    );
    expect(block).toContain(
      ".rb-header[data-layout] [data-part=action] { font-size: var(--size-body); }",
    );
  });

  it("leaves a letter at or under its ceiling to the owner", () => {
    // The subheading is 24 px here and the reading size 16: equal is not above.
    const css = buildCss(
      withLetters({ brand: "24px", pagesLinks: "16px", action: "12px" }),
      "html",
    );
    expect(css).not.toContain("its part's ceiling");
  });

  it("is drawn everywhere when the bar is the phone's at every width", () => {
    const css = buildCss(base(), "html");
    const at = css.indexOf("its part's ceiling");
    expect(at).toBeGreaterThan(0);
    // Bare: no query encloses it.
    expect(enclosing(css, at)).toEqual([]);
  });

  it("folds the bar where the wide line at the exact letter stops fitting, which moves with the letter", () => {
    const fold = (px: number) => headerWidths(withLetters({ brand: `${px}px` })).phone;
    const plain = structuredClone(base());
    plain.header = { ...plain.header, style: undefined };
    expect(headerWidths(plain).phone).toBe(817);
    // Before día 7 every one of these was 817: the estimate read the name at its token.
    expect([20, 32, 40].map(fold)).toEqual([866, 997, 1078]);
  });

  it("counts the exact letters in the bar's height, and their ceilings on a phone", () => {
    const doc = withLetters({ brand: "40px", pagesLinks: "28px" });
    const css = buildCss(doc, "html");
    // The 28 px links widen the line too: the fold moves from 1078 to 1243.
    expect(headerWidths(doc).phone).toBe(1243);
    // The wide bar: the name's line at 40 px and the strip's entries at 28.
    expect(css).toContain("1.3 * 40px");
    expect(css).toContain("1.3 * 28px");
    // The phone's: the name at its ceiling.
    const phone = css.slice(css.indexOf("@media (max-width: 1243px) {\n  html { --rb-bar-h:"));
    expect(phone.slice(0, phone.indexOf("}"))).toContain("1.3 * var(--size-subheading)");
  });
});
