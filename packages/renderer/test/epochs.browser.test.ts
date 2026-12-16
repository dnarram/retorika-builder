import AxeBuilder from "@axe-core/playwright";
import { type Browser, chromium, type Page } from "@playwright/test";
import { ornamentColour, type RetorikaDocument } from "@retorika/schema";
import { contrastRatio } from "@retorika/tokens";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { render } from "../src/index.ts";
import { closeCombination, measureOverflow, openHtml } from "./browser-fixtures.ts";
import { loadCorpus } from "./corpus.ts";

/**
 * **The épocas, measured where they are drawn** (ADR 0094, sprint 45 día 8). The three fixtures are `capas` on
 * one page — a hand-designed cover over a background with motifs, its headline on a layer over the photograph,
 * then two catalog sections and, since día 9, a footer as every generated site has — so every ornament is
 * drawn once at least: on the veil, beside a layer, in a fine grid. At the phone and the desktop, each page is held to what every page is held to — axe, no sideways scroll
 * — and each ornament, found in the browser rather than in the stylesheet, to three things:
 *
 * 1. **It is there, in its colour**: the count of each época's ornaments, written here by hand, and each one's
 *    colour the ornaments' (`ornamentColour`: the accent where it clears 3:1, which it does in all three).
 * 2. **It covers no word and no control**: its box, as Chromium lays it out (the DevTools protocol's box model
 *    of the pseudo-element itself), meets no line of text and no link, button or field.
 * 3. **It reads against what lies under it**, at 3:1 — the non-text floor: on the surface, on the panel of a
 *    layer, or **on the veil of the motifs**, composited over the motif's darkest and lightest pixels as the
 *    background's own check does for the words (ADR 0081). Over a photograph it would fail outright.
 */
const WIDTHS = [320, 1280] as const;
const NON_TEXT = 3;

/** How many ornaments each época draws on the fixture's one page — counted by hand from the stylesheet. */
const EXPECTED: Record<string, number> = {
  // A rule under the cover's headline and under each catalog section's title: one h1 and two h2. The
  // footer has no title.
  "epoca-moderna": 3,
  // The fillet under the cover's headline, and a fleuron opening each of the three sections after it.
  "epoca-clasica": 4,
  // The band under the first cover, and the dots over «Horario» and the footer — never over the section
  // right after the cover.
  "epoca-retro": 3,
};

const dressed = loadCorpus().filter((entry) => entry.document.epoch !== undefined);

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface Ornament {
  /** The element whose `::after` it is: «h2 in sec-services», «section sec-horario». */
  owner: string;
  colour: string;
  box: Box;
}

/**
 * A computed colour as `[r, g, b, a]` on 0–255 and 0–1: Chromium writes a plain one as `rgb(…)` or `rgba(…)`
 * and a `color-mix` — the veil, the panel's glass — as `color(srgb r g b / a)` on 0–1.
 */
function rgbaOf(computed: string): number[] {
  const srgb = /^color\(srgb\s+([\d.e-]+)\s+([\d.e-]+)\s+([\d.e-]+)(?:\s*\/\s*([\d.e-]+))?\)$/.exec(
    computed,
  );
  if (srgb) {
    const [r, g, b] = [srgb[1], srgb[2], srgb[3]].map((c) => Number(c) * 255);
    return [r as number, g as number, b as number, srgb[4] === undefined ? 1 : Number(srgb[4])];
  }
  const plain = /^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)$/.exec(computed);
  if (!plain) throw new Error(`not a colour: ${computed}`);
  return [
    Number(plain[1]),
    Number(plain[2]),
    Number(plain[3]),
    plain[4] === undefined ? 1 : Number(plain[4]),
  ];
}

const hex = (rgba: number[]): string =>
  `#${rgba
    .slice(0, 3)
    .map((n) => Math.round(n).toString(16).padStart(2, "0"))
    .join("")}`.toUpperCase();

/**
 * Every `::after` of the page drawn in the accent — as a fill or as a dotted rule — with its laid-out box in the
 * viewport's coordinates, read through the DevTools protocol, which measures the pseudo-element itself.
 */
