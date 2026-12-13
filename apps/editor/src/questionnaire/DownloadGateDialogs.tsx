"use client";

import type {
  CoveredByPhoto,
  ElementAddress,
  OverlappingTexts,
  RetorikaDocument,
  StyleException,
} from "@retorika/schema";
import type { PairKey, UnreadablePair } from "@retorika/tokens";
import { useId } from "react";
import type { DownloadGate } from "../editor/downloadGate.ts";
import type { SentPart } from "../editor/downloadWeight.ts";
import { HEAVY_FONT_BYTES } from "../editor/fontBytes.ts";
import { foldReviewText, type LoudFold, PHONE_BUTTON_MAX } from "../editor/headerState.ts";
import { Sign } from "../editor/icons.tsx";
import { LOOK_WIDTH, type OverflowFinding } from "../editor/overflowCheck.ts";
import {
  overflowBody,
  overflowFoot,
  overflowGroupHeading,
  overflowTitle,
  widthsOf,
} from "../editor/overflowWords.ts";
import { listPhotos } from "../editor/photoInventory.ts";
import { type ContrastFinding, formatRatio, type LogoFinding } from "../editor/styleReview.ts";
import { useFocusTrap } from "../editor/useFocusTrap.ts";
import es from "../locales/es.json" with { type: "json" };
import { StateChip } from "./PhotosPanel.tsx";

/**
 * The dialogs `downloadGate.ts` can call for. That module decides *which* — from the same counts
 * the «Fotos» panel reads, and since sprint 9 day 6 from the contrast review as well; these only
 * draw what it decided.
 */

const closeIcon = <Sign name="close" size={16} />;

/**
 * **The block that can be acted on, which is what the old behaviour was missing.**
 *
 * A bank photograph failed to load, so the document references bytes nobody has and
 * `/api/download` refuses with a 400. The editor used to answer that refusal with «Vuelve a
 * intentarlo», which produced the identical 400 for ever: a site permanently undownloadable, with
 * a message telling the owner to keep doing the thing that could not work. Sprint 14's sweep found
 * it; this is the fix.
 *
 * Unlike `TooManyPhotosDialog` this **does** get a button, and the difference is the ADR 0019 line
 * it sits on: that dialog has nothing to offer because only the owner can decide which photographs
 * to remove, whereas here the thing that failed is a fetch *we* make, so retrying it is ours to
 * offer. The second route out — their own photograph — is named rather than automated, because
 * which photograph belongs in a spot is not ours to choose.
 */
