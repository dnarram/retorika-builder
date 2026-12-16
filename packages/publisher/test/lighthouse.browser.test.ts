import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { createRequire } from "node:module";
import type { AddressInfo } from "node:net";
import { dirname, join } from "node:path";
import { inflateSync } from "node:zlib";
import { chromium } from "@playwright/test";
import { EMPTY_ANSWERS, generate, VARIANTS } from "@retorika/generator";
import { hasSamplePhotos, recordById } from "@retorika/photobank";
import { readSampleBytes } from "@retorika/photobank/server";
import {
  flattenElements,
  imageSourcesOf,
  type OwnFont,
  parseDocument,
  type RetorikaDocument,
  setEpoch,
} from "@retorika/schema";
import { epochOrigin, withEpoch } from "@retorika/tokens";
import { type LaunchedChrome, launch } from "chrome-launcher";
import lighthouse from "lighthouse";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildSite, readFontBundle, type SiteBundle } from "../src/index.ts";
import { CATEGORIES, type Category, FLOOR, lighthouseVerdict, RUNS } from "./lighthouseVerdict.ts";

/**
 * Protocol Part 8.5: «Lighthouse de 95 o más en rendimiento y accesibilidad sobre un sitio de
 * muestra.» Written down in sprint 2 and never measured until 12 October 2026 (sprint 18 day 2).
 *
 * **Why here and not in the renderer.** The protocol says *a sample site*, and a site is what
 * `buildSite` produces: the page, its fonts and their licences, the photographs, `robots.txt`. The
 * renderer produces a page. Lighthouse's performance score is about bytes over a slow network, and
 * the bytes a real owner's visitor downloads are the bundle's — a page measured without its font
 * files would score something nobody ships.
 *
 * **Why a real HTTP server and not Playwright's route interception.** Lighthouse drives its own
 * page over the DevTools protocol, so the `page.route` tricks the a11y suites use are invisible to
 * it. The bundle is served from memory by `node:http` on a free port — nothing written to disk,
 * the same discipline `/api/download` keeps. Chrome is the one Playwright already installed, so CI
 * downloads one browser, not two, and the cache key the a11y job uses serves this one as well.
 *
 * **Which site.** The same «Taberna del Puerto» that `scripts/size-budget.ts` weighs, in the three
 * compositions, on the one sector whose bank is filled. The business name is fixed, so the
 * photograph is fixed: the generator has no clock and no randomness. If the bank ever empties for
 * this sector the test fails rather than quietly measuring a site with no photograph in it.
 *
 * **Mobile.** Lighthouse's default — simulated slow 4G and a mid-tier phone — because that is how
 * a neighbourhood bar's website is actually opened. It is the harder of the two presets, which is
 * the one a floor should be measured against.
 *
 * Performance and accessibility are floors; the protocol names those two. **Best practices is held
 * at full marks since sprint 28 day 4** (ADR 0054): its only missing four points from sprint 18 on
 * were the browser asking for `/favicon.ico`, which no bundle had, and the 404 counting as a console
 * error. The bundle carries its icon now, so anything that costs a point there is new and should
 * say so. SEO is printed so the number is seen, and nothing more.
 */

const SECTOR = "restaurante-bar";

type Measured = {
  label: string;
  scores: Record<Category, number>;
  lcpMs: number;
  cls: number;
  tbtMs: number;
  /** Every scored audit that did not get full marks, so a 96 says what the missing four are. */
  short: string[];
  /** Wall-clock seconds the audit itself took, apart from serving and closing. */
  auditSeconds: number;
};

/** The generated document of the sample sector, in one composition. */
function sampleDocument(variant: (typeof VARIANTS)[number]): RetorikaDocument {
  return generate(
    {
      ...EMPTY_ANSWERS,
      businessName: "Taberna del Puerto",
      sector: SECTOR,
      services: ["Comidas", "Cenas", "Terraza"],
      address: "Muelle 3, Ronda",
      mainAction: "book",
      bookingLink: "https://reservas.example.com/taberna",
    },
    variant,
  ).document;
}

