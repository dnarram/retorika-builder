import { type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from "react";
import { RUN_IDLE_MS } from "../editor/arrowRun.ts";
import { type Focus, focusAt, focusKey, MIDDLE } from "../editor/focalPoint.ts";
import { Note, SmallButton } from "../editor/panelKit.tsx";
import es from "../locales/es.json" with { type: "json" };

/**
 * **The point a cropped photograph keeps** (ADR 0084's close note, sprint 41; lifted out of «Fotos» on
 * sprint 44 día 8 so «Listas» draws the same control for a ficha's photograph — one control, two doors).
 * The photograph drawn whole, the point over it where its `focus` is: dragged, or moved with the arrows,
 * and written once the hand lets go or the keys stop — one step. «Al centro» when a point is set.
 *
 * `id` names this control's sentence, so two open at once never share one; `photo` is what
 * `data-photo-point` says — the element's id in «Fotos», `<entry>:<field>` for a ficha — which the walks
 * read to find the photograph the point moves.
 */
export function FocusPicker({
  id,
  photo,
  src,
  focus,
  onCommit,
}: {
  id: string;
  photo: string;
  /** The URL to draw the photograph from: the object URL of the bytes this browser holds. */
  src: string;
  focus: Focus | undefined;
  onCommit: (focus: Focus | undefined) => void;
}) {
  const [draft, setDraft] = useState<Focus | null>(null);
  const held = useRef<HTMLElement | null>(null);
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
  const at = draft ?? focus ?? MIDDLE;
  const saidId = `${id}-said`;

  return (
    <div className="basis-full px-1 pb-1">
      <Note>{es["editor.photos.pointHelp"]}</Note>
      <div
        data-photo-point={photo}
        className="relative mt-1.5 touch-none select-none"
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          held.current = event.currentTarget;
          setDraft(pointUnder(event, event.currentTarget));
        }}
        onPointerMove={(event) => {
          if (held.current) setDraft(pointUnder(event, held.current));
        }}
        onPointerUp={(event) => {
          const box = held.current;
          held.current = null;
          if (!box) return;
          onCommit(pointUnder(event, box));
        }}
        onPointerCancel={() => {
          held.current = null;
          setDraft(null);
        }}
      >
        {/* biome-ignore lint/performance/noImgElement: an object URL from memory, drawn whole */}
        <img
          src={src}
          alt=""
          draggable={false}
          className="block h-auto w-full rounded-ui-sm border border-ui-border"
        />
        <button
          type="button"
          aria-label={es["editor.photo.focus"]}
          aria-describedby={saidId}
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
              onCommit(next);
            }, RUN_IDLE_MS);
          }}
        >
          <span className="h-2 w-2 rounded-full bg-white" />
        </button>
      </div>
      <p id={saidId} className="mt-1 text-[11px] text-ui-muted">
        {es["editor.photo.focusSaid"].replace("{x}", String(at.x)).replace("{y}", String(at.y))}
      </p>
      {focus && (
        <SmallButton
          label={es["editor.photos.pointCenter"]}
          onClick={() => {
            setDraft(null);
            onCommit(undefined);
          }}
        />
      )}
    </div>
  );
}
