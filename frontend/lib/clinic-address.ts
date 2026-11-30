import { QR_MEDIUM } from "@/lib/redirects.mjs";
import {
  CLINIC_CAMPAIGN,
  CLINIC_CATCH_ALL_PATH,
  clinicPath,
} from "../../shared/clinics";

/** The app route that draws a clinic's own page. Only the proxy reaches it. */
export const CLINIC_PAGE_ROUTE = "/clinic-page";

export type ClinicAddressRoute =
  | { type: "redirect"; location: string }
  | { type: "rewrite"; path: string };

function scanTags(code: string) {
  return new URLSearchParams({
    utm_source: code,
    utm_medium: QR_MEDIUM,
    utm_campaign: CLINIC_CAMPAIGN,
  }).toString();
}

/**
 * Where /go/<code> takes a visitor, for a published clinic. Every landing is
 * tagged with the clinic's code as its Source and counted as a QR scan, as a
 * QR redirect's is (lib/redirects.mjs).
 *
 * - Without its own page: to the catch-all clinic page, tagged.
 * - With its own page: first to its own address, tagged, so the page view
 *   carries the tags the analytics read; that tagged address then shows the
 *   clinic's page, and the Website removes the tags from the address bar.
 */
export function routeClinicAddress(
  clinic: { code: string; hasOwnPage: boolean },
  searchParams: URLSearchParams,
): ClinicAddressRoute {
  if (!clinic.hasOwnPage) {
    return { type: "redirect", location: `${CLINIC_CATCH_ALL_PATH}?${scanTags(clinic.code)}` };
  }
  if (searchParams.get("utm_source") === clinic.code) {
    return { type: "rewrite", path: `${CLINIC_PAGE_ROUTE}/${clinic.code}` };
  }
  return { type: "redirect", location: `${clinicPath(clinic.code)}?${scanTags(clinic.code)}` };
}
