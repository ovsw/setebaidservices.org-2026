export type RoutedDocumentType = "category" | "newsletter" | "page" | "post";

const ROUTE_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function cleanSlug(value?: string | null) {
  return value?.trim().replace(/^\/+|\/+$/g, "") ?? "";
}

export function isRouteSlug(value?: string | null) {
  return Boolean(value && ROUTE_SLUG_PATTERN.test(value));
}

export function isPageSlug(value?: string | null) {
  const slug = cleanSlug(value);
  return Boolean(slug && slug.split("/").every(isRouteSlug));
}

export function pagePath(value?: string | null) {
  const slug = cleanSlug(value);
  return isPageSlug(slug) ? `/${slug}` : null;
}

export function postPath(value?: string | null) {
  const slug = cleanSlug(value);
  return isRouteSlug(slug) ? `/stories/${slug}` : null;
}

/** A newsletter issue's address: /newsletter/<slug>. */
export function newsletterPath(value?: string | null) {
  const slug = cleanSlug(value);
  return isRouteSlug(slug) ? `/newsletter/${slug}` : null;
}

export function categoryPath(value?: string | null) {
  const slug = cleanSlug(value);
  return isRouteSlug(slug) ? `/stories/category/${slug}` : null;
}

export function routedDocumentPath(
  documentType: RoutedDocumentType,
  value?: string | null,
) {
  if (documentType === "post") return postPath(value);
  if (documentType === "category") return categoryPath(value);
  if (documentType === "newsletter") return newsletterPath(value);
  return pagePath(value);
}

export function normalizePublicPath(value?: string | null) {
  const trimmed = value?.trim();
  if (
    !trimmed ||
    !trimmed.startsWith("/") ||
    trimmed.includes("\\") ||
    trimmed.includes("?") ||
    trimmed.includes("#")
  ) {
    return "";
  }

  const segments = trimmed.split("/").filter(Boolean);
  return segments.length ? `/${segments.join("/")}` : "/";
}

/** Paths owned by the application rather than an editor-created document. */
export function isApplicationPath(value?: string | null) {
  const path = normalizePublicPath(value);
  if (!path) return false;

  if (
    path === "/" ||
    path === "/stories" ||
    path === "/stories/category" ||
    path === "/contact/thanks" ||
    path === "/favicon.ico" ||
    path === "/robots.txt" ||
    path === "/sitemap.xml"
  ) {
    return true;
  }

  if (path === "/api" || path.startsWith("/api/")) return true;
  if (path === "/_next" || path.startsWith("/_next/")) return true;
  // A clinic's own page, which the proxy shows at /go/<code>.
  if (path === "/clinic-page" || path.startsWith("/clinic-page/")) return true;
  if (/^\/stories\/\d+$/.test(path)) return true;
  return /^\/stories\/category\/[^/]+\/\d+$/.test(path);
}

/**
 * Paths that an editor-created page cannot own. /newsletter itself stays a
 * page's, so an editor can make the newsletter landing page; the issues
 * under it belong to newsletter documents.
 */
export function isReservedPagePath(value?: string | null) {
  const path = normalizePublicPath(value);
  return Boolean(
    path &&
    (isApplicationPath(path) ||
      path === "/stories" ||
      path.startsWith("/stories/") ||
      path.startsWith("/newsletter/")),
  );
}
