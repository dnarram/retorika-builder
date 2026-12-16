/**
 * **A QR code, encoded here** (ADR 0095, sprint 45 día 11). Byte mode, error correction level M, versions 1
 * to 10, the mask chosen by the standard's penalty — ISO/IEC 18004 written out, with no dependency, for the
 * reason the favicon has none (ADR 0054): what this package draws is printed and stuck on a table, and a
 * library is code nobody here has read deciding where a customer's phone goes.
 *
 * **Deterministic**: the same text gives the same matrix — no clock, no randomness, ties between masks
 * broken by the lower index — so the same address prints the same QR on every machine and every day.
 *
 * Coordinates are `modules[y][x]`, `y` the row from the top and `x` the column from the left; `true` is a
 * dark module.
 */

/** Level M restores about 15 % of the code: a QR on a table survives a stain or a fold. */
const LEVEL_M_FORMAT_BITS = 0b00;

/** The error-correction codewords of each block, at level M, by version (index 0 unused). */
const EC_PER_BLOCK = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26] as const;

/** The blocks of each version at level M, as `[how many, data codewords each]` (index 0 unused). */
const BLOCKS: readonly (readonly (readonly [number, number])[])[] = [
  [],
  [[1, 16]],
  [[1, 28]],
  [[1, 44]],
  [[2, 32]],
  [[2, 43]],
  [[4, 27]],
  [[4, 31]],
  [
    [2, 38],
    [2, 39],
  ],
  [
    [3, 36],
    [2, 37],
  ],
  [
    [4, 43],
    [1, 44],
  ],
];

/** The centres of the alignment patterns, by version (index 0 unused). */
const ALIGNMENT: readonly (readonly number[])[] = [
  [],
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
];

/** The highest version this encoder writes: an address, even a long one, fits well before it. */
export const QR_MAX_VERSION = 10;

/** The penalty weights of the standard's four rules (ISO/IEC 18004, 7.8.3). */
const N1 = 3;
const N2 = 3;
const N3 = 40;
const N4 = 10;

export interface QrMatrix {
  version: number;
  /** Modules a side: `17 + 4 × version`. */
  size: number;
  /** The mask pattern applied, 0–7. */
  mask: number;
  /** `modules[y][x]`, `true` for a dark module. */
  modules: readonly (readonly boolean[])[];
}

/** The data codewords a version holds at level M. */
function dataCodewords(version: number): number {
  return (BLOCKS[version] ?? []).reduce((sum, [count, data]) => sum + count * data, 0);
}

/** The bits the character count takes in byte mode: 8 up to version 9, 16 from 10. */
function countBits(version: number): number {
  return version <= 9 ? 8 : 16;
}

/** The most bytes a version holds in byte mode at level M. */
export function qrCapacity(version: number): number {
  return Math.floor((dataCodewords(version) * 8 - 4 - countBits(version)) / 8);
}

/* ---------------------------------------------------------------------------------------------
 * Reed–Solomon over GF(256), the field of the standard: the primitive polynomial x⁸+x⁴+x³+x²+1.
 * ------------------------------------------------------------------------------------------- */

function gfMultiply(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i -= 1) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xff;
}

/** The generator polynomial of a degree, its leading 1 left out, highest power first. */
function rsDivisor(degree: number): number[] {
  const result = new Array<number>(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i += 1) {
    for (let j = 0; j < degree; j += 1) {
      result[j] = gfMultiply(result[j] as number, root);
      if (j + 1 < degree) result[j] = (result[j] as number) ^ (result[j + 1] as number);
    }
    root = gfMultiply(root, 0x02);
  }
  return result;
}

/** The error-correction codewords of one block: the remainder of its data divided by the generator. */
function rsRemainder(data: readonly number[], divisor: readonly number[]): number[] {
  const result = new Array<number>(divisor.length).fill(0);
  for (const byte of data) {
    const factor = byte ^ (result.shift() as number);
    result.push(0);
    for (let i = 0; i < divisor.length; i += 1) {
      result[i] = (result[i] as number) ^ gfMultiply(divisor[i] as number, factor);
    }
  }
  return result;
}

