/**
 * **The three widths a published page is held to** (protocol Part 8.5): the narrowest phone the
 * dossier names, a tablet held upright, and the desktop the canvas shows. Written once, here, since
 * sprint 44 día 3: the corpus's overflow suite (`test/overflow.browser.test.ts`) and the editor's check
 * before a download (`overflowCheck.ts`) both read this list, where until then each typed its own.
 *
 * Here and not in the editor because the renderer may import nothing of the editor's, and the widths
 * are a fact about the page it writes: the breakpoint at 720 sits between the first two. A constant,
 * not a stylesheet value, so it never reaches a client's site.
 */
export const SWEEP_WIDTHS = [320, 768, 1280] as const;

export type SweepWidth = (typeof SWEEP_WIDTHS)[number];
