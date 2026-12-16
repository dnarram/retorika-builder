import { cardHole, entryPageSection, presetFor, teaserSection } from "@retorika/catalog";
import catalogEs from "@retorika/catalog/locales/es" with { type: "json" };
import type {
  Background,
  BackgroundScope,
  ElementAddress,
  EntryField,
  EpochId,
  Header,
  HeaderAction,
  ImageValue,
  ItemAddress,
  ListItem,
  Mark,
  MarkRange,
  MarkRun,
  MenuLabelTarget,
  MobilePatchEdit,
  OwnFont,
  PaletteOrigin,
  PlacementEdit,
  RetorikaDocument,
  Section,
  SiteFile,
  SlotAddress,
  SlotFill,
  StyleProperty,
  StyleValue,
  SurplusDecision,
  Theme,
} from "@retorika/schema";
import {
  addCollection as addCollectionToDoc,
  addEntryPage as addEntryPageToDoc,
  addEntry as addEntryToDoc,
  addFile,
  addItem as addItemToDoc,
  addOwnFont as addOwnFontToDoc,
  applyMark as applyMarkInDoc,
  bindList as bindListInDoc,
  bringToFront as bringToFrontInDoc,
  clearEpoch as clearEpochInDoc,
  clearMobileOrder as clearMobileOrderInDoc,
  clearMobilePatches as clearMobilePatchesInDoc,
  clearSlot as clearSlotInDoc,
  collectionFromList as collectionFromListInDoc,
  deleteCollection as deleteCollectionFromDoc,
  deletePage as deletePageFromDoc,
  deleteSection as deleteSectionFromDoc,
  duplicateSection as duplicateSectionFromDoc,
  escalateSection as escalateSectionInDoc,
  fillSlot as fillSlotInDoc,
  findSection,
  fixDestinations as fixDestinationsInDoc,
  flattenElements,
  hideLinks,
  insertSection as insertSectionIntoDoc,
  type MeasuredBox,
  marksFor,
  mintCollectionId,
  mintSectionId,
  moveEntry as moveEntryInDoc,
  moveItem as moveItemInDoc,
  movePage as movePageInDoc,
  moveSection as moveSectionFromDoc,
  moveSectionToPage as moveSectionToPageInDoc,
  moveUpOnMobile as moveUpOnMobileInDoc,
  pageToSection as pageToSectionInDoc,
  parseDocument,
  putEntryPhoto as putEntryPhotoInDoc,
  removeEntry as removeEntryFromDoc,
  removeEntryPhoto as removeEntryPhotoInDoc,
  removeItem as removeItemFromDoc,
  removeMark as removeMarkInDoc,
  removeOwnFont as removeOwnFontFromDoc,
  renameCollection as renameCollectionInDoc,
  renamePage as renamePageInDoc,
  revertSection as revertSectionInDoc,
  sectionToPage as sectionToPageInDoc,
  sendToBack as sendToBackInDoc,
  setBackground as setBackgroundInDoc,
  setElementImageSrc,
  setElementStyle as setElementStyleInDoc,
  setElementText,
  setEntryField as setEntryFieldInDoc,
  setEntryPhotoFocus as setEntryPhotoFocusInDoc,
  setEpoch as setEpochInDoc,
  setHeaderAction as setHeaderActionInDoc,
  setHeader as setHeaderInDoc,
  setImageFocus as setImageFocusInDoc,
  setMenuLabel as setMenuLabelInDoc,
  setMobilePatch as setMobilePatchInDoc,
  setPageInMenu as setPageInMenuInDoc,
  setPhotoShape as setPhotoShapeInDoc,
  setPlacement as setPlacementInDoc,
  setSectionInMenu as setSectionInMenuInDoc,
  setTheme as setThemeInDoc,
  setVariant as setVariantInDoc,
  unbindList as unbindListInDoc,
} from "@retorika/schema";
import type { FontKey } from "@retorika/tokens";
import { photoLeafPlaces } from "./photoInventory.ts";

/**
 * Undo and redo, as a stack of whole documents rather than a log of commands with inverses.
 *
 * A document here is one page of a handful of sections — low single-digit kilobytes of plain
 * JSON — so keeping fifty of them costs far less than re-rendering the preview iframe once. A
 * command log would need a correct inverse for every verb this sprint is about to add, including
 * `applyRevert`, whose inverse has to carry the layout and breakpoint patches it dropped: that
 * inverse *is* a snapshot, wearing a costume. Replaying commands would also re-run the id
 * minting that duplicate needs, and any drift there lands in a `data-section` attribute the
 * golden corpus compares byte for byte.
 *
 * One history per variant. They never merge: the three variants are three different documents,
 * and undoing in one has no business touching another.
 */

/** What produced a snapshot, and which section it touched if it touched one — day 4 reads this to
 * decide whether a delete's undo toast fades: ADR 0014 keeps it on screen only for a section the
 * user edited. Not every cause is about a section; see `sectionOf`. */
export type SnapshotCause =
  | { type: "editText"; address: ElementAddress }
  | { type: "deleteSection"; sectionId: string }
  | { type: "duplicateSection"; sectionId: string; newSectionId: string }
  | { type: "moveSection"; sectionId: string }
  | { type: "insertSection"; sectionId: string }
  | { type: "setImage"; address: ElementAddress }
  | { type: "fillSlot"; sectionId: string }
  | { type: "clearSlot"; sectionId: string }
  | { type: "setVariant"; sectionId: string }
  /** Taking a section out of the menu, or putting it back (ADR 0043). It names a section and is
   * not a content cause: nothing the section says changes, only where it is announced. */
  | { type: "setSectionInMenu"; sectionId: string }
  /** The two halves of the escalation (ADR 0025). Both name a section and neither is a content
   * cause: the first copies the catalog's layout into it, the second puts it back, and no element
   * moves either way. */
  | { type: "escalateSection"; sectionId: string }
  | { type: "revertSection"; sectionId: string }
  /** One element moved or resized in its section's grid. Names the section rather than the element:
   * the toast and `wasSectionEverEdited` both ask about sections, and a placement is not content. */
  | { type: "setPlacement"; sectionId: string }
  /** One element's own style, written from the floating toolbar. Names the section for the same
   * reason `setPlacement` does — the toast and `wasSectionEverEdited` both ask about sections — and
   * it is **not** a content cause: a colour writes no word. */
  | { type: "setElementStyle"; sectionId: string }
  /**
   * Bold or italic over a run of characters, from the floating toolbar (ADR 0024, ADR 0027).
   *
   * **A content cause, and it lands on the opposite side of that line from `setElementStyle`** —
   * which is a judgement, so here is the reasoning rather than the verdict. A colour is excluded
   * above because «a colour writes no word», and a mark writes no word either. What separates them
   * is why ADR 0024 chose these two marks in the first place: `strong` and `em` are «the two that
   * mean **emphasis** rather than decoration, and that a screen reader can convey». So a mark
   * changes what the section *says* to somebody listening to it, and a colour does not.
   */
  | { type: "setMark"; sectionId: string }
  /** Any of rule 7's three mobile adjustments. One cause for all three: it answers "which section
   * was adjusted", and hiding, reordering and narrowing are the same kind of act. */
  | { type: "mobilePatch"; sectionId: string }
  | { type: "addItem"; sectionId: string }
  | { type: "removeItem"; sectionId: string }
  | { type: "moveItem"; sectionId: string }
  /** The three page causes name a page rather than a section, so `sectionOf` answers
   * `undefined` for them and no delete toast is kept alive by renaming a page. */
  /** The conversion (ADR 0022) is **one** cause, not three: the page, the move and the avance
   * happen together, so one «Deshacer» takes back all three. `sectionId` is the section that
   * left, which is what the toast names. */
  | { type: "sectionToPage"; sectionId: string; pageId: string }
  /** A section moved to a page that already exists (ADR 0087): one cause, the section and its
   * links together, naming the page it went to. */
  | { type: "moveSectionToPage"; sectionId: string; pageId: string }
  /** Undoing the conversion, from the «Páginas» panel. It names the page that folded away rather
   * than the sections that came back: there may be several of them, and the page is what the
   * person pressed. */
  | { type: "pageToSection"; pageId: string }
  | { type: "renamePage"; pageId: string }
  | { type: "movePage"; pageId: string }
  /** A page in or out of the menu. Names the page and not a section, and it is not a content
   * cause: it writes no word into any section, the same as renaming one. */
  | { type: "setPageInMenu"; pageId: string }
  | { type: "deletePage"; pageId: string }
  /**
   * The site's header (ADR 0057), from the «Menú» panel (sprint 30 día 4). **None of the three names
   * a section through `sectionId`, and none is a content cause**: a header writes no word into any
   * section, and a delete toast must not start waiting because a menu was switched on. `setMenuLabel`
   * carries its target under its own key for the amendment below — typing «Carta» into «Se lee
   * como…» is one step, like typing into a field of the canvas — and `sectionOf` deliberately does
   * not read it.
   */
  | { type: "setHeader" }
  | { type: "setHeaderAction" }
  | { type: "setMenuLabel"; target: MenuLabelTarget }
  /** The first cause that names no section, because a theme belongs to none of them: it restyles
   * every section at once, hand-designed ones included. `sectionOf` is what keeps that honest. */
  | { type: "setTheme" }
  /** An época chosen in «Estilo», or «Sin época» (ADR 0094, sprint 45 día 9): like `setTheme`, it names
   * no section — it restyles every one at once. */
  | { type: "setEpoch" }
  /** «Arreglarlos» in the download gate (sprint 42 día 1): hrefs across any number of sections,
   * so it names none — a content change nobody will ask a section of. */
  | { type: "fixDestinations" }
  /** «Quitar esos enlaces» after a delete (sprint 42 día 5): buttons hidden across any number of
   * sections and pages, so it names none, like `fixDestinations`. */
  | { type: "hideLinks" }
  /** A file a button leads to, attached — and the button pointed at it in the same step (ADR 0091). */
  | { type: "attachFile"; sectionId?: string }
  /**
   * One half of the site's letter chosen in the letter chooser (sprint 29 día 1). Names no section,
   * like `setTheme`, and unlike it names the half — because **a chooser session is one step**: the
   * first choice opens it and every further choice for the same half amends it while the dialog is
   * open, so forty rows under an arrow key are one press of «Deshacer». `settleChooser` closes the
   * step, and `discardChooser` takes it away again, which is what Escape means: previewing is not
   * choosing.
   */
  | { type: "chooseFamily"; key: FontKey }
  /**
   * One colour of the palette moved by the colour field's arrows (sprint 38 día 7, ADR 0077). Names
   * no section, like `setTheme`, and names the colour and the axis — because **a run of arrows is one
   * step**: every press writes the document (the canvas has to show the colour the keyboard reached),
   * and the run amends the step it opened, as a letter chooser session does, until `settleColour`
   * closes it — 300 ms of quiet, or the field losing the focus. A drag is not this: it writes once,
   * on release, with `setTheme`.
   */
  | { type: "adjustColour"; field: string }
  /**
   * A font the owner brought, added and chosen for one half in one step (sprint 29 día 5): «Añadir»
   * in the import dialog writes the record and the stack together, so one «Deshacer» takes back
   * both and never leaves a record nobody chose or a stack naming a record that is gone.
   * `removeOwnFont` is «Quitar», which also rewrites any stack that named it first.
   */
  | { type: "addOwnFont"; fontId: string }
  | { type: "removeOwnFont"; fontId: string }
  /** The other two causes that name no section: what a shared link says about the whole site
   * (ADR 0029). Neither writes a word onto the page, so neither is a content cause — the delete
   * toast asking «did somebody write here» must not start saying yes because a domain was typed. */
  | { type: "setSiteDescription" }
  | { type: "setSiteUrl" }
  /**
   * A background with motifs put, changed or taken off (ADR 0081, sprint 40 día 6). The site's names
   * no section; a section's names it, like `setVariant`, and **neither is a content cause**: a
   * picture under the words writes none of them.
   */
  | { type: "setBackground"; sectionId?: string }
  /**
   * The collection causes (ADR 0033). **None of them names a section, and that is right rather
   * than convenient**: a collection belongs to no section — several may show it — so `sectionOf`
   * answers `undefined` for all seven and they are deliberately **not** content causes.
   *
   * The question `CONTENT_CAUSES` exists to answer is «did somebody write words into this section»,
   * and the delete toast reads it to decide whether to wait forever before vanishing. A bound
   * section's words live in the collection, so **deleting that section loses none of them** — they
   * are still in the list, and binding another section shows them again. Treating an entry edit as
   * having written into every section that shows it would make a delete persistent for content the
   * delete does not touch.
   */
  | { type: "addCollection"; collectionId: string }
  | { type: "renameCollection"; collectionId: string }
  | { type: "deleteCollection"; collectionId: string }
  | { type: "addEntry"; collectionId: string }
  | { type: "setEntryField"; collectionId: string; entryId: string }
  | { type: "removeEntry"; collectionId: string }
  | { type: "moveEntry"; collectionId: string }
  /** The three that change a section, so these **do** name one — and they are content causes, unlike
   * the four above: making a list from the cards that are there, or turning the entries back into
   * cards, is the section's own words moving. A delete toast is right to wait for them. */
  | { type: "collectionFromList"; sectionId: string; collectionId: string }
  | { type: "bindList"; sectionId: string; collectionId: string }
  | { type: "unbindList"; sectionId: string }
  /** A page per entry created (ADR 0040): a page cause, like `sectionToPage`, because what appeared
   * is a page the editor wants to open. Removing one is `deletePage`, the same as any page. */
  | { type: "addEntryPage"; collectionId: string; pageId: string }
  | null;

