"use client";

import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import es from "../locales/es.json" with { type: "json" };
import { accountSentence } from "./accountSentence.ts";
import type { SwitchNotice } from "./designTools.ts";
import { HelpLine } from "./HelpLine.tsx";
import type { HelpLineSays } from "./helpLine.ts";
import { leave } from "./leaving.ts";
import { wireMagnet } from "./magnet.ts";
import { DESKTOP_LAYOUT_WIDTH, desktopLayoutWidth, NARROWEST_WIDTH } from "./overflowCheck.ts";
import { overscrollFor } from "./overscroll.ts";
import {
  DOT_RADIUS,
  dotPositions,
  FAN_GRACE_MS,
  HUB_DISC,
  HUB_INTENT_MS,
  HUB_INTENT_SLOP,
  HUB_STRIP,
  hullClip,
  SECTIONS_CAP,
  SINGLE_ARC_MAX,
  sectionsRing,
  TOOLS_SPOKE,
  toolsRing,
} from "./radialMenu.ts";
import {
  escapeStaysIn,
  focusAfterPanelClose,
  RAIL_ORDER,
  type RailItemId,
  type RailLayout,
  STUDIO_TOOLS,
  toolsFor,
} from "./railLayout.ts";
import { wireRipples } from "./ripple.ts";
import { fanKeyAction } from "./sectionKeys.ts";

/**
 * **The one rule every in-flow rail panel has to obey: fit the row, and scroll what does not fit.**
 *
 * The row below is `overflow-hidden`, so a panel taller than it is not merely cut off at the
 * bottom — the flex line pushes it out of view at *both* ends, and nothing anywhere can be
 * scrolled to reach the rest. Measured in Chromium on 5 October 2026, `Listas` holding one list
 * of six fichas in a 1280x720 window, which is what the guard in `e2e/critical-flows.e2e.test.ts`
 * reports when the three classes below are taken away again:
 *
 * | | before | after |
 * |---|---|---|
 * | content below the last visible pixel | **97px** | 0 |
 * | content above it — the panel's own heading | **119px** | 0 |
 * | scrollable ancestor | **none** | the panel |
 *
 * The second row is the half that is easy to miss: this was never only a missing scrollbar at the
 * bottom. The panel's box sat at y=-77 with its row's top at y=82, so «Listas reutilizables» was
 * off the top of the window.
 *
 * `Listas`, `Páginas` and `Fotos` each shipped without it and `Estilo` and `Diseño` each carried
 * their own copy — which is the shape of a constraint that belongs to whoever *places* the panel,
 * so it lives here, next to the `{panel}` that renders it, and the five share one spelling.
 *
 * **This is not the Safari scrollbar fix and does not overlap with it.** `globals.css` makes
 * WebKit *draw* a bar on a box that scrolls; this decides which boxes scroll at all. A panel with
 * neither has nothing to draw, which is why `Listas` stayed unreachable in every browser after
 * that fix — Chrome included. Reported against Safari on 5 October 2026 because that is where it
 * was being looked at.
 *
 * **Every panel is on this list now.** `SharePanel` and `FieldsPanel` were once exempted here,
 * «`fixed` to the viewport rather than placed in the row, so they pin their own height and already
 * scroll» — true of both when it was written, and of neither since: `SharePanel` moved into the row
 * on sprint 22 and `FieldsPanel` on sprint 24 día 3, both for the same reason, that a panel drawn
 * over the page being edited hides what is being edited.
 */
export const panelShell = "max-h-full self-start overflow-y-auto";

/**
 * **Why this file carries `data-testid` at all, which nothing else in the app does.**
 *
 * The browser guards used to find the rail and the canvas row by their Tailwind utilities —
 * `div[class*="w-20"][class*="shrink-0"]`, `div[class*="flex-grow"][class*="gap-6"]`. That reads
 * as harmless and is not: it makes a utility class part of the test contract, so restyling the
 * chrome breaks tests that have nothing to say about the restyle, and — worse — a selector that
 * silently stops matching takes its assertions with it. These four hooks name what the thing *is*
 * instead, so the styling above them is free to change.
 *
 * Only for boxes with no accessible name of their own. Everything a person can see or press is
 * still found by role and Spanish label in the tests, which is the better selector and stays.
 */

/**
 * The editor's chrome (mockup 08): a 58px top bar, an 80px left rail, and the canvas in
 * between. Built with Tailwind against the `--ui-*` tokens of ADR 0015 (`globals.css`'s
 * `@theme inline` block), not a palette of Tailwind's own — the same rule the rest of this
 * app's inline styles already followed, now expressed as utility classes instead.
 *
 * Two things the mockup draws that this does not, and why:
 * - **No second page tab, no "+" button.** The mockup shows `Inicio`, `Servicios` and an add-page
 *   control next to a `PÁGINAS: FASE 2` badge — but this document has exactly one page, and a
 *   button that adds a page nothing can hold yet is the same dead-button mistake sprint 1 kept
 *   refusing. `Inicio` is drawn alone, as the one real tab.
 * - **No site-preview nav bar inside the canvas card.** The mockup's `Inicio Servicios Galería
 *   Contacto Reserva` strip is what a real multi-page site's own navigation would show — ours
 *   does not generate one, so drawing it would be furniture advertising links that go nowhere.
 *
 * **`Estilo` is live as of sprint 4, and the rail is interactive for the first time.** It was
 * dimmed here through phase 1 on purpose — protocol Part 14 puts "Estilo global" in phase 2, and
 * the badge existed so nobody implemented it early by reading the screen. What changed is that
 * phase 1's acceptance criterion has been measured (`docs/sessions/2026-09-27-conchi.md`: eight
 * minutes to the ZIP, unaided) and the same session named the gap: «necesita trabajo visual…
 * colores». This is phase 2's own list in its own order, so it needs no phase-boundary ADR the way
 * the cover photo did (ADR 0018) — that one overtook phase 1 while phase 1 was unfinished.
 *
 * ~~`Páginas` and `Fotos` stay as they were, and stay **non-interactive elements rather than disabled
 * buttons**. A disabled button says "not right now"; these are not buttons at all yet, and the
 * `Fase 2` badge under them is what says so.~~ **Both became real rail items — `Páginas` in sprint 5,
 * `Fotos` in sprint 6 — and this paragraph went on describing them as placeholders until the sprint-14
 * closeout read it against the code.** `docs/design/REVIEW.md` carried the identical stale claim, which
 * is what made it findable: two copies of one sentence are easier to catch than one.
 *
 * **The rule it states is intact and still the reason nothing here is drawn disabled**: a disabled
 * button says "not right now", and drawing one would be the dead-button mistake with an attribute over
 * it. That is why the two items the design-tools switch adds, `Diseño` and `Listas`, are **absent**
 * rather than dimmed when it is off (ADR 0025 §6).
 *
 * Undo and redo are live from day 2; they grey out when there is nothing to go back or forward
 * to, which is the honest state and not a placeholder. The `Guardado` tick is live from day 3
 * too, and says `Guardado en este navegador` rather than the mockup's bare `Guardado` — a name
 * this specific, so nobody reads a guarantee across devices or accounts into a `localStorage`
 * autosave that has neither (the trade-off, and why it is acceptable for this phase, is written
 * up in ADR 0012). Before the first save attempt resolves the slot is empty, never a claim not
 * yet earned; if a save fails — a full or disabled store — it says `No guardado` instead of
 * continuing to show green.
 */

export type SaveStatus = "saved" | "unsaved" | null;

/**
 * Where the last save landed, which is a different question from whether it landed.
 *
 * ADR 0012 tied `Guardado en este navegador` to the guarantee it had, «precisely so nobody reads a
 * cross-device guarantee into it». ADR 0034 §10 changes the guarantee and therefore the sentence —
 * and §5 adds the half that would otherwise be discovered on another computer: **the document
 * travels and the photos do not.** So the account label says both.
 */
export type SavedWhere = "browser" | "account";

const RAIL_ICONS = {
  sections: (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3l9 5-9 5-9-5z" />
      <path d="M3 13l9 5 9-5" />
    </svg>
  ),
  style: (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <circle cx="9" cy="10" r="1.2" />
      <circle cx="15" cy="10" r="1.2" />
      <circle cx="12" cy="15" r="1.2" />
    </svg>
  ),
  pages: (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M9 8h6" />
      <path d="M9 12h6" />
    </svg>
  ),
  photos: (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="M21 16l-5-5L6 20" />
    </svg>
  ),
  /** The grid, because that is the whole of what this panel is about (rule 4). Drawn from mockup
   * 16's own icon rather than invented. */
  design: (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M9 3v18" />
      <path d="M3 9h18" />
    </svg>
  ),
  // A bar with three short marks under it: the header of a page and its entries — the thing the
  // panel is about (ADR 0057), not the three-line «hamburger», which on a phone means «open a menu»
  // and would promise the rail item does something it does not.
  menu: (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="6" rx="1.5" />
      <path d="M5 15h3M10.5 15h3M16 15h3" />
      <path d="M3 20h18" />
    </svg>
  ),
  share: (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  ),
  // Three lines with a bullet each, which is a list: the thing the panel is about, drawn as the
  // owner would draw it. Not a stack of cards or a database icon — a list.
  collections: (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 6h11" />
      <path d="M9 12h11" />
      <path d="M9 18h11" />
      <path d="M4.5 6h.01" />
      <path d="M4.5 12h.01" />
      <path d="M4.5 18h.01" />
    </svg>
  ),
} as const;

/**
 * What the rail can select.
 *
 * The comment this replaces said «`Páginas` and `Fotos` are not here: a value the rail cannot take
 * is not a state the app has to handle» — which stopped being true when both shipped, and stayed in
 * the file regardless. The rule it was stating is still the right one and now applies to `design`:
 * it is a value the rail can take **only while the design tools are on**, which `EditorShell` is
 * what enforces, and `Editor` falls back to `sections` if the tools go off while it is open.
 */
export type { RailItemId } from "./railLayout.ts";

/**
 * **The slot's hold on the panel it shows, so a panel that goes is seen to go** (sprint 35 día 2).
 *
 * It renders its panel and nothing else — no box of its own, so the row keeps exactly the children
 * the walks read: the canvas first, the open panel last. Keyed by `panelKey`, it is removed when
 * the panel is closed or replaced by another, and its layout cleanup runs in the instant before
 * React removes the panel's own node: the one moment that node is still on the page with its size
 * and scroll, which is what `leave` copies to draw its exit. Removal before insertion, in React's
 * commit, is what makes «the row's last child» the panel going away even when the next one is
 * arriving in the same render.
 *
 * **The room goes with the panel, not with its copy** — David's adjustment 2. The copy is drawn in
 * the body over the box the panel had, so the canvas takes the room back on the first frame of the
 * exit and the zoom changes once; a panel replaced by another keeps the slot at its width and the
 * zoom does not change at all.
 */
/** Longer than the last row's arrival (5 × 40 + 120 = 320 ms), with room for a slow frame. */
const PANEL_ROWS_MS = 450;

function PanelHost({
  row,
  children,
}: {
  row: RefObject<HTMLElement | null>;
  children: React.ReactNode;
}) {
  useLayoutEffect(
    () => () => {
      const box = row.current;
      const node = box?.lastElementChild;
      if (box && node && node !== box.firstElementChild) leave(node, "panel", box);
    },
    [row],
  );
  /**
   * **And a panel that comes is seen to arrive row by row** (sprint 36 día 5): marked
   * `data-ui-rows` the moment it is in the row, so its blocks fade in one after another, and unmarked
   * once the last of them has landed, so a block that appears later — an option chosen — is not
   * held back by a queue that has already gone (`globals.css`).
   */
  useLayoutEffect(() => {
    const box = row.current;
    const node = box?.lastElementChild;
    if (!box || !node || node === box.firstElementChild) return;
    node.setAttribute("data-ui-rows", "");
    const done = setTimeout(() => node.removeAttribute("data-ui-rows"), PANEL_ROWS_MS);
    return () => clearTimeout(done);
  }, [row]);
  return <>{children}</>;
}

/**
 * **A resting rail item has no box, and that is the change.**
 *
 * Every item used to sit in its own 46px square with a visible 1px border, selected or not — seven
 * boxes down the edge of the screen at the time (eight items since sprint 30 added «Menú»), each one
 * drawing attention it had not earned, and a selected state that amounted to "the box turns blue". Boxing what is not chosen is the habit that dates a
 * toolbar faster than any colour does.
 *
 * Now the square is drawn **only** when the item is chosen or the pointer is on it, so the rail at
 * rest is icons and words, and the one box that exists means something. The geometry
 * REVIEW.md records — 80px rail, 46×46 target — is untouched: this is paint, not layout, and the
 * press target is the same size it always was.
 *
 * The chosen item carries more than one cue: the brand surface and the rule down the rail's inner
 * edge — one mark for the whole rail since sprint 35 día 2, sliding from item to item (`rail-mark`
 * in the shell) — and the label's weight and deep blue, which stay on the item. Any of them is
 * enough on its own, which is what keeps it legible to someone who cannot separate the blue from
 * the grey.
 */
function RailIcon({ icon, active }: { icon: keyof typeof RAIL_ICONS; active: boolean }) {
  return (
    <span
      data-rail-tile=""
      className={
        // `ui-ripple`: the tile is what looks like the button, so the ring is drawn in it wherever
        // the item is pressed (sprint 36 día 6, `editor/ripple.ts`).
        "ui-interactive ui-ripple flex h-[46px] w-[46px] items-center justify-center rounded-ui border phone:h-7 phone:w-10 " +
        "outline-2 outline-offset-2 outline-transparent group-focus-visible:outline-ui-brand " +
        // The chosen item's tint is the rail's one sliding mark, under this square (sprint 35 día
        // 2), so the square itself stays clear. Its icon is the deep blue rather than the bright:
        // for the 180 ms the mark is on its way the icon stands on white, and the deep blue reads
        // on white and on the tint alike, which the bright one does not as words (it is a graphic
        // here, and the guard in `chromeContrast.test.ts` keeps the bright one for its own tint).
        (active
          ? "border-transparent bg-transparent text-ui-brand-deep"
          : "border-transparent bg-transparent text-ui-muted group-hover:bg-ui-bg group-hover:text-ui-ink")
      }
    >
      {RAIL_ICONS[icon]}
    </span>
  );
}

/** `phase2` went with `RailPhase2` on sprint 6 day 2. It was the dimmed grey a rail item wore
 * while its feature did not exist, and every one of the four now does — so the shade had no
 * caller left, and a prop nothing passes is the dead-button mistake wearing a different costume. */
function RailLabel({ label, active }: { label: string; active: boolean }) {
  return (
    <span
      className={
        "ui-interactive text-[11px] font-medium " +
        (active ? "font-semibold text-ui-brand-deep" : "text-ui-muted group-hover:text-ui-ink")
      }
    >
      {label}
    </span>
  );
}

