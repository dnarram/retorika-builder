import { describe, expect, it } from "vitest";
import { listDeadDestinations } from "../src/destinations.ts";
import type { ContentElement, RetorikaDocument } from "../src/document.ts";
import {
  addFile,
  fileIdOf,
  linksToFile,
  MAX_FILES,
  publishedFileName,
  publishedFilePaths,
  referencedFileIds,
  type SiteFile,
  storedFileName,
} from "../src/files.ts";
import { parseDocument } from "../src/parse.ts";
import { type Theme, TOKEN_KEYS } from "../src/tokens.ts";

/**
 * **A file a button leads to** (ADR 0091, sprint 43 día 6): the record in the document, the name it is
 * published under, which links lead to it, and the verb that attaches it without ever spending one of
 * the three on a file no button uses.
 */

const theme = Object.fromEntries(TOKEN_KEYS.map((key) => [key, `value-${key}`])) as Theme;

function link(id: string, href: string, hidden = false, target?: "blank"): ContentElement {
  return {
    id,
    role: "button",
    hidden,
    slot: id,
    value: { kind: "link", text: id, href, ...(target ? { target } : {}) },
  };
}

function site(content: ContentElement[], files?: SiteFile[]): RetorikaDocument {
  return {
    schemaVersion: "1.27.0",
    id: "doc-carta",
    siteName: "Taberna",
    theme,
    collections: [],
    ...(files ? { files } : {}),
    pages: [
      {
        id: "home",
        slug: "index",
        title: "Taberna",
        sections: [
          {
            id: "sec-cover",
            preset: { catalogId: "cover", variantId: "image-right" },
            source: "catalog",
            layout: null,
            content,
          },
        ],
      },
    ],
  };
}

const CARTA: SiteFile = { id: "3f9a7c21", name: "Carta de otoño.pdf", bytes: 120_000 };
const PRECIOS: SiteFile = { id: "0c4e9b17", name: "Carta de otoño.pdf", bytes: 80_000 };

describe("the names", () => {
  it("stores a file under archivo-<id>.pdf and reads the id back from its link", () => {
    expect(storedFileName("3f9a7c21")).toBe("archivo-3f9a7c21.pdf");
    expect(fileIdOf("archivo:3f9a7c21")).toBe("3f9a7c21");
    expect(fileIdOf(" archivo:3f9a7c21 ")).toBe("3f9a7c21");
    for (const href of ["archivo:", "archivo:3F9A7C21", "archivo:../x", "./archivos/carta.pdf"]) {
      expect(fileIdOf(href), href).toBeUndefined();
    }
  });

  it("publishes it under a clean, unique name, in the order the document lists the files", () => {
    expect(publishedFileName("Carta de otoño.pdf", [])).toBe("carta-de-otono.pdf");
    expect(publishedFileName("¿¡!?.pdf", [])).toBe("archivo.pdf");
    const paths = publishedFilePaths(site([], [CARTA, PRECIOS]));
    expect([...paths]).toEqual([
      ["3f9a7c21", "archivos/carta-de-otono.pdf"],
      ["0c4e9b17", "archivos/carta-de-otono-2.pdf"],
    ]);
  });
});

describe("which links lead to a file", () => {
  const doc = site(
    [
      link("el-a", "archivo:3f9a7c21"),
      link("el-b", "archivo:0c4e9b17", true),
      link("el-c", "https://reservas.example.com"),
    ],
    [CARTA, PRECIOS],
  );

  it("counts visible links for what ships, and every link for what the document still uses", () => {
    expect(referencedFileIds(doc)).toEqual(["3f9a7c21"]);
    expect(referencedFileIds(doc, false)).toEqual(["0c4e9b17", "3f9a7c21"]);
  });

  it("names the visible links to one file, for «Quitar el enlace»", () => {
    expect(linksToFile(doc, "3f9a7c21")).toEqual([{ sectionId: "sec-cover", elementId: "el-a" }]);
    expect(linksToFile(doc, "0c4e9b17")).toEqual([]);
  });
});

describe("addFile", () => {
  it("adds a file, keeps the ones a link still names (hidden ones too), and drops the rest", () => {
    const stale: SiteFile = { id: "deadbeef", name: "vieja.pdf", bytes: 10 };
    const doc = site(
      [link("el-a", "archivo:3f9a7c21"), link("el-b", "archivo:0c4e9b17", true)],
      [CARTA, PRECIOS, stale],
    );
    const next: SiteFile = { id: "11223344", name: "nueva.pdf", bytes: 99 };
    expect((addFile(doc, next).files ?? []).map((file) => file.id)).toEqual([
      "3f9a7c21",
      "0c4e9b17",
      "11223344",
    ]);
  });

  it("replaces a file's record under the same id, never a second copy", () => {
    const doc = site([link("el-a", "archivo:3f9a7c21")], [CARTA]);
    const again = addFile(doc, { ...CARTA, name: "Carta nueva.pdf", bytes: 4 });
    expect(again.files).toEqual([{ ...CARTA, name: "Carta nueva.pdf", bytes: 4 }]);
  });

  it(`refuses a ${MAX_FILES + 1}th file the site's links still use`, () => {
    const files = ["a1a1a1a1", "b2b2b2b2", "c3c3c3c3"].map((id) => ({
      id,
      name: `${id}.pdf`,
      bytes: 1,
    }));
    const doc = site(
      files.map((file) => link(`el-${file.id}`, `archivo:${file.id}`)),
      files,
    );
    expect(() => addFile(doc, { id: "d4d4d4d4", name: "cuarta.pdf", bytes: 1 })).toThrow(/addFile/);
  });
});

describe("the document", () => {
  it("parses files and a link to one that opens a new tab", () => {
    expect(() =>
      parseDocument(site([link("el-a", "archivo:3f9a7c21", false, "blank")], [CARTA])),
    ).not.toThrow();
  });

  it("refuses a file over the cap, two files with one id, and four files", () => {
    expect(() => parseDocument(site([], [{ ...CARTA, bytes: 5 * 1024 * 1024 + 1 }]))).toThrow();
    expect(() => parseDocument(site([], [CARTA, { ...PRECIOS, id: CARTA.id }]))).toThrow();
    const four = ["a1a1a1a1", "b2b2b2b2", "c3c3c3c3", "d4d4d4d4"].map((id) => ({
      id,
      name: "x.pdf",
      bytes: 1,
    }));
    expect(() => parseDocument(site([], four))).toThrow();
  });

  /** One line of the closed list: alive when listed, dead when not (ADR 0091). */
  it("judges a link to a file alive only when the document lists it", () => {
    expect(listDeadDestinations(site([link("el-a", "archivo:3f9a7c21")], [CARTA]))).toEqual([]);
    const dead = listDeadDestinations(site([link("el-a", "archivo:0c4e9b17")], [CARTA]));
    expect(dead.map((entry) => entry.elementId)).toEqual(["el-a"]);
    expect(listDeadDestinations(site([link("el-a", "archivo:nada")], [CARTA]))).toHaveLength(1);
  });
});
