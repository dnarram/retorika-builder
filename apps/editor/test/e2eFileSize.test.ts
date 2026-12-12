import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * **A walk file stops before Biome stops reading it** (sprint 44 día 1, David's adjustment 7). Biome skips
 * a file larger than `files.maxSize` with a warning and no error — `docs/tasks/backlog.md` records the day
 * `critical-flows.e2e.test.ts` passed the old 1 MiB and went unlinted. On 12 December 2026 it was 1 885 859
 * bytes of 2 097 152; it grew 91 KB in sprint 41, 54 in sprint 42 and 35 in sprint 43. This fails at
 * 2 000 000, a sprint's growth before the limit, so the day it fails is the day the file is split
 * (costed at one day: its helpers to `e2e/helpers.ts`, the new walks to a file of their own).
 */
const LIMIT = 2_000_000;

describe("the e2e walk files", () => {
  const dir = join(import.meta.dirname, "..", "e2e");
  const biome = JSON.parse(
    readFileSync(join(import.meta.dirname, "..", "..", "..", "biome.json"), "utf8"),
  ) as { files?: { maxSize?: number } };

  it("stops a sprint's growth below the size Biome still reads", () => {
    expect(biome.files?.maxSize, "biome.json's files.maxSize").toBeGreaterThan(LIMIT);
  });

  it("are each under 2 000 000 bytes — over it, split the file that day", () => {
    const files = readdirSync(dir).filter((name) => name.endsWith(".ts"));
    expect(files.length).toBeGreaterThan(0);
    for (const name of files) {
      const size = statSync(join(dir, name)).size;
      expect(size, `${name} is ${size} bytes`).toBeLessThan(LIMIT);
    }
  });
});