/**
 * One of the two rail items that does something.
 *
 * `aria-pressed` rather than a tab role: these two are mutually exclusive modes, and the toggle
 * pattern is already what `DeviceToggle` below uses for exactly the same shape of choice. A real
 * `tablist` would need `tabpanel` ids and roving tabindex to be correct, and `Secciones` has no
 * panel of its own to point at — it is the canvas.
 */
function RailButton({
  icon,
  label,
  active,
  onSelect,
  entersAfter,
}: {
  icon: keyof typeof RAIL_ICONS;
  label: string;
  active: boolean;
  onSelect: () => void;
  /**
   * Milliseconds to hold this item back, for the two the design-tools switch adds.
   *
   * **Absent on the five that are always there**, which is the point: an item that was on screen
   * before the switch was pressed has not arrived, and animating it would say it had. Only the two
   * that genuinely appear get an entrance, one after the other, so the switch reads as adding
   * something rather than as the rail flickering.
   */
  entersAfter?: number;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      // Which tool, for the keyboard to come back to when its panel closes (sprint 42 día 3).
      data-tool={icon}
      onClick={onSelect}
      // `group` so the icon's square can answer a hover anywhere on the button, label included —
      // the whole item is one target, and it should feel like one. `relative` and `w-full` are for
      // the indicator: full width makes its left edge the rail's left edge, the same for every
      // item, which it would not be if the button shrank to fit labels of different lengths.
      //
      // **The ring moves to the icon, so `focus-visible:outline-none` here is not a ring removed.**
      // The global rule in `globals.css` would draw it around this button, which is 80px wide and
      // two lines tall — a rectangle across the whole rail that reads as a glitch. The icon square
      // takes it instead, two lines below, which is the shape the eye expects.
      className={`group relative flex w-full cursor-pointer flex-col items-center gap-[5px] border-0 bg-transparent p-0 focus-visible:outline-none phone:w-auto phone:flex-1 phone:gap-[3px] ${
        entersAfter === undefined ? "" : "ui-enter-up"
      }`}
      style={
        entersAfter === undefined
          ? undefined
          : ({
              animationDelay: `${entersAfter}ms`,
              /**
               * The height this item occupies in the rail, so it can start folded away under the
               * one above and open into place — which is what makes the switch below ride down
               * instead of jumping.
               *
               * Measured rather than guessed: a rail item is 68px and the rail's own `gap-3.5` is
               * 14. If either changes this overshoots or undershoots *during* the animation only —
               * the end state is `margin-top: 0` either way, so a stale number can look wrong for
               * 180ms but can never leave the rail wrong.
               */
              "--ui-enter-offset": "82px",
            } as React.CSSProperties)
      }
    >
      <RailIcon icon={icon} active={active} />
      <RailLabel label={label} active={active} />
    </button>
  );
}

/**
 * The design-tools switch, at the foot of the rail (ADR 0025 §4, mockup 16 band 1).
 *
 * **Turning them on asks what the tools do, not who the person is** — «¿Quieres colocar tú cada
 * elemento?» — and it is asked by the switch itself rather than sprung on anyone. An owner who never
 * presses it is never asked anything: ADR 0025 §1 promises they meet no control they did not ask
 * for, and a first-run dialog would break that promise on the way to keeping another one.
 *
 * > **This asked the trade until 1 October 2026, and that was wrong on its own terms.** The question
 * > was «¿Montas webs para otros?», from the dossier §4's point that «ante "básico o avanzado" mucha
 * > gente miente hacia arriba» — true about *levels*, and the fix it suggested does not follow.
 * > Asking who somebody is and granting the capability for the answer means **anyone who wants the
 * > capability says yes**, so the question filtered nobody while looking as though it did. Session 3
 * > watched a car workshop's owner read it and answer «Sí, enciéndelas»; nothing about that was a
 * > misunderstanding, and nothing was lost by it — §1 is kept by the press, not by the wording.
 * > Describing the tools makes the answer accurate rather than aspirational, and gives the person
 * > deciding the information instead of a label. ADR 0025's amendment, accepted by David.
 *
 * Turning them **off** asks nothing. Nobody needs talking out of a setting.
 *
 * The rail is not where this belongs by aesthetics: `EditorShell`'s top bar is the row sprint 7 day
 * 7 measured overflowing, and a labelled switch would add about 110px to it.
 */
function DesignToolsSwitch({
  on,
  notice,
  asking,
  onAsk,
  onDismiss,
  onChange,
}: {
  on: boolean;
  /**
   * Whether this browser agreed to remember the switch.
   *
   * `false` means one thing only: a `localStorage` write was refused — a private window, blocked
   * site data. The tools are still on, because the switch the editor obeys is React state; what is
   * gone is the next visit. So the notice says that and nothing stronger.
   */
  notice: SwitchNotice;
  /** Whether the trade question is open. Held by the caller so that pressing a rail item, or
   * anything else that moves the person along, can close it. */
  asking: boolean;
  onAsk: () => void;
  onDismiss: () => void;
  onChange: (on: boolean) => void;
}) {
  /**
   * **Where the question goes, and why it cannot simply sit next to the switch.**
   *
   * It used to be `absolute … left-full`, which puts it just outside the rail's right edge — and
   * that worked until the rail was given `overflow-y: auto` so its own items could be reached in a
   * short window (PR #172). Overflow clips on both axes: `overflow-y: auto` computes `overflow-x`
   * to `auto` too, so the card was still rendered, still 300×267, and **303px of it lay outside
   * the box that clips** — invisible, with nothing to scroll to since it is not in the flow.
   *
   * To the owner that read as a dead switch: press it, and nothing happens.
   *
   * `position: fixed` is what gets out of an ancestor's overflow — its containing block is the
   * viewport — so the card is placed against the switch's measured rectangle instead of against
   * its parent. Measured rather than assumed because the switch's vertical position depends on how
   * many rail items the design-tools state is showing.
   */
  const anchor = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; bottom: number } | null>(null);

  useLayoutEffect(() => {
    if (!asking) return;
    const box = anchor.current?.getBoundingClientRect();
    if (box)
      setAt({
        left: Math.round(box.right + 4),
        bottom: Math.round(window.innerHeight - box.top + 4),
      });
  }, [asking]);

  return (
    <div ref={anchor} className="relative flex flex-col items-center gap-[5px] pt-1.5">
      {/* Directly under the four items, divided from them — not pushed to the bottom of the rail
          with `mt-auto`, which is what «al pie del raíl» first suggested and what walking it in a
          browser ruled out. The rail is full height, so the bottom is 842px down at 1440×900: the
          switch ended up alone in a corner 600px from anything else, which is not separation but
          concealment. It is also the corner the dev overlay occupies, which is only a nuisance for
          a test — but browser chrome tends to gather there too, and that is not. The mockup draws
          it here, and the mockup's rail card is content-height, so this is the reading its picture
          actually shows. */}
      <span className="mb-1 h-px w-[52px] bg-ui-border" />
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={es["editor.designTools.label"]}
        onClick={() => (on ? onChange(false) : onAsk())}
        // `translate-x` on the thumb rather than `justify-start`/`justify-end` on the track: the
        // old pair gave the thumb nothing to animate, so a switch — the one control in the chrome
        // whose whole job is to show a state changing — teleported. The travel is the track's
        // 34px less its 2px padding either side less the 15px thumb.
        //
        // And the «off» track was `--ui-border` at 1.19:1, which is a switch you cannot see is
        // off. `--ui-border-strong` is the same slate at 3.02:1 against the rail behind it.
        className={
          "ui-interactive flex h-[19px] w-[34px] shrink-0 cursor-pointer items-center rounded-full border-0 px-0.5 " +
          (on ? "bg-ui-brand" : "bg-ui-border-strong")
        }
      >
        <span
          className={
            "ui-interactive h-[15px] w-[15px] rounded-full bg-white shadow-ui-1 " +
            (on ? "translate-x-[15px]" : "translate-x-0")
          }
        />
      </button>
      <span
        className={
          "text-center text-[9px] leading-[1.25] " +
          (on ? "font-semibold text-ui-brand-deep" : "font-medium text-ui-muted")
        }
      >
        {es["editor.designTools.label"]}
      </span>

      {/* Under the label, and only when the tools are **on** and a write was refused. Both halves
          matter: «off» survives a browser that stores nothing, because nothing stored *is* off, so a
          notice there would be false. The rail is 9px-text narrow, so the line is three words and
          the sentence that explains it is the `title` — the same division the `Diseño` rail item's
          own note uses. Amber rather than red: nothing is broken now, and a red line beside a switch
          that just worked would be the overstatement this fixes. */}
      {/**
       * **Which sentence, and the whole point of there being two.**
       *
       * These used to be one, drawn from one boolean that two unrelated failures could set. The
       * account's failure then drew the browser's words — «este navegador no nos deja guardar la
       * preferencia», «la próxima vez que entres estarán apagadas» — while `localStorage` had just
       * accepted the value and the next visit would have had the tools on. Both halves false, from
       * the one part of this interface whose entire job is to admit that something was not saved.
       */}
      {on && notice !== "none" ? (
        <span
          title={
            notice === "browser"
              ? es["editor.designTools.notRememberedHelp"]
              : es["editor.designTools.notInAccountHelp"]
          }
          className="text-center text-[9px] font-semibold leading-[1.25] text-[#B45309]"
        >
          {notice === "browser"
            ? es["editor.designTools.notRemembered"]
            : es["editor.designTools.notInAccount"]}
        </span>
      ) : null}

      {asking ? (
        <div
          style={at ? { left: at.left, bottom: at.bottom } : undefined}
          className="fixed z-30 flex w-[300px] flex-col gap-3 rounded-ui-lg border border-ui-border bg-ui-surface p-4 text-left shadow-ui-3"
          // Hidden until it has been measured, so it never paints for one frame in the corner.
          hidden={at === null}
        >
          <span className="text-[15px] font-bold text-ui-ink">
            {es["editor.designTools.ask.title"]}
          </span>
          <span className="text-[13px] leading-snug text-ui-muted">
            {es["editor.designTools.ask.body"]}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onChange(true)}
              className="ui-interactive h-[38px] flex-grow cursor-pointer rounded-ui bg-ui-brand text-[13px] font-semibold text-white hover:shadow-ui-2"
            >
              {es["editor.designTools.ask.yes"]}
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="ui-interactive h-[38px] flex-grow cursor-pointer rounded-ui border border-ui-border bg-ui-surface text-[13px] font-medium text-ui-ink hover:border-ui-border-strong hover:bg-ui-bg"
            >
              {es["editor.designTools.ask.no"]}
            </button>
          </div>
          {/* The same honesty as «Guardado en este navegador», and for the same reason: there are no
              accounts, so saying «tu cuenta» would claim a guarantee this does not have. */}
          {/* **The note swaps once we know the claim is false.** «Se guarda en este navegador» is
              true until a write is refused; after that, repeating it in a panel the person can
              reopen — turn the tools off, press again — would be the product insisting on something
              it has already been told is not so. */}
          <span className="border-t border-ui-border pt-2.5 text-xs leading-normal text-ui-muted">
            {/* `=== "browser"`, not «anything went wrong»: `ask.noteBlocked` says «este navegador
                no nos deja guardar la preferencia», which is only true of that one failure. When it
                is the account that refused, this browser *does* save it, and this note is correct
                exactly as written. */}
            {notice === "browser"
              ? es["editor.designTools.ask.noteBlocked"]
              : es["editor.designTools.ask.note"]}
          </span>
        </div>
      ) : null}
    </div>
  );
}

function DeviceToggle({
  device,
  onChange,
}: {
  device: "desktop" | "mobile";
  onChange: (device: "desktop" | "mobile") => void;
}) {
  return (
    <div className="flex gap-0.5 rounded-[9px] border border-ui-border p-[3px]">
      <button
        type="button"
        aria-label={es["editor.device.desktop"]}
        aria-pressed={device === "desktop"}
        onClick={() => onChange("desktop")}
        className={
          "flex h-7 w-8 items-center justify-center rounded-[6px] " +
          (device === "desktop" ? "bg-ui-brand-surface text-ui-brand" : "text-ui-muted")
        }
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="2" y="4" width="20" height="13" rx="2" />
          <path d="M8 21h8" />
        </svg>
      </button>
      <button
        type="button"
        aria-label={es["editor.device.mobile"]}
        aria-pressed={device === "mobile"}
        onClick={() => onChange("mobile")}
        className={
          "flex h-7 w-8 items-center justify-center rounded-[6px] " +
          (device === "mobile" ? "bg-ui-brand-surface text-ui-brand" : "text-ui-muted")
        }
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="7" y="2" width="10" height="20" rx="2" />
          <path d="M11 18h2" />
        </svg>
      </button>
    </div>
  );
}

/** «Herramientas», the second ring's way back to the first: four tiles, the tools as a set (ADR 0073). */
const TOOLS_ICON = (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
  </svg>
);

/** Each rail item's word, by its id: the hub says the open tool's, and a spoke says its own. */
const RAIL_LABELS: Record<RailItemId, string> = {
  sections: es["editor.rail.sections"],
  style: es["editor.rail.style"],
  pages: es["editor.rail.pages"],
  menu: es["editor.rail.menu"],
  share: es["editor.rail.share"],
  photos: es["editor.rail.photos"],
  design: es["editor.rail.design"],
  collections: es["editor.rail.collections"],
};

/**
 * **The switch between the two layouts of the rail** (ADR 0072, sprint 37 día 2), at the rail's foot
 * under the design-tools switch, and drawn the same way: a track, a thumb, a word under it.
 *
 * It asks nothing in either direction: the radial menu adds no capability and removes none, so
 * there is no question to answer before it — the press is the answer. **The note is honest about
 * where the choice is kept**: «Se guarda en este navegador, no en tu cuenta», in the `title` with
 * the sentence that says what the menu does, and «No se recordará» under the word only when the
 * radial menu is on and this browser refused to keep it. Never for the fixed rail: nothing stored
 * *is* the fixed rail, so a browser that stores nothing keeps it perfectly.
 */
