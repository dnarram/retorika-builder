import {
  PLACEHOLDER_IMAGE_ALT,
  PLACEHOLDER_SAMPLE_ID,
  placeholderImageSrc,
  presetFor,
} from "@retorika/catalog";
import { hasSamplePhotos } from "@retorika/photobank";
import {
  checkAgainstPreset,
  flattenElements,
  mapHref,
  type RetorikaDocument,
  type Section,
} from "@retorika/schema";
import {
  derivePalette,
  identifyPalette,
  STARTING_PALETTE_ID,
  validateTheme,
} from "@retorika/tokens";
import { describe, expect, it } from "vitest";
import {
  type Answers,
  contactSectionFor,
  EMPTY_ANSWERS,
  footerSectionFor,
  GALLERY_SAMPLE_COUNT,
  generate,
  generateVariants,
  SECTOR_IDS,
  sectorMenuLabel,
  VARIANTS,
} from "../src/index.ts";

function answers(overrides: Partial<Answers>): Answers {
  return { ...EMPTY_ANSWERS, ...overrides };
}

const MINIMAL: Answers = answers({ businessName: "Negocio de Prueba", sector: "tienda" });

/** noNonNullAssertion is on; every access below goes through explicit, throwing guards instead. */
function sectionsOf(document: RetorikaDocument): Section[] {
  const page = document.pages[0];
  if (!page) throw new Error("generate() produced a document with no page");
  return page.sections;
}

function findSection(document: RetorikaDocument, catalogId: string): Section {
  const section = sectionsOf(document).find((s) => s.preset.catalogId === catalogId);
  if (!section) throw new Error(`no "${catalogId}" section in the generated document`);
  return section;
}

