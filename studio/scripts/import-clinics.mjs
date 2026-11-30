// Create or update the clinic entries from the clinic spreadsheet.
//
// Each row becomes the draft of a clinic Redirect (`redirect-clinic-<code>`):
// the printed address /go/<code>, tagged with the code as its Source, to the
// clinic's landing page or the generic clinic page. Rows are matched by code,
// so running the same sheet twice changes nothing. The script never
// publishes and never deletes: a clinic's address works once someone
// publishes its draft in the Studio, which also rebuilds the Website.
//
// Dry run by default; --apply writes the drafts.
//
//   pnpm clinics:import docs/clinics/clinic-template.csv
//   pnpm clinics:import <file.csv> --apply
//   pnpm clinics:import <file.csv> --campaign clinic-labels --generic-page /go/doctor
//
// The template and the note for the office: docs/clinics/.
import { readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { createClient } from "@sanity/client";

import { getPresentationPath } from "../presentation/routes.ts";
import {
  CLINIC_CAMPAIGN,
  GENERIC_CLINIC_PAGE,
  planClinicImport,
  readClinicSheet,
} from "./lib/clinics.mjs";

const USAGE =
  "Usage: pnpm clinics:import <file.csv> [--apply] [--campaign <tag>] [--generic-page </path>]";

function readOption(args, name) {
  const index = args.indexOf(name);
  if (index === -1) return undefined;
  const value = args[index + 1];
  if (!value || value.startsWith("--")) throw new Error(`${name} needs a value. ${USAGE}`);
  args.splice(index, 2);
  return value;
}

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
if (APPLY) args.splice(args.indexOf("--apply"), 1);
const campaign = readOption(args, "--campaign") ?? CLINIC_CAMPAIGN;
const genericPage = readOption(args, "--generic-page") ?? GENERIC_CLINIC_PAGE;
const [file, ...rest] = args;
if (!file || rest.length) {
  console.error(USAGE);
  process.exit(1);
}

for (const name of ["SANITY_STUDIO_PROJECT_ID", "SANITY_STUDIO_DATASET", "SANITY_AUTH_TOKEN"]) {
  if (!process.env[name]?.trim()) throw new Error(`Missing ${name} in studio/.env.local`);
}
const projectId = process.env.SANITY_STUDIO_PROJECT_ID.trim();
const dataset = process.env.SANITY_STUDIO_DATASET.trim();

// pnpm runs this from studio/; a relative path means the folder you typed it in.
const filePath = path.resolve(process.env.INIT_CWD ?? process.cwd(), file);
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
  "existing": *[_type == "redirect" && _id match "*redirect-clinic-*" && !(_id in path("versions.**"))],
  "redirects": *[_type == "redirect" && !(_id match "*redirect-clinic-*") && !(_id in path("versions.**"))]{
    _id, "source": source.current, utmSource
  },
  "pages": *[_type == "page" && defined(slug.current) && !(_id in path("drafts.**")) && !(_id in path("versions.**"))]{
    _id, _type, "slug": slug.current
  }
}`);

const pages = data.pages.flatMap((page) => {
  const pagePath = getPresentationPath(page._type, page.slug);
  return pagePath ? [{ _id: page._id, path: pagePath }] : [];
});

const plan = planClinicImport({
  clinics: sheet.clinics,
  existing: data.existing,
  redirects: data.redirects,
  pages,
  campaign,
  genericPage,
});
const errors = [...sheet.errors, ...plan.errors].sort((a, b) => a.line - b.line);

for (const { action, code, name, landingPath } of plan.actions) {
  console.log(`  ${action.padEnd(9)} /go/${code}  →  ${landingPath}  (${name})`);
}
const sheetCodes = new Set(sheet.clinics.map((clinic) => clinic.code));
const notInSheet = [
  ...new Set(
    data.existing
      .map((document) => document.utmSource)
      .filter((code) => code && !sheetCodes.has(code)),
  ),
];
if (notInSheet.length) {
  console.log(`  In Sanity but not in this sheet (left as they are): ${notInSheet.join(", ")}`);
}

if (errors.length) {
  console.log(`\n${errors.length} problem(s) to fix in the sheet before anything is written:`);
  for (const error of errors) printIssue("error", error);
  process.exit(1);
}

const writes = plan.actions.filter((item) => item.action !== "unchanged");
const count = (action) => plan.actions.filter((item) => item.action === action).length;
console.log(`\n${count("create")} to create, ${count("update")} to update, ${count("unchanged")} unchanged.`);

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
