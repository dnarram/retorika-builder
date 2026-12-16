import { z } from "zod";
import { backgroundSchema } from "./background.ts";
import { epochSchema } from "./epochs.ts";
import { siteFilesSchema } from "./files.ts";
import { ownFontsSchema } from "./fonts.ts";
import { headerSchema, menuLabelSchema } from "./header.ts";
import { type MarkRun, marksSchema, markTextIssue } from "./marks.ts";
import { roleSchema } from "./roles.ts";
import { siteUrlIssue } from "./siteUrl.ts";
import { SLUG_PATTERN } from "./slug.ts";
import {
  type ElementStyle,
  elementStyleSchema,
  paletteOriginSchema,
  themeSchema,
} from "./tokens.ts";

/**
 * Semver rather than an integer so the asymmetry of ADR 0004 is expressible: adding a
 * role or a token is additive and bumps the minor; removing or renaming one breaks and
 * bumps the major.
 */
export const SCHEMA_VERSION = "1.29.0";

const idSchema = z.string().min(1).max(128);

/** Every schema here is strict: an unknown key is rejected, never quietly carried. */

// ---------------------------------------------------------------------------
// Content
// ---------------------------------------------------------------------------

/**
 * A reference from an element to a collection (ADR 0033).
 *
 * Declared from day one because the advanced dossier §11 required the document to carry collection
 * references before the interface exposed them — «Decidirlo después obliga a reescribir el editor».
 * Sprint 14 is that interface, and it cost this one widening rather than a rewrite.
 *
 * **`field` is optional, and which kind of binding this is depends on it** (ADR 0033 §3):
 *
 * - **On a `list` container**, `field` is absent: the binding says *which collection*, and the
 *   renderer draws one card per entry. A container does not show a field, so naming one would be a
 *   value nothing reads — and it was required until sprint 14, which is what made a container's
 *   binding meaningless.
 * - **On a leaf inside that list's single template item**, `field` names the field of the entry
 *   being drawn. There is no entry id here and that is not an omission: the elements inside a card
 *   are **one shared template**, which is ADR 0033 §2's load-bearing decision.
 */
export const collectionRefSchema = z.strictObject({
  collectionId: idSchema,
  field: z.string().min(1).optional(),
});
export type CollectionRef = z.infer<typeof collectionRefSchema>;

/**
 * The bounds check for marked runs, applied to every value that carries a `text`.
 *
 * **A plain text and a link both get it, and that is ADR 0027 §6 rather than an oversight.** A mark
 * is a property of the value, not of the role, so the renderer splits every text the same way and
 * there is exactly one path through the one piece of this product that escapes a string in pieces.
 * Forbidding marks on a button's label would buy a second path through that code, which is a worse
 * trade than an unused capability. The editor draws `B` and `I` only where they mean something,
 * which is an interface choice and reversible.
 */
function withinText(
  value: { text: string; marks?: MarkRun[] | undefined },
  ctx: z.RefinementCtx,
): void {
  const issue = markTextIssue(value.text, value.marks);
  if (issue) ctx.addIssue({ code: "custom", message: `Marks do not fit this text: ${issue}.` });
}

/**
 * **A new tab is for a page of somebody else's** (ADR 0089, sprint 42 día 6): `target` is accepted
 * only beside an `http(s)` href. A section of this page (`#sec`), a page of this site
 * (`./slug.html`), a call or an e-mail opened «in a new tab» is the known mistake — the visitor is
 * sent away from the site they are on, or handed an empty tab while the phone rings.
 */
export const EXTERNAL_HREF = /^https?:\/\//i;

/**
 * **And a file of the site** (ADR 0091, sprint 43 día 6): a PDF opened in the same tab replaces the
 * site with a document the visitor then has to back out of, so a link to a file may open a new tab too —
 * the one other destination that may.
 */
export const NEW_TAB_HREF = /^(?:https?:\/\/|archivo:)/i;

