import { z } from "zod";

/**
 * Rule 6: style is references to the system; an exact value is a marked exception.
 *
 * The namespace is closed because otherwise the rule is not checkable: with an open
 * namespace a typo becomes a dead style reference that nobody discovers until it is
 * on a client's published site. Closed, it is a validation error at write time.
 *
 * Extending the list is additive and bumps the minor version, exactly like the roles
 * (ADR 0004).
 */
export const TOKEN_KEYS = [
  "color.primary",
  "color.secondary",
  "color.accent",
  "color.surface",
  "color.ink",
  "color.muted",
  "font.heading",
  "font.body",
  "size.heading",
  "size.subheading",
  "size.body",
  "space.xs",
  "space.sm",
  "space.md",
  "space.lg",
  "space.xl",
  "radius.sm",
  "radius.md",
  "radius.lg",
] as const;

export const tokenKeySchema = z.enum(TOKEN_KEYS);
export type TokenKey = z.infer<typeof tokenKeySchema>;

/**
 * Rule 6, as a shape rather than a sentence — the vocabulary an element's own style may use.
 *
 * A style value is either a reference into the namespace or an exact value that has to declare
 * itself an exception. The `exception: true` literal is not decoration: it is what lets
 * `listStyleExceptions` find every place that opted out of the system.
 *
 * **Four properties, each bound to its own family of tokens** (ADR 0026). Until sprint 9 the map's
 * key was an open `z.string()`, so `{"wobble": {ref: "color.primary"}}` parsed. Closing it to a flat
 * enum of names would not have been enough: `{color: {ref: "space.md"}}` publishes `color: 16px`, a
 * dead reference nobody discovers until it is on a client's site — which is the argument this file
 * already makes for closing the namespace at all. So each property carries the only references that
 * mean anything for it.
 *
 * **`color.accent` is admitted nowhere**, and that is measured rather than preferred: no rule the
 * renderer emits reads `var(--color-accent)`, `packages/renderer/test/theme-css.test.ts` asserts
 * that no corpus document does either, and it is the one colour whose contrast is asserted in no
 * palette — 3.19:1 on surface in `classic-blue`, under AA.
 *
 * **The window for doing this cheaply is open exactly once.** No stored document carries `style` —
 * not a fixture, not a prototype document, not any producer — so narrowing the key moves no data.
 * The day somebody writes styles against 1.1.0 that stops being true.
 */
export const STYLE_PROPERTIES = [
  "color",
  "fontSize",
  "fontFamily",
  "padding",
  "borderRadius",
] as const;
export type StyleProperty = (typeof STYLE_PROPERTIES)[number];

/** Which references each property admits. Data rather than four schemas, because the toolbar has
 * to offer exactly this list and a second copy of it would drift from the one that validates. */
export const STYLE_REFS = {
  /** The five text colours of every theme, and **the fill's own ink** (sprint 43 día 4, F18; schema
   * 1.26.0): the one colour proved on a button filled with a logo's colour, which no reference could
   * name until now, so the toolbar offered that button nothing. `color.onFill` is a `FillKey`, optional
   * in the theme: the renderer gives the reference a floor (`color.surface`, which is what a fill-less
   * button is written in), so a saved reference draws the same whatever theme the site wears later. */
  color: [
    "color.primary",
    "color.secondary",
    "color.surface",
    "color.ink",
    "color.muted",
    "color.onFill",
  ],
  fontSize: ["size.heading", "size.subheading", "size.body"],
  /** The two families the theme already carries, and therefore the two the ZIP already ships
   * (ADR 0032). No token is invented here: both are keys of the namespace above. */
  fontFamily: ["font.heading", "font.body"],
  padding: ["space.xs", "space.sm", "space.md", "space.lg", "space.xl"],
  borderRadius: ["radius.sm", "radius.md", "radius.lg"],
} as const satisfies Record<StyleProperty, readonly (TokenKey | FillKey)[]>;

/**
 * What an exact value may be, per property — narrower than what the renderer's `cssThemeValue`
 * would let through, and narrower on purpose.
 *
 * The schema is the gate a *stored* document passes. If it admitted `rgb(0 0 0)` and the renderer
 * refused it at publish time, a person could save a site that cannot be published, and the repair
 * would have to be an interface for a state that should never have existed. So the invalid state is
 * made unreachable here instead: **a colour is a hex triple or nothing**, and a measurement is a
 * plain length. `cssThemeValue` stays where it is as the boundary check it always was — it simply
 * never has to fire for a document this schema accepted.
 */