/** Its photographs, read from the bank. */
function sampleAssets(document: RetorikaDocument): Map<string, Uint8Array> {
  const assets = new Map<string, Uint8Array>();
  for (const page of document.pages) {
    for (const section of page.sections) {
      for (const el of flattenElements(section.content)) {
        if (el.value?.kind !== "image" || el.value.src.startsWith("data:")) continue;
        const record = el.value.sample === undefined ? undefined : recordById(el.value.sample);
        if (!record)
          throw new Error(`lighthouse: ${el.value.src} is neither a bank sample nor inline`);
        assets.set(el.value.src, readSampleBytes(record.id));
      }
    }
  }
  return assets;
}

/** A generated site of the sample sector, with its photograph read from the bank. */
function sampleSite(variant: (typeof VARIANTS)[number]): SiteBundle {
  const document = sampleDocument(variant);
  return buildSite(document, {
    siteId: "lighthouse",
    assets: sampleAssets(document),
    fonts: readFontBundle(document),
  });
}

/** Serves one bundle from memory. `/` is `index.html`; anything the bundle lacks is a 404. */
/**
 * A page drawn per entry (ADR 0040), as a fourth subject: the twelve-entry fixture's site, audited
 * on one of its drawn files rather than on the home page. No generated site has a page per entry,
 * so without this the three compositions above would never measure one.
 */
function fichaSite(): { bundle: SiteBundle; path: string } {
  const fixtures = join(import.meta.dirname, "..", "..", "..", "fixtures");
  const document = parseDocument(
    JSON.parse(readFileSync(join(fixtures, "documents", "una-pagina-por-ficha.json"), "utf8")),
  );
  const assets = new Map<string, Uint8Array>();
  for (const source of imageSourcesOf(document)) {
    if (source.src.startsWith("data:")) continue;
    assets.set(source.src, readFileSync(join(fixtures, source.src)));
  }
  return {
    bundle: buildSite(document, {
      siteId: "lighthouse-ficha",
      assets,
      fonts: readFontBundle(document),
    }),
    path: "/ensaladilla-rusa.html",
  };
}

/**
 * A WOFF 1.0 file as the sfnt it wraps: each table inflated where it was compressed, the directory
 * rebuilt, every table padded to four bytes. That is what an owner's `.ttf` is — the same glyphs
 * with nothing squeezed out — so the sample site can be measured with the heaviest format an own
 * font may travel as without carrying a new binary in the repository.
 */
function woffToTtf(woff: Uint8Array): Uint8Array {
  const view = new DataView(woff.buffer, woff.byteOffset, woff.byteLength);
  if (view.getUint32(0) !== 0x774f4646) throw new Error("woffToTtf: not a WOFF file");
  const count = view.getUint16(12);
  const tables: { tag: number; checksum: number; data: Uint8Array }[] = [];
  for (let index = 0; index < count; index += 1) {
    const at = 44 + index * 20;
    const offset = view.getUint32(at + 4);
    const compressed = view.getUint32(at + 8);
    const original = view.getUint32(at + 12);
    const raw = woff.subarray(offset, offset + compressed);
    tables.push({
      tag: view.getUint32(at),
      checksum: view.getUint32(at + 16),
      data: compressed < original ? new Uint8Array(inflateSync(raw)) : raw,
    });
  }
  const pad = (length: number) => (length + 3) & ~3;
  const head = 12 + count * 16;
  const out = new Uint8Array(head + tables.reduce((sum, table) => sum + pad(table.data.length), 0));
  const sfnt = new DataView(out.buffer);
  const power = 2 ** Math.floor(Math.log2(count));
  sfnt.setUint32(0, view.getUint32(4));
  sfnt.setUint16(4, count);
  sfnt.setUint16(6, power * 16);
  sfnt.setUint16(8, Math.log2(power));
  sfnt.setUint16(10, count * 16 - power * 16);
  let offset = head;
  tables.forEach((table, index) => {
    const at = 12 + index * 16;
    sfnt.setUint32(at, table.tag);
    sfnt.setUint32(at + 4, table.checksum);
    sfnt.setUint32(at + 8, offset);
    sfnt.setUint32(at + 12, table.data.length);
    out.set(table.data, offset);
    offset += pad(table.data.length);
  });
  return out;
}

