/**
 * A button may lead to a file of the site (ADR 0091, sprint 43 día 6): the document gains `files` —
 * at most three PDFs, each `{ id, name, bytes }` — and a link names one by `archivo:<id>`, which may
 * open a new tab.
 *
 * **`up` seals and moves nothing.** No document had a file before.
 *
 * **`down` is lossy and says so.** 1.26.0 has nowhere to keep a file: `files` goes, and every link
 * that named one — in a section's element or inside a card — is **hidden with its href emptied and its
 * new tab dropped** (rule 3: hidden, never deleted). Left as it was, `archivo:<id>` would be a scheme
 * with something after it, which 1.26.0's closed list calls alive, and the ZIP would publish a link
 * to nothing.
 */

type Json = Record<string, unknown>;

function elementDown(element: Json): Json {
  let next = element;
  const value = element.value as Json | undefined;
  if (value?.kind === "link" && typeof value.href === "string" && /^archivo:/i.test(value.href)) {
    const { target: _gone, ...kept } = value;
    next = { ...next, hidden: true, value: { ...kept, href: "" } };
  }
  const items = element.items;
  if (Array.isArray(items)) {
    next = {
      ...next,
      items: items.map((item) => ({
        ...(item as Json),
        elements: (((item as Json).elements as unknown[] | undefined) ?? []).map((child) =>
          elementDown(child as Json),
        ),
      })),
    };
  }
  return next;
}

const migration = {
  version: "1.27.0",
  description:
    "A button may lead to a file of the site: files on the document, archivo:<id> on a link (ADR 0091, sprint 43 día 6).",

  up(input: Record<string, unknown>): Record<string, unknown> {
    return { ...input, schemaVersion: "1.27.0" };
  },

  down(input: Record<string, unknown>): Record<string, unknown> {
    const { files: _gone, ...rest } = input;
    const pages = rest.pages;
    if (!Array.isArray(pages)) return { ...rest, schemaVersion: "1.26.0" };
    return {
      ...rest,
      pages: pages.map((page) => ({
        ...(page as Json),
        sections: ((page as Json).sections as unknown[] | undefined)?.map((raw) => {
          const section = raw as Json;
          const content = section.content;
          if (!Array.isArray(content)) return section;
          return { ...section, content: content.map((element) => elementDown(element as Json)) };
        }),
      })),
      schemaVersion: "1.26.0",
    };
  },
} as const;

export default migration;
