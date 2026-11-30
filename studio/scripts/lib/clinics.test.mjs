import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  clinicCodeError,
  parseCsv,
  planClinicImport,
  readClinicSheet,
  readLandingPath,
  suggestClinicCode,
} from "./clinics.mjs";

const HEADER = "Clinic name,Code,Message,Landing page,Labels to print";

test("parses quoted cells, doubled quotes, CRLF and a byte-order mark", () => {
  assert.deepEqual(
    parseCsv('﻿a,b\r\n"one, two","say ""hi""\nthere"\r\nlast,\n'),
    [
      ["a", "b"],
      ["one, two", 'say "hi"\nthere'],
      ["last", ""],
    ],
  );
});

test("parses a last line without a line break", () => {
  assert.deepEqual(parseCsv("a,b\nc,d"), [
    ["a", "b"],
    ["c", "d"],
  ]);
});

test("refuses a file that ends inside a quoted cell", () => {
  assert.throws(() => parseCsv('a,"b\n'), /closing quote/);
});

test("reads the clinic template as shipped", () => {
  const text = readFileSync(new URL("../../../docs/clinics/clinic-template.csv", import.meta.url), "utf8");
  const { clinics, errors, warnings } = readClinicSheet(text);
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
  assert.equal(clinics.length, 2);
  for (const clinic of clinics) assert.equal(clinicCodeError(clinic.code), undefined);
});

