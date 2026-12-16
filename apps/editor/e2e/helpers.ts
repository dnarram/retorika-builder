/**
 * **What the walks share** (sprint 45 día 6): the waits, the measures and the gestures that
 * `critical-flows.e2e.test.ts` and `sprints-44-y-45.e2e.test.ts` both use, moved here whole from the
 * first — the 41 that stood above its first walk and the 39 written between walks — each with the
 * comment it was written with. Nothing here registers a test or reads a file's own `browser` or
 * `page`; a helper a walk adds from now on comes here.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { inflateRawSync } from "node:zlib";
import AxeBuilder from "@axe-core/playwright";
import {
  type BrowserContext,
  expect,
  type Frame,
  type FrameLocator,
  type Locator,
  type Page,
} from "@playwright/test";
import { GALLERY_SAMPLE_COUNT } from "@retorika/generator";
import { FINE_TRACKS, fineColumnOf, fineSpanOf } from "@retorika/schema";
import type { NodeResult } from "axe-core";
import type { Point } from "../src/editor/barPosition.ts";
import { DESKTOP_LAYOUT_WIDTH } from "../src/editor/overflowCheck.ts";
import { HUB_DISC, TOOLS_SPOKE } from "../src/editor/radialMenu.ts";
import { RAIL_ORDER } from "../src/editor/railLayout.ts";
import { QUESTIONNAIRE_URL } from "./server.ts";
/**
 * The preview frame. One per editor, three on the landing page's cards.
 *
 * This was `iframe:not([data-buffered])` from 6 October 2026 until sprint 27 día 1, because
 * turning the design tools on or escalating a section loaded the next version of the page in a
 * second, buffered frame so the live one never went blank: for the few milliseconds that took
 * there were two, and a bare `iframe` was both a strict-mode violation and a coin toss in
 * `document.querySelector`. ADR 0051 left one document per session and nothing to buffer, so the
 * selector is the plain one again and every assertion below asks exactly what it asked before.
 */

export const PREVIEW = "iframe";

/**
 * **The editor's canvas by what it is**, for a wait that is taken on the way in from the cards.
 *
 * The three cards each hold a thumbnail `<iframe>` of the same generated site, `aria-hidden`
 * because they are pictures; the canvas is the one frame a reader can reach, so this is its name
 * and not «the first `iframe` on the page». Between the press on «Ver a tamaño real» and the
 * editor's first paint, «the first» can be a thumbnail for as long as the cards are mounted — and
 * a thumbnail has a cover too. Sprint 28 día 5, for the sprint 17 walk below; the other walks reach
 * the editor by clicking and keep `PREVIEW`, which names the same frame once the editor is up.
 */
export const CANVAS = 'iframe:not([aria-hidden="true"])';

/**
 * The editor's hidden input for a photograph. Not the questionnaire's `#logo`, and since sprint 30
 * día 5 not the editor's second hidden input either — the logo's (`data-testid="logo-input"`),
 * which prepares a PNG rather than a JPEG and remembers no element.
 */
export const PHOTO_INPUT = 'input[type="file"]:not(#logo):not([data-testid="logo-input"])';

/**
 * **Sprint 27 día 2's two bounds** (ADR 0052 §2), each a measurement with room above it, both
 * taken on 23 October 2026 at 1440 × 900 with the design tools on.
 *
 * `DAY2_CANVAS_STOPS`: Tab stops from the canvas's first stop to the rail — the page's skip link
 * and its navigation links (sprint 30 día 1 added the first; the generated site draws three of the
 * second and, since día 5, the button to its contact section), a pill, the door, its insides (each text followed by the grip of the bar that
 * opened on it, the photograph followed by its badge), one pill per gap. **Measured 22**;
 * seventy-five before día 2. `DAY2_PAST_THE_CANVAS`: presses from inside a hand-designed section
 * to «Diseño» and to «Colocación» in the rail, which the sprint 24 walk bounded at two hundred for
 * the same reason. **Measured 36 and 37.**
 */
export const DAY2_CANVAS_STOPS = 30;
export const DAY2_PAST_THE_CANVAS = 60;

/**
 * Wait until the bank's photograph is in the cover, which is the moment the frame has stopped being
 * replaced underneath whoever is about to act on it.
 *
 * **Only for a walk whose sector has photographs — «Restaurante y bar» is the only one today.**
 * For a sector with an empty bank there is no `blob:` src to wait for and this would hang; the
 * marker is a `data:` URI and the frame is never replaced, so nothing needs waiting for either.
 *
 * `Variants.tsx` fetches the photograph's bytes from `/api/muestras/<id>` while the three cards are
 * on screen, and whether they are back by the time «Ver a tamaño real» is pressed depends on how
 * warm that route is. When they arrived *after* the editor opened, `srcDoc` depended on `photoUrls`
 * and the frame was replaced once — so a test evaluating inside it lost its execution context, a
 * selection it had made was nowhere in the second document, and **a menu it had opened was gone**.
 * A late photograph is an attribute in a patch now (sprint 26 día 4) and replaces nothing, so what
 * this waits for is simply that the photograph has arrived: the object URL is what the preview
 * shows once the bytes are stored, so a `blob:` src in the cover means it is in.
 *
 * **Three call sites, which is why this is a function now.** The two `openedVariant` helpers took
 * the wait inline on 9 October 2026 (PR #200), each with its own copy of the reasoning; «sprint 6
 * día 7 — fotos subidas desde el panel» is the third, found the same day by a full run going red on
 * `.rb-menu-choice` «element(s) not found» while passing twice out of two on its own. The remaining
 * walks that choose «Restaurante y bar» still inline their own steps and do not wait — see
 * `docs/tasks/backlog.md`.
 */
export async function waitForBankPhoto(frame: FrameLocator): Promise<void> {
  try {
    await frame.locator('[data-section="sec-cover"] img[src^="blob:"]').first().waitFor();
  } catch (error) {
    // What the page holds instead, and what the editor recorded: a photograph that never arrived
    // and one that arrived as something other than a blob are different failures with one message.
    const imgs = await frame
      .locator("img")
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("src")?.slice(0, 48) ?? null))
      .catch(() => ["(unreadable)"]);
    const events = await frame
      .locator("html")
      .evaluate(() => {
        const probe = (window.parent as unknown as { __rb?: { kind: string; data: unknown }[] })
          .__rb;
        return (probe ?? []).slice(-12).map((e) => `${e.kind} ${JSON.stringify(e.data)}`);
      })
      .catch(() => ["(probe unreadable)"]);
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `${message}\nimages on the page: ${JSON.stringify(imgs)}\n${events.join("\n")}`,
    );
  }
  // Since ADR 0039 a generated restaurante site also carries the bank's gallery of four, and the
  // card writes its photographs in one batch, so the four are in the same document as the cover.
  // Waited for anyway: if the batch ever splits, this is what says so, here and not three
  // keystrokes later as a lost focus.
  await expect(
    frame.locator('[data-section="sec-gallery"] img[src^="blob:"]'),
    "the generated gallery's four photographs",
  ).toHaveCount(GALLERY_SAMPLE_COUNT);
}

/**
 * Wait for the cover in the editor's canvas — and when it never comes, say what was on the page.
 *
 * Written on sprint 28 día 5 for the sprint 17 mouseless walk, which fell twice in CI on 23 and
 * 24 October 2026 (the first attempts of #297 and #298) with the one line Playwright gives a bare
 * `waitFor`: «waiting for locator('iframe').first()…[data-section="sec-cover"] to be visible»,
 * thirty seconds, and nothing else — not which screen the page was on, not whether the editor had
 * mounted, not whether its frame had a document yet. It passed on retry both times, so that line
 * was all the record had. The next red says: every `<iframe>` with its title, size, readiness,
 * wiring mark and section count; the heading and the focused element, which tell the cards from
 * the editor; and the editor's own account, which the walk turns on with `probeOn`. Reads nothing
 * on the green path.
 */
export async function waitForCover(page: Page, frame: FrameLocator): Promise<void> {
  try {
    await frame.locator('[data-section="sec-cover"]').waitFor();
  } catch (error) {
    const frames = await page
      .evaluate(() =>
        [...document.querySelectorAll("iframe")].map((each) => {
          const doc = each.contentDocument;
          const box = each.getBoundingClientRect();
          return {
            title: each.title,
            ariaHidden: each.getAttribute("aria-hidden"),
            box: `${Math.round(box.width)}×${Math.round(box.height)}`,
            srcdocLength: each.getAttribute("srcdoc")?.length ?? 0,
            readyState: doc?.readyState ?? "(no document)",
            wired: doc?.documentElement?.dataset["rbWired"] ?? null,
            edit: doc?.documentElement?.dataset["rbEdit"] ?? null,
            sections: doc?.querySelectorAll("[data-section]").length ?? -1,
          };
        }),
      )
      .catch(() => "(frames unreadable)");
    const screen = await page
      .evaluate(() => ({
        heading: document.querySelector("h1")?.textContent?.replace(/\s+/g, " ").trim() ?? null,
        focus: document.activeElement?.outerHTML.replace(/\s+/g, " ").slice(0, 160) ?? null,
      }))
      .catch(() => "(screen unreadable)");
    const events = await probeReport(page).catch(() => "(probe unreadable)");
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `${message}\nframes on the page: ${JSON.stringify(frames)}\nscreen: ${JSON.stringify(screen)}\nthe editor's account:\n${events || "(nothing recorded)"}`,
    );
  }
}

/**
 * The four things a modal dialog owes a keyboard, checked on a dialog that is already open.
 *
 * Sprint 17 day 1. Five of the editor's eight `aria-modal` dialogs can be reached by clicking, and
 * each already has a walk that opens it for its own reasons — the contrast block, the overflow
 * warning, the photo warning, the failed bank photograph, and the return to the original. Rather
 * than five new walks through the questionnaire, each of those calls this and then reopens the
 * dialog to carry on with what it was testing. The other three dialogs are covered at the source by
 * `test/modalTrap.test.ts`: `TooManyPhotosDialog` needs more photographs than the download ceiling
 * allows to exist at all.
 *
 * `returnsTo` is where focus must land after Escape. For a dialog opened from the editor's own
 * chrome that is the button itself. For one opened from **inside the preview** — «Volver a la
 * original» is drawn in the frame by `wireInteractions` — the outer document's idea of what had
 * focus is the `<iframe>` element, and focusing a frame hands focus back to the element its own
 * document still holds. So the assertion is the frame, and it is the stronger of the two: it is the
 * case where a trap that remembered the wrong thing would drop focus on `<body>`.
 */
