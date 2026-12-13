import { FAVICON_PATH, faviconSvg, ownFacesFor, ownFontsFor, render } from "@retorika/renderer";
import {
  entryText,
  imageSourcesOf,
  type OwnFont,
  type Page,
  publishedFilePaths,
  type RetorikaDocument,
  referencedFileIds,
  rewriteImageSources,
  storedFileName,
} from "@retorika/schema";
import {
  FONT_SOURCES,
  licencesFor,
  OWN_FACE_TYPES,
  OWN_LICENCE_TYPES,
  ownLicencePath,
} from "./fonts.ts";
import type { SiteManifest } from "./manifest.ts";
import { buildRobotsTxt, buildSitemapXml } from "./metafiles.ts";

export interface SiteFile {
  /** Relative, forward slashes, never leading "/" and never containing "..". */
  path: string;
  contents: Uint8Array;
  contentType: string;
}

export interface BuildSiteOptions {
  siteId: string;
  /**
   * Absolute origin the site will be served from, e.g. "https://lua.retorika.app".
   * Omitted for a download: a ZIP has no URL, and sitemap.xml is then not emitted.
   */
  baseUrl?: string;
  /**
   * Asset bytes, keyed by the src exactly as it appears in the document.
   * Resolution is the caller's job, so buildSite stays synchronous and pure.
   */
  assets: ReadonlyMap<string, Uint8Array>;
  /**
   * Font bytes, keyed by the file name the stylesheet asks for, plus each licence text.
   *
   * **A channel of its own and not a kind of asset**, for the reason `HtmlOutput.fonts` gives: a face
   * is named by the CSS the theme produced, so it has no element and no `src` for `collectAssets` to
   * find. It writes to `fonts/`, never `assets/`, which keeps `assetPathFor` ignorant of font
   * extensions and keeps «a document of only `data:` images produces no file under `assets/`» true.
   *
   * Resolution is the caller's job, exactly as it is for `assets`, so this function stays synchronous
   * and pure — the bytes live in an npm package and reading them is I/O. `readFontBundle` does that
   * for both callers.
   *
   * **A font the owner brought is in this same map** (ADR 0056): its faces under the file names
   * `ownFontKeysFor` lists, and the licence they attached, if any, under its bundle path. Those bytes
   * are the owner's — `readFontBundle` does not have them — so the caller puts them here the way it
   * puts a photograph in `assets`, and a bundle that names one it was not handed is refused.
   *
   * Omitted is the same as empty, and a document naming no shippable face needs nothing here.
   */
  fonts?: ReadonlyMap<string, Uint8Array>;
  /**
   * **The bytes of the files the site's buttons lead to** (ADR 0091, sprint 43 día 6), keyed by the
   * name they are stored under — `archivo-<id>.pdf`, never the owner's. A channel of its own, for the
   * fonts' reason: a file has no `src` for `collectAssets` to find; the renderer writes
   * `./archivos/<name>.pdf` from the document's `files`, and this writes the bytes there. Only the files
   * a **visible** link leads to are shipped; one of those that was not handed in is refused, never a
   * page with a link to nothing.
   */
  files?: ReadonlyMap<string, Uint8Array>;
}

export interface SiteBundle {
  /** The website. This, and only this, is what the client's ZIP contains. */
  files: SiteFile[];
  /** Metadata for serve. A sibling field, never an entry in files. */
  manifest: SiteManifest;
}

const ENTRY = "index.html";

/**
 * The schema only asks for a non-empty slug. A slug becomes a file name here, so this is
 * where it has to be one that works on every file system and needs no escaping in a link.
 */
const SAFE_SLUG = /^[a-z0-9][a-z0-9-]*$/;

/** One path segment: ASCII, no leading dot (so neither ".." nor a hidden file). */
const SAFE_SEGMENT = "[A-Za-z0-9_-][A-Za-z0-9._-]*";
const SAFE_ASSET_NAME = new RegExp(`^${SAFE_SEGMENT}$`);
const SAFE_PATH = new RegExp(`^${SAFE_SEGMENT}(/${SAFE_SEGMENT})*$`);

const ASSET_TYPES: Readonly<Record<string, string>> = {
  avif: "image/avif",
  gif: "image/gif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  png: "image/png",
  svg: "image/svg+xml",
  webp: "image/webp",
};

/**
 * Relative, forward slashes, ASCII, no leading "/" and no "..": a path that means the same
 * thing inside a ZIP, on any disk it is extracted to, and in a bucket.
 */
