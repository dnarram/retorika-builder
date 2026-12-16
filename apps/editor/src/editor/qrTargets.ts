import { encodeQr, qrColours, qrSvg } from "@retorika/qr";
import {
  type ContentElement,
  destinationKind,
  destinationText,
  publishedFilePaths,
  type RetorikaDocument,
  referencedFileIds,
} from "@retorika/schema";
import es from "../locales/es.json" with { type: "json" };

/**
 * **What a QR can lead to, from what the site has** (ADR 0095, sprint 45 día 11; decision *h*): the web, a
 * WhatsApp chat, a PDF of the site — **only what exists**. The web and its PDFs need the address the owner
 * wrote in «Compartir» (`siteUrl`), since a QR is an address; without it there is no QR of either, and the
 * panel says so. A WhatsApp chat is a button of the site that leads to one (`https://wa.me/…`), one QR per
 * number. Nothing here is stored: the list is read from the document each time it is drawn.
 */
export interface QrTarget {
  id: string;
  kind: "web" | "whatsapp" | "file";
  /** What the option says in the panel. */
  label: string;
  /** What the QR encodes. */
  url: string;
  /** The line written under the code: where it leads, readable without scanning it. */
  caption: string;
  /** The name the downloaded file takes. */
  fileName: string;
}

export interface QrTargets {
  targets: QrTarget[];
  /** True when the web and its PDFs have no QR because the site has no address yet. */
  missingUrl: boolean;
}

function visibleHrefs(elements: readonly ContentElement[], out: string[]): void {
  for (const element of elements) {
    if (element.hidden) continue;
    if (element.value?.kind === "link") out.push(element.value.href);
    for (const item of element.items ?? []) visibleHrefs(item.elements, out);
  }
}

const withoutScheme = (url: string) => url.replace(/^https:\/\//, "");

export function qrTargets(doc: RetorikaDocument): QrTargets {
  const targets: QrTarget[] = [];
  const site = doc.siteUrl;
  if (site) {
    targets.push({
      id: "web",
      kind: "web",
      label: es["editor.share.qr.web"],
      url: site,
      caption: withoutScheme(site),
      fileName: "qr-web.svg",
    });
  }
  const hrefs: string[] = [];
  for (const page of doc.pages)
    for (const section of page.sections) visibleHrefs(section.content, hrefs);
  const numbers = [
    ...new Set(hrefs.filter((href) => destinationKind(href) === "whatsapp").map(destinationText)),
  ];
  for (const number of numbers) {
    const digits = number.replace(/\D/g, "");
    targets.push({
      id: `whatsapp-${digits}`,
      kind: "whatsapp",
      label: es["editor.share.qr.whatsapp"].replace("{number}", number),
      url: `https://wa.me/${digits}`,
      caption: es["editor.share.qr.whatsapp"].replace("{number}", number),
      fileName: `qr-whatsapp-${digits}.svg`,
    });
  }
  if (site) {
    const paths = publishedFilePaths(doc);
    for (const id of referencedFileIds(doc)) {
      const file = doc.files?.find((candidate) => candidate.id === id);
      const path = paths.get(id);
      if (!file || !path) continue;
      const url = `${site}/${path}`;
      targets.push({
        id: `file-${id}`,
        kind: "file",
        label: es["editor.share.qr.file"].replace("{name}", file.name),
        url,
        caption: withoutScheme(url),
        fileName: `qr-${path.replace(/^archivos\//, "").replace(/\.pdf$/, "")}.svg`,
      });
    }
  }
  return { targets, missingUrl: !site };
}

/** The SVG an owner downloads for a target: the code in the theme's colours, the name and where it leads. */
export function qrFor(doc: RetorikaDocument, target: QrTarget) {
  const colours = qrColours({
    surface: doc.theme["color.surface"],
    ink: doc.theme["color.ink"],
    primary: doc.theme["color.primary"],
    fill: doc.theme["color.fill"],
  });
  return {
    colours,
    svg: qrSvg(encodeQr(target.url), { ...colours, lines: [doc.siteName, target.caption] }),
  };
}
