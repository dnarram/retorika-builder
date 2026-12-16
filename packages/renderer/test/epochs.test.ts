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

  it("add one block to the stylesheet and move nothing else", () => {
    for (const entry of dressed) {
      const { epoch: _id, ...without } = entry.document;
      const plain = buildCss(without as RetorikaDocument, "html");
      const css = buildCss(entry.document, "html");
      const block = epochCss(entry.document).join("\n");
      expect(css.includes(block), entry.name).toBe(true);
      expect(css.replace(`${block}\n`, ""), entry.name).toBe(plain);
    }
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

  it("are drawn in the canvas as on the published page — nothing in them moves", () => {
    for (const entry of dressed) {
      const block = epochCss(entry.document).join("\n");
      expect(buildCss(entry.document, "dom").includes(block), entry.name).toBe(true);
      expect(block, entry.name).not.toMatch(/animation|transition/);
    }
  });
});
