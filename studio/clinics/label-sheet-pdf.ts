// A clinic's label sheet as a PDF: one US Letter landscape page with six
// identical labels on the positions of October's rack card labels (the event
// labels in Basecamp, "Event labels QR Codes"). Each label carries the QR code
// for the clinic's address and that address in text under it.
//
// The PDF is written here directly, with no library: one page of rectangles
// and text in the PDF standard fonts Helvetica and Helvetica-Bold, which every
// PDF reader has. Sizes are exact, so the sheet lines up with the labels when
// it is printed at 100% ("Actual size").
//
// The wording comes from Clinic settings (shared/clinic-settings.ts). A text
// longer than October's shrinks, and wraps where it has room for more lines,
// so that it stays inside its place on the label.
import { CLINIC_LABEL_DEFAULTS, type ClinicLabelTexts } from "../../shared/clinic-settings.ts";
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

/** The text cut to fit one line of `width`, ending in "…". */
function cutToWidth(text: string, font: Font, size: number, width: number) {
  if (textWidth(text, font, size) <= width) return text;
  const chars = [...text];
  while (chars.length && textWidth(`${chars.join("").trimEnd()}…`, font, size) > width) chars.pop();
  return `${chars.join("").trimEnd()}…`;
}

/**
 * Text fitted into at most `maxLines` lines of `width`: at `size` when it
 * fits, else at the largest smaller size that fits, down to `minSize`. Text
 * that does not fit even at `minSize` is cut and ends in "…", which the
 * Studio's length limits keep from happening.
 */
export function fitText(
  text: string,
  font: Font,
  { size, width, maxLines = 1, minSize = size * 0.6 }: {
    size: number;
    width: number;
    maxLines?: number;
    minSize?: number;
  },
): { lines: string[]; size: number } {
  const fits = (lines: string[], at: number) =>
    lines.length <= maxLines && lines.every((line) => textWidth(line, font, at) <= width);

  if (maxLines === 1) {
    // One line shrinks exactly to the width, as the address under the QR code does.
    const natural = textWidth(text, font, size);
    const fitted = natural > width ? (size * width) / natural : size;
    if (fitted >= minSize) return { lines: [text], size: fitted };
  } else {
    for (let step = 0; size - step * 0.1 >= minSize - 1e-9; step += 1) {
      const at = Number((size - step * 0.1).toFixed(2));
      const lines = wrapText(text, font, at, width);
      if (fits(lines, at)) return { lines, size: at };
    }
  }

  const lines = wrapText(text, font, minSize, width);
  const kept = lines.slice(0, maxLines);
  if (lines.length > maxLines) kept[maxLines - 1] = `${kept[maxLines - 1]} ${lines.slice(maxLines).join(" ")}`;
  return { lines: kept.map((line) => cutToWidth(line, font, minSize, width)), size: minSize };
}

/**
 * Text fitted into a box of `width` and `height`, its lines `lineHeight`
 * times its size apart: as large as fits, from `size` down to `minSize`.
 */
