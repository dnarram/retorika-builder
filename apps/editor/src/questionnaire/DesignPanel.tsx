"use client";

import {
  FINE_PER_COLUMN,
  type HeaderPart,
  listHeaderStyleExceptions,
  listStyleExceptions,
  type MobilePatchEdit,
  overlaps,
  type Placement,
  type PlacementEdit,
  type RetorikaDocument,
  type StyleException,
  type StyleProperty,
} from "@retorika/schema";
import { useId, useState } from "react";
import {
  boundsFor,
  designPanelState,
  designRows,
  mobileAdjustments,
  mobileControlsFor,
  selectedRowId,
  stepTo,
} from "../editor/designTree.ts";
import { Sign } from "../editor/icons.tsx";
import { Note, PanelHeader, panelFrame } from "../editor/panelKit.tsx";
import { headerPartName } from "../editor/styleReview.ts";
import es from "../locales/es.json" with { type: "json" };

/**
 * «Diseño» — the fifth rail item, and the only one the switch adds (ADR 0025 §6, mockup 16 band 2).
 *
 * The element tree, and the `Colocación` family that moves and resizes inside the section's grid.
 * Rule 4 is not amended and is the reason this can exist: every number here is a column, a span or
 * a row, and there is no `x` or `y` anywhere.
 *
 * **The families open collapsed.** Dossier §4, in its own words: «encenderlo añade una puerta, no
 * descarga sesenta controles». And **no family is drawn for something that does not exist yet** —
 * a greyed `Tipografía` waiting for a sprint that might bring it would be the dead button this
 * editor has refused since sprint 1.
 *
 * **Three families now, and each one arrived with the thing it controls**, which is the whole
 * point of that rule: `Colocación` on sprint 8 day 3, `Ajustar solo en móvil` on day 6, and
 * `Fuera del sistema` — the audit of rule 6's marked exceptions — on sprint 9 day 5.
 *
 * **There is still no `Tipografía` family here, and the reason this paragraph used to give expired.**
 * It said «not meant to be until issue #9 is answered»: #9 closed on 1 October 2026 and
 * [ADR 0032](../../../../docs/decisions/0032-typography-per-element-with-the-faces-that-travel.md)
 * shipped per-element typeface the next day. **It shipped in the floating toolbar, not here**, and
 * that is the rule the bar follows rather than an oversight: the bar is what acts on **the element
 * you have selected**, and a family is a property of one element. This panel's two section families
 * are position and the mobile patch; its third asks the whole document a question. A `Tipografía`
 * family here would be a fourth door to a control that already has the right one.
 *
 * So the rule the paragraph above states is intact and its example is gone. Kept rather than deleted,
 * because «no family is drawn for something that does not exist yet» is still the rule, and a reader
 * who finds a typeface control in the bar and no family here deserves to be told it was deliberate.
 *
 * **The last of the three is not about the selected section**, unlike the other two: it asks the
 * whole document «what in this web no longer follows the system», which is why it sits outside the
 * branches below and why this panel now says something useful with nothing selected at all.
 *
 * **No dragging, still.** Guides that snap are phase 3 of the concept dossier and did not fit in a
 * day; stepping by column, row and width is what a professional reaches for anyway, over the grid
 * the canvas draws. Saying so by name is what kept sprint 8 day 3 from eating that sprint.
 */

