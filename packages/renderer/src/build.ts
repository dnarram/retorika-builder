import {
  cardHole,
  FOOTER_ID,
  PLACEHOLDER_SAMPLE_ID,
  PRICES_ID,
  presetFor,
  SERVICES_ID,
  TEASER_ID,
} from "@retorika/catalog";
import {
  type Background,
  type Collection,
  type ContentElement,
  entryText,
  FILL_KEYS,
  FINE_COLUMNS,
  fileIdOf,
  fineTemplateColumns,
  fineTrack,
  fineTrackSpan,
  GRID_COLUMNS,
  isEntryPhoto,
  isLayered,
  mapHref,
  mobileSequence,
  ornamentColour,
  overlaps,
  type Page,
  type Placement,
  publishedFilePaths,
  type RetorikaDocument,
  ROW_STEP_PX,
  type Section,
  SORTED_TOKEN_KEYS,
  type StyleProperty,
  stackingFor,
  tokenPx,
  tokenToCssVariable,
  type VeilColours,
  veilFor,
} from "@retorika/schema";
import { epochCss } from "./epochs.ts";
import { cssAttributeValue, cssThemeValue, NEUTRALISED_URL, safeUrl } from "./escape.ts";
import { fillVars } from "./fill.ts";
import { fontFaceCss } from "./fonts.ts";
import { headerCss, headerDrawn, headerMobileCss, headerNodes } from "./header.ts";
import { h1SectionIds } from "./headings.ts";
import es from "./locales/es.json" with { type: "json" };
import { commentNode, element, inlineElement, type RenderNode } from "./nodes.ts";
import type { ResolvedRenderOptions } from "./options.ts";
import { textElement } from "./runs.ts";
import { styleDeclarations } from "./styleCss.ts";

/**
 * Document -> node tree. Layout, grid and tokens live here and nowhere else (Part 3.2).
 *
 * Deterministic by construction: no clock, no randomness, and every collection is walked
 * in a fixed order. INV_5 and the golden files rest on that, and so does the ability to
 * tell a real change from noise when reviewing a golden diff.
 */

type GridArea = Pick<Placement, "column" | "columnSpan" | "row" | "rowSpan">;

/**
 * The inline grid area of a placed element.
 *
 * **Two grids, one function, and the layout says which** (ADR 0050). A section the catalog draws
 * is twelve columns with a gap, and its placement is written as it is. A hand-designed section is
 * the fine grid — ninety-six units and the eleven gutters as tracks of their own — so its unit has
 * to become the CSS line it starts on and its span has to take the gutters it crosses with it;
 * `fineTrack` and `fineTrackSpan` are the one translation, shared with the editor and the walks.
 * Rows are rows in both.
 */
function placementStyle(placement: GridArea, fine: boolean): string {
  const column = fine
    ? `${fineTrack(placement.column)}/span ${fineTrackSpan(placement.column, placement.columnSpan)}`
    : `${placement.column}/span ${placement.columnSpan}`;
  return [`grid-column:${column}`, `grid-row:${placement.row}/span ${placement.rowSpan}`].join(";");
}

/**
 * A heading tag for a level, or an explicit error: past h6 there is no tag, and quietly
 * clamping would publish an outline that lies about the page's structure.
 */
function headingTag(level: number): string {
  if (level < 1 || level > 6) throw new Error(`No heading tag for level ${level}`);
  return `h${level}`;
}

/**
 * A list, drawn the same way for every section that has one: a semantic <ul> whose items
 * are <li>, each item's elements rendered one heading level below the section's.
 *
 * role="list" because WebKit drops list semantics from a <ul> with list-style: none, and
 * VoiceOver users would lose "list, 4 items". An item with nothing visible is not emitted,
 * and neither is a list with no item left: an empty <li> or <ul> would be published.
 */
/**
 * What a bound card is drawn with: the collections the document carries, and — inside a bound list —
 * the entry this particular card is for.
 *
 * Threaded as a parameter rather than folded into `ResolvedRenderOptions`, because it is not a
 * choice about the output: it is part of the document. An option that smuggled document data would
 * make `withDefaults` a thing that has to be told about `collections`.
 */
interface Bound {
  collections: readonly Collection[];
  /** Set while drawing the cards of a bound list, and for the whole of a page bound to a
   * collection (ADR 0040). A leaf's binding is read against this. */
  entry?: Collection["entries"][number];
  /**
   * Which collections have a page per entry, and the field that titles it — read off the
   * document's pages once, so a bound list can link each card's title to its entry's file.
   */
  entryPages: ReadonlyMap<string, string>;
  /**
   * Set by `listNode` for the cards of a bound list whose collection has a page per entry: the
   * leaf reading `field` is drawn as a link to `href` (ADR 0040 §5). Never set on the page
   * itself, where a title linking to the page it is on would be a link to nowhere new.
   */
  titleLink?: { field: string; href: string };
  /**
   * Where each of the document's files is published, by id (ADR 0091, sprint 43 día 6): a link that
   * says `archivo:<id>` is drawn as `./archivos/<name>.pdf`, the path the publisher writes the bytes
   * to — read once per page, like `entryPages`, from the one function both of them call.
   */
  filePaths: ReadonlyMap<string, string>;
  /**
   * Set by `listNode` while it draws the cards of a bound list: the section's catalog id, so a card
   * whose entry has no photograph shows what the catalog says a card without one shows — the hole
   * where it is required, nothing where it is optional (`cardHole`, ADR 0093) — and never the
   * template's. Absent on a page per entry, whose cover shows the one its owner put there.
   */
  card?: { catalogId: string };
}

/**
 * A list, drawn the same way for every section that has one: a semantic <ul> whose items
 * are <li>, each item's elements rendered one heading level below the section's.
 *
 * role="list" because WebKit drops list semantics from a <ul> with list-style: none, and
 * VoiceOver users would lose "list, 4 items". An item with nothing visible is not emitted,
 * and neither is a list with no item left: an empty <li> or <ul> would be published.
 *
 * **A bound list draws one card per entry from one stored item** (ADR 0033 §2). The elements inside
 * that item are a shared template, because a binding carries no entry id and so cannot address a
 * card; the entries are what the template is drawn with. Entries draw **in stored order** — no
 * sorting, no clock, no randomness — because the golden corpus and `INV_5` both rest on this
 * function being a pure function of the document.
 */
function listNode(
  el: ContentElement,
  options: ResolvedRenderOptions,
  level: number,
  base: Record<string, string>,
  bound: Bound,
  aboveTheFold: boolean,
  /** The catalog id of the section the list sits in: a list is only ever at a section's top level. */
  catalogId: string | undefined,
): RenderNode | undefined {
  const binding = el.binding;
  if (binding && binding.field === undefined) {
    const collection = bound.collections.find((candidate) => candidate.id === binding.collectionId);
    // Explicit, never a silent fallback: a list bound to a collection that is not there would
    // otherwise publish as an empty box, and the empty box is what gets downloaded. `checkInvariants`
    // refuses this document (rule 5), so reaching here means something bypassed the parser.
    if (!collection) {
      throw new Error(
        `A list is bound to collection "${binding.collectionId}", which this document does not carry`,
      );
    }
    const template = el.items?.[0];
    if (!template) return undefined;
    if (catalogId === undefined) {
      throw new Error(
        `The bound list "${el.id}" is not at the top of a section, where a list sits`,
      );
    }

    const cards: RenderNode[] = [];
    const titleField = bound.entryPages.get(collection.id);
    for (const entry of collection.entries) {
      // «Los enlaces internos se mantienen solos» (ADR 0040 §5): with a page per entry, the card's
      // title is the way in, derived here from the entry's slug and nothing stored.
      const titleLink =
        titleField !== undefined && entry.slug !== undefined
          ? { field: titleField, href: `./${entry.slug}.html` }
          : undefined;
      const children = template.elements
        .map((child) =>
          elementNode(
            child,
            options,
            level + 1,
            { ...bound, entry, card: { catalogId }, ...(titleLink ? { titleLink } : {}) },
            aboveTheFold,
          ),
        )
        .filter((node) => node !== undefined);
      if (children.length === 0) continue;
      cards.push(
        element(
          "li",
          {
            class: "rb-item",
            // **No `data-item`**, and that is the honest answer rather than a synthetic one: a card
            // drawn from an entry has no identity in the document, so there is nothing to address.
            // `data-entry` says which entry it came from, and only for the editor (ADR 0033 §10).
            ...(options.entryHints ? { "data-entry": entry.id } : {}),
          },
          children,
        ),
      );
    }
    if (cards.length === 0) return undefined;
    return element("ul", { ...base, class: "rb-list", role: "list" }, cards);
  }

  const items: RenderNode[] = [];
  // The section's catalog id for a card's own photograph too (sprint 44 día 9): the grey marker in a
  // slot the card does not require is drawn as nothing, as for an entry with none.
  const inCard: Bound = catalogId === undefined ? bound : { ...bound, card: { catalogId } };
  for (const item of el.items ?? []) {
    const children = item.elements
      .map((child) => elementNode(child, options, level + 1, inCard, aboveTheFold))
      .filter((node) => node !== undefined);
    if (children.length === 0) continue;
    items.push(element("li", { class: "rb-item", "data-item": item.id }, children));
  }
  if (items.length === 0) return undefined;
  return element("ul", { ...base, class: "rb-list", role: "list" }, items);
}

/**
 * The value this element draws: its own, or — when it is a bound leaf inside the card being drawn —
 * the entry's field (ADR 0033 §6).
 *
 * **The substitution happens here and nowhere else**, so everything downstream is the path every
 * other text takes: `textElement` splits it at the same offsets, escapes each piece separately and
 * wraps only the marked ones. That is ADR 0027's property — exactly one place in this product cuts a
 * string into pieces — and a second resolution path for bound text would have bought a second one.
 *
 * Both refusals are explicit for the reason the style guide gives: «an unknown section or variant
 * throws rather than rendering an empty box, because the empty box gets published». `checkInvariants`
 * refuses both documents, so reaching either throw means something got past the parser.
 */
/**
 * **A file of the site, as the page links to it** (ADR 0091): `archivo:<id>` becomes the relative path
 * its bytes are published at, which works from `file://` and on any host. An id the document does not
 * list is left as written — dead, and the download refuses it before anything is built.
 */
