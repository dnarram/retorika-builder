// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { holderStops, holderTabTarget, isCanvasTab } from "../src/editor/holderTab.ts";

/**
 * Tab inside the section that holds the keyboard (sprint 45 día 2, note in ADR 0052): which presses
 * are the canvas's, which elements are the holder's stops, and where a press goes. Nothing is laid
 * out here, so «drawn» is given; the walk «sprint 45 día 2» and the engines tour measure the real
 * thing, in Chromium and in WebKit.
 */

/** The selector `Editor.tsx` passes (`CANVAS_STOP`), written out so a change there is a change here. */
const STOP = "[data-id], a[href], button, input, select, textarea, [tabindex]";

function section(): { doc: Document; holder: HTMLElement; byName: (name: string) => HTMLElement } {
  const doc = document.implementation.createHTMLDocument("");
  doc.body.innerHTML = `
    <section data-section="sec-a" tabindex="0">
      <div class="rb-actions">
        <button data-name="up" tabindex="0" disabled>Subir</button>
        <button data-name="down" tabindex="0">Bajar</button>
        <button data-name="fields" tabindex="0">Campos</button>
      </div>
      <h2 data-id="el-head" data-name="head" tabindex="0">Qué ponemos</h2>
      <div class="rb-toolbar">
        <button class="rb-toolbar-grip" data-name="grip" tabindex="0">Mover esta barra</button>
        <button data-name="bold" tabindex="-1">B</button>
      </div>
      <p data-id="el-intro" data-name="intro" tabindex="0">Esto es lo que ponemos</p>
      <ul data-id="el-list" data-name="list">
        <li><h3 data-id="el-card" data-name="card" tabindex="0">Comidas</h3>
          <button data-name="line" tabindex="0">Poner esta línea después</button></li>
      </ul>
      <p data-id="el-gone" data-name="gone" tabindex="0" hidden>No dibujado</p>
      <div inert><button data-name="inert" tabindex="0">Inerte</button></div>
      <a data-id="el-cta" data-name="cta" href="#x" tabindex="0">Reservar mesa</a>
    </section>
    <button data-name="pill">Añadir una sección aquí</button>
    <section data-section="sec-b" tabindex="-1">
      <h2 data-id="el-other" data-name="other" tabindex="-1">Otra</h2>
    </section>`;
  const holder = doc.querySelector<HTMLElement>('[data-section="sec-a"]');
  if (!holder) throw new Error("no holder");
  const byName = (name: string) => {
    const el = doc.querySelector<HTMLElement>(`[data-name="${name}"]`);
    if (!el) throw new Error(`no ${name}`);
    return el;
  };
  return { doc, holder, byName };
}

/** What happy-dom cannot measure, given: everything is drawn but what is `hidden`. */
const drawn = (el: Element) => !el.hasAttribute("hidden");
const names = (els: readonly HTMLElement[]) => els.map((el) => el.dataset["name"] ?? "section");

describe("the canvas's Tab", () => {
  it("is Tab with or without Shift and ⌥, and never with ⌘ or Ctrl", () => {
    const press = (over: Partial<Parameters<typeof isCanvasTab>[0]>) =>
      isCanvasTab({
        key: "Tab",
        metaKey: false,
        ctrlKey: false,
        shiftKey: false,
        altKey: false,
        ...over,
      });
    expect(press({})).toBe(true);
    expect(press({ shiftKey: true })).toBe(true);
    expect(press({ altKey: true })).toBe(true);
    expect(press({ altKey: true, shiftKey: true })).toBe(true);
    expect(press({ ctrlKey: true })).toBe(false);
    expect(press({ metaKey: true })).toBe(false);
    expect(press({ key: "ArrowDown" })).toBe(false);
  });
});

describe("the holder's stops", () => {
  it("are the section, then the verbs, the texts, the grip and the line's buttons, in document order", () => {
    const { holder } = section();
    expect(names(holderStops(holder, STOP, drawn))).toEqual([
      "section",
      "down",
      "fields",
      "head",
      "grip",
      "intro",
      "card",
      "line",
      "cta",
    ]);
  });

  it("leave out a disabled verb, the bar's controls at -1, what is not drawn and what is inert", () => {
    const { holder } = section();
    const stops = names(holderStops(holder, STOP, drawn));
    for (const absent of ["up", "bold", "gone", "inert", "list", "other", "pill"]) {
      expect(stops, absent).not.toContain(absent);
    }
  });
});

describe("where Tab goes inside the holder", () => {
  it("walks forward from the section through every stop, and leaves the last to the browser", () => {
    const { holder } = section();
    const stops = holderStops(holder, STOP, drawn);
    const walked: string[] = [];
    let at: HTMLElement | null = holder;
    for (let press = 0; press < 20 && at; press += 1) {
      at = holderTabTarget(stops, at, false);
      if (at) walked.push(at.dataset["name"] ?? "section");
    }
    expect(walked).toEqual(["down", "fields", "head", "grip", "intro", "card", "line", "cta"]);
  });

  it("walks backward to the section itself, and leaves Shift+Tab from the section to the browser", () => {
    const { holder, byName } = section();
    const stops = holderStops(holder, STOP, drawn);
    const walked: string[] = [];
    let at: HTMLElement | null = byName("cta");
    for (let press = 0; press < 20 && at; press += 1) {
      at = holderTabTarget(stops, at, true);
      if (at) walked.push(at.dataset["name"] ?? "section");
    }
    expect(walked).toEqual(["line", "card", "intro", "grip", "head", "fields", "down", "section"]);
    expect(holderTabTarget(stops, holder, true)).toBeNull();
  });

  it("steps from a focus that is not one of the stops by where it sits", () => {
    const { holder, byName } = section();
    const stops = holderStops(holder, STOP, drawn);
    // The bar's «B» is at -1: not a stop, and still somewhere in the document.
    expect(holderTabTarget(stops, byName("bold"), false)?.dataset["name"]).toBe("intro");
    expect(holderTabTarget(stops, byName("bold"), true)?.dataset["name"]).toBe("grip");
    // The disabled «Subir» sits before «Bajar».
    expect(holderTabTarget(stops, byName("up"), false)?.dataset["name"]).toBe("down");
  });
});
