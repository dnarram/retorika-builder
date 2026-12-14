import { useId } from "react";

/**
 * **The editor's icons, one family** (ADR 0092, sprint 43 día 8): direction D, «Del logotipo», chosen
 * by David in writing on 3 December 2026 — small objects painted like the blocks of the Retorika
 * Builder mark. Each block is a gradient in one of the logo's three colours (sky, blue, rose) or the
 * deep blue of the hammer's trunk (navy, for what holds), a 1.2 px rim in that colour's own shade, and
 * a white shine along its top. No shadow: the mark has none, and on the proposals page its halo was the
 * worst-contrasted edge.
 *
 * **One drawing per meaning, one meaning per drawing** — `icons.test.ts` holds it: no two names share
 * a body, and «Diseño» (the hammer) and «A mano» (a grid with one block moved) are different.
 *
 * **One source for both sides.** `<Icon>` draws a name in the application's React chrome; `iconString`
 * writes the same drawing as markup for the chrome the editor injects into the canvas's frame (the
 * section's verbs). Either way **every instance carries its own gradients under ids of its own**: an
 * icon that pointed at gradients defined once elsewhere stops painting the moment that other `<svg>` is
 * `display: none` — a rail item hidden on a phone, a panel folded — which is how a shared sprite fails.
 *
 * **The signs are the family's strokes** (sprint 43 día 9): the close cross, the tick, the chevron, the
 * arrowhead, Undo and Redo, «Mover barra», the plus, the pencil — what is said rather than shown. A sign
 * is not an object, and a gradient at 11 px is a blur, so a sign is one stroke in `currentColor` (the
 * place says its tone: the save's green, a box's white, the badge's amber) with round ends, its width
 * set by its size alone (`signStroke`). `<Sign>` and `signString` draw them as `<Icon>` and
 * `iconString` draw the objects.
 */

/** A block's paint: the gradient's two stops and the rim, the colour's own shade. Measured on día 3:
 * every rim clears 3:1 on white, on the hover grey and on the chosen tint (`icons.test.ts`). */
export const ICON_TONES = {
  sky: { from: "#04c8fc", to: "#1e82fe", rim: "#0a74d8" },
  blue: { from: "#167dfc", to: "#388bfb", rim: "#0e5fd6" },
  rose: { from: "#ed2c68", to: "#f21a57", rim: "#c4164a" },
  navy: { from: "#1b4fd1", to: "#0b2f8f", rim: "#082468" },
} as const;
type Tone = keyof typeof ICON_TONES;

/** The rim's width, in the 24-unit grid. 0.8 painted no solid pixel at 26 px (measured on día 3). */
export const ICON_RIM = 1.2;

/** A block's fill and rim. */
const b = (tone: Tone, rim = ICON_RIM) =>
  `fill="%${tone}%" stroke="${ICON_TONES[tone].rim}" stroke-width="${rim}" stroke-linejoin="round"`;
