import { QR_MEDIUM } from "@/lib/redirects.mjs";
import { clinicGeneralPagePath } from "../../shared/clinic-settings";
import { CLINIC_CAMPAIGN, clinicPath } from "../../shared/clinics";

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
 * - Without its own page: to the general page for clinics, tagged. Its slug
 *   comes from Clinic settings; without one it is /go/doctor.
 * - With its own page: first to its own address, tagged, so the page view
 *   carries the tags the analytics read; that tagged address then shows the
 *   clinic's page, and the Website removes the tags from the address bar.
 */
export function routeClinicAddress(
  clinic: { code: string; hasOwnPage: boolean },
  searchParams: URLSearchParams,
  generalPageSlug?: string | null,
): ClinicAddressRoute {
  if (!clinic.hasOwnPage) {
    return {
      type: "redirect",
      location: `${clinicGeneralPagePath(generalPageSlug)}?${scanTags(clinic.code)}`,
    };
  }
  if (searchParams.get("utm_source") === clinic.code) {
    return { type: "rewrite", path: `${CLINIC_PAGE_ROUTE}/${clinic.code}` };
  }
  return { type: "redirect", location: `${clinicPath(clinic.code)}?${scanTags(clinic.code)}` };
}

/**
 * Where /go/<code> takes an editor in draft mode (Studio Presentation), for a
 * clinic seen with its drafts. Nothing is tagged or counted, and there is no
 * tagging hop:
 *
 * - With its own page: that address shows the clinic's page straight away.
 * - Without: to the general page for clinics, untagged, which the page route
 *   draws as Presentation draws any page, Hidden included.
 */
export function routeClinicPreview(
  clinic: { code: string; hasOwnPage: boolean },
  generalPageSlug?: string | null,
): ClinicAddressRoute {
  return clinic.hasOwnPage
    ? { type: "rewrite", path: `${CLINIC_PAGE_ROUTE}/${clinic.code}` }
    : { type: "redirect", location: clinicGeneralPagePath(generalPageSlug) };
}
