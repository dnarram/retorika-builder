/**
 * A link may open a new tab (ADR 0089, sprint 42 día 6): an optional `target: "blank"` on a link's
 * value, only beside an `http(s)` href.
 *
 * **`up` seals and moves nothing.** Absent is the same tab, which is what every link has always
 * opened in.
 *
 * **`down` is lossy and says so.** 1.24.0 has nowhere to keep it: every `target` goes, and a link the
 * owner asked to open in a new tab opens in the same one again.
 */

type Json = Record<string, unknown>;

/** Every element of a list, and of a list inside an item, as the document nests them. */
function withoutTarget(element: Json): Json {
  const value = element["value"] as Json | undefined;
  const items = element["items"];
  let next = element;
  if (value?.["kind"] === "link" && "target" in value) {
    const { target: _gone, ...kept } = value;
    next = { ...next, value: kept };
  }
  if (Array.isArray(items)) {
    next = {
      ...next,
      items: items.map((item) => ({
        ...(item as Json),
        elements: (((item as Json)["elements"] as unknown[] | undefined) ?? []).map((child) =>
          withoutTarget(child as Json),
        ),
      })),
    };
  }
  return next;
}

const migration = {
  version: "1.25.0",
  description:
    "A link may open a new tab: an optional target on a link that leads outside the site (ADR 0089, sprint 42 día 6).",

  up(input: Record<string, unknown>): Record<string, unknown> {
    return { ...input, schemaVersion: "1.25.0" };
  },

  down(input: Record<string, unknown>): Record<string, unknown> {
    const pages = input["pages"];
    if (!Array.isArray(pages)) return { ...input, schemaVersion: "1.24.0" };
    return {
      ...input,
      pages: pages.map((page) => ({
        ...(page as Json),
        sections: ((page as Json)["sections"] as unknown[] | undefined)?.map((raw) => {
          const section = raw as Json;
          const content = section["content"];
          if (!Array.isArray(content)) return section;
          return { ...section, content: content.map((element) => withoutTarget(element as Json)) };
        }),
      })),
      schemaVersion: "1.24.0",
    };
  },
} as const;

export default migration;
