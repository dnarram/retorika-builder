import { describe, expect, it } from "vitest";
import {
  fileRefusal,
  MAX_FILE_BYTES,
  mintFileId,
  publishedFileName,
  sniffPdf,
  storedFileName,
  storedFileType,
} from "../src/editor/fileBytes.ts";

/**
 * What a file a button leads to may be (sprint 43 día 5): a PDF, by its five-byte signature, under
 * 5 MiB, stored as `archivo-<id>.pdf` and published under a clean name the owner recognises.
 */

const PDF = new TextEncoder().encode("%PDF-1.7\n%âãÏÓ\n1 0 obj\n<<>>\nendobj\n");
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

describe("sniffPdf", () => {
  it("reads a PDF by its five bytes, whatever its version", () => {
    expect(sniffPdf(PDF)).toBe(true);
    expect(sniffPdf(new TextEncoder().encode("%PDF-2.0"))).toBe(true);
  });

  it("refuses a PNG renamed .pdf, four bytes of the signature, and nothing", () => {
    expect(sniffPdf(PNG)).toBe(false);
    expect(sniffPdf(new TextEncoder().encode("%PDF"))).toBe(false);
    expect(sniffPdf(new TextEncoder().encode("hola %PDF-1.4"))).toBe(false);
    expect(sniffPdf(new Uint8Array())).toBe(false);
  });
});

describe("fileRefusal", () => {
  it("refuses by size before it looks at a byte, and says which", () => {
    expect(fileRefusal(MAX_FILE_BYTES + 1, PDF)).toBe("tooLarge");
    expect(fileRefusal(MAX_FILE_BYTES + 1, PNG)).toBe("tooLarge");
    expect(fileRefusal(MAX_FILE_BYTES, PDF)).toBeNull();
    expect(fileRefusal(1200, PNG)).toBe("notPdf");
  });
});

describe("the stored name", () => {
  it("is archivo-<id>.pdf, and nothing else is a name this product mints", () => {
    expect(storedFileName("3f9a7c21")).toBe("archivo-3f9a7c21.pdf");
    expect(storedFileType("archivo-3f9a7c21.pdf")).toBe("application/pdf");
    for (const name of ["carta.pdf", "archivo-3F9A7C21.pdf", "archivo-3f9a7c2.pdf", "../x.pdf"]) {
      expect(() => storedFileType(name), name).toThrow(/not a name this product mints/);
    }
  });

  it("mints an id no file of the site already has", () => {
    const id = mintFileId(["3f9a7c21"]);
    expect(id).toMatch(/^[0-9a-f]{8}$/);
    expect(id).not.toBe("3f9a7c21");
  });
});

describe("publishedFileName", () => {
  it("makes the owner's name a clean file name: no accents, no spaces, lower case, .pdf", () => {
    expect(publishedFileName("Carta de otoño.pdf", [])).toBe("carta-de-otono.pdf");
    expect(publishedFileName("  MENÚ   del día (2026) .PDF", [])).toBe("menu-del-dia-2026.pdf");
  });

  it("falls back to «archivo» when nothing of the name survives, and caps it at 80", () => {
    expect(publishedFileName("¿¡!?.pdf", [])).toBe("archivo.pdf");
    expect(publishedFileName(`${"a".repeat(200)}.pdf`, [])).toBe(`${"a".repeat(80)}.pdf`);
  });

  it("is unique among the names already taken", () => {
    expect(publishedFileName("Carta.pdf", ["carta.pdf"])).toBe("carta-2.pdf");
    expect(publishedFileName("carta", ["carta.pdf", "carta-2.pdf"])).toBe("carta-3.pdf");
  });
});
