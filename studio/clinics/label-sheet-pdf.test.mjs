import assert from "node:assert/strict";
import test from "node:test";

import { CLINIC_LABEL_MAX_LENGTHS, clinicLabelTexts } from "../../shared/clinic-settings.ts";
import {
  clinicLabelLayout,
  clinicLabelSheetPdf,
  fitText,
  highlightedWords,
  textWidth,
  winAnsiCodes,
  wrapText,
} from "./label-sheet-pdf.ts";

test("every cross-reference entry points at its object", () => {
  const file = new TextDecoder().decode(
    clinicLabelSheetPdf({ name: "Example Clinic (Pédiatrie)", code: "example-clinic" }),
  );
  const startxref = Number(file.match(/startxref\n(\d+)\n%%EOF\n$/)[1]);
  assert.equal(file.slice(startxref, startxref + 4), "xref");

  const offsets = [...file.slice(startxref).matchAll(/^(\d{10}) 00000 n $/gm)].map((match) => Number(match[1]));
  assert.equal(offsets.length, 7);
  offsets.forEach((offset, index) => {
    assert.equal(file.slice(offset, offset + `${index + 1} 0 obj`.length), `${index + 1} 0 obj`);
  });

  const stream = file.match(/<< \/Length (\d+) >>\nstream\n/);
  const start = stream.index + stream[0].length;
  assert.equal(file.slice(start + Number(stream[1]), start + Number(stream[1]) + 10), "\nendstream");

  // Six labels, each with the address under its QR code; the name keeps its accent.
  assert.equal(file.match(/\(setebaidservices\.org\/go\/example-clinic\) Tj/g).length, 6);
  assert.equal(file.match(/\(Example Clinic \\\(P\\351diatrie\\\)\) Tj/g).length, 6);
});

test("writes text in the fonts' WinAnsi encoding", () => {
  assert.deepEqual(winAnsiCodes("A–é’łł"), [65, 0x96, 0xe9, 0x92, 63, 63]);
  assert.deepEqual(winAnsiCodes("ş"), [0x73]);
});

test("wraps text at the label's width", () => {
  assert.deepEqual(wrapText("one two three", "regular", 10, 1000), ["one two three"]);
  assert.deepEqual(wrapText("one two three", "regular", 10, 40), ["one two", "three"]);
  assert.deepEqual(wrapText("unbreakable", "regular", 10, 5), ["unbreakable"]);
});

test("the standard wording prints October's label texts", () => {
  const file = new TextDecoder().decode(
    clinicLabelSheetPdf({ name: "Example Clinic", code: "example-clinic" }),
  );
  for (const text of ["2027 Camp Season", "From your care team at", "HDYC", "Ages 13\\22617"]) {
    assert.equal(file.split(`(${text}) Tj`).length - 1, 6, text);
  }
});

test("prints the wording from Clinic settings", () => {
  const texts = clinicLabelTexts({ seasonLine: "2028 Camp Season", careTeamLeadIn: "With love from" });
  const file = new TextDecoder().decode(
    clinicLabelSheetPdf({ name: "Example Clinic", code: "example-clinic" }, texts),
  );
  assert.equal(file.match(/\(2028 Camp Season\) Tj/g).length, 6);
  assert.equal(file.match(/\(With love from\) Tj/g).length, 6);
  assert.equal(file.match(/\(2027 Camp Season\) Tj/g), null);
});

/** Every line of a label stays inside the label, and its text ends above the bottom padding. */
function assertFits(layout) {
  const { box, slotWidth } = layout;
  for (const line of layout.texts) {
    if (line.baseline < box.top) {
      // The season line, above the label's box.
      assert.ok(line.x >= 0 && line.x + line.width <= slotWidth + 0.01, `"${line.value}" leaves the slot`);
    } else {
      assert.ok(line.x >= box.left - 0.01, `"${line.value}" starts left of the label`);
      assert.ok(line.x + line.width <= box.right + 0.01, `"${line.value}" runs past the label's edge`);
    }
  }
  const last = layout.texts.at(-1);
  assert.ok(last.baseline + 0.212 * last.size <= box.bottom + 0.01, "the text runs past the label's bottom");
  assert.ok(layout.bottom <= box.bottom + 0.01, "the closing sentence runs past the label's bottom");
}

function words(length) {
  const text = "Harrisburg Diabetic Youth Camp welcomes every family with a child who has Type 1 diabetes and ";
  return text.repeat(4).slice(0, length).trim();
}

test("long wording at every field's limit still fits each label", () => {
  const L = CLINIC_LABEL_MAX_LENGTHS;
  const camp = { name: words(L.campName), subLine: words(L.campSubLine), ages: words(L.campAges) };
  const texts = clinicLabelTexts({
    seasonLine: words(L.seasonLine),
    careTeamLeadIn: words(L.careTeamLeadIn),
    scanPrompt: words(L.scanPrompt),
    scanPromptHighlight: "Youth Camp",
    firstCamp: camp,
    secondCamp: camp,
    datesAndPlace: words(L.datesAndPlace),
    closingSentence: words(L.closingSentence),
  });
  const layout = clinicLabelLayout({ name: words(80), code: "a".repeat(40) }, texts);
  assertFits(layout);
  // Realistic long wording shrinks or wraps; nothing is cut off.
  assert.ok(layout.texts.every((line) => !line.value.endsWith("…")), "a line was cut");
  assert.ok(layout.texts.some((line) => line.value === "Harrisburg Diabetic Youth Camp welcomes every"));
});

test("even the widest letters at every limit stay inside the label", () => {
  const L = CLINIC_LABEL_MAX_LENGTHS;
  const wide = (length) => Array.from({ length: 40 }, () => "WWWWW").join(" ").slice(0, length);
  const camp = { name: wide(L.campName), subLine: wide(L.campSubLine), ages: wide(L.campAges) };
  const texts = clinicLabelTexts({
    seasonLine: wide(L.seasonLine),
    careTeamLeadIn: wide(L.careTeamLeadIn),
    scanPrompt: wide(L.scanPrompt),
    firstCamp: camp,
    secondCamp: camp,
    datesAndPlace: wide(L.datesAndPlace),
    closingSentence: wide(L.closingSentence),
  });
  assertFits(clinicLabelLayout({ name: wide(80), code: "w".repeat(40) }, texts));
});

test("fits text by shrinking, then wrapping into the lines it may take", () => {
  assert.deepEqual(fitText("short", "regular", { size: 10, width: 1000 }), { lines: ["short"], size: 10 });
  const one = fitText("a longer line", "regular", { size: 10, width: 40 });
  assert.equal(one.lines.length, 1);
  assert.ok(one.size < 10 && textWidth("a longer line", "regular", one.size) <= 40.001);
  const two = fitText("one two three four", "regular", { size: 10, width: 50, maxLines: 2 });
  assert.equal(two.lines.length, 2);
  assert.ok(two.lines.every((line) => textWidth(line, "regular", two.size) <= 50));
  const cut = fitText("much too long for this", "regular", { size: 10, width: 20, minSize: 8 });
  assert.equal(cut.size, 8);
  assert.ok(cut.lines[0].endsWith("…"));
});

test("highlights the words of the line that the highlight names", () => {
  assert.deepEqual(highlightedWords("Scan for costs and financial help", "financial help").mark, [
    false, false, false, false, true, true,
  ]);
  assert.ok(highlightedWords("Scan for costs", "cost").mark.every((mark) => !mark));
  assert.ok(highlightedWords("Scan for costs", "").mark.every((mark) => !mark));
});
