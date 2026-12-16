import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { HOLE_AT_1_28 } from "../migrations/0029-an-entry-keeps-a-photograph.ts";
import { MIGRATIONS, migrateToCurrent } from "../migrations/index.ts";
import { SCHEMA_VERSION } from "../src/document.ts";
import { parseDocument } from "../src/parse.ts";
import { type Theme, TOKEN_KEYS } from "../src/tokens.ts";

/** The golden corpus, reached from this file rather than from the renderer's `corpus.ts`: schema
 * must not import from a package that depends on it. */
const DOCUMENTS_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "..",
  "fixtures",
  "documents",
);

// `space.md` in pixels: since 1.12.0 the chain reads it to convert a stored layout to the fine
// grid (migration 0013), and a placeholder where a length should be is refused rather than guessed.
const theme = {
  ...(Object.fromEntries(TOKEN_KEYS.map((key) => [key, `value-${key}`])) as Theme),
  "space.md": "16px",
} as Theme;

/**
 * The versions `0003`'s claim is about: documents written before the style vocabulary closed.
 *
 * Named as a set rather than written as `!== "1.2.0"`, which is what it said until day 3 of sprint
 * 10. That form meant «everything except the then-current version», so the first 1.3.0 fixture
 * would have been swept into the assertion instead of out of it — the test would have changed
 * subject on a version bump, which is the exact failure the `step` helper above exists to avoid.
 */
const BEFORE_CLOSED_VOCABULARY = new Set<string | undefined>([undefined, "1.0.0", "1.1.0"]);

/**
 * The same thing for `0004`'s claim, and it is here because the warning above came true.
 *
 * That test said «skip the file whose version is `SCHEMA_VERSION`, assert about the rest» — the
 * exact form the comment above describes as changing subject on a version bump. It did, on this
 * one: `SCHEMA_VERSION` became 1.4.0, the 1.3.0 marks fixture stopped being skipped, and a test
 * about documents written *before* marks existed went red over a document written *with* them.
 * Named as a set, it cannot happen again.
 */
const BEFORE_MARKS = new Set<string | undefined>([undefined, "1.0.0", "1.1.0", "1.2.0"]);

/**
 * A migration addressed by the version it produces, never by its position in the list.
 *
 * `MIGRATIONS.at(-1)` used to mean `0002` and stopped meaning it the moment `0003` landed, which
 * turned four passing tests red for a reason that had nothing to do with what they check. The tests
 * below are *about* a particular step, so they have to say which one — a test that follows the end
 * of the list is a test that silently changes subject on every schema change.
 */
function step(version: string) {
  const found = MIGRATIONS.find((migration) => migration.version === version);
  if (!found) throw new Error(`no migration produces ${version}`);
  return found;
}

/** Everything up to and including `version`, for a test that wants the document as that step left
 * it rather than as the whole chain leaves it. */
function upTo(input: Record<string, unknown>, version: string): Record<string, unknown> {
  let out = input;
  for (const migration of MIGRATIONS) {
    out = migration.up(out);
    if (migration.version === version) return out;
  }
  throw new Error(`no migration produces ${version}`);
}

describe("migrations", () => {
  it("ends at the current schema version", () => {
    const last = MIGRATIONS.at(-1);
    expect(last?.version).toBe(SCHEMA_VERSION);
  });

  it("brings a document with no version up to the current one", () => {
    const migrated = migrateToCurrent({ id: "doc-1" });
    expect(migrated["schemaVersion"]).toBe(SCHEMA_VERSION);
  });

  it("has no duplicate versions, which would make the chain ambiguous", () => {
    const versions = MIGRATIONS.map((m) => m.version);
    expect(new Set(versions).size).toBe(versions.length);
  });
});

/**
 * The product's first real migration, and the first time this chain has been asked to be a chain.
 *
 * `0002` adds an optional `sample` to an image value, so every 1.0.0 document is already a valid
 * 1.1.0 one and `up` changes nothing but the version it claims. That is precisely why it is the
 * right one to run for real: the guard has existed since sprint 1 and never bitten — `isInitialState`
 * let every schema change through while `0001-initial` stood alone — so the machinery is being
 * exercised for the first time on a step whose failure mode is nothing.
 *
 * **One thing here is asserted and one is only guarded.** `migrateToCurrent` now skips a migration
 * the document is not older than, where it used to replay every `up` unconditionally. That is the
 * right shape — replaying a step that *moves data* would apply the change twice — but it cannot be
 * proved through the two migrations that exist, because both of their `up`s do nothing but stamp a
 * version and are therefore idempotent: replay and skip produce the identical document. I wrote a
 * test claiming to prove it, watched it pass with the skip removed, and replaced it with a `todo`.
 * The first migration that transforms anything is what makes the claim testable — that was `0012`,
 * eight versions later, and the `todo` outlived it by two more. The assertion now lives with the
 * two steps that move data, under «1.11.0» and «1.12.0» below, and each was watched going red with
 * the skip in `migrateToCurrent` removed (sprint 28 day 6).
 */
describe("0002 — an image may name the sample it is", () => {
  /** A 1.0.0 document, as one saved before today looks: no `sample` anywhere. */
  function before(): Record<string, unknown> {
    return {
      schemaVersion: "1.0.0",
      id: "doc-1",
      siteName: "Taberna Santo Domingo",
      theme,
      collections: [],
      pages: [
        {
          id: "home",
          slug: "index",
          title: "Taberna Santo Domingo",
          sections: [
            {
              id: "sec-cover",
              preset: { catalogId: "cover", variantId: "image-right" },
              source: "catalog",
              layout: null,
              content: [
                {
                  id: "el-image",
                  role: "image",
                  hidden: false,
                  slot: "image",
                  value: { kind: "image", src: "assets/foto.jpg", alt: "Una foto" },
                },
                {
                  id: "el-photos",
                  role: "list",
                  hidden: false,
                  slot: "photos",
                  items: [
                    {
                      id: "item-1",
                      elements: [
                        {
                          id: "el-item-photo",
                          role: "image",
                          hidden: false,
                          slot: "photo",
                          // Inside a list item, which is where a gallery's photographs live and
                          // where every walk in this repository has forgotten to look at least once.
                          value: { kind: "image", src: "assets/dos.jpg", alt: "Otra" },
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };
  }

  const sampled = () => {
    const doc = before();
    const pages = doc["pages"] as { sections: { content: Record<string, unknown>[] }[] }[];
    const content = pages[0]?.sections[0]?.content ?? [];
    (content[0] as { value: Record<string, unknown> }).value["sample"] = "marcador";
    const items = (content[1] as { items: { elements: Record<string, unknown>[] }[] }).items;
    const nested = items[0]?.elements[0] as { value: Record<string, unknown> };
    nested.value["sample"] = "restaurante-bar.03";
    return { ...doc, schemaVersion: "1.1.0" };
  };

  it("opens a document saved before the field existed", () => {
    // The whole promise the guard protects: a site saved today still opens in two years.
    const migrated = migrateToCurrent(before());
    expect(migrated["schemaVersion"]).toBe(SCHEMA_VERSION);
    expect(() => parseDocument(migrated)).not.toThrow();
  });

  it("changes nothing but the version, because the field is optional", () => {
    const input = before();
    const migrated = migrateToCurrent(input);
    expect({ ...migrated, schemaVersion: "1.0.0" }).toEqual(input);
  });

  it("round-trips: down after up gives back exactly what went in", () => {
    // The round trip the guard demands, and the only real proof the field is additive.
    const input = before();
    const down = step("1.1.0").down;
    if (!down) throw new Error("0002 has no down");
    expect(down(upTo(input, "1.1.0"))).toEqual(input);
  });

  it("strips the field from every image, list items included, on the way down", () => {
    const down = step("1.1.0").down;
    if (!down) throw new Error("0002 has no down");
    const stripped = down(sampled());

    expect(JSON.stringify(stripped)).not.toContain("sample");
    expect(stripped["schemaVersion"]).toBe("1.0.0");
    // And it is the *key* that is gone, not a key set to undefined: the strict schema treats those
    // as different, and only the first of them round-trips.
    expect(down(sampled())).toEqual(before());
  });

  it("leaves an already-migrated document exactly as it found it", () => {
    const already = { ...sampled(), schemaVersion: SCHEMA_VERSION };
    expect(migrateToCurrent(already)).toEqual(already);
  });

  it("runs every step for a document with no version at all", () => {
    const migrated = migrateToCurrent({ id: "doc-1" });
    expect(migrated["schemaVersion"]).toBe(SCHEMA_VERSION);
  });
});

/**
 * `0003` narrows a shape instead of widening one, which is the first time this chain has done that.
 *
 * `0002` was additive: every 1.0.0 document was already a valid 1.1.0 document, so the only question
 * was whether `down` stripped what `up` allowed. Here the question is the opposite one, and it is
 * sharper: **a 1.1.0 document with a `style` this vocabulary does not admit cannot be migrated at
 * all.** `{"wobble": {ref: "color.primary"}}` parsed yesterday and does not parse today.
 *
 * The only reason `up` can be a version stamp is that the set of such documents is empty —
 * `ContentElement.style` has existed since phase 0 and nothing has ever written to it. That is a
 * claim about the whole repository rather than about this file, so the last test here checks it
 * where it can be checked: no fixture in the golden corpus carries the field.
 */
describe("0003 — an element's style is a closed vocabulary", () => {
  function before(): Record<string, unknown> {
    return {
      schemaVersion: "1.1.0",
      id: "doc-1",
      siteName: "Barbería El Corte",
      theme,
      collections: [],
      pages: [
        {
          id: "home",
          slug: "index",
          title: "Barbería El Corte",
          sections: [
            {
              id: "sec-cover",
              preset: { catalogId: "cover", variantId: "image-right" },
              source: "catalog",
              layout: null,
              content: [
                {
                  id: "el-headline",
                  role: "heading",
                  hidden: false,
                  slot: "headline",
                  value: { kind: "text", text: "Barbería El Corte" },
                },
              ],
            },
          ],
        },
      ],
    };
  }

  it("opens a document saved before the vocabulary closed", () => {
    // The whole chain, deliberately: this one is about a 1.1.0 document still opening *today*, so
    // it follows the current version rather than the step's. `upTo` is used below, where the
    // subject is 0003 itself.
    const migrated = migrateToCurrent(before());
    expect(migrated["schemaVersion"]).toBe(SCHEMA_VERSION);
    expect(() => parseDocument(migrated)).not.toThrow();
  });

  it("changes nothing but the version, because no stored document carries style", () => {
    const input = before();
    expect({ ...upTo(input, "1.2.0"), schemaVersion: "1.1.0" }).toEqual(input);
  });

  it("round-trips: down after up gives back exactly what went in", () => {
    const input = before();
    const down = step("1.2.0").down;
    if (!down) throw new Error("0003 has no down");
    expect(down(upTo(input, "1.2.0"))).toEqual(input);
  });

  it("carries a style written against the new vocabulary back down unharmed", () => {
    // The mirror image of `0002`'s strip test, and it is a strip test with nothing to strip: every
    // 1.2.0 style object is a valid 1.1.0 open map, since the old key was `z.string()` and the old
    // value was the same ref-or-exact union. Narrowing takes nothing away that has to be given back.
    const input = before();
    const pages = input["pages"] as { sections: { content: Record<string, unknown>[] }[] }[];
    const element = pages[0]?.sections[0]?.content[0];
    if (!element) throw new Error("no element");
    element["style"] = { color: { ref: "color.ink" } };

    const down = step("1.2.0").down;
    if (!down) throw new Error("0003 has no down");
    const roundTripped = down(upTo(structuredClone(input), "1.2.0"));
    expect(roundTripped).toEqual(input);
  });

  it("is the claim it rests on: no document written before 1.2.0 carries a style", () => {
    // If this ever goes red, `up` is no longer allowed to be a version stamp — somebody's stored
    // style would have to be read, checked against the new vocabulary, and either kept or refused
    // out loud. The migration's own header says so; this is the test that would say it first.
    //
    // **The version is the whole point of the filter, and day 3 is what taught it.** This test was
    // written the day before over every fixture, and `estilo-por-elemento` — authored against 1.2.0
    // to give the renderer's new branch a golden file — turned it red. It was right to fire and
    // wrong about what it meant: the migration's claim is about documents written against *1.1.0*,
    // which is the only set `up` can be asked to convert. A 1.2.0 fixture was never one of them, so
    // it cannot be a counterexample. Written loosely, this would have been relaxed into uselessness
    // the first time somebody added a styled fixture; written this way it still fires for the case
    // it exists for, and only for that one.
    const corpus = readdirSync(DOCUMENTS_DIR).filter((file) => file.endsWith(".json"));
    expect(corpus.length).toBeGreaterThan(0);
    let older = 0;
    for (const file of corpus) {
      const raw = readFileSync(join(DOCUMENTS_DIR, file), "utf8");
      const parsed = JSON.parse(raw) as { schemaVersion?: string };
      if (!BEFORE_CLOSED_VOCABULARY.has(parsed.schemaVersion)) continue;
      older += 1;
      expect(raw, file).not.toContain('"style"');
    }
    // And the filter has not quietly excluded everything, which would make this pass by vacuum.
    expect(older).toBeGreaterThan(0);
  });
});

/**
 * `0004` is additive, like `0002` and unlike `0003`: `marks` is a new optional field, so every
 * 1.2.0 document is already a valid 1.3.0 one.
 *
 * The interesting half is `down`, and it is the first in this chain that **loses something on
 * purpose**. 1.2.0 has nowhere to put a mark, so going back drops it: the text survives and the
 * emphasis does not. The alternative is refusing to migrate down, which locks somebody out of their
 * own site over a bold word. The tests below pin that it drops marks and *only* marks.
 */
describe("0004 — a text may carry marked runs", () => {
  function before(): Record<string, unknown> {
    return {
      schemaVersion: "1.2.0",
      id: "doc-1",
      siteName: "Taberna",
      theme,
      collections: [],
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
              content: [
                {
                  id: "el-headline",
                  role: "heading",
                  hidden: false,
                  slot: "headline",
                  value: { kind: "text", text: "Solomillo al whisky" },
                },
              ],
            },
          ],
        },
      ],
    };
  }

  function headline(doc: Record<string, unknown>): Record<string, unknown> {
    const pages = doc["pages"] as { sections: { content: Record<string, unknown>[] }[] }[];
    const element = pages[0]?.sections[0]?.content[0];
    if (!element) throw new Error("no element");
    return element;
  }

  it("opens a document saved before marks existed", () => {
    const migrated = migrateToCurrent(before());
    expect(migrated["schemaVersion"]).toBe(SCHEMA_VERSION);
    expect(() => parseDocument(migrated)).not.toThrow();
  });

  it("changes nothing but the version", () => {
    const input = before();
    expect({ ...upTo(input, "1.3.0"), schemaVersion: "1.2.0" }).toEqual(input);
  });

  it("round-trips: down after up gives back exactly what went in", () => {
    const input = before();
    const down = step("1.3.0").down;
    if (!down) throw new Error("0004 has no down");
    expect(down(upTo(input, "1.3.0"))).toEqual(input);
  });

  it("drops marks on the way down, because 1.2.0 has nowhere to keep them", () => {
    const input = upTo(before(), "1.3.0");
    headline(input)["value"] = {
      kind: "text",
      text: "Solomillo al whisky",
      marks: [{ from: 0, to: 9, mark: "strong" }],
    };
    const down = step("1.3.0").down;
    if (!down) throw new Error("0004 has no down");

    const back = down(structuredClone(input));
    expect(back["schemaVersion"]).toBe("1.2.0");
    expect(headline(back)["value"]).toEqual({ kind: "text", text: "Solomillo al whisky" });
    // The text is untouched. Losing the emphasis is the decision; losing the words would be a bug.
    expect(JSON.stringify(back)).not.toContain('"marks"');
  });

  it("drops marks on a link's text too, which is where ADR 0027 §6 puts them as well", () => {
    const input = upTo(before(), "1.3.0");
    headline(input)["value"] = {
      kind: "link",
      text: "Reserva ya",
      href: "#",
      marks: [{ from: 0, to: 7, mark: "em" }],
    };
    const down = step("1.3.0").down;
    if (!down) throw new Error("0004 has no down");
    expect(headline(down(input))["value"]).toEqual({
      kind: "link",
      text: "Reserva ya",
      href: "#",
    });
  });

  it("does not empty something else that happens to be called marks", () => {
    // The walk is keyed on a text-carrying value rather than on the key name alone, so a future
    // collection field called `marks` is not silently erased by a migration about typography.
    const input = upTo(before(), "1.3.0");
    const pages = input["pages"] as { sections: Record<string, unknown>[] }[];
    const section = pages[0]?.sections[0];
    if (!section) throw new Error("no section");
    section["marks"] = ["not a text value"];

    const down = step("1.3.0").down;
    if (!down) throw new Error("0004 has no down");
    const back = down(input);
    const backSection = (back["pages"] as { sections: Record<string, unknown>[] }[])[0]
      ?.sections[0];
    expect(backSection?.["marks"]).toEqual(["not a text value"]);
  });

  it("is the claim it rests on: no document written before 1.3.0 carries marks", () => {
    // The mirror of the 0003 test above. If this goes red, `up` can no longer be a version stamp:
    // a stored `marks` written against 1.2.0 would predate `marksSchema`'s normal form and would
    // have to be normalised or refused out loud rather than waved through.
    const corpus = readdirSync(DOCUMENTS_DIR).filter((file) => file.endsWith(".json"));
    expect(corpus.length).toBeGreaterThan(0);
    let older = 0;
    for (const file of corpus) {
      const raw = readFileSync(join(DOCUMENTS_DIR, file), "utf8");
      const parsed = JSON.parse(raw) as { schemaVersion?: string };
      if (!BEFORE_MARKS.has(parsed.schemaVersion)) continue;
      older += 1;
      expect(raw, file).not.toContain('"marks"');
    }
    expect(older).toBeGreaterThan(0);
  });
});

describe("0005 — a section's breakpoints hold one bucket", () => {
  /** A free section with both buckets, which is what the catalog wrote into every layout it built
   * until this version: the key present and the array empty. */
  function before(tablet: unknown[] = []): Record<string, unknown> {
    return {
      schemaVersion: "1.3.0",
      id: "doc-1",
      siteName: "Taberna",
      theme,
      collections: [],
      pages: [
        {
          id: "home",
          slug: "index",
          title: "Taberna",
          sections: [
            {
              id: "sec-cover",
              preset: { catalogId: "cover", variantId: "image-right" },
              source: "free",
              layout: {
                grid: { columns: 12 },
                placements: [
                  { elementId: "el-headline", column: 1, columnSpan: 12, row: 1, rowSpan: 1 },
                ],
                breakpoints: { tablet, mobile: [{ elementId: "el-headline", hidden: true }] },
              },
              content: [
                {
                  id: "el-headline",
                  role: "heading",
                  hidden: false,
                  slot: "headline",
                  value: { kind: "text", text: "Taberna" },
                },
              ],
            },
          ],
        },
      ],
    };
  }

  function breakpoints(doc: Record<string, unknown>): Record<string, unknown> {
    const pages = doc["pages"] as { sections: { layout: Record<string, unknown> }[] }[];
    const found = pages[0]?.sections[0]?.layout["breakpoints"];
    if (!found) throw new Error("no breakpoints");
    return found as Record<string, unknown>;
  }

  it("opens a document saved while the tablet bucket still existed", () => {
    const migrated = migrateToCurrent(before());
    expect(migrated["schemaVersion"]).toBe(SCHEMA_VERSION);
    expect(() => parseDocument(migrated)).not.toThrow();
  });

  it("takes the key out rather than emptying it, because a strict schema rejects it either way", () => {
    expect(breakpoints(upTo(before(), "1.4.0"))).toEqual({
      mobile: [{ elementId: "el-headline", hidden: true }],
    });
  });

  it("leaves the mobile patches exactly as they were", () => {
    const input = before();
    expect({ ...upTo(input, "1.4.0"), schemaVersion: "1.3.0" }).toEqual({
      ...input,
      pages: [
        {
          ...(input["pages"] as Record<string, unknown>[])[0],
          sections: [
            {
              ...((input["pages"] as { sections: Record<string, unknown>[] }[])[0]
                ?.sections[0] as Record<string, unknown>),
              layout: {
                grid: { columns: 12 },
                placements: [
                  { elementId: "el-headline", column: 1, columnSpan: 12, row: 1, rowSpan: 1 },
                ],
                breakpoints: { mobile: [{ elementId: "el-headline", hidden: true }] },
              },
            },
          ],
        },
      ],
    });
  });

  it("drops a real tablet patch, which is the case that makes this window close", () => {
    // The set of documents this would cost anything is empty today, and that is the whole reason
    // the change is a minor rather than a major. The day somebody writes one, dropping it silently
    // stops being free -- so what `up` does to one is written down rather than left to be found.
    const input = before([{ elementId: "el-headline", hidden: true }]);
    expect(breakpoints(upTo(input, "1.4.0"))).toEqual({
      mobile: [{ elementId: "el-headline", hidden: true }],
    });
  });

  it("leaves a section with no layout alone", () => {
    const input = before();
    const section = (input["pages"] as { sections: Record<string, unknown>[] }[])[0]?.sections[0];
    if (!section) throw new Error("no section");
    section["layout"] = null;
    expect(() => parseDocument(migrateToCurrent(input))).not.toThrow();
  });

  it("round-trips: down after up gives back the document without the key", () => {
    // Not "exactly what went in", and the difference is honest: `down` is a version stamp because
    // the bucket was optional, so a 1.4.0 document is already a valid 1.3.0 one. What it cannot do
    // is invent back a key whose only ever value was an empty array.
    const down = step("1.4.0").down;
    if (!down) throw new Error("0005 has no down");
    const back = down(upTo(before(), "1.4.0"));
    expect(back["schemaVersion"]).toBe("1.3.0");
    expect(breakpoints(back)).toEqual({ mobile: [{ elementId: "el-headline", hidden: true }] });
  });

  it("is the claim it rests on: no stored document carries a tablet patch", () => {
    // The mirror of the 0003 and 0004 tests above, and the measurement the ADR cites: every
    // `tablet` in the corpus was the empty array the catalog wrote, never a patch somebody made.
    const corpus = readdirSync(DOCUMENTS_DIR).filter((file) => file.endsWith(".json"));
    expect(corpus.length).toBeGreaterThan(0);
    for (const file of corpus) {
      const raw = readFileSync(join(DOCUMENTS_DIR, file), "utf8");
      expect(raw, file).not.toContain('"tablet"');
    }
  });
});

describe("0006 — a document may say how a shared link reads", () => {
  function before(): Record<string, unknown> {
    return {
      schemaVersion: "1.4.0",
      id: "doc-1",
      siteName: "Taberna",
      theme,
      collections: [],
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
              content: [
                {
                  id: "el-headline",
                  role: "heading",
                  hidden: false,
                  slot: "headline",
                  value: { kind: "text", text: "Taberna" },
                },
              ],
            },
          ],
        },
      ],
    };
  }

  it("opens a document saved before the two fields existed", () => {
    const migrated = migrateToCurrent(before());
    expect(migrated["schemaVersion"]).toBe(SCHEMA_VERSION);
    expect(() => parseDocument(migrated)).not.toThrow();
  });

  it("changes nothing but the version, because both fields are optional", () => {
    // And that is the point of deriving rather than copying: a document written before today
    // publishes the cover's subheadline, which is also what it publishes after today.
    const input = before();
    expect({ ...upTo(input, "1.5.0"), schemaVersion: "1.4.0" }).toEqual(input);
  });

  it("round-trips: down after up gives back exactly what went in", () => {
    const input = before();
    const down = step("1.5.0").down;
    if (!down) throw new Error("0006 has no down");
    expect(down(upTo(input, "1.5.0"))).toEqual(input);
  });

  it("takes both fields out on the way down, because 1.4.0 has nowhere to keep them", () => {
    const input = {
      ...upTo(before(), "1.5.0"),
      siteDescription: "Comer y beber en el puerto",
      siteUrl: "https://taberna.example",
    };
    const down = step("1.5.0").down;
    if (!down) throw new Error("0006 has no down");
    const back = down(input);
    expect(back["schemaVersion"]).toBe("1.4.0");
    // The *key* is gone, not a key set to undefined: the strict schema treats those differently and
    // only the first round-trips.
    expect(Object.hasOwn(back, "siteDescription")).toBe(false);
    expect(Object.hasOwn(back, "siteUrl")).toBe(false);
  });
});

describe("0007 — an exact length is a number of pixels", () => {
  it("opens a document saved while other units were admitted", () => {
    const migrated = migrateToCurrent({
      schemaVersion: "1.5.0",
      id: "doc-1",
      siteName: "Taberna",
      theme,
      collections: [],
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
              content: [
                {
                  id: "el-headline",
                  role: "heading",
                  hidden: false,
                  slot: "headline",
                  value: { kind: "text", text: "Taberna" },
                },
              ],
            },
          ],
        },
      ],
    });
    expect(migrated["schemaVersion"]).toBe(SCHEMA_VERSION);
    expect(() => parseDocument(migrated)).not.toThrow();
  });

  it("is the claim it rests on: no stored document carries a length in another unit", () => {
    // **`up` is a version stamp only because this is true.** The day a document carries `2rem`, this
    // migration has to decide between converting it — to what? — and refusing to open somebody's
    // own site. The same mirror `0003`, `0004` and `0005` each keep for their own claim.
    const corpus = readdirSync(DOCUMENTS_DIR).filter((file) => file.endsWith(".json"));
    expect(corpus.length).toBeGreaterThan(0);
    const unit = /"exact":\s*"[^"]*(?:rem|em|%|vh|vw|ch)"/;
    for (const file of corpus) {
      const raw = readFileSync(join(DOCUMENTS_DIR, file), "utf8");
      expect(unit.test(raw), `${file} carries an exact length in a unit 1.6.0 refuses`).toBe(false);
    }
  });
});

