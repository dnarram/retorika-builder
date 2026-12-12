import { describe, expect, it } from "vitest";
import { finishedIn, latestRun, newRunId, runToWrite } from "../audit/resume.ts";

/**
 * **What a resumed menu audit may skip** (sprint 44 día 1): only what the run being resumed finished
 * with no failure — never a `done` row of an older run, and never one that counted failures.
 */
describe("the menu audit's resume", () => {
  const A = "run-20261205T221500Z";
  const B = "run-20261212T101500Z";
  const file = [
    // Written before run ids: never read as finished.
    "webkit\tcase-1\tdone\t0",
    `${A}\tchromium\tcase-1\tdone\t0`,
    `${A}\twebkit\tcase-2\tfail\t390\trow\tsomething`,
    `${A}\twebkit\tcase-2\tdone\t1`,
    `${B}\tchromium\tcase-1\tdone\t0`,
    `${B}\twebkit\tcase-2\tfail\t390\trow\tsomething`,
    `${B}\twebkit\tcase-2\tdone\t1`,
    `${B}\twebkit\tcase-3\tdone\t2`,
    `${B}\twebkit\tcase-3\tdone\t0`,
    "",
  ].join("\n");

  it("names a run by when it started, to the second", () => {
    expect(newRunId(new Date("2026-12-12T10:15:00.123Z"))).toBe(B);
  });

  it("finds the latest run in the file, and none in a file written before run ids", () => {
    expect(latestRun(file)).toBe(B);
    expect(latestRun("webkit\tcase-1\tdone\t0\n")).toBeUndefined();
  });

  it("skips only what the resumed run finished with no failure, its last word counting", () => {
    expect([...finishedIn(file, B)].sort()).toEqual(["chromium\tcase-1", "webkit\tcase-3"]);
    // A failed combination is not finished, in this run or the older one.
    expect(finishedIn(file, B).has("webkit\tcase-2")).toBe(false);
    expect(finishedIn(file, A).has("webkit\tcase-2")).toBe(false);
    // An older run's clean row does not finish anything in a newer run.
    expect(finishedIn(file, A).has("chromium\tcase-1")).toBe(true);
    expect(finishedIn(file, "run-20261201T000000Z").size).toBe(0);
  });

  it("starts a new run without RESUME, resumes the latest with 1, or the one named", () => {
    const now = new Date("2026-12-13T08:00:00Z");
    expect(runToWrite(undefined, file, now)).toEqual({
      run: "run-20261213T080000Z",
      resumed: false,
    });
    expect(runToWrite("1", file, now)).toEqual({ run: B, resumed: true });
    expect(runToWrite("1", undefined, now)).toEqual({
      run: "run-20261213T080000Z",
      resumed: false,
    });
    expect(runToWrite(A, file, now)).toEqual({ run: A, resumed: true });
    expect(() => runToWrite("yesterday", file, now)).toThrow(/run id/);
  });
});
