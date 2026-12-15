import type { KeyPress } from "./shortcuts.ts";

/**
 * **Tab inside the section that holds the keyboard is the editor's, in every engine** (ADR 0052,
 * note of sprint 45 día 2).
 *
 * ADR 0052 §2 made a section's insides stops only while it holds the keyboard, and left the walk
 * through them to the browser: Tab from the holder entered its stops in document order. That is true
 * of Chromium and Firefox. **Safari's Tab stops on form fields only** unless «Pulsar Tab para
 * resaltar cada elemento» is on: it skips links, and it skips buttons even with the explicit
 * `tabindex="0"` the verbs carry. Measured with the engines tour (sprint 44 día 10, and again on 15
 * December 2026 before this change, WebKit 26.6): Tab from a chosen section went
 * through its texts, the text bar's grip and the buttons of a line — each one a focus the editor
 * moves itself — and never reached «Subir», «Bajar», «Duplicar» or «Campos», which are buttons the
 * browser was left to find. The help line says «Tab: lo de esta sección».
 *
 * So the editor carries the keyboard through the holder itself: the section first, then every stop
 * inside it in document order, which is exactly the order Chromium's own Tab gives — the verbs'
 * cluster is the section's first child, so they come first, as §2 says. Nothing changes where the
 * browser already did this; where it did not, the verbs are stops.
 *
 * The decisions are here, with no listener: what counts as the canvas's Tab, which elements are the
 * holder's stops, and where a press goes from where the focus is. `Editor.tsx` keeps the wiring.
 */

/**
 * Tab, forward or with Shift, and **with or without ⌥**: ⌥Tab is the key that walks every control in
 * Safari, and it walks the same stops in the same order. Never with ⌘ or Ctrl, which belong to the
 * browser (Ctrl+Tab changes tab) and the system.
 */
export function isCanvasTab(press: KeyPress): boolean {
  return press.key === "Tab" && !press.ctrlKey && !press.metaKey;
}

/**
 * Whether an element is drawn at all. A stop that has no box — `display: none`, a closed
 * `<details>`'s insides — is skipped, as the browser's own Tab skips it. Injected in the tests,
 * where nothing is laid out.
 */
export type Drawn = (el: Element) => boolean;
const drawnByLayout: Drawn = (el) => el.getClientRects().length > 0;

/**
 * The holder's stops in the order Tab walks them: **the section itself first**, then every element
 * inside it that matches `selector` and is a stop right now — `tabIndex` of 0 or more, not a disabled
 * control, not inside an `inert` subtree, and drawn. `applyCanvasStops` decides the `tabindex`es; this
 * only reads them, so the two cannot disagree about what a stop is. The text bar's controls are at
 * `-1` and its grip at `0`, so the grip is a stop where the bar sits in the document and the rest of
 * the bar is not, which is the bar's own contract (ADR 0052 §3).
 */
export function holderStops(
  section: HTMLElement,
  selector: string,
  drawn: Drawn = drawnByLayout,
): HTMLElement[] {
  const inside = [...section.querySelectorAll<HTMLElement>(selector)].filter(
    (el) =>
      el.tabIndex >= 0 &&
      !(el as HTMLButtonElement).disabled &&
      el.closest("[inert]") === null &&
      drawn(el),
  );
  return [section, ...inside];
}

/**
 * Where Tab goes from `active` among `stops` — the next stop after it in document order, or with
 * Shift the last one before it — or `null` when there is none in that direction. `null` leaves the
 * press to the browser, whose Tab then leaves the section and the canvas as it always did: forward
 * from the last stop, and backward from the section itself.
 *
 * **By document position, not by index**, so a focus on something that is not one of the stops — a
 * text clicked while it was at `-1`, a control a patch has just replaced — still steps to its
 * neighbour. The section precedes everything inside it, which is what puts it last on the way back.
 */
export function holderTabTarget(
  stops: readonly HTMLElement[],
  active: HTMLElement,
  backward: boolean,
): HTMLElement | null {
  if (backward) {
    for (let i = stops.length - 1; i >= 0; i -= 1) {
      const stop = stops[i];
      if (stop && stop !== active && precedes(stop, active)) return stop;
    }
    return null;
  }
  for (const stop of stops) {
    if (stop !== active && precedes(active, stop)) return stop;
  }
  return null;
}

/** Whether `a` comes before `b` in document order — an ancestor comes before what it contains. */
function precedes(a: Node, b: Node): boolean {
  return (a.compareDocumentPosition(b) & a.DOCUMENT_POSITION_FOLLOWING) !== 0;
}