async function ornamentsOf(page: Page, accent: string): Promise<Ornament[]> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("DOM.enable");
  await cdp.send("CSS.enable");
  const { root } = await cdp.send("DOM.getDocument", { depth: -1, pierce: true });
  type Node = typeof root;
  const afters: { nodeId: number; owner: Node }[] = [];
  const walk = (node: Node) => {
    for (const pseudo of node.pseudoElements ?? []) {
      if (pseudo.pseudoType === "after") afters.push({ nodeId: pseudo.nodeId, owner: node });
    }
    for (const child of node.children ?? []) walk(child);
  };
  walk(root);
  const attribute = (node: Node, name: string) => {
    const list = node.attributes ?? [];
    const at = list.indexOf(name);
    return at >= 0 && at % 2 === 0 ? list[at + 1] : undefined;
  };
  const sectionOf = (nodeId: number) => {
    let id = nodeId;
    const byId = new Map<number, Node>();
    const index = (node: Node, parent?: Node) => {
      byId.set(node.nodeId, node);
      if (parent) parentOf.set(node.nodeId, parent);
      for (const child of node.children ?? []) index(child, node);
    };
    const parentOf = new Map<number, Node>();
    index(root);
    for (let node = byId.get(id); node; node = parentOf.get(id)) {
      const section = attribute(node, "data-section");
      if (section) return section;
      id = node.nodeId;
      if (!parentOf.get(id)) break;
    }
    return "outside a section";
  };
  const found: Ornament[] = [];
  for (const { nodeId, owner } of afters) {
    const { computedStyle } = await cdp.send("CSS.getComputedStyleForNode", { nodeId });
    const style = new Map(computedStyle.map((p) => [p.name, p.value]));
    const fill = style.get("background-color") ?? "";
    const dotted = style.get("border-top-style") === "dotted";
    const colour = dotted ? (style.get("border-top-color") ?? "") : fill;
    if (!colour) continue;
    const rgba = rgbaOf(colour);
    if (rgba[3] === 0 || hex(rgba) !== accent.toUpperCase()) continue;
    const { model } = await cdp.send("DOM.getBoxModel", { nodeId });
    const xs = [model.border[0], model.border[2], model.border[4], model.border[6]] as number[];
    const ys = [model.border[1], model.border[3], model.border[5], model.border[7]] as number[];
    const name = owner.localName;
    found.push({
      owner:
        name === "section"
          ? `section ${sectionOf(owner.nodeId)}`
          : `${name} in ${sectionOf(owner.nodeId)}`,
      colour: hex(rgba),
      box: {
        left: Math.min(...xs),
        top: Math.min(...ys),
        right: Math.max(...xs),
        bottom: Math.max(...ys),
      },
    });
  }
  await cdp.detach();
  return found;
}

/** Every line of text and every control on the page, as boxes in the viewport's coordinates. */
function wordsAndControls(page: Page): Promise<{ what: string; box: Box }[]> {
  return page.evaluate(() => {
    const boxes: {
      what: string;
      box: { left: number; top: number; right: number; bottom: number };
    }[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.trim() ?? "";
      if (!text || !node.parentElement || node.parentElement.closest("script, style")) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        if (rect.width > 0 && rect.height > 0) {
          boxes.push({ what: `«${text.slice(0, 30)}»`, box: rect.toJSON() });
        }
      }
    }
    for (const el of document.querySelectorAll(
      "a[href], button, input, select, textarea, iframe, summary",
    )) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        boxes.push({
          what: `${el.localName} «${(el.textContent ?? "").trim().slice(0, 30)}»`,
          box: rect.toJSON(),
        });
      }
    }
    return boxes;
  });
}

const meets = (a: Box, b: Box) =>
  a.left < b.right - 0.5 &&
  b.left < a.right - 0.5 &&
  a.top < b.bottom - 0.5 &&
  b.top < a.bottom - 0.5;

/**
 * What lies under a point, top first, as colours a visitor sees there: one colour on a plain ground or a panel,
 * two on a background with motifs — the veil composited over the motif's darkest and lightest pixels — or
 * «photograph». The panel of a layer ignores the pointer, so hit-testing is opened to every element first; the
 * ornaments set their own `pointer-events: none` and stay out of the stack.
 */