describe("every generated document", () => {
  it("validates against the schema and the invariants", () => {
    // generate() already calls parseDocument; a throw here is the test failing.
    expect(() => generate(MINIMAL)).not.toThrow();
  });

  it("is born «Sin época», whatever the answers — the generator never picks one (ADR 0094, decision d)", () => {
    for (const sector of SECTOR_IDS) {
      for (const variant of VARIANTS) {
        const { document } = generate(answers({ businessName: "Negocio", sector }), variant);
        expect(document.epoch, `${sector} ${variant.id}`).toBeUndefined();
      }
    }
  });

  it("gives each generated section to its own preset, not just the schema", () => {
    const { document } = generate(
      answers({
        businessName: "Barbería El Corte",
        sector: "peluqueria-barberia",
        services: ["Corte de caballero", "Arreglo de barba"],
        address: "Calle Espinel 24, Ronda",
        mainAction: "book",
        bookingLink: "https://reservas.example.com",
      }),
    );
    for (const section of sectionsOf(document)) {
      const preset = presetFor(section.preset.catalogId);
      expect(checkAgainstPreset(section, preset), section.id).toEqual([]);
    }
  });

  it("never publishes an unfilled {placeholder}, because {ciudad} is never populated today", () => {
    const { document } = generate(
      answers({
        businessName: "Café Ronda",
        sector: "restaurante-bar",
        services: ["Comidas"],
        address: "Plaza Duquesa de Parcent, Ronda",
        mainAction: "email",
        email: "hola@example.com",
      }),
    );
    for (const section of sectionsOf(document)) {
      for (const el of flattenElements(section.content)) {
        if (el.value?.kind === "text") expect(el.value.text).not.toMatch(/\{/);
      }
    }
  });

  it("gives the cover a self-contained placeholder image, no separate asset needed", () => {
    // A relative "assets/placeholder.svg" only resolves where something serves it there — not
    // in a live preview, not in a ZIP without the publisher copying it in. A data: URI needs
    // neither, so there is nothing to also find in `assets`.
    const { document, assets } = generate(MINIMAL);
    const cover = findSection(document, "cover");
    const image = flattenElements(cover.content).find((el) => el.role === "image");
    expect(
      image?.value?.kind === "image" && image.value.src.startsWith("data:image/svg+xml,"),
    ).toBe(true);
    expect(assets.size).toBe(0);
  });
});

describe("the cover", () => {
  it("always exists: headline and image are always resolvable", () => {
    const { document } = generate(answers({ businessName: "X", sector: null }));
    expect(sectionsOf(document)[0]?.preset.catalogId).toBe("cover");
  });

  it("carries no primaryAction for 'visit', which names no destination", () => {
    const { document } = generate(
      answers({ businessName: "X", sector: "tienda", mainAction: "visit" }),
    );
    const cover = findSection(document, "cover");
    expect(cover.content.some((el) => el.slot === "primaryAction")).toBe(false);
  });

  it("carries no primaryAction when the chosen action's destination was left empty", () => {
    const { document } = generate(
      answers({ businessName: "X", sector: "tienda", mainAction: "call", phone: "" }),
    );
    const cover = findSection(document, "cover");
    expect(cover.content.some((el) => el.slot === "primaryAction")).toBe(false);
  });
});

describe("services (question 3)", () => {
  it("is absent when nothing was ticked, not an empty list (ADR 0013)", () => {
    const { document } = generate(answers({ businessName: "X", sector: "tienda", services: [] }));
    expect(sectionsOf(document).some((s) => s.preset.catalogId === "services")).toBe(false);
  });

  it("carries a bank description for a ticked suggestion, and none for what the owner typed", () => {
    const { document } = generate(
      answers({
        businessName: "X",
        sector: "peluqueria-barberia",
        services: ["Corte de caballero", "Depilación con hilo"],
      }),
    );
    const services = findSection(document, "services");
    const list = services.content.find((el) => el.role === "list");
    const items = list?.items ?? [];
    expect(items[0]?.elements.some((el) => el.slot === "description")).toBe(true);
    expect(items[1]?.elements.some((el) => el.slot === "description")).toBe(false);
  });
});

describe("location (question 4)", () => {
  it("is absent when 'no tengo local' was ticked", () => {
    const { document } = generate(
      answers({ businessName: "X", sector: "tienda", noPremises: true, address: "Calle X" }),
    );
    expect(sectionsOf(document).some((s) => s.preset.catalogId === "location")).toBe(false);
  });

  it("is absent when the address was left empty (question skipped)", () => {
    const { document } = generate(answers({ businessName: "X", sector: "tienda", address: "" }));
    expect(sectionsOf(document).some((s) => s.preset.catalogId === "location")).toBe(false);
  });

  it("carries «Cómo llegar», which stores its words and nothing of the address (ADR 0080)", () => {
    // Sprint 40 día 4. Until then the section carried no map: question 4 collects no coordinates.
    // Now the link follows the address the section shows, read when the page is drawn — so nothing
    // here may hold a copy of it (David's adjustment 1): no `query`, no point.
    const { document } = generate(
      answers({ businessName: "X", sector: "tienda", address: "Calle Cruz Verde 7, Ronda" }),
    );
    const location = findSection(document, "location");
    const maps = location.content.filter((el) => el.role === "map");
    expect(maps).toHaveLength(1);
    expect(maps[0]?.value).toEqual({ kind: "map", label: "Cómo llegar" });
    expect(mapHref(maps[0]?.value as never, location)).toBe(
      "https://www.google.com/maps/search/?api=1&query=Calle%20Cruz%20Verde%207%2C%20Ronda",
    );
  });
});

describe("contact (question 5)", () => {
  it.each([
    ["call", { phone: "+34600000000" }, "tel:+34600000000"],
    ["book", { bookingLink: "https://reservas.example.com" }, "https://reservas.example.com"],
    ["message", { whatsapp: "+34 600 00 00 00" }, "https://wa.me/34600000000"],
    ["email", { email: "hola@example.com" }, "mailto:hola@example.com"],
  ] as const)("generates a section with the right href for %s", (action, fields, expectedHref) => {
    const { document } = generate(
      answers({ businessName: "X", sector: "tienda", mainAction: action, ...fields }),
    );
    const contact = findSection(document, "contact");
    const primary = contact.content.find((el) => el.slot === "primaryAction");
    expect(primary?.value?.kind === "link" && primary.value.href).toBe(expectedHref);
  });

  it("is absent for 'visit': primaryAction is required and visit names no destination", () => {
    const { document } = generate(
      answers({ businessName: "X", sector: "tienda", mainAction: "visit" }),
    );
    expect(sectionsOf(document).some((s) => s.preset.catalogId === "contact")).toBe(false);
  });

  it("is absent when the chosen action's field was left empty", () => {
    const { document } = generate(
      answers({ businessName: "X", sector: "tienda", mainAction: "email", email: "" }),
    );
    expect(sectionsOf(document).some((s) => s.preset.catalogId === "contact")).toBe(false);
  });

  it("carries a secondary phone link when 'Añadir también mi teléfono' was ticked under book", () => {
    const { document } = generate(
      answers({
        businessName: "X",
        sector: "tienda",
        mainAction: "book",
        bookingLink: "https://reservas.example.com",
        alsoPhone: true,
        phone: "+34600000000",
      }),
    );
    const contact = findSection(document, "contact");
    const secondary = contact.content.find((el) => el.slot === "secondaryAction");
    expect(secondary?.value?.kind === "link" && secondary.value.href).toBe("tel:+34600000000");
  });
});

describe("contactSectionFor", () => {
  /** What the editor's "Añadir sección aquí" menu asks before offering "Contacto y reservas":
   * this is the one catalog section that cannot be born blank, because its button is a
   * destination and no marker text can stand in for one. */
  it("builds a section carrying question 5's own destination", () => {
    const section = contactSectionFor(
      answers({
        businessName: "X",
        sector: "tienda",
        mainAction: "call",
        phone: "+34600000000",
      }),
    );
    const primary = section?.content.find((el) => el.slot === "primaryAction");
    expect(primary?.value?.kind === "link" && primary.value.href).toBe("tel:+34600000000");
  });

  it("returns nothing for 'visit', so the menu leaves the section out and says why", () => {
    expect(
      contactSectionFor(answers({ businessName: "X", sector: "tienda", mainAction: "visit" })),
    ).toBeUndefined();
  });

  it("returns nothing when the chosen action's own field was left empty", () => {
    expect(
      contactSectionFor(
        answers({ businessName: "X", sector: "tienda", mainAction: "message", whatsapp: "" }),
      ),
    ).toBeUndefined();
  });

  it("returns nothing at all before question 5 has been answered", () => {
    expect(contactSectionFor(MINIMAL)).toBeUndefined();
  });

  it("agrees with what generate() put in the document, rather than building a second opinion", () => {
    const filled = answers({
      businessName: "X",
      sector: "tienda",
      mainAction: "email",
      email: "hola@example.com",
    });
    const fromDocument = findSection(generate(filled).document, "contact");
    const offered = contactSectionFor(filled);
    expect(offered?.content).toEqual(fromDocument.content);
  });
});

describe("'que vengan al local' (question 5, the fifth answer)", () => {
  const visiting = answers({
    businessName: "X",
    sector: "tienda",
    mainAction: "visit",
    address: "Calle Espinel 24, Ronda",
  });

  it("gives the cover a button pointing at the address, now that sections carry anchors", () => {
    // ADR 0016 recorded the hole this closes: answer question 4, skip question 5, and the site
    // showed an address and opening hours with no call to action anywhere on it.
    const cover = findSection(generate(visiting).document, "cover");
    const primary = cover.content.find((el) => el.slot === "primaryAction");
    expect(primary?.value?.kind === "link" && primary.value.href).toBe("#sec-location");
  });

  it("points at a section that actually exists in the document it produced", () => {
    const ids = sectionsOf(generate(visiting).document).map((section) => section.id);
    expect(ids).toContain("sec-location");
  });

  it("still generates no contact section: there is nothing to contact", () => {
    expect(
      sectionsOf(generate(visiting).document).some((s) => s.preset.catalogId === "contact"),
    ).toBe(false);
  });

  it("emits no button at all when there is no address to point at", () => {
    // No location section, so the anchor would name nothing — which is the dead link the
    // download route refuses. Better no button than a broken one.
    const noPremises = answers({ businessName: "X", sector: "tienda", mainAction: "visit" });
    const cover = findSection(generate(noPremises).document, "cover");
    expect(cover.content.some((el) => el.slot === "primaryAction")).toBe(false);
  });

  it("emits no button when the owner said they have no premises", () => {
    const online = answers({
      businessName: "X",
      sector: "tienda",
      mainAction: "visit",
      address: "Calle Espinel 24, Ronda",
      noPremises: true,
    });
    const cover = findSection(generate(online).document, "cover");
    expect(cover.content.some((el) => el.slot === "primaryAction")).toBe(false);
  });

  it("leaves every other action pointing outwards, not down the page", () => {
    const calling = answers({
      businessName: "X",
      sector: "tienda",
      mainAction: "call",
      phone: "+34600000000",
      address: "Calle Espinel 24, Ronda",
    });
    const cover = findSection(generate(calling).document, "cover");
    const primary = cover.content.find((el) => el.slot === "primaryAction");
    expect(primary?.value?.kind === "link" && primary.value.href).toBe("tel:+34600000000");
  });
});

describe("the footer (ADR 0019)", () => {
  it("is generated for every site, because it needs only question 1", () => {
    // Question 1 is the one the questionnaire insists on, so there is never a site whose footer
    // cannot be built — unlike the contact section, which needs a destination.
    const minimal = generate(MINIMAL).document;
    expect(sectionsOf(minimal).some((s) => s.preset.catalogId === "footer")).toBe(true);
  });

  it("is the last section on the page", () => {
    const sections = sectionsOf(generate(MINIMAL).document);
    expect(sections[sections.length - 1]?.preset.catalogId).toBe("footer");
  });

  it("carries the business name and nothing else", () => {
    // The titular, the NIF, the domicilio and the correo are the owner's to add. Nothing here
    // invents them, and nothing leaves a marker reading «Escribe aquí tu NIF» on a real page.
    const footer = findSection(generate(MINIMAL).document, "footer");
    expect(footer.content.map((element) => element.slot)).toEqual(["businessName"]);
  });

  it("writes the business name the way a footer does", () => {
    const footer = findSection(
      generate(answers({ businessName: "Taberna Santo Domingo", sector: "restaurante-bar" }))
        .document,
      "footer",
    );
    const value = footer.content[0]?.value;
    expect(value?.kind === "text" && value.text).toBe("© Taberna Santo Domingo");
  });

  it("holds no destination, so it can never be what blocks a download", () => {
    const footer = findSection(generate(MINIMAL).document, "footer");
    expect(footer.content.every((element) => element.value?.kind === "text")).toBe(true);
  });

  it("is offered back by footerSectionFor after someone deletes it", () => {
    const rebuilt = footerSectionFor(MINIMAL);
    expect(rebuilt.content).toEqual(findSection(generate(MINIMAL).document, "footer").content);
  });
});

describe("sector fallback", () => {
  it("'otro' and an unanswered sector both read the generic texts without crashing", () => {
    // `fisioterapia` stood here for "a launch sector with no bank file", which it was until the
    // seven drafts of sprint 7 could be signed. The two cases that stay true whatever the bank
    // covers are the two below: «Otro sector», which lands on `generico` by design, and no answer
    // at all. A third that named a trade would only be naming this week's coverage.
    expect(() => generate(answers({ businessName: "X", sector: "otro" }))).not.toThrow();
    expect(() => generate(answers({ businessName: "X", sector: null }))).not.toThrow();
  });
});

describe("the three variants", () => {
  it("are three, and differ in composition", () => {
    const sites = generateVariants(MINIMAL);
    expect(sites).toHaveLength(3);
    const covers = sites.map((s) => sectionsOf(s.document)[0]?.preset.variantId);
    expect(new Set(covers).size).toBeGreaterThan(1);
  });

  it("carry the same content, only the composition changes", () => {
    const sites = generateVariants(
      answers({ businessName: "X", sector: "tienda", services: ["Envíos"] }),
    );
    const names = sites.map((s) => s.document.siteName);
    expect(new Set(names)).toEqual(new Set(["X"]));
  });

  it("VARIANTS matches what generateVariants actually used", () => {
    const sites = generateVariants(MINIMAL);
    expect(sites.map((s) => sectionsOf(s.document)[0]?.preset.variantId)).toEqual(
      VARIANTS.map((v) => v.cover),
    );
  });
});

describe("the cover's photograph comes from the bank (ADR 0011)", () => {
  function coverImage(document: RetorikaDocument) {
    const image = findSection(document, "cover").content.find((el) => el.role === "image");
    if (!image || image.value?.kind !== "image") throw new Error("the cover has no image");
    return image.value;
  }

  it("is the catalog's placeholder for a sector whose bank is empty — byte for byte what this generator produced before the bank existed", () => {
    // The claim the whole day rests on: asking the bank changed nothing for a sector with no
    // photographs in it — `tienda` here, one of the ten still empty. If this ever fails for an
    // empty sector, the fallback stopped being the catalog's own marker and every generated site
    // of those sectors quietly changed.
    const image = coverImage(generate(MINIMAL).document);
    expect(image.src).toBe(placeholderImageSrc());
    expect(image.alt).toBe(PLACEHOLDER_IMAGE_ALT);
    expect(image.sample).toBe(PLACEHOLDER_SAMPLE_ID);
  });

  it("says where it came from, so nothing downstream has to guess", () => {
    expect(coverImage(generate(MINIMAL).document).sample).toBeDefined();
  });

  it("is identical across repeated generations — no clock, no randomness (INV_5)", () => {
    expect(coverImage(generate(MINIMAL).document)).toEqual(coverImage(generate(MINIMAL).document));
  });

  it("references a relative file, never an absolute path (ADR 0001: the ZIP opens with no server)", () => {
    // Vacuous for `tienda`, whose bank is empty — the placeholder is a data: URI — and real for
    // `restaurante-bar` since 8 October 2026, which `packages/publisher/test/site.test.ts` builds
    // and finds the photograph under `assets/`. An absolute `/muestras/x.webp` resolves against the
    // filesystem root under file://, so the photograph would simply be missing from a downloaded
    // site, on the owner's machine, where nothing of ours would ever see it.
    for (const site of generateVariants(MINIMAL)) {
      const { src } = coverImage(site.document);
      if (src.startsWith("data:")) continue;
      expect(src.startsWith("/")).toBe(false);
      expect(src).not.toMatch(/^[a-z]+:\/\//);
    }
  });

  it("gives the three cards three different photographs — one draw without replacement (ADR 0036)", () => {
    /**
     * **The property, not the percentage.** The repeat it replaces was measured — 787 of 2000
     * business names, 39.4%, with the nine approved `restaurante-bar` photographs, and measured
     * again on 10 October 2026 before the change went in — but a percentage in a test is a number
     * that goes stale the moment the bank grows. What was promised is that the screen showing three
     * cards shows three photographs, so that is what is asserted.
     *
     * Over two hundred business names rather than one, because the old defect was invisible on most
     * of them: three independent hashes agreed on 60.6% of names, so a single-name test would have
     * passed before the fix six times out of ten.
     */
    const filled = SECTOR_IDS.filter((sector) => hasSamplePhotos(sector));
    expect(filled.length, "no sector has photographs — this test proves nothing").toBeGreaterThan(
      0,
    );
    for (const sector of filled) {
      for (let n = 0; n < 200; n += 1) {
        const chosen = generateVariants(
          answers({ businessName: `Negocio ${n}`, sector, services: ["Comidas"] }),
        ).map((site) => coverImage(site.document).sample);
        expect(new Set(chosen).size, `${sector} / Negocio ${n}: ${chosen.join(", ")}`).toBe(3);
      }
    }
  });

  it("gives all three the same placeholder when the sector has no photographs", () => {
    /**
     * The other half of how ADR 0036 words its guarantee — «never two the same when the sector has
     * three or more», not «the three cards always differ». Ten of the eleven sectors are still
     * empty, and for them three identical markers is the correct answer rather than a repeat worth
     * avoiding: there is nothing to draw from.
     */
    const empty = SECTOR_IDS.filter((sector) => !hasSamplePhotos(sector));
    expect(empty.length, "every sector has photographs — delete this case").toBeGreaterThan(0);
    for (const sector of empty) {
      const chosen = generateVariants(
        answers({ businessName: "Negocio", sector, services: ["Comidas"] }),
      ).map((site) => coverImage(site.document).sample);
      expect(new Set(chosen), sector).toEqual(new Set([PLACEHOLDER_SAMPLE_ID]));
    }
  });

  it("leaves a lone generate() exactly as it was, siblings being none of its business", () => {
    /**
     * ADR 0036's own clause, and the reason `avoid` is a parameter rather than state: the editor's
     * «añadir sección» paths and most of this suite call `generate(answers, variant)` with no
     * siblings at all, and that call has to answer today what it answered yesterday.
     */
    for (const variant of VARIANTS) {
      const alone = coverImage(generate(MINIMAL, variant).document);
      const explicitlyEmpty = coverImage(generate(MINIMAL, variant, []).document);
      expect(explicitlyEmpty).toEqual(alone);
    }
    // And the first of the three is the lone answer, because nothing is taken yet when it is built.
    const [first] = generateVariants(MINIMAL);
    expect(first).toBeDefined();
    if (!first) return;
    expect(coverImage(first.document)).toEqual(coverImage(generate(MINIMAL, VARIANTS[0]).document));
  });

  it("offers three different compositions, so the three cards never read as two", () => {
    /**
     * **This test used to assert the opposite**, and that is worth keeping rather than quietly
     * replacing: it read `expect(new Set(covers).size).toBeLessThan(3)`, because `v1` and `v3`
     * both used `image-right` and the seed had been moved onto the variant id to stop them being
     * handed the same photograph too. It documented a defect as an invariant.
     *
     * David reported the consequence on 5 October 2026 — «dos de las opciones son muy similares o
     * incluso idénticas» — and he was right: the cover is the biggest, topmost thing on a preview
     * card, so two identical covers made two identical cards whatever happened further down. The
     * catalog gained `image-left` and `v3` took it.
     */
    expect(new Set(VARIANTS.map((v) => v.id)).size, "three cards").toBe(3);
    expect(new Set(VARIANTS.map((v) => v.cover)).size, "three covers").toBe(3);
    expect(new Set(VARIANTS.map((v) => v.services)).size, "three services layouts").toBe(3);
  });

  it("still seeds the photograph on the variant's id rather than its composition", () => {
    /**
     * The compositions are three now, so the collision that forced this is gone — and the seed
     * stays on the id anyway, because it is the input that is guaranteed distinct. A composition
     * is a design decision somebody may well revisit; the id is what makes the three cards three.
     *
     * Asserted on the seed's inputs and not on the outcome, because the outcome is not what this
     * guards: for a sector whose bank is empty the three return the same marker. For a sector with
     * one they are now three different photographs, and **that is no longer the seed's doing** —
     * three independent hashes of three distinct seeds put the same photograph on two of the three
     * cards for 39.4% of business names, 787 of 2000 measured. ADR 0036 made it one draw without
     * replacement; the outcome is asserted in «one draw without replacement» below.
     */
    const seeds = VARIANTS.map((v) => `Taberna:restaurante-bar:${v.id}:sec-cover:el-image`);
    expect(new Set(seeds).size, "the three seeds are distinct").toBe(3);
    for (const variant of VARIANTS) {
      expect(
        seeds.filter((seed) => seed.includes(`:${variant.id}:`)),
        `the seed names ${variant.id}`,
      ).toHaveLength(1);
    }
  });
});

describe("the bank's gallery (ADR 0039)", () => {
  const RESTAURANT: Answers = answers({
    businessName: "Taberna del Puerto",
    sector: "restaurante-bar",
    services: ["Comidas"],
    address: "Muelle 3, Ronda",
  });

  function coverSample(document: RetorikaDocument): string | undefined {
    const image = findSection(document, "cover").content.find((el) => el.role === "image");
    if (image?.value?.kind !== "image") throw new Error("the cover has no image");
    return image.value.sample;
  }

  function gallerySamples(document: RetorikaDocument): string[] {
    const list = findSection(document, "gallery").content.find((el) => el.role === "list");
    if (!list?.items) throw new Error("the gallery has no list");
    return list.items.map((item) => {
      const photo = item.elements.find((el) => el.slot === "photo");
      if (photo?.value?.kind !== "image") throw new Error(`${item.id} has no photograph`);
      if (photo.value.sample === undefined) throw new Error(`${item.id} is not a sample`);
      return photo.value.sample;
    });
  }

  it("exists if and only if the sector's bank is filled — never on the grey marker", () => {
    const filled = SECTOR_IDS.filter((sector) => hasSamplePhotos(sector));
    const empty = SECTOR_IDS.filter((sector) => !hasSamplePhotos(sector));
    expect(filled.length, "no sector has photographs — this test proves half").toBeGreaterThan(0);
    expect(empty.length, "every sector has photographs — delete this half").toBeGreaterThan(0);
    for (const sector of filled) {
      const has = sectionsOf(generate(answers({ ...RESTAURANT, sector })).document).some(
        (section) => section.preset.catalogId === "gallery",
      );
      expect(has, `${sector} should carry a gallery`).toBe(true);
    }
    for (const sector of empty) {
      const has = sectionsOf(generate(answers({ ...RESTAURANT, sector })).document).some(
        (section) => section.preset.catalogId === "gallery",
      );
      expect(has, `${sector} must not carry a gallery`).toBe(false);
    }
  });

  it("sits after services and before the address", () => {
    const ids = sectionsOf(generate(RESTAURANT).document).map((section) => section.id);
    expect(ids).toEqual(["sec-cover", "sec-services", "sec-gallery", "sec-location", "sec-footer"]);
  });

  it("carries four photographs, each a different sample, none of them the cover's", () => {
    for (const variant of VARIANTS) {
      const document = generate(RESTAURANT, variant).document;
      const samples = gallerySamples(document);
      expect(samples, variant.id).toHaveLength(GALLERY_SAMPLE_COUNT);
      expect(new Set(samples).size, `${variant.id}: ${samples.join(", ")}`).toBe(
        GALLERY_SAMPLE_COUNT,
      );
      expect(samples, `${variant.id} repeats its own cover`).not.toContain(coverSample(document));
    }
  });

  it("never shows any of the three covers in any gallery, over two hundred business names", () => {
    // Four draws folded through `avoid`, which `generateVariants` fills with every sibling's cover
    // and `generate` with the card's own. The bank holds nine: three covers plus four is seven, so
    // no draw is ever forced to repeat — and if the bank ever shrinks below that, this says so.
    for (let n = 0; n < 200; n += 1) {
      const sites = generateVariants(answers({ ...RESTAURANT, businessName: `Negocio ${n}` }));
      const covers = sites.map((site) => coverSample(site.document));
      for (const site of sites) {
        for (const sample of gallerySamples(site.document)) {
          expect(covers, `Negocio ${n}: a gallery repeats a cover`).not.toContain(sample);
        }
      }
    }
  });

  it("leaves the three covers exactly where ADR 0036's fold put them", () => {
    /**
     * The second pass hands each card every sibling's cover, including the ones chosen after it.
     * The comment on `generateVariants` argues that cannot move a cover; this is the argument
     * checked, against the one-pass fold the ADR describes, over two hundred names.
     */
    for (let n = 0; n < 200; n += 1) {
      const these = answers({ ...RESTAURANT, businessName: `Negocio ${n}` });
      const fold: string[] = [];
      for (const variant of VARIANTS) {
        const chosen = coverSample(generate(these, variant, fold).document);
        if (chosen !== undefined) fold.push(chosen);
      }
      expect(
        generateVariants(these).map((site) => coverSample(site.document)),
        `Negocio ${n}`,
      ).toEqual(fold);
    }
  });

  it("captions each photograph with the record's own reviewed words, never the marker", () => {
    const list = findSection(generate(RESTAURANT).document, "gallery").content.find(
      (el) => el.role === "list",
    );
    if (!list?.items) throw new Error("the gallery has no list");
    for (const item of list.items) {
      const photo = item.elements.find((el) => el.slot === "photo");
      const caption = item.elements.find((el) => el.slot === "caption");
      if (photo?.value?.kind !== "image") throw new Error(`${item.id} has no photograph`);
      if (caption?.value?.kind !== "text") throw new Error(`${item.id} has no caption`);
      expect(caption.value.text).toBe(photo.value.alt);
      expect(caption.value.text).not.toMatch(/Escribe aquí/);
      expect(caption.value.text.length).toBeGreaterThan(0);
    }
  });

  it("is the same four, in the same order, on every generation (INV_5)", () => {
    expect(gallerySamples(generate(RESTAURANT).document)).toEqual(
      gallerySamples(generate(RESTAURANT).document),
    );
  });

  it("titles the gallery from the bank, not from a literal in this package", () => {
    const section = findSection(generate(RESTAURANT).document, "gallery");
    const headline = section.content.find((el) => el.slot === "headline");
    if (headline?.value?.kind !== "text") throw new Error("the gallery has no headline");
    expect(headline.value.text).toBe("Un vistazo a Taberna del Puerto");
  });

  it("names no absolute path and no URL, so the ZIP opens from disk (ADR 0001)", () => {
    const list = findSection(generate(RESTAURANT).document, "gallery").content.find(
      (el) => el.role === "list",
    );
    for (const item of list?.items ?? []) {
      const photo = item.elements.find((el) => el.slot === "photo");
      if (photo?.value?.kind !== "image") continue;
      expect(photo.value.src.startsWith("/")).toBe(false);
      expect(photo.value.src).not.toMatch(/^[a-z]+:\/\//);
    }
  });
});

describe("the logo's colours are the site's (sprint 38 día 3, ADR 0076)", () => {
  it("starts in the neutral palette without a logo, and writes no origin (ADR 0041, ADR 0075)", () => {
    // Absent is the untouched start: nobody chose these colours, and a logo uploaded later repaints a
    // site that is still in them (David's adjustment 1). Writing `{kind: "palette", id: "neutral"}`
    // here would make it indistinguishable from «Neutra» chosen on purpose.
    const { document } = generate(MINIMAL);
    expect(identifyPalette(document.theme)?.id).toBe(STARTING_PALETTE_ID);
    expect(Object.hasOwn(document, "palette")).toBe(false);
    expect(Object.hasOwn(document.theme, "color.fill")).toBe(false);
  });

  it("derives the palette from the logo's colour, exact, and says it came from the logo", () => {
    const blue = generate(answers({ ...MINIMAL, logoColours: { brand: "#2563EB", second: null } }));
    expect(blue.document.theme["color.primary"]).toBe("#2563EB");
    expect(Object.hasOwn(blue.document.theme, "color.fill")).toBe(false);
    expect(blue.document.palette).toEqual({ kind: "logo" });
    // Not the predefined palette nearest to it, which is what the logo used to choose.
    expect(identifyPalette(blue.document.theme)).toBeUndefined();
  });

  it("fills with a light brand's colour exact and writes its text in the sibling", () => {
    const { document } = generate(
      answers({ ...MINIMAL, logoColours: { brand: "#FFCD00", second: null } }),
    );
    const derived = derivePalette({ brand: "#FFCD00" }).colors;
    expect(document.theme["color.fill"]).toBe("#FFCD00");
    expect(document.theme["color.onFill"]).toBe(derived["color.onFill"]);
    expect(document.theme["color.primary"]).toBe(derived["color.primary"]);
    expect(document.theme["color.primary"]).not.toBe("#FFCD00");
    expect(validateTheme(document.theme)).toEqual([]);
  });

  it("takes a logo's second tint as the secondary and the accent", () => {
    const one = generate(answers({ ...MINIMAL, logoColours: { brand: "#1D4ED8", second: null } }));
    const two = generate(
      answers({ ...MINIMAL, logoColours: { brand: "#1D4ED8", second: "#FACC15" } }),
    );
    expect(two.document.theme["color.accent"]).toBe("#FACC15");
    expect(two.document.theme["color.secondary"]).not.toBe(one.document.theme["color.secondary"]);
    expect(two.document.theme["color.primary"]).toBe(one.document.theme["color.primary"]);
  });

  it("leaves the typography to the sector even when the logo gave the colours", () => {
    // A logo's colours say nothing about whether a business reads as editorial or as modern.
    const withLogo = generate(
      answers({ ...MINIMAL, logoColours: { brand: "#047857", second: null } }),
    );
    const without = generate(MINIMAL);
    expect(withLogo.document.theme["font.heading"]).toBe(without.document.theme["font.heading"]);
    expect(withLogo.document.theme["font.body"]).toBe(without.document.theme["font.body"]);
  });

  it("stays a pure function of its answers — same answers, same theme and origin, twice", () => {
    // The whole reason the analysis happens in the browser and only two hex strings travel: `INV_5`,
    // the golden corpus and «mismas respuestas, misma web» all rest on this staying true.
    const logo = { brand: "#B45309", second: "#0F766E" };
    const once = generate(answers({ ...MINIMAL, logoColours: logo }));
    const twice = generate(answers({ ...MINIMAL, logoColours: { ...logo } }));
    expect(once.document.theme).toEqual(twice.document.theme);
    expect(once.document.palette).toEqual(twice.document.palette);
  });

  it("gives all three proposals the same colours: the logo's", () => {
    const sites = generateVariants(
      answers({ ...MINIMAL, logoColours: { brand: "#7145D6", second: null } }),
    );
    for (const site of sites) {
      expect(site.document.theme["color.primary"]).toBe("#7145D6");
      expect(site.document.palette).toEqual({ kind: "logo" });
    }
  });
});

describe("the header a generated site is born with (ADR 0057, ADR 0059)", () => {
  /** A wide wordmark as `prepareLogo` keeps it: 512px on its long side. */
  const LOGO = { src: "logo-3f9a7c21.png", width: 512, height: 205 };
  const taberna = answers({
    businessName: "Taberna Santo Domingo",
    sector: "restaurante-bar",
    services: ["Comidas"],
    mainAction: "book",
    bookingLink: "https://reservas.example.com/taberna",
  });

  it("shows the business name, and points the button at the contact section", () => {
    const { document } = generate(taberna);
    expect(document.header?.brand).toEqual({ name: true });
    expect(document.header?.action).toEqual({ kind: "section", sectionId: "sec-contact" });
  });

  it("carries the logo the questionnaire kept, by the name and size it was kept at, and never the file", () => {
    const { document } = generate({ ...taberna, keptLogo: LOGO });
    expect(document.header?.brand).toEqual({
      name: true,
      logo: { src: "logo-3f9a7c21.png", width: 512, height: 205 },
    });
  });

  it("refuses a logo name that is not a raster file, rather than publishing a document that names one", () => {
    // The schema's own pattern (ADR 0059): an SVG is a vector for scripts, and a document cannot
    // even name one. `generate` ends in `parseDocument`, so this is the generator throwing, not a
    // document that reaches the editor.
    expect(() =>
      generate({ ...taberna, keptLogo: { ...LOGO, src: "logo-3f9a7c21.svg" } }),
    ).toThrow();
  });

  it("has no button when the answers produced no contact section", () => {
    const { document } = generate(answers({ ...taberna, mainAction: "visit" }));
    expect(document.header?.action).toBeUndefined();
    expect(document.header?.brand).toEqual({ name: true });
  });

  it("is the same document for the same answers, logo included", () => {
    const once = generate({ ...taberna, keptLogo: LOGO }).document;
    const twice = generate({ ...taberna, keptLogo: LOGO }).document;
    expect(twice).toEqual(once);
  });
});

describe("the sector's own word for an entry (David's adjustment 6)", () => {
  it("writes «Reservar» as the contact section's own label for a restaurant", () => {
    const { document } = generate(
      answers({
        businessName: "X",
        sector: "restaurante-bar",
        mainAction: "book",
        bookingLink: "https://reservas.example.com",
      }),
    );
    expect(findSection(document, "contact").menuLabel).toBe("Reservar");
    // And it is what the contact pill would put back (the editor's «Añadir sección»).
    expect(
      contactSectionFor(
        answers({
          businessName: "X",
          sector: "restaurante-bar",
          mainAction: "book",
          bookingLink: "https://reservas.example.com",
        }),
      )?.menuLabel,
    ).toBe("Reservar");
  });

  it.each(["peluqueria-barberia", "estetica", "fisioterapia"] as const)(
    "writes «Pedir cita» for %s",
    (sector) => {
      const { document } = generate(
        answers({ businessName: "X", sector, mainAction: "call", phone: "+34600000000" }),
      );
      expect(findSection(document, "contact").menuLabel).toBe("Pedir cita");
    },
  );

  it("knows a restaurant's prices section is its «Carta», for the day the owner adds one", () => {
    expect(sectorMenuLabel("restaurante-bar", "prices")).toBe("Carta");
    expect(sectorMenuLabel("tienda", "prices")).toBeUndefined();
  });

  it("invents no word for a sector that has none: the catalog's neutral entry stands", () => {
    const { document } = generate(
      answers({ businessName: "X", sector: "tienda", mainAction: "call", phone: "+34600000000" }),
    );
    for (const section of sectionsOf(document)) {
      expect(section.menuLabel, section.id).toBeUndefined();
    }
    expect(sectorMenuLabel("otro", "contact")).toBeUndefined();
    expect(sectorMenuLabel(null, "contact")).toBeUndefined();
  });

  it("never labels a section that lends no entry, whatever the sector", () => {
    // The schema refuses a label on a cover, a footer or an avance; a word for one of those in the
    // bank would make every restaurant site unparseable, so the bank is checked against the rule.
    for (const sector of [...SECTOR_IDS, "otro"] as const) {
      for (const catalogId of ["cover", "footer", "teaser"]) {
        expect(sectorMenuLabel(sector, catalogId), `${sector}/${catalogId}`).toBeUndefined();
      }
    }
  });
});

/**
 * **The line of how much has been read is the owner's alone** (ADR 0068, David's condition b): no
 * generated site carries it, nor the fixed bar it would need — every sector, every main action, every
 * variant. A new site is born with its bar in the flow and no line, and the owner turns either on.
 */
describe("the generator never turns the line on (sprint 34 día 6)", () => {
  it("writes no `progress` and no `sticky` in any header it generates", () => {
    let sites = 0;
    for (const sector of SECTOR_IDS) {
      for (const mainAction of ["call", "book", "message", "email", "visit"] as const) {
        for (const site of generateVariants(
          answers({
            businessName: "Taberna Santo Domingo",
            sector,
            mainAction,
            services: ["Comidas", "Cenas"],
            address: "Calle Mayor, 1, Ronda",
            bookingLink: "https://reservas.example.com/taberna",
            phone: "600111222",
            email: "hola@example.com",
            whatsapp: "600111222",
          }),
        )) {
          sites += 1;
          expect(site.document.header?.progress, `${sector} ${mainAction}`).toBeUndefined();
          expect(site.document.header?.sticky, `${sector} ${mainAction}`).toBeUndefined();
        }
      }
    }
    expect(sites).toBeGreaterThan(0);
  });
});