/* ---------------------------------------------------------------------------------------------
 * The codewords: mode, count, bytes, terminator, padding — then the blocks, interleaved.
 * ------------------------------------------------------------------------------------------- */

function pushBits(bits: number[], value: number, length: number): void {
  for (let i = length - 1; i >= 0; i -= 1) bits.push((value >>> i) & 1);
}

function codewordsFor(bytes: Uint8Array, version: number): number[] {
  const capacity = dataCodewords(version) * 8;
  const bits: number[] = [];
  pushBits(bits, 0b0100, 4);
  pushBits(bits, bytes.length, countBits(version));
  for (const byte of bytes) pushBits(bits, byte, 8);
  pushBits(bits, 0, Math.min(4, capacity - bits.length));
  pushBits(bits, 0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < capacity; pad ^= 0xec ^ 0x11) pushBits(bits, pad, 8);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    data.push(bits.slice(i, i + 8).reduce((byte, bit) => (byte << 1) | bit, 0));
  }

  const ecLength = EC_PER_BLOCK[version] as number;
  const divisor = rsDivisor(ecLength);
  const blocks: { data: number[]; ec: number[] }[] = [];
  let at = 0;
  for (const [count, size] of BLOCKS[version] ?? []) {
    for (let b = 0; b < count; b += 1) {
      const chunk = data.slice(at, at + size);
      at += size;
      blocks.push({ data: chunk, ec: rsRemainder(chunk, divisor) });
    }
  }
  const longest = Math.max(...blocks.map((block) => block.data.length));
  const out: number[] = [];
  for (let i = 0; i < longest; i += 1) {
    for (const block of blocks) if (i < block.data.length) out.push(block.data[i] as number);
  }
  for (let i = 0; i < ecLength; i += 1) {
    for (const block of blocks) out.push(block.ec[i] as number);
  }
  return out;
}

/* ---------------------------------------------------------------------------------------------
 * The matrix: function patterns, the codewords in their zigzag, the mask and the format.
 * ------------------------------------------------------------------------------------------- */

interface Grid {
  size: number;
  modules: boolean[][];
  isFunction: boolean[][];
}

function setFunction(grid: Grid, x: number, y: number, dark: boolean): void {
  (grid.modules[y] as boolean[])[x] = dark;
  (grid.isFunction[y] as boolean[])[x] = true;
}

/** The 15 format bits of a mask at level M: BCH(15,5), then the standard's XOR. */
function formatBits(mask: number): number {
  const data = (LEVEL_M_FORMAT_BITS << 3) | mask;
  let remainder = data;
  for (let i = 0; i < 10; i += 1) remainder = (remainder << 1) ^ ((remainder >>> 9) * 0x537);
  return ((data << 10) | remainder) ^ 0x5412;
}

function drawFormat(grid: Grid, mask: number): void {
  const bits = formatBits(mask);
  const bit = (i: number) => ((bits >>> i) & 1) !== 0;
  const { size } = grid;
  // Around the top-left finder.
  for (let i = 0; i <= 5; i += 1) setFunction(grid, 8, i, bit(i));
  setFunction(grid, 8, 7, bit(6));
  setFunction(grid, 8, 8, bit(7));
  setFunction(grid, 7, 8, bit(8));
  for (let i = 9; i < 15; i += 1) setFunction(grid, 14 - i, 8, bit(i));
  // The copy split between the other two finders, and the module that is always dark.
  for (let i = 0; i < 8; i += 1) setFunction(grid, size - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i += 1) setFunction(grid, 8, size - 15 + i, bit(i));
  setFunction(grid, 8, size - 8, true);
}