/**
 * The first composition with **both halves in an owner's own `.ttf`** (ADR 0056, sprint 29 día 7):
 * the plan's close asks Lighthouse of «una fuente propia .ttf (la peor)», the format that travels
 * uncompressed. The faces are Karla 400 and 700 from `@fontsource/karla`, its WOFF unwrapped to
 * TrueType, under the family and stack of the corpus fixture `letra-propia.json`; Karla's licence
 * is in this repository already. Measured, not merely built: the faces are what the page waits
 * for, so this is the subject a heavy brand letter would move first.
 */
function ownTtfSite(): SiteBundle {
  const fixtures = join(import.meta.dirname, "..", "..", "..", "fixtures");
  const corpus = parseDocument(
    JSON.parse(readFileSync(join(fixtures, "documents", "letra-propia.json"), "utf8")),
  );
  const font: OwnFont = {
    id: "7f7f0a1b",
    family: "Karla 2",
    kind: "sans",
    faces: [
      { role: "regular", format: "ttf" },
      { role: "bold", format: "ttf" },
    ],
    licence: { declared: true, at: "2026-10-28T12:00:00Z" },
  };
  // The fixture's stack for an own sans, for both halves: the tokens package writes it
  // (`ownFontStack`) and the publisher cannot import tokens, so it is read rather than retyped.
  const stack = corpus.theme["font.heading"];
  const generated = sampleDocument(VARIANTS[0] as (typeof VARIANTS)[number]);
  const document: RetorikaDocument = {
    ...generated,
    fonts: [font],
    theme: { ...generated.theme, "font.heading": stack, "font.body": stack },
  };
  const karla = dirname(createRequire(import.meta.url).resolve("@fontsource/karla/package.json"));
  const fonts = readFontBundle(document);
  for (const [role, weight] of [
    ["regular", 400],
    ["bold", 700],
  ] as const) {
    const woff = readFileSync(join(karla, "files", `karla-latin-${weight}-normal.woff`));
    fonts.set(`propia-${font.id}-${role}.ttf`, woffToTtf(new Uint8Array(woff)));
  }
  return buildSite(document, {
    siteId: "lighthouse-propia",
    assets: sampleAssets(document),
    fonts,
  });
}

/**
 * The corpus's `cabecera-con-marca` **with the bar fixed and its logo in it** (ADR 0059, sprint 30
 * día 5): three pages, brand and button, the sections' own row, the header's script, and a 429-byte
 * PNG above the fold with no `loading="lazy"`. The plan asked for this subject because a fixed bar
 * over the cover and an image in the header are the two things this sprint put in front of the
 * largest contentful paint, and «LCP puede moverse: se mide».
 */
function brandSite(places: RetorikaDocument["header"] = {}): SiteBundle {
  const fixtures = join(import.meta.dirname, "..", "..", "..", "fixtures");
  const corpus = parseDocument(
    JSON.parse(readFileSync(join(fixtures, "documents", "cabecera-con-marca.json"), "utf8")),
  );
  const document: RetorikaDocument = parseDocument({
    ...corpus,
    header: { ...corpus.header, sticky: true, ...places },
  });
  const assets = new Map<string, Uint8Array>();
  for (const source of imageSourcesOf(document)) {
    if (source.src.startsWith("data:")) continue;
    assets.set(source.src, readFileSync(join(fixtures, source.src)));
  }
  return buildSite(document, {
    siteId: "lighthouse-marca",
    assets,
    fonts: readFontBundle(document),
  });
}

function serve(bundle: SiteBundle): Promise<{ server: Server; origin: string }> {
  const files = new Map(bundle.files.map((file) => [`/${file.path}`, file]));
  const server = createServer((request, response) => {
    const path = request.url === "/" ? "/index.html" : (request.url ?? "/");
    const file = files.get(path);
    if (!file) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {
      "content-type": file.contentType,
      "content-length": file.contents.byteLength,
    });
    response.end(Buffer.from(file.contents));
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as AddressInfo;
      resolve({ server, origin: `http://127.0.0.1:${port}` });
    });
  });
}

let chrome: LaunchedChrome;

beforeAll(async () => {
  chrome = await launch({
    chromePath: chromium.executablePath(),
    // `--no-sandbox` is what a CI runner needs; headless is what nobody watching needs.
    chromeFlags: ["--headless=new", "--no-sandbox", "--disable-gpu"],
  });
});

