// A clinic's label sheet as a PDF: one US Letter landscape page with six
// identical labels on the positions of October's rack card labels (the event
// labels in Basecamp, "Event labels QR Codes"). Each label carries the QR code
// for the clinic's address and that address in text under it.
//
// The PDF is written here directly, with no library: one page of rectangles
// and text in the PDF standard fonts Helvetica and Helvetica-Bold, which every
// PDF reader has. Sizes are exact, so the sheet lines up with the labels when
// it is printed at 100% ("Actual size").
import { clinicQrUrl, clinicShortAddress } from "../../shared/clinics.ts";
import { qrModules, qrRuns } from "./qr.ts";

export type LabelClinic = { name: string; code: string };

// Points (1/72 inch), measured from the top left of the page.
const PAGE_WIDTH = 792;
const PAGE_HEIGHT = 612;
const SLOT_WIDTH = 207;
const SLOT_LEFTS = [52, 292, 532];
const SLOT_TOPS = [0, 301.4];
const SEASON_HEIGHT = 36.7;
const LABEL_HEIGHT = 249.8;
const BORDER = 2.2;
const PADDING = 12;
const QR_SIZE = 80;
const QR_GAP = 8;

// The camp details printed on October's labels.
const SEASON = "2027 Camp Season";
const CAMP_DATES = "July 11–17, 2027 · Mifflinburg, PA";
const CAMPS = [
  { name: "HDYC", place: "Harrisburg Diabetic Youth Camp", ages: "Ages 7–13" },
  { name: "Camp Setebaid®", place: "at Mount Luther", ages: "Ages 13–17" },
];
const NOTE = "Every camper has Type 1, so checks and carb counts are just part of the day.";

type Rgb = readonly [number, number, number];
const PINE: Rgb = [0.008, 0.286, 0.188]; // #024930
const INK: Rgb = [0.122, 0.122, 0.122]; // #1f1f1f
const MUTED: Rgb = [0.333, 0.333, 0.333]; // #555
const GOLD: Rgb = [0.667, 0.576, 0.039]; // #aa930a
const MARIGOLD: Rgb = [0.98, 0.831, 0.42]; // #fad46b
const RULE: Rgb = [0.8, 0.8, 0.8]; // #ccc

type Font = "regular" | "bold";
const FONT_RESOURCE: Record<Font, string> = { regular: "F1", bold: "F2" };

// Advance widths in 1/1000 em of WinAnsi codes 32–255, from Adobe's
// Helvetica and Helvetica-Bold font metrics.
const WIDTHS: Record<Font, number[]> = {
  regular: [
    278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556,
    556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667,
    611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667,
    667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500,
    222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
    0, 556, 0, 222, 556, 333, 1000, 556, 556, 333, 1000, 667, 333, 1000, 0, 611, 0, 0, 222, 222,
    333, 333, 350, 556, 1000, 333, 1000, 500, 333, 944, 0, 500, 667, 278, 333, 556, 556, 556, 556,
    260, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 556, 537, 278, 333,
    333, 365, 556, 834, 834, 834, 611, 667, 667, 667, 667, 667, 667, 1000, 722, 667, 667, 667, 667,
    278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667,
    611, 556, 556, 556, 556, 556, 556, 889, 500, 556, 556, 556, 556, 278, 278, 278, 278, 556, 556,
    556, 556, 556, 556, 556, 584, 611, 556, 556, 556, 556, 500, 556, 500,
  ],
  bold: [
    278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556,
    556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667,
    611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667,
    667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556,
    278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
    0, 556, 0, 278, 556, 500, 1000, 556, 556, 333, 1000, 667, 333, 1000, 0, 611, 0, 0, 278, 278,
    500, 500, 350, 556, 1000, 333, 1000, 556, 333, 944, 0, 500, 667, 278, 333, 556, 556, 556, 556,
    280, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 611, 556, 278, 333,
    333, 365, 556, 834, 834, 834, 611, 722, 722, 722, 722, 722, 722, 1000, 722, 667, 667, 667, 667,
    278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667,
    611, 556, 556, 556, 556, 556, 556, 889, 556, 556, 556, 556, 556, 278, 278, 278, 278, 611, 611,
    611, 611, 611, 611, 611, 584, 611, 611, 611, 611, 611, 556, 611, 556,
  ],
};

