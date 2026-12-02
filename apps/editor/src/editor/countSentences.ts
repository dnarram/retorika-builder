import es from "../locales/es.json" with { type: "json" };

/**
 * **A number in a sentence is true for every value it can take** (sprint 42 día 7): the word beside
 * it comes from the same number, one key for one and another for the rest, so «1 fichas» and «saldrán
 * 1 páginas» cannot be written. The unit is in the sentence on both sides of the choice.
 */
function counted(n: number, one: keyof typeof es, many: keyof typeof es): string {
  return n === 1 ? es[one] : es[many].replace("{n}", String(n));
}

/** «· 3 fichas» beside a list's name in «Listas». */
export function entriesCount(n: number): string {
  return counted(n, "editor.collections.count.one", "editor.collections.count.many");
}

/** What a list with a page per entry writes on download, said in «Listas». */
export function entryPagesSentence(n: number): string {
  return counted(
    n,
    "editor.collections.entryPage.has.one",
    "editor.collections.entryPage.has.many",
  );
}

/**
 * What «Páginas» says a page per entry writes: **the list's fichas**, one file each. It used to be
 * the download's whole count of files — the first page included — said as «páginas, una por cada
 * ficha»: 13 for a list of 12 (sprint 42 día 7, the inventory's finding).
 */
export function downloadedEntriesSentence(n: number, list: string): string {
  return counted(n, "editor.pages.downloaded.one", "editor.pages.downloaded.many").replace(
    "{list}",
    list,
  );
}