const EXACT_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
/**
 * A length, in pixels, and **in no other unit** (ADR 0026 §2, narrowed on 2 October 2026).
 *
 * **It admitted `rem`, `em` and `%` until sprint 13, and nothing could write one.** The floating
 * toolbar is the only producer of an exact length in this product and it writes `px`; it also reads
 * `px`, so a stored `2rem` came back as an **empty field highlighted as though it held an
 * exception** — a value the owner could see on the page, could not read in the control and could
 * only clear. A shape that admits what the product cannot edit is the same invalid state ADR 0030
 * closed for the tablet bucket, one property down.
 *
 * **Counted rather than assumed, the way `0003` and `0005` were:** three exact values exist across
 * the corpus and the six prototype documents — one `28px` and two hex colours. No `rem`, no `em`,
 * no `%`, anywhere. So the narrowing costs nobody anything, and that window is open exactly once.
 *
 * `0` keeps its place without a unit, because `0` is a length in CSS and the one value for which a
 * unit is noise.
 */
const EXACT_LENGTH = /^(?:0|\d{1,4}(?:\.\d{1,3})?px)$/;

/**
 * What an exact value may be, **for the properties that admit one at all**.
 *
 * **Partial over `StyleProperty` rather than total, and that asymmetry is a decision** (ADR 0032).
 * `fontFamily` is missing on purpose: an exact family is a name the owner types, a face the ZIP does
 * not ship, and a letter the visitor may never see — which is the promise mockup 17 refused and the
 * one this product still does not make. Leaving it out of this table is what makes it
 * **unexpressible** rather than merely unoffered, so there is no rule for anybody to remember and
 * nothing to enforce in an interface later.
 */
const EXACT_PATTERNS = {
  color: EXACT_COLOR,
  fontSize: EXACT_LENGTH,
  padding: EXACT_LENGTH,
  borderRadius: EXACT_LENGTH,
} as const satisfies Partial<Record<StyleProperty, RegExp>>;

/** Whether this property admits an exact value, which is the same question as «is it in the table
 * above» and is asked by name so the answer reads as a decision. */
export function admitsExact(property: StyleProperty): boolean {
  return property in EXACT_PATTERNS;
}

/**
 * The reference arm on its own — every property's first arm, and `fontFamily`'s only one.
 *
 * **Generic over the property on purpose, and that is what makes ADR 0032 §2 true of the type and
 * not only of the runtime.** `styleValueFor` returns `reference | union`, so TypeScript infers the
 * *same* broad value type for all five properties: `fontFamily` came out carrying an
 * `{exact, exception}` arm that `parse` would refuse at runtime. The ADR says the decision is
 * «written into the type rather than into a rule somebody has to remember», and it was not — found
 * the next morning by the compiler, on the first line of the editor that read
 * `current?.fontFamily?.ref`. Instantiated with a literal property this returns the narrow shape, so
 * an exact family is now a build error and not merely a rejected parse.
 */
function referenceFor<P extends StyleProperty>(property: P) {
  return z.strictObject({ ref: z.enum(STYLE_REFS[property]) });
}

function styleValueFor(property: StyleProperty) {
  const reference = referenceFor(property);
  const pattern: RegExp | undefined = (EXACT_PATTERNS as Partial<Record<StyleProperty, RegExp>>)[
    property
  ];
  if (pattern === undefined) return reference;
  return z.union([
    reference,
    z.strictObject({ exact: z.string().regex(pattern), exception: z.literal(true) }),
  ]);
}

/**
 * An element's style: up to five properties, every one optional.
 *
 * A `z.strictObject` of optionals rather than a `z.record` keyed by the enum — a record would
 * demand *every* key, and an element that only recolours its text carries one property.
 */
export const elementStyleSchema = z.strictObject({
  color: styleValueFor("color").optional(),
  fontSize: styleValueFor("fontSize").optional(),
  /**
   * **`referenceFor`, not `styleValueFor`, and the difference is the whole of ADR 0032 §2.** Both
   * build the identical schema for this property — `EXACT_PATTERNS` has no entry, so `styleValueFor`
   * returned the bare reference too — but only this one *says so in the type*. Writing an exact
   * family is now a compile error rather than a parse that fails, which is what the ADR claimed and
   * what the day after shipping it discovered was not yet so.
   */
  fontFamily: referenceFor("fontFamily").optional(),
  padding: styleValueFor("padding").optional(),
  borderRadius: styleValueFor("borderRadius").optional(),
});
export type ElementStyle = z.infer<typeof elementStyleSchema>;

