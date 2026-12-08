import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { contrastRatio } from "@retorika/tokens";
import { describe, expect, it } from "vitest";
import { CHROME_SCALE } from "../src/editor/chromeScale.ts";
import {
  ICON_NAMES,
  ICON_RIM,
  ICON_TONES,
  type IconName,
  iconBody,
  iconString,
  SIGN_NAMES,
  signBody,
  signString,
  signStroke,
} from "../src/editor/icons.tsx";
import { RAIL_ORDER, STUDIO_TOOLS } from "../src/editor/railLayout.ts";

/**
 * **The editor's icons are one family** (ADR 0092, sprint 43 día 8): direction D, «Del logotipo», the
 * blocks of the mark as they are painted. What makes it a family, held here: one grid, the logo's four
 * tones and their rims, one drawing per meaning and one meaning per drawing, every gradient an
 * instance's own, and every rim at 3:1 or over on each ground the rail draws an icon on.
 */
describe("the editor's icons (ADR 0092)", () => {
  it("draws every name on the 24 grid, hidden from a screen reader, as an object of its own", () => {
    for (const name of ICON_NAMES) {
      const svg = iconString(name, 'width="20" height="20"');
      expect(svg, name).toMatch(
        /^<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"/,
      );
      expect(svg, name).toContain('focusable="false"');
    }
  });

  it("has one drawing per meaning and one meaning per drawing", () => {
    const seen = new Map<string, IconName>();
    for (const name of ICON_NAMES) {
      const body = iconBody(name);
      expect(seen.get(body), `${name} draws what ${seen.get(body)} draws`).toBeUndefined();
      seen.set(body, name);
    }
    // The pair the old chrome drew with one grid (día 3's inventory): «Diseño» is the hammer now.
    expect(iconBody("design")).not.toBe(iconBody("byHand"));
  });

  it("names a drawing for every tool of the rail, the radial menu's way back and both devices", () => {
    for (const id of [...RAIL_ORDER, ...STUDIO_TOOLS, "tools", "desktop", "phone"]) {
      expect(ICON_NAMES, id).toContain(id);
    }
  });

  it("paints only with the logo's tones, their rims, white and the photograph's mountain", () => {
    const allowed = new Set([
      ...Object.values(ICON_TONES).flatMap((tone) => [tone.rim.toLowerCase()]),
      "#fff",
      "#0b3fa8",
    ]);
    for (const name of ICON_NAMES) {
      const hexes = iconBody(name).match(/#[0-9a-fA-F]{3,6}\b/g) ?? [];
      for (const hex of hexes) expect(allowed, `${name}: ${hex}`).toContain(hex.toLowerCase());
    }
  });

  it("gives every instance its own gradients, each one defined where it is used", () => {
    for (const name of ICON_NAMES) {
      const one = iconString(name, "");
      const two = iconString(name, "");
      const ids = (svg: string) => [...svg.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
      const pointed = [...one.matchAll(/url\(#([^)]+)\)/g)].map((match) => match[1]);
      expect(pointed.length, `${name} paints nothing`).toBeGreaterThan(0);
      for (const id of pointed) expect(ids(one), `${name}: #${id}`).toContain(id);
      for (const id of ids(one)) expect(ids(two), `${name}: #${id} twice`).not.toContain(id);
      expect(one, `${name}: a placeholder left`).not.toMatch(/%[a-z]+%/);
    }
  });

  it("draws every rim at 3:1 or over on the tile at rest, under the pointer, chosen, and on the disc", () => {
    // WCAG 1.4.11: what identifies the object is its edge, and a gradient has no one tone to name;
    // so the rim, in the colour's own shade, carries the 3:1 — día 3 measured it on the pixels.
    const grounds = {
      rest: CHROME_SCALE.surface,
      hover: CHROME_SCALE.bg,
      chosen: CHROME_SCALE.brandSurface,
    };
    for (const [tone, paint] of Object.entries(ICON_TONES)) {
      for (const [where, ground] of Object.entries(grounds)) {
        expect(contrastRatio(paint.rim, ground), `${tone} on ${where}`).toBeGreaterThanOrEqual(3);
      }
    }
    // Wide enough to paint a solid pixel at 20 px: 0.8 did not at 26 (measured on día 3).
    expect(ICON_RIM).toBeGreaterThanOrEqual(1.2);
  });
});

/**
 * **The signs** (sprint 43 día 9): one stroke in `currentColor`, its width set by its size alone, one
 * drawing per meaning — the five crosses are one, the three ticks one, the chevrons one, the two arrows
 * of a line one head turned — and «Mover barra» the same drawing in both its places.
 */
describe("the editor's signs (ADR 0092, día 9)", () => {
  it("has one drawing per sign, and no sign draws what an object draws", () => {
    const seen = new Map<string, string>();
    for (const name of SIGN_NAMES) {
      const body = signBody(name);
      expect(seen.get(body), `${name} draws what ${seen.get(body)} draws`).toBeUndefined();
      seen.set(body, name);
    }
    for (const name of SIGN_NAMES) expect(ICON_NAMES as string[], name).not.toContain(name);
  });

  it("strokes in the place's colour, at a width its size alone decides", () => {
    expect(signStroke(11)).toBe(2.6);
    expect(signStroke(13)).toBe(2.6);
    expect(signStroke(14)).toBe(2.2);
    for (const name of SIGN_NAMES) {
      const at11 = signString(name, 11, "");
      expect(at11, name).toContain('stroke="currentColor"');
      expect(at11, name).toContain('stroke-width="2.6"');
      expect(signString(name, 18, ""), name).toContain('stroke-width="2.2"');
      expect(signBody(name), `${name} names a colour of its own`).not.toMatch(
        /#[0-9a-fA-F]{3,6}\b/,
      );
    }
  });

  it("draws «Mover barra» with one drawing in the section's row and on the text bar", () => {
    const editor = readFileSync(
      join(import.meta.dirname, "..", "src", "questionnaire", "Editor.tsx"),
      "utf8",
    );
    expect(editor.match(/signString\("moveBar"/g)?.length).toBe(2);
  });

  /**
   * **No hand-drawn `<svg>` outside the family** — a closed list, each with its reason, so a new glyph
   * typed beside its button is caught where it is written (memory: a new guard lists what it finds).
   */
  it("writes no <svg> by hand outside the family, but for a closed list with its reasons", () => {
    const ALLOWED: Record<string, { count: number; why: string }> = {
      "editor/icons.tsx": { count: 6, why: "the family itself" },
      "editor/BuildingMark.tsx": { count: 1, why: "the logo, animated while the site is built" },
      "editor/EditorShell.tsx": { count: 1, why: "the radial hub's dots, a diagram of the tools" },
      "questionnaire/MenuPanel.tsx": { count: 2, why: "two 64 × 32 drawings of a bar's layout" },
      "editor/imageBytes.ts": { count: 1, why: "a markup opening sniffed, not drawn" },
      "editor/chromeScale.ts": { count: 2, why: "a comment about an <svg> string's size" },
    };
    const root = join(import.meta.dirname, "..", "src");
    const found: Record<string, number> = {};
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir)) {
        const path = join(dir, entry);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.tsx?$/.test(entry)) {
          const count = readFileSync(path, "utf8").match(/<svg/g)?.length ?? 0;
          if (count > 0) found[path.slice(root.length + 1)] = count;
        }
      }
    };
    walk(root);
    expect(found).toEqual(
      Object.fromEntries(Object.entries(ALLOWED).map(([file, { count }]) => [file, count])),
    );
  });
});
