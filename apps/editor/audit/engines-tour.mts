/**
 * **The editor in WebKit and Firefox, measured** (sprint 44 día 10). Until today the editor had been
 * opened in Chromium only — every walk, every close tour. This tour drives the critical gestures in the
 * three engines Playwright carries, Chromium as the control, each gesture on a fresh page so one that
 * fails does not take the next with it, and prints the table REVIEW keeps: gesture by engine, with what
 * failed in its own words. A screenshot of every failure goes beside the table.
 *
 * Not a test and not in CI (the plan: «la CI no cambia»): a measurement, run by hand against the editor
 * the e2e starts, and re-run at a close to see what changed.
 *
 *   eval "$(/opt/homebrew/bin/fnm env)" && fnm use
 *   node apps/editor/audit/engines-tour.mts [out-dir] [engine…]
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..", "..", "..");
const require = createRequire(join(ROOT, "apps/editor/package.json"));
const playwright = require("@playwright/test") as typeof import("@playwright/test");
const { startEditorServer, stopEditorServer, QUESTIONNAIRE_URL } = (await import(
  join(ROOT, "apps/editor/e2e/server.ts")
)) as {
  startEditorServer: () => Promise<void>;
  stopEditorServer: () => Promise<void>;
  QUESTIONNAIRE_URL: string;
};
type Browser = import("@playwright/test").Browser;
type BrowserContextOptions = import("@playwright/test").BrowserContextOptions;
type Page = import("@playwright/test").Page;
type Locator = import("@playwright/test").Locator;
type FrameLocator = import("@playwright/test").FrameLocator;

const out = process.argv[2] ?? join(tmpdir(), "retorika-engines-tour");
const ENGINES = (
  process.argv.slice(3).length > 0 ? process.argv.slice(3) : ["chromium", "webkit", "firefox"]
) as ("chromium" | "webkit" | "firefox")[];
mkdirSync(out, { recursive: true });
const PHOTO = join(ROOT, "apps/editor/e2e/fixtures/gallery-photo.jpg");
const PHOTO_INPUT = 'input[type="file"]:not(#logo):not([data-testid="logo-input"])';
/** The editor reads the platform: on this Mac every engine reports one, so ⌘ is the key. */
const MOD = process.platform === "darwin" ? "Meta" : "Control";

class Refused extends Error {}
/** A gesture's own verdict: the words say what was expected and what was there. */
function expectThat(ok: boolean, what: string): void {
  if (!ok) throw new Refused(what);
}

const frameOf = (page: Page): FrameLocator => page.frameLocator("iframe").first();
const middleOf = async (target: Locator) => {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) throw new Refused("not drawn, so it cannot be pressed");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
/** The pages opened as a phone, which a finger presses. */
const FINGERS = new WeakSet<Page>();
/**
 * Pressed where it is drawn, as a person presses it — never `locator.click()`, which scrolls. **By a
 * finger on the phone**: a touch screen's tap, which is a different event stream from a mouse's
 * click, and the one a phone sends.
 */
async function press(page: Page, target: Locator): Promise<void> {
  const at = await middleOf(target);
  if (FINGERS.has(page)) await page.touchscreen.tap(at.x, at.y);
  else await page.mouse.click(at.x, at.y);
}
async function settle(page: Page, ms = 500): Promise<void> {
  await page.waitForTimeout(ms);
}
const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function generate(page: Page): Promise<void> {
  await page.goto(QUESTIONNAIRE_URL, { waitUntil: "networkidle" });
  await page.fill("#nombre", "Taberna Santo Domingo");
  await page.getByRole("button", { name: "Siguiente" }).click();
  await page.getByText("Restaurante y bar", { exact: true }).click();
  await page.getByRole("button", { name: "Siguiente" }).click();
  for (const service of ["Comidas", "Cenas", "Terraza"]) {
    await page.getByText(service, { exact: true }).click();
  }
  await page.getByRole("button", { name: "Siguiente" }).click();
  await page.fill("#direccion", "Cta. de Santo Domingo, 2, Ronda");
  await page.getByRole("button", { name: "Siguiente" }).click();
  await page.getByText("Que reserven", { exact: true }).click();
  await page.fill("#enlace", "https://reservas.example.com/taberna");
  await page.getByRole("button", { name: "Crear mi web" }).click();
  await page.getByText("Ver a tamaño real →").first().click();
  await page.waitForFunction(() => !document.documentElement.hasAttribute("data-rb-scene"), null, {
    timeout: 60_000,
  });
  await frameOf(page)
    .locator('[data-section="sec-cover"] img[src^="blob:"]')
    .first()
    .waitFor({ timeout: 60_000 });
  await settle(page, 1200);
  if (EPOCH) await wearEpoch(page, EPOCH);
}

