import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CHROME_SCALE, LINE_CHROME, LINE_STEP } from "../src/editor/chromeScale.ts";

/**
 * The chrome has a scale, and it is the only one.
 *
 * **What this guards against is not ugliness, it is drift.** Nobody ever decided the editor should
 * use thirteen corner radii; it arrived one component at a time, each picking a number that looked
 * right on its own screen — 6, 7, 8, 9, 10, 11, 12, 13, 14, 16 and `full`, seven of them inside a
 * nine-pixel span. Six shadows arrived the same way, each individually tuned, none related to
 * another. That is what «años 2000» turned out to mean when it was measured.
 *
 * So the test is not «is this pretty». It is: the scale is declared in one place, and the chrome
 * reaches for it instead of inventing a new value. The second half is what stops the thirteen from
 * growing back one sprint at a time.
 *
 * Asserted on the stylesheet and the source text, the way `test/scrollbar.test.ts` is: these are
 * facts about what ships, and the browser cannot be asked whether a number was *chosen* or merely
 * typed.
 */

const EDITOR = join(import.meta.dirname, "..", "src");
const CSS = readFileSync(join(EDITOR, "app", "globals.css"), "utf8");
const DECLARATIONS = CSS.replace(/\/\*[\s\S]*?\*\//g, "");

/** The chrome, and only the chrome. `questionnaire/ui.tsx` is a transcription of approved mockups
 * with its own inline styles and is not part of this scale — ADR 0015's shell carve-out is about
 * the editor's own furniture, not the five questions. */
const CHROME = [
  "editor/EditorShell.tsx",
  "editor/panelKit.tsx",
  "questionnaire/StylePanel.tsx",
  "questionnaire/PagesPanel.tsx",
  "questionnaire/PhotosPanel.tsx",
  "questionnaire/CollectionsPanel.tsx",
  "questionnaire/DesignPanel.tsx",
  "questionnaire/SharePanel.tsx",
  // The eighth rail panel (ADR 0057, sprint 30 día 3): under the scale from the day it exists.
  "questionnaire/MenuPanel.tsx",
].map((f) => readFileSync(join(EDITOR, f), "utf8"));

/**
 * **A ratchet, not an amnesty.** Every hand-typed radius still in the chrome, named, so a new one
 * cannot be added quietly — the list is matched exactly, so an addition fails just as a removal
 * does. It shrinks as the surfaces are converted and this test is what forces that to be noticed.
 *
 * | value | what wears it | when it goes |
 * |---|---|---|
 * | ~~`rounded-[9px]` ×3~~ | ~~page tabs, «Guardar en mi cuenta», «Descargar»~~ | **gone, day 2** |
 * | ~~`rounded-[11px]`, `rounded-[9px]`, `rounded-[7px]`, `rounded-[6px]`~~ | ~~the six panels~~ | **gone, day 3** |
 * | `rounded-[9px]` ×1, `rounded-[6px]` ×2 | **the device toggle** | **never** |
 *
 * `CHROME` grew on day 3 from one file to eight, which is what turned those four panel radii up —
 * they had been sitting outside the guard's reach the whole time it was passing.
 *
 * The device toggle is the only entry left and it is permanent, not a lapse: direction excluded it
 * from this work by name — «el cliente dijo que le encanta cómo transiciona de vista pc a vista
 * móvil» — so its shape stays exactly as it is, and the list says so rather than leaving the next
 * reader to wonder whether it was forgotten.
 */
const OFF_SCALE_RADII = [
  "rounded-[9px]", // DeviceToggle track — excluded by direction, permanent
  "rounded-[6px]", // DeviceToggle, desktop button — idem
  "rounded-[6px]", // DeviceToggle, mobile button — idem
  // «Menú»'s drawn checkbox (sprint 39 día 5): a square with the corner a checkbox has everywhere.
  // The scale starts at 8, which on a 16 px box is a circle — and a circle reads as a radio.
  "rounded-[4px]",
] as const;

describe("the shape scale", () => {
  it("declares four radii and no more", () => {
    const declared = [...DECLARATIONS.matchAll(/--ui-radius(?:-\w+)?:\s*(\d+)px/g)].map((m) =>
      Number(m[1]),
    );
    expect(new Set(declared), "the four radii of the scale").toEqual(new Set([8, 12, 16, 20]));
  });

  it("keeps the control radius inside the 11–14 ADR 0015 wrote down", () => {
    const control = DECLARATIONS.match(/--ui-radius:\s*(\d+)px/);
    const value = Number(control?.[1]);
    // «radius 20 for dialogs, 11–14 for controls» — ADR 0015's own table, which the chrome used to
    // contradict in both directions. The scale is not invented here; it is finally obeyed.
    expect(value).toBeGreaterThanOrEqual(11);
    expect(value).toBeLessThanOrEqual(14);
  });

  it("the chrome asks for radii by name, apart from the holdouts named below", () => {
    const found = CHROME.flatMap((source) => source.match(/rounded-\[\d+px\]/g) ?? []);
    expect(found.sort()).toEqual([...OFF_SCALE_RADII].sort());
  });
});

describe("the depth scale", () => {
  it("declares three levels, each of two layers", () => {
    for (const level of [1, 2, 3]) {
      const found = DECLARATIONS.match(new RegExp(`--ui-shadow-${level}:\\s*([^;]+);`));
      expect(found?.[1], `--ui-shadow-${level} is not declared`).toBeDefined();
      // Two offsets separated by a comma: a contact shadow and an ambient one. A single blur is
      // the thing that reads as 2005, and the one-layer version is what was here before.
      expect((found?.[1] ?? "").split("),").length, `--ui-shadow-${level} is a single layer`).toBe(
        2,
      );
    }
  });

  it("the chrome asks for depth by name, with nothing left off the scale", () => {
    const found = CHROME.flatMap((source) => source.match(/shadow-\[[^\]]+\]/g) ?? []);
    expect(found).toEqual([]);
  });
});