export function PhotosFailedDialog({
  srcs,
  onRetry,
  onClose,
}: {
  srcs: readonly string[];
  onRetry: () => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const container = useFocusTrap(true, onClose);
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#0F172A]/45 p-5">
      <div
        ref={container}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        // `max-h-full overflow-y-auto`, like `RevertDialog`: the body's length depends on how
        // many photographs failed, and at 320×568 three or four lines of translated sentences
        // plus the two buttons can ask for more height than the screen leaves.
        className="max-h-full w-full max-w-[460px] overflow-y-auto rounded-2xl bg-white p-6 shadow-[0_20px_60px_rgba(15,23,42,0.28)]"
      >
        <h2 id={titleId} className="m-0 text-[17px] font-bold text-ui-ink">
          {es["editor.download.photosFailed.title"]}
        </h2>
        <p className="mt-2 mb-0 text-[14px] leading-snug text-ui-muted">
          {srcs.length === 1
            ? es["editor.download.photosFailed.body.one"]
            : es["editor.download.photosFailed.body.many"].replace("{count}", String(srcs.length))}
        </p>
        <p className="mt-2 mb-0 text-[14px] leading-snug text-ui-muted">
          {es["editor.download.photosFailed.how"]}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-10 cursor-pointer rounded-[10px] border border-ui-line bg-white px-4 text-[14px] font-semibold text-ui-ink"
          >
            {es["editor.download.photosFailed.close"]}
          </button>
          <button
            type="button"
            onClick={onRetry}
            className="h-10 cursor-pointer rounded-[10px] border-0 bg-ui-brand px-5 text-[14px] font-semibold text-white"
          >
            {es["editor.download.photosFailed.retry"]}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * **The hard block.** ADR 0019's dead-destination rule is the precedent: a request that is going
 * to fail on the server regardless of what the owner decides gets no "do it anyway" button,
 * because there is nothing to warn about — only something to fix first. No thumbnails and no list
 * of photographs, unlike the warning below: which specific photographs to remove is the owner's
 * call to make by looking at their own site, not this dialog's to guess by picking some.
 */
export function TooManyPhotosDialog({
  count,
  max,
  onClose,
}: {
  count: number;
  max: number;
  onClose: () => void;
}) {
  const titleId = useId();
  const container = useFocusTrap(true, onClose);
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#0F172A]/45 p-5">
      <div
        ref={container}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="max-h-full w-full max-w-[440px] overflow-y-auto rounded-2xl bg-white p-6 shadow-[0_20px_60px_rgba(15,23,42,0.28)]"
      >
        <h2 id={titleId} className="m-0 text-[17px] font-bold text-ui-ink">
          {es["editor.download.tooManyPhotos.title"]}
        </h2>
        <p className="mt-2 mb-0 text-[14px] leading-snug text-ui-muted">
          {es["editor.download.tooManyPhotos.body"]
            .replace("{count}", String(count))
            .replace("{max}", String(max))}
        </p>
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-10 cursor-pointer rounded-[10px] border-0 bg-ui-brand px-5 text-[14px] font-semibold text-white"
          >
            {es["editor.download.tooManyPhotos.close"]}
          </button>
        </div>
      </div>
    </div>
  );
}

/** A size as the dialog says it: «1,2 MB», «300 KB». The same words as «Campos»' file row
 * (`FieldsPanel.tsx`), copied rather than shared at its second use. */
function sizeText(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * **The body is heavier than `/api/download` reads** (sprint 44 día 2): the same hard block as the
 * count above, for its reason — no «Descargar igualmente», since the server would refuse it — but with
 * the list the count's dialog does not have, because here the owner cannot see on the page what weighs:
 * the heaviest parts, by the words «Fotos», «Campos» and «Estilo» use, and where to change each.
 */
export function TooHeavyDialog({
  total,
  max,
  heaviest,
  onClose,
}: {
  total: number;
  max: number;
  heaviest: readonly SentPart[];
  onClose: () => void;
}) {
  const titleId = useId();
  const container = useFocusTrap(true, onClose);
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#0F172A]/45 p-5">
      <div
        ref={container}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="max-h-full w-full max-w-[440px] overflow-y-auto rounded-2xl bg-white p-6 shadow-[0_20px_60px_rgba(15,23,42,0.28)]"
      >
        <h2 id={titleId} className="m-0 text-[17px] font-bold text-ui-ink">
          {es["editor.download.tooHeavy.title"]}
        </h2>
        <p className="mt-2 mb-0 text-[14px] leading-snug text-ui-muted">
          {es["editor.download.tooHeavy.body"]
            .replace("{total}", sizeText(total))
            .replace("{max}", sizeText(max))}
        </p>
        <ul className="mt-3 mb-0 flex list-none flex-col gap-1 p-0" data-testid="too-heavy-parts">
          {/* By position: two photographs of one section share their words, and the list is fixed. */}
          {heaviest.map((part, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list whose labels can repeat.
            <li key={index} className="text-[14px] leading-snug text-ui-ink">
              {es["editor.download.tooHeavy.row"]
                .replace("{label}", part.label)
                .replace("{kind}", es[`editor.download.tooHeavy.kind.${part.kind}`])
                .replace("{size}", sizeText(part.bytes))}
            </li>
          ))}
        </ul>
        <p className="mt-3 mb-0 text-[14px] leading-snug text-ui-muted">
          {es["editor.download.tooHeavy.foot"]}
        </p>
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-10 cursor-pointer rounded-[10px] border-0 bg-ui-brand px-5 text-[14px] font-semibold text-white"
          >
            {es["editor.download.tooHeavy.close"]}
          </button>
        </div>
      </div>
    </div>
  );
}

/** A sentence starts with a capital, whichever role came first in it. */
function sentence(text: string): string {
  return text.charAt(0).toLocaleUpperCase("es") + text.slice(1);
}

/** What each colour of a pair is, in the owner's words, lower case: either can open the sentence. */
const PAIR_ROLE: Record<PairKey, keyof typeof es> = {
  "color.ink": "editor.download.theme.role.ink",
  "color.surface": "editor.download.theme.role.surface",
  "color.primary": "editor.download.theme.role.primary",
  "color.secondary": "editor.download.theme.role.secondary",
  "color.muted": "editor.download.theme.role.muted",
  "color.accent": "editor.download.theme.role.accent",
  "color.fill": "editor.download.theme.role.fill",
  "color.onFill": "editor.download.theme.role.onFill",
};

/**
 * **The site's own colours do not read** (sprint 38 día 3): a block, said pair by pair in the owner's
 * words with the measure beside it — «Los botones y su texto: 1,2 de contraste» — and one way out,
 * choosing a palette in «Estilo», whose every one is proved. Reachable only by a document edited by
 * hand or a defect; said plainly when it happens rather than published.
 */
export function ThemeDialog({
  pairs,
  onClose,
}: {
  pairs: readonly UnreadablePair[];
  onClose: () => void;
}) {
  const titleId = useId();
  const container = useFocusTrap(true, onClose);
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#0F172A]/45 p-5">
      <div
        ref={container}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="max-h-full w-full max-w-[460px] overflow-y-auto rounded-2xl bg-white p-6 shadow-[0_20px_60px_rgba(15,23,42,0.28)]"
      >
        <h2 id={titleId} className="m-0 text-[17px] font-bold text-ui-ink">
          {es["editor.download.theme.title"]}
        </h2>
        <p className="mt-2 mb-0 text-[14px] leading-snug text-ui-muted">
          {es["editor.download.theme.body"]}
        </p>
        <ul className="mt-3 mb-0 flex list-none flex-col gap-1.5 p-0">
          {pairs.map((pair) => (
            <li
              key={`${pair.fg}-${pair.bg}-${pair.under ?? ""}`}
              className="text-[13px] leading-snug text-ui-ink"
            >
              {sentence(
                (pair.under
                  ? es["editor.download.theme.pairGlass"]
                  : es["editor.download.theme.pair"]
                )
                  .replace("{fg}", es[PAIR_ROLE[pair.fg]])
                  .replace("{bg}", es[PAIR_ROLE[pair.bg]])
                  .replace("{ratio}", formatRatio(pair.ratio)),
              )}
            </li>
          ))}
        </ul>
        <p className="mt-3 mb-0 text-[13px] leading-snug text-ui-muted">
          {es["editor.download.theme.foot"]}
        </p>
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-10 cursor-pointer rounded-[10px] border-0 bg-ui-brand px-5 text-[14px] font-semibold text-white"
          >
            {es["editor.download.theme.close"]}
          </button>
        </div>
      </div>
    </div>
  );
}

/** One dead button as the dialog says it: where it is, and what it leads to or will lead to. */
export interface DeadRow {
  key: string;
  sectionId: string;
  elementId: string;
  where: string;
  detail: string;
}