/** The shine along a block's top. */
const shine = (x: number, y: number, w: number, h: number, rx = 1.4) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="%shine%"/>`;
/** A line of text on a block, as the logo would draw one: white, a little open. */
const line = (x1: number, y: number, x2: number, width = 1.4) =>
  `<path d="M${x1} ${y}H${x2}" stroke="#fff" stroke-opacity="0.85" stroke-width="${width}" stroke-linecap="round"/>`;

/**
 * Every pictogram, as the inside of an `<svg viewBox="0 0 24 24">`, with `%tone%` and `%shine%` where
 * a gradient goes. The rail's eight, «Herramientas», the two devices, and the section's ten verbs.
 */
const BODIES = {
  // ── The rail ──────────────────────────────────────────────────────────────────────────────
  /** The logo's own stack: sky above, blue below left, rose below right. */
  sections: [
    `<rect x="2" y="13" width="10" height="8" rx="2.4" ${b("blue")}/>`,
    `<rect x="14" y="13" width="8" height="8" rx="2.4" ${b("rose")}/>`,
    `<rect x="6.5" y="3" width="10" height="8" rx="2.4" ${b("sky")}/>`,
    shine(3, 14, 8, 3.5, 1.6),
    shine(15, 14, 6, 3.5, 1.6),
    shine(7.5, 4, 8, 3.5, 1.6),
  ].join(""),
  /** Three swatches fanned from one pivot: the colours, and the letter with them. */
  style: [
    `<rect x="9" y="4" width="6" height="15" rx="2" transform="rotate(-24 12 19)" ${b("sky")}/>`,
    `<rect x="9" y="4" width="6" height="15" rx="2" transform="rotate(24 12 19)" ${b("rose")}/>`,
    `<rect x="9" y="3" width="6" height="16" rx="2" ${b("blue")}/>`,
    shine(10, 4, 4, 4, 1.3),
    `<circle cx="12" cy="16" r="1.3" fill="#fff" fill-opacity="0.9"/>`,
  ].join(""),
  /** Two sheets: the one behind in blue, the one in front in sky with its lines. */
  pages: [
    `<rect x="8" y="2.5" width="13" height="16" rx="2.2" ${b("blue")}/>`,
    `<rect x="3" y="5.5" width="13" height="16" rx="2.2" ${b("sky")}/>`,
    shine(4, 6.5, 11, 3.6, 1.4),
    line(6, 13, 13),
    line(6, 16.5, 11),
  ].join(""),
  /** A deep-blue frame, a sky inside it, a mountain and a rose sun. */
  photos: [
    `<rect x="2" y="3" width="20" height="18" rx="3" ${b("navy")}/>`,
    `<rect x="4.5" y="5.5" width="15" height="13" rx="1.8" fill="%sky%"/>`,
    `<path d="M4.5 18.5 L10.5 11.5 L14 15 L16.5 12.5 L19.5 16 V17.2 A1.3 1.3 0 0 1 18.2 18.5 Z" fill="#0b3fa8"/>`,
    `<circle cx="15.5" cy="9" r="1.9" ${b("rose", 1)}/>`,
    shine(5, 6, 14, 4),
  ].join(""),
  /** The mark's hammer: the head in the blue of the «R»'s hammer, the handle in the deep blue. */
  design: [
    `<path d="M14.5 3.2 L21 9.7 L18.6 12.1 L17.3 10.8 L15 13.1 L10.9 9 L13.2 6.7 L12 5.5 Z" ${b("blue")}/>`,
    `<path d="M10.3 11.4 L13.2 14.3 L6.2 21.3 A1.6 1.6 0 0 1 3.9 21.3 L3.3 20.7 A1.6 1.6 0 0 1 3.3 18.4 Z" ${b("navy")}/>`,
    `<path d="M14.5 4.6 L19.2 9.3 L17.6 10.2 L13.4 6 Z" fill="%shine%"/>`,
  ].join(""),
  /** The bar in deep blue, a block of each colour under it, the page's body in blue. */
  menu: [
    `<rect x="2" y="3" width="20" height="6.5" rx="2.2" ${b("navy")}/>`,
    `<rect x="2" y="11.5" width="5.2" height="4.4" rx="1.4" ${b("sky", 1.1)}/>`,
    `<rect x="9.4" y="11.5" width="5.2" height="4.4" rx="1.4" ${b("blue", 1.1)}/>`,
    `<rect x="16.8" y="11.5" width="5.2" height="4.4" rx="1.4" ${b("rose", 1.1)}/>`,
    `<rect x="2" y="17.9" width="20" height="3.6" rx="1.5" ${b("blue", 1.1)}/>`,
    shine(3, 4, 18, 2.8, 1.2),
  ].join(""),
  /** A sky block and a rose arrow leaving it, up and to the right. */
  share: [
    `<rect x="2.5" y="8.5" width="13" height="13" rx="2.6" ${b("sky")}/>`,
    shine(3.5, 9.5, 11, 3.6),
    `<path d="M13 2.5 H21.5 V11 L18.6 8.1 L13.3 13.4 L10.6 10.7 L15.9 5.4 Z" ${b("rose")}/>`,
  ].join(""),
  /** Three entries of a list: a block of each colour and its line in deep blue. */
  collections: [
    `<rect x="2.5" y="3" width="5" height="5" rx="1.4" ${b("rose", 1.1)}/>`,
    `<rect x="10" y="3.5" width="11.5" height="4" rx="1.6" ${b("navy", 1.1)}/>`,
    `<rect x="2.5" y="9.5" width="5" height="5" rx="1.4" ${b("sky", 1.1)}/>`,
    `<rect x="10" y="10" width="11.5" height="4" rx="1.6" ${b("navy", 1.1)}/>`,
    `<rect x="2.5" y="16" width="5" height="5" rx="1.4" ${b("blue", 1.1)}/>`,
    `<rect x="10" y="16.5" width="11.5" height="4" rx="1.6" ${b("navy", 1.1)}/>`,
  ].join(""),
  /** «Herramientas», the radial menu's way back to its tools: the toolbox they are kept in. */
  tools: [
    `<path d="M8.5 9 V6.6 A1.6 1.6 0 0 1 10.1 5 H13.9 A1.6 1.6 0 0 1 15.5 6.6 V9" fill="none" stroke="${ICON_TONES.sky.rim}" stroke-width="2.2" stroke-linecap="round"/>`,
    `<rect x="2" y="8.5" width="20" height="12.5" rx="2.6" ${b("navy")}/>`,
    shine(3, 9.5, 18, 3.4),
    `<rect x="10" y="12.6" width="4" height="3.6" rx="1" ${b("rose", 1)}/>`,
  ].join(""),
  /** A deep-blue screen with a sky in it, on its stand. */
  desktop: [
    `<rect x="2" y="3" width="20" height="14" rx="2.4" ${b("navy")}/>`,
    `<rect x="4.3" y="5.3" width="15.4" height="9.4" rx="1.3" fill="%sky%"/>`,
    shine(4.8, 5.8, 14.4, 3.2, 1.1),
    `<rect x="10.5" y="17" width="3" height="2.6" fill="${ICON_TONES.navy.rim}"/>`,
    `<rect x="7" y="19.3" width="10" height="2.2" rx="1.1" ${b("navy", 1)}/>`,
  ].join(""),
  /** A deep-blue phone with a sky screen and a rose button. */
  phone: [
    `<rect x="6" y="2" width="12" height="20" rx="3" ${b("navy")}/>`,
    `<rect x="8" y="4.5" width="8" height="12.5" rx="1.2" fill="%sky%"/>`,
    shine(8.5, 5, 7, 3, 1),
    `<circle cx="12" cy="19.4" r="1.1" fill="%rose%"/>`,
  ].join(""),

  // ── The section's verbs ───────────────────────────────────────────────────────────────────
  /** The section's handle: six small deep-blue blocks, two by three — what changes an order. */
  moveSection: [
    ...[6.6, 13].flatMap((x) =>
      [3.2, 9.6, 16].map(
        (y) => `<rect x="${x}" y="${y}" width="4.4" height="4.4" rx="1.3" ${b("navy", 1)}/>`,
      ),
    ),
  ].join(""),
  /** A sky arrow rising from a deep-blue base. */
  up: [
    `<rect x="3" y="17.5" width="18" height="4" rx="1.6" ${b("navy")}/>`,
    `<path d="M12 1.8 L18.6 8.4 H14.5 V15.5 H9.5 V8.4 H5.4 Z" ${b("sky")}/>`,
    `<path d="M12 3.2 L16.4 7.6 H7.6 Z" fill="%shine%"/>`,
  ].join(""),
  /** A sky arrow coming down onto the same base. */
  down: [
    `<rect x="3" y="17.5" width="18" height="4" rx="1.6" ${b("navy")}/>`,
    `<path d="M12 15.8 L18.6 9.2 H14.5 V2 H9.5 V9.2 H5.4 Z" ${b("sky")}/>`,
    shine(10.3, 2.8, 3.4, 4.2, 1),
  ].join(""),
  /** «Aspecto»: a section's arrangement — one tall block beside two. */
  look: [
    `<rect x="2.5" y="3" width="10.5" height="18" rx="2.4" ${b("sky")}/>`,
    `<rect x="15" y="3" width="6.5" height="8" rx="2" ${b("blue")}/>`,
    `<rect x="15" y="13" width="6.5" height="8" rx="2" ${b("rose")}/>`,
    shine(3.5, 4, 8.5, 4),
    shine(16, 4, 4.5, 3, 1.2),
    shine(16, 14, 4.5, 3, 1.2),
  ].join(""),
  /** «A mano»: four blocks on their grid, and the rose one taken off it by hand. */
  byHand: [
    `<rect x="2.5" y="2.5" width="8.5" height="8.5" rx="2" ${b("sky")}/>`,
    `<rect x="13" y="2.5" width="8.5" height="8.5" rx="2" ${b("blue")}/>`,
    `<rect x="2.5" y="13" width="8.5" height="8.5" rx="2" ${b("navy")}/>`,
    `<rect x="14.2" y="11.6" width="8.5" height="8.5" rx="2" transform="rotate(14 18.45 15.85)" ${b("rose")}/>`,
    shine(3.5, 3.5, 6.5, 3, 1.2),
    shine(14, 3.5, 6.5, 3, 1.2),
  ].join(""),
  /** Two blocks, the copy in front. */
  duplicate: [
    `<rect x="8.5" y="8.5" width="13" height="13" rx="2.6" ${b("blue")}/>`,
    `<rect x="2.5" y="2.5" width="13" height="13" rx="2.6" ${b("sky")}/>`,
    shine(3.5, 3.5, 11, 4),
  ].join(""),
  /** «A página»: a rose arrow going into a sheet. */
  toPage: [
    `<rect x="8.5" y="2.5" width="13" height="19" rx="2.4" ${b("sky")}/>`,
    shine(9.5, 3.5, 11, 4),
    line(14, 12.5, 18.5),
    line(14, 16, 18.5),
    `<path d="M2 10 H7.5 V7 L13 12 L7.5 17 V14 H2 Z" ${b("rose")}/>`,
  ].join(""),
  /** «Campos»: two fields to write in, each with its words. */
  fields: [
    `<rect x="2.5" y="3.5" width="19" height="7" rx="2.2" ${b("sky")}/>`,
    `<rect x="2.5" y="13.5" width="19" height="7" rx="2.2" ${b("blue")}/>`,
    line(5.5, 7, 13),
    line(5.5, 17, 11),
    `<rect x="16" y="15" width="1.8" height="4" rx="0.6" fill="%rose%"/>`,
  ].join(""),
  /** «Fondo»: the frame, and a sky with a motif of small diamonds on it. */
  background: [
    `<rect x="2" y="3" width="20" height="18" rx="3" ${b("navy")}/>`,
    `<rect x="4.5" y="5.5" width="15" height="13" rx="1.8" fill="%sky%"/>`,
    ...[
      [8.5, 9.5, "rose"],
      [15.5, 9.5, "blue"],
      [12, 14.5, "rose"],
    ].map(
      ([x, y, tone]) =>
        `<rect x="${Number(x) - 1.9}" y="${Number(y) - 1.9}" width="3.8" height="3.8" rx="0.7" transform="rotate(45 ${x} ${y})" fill="%${tone}%"/>`,
    ),
    shine(5, 6, 14, 3, 1.2),
  ].join(""),
  /** A rose bin with its lid and handle in deep blue. */
  delete: [
    `<path d="M5 8.5 H19 L17.6 20 A1.8 1.8 0 0 1 15.8 21.5 H8.2 A1.8 1.8 0 0 1 6.4 20 Z" ${b("rose")}/>`,
    `<rect x="3" y="4.5" width="18" height="3.6" rx="1.4" ${b("navy")}/>`,
    `<rect x="9.5" y="2.4" width="5" height="2.6" rx="1" ${b("navy", 1)}/>`,
    shine(6.3, 9.6, 11.4, 2.8, 1.2),
    `<path d="M9.6 11 V18.5 M14.4 11 V18.5" stroke="#fff" stroke-opacity="0.55" stroke-width="1" stroke-linecap="round"/>`,
  ].join(""),
} as const;

export type IconName = keyof typeof BODIES;
export const ICON_NAMES = Object.keys(BODIES) as IconName[];

/** The body of a name, as written in the table above — before any id is put in. For the tests. */
export function iconBody(name: IconName): string {
  return BODIES[name];
}

const GRADIENT_KEYS = ["sky", "blue", "rose", "navy", "shine"] as const;

/** The gradients a body uses, under ids that start with `uid`, and the body pointed at them. */
function painted(name: IconName, uid: string): string {
  const body = BODIES[name];
  const used = GRADIENT_KEYS.filter((key) => body.includes(`%${key}%`));
  const defs = used.map((key) =>
    key === "shine"
      ? `<linearGradient id="${uid}-shine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`
      : `<linearGradient id="${uid}-${key}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${ICON_TONES[key].from}"/><stop offset="1" stop-color="${ICON_TONES[key].to}"/></linearGradient>`,
  );
  const pointed = used.reduce(
    (markup, key) => markup.replaceAll(`%${key}%`, `url(#${uid}-${key})`),
    body,
  );
  return `<defs>${defs.join("")}</defs>${pointed}`;
}

