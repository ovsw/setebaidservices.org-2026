// The clinic spreadsheet and the clinic documents built from it.
//
// A clinic is its own document type, `clinic` (see
// docs/adr/0004-a-clinic-is-its-own-document.md). The spreadsheet is only how
// Setebaid hands over its first list: one row a clinic, with its name,
// whether it has its own page, and the message for that page. Codes are made
// from the names. The message is plain text in the sheet; the import turns
// each of its lines into a paragraph of the clinic's rich text message, which
// the office can format later in the Studio.
//
// Everything here is pure, so the tests cover it without a dataset.
import {
  CLINIC_MESSAGE_MAX_LENGTH,
  CLINIC_NAME_MAX_LENGTH,
  clinicCodeError,
  clinicCodeFromName,
  clinicMessageFromText,
  clinicMessageText,
  clinicPath,
} from "../../../shared/clinics.ts";

/** The spreadsheet's columns, in the template's order (docs/clinics/clinic-template.csv). */
export const CLINIC_COLUMNS = {
  name: "Clinic name",
  ownPage: "Own page (yes or no)",
  message: "Message for the clinic's own page",
};

/** The id of a clinic's published document; its draft is `drafts.<id>`. */
export function clinicDocumentId(code) {
  return `clinic-${code}`;
}

/**
 * Parse CSV text as Excel, Numbers and Google Sheets save it: quoted fields
 * may hold commas, line breaks and doubled quotes; lines end in LF or CRLF; a
 * leading byte-order mark is dropped. Returns an array of rows of strings.
 */