export interface Snapshot {
  document: RetorikaDocument;
  cause: SnapshotCause;
}

export interface History {
  past: Snapshot[];
  present: Snapshot;
  future: Snapshot[];
  /**
   * Whether the present snapshot is still open to being amended — true only while the last thing
   * that happened was a text edit, so that further typing into the same field joins that step
   * instead of opening a new one.
   *
   * It exists because two different questions were riding on `present.cause` and pulling it in
   * opposite directions. "Should the next keystroke merge?" wants the cause cleared after an
   * undo; "did the user ever put content in this section?" wants every cause kept. Clearing won,
   * silently, and `wasSectionEverEdited` went blind: edit, undo, redo, and the edit is back in
   * the document with no record that anyone made it — so a delete's toast faded on a section the
   * owner had written into, or uploaded a photo to. Splitting the flag out lets both be true.
   */
  amendable: boolean;
}

export type Histories = readonly History[];

export type HistoryAction =
  | {
      type: "editText";
      variant: number;
      address: ElementAddress;
      text: string;
      /** The marks the editor already shifted, when it watched the edit happen (ADR 0027 §4b).
       * Absent means "derive them from the two strings", which is the documented fallback. */
      marks?: readonly MarkRun[];
    }
  | { type: "deleteSection"; variant: number; sectionId: string }
  | { type: "duplicateSection"; variant: number; sectionId: string }
  | { type: "moveSection"; variant: number; sectionId: string; toIndex: number }
  | { type: "insertSection"; variant: number; section: Section; index: number; pageId: string }
  | { type: "setImage"; variant: number; address: ElementAddress; src: string; alt: string }
  | { type: "fillSlot"; variant: number; fill: SlotFill }
  | { type: "clearSlot"; variant: number; address: SlotAddress }
  | { type: "setSectionInMenu"; variant: number; sectionId: string; inMenu: boolean }
  /** `palette`, when given, is where the colours came from (ADR 0075): «Estilo» names the palette
   * chosen, a logo names itself. A type pair or a scale gives none, and the origin stays. */
  | { type: "setTheme"; variant: number; theme: Theme; palette?: PaletteOrigin }
  /** An época (ADR 0094): its id with the theme it brings and that theme's origin, composed by `Variants`
   * with `withEpoch` and `epochOrigin` — or `null`, «Sin época», which takes the id and keeps the theme. */
  | {
      type: "setEpoch";
      variant: number;
      epoch: EpochId | null;
      theme?: Theme;
      palette?: PaletteOrigin;
    }
  /** The three verbs of a letter chooser session — see the `chooseFamily` cause. `theme` is the
   * whole theme with the one token already rewritten, composed by `Variants` with `withFamily` the
   * way `setTheme`'s callers compose theirs; `key` is what tells one session from the next. */
  | { type: "chooseFamily"; variant: number; key: FontKey; theme: Theme }
  | { type: "settleChooser"; variant: number }
  | { type: "discardChooser"; variant: number }
  /** The colour field's run of arrows — see the `adjustColour` cause. `field` tells one run from the
   * next (the colour and the axis); `palette` is the card's origin, as `setTheme`'s. */
  | { type: "adjustColour"; variant: number; field: string; theme: Theme; palette?: PaletteOrigin }
  | { type: "settleColour"; variant: number }
  /** `theme` is composed by `Variants` with `withOwnFont`, the way `chooseFamily`'s is with
   * `withFamily`. */
  | { type: "addOwnFont"; variant: number; font: OwnFont; theme: Theme }
  | { type: "removeOwnFont"; variant: number; fontId: string }
  | { type: "setSiteDescription"; variant: number; text: string }
  | { type: "setSiteUrl"; variant: number; url: string | undefined }
  | { type: "setVariant"; variant: number; sectionId: string; variantId: string }
  | {
      type: "escalateSection";
      variant: number;
      sectionId: string;
      /** Measured on the canvas by whoever pressed, so escalating writes the rows the page had.
       * Explicitly `| undefined` because `exactOptionalPropertyTypes` is on and the canvas passes
       * the measurement through whether it got one or not. */
      boxes?: readonly MeasuredBox[] | undefined;
      /** The gesture that opened the door, landed in the same step (sprint 41 día 3): the element
       * the hand moved or pulled, where it goes on the fine grid, and its letter if a corner scaled
       * it. One step, so one «Deshacer» gives the catalog section back whole. */
      landing?: DoorLanding | undefined;
    }
  | {
      type: "setPlacement";
      variant: number;
      sectionId: string;
      elementId: string;
      edit: PlacementEdit;
    }
  | {
      /** A corner scaled what is inside the box and the box with it (ADR 0082): the placement and,
       * for a text, its letter, in **one** step — one gesture, one «Deshacer». */
      type: "shapeElement";
      variant: number;
      sectionId: string;
      elementId: string;
      edit: PlacementEdit;
      /** `fontSize` after the scale: a reference, an exact value, or `undefined` for the element's
       * own size again. Absent when the gesture scaled a photograph or a box, which have no letter. */
      fontSize?: StyleValue | undefined;
      /** Whether `fontSize` was decided at all — `undefined` in it means «take the size away». */
      writesLetter: boolean;
      /** A photograph's shape after a side pull (ADR 0084, sprint 41 día 5), in the same step. */
      ratio?: { readonly width: number; readonly height: number } | undefined;
    }
  | {
      /** The point a photograph's crop keeps (ADR 0084): one drag or one run of arrows, one step. */
      type: "setImageFocus";
      variant: number;
      address: ElementAddress;
      focus: { readonly x: number; readonly y: number } | undefined;
    }
  | {
      /** «Traer al frente» and «Enviar atrás» (ADR 0085): one press, one step. */
      type: "bringToFront" | "sendToBack";
      variant: number;
      sectionId: string;
      elementId: string;
    }
  | {
      /** «Forma original»: a photograph given back the catalog's shape (ADR 0084). */
      type: "clearPhotoShape";
      variant: number;
      sectionId: string;
      elementId: string;
    }
  | {
      /** «Arreglarlos» in the download gate (sprint 42 día 1): every dead destination the schema
       * can read written as its fix — `612 345 678` → `tel:612345678` — in **one** step, across
       * every section at once, so one «Deshacer» gives every href back. */
      type: "fixDestinations";
      variant: number;
    }
  | {
      /**
       * **A PDF a button leads to** (ADR 0091, sprint 43 día 6): the file's record added to the
       * document and, when `fill` is given, the link pointed at `archivo:<id>` — **one** step, so one
       * «Deshacer» takes back both and no state exists in which a button names a file the document
       * does not list. Without `fill` it replaces a file's record (the same id, picked again from the
       * download's dialog) and points nothing new.
       */
      type: "attachFile";
      variant: number;
      file: SiteFile;
      fill?: SlotFill;
    }
  | {
      /** «Quitar esos enlaces» (sprint 42 día 5, decision i): the buttons a delete left leading
       * nowhere, hidden in **one** step of their own — the delete stays its own step before it. */
      type: "hideLinks";
      variant: number;
      links: readonly { sectionId: string; elementId: string }[];
    }
  | {
      type: "setMobilePatch";
      variant: number;
      sectionId: string;
      elementId: string;
      edit: MobilePatchEdit;
    }
  | { type: "moveUpOnMobile"; variant: number; sectionId: string; elementId: string }
  | { type: "clearMobileOrder"; variant: number; sectionId: string }
  | { type: "clearMobilePatches"; variant: number; sectionId: string }
  | {
      type: "setElementStyle";
      variant: number;
      address: ElementAddress;
      property: StyleProperty;
      /** `undefined` takes the property away again, which is how the toolbar's «quitar» works and
       * how day 6's one-click fix will drop an exception. */
      value: StyleValue | undefined;
    }
  | {
      type: "setMark";
      variant: number;
      address: ElementAddress;
      range: MarkRange;
      mark: Mark;
      /** `true` marks the range, `false` unmarks it. One action rather than two, because `B` is one
       * button whose meaning is "this selection is bold, or it is not" — and the editor already
       * knows which, from `rangeHasMark`. */
      on: boolean;
    }
  | {
      type: "revertSection";
      variant: number;
      sectionId: string;
      /** One decision per element the preset cannot place. Day 4's dialog fills it; left out,
       * every surplus element is hidden rather than deleted. */
      decisions?: Readonly<Record<string, SurplusDecision>>;
    }
  | { type: "addItem"; variant: number; sectionId: string; slot: string; item: ListItem }
  | { type: "removeItem"; variant: number; sectionId: string; slot: string; itemId: string }
  | {
      type: "moveItem";
      variant: number;
      sectionId: string;
      slot: string;
      itemId: string;
      toIndex: number;
    }
  | { type: "sectionToPage"; variant: number; sectionId: string }
  | {
      type: "moveSectionToPage";
      variant: number;
      sectionId: string;
      pageId: string;
      /** Where on that page — the gap a row was let go at in «Páginas»; absent, last before a footer. */
      index?: number;
    }
  | {
      type: "addEntryPage";
      variant: number;
      collectionId: string;
      titleField: string;
      /** The template page's name — interface text composed by the caller from `es.json`, because
       * it is read in the tabs and the «Páginas» panel and never published. */
      title: string;
    }
  | { type: "pageToSection"; variant: number; pageId: string }
  | { type: "renamePage"; variant: number; pageId: string; title: string }
  | { type: "movePage"; variant: number; pageId: string; toIndex: number }
  | { type: "setPageInMenu"; variant: number; pageId: string; inMenu: boolean }
  | {
      type: "deletePage";
      variant: number;
      pageId: string;
      /** «Bórrala y quita esos enlaces» (sprint 45 día 4): the links elsewhere that pointed at the
       * page, hidden **in the same step** as the delete — one «Deshacer» gives back both. */
      hideLinks?: readonly { sectionId: string; elementId: string }[];
    }
  /**
   * `patch` replaces whole top-level keys of the header, as the schema's `setHeader` does.
   *
   * **A function is read against the document the step lands on**, not the one it was decided
   * on. That is for a change decided before an `await` and written after it: a logo being prepared
   * takes long enough for the owner to press something else in the header meanwhile, and a patch
   * built from the document of the moment the file was chosen would put back what that press
   * changed — the brand's place, or a logo «Quitar» had just taken away with its size.
   */
  | {
      type: "setHeader";
      variant: number;
      patch: Partial<Header> | ((document: RetorikaDocument) => Partial<Header>);
    }
  | { type: "setHeaderAction"; variant: number; action: HeaderAction | null }
  /** `null` takes the background off. The scope is the site's or one section's (ADR 0081). */
  | {
      type: "setBackground";
      variant: number;
      scope: BackgroundScope;
      background: Background | null;
    }
  /** `null` or an empty string goes back to the derived label. Dispatched on every keystroke that
   * leaves a valid label (or none), and amended while the owner keeps typing into the same field. */
  | { type: "setMenuLabel"; variant: number; target: MenuLabelTarget; label: string | null }
  | { type: "addCollection"; variant: number; name: string }
  | { type: "renameCollection"; variant: number; collectionId: string; name: string }
  | { type: "deleteCollection"; variant: number; collectionId: string }
  | {
      type: "addEntry";
      variant: number;
      collectionId: string;
      fields: Record<string, EntryField>;
    }
  | {
      type: "removeEntryPhoto";
      variant: number;
      collectionId: string;
      entryId: string;
      field: string;
    }
  | {
      type: "setEntryPhotoFocus";
      variant: number;
      collectionId: string;
      entryId: string;
      field: string;
      focus: { readonly x: number; readonly y: number } | undefined;
    }
  | {
      type: "setEntryField";
      variant: number;
      collectionId: string;
      entryId: string;
      field: string;
      value: EntryField;
    }
  /** A ficha's photograph put (sprint 44 día 9): the field, and the leaves that draw it where the list
   * had none — read off the document as it is when the photograph lands. One step. */
  | {
      type: "putEntryPhoto";
      variant: number;
      collectionId: string;
      entryId: string;
      field: string;
      value: ImageValue;
    }
  /** «Poner foto» on a card of its own (sprint 44 día 9): the photograph into the card's empty slot. */
  | {
      type: "putCardPhoto";
      variant: number;
      sectionId: string;
      item: ItemAddress;
      slot: string;
      value: ImageValue;
      slotOrder: readonly string[];
    }
  | { type: "removeEntry"; variant: number; collectionId: string; entryId: string }
  | { type: "moveEntry"; variant: number; collectionId: string; entryId: string; toIndex: number }
  | {
      type: "collectionFromList";
      variant: number;
      sectionId: string;
      slot: string;
      name: string;
    }
  | { type: "bindList"; variant: number; sectionId: string; slot: string; collectionId: string }
  | { type: "unbindList"; variant: number; sectionId: string; slot: string }
  | { type: "undo"; variant: number }
  | { type: "redo"; variant: number };

