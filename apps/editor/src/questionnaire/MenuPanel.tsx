"use client";

import { PHONE_BAR_MAX, TWO_RAILS_FOLD_WIDTH } from "@retorika/renderer";
import {
  BRAND_NAME_SIZES,
  HEADER_ALIGNMENTS,
  HEADER_BACKGROUNDS,
  HEADER_GAPS,
  HEADER_SIZES,
  type Header,
  type HeaderAction,
  type HeaderLayout,
  type HeaderPart,
  LOGO_SIZES,
  MENU_LABEL_MAX,
  MENU_LABEL_MIN,
  type MenuLabelTarget,
  menuLabelIssue,
  PAGES_POSITIONS,
  type PagesPosition,
  type RetorikaDocument,
  SECTIONS_ON_MOBILE,
  SECTIONS_POSITIONS,
  type SectionsPosition,
} from "@retorika/schema";
import {
  type ComponentProps,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import type { HeaderPreview, HeaderPreviewer } from "../editor/headerPreview.ts";
import {
  brandNamePatch,
  brandPlacePatch,
  brandWithPagesPatch,
  columnCardNote,
  columnNote,
  foldedCanvasNote,
  foldNoteText,
  headerColorInForce,
  headerExact,
  headerStateFor,
  headerStylePatch,
  logoSizePatch,
  lookPatch,
  type MenuBlock,
  type MenuMode,
  menuModePatch,
  menuStatusText,
  nameSizePatch,
  type PageRow,
  PHONE_BUTTON_MAX,
  pagesPositionPatch,
  phoneSpan,
  progressPatch,
  publishedOnlyNote,
  rowReasonText,
  type SectionRow,
  schemeSwatch,
  sectionsMobilePatch,
  sectionsPositionPatch,
  stickyPatch,
  widthPhrase,
} from "../editor/headerState.ts";
import type { GestureHint } from "../editor/helpLine.ts";
import {
  arriveSharp,
  Face,
  Note,
  PanelHeader,
  PanelSection,
  panelFrame,
  pressBox,
  pressLabel,
  Segment,
  Segments,
  SmallButton,
} from "../editor/panelKit.tsx";
import es from "../locales/es.json" with { type: "json" };

/**
 * «Menú» — the site's header (ADR 0057): which menus it draws, what each entry says, which
 * destination is the button, and how the bar sits. Opened from the rail and by pressing the header
 * in the canvas (sprint 30 día 3); its controls arrived on día 4.
 *
 * **Six blocks, top to bottom, in the order an owner decides them**: the brand (name and logo,
 * ADR 0059, día 5), the pages menu, the sections menu of the page being edited, the button, the
 * layout — with, since sprint 39 día 2, where the brand sits and where the links go, the bar's two
 * other left-centre-right choices — and the look (día 6) — and under the look, with the design tools on, the exact colour
 * and size of each part, rule 6's marked exceptions behind the same switch the text toolbar's are.
 *
 * **Every sentence is asked of the renderer** through `headerStateFor` — the counts, whether a menu
 * is drawn, what an empty «Se lee como…» falls back to, whether a fixed bar lets go on a phone. The
 * panel describes the header the published page has, never one it might have.
 *
 * **One place, one verb, one state** (sprint 39 día 1, ADR 0078). A page's switch and a section's
 * live here and nowhere else; «Páginas» and «Campos» read the state in a line and open this panel at
 * the row with a door (`focusBlock`), so the owner who was there lands on the switch — or, for a row
 * that has none, on the row, whose note says why.
 */

/** A block or a row «Menú» can be opened at and give the keyboard to. */
export type MenuFocusBlock =
  | { block: "brand" }
  | { block: "page"; pageId: string }
  | { block: "section"; sectionId: string };
/** A token and not a flag, so asking for the same row twice focuses it twice. */
export type MenuFocus = MenuFocusBlock & { token: number };

/** The `data-menu-row` a page's or a section's row carries, which the door finds it by. */
export function menuRowKey(target: Exclude<MenuFocusBlock, { block: "brand" }>): string {
  return target.block === "page" ? `page:${target.pageId}` : `section:${target.sectionId}`;
}

export interface MenuPanelProps {
  doc: RetorikaDocument;
  /** The page the canvas is drawing; its sections are the sections menu shown. */
  pageId: string | undefined;
  /** The width the canvas lays the page out at and the view it is in — what the sentence about a
   * column reads, so it says what the canvas shows (David's adjustment 1 on sprint 31). */
  layoutWidth: number;
  device: "desktop" | "mobile";
  /** The object URL of the logo's bytes, when the document names a logo and this browser holds
   * it — the same map the canvas draws from. */
  logoUrl: string | undefined;
  /** The logo is hard to see on the bar it sits on (`reviewLogo`, ADR 0059): said here, where the
   * owner is looking at it, and again before the download. */
  logoFaint: boolean;
  /** The design switch (ADR 0025): with it on, each part of the header takes an exact colour and
   * size, as a text does from its toolbar. Off, the look is the closed choices and nothing else. */
  designTools: boolean;
  /** Open the picker for the logo. `Editor` owns the one hidden input, as it does for photographs. */
  onChangeLogo: () => void;
  onRemoveLogo: () => void;
  onSetHeader: (patch: Partial<Header>) => void;
  onSetHeaderAction: (action: HeaderAction | null) => void;
  /** `null` goes back to the derived label. Called only with a label the schema accepts. */
  onSetMenuLabel: (target: MenuLabelTarget, label: string | null) => void;
  onSetPageInMenu: (pageId: string, inMenu: boolean) => void;
  onSetSectionInMenu: (sectionId: string, inMenu: boolean) => void;
  /** The canvas's bar, previewed by attribute while a segment is under the mouse (David's
   * adjustment 3 on sprint 35): absent where there is no canvas to preview on. */
  preview?: HeaderPreviewer;
  /** A block or a row to bring into view and give the keyboard to, each time the token changes:
   * the brand's, when the canvas's brand was double-clicked (sprint 35 día 6) — the second way in,
   * for whoever does not know the gesture exists — or a page's or a section's row, from the door in
   * «Páginas» or «Campos» (sprint 39 día 1). */
  focusBlock?: MenuFocus | undefined;
  /**
   * The gesture of the control under the hand or the keyboard, for the help line (sprint 39 día 3,
   * ADR 0071): «Dónde va» and «Dónde va la marca» have a twin on the canvas, and the sentence that
   * names it is an instruction, which the line says in its quiet voice while the control has the
   * focus or the mouse — never a note beside the control. `null` when the hand leaves.
   */
  onGesture?: ((gesture: GestureHint | null) => void) | undefined;
  onClose: () => void;
}

const PLACES = ["start", "center", "end"] as const;

const LAYOUTS: readonly HeaderLayout[] = ["brand-left", "centered", "stacked"];
const MODES: readonly MenuMode[] = ["auto", "always", "never"];
/** The exact controls a part takes: a colour for all five, a size in pixels for the four with words
 * — the bar has none of its own, and its colour is its background. */
const SIZED_PARTS: ReadonlySet<HeaderPart> = new Set([
  "brand",
  "pagesLinks",
  "sectionsLinks",
  "action",
]);

const radioClass = "h-[16px] w-[16px] shrink-0 accent-[var(--ui-brand)]";

export function MenuPanel({
  doc,
  pageId,
  layoutWidth,
  device,
  logoUrl,
  logoFaint,
  designTools,
  onChangeLogo,
  onRemoveLogo,
  onSetHeader,
  onSetHeaderAction,
  onSetMenuLabel,
  onSetPageInMenu,
  onSetSectionInMenu,
  preview,
  focusBlock,
  onGesture,
  onClose,
}: MenuPanelProps) {
  const headingId = useId();
  const groupId = useId();
  const state = headerStateFor(doc, pageId);
  // A panel closed with the mouse still on a segment never sees the pointer leave: put the bar back.
  useEffect(() => () => preview?.end("restore"), [preview]);
  // And a panel closed with the hand on «Dónde va» never sees it leave either: the line falls quiet.
  useEffect(() => () => onGesture?.(null), [onGesture]);
  /**
   * The wrapper that tells the line which gesture the control under the hand has (sprint 39 día 3).
   * Focus and blur bubble through React, so a radio inside the group reports for the group; the
   * mouse only on a mouse — a finger has no hover and a phone's canvas has no zones. Nothing in the
   * phone view, where the canvas offers no zones and no edge to pull, as the notes it replaces said.
   */
  const gestureHost = (gesture: GestureHint | null): ComponentProps<"div"> =>
    gesture === null || !onGesture || device !== "desktop"
      ? {}
      : {
          onFocus: () => onGesture(gesture),
          onBlur: () => onGesture(null),
          onPointerEnter: (event: PointerEvent) => {
            if (event.pointerType === "mouse") onGesture(gesture);
          },
          onPointerLeave: (event: PointerEvent) => {
            if (event.pointerType === "mouse") onGesture(null);
          },
        };
  const panel = useRef<HTMLElement>(null);
  // The block or row asked for, scrolled into the panel's view and given the keyboard. Nothing
  // without a token.
  useEffect(() => {
    if (!focusBlock) return;
    const host = panel.current;
    if (!host) return;
    if (focusBlock.block === "brand") {
      const block = host.querySelector<HTMLElement>('fieldset[data-menu-block="brand"]');
      if (!block) return;
      block.scrollIntoView({ block: "nearest" });
      // The checked radio of the block — the word in force — and the first one failing that.
      (
        block.querySelector<HTMLInputElement>('input[type="radio"]:checked') ??
        block.querySelector<HTMLInputElement>('input[type="radio"]')
      )?.focus();
      return;
    }
    /*
     * **The door always lands on something** (David's adjustment 1 approving sprint 39). A row with a
     * switch gives the keyboard to the switch; a row without one — Inicio, a page drawn per entry, a
     * cover, a footer, an avance, a section that opens its page — is focusable itself (`tabindex`
     * -1) and takes it, with its note saying why there is nothing to change here. A focus that fell
     * on `body` would be a keyboard user lost after a press that promised a place.
     */
    const row = host.querySelector<HTMLElement>(
      `[data-menu-row="${CSS.escape(menuRowKey(focusBlock))}"]`,
    );
    if (!row) return;
    row.scrollIntoView({ block: "nearest" });
    (row.querySelector<HTMLInputElement>('input[type="checkbox"]') ?? row).focus();
  }, [focusBlock]);
  const oneLine = state.layout !== "stacked";
  // «En medio» on a one-line bar moves the pages' menu in the markup (ADR 0070 §2), which no attribute
  // does: it is not previewed, to or from, so the canvas never shows on hover what a press would not.
  const placePreview = (place: (typeof PLACES)[number]): HeaderPreview | null =>
    oneLine && (place === "center" || state.brand.place === "center")
      ? null
      : { attribute: "data-brand-place", value: place };
  const placeNote = state.brand.inRail
    ? es["editor.menuPanel.placeRail"].replace(
        "{screens}",
        widthPhrase(state.pagesFoldWidth, "from"),
      )
    : !oneLine
      ? es["editor.menuPanel.placeStacked"]
      : state.brand.place === "center"
        ? es["editor.menuPanel.placeCenter"]
        : state.brand.place === "end"
          ? es["editor.menuPanel.placeEnd"]
          : null;
  // Under «Dónde van los enlaces»: with the brand in the middle or at the end, the strip keeps beside
  // it and the alignment moves only the sections' row, when there is one (ADR 0070 §3).
  const alignBesideBrand =
    state.brand.shown && oneLine && !state.brand.inRail && state.brand.place !== "start"
      ? state.sectionsPosition === "row" && state.sections !== null
        ? es["editor.menuPanel.alignBesideBrandRow"]
        : es["editor.menuPanel.alignBesideBrand"]
      : null;
  const chosenAction = state.actionChoices.find((choice) => choice.key === state.actionKey);
  // **Why the bar folds, under «Dónde va»** (sprint 34 día 4, ADR 0067): by its weight — tablets, or
  // the desktop site carrying the phone's menu — and, where the canvas lays the page out at or under
  // the fold, that the canvas shows «Menú» too and from which width it is seen whole. The cards' twin
  // on the canvas (ADR 0066) and, with the canvas folded, «Menú» as the pages' grip (sprint 34 día 5)
  // are gestures: the help line says them while the hand is on the cards (sprint 39 día 3).
  const foldedCanvas = foldedCanvasNote(state.fold, layoutWidth, device);
  const foldNotes = [
    state.fold === undefined ? null : foldNoteText(state.fold),
    foldedCanvas,
  ].flatMap((note) => (note === null ? [] : [<Note key={note}>{note}</Note>]));
  const pagesGesture: GestureHint =
    foldedCanvas !== null && state.pagesMenu.drawn ? "foldedMenu" : "menu";
  // A column card says when the fold keeps its column away: the pages' column from the rails'
  // width; the sections', from 1248 too when the pages stand in the column opposite.
  const pagesCardNote = (position: PagesPosition) =>
    position === "bar" ? null : columnCardNote(state.fold, state.pagesFoldWidth);
  const sectionsCardNote = (position: SectionsPosition) =>
    position !== "left" && position !== "right"
      ? null
      : columnCardNote(
          state.fold,
          state.pagesPosition !== "bar" && state.pagesPosition !== position
            ? Math.max(TWO_RAILS_FOLD_WIDTH, state.pagesFoldWidth)
            : state.pagesFoldWidth,
        );

  return (
    <aside ref={panel} aria-labelledby={headingId} className={panelFrame}>
      <PanelHeader
        id={headingId}
        title={es["editor.menuPanel.title"]}
        help={es["editor.menuPanel.help"]}
        close={{ label: es["editor.menuPanel.close"], onClick: onClose }}
      />

      {state.drawn ? null : (
        <p className="m-0 text-[13px] leading-snug text-ui-ink">
          {es["editor.menuPanel.noHeader"]}
        </p>
      )}
      {/* 0. The brand: the business name, and the logo on the bar it will sit on (ADR 0059). */}
      <PanelSection legend={es["editor.menuPanel.brandBlock"]} data-menu-block="brand">
        <Check
          label={es["editor.menuPanel.brand"]}
          checked={state.brandName}
          onChange={(name) => onSetHeader(brandNamePatch(doc, name))}
          notes={[]}
        />
        <div className="flex items-center gap-3">
          {state.logoSrc === undefined ? null : (
            // The logo on the bar's own colour, at the height the page draws it: what the owner
            // sees here is what the visitor sees, dark bar or light. Decorative — the words beside
            // it say what it is.
            <span
              data-testid="logo-swatch"
              style={{ background: state.barBackground }}
              className="flex h-[68px] min-w-20 shrink-0 items-center justify-center rounded-ui-sm border border-ui-border px-1.5"
            >
              {logoUrl === undefined ? null : (
                <img
                  src={logoUrl}
                  alt=""
                  onLoad={arriveSharp}
                  style={{ height: `${state.brand.logoPx}px` }}
                  className="w-auto max-w-[112px] object-contain"
                />
              )}
            </span>
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-[13px] font-semibold text-ui-ink">
              {es["editor.menuPanel.logo"]}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {state.logoSrc === undefined ? (
                <SmallButton label={es["editor.menuPanel.logoUpload"]} onClick={onChangeLogo} />
              ) : (
                <>
                  <SmallButton label={es["editor.menuPanel.logoChange"]} onClick={onChangeLogo} />
                  <SmallButton
                    label={es["editor.menuPanel.logoRemove"]}
                    onClick={onRemoveLogo}
                    danger
                  />
                </>
              )}
            </div>
          </div>
        </div>
        <Note>
          {state.logoSrc === undefined
            ? es["editor.menuPanel.logoNone"]
            : es["editor.menuPanel.logoShown"].replace("{px}", String(state.brand.logoPx))}
        </Note>
        {/* The logo's size (ADR 0069), offered with a logo: the sentence above says the pixels the
            page draws, and on a phone the large one is what the bar has room for. */}
        {state.logoSrc === undefined ? null : (
          <>
            <Segments
              name={`${groupId}-logo-size`}
              label={es["editor.menuPanel.logoSize"]}
              options={LOGO_SIZES}
              value={state.brand.logoSize}
              labelOf={(size) => es[`editor.menuPanel.logoSize.${size}`]}
              onSelect={(size) => onSetHeader(logoSizePatch(doc, size))}
              preview={(size) => ({
                attribute: "data-logo-size",
                value: size === "md" ? null : size,
              })}
              previewer={preview}
            />
            {state.brand.logoPhonePx < state.brand.logoPx ? (
              <Note>
                {es["editor.menuPanel.logoShownPhone"]
                  .replace("{px}", String(state.brand.logoPhonePx))
                  .replace("{max}", String(PHONE_BAR_MAX))}
              </Note>
            ) : null}
            {state.brand.logoSize === "lg" && state.brand.logoWide ? (
              <Note>{es["editor.menuPanel.logoWide"]}</Note>
            ) : null}
          </>
        )}
        {logoFaint ? <Note tone="warn">{es["editor.menuPanel.logoFaint"]}</Note> : null}
        {/* The name's size (ADR 0069), offered with the name: the scale's own three sizes. */}
        {state.brandName ? (
          <>
            <Segments
              name={`${groupId}-name-size`}
              label={es["editor.menuPanel.nameSize"]}
              options={BRAND_NAME_SIZES}
              value={state.brand.nameSize}
              labelOf={(size) => es[`editor.menuPanel.nameSize.${size}`]}
              onSelect={(size) => onSetHeader(nameSizePatch(doc, size))}
              preview={(size) => ({
                attribute: "data-name-size",
                value: size === "body" ? null : size,
              })}
              previewer={preview}
            />
            {state.brand.nameSize === "heading" ? (
              <Note>
                {es["editor.menuPanel.nameSizePhone"].replace("{max}", String(PHONE_BAR_MAX))}
              </Note>
            ) : null}
            {state.brand.nameSize !== "body" && state.look.size === "small" ? (
              <Note>{es["editor.menuPanel.nameSizeSmall"]}</Note>
            ) : null}
          </>
        ) : null}
        {/* What an empty brand means, said only then: what a shown one does is what the bar shows
            (sprint 39 día 4 took out the note that repeated it). */}
        {state.brand.shown ? null : <Note>{es["editor.menuPanel.brandNothing"]}</Note>}
      </PanelSection>

      {/* 1. The pages menu — its switch, then every page in the order of «Páginas», which is the
          order the menu publishes (ADR 0057, David's decision 2). */}
      <PanelSection legend={es["editor.menuPanel.pages"]}>
        <ModeSwitch
          name={`${groupId}-pages`}
          label={es["editor.menuPanel.pages"]}
          block={state.pagesMenu}
          menu="pages"
          onChange={(mode) => onSetHeader(menuModePatch(doc, "pages", mode))}
        />
        {/* Where it goes (ADR 0060): offered while it is drawn, since a place for a menu nobody
            sees is a decision about nothing. Then the brand and the button with it, offered only
            where that does something — drawn and in a column, with a brand or a button to send. */}
        {state.pagesMenu.drawn ? (
          <>
            <div {...gestureHost(pagesGesture)}>
              <Places
                name={`${groupId}-pages-place`}
                label={es["editor.menuPanel.wherePages"]}
                options={PAGES_POSITIONS}
                value={state.pagesPosition}
                onSelect={(position) => onSetHeader(pagesPositionPatch(doc, position))}
                cardNote={pagesCardNote}
              />
            </div>
            {foldNotes}
            {/* The sliding rule is the published page's alone (ADR 0063), said in the note at the
                foot; a column's card says what the canvas shows of it at this width. */}
            {state.pagesPosition === "bar" ? null : (
              <Note>{columnNote(state.pagesFoldWidth, layoutWidth, device)}</Note>
            )}
            {state.brandWithPagesOffered ? (
              <Check
                label={es["editor.menuPanel.brandWithPages"]}
                checked={state.brandWithPages}
                onChange={(on) => onSetHeader(brandWithPagesPatch(on))}
                notes={[
                  es["editor.menuPanel.brandWithPagesNote"].replace(
                    "{screens}",
                    widthPhrase(state.pagesFoldWidth, "below"),
                  ),
                ]}
              />
            ) : null}
          </>
        ) : null}
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {state.pageRows.map((row) => (
            <PageEntryRow
              key={row.pageId}
              row={row}
              onSetInMenu={onSetPageInMenu}
              onSetLabel={onSetMenuLabel}
            />
          ))}
        </ul>
      </PanelSection>

      {/* 2. The sections menu of the page being edited — the same switch, its sections, and what
          becomes of it on a phone. */}
      <PanelSection legend={es["editor.menuPanel.sections"]}>
        <ModeSwitch
          name={`${groupId}-sections`}
          label={es["editor.menuPanel.sections"]}
          block={state.sectionsMenu}
          menu="sections"
          onChange={(mode) => onSetHeader(menuModePatch(doc, "sections", mode))}
        />
        {state.sectionsMenu.drawn ? (
          <>
            <div {...gestureHost("menu")}>
              <Places
                name={`${groupId}-sections-place`}
                label={es["editor.menuPanel.whereSections"]}
                options={SECTIONS_POSITIONS}
                value={state.sectionsPosition}
                onSelect={(position) => onSetHeader(sectionsPositionPatch(doc, position))}
                cardNote={sectionsCardNote}
              />
            </div>
            {state.pagesMenu.drawn ? null : foldNotes}
            {sectionsPlaceNotes(state, layoutWidth, device).map((note) => (
              <Note key={note}>{note}</Note>
            ))}
          </>
        ) : null}
        <p className="m-0 text-[12px] font-semibold text-ui-ink">
          {es["editor.menuPanel.sectionsOf"].replace("{page}", state.pageTitle)}
        </p>
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {state.sectionRows.map((row) => (
            <SectionEntryRow
              key={row.sectionId}
              row={row}
              onSetInMenu={onSetSectionInMenu}
              onSetLabel={onSetMenuLabel}
            />
          ))}
        </ul>
        <div role="radiogroup" aria-label={phoneSpan("sectionsMobile", state.phoneWidth)}>
          <p className="m-0 mb-1 text-[12px] font-semibold text-ui-ink" aria-hidden="true">
            {phoneSpan("sectionsMobile", state.phoneWidth)}
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {SECTIONS_ON_MOBILE.map((mobile) => (
              <Segment
                key={mobile}
                name={`${groupId}-mobile`}
                label={es[MOBILE_LABEL[mobile]]}
                checked={state.sectionsMobile === mobile}
                onSelect={() => onSetHeader(sectionsMobilePatch(doc, mobile))}
              />
            ))}
          </div>
        </div>
      </PanelSection>

      {/* 3. The button: none, or one destination among the pages and the sections of this page. */}
      <PanelSection legend={es["editor.menuPanel.action"]}>
        <div className="flex flex-col gap-1.5">
          <Choice
            name={`${groupId}-action`}
            label={es["editor.menuPanel.actionNone"]}
            checked={state.actionKey === null}
            onSelect={() => onSetHeaderAction(null)}
          />
          {(["page", "section"] as const).map((kind) => {
            const choices = state.actionChoices.filter((choice) => choice.kind === kind);
            if (choices.length === 0) return null;
            return (
              <fieldset key={kind} className="m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0">
                <legend className="float-left mt-1 mb-1.5 w-full p-0 text-[12px] font-semibold text-ui-muted">
                  {kind === "page"
                    ? es["editor.menuPanel.actionPages"]
                    : es["editor.menuPanel.actionSections"]}
                </legend>
                {choices.map((choice) => (
                  <Choice
                    key={choice.key}
                    name={`${groupId}-action`}
                    label={
                      choice.where === undefined
                        ? choice.label
                        : es["editor.menuPanel.actionWhere"]
                            .replace("{label}", choice.label)
                            .replace("{page}", choice.where)
                    }
                    checked={state.actionKey === choice.key}
                    onSelect={() => onSetHeaderAction(choice.action)}
                  />
                ))}
              </fieldset>
            );
          })}
        </div>
        {chosenAction === undefined ? null : (
          <Note>
            {(state.actionLeavesMenu
              ? es["editor.menuPanel.actionNote"]
              : es["editor.menuPanel.actionNoteAlone"]
            ).replace("{label}", chosenAction.label)}
          </Note>
        )}
      </PanelSection>

      {/* 4. How the bar sits: three layouts drawn as what they are, fixed or not, a line or not. */}
      <PanelSection legend={es["editor.menuPanel.layout"]}>
        {state.barEmpty ? <Note>{es["editor.menuPanel.notes.barEmpty"]}</Note> : null}
        <div className="grid grid-cols-3 gap-1.5">
          {LAYOUTS.map((layout) => (
            <label key={layout} className={pressLabel}>
              <input
                type="radio"
                name={`${groupId}-layout`}
                checked={state.layout === layout}
                onChange={() => onSetHeader({ layout })}
                className="absolute h-px w-px opacity-0"
              />
              <Face
                chosen={state.layout === layout}
                className="flex h-full flex-col items-center gap-1.5 px-1.5 py-2"
              >
                <LayoutSketch layout={layout} />
                <span className="text-center text-[12px] leading-tight font-medium text-ui-ink">
                  {es[`editor.menuPanel.layout.${layout}`]}
                </span>
              </Face>
            </label>
          ))}
        </div>
        {/*
          **What is horizontal in the bar, together** (sprint 39 día 2, David's answer B): under the
          three layouts, where the brand sits in its line and where the links go — the two other
          left-centre-right choices of the bar, which lived in «Marca» and in «Aspecto» until this
          day. They read each other: «En medio» or «Al final» keeps the links beside the brand, and
          the note under the links says so. Names and patches unchanged; only their block moved.
        */}
        {/* Where the brand sits in its line (ADR 0070), offered while there is a brand to place. */}
        {state.brand.shown ? (
          <>
            {/* The gesture's twin (ADR 0070 §5) is the line's while the hand is here — not where
                the brand is in a column, which has no zones and no edge to pull. */}
            <div {...gestureHost(state.brand.inRail ? null : "brand")}>
              <Segments
                name={`${groupId}-brand-place`}
                label={es["editor.menuPanel.place"]}
                options={PLACES}
                value={state.brand.place}
                labelOf={(place) => es[`editor.menuPanel.place.${place}`]}
                onSelect={(place) => onSetHeader(brandPlacePatch(doc, place))}
                preview={placePreview}
                previewer={preview}
              />
            </div>
            {placeNote === null ? null : <Note>{placeNote}</Note>}
          </>
        ) : null}
        <Segments
          name={`${groupId}-align`}
          label={es["editor.menuPanel.align"]}
          options={HEADER_ALIGNMENTS}
          value={state.look.align}
          labelOf={(align) => es[`editor.menuPanel.align.${align}`]}
          onSelect={(align) => onSetHeader(lookPatch(doc, { align }))}
          preview={(align) => ({ attribute: "data-align", value: align })}
          previewer={preview}
        />
        {alignBesideBrand === null ? null : <Note>{alignBesideBrand}</Note>}
        <Check
          label={es["editor.menuPanel.sticky"]}
          checked={state.sticky}
          onChange={(sticky) => onSetHeader(stickyPatch(sticky))}
          notes={[
            // What it turns into once scrolled, read from the renderer's own list (`scrolledLook`).
            state.scrolledLook === "glass"
              ? es["editor.menuPanel.stickyGlass"]
              : es["editor.menuPanel.stickySolid"],
            phoneSpan(state.phoneRow ? "stickyPhoneRow" : "stickyPhone", state.phoneWidth),
            ...(state.transparent ? [es["editor.menuPanel.stickyTransparent"]] : []),
          ]}
        />
        {/* The line of how much has been read (ADR 0068): offered only with the fixed bar, which is
            where it lives (David's condition a); off by default, also for a new site (condition b). */}
        {state.sticky ? (
          <Check
            label={es["editor.menuPanel.progress"]}
            checked={state.progress}
            onChange={(on) => onSetHeader(progressPatch(on))}
            notes={[es["editor.menuPanel.progressNote"]]}
          />
        ) : null}
        <Check
          label={es["editor.menuPanel.hairline"]}
          checked={state.hairline}
          onChange={(hairline) => onSetHeader({ hairline })}
          notes={state.transparent ? [es["editor.menuPanel.hairlineTransparent"]] : []}
        />
      </PanelSection>

      {/* 5. The look (día 6): the bar's colour from the palette, where the links go, how far apart,
          in capitals or not, underlined on hover, and the size of the letter. Every option a token,
          every pair one the palettes are proved against — except a bar over a photograph. */}
      <PanelSection legend={es["editor.menuPanel.look"]}>
        <div role="radiogroup" aria-label={es["editor.menuPanel.background"]}>
          <p className="m-0 mb-1 text-[12px] font-semibold text-ui-ink" aria-hidden="true">
            {es["editor.menuPanel.background"]}
          </p>
          <div className="grid grid-cols-3 gap-1.5 phone:grid-cols-2">
            {HEADER_BACKGROUNDS.map((background) => {
              const swatch = schemeSwatch(doc, background);
              const checked = state.look.background === background;
              return (
                <label key={background} className={pressLabel}>
                  <input
                    type="radio"
                    name={`${groupId}-background`}
                    checked={checked}
                    onChange={() => onSetHeader(lookPatch(doc, { background }))}
                    className="absolute h-px w-px opacity-0"
                  />
                  <Face chosen={checked} className="flex h-full flex-col items-stretch gap-1 p-1.5">
                    {/* The bar's colour with a word in the colour its words take, from this site's
                      palette. A transparent bar shows the page through it: dashed, over the
                      page's own colour, since what is really under it is the cover. */}
                    <span
                      aria-hidden="true"
                      style={{ background: swatch.bar, color: swatch.text }}
                      className={`flex h-7 items-center justify-center rounded-ui-sm text-[13px] font-bold ${
                        background === "transparent"
                          ? "border border-dashed border-ui-border-strong"
                          : "border border-black/10"
                      }`}
                    >
                      Aa
                    </span>
                    <span
                      className={`text-center text-[12px] leading-tight ${
                        checked ? "font-semibold text-ui-brand-deep" : "text-ui-ink"
                      }`}
                    >
                      {es[`editor.menuPanel.background.${background}`]}
                    </span>
                  </Face>
                </label>
              );
            })}
          </div>
          {state.transparent ? (
            <Note className="mt-1.5">{es["editor.menuPanel.backgroundTransparent"]}</Note>
          ) : null}
          {state.transparent && state.rails.length > 0 ? (
            <Note className="mt-1.5">{es["editor.menuPanel.notes.transparentColumn"]}</Note>
          ) : null}
        </div>
        <Segments
          name={`${groupId}-gap`}
          label={es["editor.menuPanel.gap"]}
          options={HEADER_GAPS}
          value={state.look.gap}
          labelOf={(gap) => es[`editor.menuPanel.gap.${gap}`]}
          onSelect={(gap) => onSetHeader(lookPatch(doc, { gap }))}
          preview={(gap) => ({ attribute: "data-gap", value: gap })}
          previewer={preview}
        />
        <Segments
          name={`${groupId}-size`}
          label={es["editor.menuPanel.size"]}
          options={HEADER_SIZES}
          value={state.look.size}
          labelOf={(size) => es[`editor.menuPanel.size.${size}`]}
          onSelect={(size) => onSetHeader(lookPatch(doc, { size }))}
          preview={(size) => ({ attribute: "data-size", value: size })}
          previewer={preview}
        />
        <Check
          label={es["editor.menuPanel.uppercase"]}
          checked={state.look.uppercase}
          onChange={(uppercase) => onSetHeader(lookPatch(doc, { uppercase }))}
          notes={[]}
        />
        <Check
          label={es["editor.menuPanel.hoverUnderline"]}
          checked={state.look.hoverUnderline}
          onChange={(hoverUnderline) => onSetHeader(lookPatch(doc, { hoverUnderline }))}
          notes={[]}
        />

        {designTools ? (
          <fieldset className="m-0 mt-1 flex min-w-0 flex-col gap-2 border-0 border-t border-ui-border p-0 pt-3">
            <legend className="float-left mb-1 w-full p-0 text-[12px] font-semibold text-ui-ink">
              {es["editor.menuPanel.exact"]}
            </legend>
            <Note>{es["editor.menuPanel.exactHelp"]}</Note>
            {/* **What a phone does with an exact size** (F12, sprint 43 día 7, note in ADR 0083): said
                once an exact size is written, because only then is there a size it changes. */}
            {state.parts.some(
              (part) => SIZED_PARTS.has(part) && headerExact(doc, part, "fontSize") !== undefined,
            ) ? (
              <Note>{es["editor.menuPanel.exactSizePhone"]}</Note>
            ) : null}
            {state.parts.map((part) => (
              <ExactPart
                key={part}
                part={part}
                color={headerColorInForce(doc, part)}
                colorExact={headerExact(doc, part, "color")}
                sizeExact={SIZED_PARTS.has(part) ? headerExact(doc, part, "fontSize") : null}
                onSet={(property, exact) =>
                  onSetHeader(headerStylePatch(doc, part, property, exact))
                }
                onClear={() => onSetHeader(headerStylePatch(doc, part, undefined, undefined))}
              />
            ))}
          </fieldset>
        ) : null}
      </PanelSection>

      {/* **What only the published page does, once and composed** (sprint 39 día 3, David's answer
          C1): the pieces this site has — the sections rising, the fade between pages, the menu
          marking its section, the rule sliding, the bar condensing, the line of what has been read,
          «Ir a…» hung from the measured bar — in one note at the foot, instead of six beside their
          controls. None applying, no note. */}
      {(() => {
        const published = publishedOnlyNote(state, doc, pageId);
        return published === null ? null : <Note data-testid="published-note">{published}</Note>;
      })()}
    </aside>
  );
}

const MOBILE_LABEL = {
  row: "editor.menuPanel.mobileRow",
  hidden: "editor.menuPanel.mobileHidden",
  fold: "editor.menuPanel.mobileFold",
} as const;

/**
 * What the sections' place does, said under its cards: with the pages in the other column, the width
 * the two need; in a column, what the canvas shows of it (`columnNote`); behind «Ir a…», where it
 * floats.
 */
function sectionsPlaceNotes(
  state: ReturnType<typeof headerStateFor>,
  layoutWidth: number,
  device: "desktop" | "mobile",
): string[] {
  const position = state.sectionsPosition;
  // «Ir a…» hangs from `--rb-header-h`: the script's measure of the bar once published, the
  // stylesheet's estimate in the canvas. The menu audit measured them 33.6 px apart on a stacked
  // bar (sprint 33 día 3), which had a note of its own until the estimate learnt the bar's form
  // (día 6): within a pixel of the bar for every form, it differs only where the bar's words do
  // not fit on their line — and that is what the note says.
  if (position === "fold") return [es["editor.menuPanel.notes.fold"]];
  if (position !== "left" && position !== "right") return [];
  const width = state.sectionsFoldWidth;
  return [
    ...(state.rails.length === 2
      ? [
          es["editor.menuPanel.notes.columnOpposite"].replace(
            "{screens}",
            widthPhrase(width, "from"),
          ),
        ]
      : []),
    columnNote(width, layoutWidth, device),
  ];
}

/**
 * **«Dónde va»** (ADR 0060): one card per place, each drawn as the page it makes — the places are the
 * zones a future drag will drop a menu on, so what the owner picks here is shaped like where it goes.
 * Radios underneath, so the arrows walk the places and a screen reader hears one group with a name.
 */
function Places<T extends PagesPosition | SectionsPosition>({
  name,
  label,
  options,
  value,
  onSelect,
  cardNote,
}: {
  name: string;
  label: string;
  options: readonly T[];
  value: T;
  onSelect: (position: T) => void;
  /** A line under a card's name, where its place will not be seen as drawn (sprint 34 día 4). */
  cardNote: (position: T) => string | null;
}) {
  return (
    <div role="radiogroup" aria-label={label}>
      <p className="m-0 mb-1 text-[12px] font-semibold text-ui-ink" aria-hidden="true">
        {es["editor.menuPanel.where"]}
      </p>
      <div className="grid grid-cols-3 gap-1.5 phone:grid-cols-2">
        {options.map((position) => (
          <label key={position} className={pressLabel}>
            <input
              type="radio"
              name={name}
              checked={value === position}
              onChange={() => onSelect(position)}
              className="absolute h-px w-px opacity-0"
            />
            <Face
              chosen={value === position}
              className="flex h-full flex-col items-center gap-1.5 px-1.5 py-2"
            >
              <PlaceSketch place={position} />
              <span className="text-center text-[12px] leading-tight font-medium text-ui-ink">
                {es[`editor.menuPanel.position.${position}`]}
              </span>
              {cardNote(position) === null ? null : (
                <span className="text-center text-[11px] leading-tight text-ui-muted">
                  {cardNote(position)}
                </span>
              )}
            </Face>
          </label>
        ))}
      </div>
    </div>
  );
}

/**
 * A place drawn as the page it makes: the bar across the top, the page's lines under it, and the
 * menu in the brand's colour where it goes — in the bar, in a row under it, in a column at either
 * side, or in a box hanging under the bar.
 */
function PlaceSketch({ place }: { place: PagesPosition | SectionsPosition }) {
  const brand = "var(--ui-brand)";
  const quiet = "#CBD5E1";
  const tint = "#E8F1FE";
  // The page's own lines, moved over by a column on either side.
  const left = place === "left" ? 18 : 6;
  const right = place === "right" ? 46 : 58;
  const top = place === "row" ? 17 : 13;
  const entries = (x: number, y: number, vertical: boolean) =>
    [0, 1, 2].map((i) => (
      <rect
        key={i}
        x={vertical ? x : x + i * 7}
        y={vertical ? y + i * 5 : y}
        width={vertical ? 8 : 5}
        height="2.5"
        rx="1"
        fill={brand}
      />
    ));
  return (
    <svg width="64" height="32" viewBox="0 0 64 32" aria-hidden="true">
      <rect x="0.5" y="0.5" width="63" height="31" rx="3" fill="white" stroke="#E3E8F0" />
      <rect x="1" y="1" width="62" height="8" rx="2" fill="#F1F5F9" />
      <rect x="4" y="3.75" width="8" height="2.5" rx="1" fill={quiet} />
      {place === "bar" ? entries(36, 3.75, false) : null}
      {place === "row" ? (
        <>
          <rect x="1" y="9" width="62" height="5" fill={tint} />
          {entries(22, 10.25, false)}
        </>
      ) : null}
      {place === "left" ? (
        <>
          <rect x="1" y="9" width="13" height="22" fill={tint} />
          {entries(3.5, 12, true)}
        </>
      ) : null}
      {place === "right" ? (
        <>
          <rect x="50" y="9" width="13" height="22" fill={tint} />
          {entries(52.5, 12, true)}
        </>
      ) : null}
      {place === "fold" ? (
        <>
          <rect x="44" y="11" width="16" height="17" rx="2" fill="white" stroke={brand} />
          {entries(48, 14, true)}
        </>
      ) : null}
      <rect
        x={left}
        y={top}
        width={Math.min(right, place === "fold" ? 40 : right) - left}
        height="3"
        rx="1"
        fill={quiet}
      />
      <rect x={left} y={top + 6} width={(right - left) * 0.7} height="2.5" rx="1" fill={quiet} />
      <rect x={left} y={top + 11} width={(right - left) * 0.55} height="2.5" rx="1" fill={quiet} />
    </svg>
  );
}

/**
 * «Automático / Siempre / Nunca» — `shown` absent, `true`, `false` — and under it what that does to
 * this page right now. The sentence is outside the group's name for the reason «Campos» keeps its
 * count outside its label: it changes as other switches move, and a name should not.
 */
function ModeSwitch({
  name,
  label,
  block,
  menu,
  onChange,
}: {
  name: string;
  label: string;
  block: MenuBlock;
  menu: "pages" | "sections";
  onChange: (mode: MenuMode) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div role="radiogroup" aria-label={label} className="grid grid-cols-3 gap-1.5">
        {MODES.map((mode) => (
          <Segment
            key={mode}
            name={name}
            label={es[`editor.menuPanel.mode.${mode}`]}
            checked={block.mode === mode}
            onSelect={() => onChange(mode)}
          />
        ))}
      </div>
      <Note>{menuStatusText(block, menu)}</Note>
    </div>
  );
}

/** A short row of radios with its name above it — alignment, gap, size. */
/**
 * One part's exact colour and size — the text toolbar's two exact controls, the same platform
 * `<input type="color">` (it can only produce `#rrggbb`, which is what the schema admits) and the
 * same whole pixels from 8 to 200. Both commit on the **native** `change` — the picker closing, the
 * field left or Enter pressed — and not on React's `onChange`, which is the `input` event: dragging
 * across the colour wheel would open a step of history per pixel, and typing «120» would publish a
 * 12px bar on the way. «Volver al sistema» appears once the part holds anything of its own, and
 * drops both in one step.
 */
function ExactPart({
  part,
  color,
  colorExact,
  sizeExact,
  onSet,
  onClear,
}: {
  part: HeaderPart;
  /** The colour in force, exact or the scheme's: what the input starts from. */
  color: string;
  colorExact: string | undefined;
  /** The exact size, `undefined` when none, `null` for the bar, which takes no size. */
  sizeExact: string | undefined | null;
  onSet: (property: "color" | "fontSize", exact: string | undefined) => void;
  onClear: () => void;
}) {
  const name = es[`editor.menuPanel.exact.part.${part}`];
  const onSetNow = useRef(onSet);
  onSetNow.current = onSet;
  const colorInput = useRef<HTMLInputElement>(null);
  const sizeInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const colorNode = colorInput.current;
    const sizeNode = sizeInput.current;
    const onColor = () => {
      if (colorNode) onSetNow.current("color", colorNode.value);
    };
    const onSize = () => {
      if (!sizeNode) return;
      const raw = sizeNode.value.trim();
      if (raw === "") return onSetNow.current("fontSize", undefined);
      const number = Number(raw);
      if (!Number.isFinite(number) || number < 8 || number > 200) return;
      onSetNow.current("fontSize", `${Math.round(number)}px`);
    };
    colorNode?.addEventListener("change", onColor);
    sizeNode?.addEventListener("change", onSize);
    return () => {
      colorNode?.removeEventListener("change", onColor);
      sizeNode?.removeEventListener("change", onSize);
    };
  }, []);
  // Uncontrolled, so a value the owner is still choosing is never overwritten mid-gesture; what the
  // document holds is written in whenever it changes — a new scheme, or «Volver al sistema».
  useEffect(() => {
    if (colorInput.current) colorInput.current.value = color;
  }, [color]);
  const sizeShown =
    typeof sizeExact === "string" && sizeExact.endsWith("px") ? sizeExact.slice(0, -2) : "";
  useEffect(() => {
    if (sizeInput.current) sizeInput.current.value = sizeShown;
  }, [sizeShown]);
  const own = colorExact !== undefined || (sizeExact !== null && sizeExact !== undefined);
  return (
    <div
      data-part={part}
      className="flex flex-wrap items-center gap-2 rounded-ui border border-ui-border bg-ui-surface p-2"
    >
      {/* The name on a line of its own: beside the two inputs and «Volver al sistema», «Botón»
          was cut to «Bot» at the panel's width (seen on día 6). */}
      <span className="w-full min-w-0 text-[13px] font-semibold text-ui-ink">{name}</span>
      <input
        ref={colorInput}
        type="color"
        defaultValue={color}
        aria-label={es[
          part === "bar" ? "editor.menuPanel.exactBarColor" : "editor.menuPanel.exactColor"
        ].replace("{part}", name)}
        className={`h-8 w-10 shrink-0 cursor-pointer rounded-ui-sm border bg-white p-0.5 ${
          colorExact === undefined ? "border-ui-border" : "border-ui-brand"
        }`}
      />
      {sizeExact === null ? null : (
        <input
          ref={sizeInput}
          type="number"
          min={8}
          max={200}
          placeholder="px"
          defaultValue={sizeShown}
          aria-label={es["editor.menuPanel.exactSize"].replace("{part}", name)}
          className={`w-16 shrink-0 rounded-ui-sm border bg-white px-2 py-1 text-[13px] phone:text-base text-ui-ink ${
            sizeExact === undefined ? "border-ui-border" : "border-ui-brand"
          }`}
        />
      )}
      {own ? (
        <span className="ml-auto">
          <SmallButton label={es["editor.menuPanel.exactBack"]} onClick={onClear} />
        </span>
      ) : null}
    </div>
  );
}

/** One option of a list of radios: the button's destinations. */
function Choice({
  name,
  label,
  checked,
  onSelect,
}: {
  name: string;
  label: string;
  checked: boolean;
  onSelect: () => void;
}) {
  return (
    // The radio is drawn here, not hidden, so it wears its own focus ring: the box is `pressBox` and
    // not `pressLabel`, which would draw a second ring around the whole row.
    <label className={pressBox}>
      <Face
        chosen={checked}
        className={`flex items-center gap-2 px-2.5 py-1.5 text-[13px] ${
          checked ? "font-semibold text-ui-brand-deep" : "text-ui-ink"
        }`}
      >
        <input
          type="radio"
          name={name}
          checked={checked}
          onChange={onSelect}
          className={radioClass}
        />
        <span className="min-w-0 truncate">{label}</span>
      </Face>
    </label>
  );
}

function Check({
  label,
  checked,
  onChange,
  notes,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  notes: string[];
}) {
  return (
    <div className="flex flex-col gap-1">
      <CheckLabel label={label} checked={checked} onChange={onChange} />
      {/* Outside the label, like every note in these panels: they are about the site, and a
          checkbox's accessible name should not be three sentences long. */}
      {notes.map((note) => (
        <Note key={note} className="pl-6">
          {note}
        </Note>
      ))}
    </div>
  );
}

/**
 * **A checkbox whose tick is drawn** (sprint 39 día 5, David's P1: «el tic dibujado va en el Check que
 * queda»). The platform's box is visually hidden — never `display: none`, so Space still checks it and
 * a reader still finds it by its name — and a drawn box stands in its place, its tick a path that draws
 * itself with `ui-draw` (the «Guardado» tick's piece, `--ui-base`) the moment it is mounted: on
 * checking, never on unchecking, never on a re-render. The press ripples from where it landed
 * (`ui-ripple`), as every choice in the panels does; under reduced motion the global block flattens
 * both and the tick is simply there.
 *
 * The focus ring is the box's: the control is one pixel wide, so `peer-focus-visible` draws the ring
 * where the eye is (the questionnaire's `ui-choice` lesson, sprint 22). Used by every checkbox of «Menú»
 * — the options of the bar and the switch of each row — which is two uses in one file, so it stays here
 * (sprint 39 plan, decision 8) until a third panel wants it.
 */
function CheckLabel({
  label,
  checked,
  onChange,
}: {
  label: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="ui-interactive ui-ripple relative flex min-w-0 cursor-pointer items-center gap-2 rounded-ui-sm text-[13px] font-semibold text-ui-ink">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="peer absolute h-px w-px opacity-0"
      />
      <span
        aria-hidden="true"
        data-check-box=""
        className="grid h-4 w-4 shrink-0 place-items-center rounded-[4px] border border-ui-border-strong bg-ui-surface peer-checked:border-ui-brand peer-checked:bg-ui-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ui-brand peer-focus-visible:outline-solid"
      >
        {checked ? (
          <svg
            data-tick=""
            aria-hidden="true"
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={3.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-white"
          >
            <path className="ui-draw" pathLength={1} d="M20 6L9 17l-5-5" />
          </svg>
        ) : null}
      </span>
      {label}
    </label>
  );
}

function PageEntryRow({
  row,
  onSetInMenu,
  onSetLabel,
}: {
  row: PageRow;
  onSetInMenu: (pageId: string, inMenu: boolean) => void;
  onSetLabel: (target: MenuLabelTarget, label: string | null) => void;
}) {
  return (
    <EntryRow
      rowKey={menuRowKey({ block: "page", pageId: row.pageId })}
      name={row.title}
      inMenu={row.inMenu}
      onSetInMenu={(inMenu) => onSetInMenu(row.pageId, inMenu)}
      reason={rowReasonText(row)}
      inButton={row.inButton}
      // A page drawn per entry is in no menu, so a word for it would be read by nobody; the first
      // page's word is read wherever the way back to it is drawn.
      label={
        row.reason === "perEntry"
          ? undefined
          : {
              derived: row.derived,
              own: row.own,
              onCommit: (label) => onSetLabel({ kind: "page", pageId: row.pageId }, label),
            }
      }
    />
  );
}

function SectionEntryRow({
  row,
  onSetInMenu,
  onSetLabel,
}: {
  row: SectionRow;
  onSetInMenu: (sectionId: string, inMenu: boolean) => void;
  onSetLabel: (target: MenuLabelTarget, label: string | null) => void;
}) {
  const derived = row.derived;
  return (
    <EntryRow
      rowKey={menuRowKey({ block: "section", sectionId: row.sectionId })}
      name={row.name}
      inMenu={row.inMenu}
      onSetInMenu={(inMenu) => onSetInMenu(row.sectionId, inMenu)}
      reason={rowReasonText(row)}
      inButton={row.inButton}
      label={
        derived === undefined
          ? undefined
          : {
              derived,
              own: row.own,
              onCommit: (label) => onSetLabel({ kind: "section", sectionId: row.sectionId }, label),
            }
      }
    />
  );
}

/**
 * One destination: its switch (or the reason it has none), and «Se lee como…».
 *
 * An entry that cannot be in the menu is **shown in grey with its reason** rather than left out:
 * the owner is looking at a page of six sections and a list of four, and the two missing ones are
 * exactly the ones they will wonder about.
 */
function EntryRow({
  rowKey,
  name,
  inMenu,
  onSetInMenu,
  reason,
  inButton,
  label,
}: {
  /** What the door from «Páginas» or «Campos» finds this row by. */
  rowKey: string;
  name: string;
  inMenu: boolean | null;
  onSetInMenu: (inMenu: boolean) => void;
  reason: string | undefined;
  inButton: boolean;
  label:
    | { derived: string; own: string | undefined; onCommit: (label: string | null) => void }
    | undefined;
}) {
  return (
    <li
      data-menu-row={rowKey}
      // A row with no switch is where the door lands (sprint 39 día 1): focusable by script and
      // never by Tab, so the keyboard arrives at the reason and the Tab order keeps only controls.
      {...(inMenu === null ? { tabIndex: -1 } : {})}
      className="flex flex-col gap-1.5 rounded-ui border border-ui-border bg-ui-surface p-2"
    >
      {inMenu === null ? (
        <span className="text-[13px] font-semibold text-ui-muted">{name}</span>
      ) : (
        <CheckLabel
          label={<span className="min-w-0 truncate">{name}</span>}
          checked={inMenu}
          onChange={onSetInMenu}
        />
      )}
      {reason === undefined ? null : <Note>{reason}</Note>}
      {inButton ? <Note>{es["editor.menuPanel.inButton"]}</Note> : null}
      {label === undefined ? null : (
        <LabelField name={name} derived={label.derived} own={label.own} onCommit={label.onCommit} />
      )}
      {/* The button's words are this entry's: past what the phone's bar holds, said where they are
          written (sprint 33 día 6). The download review says it again, as a warning. */}
      {inButton && label !== undefined && (label.own ?? label.derived).length > PHONE_BUTTON_MAX ? (
        <Note>
          {es["editor.menuPanel.notes.longButton"].replace("{max}", String(PHONE_BUTTON_MAX))}
        </Note>
      ) : null}
    </li>
  );
}

/**
 * «Se lee como…» — the entry's own words, with the derived ones as the placeholder.
 *
 * **Committed as the owner types, whenever what is in the box is a label the schema accepts** —
 * two to twenty letters, or nothing, which goes back to the derived word — so the canvas's header
 * says «Carta» while «Carta» is being typed, and the history amends one step for the whole word
 * (`documentHistory.ts`, `setMenuLabel`). A box holding one letter, or twenty-one, writes nothing:
 * the warning says why, and the last valid label stands. Leaving the field puts the box back to
 * what the document holds, so nothing the canvas does not show is left looking saved.
 */
function LabelField({
  name,
  derived,
  own,
  onCommit,
}: {
  name: string;
  derived: string;
  own: string | undefined;
  onCommit: (label: string | null) => void;
}) {
  const id = useId();
  const warningId = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? own ?? "";
  const issue = value.trim() === "" ? undefined : menuLabelIssue(value);

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[12px] text-ui-muted">
        <span aria-hidden="true">{es["editor.menuPanel.readsAs"]}</span>
        <span className="sr-only">{es["editor.menuPanel.readsAsFor"].replace("{name}", name)}</span>
      </label>
      <input
        id={id}
        value={value}
        placeholder={derived}
        maxLength={MENU_LABEL_MAX + 10}
        aria-invalid={issue === undefined ? undefined : true}
        aria-describedby={issue === undefined ? undefined : warningId}
        onFocus={() => setDraft(own ?? "")}
        onChange={(event) => {
          const next = event.target.value;
          setDraft(next);
          if (next.trim() === "") onCommit(null);
          else if (menuLabelIssue(next) === undefined) onCommit(next.trim());
        }}
        onBlur={() => setDraft(null)}
        className={`min-w-0 rounded-ui-sm border bg-white px-2 py-1 text-[13px] phone:text-base text-ui-ink ${
          issue === undefined ? "border-ui-border" : "border-ui-danger-deep"
        }`}
      />
      {issue === undefined ? null : (
        <p id={warningId} className="m-0 text-[12px] leading-snug text-ui-danger-deep">
          {es["editor.menuPanel.labelBounds"]
            .replace("{min}", String(MENU_LABEL_MIN))
            .replace("{max}", String(MENU_LABEL_MAX))}
        </p>
      )}
    </div>
  );
}

/** The three layouts drawn as what they are: where the brand sits and where the links go. */
function LayoutSketch({ layout }: { layout: HeaderLayout }) {
  const brand = "var(--ui-brand)";
  const link = "var(--ui-muted)";
  return (
    <svg width="64" height="32" viewBox="0 0 64 32" aria-hidden="true">
      <rect x="0.5" y="0.5" width="63" height="31" rx="3" fill="white" stroke="#E3E8F0" />
      {layout === "brand-left" ? (
        <>
          <rect x="6" y="13" width="16" height="6" rx="1.5" fill={brand} />
          <rect x="34" y="14.5" width="7" height="3" rx="1" fill={link} />
          <rect x="44" y="14.5" width="7" height="3" rx="1" fill={link} />
          <rect x="54" y="14.5" width="5" height="3" rx="1" fill={link} />
        </>
      ) : layout === "centered" ? (
        <>
          <rect x="9" y="13" width="14" height="6" rx="1.5" fill={brand} />
          <rect x="27" y="14.5" width="8" height="3" rx="1" fill={link} />
          <rect x="38" y="14.5" width="8" height="3" rx="1" fill={link} />
          <rect x="49" y="14.5" width="6" height="3" rx="1" fill={link} />
        </>
      ) : (
        <>
          <rect x="24" y="6" width="16" height="6" rx="1.5" fill={brand} />
          <rect x="15" y="20" width="9" height="3" rx="1" fill={link} />
          <rect x="27" y="20" width="9" height="3" rx="1" fill={link} />
          <rect x="39" y="20" width="9" height="3" rx="1" fill={link} />
        </>
      )}
    </svg>
  );
}
