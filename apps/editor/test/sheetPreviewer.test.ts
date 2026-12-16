// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { FONT_CSS_ATTRIBUTE, PAGE_CSS_ATTRIBUTE } from "../src/editor/patchCanvas.ts";
import { sheetPreviewer } from "../src/editor/sheetPreviewer.ts";

/**
 * **An época under the mouse** (sprint 45 día 9): the stylesheet the page would have, written into the
 * canvas's two sheets as chrome, put back on leaving, forgotten on pressing and by a patch.
 */
const FACE = '@font-face {\n  font-family: "Rokkitt";\n  src: url("fonts/rokkitt.woff2");\n}';

function canvas(split: boolean): Document {
  const doc = document.implementation.createHTMLDocument("canvas");
  const page = doc.createElement("style");
  if (split) {
    page.setAttribute(PAGE_CSS_ATTRIBUTE, "1");
    const fonts = doc.createElement("style");
    fonts.setAttribute(FONT_CSS_ATTRIBUTE, "1");
    fonts.textContent = "\n/* faces of today */\n";
    doc.head.append(fonts);
  }
  page.textContent = "\nh1 { color: red; }\n";
  doc.head.append(page);
  return doc;
}
const sheet = (doc: Document, attribute: string) =>
  doc.querySelector(`style[${attribute}]`)?.textContent ?? "";
const firstStyle = (doc: Document) => doc.head.querySelector("style")?.textContent ?? "";

const previewed = `/* Self-hosted faces. Relative to this file, so a double-clicked page finds them. */\n${FACE}\nh1 { color: brown; }`;

describe("sheetPreviewer", () => {
  it("writes the faces into their sheet and the rest into the page's, and puts both back on leaving", () => {
    const doc = canvas(true);
    const preview = sheetPreviewer<string>(
      () => doc,
      () => previewed,
    );
    preview.show("retro");
    expect(sheet(doc, PAGE_CSS_ATTRIBUTE)).toContain("h1 { color: brown; }");
    expect(sheet(doc, PAGE_CSS_ATTRIBUTE)).not.toContain("@font-face");
    expect(sheet(doc, FONT_CSS_ATTRIBUTE)).toContain("Rokkitt");
    preview.end("restore");
    expect(sheet(doc, PAGE_CSS_ATTRIBUTE)).toBe("\nh1 { color: red; }\n");
    expect(sheet(doc, FONT_CSS_ATTRIBUTE)).toBe("\n/* faces of today */\n");
  });

  it("keeps the faces inside the page's sheet before the first patch has split them out", () => {
    const doc = canvas(false);
    const preview = sheetPreviewer<string>(
      () => doc,
      () => previewed,
    );
    preview.show("retro");
    expect(firstStyle(doc)).toContain("Rokkitt");
    expect(firstStyle(doc)).toContain("h1 { color: brown; }");
    preview.end("restore");
    expect(firstStyle(doc)).toBe("\nh1 { color: red; }\n");
  });

  it("forgets on a press, and a patch's clear forgets too: nothing is put back after either", () => {
    const doc = canvas(true);
    const preview = sheetPreviewer<string>(
      () => doc,
      () => previewed,
    );
    preview.show("retro");
    preview.end("keep");
    preview.end("restore");
    expect(sheet(doc, PAGE_CSS_ATTRIBUTE)).toContain("brown");
    preview.show("retro");
    preview.clear();
    preview.end("restore");
    expect(sheet(doc, PAGE_CSS_ATTRIBUTE)).toContain("brown");
  });

  it("puts the first back before showing a second, so leaving the second restores the page's own", () => {
    const doc = canvas(true);
    const preview = sheetPreviewer<string>(
      () => doc,
      (id) => `h1 { color: ${id}; }`,
    );
    preview.show("brown");
    preview.show("navy");
    expect(sheet(doc, PAGE_CSS_ATTRIBUTE)).toContain("navy");
    preview.end("restore");
    expect(sheet(doc, PAGE_CSS_ATTRIBUTE)).toBe("\nh1 { color: red; }\n");
  });

  it("does nothing on a canvas not parsed yet", () => {
    const preview = sheetPreviewer<string>(
      () => null,
      () => previewed,
    );
    expect(() => {
      preview.show("retro");
      preview.end("restore");
    }).not.toThrow();
  });
});