/**
 * **The whole tour with an época on** (sprint 45 día 14): `EPOCH=Clásica node engines-tour.mts …` chooses it
 * in «Estilo» before every gesture — by a finger on the phone — and closes the panel, so each gesture runs on
 * a site dressed in it: its letter, its shapes, its ornaments in the canvas.
 */
const EPOCH = process.env["EPOCH"];
async function wearEpoch(page: Page, name: string): Promise<void> {
  await press(page, rail(page, "Estilo"));
  const card = page
    .getByRole("radiogroup", { name: "Épocas" })
    .getByRole("radio", { name, exact: true });
  await press(page, card);
  await settle(page);
  expectThat(
    (await card.getAttribute("aria-checked")) === "true",
    `the época «${name}» was not chosen`,
  );
  await press(page, page.getByRole("button", { name: "Cerrar el estilo", exact: true }));
  await settle(page);
  // Closing the panel gives the keyboard back to «Estilo» in the rail, and that is where a browser starts
  // its next Tab from — measured: «Tab desde el principio» then crossed the whole canvas first, 38 presses
  // in Chromium and more than 80 in Firefox. A press on the bar's empty corner puts the starting point back
  // at the top, where a freshly generated site has it.
  if (FINGERS.has(page)) await page.touchscreen.tap(2, 2);
  else await page.mouse.click(2, 2);
  await settle(page, 200);
}

/** Into writing on a text: chosen by the first press, written in by the second. */
async function intoWriting(page: Page, text: Locator): Promise<void> {
  await press(page, text);
  await settle(page, 300);
  if ((await text.getAttribute("contenteditable")) !== "true") {
    await press(page, text);
    await settle(page, 300);
  }
  expectThat(
    (await text.getAttribute("contenteditable")) === "true",
    "two presses did not put the text into writing",
  );
}
/** Every word of a text selected, by a range — what a triple click means, without its engine quirks. */
const selectAll = (text: Locator) =>
  text.evaluate((el) => {
    const range = el.ownerDocument.createRange();
    range.selectNodeContents(el);
    const selection = el.ownerDocument.defaultView?.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  });
const selectWord = (text: Locator, word: string) =>
  text.evaluate((el, w) => {
    const walker = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const at = node.textContent?.indexOf(w) ?? -1;
      if (at < 0) continue;
      const range = el.ownerDocument.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + w.length);
      const selection = el.ownerDocument.defaultView?.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      return true;
    }
    return false;
  }, word);
const headlineOf = (page: Page) =>
  frameOf(page).locator('[data-section="sec-cover"] [data-id="el-headline"]');
async function leaveText(page: Page): Promise<void> {
  await press(page, page.getByTestId("help-line"));
  await settle(page, 600);
}
async function writeHeadline(page: Page, words: string): Promise<void> {
  const headline = headlineOf(page);
  await intoWriting(page, headline);
  await selectAll(headline);
  await page.keyboard.type(words);
  await leaveText(page);
}
const rail = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
async function toolsOn(page: Page): Promise<void> {
  await press(page, page.getByRole("switch", { name: "Herramientas de diseño" }));
  await press(page, page.getByRole("button", { name: "Sí, enciéndelas" }));
  await settle(page, 800);
}

interface Gesture {
  name: string;
  phone?: boolean;
  run: (page: Page) => Promise<string | undefined>;
}

