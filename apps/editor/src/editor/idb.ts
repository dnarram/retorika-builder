/**
 * **The two IndexedDB helpers the editor's three byte stores share** — the photographs
 * (`retorika.photos`, `photos.ts`), the owner's own fonts (`retorika.fonts`, `ownFonts.ts`) and, since
 * sprint 43 día 5, the files a button leads to (`retorika.files`, `ownFiles.ts`).
 *
 * `ownFonts.ts` wrote them a second time with the note «two uses, and CLAUDE.md waits for the third».
 * This is the third, so they live here once: one database per store, opened at version 1 with the one
 * object store it holds, and a transaction turned into a promise that rejects on abort as on error.
 */

export function openDatabase(name: string, store: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = globalThis.indexedDB.open(name, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(store)) request.result.createObjectStore(store);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("indexedDB.open failed"));
  });
}

export function finish(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("transaction aborted"));
    transaction.onerror = () => reject(transaction.error ?? new Error("transaction failed"));
  });
}