afterAll(async () => {
  await chrome?.kill();
});

async function measure(label: string, bundle: SiteBundle, path = "/"): Promise<Measured> {
  const { server, origin } = await serve(bundle);
  try {
    const started = performance.now();
    const result = await lighthouse(`${origin}${path}`, {
      port: chrome.port,
      output: "json",
      logLevel: "error",
      onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
    });
    if (!result) throw new Error(`lighthouse returned nothing for ${label}`);
    const { lhr } = result;
    const scores = Object.fromEntries(
      CATEGORIES.map((id) => {
        const score = lhr.categories[id]?.score;
        if (score === null || score === undefined) {
          throw new Error(`lighthouse: no ${id} score for ${label}`);
        }
        return [id, score];
      }),
    ) as Record<Category, number>;
    engine = { lighthouse: lhr.lighthouseVersion, userAgent: lhr.environment.hostUserAgent };
    const numeric = (id: string): number => {
      const value = lhr.audits[id]?.numericValue;
      if (value === undefined) throw new Error(`lighthouse: no numeric "${id}" for ${label}`);
      return value;
    };
    const short = Object.values(lhr.audits)
      .filter((audit) => audit.score !== null && audit.score < 1)
      .map((audit) => `${audit.id} (${audit.score})`)
      .sort();
    return {
      label,
      scores,
      lcpMs: numeric("largest-contentful-paint"),
      cls: numeric("cumulative-layout-shift"),
      tbtMs: numeric("total-blocking-time"),
      short,
      auditSeconds: (performance.now() - started) / 1000,
    };
  } finally {
    // The third composition once sat here for the whole two-minute timeout with its scores
    // already measured (12 October 2026, one run of four). Where the time went is not known:
    // the `(audit N s)` in the report is there so the next time says whether it was the audit or
    // this close. `close()` is documented to wait for connections mid-request, and Chrome keeps
    // its sockets open after an audit, so the one wait that is known is removed first.
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

function report(m: Measured): string {
  const pct = (score: number) =>
    Math.round(score * 100)
      .toString()
      .padStart(3);
  return (
    `${m.label.padEnd(24)} performance ${pct(m.scores["performance"] ?? 0)}   ` +
    `accessibility ${pct(m.scores["accessibility"] ?? 0)}   ` +
    `best-practices ${pct(m.scores["best-practices"] ?? 0)}   seo ${pct(m.scores["seo"] ?? 0)}   ` +
    `LCP ${(m.lcpMs / 1000).toFixed(2)} s   CLS ${m.cls.toFixed(3)}   TBT ${Math.round(m.tbtMs)} ms   ` +
    `(audit ${m.auditSeconds.toFixed(1)} s)` +
    (m.short.length === 0 ? "" : `\n${" ".repeat(24)} short of full marks: ${m.short.join(", ")}`)
  );
}

/** The Lighthouse and the Chrome that measured, read off the last report. */
let engine: { lighthouse: string; userAgent: string } | undefined;

/** Every subject judged in this run, in order, for the saved result. */
const judged: {
  label: string;
  path: string;
  ok: boolean;
  median: Record<Category, number>;
  runs: { scores: Record<Category, number>; lcpMs: number; cls: number; tbtMs: number }[];
}[] = [];

/**
 * **Three audits and the median of each category** (sprint 45 día 3, `lighthouseVerdict.ts` says why):
 * every run printed, the median after them, and the floors asserted on the median alone.
 */
async function judge(label: string, bundle: SiteBundle, path = "/"): Promise<void> {
  const runs: Measured[] = [];
  for (let index = 0; index < RUNS; index += 1) runs.push(await measure(label, bundle, path));
  const verdict = lighthouseVerdict(runs.map((run) => run.scores));
  const pct = (score: number) => Math.round(score * 100);
  const printed = [
    ...runs.map((run, index) => `run ${index + 1}/${RUNS}  ${report(run)}`),
    `median     ${label.padEnd(24)} ${CATEGORIES.map((c) => `${c} ${pct(verdict.median[c])}`).join("   ")}`,
  ].join("\n");
  console.log(printed);
  judged.push({
    label,
    path,
    ok: verdict.ok,
    median: verdict.median,
    runs: runs.map(({ scores, lcpMs, cls, tbtMs }) => ({ scores, lcpMs, cls, tbtMs })),
  });
  expect(verdict.failures, `${label}\n${printed}`).toEqual([]);
}

/**
 * **The result, saved for the «Informe de la web»** (sprint 45 día 3, the plan's note 5 of día 12):
 * when `RETORIKA_LIGHTHOUSE_OUT` names a file — the CI job does, and uploads it — the scores of every
 * subject, the medians, the date, the commit and the run are written there. Never into the repository
 * from here: the copy the report reads, `docs/design/lighthouse-ci.json`, is taken from a green run on
 * `main` at each close, so its date says when the motor was last measured.
 */
afterAll(() => {
  const out = process.env["RETORIKA_LIGHTHOUSE_OUT"];
  if (!out || judged.length === 0) return;
  const server = process.env["GITHUB_SERVER_URL"];
  const repository = process.env["GITHUB_REPOSITORY"];
  const runId = process.env["GITHUB_RUN_ID"];
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(
    out,
    `${JSON.stringify(
      {
        measuredAt: new Date().toISOString(),
        commit: process.env["RETORIKA_LIGHTHOUSE_COMMIT"] ?? process.env["GITHUB_SHA"] ?? null,
        run: server && repository && runId ? `${server}/${repository}/actions/runs/${runId}` : null,
        preset: "mobile",
        runsPerSubject: RUNS,
        floor: FLOOR,
        lighthouse: engine?.lighthouse ?? null,
        userAgent: engine?.userAgent ?? null,
        passed: judged.every((subject) => subject.ok),
        subjects: judged,
      },
      null,
      2,
    )}\n`,
  );
});

describe("Part 8.5 — Lighthouse over a sample site, the three compositions", () => {
  it("measures a sector whose bank is filled, or says it cannot", () => {
    expect(hasSamplePhotos(SECTOR)).toBe(true);
  });

  for (const variant of VARIANTS) {
    it(`${variant.id} ${variant.cover}: performance and accessibility at ${FLOOR * 100} or more`, async () => {
      await judge(`${SECTOR} · ${variant.id} ${variant.cover}`, sampleSite(variant));
    }, 180_000);
  }

  it(`v1 in an owner's own .ttf: performance and accessibility at ${FLOOR * 100} or more`, async () => {
    const bundle = ownTtfSite();
    const faces = bundle.files.filter((file) => /^fonts\/propia-.*\.ttf$/.test(file.path));
    // The subject is what it says: two TrueType faces, uncompressed, and nothing of the gallery.
    expect(faces).toHaveLength(2);
    // TrueType by its first bytes, not by its name: a WOFF under a `.ttf` name would measure the
    // compressed format and call it the heaviest.
    for (const face of faces) {
      expect(Buffer.from(face.contents.subarray(0, 4)).toString("hex"), face.path).toBe("00010000");
    }
    expect(bundle.files.filter((file) => file.path.endsWith(".woff2"))).toEqual([]);
    const kb = faces.reduce((sum, file) => sum + file.contents.byteLength, 0) / 1024;
    await judge(`own .ttf · ${kb.toFixed(1)} KB of faces`, bundle);
  }, 180_000);

  it(`a fixed header with a logo: performance and accessibility at ${FLOOR * 100} or more`, async () => {
    // And since sprint 34 día 6 with the line of how much has been read on (ADR 0068): a transform
    // driven by the root's scroll, which the plan asked to be measured on this subject.
    const bundle = brandSite({ progress: true });
    const index = new TextDecoder().decode(
      bundle.files.find((file) => file.path === "index.html")?.contents ?? new Uint8Array(),
    );
    // The subject is what it says: the bar fixed, the logo in it, the script after it.
    expect(index).toContain('<header class="rb-header"');
    expect(index).toContain('data-sticky=""');
    expect(index).toContain('data-progress=""');
    expect(index).toMatch(/<img [^>]*class="rb-logo"[^>]*src="assets\/logo\.png"/);
    expect(index).toContain("<script>");
    await judge("cabecera-con-marca · fija, con logo", bundle);
  }, 180_000);

  /**
   * **The same fixed bar with its logo large and its name at the heading's size, in the middle**
   * (ADR 0069 and 0070, sprint 35 día 4): the brand's heaviest form — a 56 px image above the fold
   * and a 40 px bold name — and the pages' menu drawn bare before it. Measured beside the subject
   * above, so the cost of the words is the difference between the two; the plan asked for 98 or a
   * written cause.
   */
  it(`a fixed header with a large logo and a heading-sized name: performance and accessibility at ${FLOOR * 100} or more`, async () => {
    const bundle = brandSite({
      progress: true,
      brand: {
        name: true,
        logo: { src: "assets/logo.png", width: 96, height: 96 },
        logoSize: "lg",
        nameSize: "heading",
        place: "center",
      },
    });
    const index = new TextDecoder().decode(
      bundle.files.find((file) => file.path === "index.html")?.contents ?? new Uint8Array(),
    );
    // The subject is what it says: the three words on the bar, the pages before the brand.
    expect(index).toContain('data-logo-size="lg"');
    expect(index).toContain('data-name-size="heading"');
    expect(index).toContain('data-brand-place="center"');
    expect(index).toMatch(
      /<nav aria-label="Páginas"[^>]*>[\s\S]*?<\/nav>\s*<span class="rb-brand"/,
    );
    await judge("marca-grande · fija, logo grande, nombre en título", bundle);
  }, 180_000);

  /**
   * **The same site with each menu in a column** (ADR 0060, sprint 31 día 6): the pages, the brand
   * and the button in a left rail, the sections in a right one, «Ir a…» on a phone. Lighthouse's
   * preset is a phone, where no column exists — so what is measured is what a column costs a phone
   * that never shows it: two copies of each menu in the markup, the rail's stylesheet, the
   * disclosure's. LCP and CLS are measured as for the bar.
   */
  it(`the menus in columns, on a phone: performance and accessibility at ${FLOOR * 100} or more`, async () => {
    const bundle = brandSite({
      pages: { shown: true, position: "left" },
      sections: { shown: true, position: "right", mobile: "fold" },
      brandWithPages: true,
    });
    const index = new TextDecoder().decode(
      bundle.files.find((file) => file.path === "index.html")?.contents ?? new Uint8Array(),
    );
    // The subject is what it says: two rails, and the phone's «Ir a…».
    expect(index).toContain('data-rails="left right"');
    expect(index).toContain('<details class="rb-nav-fold" data-mobile="fold">');
    await judge("cabecera-con-marca · en columnas", bundle);
  }, 180_000);

  /**
   * **A site that wears an época** (ADR 0094, sprint 45 día 8): the sample site dressed in Retro — of the
   * three, the one that carries the most bytes of letter (Rokkitt and Karla, 60.7 KB of faces against
   * 52.3 undressed, measured on día 8) and an ornament above the fold, the band under the cover. The
   * ornaments are CSS with no image and no movement, so what is measured is what the época costs a phone.
   */
  it(`a site in the época Retro: performance and accessibility at ${FLOOR * 100} or more`, async () => {
    const generated = sampleDocument(VARIANTS[0] as (typeof VARIANTS)[number]);
    const document = setEpoch(
      generated,
      "retro",
      withEpoch(generated.theme, "retro"),
      epochOrigin("retro"),
    );
    const bundle = buildSite(document, {
      siteId: "lighthouse",
      assets: sampleAssets(document),
      fonts: readFontBundle(document),
    });
    const index = new TextDecoder().decode(
      bundle.files.find((file) => file.path === "index.html")?.contents ?? new Uint8Array(),
    );
    // The subject is what it says: the band under the cover, and Retro's two families shipped.
    expect(index).toContain("main > .rb-cover:first-of-type::after");
    expect(bundle.files.filter((file) => /^fonts\/(rokkitt|karla)-/.test(file.path))).toHaveLength(
      4,
    );
    await judge("muestra · época Retro", bundle);
  }, 180_000);

  it(`a page drawn per entry: performance and accessibility at ${FLOOR * 100} or more`, async () => {
    const { bundle, path } = fichaSite();
    await judge(`una-pagina-por-ficha · ${path}`, bundle, path);
  }, 180_000);
});