let written = 0;

/**
 * A pictogram as markup, for the chrome the editor writes into the canvas's frame. `size` is whatever
 * the caller's attribute string says — `screenIcon(VERB_SCALE.icon)` for a verb, so it stays the
 * same size on screen at any zoom (ADR 0053). Each call takes ids of its own.
 */
export function iconString(name: IconName, sizeAttributes: string): string {
  written += 1;
  return `<svg ${sizeAttributes} viewBox="0 0 24 24" aria-hidden="true" focusable="false">${painted(name, `rbi${written}`)}</svg>`;
}

/** A pictogram in the application's own chrome, `size` px square unless a class says otherwise. */
export function Icon({
  name,
  size,
  className,
}: {
  name: IconName;
  size: number;
  className?: string | undefined;
}) {
  const uid = `rbi${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={className}
      data-icon={name}
      // Markup this module writes from its own table, never anything a person typed.
      // biome-ignore lint/security/noDangerouslySetInnerHtml: the table above is the only source
      dangerouslySetInnerHTML={{ __html: painted(name, uid) }}
    />
  );
}

// ── The signs ───────────────────────────────────────────────────────────────────────────────

/** Six dots, two by three: what changes an order — a section's row in «Páginas», a card. Filled. */
const DOTS = [5, 12, 19]
  .flatMap((y) =>
    [9, 15].map((x) => `<circle cx="${x}" cy="${y}" r="1.8" fill="currentColor" stroke="none"/>`),
  )
  .join("");
/** The frame of the tools' switch: a panel and the line where the rail stands. */
const PANEL = `<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>`;

const SIGN_BODIES = {
  close: `<path d="M6 6l12 12M18 6L6 18"/>`,
  tick: `<path d="M20 6L9 17l-5-5"/>`,
  /** Pointing to the end of the line; `rotate` turns it to the start or down. */
  chevron: `<path d="M9 6l6 6-6 6"/>`,
  /** An arrow up; `rotate` 180 turns it down — one head for «antes» and «después». */
  arrow: `<path d="M12 19V5M5 12l7-7 7 7"/>`,
  undo: `<path d="M3 8h11a5 5 0 0 1 0 10H8"/><path d="M7 4L3 8l4 4"/>`,
  redo: `<path d="M21 8H10a5 5 0 0 0 0 10h6"/><path d="M17 4l4 4-4 4"/>`,
  /** «Mover barra» (sprint 42 día 3, decision f): the bar goes to a corner, in any direction. */
  moveBar: `<path d="M12 3v18M3 12h18"/><path d="M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>`,
  /** What changes an order, as opposed to what moves a bar. */
  order: DOTS,
  plus: `<path d="M12 5v14M5 12h14"/>`,
  /** «Poner foto» on a card (sprint 44 día 9): a frame, the sun and a hill. */
  picture: `<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="M21 16l-5-5-9 8"/>`,
  /** «Diseñada a mano». */
  pencil: `<path d="M3 21l4-1 11-11-3-3L4 17l-1 4z"/>`,
  /** «Ocultar las herramientas»: the rail's side, an arrow into it. */
  toolsHide: `${PANEL}<path d="M18 12h-5M15 9.5l-2 2.5 2 2.5"/>`,
  /** «Mostrar las herramientas»: the same panel, the arrow out of the rail's side. */
  toolsShow: `${PANEL}<path d="M13 12h5M16 9.5l2 2.5-2 2.5"/>`,
  search: `<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/>`,
  info: `<circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><path d="M12 8h.01"/>`,
  alert: `<circle cx="12" cy="12" r="9"/><path d="M12 8v5"/><path d="M12 16h.01"/>`,
} as const;

