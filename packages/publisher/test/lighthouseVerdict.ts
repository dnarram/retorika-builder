/**
 * **The verdict of protocol Part 8.5's Lighthouse floor: the median of three audits** (sprint 45 día 3,
 * decision *m* of the plan).
 *
 * Until this day each subject was audited once and judged on that one number. `main` went red once in
 * 150 runs for it, after #446 (run 49041058709, 12 December 2026): «cabecera-con-marca · fija, con logo»
 * scored **89**, with a total blocking time of 391 ms on a page whose one script is 829 bytes, while the
 * same subject scored 100 with 0 ms in each of the ten green runs of `main` read on 15 December — and the
 * seven other subjects of that same run scored 98 to 100. A main thread busy for 391 ms on a page with
 * nothing to run is the runner, not the page. Nobody re-ran it, `main` stayed red on that commit, and the
 * e2e behind it was skipped.
 *
 * So each subject is audited three times and judged by the **median** of each category, every run
 * printed: one slow run among three no longer decides, and a page that really fell below the floor fails
 * in two runs of three, which is what it would do. The floors are the protocol's and do not move:
 * performance and accessibility at 0.95 or more, best practices whole (ADR 0054).
 *
 * Pure, so the rule is tested on its own (`lighthouseVerdict.test.ts`), with the red run's numbers.
 */

/** The categories Lighthouse scores, as its report names them. */
export const CATEGORIES = ["performance", "accessibility", "best-practices", "seo"] as const;
export type Category = (typeof CATEGORIES)[number];

/** How many audits a subject gets. */
export const RUNS = 3;
/** Protocol Part 8.5: performance and accessibility at 95 or more. */
export const FLOOR = 0.95;
/** Best practices, whole (ADR 0054). */
export const BEST_PRACTICES = 1;

export interface LighthouseVerdict {
  /** The scores of each run, as measured, in the order they ran. */
  readonly runs: readonly Readonly<Record<Category, number>>[];
  /** The median of each category over the runs. */
  readonly median: Readonly<Record<Category, number>>;
  /** What fell short, in words: empty when the subject passes. */
  readonly failures: readonly string[];
  readonly ok: boolean;
}

function medianOf(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[middle] ?? 0)
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

export function lighthouseVerdict(
  runs: readonly Readonly<Record<Category, number>>[],
): LighthouseVerdict {
  if (runs.length === 0) throw new Error("lighthouseVerdict: no audit was run");
  const median = Object.fromEntries(
    CATEGORIES.map((category) => [category, medianOf(runs.map((run) => run[category]))]),
  ) as Record<Category, number>;
  const failures: string[] = [];
  const pct = (score: number) => Math.round(score * 100);
  for (const category of ["performance", "accessibility"] as const) {
    if (median[category] < FLOOR) {
      failures.push(`${category}: median ${pct(median[category])}, below ${pct(FLOOR)}`);
    }
  }
  if (median["best-practices"] !== BEST_PRACTICES) {
    failures.push(`best-practices: median ${pct(median["best-practices"])}, short of full marks`);
  }
  return { runs, median, failures, ok: failures.length === 0 };
}
