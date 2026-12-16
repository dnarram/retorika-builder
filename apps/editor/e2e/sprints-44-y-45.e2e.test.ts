/**
 * **The walks from sprint 44 on** (sprint 45 día 6). `critical-flows.e2e.test.ts` reached 1 945 672
 * bytes, a sprint's growth from the 2 000 000 at which Biome would stop reading it
 * (`test/e2eFileSize.test.ts`); its helpers moved to `helpers.ts` and the walks of sprints 44 and 45
 * here. **A new walk goes here.** The editor's server is the e2e project's `globalSetup`, shared by
 * both files; each file launches its own Chromium, and the halves of the CI are counted per file
 * (`shard.ts`). No walk here uses the shared `page` of the first file's journey.
 */
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import {
  type Browser,
  chromium,
  expect,
  type FrameLocator,
  type Locator,
  type Page,
} from "@playwright/test";
import { GALLERY_SAMPLE_COUNT } from "@retorika/generator";
import { encodeQr, qrColours, qrSvg } from "@retorika/qr";
import { PALETTES } from "@retorika/tokens";
import { afterAll, beforeAll, it, describe as vitestDescribe } from "vitest";
import { ciSummaryOf, kb } from "../src/editor/siteReport.ts";
import {
  afterTheEdit,
  axeSerious,
  extractAll,
  extractFileBytes,
  focus,
  imageLoaded,
  intoTheCanvas,
  keyboardTo,
  listZipEntries,
  PHOTO_INPUT,
  PREVIEW,
  pointIn,
  sceneOver,
  waitForBankPhoto,
  withToolsAndList,
} from "./helpers.ts";
import { QUESTIONNAIRE_URL } from "./server.ts";
import { parseShard, shardedDescribe } from "./shard.ts";

let browser: Browser;

/** Which half of this file's walks this job runs (`RETORIKA_E2E_SHARD`, `shard.ts`). */
const SHARD = parseShard(process.env["RETORIKA_E2E_SHARD"]);
const describe = shardedDescribe(vitestDescribe, SHARD);

beforeAll(async () => {
  browser = await chromium.launch();
}, 90_000);

afterAll(async () => {
  await browser?.close();
});

/**
 * **Sprint 44 día 8 — la foto de cada ficha se recorta, se descarga y se guarda** (ADR 0093, decision
 * *d*). A restaurant's «Fotos de trabajos» turned into a list; the first ficha given the owner's own
 * photograph in «Listas», and its point chosen there by the hand, where it is drawn; a page per ficha.
 *
 * - **The download, from disk**: every ficha page carries its own photograph — the owner's, or the
 *   bank's that ficha keeps — and each card on the home page the same one, with the point on the
 *   owner's. Nothing the pages ask for is missing from the ZIP.
 * - **A session without the bytes**: the same document in a browser that never held the owner's
 *   photograph. The route refuses, and the line names the ficha's photograph by its «Fotos» words.
 * - **The account** (the second walk): the save sends the bytes to `<owner>/<site>/<src>`, and the
 *   document the account keeps names that `src` and its point on the ficha — which is what another
 *   browser reads and fetches by (`photoSources`, asserted in `photoSources.test.ts`). The other
 *   browser itself cannot be opened here: `/mis-webs/[id]` checks the session on the server, which a
 *   browser-side mock does not reach (see «Abrir desde la cuenta» in the sprint 29 walk). That half is
 *   run by hand against an in-memory project, and the PR says so.
 */
