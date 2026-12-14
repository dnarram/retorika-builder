import {
  BACKGROUND_MAX_EDGE,
  type Background,
  type Extremes,
  LOGO_MAX_EDGE,
} from "@retorika/schema";
import {
  BACKGROUND_MAX_BYTES,
  BACKGROUND_WARN_BYTES,
  backgroundExtremes,
  backgroundSrcFor,
  backgroundTypeFor,
} from "./backgroundMotif.ts";
import { finish, openDatabase } from "./idb.ts";
import { type AcceptedImageType, extensionFor, isAcceptedImage, sniffImage } from "./imageBytes.ts";

/**
 * A photo the owner uploaded: recognised, resized, re-encoded, and kept where a few hundred
 * kilobytes of binary belong — which is not the JSON session `localStorage` rewrites on every
 * debounce. ADR 0018.
 *
 * Re-encoding is not only about size. A canvas draws pixels and nothing else, so what comes out
 * the other side has **no metadata at all** — no camera, no timestamp and, the one that matters,
 * no GPS coordinates. Nobody uploads a picture of their shop expecting to publish where they
 * were standing when they took it.
 */

/** Refused before decoding: a phone photo is 3-12 MB, so this only catches something that is not
 * a photo at all. The real bound on what travels is the re-encode below. */
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

/**
 * The longest edge a published cover needs. A cover is drawn full width, so this is generous for
 * a laptop and enough for a phone at 2x; beyond it the file grows and nothing on screen improves.
 * The photo is a separate file, so none of it counts against Part 8.5's 60 KB page budget — what
 * it bounds is the size of the ZIP the owner has to upload somewhere.
 */
const MAX_EDGE = 1600;

/** JPEG, always, whatever went in. One output format means one extension and one content type,
 * and a photograph is what this slot holds — transparency on a full-bleed cover means nothing.
 * 0.82 is the usual knee: visually indistinguishable from 0.95 at a fraction of the bytes. */
const OUTPUT_TYPE: AcceptedImageType = "image/jpeg";
const OUTPUT_QUALITY = 0.82;

export type PhotoRejection =
  | { reason: "tooLarge" }
  | { reason: "heic" }
  | { reason: "unsupported" }
  | { reason: "undecodable" };

/** A logo's refusals are a photograph's plus one: markup, named so the message can say what to
 * export instead (ADR 0059). A photograph that is an SVG is simply «no es una foto». */
export type LogoRejection = PhotoRejection | { reason: "svg" };

export interface PreparedPhoto {
  bytes: Uint8Array;
  type: AcceptedImageType;
  width: number;
  height: number;
}

export type PhotoResult = { ok: true; photo: PreparedPhoto } | { ok: false; error: PhotoRejection };
export type LogoResult = { ok: true; logo: PreparedPhoto } | { ok: false; error: LogoRejection };

/**
 * A `Blob` of these bytes.
 *
 * Copied into a fresh, concrete `ArrayBuffer` rather than handed the view directly: a
 * `Uint8Array` is typed over the generic `ArrayBufferLike`, which `BlobPart` does not accept,
 * and a cast would only hide that. The download route does the same thing to the ZIP, for the
 * same reason, and says so there too.
 */
export function photoBlob(bytes: Uint8Array, type = "image/jpeg"): Blob {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return new Blob([buffer], { type });
}

/**
 * The file name this photo takes inside the ZIP, which is also the `src` the document carries.
 *
 * Derived from the section **and the element**, and stable so that re-uploading over the same
 * image replaces it rather than accumulating a second file.
 *
 * The element id joined sprint 5 day 3, when "Fotos de trabajos" made a section able to hold more
 * than one photograph. Until then every section had at most one image slot, so the section alone
 * was unique and the name was shorter for it. In a gallery it was actively wrong: eight cards all
 * resolved to `foto-sec-gallery.jpg`, so each upload silently overwrote the last one's bytes and
 * the published page showed the same photograph eight times. Found in the browser — nothing failed,
 * which is what made it worth finding there.
 *
 * `(sectionId, elementId)` is unique across the whole document: section ids are minted unique by
 * `mintSectionId`, and document rule 5 scopes element-id uniqueness to the whole section, items
 * included. Older sessions are unaffected — a document carries its srcs as data and IndexedDB is
 * keyed by them, so a photo uploaded under the old name keeps resolving under the old name.
 */
