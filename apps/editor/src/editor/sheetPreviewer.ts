import type { Previewer } from "./panelKit.tsx";
import { FONT_CSS_ATTRIBUTE, PAGE_CSS_ATTRIBUTE, splitFontFaces } from "./patchCanvas.ts";

/**
 * **An época under the mouse dresses the canvas before it is pressed** (sprint 45 día 9). The twin of
 * `themePreviewer`, for a choice that variables cannot carry: an época brings its colours, its letter, its
 * scale and its ornaments (ADR 0094), and the ornaments are rules, not values. What it never brings is
 * markup — `epochCss` and the theme's tokens are the whole difference — so the preview is **the stylesheet
 * the page would have**, `buildCss` of the document with that época, written into the canvas's two
 * `<style>` elements in place of theirs, and their own text put back on leaving. The document is not
 * touched, nothing is dispatched and no step of history opens.
 *
 * The same three rules keep it honest as the palette's:
 *
 * - **A patch wins, and it clears.** A patch rewrites both sheets from the document, so whatever the
 *   preview wrote is gone; `patchNow` calls `clear()` after every patch, which forgets what was saved.
 * - **Pressing keeps it, unless the press changes nothing.** The press writes the same época into the
 *   document, whose sheet is the very text the preview wrote — so the patch rewrites nothing and the
 *   preview is simply forgotten. Pressing the card the site already wears brings no patch, so that press
 *   restores instead.
 * - **One at a time.** A second preview puts the first back before it writes.
 *
 * The faces go where `patchCanvas` puts them: into their own sheet once a patch has split them out, and
 * inside the page's sheet before the first patch, as the first paint carries them.
 */

export interface SheetPreviewer<P> extends Previewer<P> {
  /** Forgets what the preview saved, whether or not one is showing: what a patch does, because the
   * document now says what the sheets are. */
  clear(): void;
}

interface Saved {
  page: HTMLStyleElement;
  pageText: string;
  fonts: HTMLStyleElement | null;
  fontsText: string;
}

export function sheetPreviewer<P>(
  documentOf: () => Document | null | undefined,
  sheetFor: (preview: P) => string,
): SheetPreviewer<P> {
  let saved: Saved | null = null;
  const end = (mode: "restore" | "keep") => {
    const was = saved;
    saved = null;
    if (!was || mode === "keep" || !was.page.isConnected) return;
    was.page.textContent = was.pageText;
    if (was.fonts?.isConnected) was.fonts.textContent = was.fontsText;
  };
  return {
    show(preview) {
      end("restore");
      const doc = documentOf();
      const page =
        doc?.querySelector<HTMLStyleElement>(`style[${PAGE_CSS_ATTRIBUTE}]`) ??
        doc?.head?.querySelector<HTMLStyleElement>("style");
      if (!doc || !page) return;
      const fonts = doc.querySelector<HTMLStyleElement>(`style[${FONT_CSS_ATTRIBUTE}]`);
      saved = {
        page,
        pageText: page.textContent ?? "",
        fonts,
        fontsText: fonts?.textContent ?? "",
      };
      const css = sheetFor(preview);
      if (fonts) {
        const split = splitFontFaces(css);
        fonts.textContent = `\n${split.fonts}\n`;
        page.textContent = `\n${split.page}\n`;
      } else {
        page.textContent = `\n${css.trimEnd()}\n`;
      }
    },
    end,
    clear() {
      saved = null;
    },
  };
}