async function groundsUnder(
  page: Page,
  doc: RetorikaDocument,
  x: number,
  y: number,
): Promise<string[] | "photograph"> {
  const layers = await page.evaluate(
    ([px, py]) => {
      const out: { kind: "colour" | "motif" | "photograph"; colour?: string; section?: string }[] =
        [];
      for (const el of document.elementsFromPoint(px as number, py as number)) {
        if (["img", "svg", "video", "iframe", "picture"].includes(el.localName)) {
          out.push({ kind: "photograph" });
          return out;
        }
        const style = getComputedStyle(el);
        if (el.hasAttribute("data-section") && style.backgroundImage !== "none") {
          out.push({
            kind: "motif",
            colour: getComputedStyle(el, "::before").backgroundColor,
            section: el.getAttribute("data-section") ?? "",
          });
          return out;
        }
        const ground = style.backgroundColor;
        out.push({ kind: "colour", colour: ground });
        // An opaque ground ends the stack: what lies under it is not seen. Chromium writes an opaque colour
        // `rgb(…)`, or `color(srgb …)` with no alpha after a slash.
        if (/^rgb\(/.test(ground) || (/^color\(/.test(ground) && !ground.includes("/"))) return out;
      }
      return out;
    },
    [x, y],
  );
  if (layers.some((layer) => layer.kind === "photograph")) return "photograph";
  // Top first, down to the first opaque ground; a transparent box adds nothing.
  const read = layers.map((layer) => ({ ...layer, rgba: rgbaOf(layer.colour ?? "") }));
  const opaque = read.findIndex((layer) => layer.kind === "motif" || layer.rgba[3] === 1);
  const stack = read
    .slice(0, opaque + 1)
    .filter((layer) => layer.rgba[3] !== 0 || layer.kind === "motif");
  const over = (top: number[], below: number[]) => {
    const a = top[3] ?? 1;
    return below.map((c, i) => (i < 3 ? (top[i] as number) * a + c * (1 - a) : 1));
  };
  const rgb = (hexValue: string) =>
    [1, 3, 5].map((i) => Number.parseInt(hexValue.slice(i, i + 2), 16));
  const last = stack.at(-1);
  let bottoms: number[][];
  if (last?.kind === "motif") {
    const extremes = doc.pages
      .flatMap((page) => page.sections)
      .find((section) => section.id === last.section)?.background?.extremes;
    if (!extremes) throw new Error(`${last.section}: a background with motifs and no extremes`);
    bottoms = [extremes.darkest, extremes.lightest].map((c) => over(last.rgba, [...rgb(c), 1]));
  } else if (last?.kind === "colour" && last.rgba[3] === 1) {
    bottoms = [last.rgba];
  } else {
    throw new Error(`nothing opaque under (${x}, ${y})`);
  }
  for (const layer of stack.slice(0, -1).reverse()) {
    bottoms = bottoms.map((below) => over(layer.rgba, below));
  }
  return bottoms.map(hex);
}

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser?.close();
});

