import {
  categoryPath,
  newsletterPath,
  pagePath,
  postPath,
  routedDocumentPath,
} from "../../shared/content-routes.ts";
import { clinicGeneralPagePath } from "../../shared/clinic-settings.ts";
import { clinicCodeError, clinicPath } from "../../shared/clinics.ts";

const PRESENTATION_DOCUMENT_TYPES = new Set([
  "page",
  "post",
  "newsletter",
  "category",
  "blogIndex",
  "homePage",
  "clinic",
]);

/** What Presentation calls the general page when a clinic sends families there. */
export const CLINIC_GENERAL_PAGE_LOCATION_TITLE =
  "General page for clinics (this clinic uses it)";

function readCode(document: unknown) {
  if (!document || typeof document !== "object" || !("code" in document)) {
    return undefined;
  }

  const code = document.code;
  if (!code || typeof code !== "object" || !("current" in code)) {
    return undefined;
  }

  return typeof code.current === "string" ? code.current : undefined;
}

function readSlug(document: unknown) {
  if (!document || typeof document !== "object" || !("slug" in document)) {
    return undefined;
  }

  const slug = document.slug;
  if (!slug || typeof slug !== "object" || !("current" in slug)) {
    return undefined;
  }

  return typeof slug.current === "string" ? slug.current : undefined;
}

export function isPresentationDocumentType(documentType: string) {
  return PRESENTATION_DOCUMENT_TYPES.has(documentType);
}

export function resolveContentPath(value?: string | null) {
  return pagePath(value);
}

export function resolveCategoryPath(value?: string | null) {
  return categoryPath(value);
}

export function getPresentationPath(
  documentType: string,
  slug?: string | null,
) {
  if (documentType === "blogIndex") return "/stories";
  if (documentType === "homePage") return "/";
  if (documentType === "clinic") return clinicPresentationPath(slug);
  if (!isPresentationDocumentType(documentType) || !slug?.trim()) return null;
  if (documentType === "page") return pagePath(slug);
  if (documentType === "post") return postPath(slug);
  if (documentType === "newsletter") return newsletterPath(slug);
  if (documentType === "category") return routedDocumentPath("category", slug);
  return null;
}

export function getDocumentSlug(
  draft?: unknown,
  published?: unknown,
) {
  return draft ? readSlug(draft) : readSlug(published);
}

/** A clinic's address, /go/<code>, or null while it has no usable code. */
export function clinicPresentationPath(code?: string | null) {
  return code && !clinicCodeError(code) ? clinicPath(code) : null;
}

/**
 * The path "Open in Presentation" opens for a document; the draft, when there
 * is one, is authoritative. A clinic opens at its own address: in draft mode
 * the Website shows its page there, or sends Presentation on to the general
 * page for clinics when it has no page of its own.
 */
export function getDocumentPresentationPath(
  documentType: string,
  draft?: unknown,
  published?: unknown,
) {
  if (documentType === "clinic") {
    return clinicPresentationPath(draft ? readCode(draft) : readCode(published));
  }
  return getPresentationPath(documentType, getDocumentSlug(draft, published));
}

export type ClinicLocationInput = {
  name?: string | null;
  code?: string | null;
  hasOwnPage?: boolean | null;
} | null | undefined;

/**
 * Where a clinic shows on the Website, for Presentation's locations: its own
 * address when it has its own page, else the general page for clinics (from
 * Clinic settings; /go/doctor when unset). No code yet: nowhere.
 */
export function clinicPresentationLocations(
  clinic: ClinicLocationInput,
  generalPageSlug?: string | null,
) {
  const href = clinicPresentationPath(clinic?.code);
  if (!clinic || !href) return { locations: [] };
  return {
    locations: clinic.hasOwnPage
      ? [{ title: clinic.name?.trim() || "Unnamed clinic", href }]
      : [
          {
            title: CLINIC_GENERAL_PAGE_LOCATION_TITLE,
            href: clinicGeneralPagePath(generalPageSlug),
          },
        ],
  };
}
