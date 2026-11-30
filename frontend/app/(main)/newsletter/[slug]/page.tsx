import { RootContentView } from "@/components/root-content";
import { notFoundIfHidden } from "@/lib/public-visibility";
import { isRouteSlug, newsletterPath } from "@/lib/routes";
import {
  fetchNewsletterBySlug,
  NEWSLETTERS_SLUGS_QUERY,
} from "@/sanity/lib/fetch";
import {
  getDynamicFetchOptions,
  sanityFetchMetadata,
  sanityFetchStaticParams,
  type DynamicFetchOptions,
} from "@/sanity/lib/live";
import { generatePageMetadata } from "@/sanity/lib/metadata";
import { fetchSeoSettings } from "@/sanity/lib/seo-settings";
import { NEWSLETTER_QUERY } from "@/sanity/queries/newsletter";
import type {
  NEWSLETTER_QUERY_RESULT,
  NEWSLETTERS_SLUGS_QUERY_RESULT,
} from "@/sanity.types";
import { draftMode } from "next/headers";
import { notFound } from "next/navigation";

export const instant = false;

const NEWSLETTER_STATIC_PARAM_SENTINEL = "__missing-newsletter__";

export async function generateStaticParams() {
  const { data: newsletters } = (await sanityFetchStaticParams({
    query: NEWSLETTERS_SLUGS_QUERY,
  })) as { data: NEWSLETTERS_SLUGS_QUERY_RESULT };

  const params = newsletters.flatMap((newsletter) => {
    const slug = newsletter.slug?.current?.replace(/^\/+|\/+$/g, "");
    return slug && isRouteSlug(slug) ? [{ slug }] : [];
  });
  // Cache Components rejects an empty list. Before the first issue is
  // published, prerender one invalid slug that resolves to notFound().
  return params.length ? params : [{ slug: NEWSLETTER_STATIC_PARAM_SENTINEL }];
}

export async function generateMetadata(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const path = newsletterPath(slug);
  if (!path) return {};

  const [{ data: newsletter }, settings] = await Promise.all([
    sanityFetchMetadata({
      query: NEWSLETTER_QUERY,
      params: { slug },
      perspective: "published",
    }) as Promise<{ data: NEWSLETTER_QUERY_RESULT }>,
    fetchSeoSettings(),
  ]);
  // The page renderer owns 404s, so draft-only issues still reach Presentation.
  if (!newsletter) return {};

  return generatePageMetadata({ page: newsletter, path, settings });
}

export default async function NewsletterRoute(props: {
  params: Promise<{ slug: string }>;
}) {
  const { isEnabled: isDraftMode } = await draftMode();
  if (isDraftMode) return <DynamicNewsletter params={props.params} />;

  const { slug } = await props.params;
  if (!isRouteSlug(slug)) notFound();
  return (
    <CachedNewsletter slug={slug} perspective="published" stega={false} isPublic />
  );
}

async function DynamicNewsletter({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const [{ slug }, options] = await Promise.all([
    params,
    getDynamicFetchOptions(),
  ]);
  if (!isRouteSlug(slug)) notFound();
  return <CachedNewsletter slug={slug} {...options} />;
}

async function CachedNewsletter({
  slug,
  perspective,
  stega,
  isPublic = false,
}: { slug: string; isPublic?: boolean } & DynamicFetchOptions) {
  const newsletter = await fetchNewsletterBySlug({ slug, perspective, stega });
  if (!newsletter) notFound();
  if (isPublic) notFoundIfHidden(newsletter);

  return (
    <RootContentView
      content={newsletter}
      perspective={perspective}
      stega={stega}
    />
  );
}