function RailLayoutSwitch({
  layout,
  refused,
  tooMany,
  onChange,
  buttonRef,
}: {
  layout: RailLayout;
  refused: boolean;
  /** The open page has more sections than the second ring holds (ADR 0073): the title says so. */
  tooMany: boolean;
  onChange: (layout: RailLayout) => void;
  buttonRef: React.Ref<HTMLButtonElement>;
}) {
  const radial = layout === "radial";
  return (
    <div className="relative flex flex-col items-center gap-[5px] pt-1.5">
      <span className="mb-1 h-px w-[52px] bg-ui-border" />
      <button
        ref={buttonRef}
        type="button"
        role="switch"
        aria-checked={radial}
        aria-label={es["editor.rail.layout.label"]}
        title={`${es["editor.rail.layout.title"]} ${tooMany ? `${es["editor.rail.layout.tooMany"]} ` : ""}${es["editor.rail.layout.note"]}`}
        onClick={() => onChange(radial ? "fixed" : "radial")}
        className={
          "ui-interactive flex h-[19px] w-[34px] shrink-0 cursor-pointer items-center rounded-full border-0 px-0.5 " +
          (radial ? "bg-ui-brand" : "bg-ui-border-strong")
        }
      >
        <span
          className={
            "ui-interactive h-[15px] w-[15px] rounded-full bg-white shadow-ui-1 " +
            (radial ? "translate-x-[15px]" : "translate-x-0")
          }
        />
      </button>
      <span
        className={
          "text-center text-[9px] leading-[1.25] " +
          (radial ? "font-semibold text-ui-brand-deep" : "font-medium text-ui-muted")
        }
      >
        {es["editor.rail.layout.label"]}
      </span>
      {radial && refused ? (
        <span
          title={es["editor.rail.layout.notRememberedHelp"]}
          className="text-center text-[9px] font-semibold leading-[1.25] text-[#B45309]"
        >
          {es["editor.rail.layout.notRemembered"]}
        </span>
      ) : null}
    </div>
  );
}

/**
 * **The rail in the layout the owner switched away from is seen to leave** (ADR 0072). Rendered
 * inside each layout's `<nav>`, so its cleanup runs in the instant before React removes that nav —
 * the one moment it is still on the page — and hands it to `leave`, which draws a copy fading over
 * the box it had while the other layout rises. The nav is found as the row's first child rather
 * than by a ref, because React takes a deleted element's ref off before its children's cleanups run.
 * `leave` draws nothing when the row went too (the editor closing) or under reduced motion.
 */
function RailLeaves({ row }: { row: RefObject<HTMLElement | null> }) {
  useLayoutEffect(
    () => () => {
      const box = row.current;
      const nav = box?.firstElementChild;
      if (box && nav?.getAttribute("data-testid") === "rail") leave(nav, "rail", box);
    },
    [row],
  );
  return null;
}

/**
 * **The fan that folds is seen to fold** (sprint 37 día 5): rendered inside the fan, so its cleanup
 * runs in the instant before React removes it, and hands it to `leave`, which draws a copy closing
 * toward the hub where it stood (`[data-leaving="fan"]`, `--ui-fast`, never the spring). Found
 * through the strip, whose ref is still there — the fan's own is taken off before this runs. Nothing
 * when the strip went too (the layout switched, the editor closed), or under reduced motion.
 */
function FanLeaves({ nav }: { nav: RefObject<HTMLElement | null> }) {
  useLayoutEffect(
    () => () => {
      const box = nav.current;
      const fan = box?.querySelector('[data-testid="rail-fan"]');
      if (box && fan) leave(fan, "fan", box);
    },
    [nav],
  );
  return null;
}

/**
 * **The ring that goes is seen to fold into the hub** (sprint 37 día 5, the third scene): rendered
 * inside the faces' layer, which is keyed by its ring, so its cleanup runs in the instant before
 * React removes the layer of the ring that is going — and draws it as a copy folding toward the hub
 * while the new ring sprouts (`rb-scene-fan`). Nothing when the whole fan closed (the fan's own copy
 * is `FanLeaves`), and nothing under reduced motion, where the new ring fades in.
 */
function RingLeaves({ fan }: { fan: RefObject<HTMLElement | null> }) {
  useLayoutEffect(
    () => () => {
      const box = fan.current;
      const layer = box?.querySelector("[data-fan-faces]");
      if (box && layer) leave(layer, "ring", box);
    },
    [fan],
  );
  return null;
}

/**
 * **Give the hub the keyboard without it taking that as a reason to open** (sprint 37 día 3): the hub
 * opens its fan when the keyboard arrives on it, and a focus put there by the code — a pill pressed,
 * the fan folded by Escape, a panel closed — arrives looking exactly like the keyboard's after a key.
 * Marked for the length of the call, which is the length of the `focus` event it fires.
 */
function focusQuietly(hub: HTMLElement | null): void {
  if (!hub) return;
  hub.dataset["quietFocus"] = "1";
  hub.focus({ preventScroll: true });
  delete hub.dataset["quietFocus"];
}

/**
 * **The rail as a radial menu** (ADR 0072, sprint 37 día 2; David's decisions of 13 November 2026).
 *
 * A strip `HUB_STRIP` wide where the rail was, transparent, and in its vertical middle **the hub: the
 * tool that is open**, its icon on the brand's tint and its word under it, ringed by one dot per tool
 * so that it reads as more than one button. The dots never move. Resting the pointer on the hub —
 * `HUB_INTENT_MS` within `HUB_INTENT_SLOP` of where it stopped, so a pointer on its way across the
 * edge opens nothing — or pressing it, fans the rail's tools out to its right as pills on an arc
 * (`toolsRing`); pressing one makes it the hub and opens its panel beside the canvas, exactly as the
 * fixed rail does. Leaving the strip and the fan folds it after `FAN_GRACE_MS`, so crossing the gap
 * from the hub to a pill does not. Closed, the fan is not on the page at all: nothing of it covers a
 * pixel of the canvas.
 *
 * **The box that is pressed never travels** (David's adjustment approving the plan): each pill is a
 * `<button>` at its final place from its first frame, and what will move from sprint 37 día 5 on is
 * the face inside it (`data-spoke-face`). Today nothing moves: the fan appears and goes.
 *
 * **The fan's element is its hull** (`hullClip`): clipped to a circle around the hub, which clips its
 * hit-testing too, so the page beyond the arc stays under the pointer, and crossing from the hull to
 * the canvas is a `pointerleave` this document hears — the canvas is an `<iframe>`, and a pointer
 * inside it is heard by nobody here.
 *
 * **Open is a state of a context, not a flag** (`foldWhen`): opened for the tool, the design tools
 * and the device it was opened over, and closed by construction the moment any of them is different
 * — a panel closed from its own cross, the tools switched off, the canvas sent to the phone view —
 * so a fan whose pills no longer say what is true is never on the screen, not even for one render.
 */
