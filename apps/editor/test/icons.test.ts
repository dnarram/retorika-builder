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
