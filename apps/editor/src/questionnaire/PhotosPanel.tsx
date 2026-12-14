"use client";

import type { ElementAddress, RetorikaDocument } from "@retorika/schema";
import { type PointerEvent as ReactPointerEvent, useEffect, useId, useRef, useState } from "react";
import { RUN_IDLE_MS } from "../editor/arrowRun.ts";
import { type Focus, focusAt, focusKey, MIDDLE } from "../editor/focalPoint.ts";
import {
  arriveSharp,
  Note,
  PanelHeader,
  panelFrame,
  panelRow,
  SmallButton,
} from "../editor/panelKit.tsx";
import {
  countPhotos,
  listPhotos,
  type PhotoEntry,
  type PhotoState,
} from "../editor/photoInventory.ts";
import type { EntryPhotoTarget } from "../editor/photos.ts";
import es from "../locales/es.json" with { type: "json" };

/**
 * «Fotos» — the rail's fourth item, and the last one that was still a `FASE 2` badge.
 *
 * **What earns it the icon is not "change a photo".** The canvas already does that: click the
 * photograph you can see. This is the only place in the product that sees the *whole site at once*,
 * and that only became necessary when sprint 5 shipped pages — with five pages, a gallery of eight
 * and a cover, an owner has no way to answer «which of my photographs are still not mine» without
 * visiting every page and remembering. The panel is the delayed second half of pages.
 *
 * It is also the answer the sessions actually need. Both owners said the site looked visually poor;
 * the product cannot hand them photographs it does not have, but it can stop them having to hunt
 * for the holes.
 */