function newTabOnlyOutward(
  value: { href: string; target?: "blank" | undefined },
  ctx: z.RefinementCtx,
): void {
  if (value.target !== undefined && !NEW_TAB_HREF.test(value.href.trim())) {
    ctx.addIssue({
      code: "custom",
      message: `A link opens in a new tab only when it leads outside the site, not to "${value.href}".`,
    });
  }
}

/**
 * **A photograph, wherever it sits** — an element's value, and since 1.28.0 a field of a list's entry
 * (ADR 0093): one shape, so `sample`, `focus` and everything that reads them mean the same thing on both.
 */
const imageValueSchema = z.strictObject({
  kind: z.literal("image"),
  /** Relative path or URL. The publisher rewrites it; the renderer escapes it. */
  src: z.string(),
  alt: z.string(),
  /**
   * Which sample this photograph is, when it is not the owner's own (ADR 0011).
   *
   * Absent means the owner put it there. Present means nobody did: it is the catalog's grey
   * marker (`"marcador"`) or, once `packages/photobank` has images, that image's bank id. The
   * editor reads it to label the photo, to count what is still missing and to warn before a
   * download; **the renderer never emits it**, so a published page is byte for byte the same
   * with it or without it, and nothing marks a sample photo inside the downloaded site.
   *
   * A field rather than a thing deduced from `src`, because the document saying what it carries
   * is what survives a src convention changing underneath it — and because the obligation is
   * one line and enforceable: replacing the photo removes the field (`setElementImageSrc`,
   * with its own test). ADR 0011 asked for exactly this, and for the migration it costs.
   */
  sample: z.string().min(1).optional(),
  /**
   * **The point of the photograph that survives its crop** (ADR 0084, sprint 41 día 4): how far
   * across and how far down, in whole percent, the part the owner wants kept sits. Emitted as
   * `object-position`, so it decides what a cropped photograph shows — the cover's catalog ratio,
   * a gallery's 4:3 or a team's square, and a shape given by hand.
   *
   * **On the value and not on the placement**, because it is a fact about the photograph: a card's
   * photo has no placement and is cropped all the same, and a new photograph has its own middle —
   * replacing the photo removes the field, as it removes `sample` (`setElementImageSrc`).
   * **Absent is the middle**, which is what every photograph drew before 1.23.0; the verb stores
   * 50/50 as absent, so «nobody chose» and «somebody chose the middle» are the same state.
   */
  focus: z
    .strictObject({
      x: z.number().int().min(0).max(100),
      y: z.number().int().min(0).max(100),
    })
    .optional(),
});
export type ImageValue = z.infer<typeof imageValueSchema>;

const contentValueSchema = z.union([
  z
    .strictObject({
      kind: z.literal("text"),
      text: z.string(),
      /** Rule 6's neighbour: emphasis inside a text, as offsets beside it rather than markup in
       * it (ADR 0024, ADR 0027). Absent on every document written before 1.3.0. */
      marks: marksSchema.optional(),
    })
    .superRefine(withinText),
  imageValueSchema,
  z
    .strictObject({
      kind: z.literal("link"),
      text: z.string(),
      href: z.string(),
      marks: marksSchema.optional(),
      /**
       * **Opens in a new tab** (ADR 0089, sprint 42 día 6): the owner's choice, offered only for a
       * link that leads outside the site and refused anywhere else (`newTabOnlyOutward`). Absent is
       * the same tab, which is what every link drew before 1.25.0.
       */
      target: z.literal("blank").optional(),
    })
    .superRefine(withinText)
    .superRefine(newTabOnlyOutward),
  z
    .strictObject({
      kind: z.literal("map"),
      /**
       * The words of the link — «Cómo llegar». Until 1.21.0 the value also had to carry a latitude
       * and a longitude, which no question asks for: no document ever held a map.
       *
       * **Where it leads is not stored** (ADR 0080, sprint 40 día 4, David's adjustment 1): with no
       * coordinates and no `query`, the map follows the address its section shows, read when the
       * page is drawn (`mapHref`). The owner who corrects the address in «Campos» moves the map with
       * it. A copy of the address here would be two copies of one fact, drifting the first edit.
       */
      label: z.string(),
      /** A place written on purpose instead of the address — «Otro destino» in «Campos». */
      query: z.string().trim().min(1).max(300).optional(),
      /** A point, both or neither: what ADR 0004 asked for, and still drawn to OpenStreetMap. */
      latitude: z.number().min(-90).max(90).optional(),
      longitude: z.number().min(-180).max(180).optional(),
    })
    .refine((value) => (value.latitude === undefined) === (value.longitude === undefined), {
      message: "A map carries both a latitude and a longitude, or neither.",
      path: ["longitude"],
    }),
  z.strictObject({
    kind: z.literal("embed"),
    /** Never emitted unless embeds are explicitly enabled. See ADR 0004. */
    payload: z.string(),
    label: z.string(),
  }),
  z.strictObject({
    kind: z.literal("field"),
    name: z.string().min(1),
    label: z.string(),
  }),
]);
export type ContentValue = z.infer<typeof contentValueSchema>;

