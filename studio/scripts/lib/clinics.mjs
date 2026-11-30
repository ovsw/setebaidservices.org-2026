// The clinic spreadsheet and the clinic Redirect documents built from it.
//
// A clinic is a QR redirect with a `clinic` object (see
// docs/adr/0004-a-clinic-is-a-qr-redirect.md). Its printed address is
// /go/<code>, its Source is the code, and its target page is the clinic's own
// landing page or, when it has none, the generic clinic page.
//
// Everything here is pure, so the import and the label sheet share it and the
// tests cover it without a dataset.
import { isRouteSlug } from "../../../shared/content-routes.ts";

/** The spreadsheet's columns, in the template's order. */
export const CLINIC_COLUMNS = {
  name: "Clinic name",
  code: "Code",
  message: "Message",
  landingPage: "Landing page",
  labelCount: "Labels to print",
};

/** Where a clinic without its own landing page sends families. */
export const GENERIC_CLINIC_PAGE = "/go/doctor";
/** The campaign tag every clinic redirect carries, unless --campaign says otherwise. */
export const CLINIC_CAMPAIGN = "clinic-labels";
/** One sheet of October's rack card labels holds six. */
export const DEFAULT_LABEL_COUNT = 6;
export const MAX_LABEL_COUNT = 600;
export const MAX_MESSAGE_LENGTH = 280;
export const MAX_NAME_LENGTH = 80;
export const MIN_CODE_LENGTH = 3;
export const MAX_CODE_LENGTH = 40;

const SITE_HOST = "setebaidservices.org";

/** The published id of a clinic's Redirect document. */
export function clinicDocumentId(code) {
  return `redirect-clinic-${code}`;
}

export function clinicSourcePath(code) {
  return `/go/${code}`;
}

/** The address printed under the QR code, without https://. */
export function clinicShortAddress(code) {
  return `${SITE_HOST}${clinicSourcePath(code)}`;
}

/** What the QR code opens. */
export function clinicQrUrl(code) {
  return `https://${clinicShortAddress(code)}`;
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

/** `Main Street Pediatrics` → `main-street-pediatrics`. A suggestion only. */
export function suggestClinicCode(name) {
  return (name ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_CODE_LENGTH)
    .replace(/-+$/, "");
}

/**
 * Why a code cannot be a clinic's address and Source, or undefined when it
 * can. `direct` and `go-…` are the Website's names for visits without a card
 * (frontend/lib/visit-source.ts), so the dashboard could not tell them apart.
 */
export function clinicCodeError(code) {
  if (!code) return "The code is empty";
  if (/\s/.test(code)) return "Use dashes instead of spaces";
  if (!isRouteSlug(code)) {
    return "Use only lowercase letters, digits and single dashes, with no dash at the start or end";
  }
  if (code.length < MIN_CODE_LENGTH) return `Use at least ${MIN_CODE_LENGTH} characters`;
  if (code.length > MAX_CODE_LENGTH) return `Use at most ${MAX_CODE_LENGTH} characters`;
  if (code === "direct" || code.startsWith("go-")) {
    return "The Website already uses this name for visits without a card";
  }
  return undefined;
}

/**
 * A landing page cell as a site path: `/go/doctor`, `go/doctor` and
 * `https://setebaidservices.org/go/doctor` all give `/go/doctor`. Empty
 * gives undefined; anything outside the site gives null.
 */
export function readLandingPath(value) {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return undefined;

  let path = trimmed;
  const url = /^https?:\/\//i.test(trimmed)
    ? URL.parse(trimmed)
    : /^(www\.)?setebaidservices\.org(\/|$)/i.test(trimmed)
      ? URL.parse(`https://${trimmed}`)
      : null;
  if (url) {
    if (url.hostname.replace(/^www\./, "") !== SITE_HOST) return null;
    path = url.pathname;
  }

  path = `/${path.replace(/^\/+|\/+$/g, "")}`.toLowerCase();
  const segments = path.split("/").slice(1);
  if (path === "/" || !segments.every(isRouteSlug)) return null;
  return path;
}

function readLabelCount(value) {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return { count: DEFAULT_LABEL_COUNT };
  if (!/^\d+$/.test(trimmed)) return { error: "Write a whole number of labels, for example 6" };
  const count = Number(trimmed);
  if (count < 1 || count > MAX_LABEL_COUNT) {
    return { error: `Write a number from 1 to ${MAX_LABEL_COUNT}` };
  }
  return { count };
}

function normalizeHeader(value) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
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
  for (const key of ["name", "code"]) {
    if (columnIndex[key] === undefined) {
      errors.push({ line: 1, message: `The first row needs a "${CLINIC_COLUMNS[key]}" column` });
    }
  }
  if (errors.length) return { clinics, errors, warnings };

  const cell = (row, key) =>
    columnIndex[key] === undefined ? "" : (row[columnIndex[key]] ?? "").trim();
  const lineByCode = new Map();

  body.forEach((row, index) => {
    const line = index + 2;
    if (row.every((value) => !value.trim())) return;

    const name = cell(row, "name").replace(/\s+/g, " ");
    const rawCode = cell(row, "code");
    const code = rawCode.toLowerCase();
    const message = cell(row, "message").replace(/\s+/g, " ");
    const landing = cell(row, "landingPage");
    const rowErrors = [];

    if (!name) rowErrors.push(`"${CLINIC_COLUMNS.name}" is empty`);
    else if (name.length > MAX_NAME_LENGTH) {
      rowErrors.push(`"${CLINIC_COLUMNS.name}" is longer than ${MAX_NAME_LENGTH} characters`);
    }

    const codeError = clinicCodeError(code);
    if (codeError) {
      const suggestion = suggestClinicCode(rawCode || name);
      rowErrors.push(
        `"${CLINIC_COLUMNS.code}": ${codeError}` +
          (suggestion && !clinicCodeError(suggestion) ? ` (for example ${suggestion})` : ""),
      );
    } else if (lineByCode.has(code)) {
      rowErrors.push(`The code ${code} is already used on line ${lineByCode.get(code)}`);
    }

    if (message.length > MAX_MESSAGE_LENGTH) {
      rowErrors.push(
        `"${CLINIC_COLUMNS.message}" has ${message.length} characters; keep it to ${MAX_MESSAGE_LENGTH}`,
      );
    }

    const landingPath = readLandingPath(landing);
    if (landingPath === null) {
      rowErrors.push(
        `"${CLINIC_COLUMNS.landingPage}" must be a page on ${SITE_HOST}, for example /go/doctor, or empty`,
      );
    }

    const labels = readLabelCount(cell(row, "labelCount"));
    if (labels.error) rowErrors.push(`"${CLINIC_COLUMNS.labelCount}": ${labels.error}`);

    if (rowErrors.length) {
      for (const message of rowErrors) errors.push({ line, message });
      return;
    }

    lineByCode.set(code, line);
    clinics.push({
      line,
      name,
      code,
      message: message || undefined,
      landingPath: landingPath ?? undefined,
      labelCount: labels.count,
    });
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
    source: document?.source?.current,
    destination: document?.destinationReference?._ref,
    utmSource: document?.utmSource,
    utmCampaign: document?.utmCampaign,
    permanent: document?.permanent,
    name: document?.clinic?.name,
    message: document?.clinic?.message,
    labelCount: document?.clinic?.labelCount,
  });
}

