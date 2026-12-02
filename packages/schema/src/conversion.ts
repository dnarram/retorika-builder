import { hrefForPage, listLinksTo } from "./destinations.ts";
import type { ContentElement, Page, RetorikaDocument, Section } from "./document.ts";
import { retargetAction } from "./header.ts";
import { deletePage } from "./pages.ts";
import { parseDocument } from "./parse.ts";
import { findSection, mintSectionId } from "./sections.ts";
import { mintSlug } from "./slug.ts";

/**
 * A section becomes a page, and a page folds back into a section.
 *
 * The concept dossier §6 is the whole specification, and ADR 0022 is what settled it: **a page is
 * born by converting a section**, never by a «+ Añadir página» that would create an empty one. So
 * there is no `addPage` in `pages.ts` and the verb that makes a page lives here, beside its inverse.
 *
 * > «Cualquier sección puede convertirse en página. La aplicación mueve el contenido, deja un
 * > resumen con un enlace en la página de inicio y crea la página nueva. […] Y se puede deshacer.»
 *
 * **One step, not three.** `sectionToPage` takes the section out, creates the page, puts the
 * section on it and leaves an avance behind, and returns one document. The editor's history sees a
 * single change, so one «Deshacer» takes back the page *and* the avance together — which is what
 * the dossier's last sentence asks for, and what three separate verbs could never give.
 */

/**
 * How many pages a site may have.
 *
 * Five, which is what `/api/download` has accepted since it was written. It lived there alone while
 * nothing could create a second page; now that something can, the verb that creates them has to
 * know the number too — a sixth page would be built, saved, and then refused at the moment of
 * download, which is the failure this sprint has been moving rules upstream to avoid.
 */
export const MAX_PAGES = 5;

/**
 * The sections that are not the owner's to convert, and why each one is not.
 *
 * - **The cover** is the page's `<h1>` and the promise the site opens with. A home page without one
 *   has nothing at the top and no h1 at all, which axe marks; and a page *made* of a cover would be
 *   a second front door.
 * - **The footer** is chrome, repeated on every page by ADR 0023. A page consisting of a footer is
 *   not a page anybody asked for.
 * - **An avance** is already a reference to a page. Converting one would make a page whose only
 *   content is a link to another page.
 */
const UNCONVERTIBLE: ReadonlySet<string> = new Set(["cover", "footer", "teaser"]);

/** What the caller must build for us: the avance left where the section was. It comes from the
 * catalog, because what a valid section of a given kind looks like is the catalog's business and
 * the dependency arrow runs catalog → schema — the same division `insertSection` makes. */
export type TeaserFactory = (args: {
  sectionId: string;
  href: string;
  pageTitle: string;
}) => Section;

/** A page id not already in use, derived from the slug so the two read alike in a debug dump. */
function mintPageId(doc: RetorikaDocument, slug: string): string {
  const used = new Set(doc.pages.map((page) => page.id));
  const root = `page-${slug}`;
  if (!used.has(root)) return root;
  let suffix = 2;
  while (used.has(`${root}-${suffix}`)) suffix += 1;
  return `${root}-${suffix}`;
}

/**
 * The words a converted page is named by: the section's own heading.
 *
 * The heading is what the owner already wrote and already sees at the top of that section, so a
 * page made from it arrives called the same thing — nothing to name, nothing to confirm. Falls back
 * to the site name only when the section has no visible heading at all, which `mintSlug` then turns
 * into a usable slug or into `pagina`.
 */
function titleForSection(section: Section, fallback: string): string {
  const heading = section.content.find(
    (el) =>
      !el.hidden &&
      el.role === "heading" &&
      el.value?.kind === "text" &&
      el.value.text.trim() !== "",
  );
  return heading?.value?.kind === "text" ? heading.value.text.trim() : fallback;
}

/**
 * A section moved onto a page of its own, with an avance left in its place.
 *
 * Refuses rather than guessing, in every case where carrying on would produce something the owner
 * would have to repair: an unknown section, one of the three kinds that may not be converted, and a
 * sixth page. The page cap is enforced here and not only on the button that will offer this in day
 * 6, because a button is a courtesy and this is the rule.
 */