export interface ContentElement {
  id: string;
  role: z.infer<typeof roleSchema>;
  /** Rule 3: within a section a role hides, it is never deleted. */
  hidden: boolean;
  slot: string;
  // Written as `| undefined` because exactOptionalPropertyTypes is on and the Zod
  // schema below produces optionals that may be present-and-undefined.
  value?: ContentValue | undefined;
  /** Only meaningful for the `list` container. */
  items?: { id: string; elements: ContentElement[] }[] | undefined;
  binding?: CollectionRef | undefined;
  /** Rule 6: references to the system, and a marked exception where somebody left it. */
  style?: ElementStyle | undefined;
}

export const contentElementSchema: z.ZodType<ContentElement> = z.lazy(() =>
  z.strictObject({
    id: idSchema,
    role: roleSchema,
    hidden: z.boolean(),
    /** Which of the preset's declared slots this element fills. */
    slot: z.string().min(1),
    value: contentValueSchema.optional(),
    items: z
      .array(z.strictObject({ id: idSchema, elements: z.array(contentElementSchema) }))
      .optional(),
    binding: collectionRefSchema.optional(),
    style: elementStyleSchema.optional(),
  }),
);

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

/** The catalog's grid: the twelve columns every preset declares its slots on, and the unit the
 * mobile patch's «Foto menor» still speaks in (a fraction of twelve over a one-column page). */
export const GRID_COLUMNS = 12;

/**
 * **A hand-designed section's grid is finer** (ADR 0050): ninety-six units, eight to a catalog
 * column, so that an element dragged by hand stays within 7–10 px of where it was let go. The
 * gutters between the twelve columns are kept to the pixel and the document never names one —
 * `fineGrid.ts` translates a unit to a CSS track. `GRID_COLUMNS` stays because the catalog still
 * draws on twelve, and `escalate` converts (×8, exactly).
 */
export const FINE_COLUMNS = 96;
export const FINE_PER_COLUMN = FINE_COLUMNS / GRID_COLUMNS;
/** A free section's rows are steps of this many pixels (`grid-auto-rows: minmax(8px, auto)`), so a
 * drop thirty pixels lower is four rows lower everywhere, in the editor and on the published page.
 * A row with more content than its span grows; nothing is clipped. */
export const ROW_STEP_PX = 8;

/**
 * Rule 4: positions are relative to the section's grid, never absolute on the page. A placement
 * is a column, a span and a row on the fine grid of the section that holds it — never an `x` or a
 * `y`. The grid got finer in schema 1.12.0 (ADR 0050); it did not go away.
 * Rule 1: a placement references an element by id and never contains it.
 */