/**
 * **The refusal the server has made since sprint 3, said before the request** (sprint 42 día 1).
 * A button that leads nowhere blocks the download; until this day the owner met it as the 400's
 * «No se ha podido descargar. Vuelve a intentarlo», a sentence about the network. Two lists: what
 * the schema can read and will write as a link in one press — «Arreglarlos», one step of history,
 * David's adjustment 1b — and what has to be changed by hand, with «Ir a «Campos»» on each row. No
 * «Descargar igualmente»: the server would refuse, and a button that could only fail is worse than
 * none.
 */
export function DeadDestinationsDialog({
  fixable,
  unfixable,
  onFix,
  onGoToFields,
  onClose,
}: {
  fixable: readonly DeadRow[];
  unfixable: readonly DeadRow[];
  onFix: () => void;
  onGoToFields: (row: DeadRow) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const container = useFocusTrap(true, onClose);
  const list = (rows: readonly DeadRow[], withDoor: boolean) => (
    <ul className="mt-2 mb-0 flex list-none flex-col gap-2 p-0">
      {rows.map((row) => (
        <li key={row.key} className="text-[13px] leading-snug text-ui-ink">
          <span className="font-semibold">{row.where}</span> {row.detail}
          {withDoor ? (
            <button
              type="button"
              onClick={() => onGoToFields(row)}
              className="ml-2 h-7 cursor-pointer rounded-[8px] border border-ui-border bg-white px-2.5 text-[12px] font-semibold text-ui-ink"
            >
              {es["editor.download.dead.goToFields"]}
            </button>
          ) : null}
        </li>
      ))}
    </ul>
  );
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#0F172A]/45 p-5">
      <div
        ref={container}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="max-h-full w-full max-w-[520px] overflow-y-auto rounded-2xl bg-white p-6 shadow-[0_20px_60px_rgba(15,23,42,0.28)]"
      >
        <h2 id={titleId} className="m-0 text-[17px] font-bold text-ui-ink">
          {es["editor.download.dead.title"]}
        </h2>
        <p className="mt-2 mb-0 text-[14px] leading-snug text-ui-muted">
          {es["editor.download.dead.body"]}
        </p>
        {fixable.length > 0 ? (
          <>
            <p className="mt-4 mb-0 text-[13px] leading-snug text-ui-muted">
              {es["editor.download.dead.fixable"]}
            </p>
            {list(fixable, false)}
          </>
        ) : null}
        {unfixable.length > 0 ? (
          <>
            <p className="mt-4 mb-0 text-[13px] leading-snug text-ui-muted">
              {es["editor.download.dead.unfixable"]}
            </p>
            {list(unfixable, true)}
          </>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-10 cursor-pointer rounded-[10px] border border-ui-border bg-white px-5 text-[14px] font-semibold text-ui-ink"
          >
            {es["editor.download.dead.close"]}
          </button>
          {fixable.length > 0 ? (
            <button
              type="button"
              onClick={onFix}
              className="h-10 cursor-pointer rounded-[10px] border-0 bg-ui-brand px-5 text-[14px] font-semibold text-white"
            >
              {es["editor.download.dead.fix"]}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/**
 * **The warning ADR 0011 asked for, doubled.** The ADR wrote one sentence, for a bank photograph;
 * an empty bank made a second one necessary — "no son de tu negocio" describes a photograph, and
 * a grey rectangle reading «Tu foto aquí» is not one. Both can be true of the same site at once
 * (a bank photograph on the cover, an unfilled marker in a gallery), so both render, each only
 * when its count is above zero — never a single sentence trying to cover a state it does not
 * describe.
 *
 * Every listed photograph gets its own «Cambiar», identical to the «Fotos» panel's, because this
 * is the same list under a different door: the owner reached it by pressing «Descargar» instead
 * of opening the rail, and closing over a photograph they just fixed should feel like finishing
 * something, not like starting over in a different screen.
 */
export function DownloadWarningDialog({
  document: doc,
  photoUrls,
  onReplacePhoto,
  onDownloadAnyway,
  onCancel,
}: {
  document: RetorikaDocument;
  /** The same map the canvas and the «Fotos» panel already read — a bundle-relative src resolves
   * against nothing here either. */
  photoUrls: ReadonlyMap<string, string>;
  onReplacePhoto: (address: ElementAddress) => void;
  onDownloadAnyway: () => void;
  onCancel: () => void;
}) {
  const titleId = useId();
  const container = useFocusTrap(true, onCancel);
  const photos = listPhotos(doc).filter((photo) => photo.state !== "own");
  const sampleCount = photos.filter((photo) => photo.state === "sample").length;
  const emptyCount = photos.filter((photo) => photo.state === "empty").length;

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#0F172A]/45 p-5">
      <div
        ref={container}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="flex max-h-[85vh] w-full max-w-[520px] flex-col rounded-2xl bg-white p-6 shadow-[0_20px_60px_rgba(15,23,42,0.28)]"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="m-0 text-[17px] font-bold text-ui-ink">
            {es["editor.download.warning.title"]}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label={es["editor.toast.dismiss"]}
            // The muted token, not the mockups' `#94A3B8`: this dialog paints white, where that
            // value measures **2.56:1** and fails even the 3:1 a non-text graphic answers to
            // (WCAG 1.4.11). axe never caught it because the button holds an icon and no text, and
            // axe's contrast rule only measures text. `#5B6B82` measures 5.43 here.
            className="shrink-0 cursor-pointer border-0 bg-transparent text-ui-muted"
          >
            {closeIcon}
          </button>
        </div>

        <div className="mt-1 flex flex-col gap-1.5">
          {sampleCount > 0 ? (
            <p className="m-0 text-[14px] leading-snug text-ui-muted">
              {sampleCount === 1
                ? es["editor.download.warning.sample.one"]
                : es["editor.download.warning.sample.many"].replace("{n}", String(sampleCount))}
            </p>
          ) : null}
          {emptyCount > 0 ? (
            <p className="m-0 text-[14px] leading-snug text-ui-muted">
              {emptyCount === 1
                ? es["editor.download.warning.empty.one"]
                : es["editor.download.warning.empty.many"].replace("{n}", String(emptyCount))}
            </p>
          ) : null}
        </div>

        {/* `min-h-0` is the half of this `overflow-y-auto` that was missing: without it a flex
            item will not shrink below its content's own height, so the list never actually gave
            way to the dialog's `max-h-[85vh]` cap — found measuring this dialog at 320×568 for
            sprint 21 day 4, next to the two sibling dialogs below that already had it. */}
        <ul className="mt-4 flex min-h-0 flex-col gap-1.5 overflow-y-auto">
          {photos.map((photo) => {
            const address = { sectionId: photo.sectionId, elementId: photo.elementId };
            const where = photo.itemNumber
              ? es["editor.photos.whereInList"]
                  .replace("{n}", String(photo.itemNumber))
                  .replace("{section}", photo.sectionName)
              : photo.sectionName;

            return (
              <li
                key={`${photo.sectionId}:${photo.elementId}`}
                className="flex items-center gap-2 rounded-[10px] border border-ui-border bg-white p-1.5"
              >
                {/* Decorative, same as the «Fotos» panel: the row's own words already say which
                    photograph this is. */}
                <img
                  src={photoUrls.get(photo.src) ?? photo.src}
                  alt=""
                  className="h-10 w-14 shrink-0 rounded-md border border-ui-border object-cover"
                />
                <span className="min-w-0 flex-1 truncate text-[13px] text-ui-ink">{where}</span>
                <StateChip state={photo.state} />
                <button
                  type="button"
                  onClick={() => onReplacePhoto(address)}
                  className="shrink-0 cursor-pointer rounded-md px-2 py-1 text-[12px] font-semibold text-ui-brand-deep hover:bg-ui-brand-surface"
                >
                  {es["editor.photos.change"]}
                </button>
              </li>
            );
          })}
        </ul>

        <div className="mt-5 flex items-center justify-end gap-5">
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer border-0 bg-transparent text-[14px] font-medium text-ui-muted"
          >
            {es["editor.download.warning.cancel"]}
          </button>
          <button
            type="button"
            onClick={onDownloadAnyway}
            className="h-10 cursor-pointer rounded-[10px] border-0 bg-ui-brand px-5 text-[14px] font-semibold text-white"
          >
            {es["editor.download.warning.downloadAnyway"]}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * The contrast review's two dialogs, which are one component because they differ in exactly two
 * things: whether there is a way past, and what the foot of the dialog says.
 *
 * Writing them separately would have duplicated the list — and the list is the part that matters,
 * because «arreglo en un clic» means each row carries its own fix. The two families they belong to
 * are already in this file: the block reads like `TooManyPhotosDialog` (no way past, because there
 * is nothing to decide) and the warning like `DownloadWarningDialog` (a way past, because there is).
 *
 * **The fix is to drop the exception**, not to pick a colour that would pass. Dropping it returns
 * the element to the reference it overwrote, which is rule 6's own default state rather than a
 * colour this dialog guessed at — so the button says what it does, and it calls the same verb the
 * `Diseño` panel's audit calls.
 */
export function ContrastDialog({
  findings,
  level,
  logo,
  overPhoto,
  onFix,
  onDownloadAnyway,
  onCancel,
}: {
  findings: readonly ContrastFinding[];
  level: "block" | "warn";
  /** The logo, when it is hard to see on its bar (ADR 0059): a row of its own, with the bar's
   * colour under it and no «Arreglar» — the fix is another logo or another background, both in
   * «Menú». With no text finding beside it the dialog's words are about the logo alone. */
  logo?: { finding: LogoFinding; url: string | undefined } | undefined;
  /** The titles of the pages whose transparent bar lies over the cover's photograph (sprint 30
   * día 6): a row with no «Arreglar», for the logo's reason — what reads there depends on a
   * photograph, and the way back is a background chosen in «Menú». */
  overPhoto?: readonly string[] | undefined;
  onFix: (exception: StyleException) => void;
  /** Absent for the block, which is what makes it a block. */
  onDownloadAnyway?: () => void;
  onCancel: () => void;
}) {
  const titleId = useId();
  const container = useFocusTrap(true, onCancel);
  const blocking = level === "block";
  // With no text finding, the dialog's words are about the header: the photograph under a
  // transparent bar first, since it is the wider of the two, then the logo.
  const alone = !blocking && findings.length === 0;
  const about =
    alone && overPhoto !== undefined && overPhoto.length > 0
      ? "editor.download.lowContrast.overPhoto"
      : alone && logo !== undefined
        ? "editor.download.lowContrast.logo"
        : undefined;
  const prefix = blocking ? "editor.download.unreadable" : "editor.download.lowContrast";
  const title =
    about !== undefined
      ? es[`${about}.title` as keyof typeof es]
      : es[`${prefix}.title` as keyof typeof es];
  const body =
    about !== undefined
      ? es[`${about}.body` as keyof typeof es]
      : findings.length === 1
        ? es[`${prefix}.body.one` as keyof typeof es]
        : es[`${prefix}.body.many` as keyof typeof es].replace("{n}", String(findings.length));
  const foot =
    about !== undefined
      ? es[`${about}.foot` as keyof typeof es]
      : es[`${prefix}.foot` as keyof typeof es];

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#0F172A]/45 p-5">
      <div
        ref={container}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="flex max-h-full w-full max-w-[520px] flex-col rounded-2xl bg-white p-6 shadow-[0_20px_60px_rgba(15,23,42,0.28)]"
      >
        <h2 id={titleId} className="m-0 text-[17px] font-bold text-ui-ink">
          {title}
        </h2>
        <p className="mt-2 mb-0 text-[14px] leading-snug text-ui-muted">{body}</p>

        <div className="mt-4 flex min-h-0 flex-col gap-2 overflow-y-auto">
          {logo === undefined ? null : (
            <div
              data-testid="logo-finding"
              className="flex items-center gap-3 rounded-[9px] border border-ui-border px-3 py-2.5"
            >
              <span
                aria-hidden="true"
                style={{ background: logo.finding.background }}
                className="flex h-10 w-14 shrink-0 items-center justify-center rounded-ui-sm border border-black/10"
              >
                {logo.url === undefined ? null : (
                  <img src={logo.url} alt="" className="max-h-8 max-w-[48px] object-contain" />
                )}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-[13px] text-ui-ink">
                  {es["editor.download.lowContrast.logo.row"]}
                </span>
                <span className="text-[12px] text-ui-muted">
                  {es["editor.download.contrast.ratio"].replace(
                    "{ratio}",
                    formatRatio(logo.finding.ratio),
                  )}
                </span>
              </span>
            </div>
          )}
          {overPhoto === undefined || overPhoto.length === 0 ? null : (
            <div
              data-testid="over-photo-finding"
              className="flex flex-col gap-0.5 rounded-[9px] border border-ui-border px-3 py-2.5"
            >
              <span className="text-[13px] text-ui-ink">
                {es["editor.download.lowContrast.overPhoto.row"].replace(
                  "{pages}",
                  overPhoto.map((title) => `«${title}»`).join(", "),
                )}
              </span>
              <span className="text-[12px] text-ui-muted">
                {es["editor.download.lowContrast.overPhoto.why"]}
              </span>
            </div>
          )}
          {findings.map((finding) => (
            <div
              key={`${finding.exception.sectionId}/${finding.exception.elementId}/${finding.exception.property}`}
              className="flex items-center justify-between gap-3 rounded-[9px] border border-ui-border px-3 py-2.5"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                {/* The colour itself, beside its words. A ratio alone is a number nobody can match
                    to something on their own screen. */}
                <span
                  aria-hidden="true"
                  className="h-5 w-5 shrink-0 rounded-full border border-black/10"
                  style={{ background: finding.exception.exact }}
                />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-[13px] text-ui-ink">
                    {finding.exception.label ?? finding.exception.slot}
                  </span>
                  <span className="text-[12px] text-ui-muted">
                    {es["editor.download.contrast.ratio"].replace(
                      "{ratio}",
                      formatRatio(finding.ratio),
                    )}
                  </span>
                </span>
              </span>
              <button
                type="button"
                onClick={() => onFix(finding.exception)}
                className="shrink-0 cursor-pointer rounded-[8px] border-0 bg-ui-brand px-3 py-2 text-[13px] font-semibold text-white"
              >
                {es["editor.download.contrast.fix"]}
              </button>
            </div>
          ))}
        </div>

        <p className="mt-4 mb-0 text-[12px] leading-snug text-ui-muted">{foot}</p>

        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 cursor-pointer rounded-[10px] border border-ui-border bg-white px-4 text-[14px] font-medium text-ui-ink"
          >
            {es["editor.download.contrast.cancel"]}
          </button>
          {/* No way past the block, for the reason `TooManyPhotosDialog` gives: there is nothing
              to warn about, only something to fix first. */}
          {!blocking && onDownloadAnyway ? (
            <button
              type="button"
              onClick={onDownloadAnyway}
              className="h-10 cursor-pointer rounded-[10px] border-0 bg-ui-brand px-5 text-[14px] font-semibold text-white"
            >
              {es["editor.download.warning.downloadAnyway"]}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/**
 * The other half of the advanced dossier §4's review: something runs past the right edge at 320
 * pixels, the narrowest phone the dossier names.
 *
 * **A warning, not a block, and `downloadGate.ts` explains the line.** The short version: the owner
 * can see this one — the canvas has a mobile view — and the commonest cause is a long word they
 * typed. A colour at 2:1 is invisible to the person who chose it, which is why that one blocks.
 *
 * **No one-click fix, unlike the contrast dialog, and that is honest rather than lazy.** Dropping an
 * exception is a repair because the reference it overwrote is right there to go back to. An
 * overflow has no such default: it might be a long word, a wide photograph, an exact size, or the
 * composition itself, and a button promising to fix it would be picking one of those at random.
 * What this does instead is **name the section**, so the owner knows where to look.
 *
 * **A button longer than the phone's bar holds is said here too** (sprint 33 día 6, David's
 * decision): the same narrowest phone, a row of its own with the button's words, and its own title
 * and foot when it is the only thing to say.
 *
 * **And a desktop site carrying the phone's menu** (sprint 34 día 4, ADR 0067): a row saying what the
 * visitor sees, up to which width, and the characters to cut — **first, and naming the dialog**,
 * before the long button (David's adjustment 2). The foot is the findings' when there are any, else
 * the fold's, else the button's.
 */
export function OverflowDialog({
  findings,
  longButton,
  fold,
  onDownloadAnyway,
  onCancel,
  onLook,
}: {
  findings: readonly OverflowFinding[];
  longButton?: string | undefined;
  fold?: LoudFold | undefined;
  /**
   * «Verlo a 768 px» (sprint 44 día 4): present only where the editor has the room to show the page
   * at 768 above the floor. Absent, the tablet's group says why instead — never a button that would
   * show nothing.
   */
  onLook?: () => void;
  onDownloadAnyway: () => void;
  onCancel: () => void;
}) {
  const titleId = useId();
  const container = useFocusTrap(true, onCancel);
  // The widths something runs past (sprint 44 día 3): every sentence below is built from them.
  const widths = widthsOf(findings);
  const first =
    fold !== undefined
      ? "fold"
      : findings.length > 0
        ? "overflow"
        : longButton !== undefined
          ? "button"
          : "fold";
  const title =
    first === "fold"
      ? es["editor.download.fold.title"]
      : first === "button"
        ? es["editor.download.longButton.title"]
        : overflowTitle(widths);
  const body =
    first === "fold"
      ? es["editor.download.fold.body"]
      : first === "button"
        ? es["editor.download.longButton.body"].replace("{max}", String(PHONE_BUTTON_MAX))
        : overflowBody(findings);
  const foot =
    findings.length > 0
      ? overflowFoot(widths, onLook !== undefined)
      : fold !== undefined
        ? es["editor.download.fold.foot"]
        : es["editor.download.longButton.foot"];
  const said = fold === undefined ? undefined : foldReviewText(fold);
  const foldRow =
    said === undefined ? null : (
      <div
        data-testid="fold-row"
        className="flex flex-col gap-0.5 rounded-[9px] border border-ui-border px-3 py-2.5"
      >
        <span className="text-[13px] text-ui-ink">{said.row}</span>
        <span className="text-[12px] text-ui-muted">{said.why}</span>
      </div>
    );

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#0F172A]/45 p-5">
      <div
        ref={container}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="flex max-h-full w-full max-w-[520px] flex-col rounded-2xl bg-white p-6 shadow-[0_20px_60px_rgba(15,23,42,0.28)]"
      >
        <h2 id={titleId} className="m-0 text-[17px] font-bold text-ui-ink">
          {title}
        </h2>
        <p className="mt-2 mb-0 text-[14px] leading-snug text-ui-muted">{body}</p>

        <div className="mt-4 flex min-h-0 flex-col gap-2 overflow-y-auto">
          {foldRow}
          {/* Grouped by width, narrowest first, under the device and the width in words. */}
          {widths.map((width) => (
            <section
              key={width}
              data-overflow-width={width}
              aria-label={overflowGroupHeading(width)}
              className="flex flex-col gap-2"
            >
              <h3 className="m-0 text-[12px] font-semibold text-ui-ink">
                {overflowGroupHeading(width)}
              </h3>
              {width !== LOOK_WIDTH ? null : onLook !== undefined ? (
                <button
                  type="button"
                  onClick={onLook}
                  className="h-8 cursor-pointer self-start rounded-ui-sm border border-ui-border bg-white px-3 text-[13px] font-semibold text-ui-brand-deep"
                >
                  {es["editor.download.overflow.look"].replace("{px}", String(LOOK_WIDTH))}
                </button>
              ) : (
                <p className="m-0 text-[12px] leading-snug text-ui-muted">
                  {es["editor.download.overflow.lookNoRoom"]}
                </p>
              )}
              {findings
                .filter((finding) => finding.width === width)
                .map((finding) => (
                  <div
                    key={`${finding.pageId}/${finding.sectionId ?? ""}/${finding.over}`}
                    className="flex flex-col gap-0.5 rounded-[9px] border border-ui-border px-3 py-2.5"
                  >
                    <span className="truncate text-[13px] text-ui-ink">
                      {finding.label ?? finding.sectionId ?? finding.pageId}
                    </span>
                    <span className="text-[12px] text-ui-muted">
                      {es["editor.download.overflow.over"].replace("{px}", String(finding.over))}
                    </span>
                  </div>
                ))}
            </section>
          ))}
          {longButton === undefined ? null : (
            <div className="flex flex-col gap-0.5 rounded-[9px] border border-ui-border px-3 py-2.5">
              <span className="truncate text-[13px] text-ui-ink">
                {es["editor.download.longButton.row"].replace("{label}", longButton)}
              </span>
              <span className="text-[12px] text-ui-muted">
                {es["editor.download.longButton.why"]
                  .replace("{n}", String(longButton.length))
                  .replace("{max}", String(PHONE_BUTTON_MAX))}
              </span>
            </div>
          )}
        </div>

        <p className="mt-4 mb-0 text-[12px] leading-snug text-ui-muted">{foot}</p>

        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 cursor-pointer rounded-[10px] border border-ui-border bg-white px-4 text-[14px] font-medium text-ui-ink"
          >
            {es["editor.download.contrast.cancel"]}
          </button>
          <button
            type="button"
            onClick={onDownloadAnyway}
            className="h-10 cursor-pointer rounded-[10px] border-0 bg-ui-brand px-5 text-[14px] font-semibold text-white"
          >
            {es["editor.download.warning.downloadAnyway"]}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * **Two texts on top of each other** — the one overlap the review mentions (ADR 0050 §6, día 5).
 *
 * Overlapping is allowed since día 3, and David's condition for allowing it is this dialog: «Texto
 * sobre texto avisa […] no un bloqueo». So it says what is stacked, in the owner's own words rather
 * than in element ids, and «Descargar igualmente» goes past it like every other warning.
 *
 * The foot explains the asymmetry, because without it the warning would look arbitrary: a
 * photograph under a heading is fine — the renderer draws a panel behind the words — and two
 * sentences are not, because there is no contrast between a sentence and another sentence.
 */
/** What a covered thing is called in the review: its kind and its own words (ADR 0085). */
function coveredName(item: CoveredByPhoto): string {
  const table = es as Record<string, string | undefined>;
  const key = `editor.download.covered.role.${item.role}`;
  return (table[key] ?? es["editor.download.covered.role.body"]).replace("{words}", item.words);
}

export function StackedTextDialog({
  findings,
  covered = [],
  onDownloadAnyway,
  onCancel,
}: {
  findings: readonly OverlappingTexts[];
  /** What a photograph paints over (ADR 0085, sprint 41 día 7): not only text — David's
   * adjustment 2 — because a button or a field under a photograph still takes the keyboard. */
  covered?: readonly CoveredByPhoto[];
  onDownloadAnyway: () => void;
  onCancel: () => void;
}) {
  const titleId = useId();
  const container = useFocusTrap(true, onCancel);
  const stackedBody =
    findings.length === 0
      ? null
      : findings.length === 1
        ? es["editor.download.stacked.body.one"]
        : es["editor.download.stacked.body.many"].replace("{n}", String(findings.length));
  const coveredBody =
    covered.length === 0
      ? null
      : covered.length === 1
        ? es["editor.download.covered.body.one"]
        : es["editor.download.covered.body.many"].replace("{n}", String(covered.length));
  const body = [stackedBody, coveredBody].filter((part) => part !== null).join(" ");

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#0F172A]/45 p-5">
      <div
        ref={container}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="flex max-h-full w-full max-w-[520px] flex-col rounded-2xl bg-white p-6 shadow-[0_20px_60px_rgba(15,23,42,0.28)]"
      >
        <h2 id={titleId} className="m-0 text-[17px] font-bold text-ui-ink">
          {findings.length > 0
            ? es["editor.download.stacked.title"]
            : es["editor.download.covered.title"]}
        </h2>
        <p className="mt-2 mb-0 text-[14px] leading-snug text-ui-muted">{body}</p>

        <div className="mt-4 flex min-h-0 flex-col gap-2 overflow-y-auto">
          {findings.map((finding) => (
            <div
              key={`${finding.sectionId}/${finding.first.elementId}/${finding.second.elementId}`}
              className="rounded-[9px] border border-ui-border px-3 py-2.5"
            >
              {/* The words of both, truncated by CSS rather than cut here: a heading can be long,
                  and a sentence clipped with an ellipsis still says which one it is. */}
              <span className="block truncate text-[13px] text-ui-ink">
                {es["editor.download.stacked.pair"]
                  .replace("{first}", finding.first.words)
                  .replace("{second}", finding.second.words)}
              </span>
            </div>
          ))}
          {covered.map((item) => (
            <div
              key={`${item.sectionId}/${item.elementId}`}
              className="rounded-[9px] border border-ui-border px-3 py-2.5"
            >
              <span className="block truncate text-[13px] text-ui-ink">
                {es["editor.download.covered.item"]
                  .replace("{what}", coveredName(item))
                  .replace("{photo}", item.photo.alt)}
              </span>
            </div>
          ))}
        </div>

        <p className="mt-4 mb-0 text-[12px] leading-snug text-ui-muted">
          {findings.length > 0
            ? es["editor.download.stacked.foot"]
            : es["editor.download.covered.foot"]}
        </p>

        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 cursor-pointer rounded-[10px] border border-ui-border bg-white px-4 text-[14px] font-medium text-ui-ink"
          >
            {es["editor.download.contrast.cancel"]}
          </button>
          <button
            type="button"
            onClick={onDownloadAnyway}
            className="h-10 cursor-pointer rounded-[10px] border-0 bg-ui-ink px-4 text-[14px] font-semibold text-white"
          >
            {es["editor.download.warning.downloadAnyway"]}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * **The owner's own fonts, at the door of the ZIP** (sprint 29 día 5) — one dialog, two levels, as
 * `ContrastDialog` has.
 *
 * - **`fontsMissing` blocks**: the stylesheet names a face this browser no longer holds, so
 *   `/api/download` would refuse and «Descargar igualmente» could only fail — `PhotosFailedDialog`'s
 *   lesson. What it offers is the way out, named rather than automated: removing the font and
 *   uploading it again is the owner's to do, because only they have the file.
 *   **For a web opened from the account it says something else** (sprint 29 día 7): there the
 *   files were asked of the owner's folder and did not arrive, so «este navegador ya no los tiene»
 *   would be false — it never had them — and «vuelve a subirla» sends somebody who may be on a
 *   computer without the file to do something they cannot. A reload asks the account again, so
 *   that comes first, and uploading from where the file is comes second.
 * - **`heavyFonts` warns**: a face above 300 KB is a slower page and not a broken one (David's
 *   condition 2), and goes past like every other warning.
 */
export function FontFilesDialog({
  gate,
  fromAccount = false,
  onDownloadAnyway,
  onCancel,
}: {
  gate: Extract<DownloadGate, { kind: "fontsMissing" | "heavyFonts" }>;
  /** The web was opened from the account, where its fonts' files are fetched from. */
  fromAccount?: boolean;
  onDownloadAnyway: () => void;
  onCancel: () => void;
}) {
  const titleId = useId();
  const container = useFocusTrap(true, onCancel);
  const limit = String(Math.round(HEAVY_FONT_BYTES / 1024));

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#0F172A]/45 p-5">
      <div
        ref={container}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="flex max-h-full w-full max-w-[520px] flex-col rounded-2xl bg-white p-6 shadow-[0_20px_60px_rgba(15,23,42,0.28)]"
      >
        <h2 id={titleId} className="m-0 text-[17px] font-bold text-ui-ink">
          {gate.kind === "fontsMissing"
            ? es["editor.download.fontsMissing.title"]
            : es["editor.download.heavyFonts.title"]}
        </h2>
        <p className="mt-2 mb-0 text-[14px] leading-snug text-ui-muted">
          {gate.kind === "fontsMissing"
            ? es[
                fromAccount
                  ? "editor.download.fontsMissing.bodyAccount"
                  : "editor.download.fontsMissing.body"
              ].replace("{families}", gate.families.map((family) => `«${family}»`).join(", "))
            : (gate.files.length === 1
                ? es["editor.download.heavyFonts.body.one"]
                : es["editor.download.heavyFonts.body.many"].replace(
                    "{n}",
                    String(gate.files.length),
                  )
              ).replace("{limit}", limit)}
        </p>

        {gate.kind === "heavyFonts" ? (
          <>
            <div className="mt-4 flex min-h-0 flex-col gap-2 overflow-y-auto">
              {gate.files.map((file, index) => (
                <div
                  // biome-ignore lint/suspicious/noArrayIndexKey: two faces of one family share a name and a size can repeat
                  key={index}
                  className="rounded-[9px] border border-ui-border px-3 py-2.5 text-[13px] text-ui-ink"
                >
                  {/* The weight counts up to itself as the dialog arrives (sprint 36 día 5,
                      `ui-count`): the number is drawn by the counter and never read; the element's
                      own text is the real number, hidden from the eye, so a reader and a search
                      find «310» and never a frame of the count. */}
                  {es["editor.download.heavyFonts.file"]
                    .replace("{family}", file.family)
                    .split("{kb}")
                    .map((part, at, parts) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: the two halves of one sentence
                      <span key={at}>
                        {part}
                        {at < parts.length - 1 ? (
                          <span
                            className="ui-count"
                            data-count={file.kb}
                            style={{ "--ui-n": file.kb } as React.CSSProperties}
                          >
                            <span className="sr-only">{file.kb}</span>
                          </span>
                        ) : null}
                      </span>
                    ))}
                </div>
              ))}
            </div>
            <p className="mt-4 mb-0 text-[12px] leading-snug text-ui-muted">
              {/* The advice to convert only where it applies: a WOFF2 is already the lightest. */}
              {gate.files.every((file) => file.woff2)
                ? es["editor.download.heavyFonts.footWoff2"]
                : es["editor.download.heavyFonts.foot"]}
            </p>
          </>
        ) : null}

        <div className="mt-5 flex justify-end gap-2.5">
          {gate.kind === "fontsMissing" ? (
            <button
              type="button"
              onClick={onCancel}
              className="h-10 cursor-pointer rounded-[10px] border-0 bg-ui-brand px-5 text-[14px] font-semibold text-white"
            >
              {es["editor.download.fontsMissing.close"]}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onCancel}
                className="h-10 cursor-pointer rounded-[10px] border border-ui-border bg-white px-4 text-[14px] font-medium text-ui-ink"
              >
                {es["editor.download.contrast.cancel"]}
              </button>
              <button
                type="button"
                onClick={onDownloadAnyway}
                className="h-10 cursor-pointer rounded-[10px] border-0 bg-ui-brand px-5 text-[14px] font-semibold text-white"
              >
                {es["editor.download.warning.downloadAnyway"]}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * **A PDF a button leads to, and this browser no longer has it** (ADR 0091, sprint 43 día 6). Each file
 * by the owner's own name, with the two ways out side by side: **«Elegir el fichero»** — a real file
 * input, so the picker opens from the press and the same file under the same name takes its place —
 * and **«Quitar el enlace»**, which hides the buttons that lead to it in one step (rule 3). «Volver»
 * always; no «Descargar igualmente»: the route refuses what it was not sent, so it could only fail.
 */
export function FilesMissingDialog({
  files,
  onPick,
  onUnlink,
  onClose,
}: {
  files: readonly { id: string; name: string }[];
  onPick: (id: string, file: File) => void;
  onUnlink: (id: string) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const container = useFocusTrap(true, onClose);
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#0F172A]/45 p-5">
      <div
        ref={container}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="flex max-h-full w-full max-w-[520px] flex-col rounded-2xl bg-white p-6 shadow-[0_20px_60px_rgba(15,23,42,0.28)]"
      >
        <h2 id={titleId} className="m-0 text-[17px] font-bold text-ui-ink">
          {es["editor.download.filesMissing.title"]}
        </h2>
        <p className="mt-2 mb-0 text-[14px] leading-snug text-ui-muted">
          {es["editor.download.filesMissing.body"]}
        </p>
        <ul className="mt-4 mb-0 flex min-h-0 list-none flex-col gap-2 overflow-y-auto p-0">
          {files.map((file) => (
            <li
              key={file.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-[9px] border border-ui-border px-3 py-2.5 text-[13px] text-ui-ink"
            >
              <span className="min-w-0 truncate font-medium">«{file.name}»</span>
              <span className="flex gap-2">
                <label className="ui-interactive flex h-9 cursor-pointer items-center rounded-[10px] border border-ui-border bg-white px-3 text-[13px] font-medium text-ui-ink focus-within:outline-2 focus-within:outline-ui-brand">
                  {es["editor.download.filesMissing.pick"]}
                  <input
                    type="file"
                    accept="application/pdf"
                    className="sr-only"
                    aria-label={es["editor.download.filesMissing.pickNamed"].replace(
                      "{name}",
                      file.name,
                    )}
                    onChange={(event) => {
                      const picked = event.target.files?.[0];
                      if (picked) onPick(file.id, picked);
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => onUnlink(file.id)}
                  aria-label={es["editor.download.filesMissing.unlinkNamed"].replace(
                    "{name}",
                    file.name,
                  )}
                  className="ui-interactive h-9 cursor-pointer rounded-[10px] border border-ui-border bg-white px-3 text-[13px] font-medium text-ui-ink"
                >
                  {es["editor.download.filesMissing.unlink"]}
                </button>
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-10 cursor-pointer rounded-[10px] border-0 bg-ui-brand px-5 text-[14px] font-semibold text-white"
          >
            {es["editor.download.filesMissing.close"]}
          </button>
        </div>
      </div>
    </div>
  );
}