// Characters of Windows-1252 outside Latin-1, by their code.
const WIN_ANSI_EXTRA: Record<string, number> = {
  "€": 0x80, "‚": 0x82, "ƒ": 0x83, "„": 0x84, "…": 0x85, "†": 0x86, "‡": 0x87, "ˆ": 0x88,
  "‰": 0x89, "Š": 0x8a, "‹": 0x8b, "Œ": 0x8c, "Ž": 0x8e, "‘": 0x91, "’": 0x92, "“": 0x93,
  "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97, "˜": 0x98, "™": 0x99, "š": 0x9a, "›": 0x9b,
  "œ": 0x9c, "ž": 0x9e, "Ÿ": 0x9f,
};

/**
 * Text as codes of the fonts' WinAnsi encoding. A character the encoding
 * lacks loses its accents if that helps, and becomes "?" otherwise.
 */
export function winAnsiCodes(text: string): number[] {
  const codes: number[] = [];
  for (const char of text) {
    const point = char.codePointAt(0) ?? 63;
    if ((point >= 32 && point < 127) || (point >= 0xa0 && point <= 0xff)) codes.push(point);
    else if (WIN_ANSI_EXTRA[char]) codes.push(WIN_ANSI_EXTRA[char]);
    else if (/\s/.test(char)) codes.push(32);
    else {
      const plain = char.normalize("NFKD").replace(/[̀-ͯ]/g, "");
      if (plain && plain !== char) codes.push(...winAnsiCodes(plain));
      else codes.push(63);
    }
  }
  return codes;
}

export function textWidth(text: string, font: Font, size: number) {
  const widths = WIDTHS[font];
  return winAnsiCodes(text).reduce((sum, code) => sum + (widths[code - 32] ?? 556), 0) * (size / 1000);
}

/** Split text into lines no wider than `width`. A word wider than a line keeps a line of its own. */
export function wrapText(text: string, font: Font, size: number, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && textWidth(candidate, font, size) > width) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function pdfString(text: string) {
  return `(${winAnsiCodes(text)
    .map((code) => {
      if (code === 0x28 || code === 0x29 || code === 0x5c) return `\\${String.fromCharCode(code)}`;
      if (code < 32 || code > 126) return `\\${code.toString(8).padStart(3, "0")}`;
      return String.fromCharCode(code);
    })
    .join("")})`;
}

function num(value: number) {
  return Number(value.toFixed(3)).toString();
}

function color([r, g, b]: Rgb) {
  return `${num(r)} ${num(g)} ${num(b)}`;
}

/** Drawing operations, in page points measured from the top left. */
class Canvas {
  readonly ops: string[] = [];

  fillRect(x: number, top: number, width: number, height: number, fill: Rgb) {
    this.ops.push(`${color(fill)} rg ${num(x)} ${num(PAGE_HEIGHT - top - height)} ${num(width)} ${num(height)} re f`);
  }

  strokeRect(x: number, top: number, width: number, height: number, stroke: Rgb, lineWidth: number) {
    this.ops.push(
      `${color(stroke)} RG ${num(lineWidth)} w ${num(x)} ${num(PAGE_HEIGHT - top - height)} ${num(width)} ${num(height)} re S`,
    );
  }

  /** Text whose baseline is `baseline` points from the top of the page. */
  text(value: string, x: number, baseline: number, font: Font, size: number, fill: Rgb) {
    this.ops.push(
      `BT /${FONT_RESOURCE[font]} ${num(size)} Tf ${color(fill)} rg ${num(x)} ${num(PAGE_HEIGHT - baseline)} Td ${pdfString(value)} Tj ET`,
    );
  }