export const placementSchema = z.strictObject({
  elementId: idSchema,
  column: z.number().int().min(1).max(FINE_COLUMNS),
  columnSpan: z.number().int().min(1).max(FINE_COLUMNS),
  row: z.number().int().min(1),
  rowSpan: z.number().int().min(1),
  /**
   * **The shape a photograph was given by hand** (ADR 0084, sprint 41 día 4, David's «la foto toma
   * el alto que le des»): width to height in whole numbers, reduced. Emitted as `aspect-ratio` with
   * `object-fit: cover`, so the photograph keeps this shape at every width and on a phone, cropped
   * around its `focus` — never a height in pixels, which would crop differently at every width.
   *
   * **Absent is the photograph nobody shaped**, which keeps the catalog's own ratio and draws
   * exactly what it drew before 1.23.0: the distinction between «untouched» and «given a shape» is
   * a stored fact, not a guess. Only on a photograph's placement (`checkInvariants`, rule 4), and
   * only in a hand-designed section, since only those have placements; `revertSection` drops it
   * with the layout.
   */
  ratio: z
    .strictObject({
      width: z.number().int().min(1).max(9999),
      height: z.number().int().min(1).max(9999),
    })
    .optional(),
  /**
   * **Where this element sits in the stack** (ADR 0085, sprint 41 día 7, David's «traer al frente y
   * enviar atrás»): 1 is the bottom. Absent on every placement of a section is the order every site
   * has always drawn — photographs under everything else, each in document order (`stackingFor`).
   * Written by `bringToFront` and `sendToBack`, densely, on every placement of the section at once;
   * a section brought back to that order loses them all, so «nobody reordered» stays a stored fact.
   */
  layer: z.number().int().min(1).max(999).optional(),
});
export type Placement = z.infer<typeof placementSchema>;

/**
 * Rule 7: mobile is a patch over the automatic derivation, not a parallel tree.
 *
 * A patch may do exactly three things — hide, reorder, resize — and the type says so
 * rather than accepting a free-form object. Those are the three adjustments the concept
 * dossier promises on screen 5 ("Ocultar en móvil, cambiar el orden y reducir una foto.
 * Nada más"), and a closed shape is what stops the mobile view from quietly growing
 * into the second design this rule exists to prevent.
 */
export const breakpointPatchSchema = z.strictObject({
  elementId: idSchema,
  hidden: z.boolean().optional(),
  order: z.number().int().optional(),
  columnSpan: z.number().int().min(1).max(GRID_COLUMNS).optional(),
});
export type BreakpointPatch = z.infer<typeof breakpointPatchSchema>;

export const sectionLayoutSchema = z.strictObject({
  /** A stored layout is always a free section's, and a free section is always the fine grid: the
   * twelve-column form is the catalog's and never reaches the document (migration 0013). */
  grid: z.strictObject({ columns: z.literal(FINE_COLUMNS) }),
  placements: z.array(placementSchema),
  /**
   * One bucket, and that is the decision rather than the current state of things (ADR 0030).
   *
   * **`tablet` was accepted here and the renderer threw on it**, so a document carrying a tablet
   * patch could be built, stored and autosaved, and then refused at the one moment it mattered —
   * the download. A shape that admits what nothing can publish is an invalid state the schema was
   * holding open, and closing it is cheaper than teaching four places to step around it.
   *
   * The advanced dossier §4 promises «Escritorio, tablet y móvil, editables». This does not keep
   * that promise and does not pretend to: it belongs with «control por dispositivo» in phase 3, and
   * ADR 0030 says so where somebody will find it.
   */
  breakpoints: z.strictObject({
    mobile: z.array(breakpointPatchSchema).optional(),
  }),
});
export type SectionLayout = z.infer<typeof sectionLayoutSchema>;

// ---------------------------------------------------------------------------
// Structure
// ---------------------------------------------------------------------------

