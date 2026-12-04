import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { FAVICON_PATH, faviconSvg, render } from "@retorika/renderer";
import {
  type ContentElement,
  imageSourcesOf,
  invariantTestName,
  parseDocument,
  type RetorikaDocument,
} from "@retorika/schema";
import { describe, expect, it } from "vitest";
import { buildSite } from "../src/index.ts";
import { fixtureFileBundle, fixtureFontBundle } from "./fixtureFonts.ts";

const FIXTURES_DIR = join(import.meta.dirname, "..", "..", "..", "fixtures");
const DOCUMENTS_DIR = join(FIXTURES_DIR, "documents");

function loadCorpus(): { name: string; document: RetorikaDocument }[] {
  return readdirSync(DOCUMENTS_DIR)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map((file) => ({
      name: file.replace(/\.json$/, ""),
      document: parseDocument(JSON.parse(readFileSync(join(DOCUMENTS_DIR, file), "utf8"))),
    }));
}

/**
 * Resolves every image src against fixtures/, the way scripts/build-sample-site.ts does.
 *
 * A `data:` URI is skipped, exactly as `buildSite`'s own `toBundle` skips it: it is a complete
 * image inline in the HTML, not a file that needs a path in the bundle. This helper read every src
 * as a path until `menu-y-paginas` arrived — the first fixture produced by the generator rather
 * than written by hand, and so the first one carrying the catalog's placeholder photograph — and
 * then tried to open a two-kilobyte SVG as a file name.
 */
function assetsFor(doc: RetorikaDocument): Map<string, Uint8Array> {
  const assets = new Map<string, Uint8Array>();
  for (const source of imageSourcesOf(doc)) {
    if (source.src.startsWith("data:")) continue;
    assets.set(source.src, new Uint8Array(readFileSync(join(FIXTURES_DIR, source.src))));
  }
  return assets;
}

const corpus = loadCorpus();
const barbershop = corpus.find((entry) => entry.name === "barbershop-cover")?.document;
if (!barbershop) throw new Error("fixture barbershop-cover is missing");

/** Sets the src of every image, or only of the images on one page. */
function withImageSrc(doc: RetorikaDocument, src: string, onPage?: number): RetorikaDocument {
  const mapElement = (el: ContentElement): ContentElement =>
    el.value?.kind === "image" ? { ...el, value: { ...el.value, src } } : el;
  return {
    ...doc,
    pages: doc.pages.map((page, i) =>
      onPage !== undefined && onPage !== i
        ? page
        : {
            ...page,
            sections: page.sections.map((section) => ({
              ...section,
              content: section.content.map(mapElement),
            })),
          },
    ),
  };
}

function withPages(doc: RetorikaDocument, slugs: string[]): RetorikaDocument {
  const [first] = doc.pages;
  if (!first) throw new Error("fixture has no pages");
  return parseDocument({
    ...doc,
    pages: slugs.map((slug, i) => ({
      ...first,
      id: `page-${i}`,
      slug,
      title: `Página ${i}`,
      // Rule 5: a section id is unique across the document.
      sections: first.sections.map((section) => ({ ...section, id: `${section.id}-${i}` })),
    })),
  });
}

/**
 * The faces a document's type pair obliges the bundle to carry, with their licences.
 *
 * Empty for the fourteen fixtures on `editorial-serif`, and two faces plus one licence for the
 * `classic-display` one — which is the fixture that makes `buildSite` refuse to build without them.
 * Reading them is I/O, which is why the tests that walk the corpus are async from here on.
 */
const fontsFor = (document: RetorikaDocument) => fixtureFontBundle(document);