test("reads a row, lowercases the code and fills the label count", () => {
  const { clinics, errors } = readClinicSheet(
    `${HEADER}\nExample Clinic ,  Example-Clinic ,"Hello, families",https://setebaidservices.org/go/nurse/,\n`,
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(clinics, [
    {
      line: 2,
      name: "Example Clinic",
      code: "example-clinic",
      message: "Hello, families",
      landingPath: "/go/nurse",
      labelCount: 6,
    },
  ]);
});

test("accepts the columns in any order and in any letter case, and skips blank rows", () => {
  const { clinics, errors } = readClinicSheet("code,CLINIC NAME\nabc-clinic,ABC\n,\n");
  assert.deepEqual(errors, []);
  assert.equal(clinics[0].name, "ABC");
  assert.equal(clinics[0].landingPath, undefined);
});

test("needs the name and code columns", () => {
  const { errors } = readClinicSheet("Clinic name,Message\nA,B\n");
  assert.match(errors[0].message, /"Code" column/);
});

test("warns about columns it does not read", () => {
  const { warnings } = readClinicSheet(`${HEADER},Notes\nA,abc,,,,x\n`);
  assert.match(warnings[0].message, /"Notes" is not used/);
});

test("reports each bad cell with its spreadsheet line", () => {
  const { clinics, errors } = readClinicSheet(
    [
      HEADER,
      "Good Clinic,good-clinic,,,",
      "Spaced Clinic,spaced clinic,,,",
      ",empty-name,,,",
      "Copy,good-clinic,,,",
      `Long,long-message,${"x".repeat(281)},,`,
      "Away,away-page,,https://example.com/go/x,",
      "Count,bad-count,,,two",
      "Zero,zero-count,,,0",
    ].join("\n"),
  );
  assert.equal(clinics.length, 1);
  const byLine = Object.fromEntries(errors.map((error) => [error.line, error.message]));
  assert.match(byLine[3], /dashes instead of spaces \(for example spaced-clinic\)/);
  assert.match(byLine[4], /"Clinic name" is empty/);
  assert.match(byLine[5], /already used on line 2/);
  assert.match(byLine[6], /281 characters/);
  assert.match(byLine[7], /must be a page on setebaidservices.org/);
  assert.match(byLine[8], /whole number/);
  assert.match(byLine[9], /from 1 to 600/);
});

test("code rules keep the dashboard's own names and malformed codes out", () => {
  assert.equal(clinicCodeError("main-street-peds"), undefined);
  assert.equal(clinicCodeError("clinic2"), undefined);
  assert.match(clinicCodeError("direct"), /visits without a card/);
  assert.match(clinicCodeError("go-events"), /visits without a card/);
  assert.match(clinicCodeError("ab"), /at least 3/);
  assert.match(clinicCodeError("a".repeat(41)), /at most 40/);
  for (const code of ["Upper", "-lead", "trail-", "dou--ble", "under_score", "slash/code"]) {
    assert.match(clinicCodeError(code), /lowercase letters/, code);
  }
});

test("suggests a code from a clinic name", () => {
  assert.equal(suggestClinicCode("Smith & Jones Pediatric Endocrinology"), "smith-and-jones-pediatric-endocrinology");
  assert.equal(suggestClinicCode("  Café  Clinic!! "), "cafe-clinic");
  assert.equal(suggestClinicCode("x".repeat(39) + " y"), "x".repeat(39));
});

test("reads landing page cells as site paths", () => {
  assert.equal(readLandingPath(""), undefined);
  assert.equal(readLandingPath("/go/doctor"), "/go/doctor");
  assert.equal(readLandingPath("go/doctor/"), "/go/doctor");
  assert.equal(readLandingPath("setebaidservices.org/go/doctor"), "/go/doctor");
  assert.equal(readLandingPath("https://www.setebaidservices.org/Go/Doctor"), "/go/doctor");
  assert.equal(readLandingPath("https://example.org/go/doctor"), null);
  assert.equal(readLandingPath("/"), null);
  assert.equal(readLandingPath("/go/doctor?x=1"), null);
});

const pages = [
  { _id: "page-go-doctor", path: "/go/doctor" },
  { _id: "page-go-nurse", path: "/go/nurse" },
  { _id: "page-go-events", path: "/go/events" },
];

function clinic(fields) {
  return { line: 2, name: "Example Clinic", code: "example-clinic", labelCount: 6, ...fields };
}

test("plans a new clinic as a draft QR redirect to the generic page", () => {
  const { actions, errors } = planClinicImport({ clinics: [clinic({})], pages });
  assert.deepEqual(errors, []);
  assert.equal(actions[0].action, "create");
  assert.deepEqual(actions[0].document, {
    _id: "drafts.redirect-clinic-example-clinic",
    _type: "redirect",
    status: "active",
    source: { _type: "slug", current: "/go/example-clinic" },
    destinationReference: { _type: "reference", _ref: "page-go-doctor" },
    utmSource: "example-clinic",
    utmCampaign: "clinic-labels",
    permanent: "false",
    clinic: { name: "Example Clinic", labelCount: 6 },
  });
});

test("sends a clinic with its own landing page there, and keeps its message", () => {
  const { actions } = planClinicImport({
    clinics: [clinic({ landingPath: "/go/nurse", message: "Hello" })],
    pages,
  });
  assert.equal(actions[0].document.destinationReference._ref, "page-go-nurse");
  assert.equal(actions[0].document.clinic.message, "Hello");
});

test("is idempotent: a second run over the same sheet changes nothing", () => {
  const first = planClinicImport({ clinics: [clinic({ message: "Hi" })], pages });
  const stored = { ...first.actions[0].document, _rev: "r1", _updatedAt: "2026-11-30" };
  const second = planClinicImport({ clinics: [clinic({ message: "Hi" })], pages, existing: [stored] });
  assert.equal(second.actions[0].action, "unchanged");
});

test("updates from the published document when there is no draft, keeping its status and other fields", () => {
  const published = {
    _id: "redirect-clinic-example-clinic",
    _rev: "r1",
    _type: "redirect",
    status: "inactive",
    source: { _type: "slug", current: "/go/example-clinic" },
    destinationReference: { _type: "reference", _ref: "page-go-doctor" },
    utmSource: "example-clinic",
    utmCampaign: "clinic-labels",
    permanent: "false",
    clinic: { name: "Old Name", labelCount: 6, message: "Old" },
  };
  const { actions } = planClinicImport({ clinics: [clinic({})], pages, existing: [published] });
  assert.equal(actions[0].action, "update");
  assert.equal(actions[0].document._id, "drafts.redirect-clinic-example-clinic");
  assert.equal(actions[0].document._rev, undefined);
  assert.equal(actions[0].document.status, "inactive");
  assert.deepEqual(actions[0].document.clinic, { name: "Example Clinic", labelCount: 6 });
});

test("a draft wins over the published document when deciding what changed", () => {
  const base = planClinicImport({ clinics: [clinic({})], pages }).actions[0].document;
  const published = { ...base, _id: "redirect-clinic-example-clinic", clinic: { name: "Old", labelCount: 6 } };
  const { actions } = planClinicImport({ clinics: [clinic({})], pages, existing: [published, base] });
  assert.equal(actions[0].action, "unchanged");
});

test("refuses a code that a page or another redirect already uses", () => {
  const { actions, errors } = planClinicImport({
    clinics: [
      clinic({ code: "nurse" }),
      clinic({ code: "chop-nurses", line: 3 }),
      clinic({ code: "t1d-summit", line: 4 }),
    ],
    pages: [...pages, { _id: "page-go-nurse-x", path: "/go/nurse" }],
    redirects: [
      { _id: "abc", source: "/go/chop-nurses", utmSource: "chop-nurses" },
      { _id: "def", source: "/go/summit", utmSource: "t1d-summit" },
    ],
  });
  assert.deepEqual(actions, []);
  assert.match(errors[0].message, /already a page/);
  assert.match(errors[1].message, /another redirect \(abc\)/);
  assert.match(errors[2].message, /another redirect \(def\)/);
});

test("refuses a landing page that is not published, and a missing generic page", () => {
  const custom = planClinicImport({ clinics: [clinic({ landingPath: "/go/nowhere" })], pages });
  assert.match(custom.errors[0].message, /not a published page/);

  const generic = planClinicImport({ clinics: [clinic({})], pages, genericPage: "/go/clinics" });
  assert.match(generic.errors[0].message, /generic clinic page \/go\/clinics/);
  assert.deepEqual(generic.actions, []);
});

test("refuses a malformed campaign tag", () => {
  const { errors } = planClinicImport({ clinics: [], pages, campaign: "Fall 2026" });
  assert.match(errors[0].message, /campaign tag/);
});
