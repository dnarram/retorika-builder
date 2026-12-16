"use client";

import { useId } from "react";
import { createPortal } from "react-dom";
import type { SiteReport } from "../editor/siteReport.ts";
import { useFocusTrap } from "../editor/useFocusTrap.ts";
import es from "../locales/es.json" with { type: "json" };

/**
 * **The «Informe de la web», on screen and on paper** (ADR 0096, sprint 45 día 12). After a download a quiet
 * notice says the site was downloaded and offers the sheet; the sheet is a dialog the owner prints from the
 * browser. **Printing prints the sheet and nothing else**: it is portalled to `body` under
 * `#rb-site-report`, and the editor's one `@media print` rule (`globals.css`) hides every other child of
 * `body` while it is there — the chrome's rule, never the published site's, which has none.
 */

export const REPORT_ROOT_ID = "rb-site-report";

/** The notice after a download: polite, it takes no focus and covers nothing a hand presses. */
export function DownloadedNotice({
  onOpen,
  onDismiss,
}: {
  /** Absent when the sheet could not be made: the notice says the download, and nothing it cannot show. */
  onOpen: (() => void) | undefined;
  onDismiss: () => void;
}) {
  return (
    <div
      role="status"
      data-testid="downloaded-notice"
      className="pointer-events-auto fixed bottom-4 left-1/2 z-10 flex max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-3 rounded-ui border border-ui-border bg-white px-4 py-2.5 text-[13px] text-ui-ink shadow-ui-2"
    >
      <span>{es["report.notice"]}</span>
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          className="ui-interactive cursor-pointer rounded-ui-sm border-0 bg-transparent p-0 font-semibold text-ui-brand-deep underline"
        >
          {es["report.open"]}
        </button>
      ) : null}
      <button
        type="button"
        aria-label={es["report.dismiss"]}
        onClick={onDismiss}
        className="ui-interactive cursor-pointer rounded-ui-sm border-0 bg-transparent px-1 text-[16px] leading-none text-ui-muted"
      >
        ×
      </button>
    </div>
  );
}

export function SiteReportSheet({ report, onClose }: { report: SiteReport; onClose: () => void }) {
  const titleId = useId();
  const container = useFocusTrap(true, onClose);
  return createPortal(
    <div
      id={REPORT_ROOT_ID}
      className="fixed inset-0 z-20 flex items-center justify-center bg-[#0F172A]/45 p-5"
    >
      <div
        ref={container}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        data-report-sheet=""
        className="max-h-full w-full max-w-[620px] overflow-y-auto rounded-2xl bg-white p-7 text-ui-ink shadow-[0_20px_60px_rgba(15,23,42,0.28)]"
      >
        <h2 id={titleId} className="m-0 text-[20px] font-bold">
          {report.title}
        </h2>
        <p className="mt-1 mb-0 text-[13px] text-ui-muted">{report.subtitle}</p>

        <h3 className="mt-5 mb-2 text-[13px] font-bold tracking-[0.06em] text-ui-muted uppercase">
          {es["report.siteHeading"]}
        </h3>
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-[14px] leading-snug">
          {report.site.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>

        <h3 className="mt-5 mb-2 text-[13px] font-bold tracking-[0.06em] text-ui-muted uppercase">
          {es["report.pagesHeading"]}
        </h3>
        <table className="w-full border-collapse text-[14px]" data-testid="report-pages">
          <tbody>
            {report.pages.map((page) => (
              <tr key={page.path} className="border-t border-ui-border">
                <td className="py-1.5 pr-3 font-mono text-[13px]">{page.path}</td>
                <td className="py-1.5 text-right tabular-nums">{page.weight}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h3 className="mt-5 mb-2 text-[13px] font-bold tracking-[0.06em] text-ui-muted uppercase">
          {es["report.engineHeading"]}
        </h3>
        {report.engine.map((line) => (
          <p key={line} className="mt-0 mb-1.5 text-[14px] leading-snug">
            {line}
          </p>
        ))}

        <div className="mt-6 flex justify-end gap-2" data-report-chrome="">
          <button
            type="button"
            onClick={onClose}
            className="h-10 cursor-pointer rounded-[10px] border border-ui-border bg-white px-4 text-[14px] font-semibold text-ui-ink"
          >
            {es["report.close"]}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="h-10 cursor-pointer rounded-[10px] border-0 bg-ui-brand px-5 text-[14px] font-semibold text-white"
          >
            {es["report.print"]}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
