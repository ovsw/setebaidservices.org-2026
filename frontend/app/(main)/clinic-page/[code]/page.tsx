import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ClinicWelcome } from "@/components/clinic-welcome";
import { RootContentView } from "@/components/root-content";
import { notFoundIfHidden } from "@/lib/public-visibility";
import { fetchClinicPage, fetchSanityPageBySlug } from "@/sanity/lib/fetch";
import { sanityFetchStaticParams } from "@/sanity/lib/live";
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

export const instant = false;

const CLINIC_STATIC_PARAM_SENTINEL = "__missing-clinic__";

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

async function readClinicPage(code: string) {
  if (clinicCodeError(code)) return null;
  const { clinic, generalPageSlug } = await fetchClinicPage(code);
  if (!clinic?.name) return null;
  const path = clinicGeneralPagePath(generalPageSlug);
  const page = await fetchSanityPageBySlug({
    slug: path.slice(1),
    perspective: "published",
    stega: false,
  });
  return page ? { clinic, page, path } : null;
}

export async function generateMetadata(props: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await props.params;
  const [found, settings] = await Promise.all([readClinicPage(code), fetchSeoSettings()]);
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
  const { code } = await props.params;
  const found = await readClinicPage(code);
  if (!found) notFound();
  notFoundIfHidden(found.page);

  return (
    <>
      <ClinicWelcome name={found.clinic.name!} message={found.clinic.message} />
      <RootContentView content={found.page} perspective="published" stega={false} />
    </>
  );
}