export async function expectModalTrap(
  page: Page,
  dialog: Locator,
  returnsTo: Locator | "the preview frame",
): Promise<void> {
  const insideTheDialog = () =>
    page.evaluate(
      () =>
        document.querySelector('[aria-modal="true"]')?.contains(document.activeElement) ?? false,
    );

  // 1. Focus moved in, rather than staying on whatever opened the dialog.
  expect(await insideTheDialog(), "el foco no entró en un diálogo que dice ser modal").toBe(true);

  /*
   * 2. Tab cycles inside, both ways. One more press than there are focusable elements, so the
   *    cycle is crossed whichever element focus started on — the assertion is «still inside», which
   *    is the property that matters and the one an off-by-one cannot fake.
   */
  const focusable = await dialog
    .locator(
      'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select, textarea, [tabindex]:not([tabindex="-1"])',
    )
    .count();
  expect(focusable, "un diálogo sin nada enfocable: la vuelta no probaría nada").toBeGreaterThan(0);
  for (let step = 0; step <= focusable; step += 1) await page.keyboard.press("Tab");
  expect(await insideTheDialog(), "Tab se salió de un diálogo que dice ser modal").toBe(true);
  for (let step = 0; step <= focusable; step += 1) await page.keyboard.press("Shift+Tab");
  expect(await insideTheDialog(), "Shift+Tab se salió de un diálogo que dice ser modal").toBe(true);

  // 3. Escape closes it.
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  // 4. And focus comes back, instead of being dropped at the top of the document.
  if (returnsTo === "the preview frame") {
    expect(
      await page.evaluate(() => document.activeElement?.tagName ?? ""),
      "al cerrar, el foco no volvió al marco desde el que se abrió el diálogo",
    ).toBe("IFRAME");
  } else {
    await expect(returnsTo).toBeFocused();
  }
}

/** The five questions answered and one of the three proposals opened — the first by default; the
 * second is the one whose cover is a photograph under the words (`image-background`). */
/**
 * **The scene that turns a proposal into the canvas, over** (sprint 36 día 4). For the length of a
 * view transition an element that carries a `view-transition-name` is painted only through its
 * snapshot and is out of hit-testing, so a press on the canvas while its image travels lands
 * nowhere — eighty walks found it by pressing a section the instant the cover was on the page. The
 * root carries `data-rb-scene` from the press until the transition's `finished`, skipped or not.
 */
export async function sceneOver(page: Page): Promise<void> {
  await page.waitForFunction(() => !document.documentElement.hasAttribute("data-rb-scene"));
}

export async function intoTheCanvas(page: Page, card = 0): Promise<void> {
  await page.goto(QUESTIONNAIRE_URL, { waitUntil: "networkidle" });
  await page.fill("#nombre", "Taberna Santo Domingo");
  await page.getByRole("button", { name: "Siguiente" }).click();
  await page.getByText("Restaurante y bar", { exact: true }).click();
  await page.getByRole("button", { name: "Siguiente" }).click();
  await page.getByText("Comidas", { exact: true }).click();
  await page.getByRole("button", { name: "Siguiente" }).click();
  await page.fill("#direccion", "Cta. de Santo Domingo, 2, Ronda");
  await page.getByRole("button", { name: "Siguiente" }).click();
  await page.getByText("Que reserven", { exact: true }).click();
  await page.fill("#enlace", "https://reservas.example.com/taberna");
  await page.getByRole("button", { name: "Crear mi web" }).click();
  await page.getByText("Ver a tamaño real →").nth(card).click();
  await sceneOver(page);
  const frame = page.frameLocator(PREVIEW).first();
  await frame.locator('[data-section="sec-cover"]').waitFor();
  await waitForBankPhoto(frame);
}

/** Where an element sits **inside its own section**, which is the only frame of reference a walk
 * can trust: the preview scrolls (a `pointerdown` focuses what it presses, and focus scrolls), so a
 * box read against the page moves when nothing in the document has. Relative to the section's
 * content box, both measurements move together and the difference is the element's own. */
export interface BoxInSection {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export async function boxesInSection(
  frame: FrameLocator,
  sectionId: string,
): Promise<BoxInSection[]> {
  await fontsReady(frame);
  // A drop settles into its cell from sprint 35 día 3, and a box read during the settle is where
  // the element is travelling through, not where it was put.
  await frameMotionSettled(frame);
  return frame.locator(`[data-section="${sectionId}"]`).evaluate((node) => {
    const section = node as HTMLElement;
    const outer = section.getBoundingClientRect();
    const padTop = Number.parseFloat(getComputedStyle(section).paddingTop) || 0;
    return [...section.querySelectorAll<HTMLElement>(":scope > [data-id]")].map((child) => {
      const el = child as HTMLElement;
      const rect = el.getBoundingClientRect();
      return {
        id: el.dataset["id"] ?? "",
        x: rect.left - outer.left,
        y: rect.top - (outer.top + padTop),
        w: rect.width,
        h: rect.height,
      };
    });
  });
}

/** One element's box inside its section, or `undefined` when the page is not drawing it. */
export async function boxOf(
  frame: FrameLocator,
  sectionId: string,
  elementId: string,
): Promise<BoxInSection | undefined> {
  return (await boxesInSection(frame, sectionId)).find((box) => box.id === elementId);
}

/**
 * The frame's faces, settled — **and every measurement of a text waits for this**.
 *
 * A measurement taken before the face arrives is a measurement of the fallback: the cover's
 * headline is 46px on it and 52 with EB Garamond, and since a free section's rows are measured
 * (ADR 0050 §3) a headline that grows afterwards grows its rows and moves everything below it.
 * In CI, where the whole flow runs in a few hundred milliseconds, that can land **in the middle of
 * a gesture**: the drag walk measured an element travelling 49.8px where the hand had moved 30,
 * because a headline above it had just grown. This machine never saw it, which is what CI is for.
 *
 * The editor's own measurement has the same limit and cannot wait inside a click — ADR 0050 §3
 * names it. A walk can wait, so it does.
 */
export async function fontsReady(frame: FrameLocator): Promise<void> {
  await frame
    .locator("[data-section]")
    .first()
    .evaluate(async (node) => {
      await (node as HTMLElement).ownerDocument.fonts.ready;
    });
}

/**
 * Turn the design tools on and come back only once the preview is showing the **new** document.
 *
 * **Through `afterTheEdit`, on the edit serial.** The switch is a redraw of the chrome over the one
 * document (sprint 26 día 4), so what this waits for is the serial moving — not a document arriving.
 *
 * **The mistake it was written against is worth keeping.** It first waited for
 * `[data-section="sec-cover"]` and a blob photograph, and under the buffered swap the **outgoing**
 * document satisfied both: the live frame kept its contents until the last moment, so a walk could
 * Tab into a document that was about to be thrown away, arrow to a section in it, press Enter and
 * draw a cluster there, and lose all of it when the swap committed. That is what «Tab never reached
 * the handmade button» was — intermittent, because it depended on whether the swap landed before or
 * after those three keystrokes, and invisible in isolation because a probe that paused for a second
 * after turning the tools on always won the race. **The lesson survives the route: wait for the
 * thing that changes, never for content both states have.**
 */
export async function studioToolsOn(page: Page): Promise<void> {
  await afterTheEdit(page, async () => {
    await page.getByRole("switch", { name: "Herramientas de diseño" }).click();
    await page.getByRole("button", { name: "Sí, enciéndelas" }).click();
  });
  await expect(page.getByRole("button", { name: "Diseño", exact: true })).toBeVisible();
  await waitForBankPhoto(page.frameLocator(PREVIEW).first());
}

/**
 * Everything about where focus is inside the preview, read by shape.
 *
 * Never `instanceof`: this runs in the top document's realm and the elements belong to the
 * frame's, where that test is `false` for every one of them. Sprint 17 day 3 learned it the hard
 * way and day 4 is not going to learn it again.
 */
export function focus(page: Page): Promise<{
  tag: string;
  action: string | null;
  section: string | null;
  onSection: boolean;
  disabled: boolean;
}> {
  return page.evaluate(() => {
    const doc = document.querySelector<HTMLIFrameElement>("iframe")?.contentDocument;
    const active = doc?.activeElement as HTMLElement | null | undefined;
    const host = active?.closest?.("[data-section]") as HTMLElement | null | undefined;
    return {
      tag: active?.tagName ?? "none",
      action: active?.dataset?.["action"] ?? null,
      // The section focus is *in*, which is what most assertions here want.
      section: host?.dataset?.["section"] ?? null,
      /*
       * **Whether the section itself is what has focus**, which is a different question and the
       * one the canvas's keyboard asks: a link or a paragraph inside a section owns its own keys,
       * so the arrows do nothing from there. Added after a walk reported arriving at a section
       * while focus was on a navigation link inside it — it then pressed arrows that were correctly
       * ignored and an Enter that correctly went to the link, and failed three steps later with
       * «Tab never reached the handmade button». Intermittent because the tab order into the canvas
       * changes with the design tools on.
       */
      onSection: active?.dataset?.["section"] !== undefined,
      disabled: (active as HTMLButtonElement | undefined)?.disabled ?? false,
    };
  });
}

/**
 * The ids of the sections on the page right now, in order.
 *
 * Read through `page.evaluate` and not through a `FrameLocator`, because every verb here used to
 * replace the document and some of them remounted the frame: a locator resolved a moment earlier
 * threw «Frame was detached» mid-swap, which is what the first version of this walk did. Nothing
 * replaces the document now (ADR 0051) and the shape is kept anyway: asking the page to find the
 * frame on each call cannot go stale, and it returns `[]` rather than throwing while there is no
 * document yet — which is exactly what a poll wants to see at the first paint.
 */
export function order(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const doc = document.querySelector<HTMLIFrameElement>("iframe")?.contentDocument;
    if (!doc) return [];
    return [...doc.querySelectorAll("[data-section]")].map(
      (node) => node.getAttribute("data-section") ?? "",
    );
  });
}

/**
 * Where focus is, as one string, for polling.
 *
 * **Polled and not read once, because the rebuild and the rewiring are two moments.** The new
 * document appears in the frame, and `wireSelection` runs when the look-ahead notices it — which
 * can be a frame later. A single read right after the section count changes caught the gap: the
 * move happened to be slow enough to pass and the duplicate was not, which is the shape of a
 * flake that would have landed in CI rather than here.
 */
export function focusPlace(page: Page): Promise<string> {
  return focus(page).then((at) => `${at.section ?? "-"}/${at.action ?? "-"}`);
}

/** Walk into the canvas with Tab alone, and stop on the named section with the arrows. */
export async function keyboardTo(page: Page, sectionId: string): Promise<void> {
  // `onSection` and not `section`: the roving tabindex puts one **section** in the tab order, and
  // the published page's own links and buttons are in it too. Stopping at the first thing that is
  // merely *inside* a section lands on one of those, where the arrows are correctly not ours.
  await page.keyboard.press("Tab");
  // The trail, for the failure message: what Tab did reach says why it never reached a section.
  const trail: string[] = [];
  for (let press = 1; press < 60 && !(await focus(page)).onSection; press += 1) {
    const at = await focus(page);
    trail.push(
      `${at.tag}${at.action ? `[${at.action}]` : ""}${at.section ? `@${at.section}` : ""}`,
    );
    await page.keyboard.press("Tab");
  }
  expect(
    (await focus(page)).onSection,
    `Tab never reached a section element itself; it went through: ${trail.join(" → ")}`,
  ).toBe(true);
  for (let step = 0; step < 20; step += 1) {
    const at = await focus(page);
    if (at.onSection && at.section === sectionId) return;
    await page.keyboard.press("ArrowDown");
  }
  expect(await focus(page), `the arrows never reached ${sectionId}`).toMatchObject({
    section: sectionId,
    onSection: true,
  });
}