/** One number, with the two arrows that change it. */
function Stepper({
  label,
  placement,
  field,
  onStep,
}: {
  label: string;
  placement: Placement;
  field: keyof PlacementEdit;
  onStep: (edit: PlacementEdit) => void;
}) {
  const bounds = boundsFor(placement)[field];
  // In the fine grid's units (ADR 0050): a sideways press is one catalog column of eight units,
  // so that a press still moves something a person can see; a vertical press is one row.
  const step = field === "column" || field === "columnSpan" ? FINE_PER_COLUMN : 1;
  const down = stepTo(placement, field, -step);
  const up = stepTo(placement, field, step);

  /**
   * The arrow is disabled when the press would be refused, never enabled-and-ignored.
   *
   * `setPlacement` returns the same document for the same numbers, so a clamping arrow would look
   * enabled, do nothing, and leave no trace — the dead button in its worst form, the one that looks
   * like it worked. `stepTo` answers `undefined` instead of the limit for exactly this.
   */
  const arrow = (next: number | undefined, direction: "down" | "up", aria: string) => (
    <button
      type="button"
      aria-label={aria}
      disabled={next === undefined}
      onClick={() => next !== undefined && onStep({ [field]: next })}
      className={
        // The press every control in the chrome gives (sprint 35 día 7): `ui-interactive`, whose
        // `:active` skips a disabled arrow.
        "ui-interactive flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-ui-border " +
        (next === undefined
          ? "text-ui-border"
          : "cursor-pointer text-ui-brand-deep hover:bg-ui-brand-surface")
      }
    >
      <Sign name="chevron" size={13} rotate={direction === "down" ? 180 : 0} />
    </button>
  );

  return (
    <div className="flex items-center justify-between gap-2">
      <span className="min-w-0 flex-1 truncate text-[12px] text-ui-muted">{label}</span>
      <div className="flex items-center gap-1">
        {arrow(down, "down", `${label}: ${es["editor.design.less"]}`)}
        {/* `aria-live` so a screen reader hears the new number rather than only the arrow's label.
            `polite` because two quick presses should not queue two interruptions. */}
        <output
          aria-live="polite"
          className="w-8 text-center text-[13px] font-semibold text-ui-ink tabular-nums"
        >
          {/* The new number rises into place (sprint 36 día 6), keyed by its value; the live region
              itself stays the same node, which is what lets a reader hear the change. */}
          <span key={placement[field]} className="ui-rise-in inline-block">
            {placement[field]}
          </span>
        </output>
        {arrow(up, "up", `${label}: ${es["editor.design.more"]}`)}
      </div>
      <span className="sr-only">{`${bounds.min}–${bounds.max}`}</span>
    </div>
  );
}

/**
 * A collapsible family.
 *
 * Extracted at two uses rather than three, against this project's own rule, for one reason worth
 * stating: the header ties `aria-expanded` and a chevron rotation to the same boolean, and two
 * hand-written copies of that pairing is how a panel ends up announcing "collapsed" while looking
 * open. The rule is about concepts; this is a widget.
 */
function Family({
  title,
  open,
  onToggle,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-ui border border-ui-border">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex w-full cursor-pointer items-center justify-between border-0 bg-[#F8FAFD] px-3 py-2.5 text-left"
      >
        <span className="text-[12px] font-semibold text-ui-ink">{title}</span>
        <Sign name="chevron" size={13} className={"text-ui-muted " + (open ? "rotate-90" : "")} />
      </button>
      <div hidden={!open} className="flex flex-col gap-2.5 p-3">
        {children}
      </div>
    </div>
  );
}

/** One of the three mobile adjustments. `aria-pressed` only for «Ocultar aquí», which is the one
 * that has a state to be in; the other two are acts, and a pressed state would claim otherwise. */
function MobileButton({
  label,
  pressed,
  disabled,
  onPress,
}: {
  label: string;
  pressed?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled === true}
      {...(pressed === undefined ? {} : { "aria-pressed": pressed })}
      onClick={onPress}
      className={
        "ui-interactive h-10 flex-grow rounded-ui border text-[13px] font-medium " +
        (disabled === true
          ? "border-ui-border bg-ui-surface text-ui-muted opacity-40"
          : pressed === true
            ? "cursor-pointer border-ui-brand bg-ui-brand-surface font-semibold text-ui-ink"
            : "cursor-pointer border-ui-border bg-ui-surface text-ui-ink hover:border-ui-border-strong hover:bg-ui-bg")
      }
    >
      {label}
    </button>
  );
}

