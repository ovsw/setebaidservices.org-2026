import {
  calculateBlogPagination,
  isBlogPageOutOfRange,
  parseBlogPageSegment,
} from "@/lib/blog-index";
import {
  CLINIC_PAGE_ROUTE,
  routeClinicAddress,
  routeClinicPreview,
} from "@/lib/clinic-address";
import {
  DRAFT_MODE_COOKIE,
  DRAFT_MODE_SIGNATURE_COOKIE,
  isSignedDraftModeCookie,
} from "@/lib/draft-mode-signature";
import { QR_MEDIUM } from "@/lib/redirects.mjs";
import { isPageSlug } from "@/lib/routes";
import { client } from "@/sanity/lib/client";
import {
  BLOG_CATEGORY_POST_COUNTS_QUERY,
  ELIGIBLE_BLOG_POSTS_COUNT_QUERY,
} from "@/sanity/queries/blog-index";
import { GO_ADDRESS_QUERY } from "@/sanity/queries/clinic";
import type {
  ELIGIBLE_BLOG_POSTS_COUNT_QUERY_RESULT,
  GO_ADDRESS_QUERY_RESULT,
} from "@/sanity.types";
import { NextRequest, NextResponse } from "next/server";

const BLOG_POST_COUNT_TTL_MS = 60_000;
const GO_FALLBACK_PATH = "/ask-about-camp";
const GO_CODE_PATTERN = /^[a-z0-9-]+$/;

let blogPostCountCache:
  | { expiresAt: number; value: number }
  | undefined;
let blogPostCountPromise: Promise<number> | undefined;

type CategoryPostCount = { postCount: number; slug: string };

let categoryPostCountsCache:
  | { expiresAt: number; value: ReadonlyMap<string, number> }
  | undefined;
let categoryPostCountsPromise:
  | Promise<ReadonlyMap<string, number>>
  | undefined;

function getBlogPostCount() {
  if (blogPostCountCache && blogPostCountCache.expiresAt > Date.now()) {
    return Promise.resolve(blogPostCountCache.value);
  }

  if (!blogPostCountPromise) {
    blogPostCountPromise = client
      .fetch<ELIGIBLE_BLOG_POSTS_COUNT_QUERY_RESULT>(ELIGIBLE_BLOG_POSTS_COUNT_QUERY)
      .then((value) => {
        blogPostCountCache = {
          expiresAt: Date.now() + BLOG_POST_COUNT_TTL_MS,
          value,
        };
        return value;
      })
      .finally(() => {
        blogPostCountPromise = undefined;
      });
  }

  return blogPostCountPromise;
}

function getCategoryPostCounts() {
  if (
    categoryPostCountsCache &&
    categoryPostCountsCache.expiresAt > Date.now()
  ) {
    return Promise.resolve(categoryPostCountsCache.value);
  }

  if (!categoryPostCountsPromise) {
    categoryPostCountsPromise = client
      .fetch<CategoryPostCount[]>(BLOG_CATEGORY_POST_COUNTS_QUERY)
      .then((categories) => {
        const value = new Map(
          categories.map(({ postCount, slug }) => [slug, postCount]),
        );
        categoryPostCountsCache = {
          expiresAt: Date.now() + BLOG_POST_COUNT_TTL_MS,
          value,
        };
        return value;
      })
      .finally(() => {
        categoryPostCountsPromise = undefined;
      });
  }

  return categoryPostCountsPromise;
}

async function getCategoryPostCount(slug: string) {
  try {
    return (await getCategoryPostCounts()).get(slug);
  } catch {
    return undefined;
  }
}

// Marks a request the proxy itself rewrote to a clinic's page. The dev server
// sends a rewritten request through the proxy again, and without the mark the
// guard below would answer 404 to the proxy's own rewrite. A visitor who sends
// the header gains nothing: the page is public at the clinic's /go/ address.
const CLINIC_PAGE_REWRITE_HEADER = "x-setebaid-clinic-page";

function rewriteToClinicPage(request: NextRequest, path: string) {
  const headers = new Headers(request.headers);
  headers.set(CLINIC_PAGE_REWRITE_HEADER, "1");
  return NextResponse.rewrite(new URL(path, request.url), { request: { headers } });
}

function notFoundResponse() {
  return new NextResponse("Not Found", {
    headers: { "content-type": "text/plain; charset=utf-8" },
    status: 404,
  });
}

/**
 * Whether the request is in a real draft-mode session. Where Next gives the
 * proxy its preview id, the cookie must match it; otherwise (the Node.js
 * runtime) it must carry the enable route's signature
 * (lib/draft-mode-signature.ts).
 */
async function hasValidatedDraftMode(request: NextRequest) {
  const cookieValue = request.cookies.get(DRAFT_MODE_COOKIE)?.value;
  if (!cookieValue) return false;
  const previewModeId = process.env.__NEXT_PREVIEW_MODE_ID;
  if (previewModeId) {
    return (
      cookieValue === previewModeId ||
      (process.env.NODE_ENV !== "production" && previewModeId === "development-id")
    );
  }
  return isSignedDraftModeCookie(
    cookieValue,
    request.cookies.get(DRAFT_MODE_SIGNATURE_COOKIE)?.value,
  );
}

/**
 * In draft mode the /go/ lookup sees drafts, as Presentation does: a draft
 * page, an unpublished clinic and unpublished Clinic settings all count.
 */
