import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { clinicCodeError, clinicCodeFromName } from "../../../shared/clinics.ts";
import { parseCsv, planClinicImport, readClinicSheet } from "./clinics.mjs";

const HEADER = "Clinic name,Own page (yes or no),Message for the clinic's own page";

test("makes a clinic's code from its name", () => {
  assert.equal(clinicCodeFromName("Main Street Pediatrics"), "main-street-pediatrics");
  assert.equal(clinicCodeFromName("  St. Luke's  Clinic "), "st-lukes-clinic");
  assert.equal(clinicCodeFromName("Ped’s & Teens — Café"), "peds-and-teens-cafe");
  assert.equal(clinicCodeFromName("A".repeat(30) + " " + "b".repeat(30)).length <= 40, true);
  assert.equal(clinicCodeFromName("x".repeat(39) + " yz"), "x".repeat(39));
  assert.equal(clinicCodeFromName(""), "");
});

test("refuses codes the Website cannot use as an address and Source", () => {
  assert.equal(clinicCodeError("main-street-peds"), undefined);
  assert.match(clinicCodeError(""), /empty/);
  assert.match(clinicCodeError("ab"), /at least 3/);
  assert.match(clinicCodeError("Main-Street"), /lowercase/);
  assert.match(clinicCodeError("main street"), /dashes instead of spaces/);
  assert.match(clinicCodeError("direct"), /visits without a card/);
  assert.match(clinicCodeError("go-doctor"), /visits without a card/);
  assert.match(clinicCodeError("a".repeat(41)), /at most 40/);
});

test("parses quoted cells, doubled quotes, line breaks and a byte-order mark", () => {
  assert.deepEqual(parseCsv('﻿a,"b, c","say ""hi""\nthere"\r\nd,,\n'), [
    ["a", "b, c", 'say "hi"\nthere'],
    ["d", "", ""],
  ]);
  assert.throws(() => parseCsv('a,"b'), /closing quote/);
});

test("reads the three columns and makes each code from the name", () => {
  const { clinics, errors, warnings } = readClinicSheet(
    `${HEADER}\nExample Clinic ,Yes,"Hello, families"\nSample  Center,,\nThird Clinic,no,Kept for later\n`,
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(clinics, [
    { line: 2, name: "Example Clinic", code: "example-clinic", hasOwnPage: true, message: "Hello, families" },
    { line: 3, name: "Sample Center", code: "sample-center", hasOwnPage: false, message: undefined },
    { line: 4, name: "Third Clinic", code: "third-clinic", hasOwnPage: false, message: "Kept for later" },
  ]);
  assert.deepEqual(warnings, [
    { line: 4, message: "The message is kept, but it shows only once the clinic has its own page" },
  ]);
});

test("the template's example rows must be deleted before an import", () => {
  const template = readFileSync(new URL("../../../docs/clinics/clinic-template.csv", import.meta.url), "utf8");
  const { clinics, errors } = readClinicSheet(template);
  assert.deepEqual(clinics, []);
  assert.deepEqual(
    errors.map(({ line, message }) => [line, message]),
    [
      [2, "This is an example row from the template: delete it"],
      [3, "This is an example row from the template: delete it"],
    ],
  );
});

test("reports each problem with its line", () => {
  const { clinics, errors } = readClinicSheet(
    [
      HEADER,
      "Example Clinic,maybe,",
      "Own Page Clinic,yes,",
      ",no,",
      "Go Doctor,no,",
      `Long Message Clinic,yes,${"x".repeat(401)}`,
    ].join("\n"),
  );
  assert.deepEqual(clinics, []);
  assert.deepEqual(
    errors.map(({ line, message }) => [line, message]),
    [
      [2, '"Own page (yes or no)" must be yes or no, not "maybe"'],
      [3, `The clinic has its own page, so "Message for the clinic's own page" is needed`],
      [4, '"Clinic name" is empty'],
      [5, "The name does not make a usable address (go-doctor): The Website already uses this name for visits without a card"],
      [6, `"Message for the clinic's own page" has 401 characters; keep it to 400`],
    ],
  );
});

test("refuses two names that make the same address", () => {
  const { errors } = readClinicSheet(`${HEADER}\nExample Clinic,no,\nExample  clinic!,no,\n`);
  assert.deepEqual(errors, [
    { line: 3, message: "The name makes the same address, /go/example-clinic, as line 2" },
  ]);
});

test("needs every column of the template", () => {
  const { errors } = readClinicSheet("Clinic name,Message\nExample Clinic,Hi\n");
  assert.deepEqual(
    errors.map(({ message }) => message),
    [
      'The first row needs a "Own page (yes or no)" column',
      `The first row needs a "Message for the clinic's own page" column`,
    ],
  );
});

const clinic = (overrides = {}) => ({
  line: 2,
  name: "Example Clinic",
  code: "example-clinic",
  hasOwnPage: false,
  message: undefined,
  ...overrides,
});

test("creates a draft for a new clinic", () => {
  const { actions, errors } = planClinicImport({ clinics: [clinic({ hasOwnPage: true, message: "Hello" })] });
  assert.deepEqual(errors, []);
  assert.deepEqual(actions, [
    {
      action: "create",
      code: "example-clinic",
      name: "Example Clinic",
      hasOwnPage: true,
      document: {
        _id: "drafts.clinic-example-clinic",
        _type: "clinic",
        name: "Example Clinic",
        code: { _type: "slug", current: "example-clinic" },
        hasOwnPage: true,
        message: "Hello",
      },
    },
  ]);
});

test("running the same sheet again changes nothing", () => {
  const stored = {
    _id: "clinic-example-clinic",
    _rev: "r1",
    _type: "clinic",
    name: "Example Clinic",
    code: { _type: "slug", current: "example-clinic" },
    hasOwnPage: false,
  };
  const { actions } = planClinicImport({ clinics: [clinic()], existing: [stored] });
  assert.equal(actions[0].action, "unchanged");
});

test("matches a clinic by name and keeps its code, updating its draft", () => {
  const published = {
    _id: "clinic-ex",
    _type: "clinic",
    name: "example clinic",
    code: { _type: "slug", current: "ex-clinic" },
    hasOwnPage: false,
  };
  const draft = { ...published, _id: "drafts.clinic-ex", hasOwnPage: true, message: "Old" };
  const { actions } = planClinicImport({
    clinics: [clinic({ hasOwnPage: true, message: "New" })],
    existing: [published, draft],
  });
  assert.equal(actions[0].action, "update");
  assert.equal(actions[0].code, "ex-clinic");
  assert.deepEqual(actions[0].document, {
    _id: "drafts.clinic-ex",
    _type: "clinic",
    name: "Example Clinic",
    code: { _type: "slug", current: "ex-clinic" },
    hasOwnPage: true,
    message: "New",
  });
});

test("refuses a code that another clinic, a page or a redirect already uses", () => {
  const other = {
    _id: "clinic-example-clinic",
    _type: "clinic",
    name: "Another Name",
    code: { _type: "slug", current: "example-clinic" },
  };
  assert.match(
    planClinicImport({ clinics: [clinic()], existing: [other] }).errors[0].message,
    /already belongs to the clinic "Another Name"/,
  );
  assert.match(
    planClinicImport({ clinics: [clinic()], pages: ["/go/example-clinic"] }).errors[0].message,
    /already a page on the Website/,
  );
  assert.match(
    planClinicImport({
      clinics: [clinic()],
      redirects: [{ _id: "redirect-x", source: "/go/other", utmSource: "example-clinic" }],
    }).errors[0].message,
    /a redirect \(redirect-x\) already uses/,
  );
});