describe("0008 — an element may name one of the two families its theme carries", () => {
  function before(style?: Record<string, unknown>): Record<string, unknown> {
    return {
      schemaVersion: "1.6.0",
      id: "doc-1",
      siteName: "Taberna",
      theme,
      collections: [],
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
              content: [
                {
                  id: "el-headline",
                  role: "heading",
                  hidden: false,
                  slot: "headline",
                  value: { kind: "text", text: "Taberna" },
                  ...(style ? { style } : {}),
                },
              ],
            },
          ],
        },
      ],
    };
  }

  const headline = (doc: Record<string, unknown>): Record<string, unknown> => {
    const pages = doc["pages"] as { sections: { content: Record<string, unknown>[] }[] }[];
    const element = pages[0]?.sections[0]?.content[0];
    if (!element) throw new Error("no element");
    return element;
  };

  it("opens a document saved before the property existed", () => {
    const migrated = migrateToCurrent(before());
    expect(migrated["schemaVersion"]).toBe(SCHEMA_VERSION);
    expect(() => parseDocument(migrated)).not.toThrow();
  });

  it("changes nothing but the version, because it ships no face and fills nothing in", () => {
    const input = before();
    expect({ ...upTo(input, "1.7.0"), schemaVersion: "1.6.0" }).toEqual(input);
  });

  it("round-trips: down after up gives back exactly what went in", () => {
    const input = before();
    const down = step("1.7.0").down;
    if (!down) throw new Error("0008 has no down");
    expect(down(upTo(input, "1.7.0"))).toEqual(input);
  });

  it("drops the family on the way down, because 1.6.0 has nowhere to keep it", () => {
    const input = upTo(before({ fontFamily: { ref: "font.heading" } }), "1.7.0");
    const down = step("1.7.0").down;
    if (!down) throw new Error("0008 has no down");
    const back = down(input);
    expect(back["schemaVersion"]).toBe("1.6.0");
    // The whole `style` goes with it, because an element left carrying `{}` is not what
    // `setElementStyle` ever stores and would not round-trip.
    expect(Object.hasOwn(headline(back), "style")).toBe(false);
  });

  it("keeps the other properties when it drops the family", () => {
    const input = upTo(
      before({ color: { ref: "color.ink" }, fontFamily: { ref: "font.body" } }),
      "1.7.0",
    );
    const down = step("1.7.0").down;
    if (!down) throw new Error("0008 has no down");
    expect(headline(down(input))["style"]).toEqual({ color: { ref: "color.ink" } });
  });

  it("reaches a family inside a list item, which is where a card's title lives", () => {
    const input = upTo(before(), "1.7.0");
    const pages = input["pages"] as { sections: { content: Record<string, unknown>[] }[] }[];
    const content = pages[0]?.sections[0]?.content;
    if (!content) throw new Error("no content");
    content.push({
      id: "el-list",
      role: "list",
      hidden: false,
      slot: "services",
      items: [
        {
          id: "item-1",
          elements: [
            {
              id: "el-card-title",
              role: "heading",
              hidden: false,
              slot: "title",
              value: { kind: "text", text: "Comidas" },
              style: { fontFamily: { ref: "font.body" } },
            },
          ],
        },
      ],
    });
    const down = step("1.7.0").down;
    if (!down) throw new Error("0008 has no down");
    expect(JSON.stringify(down(input))).not.toContain("fontFamily");
  });
});