function fileLink(href: string, bound: Bound): string {
  const id = fileIdOf(href);
  const path = id === undefined ? undefined : bound.filePaths.get(id);
  return path === undefined ? href : `./${path}`;
}

function boundValue(el: ContentElement, bound: Bound): ContentElement["value"] {
  const field = el.binding?.field;
  if (field === undefined) return el.value;

  if (!bound.entry) {
    throw new Error(
      `Element "${el.id}" reads field "${field}" of a collection, but it is not inside a bound list`,
    );
  }
  const resolved = bound.entry.fields[field];

  /**
   * **A photograph reads a photograph** (ADR 0093): the entry's, whole — its `src`, `alt` and the point
   * its crop keeps — while the crop itself is the card's, decided by the section's CSS as for any
   * photograph there. By the role, because a card's bound photograph keeps no value of its own.
   *
   * **An entry with no photograph never shows the template's** (David's decision of 13 December 2026):
   * in a card, what the catalog says a card without one shows — the hole where the photograph is
   * required, nothing where it is optional; on a page per entry, the cover its owner put there, which
   * is that page's own photograph. Words where a photograph goes has nothing to draw: `checkInvariants`
   * refuses that document, so reaching the throw means something got past it.
   */
  if (el.role === "image") {
    if (resolved === undefined)
      return bound.card ? cardHole(bound.card.catalogId, el.slot) : el.value;
    if (!isEntryPhoto(resolved)) {
      throw new Error(
        `Element "${el.id}" is a photograph and reads "${field}" of entry "${bound.entry.id}", which holds words`,
      );
    }
    return resolved;
  }
  if (!resolved) {
    throw new Error(
      `Entry "${bound.entry.id}" has no field "${field}", which element "${el.id}" draws`,
    );
  }
  if (isEntryPhoto(resolved)) {
    throw new Error(
      `Element "${el.id}" draws words and reads "${field}" of entry "${bound.entry.id}", which is a photograph`,
    );
  }

  // A bound leaf keeps its own `kind`: a link reading a collection is still a link, and only the
  // words come from the entry.
  if (el.value?.kind === "link") {
    return {
      ...el.value,
      text: resolved.text,
      ...(resolved.marks ? { marks: resolved.marks } : {}),
    };
  }
  return {
    kind: "text",
    text: resolved.text,
    ...(resolved.marks ? { marks: resolved.marks } : {}),
  };
}

/**
 * `level` is the heading level of the section the element sits in: a `heading` is h{level}
 * and a `subheading` h{level + 1}. Headings are levelled by section, not by role, so a page
 * reads h1 (the cover), h2 (each other section), h3 (the cards inside a section's list).
 */
function elementNode(
  el: ContentElement,
  options: ResolvedRenderOptions,
  level: number,
  bound: Bound,
  /** Whether the section this element sits in is the first on its page. See the image case. */
  aboveTheFold: boolean,
  /** The section's content, for a map that follows its address (ADR 0080), and its preset, for the
   * cards of a bound list (ADR 0093). Top level only: a map is never a line of a list. */
  section?: Pick<Section, "content" | "preset">,
): RenderNode | undefined {
  if (el.hidden) return undefined;

  // data-id, alongside the section's own data-section and a list item's data-item: the
  // same document id, carried into both targets, is what lets the editor address exactly
  // this element later (day 6's click-to-edit) without inventing a second identity scheme.
  const base = { "data-id": el.id, "data-role": el.role, "data-slot": el.slot };

  // A list holds items rather than a value, so it is handled before the value check.
  if (el.role === "list") {
    return listNode(el, options, level, base, bound, aboveTheFold, section?.preset.catalogId);
  }

  const value = boundValue(el, bound);
  if (!value) return undefined;

  switch (value.kind) {
    case "text":
      // Nothing to say is drawn as nothing, not as an empty tag. A text element whose value is
      // blank used to publish `<h2></h2>` or `<p></p>` into the client's ZIP — invisible, but a
      // real node that still takes the flex gap between its siblings, and exactly the thing
      // `blank.ts` refuses to create when it says a required slot "cannot be filled with an empty
      // string". The editor is where they come from: click-to-edit commits whatever is in the
      // field on blur, and deleting a sentence commits "".
      //
      // This is also what makes an optional slot genuinely optional once it exists. A price on a
      // carta line is 0..1 and gets created with a marker, because there is no other way to reach
      // it; a line that has no price is one whose price the owner emptied, and it has to leave no
      // trace. Hiding stays the document-level answer (rule 3) — this is the render-level one,
      // and neither removes anything.
      if (value.text.trim() === "") return undefined;
      // The card's title, linked to its entry's page (ADR 0040 §5): the heading keeps its tag and
      // its `data-*`, and the words go inside an `<a>`, split through the one path every text
      // takes. No new colour: the link inherits, and the backlog's «link colour» row stays open.
      if (bound.titleLink && el.binding?.field === bound.titleLink.field) {
        const tag = el.role === "heading" ? headingTag(level) : "p";
        return inlineElement(
          tag,
          el.role === "subheading" ? { ...base, class: "rb-subtitle" } : base,
          [
            textElement(
              "a",
              { href: bound.titleLink.href, class: "rb-entry-link" },
              value.text,
              value.marks,
            ),
          ],
        );
      }
      switch (el.role) {
        case "heading":
          return textElement(headingTag(level), base, value.text, value.marks);
        case "subheading":
          // A paragraph, not a heading (#19). A subheadline is a tagline — "Reserva en treinta
          // segundos" — and it heads nothing: marked up as h{level+1} it appears in a screen
          // reader's heading list and rotor as if a section of the page started there, so the
          // outline claims more sections than the page has (WCAG 1.3.1). The role in the document
          // is unchanged and so is the look; only the tag the renderer picks for it changes.
          return textElement("p", { ...base, class: "rb-subtitle" }, value.text, value.marks);
        default:
          return textElement("p", base, value.text, value.marks);
      }

    case "image":
      /**
       * **The marker where a card does not require a photograph is not drawn** (sprint 44 día 9, ADR
       * 0093, David's adjustment 2): «Tu foto aquí» says a photograph is missing, and in a slot the
       * card takes or leaves — a carta line, a service — nothing is missing. The same answer
       * `cardHole` gives an entry with no photograph: the hole where the card requires one, nothing
       * where it is optional. So such a card is drawn byte for byte as one without a photograph.
       */
      if (
        bound.card &&
        value.sample === PLACEHOLDER_SAMPLE_ID &&
        cardHole(bound.card.catalogId, el.slot) === undefined
      ) {
        return undefined;
      }
      /**
       * `loading="lazy"` on every photograph below the first section of the page, and never on
       * the first — sprint 18 day 4, measured rather than assumed. The bank's gallery (ADR 0039)
       * put four photographs under the cover, and on Lighthouse's simulated slow 4G the four
       * competed with the cover for the wire: LCP went from 1.35–1.65 s to 2.55–2.86 s and the
       * performance score from 100 to 96–97, one or two points over protocol Part 8.5's floor.
       * A browser given this hint fetches those four when they come near the viewport, so the
       * cover — the largest contentful paint on every composition — has the wire to itself.
       *
       * The first section is exempt by position, not by preset: the cover is where the LCP is, and
       * a page with no cover (a converted page) still opens on its first section. A lazy image
       * above the fold would be the one thing worse than none — Lighthouse's own
       * `lcp-discovery-insight` says so by name. Nothing here depends on a clock or on the
       * viewport, so the output stays deterministic and the hint is only a hint.
       */
      return element("img", {
        ...base,
        src: safeUrl(value.src),
        alt: value.alt,
        ...(aboveTheFold ? {} : { loading: "lazy" }),
        /**
         * **The point an entry's photograph keeps, on the photograph itself** (ADR 0093 §4). A card
         * drawn from an entry has no identity on the published page — every card shares the
         * template's `data-id` and carries no `data-item` — so no rule of the stylesheet can reach one
         * entry's card, and `photoShapeCss` skips a bound leaf. Inline, as a free section's photograph
         * carries its grid placement, and only when the entry chose a point.
         */
        ...(el.binding?.field !== undefined && value.focus
          ? { style: `object-position:${value.focus.x}% ${value.focus.y}%` }
          : {}),
      });

    case "link":
      return textElement(
        "a",
        {
          ...base,
          href: safeUrl(fileLink(value.href, bound)),
          ...(el.role === "button" ? { role: "button" } : {}),
          // **A new tab, and the visitor told** (ADR 0089, sprint 42 día 6): `noopener` so the page
          // opened cannot reach back into this one, and the words said to whoever cannot see the
          // tab appear. As an `aria-label` that begins with the visible words (WCAG 2.5.3) and not
          // a hidden `<span>`, for the reason the avance's link gives below: the canvas edits a
          // link by its `textContent`, and a hidden child would be swallowed into the stored words.
          // Absent `target`, not a byte of the link changes.
          ...(value.target === "blank"
            ? {
                target: "_blank",
                rel: "noopener",
                "aria-label": `${value.text} ${es["link.newTab"]}`,
              }
            : {}),
        },
        value.text,
        // ADR 0027 §6: the schema allows marks on a link's text, so the renderer splits it the same
        // way as any other. **One path through the code that escapes a string in pieces** is the
        // reason, and it is worth the unused capability — the editor does not draw `B` and `I` here.
        value.marks,
      );

    case "map": {
      // **«Cómo llegar»: one link, nothing fetched, nothing embedded** (ADR 0080, amending ADR 0004's
      // «static image plus a link»): the visitor's browser goes to the maps application only when
      // the visitor presses it, and the page opens from a disk with no network. Where it leads is
      // read now, from the address the section shows — never a stored copy (`mapHref`, shared with
      // the download's dead-link check). A point still goes to OpenStreetMap, byte for byte as
      // `contacto-y-horario` always published.
      // Nowhere to go — no point, no place, no visible address — is `#`, never `""`, which from a
      // disk reloads the page; the download refuses it anyway, as a dead link (`listDeadDestinations`).
      const href = mapHref(value, section ?? { content: [] }) || NEUTRALISED_URL;
      return element("a", { ...base, href: safeUrl(href) }, [value.label]);
    }

    case "field":
      return element("label", base, [
        value.label,
        element("input", { name: value.name, type: "text" }),
      ]);

    case "embed":
      // Off by default. The payload is the one thing on a published page we cannot
      // escape, so it never reaches the output unless a caller has explicitly opted in,
      // and enabling that needs its own ADR.
      if (!options.allowEmbeds) {
        return commentNode(`retorika:embed withheld (${value.label})`);
      }
      return element("div", { ...base, "data-embed": "true" }, [value.payload]);
  }
}

