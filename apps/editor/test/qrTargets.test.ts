import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseDocument, type RetorikaDocument } from "@retorika/schema";
import { describe, expect, it } from "vitest";
import { qrFor, qrTargets } from "../src/editor/qrTargets.ts";

/**
 * **What a QR can lead to** (ADR 0095, sprint 45 día 11; decision *h*): only what the site has. The web and its
 * PDFs need the address written in «Compartir»; a WhatsApp chat is a visible button that leads to one.
 */
const fixture = (name: string): RetorikaDocument =>
  parseDocument(
    JSON.parse(
      readFileSync(
        join(import.meta.dirname, "../../../fixtures/documents", `${name}.json`),
        "utf8",
      ),
    ),
  );
// A WhatsApp button and two PDFs, and no address.
const attached = fixture("archivo-adjunto");
const withUrl = { ...attached, siteUrl: "https://barberiaelcorte.es" };

describe("qrTargets", () => {
  it("offers WhatsApp alone without an address, and says the web and the PDFs need one", () => {
    const { targets, missingUrl } = qrTargets(attached);
    expect(targets.map((target) => target.id)).toEqual(["whatsapp-34612345678"]);
    expect(targets[0]).toMatchObject({
      label: "WhatsApp +34612345678",
      url: "https://wa.me/34612345678",
      fileName: "qr-whatsapp-34612345678.svg",
    });
    expect(missingUrl).toBe(true);
  });

  it("offers the web, the chat and each PDF once the address is written, at their published paths", () => {
    const { targets, missingUrl } = qrTargets(withUrl);
    expect(missingUrl).toBe(false);
    expect(
      targets.map((target) => [target.label, target.url, target.caption, target.fileName]),
    ).toEqual([
      ["Tu web", "https://barberiaelcorte.es", "barberiaelcorte.es", "qr-web.svg"],
      [
        "WhatsApp +34612345678",
        "https://wa.me/34612345678",
        "WhatsApp +34612345678",
        "qr-whatsapp-34612345678.svg",
      ],
      [
        "Lista de precios.pdf (PDF)",
        "https://barberiaelcorte.es/archivos/lista-de-precios.pdf",
        "barberiaelcorte.es/archivos/lista-de-precios.pdf",
        "qr-lista-de-precios.svg",
      ],
      [
        "Carta de otoño.pdf (PDF)",
        "https://barberiaelcorte.es/archivos/carta-de-otono.pdf",
        "barberiaelcorte.es/archivos/carta-de-otono.pdf",
        "qr-carta-de-otono.svg",
      ],
    ]);
  });

  it("offers nothing a visitor cannot reach: a hidden button's chat is no QR", () => {
    const hidden = {
      ...attached,
      pages: attached.pages.map((page) => ({
        ...page,
        sections: page.sections.map((section) => ({
          ...section,
          content: section.content.map((element) =>
            element.value?.kind === "link" && element.value.href.includes("wa.me")
              ? { ...element, hidden: true }
              : element,
          ),
        })),
      })),
    };
    expect(qrTargets(hidden).targets).toEqual([]);
  });
});

describe("qrFor", () => {
  it("writes the business's name and where it leads under the code, in the theme's colours", () => {
    const web = qrTargets(withUrl).targets[0];
    if (!web) throw new Error("no web target");
    const { svg, colours } = qrFor(withUrl, web);
    expect(svg).toContain(`>${withUrl.siteName}</text>`);
    expect(svg).toContain(">barberiaelcorte.es</text>");
    expect(svg).toContain(`<path fill="${colours.modules}"`);
    expect(colours.modulesFrom).toBe("fill");
  });
});