describe("buildSite", () => {
  it("produces an index.html for every fixture", async () => {
    for (const { name, document } of corpus) {
      const bundle = buildSite(document, {
        siteId: name,
        assets: assetsFor(document),
        fonts: await fontsFor(document),
        files: fixtureFileBundle(document),
      });
      expect(
        bundle.files.map((f) => f.path),
        name,
      ).toContain("index.html");
      expect(bundle.manifest.entry, name).toBe("index.html");
    }
  });

  it("never emits an absolute or parent-relative path", async () => {
    for (const { name, document } of corpus) {
      const bundle = buildSite(document, {
        siteId: name,
        baseUrl: "https://example.test",
        assets: assetsFor(document),
        fonts: await fontsFor(document),
        files: fixtureFileBundle(document),
      });
      for (const file of bundle.files) {
        expect(file.path.startsWith("/"), `${name}: ${file.path}`).toBe(false);
        expect(file.path.includes(".."), `${name}: ${file.path}`).toBe(false);
        expect(file.path.includes("\\"), `${name}: ${file.path}`).toBe(false);
      }
    }
  });

  it("bundles a file for every AssetRef the renderer reports", async () => {
    for (const { name, document } of corpus) {
      const bundle = buildSite(document, {
        siteId: name,
        assets: assetsFor(document),
        fonts: await fontsFor(document),
        files: fixtureFileBundle(document),
      });
      const paths = new Set(bundle.files.map((f) => f.path));
      for (const ref of render(document, "html").assets) {
        // A `data:` URI needs no file: it is already the whole image, inline in the HTML.
        if (ref.src.startsWith("data:")) continue;
        expect(paths.has(`assets/${basename(ref.src)}`), `${name}: ${ref.src}`).toBe(true);
      }
      for (const asset of bundle.manifest.assets) {
        expect(paths.has(asset), `${name}: ${asset}`).toBe(true);
      }
    }
  });

  it("copies asset bytes unchanged", () => {
    const assets = assetsFor(barbershop);
    const bundle = buildSite(barbershop, { siteId: "s", assets });
    const file = bundle.files.find((f) => f.path === "assets/barbershop.svg");
    expect(file?.contents).toEqual(assets.get("assets/barbershop.svg"));
    expect(file?.contentType).toBe("image/svg+xml");
  });

  it("bundles the header's logo under assets/ and points every page's header at it (ADR 0059)", async () => {
    const entry = corpus.find((candidate) => candidate.name === "cabecera-con-marca");
    if (!entry) throw new Error("fixture cabecera-con-marca is missing");
    const assets = assetsFor(entry.document);
    const fonts = await fontsFor(entry.document);
    const bundle = buildSite(entry.document, { siteId: "s", assets, fonts });
    const logo = bundle.files.find((file) => file.path === "assets/logo.png");
    expect(logo?.contents).toEqual(assets.get("assets/logo.png"));
    expect(logo?.contentType).toBe("image/png");
    expect(bundle.manifest.assets).toContain("assets/logo.png");
    const pages = bundle.files.filter((file) => file.path.endsWith(".html"));
    expect(pages.length).toBeGreaterThan(1);
    for (const page of pages) {
      expect(new TextDecoder().decode(page.contents), page.path).toMatch(
        /<img [^>]*class="rb-logo"[^>]*src="assets\/logo\.png"/,
      );
    }
    // The logo is a src the document names, so a bundle without its bytes is refused like one
    // without a photograph's — the same line, through the same walk.
    const withoutLogo = new Map([...assets].filter(([src]) => src !== "assets/logo.png"));
    expect(() => buildSite(entry.document, { siteId: "s", assets: withoutLogo, fonts })).toThrow(
      /missing asset.*assets\/logo\.png/,
    );
  });

  it("throws on a missing asset rather than publishing a broken image", () => {
    expect(() => buildSite(barbershop, { siteId: "s", assets: new Map() })).toThrow(
      /missing asset.*assets\/barbershop\.svg/,
    );
  });

  it("rewrites image src to assets/<basename> and leaves the input untouched", () => {
    const doc = withImageSrc(barbershop, "uploads/2026/photo.svg");
    const before = JSON.stringify(doc);
    const bundle = buildSite(doc, {
      siteId: "s",
      assets: new Map([["uploads/2026/photo.svg", new Uint8Array([60, 115, 118, 103, 62])]]),
    });

    const index = new TextDecoder().decode(
      bundle.files.find((f) => f.path === "index.html")?.contents,
    );
    expect(index).toContain('src="assets/photo.svg"');
    expect(index).not.toContain("uploads/2026");
    expect(bundle.manifest.assets).toEqual(["assets/photo.svg"]);
    expect(JSON.stringify(doc)).toBe(before);
  });

  it("does not touch any href", () => {
    const bundle = buildSite(barbershop, { siteId: "s", assets: assetsFor(barbershop) });
    const index = new TextDecoder().decode(
      bundle.files.find((f) => f.path === "index.html")?.contents,
    );
    expect(index).toContain('href="#reservas"');
  });

  it("throws when two different srcs share a basename", () => {
    const twoPages = withPages(barbershop, ["inicio", "otra"]);
    const doc = withImageSrc(withImageSrc(twoPages, "a/photo.svg", 0), "b/photo.svg", 1);
    const bytes = new Uint8Array([1]);
    expect(() =>
      buildSite(doc, {
        siteId: "s",
        assets: new Map([
          ["a/photo.svg", bytes],
          ["b/photo.svg", bytes],
        ]),
      }),
    ).toThrow(/same file name/);
  });

  it.each([
    ["an unsafe asset name", "photos/..", /unsafe asset name/],
    ["a hidden asset name", "photos/.htaccess", /unsafe asset name/],
    ["a query string", "photo.svg?v=2", /unsafe asset name/],
    ["an unknown extension", "assets/notes.pdf", /unsupported asset type/],
  ])("throws on %s", (_label, src, message) => {
    const doc = withImageSrc(barbershop, src);
    expect(() =>
      buildSite(doc, { siteId: "s", assets: new Map([[src, new Uint8Array([1])]]) }),
    ).toThrow(message);
  });

  it("leaves a data: URI image inline, needing no asset file at all", () => {
    // The generator's placeholder photo (ADR 0011 has no photobank yet) is a data: URI
    // precisely so no publisher wiring is needed to carry it into the ZIP.
    const src = "data:image/svg+xml,%3Csvg%3E%3C%2Fsvg%3E";
    const doc = withImageSrc(barbershop, src);
    const bundle = buildSite(doc, { siteId: "s", assets: new Map() });
    const index = new TextDecoder().decode(
      bundle.files.find((f) => f.path === "index.html")?.contents,
    );
    expect(index).toContain(src);
    expect(bundle.manifest.assets).toEqual([]);
    expect(bundle.files.some((f) => f.path.startsWith("assets/"))).toBe(false);
  });

  it("never places the manifest in files", async () => {
    for (const { name, document } of corpus) {
      const bundle = buildSite(document, {
        siteId: name,
        baseUrl: "https://example.test",
        assets: assetsFor(document),
        fonts: await fontsFor(document),
        files: fixtureFileBundle(document),
      });
      const serialised = JSON.stringify(bundle.manifest);
      for (const file of bundle.files) {
        expect(file.path, name).not.toMatch(/manifest|\.json$/i);
        expect(new TextDecoder().decode(file.contents), name).not.toContain(serialised);
      }
    }
  });

  /**
   * Every document of the corpus, built twice: a loop whose time is the corpus's size times a
   * deflate of the fonts two of its documents ship. Measured 0.5 s on 29 October 2026 on the
   * laptop, and 5 s — the default, hit — on a cold CI runner the same morning, with no change to the
   * corpus that day. The bound is the loop's, not the default's.
   */
  it(`${invariantTestName("INV_5")} (publisher bundle)`, async () => {
    for (const { name, document } of corpus) {
      const options = {
        siteId: name,
        baseUrl: "https://example.test",
        assets: assetsFor(document),
        fonts: await fontsFor(document),
        files: fixtureFileBundle(document),
      };
      expect(buildSite(document, options), name).toEqual(buildSite(document, options));
    }
  }, 30_000);

  it("emits sitemap.xml only with a baseUrl, and robots.txt always", () => {
    const assets = assetsFor(barbershop);
    const download = buildSite(barbershop, { siteId: "s", assets });
    const served = buildSite(barbershop, { siteId: "s", baseUrl: "https://example.test", assets });

    const paths = (b: typeof download) => b.files.map((f) => f.path);
    const text = (b: typeof download, path: string) =>
      new TextDecoder().decode(b.files.find((f) => f.path === path)?.contents);

    expect(paths(download)).not.toContain("sitemap.xml");
    expect(paths(download)).toContain("robots.txt");
    expect(text(download, "robots.txt")).not.toMatch(/sitemap/i);

    expect(paths(served)).toContain("sitemap.xml");
    expect(text(served, "robots.txt")).toContain("Sitemap: https://example.test/sitemap.xml");
    expect(text(served, "sitemap.xml")).toContain("<loc>https://example.test/index.html</loc>");
  });

  it.each([
    ["a trailing slash", "https://example.test/"],
    ["a path", "https://example.test/site"],
    ["a relative URL", "example.test"],
    ["a non-http scheme", "ftp://example.test"],
  ])("throws on a baseUrl with %s", (_label, baseUrl) => {
    expect(() =>
      buildSite(barbershop, { siteId: "s", baseUrl, assets: assetsFor(barbershop) }),
    ).toThrow(/baseUrl/);
  });

  it("writes the first page as index.html and every other page as <slug>.html", () => {
    const doc = withPages(barbershop, ["inicio", "servicios", "contacto"]);
    const bundle = buildSite(doc, { siteId: "s", assets: assetsFor(doc) });

    expect(bundle.manifest.pages).toEqual([
      { slug: "inicio", path: "index.html", title: "Página 0" },
      { slug: "servicios", path: "servicios.html", title: "Página 1" },
      { slug: "contacto", path: "contacto.html", title: "Página 2" },
    ]);
    const servicios = new TextDecoder().decode(
      bundle.files.find((f) => f.path === "servicios.html")?.contents,
    );
    expect(servicios).toContain('data-page="page-1"');
    expect(bundle.files.map((f) => f.path)).toEqual([...bundle.files.map((f) => f.path)].sort());
  });

  it("throws on a later page named index, which no earlier layer can catch", () => {
    // The only slug problem that is still this package's to find. `index.html` is the entry
    // whatever the first page is slugged, so a *later* page slugged `index` would take the file
    // from it — and nothing upstream knows that, because "index" is a perfectly good slug and
    // there is only one of it in the document. Every other case moved to the schema with ADR
    // 0022; see the block below.
    const doc = withPages(barbershop, ["inicio", "index"]);
    expect(() => buildSite(doc, { siteId: "s", assets: assetsFor(doc) })).toThrow(/slug collision/);
  });

  it.each([
    ["a duplicate slug", ["inicio", "servicios", "servicios"], /appears more than once/],
    ["an unsafe slug", ["inicio", "../fuera"], /slug is lowercase/],
    ["an uppercase slug", ["inicio", "Servicios"], /slug is lowercase/],
  ])(
    "no longer reaches this package with %s: the schema refuses it first",
    (_l, slugs, message) => {
      // These used to be asserted against `buildSite`, which is the last thing that runs before a
      // ZIP is written — so a bad slug surfaced as a 500 at the moment of download. ADR 0022 moved
      // the rules to `packages/schema`, and what this now pins is that the document cannot even be
      // built. `withPages` parses, so the throw happens there.
      expect(() => withPages(barbershop, slugs)).toThrow(message);
    },
  );

  it("still refuses an unsafe slug that never went through parseDocument", () => {
    // The backstop, and why it stays. `buildSite` takes a `RetorikaDocument`, and a type is not a
    // runtime guarantee: a caller that built the object by hand, or cast one, reaches the line
    // where a slug becomes a file name. Same reasoning as `/api/download` re-sniffing photo bytes
    // the browser already checked — the earlier check is convenience, this one is the guarantee.
    const doc = withPages(barbershop, ["inicio", "servicios"]);
    const forged = {
      ...doc,
      pages: doc.pages.map((page, i) => (i === 1 ? { ...page, slug: "../fuera" } : page)),
    } as RetorikaDocument;
    expect(() => buildSite(forged, { siteId: "s", assets: assetsFor(doc) })).toThrow(/unsafe slug/);
  });

  it("records the source schemaVersion and the siteId in the manifest", () => {
    const bundle = buildSite(barbershop, { siteId: "site-42", assets: assetsFor(barbershop) });
    expect(bundle.manifest.siteId).toBe("site-42");
    expect(bundle.manifest.schemaVersion).toBe(barbershop.schemaVersion);
  });
});