/**
 * Tab from the chosen section onto one of its verbs, by name, with Tab alone.
 *
 * **Waits for the cluster first**, which is a fix rather than caution: pressing Enter chooses the
 * section and `select()` draws the buttons, and a walk that started Tabbing before they existed
 * reported «Tab never reached the handmade button» — once, inside the full suite, after passing
 * four times on its own. Three of the five walks happened to wait for `.rb-actions` for their own
 * reasons and one did not, so the guard belongs here where every caller gets it.
 */
export async function tabToVerb(page: Page, verb: string): Promise<void> {
  await expect(page.frameLocator(PREVIEW).first().locator(".rb-actions")).toHaveCount(1);
  await expect(
    page.frameLocator(PREVIEW).first().locator(`.rb-actions [data-action="${verb}"]`),
  ).toHaveCount(1);
  for (let press = 0; press < 14; press += 1) {
    const at = await focus(page);
    if (at.action === verb) return;
    await page.keyboard.press("Tab");
  }
  expect(await focus(page), `Tab never reached the «${verb}» button`).toMatchObject({
    action: verb,
  });
}

/** The live frame's edit serial — `data-rb-edit` on its root — or `0` while there is no document. */
export async function editSerialOf(page: Page): Promise<number> {
  return page.evaluate(() => {
    const doc = document.querySelector<HTMLIFrameElement>("iframe")?.contentDocument;
    // `documentElement` can be null while `contentDocument` is not: the frame between mounting
    // and parsing its first document. That is one more turn of the poll, not a crash.
    const root = doc?.documentElement;
    if (!root || doc.querySelectorAll("[data-section]").length === 0) return 0;
    return Number(root.dataset["rbEdit"] ?? "0");
  });
}

/**
 * **Run `act`, and come back once the canvas shows its effect** (ADR 0051 §4, sprint 26 día 5).
 *
 * The signal is the edit serial the editor writes on the document's root, which a patch or a
 * repaint moves. It was written to serve both routes at once — under `swap` the arriving document
 * was wired and stamped before it was promoted, so the serial moved the moment the swap landed —
 * and that is what let one suite run twice without two versions of itself.
 *
 * It replaced `replacingTheDocument`, which stamped the outgoing document and waited for one
 * without the stamp: a wait that never returns when nothing replaces anything. Thirty-eight walks
 * were red for that reason alone on sprint 26 día 4, and none for a defect. Its one guard survives:
 * the serial is read before `act`, and a serial that cannot be read makes the wait fail rather than
 * pass on nothing.
 */
/**
 * **Escalate as a person does, and come back once the section has stopped moving** (sprint 27
 * día 5): the page's own letters loaded first, then the one change, then the bar's arrival.
 *
 * It replaced `canvasQuiet` — 400 ms without the edit serial moving, after every escalation, in
 * twenty-one places — whose note said escalating was two changes of the document about 200 ms
 * apart: the section turning free, then its rows written in a second step. **Measured on 23 October
 * 2026, it is one**: a probe on every patch and the cover's boxes sampled every 50 ms — one change
 * of the document, one patch, one entry of history, and the serial does not move again. By the code
 * it has been one since sprint 25 día 2: both doors measure the boxes and dispatch once.
 *
 * **Two things move the boxes after it, and neither is a write.**
 *
 * - **The «Diseñada a mano» bar arrives.** It is inserted before the section and opens its room
 *   over 180 ms (`rb-handmade-in`: a negative margin running to zero, so that it reads as an
 *   arrival and not as a jump). At the top of the page nothing absorbs that room, so the whole
 *   section travels the bar's 44 px down while it opens. A drag begun inside it landed two rows
 *   off — the cover's button, dragged 30 px down, 16 px *up* — and the same drag begun 400 ms
 *   later landed where it was let go. A hand cannot reach an element within 180 ms of pressing
 *   «Sí»; a walk can, and that is the whole of the race.
 * - **The web fonts**, for a walk that escalates straight after opening the editor: 250 to 300 ms
 *   after the press the frame finished loading and the cover's headline grew from 46 to 52 px,
 *   everything under it dropping 4. A person's preview has been on screen since the
 *   questionnaire, which is what ADR 0050 §3 says of the measurement itself.
 *
 * The silence `canvasQuiet` waited for came only because 400 ms is longer than both, which is why
 * it worked and why it was the wrong thing to wait for. So the waits are for the two things: the
 * fonts loaded **before** the press — which also makes the rows the escalation measures the ones
 * the page keeps — and every arrival finished after the one change. Taken out under sabotage, the
 * arrival's wait turned two walks red and the fonts' wait none: the second is the premise the
 * measurement found, kept for what it says about the rows, not because a walk needs it today. The
 * page is the frame's own, so a walk's own name for it does not matter.
 */
export async function escalated(frame: FrameLocator, act: () => Promise<void>): Promise<void> {
  await fontsReady(frame);
  await afterTheEdit(frame.owner().page(), act);
  await frame.locator("body").evaluate(async (body) => {
    const arriving = [...body.ownerDocument.querySelectorAll(".rb-handmade-in")];
    await Promise.all(arriving.flatMap((bar) => bar.getAnimations().map((each) => each.finished)));
  });
}

/**
 * «A página» on a section, to a page of its own (ADR 0087, sprint 41 día 9): straight away while the
 * site has no other page to go to, through «A una página nueva» once it has.
 */
export async function toNewPage(frame: FrameLocator, sectionId: string): Promise<void> {
  await frame.locator(`[data-section="${sectionId}"] .rb-action[data-action="to-page"]`).click();
  const list = frame.locator(`[data-section="${sectionId}"] .rb-to-page`);
  if ((await list.count()) > 0) {
    await list.getByRole("button", { name: "A una página nueva", exact: true }).click();
  }
}

export async function afterTheEdit(page: Page, act: () => Promise<void>): Promise<void> {
  // The canvas must be wired before the act, or there is no serial to move: a walk that opens the
  // editor and acts at once arrives here while the first document is still parsing (measured on
  // the two list walks that act right after «Ver a tamaño real»). Waited for, not assumed — and a
  // canvas that never wires fails here, by name, rather than passing on nothing.
  await expect
    .poll(() => editSerialOf(page), {
      message: "el lienzo nunca se cableó: no hay serial que esperar",
    })
    .toBeGreaterThan(0);
  const before = await editSerialOf(page);
  await act();
  await expect
    .poll(() => editSerialOf(page), {
      message: "ni un parche, ni un repintado, ni un documento nuevo llegó al lienzo",
    })
    .toBeGreaterThan(before);
}

/**
 * **The numbers behind a contrast finding**, when axe has them: the ratio it measured, the one it
 * wanted, and the two colours.
 *
 * Added on sprint 23 day 5, after a `color-contrast (serious) at .text-ui-danger` arrived with no
 * numbers at all and the first move had to be computing ratios by hand to guess which background
 * axe had used. The `packages/renderer` a11y matrix has printed this since sprint 4; this copy
 * never did.
 */
export function measured(node: NodeResult): string {
  const data = node.any.find((check) => check.id === "color-contrast")?.data as
    | {
        contrastRatio?: number;
        expectedContrastRatio?: string;
        fgColor?: string;
        bgColor?: string;
        fontSize?: string;
        fontWeight?: string;
      }
    | undefined;
  if (!data?.contrastRatio) return "";
  return ` — ratio ${data.contrastRatio} (needs ${data.expectedContrastRatio}), ${data.fgColor} on ${data.bgColor}, ${data.fontSize} ${data.fontWeight}`;
}

/**
 * axe over whatever the page is showing, failing on serious and critical findings only.
 *
 * Three walks had written their own copy of this by the time sprint 20 closed, each with its own
 * wording for the answer; this is the one the house rule asks for at the third. The bar is «serious
 * or critical» rather than «anything» because the moderate findings this application has are a
 * known list in `docs/tasks/backlog.md`, and a guard that fails on a recorded finding is a guard
 * somebody turns off.
 */
export async function axeSerious(page: Page, where: string): Promise<void> {
  // **Never a screen in motion** (sprint 35 día 1). axe weighs opacity into a text's colour, so a
  // panel or a dialog read half-way through its entrance is a contrast failure in colours that are
  // not in any stylesheet — measured twice already (sprint 31 día 3, sprint 33's `panelReady`), each
  // time by a walk that had to learn to wait. Sprint 35 gives entrances and exits to everything
  // that opens, so the wait moves in here, where no walk can forget it.
  await motionSettled(page);
  const results = await new AxeBuilder({ page }).analyze();
  const lines = results.violations
    .filter((rule) => rule.impact === "serious" || rule.impact === "critical")
    .flatMap((rule) =>
      rule.nodes.map(
        (node) =>
          `  ${rule.id} (${rule.impact}) at ${node.target.join(" ")}: ${rule.help}${measured(node)}`,
      ),
    );
  expect(lines, `axe with ${where}:\n${lines.join("\n")}`).toEqual([]);
  // A guard on the guard: axe has to have actually examined something.
  expect(results.passes.length, `axe ran no checks with ${where}`).toBeGreaterThan(0);
}

/**
 * Waits until nothing on the screen is still moving.
 *
 * **The lesson of ADR 0042, applied before it bites rather than after.** Sprint 21's own notes say
 * it: «any "settled" poll must check all four edges and wait for the entering panel to stop
 * moving» — found the hard way, measuring a panel that was still travelling. Sprint 22 gives the
 * landing, the five questions and the three proposals entrance animations, so from now on every
 * geometry probe in this file is measuring a screen that may still be arriving. A card read at
 * 130ms of a 260ms reveal is six pixels above where it will be and a fraction of its opacity.
 *
 * `document.getAnimations()` is the browser's own answer to «what is in flight», which is better
 * than any timeout: it covers animations this file does not know about and it returns immediately
 * when there are none.
 *
 * **The infinite ones are filtered out, and that is the whole subtlety.** The landing's background
 * orbs loop for ever, so their `finished` promise never resolves and awaiting it would hang the
 * walk until the test timed out — a guard that turns a passing screen into a 300-second failure.
 * An endless animation is also, by definition, never «settled», so waiting for it is the wrong
 * question: what the caller needs to know is that everything with an end has reached it.
 */
