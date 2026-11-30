// The printable clinic label sheet: one HTML file, US Letter landscape, six
// labels a sheet on the positions of October's rack card labels (the event
// labels in Basecamp, "Event labels QR Codes"). Each label carries the QR code
// and the short address in text. Each clinic starts on a new sheet.
import qrcode from "qrcode-generator";

import { clinicQrUrl, clinicShortAddress } from "./clinics.mjs";

export const LABELS_PER_SHEET = 6;

// The camp details printed on October's labels.
const SEASON = "2027 Camp Season";
const CAMP_DATES = "July 11–17, 2027 · Mifflinburg, PA";

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** A QR code as a scalable SVG of dark modules, with no quiet zone of its own. */
export function qrSvg(text) {
  const code = qrcode(0, "M");
  code.addData(text);
  code.make();
  const size = code.getModuleCount();
  let path = "";
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (code.isDark(row, col)) path += `M${col} ${row}h1v1h-1z`;
    }
  }
  return (
    `<svg class="qr" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" ` +
    `role="img" aria-label="QR code for ${escapeHtml(text)}" xmlns="http://www.w3.org/2000/svg">` +
    `<path d="${path}" fill="#1f1f1f"/></svg>`
  );
}

function label(clinic, qr) {
  const nameClass = clinic.name.length > 34 ? "name long" : "name";
  return `
      <div class="slot">
        <p class="season">${SEASON}</p>
        <div class="label">
          <p class="intro">From your care team at</p>
          <p class="${nameClass}">${escapeHtml(clinic.name)}</p>
          <div class="scan">
            ${qr}
            <p class="ask">Scan for costs and <mark>financial help</mark></p>
          </div>
          <p class="address">${escapeHtml(clinicShortAddress(clinic.code))}</p>
          <div class="camps">
            <div><b>HDYC</b><span>Harrisburg Diabetic Youth Camp</span><em>Ages 7–13</em></div>
            <div><b>Camp Setebaid®</b><span>at Mount Luther</span><em>Ages 13–17</em></div>
          </div>
          <p class="dates">${CAMP_DATES}</p>
          <p class="note">Every camper has Type 1, so checks and carb counts are just part of the day.</p>
        </div>
      </div>`;
}

/** Split each clinic's labels into sheets of six, each clinic on its own sheets. */
export function labelSheets(clinics) {
  const sheets = [];
  for (const clinic of clinics) {
    for (let printed = 0; printed < clinic.labelCount; printed += LABELS_PER_SHEET) {
      sheets.push({ clinic, count: Math.min(LABELS_PER_SHEET, clinic.labelCount - printed) });
    }
  }
  return sheets;
}

/**
 * The whole sheet. `clinics`: `{ name, code, labelCount, draft? }`, in print
 * order. A clinic marked `draft` is not live yet; the cover lists it.
 */
export function renderLabelSheet(clinics, { generatedAt = new Date() } = {}) {
  const qrByCode = new Map(clinics.map((clinic) => [clinic.code, qrSvg(clinicQrUrl(clinic.code))]));
  const sheets = labelSheets(clinics)
    .map(
      ({ clinic, count }) => `
    <section class="sheet" aria-label="${escapeHtml(clinic.name)}">
      ${Array.from({ length: count }, () => label(clinic, qrByCode.get(clinic.code))).join("")}
    </section>`,
    )
    .join("");

  const rows = clinics
    .map(
      (clinic) =>
        `<tr><td>${escapeHtml(clinic.name)}</td><td>${escapeHtml(clinicShortAddress(clinic.code))}</td>` +
        `<td>${clinic.labelCount}</td><td>${clinic.draft ? "Not published yet: the address does not work" : "Published"}</td></tr>`,
    )
    .join("");
  const sheetCount = labelSheets(clinics).length;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Clinic labels</title>
<style>
  @page { size: 11in 8.5in; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body { font-family: Arial, "Liberation Sans", Helvetica, sans-serif; color: #1f1f1f; background: #fff;
    -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  p { margin: 0; }
  .cover { padding: 0.6in; font-size: 11pt; line-height: 1.4; }
  .cover h1 { font-size: 18pt; margin: 0 0 0.15in; color: #024930; }
  .cover table { border-collapse: collapse; margin: 0.15in 0; }
  .cover td, .cover th { border: 1px solid #ccc; padding: 4pt 8pt; text-align: left; }
  .cover ol { padding-left: 1.2em; }
  .sheet { position: relative; width: 11in; height: 8.5in; overflow: hidden; break-before: page; }
  .slot { position: absolute; width: 207pt; height: 286pt; }
  .slot:nth-child(1) { left: 52pt; top: 0; }
  .slot:nth-child(2) { left: 292pt; top: 0; }
  .slot:nth-child(3) { left: 532pt; top: 0; }
  .slot:nth-child(4) { left: 52pt; top: 301.4pt; }
  .slot:nth-child(5) { left: 292pt; top: 301.4pt; }
  .slot:nth-child(6) { left: 532pt; top: 301.4pt; }
  .season { height: 36.7pt; padding-top: 22pt; text-align: center; font-weight: bold; font-size: 10.5pt; color: #024930; }
  .label { height: 249.8pt; border: 2.2pt solid #aa930a; padding: 12pt 12pt 0 12pt; }
  .intro { font-size: 6.8pt; color: #555; }
  .name { font-size: 8.4pt; font-weight: bold; color: #024930; line-height: 1.15; min-height: 10pt; }
  .name.long { font-size: 7.2pt; }
  .scan { display: flex; gap: 8pt; align-items: center; margin-top: 6pt; }
  .qr { width: 80pt; height: 80pt; flex: none; }
  .ask { font-size: 12.5pt; font-weight: bold; color: #024930; line-height: 1.3; }
  .ask mark { background: none; color: inherit; box-shadow: inset 0 -5pt 0 #fad46b; }
  .address { margin-top: 7pt; padding-bottom: 6pt; border-bottom: 0.6pt solid #ccc; font-size: 8.2pt; font-weight: bold; color: #024930; }
  .camps { display: flex; margin-top: 6pt; }
  .camps div { flex: 1; display: flex; flex-direction: column; font-size: 6.8pt; line-height: 1.35; }
  .camps b { font-size: 8.2pt; }
  .camps em { font-style: normal; font-weight: bold; color: #024930; }
  .dates { margin-top: 6pt; font-size: 7.6pt; font-weight: bold; }
  .note { margin-top: 5pt; font-size: 6.8pt; line-height: 1.35; }
  @media screen {
    body { background: #ededed; }
    .cover { background: #fff; width: 11in; margin: 0.3in auto; }
    .sheet { background: #fff; margin: 0.3in auto; box-shadow: 0 1px 4px rgb(0 0 0 / 0.25); }
  }
</style>
</head>
<body>
  <section class="cover">
    <h1>Clinic labels</h1>
    <p>${clinics.length} clinic(s), ${sheetCount} label sheet(s) after this page. Made ${escapeHtml(generatedAt.toISOString().slice(0, 10))}.</p>
    <table>
      <thead><tr><th>Clinic</th><th>Address on the label</th><th>Labels</th><th>Status</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <ol>
      <li>Load the Rack Card Labels sheets, six labels a sheet, as for the October event labels.</li>
      <li>Print pages 2 to ${sheetCount + 1} at 100% ("Actual size"), not "Fit to page", in landscape, with no headers or footers.</li>
      <li>Test one label first: scan it with a phone. It should open the Website.</li>
    </ol>
  </section>${sheets}
</body>
</html>
`;
}
