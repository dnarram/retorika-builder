import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseDocument } from "@retorika/schema";
import { describe, expect, it } from "vitest";
import { h1SectionIds } from "../src/headings.ts";
import { render } from "../src/index.ts";
import { sectionMenuEntries } from "../src/menu.ts";
import { DOCUMENTS_DIR } from "./corpus.ts";

/**
 * **The cover second and the footer in the middle, measured before the carry lets them go** (sprint
 * 42 día 3, David's adjustment 2). «Subir» and «Bajar» have always allowed this order; the canvas's grip
 * refused it (ADR 0087, día 11). Before the grip allows what the buttons allow, this fixture proves what
 * the renderer assumed about the cover's place and the footer's: `portada-segunda` opens with «Qué
 * hacemos», then the cover with its photograph behind the words, then the footer, then «Cómo llegar»,
 * under a transparent fixed bar with the sections' menu. `header.browser.test.ts` measures the same
 * page in Chromium; the golden keeps it as the witness.
 */

const doc = () =>
  parseDocument(JSON.parse(readFileSync(join(DOCUMENTS_DIR, "portada-segunda.json"), "utf8")));

function documentOf(html: string): Document {
  return new DOMParser().parseFromString(html, "text/html");
}

describe("the cover second under a transparent fixed bar (sprint 42 día 3)", () => {
  it("is the fixture it claims to be: services, cover, footer, contact, one page, the bar transparent and fixed", () => {
    const d = doc();
    expect(d.pages).toHaveLength(1);
    expect(d.pages[0]?.sections.map((s) => s.preset.catalogId)).toEqual([
      "services",
      "cover",
      "footer",
      "contact",
    ]);
    expect(d.pages[0]?.sections[1]?.preset.variantId).toBe("image-background");
    expect(d.header).toMatchObject({ sticky: true, look: { background: "transparent" } });
  });

  it("keeps the one h1 on the cover wherever it stands, and the section before it is an h2", () => {
    const page = doc().pages[0];
    if (!page) throw new Error("no page");
    expect([...h1SectionIds(page)]).toEqual(["sec-cover"]);
    const html = documentOf(render(doc(), "html").html);
    expect(html.querySelectorAll("h1")).toHaveLength(1);
    expect(html.querySelector("h1")?.closest("[data-section]")?.id).toBe("sec-cover");
    expect(
      html.querySelector('[data-section="sec-services"] [data-slot="headline"]')?.tagName,
    ).toBe("H2");
  });

  it("writes an outline whose levels never climb by more than one", () => {
    const html = documentOf(render(doc(), "html").html);
    const levels = [...html.querySelectorAll("h1, h2, h3, h4, h5, h6")].map((el) =>
      Number(el.tagName.slice(1)),
    );
    // What was measured: the page opens on the services' h2, the cover's h1 comes fifth. axe's
    // `heading-order` and `page-has-heading-one` both pass on it (Chromium, three widths).
    expect(levels).toEqual([2, 3, 3, 3, 1, 2]);
    for (let i = 1; i < levels.length; i += 1) {
      expect((levels[i] ?? 0) - (levels[i - 1] ?? 0), `heading ${i}`).toBeLessThanOrEqual(1);
    }
  });

  it("lists the sections' menu in the document's order, the cover and the footer left out", () => {
    const page = doc().pages[0];
    if (!page) throw new Error("no page");
    expect(sectionMenuEntries(page).map((e) => `${e.label}→${e.sectionId}`)).toEqual([
      "Servicios→sec-services",
      "Contacto→sec-contact",
    ]);
  });

  it("draws the footer once, where it is, and does not repeat it at the end", () => {
    const html = documentOf(render(doc(), "html").html);
    const children = [...(html.querySelector("main")?.children ?? [])];
    expect(children.map((el) => el.tagName)).toEqual(["SECTION", "SECTION", "FOOTER", "SECTION"]);
    expect(html.querySelectorAll("footer")).toHaveLength(1);
    expect(children[2]?.id).toBe("sec-footer");
    expect(children[3]?.id).toBe("sec-contact");
  });

  it("gives the room under the transparent bar to whichever section is first", () => {
    const { html, css } = render(doc(), "html");
    expect(css).toContain(
      ".rb-header[data-bg=transparent] + main > .rb-section:first-child {\n  padding-top: calc(var(--space-xl) + var(--rb-bar-h)); }",
    );
    const first = documentOf(html).querySelector("main > .rb-section");
    expect(first?.id).toBe("sec-services");
  });

  it("loads the cover's photograph lazily now that another section is above the fold — a consequence, named", () => {
    // `aboveTheFold` is the first section's alone (`build.ts`): with the cover second its photograph
    // is no longer eager. Measured and recorded in ADR 0087's note rather than changed here.
    const html = documentOf(render(doc(), "html").html);
    expect(html.querySelector('[data-section="sec-services"] img')).toBeNull();
    expect(html.querySelector('[data-section="sec-cover"] img')?.getAttribute("loading")).toBe(
      "lazy",
    );
  });
});
