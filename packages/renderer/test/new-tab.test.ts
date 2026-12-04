import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseDocument } from "@retorika/schema";
import { describe, expect, it } from "vitest";
import { render } from "../src/index.ts";
import { DOCUMENTS_DIR, loadCorpus } from "./corpus.ts";

/**
 * **A link that opens a new tab says so** (ADR 0089, sprint 42 día 6): `target="_blank"`, always
 * with `rel="noopener"`, and an accessible name that begins with the visible words and adds «(se
 * abre en una pestaña nueva)» for whoever cannot see the tab appear. The fixture `destinos` carries
 * two; every other link of the corpus carries none of it.
 */

const destinos = () =>
  parseDocument(JSON.parse(readFileSync(join(DOCUMENTS_DIR, "destinos.json"), "utf8")));

function anchors(html: string): Element[] {
  return [...new DOMParser().parseFromString(html, "text/html").querySelectorAll("a[href]")];
}

describe("a link that opens a new tab (ADR 0089)", () => {
  it("writes target, rel and the words for a screen reader, together", () => {
    const blank = anchors(render(destinos(), "html").html).filter(
      (a) => a.getAttribute("target") !== null,
    );
    expect(blank.map((a) => a.getAttribute("href"))).toEqual([
      "https://reservas.example.com/barberia",
      "https://carta.example.com",
    ]);
    for (const a of blank) {
      expect(a.getAttribute("target")).toBe("_blank");
      expect(a.getAttribute("rel")).toBe("noopener");
      const words = a.textContent?.trim() ?? "";
      expect(a.getAttribute("aria-label")).toBe(`${words} (se abre en una pestaña nueva)`);
    }
  });

  it("leaves every other link of the fixture as it was: no target, no rel, no label", () => {
    const rest = anchors(render(destinos(), "html").html).filter(
      (a) => a.getAttribute("target") === null,
    );
    expect(rest.map((a) => a.getAttribute("href"))).toEqual(
      expect.arrayContaining(["https://wa.me/34612345678", "sms:+34612345678", "tel:+34612345678"]),
    );
    for (const a of rest) {
      expect(a.getAttribute("rel")).toBeNull();
      expect(a.getAttribute("aria-label")).toBeNull();
    }
  });

  it("writes no target anywhere else in the corpus", () => {
    for (const { name, document } of loadCorpus()) {
      // `archivo-adjunto` opens its carta in a new tab on purpose (ADR 0091); its own test is below.
      if (name === "destinos" || name === "archivo-adjunto") continue;
      expect(render(document, "html").html, name).not.toContain('target="_blank"');
    }
  });

  it("draws the same in the canvas, so the editor shows what publishes", () => {
    const fragment = render(destinos(), "dom", {
      document: new DOMParser().parseFromString("", "text/html"),
    });
    const blank = [...fragment.querySelectorAll("a[target]")];
    expect(blank).toHaveLength(2);
    expect(blank.every((a) => a.getAttribute("rel") === "noopener")).toBe(true);
  });
});

/**
 * **A link to a file of the site** (ADR 0091, sprint 43 día 6): `archivo:<id>` is drawn as the path the
 * publisher writes its bytes to, `./archivos/<name>.pdf`, the name derived from the owner's; it may open a
 * new tab, said for a screen reader like any other; an id the document does not list is left as written.
 */
describe("a link to a file of the site (ADR 0091)", () => {
  const adjunto = () =>
    parseDocument(JSON.parse(readFileSync(join(DOCUMENTS_DIR, "archivo-adjunto.json"), "utf8")));

  it("draws archivo:<id> as ./archivos/<name>.pdf, new tab and words included", () => {
    const links = anchors(render(adjunto(), "html").html).filter((a) =>
      a.getAttribute("href")?.startsWith("./archivos/"),
    );
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "./archivos/carta-de-otono.pdf",
      "./archivos/lista-de-precios.pdf",
    ]);
    const [carta, precios] = links;
    expect(carta?.getAttribute("target")).toBe("_blank");
    expect(carta?.getAttribute("rel")).toBe("noopener");
    expect(carta?.getAttribute("aria-label")).toBe("Ver la carta (se abre en una pestaña nueva)");
    expect(precios?.getAttribute("target")).toBeNull();
  });

  it("draws the same in the canvas, so the editor shows what publishes", () => {
    const fragment = render(adjunto(), "dom", {
      document: new DOMParser().parseFromString("", "text/html"),
    });
    expect(
      [...fragment.querySelectorAll("a[href^='./archivos/']")].map((a) => a.getAttribute("href")),
    ).toEqual(["./archivos/carta-de-otono.pdf", "./archivos/lista-de-precios.pdf"]);
  });

  it("never writes the scheme archivo: into a page, and leaves an unlisted id as written", () => {
    expect(render(adjunto(), "html").html).not.toContain("archivo:");
    const unlisted = parseDocument({ ...adjunto(), files: [] });
    expect(render(unlisted, "html").html).toContain('href="archivo:3f9a7c21"');
  });
});
