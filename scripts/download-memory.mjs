// The memory of `/api/download` with three 5 MiB PDFs, measured where it runs (ADR 0091, sprint 43 día 6).
//
// It sends what the editor sends for the heaviest site a PDF allows: the `archivo-adjunto` fixture
// with a third button pointed at a third file, and three PDFs of exactly 5 MiB whose bytes are random,
// as a real PDF's compressed streams are. Three downloads in a row, then two pairs at once. It prints
// what the route answered; the memory is read where the process lives — on Render, the service's
// «Metrics» tab, «Memory», over the minutes this runs.
//
//   node scripts/download-memory.mjs https://<the service>
//
// Nineteen requests at most, under the twenty a minute `publicGuard.ts` allows one address. A free
// instance asleep takes about a minute to wake: the first request waits for it.
import { readFileSync } from "node:fs";
import { join } from "node:path";

const base = process.argv[2];
if (!base) throw new Error("usage: node scripts/download-memory.mjs <origin>");
const root = join(import.meta.dirname, "..");

const doc = JSON.parse(readFileSync(join(root, "fixtures/documents/archivo-adjunto.json"), "utf8"));
const ids = ["3f9a7c21", "0c4e9b17", "5d1e2a90"];
const MIB5 = 5 * 1024 * 1024;
doc.files = ids.map((id, i) => ({ id, name: `Fichero ${i + 1}.pdf`, bytes: MIB5 }));
const third = doc.pages[0].sections
  .flatMap((section) => section.content)
  .find((el) => !el.hidden && el.value?.kind === "link" && !el.value.href.startsWith("archivo:"));
if (!third) throw new Error("the fixture has no third button to point at a file");
third.value = { ...third.value, href: "archivo:5d1e2a90" };

const pdf = new Uint8Array(MIB5);
for (let i = 0; i < pdf.length; i += 65536) {
  crypto.getRandomValues(pdf.subarray(i, Math.min(pdf.length, i + 65536)));
}
pdf.set(new TextEncoder().encode("%PDF-1.4\n"));
const photo = readFileSync(join(root, "fixtures/assets/portada.png"));
const photos = [...new Set(JSON.stringify(doc).match(/assets\/[^"]+/g) ?? [])];

async function download() {
  const form = new FormData();
  form.set("document", JSON.stringify(doc));
  for (const src of photos) form.append("photo", new File([photo], src, { type: "image/png" }));
  for (const id of ids) {
    form.append("file", new File([pdf], `archivo-${id}.pdf`, { type: "application/pdf" }));
  }
  const started = Date.now();
  const response = await fetch(new URL("/api/download", base), { method: "POST", body: form });
  const body = await response.arrayBuffer();
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  const size = (body.byteLength / 1048576).toFixed(1);
  const why = response.ok ? "" : ` ${new TextDecoder().decode(body).slice(0, 120)}`;
  return `${response.status} ${size} MB in ${seconds} s${why}`;
}

console.log(new Date().toISOString(), "start — read Render's Memory graph from here");
for (let i = 1; i <= 3; i++) console.log(`in a row ${i}:`, await download());
for (let k = 1; k <= 2; k++)
  console.log(`two at once ${k}:`, await Promise.all([download(), download()]));
console.log(new Date().toISOString(), "end");