function draftLookupOptions() {
  return {
    perspective: "drafts" as const,
    useCdn: false,
    stega: false,
    token: process.env.SANITY_API_READ_TOKEN,
  };
}

/**
 * A /go/ address is a published page, or a published clinic (see
 * lib/clinic-address.ts). Any other /go/ address still reaches the family: it
 * lands on Ask about camp, tagged with its code. QR redirects run before the
 * proxy, so they never get here. Clinics, and the general page for clinics
 * from Clinic settings, are looked up in the same request each time, so a
 * newly published clinic or setting works without a new build.
 *
 * In draft mode (Studio Presentation) the lookup reads drafts, a clinic shows
 * its preview untagged and uncounted, and any other address goes on to the
 * page renderer, which owns draft pages and 404s.
 */
async function routeGoAddress(request: NextRequest) {
  const segments = request.nextUrl.pathname.split("/").filter(Boolean);
  if (segments.length < 2) return NextResponse.next();
  const isDraftMode =
    request.cookies.has(DRAFT_MODE_COOKIE) && (await hasValidatedDraftMode(request));

  const slug = segments.join("/");
  const code = segments.slice(1).join("/");
  if (isPageSlug(slug)) {
    const params = {
      slug,
      // A clinic's code is a single segment; nothing matches an empty code.
      code: segments.length === 2 ? code : "",
    };
    let address: GO_ADDRESS_QUERY_RESULT;
    try {
      address = isDraftMode
        ? await client.fetch<GO_ADDRESS_QUERY_RESULT>(
            GO_ADDRESS_QUERY,
            params,
            draftLookupOptions(),
          )
        : await client.fetch<GO_ADDRESS_QUERY_RESULT>(GO_ADDRESS_QUERY, params);
    } catch {
      return NextResponse.next();
    }
    if (address.page) return NextResponse.next();
    if (address.clinic) {
      const clinic = { code, hasOwnPage: address.clinic.hasOwnPage };
      const route = isDraftMode
        ? routeClinicPreview(clinic, address.generalPageSlug)
        : routeClinicAddress(clinic, request.nextUrl.searchParams, address.generalPageSlug);
      return route.type === "rewrite"
        ? rewriteToClinicPage(request, route.path)
        : NextResponse.redirect(new URL(route.location, request.url), 302);
    }
  }
  if (isDraftMode) return NextResponse.next();

  const destination = new URL(GO_FALLBACK_PATH, request.url);
  destination.search = new URLSearchParams({
    utm_source: GO_CODE_PATTERN.test(code) ? code : "unknown",
    utm_medium: QR_MEDIUM,
  }).toString();
  return NextResponse.redirect(destination, 302);
}

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/go/")) {
    return routeGoAddress(request);
  }
  // A clinic's page is shown only at its /go/ address, through the rewrite
  // above. In draft mode the route is let through: the dev server sends the
  // rewritten request through the proxy again, and an editor may see it.
  if (
    request.nextUrl.pathname === CLINIC_PAGE_ROUTE ||
    request.nextUrl.pathname.startsWith(`${CLINIC_PAGE_ROUTE}/`)
  ) {
    if (request.headers.get(CLINIC_PAGE_REWRITE_HEADER) === "1") return NextResponse.next();
    return request.cookies.has(DRAFT_MODE_COOKIE) && (await hasValidatedDraftMode(request))
      ? NextResponse.next()
      : notFoundResponse();
  }

  if (!request.nextUrl.pathname.startsWith("/stories/")) {
    return NextResponse.next();
  }

  const segments = request.nextUrl.pathname.split("/").filter(Boolean);
  if (segments.length === 1) return NextResponse.next();

  if (segments[1] === "category") {
    if (segments.length === 3) return NextResponse.next();
    if (segments.length !== 4) return notFoundResponse();

    const page = parseBlogPageSegment(segments[3]);
    if (!page) return notFoundResponse();
    // Without a draft-mode cookie this does not wait, so concurrent requests
    // share one count request.
    if (request.cookies.has(DRAFT_MODE_COOKIE) && (await hasValidatedDraftMode(request))) {
      return NextResponse.next();
    }

    const postCount = await getCategoryPostCount(segments[2]);
    if (postCount === undefined) return NextResponse.next();

    const { totalPages } = calculateBlogPagination(postCount, page);
    return isBlogPageOutOfRange(page, totalPages)
      ? notFoundResponse()
      : NextResponse.next();
  }

  if (segments.length !== 2) return notFoundResponse();

  const page = parseBlogPageSegment(segments[1]);
  if (!page) {
    return /^\d+$/.test(segments[1])
      ? notFoundResponse()
      : NextResponse.next();
  }

  if (request.cookies.has(DRAFT_MODE_COOKIE) && (await hasValidatedDraftMode(request))) {
    return NextResponse.next();
  }

  let postCount: number;
  try {
    postCount = await getBlogPostCount();
  } catch {
    return NextResponse.next();
  }
  const regularPostCount = Math.max(postCount - 1, 0);
  const { totalPages } = calculateBlogPagination(regularPostCount, page);
  return isBlogPageOutOfRange(page, totalPages)
    ? notFoundResponse()
    : NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next|api|.*\\..*).*)", "/go/:path*"],
};