describe("sprint 44 día 8 — la foto de cada ficha se recorta, se descarga y se guarda", () => {
  const VIEWPORT = { width: 1280, height: 900 };
  const LIST = "Fotos de trabajos";

  /** A generated restaurant, design tools on, its gallery a list of four fichas. */
  async function galleryAsList(page: Page): Promise<FrameLocator> {
    await page.goto(QUESTIONNAIRE_URL, { waitUntil: "networkidle" });
    await page.fill("#nombre", "Taberna del Puerto");
    await page.getByRole("button", { name: "Siguiente" }).click();
    await page.getByText("Restaurante y bar", { exact: true }).click();
    await page.getByRole("button", { name: "Siguiente" }).click();
    await page.getByText("Comidas", { exact: true }).click();
    await page.getByRole("button", { name: "Siguiente" }).click();
    await page.fill("#direccion", "Muelle 3, Ronda");
    await page.getByRole("button", { name: "Siguiente" }).click();
    await page.getByText("Que reserven", { exact: true }).click();
    await page.fill("#enlace", "https://reservas.example.com/taberna");
    await page.getByRole("button", { name: "Crear mi web" }).click();
    await page.getByText("Ver a tamaño real →").first().click();
    await sceneOver(page);
    const frame = page.frameLocator(PREVIEW).first();
    await frame.locator('[data-section="sec-gallery"]').waitFor();
    await waitForBankPhoto(frame);
    await afterTheEdit(page, async () => {
      await page.getByRole("switch", { name: "Herramientas de diseño" }).click();
      await page.getByRole("button", { name: "Sí, enciéndelas" }).click();
    });
    await page.getByRole("button", { name: "Listas", exact: true }).click();
    await page
      .getByRole("button", { name: new RegExp(`Hacer una lista con las tarjetas de «${LIST}»`) })
      .first()
      .click();
    await expect(page.getByText("· 4 fichas")).toBeVisible();
    return frame;
  }

  /** The first ficha's photograph made the owner's, from «Listas», and its point set by the hand. */
  async function ownPhotoWithAPoint(page: Page, frame: FrameLocator) {
    const fichaPhotos = page.getByTestId("entry-photo");
    const first = fichaPhotos.first();
    await first.getByRole("button", { name: "Cambiar la foto" }).click();
    await page
      .locator(PHOTO_INPUT)
      .setInputFiles(join(import.meta.dirname, "fixtures/gallery-photo.jpg"));
    await expect(first).toContainText("Tu foto", { timeout: 15_000 });

    // «Punto» on a cropped list's photograph; pressed where it is drawn.
    const opener = first.getByRole("button", { name: /^Elegir qué se conserva de / });
    await expect(opener).toHaveAttribute("aria-expanded", "false");
    const at = await pointIn(opener);
    await page.mouse.click(at.x, at.y);
    await expect(opener).toHaveAttribute("aria-expanded", "true");
    const picture = first.locator("[data-photo-point] img");
    await expect
      .poll(() => picture.evaluate((img) => (img as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
    // Held at a fifth from the left and four fifths down, let go there: one step. Scrolled to first,
    // as a person would: the photograph is drawn whole and runs past the window's foot.
    const box = first.locator("[data-photo-point]");
    await box.scrollIntoViewIfNeeded();
    const target = await pointIn(box, 0.2, 0.8);
    await page.mouse.move(target.x, target.y);
    await page.mouse.down();
    await page.mouse.up();
    const said = first.getByText(/^Se conserva lo que está a/);
    await expect(said).toHaveText(/a (19|20|21) % desde la izquierda y (79|80|81) % desde arriba/);
    const [x, y] = ((await said.textContent()) ?? "").match(/\d+/g)?.map(Number) ?? [];
    // The card on the canvas keeps that point; the other three keep the middle.
    const cards = frame.locator('[data-section="sec-gallery"] .rb-item img');
    await expect(cards.first()).toHaveAttribute(
      "style",
      new RegExp(`object-position:\\s*${x}% ${y}%`),
    );
    for (const index of [1, 2, 3]) {
      expect((await cards.nth(index).getAttribute("style")) ?? "").not.toMatch(/object-position/);
    }
    // And with the keys, on the same point: two to the right, written once the keys stop.
    await page.getByRole("button", { name: "Punto que se conserva de la foto" }).focus();
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(80);
    await page.keyboard.press("ArrowRight");
    await expect(cards.first()).toHaveAttribute(
      "style",
      new RegExp(`object-position:\\s*${(x ?? 0) + 2}% ${y}%`),
    );
    return { x: (x ?? 0) + 2, y: y ?? 0 };
  }

  it("el punto en «Listas», una página por ficha, la descarga desde disco con la foto de cada una, y sin los bytes la línea nombra la que falta", async () => {
    const context = await browser.newContext({ viewport: VIEWPORT });
    const page = await context.newPage();
    try {
      const frame = await galleryAsList(page);
      const point = await ownPhotoWithAPoint(page, frame);

      // «Fotos» offers the same point on the same row: one control, two doors.
      await page.getByRole("button", { name: "Fotos", exact: true }).click();
      const ownRow = page.locator("ul li", { hasText: `lista «${LIST}»` }).filter({
        hasText: "Tu foto",
      });
      await expect(ownRow).toHaveCount(1);
      const fotosPoint = ownRow.getByRole("button", {
        name: /^Elegir qué se conserva de .+ · lista «/,
      });
      await expect(fotosPoint).toHaveText("Punto");
      // Opened there and moved one step down with the keys: written on the ficha, as from «Listas».
      const fotosAt = await pointIn(fotosPoint);
      await page.mouse.click(fotosAt.x, fotosAt.y);
      await ownRow.getByRole("button", { name: "Punto que se conserva de la foto" }).focus();
      await page.keyboard.press("ArrowDown");
      point.y += 1;
      await expect(
        frame.locator('[data-section="sec-gallery"] .rb-item img').first(),
      ).toHaveAttribute("style", new RegExp(`object-position:\\s*${point.x}% ${point.y}%`));

      // A page per ficha, from «Listas».
      await page.getByRole("button", { name: "Listas", exact: true }).click();
      await page.getByRole("button", { name: "Crear una página por ficha" }).click();
      const tabs = page.getByTestId("page-tabs").getByRole("button");
      await expect(tabs).toHaveCount(2);

      // ---- the download: four bank photographs still warn; the owner's goes as a file ----
      await page.getByRole("button", { name: "Descargar", exact: true }).click();
      const warning = page.locator('[role="dialog"]', { hasText: "Antes de descargar" });
      await expect(warning).toBeVisible({ timeout: 30_000 });
      const [download, response] = await Promise.all([
        page.waitForEvent("download"),
        page.waitForResponse((candidate) => candidate.url().includes("/api/download")),
        warning.getByRole("button", { name: "Descargar igualmente" }).click(),
      ]);
      expect(response.status()).toBe(200);
      const dir = mkdtempSync(join(tmpdir(), "retorika-s44d8-"));
      const zipPath = join(dir, download.suggestedFilename());
      await download.saveAs(zipPath);
      const entries = extractAll(new Uint8Array(readFileSync(zipPath)), dir);
      const own = entries.filter((entry) => /^assets\/foto-ficha-.+\.jpg$/.test(entry));
      expect(own, entries.join(", ")).toHaveLength(1);
      const fichaPages = entries
        .filter((entry) => entry.endsWith(".html") && entry !== "index.html")
        .sort();
      expect(fichaPages, entries.join(", ")).toHaveLength(4);

      const offline = await (await browser.newContext()).newPage();
      const failed: string[] = [];
      offline.on("requestfailed", (request) => failed.push(request.url()));
      try {
        // The home page: each card its ficha's photograph, the owner's with its point.
        await offline.goto(`file://${join(dir, "index.html")}`, { waitUntil: "load" });
        const cards = offline.locator(".rb-gallery .rb-item img");
        await expect(cards).toHaveCount(4);
        // `load` does not wait for a photograph below the fold: every gallery image is
        // `loading="lazy"` (`build.ts`), a lazy image never delays the document's load event, and
        // Chromium starts it only after its first intersection check — which on a loaded runner can
        // land after `load`. The first red of this walk (CI, 15 December 2026, PR #457, a docs-only
        // branch): a card read at `naturalWidth` 0 on the frame the page arrived, and green alone.
        // Not reproduced locally in 80 loads under a CPU throttled 40×, which is the signature of
        // a measurement racing a load — the same one `imageLoaded` was written for on 15 October.
        // A broken image is still `complete` at width 0, so the wait keeps the distinction `drawn`
        // draws: a card with no bytes still turns this walk red, after ten seconds instead of at once.
        for (let i = 0; i < 4; i += 1) await imageLoaded(cards.nth(i));
        const home = await cards.evaluateAll((images) =>
          images.map((img) => ({
            src: img.getAttribute("src") ?? "",
            style: img.getAttribute("style") ?? "",
            drawn: (img as HTMLImageElement).naturalWidth > 0,
          })),
        );
        expect(home[0]?.src).toBe(own[0]);
        expect(home[0]?.style).toMatch(new RegExp(`object-position:\\s*${point.x}% ${point.y}%`));
        expect(new Set(home.map((card) => card.src)).size).toBe(4);
        expect(home.every((card) => card.drawn)).toBe(true);

        // Each ficha's page, reached by its card's link, carries the card's own photograph.
        const links = await offline
          .locator(".rb-gallery a.rb-entry-link")
          .evaluateAll((anchors) => anchors.map((a) => a.getAttribute("href") ?? ""));
        expect(links).toHaveLength(4);
        for (const [index, href] of links.entries()) {
          await offline.goto(`file://${join(dir, href)}`, { waitUntil: "load" });
          const photo = offline.locator("main img").first();
          await expect(photo).toHaveAttribute("src", home[index]?.src ?? "");
          expect(
            await photo.evaluate((img) => (img as HTMLImageElement).naturalWidth),
            `${href} draws no photograph`,
          ).toBeGreaterThan(0);
        }
        expect(failed).toEqual([]);
      } finally {
        await offline.context().close();
      }

      // ---- the same document in a browser that never held the owner's bytes ----
      const session = await page.evaluate(() => localStorage.getItem("retorika.session.v1"));
      expect(session).not.toBeNull();
      const elsewhere = await (await browser.newContext({ viewport: VIEWPORT })).newPage();
      try {
        await elsewhere.goto(QUESTIONNAIRE_URL, { waitUntil: "networkidle" });
        await elsewhere.evaluate(
          (saved) => localStorage.setItem("retorika.session.v1", saved ?? ""),
          session,
        );
        await elsewhere.reload({ waitUntil: "networkidle" });
        await sceneOver(elsewhere);
        // The bank's photographs arrive; the owner's does not, because this browser never held it.
        const there = elsewhere.frameLocator(PREVIEW).first();
        await there.locator('[data-section="sec-cover"] img[src^="blob:"]').first().waitFor();
        await expect(there.locator('[data-section="sec-gallery"] img[src^="blob:"]')).toHaveCount(
          GALLERY_SAMPLE_COUNT - 1,
        );
        await elsewhere.getByRole("button", { name: "Descargar", exact: true }).click();
        const again = elsewhere.locator('[role="dialog"]', { hasText: "Antes de descargar" });
        await expect(again).toBeVisible({ timeout: 30_000 });
        const [refused] = await Promise.all([
          elsewhere.waitForResponse((candidate) => candidate.url().includes("/api/download")),
          again.getByRole("button", { name: "Descargar igualmente" }).click(),
        ]);
        expect(refused.status()).toBe(400);
        expect(refused.headers()["x-retorika-refusal"]).toBe("missing-photo");
        // Named by the words «Fotos» shows for it: the ficha and its list.
        await expect(elsewhere.getByTestId("help-line-live")).toHaveText(
          new RegExp(`^Falta «.+ · lista «${LIST}».*» en este navegador`),
        );
      } finally {
        await elsewhere.context().close();
      }
    } finally {
      await context.close();
    }
  }, 300_000);

  it("guardar en la cuenta sube la foto de la ficha a su sitio, y el documento guardado la nombra con su punto", async () => {
    const owner = "55555555-5555-4555-8555-555555555555";
    const site = "66666666-6666-4666-8666-666666666666";
    const user = {
      id: owner,
      aud: "authenticated",
      role: "authenticated",
      email: "lista@example.com",
    };
    /** The account's side, as the browser left it: the document saved and every object stored. */
    const stored: { document: unknown; uploads: { key: string; type: string; bytes: number }[] } = {
      document: null,
      uploads: [],
    };
    const context = await browser.newContext({ viewport: VIEWPORT });
    const page = await context.newPage();
    try {
      // Supabase answered for the browser's requests only; anything unmocked fails loudly.
      await page.route("http://127.0.0.1:9/**", async (route) => {
        const request = route.request();
        const path = new URL(request.url()).pathname;
        const method = request.method();
        const json = (body: unknown, status = 200) =>
          route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
        if (path.startsWith("/auth/v1/signup")) {
          return json({
            access_token: "token",
            token_type: "bearer",
            expires_in: 3600,
            refresh_token: "refresh",
            user,
          });
        }
        if (path.startsWith("/auth/v1/user")) return json(user);
        if (path.startsWith("/rest/v1/accounts")) return json(method === "POST" ? [{}] : []);
        if (path.startsWith("/rest/v1/sites")) {
          if (method === "POST") {
            stored.document = request.postDataJSON().document;
            return json({ id: site, version: 1 }, 201);
          }
          if (method === "PATCH") {
            const body = request.postDataJSON();
            stored.document = body.document;
            return json([{ version: body.version }]);
          }
          return json([]);
        }
        if (path.startsWith("/storage/v1/object/list/")) return json([]);
        if (path.startsWith("/storage/v1/object/") && method === "POST") {
          const key = decodeURIComponent(path.slice("/storage/v1/object/".length));
          const body = request.postDataBuffer() ?? Buffer.alloc(0);
          const type =
            /content-type:\s*([^\r\n]+)/i.exec(body.toString("latin1"))?.[1]?.trim() ?? "";
          stored.uploads.push({ key, type, bytes: body.byteLength });
          return json({ Key: key });
        }
        return json({ message: `unmocked ${method} ${path}` }, 404);
      });

      const frame = await galleryAsList(page);
      const point = await ownPhotoWithAPoint(page, frame);

      await page.getByRole("button", { name: "Guardar en mi cuenta" }).click();
      const dialog = page.getByRole("dialog");
      await page.fill("#account-email", user.email);
      await page.fill("#account-password", "una-contrasena-larga");
      await page.getByRole("button", { name: /Crear la cuenta y guardar/ }).click();
      await expect(dialog.getByText(/Guardada en tu cuenta/)).toBeVisible({ timeout: 15_000 });

      // The ficha's photograph, to the path the bucket's policies are written around.
      const key = `fotos/${owner}/${site}/foto-ficha-col-fotos-de-trabajos-entry-1-photo.jpg`;
      await expect
        .poll(() => stored.uploads.map((upload) => upload.key), { timeout: 15_000 })
        .toContain(key);
      const upload = stored.uploads.find((each) => each.key === key);
      expect(upload?.type).toBe("image/jpeg");
      expect(upload?.bytes ?? 0).toBeGreaterThan(1000);
      // The bank's three are ours and travel nowhere.
      expect(stored.uploads.filter((each) => each.key.includes("muestra-"))).toEqual([]);

      // What another browser reads and fetches by: the ficha names that `src`, with its point on it.
      const saved = stored.document as {
        collections: { entries: { id: string; fields: Record<string, unknown> }[] }[];
      };
      expect(saved.collections[0]?.entries[0]?.fields["photo"]).toMatchObject({
        kind: "image",
        src: "foto-ficha-col-fotos-de-trabajos-entry-1-photo.jpg",
        focus: point,
      });
      expect(saved.collections[0]?.entries[0]?.fields["photo"]).not.toHaveProperty("sample");
    } finally {
      await context.close();
    }
  }, 300_000);
});

/**
 * **Sprint 44 día 9 — la carta con fotos** (ADR 0093, David's adjustment 2). A restaurant's «Qué ponemos»:
 *
 * 1. **A card of its own.** «Poner foto en este servicio», pressed where it is drawn on the first card's
 *    chrome: the editor's one picker, and the photograph is the card's first thing, cropped at 4:3; the
 *    other two draw no photograph and keep their «Poner foto»; the download says nothing of a hole; and
 *    from disk the card carries it, every byte in the ZIP.
 * 2. **A list that had none.** The cards made a list first, with no photograph anywhere: «Listas» offers
 *    «Poner foto» on each ficha even so; on the second, its card draws it and the other two draw nothing —
 *    never a hole, which is a gap only where the card requires a photograph.
 */
describe("sprint 44 día 9 — la carta con fotos", () => {
  const VIEWPORT = { width: 1280, height: 900 };
  const services = (frame: FrameLocator) => frame.locator('[data-section="sec-services"]');
  const cards = (frame: FrameLocator) => services(frame).locator(".rb-list > li.rb-item");

  it("«Poner foto» en una tarjeta suelta: primera en la tarjeta, sin hueco en las otras ni en el aviso, y desde disco", async () => {
    const context = await browser.newContext({ viewport: VIEWPORT });
    const page = await context.newPage();
    try {
      await page.goto(QUESTIONNAIRE_URL, { waitUntil: "networkidle" });
      await page.fill("#nombre", "Taberna del Puerto");
      await page.getByRole("button", { name: "Siguiente" }).click();
      await page.getByText("Restaurante y bar", { exact: true }).click();
      await page.getByRole("button", { name: "Siguiente" }).click();
      for (const service of ["Comidas", "Cenas", "Terraza"]) {
        await page.getByText(service, { exact: true }).click();
      }
      await page.getByRole("button", { name: "Siguiente" }).click();
      await page.fill("#direccion", "Muelle 3, Ronda");
      await page.getByRole("button", { name: "Siguiente" }).click();
      await page.getByText("Que reserven", { exact: true }).click();
      await page.fill("#enlace", "https://reservas.example.com/taberna");
      await page.getByRole("button", { name: "Crear mi web" }).click();
      await page.getByText("Ver a tamaño real →").first().click();
      await sceneOver(page);
      const frame = page.frameLocator(PREVIEW).first();
      await waitForBankPhoto(frame);
      await expect(cards(frame)).toHaveCount(3);
      await expect(services(frame).locator("img")).toHaveCount(0);

      // The first card's chrome: hovered as a hand would, then pressed where the button is drawn.
      const first = cards(frame).first();
      await first.scrollIntoViewIfNeeded();
      const over = await pointIn(first.locator("h3"));
      await page.mouse.move(over.x, over.y);
      const put = first.getByRole("button", { name: "Poner foto en este servicio" });
      await expect(put).toHaveCount(1);
      const at = await pointIn(put);
      await page.mouse.click(at.x, at.y);
      await page
        .locator(PHOTO_INPUT)
        .setInputFiles(join(import.meta.dirname, "fixtures/gallery-photo.jpg"));

      const photo = first.locator(":scope > img");
      await expect(photo).toHaveAttribute("src", /^blob:/, { timeout: 15_000 });
      // First in the card, above its name, at 4:3.
      expect(await first.evaluate((li) => li.firstElementChild?.tagName.toLowerCase())).toBe("img");
      const box = await photo.boundingBox();
      expect(box && Math.abs(box.width / box.height - 4 / 3)).toBeLessThan(0.02);
      await expect(first.getByRole("button", { name: "Poner foto en este servicio" })).toHaveCount(
        0,
      );
      for (const index of [1, 2]) {
        await expect(cards(frame).nth(index).locator("img")).toHaveCount(0);
        await expect(
          cards(frame).nth(index).getByRole("button", { name: "Poner foto en este servicio" }),
        ).toHaveCount(1);
      }

      // The download warns of the bank's photographs and of no hole.
      await page.getByRole("button", { name: "Descargar", exact: true }).click();
      const warning = page.locator('[role="dialog"]', { hasText: "Antes de descargar" });
      await expect(warning).toBeVisible({ timeout: 30_000 });
      await expect(warning).not.toContainText("hueco");
      const [download, response] = await Promise.all([
        page.waitForEvent("download"),
        page.waitForResponse((candidate) => candidate.url().includes("/api/download")),
        warning.getByRole("button", { name: "Descargar igualmente" }).click(),
      ]);
      expect(response.status()).toBe(200);
      const dir = mkdtempSync(join(tmpdir(), "retorika-s44d9-"));
      const zipPath = join(dir, download.suggestedFilename());
      await download.saveAs(zipPath);
      const entries = extractAll(new Uint8Array(readFileSync(zipPath)), dir);
      const own = entries.filter((entry) => /^assets\/foto-sec-services-.+\.jpg$/.test(entry));
      expect(own, entries.join(", ")).toHaveLength(1);

      const offline = await (await browser.newContext({ viewport: VIEWPORT })).newPage();
      const failed: string[] = [];
      offline.on("requestfailed", (request) => failed.push(request.url()));
      try {
        await offline.goto(`file://${join(dir, "index.html")}`, { waitUntil: "load" });
        const published = offline.locator('[data-section="sec-services"] .rb-item');
        await expect(published).toHaveCount(3);
        const img = published.first().locator("img");
        await img.scrollIntoViewIfNeeded();
        await expect(img).toHaveAttribute("src", own[0] ?? "");
        await expect
          .poll(() => img.evaluate((node) => (node as HTMLImageElement).naturalWidth))
          .toBeGreaterThan(0);
        expect(await published.nth(1).locator("img").count()).toBe(0);
        expect(failed).toEqual([]);
      } finally {
        await offline.context().close();
      }
    } finally {
      await context.close();
    }
  }, 240_000);

  it("una lista sin fotos: «Listas» ofrece «Poner foto» en cada ficha, y la segunda la dibuja sola", async () => {
    const context = await browser.newContext({ viewport: VIEWPORT });
    const page = await context.newPage();
    try {
      const frame = await withToolsAndList(page);
      await expect(services(frame).locator("img")).toHaveCount(0);
      const fichaPhotos = page.getByTestId("entry-photo");
      await expect(fichaPhotos).toHaveCount(3);
      for (const index of [0, 1, 2]) {
        await expect(fichaPhotos.nth(index)).toContainText("Sin foto");
      }
      await fichaPhotos.nth(1).getByRole("button", { name: "Poner foto" }).click();
      await page
        .locator(PHOTO_INPUT)
        .setInputFiles(join(import.meta.dirname, "fixtures/gallery-photo.jpg"));
      await expect(fichaPhotos.nth(1)).toContainText("Tu foto", { timeout: 15_000 });

      const drawn = services(frame).locator(".rb-list > li.rb-item");
      await expect(drawn.nth(1).locator("img")).toHaveAttribute("src", /^blob:/);
      await expect(drawn.nth(0).locator("img")).toHaveCount(0);
      await expect(drawn.nth(2).locator("img")).toHaveCount(0);

      // «Fotos» lists the one ficha's photograph and no hole for the other two.
      await page.getByRole("button", { name: "Fotos", exact: true }).click();
      await expect(page.locator("ul li", { hasText: "lista «Qué hago»" })).toHaveCount(1);
      await expect(page.locator("ul li", { hasText: "Sin foto" })).toHaveCount(0);

      // One «Deshacer» takes the photograph and its places back.
      await page.getByRole("button", { name: "Deshacer" }).first().click();
      await expect(services(frame).locator("img")).toHaveCount(0);
    } finally {
      await context.close();
    }
  }, 240_000);
});

/**
 * **Sprint 45 día 2 — Tab llega a los verbos de la sección** (note in ADR 0052). Safari's Tab walks a
 * button only when its `tabindex` is written, and the verbs were drawn after the pass that writes it:
 * the engines tour (WebKit 26.6) went from a chosen section to its headline and never to «Subir».
 * This engine walks a button either way, so what is asserted is the attribute Safari reads — **every
 * stop of the chosen section carries a written `tabindex="0"`**, the verbs included — and the order
 * any engine then walks: the verbs first, the texts after, and Shift+Tab back to the section itself.
 * The WebKit rows of the tour are the other half, run by hand.
 */
describe("sprint 45 día 2 — Tab llega a los verbos de la sección", () => {
  it("cada parada de la sección elegida lleva su tabindex escrito, y Tab y Mayús+Tab recorren los verbos", async () => {
    const page = await (
      await browser.newContext({ viewport: { width: 1440, height: 900 } })
    ).newPage();
    try {
      await intoTheCanvas(page);
      await keyboardTo(page, "sec-services");
      await page.keyboard.press("Enter");
      const frame = page.frameLocator(PREVIEW).first();
      const section = frame.locator('[data-section="sec-services"]');
      await expect(section.locator(".rb-actions")).toHaveCount(1);
      // The cluster's stops: the carrier's grip is in it at -1 on purpose (a pointer's convenience).
      const verbs = await section
        .locator(".rb-actions [data-action]")
        .evaluateAll((buttons) =>
          buttons
            .filter((b) => (b as HTMLElement).tabIndex >= 0 && !(b as HTMLButtonElement).disabled)
            .map((b) => b.getAttribute("data-action") ?? ""),
        );
      expect(verbs.length, "the chosen section drew no verb").toBeGreaterThan(3);
      // Read off the attributes and not off `tabIndex`, which is what this pass writes: the carrier's
      // grip is `aria-hidden` and must stay out of the order, whatever the pass does.
      const stops = await section
        .locator("button, a[href], [data-id], [tabindex]")
        .evaluateAll((els) =>
          els
            .filter((el) => (el as HTMLElement).tabIndex >= 0)
            .map((el) => ({
              name: el.getAttribute("data-action") ?? el.getAttribute("aria-label") ?? el.tagName,
              written: el.hasAttribute("tabindex"),
              hidden: el.closest('[aria-hidden="true"]') !== null,
            })),
        );
      expect(
        stops.filter((s) => !s.written).map((s) => s.name),
        "Safari skips these",
      ).toEqual([]);
      expect(
        stops.filter((s) => s.hidden).map((s) => s.name),
        "hidden, yet a stop",
      ).toEqual([]);
      expect(verbs).not.toContain("carry");

      const label = (at: Awaited<ReturnType<typeof focus>>) =>
        at.onSection ? "section" : (at.action ?? at.tag);
      /** Press `key` until focus leaves «Qué ponemos» or `until` says stop, at a person's pace. */
      async function walk(key: "Tab" | "Shift+Tab", until: (at: string) => boolean) {
        const trail: string[] = [];
        for (let press = 0; press < 40; press += 1) {
          await page.keyboard.press(key);
          await page.waitForTimeout(120);
          const at = await focus(page);
          if (at.section !== "sec-services") return trail;
          trail.push(label(at));
          if (until(label(at))) return trail;
        }
        throw new Error(`${key} never left the section: ${trail.join(" → ")}`);
      }
      const forward = await walk("Tab", () => false);
      expect(forward.slice(0, verbs.length), "the verbs come first, in order").toEqual(verbs);
      expect(forward.slice(verbs.length), "Tab entered none of the texts").toContain("H2");
      // From the first text back: the verbs in reverse, and then the section itself.
      await section.locator("h2[data-id]").first().focus();
      const back = await walk("Shift+Tab", (at) => at === "section");
      expect(back).toEqual([...verbs].reverse().concat("section"));
      console.log(`[s45 día 2] Tab: ${forward.join(" → ")}`);
    } finally {
      await page.context().close();
    }
  }, 120_000);
});

/**
 * **Sprint 45 día 4 — «Bórrala y quita esos enlaces».** Deleting a page in «Páginas» named the links that
 * would lead nowhere and left them there (cut from sprint 42 día 5). Now the dialog offers to hide them
 * with the page, in one step: the «Avance» a section left behind when it became a page loses its link,
 * and **one** «Deshacer» gives back the page and the link together.
 */
describe("sprint 45 día 4 — borrar una página quita los enlaces que llevaban a ella", () => {
  it("el diálogo nombra el enlace, lo quita con la página en un paso, y un «Deshacer» devuelve los dos", async () => {
    const page = await (
      await browser.newContext({ viewport: { width: 1280, height: 900 } })
    ).newPage();
    const press = async (target: Locator) => {
      const at = await pointIn(target);
      await page.mouse.click(at.x, at.y);
    };
    try {
      await intoTheCanvas(page);
      const frame = page.frameLocator(PREVIEW).first();
      await press(frame.locator('[data-section="sec-services"]'));
      await press(
        frame.locator(
          '[data-section="sec-services"] .rb-action[aria-label="Hacer página con esta sección"]',
        ),
      );
      const tabs = page.locator('[data-testid="page-tabs"] button');
      await expect(tabs).toHaveCount(2);
      const link = frame.locator(".rb-teaser a[data-id]");
      await expect(link).toHaveCount(1);

      await press(page.getByRole("button", { name: "Páginas", exact: true }));
      const remove = page.getByRole("button", { name: "Borrar", exact: true });
      await expect(remove).toHaveCount(1);
      await press(remove);
      await expect(page.getByText(/dejará de llevar a ningún sitio/)).toBeVisible();
      await press(page.getByRole("button", { name: "Bórrala y quita esos enlaces" }));

      await expect(tabs).toHaveCount(1);
      await expect(link).toHaveCount(0);
      await press(page.getByRole("button", { name: "Deshacer" }).first());
      await expect(tabs).toHaveCount(2);
      await expect(link).toHaveCount(1);
    } finally {
      await page.context().close();
    }
  }, 120_000);
});

/**
 * **Sprint 45 día 9 — las épocas en «Estilo»** (ADR 0094). «Pulsas "Clásica" y la web cambia de década;
 * "Deshacer" la devuelve.» Four cards above the palettes; under the mouse a card dresses the canvas
 * and writes nothing; a press is one step, its colours, letter and ornaments together; «Sin época» takes
 * the ornaments and keeps the colours, and says so; a palette chosen afterwards keeps the época (decision
 * *c*) and the card names it; and the download carries the ornaments, opened from disk with no request
 * failing.
 */
describe("sprint 45 día 9 — las épocas en «Estilo»", () => {
  const rgb = (hex: string) =>
    `rgb(${[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;
  const NEUTRAL = rgb("#156FE7");
  const WINE = rgb("#7F1D1D");

  const card = (page: Page, name: string) =>
    page.getByRole("radiogroup", { name: "Épocas" }).getByRole("radio", { name, exact: true });
  const serial = (frame: FrameLocator) =>
    frame.locator("body").evaluate(() => document.documentElement.dataset["rbEdit"] ?? "0");
  /** What the n-th section of the page draws as its `::after` — an ornament is `""`, none `none`. */
  const after = (frame: FrameLocator, n: number) =>
    frame.locator("body").evaluate((_, at) => {
      const section = document.querySelectorAll("main > .rb-section")[at];
      return section ? getComputedStyle(section, "::after").content : "no section";
    }, n);
  const smallCaps = (frame: FrameLocator) =>
    frame
      .locator("main > .rb-section")
      .nth(1)
      .locator("h2")
      .first()
      .evaluate((el) => getComputedStyle(el).fontVariantCaps);
  const headingFace = (frame: FrameLocator) =>
    frame
      .locator("h1")
      .first()
      .evaluate((el) => getComputedStyle(el).fontFamily);

  it("pasar viste el lienzo sin escribir; pulsar es un paso; «Deshacer» y «Sin época»; la paleta después la conserva; el ZIP lleva los adornos", async () => {
    const page = await (
      await browser.newContext({ viewport: { width: 1280, height: 800 } })
    ).newPage();
    const over = async (name: string) => {
      const at = await pointIn(card(page, name));
      await page.mouse.move(at.x, at.y);
    };
    const press = async (target: Locator) => {
      const at = await pointIn(target);
      await page.mouse.click(at.x, at.y);
    };
    const away = () => page.mouse.move(640, 30);
    const undo = page.getByRole("button", { name: "Deshacer" }).first();
    const sentence = page.getByText(
      "Sin época quita los adornos; los colores y la letra se quedan como están: cámbialos aquí.",
    );
    try {
      await intoTheCanvas(page);
      const frame = page.frameLocator(PREVIEW).first();
      await press(page.getByRole("button", { name: "Estilo", exact: true }));
      const radios = page.getByRole("radiogroup", { name: "Épocas" }).getByRole("radio");
      await expect(radios).toHaveCount(4);
      await expect(card(page, "Sin época")).toBeChecked();
      await expect(sentence).toHaveCount(0);
      // Above the palettes, as the plan draws it.
      const epochTop =
        (await page.getByRole("group", { name: "ÉPOCA", exact: true }).boundingBox())?.y ??
        Infinity;
      const coloursTop =
        (await page.getByRole("group", { name: "COLORES", exact: true }).boundingBox())?.y ??
        -Infinity;
      expect(epochTop).toBeLessThan(coloursTop);
      await expect(undo).toBeDisabled();
      const before = await serial(frame);
      expect(await after(frame, 2)).toBe("none");

      // Under the mouse, Retro dresses the canvas: its slab letter and its dots — and writes nothing.
      await over("Retro");
      await expect.poll(() => headingFace(frame)).toMatch(/^Rokkitt/);
      await expect.poll(() => after(frame, 2)).toBe('""');
      await expect(card(page, "Sin época")).toBeChecked();
      expect(await serial(frame)).toBe(before);
      await expect(undo).toBeDisabled();
      // Leaving puts the page's own sheet back.
      await away();
      await expect.poll(() => after(frame, 2)).toBe("none");
      await expect.poll(() => headingFace(frame)).not.toMatch(/^Rokkitt/);

      // Pressing «Clásica» is one step: the wine, the small capitals and the fleuron, together.
      await over("Clásica");
      await press(card(page, "Clásica"));
      await expect(card(page, "Clásica")).toBeChecked();
      await expect(frame.locator("h1").first()).toHaveCSS("color", WINE);
      await expect.poll(() => smallCaps(frame)).toBe("small-caps");
      await expect.poll(() => after(frame, 1)).toBe('""');
      await expect(undo).toBeEnabled();
      await expect.poll(() => serial(frame)).toBe(String(Number(before) + 1));
      await expect(sentence).toBeVisible();
      await axeSerious(page, "«Estilo» with an época worn and the sentence under the cards");

      // One «Deshacer» takes the colours, the letter and the ornaments back at once.
      await press(undo);
      await expect(card(page, "Sin época")).toBeChecked();
      await expect(frame.locator("h1").first()).toHaveCSS("color", NEUTRAL);
      await expect.poll(() => after(frame, 1)).toBe("none");
      await expect.poll(() => smallCaps(frame)).toBe("normal");

      // «Sin época» after Clásica takes the ornaments and keeps the wine.
      await press(card(page, "Clásica"));
      await expect.poll(() => after(frame, 1)).toBe('""');
      await away();
      await press(card(page, "Sin época"));
      await expect(card(page, "Sin época")).toBeChecked();
      await expect.poll(() => after(frame, 1)).toBe("none");
      await expect(frame.locator("h1").first()).toHaveCSS("color", WINE);
      await expect(sentence).toHaveCount(0);

      // Retro, then «Mostaza» from the palettes: the época stays, and its card says what it wears now.
      await press(card(page, "Retro"));
      await expect.poll(() => after(frame, 2)).toBe('""');
      await away();
      // Below the fold of the panel now that «Época» stands above the palettes: brought into view, then
      // pressed where it is drawn.
      const mostaza = page
        .getByRole("group", { name: "COLORES", exact: true })
        .getByRole("radio", { name: "Mostaza", exact: true });
      await mostaza.scrollIntoViewIfNeeded();
      await press(mostaza);
      await expect(card(page, "Retro, paleta Mostaza")).toBeChecked();
      await expect.poll(() => after(frame, 2)).toBe('""');

      // The download carries them, opened from disk with nothing missing.
      await press(page.getByRole("button", { name: "Descargar", exact: true }));
      const warning = page.getByRole("dialog");
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        warning.getByRole("button", { name: "Descargar igualmente" }).click(),
      ]);
      const dir = mkdtempSync(join(tmpdir(), "retorika-e2e-epoca-"));
      const zipPath = join(dir, download.suggestedFilename());
      await download.saveAs(zipPath);
      extractAll(new Uint8Array(readFileSync(zipPath)), dir);
      const offline = await (
        await browser.newContext({ viewport: { width: 1280, height: 800 } })
      ).newPage();
      const failed: string[] = [];
      offline.on("requestfailed", (request) => failed.push(request.url()));
      try {
        await offline.goto(`file://${join(dir, "index.html")}`, { waitUntil: "load" });
        const published = await offline.evaluate(() => {
          const sections = document.querySelectorAll("main > .rb-section");
          const cover = sections[0];
          const third = sections[2];
          if (!cover || !third) throw new Error("fewer than three sections");
          return {
            band: getComputedStyle(cover, "::after").height,
            dots: getComputedStyle(third, "::after").borderTopStyle,
            heading: getComputedStyle(document.querySelector("h1") as Element).fontFamily,
          };
        });
        expect(published).toEqual({
          band: "12px",
          dots: "dotted",
          heading: expect.stringMatching(/^Rokkitt/),
        });
        expect(failed).toEqual([]);
      } finally {
        await offline.context().close();
      }
    } finally {
      await page.context().close();
    }
  }, 180_000);

  it("el teclado: Tab llega a la tarjeta que lleva la web, las flechas mueven sin elegir e Intro elige", async () => {
    const page = await (
      await browser.newContext({ viewport: { width: 1280, height: 800 } })
    ).newPage();
    const focusedName = () =>
      page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? "");
    try {
      await intoTheCanvas(page);
      const frame = page.frameLocator(PREVIEW).first();
      await page.getByRole("button", { name: "Estilo", exact: true }).click();
      await page.getByRole("button", { name: "Cerrar el estilo" }).focus();
      await page.keyboard.press("Tab");
      expect(await focusedName()).toBe("Sin época");
      const before = await serial(frame);
      await page.keyboard.press("ArrowRight");
      expect(await focusedName()).toBe("Moderna");
      await page.keyboard.press("ArrowDown");
      expect(await focusedName()).toBe("Retro");
      await page.keyboard.press("Home");
      expect(await focusedName()).toBe("Sin época");
      await page.keyboard.press("End");
      expect(await focusedName()).toBe("Retro");
      // Moving chose nothing.
      await expect(card(page, "Sin época")).toBeChecked();
      expect(await serial(frame)).toBe(before);
      await page.keyboard.press("ArrowLeft");
      await page.keyboard.press("Enter");
      await expect(card(page, "Clásica")).toBeChecked();
      await expect.poll(() => after(frame, 1)).toBe('""');
      // And a second Tab leaves the group: one stop.
      await page.keyboard.press("Tab");
      expect(await focusedName()).not.toMatch(/^(Sin época|Moderna|Clásica|Retro)$/);
    } finally {
      await page.context().close();
    }
  }, 120_000);
});