export async function motionSettled(page: Page): Promise<void> {
  /*
   * **A screen handing over is moving before anything in it is** (sprint 36 día 5, found by CI on
   * #371). `transitionScreen` writes `data-rb-screen` on the root the instant «Siguiente» is pressed,
   * and the next screen is mounted only a frame later, inside the view transition's update — so a
   * wait right after the press found nothing in flight and returned, and axe read the next
   * question's choices at 8 % of their opacity, mid-entrance. The attribute goes when the
   * transition has finished, by which time the new screen's own entrances exist and are below.
   */
  await page.waitForFunction(() => !document.documentElement.hasAttribute("data-rb-screen"));
  // **Every frame of the page, not only the editor's own document** (sprint 35 día 1): the canvas
  // is an `<iframe>`, and the chrome drawn inside it — the text bar, the verbs, the zones, the bar
  // over an escalated section — moves on the frame's clock, which the editor's `getAnimations()`
  // never lists. Measured before this changed: an animation running in the canvas, and this
  // returned at once.
  await Promise.all(page.frames().map((frame) => settledIn(frame)));
}

/**
 * One frame's settle, which survives the frame being replaced under it. The canvas swaps its
 * document when the page's shape changes (`srcDoc`), and a frame that navigated while this waited
 * has a new document whose own entrances are what is moving now — so it is asked again, a bounded
 * number of times. A frame that is gone is not moving.
 *
 * A cancelled animation rejects `finished` with an AbortError rather than resolving it, and a
 * cancelled animation is not moving either (`everythingWithAnEnd` catches it). Found on sprint 28
 * day 6: at 1024 with «Estilo» open, pressing «Descargar» cancels one in flight, and the guard
 * threw instead of answering.
 */
export async function settledIn(frame: Frame): Promise<void> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await frame.evaluate(everythingWithAnEnd);
      return;
    } catch (error) {
      if (frame.isDetached()) return;
      if (!/Execution context was destroyed|Frame was detached/.test(String(error))) throw error;
    }
  }
}

/**
 * What a settle waits for, run inside one document: every animation with an end, on that
 * document's clock. Kept as one named function so `motionSettled` and `frameMotionSettled` cannot
 * come to disagree about what «still moving» means.
 *
 * **Only the document's own clock** (sprint 35 día 1). A scroll-driven animation — the published
 * page's sections rising as they come into view (ADR 0062 §1), the reading line of a fixed bar (ADR
 * 0068), and from sprint 35 día 7 a panel's scroll shadow — moves when the page scrolls and is at
 * rest whenever it does not; its `finished` promise never resolves while nobody scrolls, so waiting
 * on it would hang the walk until its timeout.
 */
export async function everythingWithAnEnd(): Promise<unknown> {
  /*
   * **A transition of the canvas is moving before anything in it is** (sprint 36 día 7). A section
   * that slides and a page that crosses over are drawn by the canvas's view transition, which
   * calls its update a frame after it starts — its animations do not exist yet when it has begun,
   * and a wait right then found nothing and returned (the twin of `data-rb-screen` above). Its
   * names sheet (`rb-slide-names`) is in the head from the start to the end, so this waits for it
   * to go — by timers, which run while the document is frozen for the capture and `requestAnimation
   * Frame` does not — bounded at a second, before it collects what is still running.
   */
  await new Promise<void>((resolve) => {
    const started = performance.now();
    const look = () => {
      if (!document.getElementById("rb-slide-names") || performance.now() - started > 1_000) {
        resolve();
      } else setTimeout(look, 16);
    };
    look();
  });
  // **And every exit copy gone** (sprint 35 día 3). The canvas draws a closing menu's copy inside a
  // closed shadow root (`editor/leaving.ts`), so no query can find it — and its animation is in no
  // `getAnimations()` either. Its host is on the page, marked, until the exit ends (at most the
  // copy's 250 ms fallback); bounded here at a second so a stray host cannot hang a walk.
  const copiesGone = new Promise<void>((resolve) => {
    const started = performance.now();
    const look = () => {
      if (!document.querySelector("[data-leaving-host]") || performance.now() - started > 1_000) {
        resolve();
      } else requestAnimationFrame(look);
    };
    look();
  });
  return Promise.all([
    copiesGone,
    ...document
      .getAnimations()
      .filter((animation) => animation.effect?.getTiming().iterations !== Infinity)
      .filter((animation) => animation.timeline === document.timeline)
      .map((animation) => animation.finished.catch(() => undefined)),
  ]);
}

/**
 * **Nothing in the canvas is still moving** (sprint 35 día 1): `motionSettled`'s twin for a frame
 * that is known only by its locator. The canvas is another document, so what moves in it — the
 * chrome's own entrances and settles — is in its own `getAnimations()`, never in the editor's.
 */
export async function frameMotionSettled(frame: FrameLocator): Promise<void> {
  await frame.locator(":root").evaluate(everythingWithAnEnd);
}

/**
 * **The canvas has arrived at `width`**, after «Ver en móvil» or «Ver en ordenador».
 *
 * The card animates its width (`ui-reflow`, 260 ms) and the page inside re-lays itself out on the
 * way across: the renderer's one-column query fires at 720 px, which is less than half-way, so a
 * walk that waits for the single column and measures has measured a page still moving — sprint 27
 * left «`ontoThePhone` waits for a column that arrives mid-transition (170 ms, 497 px)» open, and
 * this is its wait (sprint 28 día 5). Three things in one sample, because each alone is satisfied
 * too early: the card's **layout** width is `width` (`getComputedStyle`, which the scale does not
 * touch) in two consecutive frames; the card no longer carries `ui-reflow`, which the shell takes
 * off on `transitionend` of `width`; and the frame's own viewport is `width`, which is the number
 * the media query reads. Before the click's `requestAnimationFrame` the first two hold at the
 * *old* width, so the target width is what tells «not started» from «arrived».
 */
/**
 * **The zoom the canvas is drawn at, measured from outside** (ADR 0061, sprint 31 día 1).
 *
 * Since the canvas lays out at 1280 and scales, every laptop window draws it under 1 — 0.79 at a
 * 1280 window, 0.91 at 1440 — where the walks written before were at 1. So a box read inside the
 * frame is in the *page's* pixels and a mouse move is in the *screen's*, and the walks that compared
 * one with the other were comparing two units. This is the conversion: the frame's box on the
 * editor's page over its own layout width — what `zoomOf` in `Editor.tsx` reads, taken here from
 * outside so a walk does not take the editor's word for it (the sprint 27 día 7 walk's way).
 */
export function canvasZoom(page: Page): Promise<number> {
  return page.evaluate(() => {
    const frame = document.querySelector<HTMLIFrameElement>(
      '[data-testid="canvas-card"] iframe:not([aria-hidden="true"])',
    );
    const view = frame?.contentWindow;
    return frame && view && view.innerWidth > 0
      ? frame.getBoundingClientRect().width / view.innerWidth
      : 1;
  });
}

/**
 * **Lo cerca que tiene que estar una posición del cromo, en píxeles del marco** (sprint 31 día 1,
 * ADR 0061). Con el lienzo escalado, las distancias del cromo son `N / zoom` px del marco (N en
 * pantalla, ADR 0053) y un arrastre de la mano mide `recorrido / zoom`, así que las posiciones dejan
 * de ser enteras y lo que el navegador redondea (`offsetLeft`) se aparta hasta medio píxel. Un píxel
 * del marco de tolerancia es ese redondeo y nada más; fijado antes de medir.
 */
export function nearInFrame(actual: number | undefined, want: number, what: string): void {
  expect(
    Math.abs((actual ?? Number.NaN) - want),
    `${what}: ${actual} donde se esperaba ${Math.round(want * 10) / 10}`,
  ).toBeLessThanOrEqual(1);
}

export async function deviceArrived(page: Page, width: number): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate(
          (want) =>
            new Promise<string>((resolve) => {
              const card = document.querySelector<HTMLElement>('[data-testid="canvas-card"]');
              const frame = card?.querySelector<HTMLIFrameElement>("iframe");
              const read = () =>
                [
                  card ? getComputedStyle(card).width : "no card",
                  card?.classList.contains("ui-reflow") ? "moving" : "still",
                  `${frame?.contentWindow?.innerWidth ?? -1}`,
                ].join(" ");
              const first = read();
              requestAnimationFrame(() =>
                requestAnimationFrame(() => {
                  const second = read();
                  resolve(first === second ? first : `${first} → ${second}`);
                }),
              );
            }),
          width,
        ),
      { message: `el lienzo no llegó a ${width} px de ancho y se quedó quieto` },
    )
    .toBe(`${width}px still ${width}`);
}

/**
 * Waits for an `<img>` to have finished loading before anything asks it a question.
 *
 * **A flake found by running the whole file under load, 15 October 2026**, and left here rather
 * than only fixed: «la barra del editor dibuja la marca sola» read `img.complete` on the frame it
 * arrived and got `false` — then passed on its own, which is the signature of a measurement racing
 * a load rather than of a defect in the thing measured. Three assertions in that walk had the same
 * shape: `networkidle` is the page's network going quiet, which is not the same as this element
 * having decoded, and a vector the size of the lockup is decoded late enough for the difference to
 * show on a loaded machine.
 *
 * `naturalWidth > 0` as well as `complete`, because a *broken* image is also «complete»: that is
 * the distinction the walk below exists to draw, so the wait has to honour it too.
 */
export async function imageLoaded(image: Locator): Promise<void> {
  await expect
    .poll(
      () =>
        image.evaluate((el) => {
          const img = el as HTMLImageElement;
          return img.complete && img.naturalWidth > 0;
        }),
      { timeout: 10_000 },
    )
    .toBe(true);
}

/**
 * The painted text of every button in the top document, measured against the button's own box.
 *
 * Written for «el texto de un botón nunca sale del botón» (5 October 2026) and lifted to module
 * scope on sprint 21 day 1, when the phone walk became its third caller after that describe and the
 * account dialog. The reasoning stays with the describe that owns it; this is only the probe.
 */
export async function overflowing(page: Page, within = "body"): Promise<string[]> {
  return page.evaluate((scope: string) => {
    const out: string[] = [];
    const root = document.querySelector(scope);
    if (!root) return [`el ámbito "${scope}" no existe`];
    for (const el of root.querySelectorAll<HTMLElement>(
      'button, a, [role="button"], input[type="submit"]',
    )) {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      if (el.offsetParent === null && style.position !== "fixed") continue;
      // Visually-hidden helpers are outside their own box on purpose — that is the technique.
      if (style.clip !== "auto" || style.clipPath !== "none") continue;
      if ((el.textContent ?? "").trim() === "") continue;

      /**
       * **Anything that hides its overflow is skipped, and that is not a loophole.**
       *
       * A `Range` reports the text's natural rectangle even when the element clips it, so the
       * editor's own site-name button — which carries `truncate`, an unbounded business name and
       * an ellipsis — was reported as spilling 2px while showing a perfectly tidy «Taberna
       * Santo…». Text that cannot be seen outside the box is the opposite of the defect being
       * guarded against: clipping is the fix, not the fault. Checked up the ancestors, because
       * the box that clips is usually a parent.
       */
      let clipped = false;
      for (let node: HTMLElement | null = el; node; node = node.parentElement) {
        const owner = getComputedStyle(node);
        if (owner.overflowX !== "visible" || owner.overflowY !== "visible") {
          clipped = true;
          break;
        }
      }
      if (clipped) continue;

      const range = document.createRange();
      range.selectNodeContents(el);
      const text = range.getBoundingClientRect();
      if (text.width === 0 && text.height === 0) continue;
      const box = el.getBoundingClientRect();

      const spill = Math.max(
        box.top - text.top,
        text.bottom - box.bottom,
        box.left - text.left,
        text.right - box.right,
      );
      // A pixel of tolerance for subpixel text metrics; anything more is visible.
      if (spill > 1) {
        out.push(
          `"${(el.textContent ?? "").trim().slice(0, 40)}" se sale ${Math.round(spill)}px ` +
            `(caja ${Math.round(box.height)}px, texto ${Math.round(text.height)}px)`,
        );
      }
    }
    return out;
  }, within);
}

