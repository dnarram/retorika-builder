/**
 * **The most `/api/download` reads in one request** (sprint 44 día 2): the body whole, every part
 * included, checked against `Content-Length` before a byte is parsed. Here rather than in the route
 * because the editor has to judge the same number before it sends anything — a Next route module may
 * export only its handlers — and two copies of one limit are two numbers that drift.
 *
 * **It is one limit, not three.** The route never caps the photographs at 12 MiB on their own: the
 * three shares below are how the total was reasoned, each added the day its kind of file arrived, and
 * a site with no fonts and no PDF may send 37 MiB of photographs. The total is David's to change.
 *
 * - **12 MiB** for the document and the photographs (ADR 0018): the browser has already resized each
 *   to 1600 px and re-encoded it, so a photograph lands in the low hundreds of kilobytes.
 * - **10 MiB** for the owner's own fonts at their worst, which is exact because their caps are hard
 *   (sprint 29 día 5): two families, two faces each at 2 MiB, and a licence of 1 MiB beside each.
 * - **15 MiB** for the PDFs a button leads to (ADR 0091): three of 5 MiB.
 *
 * The body is read whole (`formData()`), so this is also the memory one request may take on the
 * server: measured on `next start` in ADR 0091 §6, and on Render with `scripts/download-memory.mjs`.
 */
export const MAX_DOWNLOAD_BODY_BYTES = (12 + 10 + 15) * 1024 * 1024;