/**
 * **Sprint 45 día 11 — el QR con la marca** (ADR 0095). «El restaurante imprime su QR desde el editor.» A
 * generated restaurant opens «Compartir»: with no address there is nothing a QR can lead to, and the panel
 * says so; with its address written, the QR of the web is drawn, and «Descargar el QR» hands over the very
 * SVG the encoder gives for that address in the site's colours — its decoding is the encoder's own suite,
 * read back by `jsqr` — which opens from disk as the image it is.
 */
describe("sprint 45 día 11 — el QR con la marca", () => {
  it("sin dirección lo dice; con ella dibuja el QR de la web y lo descarga tal cual, con el nombre y la dirección", async () => {
    const page = await (
      await browser.newContext({ viewport: { width: 1280, height: 800 } })
    ).newPage();
    try {
      await intoTheCanvas(page);
      await page.getByRole("button", { name: "Compartir", exact: true }).click();
      const qr = page.getByRole("group", { name: "QR PARA IMPRIMIR", exact: true });
      await expect(
        qr.getByText(
          "Todavía no hay nada a lo que pueda llevar un QR: escribe arriba la dirección de tu web.",
        ),
      ).toBeVisible();
      await expect(qr.getByRole("button", { name: "Descargar el QR" })).toHaveCount(0);

      const address = page.getByLabel("Dirección de tu web");
      await address.fill("tabernasantodomingo.es");
      await address.press("Tab");
      const preview = qr.getByRole("img", { name: "El QR de «Tu web»" });
      await expect(preview).toBeVisible();
      await expect
        .poll(() => preview.evaluate((img) => (img as HTMLImageElement).naturalWidth))
        .toBeGreaterThan(0);

      const [download] = await Promise.all([
        page.waitForEvent("download"),
        qr.getByRole("button", { name: "Descargar el QR" }).click(),
      ]);
      expect(download.suggestedFilename()).toBe("qr-web.svg");
      const dir = mkdtempSync(join(tmpdir(), "retorika-e2e-qr-"));
      const path = join(dir, "qr-web.svg");
      await download.saveAs(path);
      const svg = readFileSync(path, "utf8");
      // The encoder's own output for the address, in the start's colours: «Neutra», blue on white.
      const neutral = PALETTES.find((palette) => palette.id === "neutral")?.colors;
      if (!neutral) throw new Error("no neutral palette");
      const expected = qrSvg(encodeQr("https://tabernasantodomingo.es"), {
        ...qrColours({
          surface: neutral["color.surface"],
          ink: neutral["color.ink"],
          primary: neutral["color.primary"],
        }),
        lines: ["Taberna Santo Domingo", "tabernasantodomingo.es"],
      });
      expect(svg).toBe(expected);

      // Opened from disk, as an owner opens it to print: an image the size it was drawn.
      const opened = await (await browser.newContext()).newPage();
      try {
        await opened.goto(`file://${path}`);
        const size = await opened.evaluate(() => {
          const root = document.documentElement;
          return { tag: root.tagName, width: root.getAttribute("width") };
        });
        expect(size.tag).toBe("svg");
        expect(size.width).toMatch(/mm$/);
      } finally {
        await opened.context().close();
      }
    } finally {
      await page.context().close();
    }
  }, 120_000);
});