/** One property's value, whichever property it belongs to. */
export type StyleValue = NonNullable<ElementStyle[StyleProperty]>;

/**
 * The brand colour as a **fill**, and the ink drawn over it (ADR 0074, sprint 38 día 1).
 *
 * `color.primary` used to carry two roles at once: the colour of text on the surface (headings,
 * links, the brand's name) and the colour of every filled shape (the button, a coloured bar, the
 * favicon's disc), with `color.surface` as the ink over those shapes. That is why a logo's yellow
 * could never be a site's primary: one value had to clear 4.5:1 *as text on white* **and** carry white
 * ink over itself, and a yellow does neither. These two keys split the roles. `color.fill` is the
 * brand's colour, exact, wherever something is filled; `color.onFill` is the ink drawn on it; and
 * `color.primary` keeps the text role alone.
 *
 * **Optional, in a pair, and outside `TOKEN_KEYS`.** Absent, the fill *is* `color.primary` and the ink
 * *is* `color.surface` — exactly what every site drew before 1.20.0, byte for byte, which is what
 * keeps every saved site and the whole golden corpus where they were. Present, the renderer emits two
 * more custom properties and the filled rules read them. They stay out of `TOKEN_KEYS` because
 * everything that list drives — the `:root` block, the toolbar's references, the completeness of a
 * built theme — must keep meaning «the nineteen every theme has».
 */
export const FILL_KEYS = ["color.fill", "color.onFill"] as const;
export type FillKey = (typeof FILL_KEYS)[number];

/**
 * A document's theme is a *complete* map from the namespace to values: an unknown key
 * is an error and a missing key is an error too.
 *
 * Totality is what makes the global palette change real — one click restyles the whole
 * site, hand-designed sections included — and what lets the renderer emit the theme as
 * CSS custom properties in a fixed alphabetical order, which is what the determinism of
 * INV_5 and the golden files rest on.
 *
 * **Plus one optional pair** (ADR 0074): `color.fill` and `color.onFill`, both or neither. One
 * without the other would be a fill with no ink to write on it, or an ink with nothing to sit on —
 * a button drawn in a colour nobody chose for it — so the pair is refused rather than completed.
 *
 * The Retorika brand palette does not live here. A document's theme is the client's.
 */
export const themeSchema = z
  .strictObject({
    ...(Object.fromEntries(TOKEN_KEYS.map((key) => [key, z.string().min(1)])) as {
      [K in TokenKey]: z.ZodString;
    }),
    "color.fill": z.string().min(1).optional(),
    "color.onFill": z.string().min(1).optional(),
  })
  .refine(
    (theme) => (theme["color.fill"] === undefined) === (theme["color.onFill"] === undefined),
    {
      message: "color.fill and color.onFill come together or not at all",
      path: ["color.onFill"],
    },
  );
export type Theme = z.infer<typeof themeSchema>;

/**
 * Where the document's colours came from (ADR 0075, sprint 38 día 1) — **an origin, never a label**.
 *
 * - `palette`: the owner chose this predefined palette in «Estilo». The colours may have moved since
 *   (the panel then says «{nombre}, personalizada»), which is why the label is computed from the
 *   values and this, and never stored.
 * - `logo`: the colours were derived from the owner's logo.
 * - `own`: the owner made the palette themselves.
 *
 * **Absent means nobody chose** — the generator's untouched start, and every document written before
 * 1.20.0. The generator never writes the default here: a site that starts in «Neutra» and one whose
 * owner picked «Neutra» on purpose must stay distinguishable, because a logo uploaded later repaints
 * the first and only offers itself to the second.
 */
export const paletteOriginSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("palette"), id: z.string().min(1).max(64) }),
  z.strictObject({ kind: z.literal("logo") }),
  z.strictObject({ kind: z.literal("own") }),
]);
export type PaletteOrigin = z.infer<typeof paletteOriginSchema>;

/** Token keys in the fixed order the renderer emits them. Sorted, so output is stable. */
export const SORTED_TOKEN_KEYS: readonly TokenKey[] = [...TOKEN_KEYS].sort();

/**
 * The CSS custom property a token key maps to, e.g. "color.primary" -> "--color-primary" and
 * "color.onFill" -> "--color-on-fill". The capital is kebab-cased because custom properties are
 * case-sensitive and every other name the renderer writes is lower case; no key of `TOKEN_KEYS` has
 * one, so the nineteen names are what they always were.
 */
export function tokenToCssVariable(key: TokenKey | FillKey): string {
  return `--${key.replace(/\./g, "-").replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
}
