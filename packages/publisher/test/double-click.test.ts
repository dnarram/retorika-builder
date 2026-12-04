import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  type ContentElement,
  imageSourcesOf,
  type Page,
  parseDocument,
  type RetorikaDocument,
} from "@retorika/schema";
import { describe, expect, it } from "vitest";
import { buildSite, type SiteBundle } from "../src/index.ts";
import { fixtureFileBundle, fixtureFontBundle } from "./fixtureFonts.ts";

/**
 * The acceptance criterion of phase 0, as a test: "publicar un sitio de una sección …,
 * descargar su ZIP, abrirlo con doble clic y que se vea igual" (protocol Part 14).
 *
 * The line it draws is between what a page *loads* and where it *navigates*. Anything
 * loaded (`src`) must be a file in the bundle, because from file:// there is nothing else.
 * A link may leave the site — a map, an email, a phone number — because following it is
 * the visitor's choice and works the same from disk. What it may never be is a path that
 * only a server resolves: a leading "/", an extensionless page, a directory URL.
 */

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

async function bundleFor(name: string, document: RetorikaDocument): Promise<SiteBundle> {
  const assets = new Map<string, Uint8Array>();
  // A `data:` URI is a complete image inline in the HTML, not a file the bundle needs — the same
  // skip `buildSite`'s own `toBundle` makes. Reached the day a fixture arrived carrying the
  // catalog's placeholder photograph. `imageSourcesOf` is the schema's one walk (ADR 0059), so the
  // header's logo is resolved from `fixtures/assets/` exactly as a photograph is.
  for (const source of imageSourcesOf(document)) {
    if (source.src.startsWith("data:")) continue;
    assets.set(source.src, new Uint8Array(readFileSync(join(FIXTURES_DIR, source.src))));
  }
  return buildSite(document, {
    siteId: name,
    baseUrl: "https://example.test",
    assets,
    fonts: fixtureFontBundle(document),
    files: fixtureFileBundle(document),
  });
}

const ENTITIES: Readonly<Record<string, string>> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
};

/**
 * The renderer always writes `name="escaped value"`, so a regex is exact here.
 *
 * **A `<link>`'s `href` is a load, and is reported as a `src`** (ADR 0054, sprint 28 day 4). The
 * line this file draws is between what a page loads and where it navigates, and the tab's icon is
 * loaded — from `file://` it has to be a file in the bundle exactly as an image does. Read by tag,
 * because the attribute alone cannot tell an `<a href>` from a `<link href>`.
 */
function urlAttributes(html: string): { name: "href" | "src"; value: string }[] {
  return [...html.matchAll(/<([a-z0-9]+)\b[^>]*?\s(href|src)="([^"]*)"/g)].map((match) => ({
    name: match[1] === "link" ? "src" : (match[2] as "href" | "src"),
    value: (match[3] ?? "").replace(/&(amp|lt|gt|quot|#39);/g, (e) => ENTITIES[e] ?? e),
  }));
}

const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
/** Outbound navigation that works identically from file:// and from a server. `sms:` since sprint
 * 42 día 6 (ADR 0089): the phone's messages, handed to the device like `tel:`. WhatsApp is `https:`. */
const OUTBOUND_SCHEMES = ["https:", "mailto:", "tel:", "sms:"];
const INTERNAL_PAGE = /^\.\/([a-z0-9][a-z0-9-]*\.html)(#.*)?$/;

/** Every broken promise in one page, as readable strings; empty means double-click safe. */
/**
 * Every `url(...)` in a page's inlined stylesheet.
 *
 * **Added in sprint 11 day 6, because until then there were none to find.** `@font-face` is the first
 * `url()` this renderer emits, and the attribute scan below could never have seen it: a face is named
 * inside `<style>`, not by a `src` or an `href`. A font file missing from the ZIP would have been a
 * page that looks right and is not — `font-display: swap` hides it behind the fallback — which is the
 * worst shape of incompleteness and the one this whole file exists to refuse.
 */
function cssUrls(html: string): string[] {
  const urls: string[] = [];
  for (const style of html.matchAll(/<style>([\s\S]*?)<\/style>/g)) {
    for (const found of (style[1] ?? "").matchAll(
      /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)/g,
    )) {
      urls.push(found[1] ?? found[2] ?? found[3] ?? "");
    }
  }
  return urls;
}

