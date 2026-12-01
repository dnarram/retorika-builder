import { describe, expect, it } from "vitest";
import {
  downloadedEntriesSentence,
  entriesCount,
  entryPagesSentence,
} from "../src/editor/countSentences.ts";

/**
 * **A number in a sentence is true for every value** (sprint 42 día 7): one and the rest, each with
 * its own words, and «Páginas» counting the list's fichas — not every file the download writes.
 */
describe("the sentences that carry a count", () => {
  it("says one ficha and many fichas", () => {
    expect(entriesCount(1)).toBe("· 1 ficha");
    expect(entriesCount(12)).toBe("· 12 fichas");
  });

  it("says one page and many pages for a list with a page per entry", () => {
    expect(entryPagesSentence(1)).toBe(
      "Tiene página: al descargar saldrá 1 página, la de su ficha.",
    );
    expect(entryPagesSentence(3)).toBe(
      "Tiene página: al descargar saldrán 3 páginas, una por ficha.",
    );
  });

  it("counts the list's fichas in «Páginas», each in its page", () => {
    expect(downloadedEntriesSentence(12, "La carta")).toBe(
      "Al descargar saldrán 12 fichas de «La carta», cada una en su página.",
    );
    expect(downloadedEntriesSentence(1, "La carta")).toBe(
      "Al descargar saldrá 1 ficha de «La carta», en su página.",
    );
  });
});
