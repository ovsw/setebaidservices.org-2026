import type { Metadata } from "next";
import { draftMode } from "next/headers";
import { notFound } from "next/navigation";

import { ClinicWelcome } from "@/components/clinic-welcome";
import { RootContentView } from "@/components/root-content";
import { notFoundIfHidden } from "@/lib/public-visibility";
import { fetchClinicPage, fetchSanityPageBySlug } from "@/sanity/lib/fetch";
import {
  getDynamicFetchOptions,
  sanityFetchStaticParams,
  type DynamicFetchOptions,
} from "@/sanity/lib/live";
import { generatePageMetadata } from "@/sanity/lib/metadata";
import { fetchSeoSettings } from "@/sanity/lib/seo-settings";
import { CLINIC_PAGE_CODES_QUERY } from "@/sanity/queries/clinic";
import type { CLINIC_PAGE_CODES_QUERY_RESULT } from "@/sanity.types";
import { clinicGeneralPagePath } from "../../../../../shared/clinic-settings";
import { clinicCodeError } from "../../../../../shared/clinics";

// A clinic's own page. The proxy shows it at the clinic's address,
// /go/<code>, and answers 404 for this route's own address. It is the
// content of the general page for clinics (Clinic settings; /go/doctor when
// unset) with the clinic's name and message on top, so every clinic page
// follows that one page, Hidden setting included.
//
// In draft mode (Studio Presentation) it reads the clinic, Clinic settings
// and the general page with Presentation's perspective and stega, so an
// unpublished clinic and unpublished edits show, click to edit and update
// live, and a Hidden general page still shows, as Hidden pages do there.

export const instant = false;

const CLINIC_STATIC_PARAM_SENTINEL = "__missing-clinic__";

const PUBLISHED: DynamicFetchOptions = { perspective: "published", stega: false };

export async function generateStaticParams() {
  const { data: clinics } = (await sanityFetchStaticParams({
    query: CLINIC_PAGE_CODES_QUERY,
  })) as { data: CLINIC_PAGE_CODES_QUERY_RESULT };
  const params = clinics.flatMap(({ code }) =>
    code && !clinicCodeError(code) ? [{ code }] : [],
  );
  // Cache Components rejects an empty list; this code resolves to notFound().
  return params.length ? params : [{ code: CLINIC_STATIC_PARAM_SENTINEL }];
}

async function readClinicPage(code: string, options: DynamicFetchOptions) {
  if (clinicCodeError(code)) return null;
  const { clinic, generalPageSlug, messageSignature } = await fetchClinicPage(code, options);
  if (!clinic?.name) return null;
  const path = clinicGeneralPagePath(generalPageSlug);
  const page = await fetchSanityPageBySlug({ slug: path.slice(1), ...options });
  return page ? { clinic, messageSignature, page, path } : null;
}

export async function generateMetadata(props: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await props.params;
  const [found, settings] = await Promise.all([
    readClinicPage(code, PUBLISHED),
    fetchSeoSettings(),
  ]);
  if (!found) return {};
  const metadata = generatePageMetadata({
    page: found.page,
    path: found.path,
    settings,
  });
  // The general page is the one to index; this is its copy for one clinic.
  return { ...metadata, robots: { index: false, follow: true } };
}

export default async function ClinicPageRoute(props: {
  params: Promise<{ code: string }>;
}) {
  const { isEnabled: isDraftMode } = await draftMode();
  if (isDraftMode) return <DraftClinicPage params={props.params} />;

  const { code } = await props.params;
  return <ClinicPage code={code} {...PUBLISHED} isPublic />;
}

async function DraftClinicPage({ params }: { params: Promise<{ code: string }> }) {
  const [{ code }, options] = await Promise.all([params, getDynamicFetchOptions()]);
  return <ClinicPage code={code} {...options} />;
}

async function ClinicPage({
  code,
  perspective,
  stega,
  isPublic = false,
}: { code: string; isPublic?: boolean } & DynamicFetchOptions) {
  const found = await readClinicPage(code, { perspective, stega });
  if (!found) notFound();
  // Draft mode can use the published perspective too (the client review
  // link), so the public branch says so explicitly.
  if (isPublic) notFoundIfHidden(found.page);

  const clinicNote = {
    name: found.clinic.name!,
    message: found.clinic.message,
    signature: found.messageSignature,
  };
  // The hero carries the clinic's name and message. A general page that
  // opens with another section gets them in a band above it.
  const opensWithHero =
    found.page._type === "page" && found.page.blocks?.[0]?._type === "homeHero";

  return (
    <>
      {opensWithHero ? null : <ClinicWelcome {...clinicNote} />}
      <RootContentView
        clinicNote={opensWithHero ? clinicNote : undefined}
        content={found.page}
        perspective={perspective}
        stega={stega}
      />
    </>
  );
}