export function sectionToPage(
  doc: RetorikaDocument,
  sectionId: string,
  makeTeaser: TeaserFactory,
): RetorikaDocument {
  const found = findSection(doc, sectionId);
  if (!found) throw new Error(`sectionToPage: no section "${sectionId}"`);

  const catalogId = found.section.preset.catalogId;
  if (UNCONVERTIBLE.has(catalogId)) {
    throw new Error(`sectionToPage: a "${catalogId}" section cannot become a page`);
  }
  // A section of a page per entry is drawn once per entry and its leaves read that entry; moved
  // to a page of its own it would read nothing (ADR 0040).
  if (found.page.binding) {
    throw new Error(
      `sectionToPage: "${sectionId}" is on page "${found.page.id}", which is drawn once per entry ` +
        `of "${found.page.binding.collectionId}"; its sections cannot become pages`,
    );
  }
  if (doc.pages.length >= MAX_PAGES) {
    throw new Error(`sectionToPage: a site may have ${MAX_PAGES} pages, and this one already does`);
  }

  const title = titleForSection(found.section, doc.siteName);
  const slug = mintSlug(
    title,
    doc.pages.map((page) => page.slug),
  );
  const pageId = mintPageId(doc, slug);
  const newPage: Page = {
    id: pageId,
    slug,
    title,
    sections: [found.section],
    /**
     * **The section's own answer about the menu travels with it** (ADR 0043). Without this,
     * converting a section the owner had taken out of the menu would put the destination back in
     * as a page: a visibility choice undone by a verb that has nothing to do with it, and the kind
     * of defect nobody reports because nobody can reproduce it. `pageToSection` needs no such
     * clause — the page is deleted and the section comes back carrying its own copy.
     */
    ...(found.section.inMenu !== undefined ? { inMenu: found.section.inMenu } : {}),
    // And so does its own label (ADR 0057): a section the owner called «Carta» makes a page the
    // menu calls «Carta». The section keeps its copy too — on its own page it is the h1 and lends
    // no anchor, so the word there is silent, and it is what comes back when the page folds.
    ...(found.section.menuLabel !== undefined ? { menuLabel: found.section.menuLabel } : {}),
  };

  // The header's button follows the section onto its page (ADR 0057), the way `retarget` below
  // turns the owner's own `#sec-x` into `./pagina.html`: a button that stayed at the section id
  // would point at a place on another page, and one that was dropped would be a decision undone by
  // a verb that has nothing to do with it.
  const header = retargetAction(
    doc.header,
    { kind: "section", sectionId },
    { kind: "page", pageId },
  );

  const href = hrefForPage(newPage);
  // **The section keeps its own id and the avance gets a new one.** The other way round was tried
  // first and the schema refused it outright: two sections cannot share an id (rule 5), and the
  // section that moved is still the same section — its id is what its own layout, its anchors and
  // any future link into the page are written against.
  const teaser = makeTeaser({
    sectionId: mintSectionId(doc, "sec-avance"),
    href,
    pageTitle: title,
  });

  return parseDocument({
    ...doc,
    ...(header === undefined ? {} : { header }),
    pages: [
      ...doc.pages.map((page) =>
        retarget(
          page.id === found.page.id
            ? {
                ...page,
                sections: page.sections.map((section) =>
                  section.id === sectionId ? teaser : section,
                ),
              }
            : page,
          `#${sectionId}`,
          href,
        ),
      ),
      newPage,
    ],
  });
}

/**
 * Every visible link on a page that pointed at `from`, pointed at `to` instead.
 *
 * This is what keeps a conversion from breaking the owner's own buttons. A «Ver la carta» button on
 * the home page says `#sec-prices`; the moment that section moves to a page of its own, the anchor
 * resolves to nothing — and since sprint 5 day 4 `listDeadDestinations` correctly says so, which
 * would mean converting a section silently blocked the download until the owner found and fixed a
 * button they never touched. Rewriting is the only answer that leaves the site working: the button
 * still goes where its words promise, which is now a page rather than a place on this one.
 *
 * Hidden links are rewritten too, unlike everywhere else in this package. A hidden element is one
 * rule 3 kept so the place to fill it in survives, and it would come back pointing at a section
 * that is no longer here.
 */