/**
 * Fifty steps back. Not a memory limit — fifty of these documents is well under a megabyte —
 * but a limit on how far back a stack that is lost on reload is worth promising to reach.
 */
const LIMIT = 50;

export function initHistories(documents: readonly RetorikaDocument[]): History[] {
  return documents.map((document) => ({
    past: [],
    present: { document, cause: null },
    future: [],
    amendable: false,
  }));
}

function sameField(cause: SnapshotCause, address: ElementAddress): boolean {
  return (
    cause?.type === "editText" &&
    cause.address.sectionId === address.sectionId &&
    cause.address.elementId === address.elementId
  );
}

/**
 * `marks` passes straight through to the schema and changes nothing about the stack itself.
 *
 * **Undo is unaffected by §4b, and that is worth saying rather than leaving to be noticed.** This is
 * a stack of whole documents, so going back restores one that already has its marks where they
 * belong — there is nothing to re-derive and no inverse edit to compute. The amendment made the
 * forward step accurate; it did not give the stack a new kind of state to keep.
 */
/**
 * Whether a commit would write the value the field already holds.
 *
 * **Found by sprint 12's day-7 walk, and it is the half that made the stale box dangerous.** Every
 * other verb in this file guards on identity — `setTheme`, `clearSlot` and `setVariant` each refuse
 * a step that would undo to itself — and this one did not. So *clicking into a field and clicking
 * out of it*, typing nothing, pushed a history step **and cleared the redo stack**: measured, with
 * «Rehacer» going dark after a press that changed no byte of the document.
 *
 * Compared on the stored value rather than on object identity, because `setElementText` rebuilds
 * the document whether or not anything moved. Marks are compared field by field rather than by
 * serialising them: a `JSON.stringify` comparison would quietly start returning false the day a
 * run gained a key, and this is a guard whose failure mode is a silently lost redo.
 */
function alreadySays(
  doc: RetorikaDocument,
  address: ElementAddress,
  text: string,
  marks?: readonly MarkRun[],
): boolean {
  const found = findSection(doc, address.sectionId);
  if (!found) return false;
  const element = flattenElements(found.section.content).find(
    (candidate) => candidate.id === address.elementId,
  );
  const value = element?.value;
  if (value?.kind !== "text" && value?.kind !== "link") return false;
  if (value.text !== text) return false;

  // Absent and empty mean the same thing to `withText`, so they mean the same thing here.
  const before = marksFor(doc, address) ?? [];
  const after = marks ?? [];
  if (before.length !== after.length) return false;
  return before.every((run, index) => {
    const other = after[index];
    return (
      other !== undefined &&
      run.mark === other.mark &&
      run.from === other.from &&
      run.to === other.to
    );
  });
}

/**
 * The words, and only the words. From sprint 25 día 6 to sprint 28 día 7 this step also carried the
 * rows the text had just been measured to need, so that a free section's rows stayed eight pixels in
 * the editor; measured at 1280 with «Diseño» open, that wrote a two-line headline's rows for a width
 * the panel had made, and left them behind when the panel closed. A `rowSpan` is a minimum and the
 * row grows to its content (ADR 0050, amendment of sprint 28 día 7), so a text's rows are nobody's
 * to rewrite on a commit.
 */
function editText(
  history: History,
  address: ElementAddress,
  text: string,
  marks?: readonly MarkRun[],
): History {
  // A blur that changed nothing is not a step. It used to be one, and worse: it threw away the
  // redo stack, so an undo followed by a stray click into a field could not be redone.
  if (alreadySays(history.present.document, address, text, marks)) return history;
  const document = setElementText(history.present.document, address, text, marks);
  const present: Snapshot = { document, cause: { type: "editText", address } };
  // Still typing into the field the last edit touched: amend that step rather than adding one.
  // `amendable` is what an undo or a redo turns off — a restored snapshot may well carry an
  // editText cause for this very field, and typing after going back should open a new step.
  if (history.amendable && sameField(history.present.cause, address)) {
    return { ...history, present, future: [], amendable: true };
  }
  return {
    past: [...history.past, history.present].slice(-LIMIT),
    present,
    future: [],
    amendable: true,
  };
}

function deleteSection(history: History, sectionId: string): History {
  const document = deleteSectionFromDoc(history.present.document, sectionId);
  const present: Snapshot = { document, cause: { type: "deleteSection", sectionId } };
  return {
    past: [...history.past, history.present].slice(-LIMIT),
    present,
    future: [],
    amendable: false,
  };
}

function duplicateSection(history: History, sectionId: string): History {
  // Minted separately from the call that actually duplicates, but from the same document with
  // the same deterministic rule (mintSectionId), so the two agree without needing the section
  // package to hand its choice back out of band.
  const newSectionId = mintSectionId(history.present.document, sectionId);
  const document = duplicateSectionFromDoc(history.present.document, sectionId);
  const present: Snapshot = {
    document,
    cause: { type: "duplicateSection", sectionId, newSectionId },
  };
  return {
    past: [...history.past, history.present].slice(-LIMIT),
    present,
    future: [],
    amendable: false,
  };
}

function moveSection(history: History, sectionId: string, toIndex: number): History {
  const document = moveSectionFromDoc(history.present.document, sectionId, toIndex);
  const present: Snapshot = { document, cause: { type: "moveSection", sectionId } };
  return {
    past: [...history.past, history.present].slice(-LIMIT),
    present,
    future: [],
    amendable: false,
  };
}

