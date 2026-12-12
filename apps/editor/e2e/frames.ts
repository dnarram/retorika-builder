/**
 * **The verdict of the sprint 39 día 6 frame walk** (sprint 44 día 1, David's answer 1a, conditioned on
 * reading the logs of its six reds first): the arrival passes when **the median of the five openings drops
 * no frame and no opening drops more than two**.
 *
 * Until sprint 44 each of the five openings had to drop none. In the six red runs on CI (#408, #423,
 * #426, #435, #442, #443) the openings with the arrival dropped `1,0,0,0,1`, `0,2,0,0,0`, `0,1,1,0,0`,
 * `0,0,0,0,1`, `0,1,0,0,0` and `0,0,1,0,0`, and **the control openings, the same panel with the arrival
 * held still, dropped none in thirty**: the arrival costs one 33 ms frame now and then on CI's runner with
 * the CPU four times slower, in 6 of 60 pull-request runs from 19 November to 11 December 2026. Every one
 * of the six is green here; what this accepts, said plainly, is that two openings of five may drop one or
 * two frames. It stays red when three of five drop any, or one drops three.
 *
 * Pure, so the rule is tested on its own (`test/frames.test.ts`) and the walk only measures.
 */
export interface FrameVerdict {
  /** The dropped frames of each opening, as measured. */
  readonly dropped: readonly number[];
  readonly median: number;
  readonly max: number;
  readonly ok: boolean;
}

/** The most frames one opening may drop. */
export const MAX_DROPPED_IN_ONE_OPENING = 2;

export function frameVerdict(dropped: readonly number[]): FrameVerdict {
  if (dropped.length === 0) throw new Error("frameVerdict: no opening was measured");
  const sorted = [...dropped].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 1
      ? (sorted[middle] ?? 0)
      : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
  const max = sorted[sorted.length - 1] ?? 0;
  return { dropped, median, max, ok: median === 0 && max <= MAX_DROPPED_IN_ONE_OPENING };
}