export function photoSrcFor(sectionId: string, elementId: string): string {
  return `foto-${sectionId}-${elementId}.${extensionFor(OUTPUT_TYPE)}`;
}

/**
 * The name a ficha's photograph is stored and published under (sprint 44 día 7, ADR 0093): unique per
 * `(collection, entry, field)` for the reason `photoSrcFor` is unique per `(section, element)` — a ficha
 * re-photographed overwrites its own bytes and nobody else's — and never colliding with an element's,
 * which never carries `ficha-` in its name.
 */
/** Which ficha's photograph a picked file is for: the «address» a ficha's photograph has, as an
 * element has its `ElementAddress`. */
export interface EntryPhotoTarget {
  collectionId: string;
  entryId: string;
  field: string;
}

export function entryPhotoSrcFor(collectionId: string, entryId: string, field: string): string {
  return `foto-ficha-${collectionId}-${entryId}-${field}.${extensionFor(OUTPUT_TYPE)}`;
}

/** Which card's empty photograph slot a picked file is for (sprint 44 día 9): «Poner foto» on a
 * «Servicios» card or a «Precios» line of its own, whose photograph does not exist yet. */
export interface CardPhotoTarget {
  sectionId: string;
  item: { list: string; id: string };
  slot: string;
  /** The order of a card's slots, so the photograph lands where the catalog puts it: first. */
  slotOrder: readonly string[];
}

/** The name a card's photograph is stored under: unique per `(section, card, slot)`, as
 * `photoSrcFor` is per `(section, element)` — the element does not exist until the photograph does. */
export function cardPhotoSrcFor(sectionId: string, itemId: string, slot: string): string {
  return `foto-${sectionId}-${itemId}-${slot}.${extensionFor(OUTPUT_TYPE)}`;
}

function scaled(width: number, height: number, maxEdge: number): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxEdge) return { width, height };
  const ratio = maxEdge / longest;
  // Never a side of 0: a 2000×1 strip would round to nothing, and a canvas of no width gives no file.
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

/**
 * Recognised bytes, decoded and drawn onto a canvas no larger than `maxEdge` a side — the step a
 * photograph and the logo share, before each is encoded its own way. `undefined` for bytes that
 * will not decode: truncated, or a format the browser cannot read.
 */
async function drawScaled(
  // Over a concrete `ArrayBuffer`, which is what `file.arrayBuffer()` gives and what `BlobPart`
  // accepts; the generic `ArrayBufferLike` a bare `Uint8Array` is typed over is not one.
  original: Uint8Array<ArrayBuffer>,
  kind: AcceptedImageType,
  maxEdge: number,
): Promise<{ canvas: HTMLCanvasElement; width: number; height: number } | undefined> {
  let bitmap: ImageBitmap;
  try {
    // `from-image` applies the EXIF rotation a phone writes rather than encoding it, which is why
    // a photo taken sideways comes out upright instead of on its side. Browsers that do not know
    // the option ignore it.
    bitmap = await createImageBitmap(new Blob([original], { type: kind }), {
      imageOrientation: "from-image",
    });
  } catch {
    return undefined;
  }

  const size = scaled(bitmap.width, bitmap.height, maxEdge);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    return undefined;
  }
  context.drawImage(bitmap, 0, 0, size.width, size.height);
  bitmap.close();
  return { canvas, ...size };
}

/**
 * A file from the picker, turned into bytes that are safe to bundle.
 *
 * The sniff comes first and is the only thing trusted: `file.type` is whatever the browser felt
 * like reporting, and the extension is whatever the file was called.
 */
export async function preparePhoto(file: File): Promise<PhotoResult> {
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: { reason: "tooLarge" } };

  const original = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(original);
  if (kind === "image/heic") return { ok: false, error: { reason: "heic" } };
  if (!isAcceptedImage(kind)) return { ok: false, error: { reason: "unsupported" } };

  const drawn = await drawScaled(original, kind, MAX_EDGE);
  if (!drawn) return { ok: false, error: { reason: "undecodable" } };

  const blob = await new Promise<Blob | null>((resolve) => {
    drawn.canvas.toBlob(resolve, OUTPUT_TYPE, OUTPUT_QUALITY);
  });
  if (!blob) return { ok: false, error: { reason: "undecodable" } };

  return {
    ok: true,
    photo: {
      bytes: new Uint8Array(await blob.arrayBuffer()),
      type: OUTPUT_TYPE,
      width: drawn.width,
      height: drawn.height,
    },
  };
}