/**
 * A section built elsewhere, dropped into the page at `index`.
 *
 * The section arrives fully formed because what a valid one looks like belongs to the catalog
 * (`blankSection`) or to the questionnaire's answers (`contactSectionFor`), neither of which this
 * module should know about. What it does own is the id: the caller's is a template's, so it is
 * re-minted here against the very document being written, which is the only place that knows
 * what is free — and which keeps inserting two of the same section in a row from colliding.
 *
 * **The page is the one the canvas is drawing, and it arrives in the action.** It used to be
 * `doc.pages[0]` with a comment saying that was a placeholder until `Páginas` arrived; `Páginas`
 * arrived in sprint 5 and this did not come back, so from a converted page every «Añadir sección
 * aquí» put its section on the home page instead.
 *
 * It was worse than the wrong page. `wireInsertion` computes `index` from the sections it can see —
 * the ones on the *rendered* page — so clicking the third gap of a converted page sent `index: 2`
 * to be applied against the home page's own list: the wrong page *and* a meaningless position in
 * it. Both are cured by getting the page right, because the index was always page-local.
 *
 * `pageId` is required rather than optional, and that is the fix rather than a detail of it. The
 * `never` check at the bottom of `apply` catches an action *type* nobody handled; it cannot catch a
 * field nobody passed. A required field is the only thing that makes the compiler ask every caller
 * which page it means — an optional one falling back to `pages[0]` would rebuild this bug the next
 * time somebody adds a call site.
 */
function insertSection(history: History, section: Section, index: number, pageId: string): History {
  const page = history.present.document.pages.find((candidate) => candidate.id === pageId);
  if (!page) throw new Error(`insertSection: no page "${pageId}"`);

  const sectionId = mintSectionId(history.present.document, section.id);
  const document = insertSectionIntoDoc(history.present.document, page.id, index, {
    ...section,
    id: sectionId,
  });
  const present: Snapshot = { document, cause: { type: "insertSection", sectionId } };
  return {
    past: [...history.past, history.present].slice(-LIMIT),
    present,
    future: [],
    amendable: false,
  };
}

/**
 * The owner's own photo in place of the placeholder (ADR 0018).
 *
 * Two fields of one element move together and make one step: the src, and the alt text, which
 * would otherwise still read "Marcador de foto: aquí irá tu foto" about a real photograph. Undone
 * as one, because to the person it was one action.
 *
 * The bytes are not here. They live in IndexedDB, keyed by variant and src, and this stack holds
 * only what the document says — which means undoing an upload restores the placeholder without
 * throwing anything away, and redoing it finds the file still there.
 */
function setImage(history: History, address: ElementAddress, src: string, alt: string): History {
  const document = setElementText(
    setElementImageSrc(history.present.document, address, src),
    address,
    alt,
  );
  const present: Snapshot = { document, cause: { type: "setImage", address } };
  return {
    past: [...history.past, history.present].slice(-LIMIT),
    present,
    future: [],
    amendable: false,
  };
}

/**
 * One field of the selected section, given a value or emptied.
 *
 * Both go through the schema's own verbs, which is where the interesting half lives: filling a
 * slot the document does not have **creates an element**, and emptying one **hides it rather
 * than removing it** (document rule 3). This module only decides that each is one step.
 */
function fillSlot(history: History, fill: SlotFill): History {
  const document = fillSlotInDoc(history.present.document, fill);
  const present: Snapshot = { document, cause: { type: "fillSlot", sectionId: fill.sectionId } };
  return {
    past: [...history.past, history.present].slice(-LIMIT),
    present,
    future: [],
    amendable: false,
  };
}

function clearSlot(history: History, address: SlotAddress): History {
  const document = clearSlotInDoc(history.present.document, address);
  // Clearing a slot that was never filled changes nothing, and a step that undoes to itself is
  // worse than no step: the arrow lights up and pressing it appears to do nothing.
  if (document === history.present.document) return history;
  const present: Snapshot = {
    document,
    cause: { type: "clearSlot", sectionId: address.sectionId },
  };
  return {
    past: [...history.past, history.present].slice(-LIMIT),
    present,
    future: [],
    amendable: false,
  };
}

/**
 * A section in or out of the menu — one step, and one that changes no word of the site.
 *
 * Guarded on identity like every other verb here: `setSectionInMenu` in the schema hands back the
 * very same document when the answer is already the one asked for, so a switch pressed twice adds
 * no step and the undo arrow does not light up for a step that would undo to itself.
 */
function setSectionInMenu(history: History, sectionId: string, inMenu: boolean): History {
  const document = setSectionInMenuInDoc(history.present.document, sectionId, inMenu);
  if (document === history.present.document) return history;
  const present: Snapshot = { document, cause: { type: "setSectionInMenu", sectionId } };
  return {
    past: [...history.past, history.present].slice(-LIMIT),
    present,
    future: [],
    amendable: false,
  };
}

/**
 * A different palette, or a different pair of typefaces — one step, for the whole site.
 *
 * The widest-reaching step in this stack and the cheapest to store: nineteen strings, replacing
 * nineteen strings. Nothing about the page changes, which is the point of rule 6 — style is
 * references to the system, so restyling everything touches no section, no element and no
 * placement, and a section somebody hand-designed is restyled along with the rest.
 *
 * `setTheme` in the schema hands back the very same document when the theme is already the one
 * asked for, so pressing the palette this site already uses is caught here and adds no step. The
 * undo arrow does not light up for a step that would undo to itself.
 */
function setTheme(history: History, theme: Theme, palette?: PaletteOrigin): History {
  const document = setThemeInDoc(history.present.document, theme, palette);
  if (document === history.present.document) return history;
  return {
    past: [...history.past, history.present].slice(-LIMIT),
    present: { document, cause: { type: "setTheme" } },
    future: [],
    amendable: false,
  };
}

/**
 * **An época, or «Sin época» — one step for the whole site** (ADR 0094, sprint 45 día 9). Choosing one
 * writes its id and the theme it brings together (decision *b1*), so one «Deshacer» takes the colours, the
 * letter, the scale and the ornaments back at once. «Sin época» takes the id and leaves the theme as the
 * época left it. Guarded on identity like `setTheme`: the schema's two verbs hand back the very same
 * document when nothing would change, so the card the site already wears adds no step.
 */
function setEpoch(
  history: History,
  epoch: EpochId | null,
  theme: Theme | undefined,
  palette: PaletteOrigin | undefined,
): History {
  const current = history.present.document;
  let document: RetorikaDocument;
  if (epoch === null) {
    document = clearEpochInDoc(current);
  } else {
    if (theme === undefined)
      throw new Error(`setEpoch: the época "${epoch}" came without its theme`);
    document = setEpochInDoc(current, epoch, theme, palette);
  }
  if (document === current) return history;
  return {
    past: [...history.past, history.present].slice(-LIMIT),
    present: { document, cause: { type: "setEpoch" } },
    future: [],
    amendable: false,
  };
}

/**
 * One half of the letter, chosen in the chooser while it is open (sprint 29 día 1).
 *
 * The same document change as `setTheme` — one token rewritten, nothing else — with a different
 * life in the stack: **the first choice of a session opens a step, and every further choice for the
 * same half amends it**, exactly as consecutive keystrokes into one field amend `editText`'s step
 * and through the same flag. David's adjustment to the sprint 29 plan says why in one line: with
 * forty rows and a live preview, walking down with the arrows would write forty steps.
 *
 * `amendable` is still what an undo or a redo turns off, so a «Deshacer» pressed with the dialog
 * open closes the session's step behind it and the next choice opens a fresh one — the restored
 * snapshot may well carry this very cause, and amending it would turn the undo into an edit.
 *
 * Choosing the family the token already names is caught by identity like `setTheme`, with one more
 * case it has to answer: inside an open session, choosing back the family the session *started*
 * from amends the step to a document equal to the one before it. That is left as a step whose undo
 * changes nothing visible rather than collapsed away — `discardChooser` is the verb for taking a
 * session back, and a reducer that second-guessed which of the owner's choices «count» would be
 * doing the dialog's job.
 */
function chooseFamily(history: History, key: FontKey, theme: Theme): History {
  const document = setThemeInDoc(history.present.document, theme);
  if (document === history.present.document) return history;
  const present: Snapshot = { document, cause: { type: "chooseFamily", key } };
  if (
    history.amendable &&
    history.present.cause?.type === "chooseFamily" &&
    history.present.cause.key === key
  ) {
    return { ...history, present, future: [], amendable: true };
  }
  return {
    past: [...history.past, history.present].slice(-LIMIT),
    present,
    future: [],
    amendable: true,
  };
}

/**
 * One press of an arrow in the colour field (sprint 38 día 7, ADR 0077): the same document change as
 * `setTheme`, and the same life in the stack as `chooseFamily` — the first press of a run opens a step
 * and every further press on the same field amends it, so a colour walked forty steps up its lightness
 * is one press of «Deshacer». A press that lands where the colour already is changes nothing, caught by
 * identity like `setTheme`. An undo or a redo turns `amendable` off, so a run interrupted by one opens
 * a fresh step rather than amending the restored snapshot.
 */
function adjustColour(
  history: History,
  field: string,
  theme: Theme,
  palette: PaletteOrigin | undefined,
): History {
  const document = setThemeInDoc(history.present.document, theme, palette);
  if (document === history.present.document) return history;
  const present: Snapshot = { document, cause: { type: "adjustColour", field } };
  if (
    history.amendable &&
    history.present.cause?.type === "adjustColour" &&
    history.present.cause.field === field
  ) {
    return { ...history, present, future: [], amendable: true };
  }
  return {
    past: [...history.past, history.present].slice(-LIMIT),
    present,
    future: [],
    amendable: true,
  };
}

/** The run of arrows is over — quiet, or the field left — and its step is closed to amendment. */
function settleColour(history: History): History {
  if (!history.amendable || history.present.cause?.type !== "adjustColour") return history;
  return { ...history, amendable: false };
}

/**
 * «Hecho»: the session's step stops being open to amendment, so the next choice — in a reopened
 * dialog, or for the other half — is its own step. A dialog closed without having chosen anything
 * has no step to close, and the history is returned untouched so nothing re-renders for it.
 */
function settleChooser(history: History): History {
  if (!history.amendable || history.present.cause?.type !== "chooseFamily") return history;
  return { ...history, amendable: false };
}

/**
 * Escape: the session's step is taken away, and the letter is what it was when the dialog opened.
 *
 * **Only the open session's own step**, which is what the two guards say: the present must be a
 * `chooseFamily` snapshot *and* still amendable. A session already settled by «Hecho» is a choice
 * made, and Escape in a later dialog must not reach back and unmake it; a step an undo restored is
 * no longer amendable either, for the reason `chooseFamily` gives. Nothing to discard, nothing
 * changes.
 *
 * The step's own `future` was already empty — opening it cleared the redo stack — so what is left
 * is the stack exactly as it stood before the dialog opened, redo included only in the sense that
 * there is nothing to redo. A previewed letter is not a step anybody can get back to, and that is
 * the point.
 */