export const sectionSchema = z.strictObject({
  id: idSchema,
  preset: z.strictObject({ catalogId: idSchema, variantId: idSchema }),
  /**
   * Advanced dossier §5: a section being free "no es un modo ni una casilla aparte: es
   * un dato, y por eso no puede desincronizarse de la realidad".
   */
  source: z.enum(["catalog", "free"]),
  content: z.array(contentElementSchema),
  /** null means "use the catalog preset's layout". */
  layout: sectionLayoutSchema.nullable(),
  /**
   * A picture under this section, with its veil (ADR 0081, sprint 40 día 5). Absent is the ordinary
   * state and every document before 1.22.0. Painted over the site's own background, when both exist.
   */
  background: backgroundSchema.optional(),
  /**
   * Whether this destination appears in the menu (ADR 0043).
   *
   * **Absent means it appears**, which is what absent meant before the key existed — so no stored
   * document and no golden changes, and a menu that writes itself is still what somebody who never
   * opened the switch gets.
   *
   * **The presence of the key is the record that the owner decided, whatever its value.** That is
   * what tells a curated document from one nobody has touched, which is how the threshold of three
   * knows to step aside (ADR 0043 §5). So `inMenu: true` is not redundant with absence: it says «I
   * looked at this and I want it», which is a different fact from «nobody has looked». The verbs
   * write the boolean and never delete the key.
   */
  inMenu: z.boolean().optional(),
  /**
   * The words the menu calls this section by, when the owner chose them (ADR 0057). Absent, the
   * entry reads the short name of the section's kind from the catalog («Galería», «Contacto») —
   * never its heading, which is a sentence and not a name. A label can disagree with the heading
   * and that is allowed: what must not lie is the destination, and the destination is this
   * section's id. Trimmed, 2 to 20 characters; deleted rather than emptied.
   */
  menuLabel: menuLabelSchema.optional(),
});
export type Section = z.infer<typeof sectionSchema>;

/**
 * A page bound to a collection: **the template of a page per entry** (ADR 0040).
 *
 * The page is stored once and never emitted as itself; the publisher draws it once per entry, the
 * way a bound list stores one card and the renderer draws one per entry (ADR 0033 §2). Its leaves
 * may read the collection's fields the way a card's leaves do. `titleField` names the field that
 * gives each drawn page its `<title>`, its `<h1>`'s words where a leaf reads it, and — once, when
 * the entry's slug is minted — its file name.
 */
export const pageBindingSchema = z.strictObject({
  collectionId: idSchema,
  titleField: z.string().min(1),
});
export type PageBinding = z.infer<typeof pageBindingSchema>;

export const pageSchema = z.strictObject({
  id: idSchema,
  /**
   * What this page's file is called, and the one thing about a page the owner never sees
   * (ADR 0022). Checked here rather than in the publisher, which is where these rules used to
   * live: a slug becomes a file name at the very end, so a bad one surfaced as a 500 at the
   * moment of download instead of as a validation error where it was written.
   */
  slug: z
    .string()
    .regex(SLUG_PATTERN, "a slug is lowercase letters, digits and hyphens, and starts with one"),
  title: z.string(),
  sections: z.array(sectionSchema),
  /** Present on the one page a collection may have as its page per entry (ADR 0040). Never on the
   * first page, and never on more than one page per collection — both are invariants. */
  binding: pageBindingSchema.optional(),
  /**
   * Whether this destination appears in the menu (ADR 0043).
   *
   * **Absent means it appears**, which is what absent meant before the key existed — so no stored
   * document and no golden changes, and a menu that writes itself is still what somebody who never
   * opened the switch gets.
   *
   * **The presence of the key is the record that the owner decided, whatever its value.** That is
   * what tells a curated document from one nobody has touched, which is how the threshold of three
   * knows to step aside (ADR 0043 §5). So `inMenu: true` is not redundant with absence: it says «I
   * looked at this and I want it», which is a different fact from «nobody has looked». The verbs
   * write the boolean and never delete the key.
   */
  inMenu: z.boolean().optional(),
  /** The words the menu calls this page by, when the owner chose them (ADR 0057); absent, its
   * title. On the first page it renames «Inicio». Same bounds as a section's. */
  menuLabel: menuLabelSchema.optional(),
});
export type Page = z.infer<typeof pageSchema>;

