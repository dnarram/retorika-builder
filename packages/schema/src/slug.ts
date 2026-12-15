/**
 * A page's slug: what its file is called, and the one thing about a page the owner never sees.
 *
 * ADR 0022. The rules used to live in `packages/publisher/src/site.ts`, where a slug becomes a file
 * name — which is the last thing that runs before a ZIP is written. A page slugged «Mi Página»
 * therefore passed `parseDocument`, passed the download route's bounds checks, and failed *inside*
 * `buildSite`: a 500 at the moment of download rather than a validation error where it was written.
 * They belong here, beside every other rule about what a document may contain.
 *
 * The shape is unchanged and is not ours to widen: `docs/tasks/publisher.md` calls the bundle
 * layout "decided — do not improvise", because a link has to resolve identically from `file://` and
 * from a server. `servicios.html` does; `/servicios` and `/servicios/` do not.
 */

/** A slug that can be a file name on any filesystem and needs no escaping inside a link. */
export const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

/**
 * A title turned into a slug: accents folded, ñ folded, everything else dropped.
 *
 * «Peluquería» → `peluqueria`, «Diseño» → `diseno`, «Cañón» → `canon`, «Menú del día» →
 * `menu-del-dia`. Spanish business names carry accents and eñes as a matter of course, so folding
 * them is the difference between a slug and a throw.
 *
 * NFD then stripping the combining marks, which is the same decomposition
 * `packages/catalog/src/search.ts` already uses to make «Menú» and «menu» the same query. Written
 * out rather than shared: one is about matching what somebody typed, the other about naming a file,
 * and tying them together would mean a change to either reaching the other.
 *
 * Returns `undefined` when nothing survives — a title of only punctuation or only emoji. The caller
 * decides what to do, because only the caller knows whether it has a fallback.
 */
export function slugFrom(title: string): string | undefined {
  const folded = title
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return SLUG_PATTERN.test(folded) ? folded : undefined;
}

/**
 * **The longest slug this product mints** (sprint 45 día 4, note in ADR 0040). A page per entry takes
 * its file name from the field that names the entry, and a generated gallery's entries are named by
 * their caption — the bank record's `alt`, a whole sentence: «Mesa de madera con mantel de lino junto a
 * una ventana, con una copa de vino tinto…» made a 145-character file name. Cut **at a word**, so the
 * name still reads: that caption mints `mesa-de-madera-con-mantel-de-lino-junto-a-una`, 45.
 *
 * **Only when minting.** A slug already in a document is its file's name and a link may point at it, so
 * nothing re-mints it: the cap is not in `SLUG_PATTERN`, and a longer slug saved before stays valid.
 */
export const SLUG_MAX = 48;

/** A slug cut to `max` at a word — the hyphen before the first word that does not fit — or, for a single
 * word longer than `max`, at `max` itself, which is the one case with no word to cut at. */
function cutAtWord(slug: string, max: number): string {
  if (slug.length <= max) return slug;
  const words = slug.split("-");
  let out = "";
  for (const word of words) {
    const next = out === "" ? word : `${out}-${word}`;
    if (next.length > max) break;
    out = next;
  }
  return out === "" ? slug.slice(0, max).replace(/-+$/, "") : out;
}

/**
 * A slug no page in this list is using, from a title, at most `SLUG_MAX` long.
 *
 * `index` is reserved whatever the title: the first page is always the entry
 * (`packages/publisher/src/site.ts`), so a second page claiming it would make one of the two
 * unreachable. `mintSectionId`'s counter, applied to slugs.
 *
 * **Two titles that cut to the same slug** take the counter a taken slug always took — `-2`, `-3`… —
 * **inside the 48**: the title is cut again to leave room for the suffix, a word shorter when the
 * suffix does not fit beside the first cut.
 */
export function mintSlug(title: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  used.add("index");
  const full = slugFrom(title) ?? "pagina";
  const root = cutAtWord(full, SLUG_MAX);
  if (!used.has(root)) return root;
  for (let suffix = 2; ; suffix += 1) {
    const tail = `-${suffix}`;
    const candidate = `${cutAtWord(full, SLUG_MAX - tail.length)}${tail}`;
    if (!used.has(candidate)) return candidate;
  }
}
