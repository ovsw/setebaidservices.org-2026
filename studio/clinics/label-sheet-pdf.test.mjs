import assert from "node:assert/strict";
import test from "node:test";

import { clinicLabelSheetPdf, winAnsiCodes, wrapText } from "./label-sheet-pdf.ts";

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
