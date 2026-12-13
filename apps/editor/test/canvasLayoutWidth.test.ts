import { describe, expect, it } from "vitest";
import {
  CANVAS_ZOOM_FLOOR,
  canvasLayoutWidth,
  DESKTOP_LAYOUT_WIDTH,
  desktopLayoutWidth,
  LOOK_MIN_ROOM,
  LOOK_WIDTH,
  lookFits,
  NARROWEST_WIDTH,
} from "../src/editor/overflowCheck.ts";

/**
 * **The width the canvas lays the page out at, with «Verlo a 768 px»** (sprint 44 día 4): a state
 * beside `device`, never a third device, so the phone's and the desktop's rows read exactly as before.
 */
describe("canvasLayoutWidth", () => {
  it("looks at the tablet's width, the floor's least room being 461", () => {
    expect(LOOK_WIDTH).toBe(768);
    expect(LOOK_MIN_ROOM).toBe(461);
    // The zoom is the room over the width: at 461 it is the floor, at 460 under it.
    expect(LOOK_MIN_ROOM / LOOK_WIDTH).toBeGreaterThanOrEqual(CANVAS_ZOOM_FLOOR);
    expect((LOOK_MIN_ROOM - 1) / LOOK_WIDTH).toBeLessThan(CANVAS_ZOOM_FLOOR);
    expect(lookFits(461)).toBe(true);
    expect(lookFits(460)).toBe(false);
  });

  it.each([
    ["the phone, whatever the look", "mobile", 390, LOOK_WIDTH, NARROWEST_WIDTH],
    ["the phone without it", "mobile", 1200, null, NARROWEST_WIDTH],
    ["the desktop without it", "desktop", 1000, null, DESKTOP_LAYOUT_WIDTH],
    ["the desktop without it, under the floor", "desktop", 500, null, desktopLayoutWidth(500)],
    ["the look with room for it", "desktop", 1200, LOOK_WIDTH, 768],
    ["the look with exactly its width", "desktop", 768, LOOK_WIDTH, 768],
    ["the look in a narrow window, scaled", "desktop", 600, LOOK_WIDTH, 768],
    ["the look at the floor's least room", "desktop", 461, LOOK_WIDTH, 768],
    ["the look under it: it does not apply", "desktop", 460, LOOK_WIDTH, desktopLayoutWidth(460)],
    ["the look before the room is measured", "desktop", 0, LOOK_WIDTH, 768],
  ] as const)("%s", (_, device, room, look, width) => {
    expect(canvasLayoutWidth(device, room, look)).toBe(width);
  });

  it("is the old rule wherever the look is off", () => {
    for (const room of [0, 300, 433, 461, 600, 768, 1008, 1440]) {
      expect(canvasLayoutWidth("desktop", room, null)).toBe(desktopLayoutWidth(room));
      expect(canvasLayoutWidth("mobile", room, null)).toBe(NARROWEST_WIDTH);
    }
  });
});
