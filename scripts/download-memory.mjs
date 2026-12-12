// The memory of `/api/download` with three 5 MiB PDFs, measured where it runs (ADR 0091, sprint 43 día 6).
//
// It sends what the editor sends for the heaviest site a PDF allows: the `archivo-adjunto` fixture
// with a third button pointed at a third file, and three PDFs of exactly 5 MiB whose bytes are random,
// as a real PDF's compressed streams are. Three downloads in a row, then two pairs at once. It prints
// what the route answered; the memory is read where the process lives — on Render, the service's
// «Metrics» tab, «Memory», over the minutes this runs.
//
//   node scripts/download-memory.mjs https://<the service>
//   node scripts/download-memory.mjs https://<the service> --fotos 45
//
// With `--fotos N` (sprint 44 día 2, David's adjustment 6) the site carries N photographs in all, its own
// and N minus those in «Equipo» sections of six, and the photographs fill the 12 MiB the route's cap was
// reasoned with for the document and photographs: with 45, about 265 KB each — 27 MiB of body with the
// three PDFs. Their bytes are random behind a JPEG's first three, as a real photograph's are
// incompressible; the route sniffs the first bytes and the publisher copies the rest.
//
// Nineteen requests at most, under the twenty a minute `publicGuard.ts` allows one address. A free
// instance asleep takes about a minute to wake: the first request waits for it.
import { readFileSync } from "node:fs";
import { join } from "node:path";

const base = process.argv[2];
if (!base) throw new Error("usage: node scripts/download-memory.mjs <origin> [--fotos N]");
const fotosAt = process.argv.indexOf("--fotos");
const wanted = fotosAt === -1 ? 0 : Number(process.argv[fotosAt + 1]);
if (fotosAt !== -1 && !(Number.isInteger(wanted) && wanted > 0 && wanted <= 45)) {
  throw new Error("--fotos takes a whole number from 1 to 45, the most a download carries");
}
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
const own = [...new Set(JSON.stringify(doc).match(/assets\/[^"]+/g) ?? [])];

// «Equipo» sections of six members, each with a photograph of its own, until the site carries `wanted`.
const team = JSON.parse(
  readFileSync(join(root, "fixtures/documents/equipo.json"), "utf8"),
).pages[0].sections.find((section) => section.preset.catalogId === "team");
const member = team.content.find((el) => el.slot === "members").items[0];
const extra = [];
for (let n = own.length; n < wanted; n++) extra.push(`assets/foto-${n + 1}.jpg`);
for (let start = 0; start < extra.length; start += 6) {
  const block = start / 6 + 1;
  const items = extra.slice(start, start + 6).map((src, i) => {
    const id = `${block}-${i + 1}`;
    return {
      id: `item-${id}`,
      elements: member.elements.map((el) => ({
        ...el,
        id: `${el.id}-${id}`,
        ...(el.slot === "photo" ? { value: { ...el.value, src, alt: `Foto ${src}` } } : {}),
      })),
    };
  });
  doc.pages[0].sections.push({
    ...team,
    id: `sec-team-${block}`,
    content: team.content.map((el) =>
      el.slot === "members"
        ? { ...el, id: `${el.id}-${block}`, items }
        : { ...el, id: `${el.id}-${block}` },
    ),
  });
}

// The 12 MiB the photographs and the document were given, shared by the extra photographs.
const TWELVE = 12 * 1024 * 1024;
const eachExtra = extra.length
  ? Math.floor(
      (TWELVE - 64 * 1024 - JSON.stringify(doc).length - own.length * photo.length) / extra.length,
    )
  : 0;
const jpeg = new Uint8Array(eachExtra);
for (let i = 0; i < jpeg.length; i += 65536) {
  crypto.getRandomValues(jpeg.subarray(i, Math.min(jpeg.length, i + 65536)));
}
if (jpeg.length) jpeg.set([0xff, 0xd8, 0xff, 0xe0]);

async function download() {
  const form = new FormData();
  form.set("document", JSON.stringify(doc));
  for (const src of own) form.append("photo", new File([photo], src, { type: "image/png" }));
  for (const src of extra) form.append("photo", new File([jpeg], src, { type: "image/jpeg" }));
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

const photoBytes = own.length * photo.length + extra.length * jpeg.length;
console.log(
  `${own.length + extra.length} photographs, ${(photoBytes / 1048576).toFixed(1)} MiB of them, and three PDFs of 5 MiB`,
);
console.log(new Date().toISOString(), "start — read Render's Memory graph from here");
for (let i = 1; i <= 3; i++) console.log(`in a row ${i}:`, await download());
for (let k = 1; k <= 2; k++)
  console.log(`two at once ${k}:`, await Promise.all([download(), download()]));
console.log(new Date().toISOString(), "end");
