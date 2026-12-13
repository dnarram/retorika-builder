import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseDocument } from "@retorika/schema";
import { describe, expect, it } from "vitest";
import { render } from "../src/index.ts";
import { DOCUMENTS_DIR } from "./corpus.ts";

/**
 * «El contenido reutilizable», resolved at render time (ADR 0033).
 *
 * The claim this file exists to hold: **a published page does not know a collection existed.** The
 * resolution happens here, when the page is drawn, so what ships is the same static HTML and CSS it
 * always was — which is how this stays inside ADR 0001 rather than beside it.
 */

const doc = () =>
  parseDocument(
    JSON.parse(readFileSync(join(DOCUMENTS_DIR, "contenido-reutilizable.json"), "utf8")),
  );

describe("a bound list draws one card per entry", () => {
  it("draws three cards from one stored template item", () => {
    const { html } = render(doc(), "html");
    // The template is one item; the collection has three entries; both bound sections show three.
    expect([...html.matchAll(/<li class="rb-item"/g)]).toHaveLength(6);
    for (const name of ["Chapa y pintura", "Mecánica general", "Neumáticos"]) {
      expect(html, name).toContain(name);
    }
    // And the template's own placeholder words are nowhere: the entries replaced them.
    expect(html).not.toContain("Nombre del servicio");
    expect(html).not.toContain("En qué consiste");
  });

  it("draws entries in stored order, which is the only order there is", () => {
    const { html } = render(doc(), "html");
    const order = [...html.matchAll(/(Chapa y pintura|Mecánica general|Neumáticos)/g)].map(
      (match) => match[1],
    );
    // Twice through, because two sections show the same collection.
    expect(order).toEqual([
      "Chapa y pintura",
      "Mecánica general",
      "Neumáticos",
      "Chapa y pintura",
      "Mecánica general",
      "Neumáticos",
    ]);
  });

  it("is a pure function of the document, which the golden corpus and INV_5 rest on", () => {
    expect(render(doc(), "html").html).toBe(render(doc(), "html").html);
  });

  it("splits a bound text's marks through the one path every other text takes", () => {
    // ADR 0027's property: exactly one place in this product cuts a string into pieces. A second
    // resolution path for bound text would have bought a second one.
    const { html } = render(doc(), "html");
    expect(html).toContain("<strong>Presupuesto cerrado</strong> en 24 horas");
    expect(html).toContain("Montaje y equilibrado <em>el mismo día</em>.");
  });

  it("changes every card that shows it when one entry changes, which is the whole feature", () => {
    // §7: «La plantilla de la ficha se diseña una vez y cambiarla cambia las cuarenta páginas.»
    const base = doc();
    const edited = parseDocument({
      ...base,
      collections: base.collections.map((collection) => ({
        ...collection,
        entries: collection.entries.map((entry) =>
          entry.id === "entry-chapa"
            ? { ...entry, fields: { ...entry.fields, nombre: { text: "Chapa, pintura y pulido" } } }
            : entry,
        ),
      })),
    });
    const { html } = render(edited, "html");
    // One edit, both sections.
    expect([...html.matchAll(/Chapa, pintura y pulido/g)]).toHaveLength(2);
    expect(html).not.toContain("Chapa y pintura<");
  });
});

describe("what the published page does not carry", () => {
  it("names no collection, no entry and no hint", () => {
    const { html, css } = render(doc(), "html");
    const published = `${html}\n${css}`;
    for (const trace of [
      "col-servicios", // the collection's id
      "Servicios", // its name — the owner's word for the list, not for anything on the page
      "entry-chapa",
      "entry-mecanica",
      "entry-neumaticos",
      "data-entry",
      "item-plantilla", // the template item's id: there is no item, so there is no `data-item`
    ]) {
      expect(published, `a published page carries "${trace}"`).not.toContain(trace);
    }
  });

  it("gives a bound card no data-item, because it has no identity in the document", () => {
    const { html } = render(doc(), "html");
    // The honest answer rather than a synthetic one. An unbound list still has them, which the rest
    // of the corpus proves — `opiniones` renders `data-item="item-1"`.
    expect(html).not.toMatch(/<li class="rb-item" data-item=/);
    const unbound = readFileSync(join(DOCUMENTS_DIR, "..", "golden", "opiniones.html"), "utf8");
    expect(unbound).toContain('data-item="item-1"');
  });
});