export function fitTextInBox(
  text: string,
  font: Font,
  { size, minSize, width, height, lineHeight }: {
    size: number;
    minSize: number;
    width: number;
    height: number;
    lineHeight: number;
  },
) {
  const maxLines = Math.max(1, Math.floor(height / (minSize * lineHeight) + 1e-9));
  let fitted = fitText(text, font, { size, width, maxLines, minSize });
  while (fitted.lines.length * fitted.size * lineHeight > height + 1e-9 && fitted.size > minSize) {
    const smaller = Math.max(minSize, Number((fitted.size - 0.1).toFixed(2)));
    fitted = fitText(text, font, { size: smaller, width, maxLines, minSize });
  }
  return fitted;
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

/** A line of text on the page, in points from the top left. */
export type LabelText = { value: string; x: number; baseline: number; size: number; width: number };

/** Drawing operations, in page points measured from the top left. */
class Canvas {
  readonly ops: string[] = [];
  /** Every line of text drawn, where it is, for checking that it fits. */
  readonly texts: LabelText[] = [];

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
    this.texts.push({ value, x, baseline, size, width: textWidth(value, font, size) });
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

/**
 * Which words of `text` the highlight marks: the first run of words equal to
 * the highlight's words. A highlight that is not whole words of the text marks
 * nothing.
 */
export function highlightedWords(text: string, highlight: string) {
  const words = text.split(/\s+/).filter(Boolean);
  const marked = highlight.split(/\s+/).filter(Boolean);
  const mark = words.map(() => false);
  if (!marked.length) return { words, mark };
  for (let start = 0; start + marked.length <= words.length; start += 1) {
    if (marked.every((word, index) => words[start + index] === word)) {
      for (let index = 0; index < marked.length; index += 1) mark[start + index] = true;
      break;
    }
  }
  return { words, mark };
}

const SCAN_PROMPT_SIZE = 12.5;
const SCAN_PROMPT_MIN_SIZE = 6.8;
const SCAN_PROMPT_LINE_HEIGHT = 1.3;

/**
 * The line beside the QR code, October's "Scan for costs and financial help",
 * with its highlighted words marked in marigold. A long line shrinks until it
 * fits beside the QR code.
 */
function scanPrompt(
  canvas: Canvas,
  { text, highlight }: { text: string; highlight: string },
  x: number,
  top: number,
  width: number,
  height: number,
) {
  const fitted = fitTextInBox(text, "bold", {
    size: SCAN_PROMPT_SIZE,
    minSize: SCAN_PROMPT_MIN_SIZE,
    width,
    height,
    lineHeight: SCAN_PROMPT_LINE_HEIGHT,
  });
  const { size } = fitted;
  const lineHeight = size * SCAN_PROMPT_LINE_HEIGHT;

  // The fitted lines, word by word, each word marked or not.
  const { mark } = highlightedWords(text, highlight);
  let wordIndex = 0;
  const lines = fitted.lines.map((line) =>
    line.split(" ").map((word) => ({ word, mark: mark[wordIndex++] ?? false })),
  );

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

// The gap kept between the two camp columns when a long text fills one.
const COLUMN_GAP = 4;

function label(
  canvas: Canvas,
  clinic: LabelClinic,
  texts: ClinicLabelTexts,
  modules: boolean[][],
  left: number,
  slotTop: number,
) {
  const season = fitText(texts.seasonLine, "bold", { size: 10.5, width: SLOT_WIDTH - 2 * PADDING });
  textBlock(canvas, season.lines, {
    x: left, top: slotTop + 22, font: "bold", size: season.size, lineHeight: 10.5 * 1.15, fill: PINE,
    align: "center", width: SLOT_WIDTH,
  });

  const boxTop = slotTop + SEASON_HEIGHT;
  canvas.strokeRect(
    left + BORDER / 2, boxTop + BORDER / 2, SLOT_WIDTH - BORDER, LABEL_HEIGHT - BORDER, GOLD, BORDER,
  );

  const x = left + BORDER + PADDING;
  const width = SLOT_WIDTH - 2 * (BORDER + PADDING);
  let top = boxTop + BORDER + PADDING;

  const leadIn = fitText(texts.careTeamLeadIn, "regular", { size: 6.8, width });
  top = textBlock(canvas, leadIn.lines, {
    x, top, font: "regular", size: leadIn.size, lineHeight: 6.8 * 1.15, fill: MUTED,
  });
  const nameSize = clinic.name.length > 34 ? 7.2 : 8.4;
  const nameTop = top;
  top = textBlock(canvas, wrapText(clinic.name, "bold", nameSize, width), {
    x, top, font: "bold", size: nameSize, lineHeight: nameSize * 1.15, fill: PINE,
  });
  top = Math.max(top, nameTop + 10);

  top += 6;
  canvas.qr(modules, x, top, QR_SIZE);
  scanPrompt(
    canvas,
    { text: texts.scanPrompt, highlight: texts.scanPromptHighlight },
    x + QR_SIZE + QR_GAP,
    top,
    width - QR_SIZE - QR_GAP,
    QR_SIZE,
  );
  top += QR_SIZE;

  top += 7;
  // A long code shrinks the address to fit the label.
  const address = fitText(clinicShortAddress(clinic.code), "bold", { size: 8.2, width, minSize: 0 });
  top = textBlock(canvas, address.lines, {
    x, top, font: "bold", size: address.size, lineHeight: 8.2 * 1.15, fill: PINE,
  });
  top += 6;
  canvas.fillRect(x, top, width, 0.6, RULE);
  top += 0.6;

  top += 6;
  const camps = [texts.firstCamp, texts.secondCamp];
  const columnWidth = width / camps.length;
  const textWidthInColumn = columnWidth - COLUMN_GAP;
  const columnBottoms = camps.map((camp, index) => {
    const columnX = x + index * columnWidth;
    const name = fitText(camp.name, "bold", { size: 8.2, width: textWidthInColumn });
    let columnTop = textBlock(canvas, name.lines, {
      x: columnX, top, font: "bold", size: name.size, lineHeight: 8.2 * 1.35, fill: INK,
    });
    const subLine = fitText(camp.subLine, "regular", {
      size: 6.8, width: textWidthInColumn, maxLines: 2, minSize: 5.6,
    });
    columnTop = textBlock(canvas, subLine.lines, {
      x: columnX, top: columnTop, font: "regular", size: subLine.size, lineHeight: 6.8 * 1.35, fill: INK,
    });
    const ages = fitText(camp.ages, "bold", { size: 6.8, width: textWidthInColumn });
    return textBlock(canvas, ages.lines, {
      x: columnX, top: columnTop, font: "bold", size: ages.size, lineHeight: 6.8 * 1.35, fill: PINE,
    });
  });
  top = Math.max(...columnBottoms);

  top += 6;
  const dates = fitText(texts.datesAndPlace, "bold", { size: 7.6, width });
  top = textBlock(canvas, dates.lines, {
    x, top, font: "bold", size: dates.size, lineHeight: 7.6 * 1.15, fill: INK,
  });
  top += 5;
  // The closing sentence takes the room left above the label's bottom padding.
  const closing = fitTextInBox(texts.closingSentence, "regular", {
    size: 6.8,
    minSize: 5.6,
    width,
    height: Math.max(0, boxTop + LABEL_HEIGHT - BORDER - PADDING - top),
    lineHeight: 1.35,
  });
  return textBlock(canvas, closing.lines, {
    x, top, font: "regular", size: closing.size, lineHeight: closing.size * 1.35, fill: INK,
  });
}

/**
 * One label drawn at the top left of the page: the lines of text it prints,
 * where its text ends, and the box inside its border and padding that the
 * text must stay in (the season line above the box takes the slot's width).
 */
export function clinicLabelLayout(clinic: LabelClinic, texts: ClinicLabelTexts = CLINIC_LABEL_DEFAULTS) {
  const canvas = new Canvas();
  const bottom = label(canvas, clinic, texts, qrModules(clinicQrUrl(clinic.code)), 0, 0);
  return {
    texts: canvas.texts,
    bottom,
    slotWidth: SLOT_WIDTH,
    box: {
      top: SEASON_HEIGHT + BORDER + PADDING,
      left: BORDER + PADDING,
      right: SLOT_WIDTH - BORDER - PADDING,
      bottom: SEASON_HEIGHT + LABEL_HEIGHT - BORDER - PADDING,
    },
  };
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

/** The label sheet for one clinic: a one-page PDF, six labels on the page, in the given wording. */
export function clinicLabelSheetPdf(
  clinic: LabelClinic,
  texts: ClinicLabelTexts = CLINIC_LABEL_DEFAULTS,
): Uint8Array {
  const canvas = new Canvas();
  const modules = qrModules(clinicQrUrl(clinic.code));
  for (const top of SLOT_TOPS) {
    for (const left of SLOT_LEFTS) label(canvas, clinic, texts, modules, left, top);
  }
  return new TextEncoder().encode(pdfFile(canvas.ops.join("\n"), `Clinic labels: ${asciiTitle(clinic.name)}`));
}
