import { SHIPPABLE_FAMILIES, SWEEP_WIDTHS } from "@retorika/renderer";
import type { RetorikaDocument } from "@retorika/schema";
import { CONTRAST_PAIRS, contrastRatio, resolveFill } from "@retorika/tokens";
import es from "../locales/es.json" with { type: "json" };
import { type OverflowFinding, PHONE_BREAKPOINT } from "./overflowCheck.ts";
import type { PhotoCounts } from "./photoInventory.ts";

/**
 * **The «Informe de la web»** (ADR 0096, sprint 45 día 12; David's note 5 approving the sprint): a sheet the
 * owner can print after downloading, that says **what was measured of that web, and nothing else** — and,
 * apart, what the engine that made it scored in CI, read from the result saved in the repository with its
 * date and its commit. Never a Lighthouse of the owner's web: nobody ran one, so the sheet does not claim
 * one. It is never called «certificado».
 *
 * Two voices, kept apart:
 *
 * - **De esta web** — read from the ZIP that was just downloaded (its pages, the weight of each compressed,
 *   the scripts in them, the letters that travel with it) and from what the editor measured before handing
 *   it over (the overflow at the three widths, the theme's contrast pairs, the photographs).
 * - **Del motor** — the saved CI result (`docs/design/lighthouse-ci.json`), when it is there and passed; with
 *   no such result the sentence carries **no number**.
 *
 * Every number on the sheet arrives through a placeholder from one of those sources: the templates in
 * `es.json` carry none of their own (`siteReport.test.ts` holds that), save the 100 Lighthouse counts to.
 */

/* ---------------------------------------------------------------------------------------------
 * The ZIP, read: the central directory, and each entry inflated in the browser.
 * ------------------------------------------------------------------------------------------- */

export interface ZipEntry {
  path: string;
  /** 0 stored, 8 deflated (the publisher writes no other). */
  method: number;
  data: Uint8Array;
}

/** The entries of a ZIP as the publisher writes it: no ZIP64, no encryption, no comment. */
export function readZipEntries(bytes: Uint8Array): ZipEntry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = bytes.length - 22;
  if (end < 0 || view.getUint32(end, true) !== 0x06054b50) {
    throw new Error(
      "readZipEntries: not a ZIP the publisher wrote (no end record where it should be)",
    );
  }
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const decoder = new TextDecoder();
  const entries: ZipEntry[] = [];
  for (let i = 0; i < count; i += 1) {
    if (view.getUint32(at, true) !== 0x02014b50)
      throw new Error("readZipEntries: a broken directory");
    const method = view.getUint16(at + 10, true);
    const compressed = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const extraLength = view.getUint16(at + 30, true);
    const commentLength = view.getUint16(at + 32, true);
    const local = view.getUint32(at + 42, true);
    const path = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength));
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    entries.push({ path, method, data: bytes.subarray(start, start + compressed) });
    at += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