describe("the épocas, drawn (ADR 0094)", () => {
  it("are the three fixtures", () => {
    expect(dressed.map((entry) => entry.name).sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  for (const entry of dressed) {
    for (const width of WIDTHS) {
      it(`${entry.name} @ ${width}px: axe, no sideways scroll, and every ornament drawn, clear and legible`, async () => {
        const doc = entry.document;
        const accent = ornamentColour(doc.theme, doc.epoch);
        if (!accent) throw new Error(`${entry.name} wears no época`);
        const page = await openHtml(browser, render(doc, "html").html, width, entry.name);
        try {
          const axe = await new AxeBuilder({ page }).analyze();
          const serious = axe.violations
            .filter(
              (r) => r.id === "color-contrast" || r.impact === "serious" || r.impact === "critical",
            )
            .flatMap((r) => r.nodes.map((n) => `${r.id} at ${n.target.join(" ")}`));
          expect(serious, `${entry.name} @ ${width}`).toEqual([]);
          const unmeasured = axe.incomplete
            .filter((r) => r.id === "color-contrast")
            .flatMap((r) => r.nodes.map((n) => n.target.join(" ")));
          // axe measures no words over a background image, and the cover lies on the motifs: those words are
          // measured here instead, on the same composited grounds as the ornaments, at the 4.5 the veil promises
          // every text role (ADR 0081). Nothing outside a section with motifs may go unmeasured.
          await page.addStyleTag({ content: "body * { pointer-events: auto !important; }" });
          for (const target of unmeasured) {
            const words = await page.evaluate((selector) => {
              const el = document.querySelector(selector);
              if (!el) throw new Error(`no ${selector}`);
              el.scrollIntoView({ block: "center" });
              const own = el.getBoundingClientRect();
              const top = document.elementFromPoint(
                own.left + own.width / 2,
                own.top + own.height / 2,
              );
              const section = el.closest("[data-section]");
              const onMotif =
                section !== null && getComputedStyle(section).backgroundImage !== "none";
              const range = document.createRange();
              range.selectNodeContents(el);
              const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
              const at = rects.map(
                (r) => [r.left + r.width / 2, r.top + r.height / 2] as [number, number],
              );
              return {
                onMotif,
                colour: getComputedStyle(el).color,
                at,
                underPhotograph: top?.localName === "img" && top !== el,
              };
            }, target);
            // The one control a visitor does not see: `capas`'s button, sent under its photograph on purpose
            // at the desktop's width (ADR 0085; `stacking.browser.test.ts` asserts it). Named, so no other
            // word can hide under a photograph and pass.
            if (words.underPhotograph) {
              expect(`${target} @ ${width}`).toBe('a[data-id="el-cta"] @ 1280');
              continue;
            }
            expect(
              words.onMotif,
              `${entry.name} @ ${width}: ${target} unmeasured off the motifs`,
            ).toBe(true);
            for (const [x, y] of words.at) {
              const grounds = await groundsUnder(page, doc, x, y);
              expect(grounds, `${entry.name} @ ${width}: ${target}`).not.toBe("photograph");
              for (const ground of grounds as string[]) {
                const ratio = contrastRatio(hex(rgbaOf(words.colour)), ground);
                if (process.env["RETORIKA_EPOCH_MARKS"])
                  console.log(
                    `${entry.name} @ ${width}: ${target} on ${ground}: ${ratio.toFixed(2)}`,
                  );
                expect(
                  ratio,
                  `${entry.name} @ ${width}: ${target} on ${ground}`,
                ).toBeGreaterThanOrEqual(4.5);
              }
            }
          }

          const { scrollWidth, innerWidth, offender } = await measureOverflow(page);
          expect(offender, `${entry.name} @ ${width}`).toBeNull();
          expect(scrollWidth).toBeLessThanOrEqual(innerWidth);

          const ornaments = await ornamentsOf(page, accent);
          expect(
            ornaments.map((o) => o.owner),
            `${entry.name} @ ${width}`,
          ).toHaveLength(EXPECTED[entry.name] as number);

          const marks: string[] = [];
          for (const ornament of ornaments) {
            // Scrolled so the ornament stands in the viewport's middle third, clear of a fixed bar.
            const scrollY = await page.evaluate(() => window.scrollY);
            const target = Math.max(0, scrollY + ornament.box.top - 300);
            await page.evaluate((y) => window.scrollTo(0, y), target);
            const [moved] = (await ornamentsOf(page, accent)).filter(
              (o) => o.owner === ornament.owner,
            );
            if (!moved) throw new Error(`${ornament.owner}: lost after scrolling`);
            const { box } = moved;
            for (const other of await wordsAndControls(page)) {
              expect(
                meets(box, other.box),
                `${entry.name} @ ${width}: ${ornament.owner} over ${other.what}`,
              ).toBe(false);
            }
            const cx = (box.left + box.right) / 2;
            const cy = (box.top + box.bottom) / 2;
            const h = box.bottom - box.top;
            const points: [number, number][] = [
              [cx, cy],
              [box.left + 1, cy],
              [box.right - 1, cy],
              [cx, box.top + h / 4],
              [cx, box.bottom - h / 4],
            ];
            for (const [x, y] of points) {
              const grounds = await groundsUnder(page, doc, x, y);
              expect(
                grounds,
                `${entry.name} @ ${width}: ${ornament.owner} at (${x}, ${y})`,
              ).not.toBe("photograph");
              for (const ground of grounds as string[]) {
                const ratio = contrastRatio(ornament.colour, ground);
                marks.push(`${ornament.owner} on ${ground}: ${ratio.toFixed(2)}`);
                expect(
                  ratio,
                  `${entry.name} @ ${width}: ${ornament.owner} on ${ground}`,
                ).toBeGreaterThanOrEqual(NON_TEXT);
              }
            }
          }
          if (process.env["RETORIKA_EPOCH_MARKS"])
            console.log(`${entry.name} @ ${width}\n  ${[...new Set(marks)].join("\n  ")}`);
        } finally {
          await closeCombination(page);
        }
      });
    }
  }
});
