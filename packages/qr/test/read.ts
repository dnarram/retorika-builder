import jsQR from "jsqr";
import type { QrMatrix } from "../src/index.ts";

/**
 * A matrix drawn as pixels — four a module, black on white, with the quiet zone — and read back by a decoder
 * this repository did not write (`jsqr`, a devDependency of these tests only). `null` when it reads nothing.
 */
export function readBack(matrix: QrMatrix, scale = 4): string | null {
  const side = (matrix.size + 8) * scale;
  const data = new Uint8ClampedArray(side * side * 4).fill(255);
  matrix.modules.forEach((row, y) => {
    row.forEach((dark, x) => {
      if (!dark) return;
      for (let dy = 0; dy < scale; dy += 1) {
        for (let dx = 0; dx < scale; dx += 1) {
          const at = (((y + 4) * scale + dy) * side + (x + 4) * scale + dx) * 4;
          data[at] = 0;
          data[at + 1] = 0;
          data[at + 2] = 0;
        }
      }
    });
  });
  const found = jsQR(data, side, side, { inversionAttempts: "dontInvert" });
  return found ? new TextDecoder().decode(Uint8Array.from(found.binaryData)) : null;
}