async function through(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

/** An entry's own bytes. */
export function inflateEntry(entry: ZipEntry): Promise<Uint8Array> {
  if (entry.method === 0) return Promise.resolve(entry.data);
  if (entry.method === 8) return through(entry.data, new DecompressionStream("deflate-raw"));
  throw new Error(`inflateEntry: method ${entry.method} is not one the publisher writes`);
}

/** How many bytes a page weighs gzipped, as a server sends it — measured, by this browser's gzip. */
export async function gzipBytes(bytes: Uint8Array): Promise<number> {
  return (await through(bytes, new CompressionStream("gzip"))).length;
}

/* ---------------------------------------------------------------------------------------------
 * What the ZIP says.
 * ------------------------------------------------------------------------------------------- */

export interface PageMeasure {
  path: string;
  gzipBytes: number;
  /** The bytes of each `<script>` the page carries. */
  scripts: number[];
  /** Whether the page draws the header, whose menu is the one script the renderer writes (ADR 0058). */
  header: boolean;
}

export interface BundleMeasure {
  zipBytes: number;
  pages: PageMeasure[];
  /** The families whose faces travel in `fonts/`, the owner's own included, sorted. */
  families: string[];
}

export async function measureBundle(
  zip: Uint8Array,
  doc: RetorikaDocument,
): Promise<BundleMeasure> {
  const entries = readZipEntries(zip);
  const pages: PageMeasure[] = [];
  for (const entry of entries) {
    if (!/^[^/]+\.html$/.test(entry.path)) continue;
    const bytes = await inflateEntry(entry);
    const html = new TextDecoder().decode(bytes);
    const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(
      (match) => new TextEncoder().encode(match[1] ?? "").length,
    );
    pages.push({
      path: entry.path,
      gzipBytes: await gzipBytes(bytes),
      scripts,
      header: /<header class="rb-header"/.test(html),
    });
  }
  // In the site's own order — the ZIP lists its entries by name — and a page per entry after them.
  const order = new Map(
    doc.pages.map((page, i) => [i === 0 ? "index.html" : `${page.slug}.html`, i]),
  );
  const rank = (path: string) => order.get(path) ?? doc.pages.length;
  pages.sort((a, b) => rank(a.path) - rank(b.path) || a.path.localeCompare(b.path));
  const faces = new Set(
    entries.filter((entry) => entry.path.startsWith("fonts/")).map((entry) => entry.path.slice(6)),
  );
  const families = new Set<string>();
  for (const row of SHIPPABLE_FAMILIES) {
    if (row.faces.some((face) => faces.has(face.file))) families.add(row.family);
  }
  for (const font of doc.fonts ?? []) {
    if ([...faces].some((file) => file.startsWith(`propia-${font.id}-`))) families.add(font.family);
  }
  return { zipBytes: zip.length, pages, families: [...families].sort() };
}

/* ---------------------------------------------------------------------------------------------
 * The engine's saved result.
 * ------------------------------------------------------------------------------------------- */

export interface CiSummary {
  measuredAt: Date;
  commit: string;
  subjects: number;
  /** The lowest and highest median, over every sample and the four categories, out of 100. */
  min: number;
  max: number;
}

const CATEGORIES = ["performance", "accessibility", "best-practices", "seo"] as const;

/**
 * The saved CI result, read — or `undefined` for anything that is not a passed result with its date, its
 * commit and a median for each category of each sample. A result that did not pass is no number to quote.
 */
export function ciSummaryOf(json: unknown): CiSummary | undefined {
  if (typeof json !== "object" || json === null) return undefined;
  // What the `lighthouse` job writes, every field still to be checked.
  const record = json as {
    passed?: unknown;
    measuredAt?: unknown;
    commit?: unknown;
    subjects?: unknown;
  };
  if (record.passed !== true) return undefined;
  const measuredAt = typeof record.measuredAt === "string" ? new Date(record.measuredAt) : null;
  const { commit, subjects } = record;
  if (!measuredAt || Number.isNaN(measuredAt.getTime())) return undefined;
  if (typeof commit !== "string" || !/^[0-9a-f]{40}$/.test(commit)) return undefined;
  if (!Array.isArray(subjects) || subjects.length === 0) return undefined;
  const scores: number[] = [];
  for (const subject of subjects) {
    const median = (subject as { median?: Record<string, unknown> }).median;
    for (const category of CATEGORIES) {
      const value = median?.[category];
      if (typeof value !== "number" || value < 0 || value > 1) return undefined;
      scores.push(Math.round(value * 100));
    }
  }
  return {
    measuredAt,
    commit,
    subjects: subjects.length,
    min: Math.min(...scores),
    max: Math.max(...scores),
  };
}

/* ---------------------------------------------------------------------------------------------
 * The sheet.
 * ------------------------------------------------------------------------------------------- */

export interface ReportInput {
  doc: RetorikaDocument;
  bundle: BundleMeasure;
  /** What `measureOverflow` found before this download — an accepted warning's findings included — or
   * `undefined` when this download was not measured, and then the sheet says nothing of it. */
  overflow: readonly OverflowFinding[] | undefined;
  photos: PhotoCounts;
  ci: CiSummary | undefined;
  /** When the download was handed over. */
  at: Date;
}

export interface SiteReport {
  title: string;
  subtitle: string;
  pages: { path: string; weight: string }[];
  /** «De esta web»: one sentence a measure. */
  site: string[];
  /** «Del motor»: the saved result, or the sentence with no number. */
  engine: string[];
}

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => {
    if (!(key in values)) throw new Error(`siteReport: no value for {${key}} in «${template}»`);
    return String(values[key]);
  });

/** «6,4 KB» — a tenth of a kilobyte, with a comma. */
export function kb(bytes: number): string {
  return `${(bytes / 1024).toFixed(1).replace(".", ",")} KB`;
}

/** «320, 768 y 1280». */
function listed(items: readonly (string | number)[]): string {
  const words = items.map(String);
  return words.length <= 1
    ? (words[0] ?? "")
    : `${words.slice(0, -1).join(", ")} ${es["report.and"]} ${words.at(-1)}`;
}