describe("0009 — a collection entry's field carries marks", () => {
  /** A 1.7.0 document, optionally with a collection in it. Every document this product has ever
   * produced has `collections: []`, which is exactly why the collection has to be written by hand
   * here: the transform has no real input to be tested against. */
  function before(collections: unknown[] = []): Record<string, unknown> {
    return {
      schemaVersion: "1.7.0",
      id: "doc-1",
      siteName: "Taberna",
      theme,
      collections,
      pages: [
        {
          id: "home",
          slug: "index",
          title: "Inicio",
          sections: [
            {
              id: "sec-services",
              preset: { catalogId: "services", variantId: "cards" },
              source: "catalog",
              layout: null,
              content: [
                {
                  id: "el-list",
                  role: "list",
                  hidden: false,
                  slot: "services",
                  items: [
                    {
                      id: "item-1",
                      elements: [
                        {
                          id: "el-card-title",
                          role: "heading",
                          hidden: false,
                          slot: "title",
                          value: { kind: "text", text: "Comidas" },
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };
  }

  const withEntries = () => [
    {
      id: "col-servicios",
      name: "Servicios",
      entries: [
        { id: "entry-1", fields: { nombre: "Comidas", precio: "12 €" } },
        { id: "entry-2", fields: { nombre: "Cenas", precio: "18 €" } },
      ],
    },
  ];

  const entries = (doc: Record<string, unknown>): Record<string, unknown>[] => {
    const collections = doc["collections"] as { entries: Record<string, unknown>[] }[];
    const first = collections[0];
    if (!first) throw new Error("no collection");
    return first.entries;
  };

  it("opens a document saved before an entry could carry a mark", () => {
    const migrated = migrateToCurrent(before());
    expect(migrated["schemaVersion"]).toBe(SCHEMA_VERSION);
    expect(() => parseDocument(migrated)).not.toThrow();
  });

  it("changes nothing but the version for the documents that actually exist", () => {
    // The counted case: `collections: []` on every stored document, so there is nothing to convert.
    const input = before();
    expect({ ...upTo(input, "1.8.0"), schemaVersion: "1.7.0" }).toEqual(input);
  });

  it("wraps a bare string into a text that can carry marks", () => {
    const migrated = upTo(before(withEntries()), "1.8.0");
    expect(entries(migrated)[0]?.["fields"]).toEqual({
      nombre: { text: "Comidas" },
      precio: { text: "12 €" },
    });
    // And the result is a document the current schema accepts, which is the only claim that matters.
    expect(() => parseDocument(migrateToCurrent(before(withEntries())))).not.toThrow();
  });

  it("does not wrap a value twice, so running up again is not a corruption", () => {
    const once = upTo(before(withEntries()), "1.8.0");
    const twice = step("1.8.0").up(once);
    expect(twice["collections"]).toEqual(once["collections"]);
  });

  it("round-trips: down after up gives back exactly what went in", () => {
    const input = before(withEntries());
    const down = step("1.8.0").down;
    if (!down) throw new Error("0009 has no down");
    expect(down(upTo(input, "1.8.0"))).toEqual(input);
  });

  it("drops the marks on the way down, because 1.7.0 has nowhere to keep an offset", () => {
    const marked = [
      {
        id: "col-servicios",
        name: "Servicios",
        entries: [
          {
            id: "entry-1",
            fields: {
              nombre: { text: "Comidas y cenas", marks: [{ from: 0, to: 7, mark: "strong" }] },
            },
          },
        ],
      },
    ];
    const down = step("1.8.0").down;
    if (!down) throw new Error("0009 has no down");
    const back = down({ ...before(), collections: marked, schemaVersion: "1.8.0" });
    expect(back["schemaVersion"]).toBe("1.7.0");
    // The words survive; the emphasis does not. Said in the migration and asserted here.
    expect(entries(back)[0]?.["fields"]).toEqual({ nombre: "Comidas y cenas" });
  });

  it("drops a container's fieldless binding on the way down rather than inventing a field", () => {
    // 1.7.0 required `field`, so a binding without one could not have existed there. Giving it a
    // made-up name would be a dead reference, which is what rule 5 refuses.
    const input = before(withEntries());
    const pages = input["pages"] as { sections: { content: Record<string, unknown>[] }[] }[];
    const list = pages[0]?.sections[0]?.content[0];
    if (!list) throw new Error("no list");
    list["binding"] = { collectionId: "col-servicios" };
    const inner = (list["items"] as { elements: Record<string, unknown>[] }[])[0]?.elements[0];
    if (!inner) throw new Error("no inner element");
    inner["binding"] = { collectionId: "col-servicios", field: "nombre" };

    const down = step("1.8.0").down;
    if (!down) throw new Error("0009 has no down");
    const back = down({ ...input, schemaVersion: "1.8.0" });
    const backPages = back["pages"] as { sections: { content: Record<string, unknown>[] }[] }[];
    const backList = backPages[0]?.sections[0]?.content[0];
    if (!backList) throw new Error("no list came back");
    expect(Object.hasOwn(backList, "binding")).toBe(false);
    // The leaf's binding named a field, so 1.7.0 can hold it and it stays.
    const backInner = (backList["items"] as { elements: Record<string, unknown>[] }[])[0]
      ?.elements[0];
    expect(backInner?.["binding"]).toEqual({ collectionId: "col-servicios", field: "nombre" });
  });
});

describe("0010 — a page per entry", () => {
  /** A 1.8.0 document with a collection and a bound list, which is the most a 1.8.0 document can
   * say about collections; nothing in it is touched on the way up. */
  function before(): Record<string, unknown> {
    return {
      schemaVersion: "1.8.0",
      id: "doc-1",
      siteName: "Taller",
      theme,
      collections: [
        {
          id: "col-servicios",
          name: "Servicios",
          entries: [{ id: "entry-1", fields: { nombre: { text: "Chapa" } } }],
        },
      ],
      pages: [
        {
          id: "home",
          slug: "index",
          title: "Inicio",
          sections: [
            {
              id: "sec-services",
              preset: { catalogId: "services", variantId: "cards" },
              source: "catalog",
              layout: null,
              content: [
                {
                  id: "el-list",
                  role: "list",
                  hidden: false,
                  slot: "services",
                  binding: { collectionId: "col-servicios" },
                  items: [
                    {
                      id: "item-1",
                      elements: [
                        {
                          id: "el-card-title",
                          role: "heading",
                          hidden: false,
                          slot: "title",
                          value: { kind: "text", text: "Chapa" },
                          binding: { collectionId: "col-servicios", field: "nombre" },
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };
  }

  /** The same document after a page per entry was made: a slug on the entry, a bound page whose
   * leaf reads the collection outside any list. */
  function after(): Record<string, unknown> {
    const input = before();
    const collections = input["collections"] as { entries: Record<string, unknown>[] }[];
    const entry = collections[0]?.entries[0];
    if (!entry) throw new Error("no entry");
    entry["slug"] = "chapa";
    (input["pages"] as unknown[]).push({
      id: "page-ficha-servicios",
      slug: "ficha",
      title: "Ficha",
      binding: { collectionId: "col-servicios", titleField: "nombre" },
      sections: [
        {
          id: "sec-ficha",
          preset: { catalogId: "cover", variantId: "image-right" },
          source: "catalog",
          layout: null,
          content: [
            {
              id: "el-ficha-headline",
              role: "heading",
              hidden: false,
              slot: "headline",
              value: { kind: "text", text: "" },
              binding: { collectionId: "col-servicios", field: "nombre" },
            },
          ],
        },
      ],
    });
    return { ...input, schemaVersion: "1.9.0" };
  }

  it("stamps the version and moves nothing, because the affected set is zero", () => {
    const migrated = upTo(before(), "1.9.0");
    expect(migrated).toEqual({ ...before(), schemaVersion: "1.9.0" });
    expect(() => parseDocument(migrateToCurrent(before()))).not.toThrow();
  });

  it("is a round trip for a document that never had a page per entry", () => {
    const down = step("1.9.0").down;
    if (!down) throw new Error("0010 has no down");
    expect(down(upTo(before(), "1.9.0"))).toEqual(before());
  });

  it("parses what a page per entry writes, and the corpus fixture with a collection still parses", () => {
    expect(() => parseDocument(after())).not.toThrow();
    const fixture = JSON.parse(
      readFileSync(join(DOCUMENTS_DIR, "contenido-reutilizable.json"), "utf8"),
    ) as Record<string, unknown>;
    expect(() => parseDocument(migrateToCurrent(fixture))).not.toThrow();
  });

  it("drops the page's binding, the entries' slugs and the page-level leaf bindings on the way down, and keeps the list's", () => {
    const down = step("1.9.0").down;
    if (!down) throw new Error("0010 has no down");
    const back = down(after());
    expect(back["schemaVersion"]).toBe("1.8.0");
    const pages = back["pages"] as Record<string, unknown>[];
    const ficha = pages[1] as { sections: { content: Record<string, unknown>[] }[] } & Record<
      string,
      unknown
    >;
    expect(Object.hasOwn(ficha, "binding")).toBe(false);
    expect(Object.hasOwn(ficha.sections[0]?.content[0] ?? {}, "binding")).toBe(false);
    // The list on the home page is still bound, and so is the card's own leaf: 1.8.0 holds both.
    const list = (pages[0] as { sections: { content: Record<string, unknown>[] }[] }).sections[0]
      ?.content[0];
    expect(list?.["binding"]).toEqual({ collectionId: "col-servicios" });
    const items = list?.["items"] as { elements: Record<string, unknown>[] }[] | undefined;
    const leaf = items?.[0]?.elements[0];
    expect(leaf?.["binding"]).toEqual({ collectionId: "col-servicios", field: "nombre" });
    const entries = (back["collections"] as { entries: Record<string, unknown>[] }[])[0]?.entries;
    expect(Object.hasOwn(entries?.[0] ?? {}, "slug")).toBe(false);
    // And what comes down is a 1.8.0 document the old chain would accept again.
    expect(() => parseDocument(migrateToCurrent(back))).not.toThrow();
  });
});

/**
 * `0011` — a section and a page may say whether they appear in the menu (ADR 0043).
 *
 * The same four questions every migration here is asked: that `up` moves nothing, that a document
 * which never curated round-trips exactly, that what curation writes parses, and that `down`
 * leaves a document the old chain would accept again.
 */
describe("1.10.0 — the menu is curated", () => {
  /** A plain two-page document, with nothing decided about the menu. */
  function before(): Record<string, unknown> {
    return {
      schemaVersion: "1.9.0",
      id: "doc-menu",
      siteName: "Taberna",
      theme,
      collections: [],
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
              content: [],
            },
            {
              id: "sec-location",
              preset: { catalogId: "location", variantId: "stacked" },
              source: "catalog",
              layout: null,
              content: [],
            },
          ],
        },
        {
          id: "p2",
          slug: "carta",
          title: "Nuestra carta",
          sections: [
            {
              id: "sec-carta",
              preset: { catalogId: "prices", variantId: "stacked" },
              source: "catalog",
              layout: null,
              content: [],
            },
          ],
        },
      ],
    };
  }

  /** The same document after an owner decided: one section out, one page out, one kept on purpose. */
  function after(): Record<string, unknown> {
    const input = before();
    const pages = input["pages"] as Record<string, unknown>[];
    const home = pages[0] as { sections: Record<string, unknown>[] };
    const location = home.sections[1];
    if (!location) throw new Error("no section to curate");
    location["inMenu"] = false;
    (home.sections[0] as Record<string, unknown>)["inMenu"] = true;
    (pages[1] as Record<string, unknown>)["inMenu"] = false;
    return { ...input, schemaVersion: "1.10.0" };
  }

  it("stamps the version and moves nothing, because the affected set is zero", () => {
    const migrated = upTo(before(), "1.10.0");
    expect(migrated).toEqual({ ...before(), schemaVersion: "1.10.0" });
    expect(() => parseDocument(migrateToCurrent(before()))).not.toThrow();
  });

  it("is a round trip for a document whose owner never touched the menu", () => {
    const down = step("1.10.0").down;
    if (!down) throw new Error("0011 has no down");
    expect(down(upTo(before(), "1.10.0"))).toEqual(before());
  });

  it("parses what curating writes, including an explicit «yes»", () => {
    // `inMenu: true` is not redundant with absence: the key's presence is what says somebody
    // decided, which is what lets the threshold of three step aside (ADR 0043 §5).
    expect(() => parseDocument(after())).not.toThrow();
  });

  it("drops every choice on the way down, and keeps every word", () => {
    const down = step("1.10.0").down;
    if (!down) throw new Error("0011 has no down");
    const back = down(after());
    expect(back["schemaVersion"]).toBe("1.9.0");
    expect(back).toEqual(before());
    // 1.9.0's objects are strict, so a surviving `inMenu` would be refused rather than ignored.
    expect(() => parseDocument(migrateToCurrent(back))).not.toThrow();
  });
});

describe("1.11.0 — the serif reserves no name", () => {
  const PLAYFAIR =
    "'Playfair Display', Didot, 'Bodoni MT', 'Big Caslon', Georgia, 'Times New Roman', serif";
  const GARAMOND =
    "'EB Garamond', Garamond, Baskerville, 'Big Caslon', Georgia, 'Times New Roman', serif";

  /** A site made with «Clásica y seria» before this version: the stack is resolved in its bytes. */
  function before(heading = PLAYFAIR): Record<string, unknown> {
    return {
      schemaVersion: "1.10.0",
      id: "doc-classic",
      siteName: "Taberna",
      theme: { ...theme, "font.heading": heading },
      collections: [],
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
              content: [],
            },
          ],
        },
      ],
    };
  }

  it("is registered", () => {
    // `step` throws when nothing produces that version, which is the whole assertion. It was the
    // end of the chain until 1.12.0, and the test said so — the form the `step` helper's own
    // comment warns against, caught the day the next version landed.
    expect(step("1.11.0").version).toBe("1.11.0");
  });

  it("swaps the heading stack it knows and stamps the version", () => {
    const after = upTo(before(), "1.11.0");
    expect((after["theme"] as Theme)["font.heading"]).toBe(GARAMOND);
    expect(after["schemaVersion"]).toBe("1.11.0");
    expect(() => parseDocument(migrateToCurrent(after))).not.toThrow();
  });

  /**
   * **Every other token untouched**, which is the whole of what a value migration owes: the body
   * face, the palette and the sizes are not this decision's business.
   */
  it("touches nothing else in the theme", () => {
    const after = migrateToCurrent(before());
    const was = before()["theme"] as Theme;
    const now = after["theme"] as Theme;
    for (const key of TOKEN_KEYS) {
      if (key === "font.heading") continue;
      expect(now[key], key).toBe(was[key]);
    }
  });

  /**
   * **A stack it does not know is left exactly alone.** Sixteen of the nineteen corpus fixtures say
   * `Georgia, serif`, and a site on «Moderna y neutra» names Inter — nothing here may touch either.
   */
  it("leaves a document that never named Playfair Display alone", () => {
    const other = "Georgia, serif";
    const after = migrateToCurrent(before(other));
    expect((after["theme"] as Theme)["font.heading"]).toBe(other);
  });

  /**
   * **The skip, asserted where it can fail.** A document already at 1.11.0 that still names
   * Playfair Display cannot be made through the product — `down` from 1.12.0 does not touch fonts —
   * which is exactly what makes it the probe: replaying `up` is invisible on every document this
   * step produced, and visible only on one it did not. Skipped, the stack stays; replayed, it
   * becomes EB Garamond.
   */
  it("does not re-apply itself to a document that is already 1.11.0", () => {
    const already = { ...before(), schemaVersion: "1.11.0" };
    const after = migrateToCurrent(already);
    expect((after["theme"] as Theme)["font.heading"]).toBe(PLAYFAIR);
  });

  it("goes back down to the stack 1.10.0 would have produced", () => {
    const down = step("1.11.0").down;
    expect(down, "1.11.0 has no `down`").toBeDefined();
    expect(down?.(migrateToCurrent(before()))).toEqual(before());
  });
});

describe("1.12.0 — a free section is a fine grid", () => {
  /** A site with one hand-designed cover as 1.11.0 stored it: twelve columns, content rows. */
  function before(spaceMd = "16px"): Record<string, unknown> {
    return {
      schemaVersion: "1.11.0",
      id: "doc-free",
      siteName: "Fisio",
      theme: { ...theme, "space.md": spaceMd },
      collections: [],
      pages: [
        {
          id: "home",
          slug: "index",
          title: "Fisio",
          sections: [
            {
              id: "sec-cover",
              preset: { catalogId: "cover", variantId: "image-right" },
              source: "free",
              layout: {
                grid: { columns: 12 },
                placements: [
                  { elementId: "el-image", column: 1, columnSpan: 5, row: 1, rowSpan: 3 },
                  { elementId: "el-headline", column: 6, columnSpan: 7, row: 1, rowSpan: 1 },
                  { elementId: "el-body", column: 6, columnSpan: 7, row: 2, rowSpan: 1 },
                ],
                breakpoints: {
                  mobile: [{ elementId: "el-image", order: 2, columnSpan: 12 }],
                },
              },
              content: [
                {
                  id: "el-image",
                  role: "image",
                  hidden: false,
                  slot: "image",
                  value: { kind: "image", src: "image.jpg", alt: "" },
                },
                {
                  id: "el-headline",
                  role: "heading",
                  hidden: false,
                  slot: "headline",
                  value: { kind: "text", text: "Fisio" },
                },
                {
                  id: "el-body",
                  role: "body",
                  hidden: false,
                  slot: "intro",
                  value: { kind: "text", text: "Te ayudamos" },
                },
              ],
            },
            {
              id: "sec-other",
              preset: { catalogId: "cover", variantId: "image-right" },
              source: "catalog",
              layout: null,
              content: [],
            },
          ],
        },
      ],
    };
  }

  const layoutAfter = (doc: Record<string, unknown>) =>
    (doc["pages"] as { sections: { layout: Record<string, unknown> | null }[] }[])[0]?.sections[0]
      ?.layout;

  it("is registered", () => {
    // The end of the chain until 1.13.0, and the test said so; the end is asserted below now, by the
    // step that is the end.
    expect(step("1.12.0").version).toBe("1.12.0");
  });

  /**
   * **The replay this chain's skip exists to prevent**, and the first step where it would corrupt a
   * document anyone can have: every 1.12.0 site with a hand-designed section. A second `up` would
   * multiply by eight again — column 41 to 321 on a ninety-six-unit grid.
   */
  it("migrating a migrated document changes nothing", () => {
    const once = migrateToCurrent(before());
    expect(migrateToCurrent(once)).toEqual(once);
  });

  it("multiplies every column and span by eight, exactly, and says the grid is ninety-six", () => {
    const after = migrateToCurrent(before());
    // The stamp is this step's, read where this step leaves it: through the whole chain it said
    // 1.12.0 until 1.13.0 landed, the form the `step` helper's comment warns about.
    expect(upTo(before(), "1.12.0")["schemaVersion"]).toBe("1.12.0");
    const layout = layoutAfter(after);
    expect(layout?.["grid"]).toEqual({ columns: 96 });
    expect(layout?.["placements"]).toMatchObject([
      { elementId: "el-image", column: 1, columnSpan: 40 },
      { elementId: "el-headline", column: 41, columnSpan: 56 },
      { elementId: "el-body", column: 41, columnSpan: 56 },
    ]);
    expect(() => parseDocument(after)).not.toThrow();
  });

  /**
   * **The ×8 asserted directly, not through the overflow invariant**: a migration that forgot the
   * multiplication would leave `column: 6, columnSpan: 7` on a grid of ninety-six, which overflows
   * nothing and parses — and the section would publish squeezed into the leftmost eighth.
   */
  it("follows each content row with the rows that stand for the theme's gap", () => {
    // 16px is two eight-pixel rows: rows 1 and 2 become 1 and 4; three rows with two gaps are seven.
    expect(layoutAfter(migrateToCurrent(before()))?.["placements"]).toMatchObject([
      { elementId: "el-image", row: 1, rowSpan: 7 },
      { elementId: "el-headline", row: 1, rowSpan: 1 },
      { elementId: "el-body", row: 4, rowSpan: 1 },
    ]);
    // The generous scale: three gap rows, so the second row is the fifth and three rows with two
    // gaps of three are nine.
    expect(layoutAfter(migrateToCurrent(before("24px")))?.["placements"]).toMatchObject([
      { elementId: "el-image", row: 1, rowSpan: 9 },
      { elementId: "el-headline", row: 1, rowSpan: 1 },
      { elementId: "el-body", row: 5, rowSpan: 1 },
    ]);
  });

  it("leaves the mobile patch in twelfths, because «Foto menor» still is one", () => {
    expect(layoutAfter(migrateToCurrent(before()))?.["breakpoints"]).toEqual({
      mobile: [{ elementId: "el-image", order: 2, columnSpan: 12 }],
    });
  });

  it("leaves a section the catalog draws alone", () => {
    type Pages = { sections: Record<string, unknown>[] }[];
    const after = (migrateToCurrent(before())["pages"] as Pages)[0]?.sections;
    const was = (before()["pages"] as Pages)[0]?.sections;
    expect(after?.[1]).toEqual(was?.[1]);
  });

  it("refuses a document whose theme has no pixel gap rather than guessing a rhythm", () => {
    expect(() => migrateToCurrent(before("space.md-x"))).toThrow(/pixel length/);
  });

  it("never reads the theme of a document with nothing to convert", () => {
    const plain = { ...before("not a length"), pages: [] };
    expect(() => migrateToCurrent(plain)).not.toThrow();
  });

  it("goes back down to what 1.11.0 could express, exactly for what up produced", () => {
    const down = step("1.12.0").down;
    expect(down, "1.12.0 has no `down`").toBeDefined();
    expect(down?.(migrateToCurrent(before()))).toEqual(before());
    expect(down?.(migrateToCurrent(before("24px")))).toEqual(before("24px"));
  });

  it("takes a hand-placed unit down to the column it falls in, and says so in its header", () => {
    const down = step("1.12.0").down;
    const dragged = migrateToCurrent(before());
    const layout = layoutAfter(dragged) as { placements: Record<string, number>[] };
    const headline = layout.placements[1];
    if (!headline) throw new Error("no headline placement");
    headline["column"] = 44; // three units right of column 6's start: still column 6
    headline["columnSpan"] = 52; // six and a half columns: seven
    const back = layoutAfter(down?.(dragged) ?? {}) as { placements: Record<string, number>[] };
    expect(back.placements[1]).toMatchObject({ column: 6, columnSpan: 7 });
  });

  it("is the claim it rests on: every corpus fixture with a layout parses as the fine grid", () => {
    const corpus = readdirSync(DOCUMENTS_DIR).filter((file) => file.endsWith(".json"));
    const withLayout: string[] = [];
    for (const file of corpus) {
      const raw = readFileSync(join(DOCUMENTS_DIR, file), "utf8");
      if (!raw.includes('"source": "free"')) continue;
      withLayout.push(file);
      const parsed = parseDocument(JSON.parse(raw));
      for (const page of parsed.pages) {
        for (const section of page.sections) {
          if (section.layout) expect(section.layout.grid.columns, file).toBe(96);
        }
      }
    }
    // The two this migration converted, and `foto-con-forma` (sprint 41 día 4), written at 1.23.0
    // from `physio-free-cover`'s layout already in units; and the three épocas (sprint 45 día 8),
    // written at 1.29.0 from `capas`.
    expect(withLayout.sort()).toEqual([
      "capas.json",
      "epoca-clasica.json",
      "epoca-moderna.json",
      "epoca-retro.json",
      "foto-con-forma.json",
      "hidden-and-embed.json",
      "physio-free-cover.json",
    ]);
  });
});

describe("1.13.0 — Libre Baskerville reserves its name", () => {
  const BASKERVILLE = "'Libre Baskerville', Georgia, Cambria, 'Times New Roman', Times, serif";
  const GELASIO = "Gelasio, Georgia, Cambria, 'Times New Roman', Times, serif";

  /** A site whose owner chose Libre Baskerville in the gallery before this version: the stack is
   * resolved in its bytes, for whichever half it was chosen for. */
  function before(
    fonts: { heading?: string; body?: string } = { heading: BASKERVILLE },
  ): Record<string, unknown> {
    return {
      schemaVersion: "1.12.0",
      id: "doc-baskerville",
      siteName: "Librería",
      theme: {
        ...theme,
        ...(fonts.heading === undefined ? {} : { "font.heading": fonts.heading }),
        ...(fonts.body === undefined ? {} : { "font.body": fonts.body }),
      },
      collections: [],
      pages: [
        {
          id: "home",
          slug: "index",
          title: "Librería",
          sections: [
            {
              id: "sec-cover",
              preset: { catalogId: "cover", variantId: "image-right" },
              source: "catalog",
              layout: null,
              content: [],
            },
          ],
        },
      ],
    };
  }

  const fontsOf = (doc: Record<string, unknown>) => {
    const migrated = doc["theme"] as Theme;
    return { heading: migrated["font.heading"], body: migrated["font.body"] };
  };

  it("is registered", () => {
    // The end of the chain until 1.14.0, and the test said so; the end is asserted below now, by the
    // step that is the end.
    expect(step("1.13.0").version).toBe("1.13.0");
  });

  /** David's condition (b), first half: the whole stack of Libre Baskerville becomes Gelasio's. */
  it("turns the whole Libre Baskerville stack into Gelasio's, and stamps the version", () => {
    const after = migrateToCurrent(before());
    expect(fontsOf(after).heading).toBe(GELASIO);
    // The stamp is this step's, read where this step leaves it: through the whole chain it said
    // 1.13.0 until 1.14.0 landed, the form the `step` helper's comment warns about.
    expect(upTo(before(), "1.13.0")["schemaVersion"]).toBe("1.13.0");
    expect(() => parseDocument(after)).not.toThrow();
  });

  /**
   * **The fallback survives word for word**, which is David's other condition: a visitor who never
   * received the face reads Georgia, as before. Asserted as a property of the two stacks rather than
   * left to the literals above agreeing by eye.
   */
  it("keeps everything after the first family exactly as it was", () => {
    const tail = (stack: string) => stack.slice(stack.indexOf(","));
    expect(tail(GELASIO)).toBe(tail(BASKERVILLE));
    expect(tail(GELASIO).startsWith(", Georgia,")).toBe(true);
  });

  it("swaps it in the text as well as in the headings, each half on its own", () => {
    const body = "system-ui, sans-serif";
    expect(fontsOf(migrateToCurrent(before({ body: BASKERVILLE, heading: body })))).toEqual({
      heading: body,
      body: GELASIO,
    });
    expect(fontsOf(migrateToCurrent(before({ heading: BASKERVILLE, body: BASKERVILLE })))).toEqual({
      heading: GELASIO,
      body: GELASIO,
    });
  });

  /** David's condition (b), second half: migrated twice, identical. */
  it("migrating a migrated document changes nothing", () => {
    const once = migrateToCurrent(before());
    expect(migrateToCurrent(once)).toEqual(once);
  });

  /** David's condition (b), third half: a document without it is not touched. */
  it("leaves a document that never named Libre Baskerville exactly alone", () => {
    for (const heading of ["Georgia, serif", GELASIO, `${BASKERVILLE}, fantasy`]) {
      const was = before({ heading });
      const after = migrateToCurrent(was);
      expect(after["theme"], heading).toEqual(was["theme"]);
    }
  });

  it("touches nothing else in the theme", () => {
    const after = migrateToCurrent(before());
    const was = before()["theme"] as Theme;
    const now = after["theme"] as Theme;
    for (const key of TOKEN_KEYS) {
      if (key === "font.heading") continue;
      expect(now[key], key).toBe(was[key]);
    }
  });

  /**
   * **The skip, asserted where it can fail**, as for 1.11.0: a document already at 1.13.0 that still
   * names Libre Baskerville cannot be produced by the product, which is exactly what makes it the
   * probe. Skipped, the stack stays; replayed, it becomes Gelasio.
   */
  it("does not re-apply itself to a document that is already 1.13.0", () => {
    const already = { ...before(), schemaVersion: "1.13.0" };
    expect(fontsOf(migrateToCurrent(already)).heading).toBe(BASKERVILLE);
  });

  it("goes back down to the stack 1.12.0 would have produced", () => {
    const down = step("1.13.0").down;
    expect(down, "1.13.0 has no `down`").toBeDefined();
    expect(down?.(migrateToCurrent(before()))).toEqual(before());
    const both = before({ heading: BASKERVILLE, body: BASKERVILLE });
    expect(down?.(migrateToCurrent(both))).toEqual(both);
  });

  it("is the claim it rests on: no corpus fixture names Libre Baskerville", () => {
    const corpus = readdirSync(DOCUMENTS_DIR).filter((file) => file.endsWith(".json"));
    expect(corpus.length).toBeGreaterThan(0);
    for (const file of corpus) {
      expect(readFileSync(join(DOCUMENTS_DIR, file), "utf8"), file).not.toContain("Baskerville'");
    }
  });
});

describe("1.14.0 — an own font travels like a photograph", () => {
  const CASA =
    "'Casa Trufa', system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  const GELASIO = "Gelasio, Georgia, Cambria, 'Times New Roman', Times, serif";
  const casa = {
    id: "3f9a7c21",
    family: "Casa Trufa",
    kind: "sans",
    faces: [{ role: "regular", format: "woff2" }],
    licence: { declared: true, at: "2026-10-27T18:00:00Z" },
  };

  /** A 1.13.0 site: no `fonts` key, because nothing could write one. */
  function before(fonts: { heading?: string; body?: string } = {}): Record<string, unknown> {
    return {
      schemaVersion: "1.13.0",
      id: "doc-trufa",
      siteName: "Pastelería Trufa",
      theme: {
        ...theme,
        ...(fonts.heading === undefined ? {} : { "font.heading": fonts.heading }),
        ...(fonts.body === undefined ? {} : { "font.body": fonts.body }),
      },
      collections: [],
      pages: [
        {
          id: "home",
          slug: "index",
          title: "Pastelería Trufa",
          sections: [
            {
              id: "sec-cover",
              preset: { catalogId: "cover", variantId: "image-right" },
              source: "catalog",
              layout: null,
              content: [],
            },
          ],
        },
      ],
    };
  }

  /** A 1.14.0 site whose owner brought a font and chose it for the headings. */
  const after = (fonts: { heading?: string; body?: string } = { heading: CASA }) => ({
    ...before(fonts),
    schemaVersion: "1.14.0",
    fonts: [casa],
  });

  const fontsOf = (doc: Record<string, unknown>) => {
    const migrated = doc["theme"] as Theme;
    return { heading: migrated["font.heading"], body: migrated["font.body"] };
  };

  it("is registered", () => {
    expect(step("1.14.0").version).toBe("1.14.0");
  });

  it("seals a 1.13.0 document and moves nothing, because the key is optional", () => {
    const input = before({ heading: GELASIO });
    const migrated = upTo(input, "1.14.0");
    expect(migrated["schemaVersion"]).toBe("1.14.0");
    expect({ ...migrated, schemaVersion: "1.13.0" }).toEqual(input);
    expect(Object.hasOwn(migrated, "fonts")).toBe(false);
    expect(() => parseDocument(migrateToCurrent(input))).not.toThrow();
  });

  it("migrating a migrated document changes nothing", () => {
    const once = migrateToCurrent(before());
    expect(migrateToCurrent(once)).toEqual(once);
  });

  it("leaves a document that already carries a font exactly as it is, apart from the later seals", () => {
    const current = after();
    expect(migrateToCurrent(current)).toEqual({ ...current, schemaVersion: SCHEMA_VERSION });
    expect(() => parseDocument(migrateToCurrent(current))).not.toThrow();
  });

  /**
   * **`down` is lossy, and this is the loss, named:** the record goes, and the family goes out of
   * every stack that names it first, in either half — what is left is the fallback the stack already
   * carried, so the visitor who never received the face reads what they read before.
   */
  it("takes the fonts out on the way down, and the family out of every stack that named it", () => {
    const down = step("1.14.0").down;
    expect(down, "1.14.0 has no `down`").toBeDefined();
    const back = down?.(after({ heading: CASA, body: CASA })) ?? {};
    expect(back["schemaVersion"]).toBe("1.13.0");
    expect(Object.hasOwn(back, "fonts")).toBe(false);
    expect(fontsOf(back)).toEqual({
      heading: "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
      body: "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    });
    expect(() => parseDocument(back)).not.toThrow();
  });

  it("leaves a stack alone on the way down when it names no own font first", () => {
    const down = step("1.14.0").down;
    const back = down?.(after({ heading: GELASIO, body: `Georgia, ${CASA}` })) ?? {};
    expect(fontsOf(back)).toEqual({ heading: GELASIO, body: `Georgia, ${CASA}` });
  });

  it("falls a stack that was nothing but the family back to its species' generic", () => {
    const down = step("1.14.0").down;
    const serif = { ...casa, kind: "serif" };
    const back = down?.({ ...after({ heading: "'Casa Trufa'" }), fonts: [serif] }) ?? {};
    expect(fontsOf(back).heading).toBe("serif");
    const display = { ...casa, kind: "display" };
    const alsoBack = down?.({ ...after({ heading: "'Casa Trufa',   " }), fonts: [display] }) ?? {};
    expect(fontsOf(alsoBack).heading).toBe("sans-serif");
  });

  it("round-trips a document that never had a font", () => {
    const down = step("1.14.0").down;
    const input = before({ heading: GELASIO });
    expect(down?.(migrateToCurrent(input))).toEqual(input);
  });

  it("is the claim it rests on: no corpus fixture below 1.14.0 carries a fonts key", () => {
    // The affected set of `up`, counted: a document that already had the key would be a document
    // this version's `up` ought to have validated, and there is none. The one fixture that carries
    // the key was written at 1.14.0.
    const corpus = readdirSync(DOCUMENTS_DIR).filter((file) => file.endsWith(".json"));
    expect(corpus.length).toBeGreaterThan(0);
    let carrying = 0;
    for (const file of corpus) {
      const raw = JSON.parse(readFileSync(join(DOCUMENTS_DIR, file), "utf8")) as Record<
        string,
        unknown
      >;
      if (!Object.hasOwn(raw, "fonts")) continue;
      carrying += 1;
      expect(raw["schemaVersion"], file).toBe("1.14.0");
    }
    expect(carrying).toBe(1);
  });
});

/**
 * `0016` — the header is the owner's (ADR 0057): a document may carry a `header`, and a section or a
 * page a `menuLabel`. The same questions as `0015`: `up` seals and moves nothing, a document nobody
 * touched round-trips exactly, what the «Menú» panel writes parses, and `down` leaves a 1.14.0
 * document the old chain accepts — minus the header and the labels, which is the loss it declares.
 */
describe("1.15.0 — the header is the owner's", () => {
  /** A 1.14.0 site of two pages, nothing decided about the header. */
  function before(): Record<string, unknown> {
    return {
      schemaVersion: "1.14.0",
      id: "doc-cabecera",
      siteName: "Taberna Santo Domingo",
      theme,
      collections: [],
      pages: [
        {
          id: "home",
          slug: "index",
          title: "Taberna Santo Domingo",
          sections: [
            {
              id: "sec-cover",
              preset: { catalogId: "cover", variantId: "image-right" },
              source: "catalog",
              layout: null,
              content: [],
            },
            {
              id: "sec-prices",
              preset: { catalogId: "prices", variantId: "stacked" },
              source: "catalog",
              layout: null,
              content: [],
            },
            {
              id: "sec-contact",
              preset: { catalogId: "contact", variantId: "stacked" },
              source: "catalog",
              layout: null,
              content: [],
            },
          ],
        },
        {
          id: "p2",
          slug: "donde-estamos",
          title: "Dónde estamos",
          sections: [
            {
              id: "sec-location",
              preset: { catalogId: "location", variantId: "stacked" },
              source: "catalog",
              layout: null,
              content: [],
            },
          ],
        },
      ],
    };
  }

  /** The same site after its owner opened «Menú»: both menus on, a brand, a button at the contact
   * section, «Carta» for the prices and «Dónde» for the second page. */
  function after(): Record<string, unknown> {
    const input = before();
    const pages = input["pages"] as Record<string, unknown>[];
    const home = pages[0] as { sections: Record<string, unknown>[] };
    (home.sections[1] as Record<string, unknown>)["menuLabel"] = "Carta";
    (pages[1] as Record<string, unknown>)["menuLabel"] = "Dónde";
    return {
      ...input,
      schemaVersion: "1.15.0",
      header: {
        pages: { shown: true },
        sections: { shown: true, row: "own", mobile: "row" },
        action: { kind: "section", sectionId: "sec-contact" },
        layout: "brand-left",
        brand: { name: true },
        sticky: false,
        hairline: true,
      },
    };
  }

  it("is registered", () => {
    // The end of the chain until 1.16.0, and the test said so; the end is asserted below now, by the
    // step that is the end.
    expect(step("1.15.0").version).toBe("1.15.0");
  });

  it("seals a 1.14.0 document and moves nothing, because every new key is optional", () => {
    const input = before();
    const migrated = upTo(input, "1.15.0");
    expect(migrated["schemaVersion"]).toBe("1.15.0");
    expect({ ...migrated, schemaVersion: "1.14.0" }).toEqual(input);
    expect(Object.hasOwn(migrated, "header")).toBe(false);
    expect(() => parseDocument(migrateToCurrent(input))).not.toThrow();
  });

  it("migrating a migrated document changes nothing", () => {
    const once = migrateToCurrent(before());
    expect(migrateToCurrent(once)).toEqual(once);
  });

  it("leaves a document whose owner shaped the header exactly as it is, apart from the later steps", () => {
    const current = after();
    const header = current["header"] as Record<string, unknown>;
    // 1.17.0 absorbed `sections.row`: the own row is `position: "row"` from there on (0018).
    expect(migrateToCurrent(current)).toEqual({
      ...current,
      header: { ...header, sections: { shown: true, mobile: "row", position: "row" } },
      schemaVersion: SCHEMA_VERSION,
    });
    expect(() => parseDocument(migrateToCurrent(current))).not.toThrow();
  });

  /** **`down` is lossy, and this is the loss, named:** the header and every label go; `inMenu` stays,
   * because 1.14.0 holds it — what is left is the menu ADR 0043 derived. */
  it("takes the header and the labels out on the way down, and leaves a 1.14.0 document", () => {
    const down = step("1.15.0").down;
    expect(down, "1.15.0 has no `down`").toBeDefined();
    const back = down?.(after()) ?? {};
    expect(back["schemaVersion"]).toBe("1.14.0");
    expect(Object.hasOwn(back, "header")).toBe(false);
    const pages = back["pages"] as Record<string, unknown>[];
    const home = pages[0] as { sections: Record<string, unknown>[] };
    expect(Object.hasOwn(home.sections[1] ?? {}, "menuLabel")).toBe(false);
    expect(Object.hasOwn(pages[1] ?? {}, "menuLabel")).toBe(false);
    expect(back).toEqual(before());
    expect(() => parseDocument(migrateToCurrent(back))).not.toThrow();
  });

  it("round-trips a document that never shaped its header", () => {
    const down = step("1.15.0").down;
    const input = before();
    expect(down?.(migrateToCurrent(input))).toEqual(input);
  });

  it("is the claim it rests on: no corpus fixture below 1.15.0 carries a header or a label", () => {
    // The affected set of `up`, counted. A fixture that carries either was written at 1.15.0.
    const corpus = readdirSync(DOCUMENTS_DIR).filter((file) => file.endsWith(".json"));
    expect(corpus.length).toBeGreaterThan(0);
    for (const file of corpus) {
      const raw = JSON.parse(readFileSync(join(DOCUMENTS_DIR, file), "utf8")) as {
        schemaVersion: string;
        header?: unknown;
        pages: { menuLabel?: string; sections: { menuLabel?: string }[] }[];
      };
      const labelled = raw.pages.some(
        (page) =>
          page.menuLabel !== undefined || page.sections.some((s) => s.menuLabel !== undefined),
      );
      if (raw.header === undefined && !labelled) continue;
      // 1.15.0 or later: `cabecera-con-marca` moved to 1.16.0 when its logo gained a size, and to
      // 1.17.0 when its row became a position; `marca-grande` was written at 1.19.0, and
      // `logo-amarillo` at 1.20.0 with a bar in its fill (sprint 38 día 1).
      // `fondo-con-motivos` at 1.22.0 with a fixed bar over its motif (sprint 40 día 5).
      // `letra-exacta-grande` (sprint 41 día 1a) and `foto-con-forma` (día 4) carry a header too, and
      // `capas` (día 7) a fixed bar over a stack. `cabecera-letra-exacta` (sprint 43 día 7) was
      // written at 1.27.0 from `marca-grande`, with an exact letter in its header; the three épocas
      // (sprint 45 día 8) at 1.29.0 from `capas`, its fixed bar included.
      expect(
        [
          "1.15.0",
          "1.16.0",
          "1.17.0",
          "1.19.0",
          "1.20.0",
          "1.22.0",
          "1.23.0",
          "1.24.0",
          "1.27.0",
          "1.29.0",
        ],
        file,
      ).toContain(raw.schemaVersion);
    }
  });
});

/**
 * `0017` — the logo keeps its size (ADR 0059, note of sprint 30 día 7): `header.brand.logo` may
 * carry the `width` and `height` the editor kept it at. `up` seals and moves nothing — the size is in
 * the bytes, which a migration never sees, so a logo saved before today keeps publishing as it did —
 * and `down` takes the two numbers off and keeps the file.
 */
describe("1.16.0 — the logo keeps its size", () => {
  /** A 1.15.0 site whose header shows a logo kept on día 5: a file, no size. */
  function before(): Record<string, unknown> {
    return {
      schemaVersion: "1.15.0",
      id: "doc-logo",
      siteName: "Taberna Santo Domingo",
      theme,
      collections: [],
      pages: [
        {
          id: "home",
          slug: "index",
          title: "Taberna Santo Domingo",
          sections: [
            {
              id: "sec-cover",
              preset: { catalogId: "cover", variantId: "image-right" },
              source: "catalog",
              layout: null,
              content: [],
            },
          ],
        },
      ],
      header: { brand: { name: true, logo: { src: "logo-3f9a7c21.png" } }, sticky: true },
    };
  }

  /** The same site after its owner uploaded the logo again: a new name, and the size it was kept at. */
  function after(): Record<string, unknown> {
    return {
      ...before(),
      schemaVersion: "1.16.0",
      header: {
        brand: { name: true, logo: { src: "logo-0c4e9b17.png", width: 512, height: 205 } },
        sticky: true,
      },
    };
  }

  it("is registered", () => {
    // The end of the chain until 1.17.0; the end is asserted by the step that is the end.
    expect(step("1.16.0").version).toBe("1.16.0");
  });

  it("seals a 1.15.0 document and moves nothing, because both keys are optional", () => {
    const input = before();
    const migrated = upTo(input, "1.16.0");
    expect(migrated["schemaVersion"]).toBe("1.16.0");
    expect({ ...migrated, schemaVersion: "1.15.0" }).toEqual(input);
    expect(() => parseDocument(migrateToCurrent(input))).not.toThrow();
  });

  it("migrating a migrated document changes nothing", () => {
    const once = migrateToCurrent(before());
    expect(migrateToCurrent(once)).toEqual(once);
  });

  it("leaves a logo that carries its size exactly as it is", () => {
    const current = after();
    expect(migrateToCurrent(current)).toEqual({ ...current, schemaVersion: SCHEMA_VERSION });
    expect(() => parseDocument(migrateToCurrent(current))).not.toThrow();
  });

  /** **`down` is lossy, and this is the loss, named:** the two numbers go, the file stays — the logo
   * as día 5 stored it, which 1.15.0 publishes 40px tall with its width found on arrival. */
  it("takes the size off on the way down and keeps the file", () => {
    const down = step("1.16.0").down;
    expect(down, "1.16.0 has no `down`").toBeDefined();
    const back = down?.(after()) ?? {};
    expect(back["schemaVersion"]).toBe("1.15.0");
    expect(back["header"]).toEqual({
      brand: { name: true, logo: { src: "logo-0c4e9b17.png" } },
      sticky: true,
    });
    expect(() => parseDocument(migrateToCurrent(back))).not.toThrow();
  });

  it("round-trips a document whose logo has no size, and one with no header at all", () => {
    const down = step("1.16.0").down;
    const input = before();
    expect(down?.(migrateToCurrent(input))).toEqual(input);
    const { header: _, ...headless } = input;
    expect(down?.(migrateToCurrent(headless))).toEqual(headless);
  });

  it("is the claim it rests on: every corpus fixture with a size was written at 1.16.0 or later", () => {
    // The affected set of `up`, counted: a logo with a size below 1.16.0 would be one this version's
    // `up` ought to have validated, and there is none.
    const corpus = readdirSync(DOCUMENTS_DIR).filter((file) => file.endsWith(".json"));
    let carrying = 0;
    for (const file of corpus) {
      const raw = JSON.parse(readFileSync(join(DOCUMENTS_DIR, file), "utf8")) as {
        schemaVersion: string;
        header?: { brand?: { logo?: { width?: number } } };
      };
      if (raw.header?.brand?.logo?.width === undefined) continue;
      carrying += 1;
      // `cabecera-con-marca`, moved on to 1.17.0 when its row became a position; and `marca-grande`,
      // written at 1.19.0 (sprint 35 día 4); and `cabecera-letra-exacta`, written from it at 1.27.0
      // (sprint 43 día 7).
      expect(["1.16.0", "1.17.0", "1.19.0", "1.27.0"], file).toContain(raw.schemaVersion);
    }
    expect(carrying).toBe(3);
  });
});

/**
 * `0018` — each menu has its place (ADR 0060, sprint 31 día 2). `up` absorbs the one place key
 * 1.16.0 had — `sections.row: "own"` is `position: "row"`, `"shared"` is the bar an absent position
 * already means — and seals the rest; `down` puts the row back and drops what 1.16.0 cannot hold.
 */
describe("1.17.0 — each menu has its place", () => {
  /** A 1.16.0 site whose sections menu takes a row of its own. */
  function before(): Record<string, unknown> {
    return {
      schemaVersion: "1.16.0",
      id: "doc-rail",
      siteName: "Taberna Santo Domingo",
      theme,
      collections: [],
      pages: [
        {
          id: "home",
          slug: "index",
          title: "Taberna Santo Domingo",
          sections: [
            {
              id: "sec-cover",
              preset: { catalogId: "cover", variantId: "image-right" },
              source: "catalog",
              layout: null,
              content: [],
            },
          ],
        },
      ],
      header: { sections: { shown: true, row: "own", mobile: "hidden" }, brand: { name: true } },
    };
  }

  /** The same site at 1.17.0, after its owner put the pages in a left rail with the brand. */
  function after(): Record<string, unknown> {
    return {
      ...before(),
      schemaVersion: "1.17.0",
      header: {
        pages: { shown: true, position: "left" },
        sections: { shown: true, position: "fold", mobile: "fold" },
        brandWithPages: true,
        brand: { name: true },
      },
    };
  }

  it("is registered", () => {
    // The end of the chain until 1.18.0; the end is asserted by the step that is the end.
    expect(step("1.17.0").version).toBe("1.17.0");
  });

  it("turns the own row into a position and moves nothing else", () => {
    const migrated = upTo(before(), "1.17.0");
    expect(migrated["schemaVersion"]).toBe("1.17.0");
    expect(migrated["header"]).toEqual({
      sections: { shown: true, mobile: "hidden", position: "row" },
      brand: { name: true },
    });
    expect(() => parseDocument(migrated)).not.toThrow();
  });

  it("drops a shared row without a word in its place: the bar is what absent means", () => {
    const shared = { ...before(), header: { sections: { shown: true, row: "shared" } } };
    expect(upTo(shared, "1.17.0")["header"]).toEqual({ sections: { shown: true } });
  });

  it("seals a document with no row, and migrating a migrated document changes nothing", () => {
    const { header: _, ...headless } = before();
    expect(upTo(headless, "1.17.0")).toEqual({ ...headless, schemaVersion: "1.17.0" });
    const once = migrateToCurrent(before());
    expect(migrateToCurrent(once)).toEqual(once);
    const current = after();
    expect(migrateToCurrent(current)).toEqual({ ...current, schemaVersion: SCHEMA_VERSION });
    expect(() => parseDocument(current)).not.toThrow();
  });

  /** **`down` is lossy, and this is the loss, named:** a rail, the disclosure, the pages menu's
   * place, the brand going with it and a phone's disclosure have no word in 1.16.0, and go. */
  it("takes every place 1.16.0 cannot hold away on the way down, and keeps the rest", () => {
    const down = step("1.17.0").down;
    expect(down, "1.17.0 has no `down`").toBeDefined();
    const back = down?.(after()) ?? {};
    expect(back["schemaVersion"]).toBe("1.16.0");
    expect(back["header"]).toEqual({
      pages: { shown: true },
      sections: { shown: true },
      brand: { name: true },
    });
    const row = down?.(upTo(before(), "1.17.0")) ?? {};
    expect(row["header"]).toEqual({
      sections: { shown: true, mobile: "hidden", row: "own" },
      brand: { name: true },
    });
  });

  it("round-trips a document with a row of its own, one with no header, and one with empty menus", () => {
    const down = step("1.17.0").down;
    const input = before();
    expect(down?.(upTo(input, "1.17.0"))).toEqual(input);
    const { header: _, ...headless } = input;
    expect(down?.(upTo(headless, "1.17.0"))).toEqual(headless);
    // An empty object the document already held is not this step's to tidy away.
    const empty = { ...input, header: { pages: {}, sections: {} } };
    expect(down?.(upTo(empty, "1.17.0"))).toEqual(empty);
    // And a header that held only what 1.16.0 cannot keep goes with it.
    expect(
      down?.({ ...after(), header: { pages: { position: "right" }, brandWithPages: true } }),
    ).not.toHaveProperty("header");
  });

  it("is the claim it rests on: the one corpus fixture with a row was moved by this `up`, and the other was written after it", () => {
    const corpus = readdirSync(DOCUMENTS_DIR).filter((file) => file.endsWith(".json"));
    let placed = 0;
    for (const file of corpus) {
      const raw = JSON.parse(readFileSync(join(DOCUMENTS_DIR, file), "utf8")) as {
        schemaVersion: string;
        header?: { sections?: { row?: string; position?: string } };
      };
      expect(raw.header?.sections?.row, `${file} still carries \`row\``).toBeUndefined();
      if (raw.header?.sections?.position === undefined) continue;
      placed += 1;
      // `cabecera-con-marca`, moved by this `up`; `marca-grande`, written at 1.19.0 with its row; and
      // `cabecera-letra-exacta`, written from it at 1.27.0 (sprint 43 día 7).
      expect(["1.17.0", "1.19.0", "1.27.0"], file).toContain(raw.schemaVersion);
      expect(raw.header.sections.position, file).toBe("row");
    }
    expect(placed).toBe(3);
  });
});

/**
 * `0019` — the fixed bar can say how much has been read (ADR 0068, sprint 34 día 6): `header.progress`
 * may be `true` beside `sticky: true`. `up` seals and moves nothing; a document nobody touched
 * round-trips exactly; what the «Menú» panel writes parses, and the line alone — without the fixed
 * bar — does not; `down` drops the line and keeps the bar.
 */
describe("1.18.0 — the fixed bar says how much has been read", () => {
  /** A 1.17.0 site whose bar stays at the top. */
  function before(): Record<string, unknown> {
    return {
      schemaVersion: "1.17.0",
      id: "doc-progreso",
      siteName: "Taberna Santo Domingo",
      theme,
      collections: [],
      header: { sticky: true, brand: { name: true } },
      pages: [
        {
          id: "home",
          slug: "index",
          title: "Taberna Santo Domingo",
          sections: [
            {
              id: "sec-cover",
              preset: { catalogId: "cover", variantId: "image-right" },
              source: "catalog",
              layout: null,
              content: [],
            },
          ],
        },
      ],
    };
  }
  /** The same site at 1.18.0 with the line on, as the panel writes it. */
  const after = () => ({
    ...before(),
    schemaVersion: "1.18.0",
    header: { sticky: true, progress: true, brand: { name: true } },
  });

  it("is registered", () => {
    expect(step("1.18.0").version).toBe("1.18.0");
  });

  it("seals a 1.17.0 document and moves nothing, because the key is optional", () => {
    const migrated = upTo(before(), "1.18.0");
    expect(migrated).toEqual({ ...before(), schemaVersion: "1.18.0" });
    expect(Object.hasOwn(migrated["header"] as object, "progress")).toBe(false);
    expect(() => parseDocument(migrated)).not.toThrow();
    const once = migrateToCurrent(before());
    expect(migrateToCurrent(once)).toEqual(once);
  });

  it("parses the line beside a fixed bar, and refuses it alone, or as anything but true", () => {
    expect(() => parseDocument(after())).not.toThrow();
    const alone = { ...after(), header: { progress: true, brand: { name: true } } };
    expect(() => parseDocument(alone)).toThrow(/progress/);
    const unfixed = { ...after(), header: { sticky: false, progress: true } };
    expect(() => parseDocument(unfixed)).toThrow(/progress/);
    const off = { ...after(), header: { sticky: true, progress: false } };
    expect(() => parseDocument(off)).toThrow();
  });

  /** **`down` is lossy, and this is the loss, named:** the line goes, the fixed bar stays. */
  it("takes the line away on the way down and keeps the fixed bar", () => {
    const down = step("1.18.0").down;
    expect(down, "1.18.0 has no `down`").toBeDefined();
    const back = down?.(after()) ?? {};
    expect(back["schemaVersion"]).toBe("1.17.0");
    expect(back["header"]).toEqual({ sticky: true, brand: { name: true } });
  });

  it("round-trips a document with no line, and one with no header", () => {
    const down = step("1.18.0").down;
    const input = before();
    expect(down?.(upTo(input, "1.18.0"))).toEqual(input);
    const { header: _, ...headless } = input;
    expect(down?.(upTo(headless, "1.18.0"))).toEqual(headless);
  });

  it("is the claim it rests on: no corpus fixture carries the line", () => {
    const corpus = readdirSync(DOCUMENTS_DIR).filter((file) => file.endsWith(".json"));
    expect(corpus.length).toBeGreaterThan(0);
    for (const file of corpus) {
      const raw = JSON.parse(readFileSync(join(DOCUMENTS_DIR, file), "utf8")) as {
        header?: Record<string, unknown>;
      };
      expect(raw.header?.["progress"], file).toBeUndefined();
    }
  });
});

/**
 * `0020` — the brand has a size and a place (ADR 0069 and 0070, sprint 35 día 4): `logoSize`,
 * `nameSize` and `place` on `header.brand`, three owner's words. `up` seals and moves nothing; a
 * document nobody touched round-trips exactly; what the «Menú» panel writes parses, a size without
 * the thing it sizes does not, and a word outside each vocabulary does not; `down` drops the three
 * and keeps the name and the logo.
 */
describe("1.19.0 — the brand has a size and a place", () => {
  /** A 1.18.0 site with a name and a logo, as sprint 30 left them. */
  function before(): Record<string, unknown> {
    return {
      schemaVersion: "1.18.0",
      id: "doc-marca",
      siteName: "Taberna Santo Domingo",
      theme,
      collections: [],
      header: {
        brand: { name: true, logo: { src: "assets/logo.png", width: 96, height: 96 } },
      },
      pages: [
        {
          id: "home",
          slug: "index",
          title: "Taberna Santo Domingo",
          sections: [
            {
              id: "sec-cover",
              preset: { catalogId: "cover", variantId: "image-right" },
              source: "catalog",
              layout: null,
              content: [],
            },
          ],
        },
      ],
    };
  }
  /** The same site at 1.19.0 with the three words, as the panel writes them. */
  const after = () => ({
    ...before(),
    schemaVersion: "1.19.0",
    header: {
      brand: {
        name: true,
        logo: { src: "assets/logo.png", width: 96, height: 96 },
        logoSize: "lg",
        nameSize: "heading",
        place: "center",
      },
    },
  });

  it("is registered", () => {
    expect(step("1.19.0").version).toBe("1.19.0");
  });

  it("seals a 1.18.0 document and moves nothing, because the keys are optional", () => {
    const migrated = upTo(before(), "1.19.0");
    expect(migrated).toEqual({ ...before(), schemaVersion: "1.19.0" });
    const brand = (migrated["header"] as { brand: object }).brand;
    for (const key of ["logoSize", "nameSize", "place"]) {
      expect(Object.hasOwn(brand, key), key).toBe(false);
    }
    expect(() => parseDocument(migrated)).not.toThrow();
    const once = migrateToCurrent(before());
    expect(migrateToCurrent(once)).toEqual(once);
  });

  it("parses the three words, each alone and all together", () => {
    expect(() => parseDocument(after())).not.toThrow();
    const base = after();
    const logoOnly = {
      ...base,
      header: { brand: { name: true, logo: { src: "l.png" }, logoSize: "sm" } },
    };
    expect(() => parseDocument(logoOnly)).not.toThrow();
    const nameOnly = { ...base, header: { brand: { name: true, nameSize: "subheading" } } };
    expect(() => parseDocument(nameOnly)).not.toThrow();
    const placeOnly = { ...base, header: { brand: { name: true, place: "end" } } };
    expect(() => parseDocument(placeOnly)).not.toThrow();
  });

  it("refuses a size without the thing it sizes, and a word outside each vocabulary", () => {
    const base = after();
    const noLogo = { ...base, header: { brand: { name: true, logoSize: "lg" } } };
    expect(() => parseDocument(noLogo)).toThrow(/logoSize/);
    const noName = { ...base, header: { brand: { logo: { src: "l.png" }, nameSize: "heading" } } };
    expect(() => parseDocument(noName)).toThrow(/nameSize/);
    const nameOff = { ...base, header: { brand: { name: false, nameSize: "heading" } } };
    expect(() => parseDocument(nameOff)).toThrow(/nameSize/);
    const xl = {
      ...base,
      header: { brand: { name: true, logo: { src: "l.png" }, logoSize: "xl" } },
    };
    expect(() => parseDocument(xl)).toThrow(/logoSize/);
    const px = { ...base, header: { brand: { name: true, nameSize: "18px" } } };
    expect(() => parseDocument(px)).toThrow(/nameSize/);
    const left = { ...base, header: { brand: { name: true, place: "left" } } };
    expect(() => parseDocument(left)).toThrow(/place/);
  });

  /** **`down` is lossy, and this is the loss, named:** the three words go, the name and the logo stay. */
  it("takes the size and the place away on the way down and keeps the name and the logo", () => {
    const down = step("1.19.0").down;
    expect(down, "1.19.0 has no `down`").toBeDefined();
    const back = down?.(after()) ?? {};
    expect(back["schemaVersion"]).toBe("1.18.0");
    expect(back["header"]).toEqual({
      brand: { name: true, logo: { src: "assets/logo.png", width: 96, height: 96 } },
    });
    expect(() => parseDocument(upTo(back, "1.18.0"))).not.toThrow();
  });

  it("round-trips a document with none of the three, and one with no header", () => {
    const down = step("1.19.0").down;
    const input = before();
    expect(down?.(migrateToCurrent(input))).toEqual(input);
    const { header: _, ...headless } = input;
    expect(down?.(migrateToCurrent(headless))).toEqual(headless);
    // A header with no brand at all is not this step's to tidy away.
    const brandless = { ...input, header: { sticky: true } };
    expect(down?.(migrateToCurrent(brandless))).toEqual(brandless);
  });

  it("is the claim it rests on: no corpus fixture stamped before 1.19.0 carries any of the three", () => {
    const corpus = readdirSync(DOCUMENTS_DIR).filter((file) => file.endsWith(".json"));
    expect(corpus.length).toBeGreaterThan(0);
    let stamped = 0;
    for (const file of corpus) {
      const raw = JSON.parse(readFileSync(join(DOCUMENTS_DIR, file), "utf8")) as {
        schemaVersion: string;
        header?: { brand?: Record<string, unknown> };
      };
      const brand = raw.header?.brand ?? {};
      const carries = ["logoSize", "nameSize", "place"].filter((key) => key in brand);
      if (carries.length === 0) continue;
      // A fixture that carries them was written at 1.19.0 or later, so no `up` ever moved it.
      stamped += 1;
      // `cabecera-letra-exacta` (sprint 43 día 7) was written from `marca-grande` at 1.27.0.
      expect(["1.19.0", "1.27.0"], `${file} carries ${carries.join(", ")}`).toContain(
        raw.schemaVersion,
      );
    }
    // `marca-grande` (sprint 35 día 4) is the one that does, and it is there to pin the published bytes;
    // `cabecera-letra-exacta` (sprint 43 día 7) is the second, written from it.
    expect(stamped).toBe(2);
  });
});

/**
 * `0021` — the fill keeps the brand's colour (ADR 0074 and 0075, sprint 38 día 1): an optional pair
 * `color.fill` / `color.onFill` in the theme and an optional `palette` origin beside it. `up` seals and
 * moves nothing; what the generator and «Estilo» will write parses; half a pair and an origin outside
 * its three kinds do not; `down` drops the three keys and keeps the six colours.
 */
describe("1.20.0 — the fill keeps the brand's colour", () => {
  /** A 1.19.0 site, the way every site was until today: six colours and no origin. */
  function before(): Record<string, unknown> {
    return {
      schemaVersion: "1.19.0",
      id: "doc-relleno",
      siteName: "Correos de barrio",
      theme,
      collections: [],
      pages: [
        {
          id: "home",
          slug: "index",
          title: "Correos de barrio",
          sections: [
            {
              id: "sec-cover",
              preset: { catalogId: "cover", variantId: "image-right" },
              source: "catalog",
              layout: null,
              content: [],
            },
          ],
        },
      ],
    };
  }
  /** The same site at 1.20.0 with a yellow fill, black ink on it, and its origin: the logo. */
  const after = () => ({
    ...before(),
    schemaVersion: "1.20.0",
    theme: { ...theme, "color.fill": "#FFCD00", "color.onFill": "#000000" },
    palette: { kind: "logo" },
  });

  it("is registered", () => {
    expect(step("1.20.0").version).toBe("1.20.0");
  });

  it("seals a 1.19.0 document and moves nothing, because the three keys are optional", () => {
    const migrated = upTo(before(), "1.20.0");
    expect(migrated).toEqual({ ...before(), schemaVersion: "1.20.0" });
    expect(Object.hasOwn(migrated, "palette")).toBe(false);
    const migratedTheme = migrated["theme"] as Record<string, unknown>;
    expect(Object.hasOwn(migratedTheme, "color.fill")).toBe(false);
    expect(Object.hasOwn(migratedTheme, "color.onFill")).toBe(false);
    expect(() => parseDocument(migrated)).not.toThrow();
    const once = migrateToCurrent(before());
    expect(migrateToCurrent(once)).toEqual(once);
  });

  it("parses the pair with its origin, the origin alone, and each of the three kinds", () => {
    expect(() => parseDocument(after())).not.toThrow();
    const base = after();
    const { palette: _, ...pairOnly } = base;
    expect(() => parseDocument(pairOnly)).not.toThrow();
    for (const palette of [{ kind: "palette", id: "neutral" }, { kind: "logo" }, { kind: "own" }]) {
      expect(() => parseDocument({ ...before(), schemaVersion: "1.20.0", palette })).not.toThrow();
    }
  });

  it("refuses half a pair, and an origin outside its three kinds", () => {
    const base = after();
    const fillAlone = { ...base, theme: { ...theme, "color.fill": "#FFCD00" } };
    expect(() => parseDocument(fillAlone)).toThrow(/color\.onFill/);
    const inkAlone = { ...base, theme: { ...theme, "color.onFill": "#000000" } };
    expect(() => parseDocument(inkAlone)).toThrow(/color\.onFill/);
    const empty = { ...base, theme: { ...theme, "color.fill": "", "color.onFill": "#000000" } };
    expect(() => parseDocument(empty)).toThrow(/color\.fill/);
    expect(() => parseDocument({ ...base, palette: { kind: "sector" } })).toThrow(/palette/);
    expect(() => parseDocument({ ...base, palette: { kind: "palette" } })).toThrow(/palette/);
    expect(() => parseDocument({ ...base, palette: { kind: "logo", id: "x" } })).toThrow(/palette/);
  });

  /** **`down` is lossy, and this is the loss, named:** the pair and the origin go, the colours stay. */
  it("takes the pair and the origin away on the way down and keeps the six colours", () => {
    const down = step("1.20.0").down;
    expect(down, "1.20.0 has no `down`").toBeDefined();
    const back = down?.(after()) ?? {};
    expect(back["schemaVersion"]).toBe("1.19.0");
    expect(Object.hasOwn(back, "palette")).toBe(false);
    expect(back["theme"]).toEqual(theme);
    expect(() => parseDocument(upTo(back, "1.19.0"))).not.toThrow();
  });

  it("round-trips a document with none of the three, and one with only an origin", () => {
    const down = step("1.20.0").down;
    const input = before();
    expect(down?.(migrateToCurrent(input))).toEqual(input);
    const chosen = { ...after(), theme };
    expect(down?.(chosen)).toEqual({ ...before() });
  });

  it("is the claim it rests on: no corpus fixture stamped before 1.20.0 carries any of the three", () => {
    const corpus = readdirSync(DOCUMENTS_DIR).filter((file) => file.endsWith(".json"));
    expect(corpus.length).toBeGreaterThan(0);
    let stamped = 0;
    for (const file of corpus) {
      const raw = JSON.parse(readFileSync(join(DOCUMENTS_DIR, file), "utf8")) as {
        schemaVersion: string;
        theme: Record<string, unknown>;
        palette?: unknown;
      };
      const carries = [
        ...["color.fill", "color.onFill"].filter((key) => key in raw.theme),
        ...("palette" in raw ? ["palette"] : []),
      ];
      if (carries.length === 0) continue;
      stamped += 1;
      expect(raw.schemaVersion, `${file} carries ${carries.join(", ")}`).toBe("1.20.0");
    }
    // `logo-amarillo` (sprint 38 día 1) is the one that does: the second shape of the stylesheet.
    expect(stamped).toBe(1);
  });
});

/**
 * `0022` — the map follows the address (ADR 0080, sprint 40 día 4): a `map` value may carry a `query`,
 * and its point becomes an optional pair; with neither, the link follows the address its section
 * shows. `up` seals and moves nothing; `down` takes out every map without a point and keeps the rest.
 */
describe("1.21.0 — the map follows the address", () => {
  const location = (map: Record<string, unknown> | null): Record<string, unknown> => ({
    id: "sec-location",
    preset: { catalogId: "location", variantId: "stacked" },
    source: "catalog",
    layout: null,
    content: [
      {
        id: "el-location-headline",
        role: "heading",
        hidden: false,
        slot: "headline",
        value: { kind: "text", text: "Dónde estamos" },
      },
      {
        id: "el-address",
        role: "body",
        hidden: false,
        slot: "address",
        value: { kind: "text", text: "Muelle 3, Ronda" },
      },
      ...(map
        ? [
            {
              id: "el-map",
              role: "map",
              hidden: false,
              slot: "map",
              value: { kind: "map", ...map },
            },
          ]
        : []),
    ],
  });
  const site = (version: string, map: Record<string, unknown> | null) => ({
    schemaVersion: version,
    id: "doc-mapa",
    siteName: "Taberna del Puerto",
    theme,
    collections: [],
    pages: [{ id: "home", slug: "index", title: "Taberna del Puerto", sections: [location(map)] }],
  });

  it("is registered", () => {
    expect(step("1.21.0").version).toBe("1.21.0");
  });

  it("seals a 1.20.0 document and moves nothing, a map with its point included", () => {
    const pointed = site("1.20.0", { label: "Mapa", latitude: 36.74, longitude: -5.16 });
    expect(upTo(pointed, "1.21.0")).toEqual({ ...pointed, schemaVersion: "1.21.0" });
    expect(() => parseDocument(upTo(pointed, "1.21.0"))).not.toThrow();
    const once = migrateToCurrent(site("1.20.0", null));
    expect(migrateToCurrent(once)).toEqual(once);
  });

  it("parses a map that follows the address, one with a place of its own, and one with a point", () => {
    for (const map of [
      { label: "Cómo llegar" },
      { label: "Cómo llegar", query: "Plaza de España, Ronda" },
      { label: "Cómo llegar", latitude: 36.74, longitude: -5.16 },
    ]) {
      expect(() => parseDocument(site("1.21.0", map)), JSON.stringify(map)).not.toThrow();
    }
  });

  it("refuses half a point, a point off the globe, and an empty place", () => {
    expect(() => parseDocument(site("1.21.0", { label: "x", latitude: 36.74 }))).toThrow(
      /latitude and a longitude/,
    );
    expect(() => parseDocument(site("1.21.0", { label: "x", longitude: -5.16 }))).toThrow(
      /latitude and a longitude/,
    );
    expect(() =>
      parseDocument(site("1.21.0", { label: "x", latitude: 91, longitude: 0 })),
    ).toThrow();
    expect(() => parseDocument(site("1.21.0", { label: "x", query: "  " }))).toThrow();
  });

  /** **`down` is lossy, and this is the loss, named:** a map without a point has no 1.20.0 form. */
  it("takes out every map without a point on the way down, and keeps a point without its place", () => {
    const down = step("1.21.0").down;
    expect(down, "1.21.0 has no `down`").toBeDefined();
    const followed = down?.(site("1.21.0", { label: "Cómo llegar" })) ?? {};
    expect(followed).toEqual(site("1.20.0", null));
    expect(() => parseDocument(upTo(followed, "1.20.0"))).not.toThrow();
    const pointed = down?.(
      site("1.21.0", { label: "Mapa", query: "Ronda", latitude: 36.74, longitude: -5.16 }),
    );
    expect(pointed).toEqual(site("1.20.0", { label: "Mapa", latitude: 36.74, longitude: -5.16 }));
  });

  it("round-trips a document with no map, and one whose map has a point", () => {
    const down = step("1.21.0").down;
    for (const map of [null, { label: "Mapa", latitude: 36.74, longitude: -5.16 }]) {
      const input = site("1.20.0", map);
      expect(down?.(upTo(input, "1.21.0"))).toEqual(input);
    }
  });

  it("is the claim it rests on: every map stamped before 1.21.0 carries its point", () => {
    // `contacto-y-horario` (sprint 1, by hand) holds ADR 0004's map with a latitude and a longitude —
    // the only shape 1.20.0 allowed — and `donde-estamos-con-mapa` (sprint 40 día 4) the new one.
    const corpus = readdirSync(DOCUMENTS_DIR).filter((file) => file.endsWith(".json"));
    const found: string[] = [];
    for (const file of corpus) {
      const raw = JSON.parse(readFileSync(join(DOCUMENTS_DIR, file), "utf8")) as {
        schemaVersion: string;
        pages: { sections: { content: { value?: Record<string, unknown> }[] }[] }[];
      };
      for (const page of raw.pages) {
        for (const section of page.sections) {
          for (const element of section.content) {
            if (element.value?.["kind"] !== "map") continue;
            found.push(file);
            if (raw.schemaVersion === "1.21.0") continue;
            expect(typeof element.value["latitude"], file).toBe("number");
            expect(typeof element.value["longitude"], file).toBe("number");
            expect(element.value["query"], file).toBeUndefined();
          }
        }
      }
    }
    expect(found.sort()).toEqual(["contacto-y-horario.json", "donde-estamos-con-mapa.json"]);
  });
});

/**
 * `0023` — a background with motifs (ADR 0081, sprint 40 día 5): an optional `background` on the
 * document and on each section. `up` seals and moves nothing; the record parses and its refusals
 * are the schema's; `down` strips both keys and keeps everything else.
 */
describe("1.22.0 — a background with motifs", () => {
  const motif = {
    src: "bg-0a1b2c3d.png",
    width: 320,
    height: 320,
    paint: "tile",
    extremes: { darkest: "#1B2A4A", lightest: "#F2E8DA" },
  };
  const site = (
    version: string,
    own?: Record<string, unknown>,
    section?: Record<string, unknown>,
  ) => ({
    schemaVersion: version,
    id: "doc-fondo",
    siteName: "Taberna del Puerto",
    theme,
    collections: [],
    ...(own ? { background: own } : {}),
    pages: [
      {
        id: "home",
        slug: "index",
        title: "Taberna del Puerto",
        sections: [
          {
            id: "sec-cover",
            preset: { catalogId: "cover", variantId: "image-right" },
            source: "catalog",
            layout: null,
            content: [],
            ...(section ? { background: section } : {}),
          },
        ],
      },
    ],
  });

  it("is registered", () => {
    expect(step("1.22.0").version).toBe("1.22.0");
  });

  it("seals a 1.21.0 document and moves nothing, because both keys are optional", () => {
    const before = site("1.21.0");
    expect(upTo(before, "1.22.0")).toEqual({ ...before, schemaVersion: "1.22.0" });
    const once = migrateToCurrent(before);
    expect(migrateToCurrent(once)).toEqual(once);
  });

  it("parses a background on the site, on a section, and on both", () => {
    expect(() => parseDocument(site("1.22.0", motif))).not.toThrow();
    expect(() => parseDocument(site("1.22.0", undefined, motif))).not.toThrow();
    expect(() => parseDocument(site("1.22.0", motif, { ...motif, paint: "cover" }))).not.toThrow();
  });

  it("refuses extremes the wrong way round, a vector, a third way to paint, and a size off the edge", () => {
    const reversed = { ...motif, extremes: { darkest: "#F2E8DA", lightest: "#1B2A4A" } };
    expect(() => parseDocument(site("1.22.0", reversed))).toThrow(/darkest/);
    expect(() => parseDocument(site("1.22.0", { ...motif, src: "bg-1.svg" }))).toThrow();
    expect(() => parseDocument(site("1.22.0", { ...motif, paint: "fixed" }))).toThrow();
    expect(() => parseDocument(site("1.22.0", { ...motif, width: 1601 }))).toThrow();
    expect(() =>
      parseDocument(
        site("1.22.0", { ...motif, extremes: { darkest: "#000", lightest: "#FFFFFF" } }),
      ),
    ).toThrow();
  });

  /** **`down` is lossy, and this is the loss, named:** both keys go, the pictures' bytes stay. */
  it("takes both backgrounds away on the way down and keeps everything else", () => {
    const down = step("1.22.0").down;
    expect(down, "1.22.0 has no `down`").toBeDefined();
    const back = down?.(site("1.22.0", motif, { ...motif, paint: "cover" })) ?? {};
    expect(back).toEqual(site("1.21.0"));
    expect(() => parseDocument(upTo(back, "1.21.0"))).not.toThrow();
  });

  it("round-trips a document with no background", () => {
    const input = site("1.21.0");
    expect(step("1.22.0").down?.(upTo(input, "1.22.0"))).toEqual(input);
  });

  it("is the claim it rests on: no corpus fixture stamped before 1.22.0 carries a background", () => {
    const corpus = readdirSync(DOCUMENTS_DIR).filter((file) => file.endsWith(".json"));
    const found: string[] = [];
    for (const file of corpus) {
      const raw = readFileSync(join(DOCUMENTS_DIR, file), "utf8");
      const parsed = JSON.parse(raw) as { schemaVersion: string };
      if (!raw.includes('"background": {')) continue;
      found.push(file);
      expect(["1.22.0", "1.24.0", "1.29.0"], `${file} carries a background`).toContain(
        parsed.schemaVersion,
      );
    }
    // `fondo-con-motivos` (sprint 40 día 5) is the one written for it; `capas` (sprint 41 día 7)
    // carries one under its stack, which is half of what David's adjustment 1 asked to be proven;
    // and the three épocas (sprint 45 día 8), `capas` at 1.29.0, so the ornaments are measured on it.
    expect(found.sort()).toEqual([
      "capas.json",
      "epoca-clasica.json",
      "epoca-moderna.json",
      "epoca-retro.json",
      "fondo-con-motivos.json",
    ]);
  });
});

/**
 * `0024` — a photograph has a shape and a point (ADR 0084, sprint 41 día 4): an optional `ratio` on a
 * placement and an optional `focus` on an image value. `up` seals; `down` drops both, everywhere.
 */
describe("1.23.0 — a photograph has a shape and a point", () => {
  const photo = (focus?: Record<string, unknown>) => ({
    id: "el-image",
    role: "image",
    hidden: false,
    slot: "image",
    value: { kind: "image", src: "foto.jpg", alt: "Una foto", ...(focus ? { focus } : {}) },
  });
  const site = (
    version: string,
    opts: {
      ratio?: Record<string, unknown>;
      focus?: Record<string, unknown>;
      card?: Record<string, unknown>;
    } = {},
  ) => ({
    schemaVersion: version,
    id: "doc-forma",
    siteName: "Taberna del Puerto",
    theme,
    collections: [],
    pages: [
      {
        id: "home",
        slug: "index",
        title: "Taberna del Puerto",
        sections: [
          {
            id: "sec-cover",
            preset: { catalogId: "cover", variantId: "image-right" },
            source: "free",
            layout: {
              grid: { columns: 96 },
              placements: [
                {
                  elementId: "el-image",
                  column: 49,
                  columnSpan: 48,
                  row: 1,
                  rowSpan: 40,
                  ...(opts.ratio ? { ratio: opts.ratio } : {}),
                },
              ],
              breakpoints: {},
            },
            content: [photo(opts.focus)],
          },
          {
            id: "sec-gallery",
            preset: { catalogId: "gallery", variantId: "grid" },
            source: "catalog",
            layout: null,
            content: [
              {
                id: "el-list",
                role: "list",
                hidden: false,
                slot: "photos",
                items: [
                  {
                    id: "item-1",
                    elements: [
                      {
                        id: "el-card",
                        role: "image",
                        hidden: false,
                        slot: "photo",
                        value: {
                          kind: "image",
                          src: "plato.jpg",
                          alt: "Un plato",
                          ...(opts.card ? { focus: opts.card } : {}),
                        },
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  });
  const shaped = {
    ratio: { width: 16, height: 9 },
    focus: { x: 30, y: 70 },
    card: { x: 20, y: 40 },
  };

  it("is registered", () => {
    expect(step("1.23.0").version).toBe("1.23.0");
  });

  // `step(…).up` and not `upTo`: this document's cover is a free section already on the fine grid,
  // and `upTo` replays the whole chain from the first migration — `0013` would multiply it by eight.
  it("seals a 1.22.0 document and moves nothing, because both keys are optional", () => {
    const before = site("1.22.0");
    expect(step("1.23.0").up(before)).toEqual({ ...before, schemaVersion: "1.23.0" });
    const once = migrateToCurrent(before);
    expect(migrateToCurrent(once)).toEqual(once);
  });

  it("parses a shape and a point on a placed photograph, and a point on a card's", () => {
    expect(() => parseDocument(site("1.23.0", shaped))).not.toThrow();
  });

  it("refuses a shape of zero or with a fraction, and a point off 0..100", () => {
    expect(() => parseDocument(site("1.23.0", { ratio: { width: 0, height: 9 } }))).toThrow();
    expect(() => parseDocument(site("1.23.0", { ratio: { width: 1.5, height: 1 } }))).toThrow();
    expect(() => parseDocument(site("1.23.0", { focus: { x: -1, y: 50 } }))).toThrow();
    expect(() => parseDocument(site("1.23.0", { focus: { x: 50, y: 50, z: 1 } }))).toThrow();
  });

  /** **`down` is lossy, and this is the loss, named:** every shape and every point goes. */
  it("takes every shape and every point away on the way down, a card's included, and keeps the rest", () => {
    const down = step("1.23.0").down;
    expect(down, "1.23.0 has no `down`").toBeDefined();
    const back = down?.(site("1.23.0", shaped)) ?? {};
    expect(back).toEqual(site("1.22.0"));
    expect(() => parseDocument(back)).not.toThrow();
  });

  it("round-trips a document with neither", () => {
    const input = site("1.22.0");
    expect(step("1.23.0").down?.(step("1.23.0").up(input))).toEqual(input);
  });

  it("is the claim it rests on: no corpus fixture stamped before 1.23.0 carries a shape or a point", () => {
    const corpus = readdirSync(DOCUMENTS_DIR).filter((file) => file.endsWith(".json"));
    const found: string[] = [];
    for (const file of corpus) {
      const raw = readFileSync(join(DOCUMENTS_DIR, file), "utf8");
      if (!raw.includes('"ratio": {') && !raw.includes('"focus": {')) continue;
      found.push(file);
      // Stamped at 1.23.0 or later: the claim is about what came before, and a later fixture may
      // carry a point (sprint 44 día 6's `lista-con-fotos`, at 1.28.0, has one on an entry).
      const stamped = (JSON.parse(raw) as { schemaVersion: string }).schemaVersion
        .split(".")
        .map(Number);
      const [major = 0, minor = 0] = stamped;
      expect(major > 1 || (major === 1 && minor >= 23), `${file} at ${stamped.join(".")}`).toBe(
        true,
      );
    }
    // `foto-con-forma` (sprint 41 día 4), `lista-con-fotos` (sprint 44 día 6) and `carta-con-fotos`
    // (sprint 44 día 9, at 1.28.0) are the ones that do.
    expect(found.sort()).toEqual([
      "carta-con-fotos.json",
      "foto-con-forma.json",
      "lista-con-fotos.json",
    ]);
  });
});

/**
 * `0025` — an element has a place in the stack (ADR 0085, sprint 41 día 7): an optional `layer` on a
 * placement. `up` seals; `down` drops every layer.
 */
describe("1.24.0 — an element has a place in the stack", () => {
  const site = (version: string, layers?: [number, number]) => ({
    schemaVersion: version,
    id: "doc-capas",
    siteName: "Taberna del Puerto",
    theme,
    collections: [],
    pages: [
      {
        id: "home",
        slug: "index",
        title: "Taberna del Puerto",
        sections: [
          {
            id: "sec-cover",
            preset: { catalogId: "cover", variantId: "image-right" },
            source: "free",
            layout: {
              grid: { columns: 96 },
              placements: [
                {
                  elementId: "el-image",
                  column: 1,
                  columnSpan: 48,
                  row: 1,
                  rowSpan: 20,
                  ...(layers ? { layer: layers[0] } : {}),
                },
                {
                  elementId: "el-cta",
                  column: 9,
                  columnSpan: 24,
                  row: 4,
                  rowSpan: 4,
                  ...(layers ? { layer: layers[1] } : {}),
                },
              ],
              breakpoints: {},
            },
            content: [
              {
                id: "el-image",
                role: "image",
                hidden: false,
                slot: "image",
                value: { kind: "image", src: "foto.jpg", alt: "Una foto" },
              },
              {
                id: "el-cta",
                role: "button",
                hidden: false,
                slot: "primaryAction",
                value: { kind: "link", text: "Reservar", href: "#contacto" },
              },
            ],
          },
        ],
      },
    ],
  });

  it("is registered", () => {
    expect(step("1.24.0").version).toBe("1.24.0");
  });

  it("seals a 1.23.0 document and moves nothing", () => {
    const before = site("1.23.0");
    expect(step("1.24.0").up(before)).toEqual({ ...before, schemaVersion: "1.24.0" });
  });

  it("parses a stack, and refuses a layer of zero or with a fraction", () => {
    expect(() => parseDocument(site("1.24.0", [2, 1]))).not.toThrow();
    expect(() => parseDocument(site("1.24.0", [0, 1]))).toThrow();
    expect(() => parseDocument(site("1.24.0", [1.5, 1]))).toThrow();
  });

  /** **`down` is lossy, and this is the loss, named:** every layer goes. */
  it("takes every layer away on the way down and keeps the rest", () => {
    const back = step("1.24.0").down?.(site("1.24.0", [2, 1])) ?? {};
    expect(back).toEqual(site("1.23.0"));
    expect(() => parseDocument(back)).not.toThrow();
  });

  it("round-trips a document with no stack", () => {
    const input = site("1.23.0");
    expect(step("1.24.0").down?.(step("1.24.0").up(input))).toEqual(input);
  });
});

/**
 * `0026` — a link may open a new tab (ADR 0089, sprint 42 día 6): an optional `target: "blank"` on a
 * link's value, only beside an `http(s)` href. `up` seals; `down` drops every target, in a card too.
 */
describe("1.25.0 — a link may open a new tab", () => {
  const site = (version: string, target?: "blank", href = "https://reservas.example.com") => ({
    schemaVersion: version,
    id: "doc-destinos",
    siteName: "Taberna del Puerto",
    theme,
    collections: [],
    pages: [
      {
        id: "home",
        slug: "index",
        title: "Taberna del Puerto",
        sections: [
          {
            id: "sec-cover",
            preset: { catalogId: "cover", variantId: "image-right" },
            source: "catalog",
            layout: null,
            content: [
              {
                id: "el-cta",
                role: "button",
                hidden: false,
                slot: "primaryAction",
                value: { kind: "link", text: "Reservar", href, ...(target ? { target } : {}) },
              },
            ],
          },
        ],
      },
    ],
  });

  it("is registered", () => {
    expect(step("1.25.0").version).toBe("1.25.0");
  });

  it("seals a 1.24.0 document and moves nothing", () => {
    const before = site("1.24.0");
    expect(step("1.25.0").up(before)).toEqual({ ...before, schemaVersion: "1.25.0" });
  });

  it("parses a new tab beside an outward link, and refuses it beside anything else", () => {
    expect(() => parseDocument(site("1.25.0", "blank"))).not.toThrow();
    expect(() =>
      parseDocument(site("1.25.0", "blank", "http://reservas.example.com")),
    ).not.toThrow();
    for (const href of [
      "#sec-cover",
      "./carta.html",
      "tel:612345678",
      "mailto:hola@ejemplo.es",
      "",
    ]) {
      expect(() => parseDocument(site("1.25.0", "blank", href)), href).toThrow(/new tab/);
    }
  });

  /** **`down` is lossy, and this is the loss, named:** every target goes. */
  it("takes every target away on the way down and keeps the rest", () => {
    const back = step("1.25.0").down?.(site("1.25.0", "blank")) ?? {};
    expect(back).toEqual(site("1.24.0"));
    expect(() => parseDocument(back)).not.toThrow();
  });

  it("round-trips a document with no new tab", () => {
    const input = site("1.24.0");
    expect(step("1.25.0").down?.(step("1.25.0").up(input))).toEqual(input);
  });
});

/**
 * `0027` — the fill's ink is a reference an element may wear (sprint 43 día 4, F18; note in ADR 0074):
 * `color.onFill` joins `STYLE_REFS.color`. `up` seals; `down` turns every such reference — in a
 * section's element, inside a card, on a header part — into `color.surface`, lossy and said.
 */
describe("1.26.0 — the fill's ink is a reference", () => {
  const site = (
    version: string,
    ref: "color.onFill" | "color.surface" | null,
    headerRef = ref,
  ) => ({
    schemaVersion: version,
    id: "doc-relleno",
    siteName: "Taberna del Puerto",
    theme: { ...theme, "color.fill": "#FFCD00", "color.onFill": "#111111" },
    collections: [],
    ...(headerRef ? { header: { style: { action: { color: { ref: headerRef } } } } } : {}),
    pages: [
      {
        id: "home",
        slug: "index",
        title: "Taberna del Puerto",
        sections: [
          {
            id: "sec-cover",
            preset: { catalogId: "cover", variantId: "image-right" },
            source: "catalog",
            layout: null,
            content: [
              {
                id: "el-cta",
                role: "button",
                hidden: false,
                slot: "primaryAction",
                value: { kind: "link", text: "Reservar", href: "https://reservas.example.com" },
                ...(ref ? { style: { color: { ref } } } : {}),
              },
              {
                id: "el-list",
                role: "body",
                hidden: false,
                slot: "items",
                items: [
                  {
                    id: "item-1",
                    elements: [
                      {
                        id: "el-card-button",
                        role: "button",
                        hidden: false,
                        slot: "action",
                        value: { kind: "link", text: "Ver", href: "#sec-cover" },
                        ...(ref ? { style: { color: { ref } } } : {}),
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  });

  it("is registered", () => {
    expect(step("1.26.0").version).toBe("1.26.0");
  });

  it("seals a 1.25.0 document and moves nothing", () => {
    const before = site("1.25.0", null);
    expect(step("1.26.0").up(before)).toEqual({ ...before, schemaVersion: "1.26.0" });
  });

  it("parses the fill's ink as a colour reference, where 1.25.0 could not", () => {
    expect(() => parseDocument(site("1.26.0", "color.onFill"))).not.toThrow();
  });

  /** **`down` is lossy, and this is the loss, named:** the ink becomes the surface, everywhere. */
  it("turns every fill's-ink reference into the surface on the way down — in a card and on a header part too", () => {
    const back = step("1.26.0").down?.(site("1.26.0", "color.onFill")) ?? {};
    expect(back).toEqual(site("1.25.0", "color.surface"));
  });

  it("round-trips a document that never wore it", () => {
    const input = site("1.25.0", null);
    expect(step("1.26.0").down?.(step("1.26.0").up(input))).toEqual(input);
  });
});

/**
 * `0028` — a button may lead to a file of the site (ADR 0091, sprint 43 día 6): `files` on the document
 * and `archivo:<id>` on a link. `up` seals; `down` drops `files` and hides every link to one, its href
 * emptied and its new tab dropped — in a card too — lossy and said.
 */
describe("1.27.0 — a button may lead to a file", () => {
  const site = (version: string, withFile: boolean) => ({
    schemaVersion: version,
    id: "doc-carta",
    siteName: "Taberna del Puerto",
    theme,
    collections: [],
    ...(withFile ? { files: [{ id: "3f9a7c21", name: "carta.pdf", bytes: 1200 }] } : {}),
    pages: [
      {
        id: "home",
        slug: "index",
        title: "Taberna del Puerto",
        sections: [
          {
            id: "sec-cover",
            preset: { catalogId: "cover", variantId: "image-right" },
            source: "catalog",
            layout: null,
            content: [
              {
                id: "el-cta",
                role: "button",
                hidden: false,
                slot: "primaryAction",
                value: withFile
                  ? {
                      kind: "link",
                      text: "Ver la carta",
                      href: "archivo:3f9a7c21",
                      target: "blank",
                    }
                  : { kind: "link", text: "Ver la carta", href: "https://reservas.example.com" },
              },
              {
                id: "el-list",
                role: "body",
                hidden: false,
                slot: "items",
                items: [
                  {
                    id: "item-1",
                    elements: [
                      {
                        id: "el-card",
                        role: "button",
                        hidden: false,
                        slot: "action",
                        value: withFile
                          ? { kind: "link", text: "PDF", href: "archivo:3f9a7c21" }
                          : { kind: "link", text: "PDF", href: "#sec-cover" },
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  });

  it("is registered", () => {
    expect(step("1.27.0").version).toBe("1.27.0");
  });

  it("seals a 1.26.0 document and moves nothing", () => {
    const before = site("1.26.0", false);
    expect(step("1.27.0").up(before)).toEqual({ ...before, schemaVersion: "1.27.0" });
  });

  it("parses a file and a link to it that opens a new tab", () => {
    expect(() => parseDocument(site("1.27.0", true))).not.toThrow();
  });

  /** **`down` is lossy, and this is the loss, named:** the files go, and the links to them hide. */
  it("drops the files and hides every link to one — href emptied, new tab dropped, in a card too", () => {
    const back = step("1.27.0").down?.(site("1.27.0", true)) ?? {};
    expect(back).not.toHaveProperty("files");
    expect(back.schemaVersion).toBe("1.26.0");
    const pages = back.pages as { sections: { content: Record<string, unknown>[] }[] }[];
    const content = pages[0]?.sections[0]?.content ?? [];
    expect(content[0]).toMatchObject({ hidden: true, value: { kind: "link", href: "" } });
    expect(content[0]?.value).not.toHaveProperty("target");
    const items = (content[1]?.items ?? []) as { elements: Record<string, unknown>[] }[];
    const card = items[0]?.elements[0];
    expect(card).toMatchObject({ hidden: true, value: { kind: "link", href: "" } });
  });

  it("round-trips a document that never had a file", () => {
    const input = site("1.26.0", false);
    expect(step("1.27.0").down?.(step("1.27.0").up(input))).toEqual(input);
  });
});

/**
 * `0029` — an entry of a list keeps a photograph (ADR 0093, sprint 44 día 6). `up` seals; `down` drops every
 * photograph field and unbinds every leaf that read one, so each card draws the template's photograph
 * again — lossy and said.
 */
describe("1.28.0 — an entry keeps a photograph", () => {
  const photo = { kind: "image", src: "assets/rosario.jpg", alt: "Rosario" };
  const site = (version: string, withPhoto: boolean) => ({
    schemaVersion: version,
    id: "doc-galeria",
    siteName: "Taberna del Puerto",
    theme,
    collections: [
      {
        id: "col-galeria",
        name: "Galería",
        entries: [
          {
            id: "entry-1",
            fields: {
              caption: { text: "La barra" },
              ...(withPhoto ? { photo } : {}),
            },
          },
        ],
      },
    ],
    pages: [
      {
        id: "home",
        slug: "index",
        title: "Taberna del Puerto",
        sections: [
          {
            id: "sec-gallery",
            preset: { catalogId: "gallery", variantId: "stacked" },
            source: "catalog",
            layout: null,
            content: [
              {
                id: "el-headline",
                role: "heading",
                hidden: false,
                slot: "headline",
                value: { kind: "text", text: "Nuestro local" },
              },
              {
                id: "el-photos",
                role: "list",
                hidden: false,
                slot: "photos",
                binding: { collectionId: "col-galeria" },
                items: [
                  {
                    id: "item-1",
                    elements: [
                      // At 1.28.0 the card's bound photograph keeps no photograph of its own
                      // (David's decision of 13 December 2026); at 1.27.0 it is the template's.
                      {
                        id: "el-photo",
                        role: "image",
                        hidden: false,
                        slot: "photo",
                        ...(withPhoto
                          ? { binding: { collectionId: "col-galeria", field: "photo" } }
                          : {
                              value: {
                                kind: "image",
                                src: "assets/plantilla.jpg",
                                alt: "La plantilla",
                              },
                            }),
                      },
                      {
                        id: "el-caption",
                        role: "body",
                        hidden: false,
                        slot: "caption",
                        value: { kind: "text", text: "" },
                        binding: { collectionId: "col-galeria", field: "caption" },
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  });

  it("is registered", () => {
    expect(step("1.28.0").version).toBe("1.28.0");
  });

  it("seals a 1.27.0 document and moves nothing", () => {
    const before = site("1.27.0", false);
    expect(step("1.28.0").up(before)).toEqual({ ...before, schemaVersion: "1.28.0" });
  });

  it("parses an entry carrying a photograph and a card drawing it", () => {
    expect(() => parseDocument(site("1.28.0", true))).not.toThrow();
  });

  /** **`down` is lossy, and this is the loss, named** (David's decision of 13 December 2026): the
   * photograph leaves the entry, and the card shows what a ficha without one shows — in a gallery, whose
   * cards require a photograph, the hole. Never the template's, which the card no longer keeps. */
  it("drops the photograph fields, and a gallery's cards show the hole", () => {
    const back = step("1.28.0").down?.(site("1.28.0", true)) ?? {};
    expect(back.schemaVersion).toBe("1.27.0");
    const collections = back.collections as { entries: { fields: Record<string, unknown> }[] }[];
    expect(collections[0]?.entries[0]?.fields).toEqual({ caption: { text: "La barra" } });
    const pages = back.pages as {
      sections: { content: { items?: { elements: Record<string, unknown>[] }[] }[] }[];
    }[];
    const card = pages[0]?.sections[0]?.content[1]?.items?.[0]?.elements ?? [];
    expect(card[0]).not.toHaveProperty("binding");
    expect(card[0]?.value).toEqual(HOLE_AT_1_28);
    expect(card[0]?.hidden).toBe(false);
    // The caption still reads its field: only the photograph's binding went.
    expect(card[1]?.binding).toEqual({ collectionId: "col-galeria", field: "caption" });
    // And what comes back is a valid 1.27.0 document, which parses at today's version too.
    expect(() => parseDocument(back)).not.toThrow();
  });

  it("round-trips a document that never had a photograph in an entry", () => {
    const input = site("1.27.0", false);
    expect(step("1.28.0").down?.(step("1.28.0").up(input))).toEqual(input);
  });

  /**
   * **The round trip with `lista-con-fotos`** (David's decision of 13 December 2026): down to 1.27.0 the
   * list keeps its words, its sections, its page per entry and the links to it; each photograph becomes
   * what its ficha would show without it — the hole in a gallery's cards, the owner's cover on the
   * ficha's page — and no ficha shows another's. Up again, a valid 1.28.0 document with no photograph
   * in any entry.
   */
  it("round-trips lista-con-fotos: the list stays, the photographs go, and nothing is inherited", () => {
    const raw = JSON.parse(readFileSync(join(DOCUMENTS_DIR, "lista-con-fotos.json"), "utf8"));
    const back = step("1.28.0").down?.(raw) ?? {};
    const collections = back.collections as { entries: { fields: Record<string, unknown> }[] }[];
    for (const entry of collections[0]?.entries ?? [])
      expect(Object.keys(entry.fields)).toEqual(["caption"]);

    type Leaf = Record<string, unknown> & { value?: { src?: string } };
    const pages = back.pages as {
      binding?: unknown;
      sections: { content: (Leaf & { items?: { elements: Leaf[] }[] })[] }[];
    }[];
    const home = pages[0]?.sections ?? [];
    for (const section of home.slice(1)) {
      const list = section.content.find((element) => element.slot === "photos");
      // Still bound to its list, so its words and its links to each ficha stay.
      expect(list?.binding).toEqual({ collectionId: "col-galeria" });
      const photo = list?.items?.[0]?.elements.find((element) => element.slot === "photo");
      expect(photo).not.toHaveProperty("binding");
      expect(photo?.value).toEqual(HOLE_AT_1_28);
    }
    // The page per entry stays, and its cover is the one its owner put there.
    expect(pages[1]?.binding).toEqual({ collectionId: "col-galeria", titleField: "caption" });
    const cover = pages[1]?.sections[0]?.content.find((element) => element.slot === "image");
    expect(cover).not.toHaveProperty("binding");
    expect(cover?.value?.src).toBe("assets/clinica.svg");
    // No entry's photograph is anywhere in the document any more.
    const text = JSON.stringify(back);
    for (const src of ["assets/rosario.svg", "assets/gallery-square.svg"])
      expect(text).not.toContain(src);

    const up = step("1.28.0").up(back);
    expect(up.schemaVersion).toBe("1.28.0");
    expect(() => parseDocument(up)).not.toThrow();
  });

  it("hides, rather than fills, a card's photograph the card does not require", () => {
    const raw = site("1.28.0", true) as Record<string, unknown>;
    const pages = raw.pages as { sections: { preset: { catalogId: string } }[] }[];
    const section = pages[0]?.sections[0];
    if (section) section.preset = { catalogId: "services", variantId: "cards" } as never;
    const back = step("1.28.0").down?.(raw) ?? {};
    const card = (
      back.pages as {
        sections: { content: { items?: { elements: Record<string, unknown>[] }[] }[] }[];
      }[]
    )[0]?.sections[0]?.content[1]?.items?.[0]?.elements;
    expect(card?.[0]).toMatchObject({ hidden: true });
    expect(card?.[0]).not.toHaveProperty("value");
    expect(card?.[0]).not.toHaveProperty("binding");
  });
});

/**
 * `0030` — a site wears an época (ADR 0094, sprint 45 día 7). `up` seals; `down` takes the id away and keeps
 * the theme the época wrote, so the colours, the letter and the scale stay and only what the id drew is
 * lost — lossy and said.
 */
describe("1.29.0 — a site wears an época", () => {
  const site = (version: string, epoch?: string) => ({
    schemaVersion: version,
    id: "doc-epoca",
    siteName: "Taberna del Puerto",
    theme,
    ...(epoch === undefined ? {} : { epoch: { id: epoch } }),
    collections: [],
    pages: [{ id: "home", slug: "index", title: "Taberna del Puerto", sections: [] }],
  });

  it("is registered, and it is the one the chain ends at", () => {
    expect(step("1.29.0").version).toBe("1.29.0");
    expect(SCHEMA_VERSION).toBe("1.29.0");
  });

  it("seals a 1.28.0 document and moves nothing", () => {
    const before = site("1.28.0");
    expect(step("1.29.0").up(before)).toEqual({ ...before, schemaVersion: "1.29.0" });
  });

  it("parses each of the three épocas, and refuses one the list does not have", () => {
    for (const id of ["moderna", "clasica", "retro"]) {
      expect(parseDocument(site("1.29.0", id)).epoch, id).toEqual({ id });
    }
    expect(() => parseDocument(site("1.29.0", "barroca"))).toThrow();
    expect(() => parseDocument({ ...site("1.29.0"), epoch: { id: "retro", extra: 1 } })).toThrow();
  });

  it("goes down without the id and with the theme it wrote, and comes back up valid with no época", () => {
    const back = step("1.29.0").down?.(site("1.29.0", "clasica")) ?? {};
    expect(back.schemaVersion).toBe("1.28.0");
    expect(back).not.toHaveProperty("epoch");
    expect(back.theme).toEqual(theme);
    const up = migrateToCurrent(back);
    expect(up.schemaVersion).toBe("1.29.0");
    expect(parseDocument(up).epoch).toBeUndefined();
  });

  it("round-trips a document that never had an época", () => {
    const input = site("1.28.0");
    expect(step("1.29.0").down?.(step("1.29.0").up(input))).toEqual(input);
  });
});
