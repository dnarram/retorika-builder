import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FILE_MEDIA_TYPE, MAX_FILE_BYTES, storedFileType } from "../src/editor/fileBytes.ts";

/**
 * One number and one type that have to be one number and one type — `fontCaps.test.ts` for the files
 * a button leads to (sprint 43 día 5). A file is bounded where the editor refuses it, where
 * `/api/download` refuses a file part (día 6), and where migration `0006`'s bucket refuses to store it.
 * **A file that can be stored and then not bundled is a save that lied**, so this reads the SQL.
 */

const sql = readFileSync(
  join(
    import.meta.dirname,
    "..",
    "..",
    "..",
    "packages",
    "db",
    "migrations",
    "0006-the-files-bucket-and-its-policies.sql",
  ),
  "utf8",
);

function allowedTypes(): string[] {
  const match = /array\[([^\]]*)\]/.exec(sql);
  if (!match?.[1]) throw new Error("0006 no longer writes an array of content types");
  return [...match[1].matchAll(/'([^']+)'/g)].map((entry) => entry[1] ?? "");
}

describe("the bucket and the editor agree about one file", () => {
  it("declares the cap the editor enforces, 5 MiB (David's answer 6a)", () => {
    expect(MAX_FILE_BYTES).toBe(5 * 1024 * 1024);
    expect(sql).toContain(String(MAX_FILE_BYTES));
  });

  it("admits exactly the one type a stored file is given", () => {
    expect(allowedTypes()).toEqual([storedFileType("archivo-3f9a7c21.pdf")]);
    expect(allowedTypes()).toEqual([FILE_MEDIA_TYPE]);
  });

  it("keeps the bucket private, because no published site ever reads from it", () => {
    expect(sql).toMatch(/values\s*\(\s*'archivos'\s*,\s*'archivos'\s*,\s*false/);
  });

  it("gives the owner all four verbs, each naming its own bucket, and the anonymous role none", () => {
    for (const verb of ["select", "insert", "update", "delete"]) {
      expect(sql).toContain(`create policy archivos_${verb}_own on storage.objects`);
    }
    expect(sql.match(/bucket_id = 'archivos'/g)?.length).toBe(5);
    expect(sql).not.toMatch(/\banon\b.*\bpolicy\b|to anon/i);
  });
});
