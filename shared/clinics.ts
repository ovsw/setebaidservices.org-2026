// A clinic: a doctor's office or clinic that hands out Camp Setebaid labels.
// It is its own Sanity document (`clinic`); see
// docs/adr/0004-a-clinic-is-its-own-document.md.
//
// Every clinic's printed address is /go/<code>, and its code is the Source
// that the Website records for visits from its label. The Studio, the
// spreadsheet import and the Website share the rules below.
import { isRouteSlug } from "./content-routes.ts";

/**
 * The catch-all clinic page: where a clinic without its own page sends
 * families, and the content that a clinic's own page is built from. Change
 * it here to point every clinic at another published page.
 */
export const CLINIC_CATCH_ALL_PATH = "/go/doctor";

/** The campaign tag on every visit from a clinic label. */
export const CLINIC_CAMPAIGN = "clinic";

export const CLINIC_NAME_MAX_LENGTH = 80;
export const CLINIC_MESSAGE_MAX_LENGTH = 400;
export const CLINIC_CODE_MIN_LENGTH = 3;
export const CLINIC_CODE_MAX_LENGTH = 40;

const SITE_HOST = "setebaidservices.org";

/** The clinic's address on the Website: `/go/<code>`. */
export function clinicPath(code: string) {
  return `/go/${code}`;
}

/** The address printed under the QR code, without https://. */
export function clinicShortAddress(code: string) {
  return `${SITE_HOST}${clinicPath(code)}`;
}

/**
 * What the clinic's QR code opens. It never depends on whether the clinic
 * has its own page, so a printed label keeps working when that changes.
 */
export function clinicQrUrl(code: string) {
  return `https://${clinicShortAddress(code)}`;
}

/** `Main Street Pediatrics` → `main-street-pediatrics`. */
export function clinicCodeFromName(name: string | null | undefined) {
  return (name ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, CLINIC_CODE_MAX_LENGTH)
    .replace(/-+$/, "");
}

/**
 * Why a code cannot be a clinic's address and Source, or undefined when it
 * can. `direct` and `go-…` are the Website's names for visits without a card
 * (frontend/lib/visit-source.ts), so the dashboard could not tell them apart;
 * QR redirects follow the same rule (studio/schemas/validation/redirect-rules.ts).
 */
export function clinicCodeError(code: string | null | undefined) {
  if (!code) return "The code is empty";
  if (/\s/.test(code)) return "Use dashes instead of spaces";
  if (!isRouteSlug(code)) {
    return "Use only lowercase letters, digits and single dashes, with no dash at the start or end";
  }
  if (code.length < CLINIC_CODE_MIN_LENGTH) {
    return `Use at least ${CLINIC_CODE_MIN_LENGTH} characters`;
  }
  if (code.length > CLINIC_CODE_MAX_LENGTH) {
    return `Use at most ${CLINIC_CODE_MAX_LENGTH} characters`;
  }
  if (code === "direct" || code.startsWith("go-")) {
    return "The Website already uses this name for visits without a card";
  }
  return undefined;
}