function retarget(page: Page, from: string, to: string): Page {
  const rewrite = (element: ContentElement): ContentElement => {
    if (element.items) {
      return {
        ...element,
        items: element.items.map((item) => ({ ...item, elements: item.elements.map(rewrite) })),
      };
    }
    if (element.value?.kind !== "link" || element.value.href.trim() !== from) return element;
    return { ...element, value: { ...element.value, href: to } };
  };
  return {
    ...page,
    sections: page.sections.map((section) => ({
      ...section,
      content: section.content.map(rewrite),
    })),
  };
}

/**
 * The avance that points at this page, or `undefined` when none does.
 *
 * A page is only foldable because something is standing where it used to be. This is the question
 * `pageToSection` refuses on, and — since it is also the question the «Páginas» panel has to ask
 * before it draws a button — it is written once here rather than twice.
 */
function conversionTeaser(doc: RetorikaDocument, pageId: string) {
  return listLinksTo(doc, pageId).find(
    (link) => findSection(doc, link.sectionId)?.section.preset.catalogId === "teaser",
  );
}

/**
 * Whether this page can be folded back into the section it came from.
 *
 * **Exactly the questions `pageToSection` asks**, and that is the whole point of it existing. The
 * editor needs to know whether to offer the action before anybody presses anything, and the one
 * way to be sure the offer and the answer agree is for them to be the same code. A control that
 * appears and then throws is the dead-button failure this editor avoids everywhere; a control that
 * is missing where the verb would have worked is the same mistake wearing the other face.
 */
export function canFoldPage(doc: RetorikaDocument, pageId: string): boolean {
  return foldsInto(doc, pageId) !== undefined;
}

/**
 * The page this one's sections would come back to — the page its avance is on — or `undefined`
 * when it cannot be folded at all.
 *
 * Usually the first page, and not always: convert a section, open the page that made, and convert
 * a section of *that*, and the second page's avance is on the first page's page. The editor moves
 * the canvas here after folding, so the owner is looking at the sections that just came back
 * instead of at wherever they happened to be.
 */
export function foldsInto(doc: RetorikaDocument, pageId: string): string | undefined {
  if (!doc.pages.some((candidate) => candidate.id === pageId)) return undefined;
  if (doc.pages[0]?.id === pageId) return undefined;
  return conversionTeaser(doc, pageId)?.pageId;
}

/**
 * A page folded back into the section it came from — the dossier's «se puede deshacer» as a verb
 * rather than only as Ctrl+Z.
 *
 * The page's sections go back where the avance is, in order, and both the avance and the page are
 * gone. More than one section comes back when the owner added some to the page after converting;
 * they arrive together, which is the only reading that loses nothing.
 *
 * **Refuses a page no avance points at**, and that is a decision rather than a gap. The verb means
 * "undo this conversion", and without the avance there is no conversion left to undo and no place
 * the sections belong — putting them somewhere chosen by this function would be inventing an answer
 * the owner never gave. A page in that state is deleted with `deletePage`, which already exists and
 * already says what it does.
 */