  qr(modules: boolean[][], x: number, top: number, size: number) {
    const unit = size / modules.length;
    const rects = qrRuns(modules).map(
      ([row, col, length]) =>
        `${num(x + col * unit)} ${num(PAGE_HEIGHT - top - (row + 1) * unit)} ${num(length * unit)} ${num(unit)} re`,
    );
    this.ops.push(`${color(INK)} rg ${rects.join(" ")} f`);
  }
}

// Where a line's baseline sits in its line box, as a browser places
// Helvetica-sized text: the font's ascent and descent centred in the line.
const ASCENT = 0.905;
const CONTENT_HEIGHT = 1.117;

function baselineIn(lineTop: number, size: number, lineHeight: number) {
  return lineTop + (lineHeight - CONTENT_HEIGHT * size) / 2 + ASCENT * size;
}

/** Draw lines of text from `top`; returns the top of what follows. */
function textBlock(
  canvas: Canvas,
  lines: string[],
  { x, top, font, size, lineHeight, fill, align = "left", width = 0 }: {
    x: number;
    top: number;
    font: Font;
    size: number;
    lineHeight: number;
    fill: Rgb;
    align?: "left" | "center";
    width?: number;
  },
) {
  lines.forEach((line, index) => {
    const left = align === "center" ? x + (width - textWidth(line, font, size)) / 2 : x;
    canvas.text(line, left, baselineIn(top + index * lineHeight, size, lineHeight), font, size, fill);
  });
  return top + lines.length * lineHeight;
}

/** "Scan for costs and financial help", with "financial help" marked in marigold. */
function scanPrompt(canvas: Canvas, x: number, top: number, width: number, height: number) {
  const size = 12.5;
  const lineHeight = size * 1.3;
  const words = [
    ...["Scan", "for", "costs", "and"].map((word) => ({ word, mark: false })),
    ...["financial", "help"].map((word) => ({ word, mark: true })),
  ];
  const lines: Array<typeof words> = [];
  let line: typeof words = [];
  for (const item of words) {
    const candidate = [...line, item].map(({ word }) => word).join(" ");
    if (line.length && textWidth(candidate, "bold", size) > width) {
      lines.push(line);
      line = [item];
    } else {
      line.push(item);
    }
  }
  if (line.length) lines.push(line);

  const blockTop = top + (height - lines.length * lineHeight) / 2;
  const space = textWidth(" ", "bold", size);
  lines.forEach((items, index) => {
    const lineTop = blockTop + index * lineHeight;
    const contentBottom = lineTop + (lineHeight + CONTENT_HEIGHT * size) / 2;
    let left = x;
    let markStart: number | undefined;
    let markEnd = x;
    for (const { word, mark } of items) {
      const wordWidth = textWidth(word, "bold", size);
      if (mark) {
        markStart ??= left;
        markEnd = left + wordWidth;
      }
      left += wordWidth + space;
    }
    if (markStart !== undefined) canvas.fillRect(markStart, contentBottom - 5, markEnd - markStart, 5, MARIGOLD);
    textBlock(canvas, [items.map(({ word }) => word).join(" ")], {
      x, top: lineTop, font: "bold", size, lineHeight, fill: PINE,
    });
  });
}