/**
 * The same measurement inside the preview frame, where the canvas chrome lives. Hoisted on sprint
 * 21 day 1 for the phone walk; its owner is «lo que el cromo del editor dibuja dentro del lienzo».
 */
/**
 * One finding. `what` is the key and `text` is the evidence: the key has to survive a change of
 * fixture copy, and the words are what makes a failure readable.
 */
export type CanvasSpill = { what: string; text: string; spill: number };

export async function spillingInsideTheCanvas(
  page: Page,
): Promise<{ examined: number; markers: string[]; found: CanvasSpill[] }> {
  return page.evaluate(() => {
    const doc = document.querySelector<HTMLIFrameElement>("iframe")?.contentDocument;
    if (!doc) return { examined: 0, markers: [], found: [] };
    const out: { what: string; text: string; spill: number }[] = [];
    // Which pieces of chrome the walk actually looked at. Without this, «examined > 0» only says
    // it found *a* button — it cannot say it reached the one the state was set up for, and a
    // walk that re-measures the same two pills in eight states would pass every assertion.
    const markers = new Set<string>();
    let examined = 0;
    for (const el of doc.querySelectorAll<HTMLElement>("button, [role='button'], .rb-pill")) {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      if ((el.textContent ?? "").trim() === "") continue;
      /**
       * **Only the element's own overflow, and that is the correction this helper needed.**
       *
       * The editor-side walk skips anything with a *clipping ancestor*, because there the box
       * that clips is usually a parent. Inside the preview that rule excludes everything: the
       * chrome injects `html, body { overflow-x: clip; }`, so every button in the document has a
       * clipping ancestor and the first version of this walk examined **nothing** while passing
       * green. Removing the fix it was written for did not fail it.
       *
       * A pill that hides its own overflow is still skipped — clipping is the fix, not the fault
       * — but nothing else gets to borrow `body`'s.
       */
      if (style.overflowX !== "visible" || style.overflowY !== "visible") continue;
      examined += 1;
      for (const name of el.classList) if (name.startsWith("rb-")) markers.add(name);

      const range = doc.createRange();
      range.selectNodeContents(el);
      const text = range.getBoundingClientRect();
      if (text.width === 0 && text.height === 0) continue;
      const box = el.getBoundingClientRect();
      const spill = Math.max(
        box.top - text.top,
        text.bottom - box.bottom,
        box.left - text.left,
        text.right - box.right,
      );
      if (spill > 1) {
        // The `rb-` class is the key, because the fixture's wording is not a contract and a
        // key built from it would go stale the first time a label is reworded.
        const marker = [...el.classList].find((name) => name.startsWith("rb-"));
        out.push({
          what: marker ?? el.tagName.toLowerCase(),
          text:
            `"${(el.textContent ?? "").trim().slice(0, 30)}" se sale ${Math.round(spill)}px ` +
            `(caja ${Math.round(box.height)}px, texto ${Math.round(text.height)}px)`,
          spill: Math.round(spill),
        });
      }
    }
    // A walk that looked at nothing is not a walk that found nothing, and the two are
    // indistinguishable from an empty array. The caller asserts on this before anything else.
    return { examined, markers: [...markers], found: out };
  });
}

export const HEADLINE_EDIT = "Reserva ya, no te quedes sin mesa";

/** Los bytes de la sesión de este navegador, para comparar antes y después de un acto. */
export async function storedSession(page: Page): Promise<string> {
  return page.evaluate(() => localStorage.getItem("retorika.session.v1") ?? "");
}

/**
 * Espera a que el autoguardado **haya escrito de verdad**, y no a que una etiqueta lo parezca.
 *
 * **El tick «Guardado en este navegador» no es señal de esta edición**, y creerlo costó una
 * ejecución de CI el 7 de octubre de 2026. La etiqueta aparece con el primer guardado de la sesión
 * —el de las cinco respuestas— y **nunca se va**, así que `toBeVisible()` la satisface al instante,
 * antes de que el autoguardado de la edición en curso haya corrido. Está amortiguado 500ms
 * (`SAVE_DEBOUNCE_MS`), y con la CPU estrangulada 20× no llega.
 *
 * Medido, en el instante exacto en que la prueba iba a recargar:
 * `tick=true sesionTieneLaEdicion=false`. La recarga cargaba entonces la sesión anterior, el texto
 * no estaba, y el historial nacía vacío — que es por qué el volcado de CI mostraba «Deshacer»
 * deshabilitado y por qué fallaban además los flujos 3 y 5, que aseveran sobre ese mismo texto.
 *
 * Dos de las cuatro llamadas peligrosas leían la sesión justo después de esperar el tick, así que
 * podían aseverar sobre bytes **anteriores** al acto y pasar por el motivo equivocado. Eso es peor
 * que fallar.
 */

/**
 * Desplaza la vista previa y dice dónde se quedó — **en el documento que sigue vivo cuando
 * responde**, no en el que lo estaba cuando se pidió el desplazamiento.
 *
 * Medido el 8 de octubre de 2026 con la CPU estrangulada 20×, después de que esta forma fallara en
 * CI: el desplazamiento **sí funciona** —`scrollY` vale el `offsetTop` de la sección en el instante
 * siguiente a `scrollIntoView`— y acto seguido el editor reemplaza `srcDoc` en el marco vivo. Mismo
 * `<iframe>`, documento nuevo, desplazamiento otra vez en cero. El reemplazo venía en vuelo de un
 * paso anterior y bajo carga aterriza después del desplazamiento en vez de antes.
 *
 * **Una marca escrita en el documento antes de desplazar es lo que lo distingue**, y es lo que lo
 * separó de un relevo amortiguado: había un solo `<iframe>`, así que no había relevo, y la marca
 * había desaparecido igualmente.
 *
 * Sustituye a `settledScroll`, que esperaba a que el desplazamiento se quedara quieto y nada más.
 * No podía ver esto, y no era culpa suya: tres fotogramas a 0 en un documento que nunca se movió
 * son indistinguibles de tres fotogramas a 0 en uno que ya terminó. Respondía «dónde está ahora»,
 * que es lo único que prometía; lo que faltaba era «y sigue siendo la misma página».
 *
 * **La espera de quietud se conserva entera, porque su motivo sigue en pie.** Medido el 7 de
 * octubre: tras fijar el desplazamiento y verlo en 480, sigue moviéndose solo unos 150ms y acaba
 * 44px más allá —
 *
 *     +5=481 +22=485 +38=494 +55=504 +71=512 +88=517 +105=520 +122=522 +138=523 +154=524
 *
 * — y no es una animación: no hay CSS que la pida en la vista previa y el producto solo tiene un
 * `scrollTo` instantáneo. La forma decelerada apunta a que el diseño se asienta mientras las
 * imágenes que el renderizador emite **sin dimensiones** cargan y cambian el alto. Sigue siendo
 * hipótesis. Una línea base tomada de un número en movimiento no es una línea base, así que se
 * esperan tres fotogramas de acuerdo con plazo, y un desplazamiento que no se asiente falla en la
 * aserción de quien llame en vez de colgarse aquí.
 */
export async function scrolledPreview(
  page: Page,
  target: { section: string } | { to: number },
): Promise<number> {
  let settled = -1;
  await expect
    .poll(
      async () => {
        settled = await page.evaluate(
          (want) =>
            new Promise<number>((done) => {
              const live = () =>
                document.querySelector<HTMLIFrameElement>("iframe")?.contentDocument;
              const doc = live();
              if (!doc?.defaultView) return done(-1);
              const stamp = Math.random();
              (doc as unknown as { __rbStamp?: number }).__rbStamp = stamp;
              if (want.section === null) doc.defaultView.scrollTo(0, want.to ?? 0);
              else doc.querySelector(`[data-section="${want.section}"]`)?.scrollIntoView();

              const deadline = performance.now() + 3_000;
              let last = Number.NaN;
              let same = 0;
              const tick = () => {
                const now = live();
                // Reemplazado por debajo: lo que desplazamos ya no existe, así que no hay nada que
                // contar. -1 hace que el `poll` lo vuelva a intentar sobre el documento nuevo.
                if (!now || (now as unknown as { __rbStamp?: number }).__rbStamp !== stamp) {
                  return done(-1);
                }
                const y = Math.round(now.defaultView?.scrollY ?? -1);
                same = y === last ? same + 1 : 0;
                last = y;
                if (same >= 3 || performance.now() > deadline) return done(y);
                requestAnimationFrame(tick);
              };
              requestAnimationFrame(tick);
            }),
          "section" in target
            ? { section: target.section, to: null }
            : { section: null, to: target.to },
        );
        return settled;
      },
      {
        timeout: 20_000,
        message:
          "la vista previa nunca se quedó quieta sobre un documento que siguiera vivo: se reemplazó en cada intento",
      },
    )
    .toBeGreaterThanOrEqual(0);
  return settled;
}

export async function sessionHolds(
  page: Page,
  holds: (raw: string) => boolean,
  what: string,
): Promise<void> {
  await expect
    .poll(async () => holds(await storedSession(page)), {
      message: `la sesión guardada nunca ${what}`,
    })
    .toBe(true);
}

/**
 * Just enough of a ZIP reader to pull one file's raw bytes back out by name. Mirrors
 * `apps/editor/test/download.test.ts`'s `extractFile` (which decodes straight to a string,
 * sufficient there because it only ever reads `index.html`); this one keeps the bytes, because
 * what "opens without a server" needs is a real file written to disk, not a string in memory.
 * Not an independent validator of the ZIP format — that is `packages/publisher/test/zip.test.ts`'s
 * job. Walks the central directory from the end, the same as unzip does.
 */
/**
 * Every entry of the ZIP written to disk, the way an owner unzips it.
 *
 * **Replaced writing `index.html` alone, in five flows, on 1 October 2026.** That was enough while a
 * page's only companions were images it named with a `src`; from the day a stylesheet names a font file
 * it is not, and the five flows started reporting failed requests for faces that were in the ZIP and not
 * on the disk. Extracting everything is both the stronger check and the more faithful imitation: the
 * `requestfailed` assertions below now cover the whole download rather than one file of it.
 */