/**
 * One field of one entry: a text, and the marks over its own characters (ADR 0033 §5) — **or, since
 * 1.28.0, a photograph** (ADR 0093), whole: the value an image element carries, `sample` and `focus`
 * included, so a list converted from photographed cards loses nothing and everything that knows a
 * photograph knows this one. The text arm has no `kind`, as it never had, so every stored entry parses
 * as it did; the photograph's says `"image"`.
 *
 * **It was a bare `string` until schema 1.8.0, and marks are why it is not.** A bound card's text is
 * a text like any other — the renderer has to split it at the same offsets, escape each piece
 * separately and wrap only the marked ones, through the **same** `runs.ts` path every other text
 * takes. Storing a bare string here would have meant either no emphasis inside a collection, or a
 * second place where a string is cut into pieces. ADR 0027's whole property is that there is exactly
 * one such place.
 *
 * So it is shaped like the `text` arm of `contentValueSchema` and checked by the same `withinText`,
 * which is one bounds check rather than two that agree today.
 */
const entryTextSchema = z
  .strictObject({
    text: z.string(),
    marks: marksSchema.optional(),
  })
  .superRefine(withinText);
export type EntryText = z.infer<typeof entryTextSchema>;
const entryFieldSchema = z.union([entryTextSchema, imageValueSchema]);
export type EntryField = z.infer<typeof entryFieldSchema>;

/** Whether a field is a photograph (ADR 0093) rather than words. */
export function isEntryPhoto(field: EntryField | undefined): field is ImageValue {
  return field !== undefined && "kind" in field && field.kind === "image";
}

/**
 * **The words of a field, or `undefined` when it holds none** — a photograph, or no field at all. Every
 * reader that wants an entry's words (a title, a slug, a card's text) asks this, so a photograph is
 * never read as an empty title by accident; `checkInvariants` refuses a title field that is a photograph.
 */
export function entryText(field: EntryField | undefined): string | undefined {
  return field === undefined || isEntryPhoto(field) ? undefined : field.text;
}

/**
 * One entry, and the file name it gets the day its collection has a page per entry (ADR 0040).
 *
 * **`slug` is minted once and then held still**, which is ADR 0022's rule for a page applied to an
 * entry: it comes from the title field's words at the moment the page is created or the entry is
 * added, and renaming the entry afterwards does not move its file, so no link into it breaks on a
 * whim. It stays with the entry even if the page is later removed — a slug nothing emits is unused,
 * not invalid, and re-creating the page gives the same file names back. Unique across every page
 * slug and every entry slug in the document, which `checkInvariants` enforces.
 */
export const collectionEntrySchema = z.strictObject({
  id: idSchema,
  fields: z.record(z.string(), entryFieldSchema),
  slug: z
    .string()
    .regex(SLUG_PATTERN, "a slug is lowercase letters, digits and hyphens, and starts with one")
    .optional(),
});
export type CollectionEntry = z.infer<typeof collectionEntrySchema>;

export const collectionSchema = z.strictObject({
  id: idSchema,
  name: z.string().min(1),
  entries: z.array(collectionEntrySchema),
});
export type Collection = z.infer<typeof collectionSchema>;

/**
 * The document describes a website. It does not describe who owns it, who paid for it,
 * or what they may do with it — see "What never enters the document" in
 * docs/document-rules.md. Strictness here is what makes that enforceable: a designTools
 * key is rejected rather than quietly carried, so depth cannot become a property of the
 * site instead of the person looking at it.
 */