function doubleClickProblems(bundle: SiteBundle): string[] {
  const paths = new Set(bundle.files.map((f) => f.path));
  const problems: string[] = [];

  for (const page of bundle.files.filter((f) => f.path.endsWith(".html"))) {
    const html = new TextDecoder().decode(page.contents);

    for (const url of cssUrls(html)) {
      const where = `${page.path}: url("${url}")`;
      if (url.startsWith("data:")) continue;
      if (url.startsWith("/") || SCHEME.test(url) || url.includes("..")) {
        problems.push(`${where} is not a relative bundle path`);
      } else if (!paths.has(url)) {
        problems.push(`${where} names no file in the bundle`);
      }
    }

    for (const { name, value } of urlAttributes(html)) {
      const where = `${page.path}: ${name}="${value}"`;

      if (name === "src") {
        // A `data:` image carries its own bytes and resolves against nothing, so it is safe from
        // `file://` by construction — `safeUrl` has already restricted it to `data:image/…`.
        if (value.startsWith("data:image/")) continue;
        if (value.startsWith("/") || SCHEME.test(value) || value.includes("..")) {
          problems.push(`${where} is not a relative bundle path`);
        } else if (!paths.has(value)) {
          problems.push(`${where} names no file in the bundle`);
        }
        continue;
      }

      if (value.startsWith("#")) continue;
      if (SCHEME.test(value)) {
        const scheme = value.slice(0, value.indexOf(":") + 1).toLowerCase();
        if (!OUTBOUND_SCHEMES.includes(scheme)) problems.push(`${where} uses ${scheme}`);
        continue;
      }
      // **A file of the site** (ADR 0091, sprint 43 día 6): `./archivos/<name>.pdf`, which must be a
      // file the bundle carries — the second relative form a link may take, and judged as strictly.
      const file = /^\.\/(archivos\/[a-z0-9-]+\.pdf)$/.exec(value);
      if (file) {
        if (!paths.has(file[1] ?? "")) problems.push(`${where} names no file in the bundle`);
        continue;
      }
      const internal = INTERNAL_PAGE.exec(value);
      if (!internal) {
        problems.push(`${where} is not of the form ./<slug>.html`);
      } else if (!paths.has(internal[1] ?? "")) {
        problems.push(`${where} names no page in the bundle`);
      }
    }
  }
  return problems;
}

function link(id: string, text: string, href: string): ContentElement {
  return {
    id,
    role: "link",
    hidden: false,
    slot: "secondaryAction",
    value: { kind: "link", text, href },
  };
}

/** The fixture's first page, with extra elements appended to its first section. */
function pageWith(base: RetorikaDocument, id: string, slug: string, extra: ContentElement[]): Page {
  const [first] = base.pages;
  const [section] = first?.sections ?? [];
  if (!first || !section) throw new Error("fixture has no section");
  return {
    id,
    slug,
    title: slug,
    sections: [{ ...section, id: `sec-${id}`, content: [...section.content, ...extra] }],
  };
}

/** Three pages linking to each other the way the editor will write them, plus a map. */
function multiPageDocument(base: RetorikaDocument): RetorikaDocument {
  return parseDocument({
    ...base,
    pages: [
      pageWith(base, "home", "inicio", [
        link("el-l1", "Servicios", "./servicios.html"),
        link("el-l2", "Contacto", "./contacto.html#formulario"),
      ]),
      pageWith(base, "services", "servicios", [
        link("el-l3", "Inicio", "./index.html"),
        link("el-l4", "Escríbenos", "mailto:hola@example.test"),
      ]),
      pageWith(base, "contact", "contacto", [
        link("el-l5", "Llámanos", "tel:+34000000000"),
        {
          id: "el-map",
          role: "map",
          hidden: false,
          slot: "secondaryAction",
          value: { kind: "map", label: "Cómo llegar", latitude: 40.4, longitude: -3.7 },
        },
      ]),
    ],
  });
}

