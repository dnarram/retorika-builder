import { describe, expect, it } from "vitest";
import {
  downloadFile,
  FILE_BUCKET,
  fetchSiteFiles,
  fileObjectPath,
  listFileObjects,
  reconcileSiteFiles,
  removeFileObjects,
  uploadFile,
} from "../src/account/fileStorage.ts";
import type { Client } from "../src/auth/clients.ts";

/**
 * The account's side of a file a button leads to (sprint 43 día 5), against a recorded client — the
 * sibling of `fontStorage.test.ts`, whose recorder is copied here (two uses; CLAUDE.md waits for the
 * third). What the bucket's policies allow is SQL, proven in `packages/db/test/storage.pg.test.ts`.
 * What is proven here is ours: the path, the type from the bytes, the sniff on the way back, a sync.
 */

interface Recorded {
  method: string;
  args: unknown[];
}

/** Just enough of a Supabase client to answer the storage calls under test. `download` answers by
 * path, so a sync of several files can be told apart. */
function recorder(answers: {
  upload?: (path: string) => { error: unknown };
  download?: (path: string) => { data: Blob | null; error: unknown };
  list?: { data: unknown; error: unknown };
  remove?: { error: unknown };
}): { client: Client; calls: Recorded[]; buckets: string[] } {
  const calls: Recorded[] = [];
  const buckets: string[] = [];
  const api = {
    upload: (...args: unknown[]) => {
      calls.push({ method: "upload", args });
      return Promise.resolve(answers.upload?.(args[0] as string) ?? { error: null });
    },
    download: (...args: unknown[]) => {
      calls.push({ method: "download", args });
      return Promise.resolve(
        answers.download?.(args[0] as string) ?? { data: null, error: { message: "not found" } },
      );
    },
    list: (...args: unknown[]) => {
      calls.push({ method: "list", args });
      return Promise.resolve(answers.list ?? { data: [], error: null });
    },
    remove: (...args: unknown[]) => {
      calls.push({ method: "remove", args });
      return Promise.resolve(answers.remove ?? { error: null });
    },
  };
  const client = {
    storage: {
      from: (bucket: string) => {
        buckets.push(bucket);
        return api;
      },
    },
  };
  return { client: client as unknown as Client, calls, buckets };
}

function callsOf(calls: Recorded[], method: string): Recorded[] {
  return calls.filter((entry) => entry.method === method);
}

const PDF = new TextEncoder().encode("%PDF-1.7\n%âãÏÓ\n1 0 obj\n<<>>\nendobj\n");
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const OWNER = "11111111-1111-4111-8111-111111111111";
const SITE = "22222222-2222-4222-8222-222222222222";
const SITE_ARGS = { ownerId: OWNER, siteId: SITE };
const MENU = "archivo-3f9a7c21.pdf";
const PRICES = "archivo-0c4e9b17.pdf";
const HELD: Readonly<Record<string, Uint8Array>> = { [MENU]: PDF, [PRICES]: PDF };
const blobFor = async (file: string) => {
  const bytes = HELD[file];
  return bytes ? new Blob([new Uint8Array(bytes)]) : undefined;
};

describe("fileObjectPath", () => {
  it("is owner, then site, then the name this product minted", () => {
    expect(fileObjectPath(OWNER, SITE, MENU)).toBe(`${OWNER}/${SITE}/${MENU}`);
  });

  it("refuses a segment that could leave the folder, and a name it does not mint", () => {
    for (const [owner, site, file] of [
      ["", SITE, MENU],
      [OWNER, "a/b", MENU],
      [OWNER, SITE, "../archivo-3f9a7c21.pdf"],
      [OWNER, "..", MENU],
    ] as const) {
      expect(() => fileObjectPath(owner, site, file)).toThrow(/refusing/);
    }
    expect(() => fileObjectPath(OWNER, SITE, "carta.pdf")).toThrow(/not a name this product mints/);
  });
});

describe("uploadFile", () => {
  it("un PDF cuyo File no tiene tipo sube como application/pdf, la parte y la opción", async () => {
    const { client, calls, buckets } = recorder({});
    const ok = await uploadFile(client, `${OWNER}/${SITE}/${MENU}`, new Blob([PDF]));
    expect(ok).toBe(true);
    expect(buckets).toEqual([FILE_BUCKET]);
    const [path, blob, options] = callsOf(calls, "upload")[0]?.args ?? [];
    expect(path).toBe(`${OWNER}/${SITE}/${MENU}`);
    expect((blob as Blob).type).toBe("application/pdf");
    expect(options).toEqual({ contentType: "application/pdf", upsert: true });
  });

  it("sends nothing at all when the bytes are not a PDF, whatever the name says", async () => {
    const { client, calls } = recorder({});
    expect(await uploadFile(client, `${OWNER}/${SITE}/${MENU}`, new Blob([PNG]))).toBe(false);
    expect(callsOf(calls, "upload")).toEqual([]);
  });

  it("reports a refusal instead of throwing", async () => {
    const { client } = recorder({ upload: () => ({ error: { message: "quota" } }) });
    expect(await uploadFile(client, `${OWNER}/${SITE}/${MENU}`, new Blob([PDF]))).toBe(false);
  });
});