/** The 18 version bits, from version 7: BCH(18,6), in the two blocks beside the far finders. */
function drawVersion(grid: Grid, version: number): void {
  if (version < 7) return;
  let remainder = version;
  for (let i = 0; i < 12; i += 1) remainder = (remainder << 1) ^ ((remainder >>> 11) * 0x1f25);
  const bits = (version << 12) | remainder;
  for (let i = 0; i < 18; i += 1) {
    const dark = ((bits >>> i) & 1) !== 0;
    const a = grid.size - 11 + (i % 3);
    const b = Math.floor(i / 3);
    setFunction(grid, a, b, dark);
    setFunction(grid, b, a, dark);
  }
}

function drawFunctionPatterns(grid: Grid, version: number): void {
  const { size } = grid;
  for (let i = 0; i < size; i += 1) {
    setFunction(grid, 6, i, i % 2 === 0);
    setFunction(grid, i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [
    [3, 3],
    [size - 4, 3],
    [3, size - 4],
  ] as const) {
    for (let dy = -4; dy <= 4; dy += 1) {
      for (let dx = -4; dx <= 4; dx += 1) {
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || y < 0 || x >= size || y >= size) continue;
        const distance = Math.max(Math.abs(dx), Math.abs(dy));
        setFunction(grid, x, y, distance !== 2 && distance !== 4);
      }
    }
  }
  const centres = ALIGNMENT[version] ?? [];
  const last = centres.length - 1;
  for (let i = 0; i < centres.length; i += 1) {
    for (let j = 0; j < centres.length; j += 1) {
      // Not where a finder already stands.
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) continue;
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          setFunction(
            grid,
            (centres[i] as number) + dx,
            (centres[j] as number) + dy,
            Math.max(Math.abs(dx), Math.abs(dy)) !== 1,
          );
        }
      }
    }
  }
  // Reserve the format's modules before the data is laid; the real bits come with the mask.
  drawFormat(grid, 0);
  drawVersion(grid, version);
}

/** The codewords' bits in the standard's zigzag: two columns at a time from the bottom right. */
function drawCodewords(grid: Grid, codewords: readonly number[]): void {
  const { size } = grid;
  let i = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vertical = 0; vertical < size; vertical += 1) {
      for (let j = 0; j < 2; j += 1) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vertical : vertical;
        if (!(grid.isFunction[y] as boolean[])[x] && i < codewords.length * 8) {
          (grid.modules[y] as boolean[])[x] =
            (((codewords[i >>> 3] as number) >>> (7 - (i & 7))) & 1) !== 0;
          i += 1;
        }
      }
    }
  }
}

/** Whether a mask pattern inverts the module at a place (ISO/IEC 18004, table 10). */
export function masked(mask: number, x: number, y: number): boolean {
  switch (mask) {
    case 0:
      return (x + y) % 2 === 0;
    case 1:
      return y % 2 === 0;
    case 2:
      return x % 3 === 0;
    case 3:
      return (x + y) % 3 === 0;
    case 4:
      return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
    case 5:
      return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6:
      return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    case 7:
      return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
    default:
      throw new Error(`masked: no mask ${mask}`);
  }
}

/** Inverts every data module the mask names; applied twice it undoes itself. */
function applyMask(grid: Grid, mask: number): void {
  for (let y = 0; y < grid.size; y += 1) {
    for (let x = 0; x < grid.size; x += 1) {
      if (!(grid.isFunction[y] as boolean[])[x] && masked(mask, x, y)) {
        (grid.modules[y] as boolean[])[x] = !(grid.modules[y] as boolean[])[x];
      }
    }
  }
}

/* ---------------------------------------------------------------------------------------------
 * The penalty (ISO/IEC 18004, 7.8.3): runs, 2×2 blocks, finder-like patterns, and the balance.
 * ------------------------------------------------------------------------------------------- */

function addRun(length: number, history: number[], size: number): void {
  // A light border before the first run, as the quiet zone is.
  const run = history[0] === 0 ? length + size : length;
  history.pop();
  history.unshift(run);
}

function finderLike(history: readonly number[]): number {
  const n = history[1] as number;
  const core =
    n > 0 && history[2] === n && history[3] === n * 3 && history[4] === n && history[5] === n;
  return (
    (core && (history[0] as number) >= n * 4 && (history[6] as number) >= n ? 1 : 0) +
    (core && (history[6] as number) >= n * 4 && (history[0] as number) >= n ? 1 : 0)
  );
}