// ---------------------------------------------------------------------------
// The logo (ADR 0059)
// ---------------------------------------------------------------------------

/**
 * **PNG, always, whatever went in — and never JPEG.** A JPEG has no alpha channel: a logo with a
 * transparent ground flattened to white is a white box on a `primary` or `ink` bar, which is the
 * one thing a brand mark must not be. PNG is lossless, keeps the alpha, and — because it comes
 * out of a canvas like a photograph's JPEG — carries **no metadata**: the same property ADR 0018
 * gives a photograph, which the plan's «se guardan tal cual» would have given up for a PNG or WebP
 * kept byte for byte. One output type also means one extension and one content type for the
 * bucket (`LOGO_CONTENT_TYPE`, migration `0005`). What it costs is said in the ADR: a canvas's PNG
 * is not an optimised PNG, and a small palette file can come out larger than it went in — on the
 * owner's line of the weight budget, never ours.
 */
const LOGO_OUTPUT_TYPE: AcceptedImageType = "image/png";

/**
 * Eight lower-case hex digits from `crypto.getRandomValues` — the only thing of the owner's that
 * enters the file name, so a logo called `../evil.png` or `Logo Final (2).PNG` publishes as
 * `logo-3f9a7c21.png` and nothing of its name is ever read (the rule ADR 0056 set for a font).
 */
export function mintLogoId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * The `src` the document carries for a logo, which is also its file name in IndexedDB, in the
 * bucket (`<owner>/<site>/logo-<id>.png`) and under `assets/` in the ZIP. **Minted anew for every
 * upload** rather than stable like `photoSrcFor`'s: a photograph replaces the one in its slot, but
 * a logo replaced gets a new name so that no cached copy — the bucket's, a browser's — can show
 * the old mark under the new document.
 */
export function logoSrcFor(id: string): string {
  return `logo-${id}.${extensionFor(LOGO_OUTPUT_TYPE)}`;
}

/**
 * A logo file from the picker, turned into the PNG the header shows.
 *
 * The same sniff as a photograph's, with one more name in the refusals: markup is «svg», so the
 * message can say «exporta tu logo en PNG» instead of «no es una foto» to the one person most
 * likely to be holding a vector. No EXIF rotation is applied — a logo is not a phone photograph —
 * but `drawScaled` applies it anyway and it costs nothing when there is none.
 */
export async function prepareLogo(file: File): Promise<LogoResult> {
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: { reason: "tooLarge" } };

  const original = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(original);
  if (kind === "image/heic") return { ok: false, error: { reason: "heic" } };
  if (kind === "image/svg+xml") return { ok: false, error: { reason: "svg" } };
  if (!isAcceptedImage(kind)) return { ok: false, error: { reason: "unsupported" } };

  // The schema's own edge (sprint 30 día 7): it is drawn 40px tall in the bar, so 512px is already
  // more than a 2x and a 3x screen ask for of a wide wordmark, and the size the document keeps for
  // the `<img>` can never be one this function did not produce.
  const drawn = await drawScaled(original, kind, LOGO_MAX_EDGE);
  if (!drawn) return { ok: false, error: { reason: "undecodable" } };

  const blob = await new Promise<Blob | null>((resolve) => {
    drawn.canvas.toBlob(resolve, LOGO_OUTPUT_TYPE);
  });
  if (!blob) return { ok: false, error: { reason: "undecodable" } };

  return {
    ok: true,
    logo: {
      bytes: new Uint8Array(await blob.arrayBuffer()),
      type: LOGO_OUTPUT_TYPE,
      width: drawn.width,
      height: drawn.height,
    },
  };
}

// ---------------------------------------------------------------------------
// A background with motifs (ADR 0081, sprint 40 día 6)
// ---------------------------------------------------------------------------

/** A background's refusals are the logo's plus two: too heavy once encoded, and nothing visible. */
export type BackgroundRejection = LogoRejection | { reason: "tooHeavy" } | { reason: "empty" };

export interface PreparedBackground {
  bytes: Uint8Array;
  type: "image/png" | "image/jpeg";
  /** The `src` it will be kept and published under, minted for this upload. */
  src: string;
  width: number;
  height: number;
  extremes: Extremes;
  /** Over `BACKGROUND_WARN_BYTES`: kept, and the panel says what it costs. */
  heavy: boolean;
}

