/**
 * The fill's ink is a reference an element may wear (sprint 43 día 4, F18; note in ADR 0074):
 * `color.onFill` joins `STYLE_REFS.color`, so the text bar can offer the one colour proved on a button
 * filled with a logo's colour. The theme does not change: `color.onFill` was already its optional pair
 * to `color.fill` (1.20.0).
 *
 * **`up` seals and moves nothing.** No element could carry the reference before.
 *
 * **`down` is lossy and says so.** 1.25.0 refuses the reference, so every `{ ref: "color.onFill" }` —
 * in a section's element, inside a card, on a header part — becomes `{ ref: "color.surface" }`: what
 * the renderer draws for a fill-less button, and the nearest colour the old schema can name.
 */

type Json = Record<string, unknown>;

function withoutOnFill(style: unknown): unknown {
  if (!style || typeof style !== "object") return style;
  const color = (style as Json).color as Json | undefined;
  if (color && color.ref === "color.onFill") {
    return { ...(style as Json), color: { ref: "color.surface" } };
  }
  return style;
}

function elementDown(element: Json): Json {
  let next = element;
  if ("style" in element) next = { ...next, style: withoutOnFill(element.style) };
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
  version: "1.26.0",
  description:
    "The fill's ink is a reference an element may wear: color.onFill joins the colour references (sprint 43 día 4, F18, note in ADR 0074).",

  up(input: Record<string, unknown>): Record<string, unknown> {
    return { ...input, schemaVersion: "1.26.0" };
  },

  down(input: Record<string, unknown>): Record<string, unknown> {
    const pages = input.pages;
    const header = input.header as Json | undefined;
    const headerStyle = header?.style as Json | undefined;
    const headerDown =
      header && headerStyle
        ? {
            header: {
              ...header,
              style: Object.fromEntries(
                Object.entries(headerStyle).map(([part, style]) => [part, withoutOnFill(style)]),
              ),
            },
          }
        : {};
    if (!Array.isArray(pages)) return { ...input, ...headerDown, schemaVersion: "1.25.0" };
    return {
      ...input,
      ...headerDown,
      pages: pages.map((page) => ({
        ...(page as Json),
        sections: ((page as Json).sections as unknown[] | undefined)?.map((raw) => {
          const section = raw as Json;
          const content = section.content;
          if (!Array.isArray(content)) return section;
          return { ...section, content: content.map((element) => elementDown(element as Json)) };
        }),
      })),
      schemaVersion: "1.25.0",
    };
  },
} as const;

export default migration;
