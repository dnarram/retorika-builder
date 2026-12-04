import { MAX_FILE_BYTES as CAP } from "@retorika/schema";

/**
 * **What a file a button leads to may be** (sprint 43 día 5; the feature is ADR 0091, día 6). Today a
 * PDF and nothing else — a menu, a price list — because it is the one format every phone and every
 * browser opens without an application, and the one the account's `archivos` bucket admits
 * (migration `0006`).
 *
 * **Foreign bytes get a cap before they are read, the type from the bytes, and nothing parsed**
 * (the memory «bytes ajenos»): the cap is checked against `File.size` before a byte is read; the type
 * is the five-byte signature `%PDF-`, never `File.type` nor the extension; and nothing here opens the
 * PDF, so there is no expansion to bound — a PDF is stored and shipped as the owner gave it, the way a
 * font's licence is.
 */

/**
 * **Refused above this, per file** — David's answer 6a (2 December 2026): 5 MiB, so a menu with
 * photographs fits. The editor refuses before reading, `/api/download` refuses a file part above it
 * (día 6), and the `archivos` bucket carries the same number as its `file_size_limit`:
 * `fileCaps.test.ts` reads the migration and holds the three to one number.
 */
/** How many files one site may carry (answer 6a): three menus is a restaurant; a fourth is a library. */
export { MAX_FILE_BYTES, MAX_FILES } from "@retorika/schema";

/** The one type a stored file is given, read from its bytes. */
export const FILE_MEDIA_TYPE = "application/pdf";

/** `%PDF-`: the signature every PDF opens with, whatever its version. */
const PDF_SIGNATURE = [0x25, 0x50, 0x44, 0x46, 0x2d];

/**
 * Whether these bytes are a PDF, by their first five bytes. **Not `sniffLicence`'s `%PDF`** — that
 * one accepts four bytes and also reads text, for a licence; this is its own five-byte rule for a
 * different door, and the two are kept apart rather than abstracted at two uses (CLAUDE.md).
 */
export function sniffPdf(bytes: Uint8Array): boolean {
  return PDF_SIGNATURE.every((byte, index) => bytes[index] === byte);
}

/**
 * The name a file is stored under, in the browser and in the account: `archivo-<id>.pdf`, the id
 * eight hex digits minted at upload. Never the owner's name, which may carry anything — the owner's
 * name is kept in the document (día 6) and only becomes a file name in the ZIP, through
 * `publishedFileName`.
 */
const STORED_FILE = /^archivo-[0-9a-f]{8}\.pdf$/;

/** The media type a stored file is handed out with, from the name this product minted — or a throw
 * for a name it did not mint, the contract `fontFileType` has. */
export function storedFileType(file: string): string {
  if (!STORED_FILE.test(file))
    throw new Error(`fileBytes: "${file}" is not a name this product mints`);
  return FILE_MEDIA_TYPE;
}

export { publishedFileName, storedFileName } from "@retorika/schema";

/** Eight lower-case hex digits no file of this site already has. */
export function mintFileId(taken: readonly string[]): string {
  for (;;) {
    const bytes = crypto.getRandomValues(new Uint8Array(4));
    const id = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    if (!taken.includes(id)) return id;
  }
}

/**
 * **Why a file the owner picked is refused, or `null`** — read in this order: the size first, from
 * `File.size`, before a byte is read; then the five bytes. The caller reads only the first five bytes
 * for the second check, so a 2 GB file is refused without being opened.
 */
export function fileRefusal(size: number, head: Uint8Array): "tooLarge" | "notPdf" | null {
  // The schema's number, the same the bucket and the route enforce.
  if (size > CAP) return "tooLarge";
  if (!sniffPdf(head)) return "notPdf";
  return null;
}
