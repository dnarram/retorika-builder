/**
 * **What the frame walk's trace says the arrival costs** (sprint 45 día 3). The walk «sprint 39 día 6 —
 * la llegada enfocándose, medida» drops a 33 ms frame now and then on CI's runner with the CPU four times
 * slower (6 of 60 pull-request runs, `e2e/frames.ts`), and the cause was not found. With
 * `RETORIKA_FRAME_TRACE` set it writes a Chromium performance trace of its ten warm openings, each marked
 * `rb-held` (the arrival held still) or `rb-arrival`; this reads it.
 *
 * For each kind of opening, the self time of every traced event per opening, by the thread it ran on —
 * the renderer's main thread, the compositor, the raster workers, `viz` (the display compositor, which
 * draws in software where there is no GPU, as on CI) and the GPU — and what the arrival adds, largest
 * first. That is the answer the plan asks for: decoding the thumbnails, rastering the blur, or
 * compositing. Not a test: a measurement, printed.
 *
 *   node apps/editor/audit/frame-trace.mts <trace.json>
 */
import { readFileSync } from "node:fs";

interface TraceEvent {
  name: string;
  ph: string;
  ts: number;
  dur?: number;
  pid: number;
  tid: number;
  args?: { name?: string; data?: { message?: string } };
}
type Kind = "held" | "arrival";

const path = process.argv[2];
if (!path) throw new Error("usage: node apps/editor/audit/frame-trace.mts <trace.json>");
const raw = JSON.parse(readFileSync(path, "utf8")) as TraceEvent[] | { traceEvents: TraceEvent[] };
const events = Array.isArray(raw) ? raw : raw.traceEvents;

const threadName = new Map<string, string>();
for (const e of events) {
  if (e.ph === "M" && e.name === "thread_name")
    threadName.set(`${e.pid}:${e.tid}`, e.args?.name ?? "");
}
function threadOf(e: TraceEvent): string {
  const name = threadName.get(`${e.pid}:${e.tid}`) ?? "?";
  if (name === "CrRendererMain") return "main";
  if (name.includes("CompositorTileWorker") || name.includes("Raster")) return "raster";
  if (name.startsWith("Compositor")) return "compositor";
  if (name.includes("VizCompositor")) return "viz";
  if (name.includes("GpuMain")) return "gpu";
  return name;
}

// The walk's marks: each opens a segment that the next one closes.
const marks = events
  .filter((e) => e.name === "TimeStamp" && /^rb-(held|arrival)$/.test(e.args?.data?.message ?? ""))
  .map((e) => ({ ts: e.ts, kind: (e.args?.data?.message ?? "").slice(3) as Kind }))
  .sort((a, b) => a.ts - b.ts);
if (marks.length === 0) throw new Error("frame-trace: no rb-held / rb-arrival marks in the trace");
let end = 0;
for (const e of events) end = Math.max(end, e.ts + (e.dur ?? 0));
const segments = marks.map((mark, i) => ({ ...mark, to: marks[i + 1]?.ts ?? end }));
const segmentOf = (ts: number) => segments.find((s) => ts >= s.ts && ts < s.to);

// Self time: a complete event's duration less its children's on the same thread.
const complete = events.filter((e) => e.ph === "X" && typeof e.dur === "number");
const self = new Map<TraceEvent, number>();
const byThread = new Map<string, TraceEvent[]>();
for (const e of complete) {
  const key = `${e.pid}:${e.tid}`;
  byThread.set(key, [...(byThread.get(key) ?? []), e]);
}
for (const list of byThread.values()) {
  list.sort((a, b) => a.ts - b.ts || (b.dur ?? 0) - (a.dur ?? 0));
  const stack: TraceEvent[] = [];
  for (const e of list) {
    while (stack.length > 0) {
      const top = stack[stack.length - 1];
      if (top && top.ts + (top.dur ?? 0) <= e.ts) stack.pop();
      else break;
    }
    self.set(e, e.dur ?? 0);
    const parent = stack[stack.length - 1];
    if (parent) self.set(parent, (self.get(parent) ?? 0) - (e.dur ?? 0));
    stack.push(e);
  }
}

const count: Record<Kind, number> = { held: 0, arrival: 0 };
for (const s of segments) count[s.kind] += 1;
const totals: Record<Kind, Map<string, number>> = { held: new Map(), arrival: new Map() };
for (const e of complete) {
  const segment = segmentOf(e.ts);
  if (!segment) continue;
  const key = `${threadOf(e)} · ${e.name}`;
  const into = totals[segment.kind];
  into.set(key, (into.get(key) ?? 0) + (self.get(e) ?? 0));
}
const perOpening = (kind: Kind, key: string) => (totals[kind].get(key) ?? 0) / count[kind] / 1000;
const rows = [...new Set([...totals.held.keys(), ...totals.arrival.keys()])]
  .map((key) => ({ key, held: perOpening("held", key), arrival: perOpening("arrival", key) }))
  .map((row) => ({ ...row, extra: row.arrival - row.held }))
  .sort((a, b) => b.extra - a.extra);

const ms = (value: number) => value.toFixed(1).padStart(6);
console.log(
  `openings: ${count.held} held still, ${count.arrival} with the arrival — ms of self time per opening`,
);
console.log("what the arrival adds, largest first:");
for (const row of rows.slice(0, 15)) {
  console.log(`  ${ms(row.extra)}   (${ms(row.arrival)} against ${ms(row.held)})   ${row.key}`);
}
console.log("by thread, per opening, with the arrival against held still:");
for (const thread of ["main", "compositor", "raster", "viz", "gpu"]) {
  const sum = (kind: Kind) =>
    rows.filter((row) => row.key.startsWith(`${thread} · `)).reduce((a, row) => a + row[kind], 0);
  console.log(`  ${thread.padEnd(11)} ${ms(sum("arrival"))} against ${ms(sum("held"))}`);
}
const decodes = (kind: Kind) =>
  complete.filter((e) => /Decode/.test(e.name) && segmentOf(e.ts)?.kind === kind);
for (const kind of ["arrival", "held"] as const) {
  const list = decodes(kind);
  const time = list.reduce((a, e) => a + (self.get(e) ?? 0), 0) / count[kind] / 1000;
  console.log(
    `image decoding, ${kind}: ${(list.length / count[kind]).toFixed(1)} events and ${time.toFixed(1)} ms per opening`,
  );
}