export type BackgroundResult =
  | { ok: true; background: PreparedBackground }
  | { ok: false; error: BackgroundRejection };

/** Decoded pixels of these bytes at their own size — what `backgroundExtremes` must read. */
async function pixelsAtSavedSize(
  bytes: Uint8Array<ArrayBuffer>,
  type: string,
): Promise<Uint8ClampedArray | undefined> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(new Blob([bytes], { type }));
  } catch {
    return undefined;
  }
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return undefined;
    context.drawImage(bitmap, 0, 0);
    return context.getImageData(0, 0, bitmap.width, bitmap.height).data;
  } finally {
    bitmap.close();
  }
}

/**
 * **A picture from the picker, turned into the background the document will name** (ADR 0081):
 * sniffed by its bytes (an SVG refused with the logo's sentence, a HEIC with its own), drawn onto a
 * canvas of at most 1600 px a side — so it carries no metadata, ADR 0018's property — and encoded
 * **as PNG when it has any transparency, as JPEG at 0.82 when it has none** (David's answer).
 *
 * Then its extremes, **read from the encoded bytes decoded again at the size they were saved at**
 * (David's adjustment 2): not from the canvas before encoding, because a JPEG's ringing is part of
 * what will be published, and never from a reduced sample, because reducing averages a thin stroke
 * into a grey and the veil derived from a grey leaves the stroke under the words.
 *
 * Refused over 2 MiB once encoded — the bucket's limit and the download's — and kept, with the
 * panel saying so, over 300 KB.
 */
export async function prepareBackground(file: File): Promise<BackgroundResult> {
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: { reason: "tooLarge" } };

  const original = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(original);
  if (kind === "image/heic") return { ok: false, error: { reason: "heic" } };
  if (kind === "image/svg+xml") return { ok: false, error: { reason: "svg" } };
  if (!isAcceptedImage(kind)) return { ok: false, error: { reason: "unsupported" } };

  const drawn = await drawScaled(original, kind, BACKGROUND_MAX_EDGE);
  if (!drawn) return { ok: false, error: { reason: "undecodable" } };
  const context = drawn.canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return { ok: false, error: { reason: "undecodable" } };
  const type = backgroundTypeFor(context.getImageData(0, 0, drawn.width, drawn.height).data);

  const blob = await new Promise<Blob | null>((resolve) => {
    if (type === "image/jpeg") drawn.canvas.toBlob(resolve, type, OUTPUT_QUALITY);
    else drawn.canvas.toBlob(resolve, type);
  });
  if (!blob) return { ok: false, error: { reason: "undecodable" } };
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (bytes.byteLength > BACKGROUND_MAX_BYTES) return { ok: false, error: { reason: "tooHeavy" } };

  const saved = await pixelsAtSavedSize(bytes, type);
  if (!saved) return { ok: false, error: { reason: "undecodable" } };
  const extremes = backgroundExtremes(saved);
  if (!extremes) return { ok: false, error: { reason: "empty" } };

  return {
    ok: true,
    background: {
      bytes,
      type,
      src: backgroundSrcFor(mintLogoId(), type),
      width: drawn.width,
      height: drawn.height,
      extremes,
      heavy: bytes.byteLength > BACKGROUND_WARN_BYTES,
    },
  };
}

/** The record the document keeps for a prepared background, painted `paint`. */
export function backgroundRecord(
  prepared: Pick<PreparedBackground, "src" | "width" | "height" | "extremes">,
  paint: Background["paint"],
): Background {
  return {
    src: prepared.src,
    width: prepared.width,
    height: prepared.height,
    paint,
    extremes: prepared.extremes,
  };
}

/**
 * The content type stored bytes should be given back as — read off the bytes, because the store
 * keeps bytes and not types. A photograph is the JPEG `preparePhoto` wrote and the logo the PNG
 * `prepareLogo` wrote; a record written before either existed is a JPEG too. Never guessed from
 * the name.
 */
export function photoType(bytes: Uint8Array): AcceptedImageType {
  const kind = sniffImage(bytes);
  return isAcceptedImage(kind) ? kind : OUTPUT_TYPE;
}

// ---------------------------------------------------------------------------
// Where the bytes live between a reload
// ---------------------------------------------------------------------------