export function DesignPanel({
  document: doc,
  sectionId,
  sectionName,
  selectedElementId,
  onSelectElement,
  onSetPlacement,
  onClearPhotoShape,
  onStack,
  onSetMobilePatch,
  onMoveUpOnMobile,
  onClearMobileOrder,
  onClearMobilePatches,
  onPreviewMobile,
  onClearException,
  onClearHeaderException,
  onEscalate,
  onClose,
}: {
  document: RetorikaDocument;
  /** The section being designed, or `null` when none is selected. */
  sectionId: string | null;
  sectionName: string | null;
  selectedElementId: string | null;
  onSelectElement: (elementId: string) => void;
  onSetPlacement: (elementId: string, edit: PlacementEdit) => void;
  /** «Forma original» (ADR 0084): the photograph given back the catalog's shape. */
  onClearPhotoShape: (elementId: string) => void;
  /** «Traer al frente» / «Enviar atrás» (ADR 0085). */
  onStack: (elementId: string, to: "front" | "back") => void;
  /** Rule 7's first and third adjustments. `undefined` for a field takes that adjustment away, which
   * is how «Ocultar aquí» turns itself back off. */
  onSetMobilePatch: (elementId: string, edit: MobilePatchEdit) => void;
  /** The second, as one step: the two elements trade places, because patching one to a lower number
   * would only tie it with the element above and lose that tie to the markup. */
  onMoveUpOnMobile: (elementId: string) => void;
  /** «Quitar» on an order (sprint 44 día 5): the section's whole order back to the automatic one,
   * because «Subir» swapped two elements and one number alone does not put either back. */
  onClearMobileOrder: () => void;
  /** «Volver a lo automático» (sprint 44 día 5): every mobile adjustment of the section, one step. */
  onClearMobilePatches: () => void;
  /** Show the mobile preview, so the three adjustments are made while looking at what they change. */
  onPreviewMobile: () => void;
  /** Drop one exception and let the system show through again — the whole of the «arreglo en un
   * clic», and the same act day 6's contrast review will offer from its own dialog. */
  onClearException: (exception: StyleException) => void;
  /** The same «Volver al sistema» for a part of the header (sprint 30 día 6), which is not an
   * element and has its own verb. */
  onClearHeaderException: (part: HeaderPart, property: StyleProperty) => void;
  /**
   * «Diseñar a mano», offered from here as well as from the section's own header (ADR 0025's
   * amendment, accepted 1 October 2026).
   *
   * **The second door, not a second decision.** Until today this panel told a catalog-placed section's
   * owner to go and find the offer «desde su cabecera» and did not offer it — a dead end that names
   * its own exit. Session 3 found an owner who turned the tools on, was told by this very panel that
   * the grid was there, and still asked for «más libertad en la posición».
   *
   * It is the **same** act as the header's: the same label, the same `escalateSection`, and §7 is
   * untouched — escalation stays per section and `escalate` copies the preset's own layout in, so
   * nothing moves when it is pressed. That is precisely what makes a second door safe.
   */
  onEscalate: () => void;
  onClose: () => void;
}) {
  const headingId = useId();
  /** Collapsed on open, every time the panel opens, and not remembered. The dossier's safeguard is
   * about what encountering the tools feels like, which is a thing that happens on opening. */
  const [placementOpen, setPlacementOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [exceptionsOpen, setExceptionsOpen] = useState(false);

  /**
   * Every exact value in the whole site — the audit `packages/schema/src/tokens.ts` promised in
   * phase 0 and nothing had ever built: «what lets a **future** audit list every place that opted
   * out of the system».
   *
   * **Asked of the document and not of the section**, which is why it sits outside the
   * section-dependent branches below. The question is «what in this web no longer follows the
   * system», and an answer that changed depending on which section happened to be selected would
   * not be an audit. It is also why the panel now shows something useful with no section chosen at
   * all, where before it showed only a sentence telling you to choose one.
   *
   * Hidden elements included, deliberately. `listStyleExceptions` marks them and day 6's download
   * gate is the reader that skips them — the renderer drops a hidden element, so blocking a
   * download over a colour nobody can see would be wrong. Here the opposite is true: rule 3 keeps a
   * hidden element precisely so the place to fill it in still exists, and an exception that
   * vanished from this list when somebody hid its element is one that comes back unannounced.
   */
  const exceptions = listStyleExceptions(doc);
  /** The header's own, after the elements': the bar sits above the first section, but its parts
   * are written in «Menú» and not in any section, so they close the list rather than open it. */
  const headerExceptions = listHeaderStyleExceptions(doc);
  const exceptionCount = exceptions.length + headerExceptions.length;

  const rows = sectionId === null ? [] : designRows(doc, sectionId);
  /** Which of the four things this panel has to say. Decided in `designTree.ts` so it can be tested
   * without a DOM, and so the «Diseñar a mano» case is a named state rather than a row count. */
  const state = designPanelState(doc, sectionId);
  // The same resolution the canvas uses for its outline, from the same function — see
  // `selectedRowId` for what having two of them cost.
  const selectedId = selectedRowId(rows, selectedElementId);
  const selected = rows.find((row) => row.elementId === selectedId);
  const mobile =
    sectionId !== null && selectedId !== null
      ? mobileControlsFor(doc, sectionId, selectedId)
      : undefined;
  /** What the phone shows differently, per element (sprint 44 día 5): the section's line counts and
   * names them, and the selected element's own are listed with their «Quitar». */
  const adjustments = sectionId === null ? [] : mobileAdjustments(doc, sectionId);
  const selectedAdjustment = adjustments.find((each) => each.elementId === selectedId);

  return (
    <aside
      aria-labelledby={headingId}
      // Beside the canvas like the style panel, not fixed over it: the grid the canvas draws is
      // the thing being worked against, and a panel covering it would hide the answer.
      className={panelFrame}
    >
      <PanelHeader
        id={headingId}
        title={es["editor.design.title"]}
        {...(sectionName ? { help: <span className="block truncate">{sectionName}</span> } : {})}
        close={{ label: es["editor.design.close"], onClick: onClose }}
      />

      {state === "noSection" ? (
        // A sentence saying what to do, not a disabled tree — the shape `PagesPanel` and
        // `PhotosPanel` both use for "you cannot do this from here yet".
        <Note>{es["editor.design.noSection"]}</Note>
      ) : state === "offerEscalate" ? (
        // The paragraph says what it costs and promises the return in the same breath, which is what
        // ADR 0025 §7 asks of the offer wherever it appears — and then the door is right here,
        // instead of naming a place to go and find it. See `designPanelState` for why this is a
        // state and not a row count.
        <div className="flex flex-col items-start gap-2.5">
          <Note>{es["editor.design.notFree"]}</Note>
          <button
            type="button"
            onClick={onEscalate}
            className="cursor-pointer rounded-lg border-0 bg-ui-ink px-3 py-2 text-[12px] font-semibold text-white"
          >
            {es["editor.section.escalate.yes"]}
          </button>
        </div>
      ) : state === "noPlaceable" ? (
        <Note>{es["editor.design.noPlaceable"]}</Note>
      ) : (
        <>
          <div className="flex flex-col gap-[3px]">
            <span className="text-[11px] font-bold tracking-[0.06em] text-ui-muted">
              {es["editor.design.elements"]}
            </span>
            {rows.map((row) => (
              <button
                key={row.elementId}
                type="button"
                aria-pressed={row.elementId === selectedId}
                onClick={() => onSelectElement(row.elementId)}
                className={
                  "ui-interactive flex cursor-pointer items-center justify-between gap-2 rounded-ui-sm border-0 px-2.5 py-1.5 text-left text-[12px] " +
                  (row.elementId === selectedId
                    ? "bg-ui-brand-surface font-semibold text-ui-ink"
                    : "bg-transparent text-ui-ink hover:bg-ui-bg")
                }
              >
                <span className="min-w-0 truncate">{row.label}</span>
                {/* A hidden element keeps its placement (rule 3) and stays in the tree. Losing the
                    row would lose the only way to see where it will come back. */}
                {row.hidden ? (
                  <span className="shrink-0 text-[10px] font-medium text-ui-muted">
                    {es["editor.design.hidden"]}
                  </span>
                ) : row.hiddenOnMobile ? (
                  // Not rule 3's hide: still on the desktop, and the row is the way to reach what the
                  // phone view does not draw (sprint 44 día 5).
                  <span className="shrink-0 text-[10px] font-medium text-ui-muted">
                    {es["editor.design.hiddenOnMobile"]}
                  </span>
                ) : null}
              </button>
            ))}
          </div>

          {/*
            **The section's line** (sprint 44 día 5, N10): how many elements the phone shows
            differently, by name — the ones hidden there as buttons, because the phone view cannot be
            pressed on what it does not draw — and the one press back to the automatic derivation.
          */}
          {adjustments.length > 0 ? (
            <div
              data-testid="mobile-adjusted"
              className="flex flex-col items-start gap-1.5 rounded-ui-sm border border-ui-border px-2.5 py-2"
            >
              <p className="m-0 text-[11px] leading-snug text-ui-ink">
                {(adjustments.length === 1
                  ? es["editor.design.mobileAdjusted.one"]
                  : es["editor.design.mobileAdjusted.many"]
                ).replace("{n}", String(adjustments.length))}
              </p>
              <div className="flex flex-wrap gap-1">
                {adjustments.map((each) =>
                  each.hidden ? (
                    <button
                      key={each.elementId}
                      type="button"
                      onClick={() => onSelectElement(each.elementId)}
                      className="ui-interactive cursor-pointer rounded-ui-sm border border-ui-border bg-ui-surface px-2 py-0.5 text-[11px] font-medium text-ui-ink hover:border-ui-border-strong hover:bg-ui-bg"
                    >
                      {es["editor.design.mobileAdjusted.hiddenName"].replace("{label}", each.label)}
                    </button>
                  ) : (
                    <span
                      key={each.elementId}
                      className="px-1 py-0.5 text-[11px] font-medium text-ui-muted"
                    >
                      {each.label}
                    </span>
                  ),
                )}
              </div>
              <button
                type="button"
                onClick={onClearMobilePatches}
                className="ui-interactive cursor-pointer rounded-ui-sm border border-ui-border bg-ui-surface px-2 py-1 text-[11px] font-semibold text-ui-ink hover:border-ui-border-strong hover:bg-ui-bg"
              >
                {es["editor.design.mobileAutomatic"]}
              </button>
            </div>
          ) : null}

          {selected ? (
            <Family
              title={es["editor.design.placement"]}
              open={placementOpen}
              onToggle={() => setPlacementOpen((value) => !value)}
            >
              <Stepper
                label={es["editor.design.column"]}
                placement={selected.placement}
                field="column"
                onStep={(edit) => onSetPlacement(selected.elementId, edit)}
              />
              <Stepper
                label={es["editor.design.width"]}
                placement={selected.placement}
                field="columnSpan"
                onStep={(edit) => onSetPlacement(selected.elementId, edit)}
              />
              <Stepper
                label={es["editor.design.row"]}
                placement={selected.placement}
                field="row"
                onStep={(edit) => onSetPlacement(selected.elementId, edit)}
              />
              <Stepper
                label={es["editor.design.height"]}
                placement={selected.placement}
                field="rowSpan"
                onStep={(edit) => onSetPlacement(selected.elementId, edit)}
              />
              {/* **What a unit is, said once** (ADR 0050 §6, día 6). The four numbers above are
                  units of ninety-six and rows of eight pixels, and nothing on screen said so: a
                  «Columna 25» with no explanation is a number somebody has to guess the meaning of.
                  It also says what the canvas's arrows are worth, because the two controls are the
                  same act and a person who finds one should know about the other. */}
              {/* **«Forma original»** (ADR 0084, sprint 41 día 5): present only on a photograph a
                  side has given a shape of its own — absent, not disabled, on every other. */}
              {/* **«Traer al frente» y «Enviar atrás»** (ADR 0085, sprint 41 día 7): present only
                  on an element that crosses another — absent, not disabled, where there is nothing
                  to stack it against. Each press is one step. */}
              {rows.some(
                (row) =>
                  row.elementId !== selected.elementId &&
                  overlaps(row.placement, selected.placement),
              ) ? (
                <div className="flex gap-1.5">
                  {(["front", "back"] as const).map((to) => (
                    <button
                      key={to}
                      type="button"
                      onClick={() => onStack(selected.elementId, to)}
                      className="ui-interactive cursor-pointer rounded-ui-sm border border-ui-border bg-ui-surface px-2 py-1 text-[11px] font-medium text-ui-ink hover:border-ui-border-strong hover:bg-ui-bg"
                    >
                      {to === "front" ? es["editor.design.toFront"] : es["editor.design.toBack"]}
                    </button>
                  ))}
                </div>
              ) : null}
              {selected.placement.ratio ? (
                <button
                  type="button"
                  onClick={() => onClearPhotoShape(selected.elementId)}
                  className="ui-interactive self-start cursor-pointer rounded-ui-sm border border-ui-border bg-ui-surface px-2 py-1 text-[11px] font-medium text-ui-ink hover:border-ui-border-strong hover:bg-ui-bg"
                >
                  {es["editor.design.originalShape"]}
                </button>
              ) : null}
              <p className="m-0 text-[11px] leading-snug text-ui-muted">
                {es["editor.design.placementHelp"]}
              </p>
            </Family>
          ) : null}

          {/*
            The second family — the last one sprint 8 added, and no longer the last in the panel:
            sprint 9 day 5 put «Fuera del sistema» below, outside this branch because it is about
            the document rather than about the selected section. Rule 7's three adjustments and not
            a fourth, under the promise mockup 14 makes in its own heading: «El escritorio no se
            toca.»
          */}
          {selected && mobile ? (
            <Family
              title={es["editor.design.mobile"]}
              open={mobileOpen}
              onToggle={() => {
                const next = !mobileOpen;
                setMobileOpen(next);
                // Opening it shows the mobile preview. Adjusting something you cannot see is the
                // dead-button problem wearing a different coat, and ADR 0025 §5 is explicit that
                // these three are made «while looking at the mobile preview». Collapsing does not
                // switch back: nobody asked to leave.
                if (next) onPreviewMobile();
              }}
            >
              <div className="flex gap-2">
                <MobileButton
                  label={
                    mobile.hidden ? es["editor.design.mobileShow"] : es["editor.design.mobileHide"]
                  }
                  pressed={mobile.hidden}
                  onPress={() =>
                    onSetMobilePatch(selected.elementId, {
                      hidden: mobile.hidden ? undefined : true,
                    })
                  }
                />
                <MobileButton
                  label={es["editor.design.mobileUp"]}
                  disabled={!mobile.canMoveUp}
                  onPress={() => onMoveUpOnMobile(selected.elementId)}
                />
                <MobileButton
                  label={es["editor.design.mobileSmaller"]}
                  disabled={mobile.narrowerTo === undefined}
                  onPress={() =>
                    mobile.narrowerTo !== undefined &&
                    onSetMobilePatch(selected.elementId, { columnSpan: mobile.narrowerTo })
                  }
                />
              </div>
              <p className="m-0 text-[11px] leading-snug text-ui-muted">
                {mobile.narrowerTo === undefined
                  ? es["editor.design.mobileNarrowest"]
                  : es["editor.design.mobileWidth"].replace("{span}", String(mobile.span))}
              </p>
              {/* Each adjustment this element carries, with its «Quitar» (sprint 44 día 5). */}
              {selectedAdjustment ? (
                <ul
                  className="m-0 flex list-none flex-col gap-1 p-0"
                  data-testid="mobile-adjustments"
                >
                  {[
                    ...(selectedAdjustment.hidden
                      ? [
                          {
                            said: es["editor.design.adjust.hidden"],
                            remove: () =>
                              onSetMobilePatch(selectedAdjustment.elementId, { hidden: undefined }),
                          },
                        ]
                      : []),
                    ...(selectedAdjustment.span !== undefined
                      ? [
                          {
                            said: es["editor.design.adjust.span"].replace(
                              "{span}",
                              String(selectedAdjustment.span),
                            ),
                            remove: () =>
                              onSetMobilePatch(selectedAdjustment.elementId, {
                                columnSpan: undefined,
                              }),
                          },
                        ]
                      : []),
                    ...(selectedAdjustment.moved
                      ? [{ said: es["editor.design.adjust.moved"], remove: onClearMobileOrder }]
                      : []),
                  ].map(({ said, remove }) => (
                    <li key={said} className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-ui-ink">{said}</span>
                      <button
                        type="button"
                        aria-label={es["editor.design.adjust.removeNamed"].replace("{said}", said)}
                        onClick={remove}
                        className="ui-interactive shrink-0 cursor-pointer rounded-ui-sm border border-ui-border bg-ui-surface px-2 py-0.5 text-[11px] font-medium text-ui-ink hover:border-ui-border-strong hover:bg-ui-bg"
                      >
                        {es["editor.design.adjust.remove"]}
                      </button>
                    </li>
                  ))}
                  {selectedAdjustment.moved ? (
                    <li className="text-[11px] leading-snug text-ui-muted">
                      {es["editor.design.adjust.movedHelp"]}
                    </li>
                  ) : null}
                </ul>
              ) : null}
            </Family>
          ) : null}
        </>
      )}

      {/*
        Outside the branches above, because it is about the site and not about the selected
        section — and because it is the one thing this panel can say when nothing is selected.
      */}
      <Family
        title={`${es["editor.design.exceptions"]}${exceptionCount > 0 ? ` (${exceptionCount})` : ""}`}
        open={exceptionsOpen}
        onToggle={() => setExceptionsOpen((value) => !value)}
      >
        {exceptionCount === 0 ? (
          // Not an empty box. The sentence says what being empty *means*, which is the promise
          // rule 6 makes and the reason somebody would want it to stay empty.
          <Note>{es["editor.design.exceptionsEmpty"]}</Note>
        ) : (
          <>
            <Note>{es["editor.design.exceptionsHelp"]}</Note>
            {exceptions.map((exception) => (
              <div
                key={`${exception.sectionId}/${exception.elementId}/${exception.property}`}
                className="flex items-center justify-between gap-2 rounded-ui-sm border border-ui-border px-2.5 py-2"
              >
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate text-[12px] text-ui-ink">
                    {/* The words a person recognises, never the element id. An audit nobody can
                        match to something on the screen is an audit nobody can act on. */}
                    {exception.label ?? exception.slot}
                    {exception.hidden ? (
                      <span className="ml-1.5 text-[10px] font-medium text-ui-muted">
                        {es["editor.design.exceptionHidden"]}
                      </span>
                    ) : null}
                  </span>
                  <span className="text-[11px] text-ui-muted">
                    {es[`editor.design.exceptionOf.${exception.property}` as keyof typeof es]}:{" "}
                    <code className="font-mono">{exception.exact}</code>
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => onClearException(exception)}
                  className="ui-interactive shrink-0 cursor-pointer rounded-ui-sm border border-ui-border bg-ui-surface px-2 py-1 text-[11px] font-medium text-ui-ink hover:border-ui-border-strong hover:bg-ui-bg"
                >
                  {es["editor.design.exceptionBack"]}
                </button>
              </div>
            ))}
            {headerExceptions.map((exception) => (
              <div
                key={`header/${exception.part}/${exception.property}`}
                className="flex items-center justify-between gap-2 rounded-ui-sm border border-ui-border px-2.5 py-2"
              >
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate text-[12px] text-ui-ink">
                    {headerPartName(exception.part)}
                  </span>
                  <span className="text-[11px] text-ui-muted">
                    {es[`editor.design.exceptionOf.${exception.property}` as keyof typeof es]}:{" "}
                    <code className="font-mono">{exception.exact}</code>
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => onClearHeaderException(exception.part, exception.property)}
                  className="ui-interactive shrink-0 cursor-pointer rounded-ui-sm border border-ui-border bg-ui-surface px-2 py-1 text-[11px] font-medium text-ui-ink hover:border-ui-border-strong hover:bg-ui-bg"
                >
                  {es["editor.design.exceptionBack"]}
                </button>
              </div>
            ))}
          </>
        )}
      </Family>
    </aside>
  );
}