export function extractAll(zip: Uint8Array, dir: string): string[] {
  const entries = listZipEntries(zip);
  for (const entry of entries) {
    const target = join(dir, entry);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, extractFileBytes(zip, entry));
  }
  return entries;
}

export function extractFileBytes(bytes: Uint8Array, path: string): Uint8Array {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocd = bytes.length - 22;
  const count = view.getUint16(eocd + 10, true);
  const decoder = new TextDecoder();
  let at = view.getUint32(eocd + 16, true);
  for (let i = 0; i < count; i += 1) {
    const method = view.getUint16(at + 10, true);
    const compressedSize = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const extraLength = view.getUint16(at + 30, true);
    const commentLength = view.getUint16(at + 32, true);
    const localOffset = view.getUint32(at + 42, true);
    const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength));
    if (name === path) {
      const localNameLength = view.getUint16(localOffset + 26, true);
      const localExtraLength = view.getUint16(localOffset + 28, true);
      const dataStart = localOffset + 30 + localNameLength + localExtraLength;
      const raw = bytes.subarray(dataStart, dataStart + compressedSize);
      return method === 8 ? new Uint8Array(inflateRawSync(raw)) : new Uint8Array(raw);
    }
    at += 46 + nameLength + extraLength + commentLength;
  }
  throw new Error(`"${path}" not found in the ZIP`);
}

/**
 * Every path the ZIP's central directory names, so a multi-page test can assert the whole bundle
 * — `index.html`, every converted page's own file, `robots.txt` and nothing else — rather than
 * only the one file it happens to open. Walks the same directory `extractFileBytes` does, kept
 * separate rather than shared: one reads a name, this one lists them, and tying the two together
 * would make either harder to read for no line saved.
 */
export function listZipEntries(bytes: Uint8Array): string[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocd = bytes.length - 22;
  const count = view.getUint16(eocd + 10, true);
  const decoder = new TextDecoder();
  let at = view.getUint32(eocd + 16, true);
  const names: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const nameLength = view.getUint16(at + 28, true);
    const extraLength = view.getUint16(at + 30, true);
    const commentLength = view.getUint16(at + 32, true);
    names.push(decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength)));
    at += 46 + nameLength + extraLength + commentLength;
  }
  return names;
}

/**
 * Sprint 10 day 7 — the complete walk, and the first e2e for marks at all.
 *
 * Days 3-6 each have their own proof in isolation: the schema's offset arithmetic, the renderer's
 * run-by-run escaping, the toolbar's two buttons, the 320px measurement. None of them is exercised
 * through a real `contentEditable`, a real blur-commit, a real debounced autosave and a real
 * download — which is exactly the seam sprint 9 day 7's walk existed to prove for the style system,
 * and the one no unit test can stand in for here either.
 *
 * **One correction to the plan this sprint was approved on.** The plan said the overflow check
 * would mean a download that "no se pueda" — cannot happen. Day 6 decided the opposite on purpose:
 * overflow *warns*, the same as the photo marker, because the owner can see it in the mobile
 * preview and the commonest cause is a word they typed themselves. This walk follows what was
 * actually built rather than the plan's older wording — it shows the warning, lets a cautious owner
 * back out of it, and downloads once the size is fixed.
 *
 * **And one addition beyond the plan's own words.** Rather than re-opening the hand-written
 * `xss-attempt` fixture — already proven green and untouched on day 4, at the unit level and now in
 * a real browser — this walk types a `<script>` tag into a live, marked, edited field and lets the
 * whole pipeline carry it to a downloaded, double-clicked page. That is a stronger claim than
 * replaying a fixture: it is the one sentence ADR 0024 built this feature on, satisfied by an
 * owner's actual keystrokes rather than by a document nobody but a test ever writes.
 */
/**
 * Clicks a text in the canvas and waits until the click demonstrably took.
 *
 * **Visible is not ready, and that is what made CI fail on 5 October 2026.** The sprint-7 walk
 * inserted a gallery, waited for `[data-preset="gallery"]` to be visible, clicked its caption and
 * typed — and in CI the typing went nowhere, so the assertion saw the catalog's placeholder where
 * «Primera foto» should have been. Measured afterwards: `wireEditing` is what makes anything
 * `contenteditable`, it runs after React commits the freshly inserted section, and the caption
 * spends **14 milliseconds visible and not yet editable**. A click inside that window is lost.
 *
 * Fourteen milliseconds is not reachable by a person — they have to move a mouse to a section they
 * just inserted — so this is a test that trusted the wrong signal rather than a defect in the
 * product. Playwright clicks in zero.
 *
 * Two waits, each for its own reason: the attribute proves the element is interactive, and the
 * toolbar proves the click actually selected it. The second is the idiom this file already uses
 * where it waits for `.rb-toolbar` after clicking an `h3`.
 */
/**
 * Into writing: **two clicks**, because a text is chosen before it is written in (ADR 0047).
 *
 * The first click chooses — solid outline, the hint in the section's corner, the floating bar — and
 * the second turns `contentEditable` on and puts the caret in. Asserted at each step rather than
 * clicked twice and hoped: the whole point of the two states is that they are distinguishable, and
 * a helper that just double-clicked would pass over a canvas where the first click did nothing.
 */
/**
 * Every placed element of a section, from the inline style the renderer wrote.
 *
 * Shared by the two days that read placements — the drag and its keyboard — because a second copy
 * would be a second parser of `grid-column` to keep level with the first.
 *
 * **In the fine grid's units** (ADR 0050, sprint 25 día 1): a free section's inline `grid-column`
 * is a CSS track, gutters included, and `fineColumnOf`/`fineSpanOf` from the schema take the
 * gutters back out — the same functions the renderer used to put them in, so this parser cannot
 * disagree with the emitter about where a gutter is. A section the catalog draws has no
 * placements of its own to read, so everything this returns is in units of ninety-six.
 */
export interface Placed {
  id: string;
  column: number;
  columnSpan: number;
  row: number;
  rowSpan: number;
}

export function placedIn(frame: FrameLocator, sectionId: string): Promise<Placed[]> {
  return frame
    .locator(`[data-section="${sectionId}"] > [data-id]`)
    .evaluateAll((nodes) =>
      nodes.map((node) => {
        const el = node as HTMLElement;
        const read = (value: string): [number, number] => {
          const [start, span] = value.split("/");
          return [
            Number.parseInt(start ?? "1", 10),
            Number.parseInt((span ?? "span 1").replace("span", "").trim(), 10),
          ];
        };
        const [track, trackSpan] = read(el.style.gridColumn || "1/span 1");
        const [row, rowSpan] = read(el.style.gridRow || "1/span 1");
        return { id: el.dataset["id"] ?? "", track, trackSpan, row, rowSpan };
      }),
    )
    .then((placed) =>
      placed.map(({ track, trackSpan, ...rest }) => ({
        ...rest,
        column: fineColumnOf(track),
        columnSpan: fineSpanOf(track, trackSpan),
      })),
    );
}

/**
 * One catalog column's step — eight units and the gutter after them — **as it is drawn on screen**:
 * measured from the section's own resolved tracks rather than computed from `column-gap`, which a
 * free section no longer has (its gutters are tracks of their own, ADR 0050), and multiplied by the
 * canvas zoom.
 *
 * **On screen, because every caller hands it to a pointer or a finger** (sprint 31 día 1). Until
 * ADR 0061 these walks ran at zoom 1 and a track's pixels were the screen's; with the canvas laid
 * out at 1280 and drawn at 0.9125 in a 1440 window, a hand that travelled one column of the frame
 * landed three units past it.
 */
export function columnStepOf(frame: FrameLocator, sectionId: string): Promise<number> {
  return frame.locator(`[data-section="${sectionId}"]`).evaluate((node, tracksInFineGrid) => {
    const style = getComputedStyle(node as HTMLElement);
    const tracks = style.gridTemplateColumns.split(" ").map((entry) => Number.parseFloat(entry));
    const view = node.ownerDocument.defaultView as Window;
    const host = view.frameElement as HTMLElement | null;
    const zoom =
      host && view.innerWidth > 0 ? host.getBoundingClientRect().width / view.innerWidth : 1;
    if (tracks.length === tracksInFineGrid) {
      // Eight units and the gutter: the first nine tracks.
      return tracks.slice(0, 9).reduce((total, width) => total + width, 0) * zoom;
    }
    return ((tracks[0] ?? 0) + (Number.parseFloat(style.columnGap) || 0)) * zoom;
  }, FINE_TRACKS);
}

export async function clickToEdit(frame: FrameLocator, target: Locator): Promise<void> {
  await expect(target).toHaveAttribute("data-rb-text", "1");
  await target.click();
  await expect(target).toHaveClass(/rb-chosen/);
  await writing(target);
  await frame.locator(".rb-toolbar").waitFor();
}

/**
 * Click until the text is being written in — **once if it was already chosen, twice if not**.
 *
 * **Not «click twice», which is the mistake this replaces.** A text that was chosen before the
 * gesture starts goes to writing on the first click, so a blind second click lands *inside* an
 * editable text and does what a click there does: it puts the caret where the pointer is, undoing
 * the select-all that makes «escribir lo sustituye» true. Measured as a heading reading
 * `UNODOSTCUATRORESCINCO` after five edits that each should have replaced it — a text stays chosen
 * after a commit, so every pass of that loop but the first began already chosen.
 */
export async function writing(target: Locator): Promise<void> {
  if ((await target.getAttribute("contenteditable")) !== "true") await target.click();
  await expect(target).toHaveAttribute("contenteditable", "true");
}

/**
 * Into writing, without caring whether a floating bar exists for this role (ADR 0047).
 *
 * `clickToEdit` above is the same two clicks plus the bar; this is for the walks that only want to
 * type — a role with no toolbar, or a step where the bar is not what is being measured.
 */
export async function intoWriting(target: Locator): Promise<void> {
  await target.click();
  await writing(target);
}

/**
 * The line under the canvas that tells an owner how to change a text — and the walks' own way of
 * clicking **off** a text to commit it.
 *
 * One helper because sixteen walks clicked it by its words, and those words changed the day a text
 * started needing two clicks (ADR 0047). A locator by a sentence is a locator that breaks when the
 * sentence is corrected; this way the correction lands in one place.
 */
export function editHint(page: Page): Locator {
  // The help line (ADR 0071): the sentence lives there, and the row is what a walk presses to
  // leave a text — whatever the line happens to be saying at that moment.
  return page.getByTestId("help-line");
}

export async function selectWord(locator: Locator, word: string): Promise<void> {
  const found = await locator.evaluate((el, w) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node: Text | null;
    // biome-ignore lint/suspicious/noAssignInExpressions: the idiomatic shape of a TreeWalker loop
    while ((node = walker.nextNode() as Text | null)) {
      const index = node.textContent?.indexOf(w) ?? -1;
      if (index < 0) continue;
      const range = document.createRange();
      range.setStart(node, index);
      range.setEnd(node, index + w.length);
      const selection = el.ownerDocument.defaultView?.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      return true;
    }
    return false;
  }, word);
  if (!found) throw new Error(`selectWord: "${word}" not found in ${await locator.innerHTML()}`);
}