/**
 * What a shared link reads, once the document is a bundle (ADR 0029).
 *
 * **These are the publisher's half and could not be tested anywhere else.** `og:url` needs a page's
 * file name, which only `buildSite` decides, and `og:image` names a path that has to *be* in the
 * ZIP — a claim about files, not about a string.
 */
describe("the tags a shared link reads", () => {
  const document = () => {
    const found = loadCorpus().find((entry) => entry.name === "enlace-compartido");
    if (!found) throw new Error("fixture enlace-compartido is missing");
    return found.document;
  };

  const htmlOf = (bundle: { files: { path: string; contents: Uint8Array }[] }, path: string) => {
    const file = bundle.files.find((candidate) => candidate.path === path);
    if (!file) throw new Error(`no ${path} in the bundle`);
    return new TextDecoder().decode(file.contents);
  };

  it("points og:image at a file that is actually in the ZIP", () => {
    // **The test David asked for, and the one that matters most.** An og:image pointing at a file
    // that does not travel is worse than no og:image: the card renders broken rather than plain.
    const doc = document();
    const bundle = buildSite(doc, { siteId: "taberna", assets: assetsFor(doc) });
    const html = htmlOf(bundle, "index.html");

    const match = /<meta property="og:image" content="([^"]+)">/.exec(html);
    expect(match, "no og:image was emitted").not.toBeNull();
    const url = new URL(match?.[1] ?? "");
    expect(url.origin).toBe("https://tabernadelpuerto.es");

    const path = url.pathname.replace(/^\//, "");
    expect(
      bundle.files.map((file) => file.path),
      `og:image names "${path}", which is not a file in the bundle`,
    ).toContain(path);
  });

  it("names the origin itself for the entry page", () => {
    const doc = document();
    const bundle = buildSite(doc, { siteId: "taberna", assets: assetsFor(doc) });
    expect(htmlOf(bundle, "index.html")).toContain(
      '<meta property="og:url" content="https://tabernadelpuerto.es">',
    );
  });

  it("names the file the publisher chose for a second page, and never a guess", () => {
    // One authority for what a page is called. A second opinion in the renderer would be a URL that
    // disagrees with the file sitting beside it.
    const doc = document();
    const home = doc.pages[0];
    if (!home) throw new Error("no home page");
    const second = parseDocument({
      ...doc,
      pages: [home, { ...home, id: "carta", slug: "la-carta", title: "La carta", sections: [] }],
    });
    const bundle = buildSite(second, { siteId: "taberna", assets: assetsFor(second) });
    expect(bundle.files.map((file) => file.path)).toContain("la-carta.html");
    expect(htmlOf(bundle, "la-carta.html")).toContain(
      '<meta property="og:url" content="https://tabernadelpuerto.es/la-carta.html">',
    );
  });

  it("emits neither tag for a document with no origin, which is every other fixture", async () => {
    for (const entry of loadCorpus()) {
      if (entry.document.siteUrl !== undefined) continue;
      const bundle = buildSite(entry.document, {
        siteId: "x",
        assets: assetsFor(entry.document),
        fonts: await fontsFor(entry.document),
        files: fixtureFileBundle(entry.document),
      });
      const html = htmlOf(bundle, "index.html");
      expect(html, entry.name).not.toContain("og:image");
      expect(html, entry.name).not.toContain("og:url");
    }
  });
});