function discardChooser(history: History): History {
  if (!history.amendable || history.present.cause?.type !== "chooseFamily") return history;
  const before = history.past.at(-1);
  if (!before) return history;
  return { past: history.past.slice(0, -1), present: before, future: [], amendable: false };
}

/**
 * A font the owner brought, recorded and chosen for one half — one step, never amendable, so a
 * chooser session open behind the import dialog is closed by it rather than amended into it. The
 * schema's `addOwnFont` refuses a third font or a taken name; `setTheme` then writes the stack.
 */
function addOwnFont(history: History, font: OwnFont, theme: Theme): History {
  const document = setThemeInDoc(addOwnFontToDoc(history.present.document, font), theme);
  return {
    past: [...history.past, history.present].slice(-LIMIT),
    present: { document, cause: { type: "addOwnFont", fontId: font.id } },
    future: [],
    amendable: false,
  };
}

/** «Quitar»: the record goes, and so does its family from any stack that named it first. Its bytes
 * stay in the browser, so undoing this brings back a font that still draws (`ownFonts.ts`). */
function removeOwnFont(history: History, fontId: string): History {
  const document = removeOwnFontFromDoc(history.present.document, fontId);
  return {
    past: [...history.past, history.present].slice(-LIMIT),
    present: { document, cause: { type: "removeOwnFont", fontId } },
    future: [],
    amendable: false,
  };
}

/**
 * The sentence a shared link shows, or the address it will live at (ADR 0029).
 *
 * **An empty box removes the key rather than storing an empty string**, which is the same thing
 * `0002`'s `down` does with `sample` and for the same reason: the strict schema treats an absent key
 * and a present-but-undefined one as different, and only the first round-trips. For the description
 * it also means something — absent is «fall back to the subheadline», and `""` would be a sentence
 * the owner chose to be empty.
 *
 * Both guard on identity, like `setTheme`: a blur that changed nothing must not light the undo
 * arrow for a step that undoes to itself.
 */
function setSiteField(
  history: History,
  key: "siteDescription" | "siteUrl",
  value: string | undefined,
  cause: SnapshotCause,
): History {
  const current = history.present.document;
  const next = value === undefined || value === "" ? undefined : value;
  if ((current[key] ?? undefined) === next) return history;

  const { [key]: _removed, ...rest } = current;
  const document = parseDocument(next === undefined ? rest : { ...current, [key]: next });
  return {
    past: [...history.past, history.present].slice(-LIMIT),
    present: { document, cause },
    future: [],
    amendable: false,
  };
}

/**
 * One section drawn a different way — same content, different composition.
 *
 * The narrowest step in this stack: it replaces one string, `section.preset.variantId`, and the
 * renderer resolves the preset's other geometry table against the very same elements. No content
 * moves, which is why this is not a content cause below even though it names a section.
 *
 * `setVariant` in the schema hands back the same document when the composition is already the one
 * asked for, and refuses outright for a section carrying its own layout — for which a variant id
 * decides nothing. The editor does not offer the button in that case, so the refusal is a
 * backstop rather than a path anyone walks.
 */
function setVariant(history: History, sectionId: string, variantId: string): History {
  const document = setVariantInDoc(history.present.document, sectionId, variantId);
  if (document === history.present.document) return history;
  return {
    past: [...history.past, history.present].slice(-LIMIT),
    present: { document, cause: { type: "setVariant", sectionId } },
    future: [],
    amendable: false,
  };
}

/**
 * The preset a layout verb needs, resolved from the section itself.
 *
 * `packages/schema` cannot ask what a `cover` is — the dependency arrow runs catalog → schema — so
 * `escalateSection` and `revertSection` take the preset as an argument. This module is the layer
 * that may look it up, which is the same division `convertSection` makes for the avance.
 */
function presetOf(document: RetorikaDocument, sectionId: string) {
  const found = findSection(document, sectionId);
  if (!found) throw new Error(`documentHistory: no section "${sectionId}"`);
  return presetFor(found.section.preset.catalogId);
}

/**
 * A section starts being designed by hand, and goes back — the advanced dossier §5, ADR 0025.
 *
 * **One step each, and the step is the whole point.** The dossier's own answer for the first
 * minutes is the ordinary undo — «Deshacer, si acaba de pasar. Los primeros minutos no necesitan
 * nada especial: el deshacer normal cubre la escalada como cualquier otro cambio» — and it only
 * works if escalating pushes a snapshot like everything else here. The durable return is day 4's
 * dialog, not a second mechanism for the same minute.
 *
 * **Neither is a content cause below.** Escalating copies the catalog's layout into the section and
 * moves no element; reverting puts every element back in the slot it was already in. Same line
 * `setVariant` falls on: a delete's toast should not stop fading because somebody tried designing a
 * section by hand and changed their mind about a section they never wrote a word into.
 *
 * Both hand back the same document when the section is already in the state asked for, so pressing
 * an action that decides nothing opens no step.
 */
function escalateSection(
  history: History,
  sectionId: string,
  /** What each placed element's box measured on the live page, when the caller had one to measure
   * (ADR 0050 §3). The verb writes the fine grid's rows from it; without it the theme's rhythm
   * answers, which is what a test or a headless caller gets. */
  boxes: readonly MeasuredBox[] | undefined,
  landing?: DoorLanding,
): History {
  const before = history.present.document;
  let document = escalateSectionInDoc(before, sectionId, presetOf(before, sectionId), boxes);
  if (document === before) return history;
  if (landing) {
    // **The door's landing, in the same step** (sprint 41 día 3, David's «nada se mueve sin tu
    // sí»): the section is escalated and the element the hand carried goes where the hand left it,
    // and one «Deshacer» gives the catalog section back whole — half of it back would be a
    // hand-designed section with the element where the catalog had it, which nobody asked for.
    // The cause is `setPlacement`'s, because the hand laid this section out and
    // `wasPlacementEverMoved` has to say so when «Volver a la original» asks.
    document = setPlacementInDoc(document, sectionId, landing.elementId, landing.edit);
    if (landing.letter?.writes) {
      document = setElementStyleInDoc(
        document,
        { sectionId, elementId: landing.elementId },
        "fontSize",
        landing.letter.value,
      );
    }
    return step(history, document, { type: "setPlacement", sectionId });
  }
  return step(history, document, { type: "escalateSection", sectionId });
}

/**
 * `decisions` is what the day-4 dialog will fill in, one entry per element the preset cannot place.
 * Left out, `revertSection` hides every surplus element rather than throwing — rule 3, and the
 * default the interface is committed to either way. Today nothing in the product can produce a
 * surplus element, so the argument has no caller yet; it is on the signature because the verb it
 * wraps refuses without it, and hiding that refusal behind a silent default *inside the schema*
 * would be the wrong place to keep the honesty.
 */
function revertSection(
  history: History,
  sectionId: string,
  decisions?: Readonly<Record<string, SurplusDecision>>,
): History {
  const document = revertSectionInDoc(
    history.present.document,
    sectionId,
    presetOf(history.present.document, sectionId),
    decisions,
  );
  if (document === history.present.document) return history;
  return step(history, document, { type: "revertSection", sectionId });
}

/**
 * One element moved or resized inside its section's grid (day 3, advanced dossier §6).
 *
 * **Not amendable**, like every other structural verb here and unlike typing. Two presses of the
 * same arrow are two moves somebody would expect to take back one at a time — the reason `moveItem`
 * gives at more length, and it applies harder here: laying out by hand is a sequence of small
 * deliberate adjustments, and an amalgamated step would undo a whole minute of them at once.
 *
 * **Not a content cause below.** A placement says where an element sits, never what it says.
 *
 * No preset is needed: a placement belongs to the section's own layout, which is what having one
 * means. `setPlacement` refuses a section the catalog still draws, and the panel does not offer the
 * control in that case, so that refusal is a backstop rather than a path anyone walks.
 */
function setPlacement(
  history: History,
  sectionId: string,
  elementId: string,
  edit: PlacementEdit,
): History {
  const document = setPlacementInDoc(history.present.document, sectionId, elementId, edit);
  if (document === history.present.document) return history;
  return step(history, document, { type: "setPlacement", sectionId });
}

/**
 * One corner pulled: the box and what is inside it, together (ADR 0082, sprint 41 día 2).
 *
 * **One step, where `setPlacement` after `setElementStyle` would be two.** A hand that takes a
 * headline's corner and makes it bigger has done one thing, and one «Deshacer» has to give back
 * both the letter and the box — half of it back would be a headline of forty pixels in a box made
 * for sixty, which nobody asked for. The cause is `setPlacement`'s, because that is what the step
 * is for everything that asks about it: `wasPlacementEverMoved` sees a scale as the hand laying
 * the section out, which it is.
 *
 * The two schema verbs each return the identical document when nothing changed, so a corner barely
 * touched — the same size, the same spans — opens no step at all.
 */
function shapeElement(
  history: History,
  sectionId: string,
  elementId: string,
  edit: PlacementEdit,
  letter: { readonly writes: boolean; readonly value: StyleValue | undefined },
  ratio?: { readonly width: number; readonly height: number },
): History {
  const before = history.present.document;
  let document = setPlacementInDoc(before, sectionId, elementId, edit);
  if (letter.writes) {
    document = setElementStyleInDoc(document, { sectionId, elementId }, "fontSize", letter.value);
  }
  if (ratio) document = setPhotoShapeInDoc(document, sectionId, elementId, ratio);
  if (document === before) return history;
  return step(history, document, { type: "setPlacement", sectionId });
}

/**
 * One property of one element's own style (rule 6), from the floating toolbar.
 *
 * **Its own step, like every other small deliberate adjustment.** Choosing a colour and then a size
 * is two acts, and one «Deshacer» should take back one of them — the argument `setPlacement` makes
 * at more length.
 *
 * **Not a content cause.** A colour writes no word, so a toolbar press must not keep a delete toast
 * alive or make a section count as edited in the sense `wasSectionEverEdited` asks about.
 *
 * **No preset and no layout needed, which is what separates this from the two below.** A style
 * belongs to the element, not to the section's grid, so it works on a catalog section exactly as it
 * does on a hand-designed one — and it must, because the "Apagado" row of the advanced dossier §4
 * gives the colour control to everybody, switch or no switch.
 *
 * `setElementStyle` in the schema returns the identical document when nothing changes, so pressing
 * the swatch that is already chosen opens no step at all.
 */
