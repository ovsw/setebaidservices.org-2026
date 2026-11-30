import assert from "node:assert/strict";
import test from "node:test";

import {
  CLINIC_LABEL_DEFAULTS,
  CLINIC_LABEL_MAX_LENGTHS,
  clinicGeneralPagePath,
  clinicLabelTexts,
} from "../../shared/clinic-settings.ts";

test("without settings, the label keeps October's wording", () => {
  assert.deepEqual(clinicLabelTexts(null), CLINIC_LABEL_DEFAULTS);
  assert.deepEqual(clinicLabelTexts(undefined), CLINIC_LABEL_DEFAULTS);
  assert.deepEqual(clinicLabelTexts({}), CLINIC_LABEL_DEFAULTS);
});

test("an empty or missing field falls back to its own default only", () => {
  const texts = clinicLabelTexts({
    seasonLine: "  2028   Camp Season ",
    careTeamLeadIn: "   ",
    firstCamp: { name: "HDYC Day", subLine: null },
    secondCamp: null,
    closingSentence: "",
  });
  assert.equal(texts.seasonLine, "2028 Camp Season");
  assert.equal(texts.careTeamLeadIn, CLINIC_LABEL_DEFAULTS.careTeamLeadIn);
  assert.deepEqual(texts.firstCamp, { ...CLINIC_LABEL_DEFAULTS.firstCamp, name: "HDYC Day" });
  assert.deepEqual(texts.secondCamp, CLINIC_LABEL_DEFAULTS.secondCamp);
  assert.equal(texts.closingSentence, CLINIC_LABEL_DEFAULTS.closingSentence);
  assert.equal(texts.datesAndPlace, CLINIC_LABEL_DEFAULTS.datesAndPlace);
});

test("the highlight follows its line", () => {
  assert.equal(clinicLabelTexts({}).scanPromptHighlight, "financial help");
  // A new line without a highlight of its own has none.
  assert.equal(clinicLabelTexts({ scanPrompt: "Scan to learn more" }).scanPromptHighlight, "");
  assert.equal(
    clinicLabelTexts({ scanPrompt: "Scan to learn more", scanPromptHighlight: "learn more" })
      .scanPromptHighlight,
    "learn more",
  );
});

test("every default fits within its field's limit", () => {
  const L = CLINIC_LABEL_MAX_LENGTHS;
  const D = CLINIC_LABEL_DEFAULTS;
  for (const [text, max] of [
    [D.seasonLine, L.seasonLine],
    [D.careTeamLeadIn, L.careTeamLeadIn],
    [D.scanPrompt, L.scanPrompt],
    [D.scanPromptHighlight, L.scanPromptHighlight],
    [D.datesAndPlace, L.datesAndPlace],
    [D.closingSentence, L.closingSentence],
    ...[D.firstCamp, D.secondCamp].flatMap((camp) => [
      [camp.name, L.campName],
      [camp.subLine, L.campSubLine],
      [camp.ages, L.campAges],
    ]),
  ]) {
    assert.ok(text.length <= max, `"${text}" is longer than ${max}`);
  }
});

test("the general page for clinics is the chosen page, else /go/doctor", () => {
  assert.equal(clinicGeneralPagePath("go/clinics"), "/go/clinics");
  assert.equal(clinicGeneralPagePath("/doctors/"), "/doctors");
  assert.equal(clinicGeneralPagePath(null), "/go/doctor");
  assert.equal(clinicGeneralPagePath(undefined), "/go/doctor");
  assert.equal(clinicGeneralPagePath(""), "/go/doctor");
  // A slug the Website cannot route is not an address to send families to.
  assert.equal(clinicGeneralPagePath("Not A Slug"), "/go/doctor");
});