/**
 * A collapsed caret at the very start or the very end of the **first occurrence** of `word` inside
 * `locator` — placed this precisely because ADR 0027 §3's asymmetry is about exactly that
 * boundary, not about the word in general.
 *
 * Searches by substring rather than requiring a node whose entire content equals `word`, because
 * after the first mark grows (ADR 0027 §3's own "continúa" row) the run's text node is no longer
 * "beber" alone — it is "beber <script>bad()</script>", with "beber" now only a prefix of it. A
 * helper that only matched a lone, exact node would stop working the moment the feature it tests
 * did what it was supposed to.
 */
export async function caretAt(
  locator: Locator,
  word: string,
  edge: "start" | "end",
): Promise<void> {
  const found = await locator.evaluate(
    (el, { w, e }) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let node: Text | null;
      // biome-ignore lint/suspicious/noAssignInExpressions: the idiomatic shape of a TreeWalker loop
      while ((node = walker.nextNode() as Text | null)) {
        const index = node.textContent?.indexOf(w) ?? -1;
        if (index < 0) continue;
        const offset = e === "start" ? index : index + w.length;
        const range = document.createRange();
        range.setStart(node, offset);
        range.collapse(true);
        const selection = el.ownerDocument.defaultView?.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
        return true;
      }
      return false;
    },
    { w: word, e: edge },
  );
  if (!found) {
    throw new Error(`caretAt: "${word}" not found in ${await locator.innerHTML()}`);
  }
}

/**
 * The intermittent failure, found and closed — and the reason it is here rather than in a comment:
 * **it was never a test defect.**
 *
 * The backlog recorded four `e2e` failures across 2 October, five distinct victim tests, every one an
 * interaction with the inside of the preview frame that did not take effect, and «no mechanism». The
 * mechanism, measured:
 *
 * | Moment | When |
 * |---|---|
 * | `[data-section]` queryable, `readyState: "interactive"` | **0.2 ms** |
 * | the chrome attached, on the frame's `load` | **64.9 ms** |
 *
 * The preview is fully drawn and completely inert for the whole of that window, because `load` waits
 * for the eight `fonts/*.woff2` requests a `srcDoc` iframe resolves against the editor's own origin
 * and nothing answers. A click inside it is **lost**, not delayed — nothing selects, so the action
 * cluster is never drawn, which is the thirty-second timeout CI kept printing. A loaded runner makes
 * the window wider, which is the correlation the backlog could not account for.
 */
/**
 * The editor's probe (`apps/editor/src/editor/probe.ts`), switched on for one context, and what a
 * walk reads back when a press it made produced nothing — sprint 18 day 5.
 *
 * Four occurrences of the same family since sprint 7, three walks, one block, never in isolation,
 * and since 12 October 2026 one on CI. Every diagnosis so far was reasoned from outside the frame
 * and two were retracted. These helpers put the editor's own account into the failure message —
 * which document was wired when, by which path, which document the press was handled in and which
 * one the assertion looked at — so the next red says what happened instead of inviting a guess.
 *
 * **The assertions do not change.** `probeOn` only sets a flag the probe reads; `probeReport` is
 * read on failure and appended to the message. A green run costs one property read per record.
 */
export async function probeOn(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    (window as unknown as { __rbProbe?: boolean }).__rbProbe = true;
  });
}

/** What the canvas looks like from the editor's window, at this instant. */
export function canvasSnapshot(page: Page, sectionId: string) {
  return page.evaluate((id) => {
    const live = document.querySelector<HTMLIFrameElement>("iframe");
    const doc = live?.contentDocument;
    const section = doc?.querySelector<HTMLElement>(`[data-section="${id}"]`);
    const box = section?.getBoundingClientRect();
    const frameBox = live?.getBoundingClientRect();
    // The point Playwright clicks: the section's centre, translated into the editor's coordinates.
    const point =
      box && frameBox
        ? {
            x: frameBox.left + box.left + box.width / 2,
            y: frameBox.top + box.top + box.height / 2,
          }
        : null;
    const hit = point ? document.elementFromPoint(point.x, point.y) : null;
    const hitInFrame =
      point && doc
        ? doc.elementFromPoint(
            box?.left ?? 0 + (box?.width ?? 0) / 2,
            box?.top ?? 0 + (box?.height ?? 0) / 2,
          )
        : null;
    return {
      readyState: doc?.readyState ?? "no document",
      wired: doc?.documentElement.dataset["rbWired"] ?? null,
      serial: doc?.documentElement.dataset["rbSerial"] ?? null,
      frames: document.querySelectorAll("iframe").length,
      hitInEditor: hit ? `${hit.tagName}${hit === live ? " (the canvas)" : ""}` : null,
      hitInFrame: hitInFrame
        ? `${hitInFrame.tagName} in ${hitInFrame.closest("[data-section]")?.getAttribute("data-section") ?? "-"}`
        : null,
      selected: [...(doc?.querySelectorAll(".rb-selected") ?? [])].map((n) =>
        n.getAttribute("data-section"),
      ),
      actionsIn: [...(doc?.querySelectorAll(".rb-actions") ?? [])].map((n) =>
        n.closest("[data-section]")?.getAttribute("data-section"),
      ),
      imagesComplete: [...(doc?.images ?? [])].map((img) => img.complete),
      sections: doc?.querySelectorAll("[data-section]").length ?? 0,
    };
  }, sectionId);
}

/** Everything the probe recorded, as one line per event, oldest first. */
export async function probeReport(page: Page): Promise<string> {
  const events = await page.evaluate(
    () =>
      (window as unknown as { __rb?: { at: number; kind: string; data: unknown }[] }).__rb ?? [],
  );
  return events
    .map((event) => `${event.at.toFixed(1)}ms ${event.kind} ${JSON.stringify(event.data)}`)
    .join("\n");
}

/**
 * Run `check`, and if it throws, rethrow with the editor's account appended: the snapshot taken
 * at the press, one taken now, and the probe's events. Reads nothing on the green path.
 */
export async function withProbeOnFailure<T>(
  page: Page,
  sectionId: string,
  before: Awaited<ReturnType<typeof canvasSnapshot>> | null,
  check: () => Promise<T>,
): Promise<T> {
  try {
    return await check();
  } catch (error) {
    const after = await canvasSnapshot(page, sectionId).catch(() => null);
    const events = await probeReport(page).catch(() => "(probe unreadable)");
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `${message}\n\n--- at the press ---\n${JSON.stringify(before)}\n--- now ---\n${JSON.stringify(after)}\n--- the editor's account ---\n${events}`,
    );
  }
}

/**
 * What has focus in the **editor's own** document, described by shape.
 *
 * The counterpart of `focus`, which reads the preview frame. A keyboard-only walk has to know
 * where it is in both documents, and the two are read differently because they are two documents —
 * which is the whole subject of sprint 17 day 5.
 */