function setElementStyle(
  history: History,
  address: ElementAddress,
  property: StyleProperty,
  value: StyleValue | undefined,
): History {
  const document = setElementStyleInDoc(history.present.document, address, property, value);
  if (document === history.present.document) return history;
  return step(history, document, { type: "setElementStyle", sectionId: address.sectionId });
}

/**
 * Bold or italic over a selection, and its undo (ADR 0024, ADR 0027).
 *
 * **No inverse is recorded and none is needed**, which is the whole reason ADR 0024 insisted the
 * field stays a plain string: this is a document in, a document out, and the history is a stack of
 * documents. «Deshacer» costs nothing extra here, exactly as it costs nothing for a text edit.
 *
 * `applyMark` and `removeMark` return the identical document when nothing changes — marking the
 * same words twice, or unmarking what was never marked — so a press that means nothing opens no
 * step. The same contract the swatch above keeps.
 */
function setMark(
  history: History,
  address: ElementAddress,
  range: MarkRange,
  mark: Mark,
  on: boolean,
): History {
  const verb = on ? applyMarkInDoc : removeMarkInDoc;
  const document = verb(history.present.document, address, range, mark);
  if (document === history.present.document) return history;
  return step(history, document, { type: "setMark", sectionId: address.sectionId });
}

/**
 * Rule 7's three mobile adjustments, as two verbs and one cause.
 *
 * **One cause for both**, unlike every other pair in this file, because the question the cause
 * answers is "which section was adjusted for mobile" and a swap is not a different kind of act from
 * a hide. `sectionOf` is what reads it, and it asks about sections.
 *
 * **Not a content cause.** A mobile patch says where an element sits, whether it shows on a small
 * screen, and how wide it is there. It writes no word, and the desktop page does not change at all.
 *
 * Neither takes a preset: patches live inside the section's own layout, which is what having one
 * means. Both refuse a section the catalog draws, and the panel does not offer them there.
 */
function setMobilePatch(
  history: History,
  sectionId: string,
  elementId: string,
  edit: MobilePatchEdit,
): History {
  const document = setMobilePatchInDoc(history.present.document, sectionId, elementId, edit);
  if (document === history.present.document) return history;
  return step(history, document, { type: "mobilePatch", sectionId });
}

function moveUpOnMobile(history: History, sectionId: string, elementId: string): History {
  const document = moveUpOnMobileInDoc(history.present.document, sectionId, elementId);
  if (document === history.present.document) return history;
  return step(history, document, { type: "mobilePatch", sectionId });
}

/** «Quitar» on the order and «Volver a lo automático» (sprint 44 día 5): one step each, so «Deshacer»
 * brings back every adjustment the press took away. */
function clearMobile(
  history: History,
  sectionId: string,
  verb: (doc: RetorikaDocument, sectionId: string) => RetorikaDocument,
): History {
  const document = verb(history.present.document, sectionId);
  if (document === history.present.document) return history;
  return step(history, document, { type: "mobilePatch", sectionId });
}

/**
 * One more line in a list, or one line gone.
 *
 * Two verbs rather than one, and a pair rather than a toggle: adding appends a line of markers at
 * the end, removing takes a named one away for good. Neither is a content cause below — a new
 * line carries the catalog's markers and not a word the owner wrote, and taking a line away is
 * not writing either. Whatever the owner did type into it is already recorded by the `editText`
 * that put it there, which is what keeps a delete's toast honest.
 *
 * The line itself is built by the catalog and re-minted by the schema, so neither this module nor
 * the component that draws the control has to know what a valid line is made of.
 */
function addItem(history: History, sectionId: string, slot: string, item: ListItem): History {
  const document = addItemToDoc(history.present.document, sectionId, slot, item);
  return {
    past: [...history.past, history.present].slice(-LIMIT),
    present: { document, cause: { type: "addItem", sectionId } },
    future: [],
    amendable: false,
  };
}

function removeItem(history: History, sectionId: string, slot: string, itemId: string): History {
  const document = removeItemFromDoc(history.present.document, sectionId, slot, itemId);
  return {
    past: [...history.past, history.present].slice(-LIMIT),
    present: { document, cause: { type: "removeItem", sectionId } },
    future: [],
    amendable: false,
  };
}

/**
 * One line moved within its list, as one history entry.
 *
 * **Not amendable**, like every other structural verb here and unlike typing: two presses of the
 * same arrow are two moves an owner would expect to take back one at a time, not one amalgamated
 * step that jumps a photograph three places back.
 */
function moveItem(
  history: History,
  sectionId: string,
  slot: string,
  itemId: string,
  toIndex: number,
): History {
  const document = moveItemInDoc(history.present.document, sectionId, slot, itemId, toIndex);
  return {
    past: [...history.past, history.present].slice(-LIMIT),
    present: { document, cause: { type: "moveItem", sectionId } },
    future: [],
    amendable: false,
  };
}

/**
 * The pages of a site — renamed, reordered, removed.
 *
 * None of the three is a content cause: renaming a page writes no word into any section, and the
 * words a deleted page took with it were recorded by the `editText` that put them there. What a
 * delete owes the person is the count of what pointed at that page, and that is the editor's to
 * ask before dispatching, while «Deshacer» is still on screen.
 *
 * `renamePage` and `movePage` hand back the same document when nothing would change, so pressing
 * a name that is already the name opens no step.
 */
/**
 * A section becomes a page, in one step.
 *
 * The avance is built here rather than in `@retorika/schema`, which may not import the catalog —
 * the same division `insertSection` makes. Its label comes from the catalog's own locale file,
 * because it is interface text that ends up on the published page.
 *
 * The new page's id is read back off the result rather than predicted: only `sectionToPage` knows
 * what it minted, and the cause needs it so the editor can open the page it just made.
 */
function convertSection(history: History, sectionId: string): History {
  const document = sectionToPageInDoc(
    history.present.document,
    sectionId,
    ({ sectionId: id, href }) => teaserSection(id, href, catalogEs["section.teaser.label"]),
  );
  const pageId = document.pages.at(-1)?.id;
  if (!pageId) throw new Error("sectionToPage: the conversion produced no page");
  return step(history, document, { type: "sectionToPage", sectionId, pageId });
}

/** A section to a page that already exists, in one step with every link it carries (ADR 0087). */
function moveToPage(
  history: History,
  sectionId: string,
  pageId: string,
  index: number | undefined,
): History {
  const document = moveSectionToPageInDoc(history.present.document, sectionId, pageId, index);
  return step(history, document, { type: "moveSectionToPage", sectionId, pageId });
}

/**
 * A page per entry, in one step (ADR 0040 §6) — the second way a page is born.
 *
 * The section it is born with is the catalog's, like the avance in `convertSection`: a cover whose
 * headline reads the title field, in the home cover's own composition so the ficha opens the way
 * the site does. The page id is read back off the result, for the reason `convertSection` gives.
 */
function addEntryPage(
  history: History,
  collectionId: string,
  titleField: string,
  title: string,
): History {
  const present = history.present.document;
  const homeCover = present.pages[0]?.sections.find(
    (section) => section.preset.catalogId === "cover",
  );
  const document = addEntryPageToDoc(present, collectionId, titleField, title, (args) =>
    entryPageSection({ ...args, ...(homeCover ? { variantId: homeCover.preset.variantId } : {}) }),
  );
  const pageId = document.pages.at(-1)?.id;
  if (!pageId) throw new Error("addEntryPage: no page was produced");
  return step(history, document, { type: "addEntryPage", collectionId, pageId });
}

/**
 * The conversion folded away, in one step — the other half of ADR 0022's «se puede deshacer».
 *
 * Symmetrical with `convertSection` and deliberately so: the sections come back, the avance goes,
 * the page goes, and one «Deshacer» puts all three back. No catalog factory is needed on the way
 * in, because folding builds nothing — it only puts back what the conversion moved.
 *
 * It does not check whether the page is foldable. `canFoldPage` is what the panel asks before it
 * draws the button, and it is the same code this verb refuses on, so a throw here means something
 * dispatched an action the interface never offered.
 */
function foldPage(history: History, pageId: string): History {
  return step(history, pageToSectionInDoc(history.present.document, pageId), {
    type: "pageToSection",
    pageId,
  });
}

function renamePage(history: History, pageId: string, title: string): History {
  const document = renamePageInDoc(history.present.document, pageId, title);
  if (document === history.present.document) return history;
  return step(history, document, { type: "renamePage", pageId });
}

function movePage(history: History, pageId: string, toIndex: number): History {
  const document = movePageInDoc(history.present.document, pageId, toIndex);
  if (document === history.present.document) return history;
  return step(history, document, { type: "movePage", pageId });
}

/**
 * A page in or out of the menu — the page half of `setSectionInMenu`, and one step like it.
 *
 * Guarded on identity the same way, so the switch pressed twice opens no step. The schema's verb
 * throws for the entry page and for a page drawn per entry; «Páginas» draws no switch for either,
 * so a throw here would mean something dispatched an action the interface never offered.
 */
function setPageInMenu(history: History, pageId: string, inMenu: boolean): History {
  const document = setPageInMenuInDoc(history.present.document, pageId, inMenu);
  if (document === history.present.document) return history;
  return step(history, document, { type: "setPageInMenu", pageId });
}

/**
 * The header's switches, layout and button (ADR 0057) — one step each, guarded on identity like
 * every verb here: the schema's verbs hand back the same document when nothing would change, so a
 * radio pressed on the value it already holds opens no step.
 */
function setHeader(
  history: History,
  patch: Partial<Header> | ((document: RetorikaDocument) => Partial<Header>),
): History {
  const present = history.present.document;
  const document = setHeaderInDoc(present, typeof patch === "function" ? patch(present) : patch);
  if (document === present) return history;
  return step(history, document, { type: "setHeader" });
}

function setHeaderAction(history: History, action: HeaderAction | null): History {
  const document = setHeaderActionInDoc(history.present.document, action);
  if (document === history.present.document) return history;
  return step(history, document, { type: "setHeaderAction" });
}

/** One step per background put, changed or taken off; the same value back opens none. */
function setBackground(
  history: History,
  scope: BackgroundScope,
  background: Background | null,
): History {
  const document = setBackgroundInDoc(history.present.document, scope, background);
  if (document === history.present.document) return history;
  return step(
    history,
    document,
    scope.kind === "section"
      ? { type: "setBackground", sectionId: scope.sectionId }
      : { type: "setBackground" },
  );
}

