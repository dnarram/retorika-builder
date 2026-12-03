import type { Client } from "../auth/clients.ts";
import { FILE_MEDIA_TYPE, sniffPdf, storedFileType } from "../editor/fileBytes.ts";
import type { StoredFile } from "../editor/ownFiles.ts";
import { photoSyncPlan } from "./photoSync.ts";

/**
 * The files a site's buttons lead to, in the account rather than in one browser (sprint 43 día 5) —
 * the sibling of `fontStorage.ts`, over the `archivos` bucket migration `0006` creates.
 *
 * **Everything here takes the `Client` rather than building one**, as its siblings do: the client
 * carries the signed-in person's own session, and what it may do is decided by the policies in
 * `packages/db/migrations/0006-*.sql`, proven as SQL by `packages/db/test/storage.pg.test.ts`. What is
 * proven here, in `fileStorage.test.ts`, is the half that is ours: the path, the content type from the
 * bytes, the sniff on the way back, and what a sync reports.
 *
 * Simpler than the fonts on purpose: a file is one object, so the count the indicator shows is of
 * files, and the content type is the one the bucket admits.
 */

/** The bucket migration `0006` creates. Private: a published site never reads from it (ADR 0001). */
export const FILE_BUCKET = "archivos";

/**
 * Where one file lives: `<owner>/<site>/archivo-<id>.pdf` — ownership the first segment, a site's files
 * a listable prefix, the name the editor minted. Refuses what `fontObjectPath` refuses: an empty
 * segment, a separator, `..`, and a name this product does not mint (`storedFileType` throws).
 */
export function fileObjectPath(ownerId: string, siteId: string, file: string): string {
  for (const part of [ownerId, siteId, file]) {
    if (part === "" || part.includes("/") || part.includes("\\") || part.includes("..")) {
      throw new Error(`fileObjectPath: refusing "${part}" as a path segment`);
    }
  }
  storedFileType(file);
  return `${ownerId}/${siteId}/${file}`;
}

function fileOf(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

/**
 * Stores one file, typed by its bytes. `false` when the bytes are not a PDF (nothing is sent) or when
 * the store refuses. **Both the Blob's own type and the `contentType` option are set**: storage-js
 * sends a Blob as multipart, and the part's type is the Blob's (the memory «abrir desde la cuenta»).
 */
export async function uploadFile(client: Client, path: string, blob: Blob): Promise<boolean> {
  storedFileType(fileOf(path));
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (!sniffPdf(bytes)) return false;
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  const { error } = await client.storage
    .from(FILE_BUCKET)
    .upload(path, new Blob([buffer], { type: FILE_MEDIA_TYPE }), {
      contentType: FILE_MEDIA_TYPE,
      upsert: true,
    });
  return !error;
}

/** Reads one file back, or `null`. **Re-sniffed**: the bucket trusts what the uploader declared. */
export async function downloadFile(client: Client, path: string): Promise<Uint8Array | null> {
  const { data, error } = await client.storage.from(FILE_BUCKET).download(path);
  if (error || !data) return null;
  const bytes = new Uint8Array(await data.arrayBuffer());
  return sniffPdf(bytes) ? bytes : null;
}

/** Every file stored for one site, as full paths. Empty when the store refuses. */
export async function listFileObjects(
  client: Client,
  ownerId: string,
  siteId: string,
): Promise<string[]> {
  const prefix = `${ownerId}/${siteId}`;
  const { data, error } = await client.storage.from(FILE_BUCKET).list(prefix);
  if (error || !Array.isArray(data)) return [];
  return data.filter((entry) => entry.name !== "").map((entry) => `${prefix}/${entry.name}`);
}

/** Removes files by full path. `false` when the store refused. */
export async function removeFileObjects(
  client: Client,
  paths: readonly string[],
): Promise<boolean> {
  if (paths.length === 0) return true;
  const { error } = await client.storage.from(FILE_BUCKET).remove([...paths]);
  return !error;
}

/**
 * Brings the account's copy of a site's files in line with its document, and says which are still not
 * there — **only ever after a save the database accepted** (ADR 0037 §5's rule, the caller's). The
 * arithmetic is `photoSyncPlan`, reused as it is. A file is short when the store refused it, or when
 * neither the bucket nor this browser has it.
 */
export async function reconcileSiteFiles(
  client: Client,
  site: { ownerId: string; siteId: string },
  wanted: readonly string[],
  held: readonly string[],
  blobFor: (file: string) => Promise<Blob | undefined>,
): Promise<{ short: string[] }> {
  const prefix = `${site.ownerId}/${site.siteId}/`;
  const plan = photoSyncPlan({
    wanted,
    remote: (await listFileObjects(client, site.ownerId, site.siteId)).map((path) =>
      path.slice(prefix.length),
    ),
    local: held,
    pathFor: (file) => fileObjectPath(site.ownerId, site.siteId, file),
  });

  const failed: string[] = [];
  for (const file of plan.upload) {
    let blob: Blob | undefined;
    try {
      blob = await blobFor(file);
    } catch {
      blob = undefined;
    }
    const path = fileObjectPath(site.ownerId, site.siteId, file);
    if (!blob || !(await uploadFile(client, path, blob))) failed.push(file);
  }

  // Last, and a failure is not counted: a file no document names costs storage and tells nobody
  // anything. The next reconciliation tries again.
  if (plan.remove.length > 0) await removeFileObjects(client, plan.remove);

  return { short: [...plan.missing, ...failed] };
}

/** The files of a site this browser does not hold, fetched out of the owner's folder. */
export async function fetchSiteFiles(
  client: Client,
  site: { ownerId: string; siteId: string },
  files: readonly string[],
): Promise<{ fetched: StoredFile[]; failed: string[] }> {
  const fetched: StoredFile[] = [];
  const failed: string[] = [];
  for (const file of files) {
    let bytes: Uint8Array | null = null;
    try {
      bytes = await downloadFile(client, fileObjectPath(site.ownerId, site.siteId, file));
    } catch {
      bytes = null;
    }
    if (bytes) fetched.push({ file, bytes });
    else failed.push(file);
  }
  return { fetched, failed };
}
