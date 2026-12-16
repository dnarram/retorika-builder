"use client";

import { SHIPPABLE_FAMILIES } from "@retorika/renderer";
import type { Epoch, EpochId, PaletteOrigin, Theme } from "@retorika/schema";
import {
  EPOCHS,
  epochLabel,
  PALETTES,
  type PaletteColors,
  type PaletteLabel,
  withEpoch,
} from "@retorika/tokens";
import tokensEs from "@retorika/tokens/locales/es" with { type: "json" };
import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import { galleryFaceCss } from "../editor/letterGallery.ts";
import { Face, Note, PanelSection, type Previewer, pressBox } from "../editor/panelKit.tsx";
import es from "../locales/es.json" with { type: "json" };
import { stripeOf } from "./StylePanel.tsx";

/**
 * **«Época» in «Estilo»** (ADR 0094, sprint 45 día 9): four cards above the palettes — «Sin época»,
 * Moderna, Clásica and Retro — each with the stripe of the colours it brings, its letter's «Aa» and the
 * mark that is its ornament. Choosing one is **one step** (`setEpoch` in the history): its colours, its
 * letter, its scale and its ornaments together, so one «Deshacer» takes them all back (decision *b1*).
 * «Sin época» takes the ornaments and keeps the colours and the letter, and **says so under the cards**
 * in David's words while the site wears one. Under the mouse a card dresses the canvas before it is
 * pressed (`sheetPreviewer`).
 *
 * **Which card the site wears is the document's `epoch`, and what it says about it is computed**
 * (`epochLabel`, decision *c*): a Clásica whose palette was changed afterwards is still Clásica, and its
 * card says «paleta Mostaza»; one whose letter or scale moved says «con tus cambios». Nothing here stores
 * an answer.
 *
 * The keyboard is the palettes' (sprint 38 día 6): a `radiogroup` of buttons, one Tab stop, the arrows
 * and Home/End move the focus and never choose — a choice is a step of history — and Enter or Space
 * choose. Two to a row.
 */

const NONE = "none";

export interface EpochCard {
  /** An época's id, or «none» for «Sin época». */
  id: EpochId | typeof NONE;
  name: string;
  /** The colours the card stands for: the site's own on the chosen card and on «Sin época». */
  colors: PaletteColors;
  /** The stack its «Aa» is drawn in: the letter it would bring. */
  heading: string;
  selected: boolean;
  /** On the chosen card, what moved since the época was chosen; read as its description. */
  aside?: string;
}

const COLOUR_KEYS = [
  "color.primary",
  "color.secondary",
  "color.accent",
  "color.surface",
  "color.ink",
  "color.muted",
  "color.fill",
  "color.onFill",
] as const;

function coloursOf(theme: Theme): PaletteColors {
  return Object.fromEntries(
    COLOUR_KEYS.flatMap((key) => (theme[key] === undefined ? [] : [[key, theme[key]]])),
  ) as PaletteColors;
}

function nameOf(nameKey: string): string {
  return tokensEs[nameKey as keyof typeof tokensEs] ?? nameKey;
}

/** What the chosen época's card says once its colours, letter or scale are not the época's any more. */
function asideOf(palette: PaletteLabel, epochPaletteId: string): string {
  if (palette.kind === "palette") {
    const name = nameOf(palette.palette.nameKey);
    if (palette.customised)
      return es["editor.style.epochPaletteCustomised"].replace("{palette}", name);
    if (palette.palette.id !== epochPaletteId) {
      return es["editor.style.epochPalette"].replace("{palette}", name);
    }
    return es["editor.style.epochChanged"];
  }
  if (palette.kind === "logo") return es["editor.style.epochLogo"];
  if (palette.kind === "own") return es["editor.style.epochOwn"];
  return es["editor.style.epochChanged"];
}

/**
 * The four cards, computed from the document: «Sin época» first, then the three in the order David chose
 * them. The chosen card shows the colours the site wears; the others show what they would bring.
 */
export function epochCards(
  theme: Theme,
  epoch: Epoch | undefined,
  origin: PaletteOrigin | undefined,
): EpochCard[] {
  const label = epochLabel(epoch, theme, origin);
  const worn = coloursOf(theme);
  return [
    {
      id: NONE,
      name: es["editor.style.noEpoch"],
      colors: worn,
      heading: theme["font.heading"],
      selected: epoch === undefined,
    },
    ...EPOCHS.map((definition) => {
      const selected = epoch?.id === definition.id;
      const brought = withEpoch(theme, definition.id);
      const palette = PALETTES.find((candidate) => candidate.id === definition.paletteId);
      if (!palette) throw new Error(`epochCards: no palette "${definition.paletteId}"`);
      const aside =
        selected && label.kind === "epoch" && !label.intact
          ? asideOf(label.palette, definition.paletteId)
          : undefined;
      return {
        id: definition.id,
        name: nameOf(definition.nameKey),
        colors: selected ? worn : (palette.colors as PaletteColors),
        heading: selected ? theme["font.heading"] : brought["font.heading"],
        selected,
        ...(aside ? { aside } : {}),
      };
    }),
  ];
}