export function pageToSection(doc: RetorikaDocument, pageId: string): RetorikaDocument {
  const page = doc.pages.find((candidate) => candidate.id === pageId);
  if (!page) throw new Error(`pageToSection: no page "${pageId}"`);
  if (doc.pages[0]?.id === pageId) {
    throw new Error(`pageToSection: "${pageId}" is the first page, which is the site's entry`);
  }

  const teaser = conversionTeaser(doc, pageId);
  if (!teaser) {
    throw new Error(
      `pageToSection: nothing points at "${pageId}", so there is no conversion to undo — use deletePage`,
    );
  }

  // The anchor the sections go back to being reachable by, which is the inverse of the rewrite
  // `sectionToPage` did on the way out: a button that was turned from `#sec-prices` into
  // `./nuestra-carta.html` is turned back, so folding a conversion away restores the document it
  // came from rather than something equivalent-looking with a link left pointing at a dead file.
  const first = page.sections[0];
  const backTo = first ? `#${first.id}` : "";

  // The inverse of the rewrite `sectionToPage` did to the header's button: back to the section
  // the page was made from, which is its first (ADR 0057). A page folding with no sections has no
  // section to point at, and `parseDocument` would refuse a button at a page that is gone — so the
  // button goes, which is what the owner would see happen to a button at a page they emptied.
  const header =
    first === undefined
      ? doc.header?.action?.kind === "page" && doc.header.action.pageId === pageId
        ? (({ action: _, ...rest }) => rest)(doc.header)
        : doc.header
      : retargetAction(
          doc.header,
          { kind: "page", pageId },
          { kind: "section", sectionId: first.id },
        );
  const { header: _dropped, ...rest } = doc;

  return parseDocument({
    ...rest,
    ...(header === undefined ? {} : { header }),
    pages: doc.pages
      .filter((candidate) => candidate.id !== pageId)
      .map((candidate) => {
        const folded =
          candidate.id === teaser.pageId
            ? {
                ...candidate,
                sections: candidate.sections.flatMap((section) =>
                  section.id === teaser.sectionId ? page.sections : [section],
                ),
              }
            : candidate;
        return backTo === "" ? folded : retarget(folded, hrefForPage(page), backTo);
      }),
  });
}

/**
 * **A section moved to a page that already exists** (ADR 0087, sprint 41 día 9): «a una página
 * existente», which until today was only «a una página nueva» (`sectionToPage`).
 *
 * The section keeps its id, its layout and its content; it leaves its page and lands on the other —
 * at `index` when given, otherwise last, before a footer that closes the page. **One step**, one
 * «Deshacer». Refused rather than guessed, as `sectionToPage` refuses: the cover, the footer and an
 * avance (the same three, for the same reasons), a page drawn once per entry on either side (its
 * sections read an entry, ADR 0040), the page it is already on, and a page that does not exist.
 *
 * **Every link keeps going where it promised**, both ways. A link elsewhere that said `#sec-x` on the
 * section's old page now says `./destino.html#sec-x`; a link on the destination that reached it as
 * `./origen.html#sec-x` now says `#sec-x`; and inside the moved section, an anchor to a section it
 * left behind becomes `./origen.html#…`, and a link into its new page becomes a plain anchor.
 * `listDeadDestinations` finds nothing new — which is the test of this function.
 */