const GESTURES: Gesture[] = [
  {
    name: "Abrir el editor desde las cinco preguntas",
    run: async (page) => {
      const sections = await frameOf(page).locator("[data-section]").count();
      expectThat(sections >= 4, `${sections} sections drawn`);
      expectThat((await overflow(page)) <= 0, "the editor scrolls sideways");
      return `${sections} secciones`;
    },
  },
  {
    name: "Escribir en un título y salir",
    run: async (page) => {
      await writeHeadline(page, "Taberna de prueba");
      const text = (await headlineOf(page).innerText()).trim();
      expectThat(text === "Taberna de prueba", `the headline reads «${text}»`);
      await page.getByText("Guardado en este navegador").waitFor({ timeout: 5_000 });
      return undefined;
    },
  },
  {
    name: "La barra de texto: negrita sobre una palabra",
    run: async (page) => {
      await writeHeadline(page, "Taberna de prueba");
      const headline = headlineOf(page);
      await intoWriting(page, headline);
      await frameOf(page).locator(".rb-toolbar").waitFor({ timeout: 5_000 });
      expectThat(await selectWord(headline, "prueba"), "the word could not be selected");
      await press(page, frameOf(page).locator('.rb-toolbar-mark[data-mark="strong"]'));
      await settle(page, 600);
      const html = await headline.innerHTML();
      expectThat(/<strong>prueba<\/strong>/.test(html), `the headline is ${html}`);
      return undefined;
    },
  },
  {
    name: "«Deshacer» y ⌘Z",
    run: async (page) => {
      const before = (await headlineOf(page).innerText()).trim();
      await writeHeadline(page, "Uno");
      await press(page, page.getByRole("button", { name: "Deshacer" }).first());
      await settle(page, 600);
      const byButton = (await headlineOf(page).innerText()).trim();
      expectThat(byButton === before, `«Deshacer» left «${byButton}»`);
      await writeHeadline(page, "Dos");
      await page.keyboard.press(`${MOD}+z`);
      await settle(page, 600);
      const byKeys = (await headlineOf(page).innerText()).trim();
      expectThat(byKeys === before, `${MOD}+Z left «${byKeys}»`);
      return undefined;
    },
  },
  {
    name: "Los paneles del raíl: abrir y cerrar",
    run: async (page) => {
      const opened: string[] = [];
      for (const [name, close] of [
        ["Estilo", "Cerrar el estilo"],
        ["Fotos", "Cerrar las fotos"],
        ["Páginas", "Cerrar las páginas"],
        ["Menú", "Cerrar el menú"],
        ["Compartir", "Cerrar cómo se ve al compartir"],
      ] as const) {
        await press(page, rail(page, name));
        const closer = page.getByRole("button", { name: close, exact: true });
        await closer.waitFor({ timeout: 5_000 }).catch(() => {
          throw new Refused(`«${name}» did not open`);
        });
        await settle(page, 400);
        expectThat((await overflow(page)) <= 0, `«${name}» makes the editor scroll sideways`);
        await press(page, closer);
        await closer.waitFor({ state: "hidden", timeout: 5_000 }).catch(() => {
          throw new Refused(`«${name}» did not close`);
        });
        opened.push(name);
      }
      return opened.join(", ");
    },
  },
  {
    name: "Cambiar una foto (el selector de ficheros)",
    run: async (page) => {
      const cover = frameOf(page).locator('[data-section="sec-cover"] img').first();
      const before = await cover.getAttribute("src");
      await press(page, cover);
      await page.locator(PHOTO_INPUT).setInputFiles(PHOTO);
      await page.waitForFunction(
        (was) => {
          const img = document
            .querySelector("iframe")
            ?.contentDocument?.querySelector('[data-section="sec-cover"] img');
          return !!img && img.getAttribute("src") !== was && (img as HTMLImageElement).complete;
        },
        before,
        { timeout: 15_000 },
      );
      const badges = await frameOf(page).locator('[data-section="sec-cover"] .rb-sample').count();
      expectThat(badges === 0, "the cover still says «Foto de ejemplo»");
      return undefined;
    },
  },
  {
    name: "Arrastrar una foto de la galería por su asa",
    run: async (page) => {
      const list = frameOf(page).locator('[data-section="sec-gallery"] .rb-list');
      const ids = () =>
        list
          .locator(":scope > [data-item]")
          .evaluateAll((cards) => cards.map((card) => card.getAttribute("data-item") ?? ""));
      const before = await ids();
      const cards = list.locator(":scope > [data-item]");
      const third = cards.nth(2);
      const over = await middleOf(third);
      await page.mouse.move(over.x, over.y);
      await settle(page, 300);
      const from = await middleOf(third.locator(".rb-line-grip"));
      const to = await middleOf(cards.nth(0));
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: 12 });
      await page.mouse.up();
      await settle(page, 900);
      const after = await ids();
      expectThat(
        after[0] === before[2],
        `the order is ${after.join(", ")} (was ${before.join(", ")})`,
      );
      return undefined;
    },
  },
  {
    name: "Arrastrar una sección por su asa",
    run: async (page) => {
      const order = () =>
        frameOf(page)
          .locator("[data-section]")
          .evaluateAll((sections) => sections.map((s) => s.getAttribute("data-section") ?? ""));
      const before = await order();
      const services = frameOf(page).locator('[data-section="sec-services"]');
      // Near the top of the canvas first, so the whole carry stays inside the window: a hand does not
      // leave it, and the engines differ about a captured pointer that does (Chromium follows it,
      // WebKit and Firefox stop at the edge — which is the tour's error, not the editor's).
      await services.evaluate((el) => el.scrollIntoView({ block: "start" }));
      await settle(page, 400);
      await press(page, services.locator("h2").first());
      await settle(page, 400);
      const grip = services.locator(".rb-section-grip");
      expectThat((await grip.count()) === 1, "the chosen section has no grip");
      const from = await middleOf(grip);
      const room = (page.viewportSize()?.height ?? 860) - 40 - from.y;
      expectThat(room > 250, `only ${Math.round(room)} px below the grip in the window`);
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(from.x, from.y + room, { steps: 14 });
      await page.mouse.up();
      await settle(page, 900);
      const after = await order();
      expectThat(after.join() !== before.join(), "the section did not move");
      return `«Qué ponemos» ${before.indexOf("sec-services")} → ${after.indexOf("sec-services")}`;
    },
  },
  {
    name: "Llevar una sección hasta el borde de la ventana: el lienzo se desplaza",
    run: async (page) => {
      const services = frameOf(page).locator('[data-section="sec-services"]');
      await press(page, services.locator("h2").first());
      await settle(page, 400);
      const grip = services.locator(".rb-section-grip");
      expectThat((await grip.count()) === 1, "the chosen section has no grip");
      const from = await middleOf(grip);
      const scrolled = () =>
        page.evaluate(() => document.querySelector("iframe")?.contentWindow?.scrollY ?? 0);
      const y0 = await scrolled();
      const edge = (page.viewportSize()?.height ?? 860) - 6;
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(from.x, edge, { steps: 14 });
      // Held at the edge as a hand would, nudging a pixel now and then.
      for (let i = 0; i < 15; i += 1) {
        await page.mouse.move(from.x, edge - (i % 2));
        await page.waitForTimeout(100);
      }
      const y1 = await scrolled();
      await page.keyboard.press("Escape");
      await page.mouse.up();
      expectThat(y1 > y0 + 40, `the canvas went from ${y0} to ${y1} px while held at the edge`);
      return `${y0} → ${y1} px`;
    },
  },
  {
    name: "Estirar un título con el teclado (E y Mayús+←)",
    run: async (page) => {
      await toolsOn(page);
      const headline = headlineOf(page);
      await press(page, headline);
      await settle(page, 300);
      await page.keyboard.press("+");
      await settle(page, 400);
      const yes = frameOf(page).locator(".rb-escalate-yes");
      if (await yes.count()) {
        await press(page, yes);
        await settle(page, 900);
      }
      if (!(await headline.evaluate((el) => el.classList.contains("rb-chosen")))) {
        await press(page, headline);
        await settle(page, 300);
      }
      const wide0 = (await headline.boundingBox())?.width ?? 0;
      await page.keyboard.press("e");
      for (let i = 0; i < 4; i += 1) await page.keyboard.press("Shift+ArrowLeft");
      await page.keyboard.press("Escape");
      await settle(page, 900);
      const wide1 = (await headline.boundingBox())?.width ?? 0;
      expectThat(wide1 < wide0 - 20, `${Math.round(wide0)} → ${Math.round(wide1)} px`);
      return `${Math.round(wide0)} → ${Math.round(wide1)} px`;
    },
  },
  {
    name: "Estirar un título con el ratón por su borde (diseñada a mano)",
    run: async (page) => {
      await toolsOn(page);
      const frame = frameOf(page);
      await press(page, frame.locator('[data-section="sec-cover"]'));
      await settle(page, 400);
      await press(page, frame.locator('.rb-action[aria-label="Diseñar a mano"]').first());
      await press(page, frame.locator(".rb-escalate-yes"));
      await settle(page, 1200);
      const headline = headlineOf(page);
      await press(page, headline);
      await settle(page, 400);
      expectThat(
        await headline.evaluate((el) => el.classList.contains("rb-chosen")),
        "the headline is not chosen",
      );
      const box = await headline.boundingBox();
      if (!box) throw new Refused("the headline is not drawn");
      const edge = { x: box.x + box.width - 2, y: box.y + 8 };
      await page.mouse.move(edge.x, edge.y);
      await settle(page, 300);
      const cursor = await headline.evaluate((el) => getComputedStyle(el).cursor);
      expectThat(cursor === "ew-resize", `the cursor on the right edge is «${cursor}»`);
      await page.mouse.down();
      await page.mouse.move(edge.x + 160, edge.y, { steps: 10 });
      await page.mouse.up();
      await settle(page, 900);
      const wider = (await headlineOf(page).boundingBox())?.width ?? 0;
      expectThat(wider > box.width + 60, `${Math.round(box.width)} → ${Math.round(wider)} px`);
      return `${Math.round(box.width)} → ${Math.round(wider)} px`;
    },
  },
  {
    // Sprint 45 día 10 (ADR 0094): an época under the mouse, chosen, and undone — the canvas's own
    // sheet swapped by the preview, then the document's. What is read is what the canvas computes: the
    // flower opening the second section, and the small capitals of its title.
    name: "Una época en «Estilo»: pasar viste el lienzo, pulsar «Clásica» y «Deshacer»",
    run: async (page) => {
      await press(page, rail(page, "Estilo"));
      const card = (name: string) =>
        page.getByRole("radiogroup", { name: "Épocas" }).getByRole("radio", { name, exact: true });
      const frame = frameOf(page);
      const flower = () =>
        frame.locator("body").evaluate(() => {
          const second = document.querySelectorAll("main > .rb-section")[1];
          return second ? getComputedStyle(second, "::after").content : "no section";
        });
      const caps = () =>
        frame
          .locator("main > .rb-section")
          .nth(1)
          .locator("h2")
          .first()
          .evaluate((el) => getComputedStyle(el).fontVariantCaps);
      // With the tour wearing an época (`EPOCH`), the gesture starts from none, as it was written for.
      if (EPOCH) {
        await press(page, card("Sin época"));
        await settle(page);
      }
      const at = await middleOf(card("Clásica"));
      await page.mouse.move(at.x, at.y);
      await settle(page);
      const previewed = await flower();
      expectThat(previewed === '""', `under the mouse, Clásica's flower reads ${previewed}`);
      await page.mouse.move(640, 30);
      await settle(page);
      expectThat((await flower()) === "none", "leaving left an ornament on the canvas");
      await press(page, card("Clásica"));
      await settle(page);
      expectThat(
        (await card("Clásica").getAttribute("aria-checked")) === "true",
        "Clásica is not chosen",
      );
      expectThat((await flower()) === '""', "no flower after choosing Clásica");
      const smallCaps = await caps();
      expectThat(smallCaps === "small-caps", `the title is ${smallCaps}`);
      await press(page, page.getByRole("button", { name: "Deshacer" }).first());
      await settle(page);
      expectThat((await flower()) === "none", "«Deshacer» left the flower");
      expectThat(
        (await card("Sin época").getAttribute("aria-checked")) === "true",
        "«Sin época» is not chosen after «Deshacer»",
      );
      return undefined;
    },
  },
  {
    name: "Descargar el ZIP",
    run: async (page) => {
      await press(page, page.getByRole("button", { name: "Descargar", exact: true }));
      const anyway = page.getByRole("button", { name: "Descargar igualmente" });
      await anyway.waitFor({ timeout: 30_000 });
      const [download, response] = await Promise.all([
        page.waitForEvent("download", { timeout: 60_000 }),
        page.waitForResponse((r) => r.url().includes("/api/download"), { timeout: 60_000 }),
        press(page, anyway),
      ]);
      expectThat(response.status() === 200, `the route answered ${response.status()}`);
      const saved = join(out, `download-${Date.now()}.zip`);
      await download.saveAs(saved);
      const bytes = readFileSync(saved).byteLength;
      expectThat(bytes > 10_000, `the ZIP is ${bytes} bytes`);
      return `${Math.round(bytes / 1024)} KB`;
    },
  },
  {
    name: "Teclado: Tab desde el principio llega a «Descargar» (⌥Tab en WebKit)",
    run: async (page) => {
      // **WebKit is Safari, and Safari's Tab stops on form fields only** unless «Pulsar Tab para
      // resaltar cada elemento» is on; ⌥Tab goes through every control. Measured on the questionnaire
      // (día 10): Tab alternates between the name field and the page, ⌥Tab reaches «Siguiente». So a
      // Safari user's key is the one pressed here, and the table says so.
      const key = page.context().browser()?.browserType().name() === "webkit" ? "Alt+Tab" : "Tab";
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      for (let press = 1; press <= 80; press += 1) {
        await page.keyboard.press(key);
        const at = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? "");
        if (at === "Descargar") return `${press} pulsaciones de ${key === "Tab" ? "Tab" : "⌥Tab"}`;
      }
      throw new Refused(`80 presses of ${key} did not reach «Descargar»`);
    },
  },
  {
    name: "Teclado: Tab (sin ⌥) desde una sección elegida llega a «Subir esta sección»",
    run: async (page) => {
      // Plain Tab in every engine, on purpose: the help line says «Tab: lo de esta sección», and in
      // Safari's default that key skips buttons — the row records what a Safari owner meets.
      await press(page, frameOf(page).locator('[data-section="sec-services"] h2').first());
      await settle(page, 400);
      await page.keyboard.press("Escape");
      await settle(page, 300);
      const trail: string[] = [];
      for (let press = 1; press <= 8; press += 1) {
        await page.keyboard.press("Tab");
        await settle(page, 150);
        const at = await page.evaluate(() => {
          const inner = document.querySelector("iframe")?.contentDocument?.activeElement;
          const active =
            document.activeElement?.tagName === "IFRAME" ? inner : document.activeElement;
          return (active?.getAttribute("aria-label") ?? active?.textContent ?? "")
            .trim()
            .slice(0, 24);
        });
        trail.push(at);
        if (at === "Subir esta sección") return `${press} pulsación${press === 1 ? "" : "es"}`;
      }
      throw new Refused(`Tab went ${trail.join(" → ")}`);
    },
  },
  {
    name: "Teclado: Mayús+Tab (sin ⌥) desde el título de una sección elegida vuelve por los verbos a ella",
    run: async (page) => {
      // The way back (sprint 45 día 2): before the verbs' `tabindex` was written, Safari's Shift+Tab
      // went from the title straight to the section, over every verb.
      await press(page, frameOf(page).locator('[data-section="sec-services"] h2').first());
      await settle(page, 400);
      const trail: string[] = [];
      for (let press = 1; press <= 16; press += 1) {
        await page.keyboard.press("Shift+Tab");
        await settle(page, 150);
        const at = await page.evaluate(() => {
          const inner = document.querySelector("iframe")?.contentDocument?.activeElement;
          const active = (
            document.activeElement?.tagName === "IFRAME" ? inner : document.activeElement
          ) as HTMLElement | null | undefined;
          if (active?.dataset["section"] !== undefined) return "la sección";
          return (active?.getAttribute("aria-label") ?? active?.textContent ?? "")
            .trim()
            .slice(0, 24);
        });
        trail.push(at);
        if (at === "la sección") {
          expectThat(trail.includes("Subir esta sección"), `Shift+Tab went ${trail.join(" → ")}`);
          return `${press} pulsaciones`;
        }
      }
      throw new Refused(`Shift+Tab went ${trail.join(" → ")}`);
    },
  },
  {
    name: "Teclado: las flechas en el asa de una foto de la galería",
    run: async (page) => {
      const list = frameOf(page).locator('[data-section="sec-gallery"] .rb-list');
      const ids = () =>
        list
          .locator(":scope > [data-item]")
          .evaluateAll((cards) => cards.map((card) => card.getAttribute("data-item") ?? ""));
      const before = await ids();
      const third = list.locator(":scope > [data-item]").nth(2);
      const over = await middleOf(third);
      await page.mouse.move(over.x, over.y);
      await third.locator(".rb-line-grip").focus();
      await page.keyboard.press("ArrowLeft");
      await settle(page, 500);
      await page.keyboard.press("ArrowLeft");
      await settle(page, 700);
      const after = await ids();
      expectThat(after[0] === before[2], `the order is ${after.join(", ")}`);
      return undefined;
    },
  },
  {
    name: "Teléfono: un panel como hoja, abrir y cerrar",
    phone: true,
    run: async (page) => {
      await press(page, rail(page, "Estilo"));
      const closer = page.getByRole("button", { name: "Cerrar el estilo", exact: true });
      await closer.waitFor({ timeout: 5_000 }).catch(() => {
        throw new Refused("«Estilo» did not open");
      });
      await settle(page, 600);
      const region = page.getByRole("complementary", { name: "El estilo de toda la web" });
      const box = await region.boundingBox();
      const view = page.viewportSize();
      expectThat(
        !!box && !!view && box.width <= view.width + 0.5 && box.y + box.height <= view.height + 1,
        `the sheet is ${JSON.stringify(box)} in ${JSON.stringify(view)}`,
      );
      expectThat((await overflow(page)) <= 0, "the phone scrolls sideways");
      await press(page, closer);
      await closer.waitFor({ state: "hidden", timeout: 5_000 }).catch(() => {
        throw new Refused("«Estilo» did not close");
      });
      return undefined;
    },
  },
  {
    name: "Teléfono: escribir en un título",
    phone: true,
    run: async (page) => {
      await writeHeadline(page, "Taberna de prueba");
      const text = (await headlineOf(page).innerText()).trim();
      expectThat(text === "Taberna de prueba", `the headline reads «${text}»`);
      return undefined;
    },
  },
];