function RadialRail({
  rail,
  tools,
  onRailChange,
  foldWhen,
  foot,
  leaves,
  className,
  style,
  hubRef: hub,
  onKeyboard,
  sections,
  onPointSection,
  onChooseSection,
}: {
  rail: RailItemId;
  tools: readonly RailItemId[];
  onRailChange: (item: RailItemId) => void;
  foldWhen: string;
  foot: React.ReactNode;
  leaves: React.ReactNode;
  className: string;
  style: React.CSSProperties | undefined;
  /** The hub, held by the shell so a panel closing can give it the keyboard back. */
  hubRef: RefObject<HTMLButtonElement | null>;
  /** Whether the keyboard is on the hub or a pill, for the help line's keys (ADR 0071). */
  onKeyboard?: (on: boolean) => void;
  /** The open page's sections, for the second ring (ADR 0073). */
  sections: readonly { id: string; name: string }[];
  /** The section a pill points at, drawn dashed in the canvas as chrome; `null` for none. */
  onPointSection?: ((sectionId: string | null) => void) | undefined;
  /** A section's pill pressed: the canvas goes to it and chooses it. */
  onChooseSection?: ((sectionId: string) => void) | undefined;
}) {
  const [openFor, setOpenFor] = useState<string | null>(null);
  const open = openFor === foldWhen;
  /**
   * **Which ring is shown** (ADR 0073). With «Secciones» as the hub the fan opens on the page's
   * sections — its second level — when there are between one and sixteen; otherwise, and after
   * «Herramientas», on the tools. The two rings never share the fan.
   */
  const [level, setLevel] = useState<"tools" | "sections">("tools");
  const sectionsFan = rail === "sections" ? sectionsRing(sections.map((s) => s.id)) : null;
  const ring: "tools" | "sections" = !sectionsFan ? "tools" : open ? level : "sections";
  const fan = ring === "sections" && sectionsFan ? sectionsFan : toolsRing(tools);
  const ids = fan.spokes.map((spoke) => spoke.id);
  const sectionName = new Map(sections.map((section) => [section.id, section.name]));
  const pointing = useRef(onPointSection);
  pointing.current = onPointSection;
  const fanBox = useRef<HTMLFieldSetElement>(null);
  /** The pill the keyboard is on, once an arrow has moved it; the open tool's until then. */
  const [fanAt, setFanAt] = useState<number | null>(null);
  /** The pill under the pointer or the keyboard, whose face is lit — the face is not inside its
   * button any more, so no `:hover` reaches it. */
  const [hot, setHot] = useState<string | null>(null);
  /**
   * **How the faces arrived** (sprint 37 día 5): `open` when the fan opened, and each face sprouts
   * from the hub; `scene` when «Herramientas» swapped the rings inside a view transition, which
   * carries the sprout itself — a face that also played its own entrance would move twice.
   */
  const [arrival, setArrival] = useState<"open" | "scene">("open");
  const navBox = useRef<HTMLElement>(null);
  /** A pill to give the keyboard to once the fan an arrow opened is on the page. */
  const pendingFocus = useRef<number | null>(null);
  // The keyboard enters the tools by the open tool, and the sections by the first of them.
  const entry = ring === "sections" ? 0 : Math.max(0, tools.indexOf(rail));
  const roving = fanAt ?? entry;
  const intent = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(
    null,
  );
  const grace = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** A press closed the fan with the pointer still on the hub: resting there must not reopen it
   * until the pointer has left. */
  const quiet = useRef(false);

  const clearIntent = () => {
    if (intent.current) clearTimeout(intent.current.timer);
    intent.current = null;
  };
  const clearGrace = () => {
    if (grace.current !== null) clearTimeout(grace.current);
    grace.current = null;
  };
  const fold = () => {
    clearIntent();
    clearGrace();
    setOpenFor(null);
  };
  const openFan = () => {
    setArrival("open");
    setFanAt(null);
    setLevel(sectionsFan ? "sections" : "tools");
    setOpenFor(foldWhen);
  };
  const focusSpoke = (index: number) => {
    setFanAt(index);
    const id = ids[index];
    if (id) fanBox.current?.querySelector<HTMLElement>(`[data-spoke="${CSS.escape(id)}"]`)?.focus();
  };
  /** Whether focus going to `next` has left the hub and its pills — the group a keyboard is «in». */
  const outsideTheGroup = (next: EventTarget | null) =>
    !(next instanceof Node) || !(hub.current?.contains(next) || fanBox.current?.contains(next));
  const arm = (x: number, y: number) => {
    clearIntent();
    intent.current = {
      x,
      y,
      timer: setTimeout(() => {
        intent.current = null;
        openFan();
      }, HUB_INTENT_MS),
    };
  };
  useEffect(
    () => () => {
      if (intent.current) clearTimeout(intent.current.timer);
      if (grace.current !== null) clearTimeout(grace.current);
    },
    [],
  );
  /**
   * **A tap on the canvas folds the fan** (sprint 37 día 3). The canvas is an `<iframe>`: a finger on
   * it is heard by nobody here, and a phone's browser does not always give a tapped button the focus
   * whose loss would say so. What it always does is take the focus into the frame, and the editor's
   * window hears that as its own `blur` — so while the fan is open, that folds it.
   */
  // biome-ignore lint/correctness/useExhaustiveDependencies: `fold` is rebuilt each render and only clears and closes
  useEffect(() => {
    if (!open) return;
    const view = hub.current?.ownerDocument.defaultView;
    if (!view) return;
    view.addEventListener("blur", fold);
    /**
     * **And Escape folds it from wherever the keyboard is** (sprint 43 día 4, F15): a fan opened by
     * the pointer resting on the hub, with the keyboard on the page's body or in a panel, had no key
     * to close it — Escape was heard only on the hub and its pills. Heard in capture on the window;
     * the hub and the pills keep their own Escape (which also puts the keyboard back on the hub), so
     * a press inside the group is left to them. Not `preventDefault`: an Escape that also lets go of
     * something elsewhere lets go of it.
     */
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !outsideTheGroup(event.target)) return;
      fold();
    };
    view.addEventListener("keydown", onEscape, true);
    return () => {
      view.removeEventListener("blur", fold);
      view.removeEventListener("keydown", onEscape, true);
    };
  }, [open]);
  /** Nothing is pointed at while the sections are not what the fan shows. */
  useEffect(() => {
    if (!(open && ring === "sections")) pointing.current?.(null);
  }, [open, ring]);
  // The pill an arrow opened the fan for, once it is on the page to take the keyboard.
  useLayoutEffect(() => {
    if (!open || pendingFocus.current === null) return;
    const index = pendingFocus.current;
    pendingFocus.current = null;
    focusSpoke(index);
  });

  const choose = (item: RailItemId) => {
    // The keyboard goes to the hub before the panel opens, so the panel remembers an element that
    // stays — the pill it was pressed from is about to be gone. Quietly: a hub that is given the
    // keyboard back by the code must not take it as a reason to open again.
    focusQuietly(hub.current);
    fold();
    if (item !== rail) onRailChange(item);
  };
  /** A section's pill: the fan folds and the canvas goes to the section and chooses it. */
  const chooseSection = (sectionId: string) => {
    fold();
    pointing.current?.(null);
    onChooseSection?.(sectionId);
  };
  /**
   * **«Herramientas», the way back to the first ring** (ADR 0073). Today it simply swaps the rings;
   * the swap becomes the third scene on sprint 37 día 5. A keyboard that pressed it lands on the open
   * tool's pill, which is where it would have entered the tools.
   */
  const toTools = (pressed: HTMLElement) => {
    const hadKeyboard = pressed.ownerDocument.activeElement === pressed;
    // **The keyboard to the hub first, quietly**: the pill it is on is about to be removed with its
    // ring. Chromium fires nothing when a focused element is removed (measured: without this line no
    // walk changes), but a browser that fires `blur` would see the focus leave the group and fold
    // the fan; on the hub it never left. Defensive, and said so. A keyboard that pressed
    // «Herramientas» goes on to the tools below.
    if (fanBox.current?.contains(pressed.ownerDocument.activeElement)) focusQuietly(hub.current);
    // **The third scene** (sprint 37 día 5): the sections' faces fold into the hub, as a copy, while
    // the tools' faces sprout from it as one layer (`rb-scene-fan` in the stylesheet). In CSS and not
    // as a view transition of the document, which was the plan's word and was measured against: for
    // the length of a document's view transition Chromium hit-tests the whole page to its root, so
    // for 400 ms nothing in the editor — not a pill, not «Descargar» — took a press.
    setArrival("scene");
    setFanAt(null);
    setHot(null);
    setLevel("tools");
    if (hadKeyboard) pendingFocus.current = Math.max(0, tools.indexOf(rail));
  };

  return (
    <nav
      ref={navBox}
      data-testid="rail"
      data-rail-layout="radial"
      aria-label={es["editor.rail.label"]}
      className={`${className}relative z-[12] flex w-14 shrink-0 flex-col items-center`}
      style={style}
      onPointerEnter={clearGrace}
      onPointerLeave={(event) => {
        if (event.pointerType === "touch") return;
        clearIntent();
        if (!open) return;
        clearGrace();
        grace.current = setTimeout(() => {
          grace.current = null;
          setOpenFor(null);
        }, FAN_GRACE_MS);
      }}
    >
      {leaves}
      <button
        ref={hub}
        type="button"
        data-testid="rail-hub"
        data-tool={rail}
        aria-expanded={open}
        aria-controls={open ? "rail-fan" : undefined}
        // The disc's centre on the row's middle: the fan is placed by the same point.
        style={{ top: `calc(50% - ${HUB_DISC / 2}px)` }}
        className="group absolute left-0 z-[2] flex w-14 cursor-pointer flex-col items-center gap-[5px] border-0 bg-transparent p-0 focus-visible:outline-none"
        /*
         * **The keyboard arriving on the hub opens the fan** (David, 13 November 2026: «enfocar el eje
         * abre»): `:focus-visible`, so a press with the mouse, which also focuses it, does not open it
         * twice, and never for a focus the code gave back (`focusQuietly`).
         */
        onFocus={(event) => {
          onKeyboard?.(true);
          const self = event.currentTarget;
          if (open || self.dataset["quietFocus"] === "1") return;
          if (self.matches(":focus-visible")) openFan();
        }}
        onBlur={(event) => {
          if (!outsideTheGroup(event.relatedTarget)) return;
          onKeyboard?.(false);
          if (open) fold();
        }}
        onKeyDown={(event) => {
          const action = fanKeyAction(event, { count: ids.length, at: -1, entry, open });
          if (action.kind === "ignore") return;
          event.preventDefault();
          if (action.kind === "fold") fold();
          else if (action.kind === "focus") focusSpoke(action.index);
          else {
            pendingFocus.current = action.index;
            openFan();
          }
        }}
        onPointerEnter={(event) => {
          if (event.pointerType === "touch" || quiet.current || open) return;
          arm(event.clientX, event.clientY);
        }}
        onPointerMove={(event) => {
          if (event.pointerType === "touch" || quiet.current || open) return;
          const at = intent.current;
          if (!at || Math.hypot(event.clientX - at.x, event.clientY - at.y) > HUB_INTENT_SLOP) {
            arm(event.clientX, event.clientY);
          }
        }}
        onPointerLeave={() => {
          clearIntent();
          quiet.current = false;
        }}
        onClick={() => {
          clearIntent();
          if (open) {
            quiet.current = true;
            fold();
          } else openFan();
        }}
      >
        <span className="relative flex h-[44px] w-[44px] items-center justify-center">
          <span className="ui-interactive ui-ripple flex h-full w-full items-center justify-center rounded-full bg-ui-brand-surface text-ui-brand-deep outline-2 outline-offset-2 outline-transparent group-focus-visible:outline-ui-brand">
            {RAIL_ICONS[rail]}
          </span>
          <svg
            data-testid="rail-dots"
            aria-hidden="true"
            width={HUB_STRIP}
            height={HUB_STRIP}
            viewBox={`${-HUB_STRIP / 2} ${-HUB_STRIP / 2} ${HUB_STRIP} ${HUB_STRIP}`}
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-ui-border-strong"
          >
            {dotPositions(tools.length).map((dot) => (
              <circle
                key={`${dot.x} ${dot.y}`}
                cx={dot.x}
                cy={dot.y}
                r={DOT_RADIUS}
                fill="currentColor"
              />
            ))}
          </svg>
        </span>
        {/* 10 px, where the fixed rail's words are 11: «Secciones» and «Compartir» in the strip's 56
            without being cut, measured in the first screenshot of the day («Seccio…» at 11). */}
        <span className="max-w-14 truncate text-[10px] font-semibold text-ui-brand-deep">
          {RAIL_LABELS[rail]}
        </span>
      </button>
      {open ? (
        // A `<fieldset>`, the group the platform has, with its border, padding and minimum width
        // taken off as the panels' own are (`StylePanel`): a named group of the pills, never a second
        // `<nav>` (the rail is the editor's one).
        <fieldset
          ref={fanBox}
          id="rail-fan"
          data-testid="rail-fan"
          data-ring={ring}
          data-arcs={ids.length > SINGLE_ARC_MAX ? 2 : 1}
          aria-label={
            es[ring === "sections" ? "editor.rail.fan.sections" : "editor.rail.fan.tools"]
          }
          className="absolute left-0 z-[1] m-0 min-w-0 border-0 p-0"
          style={{
            top: `calc(50% - ${fan.hubY}px)`,
            width: fan.width,
            height: fan.height,
            clipPath: hullClip(fan),
          }}
          // A press on the hull between the pills folds the fan and goes no further.
          onPointerDown={(event) => {
            if (event.target === event.currentTarget) fold();
          }}
          onFocus={() => onKeyboard?.(true)}
          // Tab past the last stop, Shift+Tab back past the hub, a press anywhere else: the
          // keyboard has left the hub and its pills, and the fan goes with it.
          onBlur={(event) => {
            if (!outsideTheGroup(event.relatedTarget)) return;
            onKeyboard?.(false);
            fold();
          }}
          onKeyDown={(event) => {
            const id = (event.target as HTMLElement).closest<HTMLElement>("[data-spoke]")?.dataset[
              "spoke"
            ];
            const at = id ? ids.indexOf(id) : -1;
            const action = fanKeyAction(event, { count: ids.length, at, entry, open });
            if (action.kind === "ignore") return;
            event.preventDefault();
            if (action.kind === "fold") {
              fold();
              focusQuietly(hub.current);
            } else focusSpoke(action.index);
          }}
        >
          <FanLeaves nav={navBox} />
          {/*
           * **What is seen, apart from what is pressed** (David's adjustment approving sprint 37:
           * «la caja que se pulsa no viaja; viaja lo que se ve»). The faces — the pills as they are
           * drawn — are a layer of their own, hidden from assistive technology and blind to the
           * pointer, and **that layer is what moves**: each face sprouts from the hub when the fan
           * opens (`ui-spoke-in`), and the whole layer is the third scene's name when the rings swap
           * (`rb-scene-fan`, día 5). The buttons below are at their final boxes from their first frame,
           * carry no movement and no name, so a press where a pill is going to be lands on it before
           * it has arrived — and during a view transition, which takes a named element out of
           * hit-testing for as long as it runs, the buttons are never the named thing.
           */}
          <div
            // A ring of its own each time: the ring that goes is drawn leaving (`RingLeaves`).
            key={ring}
            data-fan-faces=""
            data-ring-arrival={arrival}
            aria-hidden="true"
            className="rb-scene-fan pointer-events-none absolute inset-0"
            // The hub's centre, which the whole ring folds into and sprouts from.
            style={{ transformOrigin: `${fan.hubX}px ${fan.hubY}px` }}
          >
            <RingLeaves fan={fanBox} />
            {fan.spokes.map((spoke) => {
              const back = ring === "sections" && spoke.id === TOOLS_SPOKE;
              const section = ring === "sections" && !back;
              const active = ring === "tools" && spoke.id === rail;
              const lit = hot === spoke.id;
              return (
                <span
                  key={spoke.id}
                  data-spoke-face=""
                  data-face={spoke.id}
                  className={
                    "ui-interactive absolute flex items-center gap-2 rounded-full border px-3 shadow-ui-2 " +
                    (section ? "justify-center text-[12px] " : "text-[13px] ") +
                    (arrival === "open" ? "ui-spoke-in " : "") +
                    (active
                      ? "border-transparent bg-ui-brand-surface font-semibold text-ui-brand-deep"
                      : lit
                        ? "border-ui-border-strong bg-ui-bg font-medium text-ui-ink"
                        : "border-ui-border bg-ui-surface font-medium text-ui-ink")
                  }
                  // Where the face starts from: the hub's centre, as an offset from its own.
                  style={
                    {
                      left: spoke.left,
                      top: spoke.top,
                      width: spoke.width,
                      height: spoke.height,
                      "--ui-spoke-dx": `${Math.round(fan.hubX - (spoke.left + spoke.width / 2))}px`,
                      "--ui-spoke-dy": `${Math.round(fan.hubY - (spoke.top + spoke.height / 2))}px`,
                    } as React.CSSProperties
                  }
                >
                  {back ? TOOLS_ICON : section ? null : RAIL_ICONS[spoke.id as RailItemId]}
                  <span className="truncate">
                    {back
                      ? es["editor.rail.fan.toTools"]
                      : section
                        ? (sectionName.get(spoke.id) ?? spoke.id)
                        : RAIL_LABELS[spoke.id as RailItemId]}
                  </span>
                </span>
              );
            })}
          </div>
          {fan.spokes.map((spoke, index) => {
            const back = ring === "sections" && spoke.id === TOOLS_SPOKE;
            const section = ring === "sections" && !back;
            const name = sectionName.get(spoke.id) ?? spoke.id;
            const item = spoke.id as RailItemId;
            const label = back
              ? es["editor.rail.fan.toTools"]
              : section
                ? // The word on the face is the section's name, which two sections can share (a
                  // duplicated «Portada»); the name a reader hears says which one it is.
                  es["editor.rail.fan.sectionLabel"]
                    .replace("{name}", name)
                    .replace("{index}", String(index + 1))
                    .replace("{count}", String(sections.length))
                : RAIL_LABELS[item];
            return (
              <button
                key={spoke.id}
                type="button"
                data-spoke={spoke.id}
                aria-label={label}
                aria-pressed={ring === "tools" ? item === rail : undefined}
                // The whole name, for an inner face too narrow to show it (`INNER_PILL`).
                title={section ? name : undefined}
                // One stop for the whole fan, the open tool's until an arrow moves it (ADR 0052's
                // roving rule, one more time): Tab from the hub lands here, Tab again leaves.
                tabIndex={index === roving ? 0 : -1}
                className="ui-ripple absolute cursor-pointer rounded-full border-0 bg-transparent p-0"
                style={{
                  left: spoke.left,
                  top: spoke.top,
                  width: spoke.width,
                  height: spoke.height,
                }}
                onPointerEnter={() => {
                  setHot(spoke.id);
                  if (section) pointing.current?.(spoke.id);
                }}
                onPointerLeave={() => {
                  setHot(null);
                  if (section) pointing.current?.(null);
                }}
                onFocus={() => {
                  setHot(spoke.id);
                  if (section) pointing.current?.(spoke.id);
                }}
                onBlur={() => setHot(null)}
                onClick={(event) => {
                  if (back) toTools(event.currentTarget);
                  else if (section) chooseSection(spoke.id);
                  else choose(item);
                }}
              />
            );
          })}
        </fieldset>
      ) : null}
      <div className="absolute inset-x-0 bottom-3.5 z-[2] flex flex-col items-center">{foot}</div>
    </nav>
  );
}

/**
 * The chrome's place in the queue when it arrives after the canvas scene (`arriving`): the header
 * first, then the rail, then the help line, each `--ui-stagger` after the one before, and all of them
 * starting at 60 % of the scene — late enough that the canvas has all but landed, early enough that
 * the whole screen is at rest inside the budget's 600 ms (0.6 × 400 + 2 × 40 + 180 = 500).
 */
function arrival(arriving: boolean, _row: number): string {
  return arriving ? "ui-rise-in " : "";
}

function arrivalDelay(arriving: boolean, row: number): React.CSSProperties | undefined {
  if (!arriving) return undefined;
  return {
    "--ui-row-delay": `calc(var(--ui-scene) * 0.6 + var(--ui-stagger) * ${row})`,
  } as React.CSSProperties;
}