/** Half-open intervals: an area ending where another starts does not touch it. */
/**
 * The area of the panel behind text that overlaps an image, or undefined if there is none.
 *
 * Text drawn over a photo has no contrast anyone can guarantee or measure (PR #6, finding 2).
 * So wherever a visible element sits on a visible image, a panel of color.surface — the one
 * background every palette guarantees its text colours against — goes under the text and
 * over the photo, covering the bounding box of the overlapping elements.
 *
 * Placement-driven rather than tied to a variant name: a free section with text placed on a
 * picture needs the same thing. The panel is render-only — no role, no slot, never in the
 * document — and an empty sibling rather than a wrapper, so every document element keeps the
 * grid area it was given (document rules 1 and 4).
 */
function panelArea(
  emitted: readonly { el: ContentElement; placement: Placement | undefined }[],
  /** The stack somebody chose (ADR 0085): only what sits **above** a photograph it crosses gets a
   * panel — a text sent behind one is covered, and the review says so. Absent, every word is above
   * every photograph, as it has always been. */
  rank?: ReadonlyMap<string, number>,
): { area: GridArea; lowest: number } | undefined {
  const placed = emitted.filter(
    (entry): entry is { el: ContentElement; placement: Placement } => entry.placement !== undefined,
  );
  const images = placed.filter(({ el }) => el.value?.kind === "image");
  const above = (text: string, image: string) =>
    rank === undefined || (rank.get(text) ?? 0) > (rank.get(image) ?? 0);
  const over = placed.filter(
    ({ el, placement }) =>
      el.value?.kind !== "image" &&
      images.some((image) => overlaps(placement, image.placement) && above(el.id, image.el.id)),
  );
  if (over.length === 0) return undefined;
  const lowest = Math.min(...over.map(({ el }) => rank?.get(el.id) ?? 1));

  const column = Math.min(...over.map(({ placement }) => placement.column));
  const row = Math.min(...over.map(({ placement }) => placement.row));
  const columnEnd = Math.max(
    ...over.map(({ placement }) => placement.column + placement.columnSpan),
  );
  const rowEnd = Math.max(...over.map(({ placement }) => placement.row + placement.rowSpan));
  return { area: { column, columnSpan: columnEnd - column, row, rowSpan: rowEnd - row }, lowest };
}

/**
 * What an «Avance» shows, read from the page it points at rather than stored in the document.
 *
 * The dossier §6 asks for «un resumen con un enlace», and the decision behind this function is
 * that the summary is never written down: the teaser holds a link and nothing else, and the title
 * and the line under it are read from the destination every time the page is drawn. A teaser that
 * copied the words would be two copies of one text with nothing to keep them together, drifting
 * apart the first time the owner edited the page it came from.
 *
 * The line is the first visible body or tagline text **at the top level of the destination's first
 * section** — deliberately not `flattenElements`, which would reach inside a list and could offer a
 * carta line's price as the summary of a page. A section whose introduction the owner deleted
 * simply has no line, and the teaser then shows a title and a link, which is honest.
 *
 * `undefined` when the destination does not exist. The renderer does not throw here, against its
 * usual rule, and the reason is that the alternative is worse in the one place it would happen:
 * deleting a page would blank the whole editor preview rather than show one broken teaser. The
 * link is then simply dead, `listDeadDestinations` catches it, and the download is refused — which
 * is the rule that already governs every other button pointing nowhere.
 */
interface TeaserTarget {
  title: string;
  line: string | undefined;
}

const TEASER_LINE_ROLES: ReadonlySet<string> = new Set(["body", "subheading"]);

