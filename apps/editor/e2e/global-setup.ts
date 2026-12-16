import { startEditorServer, stopEditorServer } from "./server.ts";

/**
 * **One editor for every walk file** (sprint 45 día 6). Until the walks were split there was one file,
 * and its own `beforeAll` started `next dev` and its `afterAll` stopped it. With two files each would
 * start one, and two `next dev` on this project fight over `.next` (`server.ts` says so) — and each
 * would pay the cold compile again. So the server is the e2e project's `globalSetup`: started once
 * before the first file, stopped after the last, and every file only launches its own browser.
 */
export async function setup(): Promise<void> {
  await startEditorServer();
}

export function teardown(): void {
  stopEditorServer();
}