export function PhotosPanel({
  document: doc,
  onReplacePhoto,
  onChangeLogo,
  onGoToPhoto,
  onReplaceEntryPhoto,
  onSetImageFocus,
  photoUrls,
  photosMissing = null,
  onClose,
}: {
  document: RetorikaDocument;
  /** Open the file picker for this image. `Editor` owns the one hidden input the canvas already
   * uses, so this is the same upload path and not a second one. */
  onReplacePhoto: (address: ElementAddress) => void;
  /** Open the picker for the header's logo (ADR 0059), which this panel lists as «Logo»: the same
   * input «Menú» opens, so there is one way a logo comes in. */
  onChangeLogo: () => void;
  /** Open the picker for a ficha's photograph (ADR 0093, sprint 44 día 7): the same input, so there is
   * one way a photograph comes in; the editor keeps which ficha it is for. */
  onReplaceEntryPhoto: (target: EntryPhotoTarget) => void;
  /** Show the page this photograph is on and scroll it into view, so the panel is also a way of
   * finding one — or, for the logo, open «Menú», where its block is. */
  onGoToPhoto: (
    photo: Pick<PhotoEntry, "kind" | "pageId" | "sectionId" | "elementId" | "itemNumber">,
  ) => void;
  /** The point a cropped photograph keeps (ADR 0084), written once a gesture or a run of keys ends. */
  onSetImageFocus: (address: ElementAddress, focus: Focus | undefined) => void;
  /** Object URLs for photographs already uploaded, keyed by the `src` the document carries —
   * the same map the preview needs, for the same reason: a bundle-relative path resolves against
   * the parent page inside a `srcDoc` iframe and 404s. */
  photoUrls: ReadonlyMap<string, string>;
  /**
   * How many of this site's own photographs are not in the account (ADR 0037), or `null` when
   * nothing has been counted — a site with no account, or one whose first reconciliation has not
   * run yet.
   *
   * **This is the panel's half of the one state the indicator cannot explain.** «Guardado en tu
   * cuenta · 1 foto sin subir» says what is wrong and has no room to say what to do about it. The
   * commonest cause is a web saved during sprint 15, when the photographs genuinely stayed in the
   * browser, and the remedy is to upload it again from here — which is the panel this sentence is
   * in.
   */
  photosMissing?: number | null | undefined;
  /** Added on sprint 21 day 4, for the reason `PagesPanel`'s own note gives: below 720 this panel
   * is a sheet over the canvas and the rail is the bar underneath it, unreachable without a close
   * of its own. */
  onClose: () => void;
}) {
  const headingId = useId();
  const photos = listPhotos(doc);
  const counts = countPhotos(doc);
  const missing = counts.empty + counts.sample;
  // The page only tells one photograph from another once there is more than one page. On a
  // single-page site it is the same words under every row, which is noise wearing the costume of
  // information — and the rows are narrow enough that the space is worth more than the repetition.
  const showsPage = doc.pages.length > 1;
  /** Which row's point is open, and where the point is while the hand or the keys move it. */
  const [pointOpen, setPointOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState<Focus | null>(null);
  const held = useRef<{ address: ElementAddress; box: HTMLElement } | null>(null);
  const keysIdle = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (keysIdle.current) clearTimeout(keysIdle.current);
    },
    [],
  );

  /** The point under the hand, held inside the photograph's drawn box. */
  const pointUnder = (event: ReactPointerEvent<HTMLElement>, box: HTMLElement): Focus => {
    const rect = box.getBoundingClientRect();
    return focusAt(
      { x: event.clientX, y: event.clientY },
      { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom },
    );
  };

  return (
    <section aria-labelledby={headingId} className={panelFrame}>
      <PanelHeader
        id={headingId}
        title={es["editor.photos.title"]}
        close={{ label: es["editor.photos.close"], onClick: onClose }}
      />

      {photos.length === 0 ? (
        // Reachable: a cover can be deleted, and nothing else a generated site carries holds an
        // image. A sentence saying what to do, not a disabled control — the shape `PagesPanel`
        // already uses for "you cannot make a page from here".
        <Note>{es["editor.photos.none"]}</Note>
      ) : (
        <>
          {/* The panel's whole argument in one line, and the reason the icon is worth having. */}
          <Note>
            {missing === 0
              ? es["editor.photos.allYours"]
              : es["editor.photos.summary"]
                  .replace("{missing}", String(missing))
                  .replace("{total}", String(counts.total))}
          </Note>

          {/* A different question from the one above. That line counts photographs that are not
              the owner's *yet*; this one counts the owner's own that are not in the account, which
              is what makes a web open elsewhere without them.

              The amber is the one this panel's «Foto de ejemplo» chip already uses, written as an
              exact value because the interface system has `ui-danger` and no `ui-warning`: this is
              a thing to do, not a thing that went wrong. Adding a token would be a decision about
              the whole chrome (ADR 0015) rather than about this sentence. */}
          {photosMissing !== null && photosMissing > 0 ? (
            <Note tone="warn">
              {photosMissing === 1
                ? es["editor.photos.missingFromAccount.one"]
                : es["editor.photos.missingFromAccount.many"].replace(
                    "{count}",
                    String(photosMissing),
                  )}
            </Note>
          ) : null}

          <ul className="flex flex-col gap-1.5">
            {photos.map((photo) => {
              const address = { sectionId: photo.sectionId, elementId: photo.elementId };
              const rowKey = photo.entry
                ? `entry:${photo.entry.collectionId}:${photo.entry.entryId}:${photo.entry.field}`
                : `${photo.sectionId}:${photo.elementId}`;
              // A ficha's row says the ficha's own words and its list (ADR 0093); a card's, its
              // number in its section.
              const where = photo.entry
                ? es["editor.photos.ofEntry"]
                    .replace(
                      "{name}",
                      photo.entryName ??
                        es["editor.photos.whereInList"]
                          .replace("{n}", String(photo.itemNumber ?? 1))
                          .replace("{section}", photo.sectionName),
                    )
                    .replace("{list}", photo.sectionName)
                : photo.itemNumber
                  ? es["editor.photos.whereInList"]
                      .replace("{n}", String(photo.itemNumber))
                      .replace("{section}", photo.sectionName)
                  : photo.sectionName;

              return (
                <li key={rowKey} className={`flex flex-wrap items-center gap-2 p-1.5 ${panelRow}`}>
                  <button
                    type="button"
                    onClick={() => onGoToPhoto(photo)}
                    className="ui-interactive flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-ui-sm p-1 text-left hover:bg-ui-bg"
                  >
                    {/* Decorative here: the row's own words already say which photograph this is,
                        and the document's alt describes the picture rather than its place. */}
                    <img
                      src={photoUrls.get(photo.src) ?? photo.src}
                      alt=""
                      onLoad={arriveSharp}
                      className={`h-10 w-14 shrink-0 rounded-ui-sm border border-ui-border ${
                        // A logo is shown whole, not cropped: its shape is the point of it.
                        photo.kind === "logo" ? "object-contain" : "object-cover"
                      }`}
                    />
                    <span className="flex min-w-0 flex-col">
                      {/* Wrapped rather than truncated: this is the label that says which
                          photograph the row is, and «Foto 1 de Fotos de tra…» is worse than two
                          short lines. The page below it truncates, because it repeats. */}
                      <span className="text-[13px] leading-snug text-ui-ink">{where}</span>
                      {showsPage && (
                        <span className="truncate text-[11px] text-ui-muted">
                          {photo.pageTitle}
                        </span>
                      )}
                    </span>
                  </button>

                  {/* **One line, the state and the verbs stacked at its right** (sprint 42 día 4,
                      backlog 38 §8): the chip used to wrap under the photograph's name on a 320 px
                      panel and push «Cambiar» to a third line, so a row of the list read as three. */}
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <StateChip state={photo.state} />
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          photo.kind === "logo"
                            ? onChangeLogo()
                            : photo.entry
                              ? onReplaceEntryPhoto(photo.entry)
                              : onReplacePhoto(address)
                        }
                        className="ui-interactive shrink-0 cursor-pointer rounded-ui-sm px-2 py-1 text-[12px] font-semibold text-ui-brand-deep hover:bg-ui-brand-surface"
                      >
                        {es["editor.photos.change"]}
                      </button>
                      {photo.crops && (
                        <SmallButton
                          label={es["editor.photos.point"]}
                          name={es["editor.photos.pointLabel"].replace("{where}", where)}
                          expanded={pointOpen === rowKey}
                          onClick={() => {
                            setDraft(null);
                            setPointOpen(pointOpen === rowKey ? null : rowKey);
                          }}
                        />
                      )}
                    </div>
                  </div>
                  {/* **The point that crop keeps, without the design tools** (ADR 0084's close note,
                      sprint 41 — the cut of día 5: on the canvas a photograph is chosen only with the
                      tools on, and a card's photographs are not chosen there at all). The photograph
                      drawn whole, the point over it where its `focus` is: dragged, or moved with the
                      arrows, and written once the hand lets go or the keys stop — one step. */}
                  {photo.crops && pointOpen === rowKey && (
                    <div className="basis-full px-1 pb-1">
                      <Note>{es["editor.photos.pointHelp"]}</Note>
                      <div
                        data-photo-point={photo.elementId}
                        className="relative mt-1.5 touch-none select-none"
                        onPointerDown={(event) => {
                          if (event.button !== 0) return;
                          event.currentTarget.setPointerCapture(event.pointerId);
                          held.current = { address, box: event.currentTarget };
                          setDraft(pointUnder(event, event.currentTarget));
                        }}
                        onPointerMove={(event) => {
                          if (held.current) setDraft(pointUnder(event, held.current.box));
                        }}
                        onPointerUp={(event) => {
                          const done = held.current;
                          held.current = null;
                          if (!done) return;
                          onSetImageFocus(done.address, pointUnder(event, done.box));
                        }}
                        onPointerCancel={() => {
                          held.current = null;
                          setDraft(null);
                        }}
                      >
                        <img
                          src={photoUrls.get(photo.src) ?? photo.src}
                          alt=""
                          draggable={false}
                          className="block h-auto w-full rounded-ui-sm border border-ui-border"
                        />
                        {(() => {
                          const at = draft ?? photo.focus ?? MIDDLE;
                          return (
                            <button
                              type="button"
                              aria-label={es["editor.photo.focus"]}
                              aria-describedby={`${headingId}-${photo.elementId}-said`}
                              className="absolute flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center rounded-full border-2 border-white bg-ui-brand shadow-md"
                              style={{ left: `${at.x}%`, top: `${at.y}%` }}
                              onKeyDown={(event) => {
                                const next = focusKey(at, event);
                                if (!next) return;
                                event.preventDefault();
                                setDraft(next);
                                if (keysIdle.current) clearTimeout(keysIdle.current);
                                keysIdle.current = setTimeout(() => {
                                  keysIdle.current = null;
                                  onSetImageFocus(address, next);
                                }, RUN_IDLE_MS);
                              }}
                            >
                              <span className="h-2 w-2 rounded-full bg-white" />
                            </button>
                          );
                        })()}
                      </div>
                      <p
                        id={`${headingId}-${photo.elementId}-said`}
                        className="mt-1 text-[11px] text-ui-muted"
                      >
                        {es["editor.photo.focusSaid"]
                          .replace("{x}", String((draft ?? photo.focus ?? MIDDLE).x))
                          .replace("{y}", String((draft ?? photo.focus ?? MIDDLE).y))}
                      </p>
                      {photo.focus && (
                        <SmallButton
                          label={es["editor.photos.pointCenter"]}
                          onClick={() => {
                            setDraft(null);
                            onSetImageFocus(address, undefined);
                          }}
                        />
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

/**
 * Three states, three sentences. «Foto de ejemplo» over the grey marker that already reads «Tu
 * foto aquí» would be a label on a label, so the marker gets its own word.
 *
 * Exported since sprint 6 day 5: the pre-download warning lists the same non-`"own"` photographs
 * this panel does, and disambiguating a bank photograph from an unfilled marker in that list is
 * this same chip's job — not a second one built to look like it.
 */
export function StateChip({ state }: { state: PhotoState }) {
  const label = es[`editor.photos.state.${state}` as keyof typeof es];
  const tone =
    state === "own"
      ? "bg-ui-bg text-ui-muted"
      : "bg-ui-warn-surface text-ui-warn-deep font-semibold";
  return <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[11px] ${tone}`}>{label}</span>;
}