function sameLabel(cause: SnapshotCause, target: MenuLabelTarget): boolean {
  if (cause?.type !== "setMenuLabel") return false;
  if (cause.target.kind === "page" && target.kind === "page") {
    return cause.target.pageId === target.pageId;
  }
  if (cause.target.kind === "section" && target.kind === "section") {
    return cause.target.sectionId === target.sectionId;
  }
  return false;
}

/**
 * An entry's own words, typed into «Se lee como…». **Amended while the owner keeps typing into the
 * same entry**, exactly as `editText` amends a field of the canvas: «Carta» is one step and one
 * press of «Deshacer», not five. The panel dispatches only labels the schema accepts — two to twenty
 * letters, or none — so a keystroke that leaves one letter in the box writes nothing and the
 * previous valid label stands until the next one.
 */
function setMenuLabel(history: History, target: MenuLabelTarget, label: string | null): History {
  const document = setMenuLabelInDoc(history.present.document, target, label);
  if (document === history.present.document) return history;
  const present: Snapshot = { document, cause: { type: "setMenuLabel", target } };
  if (history.amendable && sameLabel(history.present.cause, target)) {
    return { ...history, present, future: [], amendable: true };
  }
  return {
    past: [...history.past, history.present].slice(-LIMIT),
    present,
    future: [],
    amendable: true,
  };
}

function deletePage(
  history: History,
  pageId: string,
  links: readonly { sectionId: string; elementId: string }[] = [],
): History {
  // Hidden first, then deleted: a link on the page itself goes with it either way, and `hideLinks`
  // hands back the same document when there is nothing to hide.
  const hidden = hideLinks(history.present.document, links);
  return step(history, deletePageFromDoc(hidden, pageId), {
    type: "deletePage",
    pageId,
  });
}

/**
 * The seven collection verbs (ADR 0033), each the same two lines: call the schema's verb, and push a
 * step unless it handed back the identical document.
 *
 * **The cardinality refusals are not caught here, and that is the decision.** `addEntry` and
 * `removeEntry` throw when a bound section would fall outside its range — and the panel asks
 * `entryCountBlock` *before* offering the control, so the throw is a backstop and not a path the
 * owner can walk into. Catching it here would turn a refusal into a press that silently did nothing,
 * which is the dead button this editor has refused since sprint 1.
 */
function addCollection(history: History, name: string): History {
  return step(history, addCollectionToDoc(history.present.document, name), {
    type: "addCollection",
    // Minted inside the verb, so the cause names what was actually created rather than what the
    // caller guessed it would be called.
    collectionId: mintCollectionId(history.present.document, name),
  });
}

function renameCollection(history: History, collectionId: string, name: string): History {
  const document = renameCollectionInDoc(history.present.document, collectionId, name);
  if (document === history.present.document) return history;
  return step(history, document, { type: "renameCollection", collectionId });
}

function deleteCollection(history: History, collectionId: string): History {
  return step(history, deleteCollectionFromDoc(history.present.document, collectionId), {
    type: "deleteCollection",
    collectionId,
  });
}

function addEntry(
  history: History,
  collectionId: string,
  fields: Record<string, EntryField>,
): History {
  return step(history, addEntryToDoc(history.present.document, collectionId, fields), {
    type: "addEntry",
    collectionId,
  });
}

function setEntryField(
  history: History,
  collectionId: string,
  entryId: string,
  field: string,
  value: EntryField,
): History {
  const document = setEntryFieldInDoc(
    history.present.document,
    collectionId,
    entryId,
    field,
    value,
  );
  if (document === history.present.document) return history;
  return step(history, document, { type: "setEntryField", collectionId, entryId });
}

/** «Quitar la foto» of a ficha (sprint 44 día 7, ADR 0093): the field goes, one step; the card shows
 * the hole or nothing, never the template's. The cause is the field's, like setting one. */
function removeEntryPhoto(
  history: History,
  collectionId: string,
  entryId: string,
  field: string,
): History {
  const document = removeEntryPhotoInDoc(history.present.document, collectionId, entryId, field);
  if (document === history.present.document) return history;
  return step(history, document, { type: "setEntryField", collectionId, entryId });
}

function removeEntry(history: History, collectionId: string, entryId: string): History {
  return step(history, removeEntryFromDoc(history.present.document, collectionId, entryId), {
    type: "removeEntry",
    collectionId,
  });
}

function moveEntry(
  history: History,
  collectionId: string,
  entryId: string,
  toIndex: number,
): History {
  const document = moveEntryInDoc(history.present.document, collectionId, entryId, toIndex);
  if (document === history.present.document) return history;
  return step(history, document, { type: "moveEntry", collectionId });
}

/**
 * The three that change a section (ADR 0033 §2 and §7).
 *
 * `collectionFromList` mints the collection's id inside the verb, so the cause is read back off the
 * document it produced rather than guessed at here — which is also the only way to name it, since
 * `mintCollectionId` is what decides whether it is `col-servicios` or `col-servicios-2`.
 */
function collectionFromList(
  history: History,
  sectionId: string,
  slot: string,
  name: string,
): History {
  const document = collectionFromListInDoc(history.present.document, sectionId, slot, name);
  const minted = document.collections[document.collections.length - 1]?.id;
  if (!minted) throw new Error("collectionFromList: the verb produced no collection");
  return step(history, document, { type: "collectionFromList", sectionId, collectionId: minted });
}

function bindList(
  history: History,
  sectionId: string,
  slot: string,
  collectionId: string,
): History {
  const document = bindListInDoc(
    history.present.document,
    sectionId,
    slot,
    collectionId,
    presetFor,
  );
  if (document === history.present.document) return history;
  return step(history, document, { type: "bindList", sectionId, collectionId });
}

function unbindList(history: History, sectionId: string, slot: string): History {
  // A card whose entry has no photograph gets what the catalog says a card without one shows — the
  // hole where it is required, nothing where it is optional — never the template's (ADR 0093).
  const document = unbindListInDoc(history.present.document, sectionId, slot, cardHole);
  if (document === history.present.document) return history;
  return step(history, document, { type: "unbindList", sectionId });
}

/** What a drag or a pull begun in a catalog section asked for, written once the section is the
 * hand's (sprint 41 día 3). */
export interface DoorLanding {
  readonly elementId: string;
  readonly edit: PlacementEdit;
  readonly letter?:
    | { readonly writes: boolean; readonly value: StyleValue | undefined }
    | undefined;
}

/** One snapshot pushed onto the stack, which every verb above does identically. */
function step(history: History, document: RetorikaDocument, cause: SnapshotCause): History {
  return {
    past: [...history.past, history.present].slice(-LIMIT),
    present: { document, cause },
    future: [],
    amendable: false,
  };
}

function undo(history: History): History {
  const previous = history.past.at(-1);
  if (!previous) return history;
  return {
    past: history.past.slice(0, -1),
    // The snapshot goes back exactly as it was, cause included. It used to be restored with a
    // null cause to stop the next keystroke merging into the step just undone; `amendable` does
    // that now, and keeping the cause is what lets `wasSectionEverEdited` still see that someone
    // wrote here — which it could not, once the only record of an edit was a step undone and
    // redone.
    present: previous,
    future: [history.present, ...history.future],
    amendable: false,
  };
}

function redo(history: History): History {
  const [next, ...rest] = history.future;
  if (!next) return history;
  return {
    past: [...history.past, history.present],
    present: next,
    future: rest,
    amendable: false,
  };
}

/**
 * One action against one variant's history.
 *
 * A `switch` that returns from every arm, and not the chain of ternaries this replaced. That chain
 * ended in `: redo(history)`, which made it the default: a verb added to `HistoryAction` without
 * its own branch type-checked perfectly and **performed a redo** — silently, on an action that
 * looks nothing like one. The `never` below is what turns that into a compile error naming the
 * type that was forgotten, which is the only place this can be caught for free. Two verbs arrive
 * this sprint, which is what made a latent trap worth defusing rather than testing around.
 */