export type SignName = keyof typeof SIGN_BODIES;
export const SIGN_NAMES = Object.keys(SIGN_BODIES) as SignName[];

/** The body of a sign, as written in the table. For the tests. */
export function signBody(name: SignName): string {
  return SIGN_BODIES[name];
}

/**
 * **A sign's width, by its size alone**: 2.2 of the 24 grid from 14 px up, 2.6 at 13 and under — at 11 px
 * a thinner stroke painted no solid pixel (measured on día 3), which is why the line's chrome kept 2.6.
 */
export function signStroke(px: number): number {
  return px <= 13 ? 2.6 : 2.2;
}

function signInner(name: SignName, rotate: number, draw: boolean): string {
  const body = draw
    ? SIGN_BODIES[name].replaceAll("<path ", '<path class="ui-draw" pathLength="1" ')
    : SIGN_BODIES[name];
  return rotate === 0 ? body : `<g transform="rotate(${rotate} 12 12)">${body}</g>`;
}

/** A sign as markup, for the chrome the editor writes into the canvas's frame: `px` is its size on
 * screen, which sets its width; `sizeAttributes` how it is written there (`screenIcon(px)`). */
export function signString(
  name: SignName,
  px: number,
  sizeAttributes: string,
  rotate = 0,
  /** A tone named outright, for chrome that sits in a client's page and would otherwise inherit its
   * text colour; most callers set it on the button instead. */
  color?: string,
): string {
  const tone = color === undefined ? "" : ` style="color: ${color}"`;
  return `<svg ${sizeAttributes}${tone} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${signStroke(px)}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" data-sign="${name}">${signInner(name, rotate, false)}</svg>`;
}

/** A sign in the application's own chrome. `draw` traces its strokes once as it arrives (`ui-draw`). */
export function Sign({
  name,
  size,
  className,
  rotate = 0,
  draw = false,
  color,
  marked = false,
}: {
  name: SignName;
  size: number;
  className?: string | undefined;
  rotate?: number;
  draw?: boolean;
  /** A tone the place names outright, where no class carries one (the questionnaire's). */
  color?: string | undefined;
  /** `data-tick`, which the «Menú» panel's boxes are counted by (`tickAndNote.test.ts`). */
  marked?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={signStroke(size)}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
      data-sign={name}
      data-tick={marked ? "" : undefined}
      style={color === undefined ? undefined : { color, flexShrink: 0 }}
      // Markup this module writes from its own table, never anything a person typed.
      // biome-ignore lint/security/noDangerouslySetInnerHtml: the table above is the only source
      dangerouslySetInnerHTML={{ __html: signInner(name, rotate, draw) }}
    />
  );
}