/**
 * **Sprint 45 día 12 — el informe de la web** (ADR 0096). «Una hoja que dice cuánto pesa, que no lleva script y que
 * cabe en móvil, tableta y ordenador.» A generated restaurant downloaded: a notice offers the sheet, whose pages
 * and weights are the downloaded ZIP's own — each page's bytes gzipped here weigh what the sheet says — whose
 * engine line carries the saved CI result's date, and which, printed, is the only thing on the paper.
 */
describe("sprint 45 día 12 — el informe de la web", () => {
  it("tras la descarga, el aviso abre el informe: lo medido del ZIP, lo del motor con su fecha, y se imprime solo", async () => {
    const page = await (
      await browser.newContext({ viewport: { width: 1280, height: 900 } })
    ).newPage();
    try {
      await intoTheCanvas(page);
      await page.getByRole("button", { name: "Descargar", exact: true }).click();
      const warning = page.getByRole("dialog");
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        warning.getByRole("button", { name: "Descargar igualmente" }).click(),
      ]);
      const dir = mkdtempSync(join(tmpdir(), "retorika-e2e-informe-"));
      const zipPath = join(dir, download.suggestedFilename());
      await download.saveAs(zipPath);
      const zip = new Uint8Array(readFileSync(zipPath));

      const notice = page.getByTestId("downloaded-notice");
      await expect(notice).toContainText("Tu web se ha descargado.");
      await notice.getByRole("button", { name: "Ver el informe de la web" }).click();
      const sheet = page.getByRole("dialog", { name: "Informe de la web" });
      await expect(sheet).toBeVisible();
      await expect(sheet).toContainText("Taberna Santo Domingo · descargada el ");

      // The pages and their weights are the ZIP's: each page's own bytes, gzipped here.
      const htmlPaths = listZipEntries(zip).filter((path) => /^[^/]+\.html$/.test(path));
      const rows = sheet.getByTestId("report-pages").getByRole("row");
      await expect(rows).toHaveCount(htmlPaths.length);
      for (const path of htmlPaths) {
        const weight = kb(gzipSync(extractFileBytes(zip, path)).length);
        await expect(rows.filter({ hasText: path }), path).toContainText(weight);
      }
      await expect(sheet).toContainText("El único script es el del menú de la barra de arriba");
      await expect(sheet).toContainText(
        "Cabe sin moverse de lado a 320, 768 y 1280 píxeles de ancho: un móvil, una tableta y un ordenador.",
      );
      // The engine's line is the saved result's, with its date — and says it is not this web's.
      const ci = ciSummaryOf(
        JSON.parse(
          readFileSync(
            join(import.meta.dirname, "../../../docs/design/lighthouse-ci.json"),
            "utf8",
          ),
        ),
      );
      if (!ci) throw new Error("no saved CI result");
      await expect(sheet).toContainText(`sacó entre ${ci.min} y ${ci.max} de 100`);
      await expect(sheet).toContainText(`(versión ${ci.commit.slice(0, 7)})`);
      await expect(sheet).toContainText("esta web no se ha pasado por Lighthouse");

      // Printed, the sheet is the only thing on the paper: the editor's bar and its buttons are gone.
      await page.emulateMedia({ media: "print" });
      await expect(page.getByRole("button", { name: "Descargar", exact: true })).toBeHidden();
      await expect(sheet.getByRole("heading", { name: "Informe de la web" })).toBeVisible();
      await expect(sheet.getByRole("button", { name: "Imprimir" })).toBeHidden();
      await page.emulateMedia({ media: "screen" });

      await sheet.getByRole("button", { name: "Cerrar" }).click();
      await expect(sheet).toHaveCount(0);
      await expect(notice).toBeVisible();
      await notice.getByRole("button", { name: "Cerrar el aviso" }).click();
      await expect(notice).toHaveCount(0);
    } finally {
      await page.context().close();
    }
  }, 120_000);
});