function contextFor(engine: string, phone: boolean): BrowserContextOptions {
  if (!phone) return { viewport: { width: 1280, height: 860 }, acceptDownloads: true };
  // Firefox has no mobile emulation in Playwright: a phone's window and a touch screen, no more.
  return engine === "firefox"
    ? { viewport: { width: 390, height: 844 }, hasTouch: true }
    : { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
}

interface Verdict {
  ok: boolean;
  note?: string;
}
const table: Record<string, Record<string, Verdict>> = {};
const versions: Record<string, string> = {};

await startEditorServer();
try {
  for (const engine of ENGINES) {
    const browser: Browser = await playwright[engine].launch();
    versions[engine] = browser.version();
    try {
      const only = process.env["GESTURE"];
      for (const gesture of GESTURES.filter((g) => !only || g.name.includes(only))) {
        const context = await browser.newContext(contextFor(engine, gesture.phone ?? false));
        context.setDefaultTimeout(10_000);
        const page = await context.newPage();
        if (gesture.phone) FINGERS.add(page);
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));
        let verdict: Verdict;
        try {
          await generate(page);
          const note = await gesture.run(page);
          verdict =
            errors.length > 0
              ? { ok: false, note: `page error: ${errors[0]}` }
              : { ok: true, ...(note ? { note } : {}) };
        } catch (error) {
          const message = error instanceof Error ? error.message.split("\n")[0] : String(error);
          verdict = {
            ok: false,
            note: `${message}${errors.length ? ` · page error: ${errors[0]}` : ""}`,
          };
          await page
            .screenshot({ path: join(out, `${engine}-${GESTURES.indexOf(gesture) + 1}.png`) })
            .catch(() => undefined);
        }
        table[gesture.name] = { ...table[gesture.name], [engine]: verdict };
        console.log(
          `${verdict.ok ? "ok  " : "FAIL"} ${engine.padEnd(8)} ${gesture.name}${verdict.note ? ` — ${verdict.note}` : ""}`,
        );
        await context.close();
      }
    } finally {
      await browser.close();
    }
  }
} finally {
  await stopEditorServer();
}

const header = `| Gesto | ${ENGINES.map((e) => `${e} ${versions[e] ?? ""}`).join(" | ")} |`;
const rule = `|---|${ENGINES.map(() => "---").join("|")}|`;
const rows = GESTURES.filter((gesture) => table[gesture.name]).map(
  (gesture) =>
    `| ${gesture.name} | ${ENGINES.map((engine) => {
      const v = table[gesture.name]?.[engine];
      return v
        ? `${v.ok ? "sí" : "**no**"}${v.note ? ` — ${v.note.replaceAll("|", "/")}` : ""}`
        : "—";
    }).join(" | ")} |`,
);
const markdown = [header, rule, ...rows].join("\n");
writeFileSync(join(out, "engines.md"), `${markdown}\n`);
writeFileSync(join(out, "engines.json"), `${JSON.stringify({ versions, table }, null, 2)}\n`);
console.log(`\n${markdown}\n\n${out}`);
