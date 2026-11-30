// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { ESCAPE_STAYS_IN, escapeStaysIn, focusAfterPanelClose } from "../src/editor/railLayout.ts";

/**
 * **Escape closes a rail panel in both layouts, and the keyboard goes back to where the panel was
 * opened from** (sprint 42 día 3; sprint 37 día 3 for the radial half). What is here is the two pure
 * answers `EditorShell` asks: where the focus returns, and which targets keep an Escape for
 * themselves. The walk «sprint 42 día 3» presses the key in the real editor.
 */

describe("focusAfterPanelClose", () => {
  it("sends the keyboard to the hub in the radial layout, whatever the tool", () => {
    expect(focusAfterPanelClose("radial", "pages")).toEqual({ kind: "hub" });
    expect(focusAfterPanelClose("radial", "menu")).toEqual({ kind: "hub" });
  });

  it("sends it to the panel's own rail button in the fixed rail — and on the phone, whose layout is undefined", () => {
    expect(focusAfterPanelClose("fixed", "pages")).toEqual({ kind: "rail", tool: "pages" });
    expect(focusAfterPanelClose(undefined, "photos")).toEqual({ kind: "rail", tool: "photos" });
  });
});

describe("what keeps an Escape for itself", () => {
  const html = (markup: string): Element => {
    document.body.innerHTML = markup;
    const el = document.body.querySelector("[data-at]");
    if (!el) throw new Error("no [data-at] in the markup");
    return el;
  };

  it("a field being written: text, textarea, select, contenteditable", () => {
    expect(escapeStaysIn(html('<input data-at type="text">'))).toBe(true);
    expect(escapeStaysIn(html("<input data-at>"))).toBe(true);
    expect(escapeStaysIn(html('<input data-at type="url">'))).toBe(true);
    expect(escapeStaysIn(html("<textarea data-at></textarea>"))).toBe(true);
    expect(escapeStaysIn(html("<select data-at><option>a</option></select>"))).toBe(true);
    expect(escapeStaysIn(html('<div contenteditable="true"><b data-at>x</b></div>'))).toBe(true);
  });

  it("a dialog the panel opened, from anywhere inside it", () => {
    expect(
      escapeStaysIn(html('<div role="dialog" aria-modal="true"><button data-at>No</button></div>')),
    ).toBe(true);
  });

  it("not a radio, a checkbox or a button: Escape on a segment of «Menú» closes the panel (sprint 39's finding)", () => {
    expect(escapeStaysIn(html('<input data-at type="radio" name="s">'))).toBe(false);
    expect(escapeStaysIn(html('<input data-at type="checkbox">'))).toBe(false);
    expect(escapeStaysIn(html("<button data-at>Cerrar</button>"))).toBe(false);
    expect(escapeStaysIn(html('<li data-at tabindex="-1">Inicio</li>'))).toBe(false);
  });

  it("is one selector the shell reads, and it names the two kinds it lets through", () => {
    expect(ESCAPE_STAYS_IN).toContain(':not([type="radio"])');
    expect(ESCAPE_STAYS_IN).toContain(':not([type="checkbox"])');
  });
});