const DB_NAME = "retorika.photos";
const STORE = "photos";

/**
 * Which set of photographs a stored one belongs to.
 *
 * **It was the variant number alone until 9 October 2026, and that was a collision waiting for a
 * second source of documents.** The three cards are three documents and all three carry a section
 * called `sec-cover`, so the variant was enough while every document came from this browser's own
 * session. Since ADR 0034 a document can also come from the account, and `photoSrcFor` builds its
 * name from the section and the element — which means the cover of *every* site is
 * `foto-sec-cover-el-image.jpg`. One key, two sites, and whichever was written last is what both
 * of them showed.
 *
 * So a site opened from the account is its own scope, keyed by the site's id. Nothing is dropped
 * to achieve that: the alternative considered was not storing an account site's photographs here
 * at all, which trades a collision for a photograph that disappears on reload, and a silent loss
 * of somebody's work is worse than the thing it fixes.
 */
export type PhotoScope =
  /** One of the three cards of this browser's session. */
  | { kind: "variant"; variant: number }
  /** One site opened from the account, whichever card it is shown in. */
  | { kind: "site"; siteId: string };

/** The scope as it is written into the store. `v0` and `site:<uuid>` cannot collide: a uuid is
 * never a digit, and the prefix is there so a reader of the raw store can tell which is which. */
export function scopeKey(scope: PhotoScope): string {
  return scope.kind === "variant" ? `v${scope.variant}` : `site:${scope.siteId}`;
}

function keyFor(scope: PhotoScope, src: string): string {
  return `${scopeKey(scope)}:${src}`;
}

export interface StoredPhoto {
  /** `scopeKey`'s output, not the scope itself: what is in the store is a string, and reading it
   * back as one keeps this record honest about what it is. */
  scope: string;
  src: string;
  bytes: Uint8Array;
}

/**
 * `false` rather than a throw when the store will not take it — no quota, a private window,
 * site data switched off. The caller turns that into `No guardado`, the same as a full
 * `localStorage` already does. A photo that was not written must never show a tick.
 */
export async function savePhoto(
  scope: PhotoScope,
  src: string,
  bytes: Uint8Array,
): Promise<boolean> {
  try {
    const db = await openDatabase(DB_NAME, STORE);
    const transaction = db.transaction(STORE, "readwrite");
    const stored: StoredPhoto = { scope: scopeKey(scope), src, bytes };
    transaction.objectStore(STORE).put(stored, keyFor(scope, src));
    await finish(transaction);
    db.close();
    return true;
  } catch {
    return false;
  }
}

/**
 * Everything stored, for putting a reloaded session back together. An unreadable store yields an
 * empty list: the documents still load, and their covers show the placeholder again.
 *
 * **Records written before scopes existed are read, not discarded.** Until 9 October 2026 a record
 * was `{ variant, src, bytes }`; anybody who had used the editor has some, and dropping them would
 * mean a deploy quietly losing the photograph they uploaded yesterday. A record with a numeric
 * `variant` and no `scope` is exactly a variant-scoped one, so it is read as one. Nothing is
 * rewritten in place: the next save writes the new shape under the new key, and the old record is
 * simply never the one that matters again.
 */
export async function loadPhotos(): Promise<StoredPhoto[]> {
  try {
    const db = await openDatabase(DB_NAME, STORE);
    const transaction = db.transaction(STORE, "readonly");
    const request = transaction.objectStore(STORE).getAll();
    await finish(transaction);
    db.close();
    const rows = (request.result as (Partial<StoredPhoto> & { variant?: number })[]) ?? [];
    return rows.flatMap((row) => {
      if (!row.src || !row.bytes) return [];
      const scope =
        row.scope ??
        (typeof row.variant === "number"
          ? scopeKey({ kind: "variant", variant: row.variant })
          : undefined);
      return scope === undefined ? [] : [{ scope, src: row.src, bytes: row.bytes }];
    });
  } catch {
    return [];
  }
}

/** "Volver a empezar" means gone, here as well as in `localStorage`. */
export async function clearPhotos(): Promise<void> {
  try {
    const db = await openDatabase(DB_NAME, STORE);
    const transaction = db.transaction(STORE, "readwrite");
    transaction.objectStore(STORE).clear();
    await finish(transaction);
    db.close();
  } catch {
    // Nothing to do and nothing worth saying: the caller is on its way to a blank questionnaire.
  }
}