describe("a page drawn per entry (ADR 0040)", () => {
  const entry = () => {
    const found = corpus.find((candidate) => candidate.name === "una-pagina-por-ficha");
    if (!found) throw new Error("the twelve-entry fixture is missing from the corpus");
    return found;
  };

  it("writes one file per entry, named after its slug, and none for the template itself", async () => {
    const { document } = entry();
    const bundle = buildSite(document, {
      siteId: "fichas",
      assets: assetsFor(document),
      fonts: await fontsFor(document),
    });
    const pages = bundle.files.filter((file) => file.path.endsWith(".html")).map((f) => f.path);
    expect(pages).toHaveLength(13);
    expect(pages).toContain("index.html");
    expect(pages).toContain("ensaladilla-rusa.html");
    expect(pages).toContain("albondigas-de-la-abuela.html");
    expect(pages).not.toContain("ficha-de-plato.html");
    // Each file is drawn for its own entry, titled by it.
    const pulpo = bundle.files.find((file) => file.path === "pulpo-a-la-gallega.html");
    const html = new TextDecoder().decode(pulpo?.contents);
    expect(html).toContain("<title>Pulpo a la gallega — Taberna del Puerto</title>");
    expect(html).toContain("Sobre cama de patata");
    expect(html).not.toContain("Ensaladilla rusa");
    expect(html).not.toContain("data-entry");
  });

  it("lists every drawn file in the manifest and so in the sitemap, with the entry's title", async () => {
    const { document } = entry();
    const bundle = buildSite(document, {
      siteId: "fichas",
      baseUrl: "https://tabernadelpuerto.es",
      assets: assetsFor(document),
      fonts: await fontsFor(document),
    });
    expect(bundle.manifest.pages).toHaveLength(13);
    expect(bundle.manifest.pages.find((page) => page.path === "jamon-iberico.html")).toEqual({
      slug: "jamon-iberico",
      path: "jamon-iberico.html",
      title: "Jamón ibérico",
    });
    const sitemap = new TextDecoder().decode(
      bundle.files.find((file) => file.path === "sitemap.xml")?.contents,
    );
    expect(sitemap).toContain("<loc>https://tabernadelpuerto.es/jamon-iberico.html</loc>");
    expect(sitemap).not.toContain("ficha-de-plato");
    expect([...sitemap.matchAll(/<loc>/g)]).toHaveLength(13);
  });

  it("refuses an entry with no slug, rather than inventing a file name", async () => {
    const { document } = entry();
    const unslugged = {
      ...document,
      collections: document.collections.map((collection) => ({
        ...collection,
        entries: collection.entries.map((e, index) => {
          if (index !== 0) return e;
          const { slug: _dropped, ...rest } = e;
          return rest;
        }),
      })),
    };
    expect(() =>
      buildSite(unslugged, { siteId: "fichas", assets: assetsFor(document), fonts: new Map() }),
    ).toThrow(/has no slug to be drawn under/);
  });
});

