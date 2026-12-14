import AxeBuilder from "@axe-core/playwright";
import { type Browser, chromium } from "@playwright/test";
import type { RetorikaDocument } from "@retorika/schema";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { render } from "../src/index.ts";
import { closeCombination, openHtml } from "./browser-fixtures.ts";
import { loadCorpus } from "./corpus.ts";

/**
 * **The carta's photographs, measured in Chromium** (sprint 44 día 9). The a11y suite's combinations draw
 * every section with the catalog's own cards, which carry no photograph, so the new drawing is opened
 * here on `carta-con-fotos`: axe at its serious bar, nothing past the page's width, a service's
 * photograph above its name at 4:3, and a dish's square to the left of its line — at 320, 768 and 1280.
 */

const fixture = (): RetorikaDocument => {
  const found = loadCorpus().find((entry) => entry.name === "carta-con-fotos");
  if (!found) throw new Error("no corpus fixture carta-con-fotos");
  return found.document;
};

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser?.close();
});

describe("the carta's photographs, in Chromium", () => {
  for (const width of [320, 768, 1280]) {
    it(`reads, fits and draws them where they go, at ${width}`, async () => {
      const page = await openHtml(browser, render(fixture(), "html").html, width, `carta-${width}`);
      try {
        await page.evaluate(() =>
          Promise.all(
            [...document.images].map((img) => {
              img.loading = "eager";
              return img.decode().catch(() => undefined);
            }),
          ),
        );
        const results = await new AxeBuilder({ page }).analyze();
        const serious = results.violations.filter(
          (rule) => rule.impact === "serious" || rule.impact === "critical",
        );
        expect(serious.map((rule) => `${rule.id}: ${rule.help}`)).toEqual([]);

        const read = await page.evaluate(() => {
          const box = (selector: string) => {
            const node = document.querySelector(selector);
            if (!node) throw new Error(`no ${selector}`);
            const rect = node.getBoundingClientRect();
            return {
              left: rect.left,
              right: rect.right,
              top: rect.top,
              bottom: rect.bottom,
              width: rect.width,
              height: rect.height,
            };
          };
          return {
            overflow: document.documentElement.scrollWidth - window.innerWidth,
            service: box('[data-section="sec-servicios"] [data-item="item-1"] img'),
            serviceName: box('[data-section="sec-servicios"] [data-item="item-1"] h3'),
            dish: box('[data-section="sec-carta"] [data-item="item-1"] img'),
            dishName: box('[data-section="sec-carta"] [data-item="item-1"] h3'),
            dishPrice: box('[data-section="sec-carta"] [data-item="item-1"] [data-slot="price"]'),
            plainName: box('[data-section="sec-carta"] [data-item="item-2"] h3'),
            plainLine: box('[data-section="sec-carta"] [data-item="item-2"]'),
          };
        });
        expect(read.overflow).toBeLessThanOrEqual(0);
        // A service: above its name, at 4:3.
        expect(read.service.bottom).toBeLessThanOrEqual(read.serviceName.top + 1);
        expect(Math.abs(read.service.width / read.service.height - 4 / 3)).toBeLessThan(0.02);
        // A dish: a square to the left of its name and its price, its top level with the name's.
        expect(read.dish.right).toBeLessThanOrEqual(read.dishName.left);
        expect(read.dish.right).toBeLessThanOrEqual(read.dishPrice.left);
        expect(Math.abs(read.dish.width - read.dish.height)).toBeLessThan(1);
        expect(Math.abs(read.dish.top - read.dishName.top)).toBeLessThan(2);
        // A line without one keeps its words at the line's own start.
        expect(read.plainName.left).toBe(read.plainLine.left);
      } finally {
        await closeCombination(page);
      }
    }, 60_000);
  }
});