export function here(page: Page): Promise<{
  tag: string;
  type: string;
  id: string;
  name: string;
  label: string;
  value: string;
  checked: boolean;
  text: string;
  near: string;
}> {
  return page.evaluate(() => {
    const at = document.activeElement as HTMLInputElement | null;
    const clean = (value: string | null | undefined) =>
      (value ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
    return {
      tag: at?.tagName ?? "none",
      type: at?.getAttribute?.("type") ?? "",
      id: at?.id ?? "",
      name: at?.getAttribute?.("name") ?? "",
      label: at?.getAttribute?.("aria-label") ?? "",
      value: at?.value ?? "",
      checked: at?.checked === true,
      text: clean(at?.textContent),
      /*
       * **The wrapping `<label>`'s text**, which is the only place some controls carry their name.
       * `CheckboxCard` and `ChoiceCard` are a `<label>` around a visually hidden `<input>` and a
       * `<span>` with the words, so a focused checkbox reads as `value: "on"` and nothing else —
       * which is exactly what the first version of this walk found itself standing on when it said
       * «Tab never reached the Comidas service». The name is there; it is one node up.
       */
      near: clean(at?.closest?.("label")?.textContent),
    };
  });
}

/**
 * Press Tab until the focused element in the editor's own document satisfies `want`.
 *
 * Bounded and loud: a keyboard walk that silently never arrives would assert the next thing against
 * whatever it happened to be standing on, so the failure names what it was looking for and what it
 * ended up on instead.
 */
export async function tabUntil(
  page: Page,
  want: (at: Awaited<ReturnType<typeof here>>) => boolean,
  what: string,
  limit = 80,
): Promise<void> {
  for (let press = 0; press < limit; press += 1) {
    if (want(await here(page))) return;
    await page.keyboard.press("Tab");
  }
  const at = await here(page);
  throw new Error(
    `Tab never reached ${what} in ${limit} presses; it ended on ${JSON.stringify(at)}`,
  );
}

/** Move within a radio group with the arrows until the checked one is the wanted value. */
export async function arrowToRadio(page: Page, group: string, value: string): Promise<void> {
  await tabUntil(page, (at) => at.tag === "INPUT" && at.name === group, `the «${group}» radios`);
  for (let press = 0; press < 24; press += 1) {
    const at = await here(page);
    if (at.value === value && at.checked) return;
    await page.keyboard.press("ArrowDown");
  }
  throw new Error(`the arrows never reached «${value}» in the «${group}» radios`);
}

/**
 * Sprint 19 day 4 — «una página por ficha», reached through the interface for the first time
 * (ADR 0040 §6, §9). The schema holds it since day 2 and the publisher draws it since day 3; this
 * is the panel that makes it, the tab that shows it, the selector that says which ficha the canvas
 * draws, and the two counts the «Páginas» panel keeps apart — pages stored against files written,
 * which David asked for by name when approving the sprint.
 */
/** The sprint-14 journey, one step further: a generated restaurant, the tools on, and «Qué hago»'s
 * three cards made into a list — which is the state a page per entry is offered in. */
export async function withToolsAndList(page: Page): Promise<FrameLocator> {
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
  await frame.locator('[data-section="sec-cover"]').waitFor();
  await waitForBankPhoto(frame);
  await afterTheEdit(page, async () => {
    await page.getByRole("switch", { name: "Herramientas de diseño" }).click();
    await page.getByRole("button", { name: "Sí, enciéndelas" }).click();
  });
  await page.getByRole("button", { name: "Listas", exact: true }).click();
  await page
    .getByRole("button", { name: /Hacer una lista con las tarjetas de «Qué hago»/ })
    .first()
    .click();
  await expect(page.getByText("· 3 fichas")).toBeVisible();
  return frame;
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** The open document's header, rewritten in this browser's session, and the editor reloaded on it:
 * what the «Dónde va» cards write, written by another door so a walk can start from a placed menu.
 * Here since sprint 33 día 3, which places the menus too; sprint 31 día 4 wrote it for its own. */
export async function placeMenus(page: Page, header: Record<string, unknown>): Promise<void> {
  // **A session with a document open**, and not the «Guardado» label: the label is up from the
  // cards' own save, whose session has `openIndex: null` (the trap `storedSession` describes). CI
  // read that session twice on sprint 33 día 5 and found no open document to place the menus in.
  await sessionHolds(
    page,
    (raw) => {
      const session = JSON.parse(raw || "{}") as {
        openIndex?: number | null;
        documents?: unknown[];
      };
      return (
        typeof session.openIndex === "number" &&
        session.documents?.[session.openIndex] !== undefined
      );
    },
    "guardó un documento abierto",
  );
  await page.evaluate((patch) => {
    const raw = localStorage.getItem("retorika.session.v1");
    if (!raw) throw new Error("no session to place the menus in");
    const session = JSON.parse(raw) as {
      openIndex: number;
      documents: { header?: Record<string, unknown> }[];
    };
    const doc = session.documents[session.openIndex];
    if (!doc) throw new Error("no open document");
    doc.header = { ...(doc.header ?? {}), ...patch };
    localStorage.setItem("retorika.session.v1", JSON.stringify(session));
  }, header);
  await page.reload({ waitUntil: "networkidle" });
  await page.frameLocator(PREVIEW).first().locator('[data-section="sec-cover"]').waitFor();
}

/**
 * **Sprint 33 día 5 — el arrastre completo** (ADR 0066). Los casos que el día 4 dejó para medir uno a
 * uno, cada uno en su caminata y todas con `page.mouse` (o el dedo por CDP) en la caja dibujada: el
 * apilado, la barra sin nada, «Ir a…» y la fila, el zoom bajo 1 con el panel, el dedo, la vista de
 * móvil y la ventana bajo el suelo de legibilidad. Cada una sobre una web con dos páginas convertidas
 * — «Qué ponemos» y la galería — para que el menú de páginas tenga un hueco entre entradas, y con los
 * menús colocados por la sesión (`placeMenus`), la otra puerta de lo que escriben las tarjetas.
 */
/**
 * The drag walks' helpers, shared by sprint 33 día 5's and sprint 34 día 5's (where «Menú» became a
 * grip): the site with two pages made of sections and the menus placed; where the session says a menu
 * is; the frame on the screen; a point in a box; the row's ground; and the carry itself.
 */
/** The canvas with two pages made of sections, the menus placed, the page at its top. */
export async function placedSite(
  page: Page,
  header: Record<string, unknown>,
): Promise<FrameLocator> {
  await intoTheCanvas(page);
  const frame = page.frameLocator(PREVIEW).first();
  for (const id of ["sec-services", "sec-gallery"]) {
    await frame.locator(`[data-section="${id}"]`).click();
    await toNewPage(frame, id);
  }
  await expect(frame.locator('.rb-nav-wide nav[data-part="pagesLinks"] a')).toHaveCount(2);
  // The open document with its three pages, and not merely three slugs: the session the cards
  // saved holds three proposals and no open one (`openIndex: null`), and CI read it once before
  // the conversions had been written — `placeMenus` then found no open document.
  await sessionHolds(
    page,
    (raw) => {
      const session = JSON.parse(raw || "{}") as {
        openIndex?: number | null;
        documents?: { pages?: unknown[] }[];
      };
      const open =
        typeof session.openIndex === "number" ? session.documents?.[session.openIndex] : undefined;
      return open?.pages?.length === 3;
    },
    "guardó las dos páginas en el documento abierto",
  );
  if (Object.keys(header).length > 0) await placeMenus(page, header);
  // The reload settles the card before anything is measured on it.
  await deviceArrived(page, DESKTOP_LAYOUT_WIDTH);
  await frame.locator("body").evaluate(() => window.scrollTo(0, 0));
  return frame;
}

/** Where the session says a menu is, once the autosave has written. */
export const positionOf = (page: Page, menu: "pages" | "sections") =>
  page.evaluate((menu) => {
    const raw = localStorage.getItem("retorika.session.v1") ?? "";
    if (raw === "") return "unsaved";
    const session = JSON.parse(raw) as {
      openIndex: number;
      documents: { header?: Record<string, { position?: string } | undefined> }[];
    };
    return session.documents[session.openIndex]?.header?.[menu]?.position ?? "bar";
  }, menu);

/** The frame on the screen: its box and its zoom, read now (a panel changes both). */
export async function frameOnScreen(page: Page) {
  const card = await page.locator('[data-testid="canvas-card"] iframe').boundingBox();
  if (!card) throw new Error("no canvas");
  const zoom = await canvasZoom(page);
  return {
    zoom,
    at: (x: number, y: number) => ({ x: card.x + x * zoom, y: card.y + y * zoom }),
  };
}

/** A point on the screen of an element's box, at fractions of it. */
export async function pointIn(locator: Locator, fx = 0.5, fy = 0.5) {
  // A box read while its owner arrives or settles is a point the hand presses beside it.
  await motionSettled(locator.page());
  const box = await locator.boundingBox();
  if (!box) throw new Error("not drawn, so it cannot be held");
  return { x: box.x + box.width * fx, y: box.y + box.height * fy };
}

/** The row's own ground: the wider of the two free ends of its line — the owner's alignment
 * (here the generated site's, at the end) decides which side its entries leave free. */
export async function rowGround(frame: FrameLocator) {
  const row = frame.locator("header nav.rb-nav-row");
  const first = await row.locator("a").first().boundingBox();
  const last = await row.locator("a").last().boundingBox();
  const box = await row.boundingBox();
  if (!first || !last || !box) throw new Error("the row is not drawn");
  const left = first.x - box.x;
  const right = box.x + box.width - (last.x + last.width);
  expect(Math.max(left, right), "the row has no ground").toBeGreaterThan(40);
  return left > right
    ? { x: box.x + left / 2, y: first.y + first.height / 2 }
    : { x: (last.x + last.width + box.x + box.width) / 2, y: last.y + last.height / 2 };
}

/** The cursor the editor has put on an element, which is all the notice there is of an edge. */
export function cursorOn(target: Locator): Promise<string> {
  return target.evaluate((node) => getComputedStyle(node as HTMLElement).cursor);
}

/** Pull from a point, in steps, and let go — an edge or a corner of the chosen element's box.
 * Shared by the sprint 25 día 4 walks and sprint 41's since día 2, when the corner's meaning changed. */
export async function pull(page: Page, from: Point, dx: number, dy: number): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 10 });
  await page.mouse.up();
}

/** Press, cross the threshold, travel to `to` and, unless told otherwise, let go. */
export async function carry(page: Page, from: Point, to: Point, release = true): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 6, from.y, { steps: 2 });
  await page.mouse.move(to.x, to.y, { steps: 12 });
  if (release) await page.mouse.up();
}

/**
 * **Sprint 37 día 2 — el raíl tiene dos formas** (ADR 0072). The rail fixed on the left, as it always
 * was and still is by default, or a radial menu chosen by the owner in this browser: a strip 56 px
 * wide whose hub is the tool that is open, ringed by one dot per tool, and that fans the rail's tools
 * out to its right when the pointer rests on it. David's rules, each walked here: the hub never
 * disappears; closed, the fan leaves not one pixel over the canvas; the fan opens on intent (100 ms of
 * a pointer at rest), not on a pointer crossing the edge; it gives 150 ms of grace to cross from the
 * hub to a pill; and every panel is still reachable, beside the canvas, as the fixed rail opens it.
 * Nothing moves yet (día 5): the fan appears and goes.
 */
/** The radial rail's walks share these (sprint 37 días 2 and 3, ADR 0072). */
export const RAIL_HUB = '[data-testid="rail-hub"]';
export const RAIL_FAN = '[data-testid="rail-fan"]';
/** The six tools of the rail, in its order — read from the module both layouts read (sprint 39 día 2,
 * when «Fotos» moved up), never copied: a copied order agrees with a wrong rail. */
export const SIX_TOOLS: string[] = [...RAIL_ORDER];

/** Into the editor with the radial menu already chosen in this browser. */
export async function intoTheRadialEditor(page: Page): Promise<void> {
  await page.goto(QUESTIONNAIRE_URL, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.setItem("retorika.rail.v1", "radial"));
  await intoTheCanvas(page);
  await expect(page.locator('nav[data-rail-layout="radial"]')).toHaveCount(1);
}

/** The hub's disc centre, on screen: where a hand rests to open the fan. */
export async function hubCentre(page: Page): Promise<{ x: number; y: number }> {
  const box = await page.locator(RAIL_HUB).boundingBox();
  if (!box) throw new Error("the hub is not drawn");
  return { x: box.x + box.width / 2, y: box.y + HUB_DISC / 2 };
}

/**
 * **The window has finished changing under the walk**: the card fits its area and the hub is where
 * it will stay, read in two consecutive frames. A new window size reaches the card through the
 * shell's `ResizeObserver` a frame later, which no animation reports — measured at 768, the frame
 * was read at −104 px, laid out for the room the window had a moment before.
 */
export async function screenStill(page: Page): Promise<void> {
  await motionSettled(page);
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            new Promise<boolean>((resolve) => {
              const read = () => {
                const card = document
                  .querySelector('[data-testid="canvas-card"]')
                  ?.getBoundingClientRect();
                const area = document
                  .querySelector('[data-testid="canvas-area"]')
                  ?.getBoundingClientRect();
                const hub = document
                  .querySelector('[data-testid="rail-hub"]')
                  ?.getBoundingClientRect();
                const fits =
                  !!card &&
                  !!area &&
                  card.left >= area.left - 0.5 &&
                  card.right <= area.right + 0.5 &&
                  card.top >= area.top - 0.5;
                return `${fits} ${card?.left} ${card?.width} ${hub?.top}`;
              };
              const first = read();
              requestAnimationFrame(() =>
                requestAnimationFrame(() => resolve(first.startsWith("true") && first === read())),
              );
            }),
        ),
      { message: "the card never settled into its area" },
    )
    .toBe(true);
}

/** Rest the pointer on the hub until the fan is open. */
export async function openByResting(page: Page): Promise<void> {
  await screenStill(page);
  const at = await hubCentre(page);
  await page.mouse.move(at.x, at.y);
  await expect(page.locator(RAIL_FAN)).toHaveCount(1);
}

/**
 * **Rest on the hub and reach the tools** (sprint 37 día 4). With «Secciones» as the hub the fan opens
 * on the page's sections (ADR 0073), and «Herramientas», its last pill, turns it to the tools.
 */
export async function openTools(page: Page): Promise<void> {
  await openByResting(page);
  if ((await page.locator(RAIL_FAN).getAttribute("data-ring")) === "sections") {
    await pressSpoke(page, TOOLS_SPOKE);
    await expect(page.locator(RAIL_FAN)).toHaveAttribute("data-ring", "tools");
  }
}

/** Press a pill where it is drawn (`page.mouse`, never `locator.click()`, which scrolls). */
export async function pressSpoke(page: Page, id: string): Promise<void> {
  const box = await page.locator(`${RAIL_FAN} [data-spoke="${id}"]`).boundingBox();
  if (!box) throw new Error(`the pill «${id}» is not drawn`);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}