describe("the tab's icon (ADR 0054)", () => {
  it("is one favicon.svg at the root of every bundle, linked by every page", async () => {
    for (const { name, document } of corpus) {
      const bundle = buildSite(document, {
        siteId: name,
        assets: assetsFor(document),
        fonts: await fontsFor(document),
        files: fixtureFileBundle(document),
      });
      const icons = bundle.files.filter((file) => file.path === FAVICON_PATH);
      expect(icons, name).toHaveLength(1);
      expect(icons[0]?.contentType, name).toBe("image/svg+xml");
      expect(new TextDecoder().decode(icons[0]?.contents), name).toBe(
        faviconSvg(document.theme, document.siteName),
      );
      for (const page of bundle.files.filter((file) => file.path.endsWith(".html"))) {
        const html = new TextDecoder().decode(page.contents);
        expect(html.match(/<link rel="icon"[^>]*>/g), `${name} ${page.path}`).toEqual([
          `<link rel="icon" type="image/svg+xml" href="${FAVICON_PATH}">`,
        ]);
      }
    }
  });

  it("is not in the manifest, which says what serve needs and serve needs nothing of it", () => {
    const bundle = buildSite(barbershop, { siteId: "b", assets: assetsFor(barbershop) });
    expect(JSON.stringify(bundle.manifest)).not.toContain(FAVICON_PATH);
  });
});
