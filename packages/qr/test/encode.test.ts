import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { encodeQr, penalty, QR_MAX_VERSION, qrCapacity, qrSvg } from "../src/index.ts";
import { readBack } from "./read.ts";

/**
 * **The encoder, read back by a decoder it did not write** (ADR 0095, sprint 45 día 11): two hundred addresses
 * from one byte to the 213 version 10 holds, every mask, the version the standard's table says, and the same
 * bytes on every run.
 */

const bytesOf = (text: string) => new TextEncoder().encode(text).length;

/** Two hundred addresses, made the same way every time: every length from 1 byte to 213, letters and the
 * two-byte letters of Spanish among them, the shapes a site's QR carries. */
function addresses(): string[] {
  const shapes = [
    (core: string) => `https://${core}.es`,
    (core: string) => `https://${core}.com/archivos/${core}.pdf`,
    (core: string) => `https://wa.me/34${core.replace(/\D/g, "")}`,
    (core: string) => core,
  ];
  const letters = "abcdefghijklmnopqrstuvwxyzñáéíóú0123456789-";
  const out: string[] = [];
  for (let i = 0; i < 200; i += 1) {
    const target = 1 + Math.floor((i * (qrCapacity(QR_MAX_VERSION) - 1)) / 199);
    const shape = shapes[i % shapes.length] as (core: string) => string;
    let core = "";
    let text = shape(core);
    // Grow the core a letter at a time until the address reaches its length, never past it.
    for (let k = 0; bytesOf(text) < target; k += 1) {
      const next = core + letters[(i * 7 + k * 13) % letters.length];
      if (bytesOf(shape(next)) > target) break;
      core = next;
      text = shape(core);
    }
    out.push(bytesOf(text) === 0 ? "a" : text);
  }
  return out;
}

describe("encodeQr", () => {
  it("is read back, byte for byte, for two hundred addresses from 1 byte to 213", () => {
    const versions = new Set<number>();
    for (const address of addresses()) {
      const matrix = encodeQr(address);
      versions.add(matrix.version);
      expect(readBack(matrix), address).toBe(address);
    }
    // And every version from 1 to 10 among them.
    expect([...versions].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    // Two hundred decodes: 615 ms on this Mac, 6 751 ms in CI's `unit` job under coverage (the run of PR
    // #468) — past the default five seconds, so the timer is the test's own.
  }, 30_000);

  it("holds what the standard's table says at level M, and takes the smallest version that does", () => {
    // ISO/IEC 18004, table 7, byte mode, level M — written here by hand, so the arithmetic is not its
    // own witness.
    const table = [14, 26, 42, 62, 84, 106, 122, 152, 180, 213];
    expect(table.map((_, i) => qrCapacity(i + 1))).toEqual(table);
    table.forEach((capacity, i) => {
      expect(encodeQr("x".repeat(capacity)).version).toBe(i + 1);
      if (i + 1 < QR_MAX_VERSION) expect(encodeQr("x".repeat(capacity + 1)).version).toBe(i + 2);
    });
    expect(encodeQr("x").size).toBe(21);
    expect(encodeQr("x".repeat(213)).size).toBe(57);
  });

  it("is read back under each of the eight masks — the format bits say which", () => {
    for (const text of ["https://tabernasantodomingo.es", "x".repeat(150)]) {
      for (let mask = 0; mask < 8; mask += 1) {
        const matrix = encodeQr(text, { mask });
        expect(matrix.mask).toBe(mask);
        expect(readBack(matrix), `mask ${mask}`).toBe(text);
      }
    }
  });

  it("keeps the mask whose penalty is lowest, the lower one on a tie", () => {
    for (const text of [
      "https://a.es",
      "https://tabernasantodomingo.es/archivos/carta.pdf",
      "x".repeat(200),
    ]) {
      const scores = Array.from({ length: 8 }, (_, mask) =>
        penalty(encodeQr(text, { mask }).modules),
      );
      const lowest = Math.min(...scores);
      expect(encodeQr(text).mask, text).toBe(scores.indexOf(lowest));
    }
  });

  it("draws the three finders, the timing lines and the dark module where the standard puts them", () => {
    const { modules, size } = encodeQr("https://tabernasantodomingo.es");
    const finder = (x0: number, y0: number) =>
      Array.from({ length: 7 }, (_, dy) =>
        Array.from({ length: 7 }, (_, dx) => (modules[y0 + dy]?.[x0 + dx] ? "#" : ".")).join(""),
      );
    const expected = ["#######", "#.....#", "#.###.#", "#.###.#", "#.###.#", "#.....#", "#######"];
    expect(finder(0, 0)).toEqual(expected);
    expect(finder(size - 7, 0)).toEqual(expected);
    expect(finder(0, size - 7)).toEqual(expected);
    for (let i = 8; i < size - 8; i += 1) {
      expect(modules[6]?.[i]).toBe(i % 2 === 0);
      expect(modules[i]?.[6]).toBe(i % 2 === 0);
    }
    expect(modules[size - 8]?.[8]).toBe(true);
  });

  it("draws no QR for an empty address, nor for one longer than version 10 holds", () => {
    expect(() => encodeQr("")).toThrow(/empty address/);
    expect(() => encodeQr("x".repeat(214))).toThrow(
      /214 bytes do not fit version 10 at level M \(213 at most\)/,
    );
    expect(() => encodeQr("x", { mask: 8 })).toThrow(/no mask 8/);
  });

  it("is the same bytes on every run: three QRs pinned by their hash", () => {
    const svgOf = (text: string) =>
      qrSvg(encodeQr(text), {
        modules: "#7F1D1D",
        background: "#FFF8F6",
        text: "#1C1917",
        lines: ["Taberna Santo Domingo", text],
      });
    const hash = (text: string) => createHash("sha256").update(svgOf(text)).digest("hex");
    expect(svgOf("https://tabernasantodomingo.es")).toBe(svgOf("https://tabernasantodomingo.es"));
    expect({
      web: hash("https://tabernasantodomingo.es"),
      whatsapp: hash("https://wa.me/34612345678"),
      pdf: hash("https://tabernasantodomingo.es/archivos/carta-de-otono.pdf"),
    }).toEqual({
      // Pinned on 16 December 2026, the day the encoder was written: a change to any byte of the matrix,
      // the mask chosen, the layout or the words moves one of these, and has to be meant.
      web: "8d5050a7025d3bbd2e7ad9246c26c6cb057a5c66831f6c7bcd6fb20d0cace24b",
      whatsapp: "5be516a1522f23a9fbdba9ee8fb695d92893990c9576698d01f4ba7a9729c8d4",
      pdf: "c2d9f3f31f9bedba6a1dd93b4c14358b775be6de4327a46582f0b817a89459ea",
    });
  });
});