export function assertSafePath(path: string): void {
  if (!SAFE_PATH.test(path)) throw new Error(`unsafe path "${path}" in site bundle`);
}

/**
 * One file to write: a page, its path, and — for a page drawn once per entry (ADR 0040) — which
 * entry, with the slug and title the manifest lists for that file.
 */
interface PageFile {
  page: Page;
  path: string;
  slug: string;
  title: string;
  entryId?: string;
}

function pagePaths(doc: RetorikaDocument): PageFile[] {
  const seen = new Set<string>();
  const claim = (slug: string, path: string, i: number): void => {
    if (!SAFE_SLUG.test(slug)) {
      throw new Error(`buildSite: unsafe slug "${slug}" (expected ${SAFE_SLUG.source})`);
    }
    // The first page is always the entry, whatever its slug. Any later file that would land on
    // the same name, or reuse a slug, would make a link ambiguous.
    if (seen.has(slug) || (i > 0 && path === ENTRY)) {
      throw new Error(`buildSite: slug collision on "${slug}"`);
    }
    seen.add(slug);
  };
  return doc.pages.flatMap((page, i): PageFile[] => {
    const binding = page.binding;
    if (!binding) {
      const path = i === 0 ? ENTRY : `${page.slug}.html`;
      claim(page.slug, path, i);
      return [{ page, path, slug: page.slug, title: page.title }];
    }
    // **A page per entry is one file per entry and no file of its own** (ADR 0040 §1): the
    // template's slug names nothing on disk, so it is not claimed — a link to it is dead and
    // `listDeadDestinations` says so. Each entry's slug is a file, titled by the entry's title
    // field, in stored order.
    const collection = doc.collections.find((candidate) => candidate.id === binding.collectionId);
    if (!collection) {
      throw new Error(
        `buildSite: page "${page.id}" is drawn per entry of "${binding.collectionId}", which is not in the document`,
      );
    }
    return collection.entries.map((entry): PageFile => {
      if (entry.slug === undefined) {
        throw new Error(
          `buildSite: entry "${entry.id}" of "${collection.id}" has no slug to be drawn under`,
        );
      }
      const path = `${entry.slug}.html`;
      claim(entry.slug, path, i);
      return {
        page,
        path,
        slug: entry.slug,
        title: entryText(entry.fields[binding.titleField]) ?? page.title,
        entryId: entry.id,
      };
    });
  });
}

/** The owner said they hold a licence for this font, or the product may not publish it — read
 * from the record as data rather than trusted as a type, because the type is the parser's claim
 * and this is the publisher's own. */
function assertLicenceDeclared(font: OwnFont): void {
  const declared: unknown = (font.licence as { declared?: unknown } | undefined)?.declared;
  if (declared !== true) {
    throw new Error(
      `buildSite: the owner's font "${font.family}" (${font.id}) carries no licence declaration, so it cannot be published`,
    );
  }
}

function assertOrigin(baseUrl: string): void {
  const problem = `buildSite: baseUrl must be an absolute origin such as "https://example.test", got "${baseUrl}"`;
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error(problem);
  }
  if ((url.protocol !== "https:" && url.protocol !== "http:") || url.origin !== baseUrl) {
    throw new Error(problem);
  }
}

function assetPathFor(src: string): { path: string; contentType: string } {
  const name = src.slice(src.lastIndexOf("/") + 1);
  if (!SAFE_ASSET_NAME.test(name)) {
    throw new Error(`buildSite: unsafe asset name in src "${src}"`);
  }
  const extension = name.includes(".") ? name.slice(name.lastIndexOf(".") + 1).toLowerCase() : "";
  const contentType = Object.hasOwn(ASSET_TYPES, extension) ? ASSET_TYPES[extension] : undefined;
  if (contentType === undefined) {
    throw new Error(`buildSite: unsupported asset type in src "${src}"`);
  }
  return { path: `assets/${name}`, contentType };
}

/**
 * A validated document becomes the exact set of files that constitute its website.
 *
 * Layout, decided rather than improvised: the first page is index.html, every other page is
 * <slug>.html at the root, every file-backed image is assets/<basename> — a data: URI image
 * needs no file and is left inline. Pages keep the renderer's inlined CSS, so each one is
 * self-contained and opens by double-clicking it (ADR 0001).
 *
 * Throws on a missing asset, an unknown page slug collision, or an unsafe path.
 */
