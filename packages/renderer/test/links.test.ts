import { describe, expect, it } from "vitest";
import { render } from "../src/index.ts";
import { loadCorpus } from "./corpus.ts";

/**
 * Plain links (PR #6, finding 3): every <a> in a section that is not the button is drawn in
 * color.primary and stays underlined; the button and the browser's focus ring are untouched.
 *
 * happy-dom does not compute a real cascade, so these tests pin the stylesheet. Colours,
 * underline and focus are checked in a real browser by the accessibility harness and the task's
 * manual step. The markup is not compared here: the golden diff already proves it unchanged.
 */

const PARAGRAPH_RULE =
  ".rb-section p { font-size: var(--size-body); color: var(--color-muted); margin: 0;\n  line-height: 1.6; }";
const LINK_RULE =
  ".rb-section a:not([role=button]) { color: var(--color-primary); text-decoration: underline; }";
const BUTTON_RULE = [
  ".rb-section [role=button] { display: inline-block; padding: var(--space-sm) var(--space-lg);",
  "  background: var(--color-primary); color: var(--color-surface); font-family: var(--font-heading);",
  "  font-weight: 700; border-radius: 999px; text-decoration: none; }",
].join("\n");
/** The same rule for a theme with a fill of its own (ADR 0074): the fill under its ink. */
const FILL_BUTTON_RULE = BUTTON_RULE.replace(
  "background: var(--color-primary); color: var(--color-surface);",
  "background: var(--color-fill); color: var(--color-on-fill);",
);
const buttonRuleOf = (theme: { "color.fill"?: string | undefined }) =>
  theme["color.fill"] === undefined ? BUTTON_RULE : FILL_BUTTON_RULE;

const corpus = loadCorpus();

function styleOf(html: string): string {
  const start = html.indexOf("<style>");
  const end = html.indexOf("</style>");
  if (start === -1 || end === -1) throw new Error("rendered page has no <style> block");
  return html.slice(start + "<style>".length, end);
}

describe("plain links", () => {
  it.each(corpus.map((entry) => entry.name))(
    "puts the link rule once, between the paragraph and the button rules, in %s",
    (name) => {
      const entry = corpus.find((candidate) => candidate.name === name);
      if (!entry) throw new Error(`missing fixture ${name}`);
      const css = styleOf(render(entry.document, "html").html);
      expect(css.split(LINK_RULE).length - 1).toBe(1);
      expect(css).toContain(
        [PARAGRAPH_RULE, LINK_RULE, buttonRuleOf(entry.document.theme)].join("\n"),
      );
    },
  );

  it("leaves the button rule exactly as it was", () => {
    for (const { name, document } of corpus) {
      const rule = buttonRuleOf(document.theme);
      expect(styleOf(render(document, "html").html).split(rule).length - 1, name).toBe(1);
    }
  });

  it("never removes the browser's focus indicator; the header's state rules and the hover lifts, the only ones, change no outline and no colour of words", () => {
    for (const { name, document } of corpus) {
      // The rules allowed to name a state are the header's (ADR 0057): `.rb-skip:focus-visible`
      // brings the link on screen and sets `top`; `[data-hover]` draws a rule under an entry the
      // owner asked underlined — its colour is the rule's (`text-decoration-color`, ADR 0063), never
      // the words'. Neither touches the outline or the words' colour — asserted below — and both are
      // cut out before the sweep, so the sweep still forbids every other mention.
      const full = styleOf(render(document, "html").html);
      // And the button's lift under a pointer that can hover (ADR 0063), a block of its own: it
      // moves the button and shades it, and names no colour of the words either.
      const headerRules = [
        ...(full.match(/^\.rb-(?:skip|header)[^\n]*\n(?:[ ][^\n]*\n)*/gm) ?? []),
        ...(full.match(/^@media \(hover: hover\) \{\n(?:[ ][^\n]*\n)*\}\n/gm) ?? []),
      ];
      for (const rule of headerRules) {
        if (!/:(?:hover|focus-visible)/.test(rule)) continue;
        expect(rule, `${name}: a header state rule touches the outline or a colour`).not.toMatch(
          /outline|(?<!text-decoration-)color:/,
        );
      }
      const css = headerRules.reduce((rest, rule) => rest.replace(rule, ""), full);
      for (const forbidden of ["outline", ":focus", ":focus-visible", ":visited", ":hover"]) {
        expect(css.includes(forbidden), `${name}: ${forbidden}`).toBe(false);
      }
    }
  });

  it("colours plain links with the primary token, not an exact value", () => {
    expect(LINK_RULE).toContain("color: var(--color-primary)");
    expect(LINK_RULE).toContain("text-decoration: underline");
  });
});