export function parseCsv(text) {
  const input = text.replace(/^﻿/, "");
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (quoted) {
      if (char === '"') {
        if (input[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"' && field === "") {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && input[index + 1] === "\n") index += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (quoted) throw new Error("The file ends inside a quoted cell: a closing quote is missing");
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function normalizeHeader(value) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ");
}

/** A clinic name as the import compares it: spaces and capitals do not matter. */
export function sameClinicName(a, b) {
  const plain = (value) => (value ?? "").trim().replace(/\s+/g, " ").toLowerCase();
  return plain(a) === plain(b);
}

function readOwnPage(value) {
  const answer = value.trim().toLowerCase();
  if (["yes", "y", "true"].includes(answer)) return true;
  if (["", "no", "n", "false"].includes(answer)) return false;
  return undefined;
}

/**
 * Read the clinic spreadsheet. Returns the clinics, the errors that stop an
 * import (each with its spreadsheet line), and warnings that do not.
 */
export function readClinicSheet(text) {
  const errors = [];
  const warnings = [];
  const clinics = [];

  let rows;
  try {
    rows = parseCsv(text);
  } catch (error) {
    return { clinics, errors: [{ line: 0, message: error.message }], warnings };
  }

  const [header = [], ...body] = rows;
  const columnIndex = {};
  const known = new Map(
    Object.entries(CLINIC_COLUMNS).map(([key, title]) => [normalizeHeader(title), key]),
  );
  header.forEach((title, index) => {
    const key = known.get(normalizeHeader(title));
    if (key && columnIndex[key] === undefined) columnIndex[key] = index;
    else if (title.trim()) warnings.push({ line: 1, message: `Column "${title.trim()}" is not used` });
  });
  for (const [key, title] of Object.entries(CLINIC_COLUMNS)) {
    if (columnIndex[key] === undefined) {
      errors.push({ line: 1, message: `The first row needs a "${title}" column` });
    }
  }
  if (errors.length) return { clinics, errors, warnings };

  const cell = (row, key) => (row[columnIndex[key]] ?? "").trim();
  const lineByCode = new Map();

  body.forEach((row, index) => {
    const line = index + 2;
    if (row.every((value) => !value.trim())) return;

    const name = cell(row, "name").replace(/\s+/g, " ");
    const ownPageCell = cell(row, "ownPage");
    const hasOwnPage = readOwnPage(ownPageCell);
    // One line a paragraph: line breaks inside the cell are kept, spaces within
    // a line are tidied, and empty lines dropped.
    const message = clinicMessageText(clinicMessageFromText(cell(row, "message")));
    const messageLength = message.replace(/\n/g, "").length;
    const code = clinicCodeFromName(name);
    const rowErrors = [];

    if (!name) rowErrors.push(`"${CLINIC_COLUMNS.name}" is empty`);
    else if (/delete this row/i.test(name)) {
      rowErrors.push("This is an example row from the template: delete it");
    } else if (name.length > CLINIC_NAME_MAX_LENGTH) {
      rowErrors.push(`"${CLINIC_COLUMNS.name}" is longer than ${CLINIC_NAME_MAX_LENGTH} characters`);
    } else {
      const codeError = clinicCodeError(code);
      if (codeError) {
        rowErrors.push(`The name does not make a usable address (${code || "nothing"}): ${codeError}`);
      } else if (lineByCode.has(code)) {
        rowErrors.push(
          `The name makes the same address, ${clinicPath(code)}, as line ${lineByCode.get(code)}`,
        );
      }
    }

    if (hasOwnPage === undefined) {
      rowErrors.push(`"${CLINIC_COLUMNS.ownPage}" must be yes or no, not "${ownPageCell}"`);
    } else if (hasOwnPage && !message) {
      rowErrors.push(`The clinic has its own page, so "${CLINIC_COLUMNS.message}" is needed`);
    }
    if (messageLength > CLINIC_MESSAGE_MAX_LENGTH) {
      rowErrors.push(
        `"${CLINIC_COLUMNS.message}" has ${messageLength} characters; keep it to ${CLINIC_MESSAGE_MAX_LENGTH}`,
      );
    }

    if (rowErrors.length) {
      for (const text of rowErrors) errors.push({ line, message: text });
      return;
    }
    if (message && !hasOwnPage) {
      warnings.push({
        line,
        message: "The message is kept, but it shows only once the clinic has its own page",
      });
    }

    lineByCode.set(code, line);
    clinics.push({ line, name, code, hasOwnPage, message: message || undefined });
  });

  if (!clinics.length && !errors.length) {
    errors.push({ line: 2, message: "The spreadsheet has no clinics below the first row" });
  }
  return { clinics, errors, warnings };
}

function withoutSystemFields(document) {
  if (!document) return {};
  const { _id, _rev, _createdAt, _updatedAt, ...fields } = document;
  void _id;
  void _rev;
  void _createdAt;
  void _updatedAt;
  return fields;
}

function comparable(document) {
  return JSON.stringify({
    name: document?.name,
    code: document?.code?.current,
    hasOwnPage: document?.hasOwnPage === true,
    message: document?.message || undefined,
  });
}

/**
 * Whether a stored message has more than the import writes: bold, italics,
 * links, lists, or anything but plain paragraphs. Replacing it loses that.
 */
export function isFormattedClinicMessage(message) {
  if (!Array.isArray(message)) return false;
  return message.some(
    (block) =>
      block?._type !== "block" ||
      (block.style ?? "normal") !== "normal" ||
      block.listItem !== undefined ||
      (block.markDefs?.length ?? 0) > 0 ||
      (block.children ?? []).some((span) => span?._type !== "span" || (span.marks?.length ?? 0) > 0),
  );
}

function publishedId(id) {
  return id.replace(/^drafts\./, "");
}

/**
 * Decide what the import does with each clinic. A row matches the clinic
 * document with the same name, or else the one with the code the name makes,
 * so running the same sheet twice changes nothing. A matched clinic keeps
 * its code, because its labels may already be printed. Each change is
 * written to the clinic's draft; nothing is published or deleted.
 *
 * - `existing`: the clinic documents now in the dataset, drafts included, as stored.
 * - `pages`: page slugs, as stored (`go/x` or `/go/x`).
 * - `redirects`: Redirects as `{ _id, source, utmSource }`.
 */
export function planClinicImport({ clinics, existing = [], pages = [], redirects = [] }) {
  const errors = [];
  const actions = [];

  // One entry per clinic: its draft when it has one, else its published version.
  const current = new Map();
  for (const document of existing) {
    const id = publishedId(document._id);
    if (document._id.startsWith("drafts.") || !current.has(id)) current.set(id, document);
  }
  const versions = [...current.entries()];
  const pageSlugs = new Set(pages.map((slug) => (slug ?? "").replace(/^\/+|\/+$/g, "")));

  for (const clinic of clinics) {
    const fail = (message) => errors.push({ line: clinic.line, message: `${clinic.name}: ${message}` });
    const byName = versions.find(([, document]) => sameClinicName(document.name, clinic.name));
    const byCode = versions.find(([, document]) => document.code?.current === clinic.code);

    if (!byName && byCode) {
      fail(
        `the address ${clinicPath(clinic.code)} already belongs to the clinic "${byCode[1].name}". ` +
          "If it is the same clinic, use the name it has in the Studio; if not, change this name.",
      );
      continue;
    }

    const [id, document] = byName ?? [clinicDocumentId(clinic.code), undefined];
    const code = document?.code?.current || clinic.code;

    if (!document) {
      if (pageSlugs.has(clinicPath(code).slice(1))) {
        fail(`${clinicPath(code)} is already a page on the Website; change the name`);
        continue;
      }
      const taken = redirects.find(
        (redirect) => redirect.source === clinicPath(code) || redirect.utmSource === code,
      );
      if (taken) {
        fail(`a redirect (${taken._id}) already uses ${clinicPath(code)} or the source name ${code}`);
        continue;
      }
    }

    const next = {
      ...withoutSystemFields(document),
      _id: `drafts.${id}`,
      _type: "clinic",
      name: clinic.name,
      code: { _type: "slug", current: code },
      hasOwnPage: clinic.hasOwnPage,
    };
    // The sheet holds the message as plain text. A stored message with the
    // same text stays as it is, formatting included; otherwise the sheet's
    // text replaces it, one paragraph a line.
    const stored = document?.message;
    const sheetText = clinic.message ?? "";
    const keepsStored = Array.isArray(stored) && clinicMessageText(stored) === sheetText;
    let replacesFormattedMessage = false;
    if (!keepsStored) {
      replacesFormattedMessage = isFormattedClinicMessage(stored);
      if (sheetText) next.message = clinicMessageFromText(sheetText);
      else delete next.message;
    }

    const action = !document ? "create" : comparable(document) === comparable(next) ? "unchanged" : "update";
    actions.push({
      action,
      code,
      name: clinic.name,
      hasOwnPage: clinic.hasOwnPage,
      ...(replacesFormattedMessage ? { replacesFormattedMessage } : {}),
      document: next,
    });
  }

  return { actions, errors };
}