function lineScore(line: readonly boolean[], size: number): number {
  let score = 0;
  let colour = false;
  let run = 0;
  const history = [0, 0, 0, 0, 0, 0, 0];
  for (const dark of line) {
    if (dark === colour) {
      run += 1;
      if (run === 5) score += N1;
      else if (run > 5) score += 1;
    } else {
      addRun(run, history, size);
      if (!colour) score += finderLike(history) * N3;
      colour = dark;
      run = 1;
    }
  }
  // A light border after the last run.
  if (colour) {
    addRun(run, history, size);
    run = 0;
  }
  addRun(run + size, history, size);
  return score + finderLike(history) * N3;
}

/** The standard's penalty of a finished matrix: the lowest is the mask to keep. */
export function penalty(modules: readonly (readonly boolean[])[]): number {
  const size = modules.length;
  let score = 0;
  for (let y = 0; y < size; y += 1) score += lineScore(modules[y] as boolean[], size);
  for (let x = 0; x < size; x += 1) {
    score += lineScore(
      modules.map((row) => row[x] as boolean),
      size,
    );
  }
  for (let y = 0; y < size - 1; y += 1) {
    for (let x = 0; x < size - 1; x += 1) {
      const c = modules[y]?.[x];
      if (c === modules[y]?.[x + 1] && c === modules[y + 1]?.[x] && c === modules[y + 1]?.[x + 1]) {
        score += N2;
      }
    }
  }
  const dark = modules.reduce((sum, row) => sum + row.filter(Boolean).length, 0);
  const total = size * size;
  const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
  return score + k * N4;
}

/* ---------------------------------------------------------------------------------------------
 * The encoder.
 * ------------------------------------------------------------------------------------------- */

/**
 * The QR of a text — an address — in the smallest version from 1 to 10 that holds it at level M, with the
 * mask whose penalty is lowest. `mask` forces one, for the tests that read every mask back.
 *
 * Throws for an empty text (**a QR that leads nowhere is not drawn**) and for one longer than version 10
 * holds, 213 bytes.
 */
export function encodeQr(text: string, options: { mask?: number } = {}): QrMatrix {
  const bytes = new TextEncoder().encode(text);
  if (bytes.length === 0) {
    throw new Error("encodeQr: nothing to encode — a QR of an empty address leads nowhere");
  }
  let version = 0;
  for (let v = 1; v <= QR_MAX_VERSION; v += 1) {
    if (bytes.length <= qrCapacity(v)) {
      version = v;
      break;
    }
  }
  if (version === 0) {
    throw new Error(
      `encodeQr: ${bytes.length} bytes do not fit version ${QR_MAX_VERSION} at level M (${qrCapacity(QR_MAX_VERSION)} at most)`,
    );
  }
  if (
    options.mask !== undefined &&
    !(Number.isInteger(options.mask) && options.mask >= 0 && options.mask <= 7)
  ) {
    throw new Error(`encodeQr: no mask ${options.mask}`);
  }

  const size = 17 + 4 * version;
  const grid: Grid = {
    size,
    modules: Array.from({ length: size }, () => new Array<boolean>(size).fill(false)),
    isFunction: Array.from({ length: size }, () => new Array<boolean>(size).fill(false)),
  };
  drawFunctionPatterns(grid, version);
  drawCodewords(grid, codewordsFor(bytes, version));

  let mask = options.mask ?? -1;
  if (mask < 0) {
    let lowest = Number.POSITIVE_INFINITY;
    for (let candidate = 0; candidate < 8; candidate += 1) {
      applyMask(grid, candidate);
      drawFormat(grid, candidate);
      const score = penalty(grid.modules);
      if (score < lowest) {
        lowest = score;
        mask = candidate;
      }
      applyMask(grid, candidate);
    }
  }
  applyMask(grid, mask);
  drawFormat(grid, mask);
  return { version, size, mask, modules: grid.modules };
}
