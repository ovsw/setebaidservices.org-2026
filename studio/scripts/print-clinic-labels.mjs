// Write the printable clinic label sheet (HTML) from the clinic entries.
//
// By default it reads the published clinic entries: their addresses work.
// --drafts also takes unpublished ones, to proof a sheet before publishing
// (the cover marks them). --csv <file> reads the clinic spreadsheet instead of
// Sanity, for a proof before the import. --code a,b prints only those clinics.
// Open the file in a browser and print it: see the cover page.
//
//   pnpm clinics:labels
//   pnpm clinics:labels --drafts --code example-clinic
//   pnpm clinics:labels --csv docs/clinics/clinic-template.csv --out labels/proof.html
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { createClient } from "@sanity/client";

import { renderLabelSheet } from "./lib/clinic-labels.mjs";
import { DEFAULT_LABEL_COUNT, readClinicSheet } from "./lib/clinics.mjs";

const USAGE =
  "Usage: pnpm clinics:labels [--drafts] [--code <code,code>] [--csv <file.csv>] [--out <file.html>]";

const args = process.argv.slice(2);
function readOption(name) {
  const index = args.indexOf(name);
  if (index === -1) return undefined;
  const value = args[index + 1];
  if (!value || value.startsWith("--")) throw new Error(`${name} needs a value. ${USAGE}`);
  args.splice(index, 2);
  return value;
}
const DRAFTS = args.includes("--drafts");
if (DRAFTS) args.splice(args.indexOf("--drafts"), 1);
const csv = readOption("--csv");
const codes = readOption("--code")?.split(",").map((code) => code.trim().toLowerCase()).filter(Boolean);
const out = readOption("--out");
if (args.length) {
  console.error(USAGE);
  process.exit(1);
}

// pnpm runs this from studio/; a relative path means the folder you typed it in.
const here = process.env.INIT_CWD ?? process.cwd();
const repoRoot = path.resolve(import.meta.dirname, "../..");
const today = new Date().toISOString().slice(0, 10);
const outPath = out
  ? path.resolve(here, out)
  : path.join(repoRoot, "labels", `clinic-labels-${today}.html`);

async function clinicsFromSanity() {
  for (const name of ["SANITY_STUDIO_PROJECT_ID", "SANITY_STUDIO_DATASET", "SANITY_AUTH_TOKEN"]) {
    if (!process.env[name]?.trim()) throw new Error(`Missing ${name} in studio/.env.local`);
  }
  const client = createClient({
    apiVersion: "2026-03-23",
    projectId: process.env.SANITY_STUDIO_PROJECT_ID.trim(),
    dataset: process.env.SANITY_STUDIO_DATASET.trim(),
    token: process.env.SANITY_AUTH_TOKEN.trim(),
    useCdn: false,
    perspective: "raw",
  });
  const documents = await client.fetch(
    `*[_type == "redirect" && defined(clinic.name) && defined(utmSource) && !(_id in path("versions.**"))]{
      _id, status, utmSource, "name": clinic.name, "labelCount": clinic.labelCount
    }`,
  );

  // One entry per clinic: its draft when --drafts and one exists, else published.
  const published = new Map();
  const drafts = new Map();
  for (const document of documents) {
    (document._id.startsWith("drafts.") ? drafts : published).set(document.utmSource, document);
  }
  const codes = new Set([...published.keys(), ...(DRAFTS ? drafts.keys() : [])]);
  return [...codes].flatMap((code) => {
    const document = (DRAFTS && drafts.get(code)) || published.get(code);
    if (document.status === "inactive") return [];
    return [
      {
        name: document.name,
        code,
        labelCount: document.labelCount ?? DEFAULT_LABEL_COUNT,
        draft: !published.has(code),
      },
    ];
  });
}

let clinics;
if (csv) {
  const sheet = readClinicSheet(readFileSync(path.resolve(here, csv), "utf8"));
  if (sheet.errors.length) {
    for (const { line, message } of sheet.errors) console.error(`  error line ${line}: ${message}`);
    process.exit(1);
  }
  clinics = sheet.clinics.map((clinic) => ({ ...clinic, draft: true }));
} else {
  clinics = await clinicsFromSanity();
}

if (codes) {
  const missing = codes.filter((code) => !clinics.some((clinic) => clinic.code === code));
  if (missing.length) {
    console.error(`No ${csv ? "row" : DRAFTS ? "clinic entry" : "published clinic"} for: ${missing.join(", ")}`);
    process.exit(1);
  }
  clinics = clinics.filter((clinic) => codes.includes(clinic.code));
}
clinics.sort((a, b) => a.name.localeCompare(b.name));
if (!clinics.length) {
  console.error(
    DRAFTS || csv ? "No clinics to print." : "No published clinics to print. Add --drafts to include drafts.",
  );
  process.exit(1);
}

mkdirSync(path.dirname(outPath), { recursive: true });
writeFileSync(outPath, renderLabelSheet(clinics));
const drafts = clinics.filter((clinic) => clinic.draft).length;
console.log(`Wrote ${outPath}`);
console.log(
  `${clinics.length} clinic(s)` +
    (drafts ? `, ${drafts} not published yet: their addresses do not work until they are published.` : "."),
);