export function EditorShell({
  siteName,
  pages,
  currentPageId,
  onSelectPage,
  onBack,
  downloadState,
  onDownload,
  device,
  onDeviceChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  saveStatus,
  savedWhere = "browser",
  photosMissing = null,
  fontsMissing = null,
  filesMissing = null,
  onSaveToAccount,
  rail,
  onRailChange,
  designTools,
  switchNotice,
  askingDesignTools,
  onAskDesignTools,
  onDismissDesignTools,
  onDesignToolsChange,
  railLayout,
  railLayoutRefused = false,
  onRailLayoutChange,
  toolsHidden = false,
  onToggleTools,
  frameEscapes = 0,
  onRailKeyboard,
  sections = [],
  onPointSection,
  onChooseSection,
  panel,
  panelKey,
  children,
  overlay,
  helpLine,
  arriving = false,
  onZoomChange,
  onLayoutWidthChange,
}: {
  siteName: string;
  /** Every page of the open document, in document order, for the tabs. */
  pages: readonly { id: string; title: string }[];
  currentPageId: string | undefined;
  onSelectPage: (pageId: string) => void;
  onBack: () => void;
  downloadState:
    | "idle"
    | "preparing"
    | "downloading"
    | "error"
    | "busy"
    | "refused"
    | "refusedDead"
    | "refusedPhoto"
    | "refusedFile";
  onDownload: () => void;
  /**
   * The building screen, drawn **outside** the shell's root so the root can be `inert` beneath it
   * (David, 13 October 2026): while the site is being built, nothing that could change the
   * document is reachable with Tab. `children` would not do — they sit inside the scaled canvas
   * box, which is also a containing block for `fixed`.
   */
  overlay?: React.ReactNode;
  /**
   * **The help line** (ADR 0071): what the editor has to say to the person, in its two voices, drawn
   * by this shell in the one place an instruction lives — at the foot of the canvas area on a desktop,
   * above the card on a phone — and never over the page. The words are the editor's (`helpLine.ts`);
   * the place is the shell's, because the shell is what knows where the card ends.
   */
  helpLine?: {
    live: HelpLineSays;
    quiet: HelpLineSays;
    onUndo: () => void;
    /** «Quitar esos enlaces» on the delete notice (sprint 42 día 5). */
    onUnlink?: () => void;
    onDismiss: () => void;
    /** The answer to the radial menu's offer (sprint 37 día 6), when the line makes it. */
    onDismissOffer?: () => void;
  };
  /**
   * **The zoom the canvas is drawn at, each time it changes** (ADR 0053, David's condition 3).
   *
   * The canvas is `children` and the zoom is born here, from the room this shell leaves it, so the
   * canvas cannot see it change: opening a panel narrows the room and changes the zoom without
   * touching the document, and the canvas's chrome is redrawn after edits only. This is the
   * notice. Not a `ResizeObserver` on the `<iframe>` from inside: its `contentRect` ignores the
   * `transform` this shell scales the card with, so the frame's box does not change when the card
   * is scaled. **The notice carries the number, and the canvas uses it** (sprint 37 día 1): it
   * used to measure the zoom for itself (`zoomOf`) when told, and the device toggle tells it in the
   * layout effect that starts `ui-reflow`, when the card's box is still the zoom it is leaving.
   *
   * **And the room the page needs at its end so that the new zoom clamps nothing** (sprint 28
   * día 1, `overscrollFor`): the card is `100 / zoom %` tall, so a smaller zoom is a taller frame
   * viewport in the page's own pixels and a smaller greatest `scrollTop` — which pushed a section
   * near the end of the page 166 px down the moment a panel opened. The number is computed here,
   * from the row's measured height and the zoom, and **never read from the frame**: reading the
   * frame forces its layout, and the clamp happens in that layout. Delivered from a layout effect
   * for the same reason — after the card's new height is in the DOM and before the browser lays it
   * out, so the viewport and the room grow in the same layout.
   */
  onZoomChange?: (zoom: number, overscroll: number) => void;
  /**
   * **The width the canvas lays the page out at, each time it changes** (sprint 31 día 5): the number
   * the card's «Vista a N px» says, for the «Menú» panel's sentence about whether a column is seen in
   * the canvas (David's adjustment 1). Born here, where the room is measured, and handed to whoever
   * draws the panel — the panel is `panel`, and cannot read the room it is part of.
   */
  onLayoutWidthChange?: (layoutWidth: number) => void;
  /**
   * **The chrome arrives around a canvas that has just landed** (sprint 36 día 4): when the editor
   * opens by the scene — a proposal's thumbnail becoming the canvas — the header, the rail and the
   * help line rise into place one after another, each starting once the scene is well under way, so
   * none of the chrome is painted before the canvas is there. `false` for an editor restored from
   * this browser, which has no scene to arrive after.
   */
  arriving?: boolean;
  device: "desktop" | "mobile";
  onDeviceChange: (device: "desktop" | "mobile") => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  saveStatus: SaveStatus;
  savedWhere?: SavedWhere | undefined;
  /**
   * How many of this site's own photographs are not in the account.
   *
   * `null` means no reconciliation has run, which is **not** the same as zero: «we have not
   * looked» and «we looked and everything is up there» are different claims, and the indicator
   * may only make the second one after looking. A site with no account passes `null` for ever.
   */
  photosMissing?: number | null | undefined;
  /** The same for the owner's own fonts, counted by font, with the same `null` (sprint 29 día 6). */
  fontsMissing?: number | null | undefined;
  /** And for the PDFs a button leads to, by file, with the same `null` (sprint 43 día 6). */
  filesMissing?: number | null | undefined;
  /** Absent when there is no account configured at all, and then no button is drawn. */
  onSaveToAccount?: (() => void) | undefined;
  rail: RailItemId;
  onRailChange: (item: RailItemId) => void;
  /**
   * Whether the design tools are on **for this viewport** — the stored preference already narrowed
   * by `effectiveDesignTools`. `undefined` means the window is too narrow to offer them at all, and
   * then no switch is drawn: ADR 0025 §5 chose "absent" over "disabled", because a disabled control
   * invites someone to work out how to enable it and the honest answer is «the tools need a bigger
   * screen» — the tools, not the editor, which since sprint 21 fits a phone (ADR 0042).
   */
  designTools: boolean | undefined;
  /** Whether this browser agreed to remember the switch — `false` only after a write it refused. */
  switchNotice: SwitchNotice;
  askingDesignTools: boolean;
  onAskDesignTools: () => void;
  onDismissDesignTools: () => void;
  onDesignToolsChange: (on: boolean) => void;
  /**
   * **The rail's layout, the owner's choice in this browser** (ADR 0072, sprint 37 día 2): the fixed
   * rail, as it always was, or the radial menu. `undefined` on a phone, where the rail is the bar
   * along the bottom (ADR 0042) and neither the menu nor its switch is offered — absent rather than
   * disabled, as ADR 0025 §5 has it for the design tools. Absent too where no caller passes it.
   */
  railLayout?: RailLayout | undefined;
  /** Whether this browser refused to keep the layout — only ever said while the radial menu is on. */
  railLayoutRefused?: boolean;
  onRailLayoutChange?: (layout: RailLayout) => void;
  /**
   * **The tools hidden, so the page takes the room** (sprint 43 día 1, ADR 0090): no rail, no hub, no
   * panel, the canvas between the narrow gutters; the bar and the help line stay, and the bar carries
   * the one control that brings the tools back. A state of its own beside `railLayout`, never its
   * `undefined` (David's adjustment 3). The press and the shortcut both go through `onToggleTools`.
   */
  toolsHidden?: boolean;
  onToggleTools?: () => void;
  /** How many Escapes have been typed inside the canvas (sprint 43 día 4, F15): the radial fan folds
   * on each, since a key pressed in the frame's document never reaches this one. */
  frameEscapes?: number;
  /** Whether the keyboard is on the radial rail's hub or one of its pills — the help line says its
   * keys while it is (sprint 37 día 3). */
  onRailKeyboard?: (on: boolean) => void;
  /** The open page's sections and what a pill of the radial rail's second ring does with one of them
   * (sprint 37 día 4, ADR 0073): point at it as chrome, or choose it. */
  sections?: readonly { id: string; name: string }[];
  onPointSection?: (sectionId: string | null) => void;
  onChooseSection?: (sectionId: string) => void;
  /** The side panel the current rail item opens, if it has one. Rendered beside the canvas rather
   * than over it, which is how mockup 13 draws the style panel: the preview narrows and stays
   * visible while a choice is being made about how it looks. */
  panel?: React.ReactNode;
  /**
   * Which panel `panel` is — the rail item it belongs to, or the fields drawer — so the slot can
   * tell a panel being replaced by another from the same panel drawn again with new props
   * (sprint 35 día 2). The first leaves; the second updates in place, as it always did.
   */
  panelKey?: string;
  children: React.ReactNode;
}) {
  /**
   * **The canvas zooms instead of reflowing, because the canvas is the preview's own viewport.**
   *
   * The card used to be `width: 100%` of whatever the panels left over, so opening one did not
   * merely shrink the preview — it changed which layout the preview *was*. The renderer's only
   * media query is `max-width: 720px`, and measured in Chromium on 5 October 2026 the canvas fell
   * under it the moment a panel opened in a 1024px window: «Estilo» left 500px, «Listas» 549,
   * «Diseño» 584, «Páginas» 567. The owner clicked «Estilo» to change a colour and the page
   * silently became the phone layout, while the device toggle still read desktop. At 1280px
   * «Listas» did it too, at 717.
   *
   * So the layout width was held at `NARROWEST_DESKTOP` and the card scaled down to the room there
   * is — until sprint 31 día 1 (ADR 0061), when the room stopped deciding the width at all. Held at
   * the floor, the canvas was still a different page at every window and with every panel: 1168
   * wide at a 1440 window, 948 with a panel open, 1008 and 788 at 1280 (measured 30 October 2026).
   * A hand-designed section escalated with a panel open wrote the panel's width into its rows
   * (sprint 28's open item), and the header rail of sprint 31, which folds below 1024, would have
   * folded in the canvas the moment the owner chose it. **The canvas lays out at
   * `DESKTOP_LAYOUT_WIDTH` — 1280, the width the published page is measured at — and scales to the
   * room there is**: what the owner sees is what a visitor at 1280 sees, smaller when a panel is
   * open and never different.
   *
   * Under David's legibility floor of 0.6 the canvas gives up width before legibility
   * (`desktopLayoutWidth`), and the card says so («Vista a N px», below), so the one place the
   * canvas is not the 1280 page is the one place it says it is not.
   *
   * **Measured, not assumed**: `ResizeObserver` on the box the card lives in. The room depends on
   * the window, the rail, and which panel is open — three things no constant here could predict,
   * and the previous attempt to predict one is what varied by 200px between panels.
   *
   * `zoom` is never above 1: a preview magnified past its own size would be showing the owner
   * something no visitor will ever see — so at a 1680 window with no panel the card is 1280 wide
   * at zoom 1, with the table's grey either side.
   */
  const canvasArea = useRef<HTMLDivElement>(null);
  /** The editor's one press listener (sprint 36 día 2): every control under the shell that wears
   * `ui-ripple` rings from where it was pressed, by one delegated `pointerdown` on this root rather
   * than a handler on each. Nothing wears it until día 6. */
  const shellRoot = useRef<HTMLDivElement>(null);
  useEffect(() => (shellRoot.current ? wireRipples(shellRoot.current) : undefined), []);
  /** «Descargar», the one control that leans toward the pointer (David's decision 4; the budget
   * counts). Nothing at all on a touched screen or for somebody who asked for less movement. */
  const downloadButton = useRef<HTMLButtonElement>(null);
  /**
   * **The arrow that turns is the one whose press acted**, and it keeps turning after the press has
   * changed what it can do: undoing the last change re-renders «Deshacer» with nothing left to undo,
   * and a class tied to `canUndo` alone was taken off mid-turn, which cancels the animation. So a
   * press that could act holds the turn for as long as it lasts (sprint 36 día 6).
   */
  const [turning, setTurning] = useState<"back" | "on" | null>(null);
  useEffect(() => {
    if (turning === null) return;
    const done = setTimeout(() => setTurning(null), 400);
    return () => clearTimeout(done);
  }, [turning]);
  useEffect(() => (downloadButton.current ? wireMagnet(downloadButton.current) : undefined), []);
  const [available, setAvailable] = useState(0);
  // The row's height, for the room the page is given when the zoom falls (`overscrollFor`).
  const [rowHeight, setRowHeight] = useState(0);

  /**
   * **The header's height, measured, for the one thing that is pinned under it.**
   *
   * The fields panel is `fixed` and starts where the header ends. That was a constant, 58, for as
   * long as the header was one row; since sprint 21 day 3 it is two rows on a tablet and three on
   * a phone, and a drawer that still started at 58 covered the status row — «Guardar en mi
   * cuenta» included. So the shell publishes the height it actually has as `--editor-header`, read
   * by `FieldsPanel`'s `top`, the way `available` is read rather than predicted. `offsetHeight`
   * and not `contentRect`, because the border is part of where the header ends.
   */
  const header = useRef<HTMLElement>(null);
  const [headerHeight, setHeaderHeight] = useState(58);

  /**
   * **Only pressing the device toggle animates the canvas, and the restriction is the design.**
   *
   * The card's width changes for several reasons: a panel opening, the window resizing, the
   * preview frame remounting when the document changes shape. Animating all of them was the
   * generous reading of «dale movimiento» and it was wrong — measured, escalating a section to
   * hand-made reset the preview's own scroll from 76 to 0, because a page that grows wider gets
   * shorter and the browser clamps a scroll position that no longer exists. The headline appeared
   * to jump 76px, which is the one thing «no se mueve ni un píxel» promises will not happen.
   *
   * Pressing the toggle is the case direction asked for and the one where the owner is watching
   * the canvas, expecting it to change. Everywhere else the width still snaps, exactly as before.
   *
   * **The frame of delay is what makes the transition run at all.** A transition only starts if
   * the property was already transitionable in the previous computed style — turn it on and change
   * the width in the same commit and the browser simply jumps, which is what the first version of
   * this did. So the class goes on now and the device changes on the next frame.
   */
  const [changingDevice, setChangingDevice] = useState(false);

  const changeDevice = (next: "desktop" | "mobile") => {
    if (next === device) return;
    setChangingDevice(true);
    requestAnimationFrame(() => onDeviceChange(next));
  };

  /**
   * Where the page-tab indicator has to be, measured rather than computed.
   *
   * The tabs are the owner's own page titles, so their widths are whatever they typed — there is
   * no arithmetic that gets this right, only asking the browser. `useLayoutEffect` so the move
   * happens in the same frame as the render that caused it; with `useEffect` the indicator is
   * briefly left behind at the old tab, which is visible precisely because it animates.
   *
   * `null` until the first measurement, and the indicator is drawn at `opacity: 0` until then —
   * otherwise it flashes at x=0 on first paint before jumping to the real tab.
   */
  const tabStrip = useRef<HTMLDivElement>(null);
  /** The canvas-and-panel row, which `PanelHost` asks for the panel it is about to lose. */
  const panelRow = useRef<HTMLElement>(null);

  /**
   * Where the rail's one mark has to be: the chosen item's square, in the rail's own coordinates
   * (sprint 35 día 2). Measured like the tab marker above and for the same reasons — the squares'
   * positions depend on the labels, the window and which items the design tools add — and
   * `travels` only from the second placement on, so the first one does not slide in from a corner.
   */
  const railNav = useRef<HTMLElement>(null);
  /** The row the rail and the canvas share, for the rail that leaves when the layout changes. */
  const railRow = useRef<HTMLDivElement>(null);
  /**
   * **The rail that comes in after a switch of layout rises into place** (ADR 0072), as the chrome
   * does around a canvas that has just landed — while the one that left fades where it stood
   * (`RailLeaves`). Only after a press of the switch: an editor opened in the radial layout has
   * nothing to arrive after but the scene, which `arriving` already covers.
   */
  const [railSwitched, setRailSwitched] = useState(false);
  /** The radial rail's hub, for the keyboard to come back to when a panel closes (sprint 37 día 3). */
  const radialHub = useRef<HTMLButtonElement>(null);
  /** The «Menú radial» switch, one in either layout, for the offer's cross to hand the focus to. */
  const layoutSwitchButton = useRef<HTMLButtonElement>(null);
  /**
   * **«Ocultar las herramientas», in the bar, and where the keyboard lands** (sprint 43 día 1, ADR 0090
   * §4). Hiding by the shortcut with the keyboard in the rail or in a panel takes those nodes off the
   * page under it, and a focus with nothing under it falls on `<body>`: it lands on this button instead,
   * the one control that brings the tools back. Showing them again by the shortcut returns it to where a
   * closed panel would have left it — the panel's rail button, or the hub — **only when this is where
   * the hide had put it**: a hand that pressed the button keeps the button.
   */
  const toolsButton = useRef<HTMLButtonElement>(null);
  const hideTookFocus = useRef(false);
  /**
   * **The phone's way back** (sprint 43 día 2): on a phone the bar goes with the tools — three rows of
   * it, and the bottom bar — so the way back is a round button of its own, under the thumb. A press
   * on it gives the keyboard to the bar's button when the bar is back, where the same press would
   * undo it again.
   */
  const floatButton = useRef<HTMLButtonElement>(null);
  const showFromFloat = useRef(false);
  const changeRailLayout = (next: RailLayout) => {
    setRailSwitched(true);
    onRailLayoutChange?.(next);
  };
  const [railMark, setRailMark] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
    travels: boolean;
  } | null>(null);

  // `rail` moves the mark to another item and `designTools` adds or removes two of them; the body
  // reads them through the DOM, which is why Biome cannot see them used.
  // biome-ignore lint/correctness/useExhaustiveDependencies: see the note above this line
  useLayoutEffect(() => {
    const nav = railNav.current;
    if (!nav) return;
    const measure = () => {
      const tile = nav.querySelector<HTMLElement>('button[aria-pressed="true"] [data-rail-tile]');
      const button = tile?.closest("button");
      if (!tile || !button) {
        setRailMark(null);
        return;
      }
      const next = {
        left: button.offsetLeft + tile.offsetLeft,
        top: button.offsetTop + tile.offsetTop,
        width: tile.offsetWidth,
        height: tile.offsetHeight,
      };
      setRailMark((previous) =>
        previous &&
        previous.left === next.left &&
        previous.top === next.top &&
        previous.width === next.width &&
        previous.height === next.height
          ? previous
          : { ...next, travels: previous !== null },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(nav);
    for (const child of nav.children) observer.observe(child);
    return () => observer.disconnect();
    // `railLayout`: the fixed rail is mounted again when the owner switches back to it, and its
    // mark has to be placed in the new nav. `toolsHidden`: the same, when the tools come back.
  }, [rail, designTools, railLayout, toolsHidden]);
  const currentTab = useRef<HTMLButtonElement>(null);
  const [marker, setMarker] = useState<{ left: number; width: number } | null>(null);

  // The body reads refs, so neither dependency appears in it — and both are exactly what must
  // re-run it. Biome can only see that they are unreferenced; the note on the dependency array
  // below says why they are there anyway.
  // biome-ignore lint/correctness/useExhaustiveDependencies: see the note above this line
  useLayoutEffect(() => {
    const strip = tabStrip.current;
    const measure = () => {
      const tab = currentTab.current;
      if (!tab) {
        setMarker(null);
        return;
      }
      // `offsetLeft` against the strip, not `getBoundingClientRect`: the strip scrolls sideways
      // when the tabs outgrow it, and an offset inside the scrolled content is what the indicator
      // is positioned in. A client rect would drift by the scroll amount.
      setMarker({ left: tab.offsetLeft, width: tab.offsetWidth });
    };
    measure();
    if (!strip) return;
    // A page renamed, a window resized, a font finally loaded: all change a tab's width without
    // changing which tab is current, and all of them move where the indicator belongs.
    const observer = new ResizeObserver(measure);
    observer.observe(strip);
    for (const child of strip.children) observer.observe(child);
    return () => observer.disconnect();
    // `currentPageId` is what moves the indicator from one tab to another, and `pages.length` is
    // what adds or removes one to move it to. **An empty array here is the bug this comment
    // exists to have avoided**: the observer only fires on a size change, so with `[]` the
    // indicator sat under whichever tab was current on first paint and never moved again, while
    // every other part of the editor followed the click. `pages` itself is rebuilt on every render
    // of the parent, so depending on it would tear down and rebuild the observer continuously; the
    // length is what actually changes, and a rename is a width change the observer already sees.
  }, [currentPageId, pages.length]);

  /**
   * **The room is measured on mount, synchronously, and watched after** (sprint 36 día 4). A
   * `ResizeObserver` is delivered in the rendering steps, and while the document is frozen for a
   * view transition's capture there are none: the editor opened by the scene was captured at the
   * «no zoom» fallback below, and the real zoom arrived only once the page was unfrozen — a card
   * that jumped mid-scene, and eighty walks whose press landed where a section no longer was. A
   * layout effect reads the box's size the moment the shell is in the DOM, frozen or not, so the
   * first paint is the measured one; the observer keeps it true from then on.
   */
  useLayoutEffect(() => {
    const box = canvasArea.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    setAvailable(rect.width);
    setRowHeight(rect.height);
  }, []);

  useEffect(() => {
    const box = canvasArea.current;
    if (!box) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      setAvailable(rect.width);
      setRowHeight(rect.height);
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const bar = header.current;
    if (bar) setHeaderHeight(bar.offsetHeight);
  }, []);

  useEffect(() => {
    const bar = header.current;
    if (!bar) return;
    const observer = new ResizeObserver(() => setHeaderHeight(bar.offsetHeight));
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);

  // Before the first measurement `available` is 0, and the fallback is "no zoom": a card at the
  // narrowest desktop width for one frame is a far better first paint than one scaled by a guess.
  const layoutWidth = device === "mobile" ? NARROWEST_WIDTH : desktopLayoutWidth(available);
  const zoom = available > 0 && layoutWidth > available ? available / layoutWidth : 1;
  // The one state in which the desktop canvas is not the 1280 page (ADR 0061): under the
  // legibility floor it is laid out narrower, and the card says at what width. Not before the
  // first measurement, which would announce the fallback as a fact.
  const viewWidth =
    device === "desktop" && available > 0 && layoutWidth < DESKTOP_LAYOUT_WIDTH
      ? Math.round(layoutWidth)
      : null;

  // After the card has its new `transform` and height in the DOM, which is what the canvas
  // measures, and **before the browser lays them out**, so the room the page is given arrives in
  // the same layout as the taller viewport (see `onZoomChange`); a ref, so that a new callback on
  // every render is not a change of zoom. The room is a dependency too: the same zoom in a taller
  // window is more room.
  const overscroll = overscrollFor(rowHeight, zoom);
  const zoomChanged = useRef(onZoomChange);
  zoomChanged.current = onZoomChange;
  useLayoutEffect(() => {
    zoomChanged.current?.(zoom, overscroll);
  }, [zoom, overscroll]);
  // Not before the first measurement, for the reason `viewWidth` gives: the fallback is not a fact.
  const layoutChanged = useRef(onLayoutWidthChange);
  layoutChanged.current = onLayoutWidthChange;
  useEffect(() => {
    if (available > 0) layoutChanged.current?.(layoutWidth);
  }, [available, layoutWidth]);

  const building = downloadState === "preparing" || downloadState === "downloading";

  /**
   * **A rail panel closes on Escape and gives the keyboard back to where it was opened from**: the
   * hub in the radial layout (sprint 37 día 3), the panel's own rail button in the fixed rail and on
   * the phone's bar (sprint 42 día 3 — sprint 37 had left the fixed rail with no Escape and named it
   * in the backlog). A panel left with no key to leave it by would be a place the keyboard can enter
   * and not get out of except by Tab past every control in it. Only for a rail panel — the fields
   * drawer has its own Escape, which goes back to the section it was opened from — and only for an
   * Escape nobody inside took first: not one typed in a field, where Escape belongs to the field
   * (`ESCAPE_STAYS_IN`: a radio or a checkbox is not one, so Escape on a segment of «Menú» closes),
   * and not one inside a dialog the panel opened.
   */
  const railPanelOpen =
    panel !== undefined &&
    panelKey !== undefined &&
    panelKey !== "fields" &&
    panelKey !== "sections";
  const closePanelOnEscape = (event: React.KeyboardEvent<HTMLElement>) => {
    if (!railPanelOpen) return;
    if (event.key !== "Escape" || event.defaultPrevented) return;
    const row = panelRow.current;
    const node = row?.lastElementChild;
    const target = event.target as Element;
    if (!row || !node || node === row.firstElementChild || !node.contains(target)) return;
    if (escapeStaysIn(target)) return;
    event.preventDefault();
    onRailChange("sections");
  };
  /**
   * **And however it closes — Escape, its cross, the pill «Secciones» — the keyboard is not dropped
   * on the page's body**: if the focus went with the panel, it comes back to where the panel was
   * opened from (`focusAfterPanelClose`), quietly, so the hub's fan does not open for it. A focus
   * that is somewhere real (the hub already, after a pill) is left where it is. The tool is the one
   * the panel was open for, remembered while it is open: by the time this runs `rail` already says
   * «sections».
   */
  const lastPanel = useRef(railPanelOpen);
  const lastRail = useRef(rail);
  useLayoutEffect(() => {
    const was = lastPanel.current;
    lastPanel.current = railPanelOpen;
    if (railPanelOpen) lastRail.current = rail;
    if (!was || railPanelOpen) return;
    const active = document.activeElement;
    if (active !== null && active !== document.body && active.isConnected) return;
    const back = focusAfterPanelClose(railLayout, lastRail.current);
    focusQuietly(
      back.kind === "hub"
        ? radialHub.current
        : (railNav.current?.querySelector<HTMLElement>(`[data-tool="${back.tool}"]`) ?? null),
    );
  });

  /** What the tools row draws: the rail in its layout, or nothing while they are hidden. */
  const drawn = toolsFor(railLayout, toolsHidden);
  const wasHidden = useRef(toolsHidden);
  useLayoutEffect(() => {
    const was = wasHidden.current;
    wasHidden.current = toolsHidden;
    if (was === toolsHidden) return;
    const active = document.activeElement;
    // A node still in the page but no longer drawn — the bar's button on a phone, whose bar has just
    // gone with the tools — holds a focus the browser is about to take away: dropped too.
    // Drawn means a box: `getClientRects`, never `offsetParent`, which is `null` for anything `fixed`
    // — the round button is, and read by `offsetParent` it was never «drawn» (found by día 2's walk).
    const drawnBox = (node: Element) => node.getClientRects().length > 0;
    const dropped =
      active === null || active === document.body || !active.isConnected || !drawnBox(active);
    // The way back that is drawn: the bar's button, or on a phone the round one.
    const wayBack = [toolsButton.current, floatButton.current].find(
      (button) => button !== null && drawnBox(button),
    );
    if (toolsHidden) {
      hideTookFocus.current = dropped;
      if (dropped) wayBack?.focus({ preventScroll: true });
      return;
    }
    if (showFromFloat.current) {
      showFromFloat.current = false;
      hideTookFocus.current = false;
      toolsButton.current?.focus({ preventScroll: true });
      return;
    }
    if (!hideTookFocus.current) return;
    hideTookFocus.current = false;
    const back = focusAfterPanelClose(railLayout, rail);
    focusQuietly(
      back.kind === "hub"
        ? radialHub.current
        : (railNav.current?.querySelector<HTMLElement>(`[data-tool="${back.tool}"]`) ?? null),
    );
  });

  /** The two switches at the rail's foot, the same in either layout (ADR 0025 §4, ADR 0072). */
  const designSwitch =
    designTools === undefined ? null : (
      <DesignToolsSwitch
        on={designTools}
        notice={switchNotice}
        asking={askingDesignTools}
        onAsk={onAskDesignTools}
        onDismiss={onDismissDesignTools}
        onChange={onDesignToolsChange}
      />
    );
  const layoutSwitch =
    railLayout === undefined ? null : (
      <RailLayoutSwitch
        layout={railLayout}
        refused={railLayoutRefused}
        tooMany={sections.length > SECTIONS_CAP}
        onChange={changeRailLayout}
        buttonRef={layoutSwitchButton}
      />
    );
  /** The rail's tools, in the fixed rail's order (`RAIL_ORDER`): the two the design tools add only
   * while they are on. */
  const railTools: RailItemId[] = [...RAIL_ORDER, ...(designTools ? STUDIO_TOOLS : [])];

  const shell = (
    <div
      ref={shellRoot}
      data-testid="editor-shell"
      // `h-dvh`, not `h-screen`: `100vh` on a phone is the height with the browser's bars hidden,
      // so a shell that tall puts its bottom edge under the bar that is actually showing
      // (sprint 21 day 1, ADR 0042). The dynamic unit is the height there really is.
      className="flex h-dvh flex-col bg-ui-bg"
      style={{ "--editor-header": `${headerHeight}px` } as React.CSSProperties}
      // `inert` while the building screen is up: the keyboard cannot reach the rail, the tabs or
      // the canvas, and a screen reader does not walk them. React 19 renders the boolean attribute.
      inert={building}
      data-building={building ? "true" : undefined}
    >
      {/* **One row at the studio width, two on a tablet, three on a phone (ADR 0042 §2).** Below
          1024 the right-hand group dissolves (`display: contents`) and its pieces become the bar's
          own children, so `order` and `basis` can put them in rows: on a tablet only the status —
          the save sentence and «Guardar en mi cuenta» — drops to a second row; on a phone the
          first row is the mark, undo, redo and «Descargar», the second the page tabs and the
          device toggle, the third the status. Nothing is hidden and nothing truncated that was
          not before: ADR 0012's sentence moves and wraps, which is what David chose on 15 October
          over moving the account into «Compartir». Measured before this on a 390px phone, the
          group's fixed 673px opened the whole page at 822 and put «Descargar» off the screen. */}
      {/* **The three landmarks of the shell** (ADR 0052 §6, sprint 27 día 6): this bar is the
          `<header>`, the rail the `<nav>`, the canvas and its panel the `<main>`. They were three
          `div`s from the day the shell was built, so the editor had no landmark at all and axe's
          `region` rule found content outside one from its first scan (10 October 2026: three
          nodes; two on the day this changed — the switch's anchor and the hint above the canvas).
          The same boxes, the same classes: `header`, `nav` and `main` are `display: block` like a
          `div`, and every one of them sets its own `flex`. The canvas's sections are not touched —
          they stay `role="group"`, which is David's sprint 17 decision and the reason naming them
          was never the answer. Named since sprint 30 día 1, like the `<main>` and the `<nav>`: the
          client's page in the canvas now has a `<header>` of its own (ADR 0057), and two unnamed
          banners in one document are axe's `landmark-unique` the moment the second exists. */}
      {/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: a <header> at the top of the body is the banner landmark, and it has to carry a name to be told apart from the canvas page's own (ADR 0057, sprint 30 día 1); axe itself asked for it */}
      <header
        ref={header}
        aria-label={es["editor.header.label"]}
        className={`${arrival(arriving, 0)}${toolsHidden ? "phone:hidden " : ""}flex h-[58px] shrink-0 items-center border-b border-ui-border bg-ui-surface px-4 phone:h-auto phone:flex-wrap phone:gap-x-2.5 phone:gap-y-2 phone:px-3 phone:py-2 tablet:h-auto tablet:flex-wrap tablet:gap-x-2.5 tablet:gap-y-2 tablet:py-2`}
        style={arrivalDelay(arriving, 0)}
      >
        <button
          type="button"
          onClick={onBack}
          aria-label={es["editor.backToVariants"]}
          /**
           * **`flex-1` is gone, and that was the defect.**
           *
           * This button grew to swallow every spare pixel in the bar. Nobody could see that while
           * it was invisible; giving it a hover background on day 2 of the restyle drew a shaded
           * box across all of it, which is how direction found it. Measured in Chromium at 1280
           * with one page: **395px of button for about 250px of logo and business name** — some
           * 145px of empty, shaded nothing between the mark and the page tabs.
           *
           * And the squeeze ran the other way too. With four pages the same `flex-1` had given
           * everything back and collapsed to **12px**, so the mark and the name vanished — and the
           * tab strip scrolled anyway.
           *
           * Now it sizes to its contents between a floor and a ceiling: it may not grow past the
           * name it has to show, may not shrink past the point where the mark and the first word
           * are gone, and the spare space goes to the tabs, which is what the spare space is for.
           *
           * The ceiling lifts at 1600, where there is room for the whole business name *and* three
           * tabs. Below that the name truncates, and that is the honest trade: at the studio width
           * the bar's right-hand group is a fixed 673px, so at 1280 there are 575px for the mark,
           * the name and every tab together, and direction asked for the tabs to be the ones that
           * fit. On a phone the floor goes and the button is `flex-1`: it takes what undo, redo and
           * «Descargar» leave on the first row, up to 150px, and the name truncates inside it. With a
           * `basis: auto` it did not shrink, it wrapped — a wrapping row places items at their
           * max-content width first, so «Descargar» fell to a line of its own at 320.
           *
           * `overflow-hidden` on the button and not only `truncate` on the label: now that the
           * button has a ceiling, a long name really can reach past it, and the browser-run guard
           * measures a `Range` over the button's contents — which reports the text's natural
           * rectangle whatever the label does about it. Clipping at the button's own edge is what
           * makes «nothing is painted outside» true rather than merely invisible.
           */
          className="ui-interactive group flex min-w-[132px] max-w-[180px] shrink cursor-pointer items-center gap-2.5 overflow-hidden rounded-ui px-1.5 py-1 text-left hover:bg-ui-bg min-[1600px]:max-w-[320px] phone:min-w-0 phone:max-w-[150px] phone:flex-1"
        >
          {/* The mark alone, never the lockup: the business's own name is the next element along,
              and two names side by side is one too many. See `Brand` in questionnaire/ui.tsx for
              the rule. */}
          {/* 30 × 30 of a mark that is 244 × 252, which squashes it by three per cent — the same
              three per cent the PNG was squashed by here, kept rather than quietly corrected: the
              top bar's widths have their own walk, and «the logo is now one pixel taller» is not a
              change worth making inside the one that swaps the file format. */}
          <img
            src="/brand/retorika-mark.svg"
            alt=""
            width={30}
            height={30}
            className="h-[30px] w-[30px] shrink-0"
          />
          <span className="truncate text-[16px] font-bold tracking-[-0.01em] text-ui-ink">
            {siteName}
          </span>
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="ui-interactive shrink-0 text-ui-muted group-hover:text-ui-ink"
          >
            <path d="M9 6l6 6-6 6" />
          </svg>
        </button>

        {/* The page tabs of mockup 08, reading from the document instead of naming «Inicio» in the
            markup, which is what stood here while a site could only have one page. A single tab is
            still drawn: it is the mockup's shape, it says which page the canvas is showing, and it
            is where a second one appears the moment a section is converted — which is exactly the
            feedback that the conversion worked. `aria-current="page"` rather than a pressed toggle:
            these name places, not states. */}
        <div
          ref={tabStrip}
          data-testid="page-tabs"
          /**
           * **`flex-auto`, not `flex-1`, and the difference is the whole fix.**
           *
           * Both grow into spare room; only `flex-auto` keeps the strip's *content* as its basis,
           * so when the tabs need more than there is they push, and the logo button gives way down
           * to its floor. `flex-1` bases them at zero, so they silently take whatever is left and
           * scroll inside it while the logo sits at full width — which is what the first attempt at
           * this fix did, and it made 1024 worse than before: a single page stopped fitting.
           *
           * `justify-center` so one tab still sits in the middle of the bar rather than against the
           * mark.
           */
          className="relative flex min-w-0 flex-auto items-center justify-center gap-1.5 overflow-x-auto phone:order-2 phone:basis-[calc(100%-90px)] phone:justify-start"
        >
          {/* **The indicator that says which page the canvas is showing.**
              One element for the whole strip rather than one per tab, so moving between pages is a
              single thing travelling rather than two things blinking. `transform`/`width` and never
              `left`, so nothing around it is reflowed while it moves, and `ui-slide` gives it the
              longer of the two durations because the eye has to follow it somewhere.

              `aria-hidden`: it repeats what `aria-current="page"` already says. Hidden entirely
              until it has been measured, so it never appears at x=0 on the first paint. */}
          <span
            aria-hidden="true"
            className="ui-slide pointer-events-none absolute bottom-0 left-0 h-[2px] rounded-full bg-ui-brand"
            style={{
              width: marker?.width ?? 0,
              transform: `translateX(${marker?.left ?? 0}px)`,
              opacity: marker ? 1 : 0,
            }}
          />
          {pages.map((page) => {
            const current = page.id === currentPageId;
            return (
              <button
                key={page.id}
                ref={current ? currentTab : undefined}
                type="button"
                onClick={() => onSelectPage(page.id)}
                {...(current ? { "aria-current": "page" as const } : {})}
                /**
                 * **The chosen tab is ink on grey, and that is a contrast fix rather than a taste.**
                 * It was `text-ui-brand` on `bg-ui-brand-surface` — the brand blue on its own tint,
                 * which measures **4.14:1**, below the 4.5 WCAG asks of 14px semibold text. The
                 * page titles are the owner's own words and the one thing on this bar that says
                 * where they are, so they were the worst place in the chrome for it.
                 *
                 * Not one brand colour changes: ink on the chip is **15.06:1**, and the blue
                 * moves to the indicator below, where it is a graphic at 4.71:1 on white and well
                 * past the 3:1 asked of one. The fix was which colour sits on which, not which
                 * colours exist — `test/chromeContrast.test.ts` pins both halves.
                 *
                 * The chosen tab's chip is a step darker than the hover's on purpose: with both on
                 * `--ui-bg` the two states were all but identical in a screenshot, and «where I am»
                 * must not look like «where the pointer happens to be».
                 */
                /**
                 * **A third of the strip, and that is a structural answer to a pixel question.**
                 *
                 * Direction's rule is «sin barra de desplazamiento a no ser que existan 4 o más
                 * páginas». The first version of this met it with a measured constant — 124px,
                 * tuned until three tabs fitted. It passed here and **failed in CI**, because the
                 * margin it left was zero: three tabs measured 395px inside a 395px strip, and a
                 * runner whose text metrics differ by a pixel tips that over. A number arrived at
                 * by tuning is a number that only holds on the machine it was tuned on.
                 *
                 * `(100% - 14px) / 3` cannot tip over, because it is the arithmetic of the rule
                 * itself: three of them plus the two 6px gaps between them *is* the strip, whatever
                 * the font measures, and a fourth cannot fit by construction. The 180px keeps a
                 * single tab from sprawling once the strip is wide enough for that not to matter.
                 */
                /**
                 * **And a tab never collapses to a dot** (sprint 43 día 4, F15; the sprint 32 finding).
                 * At 1024 with a panel open the strip is about 170 px, and a third of it minus the
                 * padding left eleven pixels of words: «…». The third-rule is the arithmetic of three
                 * tabs, so it applies from three; one tab may take the strip and two share it. And a
                 * floor of 72 px — four letters and the ellipsis — under which the strip scrolls
                 * instead, which at 1024 with a panel and three pages it must: the rule «sin barra de
                 * desplazamiento» was direction's at 1280, and the floor says which gives way.
                 */
                style={{
                  maxWidth:
                    pages.length >= 3
                      ? "min(180px, calc((100% - 14px) / 3))"
                      : pages.length === 2
                        ? "min(180px, calc((100% - 6px) / 2))"
                        : "180px",
                }}
                className={`ui-interactive flex h-9 min-w-[72px] shrink cursor-pointer items-center rounded-ui px-5 text-sm font-semibold ${
                  current
                    ? "bg-ui-border text-ui-ink"
                    : "text-ui-muted hover:bg-ui-bg hover:text-ui-ink"
                }`}
              >
                {/* The label truncates, not the button: `truncate` on a flex container does
                    nothing to its text child, which cut «Taberna Santo Domingo» mid-letter with no
                    ellipsis. A page title is the owner's own words and can be any length. */}
                {/* The title's line draws itself under the pointer or the keyboard on a tab that is
                    not the current one (sprint 36 día 6); the current one has the bar below. */}
                <span className={current ? "truncate" : "ui-underline truncate"}>{page.title}</span>
              </button>
            );
          })}
        </div>

        {/* `shrink-0`, not `min-w-0`: this row has nothing in it that can honestly get smaller.
            ADR 0012 chose "Guardado en este navegador" over a bare "Guardado" so nobody reads a
            cross-device guarantee into it, and hiding or truncating that sentence to save room
            would be exactly the promise the ADR refused to make. So it is the tab strip's own
            `overflow-x-auto` that has to give first (sprint 7 day 7's own walk), the way it
            already does for a gallery of eight photographs pushed into two columns — flex-shrink
            was splitting the leftover space evenly between this row and the tabs instead of
            letting the tabs give way to it, which at three pages left it 30px short of its own
            content and the undo/redo buttons visibly compressed to two thirds their size.

            Below 1024 this group is `display: contents`: its children become the bar's own and
            the rows above take over. The sentence still never shrinks — it gets a row. */}
        <div className="flex shrink-0 items-center justify-end gap-2.5 phone:contents tablet:contents">
          {/* **«Ocultar las herramientas»** (sprint 43 día 1, ADR 0090): one button, in the same place in
              both states — the box that is pressed does not travel — pressed while the tools are hidden.
              Beside the device toggle, because both say how the page is looked at; 30 × 30 like Deshacer.
              The drawing: the rail's edge inside the page's frame, and the arrow that folds it away or
              brings it back. Only where a caller can act on it. */}
          {onToggleTools ? (
            <button
              ref={toolsButton}
              type="button"
              aria-label={es["editor.tools.hide"]}
              aria-pressed={toolsHidden}
              onClick={onToggleTools}
              className={
                "ui-interactive flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-ui-sm phone:order-2 " +
                (toolsHidden
                  ? "bg-ui-brand-surface text-ui-brand-deep"
                  : "text-ui-ink hover:bg-ui-bg")
              }
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.9}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <path d="M9 4v16" />
                {toolsHidden ? (
                  <path d="M13 12h5M16 9.5l2 2.5-2 2.5" />
                ) : (
                  <path d="M18 12h-5M15 9.5l-2 2.5 2 2.5" />
                )}
              </svg>
            </button>
          ) : null}
          <div className="flex phone:order-2">
            <DeviceToggle device={device} onChange={changeDevice} />
          </div>

          <button
            type="button"
            aria-label={es["editor.undo"]}
            disabled={!canUndo}
            onClick={() => {
              if (canUndo) setTurning("back");
              onUndo();
            }}
            className={
              "ui-interactive flex h-[30px] w-[30px] items-center justify-center rounded-ui-sm phone:order-1 phone:ml-auto " +
              (canUndo || turning === "back" ? "ui-turn-back " : "") +
              (canUndo ? "cursor-pointer text-ui-ink hover:bg-ui-bg" : "text-ui-muted opacity-40")
            }
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.9}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 8h11a5 5 0 0 1 0 10H8" />
              <path d="M7 4L3 8l4 4" />
            </svg>
          </button>
          <button
            type="button"
            aria-label={es["editor.redo"]}
            disabled={!canRedo}
            onClick={() => {
              if (canRedo) setTurning("on");
              onRedo();
            }}
            className={
              "ui-interactive flex h-[30px] w-[30px] items-center justify-center rounded-ui-sm phone:order-1 " +
              (canRedo || turning === "on" ? "ui-turn-on " : "") +
              (canRedo ? "cursor-pointer text-ui-ink hover:bg-ui-bg" : "text-ui-muted opacity-40")
            }
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.9}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 8H10a5 5 0 0 0 0 10h6" />
              <path d="M17 4l4 4-4 4" />
            </svg>
          </button>

          {/* The status: the save sentence and the account, together because below 1024 they are
              the row that drops under the rest — the whole row on a tablet, the third on a phone,
              wrapping onto two lines at 320 when the sentence has a count in it. **The sentence
              itself may wrap on a phone since sprint 29 día 6**: with photographs and fonts both
              short it measured 388–403 px in Chromium, wider than a 390 phone's row; each count
              alone fits at 320 («· 1 foto sin subir» 262 px, «· 2 fuentes sin subir» 287 of 288). */}
          <div className="flex items-center gap-2.5 phone:order-3 phone:basis-full phone:flex-wrap phone:justify-between phone:gap-y-1 tablet:order-last tablet:basis-full tablet:justify-end">
            {saveStatus ? (
              <span
                className={
                  "inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-medium phone:whitespace-normal " +
                  (saveStatus === "saved" ? "text-ui-muted" : "text-ui-danger-deep")
                }
              >
                {saveStatus === "saved" ? (
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    className="text-ui-ok"
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    {/* Drawn once as it arrives (sprint 35 día 7): mounted with the sentence and
                        kept while it is true, so a later save draws nothing. */}
                    <path className="ui-draw" pathLength={1} d="M20 6L9 17l-5-5" />
                  </svg>
                ) : null}
                {/**
                 * **«· fotos solo en este navegador» went with ADR 0037**, and the plain sentence
                 * that replaced it now carries a count when it has one. The three states are three
                 * different claims and `accountSentence` is where they are kept apart.
                 */}
                {saveStatus !== "saved"
                  ? es["editor.unsaved"]
                  : savedWhere === "account"
                    ? accountSentence(photosMissing, fontsMissing, filesMissing)
                    : es["editor.saved"]}
              </span>
            ) : null}

            {onSaveToAccount ? (
              <button
                type="button"
                onClick={onSaveToAccount}
                /**
                 * **`border-ui-line` is not a token and never was**, so Tailwind emitted no colour for
                 * it and the bare `border` fell back to `currentColor` — this button has been drawing a
                 * near-black 1px outline, measured in Chromium as `rgb(15, 23, 42)`, where a hairline
                 * was meant. A class that silently resolves to nothing is the same failure mode as the
                 * missing `--color-ui-line`: no error anywhere, just the wrong thing on screen.
                 */
                className="ui-interactive flex h-9 cursor-pointer items-center justify-center rounded-ui border border-ui-border px-[18px] text-sm font-semibold text-ui-ink hover:border-ui-border-strong hover:bg-ui-bg phone:h-auto phone:border-0 phone:px-0 phone:py-1 phone:text-ui-brand-deep phone:underline"
              >
                {es["account.save.open"]}
              </button>
            ) : null}
          </div>

          <button
            ref={downloadButton}
            type="button"
            onClick={onDownload}
            disabled={building}
            data-building-return="download"
            className={
              "ui-magnet ui-interactive flex h-9 items-center justify-center rounded-ui px-[18px] text-sm font-semibold text-white phone:order-1 " +
              (building ? "bg-ui-brand opacity-65" : "cursor-pointer bg-ui-brand hover:shadow-ui-2")
            }
          >
            {building ? es["editor.downloading"] : es["editor.download"]}
          </button>
        </div>
      </header>

      {/* On a phone the rail is a bar fixed to the bottom, so this row leaves it room: its own
          height plus the home indicator's inset, which `viewport-fit: cover` makes non-zero. */}
      <div
        ref={railRow}
        className={`flex flex-grow overflow-hidden ${
          toolsHidden ? "" : "phone:pb-[calc(56px+env(safe-area-inset-bottom))]"
        }`}
      >
        {/* `overflow-y-auto`, for the reason `panelShell` above gives and measured the same way: the
            rail is as tall as this row and its items are not. Eight of them need 705px, so in a
            window 640px tall the last 65 were unreachable — and the last item is the design-tools
            switch, so the control that turns the studio off was behind the one edge nothing could
            scroll. It has 15px to spare at 720. */}
        {/* Nothing of the tools while they are hidden (sprint 43 día 1, ADR 0090): the rail that was
            there is seen to leave (`RailLeaves`), and the row keeps the canvas as its one child. */}
        {drawn === "none" ? null : drawn === "radial" ? (
          <RadialRail
            rail={rail}
            tools={railTools}
            onRailChange={onRailChange}
            // What the fan's pills say: the tool, the tools there are, the device, the page and its
            // sections. Any of them different, and an open fan is closed by construction.
            // And an Escape typed inside the canvas (sprint 43 día 4): the frame's document never
            // reaches this window, so the editor counts them and the count is part of the context.
            foldWhen={`${rail}|${designTools}|${device}|${currentPageId}|${frameEscapes}|${sections.map((s) => s.id).join(",")}`}
            sections={sections}
            onPointSection={onPointSection}
            onChooseSection={onChooseSection}
            leaves={<RailLeaves row={railRow} />}
            foot={
              <>
                {designSwitch}
                {layoutSwitch}
              </>
            }
            className={arrival(arriving || railSwitched, 1)}
            style={arrivalDelay(arriving, 1)}
            hubRef={radialHub}
            {...(onRailKeyboard ? { onKeyboard: onRailKeyboard } : {})}
          />
        ) : (
          <nav
            ref={railNav}
            data-testid="rail"
            // Named, because «navegación» alone says nothing about which: these are the panels the
            // editor opens beside the canvas, and the design-tools switch that adds two of them.
            aria-label={es["editor.rail.label"]}
            // **A bottom bar on a phone (ADR 0042 §2):** fixed, full width, the five items in a
            // row with icon and word, above the home indicator. The same five buttons — nothing is
            // added or taken away by the move; the studio items and the switch are already absent
            // below 1024 (ADR 0025 §5). An 80px rail took a quarter of a 320px screen.
            className={`${arrival(arriving || railSwitched, 1)}relative flex w-20 shrink-0 flex-col items-center gap-3.5 overflow-y-auto border-r border-ui-border bg-ui-surface py-3.5 phone:fixed phone:inset-x-0 phone:bottom-0 phone:z-20 phone:h-auto phone:w-auto phone:flex-row phone:items-stretch phone:justify-around phone:gap-0 phone:overflow-visible phone:border-t phone:border-r-0 phone:pt-1 phone:pb-[calc(4px+env(safe-area-inset-bottom))]`}
            style={arrivalDelay(arriving, 1)}
          >
            <RailLeaves row={railRow} />
            {/* **The chosen item's mark: one for the whole rail, and it travels** (sprint 35 día 2).
              It used to be three cues on each item, appearing and disappearing — the square's tint,
              its shadow and a rule on the rail's inner edge. Now the tint and the rule are one
              thing that slides from the item that was chosen to the one that is, as the page tabs'
              indicator does, measured the same way (`offsetLeft`/`offsetTop`, inside the rail's
              own scroll). The label keeps its weight and colour: the words still say which, without
              the mark. Hidden from assistive technology: `aria-pressed` already says it. Placed
              without travel the first time, so it does not slide in from the corner on load. */}
            <span
              aria-hidden="true"
              data-testid="rail-mark"
              className={`pointer-events-none absolute top-0 left-0 rounded-ui bg-ui-brand-surface shadow-ui-1 ${
                railMark?.travels ? "ui-slide" : ""
              }`}
              style={{
                width: railMark?.width ?? 0,
                height: railMark?.height ?? 0,
                transform: `translate(${railMark?.left ?? 0}px, ${railMark?.top ?? 0}px)`,
                opacity: railMark ? 1 : 0,
              }}
            >
              {/* The rule on the inner edge, «you are here» in a vertical navigation, riding with
                the tint: at the rail's left edge whatever the square's offset. Not on a phone,
                where the rail is a bar along the bottom and has no inner edge. */}
              <span
                className="absolute top-1/2 h-7 w-[3px] -translate-y-1/2 rounded-full bg-ui-brand phone:hidden"
                style={{ left: -(railMark?.left ?? 0) }}
              />
            </span>
            {/* The six that are always there, in `RAIL_ORDER` — the list the radial menu fans out
              in too, so the two layouts cannot disagree on where a tool is (sprint 39 día 2). */}
            {RAIL_ORDER.map((item) => (
              <RailButton
                key={item}
                icon={item}
                label={RAIL_LABELS[item]}
                active={rail === item}
                onSelect={() => onRailChange(item)}
              />
            ))}
            {/* The fifth item, and the only one the switch adds (ADR 0025 §6). **Absent** rather than
              dimmed while the tools are off: `RailLabel`'s own note records that the grey shade for
              "this exists but not yet" lost its last caller in sprint 6, and it is not coming back
              for a panel that is a setting away rather than a sprint away. */}
            {designTools ? (
              <RailButton
                icon="design"
                label={es["editor.rail.design"]}
                active={rail === "design"}
                onSelect={() => onRailChange("design")}
                entersAfter={0}
              />
            ) : null}
            {/* The seventh item, and the second the switch adds (ADR 0033 §11). **Absent** rather than
              dimmed while the tools are off, for the reason `RailLabel`'s own note gives and ADR 0025
              §6 fixes: the grey shade for «this exists but not yet» lost its last caller in sprint 6
              and is not coming back for a panel that is a setting away. */}
            {designTools ? (
              <RailButton
                icon="collections"
                label={es["editor.rail.collections"]}
                active={rail === "collections"}
                onSelect={() => onRailChange("collections")}
                // Half a beat behind «Diseño», so the two read as a sequence rather than a flash.
                // Small on purpose: a stagger long enough to notice is a stagger long enough to
                // wait for, and this is a rail, not a reveal.
                entersAfter={60}
              />
            ) : null}
            {designSwitch}
            {/* Under the design-tools switch, and only where the layout is offered (ADR 0072). */}
            {layoutSwitch}
          </nav>
        )}

        {/* The wide side gutters centre the canvas when it is alone; with a panel open they would
            only squeeze the preview, so they go. */}
        <main
          ref={panelRow}
          data-testid="canvas-and-panel"
          // Named, because the canvas holds the client's own page and that page has a `<main>` of
          // its own: two unnamed `main` landmarks is axe's `landmark-unique`, measured the moment
          // this one existed. The editor's is the area somebody edits in.
          aria-label={es["editor.main.label"]}
          // `tablet:`/`studio:` where this said `sm:`: the wide gutters start at 721 instead of
          // 640, and on a phone the row keeps 8px a side so the 320px mobile canvas sits at zoom 1
          // from a 336px window up.
          // On a phone the gutter above the canvas is 12px, too short for the width notice; it grows
          // to the desktop's 24 only while the notice is drawn (the desktop view on a phone).
          // With the tools hidden the wide gutters go too (ADR 0090 §3): the gutter weighs more than
          // the rail — 96 px a side against 80 — and the point of hiding is the page at its size.
          className={`flex flex-grow gap-6 overflow-hidden pt-6 phone:px-2 ${
            viewWidth === null ? "phone:pt-3" : ""
          } ${panel || toolsHidden ? "px-6" : "px-6 tablet:px-24 studio:px-24"}`}
          onKeyDown={closePanelOnEscape}
        >
          {/* **The width notice lives in the gutter above the card, never over it** (ADR 0061 §2).
              Over the card it covered the canvas's own hint line at 1024 — measured in the first
              screenshot of sprint 31 día 1. The gutter is the row's 24px top padding, which the
              row's `overflow: hidden` does not clip (it clips at the padding box), so a box anchored
              to the bottom-full of this wrapper sits there without moving the card a pixel.

              A wrapper and not a sibling: the walks read the row's children — the first is the
              canvas, the last the open panel — so the row keeps exactly the children it had.
              `min-w-0` here and on `canvas-area` because the card is laid out wider than the room
              (1280 in 532) and a flex item's automatic minimum is its content's.

              **A column since the help line (ADR 0071, sprint 36 día 1)**: the canvas area above and
              the line below it on a desktop — the line takes its 32 px from the area, so the card
              is laid out that much shorter and the `ResizeObserver` on the area sees the room that
              is really there; on a phone the line goes first, above the card, because the foot of
              the screen is the rail's and the sheet's. Nothing of the line is ever over the card. */}
          <div className="relative flex min-w-0 flex-grow flex-col">
            {viewWidth !== null && (
              <p
                data-testid="canvas-view-width"
                className="pointer-events-none absolute bottom-full left-1/2 mb-[2px] -translate-x-1/2 whitespace-nowrap rounded-ui border border-ui-border bg-ui-surface px-2 py-px text-[11px] leading-4 font-medium text-ui-muted"
              >
                {es["editor.canvas.viewWidth"].replace("{px}", String(viewWidth))}
              </p>
            )}
            {/* **`overflow: clip`, never `hidden`: the box that holds the card clips it and is not
                a scroll container** (sprint 31 día 1, measured). Under a zoom the card is laid out
                `100 / zoom %` tall and scaled back, and `transform` takes no layout space — so the
                card's layout box is taller than this one by `height × (1 / zoom − 1)`. With
                `hidden` that excess was scrollable by script, and the canvas's own
                `scrollIntoView` (an entry of the header taking the canvas to its section) scrolled
                *this* box too: at 1440 with no panel it sat 83 px down, exactly 868 × (1 / 0.9125 −
                1), the page's top was cut off under the editor's row, and a press on the header
                landed on the row. It had been there at 1024 with a panel open since the canvas
                learned to zoom; ADR 0061 made a zoom under 1 every laptop's case and the sprint 30
                día 3 walk found it. `clip` paints the same and cannot be scrolled by anything. It is
                not a scroll container, so the flex minimum that `hidden` used to zero is zeroed by
                `min-w-0` instead. */}
            <div
              ref={canvasArea}
              data-testid="canvas-area"
              className="flex min-h-0 min-w-0 flex-grow justify-center overflow-clip"
            >
              <div
                data-testid="canvas-card"
                className={`flex shrink-0 flex-col overflow-hidden rounded-ui bg-ui-surface shadow-ui-1 ${
                  changingDevice ? "ui-reflow" : ""
                }`}
                // Ends the moment the width has actually arrived. Nothing schedules a fallback: a
                // run with reduced motion never starts a transition, and leaving the class on an
                // idle card costs nothing — it only matters while a width is changing.
                onTransitionEnd={(event) => {
                  if (event.propertyName === "width") setChangingDevice(false);
                }}
                // **The width the pre-download gate measures, imported rather than written again.**
                // This was 400 from the day the chrome was built — a number with no recorded reason,
                // chosen because it is narrow enough for the renderer's own responsive CSS to take
                // over, which 720 already decides. Meanwhile `overflowCheck` warns about what sticks
                // out **at 320**, and its own words are «Míralo en la vista de móvil» — sending the
                // owner to a canvas where the thing it just measured does not happen. Mockup 14 draws
                // the phone frame at 330px with 12px of padding, so the page inside it is about 304:
                // the drawing was never 400 either. One number, and it lives where the gate is.
                style={{
                  width: layoutWidth,
                  // `transform` takes no layout space, so the card still *occupies* `layoutWidth`
                  // and overflows its container evenly on both sides; scaling about the top centre
                  // then pulls it back to exactly the space there is. The height is divided by the
                  // same factor so the shrunk card still fills the row instead of leaving a band of
                  // grey below it.
                  height: zoom < 1 ? `${100 / zoom}%` : "100%",
                  transform: zoom < 1 ? `scale(${zoom})` : undefined,
                  transformOrigin: "top center",
                }}
              >
                {children}
              </div>
            </div>
            {helpLine ? (
              <HelpLine
                live={helpLine.live}
                quiet={helpLine.quiet}
                onUndo={helpLine.onUndo}
                {...(helpLine.onUnlink ? { onUnlink: helpLine.onUnlink } : {})}
                onDismiss={helpLine.onDismiss}
                {...(helpLine.onDismissOffer
                  ? {
                      onDismissOffer: () => {
                        // The cross is about to leave the page with the focus on it, which would
                        // drop the focus on <body> and send the next Tab back to the top. It goes
                        // to the switch the sentence was about instead, where the answer can still
                        // be changed — only when it was on the cross: a press from elsewhere moves
                        // nothing.
                        const fromTheCross = document.activeElement?.closest("[data-help-offer]");
                        helpLine.onDismissOffer?.();
                        if (fromTheCross)
                          layoutSwitchButton.current?.focus({ preventScroll: true });
                      },
                    }
                  : {})}
                className={`${arrival(arriving, 2)}phone:order-first`}
                style={arrivalDelay(arriving, 2)}
              />
            ) : null}
          </div>
          {panel ? (
            <PanelHost key={panelKey ?? "panel"} row={panelRow}>
              {panel}
            </PanelHost>
          ) : null}
        </main>
      </div>
    </div>
  );

  /*
   * **«Mostrar las herramientas» on a phone** (sprint 43 día 2, ADR 0090's note): with the tools hidden
   * the bar is hidden too on a phone (`phone:hidden` above), so this is the way back — 44 px, round,
   * bottom right over the safe area, where the thumb rests. Only on a phone (`hidden phone:flex`), and
   * only while the tools are hidden. **Its ceiling is written**: `z-[19]`, over the canvas's own layers
   * (a panel 11, the radial strip 12) and under every sheet, dialog and the building screen, which are
   * 20 and come after the shell — so nothing that opens can ever be under it.
   */
  const floating =
    toolsHidden && onToggleTools ? (
      <button
        ref={floatButton}
        type="button"
        data-testid="tools-show"
        aria-label={es["editor.tools.show"]}
        onClick={() => {
          showFromFloat.current = true;
          onToggleTools();
        }}
        className="ui-interactive fixed right-3 bottom-[calc(12px+env(safe-area-inset-bottom))] z-[19] hidden h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-ui-border bg-ui-surface text-ui-brand-deep shadow-ui-2 phone:flex"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 15h18" />
          <path d="M12 12.5V7M9.5 9.5 12 7l2.5 2.5" />
        </svg>
      </button>
    ) : null;

  return (
    <>
      {shell}
      {floating}
      {overlay}
    </>
  );
}