/**
 * Decide what the import does with each clinic, idempotent by code. Each
 * clinic becomes the draft of `redirect-clinic-<code>`; a clinic whose
 * current version (its draft, else its published document) already matches
 * the sheet is left alone. Nothing is ever published or deleted.
 *
 * - `existing`: the clinic Redirect documents now in the dataset, drafts
 *   included, as stored.
 * - `redirects`: every other Redirect, as `{ _id, source, utmSource }`.
 * - `pages`: published pages as `{ _id, path }`.
 */
export function planClinicImport({
  clinics,
  existing = [],
  redirects = [],
  pages = [],
  campaign = CLINIC_CAMPAIGN,
  genericPage = GENERIC_CLINIC_PAGE,
}) {
  const errors = [];
  const actions = [];
  const pageIdByPath = new Map(pages.map((page) => [page.path, page._id]));
  const byId = new Map(existing.map((document) => [document._id, document]));

  if (!isRouteSlug(campaign)) {
    errors.push({ line: 0, message: `The campaign tag ${campaign} must use lowercase letters, digits and dashes` });
  }
  if (!pageIdByPath.has(genericPage)) {
    errors.push({ line: 0, message: `The generic clinic page ${genericPage} is not a published page` });
  }

  for (const clinic of clinics) {
    const id = clinicDocumentId(clinic.code);
    const sourcePath = clinicSourcePath(clinic.code);
    const fail = (message) => errors.push({ line: clinic.line, message: `${clinic.code}: ${message}` });

    if (pageIdByPath.has(sourcePath)) {
      fail(`${sourcePath} is already a page on the Website; choose another code`);
      continue;
    }
    const taken = redirects.find(
      (redirect) =>
        redirect._id.replace(/^drafts\./, "") !== id &&
        (redirect.source === sourcePath || redirect.utmSource === clinic.code),
    );
    if (taken) {
      fail(`another redirect (${taken._id}) already uses ${sourcePath} or the Source ${clinic.code}`);
      continue;
    }

    const landingPath = clinic.landingPath ?? genericPage;
    const pageId = pageIdByPath.get(landingPath);
    if (!pageId) {
      if (clinic.landingPath) fail(`the landing page ${landingPath} is not a published page`);
      continue;
    }
    if (landingPath === sourcePath) {
      fail("the landing page cannot be the clinic's own address");
      continue;
    }

    const current = byId.get(`drafts.${id}`) ?? byId.get(id);
    const clinicFields = { name: clinic.name, labelCount: clinic.labelCount };
    if (clinic.message) clinicFields.message = clinic.message;

    const document = {
      ...withoutSystemFields(current),
      _id: `drafts.${id}`,
      _type: "redirect",
      status: current?.status ?? "active",
      source: { _type: "slug", current: sourcePath },
      destinationReference: { _type: "reference", _ref: pageId },
      utmSource: clinic.code,
      utmCampaign: campaign,
      permanent: "false",
      clinic: { ...clinicFields },
    };

    const action = !current ? "create" : comparable(current) === comparable(document) ? "unchanged" : "update";
    actions.push({ action, code: clinic.code, name: clinic.name, landingPath, document });
  }

  return { actions, errors };
}
