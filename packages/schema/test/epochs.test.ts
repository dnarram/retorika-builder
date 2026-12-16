import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { type RetorikaDocument, SCHEMA_VERSION } from "../src/document.ts";
import { EPOCH_IDS } from "../src/epochs.ts";
import { parseDocument } from "../src/parse.ts";
import { clearEpoch, setEpoch } from "../src/setEpoch.ts";
import { setTheme } from "../src/theme.ts";

/**
 * **An época is a choice** (ADR 0094, sprint 45 día 7): one id from a closed list, chosen with the theme
 * it brings in one step, and taken away keeping that theme (decision *b1*, David, 16 December 2026).
 */
const fixture = (name: string): RetorikaDocument =>
  parseDocument(
    JSON.parse(
      readFileSync(
        join(import.meta.dirname, "..", "..", "..", "fixtures", "documents", `${name}.json`),
        "utf8",
      ),
    ),
  );

describe("the épocas", () => {
  it("are the three David chose, and «Sin época» is not one of them", () => {
    expect(EPOCH_IDS).toEqual(["moderna", "clasica", "retro"]);
    expect(SCHEMA_VERSION).toBe("1.29.0");
  });

  it("are absent from every document of the corpus, which is «Sin época»", () => {
    const doc = fixture("cabecera-con-marca");
    expect(doc.epoch).toBeUndefined();
  });
});

describe("setEpoch", () => {
  const doc = fixture("cabecera-con-marca");
  const other = { ...doc.theme, "color.primary": "#7F1D1D" };

  it("writes the id and the theme in one document, with the palette's origin", () => {
    const next = setEpoch(doc, "clasica", other, { kind: "palette", id: "deep-wine" });
    expect(next.epoch).toEqual({ id: "clasica" });
    expect(next.theme["color.primary"]).toBe("#7F1D1D");
    expect(next.palette).toEqual({ kind: "palette", id: "deep-wine" });
  });

  it("gives the same document back for the same id and the same theme — no step", () => {
    const once = setEpoch(doc, "retro", other);
    expect(setEpoch(once, "retro", other)).toBe(once);
  });

  it("is a change when only the id changes", () => {
    const once = setEpoch(doc, "retro", other);
    const twice = setEpoch(once, "moderna", other);
    expect(twice).not.toBe(once);
    expect(twice.epoch).toEqual({ id: "moderna" });
  });

  it("refuses an id the list does not have, and an incomplete theme", () => {
    expect(() => setEpoch(doc, "barroca" as never, other)).toThrow(/no época/);
    const { "color.ink": _ink, ...missing } = other;
    expect(() => setEpoch(doc, "retro", missing as never)).toThrow(/complete theme/);
  });
});

describe("clearEpoch — «Sin época»", () => {
  const doc = fixture("cabecera-con-marca");
  const chosen = setEpoch(doc, "clasica", { ...doc.theme, "color.primary": "#7F1D1D" });

  it("takes the id away and keeps the colours and the letter the época left (decision b1)", () => {
    const none = clearEpoch(chosen);
    expect(none).not.toHaveProperty("epoch");
    expect(none.theme).toEqual(chosen.theme);
  });

  it("gives a document with no época back unchanged", () => {
    expect(clearEpoch(doc)).toBe(doc);
  });

  it("keeps the época when the palette or the letter change afterwards (decision c)", () => {
    const repainted = setTheme(
      chosen,
      { ...chosen.theme, "color.primary": "#854D0E" },
      {
        kind: "palette",
        id: "mustard",
      },
    );
    expect(repainted.epoch).toEqual({ id: "clasica" });
  });
});