describe("the entry hint the editor asks for", () => {
  it("is off unless asked for, and says which entry each card is when it is", () => {
    expect(render(doc(), "html").html).not.toContain("data-entry");
    const { html } = render(doc(), "html", { entryHints: true });
    expect(html).toContain('data-entry="entry-chapa"');
    expect(html).toContain('data-entry="entry-mecanica"');
    expect(html).toContain('data-entry="entry-neumaticos"');
    // Twice each: two sections draw the same three entries.
    expect([...html.matchAll(/data-entry="entry-chapa"/g)]).toHaveLength(2);
  });

  it("changes nothing else about the page", () => {
    // The hint is an attribute, not a different rendering. Anything else and the editor would be
    // previewing a page the ZIP does not contain — which is the defect day 2 just closed for fonts.
    const plain = render(doc(), "html").html;
    const hinted = render(doc(), "html", { entryHints: true }).html;
    expect(hinted.replace(/ data-entry="[^"]*"/g, "")).toBe(plain);
  });

  it("is the only way to tell card three from card one, which is why it exists", () => {
    // Every card shares the template's `data-id`, because there is one template. That is ADR 0033
    // §2 showing through the output, and the reason §10 exists at all.
    const { html } = render(doc(), "html");
    expect([...html.matchAll(/data-id="el-card-title"/g)]).toHaveLength(3);
  });
});

describe("a binding the renderer cannot resolve", () => {
  it("throws rather than publishing an empty box", () => {
    // The style guide's rule: «an unknown section or variant throws rather than rendering an empty
    // box, because the empty box gets published». `checkInvariants` refuses this document, so
    // reaching the throw means something got past the parser — which is what a cast is here for.
    const base = doc();
    const orphaned = { ...base, collections: [] };
    expect(() => render(orphaned as typeof base, "html")).toThrow(
      /bound to collection "col-servicios", which this document does not carry/,
    );
  });

  it("throws when an entry has no field the template draws", () => {
    const base = doc();
    const ragged = {
      ...base,
      collections: base.collections.map((collection) => ({
        ...collection,
        entries: collection.entries.map((entry) =>
          entry.id === "entry-mecanica" ? { ...entry, fields: {} } : entry,
        ),
      })),
    };
    expect(() => render(ragged as typeof base, "html")).toThrow(
      /Entry "entry-mecanica" has no field "nombre"/,
    );
  });
});

/**
 * **An entry's photograph, drawn** (ADR 0093, sprint 44 día 6): `lista-con-fotos` shows one list of three
 * — the owner's photograph, a bank photograph with a point chosen, the grey marker — in two galleries, and
 * has a page per entry whose cover reads the photograph.
 */
describe("a bound photograph draws its entry's", () => {
  const photos = () =>
    parseDocument(JSON.parse(readFileSync(join(DOCUMENTS_DIR, "lista-con-fotos.json"), "utf8")));
  const srcs = (html: string) =>
    [...html.matchAll(/<img [^>]*src="([^"]*)"/g)].map((match) =>
      match[1]?.startsWith("data:") ? "MARKER" : match[1],
    );

  it("draws each entry's photograph in each gallery that shows the list, in the entries' order", () => {
    const { html } = render(photos(), "html");
    // The fourth ficha has no photograph: its card shows the catalog's hole, never the template's
    // (David's decision of 13 December 2026) — and the template keeps none to show.
    expect(srcs(html)).toEqual([
      "assets/portada.png",
      "assets/rosario.svg",
      "assets/gallery-square.svg",
      "MARKER",
      "MARKER",
      "assets/rosario.svg",
      "assets/gallery-square.svg",
      "MARKER",
      "MARKER",
    ]);
  });

  it("draws the point an entry chose on that entry's photograph, and no rule for the template's", () => {
    const { html } = render(photos(), "html");
    const chosen = [...html.matchAll(/<img [^>]*gallery-square[^>]*>/g)].map((match) => match[0]);
    expect(chosen).toHaveLength(2);
    for (const tag of chosen) expect(tag).toContain('style="object-position:30% 70%"');
    // The others chose nothing and carry nothing; the stylesheet keys no point to the shared id.
    expect(html.match(/object-position:30% 70%/g)).toHaveLength(2);
    expect(html).not.toMatch(/\[data-id="el-photo"\]\[data-role\] \{ object-position/);
  });

  it("publishes nothing that says which photograph was a sample", () => {
    const { html } = render(photos(), "html");
    expect(html).not.toContain("restaurante-bar.03");
    expect(html).not.toContain("marcador");
  });

  it("draws each entry's alt text with its photograph, in the card and on its page", () => {
    const home = render(photos(), "html").html;
    expect(home.match(/<img [^>]*alt="Mesas del comedor"[^>]*gallery-square/g)).toHaveLength(2);
    const second = render(photos(), "html", {
      pageId: "page-ficha-galeria",
      entryId: "entry-2",
    }).html;
    expect(second).toMatch(/<img [^>]*alt="Mesas del comedor"[^>]*gallery-square/);
  });

  /**
   * **The point holds for every crop, the ficha's cover too** (David's decision of 13 December 2026).
   * The cover places its photograph on the grid inline, and until that day the grid area was written
   * over the point: the ficha's crop kept the middle.
   */
  it("keeps the point on the ficha's cover, beside the grid area the cover places it on", () => {
    const second = render(photos(), "html", {
      pageId: "page-ficha-galeria",
      entryId: "entry-2",
    }).html;
    const tag = second.match(/<img [^>]*gallery-square[^>]*>/)?.[0] ?? "";
    expect(tag).toMatch(/style="grid-column:[^"]*;object-position:30% 70%"/);
    // An entry that chose no point carries only its grid area.
    const first = render(photos(), "html", {
      pageId: "page-ficha-galeria",
      entryId: "entry-1",
    }).html;
    expect(first.match(/<img [^>]*rosario[^>]*>/)?.[0]).not.toContain("object-position");
  });

  /**
   * **A ficha with no photograph never shows the template's in its card** (David's decision of 13 December
   * 2026): «Galería» requires its photograph, so the card shows the hole the catalog gives — whose alt says
   * what it is — and no other entry's photograph either.
   */
  it("shows the hole in the card of a ficha with no photograph, where the gallery requires one", () => {
    const { html } = render(photos(), "html");
    const cards = [...html.matchAll(/<li class="rb-item">([\s\S]*?)<\/li>/g)].map(
      (match) => match[1] ?? "",
    );
    const fourth = cards.filter((card) => card.includes("La cocina"));
    expect(fourth).toHaveLength(2);
    for (const card of fourth) {
      expect(card).toMatch(/<img [^>]*alt="Marcador de foto: aquí irá tu foto"[^>]*src="data:/);
      expect(card).not.toMatch(/rosario|gallery-square/);
    }
  });

  /**
   * **The page of a ficha** (David's decision of 13 December 2026, ADR 0093): with a photograph of its
   * own, its own; with the hole, the hole; with none, the cover its owner put on the page — and putting a
   * photograph on one ficha changes no other ficha's page.
   */
  it("gives each ficha's page its own photograph, the hole, or the owner's cover when it has none", () => {
    const page = (doc: ReturnType<typeof photos>, entryId: string) =>
      render(doc, "html", { pageId: "page-ficha-galeria", entryId }).html;
    const doc = photos();
    expect(srcs(page(doc, "entry-1"))).toContain("assets/rosario.svg");
    expect(srcs(page(doc, "entry-3"))).toContain("MARKER");
    const none = page(doc, "entry-4");
    expect(srcs(none)).toContain("assets/clinica.svg");
    expect(srcs(none)).not.toContain("MARKER");
    expect(none).toContain('alt="La puerta de la taberna"');
  });

  it("changes no other ficha's page when one ficha gets a photograph", () => {
    const page = (doc: ReturnType<typeof photos>, entryId: string) =>
      render(doc, "html", { pageId: "page-ficha-galeria", entryId }).html;
    const before = photos();
    const after = parseDocument({
      ...before,
      collections: before.collections.map((collection) => ({
        ...collection,
        entries: collection.entries.map((entry) =>
          entry.id !== "entry-4"
            ? entry
            : {
                ...entry,
                fields: {
                  ...entry.fields,
                  photo: { kind: "image", src: "assets/physio.svg", alt: "Los fogones" },
                },
              },
        ),
      })),
    });
    for (const entryId of ["entry-1", "entry-2", "entry-3"]) {
      expect(page(after, entryId), entryId).toBe(page(before, entryId));
    }
    expect(srcs(page(after, "entry-4"))).toContain("assets/physio.svg");
    expect(srcs(page(after, "entry-4"))).not.toContain("assets/clinica.svg");
  });

  /** **And a list of words alone draws its fichas' pages as it always did**: the cover its owner put
   * there, on every ficha — `una-pagina-por-ficha`, whose golden is the first page and this the rest. */
  it("draws una-pagina-por-ficha's fichas with the cover its owner put there, as before", () => {
    const words = parseDocument(
      JSON.parse(readFileSync(join(DOCUMENTS_DIR, "una-pagina-por-ficha.json"), "utf8")),
    );
    const page = words.pages.find((candidate) => candidate.binding);
    if (!page) throw new Error("una-pagina-por-ficha has no page per entry");
    const collection = words.collections.find(
      (candidate) => candidate.id === page.binding?.collectionId,
    );
    expect(collection?.entries.length).toBeGreaterThan(1);
    for (const entry of collection?.entries ?? []) {
      const html = render(words, "html", { pageId: page.id, entryId: entry.id }).html;
      expect(srcs(html), entry.id).toContain("assets/barbershop.svg");
    }
  });

  it("gives each entry's page its own photograph", () => {
    const page = "page-ficha-galeria";
    expect(srcs(render(photos(), "html", { pageId: page, entryId: "entry-1" }).html)).toContain(
      "assets/rosario.svg",
    );
    const second = render(photos(), "html", { pageId: page, entryId: "entry-2" }).html;
    expect(srcs(second)).toContain("assets/gallery-square.svg");
    expect(srcs(second)).not.toContain("assets/rosario.svg");
    expect(second).toContain("<h1");
    expect(second).toContain("El comedor");
  });

  it("draws the same photographs in the canvas's target, the point included", () => {
    // `parity.test.ts` walks both trees of every fixture node by node; this says what it means here.
    const fragment = render(photos(), "dom");
    const images = [...fragment.querySelectorAll("img")];
    expect(
      images.map((img) =>
        img.getAttribute("src")?.startsWith("data:") ? "MARKER" : img.getAttribute("src"),
      ),
    ).toEqual(srcs(render(photos(), "html").html));
    expect(
      images.filter((img) => img.getAttribute("style") === "object-position:30% 70%"),
    ).toHaveLength(2);
  });

  it("refuses a photograph bound to words rather than drawing an empty box", () => {
    const doc = photos();
    const broken = {
      ...doc,
      collections: doc.collections.map((collection) => ({
        ...collection,
        entries: collection.entries.map((entry) => ({
          ...entry,
          fields: { ...entry.fields, photo: { text: "no es una foto" } },
        })),
      })),
    };
    expect(() => render(broken, "html")).toThrow(/is a photograph and reads "photo".*holds words/);
  });
});
