import { describe, expect, it } from "vitest";
import { frameVerdict, MAX_DROPPED_IN_ONE_OPENING } from "../e2e/frames.ts";

/**
 * **The frame walk's verdict** (sprint 44 día 1): the median of five openings drops no frame and none
 * drops more than two. The six vectors below are the openings with the arrival in the six runs that went
 * red on CI under the old rule, read from their logs (`gh run view <id> --attempt 1 --log-failed`).
 */
describe("frameVerdict", () => {
  const RED_ON_CI: Record<string, number[]> = {
    "#408": [1, 0, 0, 0, 1],
    "#423": [0, 2, 0, 0, 0],
    "#426": [0, 1, 1, 0, 0],
    "#435": [0, 0, 0, 0, 1],
    "#442": [0, 1, 0, 0, 0],
    "#443": [0, 0, 1, 0, 0],
  };

  it("passes each of the six runs that were red under the old rule", () => {
    for (const [pr, dropped] of Object.entries(RED_ON_CI)) {
      expect(frameVerdict(dropped).ok, pr).toBe(true);
    }
  });

  it("passes five clean openings", () => {
    expect(frameVerdict([0, 0, 0, 0, 0])).toMatchObject({ median: 0, max: 0, ok: true });
  });

  it("fails when three openings of five drop a frame — the median is one", () => {
    expect(frameVerdict([1, 1, 1, 0, 0])).toMatchObject({ median: 1, ok: false });
  });

  it("fails when one opening drops three, however clean the others", () => {
    expect(frameVerdict([0, 0, 0, 0, 3])).toMatchObject({ median: 0, max: 3, ok: false });
    expect(MAX_DROPPED_IN_ONE_OPENING).toBe(2);
  });

  it("fails the sabotage measured locally: a 60 ms task in every opening drops one frame each", () => {
    expect(frameVerdict([1, 1, 1, 1, 1])).toMatchObject({ median: 1, ok: false });
  });

  it("refuses to judge nothing", () => {
    expect(() => frameVerdict([])).toThrow(/no opening/);
  });
});