function apply(history: History, action: HistoryAction): History {
  switch (action.type) {
    case "editText":
      return editText(history, action.address, action.text, action.marks);
    case "deleteSection":
      return deleteSection(history, action.sectionId);
    case "duplicateSection":
      return duplicateSection(history, action.sectionId);
    case "moveSection":
      return moveSection(history, action.sectionId, action.toIndex);
    case "insertSection":
      return insertSection(history, action.section, action.index, action.pageId);
    case "setImage":
      return setImage(history, action.address, action.src, action.alt);
    case "fillSlot":
      return fillSlot(history, action.fill);
    case "clearSlot":
      return clearSlot(history, action.address);
    case "setSectionInMenu":
      return setSectionInMenu(history, action.sectionId, action.inMenu);
    case "setTheme":
      return setTheme(history, action.theme, action.palette);
    case "setEpoch":
      return setEpoch(history, action.epoch, action.theme, action.palette);
    case "fixDestinations": {
      // Names no section: it may touch several, and nothing that asks a cause for its section (the
      // toast, `wasSectionEverEdited`) is about a link's href.
      const document = fixDestinationsInDoc(history.present.document);
      if (document === history.present.document) return history;
      return step(history, document, { type: "fixDestinations" });
    }
    case "attachFile": {
      // The record first: `addFile` keeps only the files a link still names, so pointing the link
      // second would have it drop the file it is about to name — the new one is kept by id.
      const withFile = addFile(history.present.document, action.file);
      const document = action.fill ? fillSlotInDoc(withFile, action.fill) : withFile;
      return step(history, document, {
        type: "attachFile",
        ...(action.fill ? { sectionId: action.fill.sectionId } : {}),
      });
    }
    case "hideLinks": {
      const document = hideLinks(history.present.document, action.links);
      if (document === history.present.document) return history;
      return step(history, document, { type: "hideLinks" });
    }
    case "chooseFamily":
      return chooseFamily(history, action.key, action.theme);
    case "settleChooser":
      return settleChooser(history);
    case "discardChooser":
      return discardChooser(history);
    case "adjustColour":
      return adjustColour(history, action.field, action.theme, action.palette);
    case "settleColour":
      return settleColour(history);
    case "addOwnFont":
      return addOwnFont(history, action.font, action.theme);
    case "removeOwnFont":
      return removeOwnFont(history, action.fontId);
    case "setSiteDescription":
      return setSiteField(history, "siteDescription", action.text.trim(), {
        type: "setSiteDescription",
      });
    case "setSiteUrl":
      return setSiteField(history, "siteUrl", action.url, { type: "setSiteUrl" });
    case "setVariant":
      return setVariant(history, action.sectionId, action.variantId);
    case "escalateSection":
      return escalateSection(history, action.sectionId, action.boxes, action.landing);
    case "setPlacement":
      return setPlacement(history, action.sectionId, action.elementId, action.edit);
    case "shapeElement":
      return shapeElement(
        history,
        action.sectionId,
        action.elementId,
        action.edit,
        { writes: action.writesLetter, value: action.fontSize },
        action.ratio,
      );
    case "setImageFocus": {
      // A photograph's point is not where it sits: no content cause, no placement cause. Its own
      // step, so one «Deshacer» gives the crop back as it was.
      const document = setImageFocusInDoc(history.present.document, action.address, action.focus);
      if (document === history.present.document) return history;
      return step(history, document, {
        type: "setElementStyle",
        sectionId: action.address.sectionId,
      });
    }
    case "bringToFront":
    case "sendToBack": {
      const verb = action.type === "bringToFront" ? bringToFrontInDoc : sendToBackInDoc;
      const document = verb(history.present.document, action.sectionId, action.elementId);
      if (document === history.present.document) return history;
      return step(history, document, { type: "setPlacement", sectionId: action.sectionId });
    }
    case "clearPhotoShape": {
      const document = setPhotoShapeInDoc(
        history.present.document,
        action.sectionId,
        action.elementId,
        undefined,
      );
      if (document === history.present.document) return history;
      return step(history, document, { type: "setPlacement", sectionId: action.sectionId });
    }
    case "setMobilePatch":
      return setMobilePatch(history, action.sectionId, action.elementId, action.edit);
    case "setElementStyle":
      return setElementStyle(history, action.address, action.property, action.value);
    case "setMark":
      return setMark(history, action.address, action.range, action.mark, action.on);
    case "moveUpOnMobile":
      return moveUpOnMobile(history, action.sectionId, action.elementId);
    case "clearMobileOrder":
      return clearMobile(history, action.sectionId, clearMobileOrderInDoc);
    case "clearMobilePatches":
      return clearMobile(history, action.sectionId, clearMobilePatchesInDoc);
    case "revertSection":
      return revertSection(history, action.sectionId, action.decisions);
    case "addItem":
      return addItem(history, action.sectionId, action.slot, action.item);
    case "removeItem":
      return removeItem(history, action.sectionId, action.slot, action.itemId);
    case "moveItem":
      return moveItem(history, action.sectionId, action.slot, action.itemId, action.toIndex);
    case "sectionToPage":
      return convertSection(history, action.sectionId);
    case "moveSectionToPage":
      return moveToPage(history, action.sectionId, action.pageId, action.index);
    case "addEntryPage":
      return addEntryPage(history, action.collectionId, action.titleField, action.title);
    case "pageToSection":
      return foldPage(history, action.pageId);
    case "renamePage":
      return renamePage(history, action.pageId, action.title);
    case "movePage":
      return movePage(history, action.pageId, action.toIndex);
    case "setPageInMenu":
      return setPageInMenu(history, action.pageId, action.inMenu);
    case "deletePage":
      return deletePage(history, action.pageId, action.hideLinks);
    case "setHeader":
      return setHeader(history, action.patch);
    case "setHeaderAction":
      return setHeaderAction(history, action.action);
    case "setBackground":
      return setBackground(history, action.scope, action.background);
    case "setMenuLabel":
      return setMenuLabel(history, action.target, action.label);
    case "addCollection":
      return addCollection(history, action.name);
    case "renameCollection":
      return renameCollection(history, action.collectionId, action.name);
    case "deleteCollection":
      return deleteCollection(history, action.collectionId);
    case "addEntry":
      return addEntry(history, action.collectionId, action.fields);
    case "removeEntryPhoto":
      return removeEntryPhoto(history, action.collectionId, action.entryId, action.field);
    case "setEntryPhotoFocus": {
      // The point of a ficha's photograph (sprint 44 día 8): one step, like an element's.
      const document = setEntryPhotoFocusInDoc(
        history.present.document,
        action.collectionId,
        action.entryId,
        action.field,
        action.focus,
      );
      if (document === history.present.document) return history;
      return step(history, document, {
        type: "setEntryField",
        collectionId: action.collectionId,
        entryId: action.entryId,
      });
    }
    case "setEntryField":
      return setEntryField(
        history,
        action.collectionId,
        action.entryId,
        action.field,
        action.value,
      );
    case "putEntryPhoto": {
      const document = putEntryPhotoInDoc(
        history.present.document,
        action.collectionId,
        action.entryId,
        action.field,
        action.value,
        photoLeafPlaces(history.present.document, action.collectionId, action.field),
      );
      return step(history, document, {
        type: "setEntryField",
        collectionId: action.collectionId,
        entryId: action.entryId,
      });
    }
    case "putCardPhoto": {
      // Against the document as it is when the photograph lands (it is prepared first, which takes a
      // moment): a card taken away meanwhile has nowhere to put it, and nothing happens.
      const found = findSection(history.present.document, action.sectionId);
      const list = found?.section.content.find((element) => element.slot === action.item.list);
      if (!list?.items?.some((item) => item.id === action.item.id)) return history;
      return fillSlot(history, {
        sectionId: action.sectionId,
        item: action.item,
        slot: action.slot,
        occurrence: 0,
        role: "image",
        value: action.value,
        slotOrder: [...action.slotOrder],
      });
    }
    case "removeEntry":
      return removeEntry(history, action.collectionId, action.entryId);
    case "moveEntry":
      return moveEntry(history, action.collectionId, action.entryId, action.toIndex);
    case "collectionFromList":
      return collectionFromList(history, action.sectionId, action.slot, action.name);
    case "bindList":
      return bindList(history, action.sectionId, action.slot, action.collectionId);
    case "unbindList":
      return unbindList(history, action.sectionId, action.slot);
    case "undo":
      return undo(history);
    case "redo":
      return redo(history);
  }
  const unhandled: never = action;
  throw new Error(`documentHistory: unhandled action ${JSON.stringify(unhandled)}`);
}

export function historiesReducer(state: Histories, action: HistoryAction): Histories {
  const history = state[action.variant];
  if (!history) throw new Error(`documentHistory: no variant ${action.variant}`);

  const next = apply(history, action);

  // Undo with nothing to undo changes nothing, and must not make React re-render the preview.
  if (next === history) return state;
  return state.map((entry, index) => (index === action.variant ? next : entry));
}

/**
 * Whether a section's content was ever edited by the user in this session — ADR 0014's own
 * condition for a delete's undo toast to stay put instead of fading, moved unchanged from the
 * confirmation dialog it used to gate. Not a new field: it is exactly what the history already
 * tracks, walked through every step still reachable by undo or redo. `future` is included on
 * purpose: undoing an edit moves its cause there, not out of existence, and the edit still
 * happened this session even while its step is the one a redo would restore. A section deleted
 * more than fifty steps after its last edit reports as untouched — the same horizon the
 * fifty-step cap already draws for everything else — and so does one whose only edit was undone
 * and then overwritten by a later action, which clears `future` the same way it always has.
 *
 * Only the causes that put *content* there count — deliberately narrower than "any cause naming
 * this section". ADR 0014 asks about what the user contributed, not any structural action the
 * section was ever subject to: being deleted-and-undone, moved, or the original side of a
 * duplicate does not write anything. That distinction stopped being academic the moment
 * duplicateSection arrived — its cause names the *original* section's id too, and that original's
 * own content never changed just because it was copied, so a looser check would have marked it
 * edited for no reason.
 *
 * `setImage` counts alongside `editText`: uploading a photo is the most deliberate thing anyone
 * does in this editor, and losing one to a toast that faded after six seconds would be worse
 * than losing a sentence. `fillSlot` and `clearSlot` count for the same reason — both are the
 * owner deciding what this section says, one by writing and one by taking something off the
 * page, and the writing they took off is still in the document behind it.
 *
 * **`setVariant` does not count**, and it is the first cause that names a section without being
 * about its content. Choosing a different composition rewrites one string, `preset.variantId`, and
 * moves no element — it is the same kind of act as moving the section up the page, which has never
 * counted either. A delete toast should not stop fading because someone tried two layouts on a
 * section they never wrote a word into.
 */
/** The causes that mean the owner worked on a section's content, as opposed to moving, copying
 * or removing the section itself. Kept as a list rather than a growing chain of `||`, so adding
 * a verb is a decision about which side of that line it falls on. */
const CONTENT_CAUSES = [
  "editText",
  "setImage",
  "fillSlot",
  "clearSlot",
  "setMark",
  // The three of ADR 0033 that move a section's own words — into a list, or back out of one. The
  // four that change a *collection* are not here: a bound section's words live in the list, so
  // deleting that section loses none of them and a persistent toast would be about content the
  // delete does not touch.
  "collectionFromList",
  "bindList",
  "unbindList",
] as const;

/**
 * Which section a cause is about, or `undefined` when it is about none.
 *
 * Every cause used to name a section one of two ways — an `address` or a bare `sectionId` — and
 * the check below read that as an either/or. `setTheme` is the first that names neither, because
 * it is about the document, so the either/or had to become a three-way answer rather than a
 * narrowing that happens to still compile. Written as one function so the next document-level
 * verb needs no change here at all: it lands in the third case by default, and the default is
 * "belongs to no section", which is the safe answer for a question about one section's content.
 */
function sectionOf(cause: NonNullable<SnapshotCause>): string | undefined {
  if ("address" in cause) return cause.address.sectionId;
  if ("sectionId" in cause) return cause.sectionId;
  return undefined;
}

/**
 * Whether anybody has moved or resized an element in this section's own grid.
 *
 * **The question the document stopped being able to answer** (ADR 0050, sprint 25 día 2).
 * `revertImpact` used to derive it by re-drawing the catalog's layout and comparing; escalation now
 * measures the live page to write its eight-pixel rows, so a freshly escalated section matches no
 * re-derivation and the comparison would report work nobody did. The undo history holds the act
 * itself, which is both the honest source and the one that cannot drift: it answers «did somebody
 * lay this out by hand», not «does the document differ from a guess».
 *
 * Past, present and future, like `wasSectionEverEdited` and for the same reason: a move that has
 * been undone was still made, and the dialog's job is to warn rather than to be clever. Pressing
 * «Volver a la original» after undoing every move therefore still asks, which is the safe side of
 * the only wrong answer that costs anything.
 */
export function wasPlacementEverMoved(history: History, sectionId: string): boolean {
  const steps = [...history.past, history.present, ...history.future];
  return steps.some(
    (step) => step.cause?.type === "setPlacement" && sectionOf(step.cause) === sectionId,
  );
}

export function wasSectionEverEdited(history: History, sectionId: string): boolean {
  const steps = [...history.past, history.present, ...history.future];
  return steps.some((step) => {
    const cause = step.cause;
    if (!cause) return false;
    if (!(CONTENT_CAUSES as readonly string[]).includes(cause.type)) return false;
    return sectionOf(cause) === sectionId;
  });
}
