import { finish, openDatabase } from "./idb.ts";

/**
 * The bytes of the files a site's buttons lead to, kept in the browser between reloads (sprint 43 día
 * 5) — the sibling of `ownFonts.ts`, in its own database, `retorika.files`.
 *
 * **Keyed by stored name alone**, as the fonts are: `archivo-<id>.pdf` carries an id minted at random
 * (`mintFileId`), so it is one file in the whole browser whichever card or saved site holds it.
 *
 * **Nothing here deletes a file when a button stops leading to it.** «Quitar» is a step the owner can
 * undo, and an undo that brought the link back without its bytes would be a download refused. The
 * bytes go with «Volver a empezar», as the photographs' and the fonts' do.
 */

const DB_NAME = "retorika.files";
const STORE = "files";

export interface StoredFile {
  /** `archivo-<id>.pdf`. */
  file: string;
  bytes: Uint8Array;
}

/** `false` rather than a throw when the store will not take it, the contract `saveFontFiles` has. */
export async function saveFile(file: StoredFile): Promise<boolean> {
  try {
    const db = await openDatabase(DB_NAME, STORE);
    const transaction = db.transaction(STORE, "readwrite");
    transaction.objectStore(STORE).put(file, file.file);
    await finish(transaction);
    db.close();
    return true;
  } catch {
    return false;
  }
}

/** Everything stored; an unreadable store yields nothing, and the download gate says what is missing. */
export async function loadFiles(): Promise<StoredFile[]> {
  try {
    const db = await openDatabase(DB_NAME, STORE);
    const transaction = db.transaction(STORE, "readonly");
    const request = transaction.objectStore(STORE).getAll();
    await finish(transaction);
    db.close();
    const rows = (request.result as Partial<StoredFile>[]) ?? [];
    return rows.flatMap((row) =>
      typeof row.file === "string" && row.bytes instanceof Uint8Array
        ? [{ file: row.file, bytes: row.bytes }]
        : [],
    );
  } catch {
    return [];
  }
}

/** «Volver a empezar» means gone. */
export async function clearFiles(): Promise<void> {
  try {
    const db = await openDatabase(DB_NAME, STORE);
    const transaction = db.transaction(STORE, "readwrite");
    transaction.objectStore(STORE).clear();
    await finish(transaction);
    db.close();
  } catch {
    // Nothing to do and nothing worth saying, as for the photographs and the fonts.
  }
}