export const documentSchema = z.strictObject({
  schemaVersion: z.string().min(1),
  id: idSchema,
  siteName: z.string(),
  /**
   * The sentence a shared link shows, when the owner wrote one (ADR 0029).
   *
   * **Absent is the ordinary state and not a gap.** The renderer falls back to the cover's
   * subheadline, so this holds a sentence only when somebody chose a different one — derived rather
   * than copied, which is ADR 0022's principle and means there is nothing to keep in step.
   *
   * Bounded rather than free, because every stored string in this document is: no scraper shows
   * anything near 300 characters, so the cap is about what the document may hold and not about what
   * reads well, which is the editor's business.
   */
  siteDescription: z.string().max(300).optional(),
  /**
   * The origin the owner says their site will be served from, which is what makes an absolute
   * `og:image` and `og:url` possible from a ZIP (ADR 0029).
   *
   * **Not `buildSite`'s `baseUrl`, though it feeds it.** That one says where *this build* is being
   * served from; this one says where the owner is going to put the files. Since 13 October 2026
   * (ADR 0029, amended) the download route passes this declaration as the bundle's `baseUrl`, so a
   * ZIP with a `siteUrl` carries a `sitemap.xml` on that origin — which is why it must be an origin
   * and nothing else, checked here more strictly than the publisher checks its own option.
   */
  siteUrl: z
    .string()
    .optional()
    .refine((value) => value === undefined || siteUrlIssue(value) === undefined, {
      message: "siteUrl must be an https origin and nothing else, e.g. https://midominio.es",
    }),
  theme: themeSchema,
  /**
   * Where the theme's colours came from (ADR 0075): a palette the owner chose, their logo, or their
   * own. **Absent is the ordinary state** — the untouched start and every document before 1.20.0 —
   * and absent means nobody chose; see `paletteOriginSchema`.
   */
  palette: paletteOriginSchema.optional(),
  /**
   * **The época the site wears** (ADR 0094, schema 1.29.0): Moderna, Clásica or Retro, by id. Choosing
   * one writes its colours, letter and scale into `theme` as ordinary tokens, in the same step; the id
   * is what the renderer reads to draw what a theme cannot say — the shape, the ornaments, the motion.
   * **Absent is «Sin época»**, the ordinary state: every site saved before 1.29.0 and every site the
   * generator makes. Taking it away takes the ornaments and keeps the colours and the letter (decision
   * *b1*, David, 16 December 2026), and changing the palette or the letter afterwards keeps it.
   */
  epoch: epochSchema.optional(),
  /**
   * The fonts the owner brought, at most two (ADR 0056). Absent on every document written before
   * 1.14.0 and on every document whose owner never imported one, which is the ordinary state.
   *
   * **A record, not bytes**, the way an image value is a `src` and not a photograph: the faces live
   * in the browser and with the account, and travel into the ZIP beside the page. The theme's stack
   * names the font by its `family`, exactly as it names a gallery row, and the renderer mints the
   * file's name from the record's `id` and each face's `role` — so a document still never names a
   * file (ADR 0046 §2). A font no stack names is allowed and ships nothing.
   */
  fonts: ownFontsSchema.optional(),
  /**
   * **The files the site's buttons lead to** (ADR 0091, schema 1.27.0): at most three PDFs, each a record
   * — id, the owner's name for it, its size — and never bytes, the way `fonts` is. A link names one by
   * `archivo:<id>`. Absent on every document before 1.27.0 and on every one whose owner never attached
   * a file, which is the ordinary state.
   */
  files: siteFilesSchema.optional(),
  /**
   * The header the owner shaped (ADR 0057): which menus, how laid out, a brand and one button.
   * Absent on every document written before 1.15.0 and on every one whose owner never opened
   * «Menú», and absent means exactly the navigation ADR 0043 derived — see `header.ts`.
   */
  header: headerSchema.optional(),
  pages: z.array(pageSchema).min(1),
  collections: z.array(collectionSchema),
  /**
   * A picture under the whole site, with its veil (ADR 0081): the sections are transparent and the
   * page shows it through them; a section with a background of its own paints over it. Absent is the
   * ordinary state and every document before 1.22.0.
   */
  background: backgroundSchema.optional(),
});
export type RetorikaDocument = z.infer<typeof documentSchema>;

/** Keys that must never appear in a document, each with where it belongs instead. */
export const FORBIDDEN_DOCUMENT_KEYS = {
  designTools: "the account — depth is a property of the person, never of the site",
  ownerId: "the database",
  locked: "the database",
  paymentStatus: "the database",
  subscription: "the database",
} as const;