export function buildSite(doc: RetorikaDocument, options: BuildSiteOptions): SiteBundle {
  const pages = pagePaths(doc);
  if (options.baseUrl !== undefined) assertOrigin(options.baseUrl);

  const assetFiles = new Map<string, SiteFile>();
  const srcByPath = new Map<string, string>();
  const toBundle = (src: string): string => {
    // A data: URI is already a complete image inline in the HTML text, not a file that
    // needs a path in the bundle — safeUrl already restricted it to data:image/* at render
    // time. Left exactly as the document has it, the same as buildSite already does for links.
    if (src.startsWith("data:")) return src;
    const { path, contentType } = assetPathFor(src);
    const previous = srcByPath.get(path);
    if (previous !== undefined) {
      if (previous !== src) {
        throw new Error(`buildSite: "${previous}" and "${src}" would share the same file name`);
      }
      return path;
    }
    const contents = options.assets.get(src);
    if (contents === undefined) throw new Error(`buildSite: missing asset for src "${src}"`);
    srcByPath.set(path, src);
    assetFiles.set(path, { path, contents, contentType });
    return path;
  };

  // Every page rewritten once, and then drawn by id from that one document.
  //
  // This used to hand the renderer `{ ...doc, pages: [thisPage] }` — a way of saying "draw this
  // one" that predates `render`'s own `pageId` option (sprint 5 day 2). It stopped being harmless
  // on day 4: an «Avance» reads its title and its line from the page it points at, and a document
  // sliced down to one page has no such page in it, so every teaser published as a bare link with
  // no heading, no summary and no accessible name. Every unit test passed, because they all hand
  // the renderer a whole document; the browser walk is what found it.
  //
  // **The walk is the schema's** (ADR 0059): `imageSourcesOf` is what names the header's logo
  // beside the elements, so the logo is bundled under `assets/` and its `src` rewritten by the
  // same two lines that do it for a photograph, and a walk of this file's own could not forget it.
  for (const source of imageSourcesOf(doc)) toBundle(source.src);
  const rewrittenDoc = rewriteImageSources(doc, toBundle);

  const encoder = new TextEncoder();
  /**
   * Every face the site's pages name, gathered across pages before any file is written.
   *
   * Across pages rather than per page, and for the same reason the asset check below is: the ZIP is
   * one site. Two pages of one document share a theme today, so this is one set either way — but a
   * per-page collection would quietly become wrong the day they do not.
   */
  const fontFiles = new Set<string>();
  const pageFiles = pages.map(({ page, path, entryId }): SiteFile => {
    // `pagePath` is this file's own name, handed to the renderer rather than worked out there: one
    // authority for what a page is called, so `og:url` cannot disagree with the file beside it.
    // `entryId` says which entry a page per entry is drawn for, file by file.
    const { html, assets, fonts } = render(rewrittenDoc, "html", {
      pageId: page.id,
      pagePath: path,
      ...(entryId === undefined ? {} : { entryId }),
    });
    for (const file of fonts) fontFiles.add(file);
    // `collectAssets` walks the whole document, so this now checks the bundle holds every image
    // the *site* names rather than every image this page names. That is the stronger claim and the
    // one the promise is about: a ZIP is complete or it is not.
    for (const ref of assets) {
      if (!ref.src.startsWith("data:") && !assetFiles.has(ref.src)) {
        throw new Error(`buildSite: the page references "${ref.src}", which is not in the bundle`);
      }
    }
    return { path, contents: encoder.encode(html), contentType: "text/html; charset=utf-8" };
  });

  /**
   * The faces and their licences, as files.
   *
   * **The licence is not optional and not a courtesy.** The OFL requires its text to travel with the
   * Font Software, and a client publishes these files on their own domain — so a ZIP with a `woff2`
   * and no licence beside it is one we had no right to produce. `licencesFor` derives them from the
   * faces, so there is no list to keep in step by hand, and a test refuses the pairing being broken.
   */
  const fontBundleFiles: SiteFile[] = [];
  if (fontFiles.size > 0) {
    const supplied = options.fonts ?? new Map<string, Uint8Array>();
    /**
     * **A face the owner brought has a different obligation, and it is checked here, not only by
     * the parser** (ADR 0056 §6). There is no OFL to put beside it — the bytes are theirs — so what
     * the bundle requires is their declaration in the record, and this refuses a record without it
     * however the document was assembled: a hand-built one that never met `parseDocument` must fail
     * for the same reason a parsed one cannot exist. The file is matched to its record by the name
     * the renderer minted, so a `fonts/propia-…` the record does not account for is refused too.
     */
    const ownByFile = new Map(ownFacesFor(rewrittenDoc).map((face) => [face.file, face]));
    const shipped: string[] = [];
    for (const file of [...fontFiles].sort()) {
      const own = ownByFile.get(file);
      if (own !== undefined) {
        assertLicenceDeclared(own.font);
        const contents = supplied.get(file);
        if (contents === undefined) {
          throw new Error(`buildSite: missing the owner's font bytes for "${file}"`);
        }
        fontBundleFiles.push({
          path: `fonts/${file}`,
          contents,
          contentType: OWN_FACE_TYPES[own.face.format],
        });
        continue;
      }
      if (!Object.hasOwn(FONT_SOURCES, file)) {
        throw new Error(
          `buildSite: the page asks for font "${file}", which this product does not ship and the document does not declare`,
        );
      }
      const contents = supplied.get(file);
      if (contents === undefined) throw new Error(`buildSite: missing font bytes for "${file}"`);
      fontBundleFiles.push({ path: `fonts/${file}`, contents, contentType: "font/woff2" });
      shipped.push(file);
    }
    for (const path of licencesFor(shipped)) {
      const contents = supplied.get(path);
      if (contents === undefined) {
        throw new Error(
          `buildSite: missing licence text for "${path}", which a shipped face requires`,
        );
      }
      fontBundleFiles.push({ path, contents, contentType: "text/plain; charset=utf-8" });
    }
    // The licence the owner attached, when they did: the record says it exists, so a bundle
    // without it would be a bundle that lost a file the owner put there.
    for (const font of ownFontsFor(rewrittenDoc)) {
      const path = ownLicencePath(font);
      if (path === undefined || font.licenceFile === undefined) continue;
      const contents = supplied.get(path);
      if (contents === undefined) {
        throw new Error(
          `buildSite: missing the licence the owner attached for "${font.family}" (${path})`,
        );
      }
      fontBundleFiles.push({ path, contents, contentType: OWN_LICENCE_TYPES[font.licenceFile] });
    }
  }

  // The files a visible link leads to (ADR 0091), at the path the renderer wrote — `publishedFilePaths`,
  // the one function both read. Sorted by path, so the bundle is the same bytes every time (INV_5).
  const paths = publishedFilePaths(doc);
  const siteFiles: SiteFile[] = referencedFileIds(doc)
    .flatMap((id) => {
      const path = paths.get(id);
      if (path === undefined) return [];
      const contents = options.files?.get(storedFileName(id));
      if (contents === undefined) {
        throw new Error(`buildSite: missing the bytes of the file "${storedFileName(id)}"`);
      }
      assertSafePath(path);
      return [{ path, contents, contentType: "application/pdf" }];
    })
    .sort((a, b) => a.path.localeCompare(b.path));

  const manifest: SiteManifest = {
    siteId: options.siteId,
    schemaVersion: doc.schemaVersion,
    entry: ENTRY,
    pages: pages.map(({ slug, path, title }) => ({ slug, path, title })),
    assets: [...assetFiles.keys()].sort(),
    fonts: fontBundleFiles.map((file) => file.path).sort(),
    ...(siteFiles.length > 0 ? { files: siteFiles.map((file) => file.path) } : {}),
  };

  const files: SiteFile[] = [
    ...pageFiles,
    ...assetFiles.values(),
    ...fontBundleFiles,
    ...siteFiles,
    /**
     * The tab's icon (ADR 0054), one file for every page: each page links it by the same name,
     * and every page sits at the root beside it, so the relative link holds for all of them —
     * served, or opened from a disk by double-clicking. Before it the browser asked for
     * `/favicon.ico`, which no bundle had, and the 404 was a console error on every visit.
     */
    {
      path: FAVICON_PATH,
      contents: encoder.encode(faviconSvg(doc.theme, doc.siteName)),
      contentType: "image/svg+xml",
    },
    {
      path: "robots.txt",
      contents: encoder.encode(buildRobotsTxt(options.baseUrl)),
      contentType: "text/plain; charset=utf-8",
    },
  ];
  if (options.baseUrl !== undefined) {
    files.push({
      path: "sitemap.xml",
      contents: encoder.encode(buildSitemapXml(manifest, options.baseUrl)),
      contentType: "application/xml; charset=utf-8",
    });
  }

  files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  for (const file of files) assertSafePath(file.path);

  return { files, manifest };
}
