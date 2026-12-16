import { EPOCH_IDS, type RetorikaDocument } from "@retorika/schema";
import { describe, expect, it } from "vitest";
import { epochCss } from "../src/epochs.ts";
import { buildCss } from "../src/index.ts";
import { loadCorpus } from "./corpus.ts";

/**
 * **What an época draws, in the stylesheet** (ADR 0094, sprint 45 día 8). Its rules for the document
 * that wears it and for no other; one block, added and nothing else moved; ornaments that are shapes and
 * never words; the same in the canvas as on the published page.
 */
const corpus = loadCorpus();
const dressed = corpus.filter((entry) => entry.document.epoch !== undefined);
const bare = corpus.filter((entry) => entry.document.epoch === undefined);
const blockOf = (doc: RetorikaDocument) => epochCss(doc).filter((line) => line !== "");

describe("the épocas in the stylesheet", () => {
  it("are worn by the three fixtures, one each", () => {
    expect(dressed.map((entry) => entry.document.epoch?.id).sort()).toEqual([...EPOCH_IDS].sort());
  });

  it("emit nothing for a document without one — no other document of the corpus gains a byte", () => {
    const anyEpoch = (id: (typeof EPOCH_IDS)[number]) =>
      blockOf({ ...(bare[0]?.document as RetorikaDocument), epoch: { id } });
    for (const entry of bare) {
      expect(epochCss(entry.document), entry.name).toEqual([]);
      const css = buildCss(entry.document, "html");
      for (const id of EPOCH_IDS) {
        // The lines that open a rule — its selector — and not its continuations, which are generic.
        for (const line of anyEpoch(id).filter((rule) => !rule.startsWith(" "))) {
          expect(css.includes(line), `${entry.name}: ${line}`).toBe(false);
        }
      }
    }
  });

  it("add one block to the stylesheet and move nothing else but a motif's veil", () => {
    // The veil's number is the one other thing an época may move — the test below says when.
    const veilless = (css: string) =>
      css.replace(/var\(--color-surface\) \d+%, transparent\)/g, "VEIL");
    for (const entry of dressed) {
      const { epoch: _id, ...without } = entry.document;
      const plain = buildCss(without as RetorikaDocument, "html");
      const css = buildCss(entry.document, "html");
      const block = epochCss(entry.document).join("\n");
      expect(css.includes(block), entry.name).toBe(true);
      expect(veilless(css.replace(`${block}\n`, "")), entry.name).toBe(veilless(plain));
    }
  });

  /**
   * **The veil holds the ornaments at 3:1 over a motif** (día 8's measure: Clásica's fillet read 2.97 on
   * `capas`'s motif under the veil the words asked for). Clásica's veil rises; Moderna's and Retro's
   * accents already cleared, so theirs stay — written by hand, so the arithmetic is not its own witness.
   */
  it("raise a motif's veil only where the ornaments need it", () => {
    const veil = (doc: RetorikaDocument) =>
      Number(
        /\[data-section="sec-cover"\]::before[^}]*var\(--color-surface\) (\d+)%/.exec(
          buildCss(doc, "html"),
        )?.[1],
      );
    const rises = Object.fromEntries(
      dressed.map((entry) => {
        const { epoch: _id, ...without } = entry.document;
        return [entry.name, veil(entry.document) > veil(without as RetorikaDocument)];
      }),
    );
    expect(rises).toEqual({ "epoca-clasica": true, "epoca-moderna": false, "epoca-retro": false });
  });

  it("are drawn in the primary where the accent does not clear 3:1 on the surface (decision c)", () => {
    const clasica = dressed.find((entry) => entry.name === "epoca-clasica")?.document;
    if (!clasica) throw new Error("no epoca-clasica");
    expect(blockOf(clasica).join("\n")).toContain("var(--color-accent)");
    expect(blockOf(clasica).join("\n")).not.toContain("var(--color-primary)");
    // A yellow accent on Clásica's surface, 1.4:1.
    const pale = { ...clasica, theme: { ...clasica.theme, "color.accent": "#FFD60A" } };
    expect(blockOf(pale).join("\n")).toContain("var(--color-primary)");
    expect(blockOf(pale).join("\n")).not.toContain("var(--color-accent)");
  });

  it("draw ornaments that are shapes, never words: every content is empty or none", () => {
    for (const id of EPOCH_IDS) {
      const block = blockOf({ ...(bare[0]?.document as RetorikaDocument), epoch: { id } }).join(
        "\n",
      );
      const contents = [...block.matchAll(/content:\s*([^;]+);/g)].map((m) => m[1]?.trim());
      expect(contents.length, id).toBeGreaterThan(0);
      for (const value of contents)
        expect(['""', "none"], `${id}: content ${value}`).toContain(value);
      // A section's ornament is its ::after: its ::before is the motif's veil (ADR 0081).
      expect(block, id).not.toMatch(/\.rb-section[^{]*::before/);
    }
  });

  /**
   * **And the canvas's gaps do not break them** (sprint 45 día 9): the editor puts a `div.rb-gap` before
   * and between the sections, so a `+` between two sections or a `:first-child` matched nothing there —
   * the fleuron, the dots and the band were missing from the canvas until the walk of día 9 measured it.
   */
  it("count on no two sections being adjacent, nor on a section being main's first child", () => {
    for (const id of EPOCH_IDS) {
      const block = blockOf({ ...(bare[0]?.document as RetorikaDocument), epoch: { id } }).join(
        "\n",
      );
      expect(block, id).not.toMatch(/\.rb-section\s*\+|:first-child|:last-child|:nth-child/);
    }
  });

  it("are drawn in the canvas as on the published page — nothing in them moves", () => {
    for (const entry of dressed) {
      const block = epochCss(entry.document).join("\n");
      expect(buildCss(entry.document, "dom").includes(block), entry.name).toBe(true);
      expect(block, entry.name).not.toMatch(/animation|transition/);
    }
  });
});