function label(canvas: Canvas, clinic: LabelClinic, modules: boolean[][], left: number, slotTop: number) {
  textBlock(canvas, [SEASON], {
    x: left, top: slotTop + 22, font: "bold", size: 10.5, lineHeight: 10.5 * 1.15, fill: PINE,
    align: "center", width: SLOT_WIDTH,
  });

  const boxTop = slotTop + SEASON_HEIGHT;
  canvas.strokeRect(
    left + BORDER / 2, boxTop + BORDER / 2, SLOT_WIDTH - BORDER, LABEL_HEIGHT - BORDER, GOLD, BORDER,
  );

  const x = left + BORDER + PADDING;
  const width = SLOT_WIDTH - 2 * (BORDER + PADDING);
  let top = boxTop + BORDER + PADDING;

  top = textBlock(canvas, ["From your care team at"], {
    x, top, font: "regular", size: 6.8, lineHeight: 6.8 * 1.15, fill: MUTED,
  });
  const nameSize = clinic.name.length > 34 ? 7.2 : 8.4;
  const nameTop = top;
  top = textBlock(canvas, wrapText(clinic.name, "bold", nameSize, width), {
    x, top, font: "bold", size: nameSize, lineHeight: nameSize * 1.15, fill: PINE,
  });
  top = Math.max(top, nameTop + 10);

  top += 6;
  canvas.qr(modules, x, top, QR_SIZE);
  scanPrompt(canvas, x + QR_SIZE + QR_GAP, top, width - QR_SIZE - QR_GAP, QR_SIZE);
  top += QR_SIZE;

  top += 7;
  // A long code shrinks the address to fit the label.
  const address = clinicShortAddress(clinic.code);
  const addressSize = Math.min(8.2, (8.2 * width) / textWidth(address, "bold", 8.2));
  top = textBlock(canvas, [address], {
    x, top, font: "bold", size: addressSize, lineHeight: 8.2 * 1.15, fill: PINE,
  });
  top += 6;
  canvas.fillRect(x, top, width, 0.6, RULE);
  top += 0.6;

  top += 6;
  const columnWidth = width / CAMPS.length;
  const columnBottoms = CAMPS.map((camp, index) => {
    const columnX = x + index * columnWidth;
    let columnTop = textBlock(canvas, [camp.name], {
      x: columnX, top, font: "bold", size: 8.2, lineHeight: 8.2 * 1.35, fill: INK,
    });
    columnTop = textBlock(canvas, wrapText(camp.place, "regular", 6.8, columnWidth), {
      x: columnX, top: columnTop, font: "regular", size: 6.8, lineHeight: 6.8 * 1.35, fill: INK,
    });
    return textBlock(canvas, [camp.ages], {
      x: columnX, top: columnTop, font: "bold", size: 6.8, lineHeight: 6.8 * 1.35, fill: PINE,
    });
  });
  top = Math.max(...columnBottoms);

  top += 6;
  top = textBlock(canvas, [CAMP_DATES], {
    x, top, font: "bold", size: 7.6, lineHeight: 7.6 * 1.15, fill: INK,
  });
  top += 5;
  textBlock(canvas, wrapText(NOTE, "regular", 6.8, width), {
    x, top, font: "regular", size: 6.8, lineHeight: 6.8 * 1.35, fill: INK,
  });
}

/** The document title in plain ASCII, which every PDF reader shows the same. */
function asciiTitle(text: string) {
  return text
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .normalize("NFKD")
    .replace(/[^\x20-\x7e]/g, "");
}

/** The PDF file around one page of drawing operations. Everything is ASCII. */
function pdfFile(content: string, title: string) {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] ` +
      "/Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    `<< /Title ${pdfString(title)} /Creator (Setebaid Sanity Studio) >>`,
  ];

  let file = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const offset = file.length;
    file += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xrefOffset = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) file += `${String(offset).padStart(10, "0")} 00000 n \n`;
  file +=
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${objects.length} 0 R >>\n` +
    `startxref\n${xrefOffset}\n%%EOF\n`;
  return file;
}

/** The label sheet for one clinic: a one-page PDF, six labels on the page. */
export function clinicLabelSheetPdf(clinic: LabelClinic): Uint8Array {
  const canvas = new Canvas();
  const modules = qrModules(clinicQrUrl(clinic.code));
  for (const top of SLOT_TOPS) {
    for (const left of SLOT_LEFTS) label(canvas, clinic, modules, left, top);
  }
  return new TextEncoder().encode(pdfFile(canvas.ops.join("\n"), `Clinic labels: ${asciiTitle(clinic.name)}`));
}