describe("motion", () => {
  it("declares its curves and its durations", () => {
    // `--ui-ease` answers a press; `--ui-ease-shape` carries a surface changing shape, and is
    // symmetric so the travel is watchable rather than over before the eye arrives.
    expect(DECLARATIONS).toMatch(/--ui-ease:\s*cubic-bezier\(/);
    expect(DECLARATIONS).toMatch(/--ui-ease-shape:\s*cubic-bezier\(/);
    expect(DECLARATIONS).toMatch(/--ui-fast:\s*\d+ms/);
    expect(DECLARATIONS).toMatch(/--ui-base:\s*\d+ms/);
    expect(DECLARATIONS).toMatch(/--ui-slow:\s*\d+ms/);
  });

  /**
   * **Every duration token, not a named two — which is the hole this had.**
   *
   * The pattern used to read `--ui-(?:fast|base)`, so it checked the durations that existed when
   * it was written and would have waved through any that arrived later. `--ui-slow` arrived with
   * the canvas's reflow and was exactly that case.
   *
   * The ceiling is 400ms and it is about a person rather than a test now: the panel guard used to
   * wait a fixed 350ms for the canvas to settle, which made a duration raised past it flaky rather
   * than failing; that guard polls until the width stops moving instead. What is left is the rule
   * that a chrome transition nobody asked to watch must not outstay its welcome.
   */
  it("keeps every duration a transition anybody has to wait through under 400ms", () => {
    const durations = [...DECLARATIONS.matchAll(/--ui-[\w-]*?(?:fast|base|slow):\s*(\d+)ms/g)].map(
      (m) => Number(m[1]),
    );
    expect(durations.length, "no duration tokens matched — the pattern has drifted").toBe(3);
    for (const ms of durations) expect(ms).toBeLessThanOrEqual(400);
  });

  /**
   * Adding movement without this would be fixing one accessibility problem by creating another.
   * Nothing in this repository read the preference before the chrome had anything worth
   * suppressing, so there is no older rule to lean on — which is exactly why it needs a guard.
   */
  it("honours prefers-reduced-motion, which nothing in this repository did before", () => {
    expect(DECLARATIONS).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/);
    const block = DECLARATIONS.slice(DECLARATIONS.indexOf("prefers-reduced-motion"));
    expect(block, "the override has to beat utilities and inline styles").toContain("!important");
    expect(block).toContain("transition-duration");
    expect(block).toContain("animation-duration");
  });
});

describe("focus", () => {
  /**
   * `apps/editor` had **no** `:focus-visible` rule anywhere, so a keyboard user got whatever the
   * browser drew by default — which on the rail's transparent buttons is close to nothing.
   */
  it("draws a visible ring, once, for everything focusable", () => {
    expect(DECLARATIONS).toMatch(/:focus-visible\s*\{/);
    expect(DECLARATIONS).toMatch(/outline:\s*2px solid var\(--ui-brand\)/);
  });

  /**
   * **In `@layer base`, and this is the half that was wrong first.** Unlayered CSS beats every
   * layered rule whatever its specificity, and Tailwind's utilities are all layered — so an
   * unlayered version of this ring could not be overridden anywhere, and the rail drew one ring
   * around its icon and a second straight across the whole 80px button underneath it.
   */
  it("sits in a layer, so a component can move the ring where it belongs", () => {
    const ring = DECLARATIONS.indexOf(":focus-visible");
    const layer = DECLARATIONS.lastIndexOf("@layer base", ring);
    expect(layer, "the focus ring is not inside @layer base").toBeGreaterThan(-1);
    // and the layer must not have closed before the rule
    expect(DECLARATIONS.slice(layer, ring)).not.toMatch(/\n\}/);
  });
});

describe("the canvas's copy of the scale", () => {
  /**
   * The chrome inside the preview iframe cannot read `globals.css` — it is a different document,
   * styled by a string `Editor.tsx` injects. So `chromeScale.ts` transcribes the scale for it, and
   * this is what stops the transcription drifting from the original.
   *
   * The same arrangement `overflowCheck.ts` has with the renderer's breakpoint. A copied value
   * with nothing holding the copy to its source is a value that will be wrong one day with every
   * test still green — which is exactly how the canvas ended up with 13px, 11px, 9px and 7px
   * corners while the application's own side had settled on four.
   */
  const pairs: [keyof typeof CHROME_SCALE, string][] = [
    ["bg", "--ui-bg"],
    ["surface", "--ui-surface"],
    ["border", "--ui-border"],
    ["borderStrong", "--ui-border-strong"],
    ["ink", "--ui-ink"],
    ["muted", "--ui-muted"],
    ["brand", "--ui-brand"],
    ["brandSurface", "--ui-brand-surface"],
    ["danger", "--ui-danger"],
    ["radiusSm", "--ui-radius-sm"],
    ["radius", "--ui-radius"],
    ["radiusLg", "--ui-radius-lg"],
    ["radiusXl", "--ui-radius-xl"],
    ["shadow1", "--ui-shadow-1"],
    ["shadow2", "--ui-shadow-2"],
    ["shadow3", "--ui-shadow-3"],
    ["ease", "--ui-ease"],
    ["easeShape", "--ui-ease-shape"],
    ["fast", "--ui-fast"],
    ["base", "--ui-base"],
    ["spring", "--ui-spring"],
    ["stagger", "--ui-stagger"],
    ["blur", "--ui-blur"],
  ];

  for (const [key, custom] of pairs) {
    it(`${key} says what ${custom} says`, () => {
      const found = DECLARATIONS.match(new RegExp(`${custom}:\\s*([^;]+);`));
      expect(found?.[1], `globals.css declares no ${custom}`).toBeDefined();
      expect(CHROME_SCALE[key]).toBe((found?.[1] ?? "").trim());
    });
  }

  /**
   * Tokens the canvas deliberately does not carry, each named rather than silently absent.
   *
   * A list is only worth having if an addition has to argue with it: a token that reached the
   * stylesheet and not the canvas would otherwise be indistinguishable from one nobody noticed.
   */
  const EDITOR_ONLY = [
    // The save tick in the top bar. The preview has no equivalent state to mark.
    "ok",
    // The canvas's own reflow is animated by `globals.css` on the card that *holds* the iframe,
    // from the editor's document, and nothing inside the preview runs for that long.
    //
    // `ease-shape` was excused here beside it, on the grounds that nothing inside the preview
    // animated at all. That stopped being true on 7 October 2026: the «Diseñada a mano» bar moved
    // into the flow and arrives the way the rail's items do, with the same curve. So it is carried
    // now, and the exception it used to have is gone rather than left to go stale.
    "slow",
    // The palette's secondary blue, for brand text on the application's grey and on its tint.
    // **It must not reach the canvas, and that is ADR 0015's boundary rather than an oversight:**
    // every colour inside the preview comes from the client's own palette in `packages/tokens`,
    // and the one blue that is Retorika's rather than theirs is the one colour that may never be
    // painted into their page.
    "brand-deep",
    // Danger for *text* (sprint 28 day 3). The preview's chrome has red only as fills and borders —
    // the delete action, the refused ghost — and no word in red, so it has nothing to paint with
    // it. The day a red word appears on the canvas, this line goes and the pair above gains one.
    "danger-deep",
    // The second register (sprint 36 día 2): the two scenes are the application's — a proposal
    // becoming the canvas, the building screen handing over — and nothing inside the preview is a
    // scene. The ceiling inside the frame stays 200 ms.
    "scene",
    // Not values of the scale at all: the place of a row of the chrome, or of a word, in a queue
    // that arrives one after another (sprint 36 días 2 and 4) — set by the caller on each element
    // and zeroed under reduced motion. The preview has no queue to pace.
    "row-delay",
    "word-delay",
    // The count's own value (sprint 36 día 5), written by the caller on the number it counts and
    // started from zero by `@starting-style`: a number, not a value of the scale.
    "n",
    // The ripple's radius (sprint 36 día 6), animated from 0 to 240 px on the press: a frame of an
    // animation, not a value of the scale. The ripple is the chrome's buttons', not the preview's.
    "ripple-r",
    // The panels' warning and its chip (sprint 38 día 5): words in the chrome beside the canvas.
    // The frame's own amber (the hint inside the preview, `Editor.tsx`'s canvas sheet) is still
    // written there as a hex; transcribing it is the day it is touched, and this line goes then.
    "warn-deep",
    "warn-surface",
    // The colour slider's unreachable stripes (sprint 38 día 7): the field is the panel's, never the
    // preview's.
    "unreachable",
    // `stagger` and `blur` were excused here until sprint 36 día 7: the preview had no queue to
    // pace and no popup arriving from a blur. The section's verbs are the first, the popups the
    // second, and both are carried now — in the pairs above.
  ];

  it("transcribes every token the stylesheet declares, apart from the ones named here", () => {
    // Once each: `--ui-spring` is declared twice, the second time as the `@supports` fallback.
    const declared = [
      ...new Set([...DECLARATIONS.matchAll(/--ui-([\w-]+):/g)].flatMap((m) => m[1] ?? [])),
    ];
    const expected = declared.filter((name) => !EDITOR_ONLY.includes(name));
    expect(expected.length).toBe(pairs.length);
    // And the exceptions have to be real: a stale name here would quietly widen the hole.
    for (const name of EDITOR_ONLY) {
      expect(declared, `${name} is excused but not declared`).toContain(name);
    }
  });
});

/**
 * **The eight right-hand panels take their head, their notes and their frame from the kit** (sprint 38
 * día 5, David's P8: «el rediseño entra por las piezas compartidas, no panel a panel»). Each panel
 * wrote its own: titles at 20, 15 and 13 px, the note's class by hand in four files, the amber as a
 * hex in two, «Estilo»'s padding four pixels off the rest. One place now; this keeps it one.
 */
describe("the panels' shared pieces", () => {
  const QUESTIONNAIRE = join(EDITOR, "questionnaire");
  const panels = readdirSync(QUESTIONNAIRE)
    .filter((file) => file.endsWith("Panel.tsx"))
    .map((file) => ({ file, source: readFileSync(join(QUESTIONNAIRE, file), "utf8") }));

  it("finds the eight", () => {
    expect(panels.map((panel) => panel.file).sort()).toEqual([
      "CollectionsPanel.tsx",
      "DesignPanel.tsx",
      "FieldsPanel.tsx",
      "MenuPanel.tsx",
      "PagesPanel.tsx",
      "PhotosPanel.tsx",
      "SharePanel.tsx",
      "StylePanel.tsx",
    ]);
  });

  it("each draws its head with PanelHeader and its frame with panelFrame, never its own", () => {
    for (const { file, source } of panels) {
      expect(source, `${file} declares its own <h2>`).not.toMatch(/<h2[\s>]/);
      expect(source, `${file} has no PanelHeader`).toMatch(/<PanelHeader\b/);
      expect(source, `${file} has no panelFrame`).toMatch(/className=\{panelFrame\}/);
    }
  });

  it("each writes its notes with Note, and its warning from the token", () => {
    for (const { file, source } of panels) {
      expect(source, `${file} writes a note's class by hand`).not.toMatch(
        /text-\[12px\] leading-snug text-ui-muted/,
      );
      expect(source, `${file} writes the amber as a hex`).not.toMatch(/#92400E|#FEF3C7/i);
    }
  });
});

describe("a line's chrome is a finger's size (sprint 42 día 4)", () => {
  const SOURCE = readFileSync(join(EDITOR, "questionnaire", "Editor.tsx"), "utf8");

  it("is 24 px, the WCAG 2.5.8 minimum, laid out at 0, 29, 58 and 87 from the line's right", () => {
    expect(LINE_CHROME).toBe(24);
    expect([0, LINE_STEP, LINE_STEP * 2, LINE_STEP * 3]).toEqual([0, 29, 58, 87]);
    // The source text of the template literal, `$` and braces included, read as a pattern.
    expect(SOURCE).toMatch(
      /width: \$\{screenPx\(LINE_CHROME\)\}; height: \$\{screenPx\(LINE_CHROME\)\}/,
    );
    expect(SOURCE).not.toMatch(/\.rb-line-(remove|move) \{[^`]*screenPx\(20\)/);
  });

  it("is drawn without a hover on a coarse pointer: whole on the chosen section, at 60 % elsewhere", () => {
    const at = SOURCE.indexOf(
      '"@media (hover: none) and (pointer: coarse) {",\n      "  .rb-line-remove',
    );
    expect(at, "the coarse-pointer block for the line's chrome").toBeGreaterThan(0);
    const block = SOURCE.slice(at, SOURCE.indexOf("} }", at) + 3);
    // «Poner foto» (sprint 44 día 9) is the line's chrome too, so a finger sees it as it sees the cross.
    expect(block).toContain(".rb-line-remove, .rb-line-move, .rb-line-photo { opacity: 0.6; }");
    expect(block).toContain(
      ".rb-selected .rb-line-remove, .rb-selected .rb-line-move, .rb-selected .rb-line-photo { opacity: 1; }",
    );
  });
});
