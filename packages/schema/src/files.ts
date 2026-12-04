import { z } from "zod";
import type { ContentElement, RetorikaDocument } from "./document.ts";

/**
 * **A file a button leads to** (ADR 0091, sprint 43 día 6): a PDF of the site — a menu, a price list —
 * that travels in the ZIP beside the page, the way a photograph and an own font do.
 *
 * **Shape, not bytes.** The document says which files exist, the name the owner gave each one and how
 * big it is; the bytes live in the browser (`retorika.files`) and with the account (the `archivos`
 * bucket, migration `0006`). A link names a file by `archivo:<id>`, a scheme of this product's own,
 * and the renderer turns that into `./archivos/<name>.pdf` — the name derived from the owner's, never
 * the owner's as typed (`publishedFileName`). So a document never names a path (ADR 0046 §2).
 */

/** **5 MiB a file** (David's answer 6a): a menu with photographs fits. The same number is the
 * `archivos` bucket's `file_size_limit` and `/api/download`'s cap for a file part. */
export const MAX_FILE_BYTES = 5 * 1024 * 1024;

/** **Three a site** (answer 6a): three menus is a restaurant; a fourth is a library. */
export const MAX_FILES = 3;

/** Minted in the editor: eight lower-case hex digits, the alphabet a file name admits. */
export const FILE_ID_PATTERN = /^[0-9a-f]{8}$/;

/** How a link names a file: `archivo:<id>`. */
export const FILE_HREF = /^archivo:([0-9a-f]{8})$/;

export const siteFileSchema = z.strictObject({
  id: z.string().regex(FILE_ID_PATTERN),
  /** The name the owner's file had, kept for the row in «Campos» and for the published name. */
  name: z.string().min(1).max(120),
  /** Its size, for the row («carta.pdf · 1,2 MB») and for the download's arithmetic. */
  bytes: z.number().int().min(1).max(MAX_FILE_BYTES),
});

export type SiteFile = z.infer<typeof siteFileSchema>;

export const siteFilesSchema = z
  .array(siteFileSchema)
  .max(MAX_FILES)
  .refine((files) => new Set(files.map((file) => file.id)).size === files.length, {
    message: "two files share an id",
  });

/** The id an href names, or `undefined` for anything that is not `archivo:<id>`. */
export function fileIdOf(href: string): string | undefined {
  return FILE_HREF.exec(href.trim())?.[1];
}

/** The name a file is stored under, in the browser and in the account. Never the owner's. */
export function storedFileName(id: string): string {
  return `archivo-${id}.pdf`;
}

/** The longest a published name may be, before `.pdf`. */
const MAX_NAME = 80;

/**
 * **The name a file takes in the downloaded site**, from the one the owner gave it: «Carta de
 * otoño.pdf» → `carta-de-otono.pdf`. Accents become their letter, everything outside `a-z0-9` a hyphen,
 * runs collapse, ends are trimmed, at most 80 characters; nothing left is `archivo`. **Unique among
 * `taken`**: a second «carta» is `carta-2.pdf`.
 */
export function publishedFileName(name: string, taken: readonly string[]): string {
  const base =
    name
      .replace(/\.pdf$/i, "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, MAX_NAME)
      .replace(/-+$/g, "") || "archivo";
  let candidate = `${base}.pdf`;
  for (let n = 2; taken.includes(candidate); n += 1) candidate = `${base}-${n}.pdf`;
  return candidate;
}

/**
 * **Where each file of the document is published**: `archivos/<name>.pdf`, by id, the names made
 * unique in the order `doc.files` lists them — so the same document always publishes the same paths
 * (INV_5), and the renderer, the publisher and the editor read one answer.
 */
export function publishedFilePaths(doc: RetorikaDocument): ReadonlyMap<string, string> {
  const paths = new Map<string, string>();
  const taken: string[] = [];
  for (const file of doc.files ?? []) {
    const name = publishedFileName(file.name, taken);
    taken.push(name);
    paths.set(file.id, `archivos/${name}`);
  }
  return paths;
}

function linkHrefs(elements: readonly ContentElement[], out: string[], visibleOnly: boolean): void {
  for (const element of elements) {
    if (visibleOnly && element.hidden) continue;
    if (element.value?.kind === "link") out.push(element.value.href);
    for (const item of element.items ?? []) linkHrefs(item.elements, out, visibleOnly);
  }
}

/**
 * The ids of the files the site's links lead to — **visible links only** when `visibleOnly`, which is
 * what the ZIP ships and what the download asks for: a file only a hidden button names would be a file
 * nobody can reach.
 */
export function referencedFileIds(doc: RetorikaDocument, visibleOnly = true): string[] {
  const hrefs: string[] = [];
  for (const page of doc.pages) {
    for (const section of page.sections) linkHrefs(section.content, hrefs, visibleOnly);
  }
  const ids = new Set<string>();
  for (const href of hrefs) {
    const id = fileIdOf(href);
    if (id !== undefined) ids.add(id);
  }
  return [...ids].sort();
}

/**
 * **A file added to the document** — or its record replaced, the same id with a new name and size when
 * the owner picks another PDF for the same button. Files no link names any more (hidden ones included,
 * so an undoable «Quitar» does not lose its file) are dropped in the same step: the list is the files
 * the site still uses, and the three a site may hold are not spent on ones it stopped using. Throws when
 * the result would exceed `MAX_FILES`.
 */
export function addFile(doc: RetorikaDocument, file: SiteFile): RetorikaDocument {
  const named = new Set(referencedFileIds(doc, false));
  const kept = (doc.files ?? []).filter((each) => each.id !== file.id && named.has(each.id));
  const files = [...kept, siteFileSchema.parse(file)];
  const parsed = siteFilesSchema.safeParse(files);
  if (!parsed.success) {
    throw new Error(`addFile: ${parsed.error.issues.map((issue) => issue.message).join("; ")}`);
  }
  return { ...doc, files: parsed.data };
}

/**
 * The visible links that lead to one file, as addresses — what «Quitar el enlace» hides when the
 * browser no longer holds the file's bytes (ADR 0091), through `hideLinks`, in one step.
 */
export function linksToFile(
  doc: RetorikaDocument,
  id: string,
): { sectionId: string; elementId: string }[] {
  const out: { sectionId: string; elementId: string }[] = [];
  const walk = (sectionId: string, elements: readonly ContentElement[]) => {
    for (const element of elements) {
      if (element.hidden) continue;
      if (element.value?.kind === "link" && fileIdOf(element.value.href) === id) {
        out.push({ sectionId, elementId: element.id });
      }
      for (const item of element.items ?? []) walk(sectionId, item.elements);
    }
  };
  for (const page of doc.pages)
    for (const section of page.sections) walk(section.id, section.content);
  return out;
}