function teaserTarget(doc: RetorikaDocument, href: string): TeaserTarget | undefined {
  const match = /^\.\/([^#]+)\.html(?:#.*)?$/.exec(href.trim());
  if (!match) return undefined;
  const page = doc.pages.find((candidate) => candidate.slug === match[1]);
  if (!page) return undefined;

  const first = page.sections[0];
  const line = first?.content.find(
    (el) =>
      !el.hidden &&
      TEASER_LINE_ROLES.has(el.role) &&
      el.value?.kind === "text" &&
      el.value.text.trim() !== "",
  );
  return {
    title: page.title,
    line: line?.value?.kind === "text" ? line.value.text : undefined,
  };
}

/** The same inline grid style every placed element gets, for the two nodes a teaser derives:
 * the full width, in whichever units the section's grid has. */
function derivedArea(row: number, fine: boolean): string {
  const columnSpan = fine ? FINE_COLUMNS : GRID_COLUMNS;
  return placementStyle({ column: 1, columnSpan, row, rowSpan: 1 }, fine);
}

/** A teaser's destination: the href of its one visible link, or "" if it has none to read. */
function hrefOf(section: Section): string {
  const link = section.content.find((el) => !el.hidden && el.value?.kind === "link");
  return link?.value?.kind === "link" ? link.value.href : "";
}

function sectionNode(
  section: Section,
  options: ResolvedRenderOptions,
  isH1: boolean,
  bound: Bound,
  target: TeaserTarget | undefined,
  /** The first section on its page: its photographs load eagerly, every other section's lazily. */
  aboveTheFold: boolean,
): RenderNode {
  const preset = presetFor(section.preset.catalogId);
  const elements = section.content;

  // A free section brings its own layout; a catalog section borrows the preset's.
  // Rule 1 in practice: either way the layout only names element ids. And the two are written in
  // different units — the fine grid's and the catalog's (ADR 0050) — which `placementStyle` has to
  // be told, so it is decided once here rather than guessed per element.
  const layout = section.layout ?? preset.layoutFor(section.preset.variantId, elements);
  const fine = section.layout !== null;
  const placementById = new Map(layout.placements.map((p) => [p.elementId, p]));
  /*
   * **The stack somebody chose** (ADR 0085, sprint 41 día 7): in a section whose placements carry
   * layers, every placed element paints at `z-index` twice its place — even numbers, so the panel
   * behind a text can sit at the odd one under it — and the section is its own stacking context
   * (`rb-layered`), so nothing brought to the front reaches over the fixed bar, the phone's menu
   * sheet or the next section. A section nobody reordered emits none of it.
   */
  const layered = isLayered(section);
  const stackRank = new Map(stackingFor(section).map((id, index) => [id, index + 1]));
  const zOf = (id: string) => 2 * (stackRank.get(id) ?? 0);

  // The page's <h1> is the cover when there is one, and the page's first section when there is
  // not (sprint 5): a converted page carries no cover — the cover is one of the three sections
  // ADR 0022 refuses to convert — and would otherwise publish with no h1 at all, which axe marks.
  // `isH1` is resolved once per page in `buildTree`, not per section, because "is there a cover
  // on this page" is a fact about the page and not about any one section in it.
  const level = isH1 ? 1 : 2;

  const emitted: { el: ContentElement; node: RenderNode; placement: Placement | undefined }[] = [];
  for (const el of elements) {
    const node = elementNode(el, options, level, bound, aboveTheFold, section);
    if (!node) continue;

    // **The accessible name of a teaser's link**, and the one thing on it that is not the owner's
    // words. Three teasers on a home page all read «Ver más» — which is correct, because a Spanish
    // template with a heading dropped into it breaks on gender («Ver Nuestra carta completo») — but
    // a screen reader's list of links would then be three identical entries going to three
    // different places, which is WCAG 2.4.4. The colon sidesteps agreement entirely: there is no
    // sentence left to agree with.
    //
    // `aria-label` rather than the visually-hidden `<span>` the sprint plan named, and the reason
    // is the editor rather than the page: click-to-edit makes this `<a>` `contentEditable` and
    // commits `el.textContent` on blur, so a hidden child would be swallowed into the stored label
    // on the very first click — and then re-suffixed on the next render, compounding. It also
    // needs no new CSS, which is what keeps the golden corpus still today. WCAG 2.5.3 is satisfied
    // because the accessible name still begins with the visible words.
    if (target && el.role === "link" && el.value?.kind === "link") {
      node.attributes["aria-label"] = `${el.value.text}: ${target.title}`;
    }

    const placement = placementById.get(el.id);
    if (placement) {
      // **The grid area joins a style the node already has, never replaces it** (sprint 44 día 6):
      // a bound photograph carries its entry's point inline (ADR 0093 §4), and the cover of a page
      // per entry places that photograph — written over, the point was lost on every ficha. No node
      // had a style here before that day, so no saved site's output moves.
      const own = node.attributes["style"];
      node.attributes["style"] =
        placementStyle(placement, fine) +
        (layered ? `;z-index:${zOf(el.id)}` : "") +
        (own ? `;${own}` : "");
    }
    emitted.push({ el, node, placement });
  }

  // The two nodes an «Avance» derives from the page it points at, ahead of the link the document
  // does hold. No class and no new stylesheet rule: an h{level} and a p inside `.rb-section` are
  // already drawn, and adding a rule would move all eleven golden files on a day whose whole point
  // is that nothing published changes.
  const derived: RenderNode[] = target
    ? [
        element(headingTag(level), { style: derivedArea(1, fine) }, [target.title]),
        ...(target.line ? [element("p", { style: derivedArea(2, fine) }, [target.line])] : []),
      ]
    : [];

  const panel = panelArea(emitted, layered ? stackRank : undefined);
  const children: RenderNode[] = [
    ...(panel
      ? [
          element(
            "div",
            {
              "aria-hidden": "true",
              class: "rb-panel",
              style:
                placementStyle(panel.area, fine) +
                (layered ? `;z-index:${2 * panel.lowest - 1}` : ""),
            },
            [],
          ),
        ]
      : []),
    ...derived,
    ...emitted.map(({ node }) => node),
  ];

  // `<footer>` for the footer, `<section>` for everything else. The same shape of correction
  // issue #19 made for the cover's tagline: markup that says what the thing is rather than what
  // the renderer happens to emit for everything. The class stays `.rb-section`, so every rule
  // and every `[data-section]` query is untouched.
  //
  // It is not the page's `contentinfo` landmark, and that is worth saying plainly: a `<footer>`
  // only becomes one as a direct child of `<body>`, and this sits inside `<main>` like every
  // other section. Moving it out is a change to how a page is assembled rather than to how a
  // section is drawn, and it has not been made.
  return element(
    section.preset.catalogId === FOOTER_ID ? "footer" : "section",
    {
      // The anchor, and deliberately the section's own id rather than a slug of its Spanish
      // name: a slug would have to come from the catalog's locale, and this package may not
      // import the catalog (`pnpm renderer:deps` allows two dependencies, and everything in
      // here travels to the client's site). The section id is already unique document-wide and
      // already deterministic, which is what the golden corpus needs.
      id: section.id,
      "data-section": section.id,
      "data-preset": section.preset.catalogId,
      "data-variant": section.preset.variantId,
      // `rb-free` is what selects the fine grid's stylesheet rules (ADR 0050). Emitted here, by
      // the renderer, for both targets — the editor used to add it when wiring the handmade bar,
      // which drew the section on the catalog's grid for one frame and would have made the
      // published page differ from the preview, the thing «one renderer, two targets» exists to
      // prevent.
      class:
        `rb-section rb-${section.preset.catalogId} rb-${section.preset.variantId}` +
        (fine ? " rb-free" : "") +
        (layered ? " rb-layered" : ""),
    },
    children,
  );
}

/**
 * The page a render call is drawing: the one named by `options.pageId`, or the document's first
 * when it names none. Shared with `index.ts`, which needs the same page to pick its `<title>`.
 */
export function resolvePage(doc: RetorikaDocument, pageId: string | undefined): Page {
  if (pageId === undefined) {
    const first = doc.pages[0];
    if (!first) throw new Error("Document has no pages");
    return first;
  }
  const page = doc.pages.find((candidate) => candidate.id === pageId);
  if (!page) throw new Error(`render: no page "${pageId}"`);
  return page;
}

/**
 * The entry a page bound to a collection is drawn for (ADR 0040): the one `entryId` names, or the
 * collection's first. `undefined` for an ordinary page. Every refusal is a throw, because the
 * alternative is a page drawn for nobody and published.
 */
export function resolveEntry(
  doc: RetorikaDocument,
  page: Page,
  entryId: string | undefined,
): Collection["entries"][number] | undefined {
  const binding = page.binding;
  if (!binding) {
    if (entryId !== undefined) {
      throw new Error(
        `render: page "${page.id}" is not drawn per entry, but entry "${entryId}" was asked for`,
      );
    }
    return undefined;
  }
  const collection = doc.collections.find((candidate) => candidate.id === binding.collectionId);
  if (!collection) {
    throw new Error(
      `Page "${page.id}" is drawn per entry of "${binding.collectionId}", which this document does not carry`,
    );
  }
  const entry =
    entryId === undefined
      ? collection.entries[0]
      : collection.entries.find((candidate) => candidate.id === entryId);
  if (!entry) {
    throw new Error(
      entryId === undefined
        ? `Page "${page.id}" is drawn per entry of "${binding.collectionId}", which has no entries`
        : `"${binding.collectionId}" has no entry "${entryId}" for page "${page.id}" to be drawn for`,
    );
  }
  return entry;
}

/** The title a drawn page carries: the entry's title field on a page per entry, the page's own
 * title otherwise. Shared with `index.ts`, which puts it in `<title>`. */
export function pageTitleFor(
  doc: RetorikaDocument,
  page: Page,
  entryId: string | undefined,
): string {
  const entry = resolveEntry(doc, page, entryId);
  const titleField = page.binding?.titleField;
  if (!entry || titleField === undefined) return page.title;
  return entryText(entry.fields[titleField]) ?? page.title;
}

export function buildTree(doc: RetorikaDocument, options: ResolvedRenderOptions): RenderNode[] {
  const page = resolvePage(doc, options.pageId);

  // The collections, resolved once for the whole page rather than looked up per element: a bound
  // list reads them and nothing else does, and a page with no binding never touches them. On a
  // page bound to a collection the entry is fixed for the whole page (ADR 0040).
  const entry = resolveEntry(doc, page, options.entryId);
  const entryPages = new Map<string, string>();
  for (const candidate of doc.pages) {
    if (candidate.binding)
      entryPages.set(candidate.binding.collectionId, candidate.binding.titleField);
  }
  const bound: Bound = {
    collections: doc.collections,
    entryPages,
    filePaths: publishedFilePaths(doc),
    ...(entry ? { entry } : {}),
  };

  // Which section(s) get the h1 — `headings.ts`, which `menu.ts` now reads too, so the section
  // that is the top of the page cannot be an h1 here and an anchor there.
  const h1Ids = h1SectionIds(page);

  // The footer, drawn on every page from the home page's own (ADR 0023). A converted page with no
  // footer looks unfinished, and repeating it is not duplicating it: there is still exactly one
  // footer in the document, belonging to one page, as rule 5 requires. Derived like the menu, so it
  // is never something the owner has to remember to add to a page they just made.
  const hasFooter = page.sections.some((section) => section.preset.catalogId === FOOTER_ID);
  const borrowedFooter = hasFooter
    ? []
    : (doc.pages[0]?.sections.filter((section) => section.preset.catalogId === FOOTER_ID) ?? []);

  return [
    // Before `<main>`, so a keyboard or screen-reader user reaches the navigation first, which is
    // where every page's structure is announced — and, first of all, the link that skips it.
    ...headerNodes(doc, page),
    element(
      "main",
      {
        // The skip link's destination (ADR 0057). Always present, header or not: a stable id costs
        // nothing and a page whose `<main>` is addressable only on some sites is a rule with an
        // exception. `rb-` so no section id (`sec-…`) can ever collide with it.
        id: "rb-main",
        class: "rb-page",
        "data-page": page.id,
        // Which entry this drawing is of, for the editor only (ADR 0033 §10's rule, applied to
        // the page): a published page does not know a collection existed.
        ...(options.entryHints && entry ? { "data-entry": entry.id } : {}),
      },
      [
        ...page.sections.map((section, index) =>
          sectionNode(
            section,
            options,
            h1Ids.has(section.id),
            bound,
            section.preset.catalogId === TEASER_ID ? teaserTarget(doc, hrefOf(section)) : undefined,
            index === 0,
          ),
        ),
        ...borrowedFooter.map((section) =>
          sectionNode(section, options, false, bound, undefined, false),
        ),
      ],
    ),
  ];
}

/**
 * The theme as CSS custom properties, in a fixed alphabetical order.
 *
 * The order is what makes the output byte-identical across runs, which is what INV_5
 * and the golden tests check. It also means a golden diff shows real changes rather
 * than reshuffled lines.
 */
/**
 * Document rule 7, finally honoured: the per-element mobile patches, as CSS.
 *
 * The rule has been in `docs/document-rules.md` since phase 0 and this is the renderer's first
 * reading of `layout.breakpoints`. The proof it was never read is in the corpus: `physio-free-cover`
 * asks for its photograph at `order: 2` and its headline at `order: 1`, and the golden file has
 * published `img { order: -1 }` — the exact opposite — with every test green.
 *
 * **The shared `@media` block above is not touched, and that is a condition rather than a
 * preference.** That block is the mobile layout of *every* site this product has ever published,
 * including those of owners who will never turn the design tools on. Loosening it so a patch could
 * win would charge all of them for a feature one person uses. So the patches win where they exist
 * and nowhere else, by specificity:
 *
 * | | shared rule | patch rule | why the patch wins |
 * |---|---|---|---|
 * | order | `.rb-section > img` — (0,1,1) | `[data-section=…] [data-id=…]` — (0,2,0) | two attributes outrank one class and one type |
 * | hidden | nothing sets `display` | same | nothing to beat |
 * | width | nothing sets `width` on a child | same | nothing to beat |
 *
 * **No `!important` anywhere here**, which is worth stating because the obvious way to beat
 * `grid-column: 1 / -1 !important` would have been to match it. That was not needed: width on mobile
 * is not a grid span (see below), so the one declaration carrying `!important` is never contested.
 */
function breakpointCss(doc: RetorikaDocument): string[] {
  const rules: string[] = [];

  for (const page of doc.pages) {
    for (const section of page.sections) {
      const breakpoints = section.layout?.breakpoints;
      if (!breakpoints) continue;

      // **A tablet patch used to be refused here, and the refusal moved to the schema** (ADR 0030,
      // schema 1.4.0). It threw because such a document was *valid* and this renderer had nowhere
      // to put it; now it is not valid, and `parseDocument` says so at the gate every document in
      // this product already passes through. Keeping the check would mean casting past a type that
      // states the bucket cannot exist, to look for it anyway — and the renderer re-validates
      // nothing else the schema guarantees: not the role vocabulary, not that a placement names a
      // real element. One place knows the shape, and it is the one whose job that is.
      const mobile = breakpoints.mobile ?? [];
      if (mobile.length === 0) continue;

      /**
       * Every element's position, not only the patched ones — and this is the correction a real
       * browser had to make to a rule that looked right on paper.
       *
       * Emitting `order` only where a patch named one was measured at 390px and put the **body
       * first**: it carries no patch, so it kept CSS's default `order: 0`, which is ahead of a
       * headline patched to `1`. The document said "headline first" and the page said "body first".
       *
       * So the numbers in a patch are **positions among the section's elements**, and an element
       * nobody numbered keeps the place the document already gives it — its own position in content
       * order, one-based. Two elements can land on the same number, which CSS settles by document
       * order; that is deterministic, and `INV_5` still holds.
       *
       * This is still a patch over the automatic derivation and not a parallel layout (rule 7): the
       * derivation decides everything about mobile except these three adjustments, and one of the
       * three is where a thing sits in the sequence.
       */
      // `mobileSequence` is the rule, and it lives in `packages/schema` so the editor's «Subir»
      // and this emission cannot drift apart. Two implementations of one rule is how the design
      // panel and the canvas came to disagree about the selected element on day 3.
      for (const slot of mobileSequence(section)) {
        if (slot.patched) continue;
        rules.push(
          `  [data-section="${cssAttributeValue(section.id)}"] ` +
            `[data-id="${cssAttributeValue(slot.elementId)}"] { order: ${slot.order}; }`,
        );
      }

      for (const patch of mobile) {
        const declarations: string[] = [];

        // Rule 7's first adjustment: «Ocultar aquí». Nothing in the shared block sets `display` on a
        // section's child, so there is nothing to outrank.
        if (patch.hidden === true) declarations.push("display: none");

        // The second: «Subir». This is the one the shared block contests, with `img { order: -1 }`.
        if (patch.order !== undefined) declarations.push(`order: ${patch.order}`);

        // The third: «Foto menor» — and **a width, not a grid span**. On mobile the section is one
        // column wide (`grid-template-columns: 1fr`), so `grid-column: span 6` would not narrow
        // anything: it would ask for six columns that do not exist and the grid would invent them,
        // pushing the page sideways. A span of the *document's* twelve read as a fraction is what
        // the adjustment means on a one-column page, and it is what the control in mockup 14 says
        // it does.
        //
        // A span of twelve is the derivation's own width, so it emits nothing at all: rule 7 says
        // mobile is a patch, and a patch that changes nothing should not be published. That is why
        // `physio-free-cover`'s `columnSpan: 12` on its photograph produces no declaration.
        if (patch.columnSpan !== undefined && patch.columnSpan < GRID_COLUMNS) {
          const percent = Math.round((patch.columnSpan / GRID_COLUMNS) * 1e4) / 100;
          declarations.push(`width: ${percent}%`);
        }

        if (declarations.length === 0) continue;
        rules.push(
          `  [data-section="${cssAttributeValue(section.id)}"] ` +
            `[data-id="${cssAttributeValue(patch.elementId)}"] { ${declarations.join("; ")}; }`,
        );
      }
    }
  }

  // Its own `@media` block, after the shared one. Source order is a tiebreaker this does not need —
  // the selectors already win — but placing it second means a future rule of equal specificity
  // behaves the way somebody reading the file would expect.
  return rules.length === 0 ? [] : ["@media (max-width: 720px) {", ...rules, "}", ""];
}

/** Whether any section of the document is drawn by hand, which is the only case the fine grid's
 * rules are worth a byte of. */
function hasFreeSection(doc: RetorikaDocument): boolean {
  return doc.pages.some((page) => page.sections.some((section) => section.layout !== null));
}

/**
 * The fine grid a hand-designed section is drawn on (ADR 0050), emitted only when the document has
 * one — a site that never escalated a section publishes exactly the bytes it always did, which is
 * what keeps seventeen of the nineteen golden files still.
 *
 * - **107 tracks and no column gap**: ninety-six units of `minmax(0, 1fr)` with the eleven gutters
 *   as `var(--space-md)` tracks between the groups of eight, so the catalog's twelve bands and its
 *   gutters are kept to the pixel and a free section lines up with the catalog's beside it.
 *   `fineTemplateColumns` is the one place the list is written.
 * - **Rows of `ROW_STEP_PX`** (`minmax(8px, auto)`): a row with content grows to it, an empty one is
 *   eight pixels, and a drop thirty pixels lower is four rows lower — the same on the published
 *   page as in the editor, because a pixel is a pixel where a fraction of the width is not.
 * - **`row-gap: 0`**, since the rows *are* the vertical unit and a gap would make it 8 + gap.
 * - **`align-items: start`** instead of the shared `center`: with eight-pixel rows an element's
 *   top is where its row starts, which is what «it stays where you let go of it» means. This is
 *   the one visible change for a section stored before 1.12.0 and migration 0013 names it.
 *
 * **On mobile the patch of rule 7 applies and the fine grid does not**: the shared block already
 * puts every child on `grid-column: 1 / -1` and `grid-row: auto`, and this gives back the one
 * column, the theme's row gap and content-sized rows — otherwise the desktop's empty eight-pixel
 * rows would open holes down the single column.
 */
function fineGridCss(doc: RetorikaDocument): string[] {
  if (!hasFreeSection(doc)) return [];
  return [
    `.rb-section.rb-free { grid-template-columns: ${fineTemplateColumns()};`,
    `  column-gap: 0; row-gap: 0; grid-auto-rows: minmax(${ROW_STEP_PX}px, auto);`,
    "  align-items: start; }",
    "@media (max-width: 720px) {",
    "  .rb-section.rb-free { grid-template-columns: 1fr; row-gap: var(--space-md);",
    "    grid-auto-rows: auto; }",
    "}",
    "",
  ];
}

/**
 * Document rule 6, finally emitted: an element's own style.
 *
 * `ContentElement.style` has been in the schema since phase 0 and **this is the first code that
 * reads it**. Sprint 9 day 2 closed its vocabulary; this is the half that reaches a published page,
 * and it is the obligation `docs/tasks/theme-css-values.md` left by name for «the task that starts
 * emitting them».
 *
 * **A reference becomes `var(--token)`, and that is not an implementation detail — it is what makes
 * rule 6 true.** «Cambiar la paleta sigue funcionando en toda la web, incluidas las secciones
 * diseñadas a mano»: the custom property does that work, so an element that references
 * `color.primary` follows the palette forever. An exact value is emitted literally and does not,
 * which is precisely what «excepción» means.
 *
 * **A rule block in the stylesheet, never an inline `style` attribute**, for three reasons that are
 * all visible in this file:
 *
 * - The `grid-column: 1 / -1 !important` in the shared mobile block exists *because*
 *   `placementStyle` writes the grid inline. Inline style beats every selector, so each future
 *   override would have to answer with another `!important`, and `breakpointCss` earned the right
 *   to say it carries none.
 * - `attributesToString` sorts attributes, so a new `style` attribute rewrites the middle of an
 *   existing golden line. A rule block adds contiguous lines at the end. One diff is read, the
 *   other is skimmed.
 * - `build.ts:303` is then not touched at all, and the placement path stays exactly as the golden
 *   corpus recorded it.
 *
 * **The selector carries three attributes, and the third is load-bearing.**
 * `[data-section=…] [data-id=…][data-role]` is (0,3,0). With two it would be (0,2,0), and this
 * stylesheet has rules at **(0,2,1)** — `.rb-section p.rb-subtitle` and
 * `.rb-section a:not([role=button])`, where `:not()` takes its argument's specificity. A colour set
 * on the cover's tagline or on any plain link would have lost to them and **done nothing, in
 * silence**. `data-role` is already emitted on every element (`elementNode`), so the third
 * attribute costs nothing and lifts the rule above everything in the file without one `!important`.
 */
function elementStyleCss(doc: RetorikaDocument): string[] {
  const rules: string[] = [];
  const phoneCaps: string[] = [];
  // Read only when an exact letter is there to be compared with it, so a document with none never
  // asks `tokenPx` about a theme it has no reason to judge.
  let headingPx: number | undefined;

  const walk = (sectionId: string, elements: readonly ContentElement[]): void => {
    for (const el of elements) {
      // A hidden element is not rendered at all, so a rule for it would match nothing and only
      // weigh the page down — the same reason `listDeadDestinations` ignores one.
      if (!el.hidden && el.style) {
        // `styleDeclarations` keeps the boundary check `theme-css-values.md` reserved for this day:
        // since sprint 9 day 2 the schema admits only a hex triple or a plain length, so it can no
        // longer fire for a document that parsed — which is the right relationship between a gate
        // and a guard, not a reason to drop the guard.
        const declarations = styleDeclarations(el.style, el.id);
        const selector =
          `[data-section="${cssAttributeValue(sectionId)}"] ` +
          `[data-id="${cssAttributeValue(el.id)}"][data-role]`;
        if (declarations.length > 0) {
          rules.push(`  ${selector} { ${declarations.join("; ")}; }`);
        }
        const fontSize = el.style.fontSize;
        if (fontSize && "exact" in fontSize) {
          headingPx ??= tokenPx(doc.theme["size.heading"]);
          if (tokenPx(fontSize.exact) > headingPx) {
            phoneCaps.push(`  ${selector} { font-size: var(--size-heading); }`);
          }
        }
      }
      for (const item of el.items ?? []) walk(sectionId, item.elements);
    }
  };

  for (const page of doc.pages) {
    for (const section of page.sections) walk(section.id, section.content);
  }

  if (rules.length === 0) return [];
  return [
    "/* rule 6: an element's own style */",
    ...rules,
    "",
    // **An exact letter larger than the theme's heading comes down to the heading on a phone**
    // (ADR 0083, sprint 41 día 1a). The size tokens are flat rem and an exact length is written as
    // it is, so nothing else in this stylesheet would ever make a 96 px headline smaller on a 390
    // phone, where it measured four lines, 441 px and a word broken in two. The same selector, in
    // a query after the rules it patches: a media query adds no specificity, so source order is
    // what wins — no `!important`, as the block above promises. The heading and not a fraction of
    // the exact value: the heading is the largest letter the system draws at every width, and it
    // is the brand name's own answer to the same phone (`brandSizeToken`). Equal to the heading is
    // not above it, and a letter below it is the owner's to keep. Only for the documents that carry
    // one, so every other site publishes exactly the bytes it did.
    ...(phoneCaps.length === 0
      ? []
      : [
          "/* rule 6 on a phone: an exact letter above the heading comes down to it */",
          "@media (max-width: 720px) {",
          ...phoneCaps,
          "}",
          "",
        ]),
  ];
}

/**
 * **A section with a stack of its own is its own stacking context** (ADR 0085, sprint 41 día 7,
 * David's adjustment 1): «ningún elemento traído al frente se pinta sobre la barra fija, sobre la
 * hoja del menú del móvil ni fuera de su sección». `isolation: isolate` with no `z-index` keeps the
 * section at the page's own level, under the header's 2, whatever numbers its elements carry; a
 * section with a background with motifs is isolated already (ADR 0081) and its veil stays under
 * everything placed. Emitted only for a document with such a section.
 */
function layeredCss(doc: RetorikaDocument): string[] {
  const any = doc.pages.some((page) => page.sections.some((section) => isLayered(section)));
  if (!any) return [];
  return [
    "/* a section with a stack of its own (ADR 0085) */",
    ".rb-section.rb-layered { isolation: isolate; }",
    "",
  ];
}

/** The narrowest and the widest a shaped photograph is drawn on a phone (ADR 0084): a tall strip at
 * the phone's full width would be three screens of one picture, and a thin band would be a line. */
const PHONE_RATIO_MIN = { width: 3, height: 4 };
const PHONE_RATIO_MAX = { width: 3, height: 1 };

/**
 * **A photograph's shape and the point its crop keeps** (ADR 0084, sprint 41 día 4).
 *
 * Two facts the document stores and this stylesheet draws, per photograph and only where they are:
 *
 * - a placement's `ratio` — the shape given by hand in a hand-designed section — becomes
 *   `aspect-ratio: W / H; object-fit: cover`, so the photograph keeps that shape at every width,
 *   cropped rather than squashed, where `.rb-section img` would otherwise hand it its own;
 * - an image's `focus` becomes `object-position: X% Y%`, which is what decides what a cropped
 *   photograph shows — the shaped one, and the ones the catalog already crops (the cover's 4:3,
 *   a gallery's 4:3, a team's square), where `object-position: center` was the only answer.
 *
 * The same `(0,3,0)` selector as rule 6's own block, which outranks the catalog's `(0,2,1)` crops
 * (`.rb-cover.rb-image-background img`, `.rb-gallery .rb-item img`) without one `!important`, and
 * none of the three properties is `width`, `display` or `order`: «Foto menor» still narrows a shaped
 * photograph on a phone, and its height follows. **On a phone a shape outside 3:4 – 3:1 is drawn at
 * the nearer limit**, in a query after the rule it patches. A hidden photograph draws nothing and
 * gets no rule; a document with neither fact publishes exactly the bytes it did.
 */
/**
 * **A service's photograph and a dish's** (sprint 44 día 9, ADR 0093): the optional `photo` of a
 * «Servicios» card and of a «Precios» line.
 *
 * - **A service**: above its name, at 4:3 cropped — the gallery's ratio and the gallery's reason, a
 *   row of cards of even height whatever the phone shot.
 * - **A dish**: to the left of its line, a small square, the name, the description and the price in
 *   the column beside it — a carta is read down a column of lines (`.rb-prices .rb-list` is one
 *   across), and a picture above each line would make every line as tall as a card. `:has(> img)`, so
 *   a line without one keeps the flex column every line has always had.
 *
 * **Only for a document whose «Servicios» or «Precios» cards carry a photograph** — loose, or the
 * bound template's leaf — so every other site publishes exactly the bytes it did: the rules would
 * match nothing there, and the corpus's 33 stylesheets stay identical.
 */
function cardPhotoCss(doc: RetorikaDocument): string[] {
  const carries = (catalogId: string) =>
    doc.pages.some((page) =>
      page.sections.some(
        (section) =>
          section.preset.catalogId === catalogId &&
          section.content.some((el) =>
            (el.items ?? []).some((item) => item.elements.some((child) => child.role === "image")),
          ),
      ),
    );
  return [
    ...(carries(SERVICES_ID)
      ? [".rb-services .rb-item img { aspect-ratio: 4 / 3; object-fit: cover; }"]
      : []),
    ...(carries(PRICES_ID)
      ? [
          ".rb-prices .rb-item:has(> img) { display: grid; grid-template-columns: 5rem 1fr;",
          "  column-gap: var(--space-sm); row-gap: var(--space-xs); align-content: start; }",
          ".rb-prices .rb-item > img { grid-row: 1 / span 3; aspect-ratio: 1 / 1; object-fit: cover; }",
        ]
      : []),
  ];
}

function photoShapeCss(doc: RetorikaDocument): string[] {
  const rules: string[] = [];
  const phone: string[] = [];

  const walk = (
    sectionId: string,
    elements: readonly ContentElement[],
    shapes: ReadonlyMap<string, { readonly width: number; readonly height: number }>,
  ): void => {
    for (const el of elements) {
      if (!el.hidden && el.value?.kind === "image") {
        const ratio = shapes.get(el.id);
        // A bound photograph draws its entry's point, inline on each card (ADR 0093 §4): the
        // template's own is never drawn, and a rule keyed by its id would reach every card at once.
        const focus = el.binding?.field !== undefined ? undefined : el.value.focus;
        const declarations = [
          ...(ratio ? [`aspect-ratio: ${ratio.width} / ${ratio.height}`, "object-fit: cover"] : []),
          ...(focus ? [`object-position: ${focus.x}% ${focus.y}%`] : []),
        ];
        if (declarations.length > 0) {
          const selector =
            `[data-section="${cssAttributeValue(sectionId)}"] ` +
            `[data-id="${cssAttributeValue(el.id)}"][data-role]`;
          rules.push(`  ${selector} { ${declarations.join("; ")}; }`);
          if (ratio) {
            const wide =
              ratio.width * PHONE_RATIO_MAX.height > PHONE_RATIO_MAX.width * ratio.height;
            const tall =
              ratio.width * PHONE_RATIO_MIN.height < PHONE_RATIO_MIN.width * ratio.height;
            const limit = wide ? PHONE_RATIO_MAX : tall ? PHONE_RATIO_MIN : null;
            if (limit)
              phone.push(`  ${selector} { aspect-ratio: ${limit.width} / ${limit.height}; }`);
          }
        }
      }
      for (const item of el.items ?? []) walk(sectionId, item.elements, shapes);
    }
  };

  for (const page of doc.pages) {
    for (const section of page.sections) {
      const shapes = new Map(
        (section.layout?.placements ?? []).flatMap((placement) =>
          placement.ratio ? [[placement.elementId, placement.ratio] as const] : [],
        ),
      );
      walk(section.id, section.content, shapes);
    }
  }

  if (rules.length === 0) return [];
  return [
    "/* a photograph's shape and the point its crop keeps (ADR 0084) */",
    ...rules,
    "",
    ...(phone.length === 0
      ? []
      : [
          "/* on a phone, a shape between 3:4 and 3:1 */",
          "@media (max-width: 720px) {",
          ...phone,
          "}",
          "",
        ]),
  ];
}

/**
 * **The page's own motion** (ADR 0062, sprint 32 día 2): a closed vocabulary, with no byte of script.
 *
 * - **The motor's numbers** — one curve, two durations — on `html`, for every site, with or without a
 *   header: the bar's transitions (`header.ts`) and everything below read them. Outside the media
 *   block because they are numbers, not movement. They are the renderer's constants, like
 *   `--rb-header-h`, and not tokens of the document: rule 6 is about what the owner chooses.
 * - **A section comes in as the visitor scrolls to it**: each child of a section after the first
 *   fades up 16 px on its own view timeline, so the stagger is the grid's own order and costs no
 *   `nth-child`. The range is a **length** (David's adjustment 3): every child has finished coming in
 *   160 px after it shows, however tall it is — a gallery taller than the window would have stayed
 *   half-faded with its top in view on a percentage. `backwards`, never `both`: the base is visible,
 *   and past the range the child is its ordinary self, which is what lets a hover transition act on it
 *   (sprint 22's trap). Only `opacity` and `translateY`: the overflow walk sees nothing on X. The
 *   longhands come **after** the shorthand (adjustment 6): `animation` resets `animation-timeline` and
 *   `animation-range` to their initial values when it comes later. Inside `@supports`: a browser
 *   without scroll-driven animations (Firefox, measured on día 6) moves nothing and shows everything.
 * - **The cover's entrance**: its headline, line and button rise in once, 80 ms apart. **Never the
 *   photograph and never `.rb-panel`** (decision 5 of the plan): the photograph is the LCP element in
 *   every composition, and an element at opacity 0 is not painted for LCP.
 * - **Between pages**, the document fades and the bar stays (`@view-transition`, Chromium and Safari;
 *   Firefox navigates as always). From `file://`, measured on día 6 with the extracted ZIP: Chromium
 *   153 and Chrome 156 transition, WebKit 26.6 does not. Inside the media block,
 *   which is where Chrome's own guidance puts it. The bar is named so the browser keeps it still while
 *   the rest crosses over. Measured with a rail on día 2: see the note in ADR 0062 if the name moved.
 * - **A button lifts** under a pointer that can hover, as the bar's does (ADR 0063).
 *
 * Every `animation` and `transition` of it is inside `prefers-reduced-motion: no-preference`;
 * `motion.test.ts` walks the whole sheet, longhands included, to hold it.
 *
 * **For the published page only** (`target`, ADR 0063 §2's rule): the canvas measures and drags what
 * it draws, and an animation in flight owns `transform` and `opacity` — David's adjustment 2 of
 * sprint 32. The canvas's own sheet (`Editor.tsx`) refuses any section animation as well, so a rule
 * that reaches the frame by another road is flattened there too. The two sheets differ in this block
 * and in the header's anchored indicator, and in nothing else.
 */
function motionCss(doc: RetorikaDocument, target: "html" | "dom"): string[] {
  const numbers =
    "html { --rb-ease: cubic-bezier(0.2, 0, 0, 1); --rb-fast: 200ms; --rb-base: 400ms; }";
  if (target === "dom") return [numbers, ""];
  return [
    numbers,
    "@keyframes rb-rise { from { opacity: 0; transform: translateY(16px); } }",
    // **The reveal rises and never fades** (sprint 32 día 4, decided by David's delegation, ADR 0062's
    // note). A scroll-driven fade leaves whatever straddles the bottom edge of the first screen at
    // load half-faded *at rest*, until the visitor scrolls: washed-out words at the foot of every
    // site's first screen, which axe also reads as a failed contrast (Lighthouse 96 on día 3). No
    // fade can be made safe by construction — the opacity at which every proved pair on the surface
    // still clears AA is 0.98 in `neutral` — so the words keep their full contrast at every scroll
    // and only their place moves: 16 px up, over the 160 px of their entry.
    "@keyframes rb-reveal { from { transform: translateY(16px); } }",
    "@media (prefers-reduced-motion: no-preference) {",
    "  @supports (animation-timeline: view()) {",
    // `overflow-anchor: none` on what rises: an element whose transform follows the scroll must not
    // be the browser's scroll anchor, or the browser reads its own animation as the page moving and
    // adjusts the scroll by it — measured on día 2 as `scrollTo(0, 400)` landing at 399 while the
    // bar condensed above it (the −400 of ADR 0063 §3, which had held on día 1 before anything rose).
    // **No fill** (`none`, not `backwards`): outside its range a child is its ordinary self, and a
    // child below the fold waits in its own place rather than 16 px lower.
    "    main > .rb-section:not(:first-child) > * { animation: rb-reveal linear none;",
    "      animation-timeline: view(); animation-range: entry 0% entry 160px;",
    "      overflow-anchor: none; }",
    "  }",
    // The delay rides a custom property: a plain `animation-delay` on `p` lost to the shorthand
    // above, which weighs more (`:is()` takes its heaviest argument) and resets the delay to 0 —
    // measured as `[0]` where 80 was expected, the first time this ran in a browser.
    "  main > .rb-cover:first-child > :is(h1, p, a[role=button]) {",
    "    animation: rb-rise var(--rb-base) var(--rb-ease) backwards;",
    "    animation-delay: var(--rb-delay, 0ms); overflow-anchor: none; }",
    "  main > .rb-cover:first-child > p { --rb-delay: 80ms; }",
    "  main > .rb-cover:first-child > a[role=button] { --rb-delay: 160ms; }",
    "  @view-transition { navigation: auto; }",
    // The bar is named only where one is drawn: a one-page site under the threshold carries no
    // header rule at all (`header.test.ts`).
    ...(headerDrawn(doc) ? ["  .rb-header { view-transition-name: rb-header; }"] : []),
    "  ::view-transition-old(root), ::view-transition-new(root) { animation-duration: var(--rb-fast); }",
    "  .rb-section [role=button] { transition: transform var(--rb-fast) var(--rb-ease),",
    "    box-shadow var(--rb-fast) var(--rb-ease); }",
    "}",
    "@media (hover: hover) {",
    "  .rb-section [role=button]:hover { transform: translateY(-1px); box-shadow: 0 8px 24px -16px var(--color-ink); }",
    "}",
    "",
  ];
}

/**
 * `target` is the one thing the stylesheet differs in between the published page and the canvas:
 * the header's anchor-positioned indicator travels only with `"html"` (`headerCss`, ADR 0063).
 * Explicit, not defaulted: a caller that forgets says which page it is drawing, rather than getting
 * one of the two silently.
 */
export function buildCss(doc: RetorikaDocument, target: "html" | "dom"): string {
  const fill = fillVars(doc.theme);
  // The nineteen every theme has, then the fill pair **only when the theme carries it** (ADR 0074):
  // appended rather than sorted in, so a theme without one emits exactly the block it always did.
  const fillPair = FILL_KEYS.flatMap((key) => {
    const value = doc.theme[key];
    return value === undefined ? [] : [[key, value] as const];
  });
  const variables = [...SORTED_TOKEN_KEYS.map((key) => [key, doc.theme[key]] as const), ...fillPair]
    .map(([key, value]) => `  ${tokenToCssVariable(key)}: ${cssThemeValue(key, value)};`)
    .join("\n");

  return [
    ":root {",
    variables,
    "}",
    "",
    // The faces this document's theme asks for, before anything that uses them. `[]` for a document
    // that names none, which is every site on `editorial-serif` — and those publish exactly the bytes
    // they always did.
    //
    // **Connected a day later than it was written, and the delay was the point.** Wired before the
    // publisher could put the files in the ZIP, it made five critical flows fail on "every byte the
    // page needed was actually inside the ZIP" — the assertion that holds ADR 0001 up. The rules and
    // the bytes go live together or not at all.
    ...fontFaceCss(doc),
    "* { box-sizing: border-box; }",
    "body { margin: 0; font-family: var(--font-body); color: var(--color-ink);",
    "  background: var(--color-surface); }",
    // **The measure and the rhythm** (ADR 0064, sprint 32 día 3). `--rb-measure` is the widest a
    // section's content gets: a constant of the motor, like `--rb-header-h`, not a token of the
    // document. It is had by padding, never by `max-width`: the section's background stays edge to
    // edge and only its content centres, and **at 1280 nothing moves** — `max(48px, (1280 − 1200) / 2)`
    // is the 48 the scale already gave, so the canvas, the golden geometry and the overflow walk at
    // 1280 measure what they measured; the padding grows from 1296 up. A percentage of padding is a
    // percentage of the containing block, `<main>`, which a rail already narrows (ADR 0060): the
    // measure centres in what is left. The fine grid of a hand-designed section (ADR 0050) is laid
    // inside the padding and keeps every placement. Vertically, a section breathes: one and a half
    // times the scale's largest space, 72 px by default, where it was 48. The phone's own block
    // below resets both with its shorthand and is unchanged.
    "html { --rb-measure: 1200px; }",
    ".rb-section { display: grid; grid-template-columns: repeat(12, 1fr);",
    "  gap: var(--space-md); align-items: center;",
    "  padding: calc(1.5 * var(--space-xl)) max(var(--space-xl), calc((100% - var(--rb-measure)) / 2)); }",
    // Photographs a step rounder than the cards around them (ADR 0064): the scale's large radius,
    // which the cover's panel has always had.
    ".rb-section img { width: 100%; height: auto; border-radius: var(--radius-lg); }",
    // No text overflows its own box. A word longer than its column ("Electrodomésticos" in a
    // narrow title column) used to run past it into the next element. overflow-wrap:
    // break-word is the guarantee: it acts only when a word cannot fit, and needs no
    // dictionary. hyphens: auto on headings adds a hyphen where the browser has a Spanish
    // dictionary (the page declares lang="es"); -webkit- because Safari needs the prefix.
    ".rb-section :is(h1, h2, h3, h4, h5, h6, p, a) { overflow-wrap: break-word; }",
    ".rb-section :is(h1, h2, h3, h4, h5, h6, p.rb-subtitle) { -webkit-hyphens: auto;",
    "  hyphens: auto; }",
    // Headings set close and balanced (ADR 0064): a number for the line, never `normal`, so a
    // heading has its height before the site's letter arrives (the bar's lesson of sprint 30 día 7,
    // applied to the page); a hair of negative tracking at display sizes; and lines of even length
    // where the browser can (`text-wrap: balance` is ignored where it is not known).
    ".rb-section h1 { font-family: var(--font-heading); font-size: var(--size-heading);",
    "  color: var(--color-primary); margin: 0; line-height: 1.15; letter-spacing: -0.01em;",
    "  text-wrap: balance; }",
    ".rb-section h2 { font-family: var(--font-heading); font-size: var(--size-subheading);",
    "  color: var(--color-secondary); margin: 0; line-height: 1.15; letter-spacing: -0.01em;",
    "  text-wrap: balance; }",
    // The cover's tagline, which stopped being an h2 (#19) and must not start looking like body
    // copy for it. Same four declarations the h2 rule gives, and qualified with the tag so it
    // outranks `.rb-section p` below — a bare `.rb-subtitle` would lose to it on specificity and
    // the tagline would quietly render at body size in muted grey.
    ".rb-section p.rb-subtitle { font-family: var(--font-heading);",
    "  font-size: var(--size-subheading); color: var(--color-secondary); margin: 0; }",
    // Lists (the cards of "Qué hago", and every later list section). The card title is an
    // h3 in ink and its description a p in muted: both pairs the tokens already guarantee
    // against color.surface. The cards flow by auto-fit, so a composition only decides where
    // the list sits; min(100%, 16rem) means a card never demands more than the list's width,
    // which is one card per row at 320 and no overflow below it. The top border is
    // decorative, so text contrast does not apply to it.
    ".rb-section h3 { font-family: var(--font-heading); font-size: var(--size-body);",
    "  color: var(--color-ink); margin: 0; }",
    ".rb-list { display: grid; gap: var(--space-md); margin: 0; padding: 0; list-style: none;",
    "  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); }",
    ".rb-item { display: flex; flex-direction: column; gap: var(--space-xs);",
    "  padding-top: var(--space-sm); border-top: 1px solid var(--color-muted); }",
    // A price list is a list, and the card grid above is not one. Everything else that holds a
    // list holds cards — services, opinions — and reads correctly three abreast; a carta read
    // three abreast is a pricing table for a software plan, not a menu. Found by building a real
    // one: twelve dishes came out in four rows of three, which nobody would read top to bottom.
    // One rule rather than a second list drawing, because the only thing that differs is how many
    // across.
    ".rb-prices .rb-list { grid-template-columns: 1fr; gap: var(--space-sm); }",
    // A gallery is the one list whose items are pictures, and `.rb-section img` alone —
    // width 100%, height auto — gives every card the height of whatever photo it holds. Four
    // photographs an owner took on a phone, some upright and some sideways, then come out as four
    // cards of four different heights with the captions at four different levels, which reads as a
    // broken page rather than as a gallery. A declared ratio with `object-fit: cover` makes the row
    // even and crops rather than squashes; 4/3 because it is the ratio a phone camera shoots in, so
    // the common photo is cropped least. One rule, like `.rb-prices` above, because the generic card
    // grid is right about everything else.
    ".rb-gallery .rb-item img { aspect-ratio: 4 / 3; object-fit: cover; }",
    // Equipo's photographs are faces, not work — a phone photo of a person taken upright and one
    // taken across a counter should not sit in the same row at two different heights the way an
    // uncropped gallery would leave them. A square crop is the one ratio that treats a portrait
    // shot and a landscape shot the same, which is the point for a row of headshots in a way it
    // is not for `.rb-gallery` above, where 4/3 was chosen to match what a phone shoots in.
    ".rb-team .rb-item img { aspect-ratio: 1 / 1; object-fit: cover; }",
    // The carta's photographs, only for a document whose «Servicios» or «Precios» cards carry one.
    ...cardPhotoCss(doc),
    // The cover photograph, which until 8 October 2026 decided how tall the cover was. `.rb-section
    // img` alone — width 100%, height auto — hands the section whatever shape the photograph has,
    // and the cover is the one section where that is unbounded: its image spans six columns beside
    // the words, or all twelve beneath them. Measured in Chromium at a 1440px window:
    //
    //   source          image box        cover section
    //   1024×1024       1344×1344        1440px   ← the sample bank's own squares
    //   1536×2048 (3:4) 1344×1792        1888px   ← a photo off a phone, held upright
    //   1170×2532       1344×2909        3005px   ← a photo off a newer phone
    //
    // Three screens of cover on a 900px window, from a photograph an owner was right to upload.
    // The same fix the two rules above already make, for the same reason, applied where the
    // consequence is largest.
    //
    // **Two ratios, because the two jobs measured differently.** Beside the words the text column
    // is 545px tall at that width, and 4/3 puts the photograph at 498px — level with it, and the
    // ratio a phone shoots in, so the common photo is cropped least (`.rb-gallery` chose it for
    // that reason). Full width, 3/2 puts it at 896px, which is one screen; 4/3 there would be
    // 1008px and over the fold again.
    //
    // `object-position: center` is written rather than left to the default. Once a photograph is
    // cropped, that declaration is what decides which part of it survives, and a decision about
    // what the owner sees should be in the stylesheet where it can be read and changed — not
    // implied by an omission. Which part they *want* kept is a question this cannot answer; see
    // `docs/tasks/backlog.md`.
    ".rb-cover img { aspect-ratio: 4 / 3; object-fit: cover; object-position: center; }",
    ".rb-cover.rb-image-background img { aspect-ratio: 3 / 2; }",
    // **Reading text at 1.6** (ADR 0064), a number where it was `normal`: the backlog's open row of
    // the text's CLS (0.009, sprint 30) asked for a design decision, and this is it. `normal` takes
    // each letter's own ascent and descent, so a paragraph changed height when the site's letter
    // arrived; a number is the same height in either. And 1.6 is what a paragraph of a site of 2026
    // reads at. **It moves a hand-designed section** (David's adjustment 5): a paragraph grows from
    // about 1.25 to 1.6 a line and pushes what is under it, so a composition placed by hand drifts
    // down; ADR 0064 names it and the fixtures that have one were looked at in a browser.
    ".rb-section p { font-size: var(--size-body); color: var(--color-muted); margin: 0;",
    "  line-height: 1.6; }",
    // Plain links (PR #6, finding 3): color.primary, which every palette guarantees against
    // color.surface, and underlined so they never rely on colour alone. The :not keeps this
    // rule and the button rule from ever matching the same element. No outline, :focus,
    // :hover or :visited: the browser's focus ring stays, and there is one link colour.
    ".rb-section a:not([role=button]) { color: var(--color-primary); text-decoration: underline; }",
    // The site's one idea of a button (ADR 0063, ADR 0064): the pill the bar's button is, in the
    // heading letter, bold.
    ".rb-section [role=button] { display: inline-block; padding: var(--space-sm) var(--space-lg);",
    `  background: ${fill.fill}; color: ${fill.ink}; font-family: var(--font-heading);`,
    "  font-weight: 700; border-radius: 999px; text-decoration: none; }",
    // The panel under text that overlaps an image (panelArea): the image keeps z-index auto
    // and paints first, the panel over it, the text over the panel. Grid items honour
    // z-index without position. align-self: stretch because .rb-section centres its items,
    // which would leave an empty panel with no height. pointer-events: none so a click on
    // the photo reaches the image, not a box nobody can select.
    // The panel is a card on the photograph (ADR 0064): a little further out from the words it holds
    // and lifted off the picture by a soft shadow of the ink. Still `color.surface`, still the reason
    // the words over a photograph have a contrast anyone can guarantee.
    ".rb-panel { align-self: stretch; margin: calc(-1.5 * var(--space-md)); z-index: 1;",
    "  background: var(--color-surface); border-radius: var(--radius-lg); pointer-events: none;",
    "  box-shadow: 0 24px 48px -24px color-mix(in srgb, var(--color-ink) 40%, transparent); }",
    ".rb-panel ~ :not(img) { z-index: 2; }",
    "",
    // The época's shapes and ornaments (ADR 0094, día 8), right after the rules they reshape and before
    // every rule an owner wrote on one element: `[]` for a document that wears none.
    ...epochCss(doc),
    ...motionCss(doc, target),
    // The header (ADR 0057; `header.ts`): the brand, the two menus and the button, with the strip's
    // own rules that used to sit here. Only for a site that draws one — the eighteen corpus sites
    // without a menu stop carrying rules for a strip they never drew.
    ...headerCss(doc, target),
    // Below 320px is where the dossier's pre-publish check looks for overflow, so the
    // grid collapses before it can happen rather than being patched afterwards.
    //
    // The automatic mobile derivation (document rule 7; PR #6, finding 1): one column, one
    // element per row. Resetting only the column left each element's inline grid-row in
    // place, so elements that sat side by side landed in the same cell — the photo over the
    // headline, the link over the button. grid-row: auto lets the grid place each child on
    // its own row. The photo goes first (order: -1; option A, approved). And the panel is
    // hidden: with the photo on its own row nothing overlaps it, and the text sits on the
    // page's background, which is color.surface like the panel.
    "@media (max-width: 720px) {",
    "  .rb-section { grid-template-columns: 1fr; padding: var(--space-lg); }",
    "  .rb-section > * { grid-column: 1 / -1 !important; grid-row: auto !important; }",
    "  .rb-section > img { order: -1; }",
    "  .rb-panel { display: none; }",
    "}",
    "",
    // The header below 720px, in its own query after the shared one — wide first and narrow in the
    // query, matching how every other rule in this stylesheet is written: the desktop shape is the
    // default and 720px patches it (document rule 7). See `headerMobileCss` for what alternates.
    ...headerMobileCss(doc),
    // Rule 6's per-element style, and then rule 7's per-element patches — both only for the
    // documents that carry any, so a site that uses neither publishes exactly the bytes it always
    // did. Style before patches because it applies at every width and the patches are the mobile
    // override; source order settles nothing here, since the selectors already decide, but a
    // stylesheet should read in the order somebody would explain it.
    ...fineGridCss(doc),
    ...layeredCss(doc),
    ...elementStyleCss(doc),
    ...photoShapeCss(doc),
    ...breakpointCss(doc),
    // A background with motifs under a section or the site, with its veil (ADR 0081). Last, so its
    // own phone rule follows the shared one; `[]` for every document without one, which is every
    // document before 1.22.0 — those publish exactly the bytes they always did.
    ...backgroundCss(doc),
  ].join("\n");
}

/** What a stylesheet may carry inside `url("…")`: a bundle name, a bare file name, or the preview's
 * object URL — nothing that could close the quotes or the `url()`, and nothing `safeUrl` refuses. */
const CSS_URL_SAFE = /^[A-Za-z0-9:/._%-]+$/;

function cssUrl(src: string): string {
  if (safeUrl(src) !== src || !CSS_URL_SAFE.test(src)) {
    throw new Error(`backgroundCss: "${src}" is not a name this stylesheet can carry`);
  }
  return `url("${src}")`;
}

/**
 * **A background with motifs, and the veil over it** (ADR 0081, sprint 40 día 5).
 *
 * The picture goes under the box — `body` for the site, the section's own for a section — and a
 * `::before` lies over it and under every word: `color.surface` at the opacity `veilFor` derives
 * from the picture's extremes **when the page is drawn**, so a palette change is a new veil and the
 * document stores no number. `isolation: isolate` with `z-index: -1` is what puts the veil above the
 * box's own background and below everything in it, the header and its glass included: the fixed
 * bar composes over the veiled motif, which the tokens' proof holds readable.
 *
 * `html` takes the surface where the site has a picture, so `body`'s does not propagate to the
 * canvas — propagated, `cover` would size against the root and stretch the picture down the whole
 * document, and the veil, a child of `body`, could not cover what the canvas paints.
 *
 * Two ways to paint and no third (David's answer): `tile` at the picture's own size, half of it on
 * a phone (rule 7's derivation, in this sheet's own `@media` after the shared one); `cover` filling
 * the box, centred. Never `fixed`: iOS Safari ignores it, and it is a movement tied to scrolling.
 */
function backgroundCss(doc: RetorikaDocument): string[] {
  const rules: string[] = [];
  const mobile: string[] = [];
  // On a site that wears an época its ornaments lie on the veil too, held at 3:1 (ADR 0094, día 8).
  const ornament = ornamentColour(doc.theme, doc.epoch);
  const colours: VeilColours = {
    "color.surface": doc.theme["color.surface"],
    "color.ink": doc.theme["color.ink"],
    "color.primary": doc.theme["color.primary"],
    "color.secondary": doc.theme["color.secondary"],
    "color.muted": doc.theme["color.muted"],
    ...(ornament === undefined ? {} : { ornament }),
  };
  const paint = (selector: string, background: Background) => {
    const alpha = veilFor(colours, background.extremes);
    const tile = background.paint === "tile";
    rules.push(
      `${selector} { position: relative; isolation: isolate;`,
      `  background-image: ${cssUrl(background.src)};`,
      tile
        ? `  background-size: ${background.width}px ${background.height}px; background-repeat: repeat;`
        : "  background-size: cover; background-repeat: no-repeat;",
      `  background-position: ${tile ? "center top" : "center"}; }`,
      `${selector}::before { content: ""; position: absolute; inset: 0; z-index: -1;`,
      "  pointer-events: none;",
      `  background: color-mix(in srgb, var(--color-surface) ${alpha}%, transparent); }`,
    );
    if (tile) {
      mobile.push(
        `  ${selector} { background-size: ${background.width / 2}px ${background.height / 2}px; }`,
      );
    }
  };
  if (doc.background) {
    rules.push("html { background: var(--color-surface); }");
    paint("body", doc.background);
  }
  for (const page of doc.pages) {
    for (const section of page.sections) {
      if (section.background) {
        paint(`[data-section="${cssAttributeValue(section.id)}"]`, section.background);
      }
    }
  }
  if (rules.length === 0) return [];
  return [
    "",
    ...rules,
    ...(mobile.length === 0 ? [] : ["@media (max-width: 720px) {", ...mobile, "}"]),
    "",
  ];
}