export function moveSectionToPage(
  doc: RetorikaDocument,
  sectionId: string,
  pageId: string,
  index?: number,
): RetorikaDocument {
  const found = findSection(doc, sectionId);
  if (!found) throw new Error(`moveSectionToPage: no section "${sectionId}"`);
  const catalogId = found.section.preset.catalogId;
  if (UNCONVERTIBLE.has(catalogId)) {
    throw new Error(`moveSectionToPage: a "${catalogId}" section stays on its page`);
  }
  const destination = doc.pages.find((page) => page.id === pageId);
  if (!destination) throw new Error(`moveSectionToPage: no page "${pageId}"`);
  if (destination.id === found.page.id) {
    throw new Error(`moveSectionToPage: "${sectionId}" is already on page "${pageId}"`);
  }
  // **The only section of the first page stays**: moving it would leave the site's entry with no
  // section, and the entry cannot go (`deletePage`). Of any other page, it takes the page with it
  // (below) — sprint 43 día 2, F13: no page is left empty.
  const leavesEmpty = found.page.sections.length === 1;
  if (leavesEmpty && doc.pages[0]?.id === found.page.id) {
    throw new Error(
      `moveSectionToPage: "${sectionId}" is the only section of the site's first page`,
    );
  }
  for (const page of [found.page, destination]) {
    if (page.binding) {
      throw new Error(
        `moveSectionToPage: page "${page.id}" is drawn once per entry of ` +
          `"${page.binding.collectionId}"; its sections stay where they are`,
      );
    }
  }

  const source = found.page;
  const anchor = `#${sectionId}`;
  const into = `${hrefForPage(destination)}${anchor}`;
  const sourceIds = new Set(source.sections.filter((s) => s.id !== sectionId).map((s) => s.id));
  const destinationIds = new Set(destination.sections.map((s) => s.id));
  const intoSource = (fragment: string) => `${hrefForPage(source)}${fragment}`;

  const rewriteLinks = (section: Section, href: (current: string) => string): Section => {
    const rewrite = (element: ContentElement): ContentElement => {
      if (element.items) {
        return {
          ...element,
          items: element.items.map((item) => ({ ...item, elements: item.elements.map(rewrite) })),
        };
      }
      if (element.value?.kind !== "link") return element;
      const next = href(element.value.href.trim());
      return next === element.value.href.trim()
        ? element
        : { ...element, value: { ...element.value, href: next } };
    };
    return { ...section, content: section.content.map(rewrite) };
  };

  // The moved section: anchors it left behind go to the old page; links into its new page become
  // plain anchors.
  const moved = rewriteLinks(found.section, (href) => {
    if (href.startsWith("#") && sourceIds.has(href.slice(1))) return intoSource(href);
    const prefix = `${hrefForPage(destination)}#`;
    if (href.startsWith(prefix) && destinationIds.has(href.slice(prefix.length))) {
      return `#${href.slice(prefix.length)}`;
    }
    return href;
  });

  const landed = [...destination.sections];
  const footerLast = landed.at(-1)?.preset.catalogId === "footer";
  const at =
    index === undefined
      ? footerLast
        ? landed.length - 1
        : landed.length
      : Math.max(0, Math.min(index, landed.length));
  landed.splice(at, 0, moved);

  const movedDoc = parseDocument({
    ...doc,
    pages: doc.pages.map((page) => {
      if (page.id === source.id) {
        return {
          ...page,
          sections: page.sections
            .filter((s) => s.id !== sectionId)
            .map((s) => rewriteLinks(s, (href) => (href === anchor ? into : href))),
        };
      }
      if (page.id === destination.id) {
        return {
          ...page,
          sections: landed.map((s) =>
            s === moved
              ? s
              : rewriteLinks(s, (href) => (href === intoSource(anchor) ? anchor : href)),
          ),
        };
      }
      // Any other page reached it as `./origen.html#sec-x`, which is now `./destino.html#sec-x`.
      return {
        ...page,
        sections: page.sections.map((s) =>
          rewriteLinks(s, (href) => (href === intoSource(anchor) ? into : href)),
        ),
      };
    }),
  });
  // **The page it leaves empty goes in the same step**, with the header's button to it, by the same
  // verb «Páginas» deletes a page with — one «Deshacer» brings back both.
  return leavesEmpty ? deletePage(movedDoc, source.id) : movedDoc;
}

/** The page a move would take away with it: the section's own, when it is that page's only one and the
 * page is not the first (sprint 43 día 2). The editor names it in the notice; `undefined` otherwise. */
export function pageLeftEmptyBy(doc: RetorikaDocument, sectionId: string): Page | undefined {
  const found = findSection(doc, sectionId);
  if (!found || found.page.sections.length !== 1 || doc.pages[0]?.id === found.page.id)
    return undefined;
  return found.page;
}

/** The pages a section may be moved to, in the document's order: every other page, unless the
 * section is one of the three that stay or either page is drawn once per entry. What the editor
 * offers is what `moveSectionToPage` accepts — the same questions, asked once. */
export function pagesToMoveTo(doc: RetorikaDocument, sectionId: string): Page[] {
  const found = findSection(doc, sectionId);
  if (!found || UNCONVERTIBLE.has(found.section.preset.catalogId) || found.page.binding) return [];
  // The first page's only section goes nowhere: the entry would be left empty (sprint 43 día 2).
  if (found.page.sections.length === 1 && doc.pages[0]?.id === found.page.id) return [];
  return doc.pages.filter((page) => page.id !== found.page.id && !page.binding);
}
