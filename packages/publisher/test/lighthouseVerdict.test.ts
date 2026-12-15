import { describe, expect, it } from "vitest";
import { type Category, FLOOR, lighthouseVerdict, RUNS } from "./lighthouseVerdict.ts";

/**
 * **Lighthouse's verdict** (sprint 45 día 3): the median of three audits, against the protocol's floors.
 * The one red on `main` in 150 runs is the first case: «cabecera-con-marca · fija, con logo» at 89, read
 * from run 49041058709's log; the same subject scored 100 in the ten green runs of `main` read after it.
 */
const run = (performance: number, over: Partial<Record<Category, number>> = {}) => ({
  performance,
  accessibility: 1,
  "best-practices": 1,
  seo: 1,
  ...over,
});

describe("lighthouseVerdict", () => {
  it("is three audits against 95", () => {
    expect(RUNS).toBe(3);
    expect(FLOOR).toBe(0.95);
  });

  it("passes one run at 89 between two at 99 — the red of run 49041058709, had it been run three times", () => {
    const verdict = lighthouseVerdict([run(0.99), run(0.89), run(0.99)]);
    expect(verdict).toMatchObject({ ok: true, failures: [] });
    expect(verdict.median.performance).toBe(0.99);
  });

  it("fails a page that is below the floor in two runs of three", () => {
    const verdict = lighthouseVerdict([run(0.89), run(0.99), run(0.9)]);
    expect(verdict.ok).toBe(false);
    expect(verdict.median.performance).toBe(0.9);
    expect(verdict.failures).toEqual(["performance: median 90, below 95"]);
  });

  it("judges accessibility and best practices by their median too", () => {
    const a11y = lighthouseVerdict([
      run(1, { accessibility: 0.94 }),
      run(1, { accessibility: 0.94 }),
      run(1),
    ]);
    expect(a11y.failures).toEqual(["accessibility: median 94, below 95"]);
    const practices = lighthouseVerdict([
      run(1, { "best-practices": 0.96 }),
      run(1),
      run(1, { "best-practices": 0.96 }),
    ]);
    expect(practices.failures).toEqual(["best-practices: median 96, short of full marks"]);
    expect(lighthouseVerdict([run(1, { "best-practices": 0.96 }), run(1), run(1)]).ok).toBe(true);
  });

  it("keeps every run as it was measured, in order", () => {
    const runs = [run(0.99), run(0.89), run(0.98)];
    expect(lighthouseVerdict(runs).runs).toEqual(runs);
  });

  it("does not judge SEO, and refuses to judge nothing", () => {
    expect(lighthouseVerdict([run(1, { seo: 0.5 })]).ok).toBe(true);
    expect(() => lighthouseVerdict([])).toThrow(/no audit/);
  });
});
