/**
 * **What a resumed menu audit may skip** (sprint 44 día 1). Until then `RETORIKA_AUDIT_RESUME=1` skipped
 * every combination with a `done` row anywhere in `findings.tsv` — a file nothing ever empties — and a
 * `done` row was written **whether or not the combination failed**: a combination that failed a month
 * earlier was skipped as finished. Found on sprint 43 día 7, when twenty-eight WebKit combinations timed
 * out overnight and the only way to run them again was a regex of their ids.
 *
 * Now every row carries the id of the run that wrote it, a pass without `RESUME` is a new run, and a
 * combination is skipped only when **the run being resumed** finished it **with no failure**. Pure, so
 * `test/auditResume.test.ts` holds it without a browser.
 *
 * A row: `run \t engine \t combination \t kind \t …`, where kind is `note`, `fail` or `done`, and a
 * `done` row's next column is the number of failures. Rows written before this change have no run id
 * and are never read as finished.
 */

/** A run's id: when it started, to the second, which is what a person reads to pick one. */
export function newRunId(now: Date): string {
  return `run-${now
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d+Z$/, "Z")}`;
}

const RUN_ID = /^run-\d{8}T\d{6}Z$/;

function rows(text: string): string[][] {
  return text
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => line.split("\t"));
}

/** The run the last row of the file belongs to, or `undefined` when no row carries one. */
export function latestRun(text: string): string | undefined {
  const all = rows(text);
  for (let i = all.length - 1; i >= 0; i -= 1) {
    const run = all[i]?.[0];
    if (run !== undefined && RUN_ID.test(run)) return run;
  }
  return undefined;
}

/**
 * Which run to write under: a new one without `RESUME`; with `RESUME=1` the latest in the file (a new
 * one when the file has none); with `RESUME=<run id>`, that one.
 */
export function runToWrite(
  resume: string | undefined,
  file: string | undefined,
  now: Date,
): { run: string; resumed: boolean } {
  if (resume === undefined || resume === "" || resume === "0") {
    return { run: newRunId(now), resumed: false };
  }
  if (resume === "1") {
    const latest = file === undefined ? undefined : latestRun(file);
    return latest === undefined
      ? { run: newRunId(now), resumed: false }
      : { run: latest, resumed: true };
  }
  if (!RUN_ID.test(resume)) {
    throw new Error(
      `RETORIKA_AUDIT_RESUME must be 1 or a run id like run-20261212T101500Z, not ${JSON.stringify(resume)}`,
    );
  }
  return { run: resume, resumed: true };
}

/**
 * `engine \t combination` for every combination whose **last** `done` row in `run` counts no failure:
 * a combination that failed and then passed in the same run is finished; one that failed is not.
 */
export function finishedIn(text: string, run: string): Set<string> {
  const last = new Map<string, boolean>();
  for (const cols of rows(text)) {
    if (cols[0] !== run || cols[3] !== "done") continue;
    last.set(`${cols[1]}\t${cols[2]}`, cols[4] === "0");
  }
  return new Set([...last].filter(([, clean]) => clean).map(([key]) => key));
}