describe("downloadFile", () => {
  it("returns the bytes of a PDF", async () => {
    const { client } = recorder({ download: () => ({ data: new Blob([PDF]), error: null }) });
    expect(await downloadFile(client, `${OWNER}/${SITE}/${MENU}`)).toEqual(PDF);
  });

  it("returns null for bytes that are not a PDF, whatever the bucket was told, and when absent", async () => {
    const png = recorder({ download: () => ({ data: new Blob([PNG]), error: null }) });
    expect(await downloadFile(png.client, `${OWNER}/${SITE}/${MENU}`)).toBeNull();
    const none = recorder({});
    expect(await downloadFile(none.client, `${OWNER}/${SITE}/${MENU}`)).toBeNull();
  });
});

describe("listFileObjects and removeFileObjects", () => {
  it("answers full paths under the site's prefix, and nothing when the store refuses", async () => {
    const listed = recorder({ list: { data: [{ name: MENU }, { name: "" }], error: null } });
    expect(await listFileObjects(listed.client, OWNER, SITE)).toEqual([`${OWNER}/${SITE}/${MENU}`]);
    const refused = recorder({ list: { data: null, error: { message: "no" } } });
    expect(await listFileObjects(refused.client, OWNER, SITE)).toEqual([]);
  });

  it("removes by full path, asks nothing for nothing, and reports a refusal", async () => {
    const { client, calls } = recorder({});
    expect(await removeFileObjects(client, [])).toBe(true);
    expect(callsOf(calls, "remove")).toEqual([]);
    expect(await removeFileObjects(client, [`${OWNER}/${SITE}/${MENU}`])).toBe(true);
    const refused = recorder({ remove: { error: { message: "no" } } });
    expect(await removeFileObjects(refused.client, [`${OWNER}/${SITE}/${MENU}`])).toBe(false);
  });
});

describe("reconcileSiteFiles", () => {
  it("sends what the document names and the bucket lacks, removes what it stopped naming", async () => {
    const stale = `${OWNER}/${SITE}/archivo-deadbeef.pdf`;
    const { client, calls } = recorder({
      list: { data: [{ name: MENU }, { name: "archivo-deadbeef.pdf" }], error: null },
    });
    const report = await reconcileSiteFiles(
      client,
      SITE_ARGS,
      [MENU, PRICES],
      Object.keys(HELD),
      blobFor,
    );
    expect(report.short).toEqual([]);
    expect(callsOf(calls, "upload").map((call) => call.args[0])).toEqual([
      `${OWNER}/${SITE}/${PRICES}`,
    ]);
    expect(callsOf(calls, "remove").map((call) => call.args[0])).toEqual([[stale]]);
  });

  it("counts a file the store refused, and one neither the bucket nor this browser holds", async () => {
    const { client } = recorder({
      upload: (path) => (path.endsWith(PRICES) ? { error: { message: "quota" } } : { error: null }),
    });
    const report = await reconcileSiteFiles(
      client,
      SITE_ARGS,
      [MENU, PRICES, "archivo-0badc0de.pdf"],
      Object.keys(HELD),
      blobFor,
    );
    expect(report.short.sort()).toEqual(["archivo-0badc0de.pdf", PRICES].sort());
  });
});

describe("fetchSiteFiles", () => {
  it("brings back what arrives and passes the sniff, and names what does not", async () => {
    const { client } = recorder({
      download: (path) =>
        path.endsWith(MENU)
          ? { data: new Blob([PDF]), error: null }
          : path.endsWith(PRICES)
            ? { data: new Blob([PNG]), error: null }
            : { data: null, error: { message: "not found" } },
    });
    const result = await fetchSiteFiles(client, SITE_ARGS, [MENU, PRICES, "archivo-0badc0de.pdf"]);
    expect(result.fetched).toEqual([{ file: MENU, bytes: PDF }]);
    expect(result.failed).toEqual([PRICES, "archivo-0badc0de.pdf"]);
  });
});