/** ADR 0067: a tablet under 1024 pixels, a desktop from 1024. */
const DESKTOP_FROM = 1024;

/** The screen a width is, said in words — from the thresholds the project decided, never typed beside it. */
export function screenOf(width: number): string {
  if (width <= PHONE_BREAKPOINT) return es["report.screen.phone"];
  if (width < DESKTOP_FROM) return es["report.screen.tablet"];
  return es["report.screen.desktop"];
}

const dateOf = (at: Date) =>
  at.toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });
const timeOf = (at: Date) => at.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });

export function siteReport(input: ReportInput): SiteReport {
  const { doc, bundle, overflow, photos, ci, at } = input;
  const site: string[] = [];

  const total = bundle.pages.length;
  site.push(
    total === 1
      ? fill(es["report.site.pages.one"], { zip: kb(bundle.zipBytes) })
      : fill(es["report.site.pages.many"], { n: total, zip: kb(bundle.zipBytes) }),
  );

  const withScripts = bundle.pages.filter((page) => page.scripts.length > 0);
  if (withScripts.length === 0) {
    site.push(es["report.site.scripts.none"]);
  } else if (withScripts.every((page) => page.header && page.scripts.length === 1)) {
    const sizes = [...new Set(withScripts.map((page) => page.scripts[0] as number))];
    const bytes = listed(sizes.map((size) => `${size} B`));
    site.push(
      total === 1
        ? fill(es["report.site.scripts.headerOne"], { bytes })
        : withScripts.length === total
          ? fill(es["report.site.scripts.headerAll"], { bytes })
          : fill(es["report.site.scripts.header"], { bytes, n: withScripts.length, total }),
    );
  } else {
    site.push(
      fill(es["report.site.scripts.other"], {
        n: withScripts.reduce((sum, page) => sum + page.scripts.length, 0),
      }),
    );
  }

  // Not measured for this download (`undefined`): nothing to say of it.
  if (overflow?.length === 0) {
    site.push(
      fill(es["report.site.overflow.none"], {
        widths: listed(SWEEP_WIDTHS),
        screens: listed(SWEEP_WIDTHS.map(screenOf)),
      }),
    );
  } else if (overflow !== undefined) {
    for (const width of SWEEP_WIDTHS) {
      const found = overflow.filter((finding) => finding.width === width);
      if (found.length === 0) continue;
      site.push(
        fill(es["report.site.overflow.some"], {
          width,
          what: listed(
            found.map((finding) => `«${finding.label ?? es["report.site.overflow.unnamed"]}»`),
          ),
        }),
      );
    }
  }

  const colours = resolveFill(doc.theme);
  const ratios = CONTRAST_PAIRS.map((pair) => contrastRatio(colours[pair.fg], colours[pair.bg]));
  site.push(
    fill(es["report.site.contrast"], {
      n: ratios.length,
      ratio: `${(Math.floor(Math.min(...ratios) * 100) / 100).toFixed(2).replace(".", ",")}:1`,
    }),
  );

  // Only the kinds the site has, each counted.
  const parts = [
    photos.own > 0
      ? fill(es[photos.own === 1 ? "report.site.photos.own.one" : "report.site.photos.own.many"], {
          n: photos.own,
        })
      : null,
    photos.sample > 0 ? fill(es["report.site.photos.sample"], { n: photos.sample }) : null,
    photos.empty > 0
      ? fill(
          es[photos.empty === 1 ? "report.site.photos.empty.one" : "report.site.photos.empty.many"],
          { n: photos.empty },
        )
      : null,
  ].filter((part): part is string => part !== null);
  site.push(
    parts.length === 0
      ? es["report.site.photos.none"]
      : fill(es["report.site.photos"], { parts: listed(parts) }),
  );

  site.push(
    bundle.families.length === 0
      ? es["report.site.fonts.none"]
      : fill(es["report.site.fonts.some"], { families: listed(bundle.families) }),
  );

  const engine = ci
    ? [
        fill(es["report.engine.measured"], {
          date: dateOf(ci.measuredAt),
          n: ci.subjects,
          min: ci.min,
          max: ci.max,
          commit: ci.commit.slice(0, 7),
        }),
        es["report.engine.notYours"],
      ]
    : [es["report.engine.unmeasured"]];

  return {
    title: es["report.title"],
    subtitle: fill(es["report.subtitle"], {
      name: doc.siteName,
      date: dateOf(at),
      time: timeOf(at),
    }),
    pages: bundle.pages.map((page) => ({ path: page.path, weight: kb(page.gzipBytes) })),
    site,
    engine,
  };
}