/** The shipped family a stack begins with, if any — whose face the «Aa» needs declared here. */
function shippedFamily(stack: string): string | undefined {
  const first = stack.split(",")[0]?.replace(/['"]/g, "").trim();
  return SHIPPABLE_FAMILIES.some((row) => row.family === first) ? first : undefined;
}

/** Each época's mark: its ornament in miniature, in the colour it would draw it — never a word. */
function Mark({ id, colors }: { id: EpochCard["id"]; colors: PaletteColors }) {
  const accent = colors["color.accent"];
  if (id === "moderna") {
    return <span aria-hidden="true" className="h-[2px] w-4" style={{ background: accent }} />;
  }
  if (id === "clasica") {
    return <span aria-hidden="true" className="h-px w-6" style={{ background: accent }} />;
  }
  if (id === "retro") {
    return (
      <span aria-hidden="true" className="w-6" style={{ borderTop: `3px dotted ${accent}` }} />
    );
  }
  return null;
}

export function EpochSection({
  theme,
  epoch,
  origin,
  previewer,
  onPick,
}: {
  theme: Theme;
  epoch: Epoch | undefined;
  origin: PaletteOrigin | undefined;
  previewer: Previewer<EpochId | null> | undefined;
  onPick: (epoch: EpochId | null) => void;
}) {
  const cards = epochCards(theme, epoch, origin);
  const grid = useRef<HTMLDivElement>(null);
  const [holderId, setHolderId] = useState<string | null>(null);
  const selectedId = cards.find((card) => card.selected)?.id ?? NONE;
  const holder = holderId ?? selectedId;
  const families = [...new Set(cards.flatMap((card) => shippedFamily(card.heading) ?? []))].sort();

  const press = (card: EpochCard) => {
    if (card.selected) {
      // Nothing to write: the época the site already wears. No patch comes, so the preview goes here.
      previewer?.end("restore");
      return;
    }
    previewer?.end("keep");
    onPick(card.id === NONE ? null : card.id);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const buttons = Array.from(
      grid.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]') ?? [],
    );
    const at = buttons.indexOf(
      event.currentTarget.ownerDocument.activeElement as HTMLButtonElement,
    );
    if (at < 0) return;
    const steps: Record<string, number> = {
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowDown: 2,
      ArrowUp: -2,
    };
    const step = steps[event.key];
    const to =
      step !== undefined
        ? Math.min(Math.max(at + step, 0), buttons.length - 1)
        : event.key === "Home"
          ? 0
          : event.key === "End"
            ? buttons.length - 1
            : undefined;
    if (to === undefined) return;
    event.preventDefault();
    buttons[to]?.focus();
  };

  return (
    <PanelSection legend={es["editor.style.epoch"]}>
      <Note className="mb-1">{es["editor.style.epochHelp"]}</Note>
      {/* The faces of the letters the cards' «Aa» are drawn in, and only those. */}
      {families.length > 0 ? <style>{galleryFaceCss(families)}</style> : null}
      <div
        ref={grid}
        role="radiogroup"
        aria-label={es["editor.style.epochs"]}
        onKeyDown={onKeyDown}
        className="grid grid-cols-2 gap-2"
      >
        {cards.map((card) => (
          <EpochCardButton
            key={card.id}
            card={card}
            holder={card.id === holder}
            onPress={() => press(card)}
            onFocus={() => setHolderId(card.id)}
            onHover={
              previewer && !card.selected
                ? (on) => {
                    if (on) previewer.show(card.id === NONE ? null : card.id);
                    else previewer.end("restore");
                  }
                : undefined
            }
          />
        ))}
      </div>
      {epoch !== undefined ? <Note>{es["editor.style.noEpochNote"]}</Note> : null}
    </PanelSection>
  );
}

function EpochCardButton({
  card,
  holder,
  onPress,
  onFocus,
  onHover,
}: {
  card: EpochCard;
  holder: boolean;
  onPress: () => void;
  onFocus: () => void;
  onHover: ((on: boolean) => void) | undefined;
}) {
  const previewing = useRef(false);
  return (
    // biome-ignore lint/a11y/useSemanticElements: the palettes' pattern (sprint 38 día 6): in a native radio group every arrow chooses, and here a choice is a step of history
    <button
      type="button"
      role="radio"
      aria-checked={card.selected}
      tabIndex={holder ? 0 : -1}
      aria-label={card.aside ? `${card.name}, ${card.aside}` : card.name}
      data-epoch={card.id}
      onClick={onPress}
      onFocus={onFocus}
      {...(onHover
        ? {
            // A move, not an entry — the palettes' rule (sprint 38 día 7): a card that arrives under a
            // still mouse has not been pointed at.
            onPointerMove: (event: PointerEvent) => {
              if (event.pointerType !== "mouse" || previewing.current) return;
              previewing.current = true;
              onHover(true);
            },
            onPointerLeave: (event: PointerEvent) => {
              if (event.pointerType !== "mouse" || !previewing.current) return;
              previewing.current = false;
              onHover(false);
            },
          }
        : {})}
      className={pressBox}
    >
      <Face chosen={card.selected} className="flex min-h-[84px] flex-col items-stretch gap-2 p-3">
        <span
          aria-hidden="true"
          className="flex h-4 overflow-hidden rounded-ui-sm border border-black/10"
        >
          {stripeOf(card.colors).map((colour, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the stripe never reorders, so a block's place is its identity
            <span key={index} className="flex-1" style={{ background: colour }} />
          ))}
        </span>
        <span className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="text-[20px] leading-none text-ui-ink"
            style={{ fontFamily: card.heading }}
          >
            {es["editor.style.specimen"]}
          </span>
          <span className="flex-1 text-[13px] font-semibold leading-tight text-ui-ink">
            {card.name}
          </span>
          <Mark id={card.id} colors={card.colors} />
        </span>
        {card.aside ? (
          // In the name already, written out as the palettes write «personalizada».
          <span aria-hidden="true" className="text-[11px] leading-tight text-ui-muted">
            {card.aside}
          </span>
        ) : null}
      </Face>
    </button>
  );
}
