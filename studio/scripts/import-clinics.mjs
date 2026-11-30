// Create or update clinic entries from Setebaid's clinic spreadsheet.
//
// Each row becomes the draft of a clinic document: its name, the code made
// from the name (its address is /go/<code>), whether it has its own page,
// and the message for that page. Rows match clinics by name, or by the code
// the name makes, so running the same sheet twice changes nothing. The
// sheet's message is plain text and becomes one paragraph a line; a message
// formatted later in the Studio is kept while its text matches the sheet's,
// and the dry run says when a row would replace one. The script never
// publishes and never deletes.
//
// Dry run by default; --apply writes the drafts.
//
//   pnpm clinics:import <file.csv>
//   pnpm clinics:import <file.csv> --apply
//
// The template and the note for the office: docs/clinics/.
import { readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { createClient } from "@sanity/client";

import { clinicGeneralPagePath } from "../../shared/clinic-settings.ts";
import { clinicPath } from "../../shared/clinics.ts";
import { planClinicImport, readClinicSheet } from "./lib/clinics.mjs";

const USAGE = "Usage: pnpm clinics:import <file.csv> [--apply]";

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const files = args.filter((arg) => arg !== "--apply");
if (files.length !== 1 || files[0].startsWith("--")) {
  console.error(USAGE);
  process.exit(1);
}

for (const name of ["SANITY_STUDIO_PROJECT_ID", "SANITY_STUDIO_DATASET", "SANITY_AUTH_TOKEN"]) {
  if (!process.env[name]?.trim()) throw new Error(`Missing ${name} in studio/.env.local`);
}
const projectId = process.env.SANITY_STUDIO_PROJECT_ID.trim();
const dataset = process.env.SANITY_STUDIO_DATASET.trim();

// pnpm runs this from studio/; a relative path means the folder you typed it in.
const filePath = path.resolve(process.env.INIT_CWD ?? process.cwd(), files[0]);
const sheet = readClinicSheet(readFileSync(filePath, "utf8"));

const printIssue = (label, { line, message }) =>
  console.log(`  ${label}${line ? ` line ${line}:` : ":"} ${message}`);

console.log(`Clinic sheet: ${filePath}`);
console.log(`Sanity: project ${projectId}, dataset ${dataset}${APPLY ? "" : " (dry run, nothing is written)"}`);
for (const warning of sheet.warnings) printIssue("warning", warning);

const client = createClient({
  apiVersion: "2026-03-23",
  dataset,
  projectId,
  token: process.env.SANITY_AUTH_TOKEN.trim(),
  useCdn: false,
  perspective: "raw",
});

const data = await client.fetch(`{
  "existing": *[_type == "clinic" && !(_id in path("versions.**"))],
  "pages": *[_type == "page" && slug.current match "*go/*"].slug.current,
  "redirects": *[_type == "redirect" && !(_id in path("versions.**"))]{
    _id, "source": source.current, utmSource
  },
  "generalPageSlug": *[_id == "clinicSettings"][0].generalPage->slug.current
}`);

const { generalPageSlug, ...known } = data;
const plan = planClinicImport({ clinics: sheet.clinics, ...known });
const generalPage = clinicGeneralPagePath(generalPageSlug);
const errors = [...sheet.errors, ...plan.errors].sort((a, b) => a.line - b.line);

for (const { action, code, name, hasOwnPage, replacesFormattedMessage } of plan.actions) {
  const target = hasOwnPage ? "its own page" : `the general page ${generalPage}`;
  console.log(`  ${action.padEnd(9)} ${clinicPath(code)}  →  ${target}  (${name})`);
  if (replacesFormattedMessage) {
    console.log(
      `            its message was formatted in the Studio; the sheet's text differs, so ` +
        "the sheet's plain text replaces it and the formatting is lost",
    );
  }
}

if (errors.length) {
  console.log(`\n${errors.length} problem(s) to fix in the sheet before anything is written:`);
  for (const error of errors) printIssue("error", error);
  process.exit(1);
}

const writes = plan.actions.filter((item) => item.action !== "unchanged");
const count = (action) => plan.actions.filter((item) => item.action === action).length;
console.log(`\n${count("create")} to create, ${count("update")} to update, ${count("unchanged")} unchanged.`);
const formattedLost = plan.actions.filter((item) => item.replacesFormattedMessage).length;
if (formattedLost) {
  console.log(
    `${formattedLost} of them replace a message formatted in the Studio. To keep the formatting, ` +
      "make the sheet's message the same text as the Studio's (one line a paragraph or list item), " +
      "or delete that row from the sheet.",
  );
}

if (!APPLY) {
  console.log("Dry run. Run again with --apply to write these as drafts.");
  process.exit(0);
}
if (!writes.length) process.exit(0);

const transaction = client.transaction();
for (const { document } of writes) transaction.createOrReplace(document);
await transaction.commit({ visibility: "async" });
console.log(
  `Wrote ${writes.length} draft(s). Check each one with pnpm page:check <id>, then publish them ` +
    "in the Studio (Clinics) to make their addresses work.",
);
for (const { document } of writes) console.log(`  ${document._id.replace(/^drafts\./, "")}`);