const corpus = loadCorpus();
const barbershop = corpus.find((entry) => entry.name === "barbershop-cover")?.document;
/** The one fixture whose type pair names a face that has to be shipped — `classic-display`, which asks
 * for EB Garamond. Every other fixture is on `editorial-serif` and carries no font bytes at all. */
const classicDisplay = corpus.find((entry) => entry.name === "menu-y-paginas")?.document;
if (!barbershop) throw new Error("fixture barbershop-cover is missing");
if (!classicDisplay) throw new Error("fixture menu-y-paginas is missing");

describe("double-click", () => {
  it("every page of every fixture works from file:// with no server", async () => {
    for (const { name, document } of corpus) {
      expect(doubleClickProblems(await bundleFor(name, document)), name).toEqual([]);
    }
  });

  it("a multi-page site links by file name and every link resolves", async () => {
    const bundle = await bundleFor("multi", multiPageDocument(barbershop));

    expect(bundle.files.map((f) => f.path)).toEqual(
      expect.arrayContaining(["index.html", "servicios.html", "contacto.html"]),
    );
    expect(doubleClickProblems(bundle)).toEqual([]);
  });

  it("catches a font the stylesheet names and the bundle does not carry", async () => {
    /**
     * The guard today's work needs, tested by taking the file away rather than by trusting that
     * `buildSite` always puts it there. `buildSite` now refuses to build without the bytes, so this
     * removes the entry afterwards — which is what a wrong `path`, a lost entry or a future caller
     * assembling a bundle by hand would look like.
     *
     * It matters more than it looks: a missing face is invisible on the page, because
     * `font-display: swap` shows the fallback and nothing else changes.
     */
    const complete = await bundleFor("fonts", classicDisplay);
    expect(complete.files.some((f) => f.path.endsWith(".woff2"))).toBe(true);
    expect(doubleClickProblems(complete)).toEqual([]);

    const withoutFaces: SiteBundle = {
      ...complete,
      files: complete.files.filter((f) => !f.path.endsWith(".woff2")),
    };
    const problems = doubleClickProblems(withoutFaces);
    // One per face **per page**: each page carries its own inlined stylesheet, so each one names the
    // faces and each one would break. Derived from the bundle rather than written as a number, because
    // this fixture has three pages and the next one might not.
    const pages = complete.files.filter((f) => f.path.endsWith(".html")).length;
    const faces = complete.files.filter((f) => f.path.endsWith(".woff2")).length;
    expect(pages).toBeGreaterThan(1);
    expect(problems).toHaveLength(pages * faces);
    for (const problem of problems) {
      expect(problem).toMatch(/url\("fonts\/.*\.woff2"\) names no file in the bundle/);
    }
  });

  it.each([
    ["a root-relative link", "/servicios"],
    ["an extensionless link", "servicios"],
    ["a directory link", "./servicios/"],
    ["a plain http link", "http://example.test"],
    ["a file:// link", "file:///Users/cliente/index.html"],
    ["a link to a page that does not exist", "./precios.html"],
  ])("catches %s", async (_label, href) => {
    const doc = parseDocument({
      ...barbershop,
      pages: [pageWith(barbershop, "home", "index", [link("el-bad", "x", href)])],
    });
    // The publisher does not rewrite links (decision 2), so a bad one reaches the page
    // and this suite is what catches it.
    expect(doubleClickProblems(await bundleFor("bad", doc))).toHaveLength(1);
  });
});
